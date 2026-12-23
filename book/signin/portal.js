(()=>{
"use strict";
// The live Google API URL is configured at build time only after a separate deployment.
// No credentials or salary records are persisted. Keep preferences in this tab until logout.
const demo=false
const prefs=new Map()
const localStorage={getItem:k=>prefs.get(k)||null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)}
const home='https://roroo0902.github.io/physician-payroll-portal/book/'
const api='https://script.google.com/macros/s/AKfycbw18-EPS43_Bh74M2hzcaMmayfmkwT0dMOy-AFTMR4zCDqesK4fl8fu5g7rk0f2DePTRw/exec'
const clientId='148377578736-qm9mnpt69qg009ksfqgvujl0s05dqn7l.apps.googleusercontent.com'
let key='',session='',once='',proof='',expireTimer,initialised=false,serial=0,ended=false
function loginPage(){
 return '<article class="login"><main><div class="gate"><div>瑞恩中醫診所</div><h1>醫師薪資簿</h1></div>'+
  '<section><div class="line">'+pic(3)+'<div><h2>Google 帳號登入</h2><small>請選擇診所登記的帳號</small></div></div>'+
  '<div id="google-button"></div><p id="login-status" role="status" aria-live="polite">正在準備登入…</p>'+
  '<button class="btn" id="browser-copy" type="button" hidden>複製登入網址</button><p id="browser-address" hidden></p>'+
  '<button class="btn" id="retry" type="button" hidden>重新登入</button>'+
  '<a class="row" href="'+home+'" rel="noreferrer">返回薪資簿入口</a></section>'+
  '<div class="caption">'+icon('lock')+'薪資僅供本人及授權管理者查閱</div></main></article>'
}
function statusLogin(text,retry=false){
 if(!el('login-status'))return
 el('login-status').textContent=text
 if(retry){
  el('google-button').replaceChildren()
  el('retry').hidden=false
  el('retry').onclick=()=>location.replace('./')
 }
}
async function apiCall(request,leaving=false){
 const a=new AbortController()
 const timeout=setTimeout(()=>a.abort(),32000)
 try{
  const response=await fetch(api,{
   method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},
   body:JSON.stringify(request),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   mode:'cors',redirect:'follow',signal:a.signal,keepalive:leaving
  })
  const url=new URL(response.url)
  if(!response.ok||url.protocol!=='https:'||!['script.google.com','script.googleusercontent.com'].includes(url.hostname))throw Error()
  return await response.json()
 }catch{
  throw Error(request.command?'暫時無法確認操作結果。請重新整理並核對紀錄，請勿重複送出。':'暫時無法連線，請重新登入。')
 }finally{clearTimeout(timeout)}
}
function loadButton(){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  const timer=setTimeout(reject,14500)
  s.src='https://accounts.google.com/gsi/client'
  s.onload=()=>{clearTimeout(timer);resolve()}
  s.onerror=()=>{clearTimeout(timer);reject()}
  document.head.appendChild(s)
 })
}
function needsBrowser(){
 const ua=navigator.userAgent
 const apple=/iP(hone|od|ad)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const embedded=/Line\/|FBAN\/|FBAV\/|FB_IAB\/|MicroMessenger|Instagram|;\s*wv\)/i.test(ua)||
   (apple&&/AppleWebKit/i.test(ua)&&!/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(ua)&&!navigator.standalone)
 if(!embedded)return false
 const browser=apple?'Safari':'預設瀏覽器'
 statusLogin(apple?'請點右下角的指南針，或將登入網址貼到 Safari。':'請在 App 選單選「使用預設瀏覽器開啟」，再登入 Google。')
 const btn=el('browser-copy'),addr=el('browser-address'),fixed=home+'signin/'
 btn.hidden=false
 btn.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(fixed)
   addr.hidden=true
   statusLogin('已複製。請在'+browser+'貼上網址。')
  }catch{
   statusLogin('請長按下方網址複製，貼到'+browser+'後登入。')
   addr.textContent=fixed
   addr.hidden=false
   const selection=window.getSelection(),range=document.createRange()
   range.selectNodeContents(addr)
   if(selection){selection.removeAllRanges();selection.addRange(range)}
  }
 }
 return true
}
async function prepareGmail(){
 if(initialised){statusLogin(ended?'已登出。本頁的薪資資料已清除。':'驗證已結束。',true);return}
 initialised=true
 if(window.top!==window.self||!window.isSecureContext){statusLogin('請在 Safari 或其他瀏覽器開啟薪資簿。',true);return}
 if(needsBrowser())return
 try{
  key=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('')
  const marker=serial
  const [begin]=await Promise.all([apiCall({action:'begin',clientKey:key}),loadButton()])
  if(serial!==marker)return
  if(!begin.ok||!/^[a-f0-9]{64}$/.test(begin.nonce))throw Error()
  once=begin.nonce
  const g=window.google.accounts.id
  g.initialize({client_id:clientId,auto_select:false,button_auto_select:false,nonce:once,ux_mode:'popup',callback:result=>{
    if(serial!==marker||!once||busy||!result.credential||session||proof)return
    clearTimeout(expireTimer)
    el('google-button').replaceChildren()
    statusLogin('正在核對登入帳號…')
    proof=result.credential
    call()
  }})
  const node=el('google-button')
  g.renderButton(node,{type:'standard',theme:'outline',text:'signin_with',size:'large',shape:'rectangular',locale:'zh_TW',width:Math.min(Math.max(200,node.clientWidth-20),350)})
  statusLogin('已登入多個帳號？按上方按鈕即可選擇其他帳號，無須先登出。')
  setTimeout(()=>{
   if(serial===marker&&once&&!busy&&!node.childElementCount)
    statusLogin('Google 登入按鈕未載入。請重新登入，或在一般瀏覽器開啟。',true)
  },12000)
  expireTimer=setTimeout(()=>{once='';statusLogin('登入已逾時，請重新開始。',true)},270000)
 }catch{statusLogin('暫時無法連線至登入服務。請重新登入或返回入口。',true)}
}
function startAuth(){}
function forgetLogin(){
 const previous=session,clientKey=key
 clearTimeout(expireTimer)
 serial++;session=key=once=proof=''
 ended=!!previous
 prefs.clear()
 try{window.google?.accounts?.id?.disableAutoSelect()}catch{}
 if(previous)apiCall({action:'logout',session:previous,clientKey},true).catch(()=>{})
}
async function transport(command){
 const marker=serial,newLogin=!!proof
 if(!newLogin&&!session)throw Error('登入已失效，請重新登入。')
 const request=newLogin?{action:'signin',credential:proof,nonce:once,clientKey:key}:
    {action:'query',session,clientKey:key,command}
 proof=once=''
 const answer=await apiCall(request)
 if(marker!==serial)throw Error('登入已失效。')
 if(!answer.ok){
  if(answer.kind==='input'&&command&&typeof answer.message==='string')throw Error(answer.message)
  throw Error('無法確認身分，可能未登記或登入已失效。請使用診所登記的帳號重新登入。')
 }
 if(newLogin){
  if(!/^[0-9a-f]{64}$/.test(answer.session))throw Error('登入已失效。')
  session=answer.session
  expireTimer=setTimeout(()=>{logout();notify('登入已逾時，請重新驗證。')},30*60000)
 }
 return answer.data
}
window.addEventListener('pagehide',()=>{
 if(session||key){logout();notify('')}
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('./')})

// Pure payroll domain. All money values use two decimal places.
function calc_(input, rule) {
  const money = n => Math.round(n * 100) / 100
  function check(n,count=false,negative=false) {
    if (!Number.isFinite(n)|| Math.abs(n)>1e8 || (!negative && n<0) || (count? !Number.isInteger(n):money(n)!==n)) throw Error('請填有效數值，人次與診次須為非負整數')
    return n
  }
  const {visits,orders,internal,injury,both,adjust,lines,reason}=input
  ;[visits,orders,internal,injury,both].forEach(n=>check(n,true))
  check(adjust,false,true)
  if(!rule)throw Error('請先設定該月適用的醫師薪資參數')
  if(!Array.isArray(lines)||lines.length>80||!String(reason||'').trim()||String(reason).length>300)throw Error('請填寫核對依據或異動原因')
  const total=internal+injury+both
  if(!visits && total)throw Error('有門診人次但沒有開診次數')
  const items=[['開診費',visits,rule.session],['協助開單',orders,rule.order],...lines].map(([label,q,p])=>{
    if(typeof label!=='string'||!label.trim()||label.length>80)throw Error('請確認項目名稱')
    return [label,check(q),money(q*check(p,false,true)),p]
  })
  if(adjust)items.push(['其他加減項',1,adjust,adjust])
  const gross=check(money(items.reduce((s,x)=>s+x[2],0)))
  const insurance=check(rule.insurance)
  const net=check(money(gross-insurance))
  return {visits,orders,internal,injury,both,total,avg:visits?Math.round(total/visits):0,gross,insurance,net,items,reason:String(reason).trim(),rule:rule.ym,issues:[]}
}
// Month and day keys represent clinic dates. Use UTC arithmetic only, never the
// local time of the browser, Apps Script worker or spreadsheet.
function clinicDay_(day) {
  if(typeof day!=='string'||!/^20\d\d-\d\d-\d\d$/.test(day))return false
  const d=new Date(day+'T00:00:00Z')
  return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===day
}
function dutyPending_(ym,today){
  if(!clinicDay_(today)||!clinicDay_(ym+'-01'))return true
  const [y,m]=ym.split('-').map(Number)
  return today<new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)
}
function dutyMonth_(s,ym){
  const failure=errors=>({mode:'error',errors,byId:{}})
  if(!s||!clinicDay_(ym+'-01')||s.error)return failure([s?.error||'請確認試算月份'])
  const {people,week,start,fee,changes}=s
  const ids=Object.keys(people||{}),known=id=>ids.includes(id)
  if(!ids.length||!Number.isFinite(fee)||fee<=0||fee>1e8||Math.round(fee*100)/100!==fee||
     (start!==''&&!clinicDay_(start))||!Array.isArray(week)||week.length!==18||!Array.isArray(changes)||
     week.some(w=>!Array.isArray(w)||new Set(w).size!==w.length||w.some(id=>!known(id))))
    return failure(['請確認醫師班表的日期、醫師、節次與單價'])
  const [year,month]=ym.split('-').map(Number)
  const end=new Date(Date.UTC(year,month,0)).getUTCDate()
  const mode=!start?'preview':start.slice(0,7)>ym?'before':start>ym+'-01'?'partial':'active'
  if(mode==='before')return {mode,errors:[],byId:{}}
  const first=mode==='partial'?+start.slice(-2):1
  const byId={},plan=new Map(),gone=new Map(),taken=new Map(),errors=[]
  for(const id of ids)byId[id]={ym,fee,slots:[],planned:0,off:0,away:0,cover:0,count:0,amount:0}
  for(let n=first;n<=end;n++){
    const dow=(new Date(Date.UTC(year,month-1,n)).getUTCDay()+6)%7
    if(dow===6)continue
    for(let k=0;k<3;k++)plan.set(n+'-'+k,week[dow*3+k])
  }
  for(const {day,shift,from,kind,to,row} of changes){
    const invalid=why=>errors.push('代診休診第 '+row+' 列：'+why)
    if(!clinicDay_(day)){invalid('請填有效日期');continue}
    if(day.slice(0,7)!==ym)continue
    const key=Number(day.slice(-2))+'-'+shift,regular=plan.get(key)||[]
    if(start&&day<start){invalid('早於班表生效日');continue}
    if(![0,1,2].includes(shift)||!known(from)||!['代診','休診'].includes(kind)){invalid('請核對班別、原醫師和異動');continue}
    if(!regular.includes(from)){invalid('原醫師本節無班');continue}
    const original=key+':'+from,other=key+':'+to
    if(gone.has(original)){invalid('同一節已有異動');continue}
    if(kind==='休診'){
      if(to){invalid('休診請清空代診醫師');continue}
      gone.set(original,'off')
    }else{
      if(!known(to)||from===to){invalid('請選其他代診醫師');continue}
      if(regular.includes(to)||taken.has(other)){invalid('代診醫師本節已有班');continue}
      gone.set(original,'away')
      taken.set(other,true)
    }
  }
  if(errors.length)return failure(errors)
  // Stable chronological order makes comparison independent of the order of
  // exception rows. Keep counterparties and internal notes out of snapshots.
  for(const [key,regular] of plan){
    const [n,shift]=key.split('-').map(Number)
    for(const id of ids){
      const r=byId[id],slot=key+':'+id
      let kind
      if(regular.includes(id)){r.planned++;kind=gone.get(slot)||'on'}
      else if(taken.has(slot))kind='cover'
      else continue
      if(kind!=='on')r[kind]++
      if(kind==='on'||kind==='cover')r.count++
      r.slots.push([n,shift,kind])
    }
  }
  for(const r of Object.values(byId))r.amount=Math.round(r.count*fee*100)/100
  return {mode,errors,byId}
}
// Existing source-only history keeps its actual aggregate, without guessing dates.
function dutyReview_(schedule,id,ym,prior) {
  if(!schedule)return prior?.duty?{problem:'找不到醫師班表，請核對分頁'}:null
  const month=dutyMonth_(schedule,ym)
  const personal=month.byId[id]
  if(month.mode==='error')return {problem:month.errors[0]}
  if(month.mode==='before'||month.mode==='preview'){
    if(prior&&!prior.duty)return null
    return {problem:month.mode==='before'?'此月份早於班表生效日':'請先在醫師班表填入生效日，再核對開診費',personal}
  }
  if(month.mode==='partial')return {problem:'此月份為月中生效，需另核對前段出診，不可用部分節數結算全月',personal}
  if(!personal)return {problem:'請確認班表中有這位醫師'}
  return {personal}
}
// Keep the revision basis an ordered list. Both Google bridges preserve arrays.
// Only the logged-in management view receives per-shift source data.
function orderReview_(source,id,ym,prior){
  if(!source||source.ym!==ym){
    return prior?.orderBasis?{problem:'請確認協助開單來源，原草稿已連結月報'}:null
  }
  const basis=source.byId?.[id]
  if(source.error||!basis)return {problem:source.error||'請確認協助開單的醫師代碼'}
  const [through,rate,items]=basis,split=[0,0,0]
  for(const [,shift,n] of items)split[shift]+=n
  const count=split[0]+split[1]+split[2]
  return {basis,through,rate,count,split,shifts:items.length,amount:Math.round(count*rate*100)/100,
    complete:!dutyPending_(ym,through)}
}
function orderHold_(source,record){
  if(!record||record.published)return ''
  const review=orderReview_(source,record.id,record.ym,record)
  if(!review)return ''
  if(review.problem)return review.problem
  if(!review.complete)return '請先補齊全月協助開單資料，再核對並發布。'
  if(JSON.stringify(record.orderBasis)!==JSON.stringify(review.basis)||record.orders!==review.count||
    JSON.stringify(record.items?.[1])!==JSON.stringify(['協助開單',review.count,review.amount,review.rate]))
    return '資料已變更，請重新核對協助開單並儲存草稿。'
  return ''
}
function repeatsOrders_(lines){
  return Array.isArray(lines)&&lines.some(line=>{
    const label=String(line?.[0]||'').normalize('NFKC').replace(/[\s\p{Cf}\p{P}\p{S}\uFE00-\uFE0F]/gu,'')
    return /協助開單|開單(?:費|抽成|獎金)|^(?:(?:\d+年)?\d+月)?(?:每次)?開單$/.test(label)
  })
}

// Markup shared by the live portal and the local demonstration.
const glyphs={
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  eye:'<path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.25"/>',
  hidden:'<path d="m3 3 18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 6M10 10a3 3 0 0 0 4 4"/>',
  check:'<path d="M4 13l5 5L20 6"/>',
  cover:'<path d="M12 4v16M4 12h16"/>',
  away:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  off:'<path d="m5 5 14 14M19 5 5 19"/>',
  refresh:'<path d="M20 10a8 8 0 1 0-.4 5M20 4v6h-6"/>',
  logout:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>'
}
function icon(key){
 return '<svg class="symbol" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[key]+'</svg>'
}
function payTotal(title,amount,art=7){
 const long=!hide&&dollar(amount).length>10
 const toggle='<button type="button" class="mask-pay" aria-label="'+(hide?'顯示':'隱藏')+'本頁金額" data-click="toggleMask()">'+icon(hide?'hidden':'eye')+'</button>'
 return '<div class="pay-label">'+title+toggle+'</div>'+(long?'':pic(art))+
   '<div class="num'+(long?' long':'')+'">'+dollar(amount)+'</div>'
}
function toggleMask(){
 hide=!hide
 go(page)
}
// Only a single, validated snapshot is needed here. The doctor view never
// receives the roster, a colleague's ID, or the reason for an exception.
function dutyCalendar(person,label){
 const {ym:month,fee,slots,planned,off,away,cover,count,amount}=person
 const [year,mo]=month.split('-').map(Number)
 const end=new Date(Date.UTC(year,mo,0)).getUTCDate()
 const first=(new Date(Date.UTC(year,mo-1,1)).getUTCDay()+6)%7
 const states={on:'上診',cover:'代診',away:'被代診',off:'休診'}
 const shifts=['早','午','晚'],times=['08:30–12:00','14:30–18:30','18:30–21:30']
 function badge(status,text,alt){
   return '<span class="duty-chip '+status+'"'+(alt?' role="img" aria-label="'+esc(alt)+'" title="'+esc(alt)+'"':'')+'>'+icon(status==='on'?'check':status)+text+'</span>'
 }
 const legend='<div class="duty-key">'+Object.entries(states).map(([key,value])=>badge(key,value)).join('')+'</div>'
 const days=Array.from({length:end+1},()=>[])
 const changes=[]
 for(const [day,shift,status] of slots){
   const title=mo+' 月 '+day+' 日 '+shifts[shift]+'診 '+times[shift]+' '+states[status]
   days[day].push(badge(status,shifts[shift],title))
   if(status!=='on')changes.push(row(mo+'/'+day+'　'+shifts[shift]+'診',badge(status,states[status])))
 }
 const pad=n=>'<span class="duty-space" aria-hidden="true"></span>'.repeat(n)
 let grid=[...'一二三四五六日'].map(v=>'<div class="duty-dow">'+v+'</div>').join('')+pad(first)
 for(let i=1;i<=end;i++)grid+='<div class="duty-day'+(days[i].length?'':' empty')+'"><span>'+i+'</span>'+days[i].join('')+'</div>'
 grid+=pad((7-(first+end)%7)%7)
 const metrics=[['固定',planned],['休診','−'+off],['被代診','−'+away],['代診','+'+cover]].map(([k,n])=>'<div>'+k+'<b>'+n+'</b></div>').join('')
 const detail='<details class="duty-detail"><summary>班別時間與異動明細（'+changes.length+'）</summary>'+
    times.map((t,k)=>row(shifts[k]+'診',t)).join('')+(changes.length?changes.join(''):note('本月沒有代診或休診'))+'</details>'
 return sec('<div class="duty-total"><div><span>'+esc(label)+'</span><strong>'+count+' 節</strong></div><div><span>開診費 · 每節 '+dollar(fee)+'</span><strong>'+dollar(amount)+'</strong></div></div>'+
   '<div class="duty-metrics">'+metrics+'</div>'+legend+'<div class="duty-grid" role="group" aria-label="'+date(month)+'出診月曆">'+grid+'</div>'+
   '<p class="duty-caption">上診、代診計費。被代診、休診不計費。</p>'+detail,'duty-wrap')
}
function openRoster(){
 if(!state?.admin||!state.duty)return
 editorMonth=state.duty.preview||ym
 go(20)
}
function rosterLink(){
 return state.admin&&state.duty?btn('班表與開診費','openRoster()','row'):''
}
function orderCard(review){
 if(!review)return ''
 if(review.problem)return note(esc(review.problem)+'。請核對總表後重新整理。')
 const {through,complete,count,rate,amount,split,shifts,basis}=review
 const [,m,d]=through.split('-').map(Number)
 const period=m+'/1–'+m+'/'+d
 const dateLabel='<span class="order-date'+(complete?' complete':'')+'">'+period+' · '+(complete?'全月待核對':'期中試算')+'</span>'
 const price='<div class="order-cost"><span>'+count+' 人次 × '+dollar(rate)+'</span><b>'+dollar(amount)+'</b></div>'
 const detail=basis[2].map(([day,j,n])=>row(m+'/'+day+'　'+'早午晚'[j]+'診',n+' 人次')).join('')
 const more=detail?'<details><summary>逐日明細（'+shifts+' 個時段）</summary>'+detail+'</details>':''
 const link=basis[3]==='月結試算'?'<span>全月試算 第 '+basis[4]+' 版</span>':state.ordersUrl?'<a href="'+esc(state.ordersUrl)+'" target="_blank" rel="noopener">看診彙總 ↗</a>':''
 const counts=split.map((n,j)=>'<div>'+'早午晚'[j]+'診 <b>'+n+'</b></div>').join('')
 return sec('<div class="order-head"><h3>協助開單</h3>'+dateLabel+'</div>'+price+'<div class="order-split">'+counts+'</div>'+
  (complete?'':'<p>僅計至 '+m+'/'+d+'，補齊全月資料後才能發布。</p>')+link+more,'order-summary')
}
function rosterPreview(docs){
 const s=state.duty
 if(!s)return note('請確認醫師班表及代診休診分頁。')+jump('返回管理總覽',10)
 const result=dutyMonth_(s,editorMonth),person=result.byId[id]
 const ctrl=sec('<label>排班醫師<select aria-label="排班醫師" data-change="switchDoctor(this.value)">'+options(docs,id)+'</select></label>'+
   '<label>試算月份<input type="month" value="'+esc(editorMonth)+'" data-change="if(this.value)editorMonth=this.value;go(page)"></label>')
 const links=state.dutyUrl&&state.changesUrl?'<div class="duty-links"><a href="'+esc(state.dutyUrl)+'" target="_blank" rel="noopener">固定班與生效日 ↗</a><a href="'+esc(state.changesUrl)+'" target="_blank" rel="noopener">代診、休診登記 ↗</a></div>':''
 const hints={error:result.errors.map(esc).join('<br>'),preview:'尚未填生效日。請在「醫師班表」E3 填入日期，這裡先顯示預估節數。',before:'該月早於生效日，保留既有薪資紀錄。',partial:'班表於 '+esc(s.start)+' 生效。僅列生效後班次，需另核對月初的出診，暫不結算全月。',active:'請核對當月的代診與休診。修改表格後請重新整理，確認後再建立薪資草稿。'}
 return ctrl+links+orderCard(editorAssist())+note(hints[result.mode])+(person?dutyTiming(editorMonth)+dutyCalendar(person,'試算出診'):'')+
   (result.mode==='active'&&person?btn('核對並輸入薪資','go(12)'):'')+jump('返回管理總覽',10)
}
function dutyTiming(month){
 return state.duty&&dutyPending_(month,state.duty.today)?note('整月試算含尚未到診的班次。可先存草稿，月底核對後才能發布。'):''
}
function verifyRoster(review){
 if(!review)return ''
 if(review.problem)return note(esc(review.problem))+jump('檢視當月班表',20)
 return dutyTiming(review.personal.ym)+dutyCalendar(review.personal,'待核對出診')+
   '<label class="mail-check duty-verify"><input type="checkbox" id="duty-checked">我已核對本月出診、代診與休診</label>'
}
function confirmAction(op,name,m,extra,approved){
 const title=verbs[op],person=esc(name)
 const month=['account','invite'].includes(op)?'':date(m)
 const contact=extra.to||extra.email
 const confirmLabel=op==='publish'?'確認發布':extra.to?'確認寄送':op==='confirm'?'確認薪資':op==='ask'||op==='reply'?'確認送出':'確認儲存'
 const calendar=op==='publish'&&extra.expected&&JSON.parse(extra.expected).duty
 const hint=op==='publish'?(calendar?'請確認本月實際出診共 '+calendar.count+' 節。發布後本人可查閱月曆與薪資。':'發布後，該醫師就能查閱這個月份的薪資。'):op==='invite'?'請核對姓名與 Gmail。醫師須使用本人帳號登入。':op==='confirm'?'送出後會記錄本次確認時間。':''
 const box=document.createElement('dialog')
 if(typeof box.showModal!=='function'){
   if(confirm([title,name,month,contact].filter(Boolean).join('\n')+'？'))approved()
   return
 }
 box.className='confirm-box'
 box.setAttribute('aria-labelledby','action-title')
 box.setAttribute('aria-describedby','action-summary')
 box.innerHTML='<div class="action-heading">'+pic(extra.to?3:7)+'<h2 id="action-title">'+title+'</h2></div>'+
   '<div id="action-summary"><div class="action-info"><b>'+person+'</b>'+(month?'　'+esc(month):'')+
   (contact?'<div class="address">'+esc(contact)+'</div>':'')+'</div>'+
   (hint?'<p>'+hint+'</p>':'')+(extra.to?'<div class="identity">'+icon('mail')+'信件不含薪資金額</div>':'')+'</div>'+
   '<div class="actions"><button type="button" class="btn white" autofocus>取消</button><button type="button" class="btn">'+confirmLabel+'</button></div>'
 root.appendChild(box)
 const dismiss=()=>{box.close();box.remove()}
 box.oncancel=e=>{e.preventDefault();dismiss()}
 box.querySelector('.white').onclick=dismiss
 box.querySelector('.btn:not(.white)').onclick=()=>{
   if(!box.open||busy||!box.isConnected)return
   dismiss()
   approved()
 }
 box.showModal()
}
function monthControl(ms,current){
 const i=ms.indexOf(current)
 function move(delta,label,key){
   const next=ms[i+delta]
   const action=next?' data-click="choose(selectedDoctor(),\''+next+'\',page)"':' disabled'
   return '<button type="button" aria-label="'+label+'"'+action+'>'+icon(key)+'</button>'
 }
 return '<div class="month">'+move(-1,'上一個薪資月份','left')+
   '<select aria-label="薪資月份" data-change="choose(selectedDoctor(),this.value,page)">'+options(ms.map(m=>[m,date(m)]),current)+'</select>'+
   move(1,'下一個薪資月份','right')+'</div>'
}
function doctorSwitcher(){
 const people=Object.entries(state.names)
 return '<label class="switcher">'+icon('user')+'切換醫師<select aria-label="切換醫師" data-change="viewDoctor(this.value)">'+options(people,id)+'</select></label>'
}
function viewDoctor(next){
 const rows=state.records.filter(r=>r.id===next)
 choose(next,rows.some(r=>r.ym===ym)?ym:newest(rows),page)
}
function welcomeDoctor(){
 return sec('<div class="welcome-art">'+pic(5,false)+'</div><div class="identity">'+icon('check')+'已驗證本人 Gmail</div>'+
   '<h3>尚無已發布薪資</h3><p>診所發布後，您可以在這裡查看薪資明細與門診紀錄。</p>'+
   jump('查看登入帳號',6),'empty-pay')
}
function doctorRow(r){
 const content='<span class="doctor-name">'+esc(r.name)+'</span><b>'+dollar(r.net)+'</b>'+chip(r)
 return btn(content,"choose('"+r.id+"',ym,11)",'row doctor-line')
}
function manageAccounts(docs){
 const ownerLinks=state.sheet?'<a href="'+esc(state.sheet)+'" target="_blank" rel="noopener">開啟月薪資料 ↗</a>':''
 const link=state.registryUrl?'<a href="'+esc(state.registryUrl)+'" target="_blank" rel="noopener">編輯登記表 C 欄 ↗</a>':''
 const text=link?'核對姓名及信箱後再寄送。清空登記信箱即可停用該醫師的後續查詢。':'如需變更醫師登入信箱，請由診所擁有者更新登記表。'
 const accounts=docs.map(([d,name])=>{
   const email=state.accounts[d]
   return '<div class="contact">'+row(esc(name),'<span class="chip '+(email?'':'gold')+'">'+(email?'已登記':'待核對')+'</span>')+
     (email?'<div class="address">'+esc(email)+'</div>'+btn(icon('mail')+'寄送啟動邀請',"send('invite',{to:state.accounts['"+d+"']},17,'"+d+"')",'btn white'):'<small>未登記或資料異常</small>')+'</div>'
 }).join('')
 return sec('<div class="identity">'+icon('check')+'管理者</div><div class="address">'+esc(state.user)+'</div>'+
   rosterLink()+jump('醫師薪資參數',13)+jump('發布管理',15)+jump('薪資提問',16)+jump('異動紀錄',18)+ownerLinks)+
   sec(h('醫師 Gmail 登記')+link+note(text)+accounts)+deliveryLog()
}

const el=id=>document.getElementById(id),root=el('root')
let state=null,page=1,id='',ym='',busy=false,hide=false,editorMonth='',mode='all'
const titles=['','登入','我的薪資','薪資計算明細','門診分析','年度統計','個人設定','薪資單預覽','確認薪資','提出疑問','全體薪資總覽','醫師薪資紀錄','薪資輸入','醫師薪資參數','薪資核對','發布薪資','薪資提問','帳號與權限','異動紀錄','出診月曆','班表與開診費']
const verbs={invite:'寄送啟動邀請',remind:'補寄薪資通知',account:'帳號設定',rule:'更新參數',draft:'儲存草稿',publish:'發布薪資',ask:'提出疑問',reply:'回覆提問',confirm:'確認薪資'}
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const dollar=n=>hide?'••••':Number.isFinite(n)?'$'+n.toLocaleString('zh-TW',{maximumFractionDigits:2}):'—'
const date=v=>v?(+v.slice(0,4)-1911)+' 年 '+Number(v.slice(5))+' 月':'尚無月份'
const pic=(k,h=true)=>'<span class="pic '+(h?'herb':'')+'" style="--x:'+k%3*50+'%;--y:'+Math.floor(k/3)*50+'%"></span>'
const btn=(t,fn,c='btn')=>'<button type="button" class="'+c+'" data-click="'+esc(fn)+'">'+t+'</button>'
const jump=(t,n)=>btn(t,'go('+n+')','row')
const row=(t,v)=>'<div class="row"><span>'+t+'</span><b>'+v+'</b></div>'
const sec=(html,c='')=>'<section class="'+c+'">'+html+'</section>'
const h=t=>'<h3>'+t+'</h3>',note=t=>'<div class="note">'+t+'</div>'
const field=(k,t,v='',type='number')=>'<label>'+t+'<input id="'+k+'" type="'+type+'" value="'+esc(v)+'" step="0.01"></label>'
const readonly=(k,t,v)=>field(k,t,v).replace('<input ','<input readonly aria-readonly="true" ')
const val=k=>el(k).value.trim(),num=k=>val(k)===''?NaN:Number(val(k))
const options=(items,v)=>items.map(([key,label])=>'<option value="'+esc(key)+'" '+(v===key?'selected':'')+'>'+esc(label)+'</option>').join('')
const select=(items,v,fn)=>'<select data-change="'+esc(fn)+'">'+options(items,v)+'</select>'
const status=r=>r.confirmed?'已確認':r.published?'已發布':r.issues.length?'待核對':r.draft?'草稿':'尚未發布'
const chip=r=>'<span class="chip '+(r.issues.length?'orange':r.published?'':'gold')+'">'+status(r)+'</span>'
const tally=(rs,k)=>rs.reduce((s,x)=>s+x[k],0)
const newest=rs=>rs.map(r=>r.ym).sort().pop()||''
const rulesFor=(d,m)=>state.rules.filter(r=>r.id===d&&r.ym<=m).sort((a,b)=>b.ym.localeCompare(a.ym)||b.rev-a.rev)
function notify(msg){
 const banner=el('notice')
 banner.textContent=msg;banner.hidden=!msg
 root.style.setProperty('--notice-height',banner.offsetHeight+'px')
}
function logout(){if(!demo)forgetLogin();epoch++;state=null;id=ym=editorMonth='';hide=false;mode='all';go(1)}
let epoch=0
async function call(cmd=null,target=page,role){
 if(busy)return
 busy=true;document.body.classList.add('busy');notify('正在核對資料…')
 const ticket=++epoch
 try{
  const data=await transport(cmd,role)
  if(ticket!==epoch)return
  if(!state){id=Object.keys(data.names)[0];ym=newest(data.records);target=data.admin?10:2;hide=false;try{hide=localStorage.getItem('mask:'+data.user)==='1'}catch{}}
  if(!demo&&state&&(state.user!==data.user||state.admin!==data.admin)){
   logout();notify('帳號或權限已變更，請重新登入。');return
  }
  if(demo&&state?.admin!==data.admin){trail.length=0;currentView=null;pendingOnly=false}
  edits=new WeakMap()
  state=data
  if(cmd?.op==='draft')ym=cmd.ym
  if(!state.names[id])id=Object.keys(state.names)[0]
  if(!ym)ym=newest(data.records)
  go(target)
  if(cmd)notify((data.mailResult?((cmd.op==='publish'?'薪資已發布，':'')+data.mailResult):verbs[cmd.op]+'已完成'))
 }catch(e){
  if(ticket!==epoch)return
  const message=String(e.message||e).replace(/^Error: /,'')
  if(!cmd||!state?.admin||/已失效|帳號不一致|限診所帳號|無查詢或操作權限/.test(message))logout()
  notify(message)
 }
 finally{busy=false;document.body.classList.remove('busy')}
}
function send(op,extra={},target=page,d=id,m=ym){
 if(busy||!state||root.querySelector('dialog[open]'))return
 const command={op,id:d,ym:m,version:state.version,...extra}
 confirmAction(op,state.names[d],m,extra,()=>call(command,target))
}
// Only the current login can navigate these views. Nothing goes into browser history or storage.
const trail=[]
let currentView=null,pendingOnly=false,edits=new WeakMap()
// Keep unsent form entries only until a refresh, operation or logout. Never restore approvals.
function keepEdits(view){
 if(![9,12,13,16].includes(view.n))return
 const fields=[...root.querySelectorAll('main textarea[id], main input[type=number][id]:not([readonly])')]
 const lines=el('lines')?[...el('lines').querySelectorAll('.entry')].map(entry=>[...entry.querySelectorAll('input')].map(i=>i.value)):null
 if(fields.length)edits.set(view,{values:fields.map(i=>[i.id,i.value]),lines})
}
function resumeEdits(view){
 const draft=edits.get(view)
 if(!draft||view.id!==id||view.ym!==ym||view.editorMonth!==editorMonth)return
 for(const [key,value] of draft.values){
  const input=el(key)
  if(input&&!input.readOnly)input.value=value
 }
 if(draft.lines&&el('lines'))el('lines').innerHTML=draft.lines.map(entry).join('')
}
function backPage(){
 if(busy||!state||root.querySelector('dialog[open]'))return
 const last=trail.pop()
 if(!last)return
 id=Object.hasOwn(state.names,last.id)?last.id:Object.keys(state.names)[0]
 ym=last.ym;editorMonth=last.editorMonth;mode=last.mode;pendingOnly=last.pendingOnly
 go(last.n,last)
}
function filterReview(){
 if(!state?.admin||page!==14)return
 pendingOnly=!pendingOnly
 go(14)
}
function pendingReview(){
 if(state?.admin)go(14,null,true)
}
function go(n,back,pending=false){
 if(!state)n=1
 if(n===20&&!state?.admin)n=2
 page=n;notify('')
 if(n===1){
  trail.length=0;currentView=null;pendingOnly=false;edits=new WeakMap()
  root.innerHTML=loginPage();window.scrollTo(0,0)
  if(!demo)prepareGmail()
  return
 }
 const previous=trail[trail.length-1]
 if(!back&&!busy&&previous?.n===n&&previous.ym===ym&&[14,15].includes(n)&&[14,15].includes(currentView?.n))return backPage()
 const repeat=currentView?.n===n
 const leaving=currentView&&(repeat||!back)?{...currentView,y:window.scrollY,
  expanded:[...root.querySelectorAll('main details')].map(d=>d.open)}:null
 if(!back&&!repeat&&leaving){
  if(!busy)keepEdits(leaving)
  trail.push(leaving)
  if(trail.length>60)trail.shift()
  if(n===14)pendingOnly=pending
 }
 const a=state.admin,labels=a?['總覽','薪資','核對','管理']:['薪資','門診','年度','個人'],dest=a?[10,12,14,17]:[2,4,5,6]
 const active=a?(n===12||n===13||n===20?1:n===14||n===15?2:n>=16||n===6?3:0):(n>=4&&n<=6?n-3:0)
 let k=[0,0,4,1,4,0,4,1,6,7,5,6,1,3,7,6,7,8,8,4,3][n],plant=(n+1)%3
 const header=trail.length?subHeader(n,k):'<header><div><div class="brand">瑞恩中醫　'+(demo?'演練':a?'管理者':'醫師')+'</div><h2>'+titles[n]+'</h2><div class="tag">'+(a&&[10,14,15,16,17,18].includes(n)?'院務管理':esc(state.names[id]))+'</div></div>'+pic(k,[4,11,13,14,18].includes(n))+pic(plant).replace('pic herb','pic herb accent')+'<span class="sample">'+['人參','菊花','枸杞'][plant]+'</span></header>'
 const foot='<footer>'+dest.map((v,j)=>btn(pic((a?[3,7,6,5]:[7,2,1,4])[j],a?j===1:j===0)+labels[j],'go('+v+')',active===j?'on':'')).join('')+'</footer>'
 const tools='<div class="tools">'+btn(icon('refresh')+'重新整理','call()','')+btn(icon(hide?'hidden':'eye')+(hide?'顯示金額':'隱藏金額'),'toggleMask()','')+btn(icon('logout')+'登出','logout()','')+'</div>'
 const switcher=a&&[3,4,5,7,11,19].includes(n)?doctorSwitcher():''
 root.innerHTML='<article data-page="'+n+'">'+header+'<main>'+switcher+body(n)+tools+'</main>'+foot+'</article>'
 root.querySelector('footer .on')?.setAttribute('aria-current','page')
 if(back)resumeEdits(back)
 if(n===12&&!hide)preview()
 if(n===6){const src=localStorage.getItem('face:'+state.user);if(src){el('avatar').src=src;el('avatar').hidden=false}}
 const sameRecord=repeat&&leaving.id===id&&leaving.ym===ym&&leaving.editorMonth===editorMonth
 const restore=back||(sameRecord&&leaving)
 if(restore)root.querySelectorAll('main details').forEach((d,i)=>{if(restore.expanded[i])d.open=true})
 currentView={n,id,ym,editorMonth,mode,pendingOnly}
 if(!repeat)root.querySelector('header h2[tabindex]')?.focus({preventScroll:true})
 window.scrollTo(0,restore?.y||0)
}
function subHeader(n,k){
 const review=n===14||n===15
 const side=review?'<button type="button" class="next-task" aria-label="'+(n===14?'前往發布管理':'前往薪資核對')+'" data-click="go('+(n===14?15:14)+')">'+(n===14?'發布管理':'薪資核對')+icon('right')+'</button>':pic(k,[4,11,13,18].includes(n))
 const tag=[2,3,4,5,6,7,8,9,11,19].includes(n)?esc(state.names[id]):demo?'演練':'瑞恩中醫'
 return '<header class="subhead">'+btn(icon('left')+'上一頁','backPage()','back-page')+
  '<div class="page-heading"><h2 tabindex="-1">'+titles[n]+'</h2><div class="tag">'+tag+'</div></div>'+side+'</header>'
}
function selectedDoctor(){return id}
function switchDoctor(value){id=value;go(page)}
function choose(d,m,n){id=d;ym=m;editorMonth=m;go(n)}
function picker(){
 let ms=[...new Set(state.records.filter(r=>(state.admin&&[10,14,15].includes(page))||r.id===id).map(r=>r.ym))].sort()
 return monthControl(ms,ym)
}
function totals(r){return row('應發薪資',dollar(r.gross))+row('個人健保','− '+dollar(r.insurance))+row('實領薪資',dollar(r.net))}
function stats(r){return '<div class="grid">'+[['開診次數',r.visits+' 診',6],['門診總人次',r.total+' 人次',4],['協助開單',r.orders+' 人次',5],['每診平均',r.avg+' 人次',3]].map(([t,v,k])=>sec(pic(k)+'<small>'+t+'</small><strong>'+esc(v)+'</strong>')).join('')+'</div>'}
function details(r,print=false){
 if(!r.items.length)return note('原表僅有月薪總額，尚無逐項明細。')
 return r.items.map(([t,q,v,p],j)=>{let title=esc(t),detail=(q==null||q===''?'未列數量':'數量 '+esc(q))+(p!=null?' × '+dollar(p):'')
 return print?row(title+'<br><small>'+detail+'</small>',dollar(v)):'<details><summary>'+title+'　'+dollar(v)+'</summary>'+detail+'</details>'}).join('')
}
function body(n){
 const a=state.admin,rs=state.records,all=rs.filter(r=>r.ym===ym),mine=rs.filter(r=>r.id===id),r=mine.find(r=>r.ym===ym),name=esc(state.names[id])
 const open=state.questions.filter(q=>!q.reply)
 if(n===6)return profile()+jump('我的提問紀錄',16)+btn('登出帳號','logout()','btn white')
 if(n===16)return questions()
 if(n===19)return picker()+(r?.duty?dutyCalendar(r.duty,r.published?'實際出診':'草稿出診'):note(r?'本月只有開診總數，沒有逐日出診紀錄。':'尚無可查閱的逐日出診紀錄。'))+jump('返回薪資',a?11:2)
 if(n>=10&&n!==11)return adminPage(n,all,open)
 if(!a&&!mine.length)return welcomeDoctor()
 if(!r&&n!==5)return note('目前沒有可查閱的薪資。薪資發布後才會顯示。')+(a?jump('回到全體總覽',10):'')
 const calendar=r?.duty?jump(a?'查看出診月曆':'我的出診月曆',19):''
 const top=picker(),info=sec(name+'　'+date(ym)+'　'+chip(r||{issues:[]})+(r?totals(r):''))
 if(n===2||n===11){
  const pay=sec(payTotal('本月實領薪資',r.net)+row('應發薪資',dollar(r.gross))+row('個人健保','− '+dollar(r.insurance)),'green')
  const links=sec((a?'':chip(r))+calendar+jump('薪資計算明細',3)+jump('預覽薪資單',7)+(a?jump('門診分析',4)+jump('年度統計',5):''))
  return top+pay+(a?review(r):'')+stats(r)+links+(a?btn('建立修訂草稿',"editorMonth=ym;go(12)"):btn('核對本月薪資','go(8)'))
 }
 if(n===3)return info+calendar+sec(h('薪資項目')+details(r))+(a?review(r):'')+btn('預覽薪資單','go(7)')+jump('返回薪資',a?11:2)
 if(n===4)return top+stats(r)+calendar+sec(h('門診人次分布')+['純內科','針傷科','內針科'].map((t,j)=>{let v=[r.internal,r.injury,r.both][j],pct=r.total?Math.round(v*100/r.total):0;return row(t,v+' 人次　'+pct+'%')+'<div class="track"><div style="width:'+pct+'%"></div></div>'}).join('')+row('每診平均實領',r.visits?dollar(r.net/r.visits):'—'))+jump('返回薪資',a?11:2)
 if(n===5){
 let y=ym.slice(0,4),years=[...new Set(mine.map(x=>x.ym.slice(0,4)))],list=mine.filter(x=>x.ym.startsWith(y)).sort((x,z)=>x.ym.localeCompare(z.ym))
 if(!list.length)return note('尚無年度薪資')
 const sum=tally(list,'net'),max=Math.max(...list.map(x=>x.net),1)
 return select(years.map(v=>[v,(+v-1911)+' 年度']),y,'ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(this.value)));go(5)')+sec(payTotal('累計實領薪資',sum,8)+list.length+' 個月　平均 '+dollar(sum/list.length),'green')+sec(h('每月實領趨勢')+(hide?'':'<div class="bar">'+list.map(x=>'<button aria-label="'+date(x.ym)+'" style="height:'+Math.max(2,x.net*100/max)+'%" data-click="choose(selectedDoctor(),\''+x.ym+'\',3)"></button>').join('')+'</div>')+list.reverse().map(x=>btn(date(x.ym)+'　'+x.visits+' 診　'+dollar(x.net),"choose(selectedDoctor(),'"+x.ym+"',3)",'row')).join(''))
 }
 if(n===7)return sec('<center>瑞恩中醫診所<h2>醫師薪資單</h2>'+date(ym)+'　'+name+'<br>'+chip(r)+'</center>'+details(r,true)+'<hr>'+totals(r),'paper')+btn('列印／另存 PDF','window.print()')+(trail[trail.length-1]?.n===3?'':jump('查看計算明細',3))
 if(n===8)return info+calendar+jump('查看完整計算明細',3)+jump('查看門診人次',4)+(r.confirmed?note('已確認 '+esc(r.confirmed)):open.some(q=>q.id===id&&q.ym===ym)?note('提問尚待回覆'):btn('確認本月薪資',"send('confirm',{},8)"))+btn('提出疑問','go(9)','btn white')+jump('查詢回覆',16)
 if(n===9)return info+sec(h('請填寫項目與問題')+'<textarea id="question" maxlength="800"></textarea>')+btn('送出問題',"send('ask',{text:val('question')},16)")+jump('返回確認',8)
}
function profile(){
 return sec(h(esc(state.names[id]))+row('代碼',id)+row('Google 帳號',esc(state.user))+'<p>此登入方式的照片與隱藏偏好僅保留至登出。</p><img id="avatar" class="profile" hidden><input type="file" accept="image/*" data-change="photo(this)">'+btn('移除照片',"localStorage.removeItem('face:'+state.user);go(6)",'row')+btn('登入時隱藏金額　'+(localStorage.getItem('mask:'+state.user)==='1'?'開':'關'),"localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');go(6)",'row'))
}
function photo(input){
 let file=input.files[0],user=state.user
 if(!file)return
 const img=new Image()
 img.onload=()=>{let c=document.createElement('canvas');c.width=c.height=160;c.getContext('2d').drawImage(img,0,0,160,160);localStorage.setItem('face:'+user,c.toDataURL('image/jpeg'));URL.revokeObjectURL(img.src);if(state?.user===user)go(6)}
 img.src=URL.createObjectURL(file)
}
function questions(){
 return h('薪資提問')+(state.questions.slice().reverse().map(q=>sec(h(esc(state.names[q.id])+'　'+date(q.ym))+'<small>'+esc(q.at)+'</small><p>'+esc(q.text)+'</p>'+(q.reply?note('回覆：'+esc(q.reply)):state.admin?'<textarea maxlength="800" id="q'+q.qid+'"></textarea>'+btn('送出回覆',"send('reply',{text:val('q"+q.qid+"'),qid:"+q.qid+"},16,'"+q.id+"','"+q.ym+"')"):note('待回覆')))).join('')||note('目前沒有提問'))
}
function issueText(issue,r,detail){
 const extra=/^未命名欄 (-?\d+(?:\.\d+)?) 元待確認$/.exec(issue)
 if(extra)return '請確認 '+dollar(Number(extra[1]))+' 的用途'
 const delta=/^實支差額 (-?\d+(?:\.\d+)?)$/.exec(issue)
 if(delta)return '實領與應發扣除健保後相差 '+dollar(Math.abs(Number(delta[1])))
 if(issue==='原檔總計與支付不符'){
  const diff=r.fileTotal-r.gross
  if(detail&&Number.isFinite(r.fileTotal)&&Number.isFinite(r.gross)&&diff)return '原檔合計比應發薪資'+(diff>0?'多 ':'少 ')+dollar(Math.abs(diff))
  return '原檔合計和應發薪資不同'
 }
 const labels={'門診分類合計不符':'各科人次加總和總人次不同','金額或人次缺值':'金額或人次缺漏，請核對原檔','明細與原檔不符':'明細加總和原檔合計不同','原檔月份不符':'原檔月份和薪資月份不同'}
 return Object.hasOwn(labels,issue)?labels[issue]:String(issue)
}
function reasons(r,detail=false){
 if(!r.issues.length)return ''
 if(hide)return '<span class="reasons">顯示金額後可查看核對原因</span>'
 const messages=[...new Set(r.issues.map(x=>issueText(x,r,detail)))]
 const summary=detail?messages:messages.slice(0,2)
 if(summary.length<messages.length)summary.push('另有 '+(messages.length-summary.length)+' 項待確認')
 return '<span class="reasons">'+summary.map(s=>'<span>'+esc(s)+'</span>').join('')+'</span>'
}
function reviewList(n,list,open){
 const pending=list.filter(r=>r.issues.length),filtered=n===14&&pendingOnly
 const shown=filtered?pending:list
 const filter=n===14?'<div class="review-filter"><span aria-live="polite">'+(filtered?'待核對 '+pending.length+' 位':'本月共 '+list.length+' 位醫師')+'</span>'+
  '<button type="button" aria-label="'+(filtered?'顯示全部':'只看待核對')+'" aria-pressed="'+filtered+'" data-click="filterReview()">'+
  (filtered?'顯示全部':'只看待核對 <b>'+pending.length+'</b>')+'</button></div>':''
 const cards=shown.map(r=>{
  const summary='<span class="review-heading"><strong>'+esc(r.name)+'</strong>'+chip(r)+'</span>'+
   '<span class="take-home">實領 <b>'+dollar(r.net)+'</b></span><span class="see-more">明細'+icon('right')+'</span>'+reasons(r)
  const detail=btn(summary,"choose('"+r.id+"',ym,11)",'review-link')
  const action=open.some(q=>q.id===r.id&&q.ym===r.ym)?jump('先回覆醫師提問',16):n===15?publicationOptions(r):''
  return sec(detail+action,'review-card')
 }).join('')
 return picker()+filter+(cards||sec(filtered?'本月沒有待核對的薪資':'本月沒有薪資紀錄','review-empty'))
}
function review(r){
 const remarks=r.reason||r.note
 const details=(r.fileTotal!=null&&r.fileTotal!==''?row('原檔合計',dollar(r.fileTotal)):'')+
  (!hide&&remarks&&!r.issues.includes(remarks)?'<p>'+esc(remarks)+'</p>':'')+
  (state.source?'<a href="'+esc(state.source)+'" target="_blank" rel="noopener">開啟原檔清冊 ↗</a>':'')
 return sec('<div class="check-title">'+h('核對結果')+chip(r)+'</div>'+reasons(r,true)+
  (details?'<details class="source-check"><summary>查看原檔與備註</summary>'+details+'</details>':''),'check-result')
}
function entry(line=['','','']){
 return '<div class="entry"><input placeholder="項目名稱，如門診抽成" maxlength="80" value="'+esc(line[0])+'"><input type="number" step="0.01" placeholder="數量" value="'+esc(line[1])+'"><input type="number" step="0.01" placeholder="單價／扣款" value="'+esc(line[2])+'">'+btn('×','this.parentNode.remove();preview()','')+'</div>'
}
function payload(){
 return {visits:num('visits'),orders:num('orders'),internal:num('internal'),injury:num('injury'),both:num('both'),adjust:num('adjust'),lines:[...document.querySelectorAll('.entry')].map(el=>[...el.querySelectorAll('input')].map((x,j)=>j?x.valueAsNumber:x.value)),reason:val('reason')}
}
function editorReview(){
 return dutyReview_(state.duty,id,editorMonth,state.records.find(r=>r.id===id&&r.ym===editorMonth))
}
function monthSource(m){
 const f=state.monthly?.[m]
 return f?.byId?f:state.assists
}
function payrollHold(r){
 const reason=orderHold_(monthSource(r.ym),r)
 if(reason&&(r.orderBasis?.[3]==='月結試算'||state.monthly?.[r.ym]?.byId))return '全月試算已更新或尚待核對。請重新核對班表與月結試算，帶入最新資料並儲存草稿。'
 return reason
}
function latestIntake(){
 return state?.admin&&state.monthly?state.monthly[Object.keys(state.monthly).sort().pop()]:null
}
function intakeSummary(){
 if(!state?.admin||!state.monthly)return ''
 const last=latestIntake()
 const link='<a class="row" href="../month-end/" target="_blank" rel="noopener noreferrer">行政月結　上傳報表與試算 ↗</a>'
 if(!last)return sec(link)
 const status=date(last.ym)+'　'+esc(last.status)+' 第 '+last.rev+' 版'
 return sec(link+note(status+'，截至 '+esc(last.through)+'。'+(last.pay?'請依序核對各醫師的薪資。':last.status==='待核對'?'請先核對班表與計薪項目，再重新試算。':'月底請重新匯出整月資料。'))+
  (last.pay&&!hide?btn('核對全月試算','openFullMonth()','btn white'):''))
}
function openFullMonth(){
 const last=latestIntake()
 if(!last?.pay||hide)return
 if(!last.pay[id])id=Object.keys(last.pay)[0]
 editorMonth=last.ym
 go(12)
}
function monthlyPay(){
 return state?.admin?state.monthly?.[editorMonth]?.pay?.[id]:null
}
function monthlyCard(r){
 const m=state.monthly?.[editorMonth],v=monthlyPay()
 if(!m)return ''
 if(!v)return note('行政月結　'+esc(m.status)+'，截至 '+esc(m.through)+'。'+(m.status==='期中試算'?'全月報表核對完成後才會帶入看診及醫令抽成。':'請先核對名冊、班別及單價，再到行政月結重新試算。'))
 const basis='全月試算　第 '+m.rev+' 版'
 const tip=r?'原有資料已保留。如需更新請重新帶入，再核對自訂項目。':'已帶入三類人次、看診抽成、醫令與倒扣。開診費和開單費各計一次。'
 return sec(h(basis)+row('未扣健保及其他款項',dollar(v.gross))+note(tip+' 健保、補貼與其他加減項請另核對。')+btn('重新帶入全月試算','refillMonth()','btn white'))
}
function refillMonth(){
 const v=monthlyPay()
 if(!v||page!==12||hide||!el('lines'))return
 if(!window.confirm('重新帶入 '+state.names[id]+' '+date(editorMonth)+' 的全月試算？會替換畫面中的三類人次及項目明細，包括自訂列。其他加減項和備註會保留，尚未儲存草稿。'))return
 for(const k of ['internal','injury','both'])el(k).value=v[k]
 el('lines').innerHTML=v.lines.map(entry).join('')
 if(el('duty-checked'))el('duty-checked').checked=false
 preview()
}
function intakeWarning(p){
 const v=monthlyPay()
 if(!v)return ''
 const missing=v.internal!==p.internal||v.injury!==p.injury||v.both!==p.both||v.lines.some(line=>{
  const match=p.lines.filter(l=>l[0]===line[0])
  return match.length!==1||match[0][1]!==line[1]||match[0][2]!==line[2]
 })
 return missing?'輸入內容與月結試算不同。請重新帶入全月試算。若原報表有誤，請先在行政月結更正。':''
}
function editorAssist(){
 return orderReview_(monthSource(editorMonth),id,editorMonth,state.records.find(r=>r.id===id&&r.ym===editorMonth))
}
function editorRule(review){
 const r=rulesFor(id,editorMonth)[0],assist=editorAssist()
 return r&&{...r,session:review?.personal?.fee??r.session,order:assist?.rate??r.order}
}
function preview(){
 let out=el('preview')
 const review=editorReview(),assist=editorAssist()
 if(assist?.problem){out.textContent=assist.problem;return}
 if(review?.problem){out.textContent=review.problem;return}
 try{
   const p=payload()
   const warning=intakeWarning(p)
   if(warning)throw Error(warning)
   if(assist&&repeatsOrders_(p.lines))throw Error('協助開單已由月報帶入，請移除重複項目。')
   const calc=calc_({...p,reason:'試算'},editorRule(review))
   out.innerHTML=(assist&&!assist.complete?note('期中試算含整月預排開診費，協助開單尚未補齊。'):'')+totals(calc)
 }
 catch(e){out.textContent=e.message}
}
function saveDraft(){
 const p=payload(),review=editorReview(),assist=editorAssist()
 const warning=intakeWarning(p)
 if(warning)return notify(warning)
 if(assist?.problem)return notify(assist.problem)
 if(assist){
   if(repeatsOrders_(p.lines))return notify('協助開單已由月報帶入，請移除重複項目。')
   p.verifiedAssist=JSON.stringify(assist.basis)
 }
 if(review?.problem)return notify(review.problem)
 if(review){
   if(!el('duty-checked')?.checked)return notify('請先勾選確認本月出診、代診與休診。')
   p.verifiedDuty=JSON.stringify(review.personal)
 }
 try{calc_(p,editorRule(review))}catch(e){return notify(e.message)}
 send('draft',p,10,id,editorMonth)
}
function publish(d){
 const r=state.records.find(x=>x.id===d&&x.ym===ym)
 const hold=payrollHold(r)
 if(hold)return notify(hold)
 const {draft,...data}=r
 const extra={expected:JSON.stringify(data)}
 if(!demo&&el('mail-'+d)?.checked)extra.to=state.accounts[d]
 send('publish',extra,15,d)
}
function publicationOptions(r){
 const hold=payrollHold(r)
 if(hold)return note(esc(hold))
 const timing=r.duty&&!r.published&&dutyTiming(r.ym)
 if(timing)return timing
 return mailOption(r)+(!r.published&&!r.issues.length?btn('發布 '+esc(r.name)+' 薪資',"publish('"+r.id+"')"):'')
}
function mailOption(r){
 if(demo)return ''
 const to=state.accounts[r.id]
 if(!to)return note('未登記有效 Gmail，無法寄信')
 if(r.published)return btn('補寄薪資通知',"send('remind',{to:state.accounts['"+r.id+"']},15,'"+r.id+"')",'btn white')
 if(r.issues.length)return ''
 return '<label class="mail-check"><input type="checkbox" id="mail-'+r.id+'">發布後寄送 Email 通知</label>'+note(esc(to))
}
function deliveryLog(){
 const labels={self:'登入頁申請',invite:'啟動邀請',publish:'薪資通知'}
 return sec(h('近期寄送紀錄')+note('保留最近 25 筆。已送出代表寄信服務已受理。')+
 ((state.mailHistory||[]).map(x=>'<p>'+esc(x.at)+'<br>'+esc(state.names[x.id]||x.id)+' · '+esc(labels[x.kind])+' '+(x.month?date(x.month):'')+'<br>'+esc(x.result)+(x.by?'<br>操作人 '+esc(x.by):'')+'</p>').join('')||note('尚無寄送紀錄')))
}
function adminPage(n,list,open){
 const docs=Object.entries(state.names),who=select(docs,id,'switchDoctor(this.value)')
 const jumpDoc=doctorRow
 if(n===20)return rosterPreview(docs)
 if(n===10)return picker()+sec(payTotal('本月實領合計',tally(list,'net'))+list.length+' 位醫師　'+tally(list,'visits')+' 診　'+tally(list,'total')+' 人次','green')+intakeSummary()+rosterLink()+sec(h('醫師薪資（含未發布）')+list.map(jumpDoc).join(''))+sec(btn('待核對 '+list.filter(r=>r.issues.length).length+' 筆','pendingReview()','row')+jump('薪資提問 '+open.length+' 則待回覆',16)+jump('發布管理',15))+btn('建立下月薪資',"editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);go(12)")
 if(n===12||n===13){
 if(hide)return note('編輯薪資前請先顯示金額。')
 editorMonth=editorMonth||ym
 const r=state.records.find(x=>x.id===id&&x.ym===editorMonth),check=editorReview(),rule=editorRule(check),assist=editorAssist()
 const fixed=state.duty&&(!state.duty.start||editorMonth>=state.duty.start.slice(0,7))
 const control=sec('<label>醫師'+who+'</label><label>適用月份<input type="month" value="'+editorMonth+'" data-change="if(this.value)editorMonth=this.value;go(page)"></label>')
 if(n===13)return control+orderCard(assist)+sec(h('每月薪資條件')+(fixed?readonly('session','每節開診費（全體統一）',state.duty.fee):field('session','每診費用',rule?.session))+(assist?readonly('order','每次協助開單（月報）',assist.rate??''):field('order','每次協助開單',rule?.order))+field('insurance','個人健保',rule?.insurance))+note('生效月起套用於新試算，不改動歷史版本。')+(!assist?.problem?btn('儲存新版本',"send('rule',{session:num('session'),order:num('order'),insurance:num('insurance')},13,selectedDoctor(),editorMonth)"):'')+jump('薪資輸入',12)+sec(h('歷史設定')+state.rules.filter(x=>x.id===id).reverse().map(x=>row(date(x.ym),'每診 '+dollar(x.session)+'／開單 '+dollar(x.order)+'／健保 '+dollar(x.insurance))).join(''))
 let adj=r?.items.find(x=>x[0]==='其他加減項')?.[2]||0
 const intake=r?null:monthlyPay()
 let lines=r&&!r.source?r.items.slice(2).filter(x=>x[0]!=='其他加減項'):(intake?.lines||[]).map(l=>[l[0],l[1],0,l[2]])
 return control+monthlyCard(r)+jump('醫師薪資參數',13)+orderCard(assist)+verifyRoster(check)+(assist?.problem?'':rule?note('套用 '+date(rule.ym)+' 設定，開診 '+dollar(rule.session)+'、開單 '+dollar(rule.order)+'、健保 '+dollar(rule.insurance)):note(assist?'開單次數與單價已由月報帶入。請先在醫師薪資參數輸入個人健保。':'請先設定這位醫師的開單單價與個人健保。'))+(r?sec(h('原紀錄')+totals(r)+(r.source?note('重新建稿僅帶入人次，請逐項核對原始資料並補齊其他費用。'):'')+'<details><summary>原始明細</summary>'+details(r)+'</details>'):'')+'<div data-input="preview()">'+sec(h('開診與門診人次')+[['visits','開診次數'],['orders','協助開單'],['internal','純內科'],['injury','針傷科'],['both','內針科']].map(([k,t])=>k==='visits'&&check?readonly(k,'班表出診節數',check.personal?.count??''):k==='orders'&&assist?readonly(k,'協助開單人次（月報）',assist.count??''):field(k,t,r?.[k]??intake?.[k]??0)).join(''))+sec(h('門診、自費及加減項')+'<p>逐項填入名稱、數量和抽成單價。扣款以負單價輸入。</p><div id="lines">'+lines.map(x=>entry([x[0],x[1],x[3]])).join('')+'</div>'+btn('新增項目',"el('lines').insertAdjacentHTML('beforeend',entry());preview()",'btn white')+field('adjust','其他加減項',adj)+'<textarea id="reason" placeholder="核對依據或修訂原因（必填）" maxlength="300"></textarea><div id="preview"></div>')+'</div>'+(assist?.problem?note('請先核對協助開單，完成後才能儲存草稿。'):check?.problem?note('請先核對班表，完成後才能儲存草稿。'):btn('儲存草稿','saveDraft()'))
 }
 if(n===14||n===15)return reviewList(n,list,open)
 if(n===17&&!demo)return manageAccounts(docs)
 if(n===17)return sec(h('管理者')+esc(state.user)+jump('醫師薪資參數',13)+jump('發布管理',15)+jump('薪資提問',16)+jump('異動紀錄',18)+(state.sheet?'<a href="'+state.sheet+'" target="_blank" rel="noopener">開啟月薪資料 ↗</a>':''))+note('僅登記本人診所帳號。儲存後可查閱該醫師歷次已發布薪資。清空並儲存即可停用。')+docs.map(([d,name])=>sec(h(esc(name)+'　'+d)+field('email'+d,'登入帳號',state.accounts[d]||'','email')+btn('儲存帳號',"send('account',{email:val('email"+d+"')},17,'"+d+"')"))).join('')
 if(n===18)return select([['all','所有醫師'],...docs],mode,'mode=this.value;go(18)')+state.log.filter(x=>mode==='all'||x.id===mode).reverse().map(x=>sec(row(verbs[x.op],esc(state.names[x.id])+'　'+date(x.ym))+'<p>#'+x.rev+'　'+esc(x.at)+'<br>'+esc(x.by)+' '+dollar(x.net)+'</p>')).join('')+(state.log.length?'':note('尚無異動'))
}
go(1)




if(!demo)startAuth()

// Use an explicit list of supported actions. Never evaluate a string from the DOM.
function clickUI(name,b){
 const index=/^go\((\d{1,2})\)$/.exec(name)
 if(index&&+index[1]>=1&&+index[1]<=20)return go(+index[1])
 let m
 if((m=/^choose\('(D\d+)',ym,11\)$/.exec(name)))return choose(m[1],ym,11)
 if((m=/^choose\(selectedDoctor\(\),'(20\d\d-\d\d)',(page|3)\)$/.exec(name)))return choose(selectedDoctor(),m[1],m[2]==='page'?page:3)
 if((m=/^publish\('(D\d+)'\)$/.exec(name)))return publish(m[1])
 if((m=/^send\('(invite|remind)',\{to:state\.accounts\['(D\d+)'\]\},(15|17),'(D\d+)'\)$/.exec(name))&&m[2]===m[4])return send(m[1],{to:state.accounts[m[2]]},+m[3],m[2])
 if((m=/^send\('reply',\{text:val\('q(\d+)'\),qid:(\d+)\},16,'(D\d+)','(20\d\d-\d\d)'\)$/.exec(name))&&m[1]===m[2])return send('reply',{text:val('q'+m[1]),qid:+m[1]},16,m[3],m[4])
 switch(name){
 case 'backPage()':return backPage()
 case 'filterReview()':return filterReview()
 case 'pendingReview()':return pendingReview()
 case 'openRoster()':return openRoster()
 case 'openFullMonth()':return openFullMonth()
 case 'refillMonth()':return refillMonth()
 case 'toggleMask()':return toggleMask()
 case 'call()':return call()
 case 'logout()':return logout()
 case 'saveDraft()':return saveDraft()
 case 'window.print()':return window.print()
 case 'editorMonth=ym;go(12)':editorMonth=ym;return go(12)
 case 'editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);go(12)':
  editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);return go(12)
 case "send('confirm',{},8)":return send('confirm',{},8)
 case "send('ask',{text:val('question')},16)":return send('ask',{text:val('question')},16)
 case "send('rule',{session:num('session'),order:num('order'),insurance:num('insurance')},13,selectedDoctor(),editorMonth)":
  return send('rule',{session:num('session'),order:num('order'),insurance:num('insurance')},13,selectedDoctor(),editorMonth)
 case "localStorage.removeItem('face:'+state.user);go(6)":localStorage.removeItem('face:'+state.user);return go(6)
 case "localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');go(6)":
  localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');return go(6)
 case 'this.parentNode.remove();preview()':b.parentNode.remove();return preview()
 case "el('lines').insertAdjacentHTML('beforeend',entry());preview()":
  el('lines').insertAdjacentHTML('beforeend',entry());return preview()
 default:notify('請重新整理薪資簿，再操作此功能。')
 }
}
root.addEventListener('click',e=>{
 const b=e.target.closest('[data-click]')
 if(b&&state&&!busy)clickUI(b.dataset.click,b)
})
root.addEventListener('change',e=>{
 const input=e.target
 if(!state||busy)return
 switch(input.dataset.change){
 case 'viewDoctor(this.value)':return viewDoctor(input.value)
 case 'switchDoctor(this.value)':return switchDoctor(input.value)
 case 'choose(selectedDoctor(),this.value,page)':return choose(selectedDoctor(),input.value,page)
 case 'photo(this)':return photo(input)
 case 'mode=this.value;go(18)':mode=input.value;return go(18)
 case 'if(this.value)editorMonth=this.value;go(page)':if(input.value)editorMonth=input.value;return go(page)
 case 'ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(this.value)));go(5)':
  ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(input.value)));return go(5)
 }
})
root.addEventListener('input',e=>{if(state&&e.target.closest('[data-input="preview()"]'))preview()})

})()