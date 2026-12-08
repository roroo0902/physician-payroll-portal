import test from 'node:test';
import assert from 'node:assert/strict';
import {findBook, getMonth, parseIndex, parseMonth} from '../data.mjs';

const fields = ['年月','醫師代碼','醫師姓名','開診數','門診人次','薪資小計','應付金額','扣款合計','實領金額','資料核對','月結狀態','醫師年月','分頁編號'];
const detail = ['項目代碼','計薪項目','早｜含開單','午｜含開單','晚｜含開單','早｜純開單','午｜純開單','晚｜純開單','計薪數量','單價／元','抽成率','門檻／上限','核對金額','本項金額','來源／核對說明','資料狀態'];
const entry = {period:203001,code:'TEST',name:'測試',status:'草稿',gid:123};
const codes = 'OPEN ASSIST MED WM1 AM1 DM1 AW1 W1 A1 AWM1 WM26 AM26 DM26 AWM26 AW26 A26 W26 LIMIT TRAUMA INT ACM ACH TRM TRH HERB ACU SELF12 SELF18 THREAD SLIM PILL PARK NHI LAB PLUS MINUS'.split(' ');
function month(status='草稿') {
  const rows = codes.map(code => {
    const row = Array(16).fill(null);
    row[0] = row[1] = code;
    row[15] = '待填';
    return row;
  });
  return [['年月',203001,'醫師代碼','TEST','醫師姓名','測試','月結狀態',status],[],
    ['薪資小計',null,'補助與其他加項',null,'應付金額',null,'扣款合計',null,'實領金額',null,'門診人次'],[],
    ['資料核對','待處理 36 項','開診診數',null,'協助開單'],[],[],detail,...rows];
}
function indexRow(period) {
  return [period,'TEST','測試',null,null,null,null,null,null,'待處理','草稿','TEST｜'+period,123];
}
test('索引依年月排序並略過空列',() => assert.deepEqual(parseIndex([fields,indexRow(203001),[],indexRow(203002)]).map(x=>x.period),[203002,203001]));
test('拒絕重複月份、錯誤年月及欄位變更',() => {
  for (const data of [[fields,indexRow(203001),indexRow(203001)],[fields,indexRow(203013)],[['錯誤欄位']]]) assert.throws(()=>parseIndex(data));
});
test('空白草稿保留待填，零金額有別於空白',() => {
  const rows = month();
  let result = parseMonth(rows,entry);
  assert.equal(result.net,null); assert.equal(result.issues.length,36);
  rows[8][13]=0; rows[8][15]='完成';
  result = parseMonth(rows,entry);
  assert.equal(result.groups[0].total,0); assert.equal(result.issues.length,35);
});
test('資料列重排仍依項目代碼分組',() => {
  const rows=month();
  [rows[8],rows[43]]=[rows[43],rows[8]];
  assert.equal(parseMonth(rows,entry).groups[0].items[0].name,'OPEN');
});
test('拒絕錯月份、缺漏項目、重複項目與文字金額',() => {
  assert.throws(()=>parseMonth(month(),{...entry,period:203002}));
  assert.throws(()=>parseMonth(month().slice(0,-1),entry));
  const rows=month(); rows[9][0]='OPEN'; assert.throws(()=>parseMonth(rows,entry));
  const bad=month(); bad[8][13]='#REF!'; assert.throws(()=>parseMonth(bad,entry));
});
test('核定月份讀取封存分頁，授權僅放在標頭',async t => {
  t.mock.method(globalThis,'fetch',async (url,options) => {
    assert.match(decodeURIComponent(url.pathname),/封存_TEST_203001/);
    assert.equal(options.headers.Authorization,'Bearer qa-only'); assert.equal(options.cache,'no-store'); assert.ok(!url.href.includes('qa-only'));
    return Response.json({values:month('已核定')});
  });
  assert.equal((await getMonth('test-document',{...entry,status:'已核定'},'qa-only')).issues.length,36);
});
test('同名副本與非擁有者無法開啟薪資主表',async t => {
  let pages=0;
  t.mock.method(globalThis,'fetch',async url => {
    pages++;
    return Response.json(url.searchParams.has('pageToken') ? {files:[{id:'fake-copy',ownedByMe:true}]} :
      {files:[{id:'shared',ownedByMe:false}],nextPageToken:'next'});
  });
  await assert.rejects(findBook('qa-only'),/管理者查詢權限/); assert.equal(pages,2);
});
test('Google 授權失效傳回重新登入提示',async t => {
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:401}));
  await assert.rejects(getMonth('fake',entry,'expired'),error=>error.status===401);
});
