export const scopes = [
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly'
];

const fingerprint = 'ce09492627b6187631e3bdcd1444448fb3315fb3b0cb64fcd4404e350de70207';
const title = '瑞恩中醫診所｜醫師薪資月結';
const indexHeader = ['年月','醫師代碼','醫師姓名','開診數','門診人次','薪資小計','應付金額','扣款合計','實領金額','資料核對','月結狀態','醫師年月','分頁編號'];
const detailHeader = ['項目代碼','計薪項目','早｜含開單','午｜含開單','晚｜含開單','早｜純開單','午｜純開單','晚｜純開單','計薪數量','單價／元','抽成率','門檻／上限','核對金額','本項金額','來源／核對說明','資料狀態'];
const groupCodes = [
  ['開診費', ['OPEN']],
  ['協助開單', ['ASSIST']],
  ['門診基本抽成', 'MED WM1 AM1 DM1 AW1 W1 A1 AWM1 WM26 AM26 DM26 AWM26 AW26 A26 W26'.split(' ')],
  ['門診加給與調整', 'LIMIT TRAUMA INT ACM ACH TRM TRH'.split(' ')],
  ['自費抽成', 'HERB ACU SELF12 SELF18 THREAD SLIM PILL'.split(' ')],
  ['補助與扣款', 'PARK NHI LAB PLUS MINUS'.split(' ')]
];

const mismatch = () => new Error('薪資表格式或月份資料有變動，請重新整理並核對原表。');
function number(value) {
  if (value == null || value === '') return null;
  if (!Number.isFinite(value)) throw mismatch();
  return value;
}
function checkHeader(row, expected) {
  if (!expected.every((v,i) => row?.[i] === v)) throw mismatch();
}
export function parseIndex(values = []) {
  checkHeader(values[0], indexHeader);
  const seen = new Set();
  return values.slice(1).filter(row => row.some(v => v != null && v !== '')).map(row => {
    const [period, code, name] = row;
    const key = code + '｜' + period;
    if (!/^(19|20)\d{2}(0[1-9]|1[0-2])$/.test(String(period)) ||
        !/^[A-Z][A-Z0-9]{0,15}$/.test(code) || !name || !row[10] ||
        row[11] !== key || !Number.isInteger(row[12]) || row[12] < 0 || seen.has(key)) throw mismatch();
    seen.add(key);
    return {key, period:Number(period), code, name, status:row[10], gid:row[12]};
  }).sort((a,b) => b.period - a.period || a.name.localeCompare(b.name,'zh-Hant'));
}

export function parseMonth(values, entry) {
  const [header,,summary,,stats] = values;
  if (Number(header?.[1]) !== entry.period || header[3] !== entry.code ||
      header[5] !== entry.name || header[7] !== entry.status) throw mismatch();
  checkHeader(summary?.filter((_,i) => i % 2 === 0).slice(0,6),
    ['薪資小計','補助與其他加項','應付金額','扣款合計','實領金額','門診人次']);
  checkHeader(stats?.filter((_,i) => i % 2 === 0).slice(0,3), ['資料核對','開診診數','協助開單']);
  checkHeader(values[7], detailHeader);
  const rows = values.slice(8);
  const lookup = new Map(rows.map(row => [row[0],row]));
  if (rows.length !== 36 || lookup.size !== 36) throw mismatch();
  const issues = [];
  const groups = groupCodes.map(([name,codes]) => {
    const items = codes.map(code => {
      const row = lookup.get(code);
      if (!row?.[1] || !row[15]) throw mismatch();
      if (row[15] !== '完成') issues.push({name:row[1],status:row[15],note:row[14] || ''});
      return {name:row[1], qty:number(row[8]), rate:number(row[9]), pct:number(row[10]), amount:number(row[13])};
    });
    const total = items.every(item => item.amount !== null) ? items.reduce((sum,item) => sum + item.amount,0) : null;
    return {name,items,total};
  });
  return {net:number(summary[9]), subtotal:number(summary[1]), extras:number(summary[3]), gross:number(summary[5]),
    deductions:number(summary[7]), visits:number(summary[11]), sessions:number(stats[3]), assist:number(stats[5]), issues, groups};
}

async function json(url,token,signal) {
  const response = await fetch(url, {headers:{Authorization:'Bearer ' + token},signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if (!response.ok) {
    const message = response.status === 401 ? '登入已到期，請重新登入。' :
      [403,404].includes(response.status) ? '此帳號無法開啟診所薪資表，請核對帳號與 Google 授權。' : 'Google 目前無法讀取資料，請稍後重試。';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
export async function findBook(token,signal) {
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.search = new URLSearchParams({q:"trashed = false and 'me' in owners and mimeType = 'application/vnd.google-apps.spreadsheet' and name = '" + title + "'",
    fields:'nextPageToken,incompleteSearch,files(id,ownedByMe)',spaces:'drive',pageSize:'100'});
  while (true) {
    const result = await json(url,token,signal);
    if (result.incompleteSearch) throw new Error('雲端硬碟搜尋未完成，請重試連線。');
    for (const file of result.files || []) {
      if (!file.ownedByMe || !/^[-\w]+$/.test(file.id)) continue;
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(file.id)));
      if (Array.from(hash,b => b.toString(16).padStart(2,'0')).join('') === fingerprint) return file.id;
    }
    if (!result.nextPageToken) break;
    url.searchParams.set('pageToken',result.nextPageToken);
  }
  throw new Error('這個帳號沒有管理者查詢權限。請登出，再選擇薪資主表擁有者的 Google 帳號。');
}
async function values(id,range,token,signal) {
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id) + '/values/' + encodeURIComponent(range));
  url.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');
  return (await json(url,token,signal)).values || [];
}
export async function getIndex(id,token,signal) {
  return parseIndex(await values(id,"'月結索引'!B5:N",token,signal));
}
export async function getMonth(id,entry,token,signal) {
  const tab = (entry.status === '已核定' ? '封存_' : '月結_') + entry.code + '_' + entry.period;
  return parseMonth(await values(id,"'" + tab + "'!B4:Q47",token,signal),entry);
}
