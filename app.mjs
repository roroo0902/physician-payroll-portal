import {scopes,findBook,getIndex,getMonth} from './data.mjs';

const byId = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:0});
const whole = value => fmt.format(Math.abs(value) < .5 ? 0 : value);
const approx = value => Math.abs(value - Math.round(value)) > 1e-9 ? '≈' : '';
const currency = value => value === null ? '待填' : 'NT$ ' + whole(value);
const qty = value => value === null ? '待填' : approx(value) + whole(value);
const monthLabel = value => String(value).slice(0,4) + ' 年 ' + Number(String(value).slice(4)) + ' 月';
const fields = ['net','subtotal','extras','gross','deductions','sessions','visits','assist','stage','checkStatus'];
let token = '', book = '', entries = [], active, expiry, attempt = 0, authTimer;
let sdkPromise;

function element(tag,content,style) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  if (style) node.className = style;
  return node;
}
function status(message,retry = false) {
  byId('status').textContent = message;
  byId('retry').hidden = !retry;
}
function clearRecord() {
  byId('record').hidden = true;
  for (const id of fields) byId(id).textContent = '';
  for (const id of ['groups','issues']) byId(id).replaceChildren();
  byId('issueDetails').open = false;
  byId('source').removeAttribute('href');
}
function clearIndex() {
  clearRecord();
  entries = [];
  byId('portal').hidden = true;
  byId('doctor').replaceChildren();
  byId('month').replaceChildren();
}
function logout(message = '已登出。') {
  attempt++;
  active?.abort();
  clearTimeout(authTimer);
  clearTimeout(expiry);
  active = null;
  token = book = '';
  clearIndex();
  byId('exit').hidden = true;
  byId('welcome').hidden = false;
  byId('signin').disabled = false;
  status(message);
}
function render(entry,data) {
  byId('netTitle').textContent = entry.status === '已核定' ? '本月實領' : '本月試算實領';
  for (const id of ['net','subtotal','extras','gross','deductions']) byId(id).textContent = currency(data[id]);
  for (const id of ['sessions','visits','assist']) byId(id).textContent = qty(data[id]);
  byId('stage').textContent = monthLabel(entry.period) + ' · ' + entry.status;
  byId('checkStatus').textContent = data.issues.length ? '共 ' + data.issues.length + ' 項需要處理。' : '本月各項均已完成資料核對。';
  byId('issueDetails').hidden = !data.issues.length;
  for (const item of data.issues) {
    const li = element('li');
    li.append(element('span',item.status + '　'),item.name + (item.note ? '｜' + item.note : ''));
    byId('issues').append(li);
  }
  if (data.groups.some(group => group.items.some(item => [item.rate,item.qty,item.amount].some(approx) || approx(item.pct * 100)))) {
    byId('groups').append(element('p','≈ 表示約數。各項與合計分別四捨五入，按原單價計薪。'));
  }
  for (const group of data.groups) {
    const panel = element('details',null,'group');
    const summary = element('summary',group.name);
    summary.append(element('span',currency(group.total),'sum'));
    const table = element('table');
    const header = table.createTHead().insertRow();
    for (const [label,style] of [['項目',''],['數量／費率',''],['金額','num']]) {
      const th = element('th',label,style);
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    for (const item of group.items) {
      const row = body.insertRow();
      const parts = ['數量 ' + qty(item.qty)];
      if (item.rate !== null) parts.push('單價 ' + approx(item.rate) + currency(item.rate));
      if (item.pct !== null) parts.push('抽成 ' + qty(item.pct * 100) + '%');
      row.append(element('td',item.name),element('td',parts.join(' · '),'rate'),element('td',currency(item.amount),'num'));
    }
    panel.append(summary,table);
    byId('groups').append(panel);
  }
  byId('source').href = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(book) + '/edit#gid=' + entry.gid;
  byId('record').hidden = false;
}
function fillMonths(previous) {
  const matches = entries.filter(entry => entry.code === byId('doctor').value);
  byId('month').replaceChildren(...matches.map(entry => new Option(monthLabel(entry.period) + ' · ' + entry.status,entry.key)));
  if (matches.some(entry => entry.key === previous)) byId('month').value = previous;
}
async function load(reloadIndex) {
  if (!token) return;
  active?.abort();
  const controller = new AbortController();
  active = controller;
  const timer = setTimeout(() => controller.abort('timeout'),30000);
  const oldCode = byId('doctor').value, oldMonth = byId('month').value;
  if (reloadIndex) clearIndex(); else clearRecord();
  status('正在讀取薪資表…');
  try {
    const {signal} = controller;
    if (reloadIndex) {
      const id = book || await findBook(token,signal);
      const records = await getIndex(id,token,signal);
      if (active !== controller || signal.aborted) return;
      book = id;
      entries = records;
      if (!entries.length) { status('尚無醫師月結紀錄。可重新讀取主表。',true); return; }
      const doctors = new Map(entries.map(entry => [entry.code,entry.name]));
      byId('doctor').replaceChildren(...Array.from(doctors,([code,name]) => new Option(name,code)));
      if (doctors.has(oldCode)) byId('doctor').value = oldCode;
      fillMonths(oldMonth);
      byId('portal').hidden = false;
    }
    const entry = entries.find(row => row.key === byId('month').value);
    if (!entry) throw new Error('無法識別目前所選的醫師與月份。');
    const data = await getMonth(book,entry,token,signal);
    if (active !== controller || signal.aborted) return;
    render(entry,data);
    status('已載入' + entry.name + '醫師 ' + monthLabel(entry.period) + '的月結資料。');
  } catch (error) {
    if (active !== controller) return;
    clearRecord();
    if (error.status === 401) logout(error.message);
    else if (controller.signal.aborted) status('讀取逾時，請重試連線。',true);
    else status(error instanceof TypeError ? '無法連線至 Google，請檢查網路並重試。' : error.message,true);
  } finally {
    clearTimeout(timer);
  }
}

function sdk() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      sdkPromise = undefined;
      reject(new Error('Google 登入元件未載入，請重試連線。'));
    };
    const timer = setTimeout(fail,15000);
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      if (!window.google?.accounts?.oauth2) { fail(); return; }
      clearTimeout(timer);
      resolve();
    };
    document.head.append(script);
  });
  return sdkPromise;
}
async function prepare() {
  const version = attempt;
  byId('signin').disabled = true;
  status('正在準備 Google 登入…');
  try {
    await sdk();
    if (version !== attempt) return;
    byId('signin').disabled = false;
    status('登入後可選擇醫師與月份。');
  } catch (error) {
    if (version === attempt) status(error.message,true);
  }
}
function signin() {
  if (!window.google?.accounts?.oauth2) { prepare(); return; }
  const version = ++attempt;
  byId('signin').disabled = true;
  status('請在 Google 視窗選擇管理者帳號。');
  const fail = message => {
    if (version !== attempt) return;
    ++attempt;
    clearTimeout(authTimer);
    byId('signin').disabled = false;
    status(message);
  };
  authTimer = setTimeout(() => fail('登入等待逾時，可重新選擇帳號。'),180000);
  try {
    const oauth = window.google.accounts.oauth2;
    const client = oauth.initTokenClient({
      client_id:'148377578736-qm9mnpt69qg009ksfqgvujl0s05dqn7l.apps.googleusercontent.com',
      scope:scopes.join(' '),include_granted_scopes:false,
      callback:response => {
        if (version !== attempt) return;
        if (!response.access_token || !oauth.hasGrantedAllScopes(response,...scopes)) {
          fail('授權未完成。請重新登入並允許唯讀查詢。'); return;
        }
        clearTimeout(authTimer);
        token = response.access_token;
        const duration = Number(response.expires_in) || 3600;
        expiry = setTimeout(() => logout('登入已到期，請重新登入。'),Math.max(1,duration - 15) * 1000);
        byId('welcome').hidden = true;
        byId('exit').hidden = false;
        load(true);
      },
      error_callback:error => fail(error.type === 'popup_failed_to_open' ? '登入視窗未開啟，請允許彈出式視窗後重試。' : '登入視窗已關閉，可重新登入。')
    });
    client.requestAccessToken({prompt:'select_account'});
  } catch { fail('無法開啟 Google 登入，請重新嘗試。'); }
}
byId('signin').addEventListener('click',signin);
byId('exit').addEventListener('click',() => logout());
byId('retry').addEventListener('click',() => token ? load(true) : prepare());
byId('refresh').addEventListener('click',() => load(true));
byId('doctor').addEventListener('change',() => { fillMonths(); load(false); });
byId('month').addEventListener('change',() => load(false));
byId('embedded').hidden = !/Line\//i.test(navigator.userAgent);
window.addEventListener('pagehide',() => logout());
window.addEventListener('pageshow',event => { if (event.persisted) prepare(); });
prepare();
