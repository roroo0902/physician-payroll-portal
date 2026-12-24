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
  throw Object.assign(Error('無法確認身分，可能未登記或登入已失效。請使用診所登記的帳號重新登入。'),{loginEnded:true})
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
function averageVisits_(total,visits){
  return Number.isInteger(total)&&total>=0&&Number.isInteger(visits)&&visits>0?Math.round(total*10/visits)/10:''
}
function activeRule_(events,id,ym){
  return events.filter(r=>r.op==='rule'&&r.id===id&&r.ym<=ym).sort((a,b)=>b.ym.localeCompare(a.ym)||b.rev-a.rev)[0]
}
function staleRule_(rules,r){
  return !!(r?.draft&&r.ruleRev!=null&&activeRule_(rules,r.id,r.ym)?.rev!==r.ruleRev)
}
function validCommission_(p){
  const rate=n=>Number.isFinite(n)&&n>0&&Math.round(n*100)/100===n
  return !!p&&rate(p.acu)&&p.acu<=1000000&&Array.isArray(p.tiers)&&p.tiers.length===3&&
    [0,1,2].every(i=>rate(p.tiers[i])&&p.tiers[i]<=100)
}
// The pay month controls eligibility, independently of the upload date or the
// effective month of an older commission rule. Null keeps the manual field.
function fixedParking_(plan,id,ym){
  return plan&&typeof ym==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(ym)&&ym>=plan.from&&
    plan.ids.includes(id)?plan.amount:null
}
// Never infer eligibility or a missing premium from the prior month's net.
function fixedPremium_(plan,id,ym){
  return plan&&typeof ym==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(ym)&&ym>=plan.from&&
    plan.ids.includes(id)?{insurance:plan.insurance,labor:plan.labor}:null
}
function premiumLabel_(label){
  const s=String(label||'').normalize('NFKC').replace(/[\s\p{Cf}\p{P}\p{S}\uFE00-\uFE0F]/gu,'')
  return /勞健保|健勞保|健保|勞保|勞工保險|健康保險|勞工普通事故保險/.test(s)
}
function matchesPremium_(p,value){
  return !!p&&value>0&&[p.insurance,p.labor,p.insurance+p.labor].includes(value)
}
function premiumHold_(plan,r){
  if(!r||r.published)return ''
  const p=fixedPremium_(plan,r.id,r.ym)
  if(!p)return ''
  if(r.insurance!==p.insurance||r.labor!==p.labor||
     !Number.isFinite(r.gross)||Math.round(r.gross*100)-Math.round(p.insurance*100)-Math.round(p.labor*100)!==Math.round(r.net*100)||
     (r.items||[]).some(x=>premiumLabel_(x[0])||(/^其他(加減項|扣款)$/.test(x[0])&&matchesPremium_(p,-x[2]))))
    return '請核對固定健保及勞保，移除重複扣項並重新儲存草稿後再發布。'
  return ''
}
// Estimates are independent of published payroll. Null means an amount has
// not been checked. In particular a missing premium is never a zero premium.
function partMoney_(v){
  return Number.isFinite(v)&&v>=0&&v<=1e8&&Math.round(v*100)/100===v
}
function netPartsValid_(parts){
  const keys=['parking','insurance','labor','bonus','deduction']
  return !!parts&&typeof parts==='object'&&!Array.isArray(parts)&&Object.keys(parts).length===keys.length&&
    keys.every(k=>Object.hasOwn(parts,k)&&(parts[k]===null||partMoney_(parts[k])))
}
function netPreview_(base,parts){
  if(!partMoney_(base)||!netPartsValid_(parts)||Object.values(parts).some(v=>v===null))return null
  const cents=v=>Math.round(v*100)
  return (cents(base)+cents(parts.parking)+cents(parts.bonus)-cents(parts.deduction)-
          cents(parts.insurance)-cents(parts.labor))/100
}
function parkingLabel_(value){
  const text=String(value||'').normalize('NFKC').replace(/[\s\p{Cf}\p{P}\p{S}\uFE00-\uFE0F]/gu,'')
  return /停車|車位(?:費|租金|補助|補貼|津貼)/.test(text)
}
function parkingHold_(plan,record){
  if(!record||record.published)return ''
  const fee=fixedParking_(plan,record.id,record.ym)
  if(fee===null)return ''
  const match=(record.items||[]).filter(v=>parkingLabel_(v[0]))
  if(record.parking!==fee||match.length!==1||match[0][1]!==1||match[0][2]!==fee||
     !Number.isFinite(record.subtotal)||Math.round((record.subtotal+fee)*100)/100!==record.gross||
     Math.round((record.gross-record.insurance-(record.labor??0))*100)/100!==record.net)
    return '請核對每月固定停車補助及實領金額，重新儲存草稿後再發布。'
  return ''
}
function calc_(input, rule) {
  const money = n => Math.round(n * 100) / 100
  function check(n,count=false,negative=false) {
    if (!Number.isFinite(n)|| Math.abs(n)>1e8 || (!negative && n<0) || (count? !Number.isInteger(n):money(n)!==n)) throw Error('請填有效數值，人次與診次須為非負整數')
    return n
  }
  const {visits,orders,internal,injury,both,adjust,lines,reason}=input
  const premium=rule?.fixedPremium
  if(premium&&['labor','insurance'].some(k=>input[k]!==undefined&&input[k]!==premium[k]))
    throw Error('本月健保與勞保為固定保費，請重新整理後核對。')
  const labor=premium?.labor??(input.labor===undefined?0:input.labor)
  const fixed=rule?.fixedParking
  if(fixed!=null&&input.parking!==undefined&&input.parking!==fixed)
    throw Error('停車補助為每月固定金額，請重新整理後核對。')
  const parking=fixed??(input.parking===undefined?0:input.parking)
  ;[visits,orders,internal,injury,both].forEach(n=>check(n,true))
  check(adjust,false,true)
  check(parking)
  check(labor)
  if(!rule)throw Error('請先設定該月適用的醫師薪資參數')
  if(!Array.isArray(lines)||lines.length>80||!String(reason||'').trim()||String(reason).length>300)throw Error('請填寫核對依據或異動原因')
  const total=internal+injury+both
  if(!visits && total)throw Error('有門診人次但沒有開診次數')
  if(premium&&(matchesPremium_(premium,-adjust)||lines.some(x=>/^其他(加減項|扣款)$/.test(String(x?.[0]||'').trim())&&matchesPremium_(premium,-x[1]*x[2]))))
    throw Error('其他扣款與固定保費同額。已扣的健保及勞保請移除，若為不同費用，請改列具名明細。')
  if(premium&&lines.some(line=>premiumLabel_(line?.[0])))throw Error('健保及勞保已自動扣除，請勿在計薪項目重複列入。')
  if(lines.some(line=>parkingLabel_(line?.[0])||/^(?:個人(?:負擔)?|代扣|自付|員工)?(?:勞保|健保|勞工保險|健康保險)(?:費用?|扣款|自付額|個人負擔)?$/.test(
    String(line?.[0]||'').normalize('NFKC').replace(/[\s\p{Cf}\p{P}\p{S}]/gu,''))))throw Error('請確認使用停車補助、健保及勞保的獨立欄位，避免重複計算')
  const items=[['開診費',visits,rule.session],['協助開單',orders,rule.order],...lines].map(([label,q,p])=>{
    if(typeof label!=='string'||!label.trim()||label.length>80)throw Error('請確認項目名稱')
    if(rule.commission&&/^自費針灸/.test(label.normalize('NFKC').replace(/[\s\p{Cf}\p{P}\p{S}]/gu,''))&&
       (p!==rule.commission.acu||!Number.isInteger(q)))throw Error('請填自費針灸整數人次，依本月設定每次 '+rule.commission.acu+' 元')
    return [label,check(q),money(q*check(p,false,true)),p]
  })
  if(adjust)items.push(['其他加減項',1,adjust,adjust])
  const subtotal=check(money(items.reduce((s,x)=>s+x[2],0)),false,true)
  if(parking)items.push(['停車補助',1,parking,parking])
  const gross=check(money(subtotal+parking))
  const insurance=check(premium?.insurance??rule.insurance)
  const net=check(money(gross-insurance-labor))
  return {visits,orders,internal,injury,both,total,avg:averageVisits_(total,visits),subtotal,parking,gross,insurance,labor,net,items,reason:String(reason).trim(),rule:rule.ym,...(rule.rev?{ruleRev:rule.rev}:{}),issues:[]}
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

// Shared by the uploader and the signed-in overview. Never promote a partial
// response, mix revisions or treat a missing count as zero.
function checkedTrial(report,month,people,batch){
 const ok=condition=>{if(!condition)throw Error('試算的金額或人次未能核對，請重新讀取報表。')}
 const count=n=>Number.isSafeInteger(n)&&n>=0
 const cents=n=>Math.round(n*100)
 const money=n=>Number.isFinite(n)&&Number.isSafeInteger(cents(n))&&n===cents(n)/100
 const sum=values=>values.reduce((s,n)=>s+n,0)
 const r=report
 ok(r?.ym===month&&/^20\d\d-(0[1-9]|1[0-2])$/.test(month)&&typeof r.through==='string'&&r.through.startsWith(month+'-')&&/^20\d\d-\d\d-\d\d$/.test(r.through))
 const days=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate(),end=+r.through.slice(-2)
 ok(end>0&&end<=days&&r.complete===(end===days)&&Array.isArray(r.warnings)&&Array.isArray(r.rows)&&r.rows.length&&r.rows.length<=32&&r.total)
 const ids=new Set()
 const qty=['sessions','raw','real','assists','first','later','internal','injury','both','unfilled','n']
 const prices=['sessionPay','assistPay','basic','gain','loss','gross']
 // Raw snapshots contain just the clinical charges. When the service includes
 // monthly allowances require a complete, balanced projection for all rows.
 const extra=a=>a&&('parking' in a||'payable' in a)
 const projected=extra(r.total)||r.rows.some(extra)
 if(projected)prices.push('parking','payable')
 const insured=a=>a&&['insurance','labor','afterPremium'].some(k=>k in a)
 const completePremium=r.rows.every(insured)
 ok(!!insured(r.total)===completePremium)
 if(completePremium)prices.push('insurance','labor','afterPremium')
 if(batch)ok(batch.ym===month&&r.through===batch.through&&r.rows.length===batch.doctors.length&&r.rows.length===Object.keys(people).length)
 for(const a of r.rows){
  ok(/^D\d+$/.test(a.id)&&!ids.has(a.id)&&typeof a.name==='string'&&a.name.trim()&&a.name===people[a.id])
  ids.add(a.id)
  ok(qty.every(k=>count(a[k]))&&prices.every(k=>money(a[k]))&&a.gross>=0)
  if(projected)ok(a.parking>=0&&cents(a.payable)===cents(a.gross)+cents(a.parking))
  if(insured(a))ok(projected&&[a.insurance,a.labor,a.afterPremium].every(money)&&a.insurance>=0&&a.labor>=0&&
     cents(a.afterPremium)===cents(a.payable)-cents(a.insurance)-cents(a.labor))
  ok(a.raw===a.real+a.assists&&a.first+a.later===a.raw&&a.internal+a.both+a.injury===a.real)
  ok(Array.isArray(a.lines)&&a.lines.length===30&&a.lines.every((l,i)=>Array.isArray(l)&&count(l[1])&&money(l[3])&&(i===28||money(l[2])&&cents(l[1]*l[2])===cents(l[3]))))
  const group=(from,to)=>sum(a.lines.slice(from,to).map(l=>cents(l[3])))
  ok(a.lines[0][1]===a.sessions&&a.lines[1][1]===a.assists&&a.lines[0][3]===a.sessionPay&&a.lines[1][3]===a.assistPay)
  ok(sum(a.lines.slice(2,17).map(l=>l[1]))===a.real&&group(2,17)===cents(a.basic)&&group(18,30)===cents(a.gain)&&a.lines[17][3]===a.loss&&group(0,30)===cents(a.gross))
  if(batch){
   const d=batch.doctors.find(v=>v.id===a.id)
   ok(d&&d.n===a.n&&sum(d.pairs.flat())===a.raw&&sum(d.cards.map(c=>c[20]))===a.raw)
   let sessions=0,real=0
   for(let i=0;i<end;i++)for(let s=0;s<3;s++){
    const n=d.pairs[i][s*2]+d.pairs[i][s*2+1]
    if(n&&d.schedule[i].includes('ABC'[s])){sessions++;real+=n}
   }
   ok(a.sessions===sessions&&a.real===real&&JSON.stringify(a.tiers)===JSON.stringify(d.tiers))
   const self=a.tiers||[]
   ok(sum(self.map(v=>v[0]))===a.lines[28][1]&&cents(sum(self.map(([n,share],k)=>n*[1200,1800,2000][k]*share/100)))===cents(a.lines[28][3]))
  }
 }
 for(const k of qty)ok(count(r.total[k])&&sum(r.rows.map(a=>a[k]))===r.total[k])
 for(const k of prices)ok(money(r.total[k])&&sum(r.rows.map(a=>cents(a[k])))===cents(r.total[k]))
 return r
}

// Only called after checkedTrial has verified all line amounts and group totals.
// The private service supplies canonical labels. Never pass arbitrary ledger
// labels, extra columns, raw orders or unused personal settings to a doctor.
function commissionDetail_(a,labels){
 const ok=v=>{if(!v)throw Error('抽成細項待核對')}
 const count=n=>Number.isSafeInteger(n)&&n>=0
 const cents=n=>Math.round(n*100)
 const lines=a.lines.map((line,j)=>{
  const [label,n,rate,amount]=line
  ok(line.length===4&&typeof label==='string'&&label.length>0&&label.length<=40&&(!labels||labels[j]===label))
  ok(j===28?rate==='分級計價':j===17?rate<0:rate>0)
  return [labels?labels[j]:label,n,rate,amount]
 })
 const qty=(i,j)=>lines.slice(i,j).reduce((s,l)=>s+l[1],0)
 ok(qty(2,10)+a.assists===a.first&&qty(10,17)===a.later&&lines[2][1]===a.internal)
 ok(lines[17][1]<=a.both&&count(a.uncapped)&&a.uncapped>=lines[18][1])
 const [,cases,,total]=lines[28],tiers=[]
 if(cases){
  ok(Array.isArray(a.tiers)&&a.tiers.length===3)
  for(const [j,t] of a.tiers.entries()){
   ok(Array.isArray(t)&&t.length===2)
   const [n,share]=t,price=[1200,1800,2000][j]
   ok(count(n)&&Number.isFinite(share)&&share>=0&&share<=100&&cents(share)/100===share)
   if(n){
    ok(share>0)
    tiers.push([n,price,share,cents(n*price*share/100)/100])
   }
  }
  ok(tiers.reduce((s,t)=>s+t[0],0)===cases&&tiers.reduce((s,t)=>s+cents(t[3]),0)===cents(total))
 }else ok(!a.tiers&&total===0)
 return {lines,uncapped:a.uncapped,tiers}
}
// Admin-only view. Drop per-visit data, original orders and profile settings.
function commissionAdminRow_(a,labels){
 const {id,name,gross,parking,payable,insurance,labor,afterPremium,sessions,real,assists,both}=a
 return {id,name,gross,parking,payable,sessions,real,assists,both,commission:commissionDetail_(a,labels),
   ...(Number.isFinite(afterPremium)?{insurance,labor,afterPremium}:{})}
}

// Monthly reports remain independent of salary records. Only this admin view
// reads history, through the same role-checked session used by the upload page.
const livePayroll=(()=>{
 const topic='physician-payroll-month-refresh'
 const months=data=>data?.admin&&data.monthly?Object.keys(data.monthly).filter(m=>/^20\d\d-(0[1-9]|1[0-2])$/.test(m)&&data.monthly[m]?.ym===m):[]
 const newestMonth=data=>[...months(data),...data.records.map(r=>r.ym)].sort().pop()||''
 const stamp=f=>[f.ym,f.through,f.rev,f.status].join('|')
 let saved=null,pending=null,watch=null,refreshing=false,dirty=false,checkedAt=0,channel
 const active=()=>state?.admin&&state.monthly&&page===10
 function clear(){
  saved=pending=null;dirty=false;checkedAt=0;clearInterval(watch);watch=null
  channel?.close();channel=null
 }
 function panel(f,list,pay,people,actions){
  const trial='<div id="live-summary" aria-live="polite">'+(saved?.key===stamp(f)?show(saved):sec('正在讀取 '+esc(date(ym))+' 的試算…','live-loading'))+'</div>'
  const upload='<a class="row" href="../month-end/" target="_blank" rel="noopener noreferrer">行政月結　上傳報表 ↗</a>'
  const review=f.pay&&!hide?btn('核對全月試算','openFullMonth()','btn white'):''
  const tasks=sec((state.netMonth?.ym===f.ym?netShortcut():'')+upload+review,'link-panel')
  const records=pay+people
  const fold=(title,body)=>'<details class="live-fold"><summary>'+title+'</summary>'+body+'</details>'
  const published=f.pay&&list.length===Object.keys(f.pay).length&&list.every(r=>r.published&&f.pay[r.id])
  if(published)return records+actions+fold('查看當月試算',trial)+tasks
  const actual=list.length?fold('查看薪資紀錄　'+list.length+' 位醫師',records):''
  return trial+tasks+actual+actions
 }
 function show(v){return adminCommissionPanel(v)}
 function denied(e){
  if(e.loginEnded){logout();notify('登入已失效，請重新登入。');return true}
  return false
 }
 async function load(f){
  const owner=state,key=stamp(f)
  if(saved?.key===key||pending?.key===key&&pending.owner===owner)return
  const job=pending={key,owner},stillHere=()=>pending===job&&state===owner&&active()&&ym===f.ym&&el('live-summary')
  try{
   if(f.partial){
    const v=await transport({op:'monthClose',step:'readPartial',ym:f.ym,summary:true})
    if(!stillHere())return
    if(!v?.partial||v.ym!==f.ym||v.rev!==f.rev||v.through!==f.through||!v.rows?.length||
       v.rows.some(r=>state.names[r.id]!==r.name))throw Error()
    saved={...v,key}
    el('live-summary').innerHTML=show(saved)
    return
   }
   const data=await transport({op:'monthClose',step:'history',ym:f.ym})
   if(job!==pending||owner!==state)return
   const r=checkedTrial(data,f.ym,state.names),m=r.latest
   if(!r.history||!m||m.through!==r.through||m.gross!==r.total.gross||m.payable!==r.total.payable||m.parking!==r.total.parking||!Number.isInteger(m.rev))throw Error()
   if(state.parkingPlan&&r.rows.some(a=>(a.parking??0)!==(fixedParking_(state.parkingPlan,a.id,r.ym)??0)))throw Error()
   if(state.premiumPlan&&r.rows.some(a=>{
    const p=fixedPremium_(state.premiumPlan,a.id,r.ym)
    return a.insurance!==p?.insurance||a.labor!==p?.labor
   }))throw Error()
   if(['insurance','labor','afterPremium'].some(k=>m[k]!==r.total[k]))throw Error()
   if(m.rev!==f.rev||m.through!==f.through){
    if(m.rev>f.rev)dirty=true
    throw Error()
   }
   if(!stillHere())return
   // Retain only the fields displayed by this view, never the full report.
   const rows=r.rows.map(a=>commissionAdminRow_(a))
   saved={key,ym:f.ym,rows,total:r.total,through:r.through,rev:m.rev,status:r.warnings.length?'待核對':f.status}
   el('live-summary').innerHTML=show(saved)
   bindAdminCommission(el('live-summary'),saved)
  }catch(e){
   if(job!==pending||owner!==state||denied(e))return
   if(stillHere())el('live-summary').innerHTML=sec(note('這個月的試算尚未讀取成功，請重新整理。')+btn('重新讀取試算','call()','btn white'))
  }finally{
   if(job===pending){pending=null;if(dirty)sync()}
  }
 }
 async function sync(){
  if(!active()||document.hidden||refreshing||pending||busy||root.querySelector('dialog[open]'))return
  const before=state,ticket=epoch
  dirty=false;refreshing=true;checkedAt=Date.now()
  try{
   const fresh=await transport(null)
   if(before!==state||ticket!==epoch)return
   if(!fresh?.admin||fresh.user!==before.user){logout();notify('帳號或權限已變更，請重新登入。');return}
   if(!active()){dirty=true;return}
   if(!fresh.monthly||JSON.stringify(fresh.monthly)===JSON.stringify(before.monthly)&&JSON.stringify(fresh.netMonth)===JSON.stringify(before.netMonth))return
   const latest=newestMonth(before)
   // Do not overwrite edits or advance the book's write version in the background.
   before.monthly=fresh.monthly
   before.netMonth=fresh.netMonth
   if(!ym||ym===latest||!months(before).includes(ym)&&!before.records.some(r=>r.ym===ym)){
    const next=newestMonth(before)
    if(editorMonth===ym)editorMonth=next
    ym=next
   }
   saved=null
   go(10)
  }catch(e){
   if(before===state&&ticket===epoch&&!denied(e)&&active())notify('暫時無法取得最新試算，畫面保留上次資料。')
  }finally{refreshing=false}
 }
 function screen(){
  if(!state?.admin||!state.monthly){clear();return}
  if(!watch){
   checkedAt=Date.now()
   watch=setInterval(()=>{if(active()&&Date.now()-checkedAt>55000)sync()},60000)
   try{
    channel=new BroadcastChannel(topic)
    // No payroll or session data travels between tabs. Re-check the current
    // account directly with the server, even when the sender shares our origin.
    channel.onmessage=e=>{if(e.data==='refresh'){dirty=true;sync()}}
   }catch{}
  }
  if(!active())return
  const f=state.monthly[ym]
  if(f&&el('live-summary')){
   if(saved?.key===stamp(f))bindAdminCommission(el('live-summary'),saved)
   else load(f)
  }
  if(dirty||Date.now()-checkedAt>55000)sync()
 }
 function focus(){if(active()&&!document.hidden&&(dirty||Date.now()-checkedAt>5000))sync()}
 window.addEventListener('focus',focus)
 document.addEventListener('visibilitychange',focus)
 return {months,newestMonth,panel,clear,screen}
})()


// Markup shared by the live portal and the local demonstration.
const glyphs={
  people:'<circle cx="9" cy="7.5" r="3.6"/><path d="M2.5 20v-1a6 6 0 0 1 6-6h1a6 6 0 0 1 6 6v1M16 4.3a3.5 3.5 0 0 1 0 6.6M18 13.7c2.3.8 3.6 2.7 3.6 5.2V20"/>',
  price:'<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7.1a2 2 0 0 1 1.4.59l8.05 8.05a1.95 1.95 0 0 1 0 2.75l-6.66 6.66a1.95 1.95 0 0 1-2.75 0L3.59 13A2 2 0 0 1 3 11.6Z"/><circle cx="8.2" cy="8.2" r="1.4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7 3v4m10-4v4M3 10h18m-12 5 2.2 2.2 4.1-4.3"/>',
  count:'<path d="M4 8h16M3 16h16M10 3 6 21M18 3l-4 18"/>',
  fold:'<path d="m6 17 6-6 6 6M6 10l6-6 6 6"/>',
  info:'<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5.2M12 7.5v.1"/>',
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
function payTotal(title,amount,art=7,showArt=false,missing='—'){
 const value=!hide&&amount===null?missing:dollar(amount)
 const long=!hide&&value.length>10
 const toggle='<button type="button" class="mask-pay" aria-label="'+(hide?'顯示':'隱藏')+'本頁金額" data-click="toggleMask()">'+icon(hide?'hidden':'eye')+'</button>'
 return '<div class="pay-label">'+title+toggle+'</div>'+(long&&!showArt?'':pic(art))+
   '<div class="num'+(long?' long':'')+'">'+value+'</div>'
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
 return sec('<div class="duty-total"><div><span>'+esc(label)+'</span><strong>'+count+' 節</strong></div><div><span>開診費 · 每節 '+unitPrice(fee)+'</span><strong>'+dollar(amount)+'</strong></div></div>'+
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
function orderCard(review,compact=false){
 if(!review)return ''
 if(review.problem)return note(esc(review.problem)+'。請核對總表後重新整理。')
 const {through,complete,count,rate,amount,split,shifts,basis}=review
 const [,m,d]=through.split('-').map(Number)
 const period=m+'/1–'+m+'/'+d
 const dateLabel='<span class="order-date'+(complete?' complete':'')+'">'+period+' · '+(complete?'全月待核對':'期中試算')+'</span>'
 const approx=!hide&&roundedMark(rate)
 const formula=count+' 人次 '+(approx?'· ':'× ')+unitPrice(rate)
 const price='<div class="order-cost"><span>'+formula+'</span><b>'+dollar(amount)+'</b></div>'
 const detail=basis[2].map(([day,j,n])=>row(m+'/'+day+'　'+'早午晚'[j]+'診',n+' 人次')).join('')
 const more=detail?'<details><summary>逐日明細（'+shifts+' 個時段）</summary>'+detail+'</details>':''
 const link=basis[3]==='月結試算'?'<span>全月試算 第 '+basis[4]+' 版</span>':state.ordersUrl?'<a href="'+esc(state.ordersUrl)+'" target="_blank" rel="noopener">看診彙總 ↗</a>':''
 const counts=split.map((n,j)=>'<div>'+'早午晚'[j]+'診 <b>'+n+'</b></div>').join('')
 if(compact)return '<details class="inline-fold order-summary"><summary>協助開單 <span>'+formula+(approx?'　合計 ':' = ')+dollar(amount)+'</span></summary>'+
   dateLabel+'<div class="order-split">'+counts+'</div>'+link+more+'</details>'+
   (complete?'':'<p class="calendar-changes">僅計至 '+m+'/'+d+'，補齊全月資料後才能發布。</p>')
 return sec('<div class="order-head"><h3>協助開單</h3>'+dateLabel+'</div>'+price+'<div class="order-split">'+counts+'</div>'+
  (complete?'':'<p>僅計至 '+m+'/'+d+'，補齊全月資料後才能發布。</p>')+link+more,'order-summary')
}
function rosterPreview(docs){
 const s=state.duty
 if(!s)return note('請確認醫師班表及代診休診分頁。')+jump('返回管理總覽',10)
 const result=dutyMonth_(s,editorMonth),person=result.byId[id]
 const ctrl=sec('<div class="editor-head"><label>排班醫師<select aria-label="排班醫師" data-change="switchDoctor(this.value)">'+options(docs,id)+'</select></label>'+
   '<label>試算月份<input type="month" value="'+esc(editorMonth)+'" data-change="changePayMonth(this)"></label></div>','edit-panel')
 const links=state.dutyUrl&&state.changesUrl?'<div class="duty-links"><a href="'+esc(state.dutyUrl)+'" target="_blank" rel="noopener">固定班與生效日 ↗</a><a href="'+esc(state.changesUrl)+'" target="_blank" rel="noopener">代診、休診登記 ↗</a></div>':''
 const hints={error:result.errors.map(esc).join('<br>'),preview:'尚未填生效日。請在「醫師班表」E3 填入日期，這裡先顯示預估節數。',before:'該月早於生效日，保留既有薪資紀錄。',partial:'班表於 '+esc(s.start)+' 生效。僅列生效後班次，需另核對月初的出診，暫不結算全月。',active:'請核對代診與休診。修改班表後請重新整理。'}
 return ctrl+links+orderCard(editorAssist())+(result.mode==='active'?'<p class="hint">'+hints.active+'</p>':note(hints[result.mode]))+(person?dutyTiming(editorMonth)+dutyCalendar(person,'試算出診'):'')+
   (result.mode==='active'&&person?btn('核對並輸入薪資','go(12)'):'')+jump('返回管理總覽',10)
}
function dutyTiming(month){
 return state.duty&&dutyPending_(month,state.duty.today)?note('整月試算含尚未到診的班次。可先存草稿，月底核對後才能發布。'):''
}
function confirmAction(op,name,m,extra,approved){
 const title=verbs[op],person=esc(name)
 const month=['account','invite'].includes(op)?'':date(m)
 const contact=extra.to||extra.email
 const confirmLabel=op==='publish'?'確認發布':extra.to?'確認寄送':op==='confirm'?'確認薪資':op==='ask'||op==='reply'?'確認送出':'確認儲存'
 const release=op==='publish'&&extra.expected?JSON.parse(extra.expected):null
 const calendar=release?.duty
 const summary=release?'<div class="release-confirm">實領 <strong>'+dollar(release.net)+'</strong></div><p>'+(extra.to?'發布後寄送通知信':'只發布薪資，不寄通知信')+'</p>':''
 const hint=op==='publish'?(calendar?'請確認本月實際出診共 '+calendar.count+' 節。發布後本人可查閱月曆與薪資。':'發布後，該醫師就能查閱這個月份的薪資。'):op==='invite'?'請核對姓名與 Gmail。醫師須使用本人帳號登入。':op==='confirm'?'送出後會記錄本次確認時間。':''
 const box=document.createElement('dialog')
 if(typeof box.showModal!=='function'){
   if(confirm([title,name,month,release?'實領 '+dollar(release.net)+(extra.to?'，寄送通知信':'，不寄通知信'):'',contact].filter(Boolean).join('\n')+'？'))approved()
   return
 }
 box.className='confirm-box'
 box.setAttribute('aria-labelledby','action-title')
 box.setAttribute('aria-describedby','action-summary')
 box.innerHTML='<div class="action-heading">'+pic(extra.to?3:7)+'<h2 id="action-title">'+title+'</h2></div>'+
   '<div id="action-summary"><div class="action-info"><b>'+person+'</b>'+(month?'　'+esc(month):'')+
   (contact?'<div class="address">'+esc(contact)+'</div>':'')+'</div>'+
   summary+(hint?'<p>'+hint+'</p>':'')+(extra.to?'<div class="identity">'+icon('mail')+'信件不含薪資金額</div>':'')+'</div>'+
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
function distribution(r,total,extra=''){
 return sec(h('門診人次分布')+['純內科','針傷科','內針科'].map((t,j)=>{
  const v=[r.internal,r.injury,r.both][j],pct=total?Math.round(v*100/total):0
  return row(t,v+' 人次　'+pct+'%')+'<div class="track"><div style="width:'+pct+'%"></div></div>'
 }).join('')+extra)
}
function trialAmount(t,label){
 const parts=t.parking?'門診與醫令 '+dollar(t.gross)+' ＋ 停車補助 '+dollar(t.parking)+'<br>':''
 if(Number.isFinite(t.afterPremium))return payTotal(label,t.payable)+'<p>'+parts+
   '健保 − '+dollar(t.insurance)+'　勞保 − '+dollar(t.labor)+'<br><b>扣保費後試算 '+dollar(t.afterPremium)+'</b><br>未計其他個人加扣款</p>'
 return payTotal(label,t.payable??t.gross)+'<p>'+parts+'未扣健保、勞保及其他個人款項</p>'
}
// The calculator reuses the same cent arithmetic as the server. A doctor's
// private inputs live only in this dialog, never in a request or storage.
const netFields=[['parking','停車補助',1],['insurance','個人健保',-1],['labor','個人勞保',-1],['bonus','其他加給',1],['deduction','其他扣款',-1]]
function personalValues(t){
 const {insurance,labor,bonus,deduction}=t.estimate
 return {parking:t.parking,insurance,labor,bonus,deduction}
}
function knownAmount(t){
 const p=personalValues(t)
 return netFields.reduce((sum,[k,,sign])=>partMoney_(p[k])?sum+sign*Math.round(p[k]*100):sum,Math.round(t.gross*100))/100
}
function signedPart(v,sign){
 return v===null?'<span class="net-missing">待補</span>':(hide||Math.abs(v)<.5?'':sign>0?'＋ ':'− ')+dollar(v)
}
function personalAmounts(t,ready){
 const p=personalValues(t)
 const rows=row('門診與醫令小計',dollar(t.gross))+netFields.filter(([k])=>!ready||!['bonus','deduction'].includes(k)||p[k]!==0).map(([k,title,sign])=>row(title,signedPart(p[k],sign))).join('')
 const net=ready?'<div class="commission-total"><span>本月預估實領</span><b>'+dollar(t.estimate.net)+'</b></div>':''
 const pending=!ready&&!hide?'<p class="net-note">待補項目尚未列入。你可以先試填，金額只在這個畫面顯示。</p>'+btn('自行試算實領','openNet()','btn white'):''
 return sec('<div class="net-title">'+h('本月加扣明細')+'<small>單位：元</small></div>'+rows+net+pending,'net-detail')
}
function netShortcut(){
 if(!state.admin||hide||!state.netMonth)return ''
 const open=Object.values(state.netMonth.byId).filter(v=>!v.closed)
 const missing=open.filter(v=>!v.parts||Object.values(v.parts).includes(null)).length
 const label=!open.length?'已發布':missing?'待補 '+missing+' 位':'已填妥'
 return btn('<span>'+icon('cover')+'本月加扣款</span><small aria-hidden="true">'+label+'</small>'+icon('right'),'openNet()','row net-launch')
}
function adminNetRow(d,rev){
 const data=state?.netMonth,v=data?.byId?.[d]
 if(!state?.admin||!v||ym!==data.ym||data.rev!==rev||v.closed)return ''
 return row('預估實領',v.invalid?'待核對':v.net===null?'加扣款待補':dollar(v.net))
}
function openNet(){
 const owner=state,manager=owner?.admin
 if(!owner||busy||hide||root.querySelector('dialog[open]'))return
 const month=manager?owner.netMonth:null,t=manager?null:personalTrial(owner)
 if(manager?!month||![10,17].includes(page):page!==2||!t?.estimate||t.estimate.net!==null)return
 const people=manager?Object.keys(month.byId).map(d=>{
  const v=month.byId[d],status=v.closed?'已發布':!v.parts?'待核對':Object.values(v.parts).includes(null)?'待補':'已填妥'
  return [d,owner.names[d]+' · '+status]
 }):[[t.id,owner.names[t.id]]]
 if(!people.length)return
 let person=people.some(pair=>pair[0]===id)?id:people[0][0]
 const label=date(manager?month.ym:t.ym)
 const box=document.createElement('dialog')
 box.className='net-box';box.setAttribute('aria-labelledby','net-title')
 box.innerHTML='<div class="net-top"><div><small>'+label+'</small><h2 id="net-title">'+(manager?'本月加扣款':'自行試算實領')+'</h2></div>'+
  '<button type="button" class="net-cross" aria-label="關閉視窗">×</button></div>'+
  (manager?'<label class="net-switch">醫師<select id="net-doctor">'+options(people,person)+'</select></label>':'')+
  '<div class="net-body"></div>'
 root.appendChild(box)
 const area=box.querySelector('.net-body'),picker=box.querySelector('select')
 let changed=false
 const current=()=>box.isConnected&&state===owner&&!busy&&!hide
 const discard=()=>!changed||!manager||window.confirm('放棄還沒儲存的加扣款？')
 const close=()=>{if(box.open)box.close();box.remove()}
 const cancel=()=>{if(discard())close()}
 box.oncancel=e=>{e.preventDefault();cancel()}
 box.querySelector('.net-cross').onclick=cancel
 if(picker)picker.onchange=()=>{
  if(!current()||!discard()){picker.value=person;return}
  if(!people.some(pair=>pair[0]===picker.value)){picker.value=person;return}
  person=picker.value;changed=false;render()
 }
 function render(){
  const d=person,s=manager?month.byId[d]:{parts:personalValues(t),gross:t.gross}
  if(!s?.parts){area.innerHTML=note(s?.closed?'本月已發布，請查看正式薪資單。':'請先核對這位醫師的資料。');return}
  const {parts,reference:ref,draft}=s
  const locked=k=>manager?(k==='parking'&&s.lockedParking||k==='insurance'&&s.lockedHealth||k==='labor'&&s.lockedLabor):parts[k]!==null
  const premium=manager&&s.lockedLabor?parts:null
  const hint=manager?'以正數填寫，沒有請填 0，未確認請留白。':'僅補入待確認的金額。沒有請填 0，關閉後會清除，不會傳送給診所。'
  const fields=netFields.map(([k,title,sign])=>{
   const fixed=locked(k)
   return '<label><span><i class="'+(sign>0?'addition':'minus')+'">'+(sign>0?'＋':'−')+'</i>'+title+
    (fixed?'<small>'+(manager?k==='parking'||premium?'固定':'參數':'已登記')+'</small>':'')+'</span>'+
    '<input id="net-'+k+'" aria-label="'+title+'" type="number" inputmode="decimal" step="0.01" min="0" max="100000000" autocomplete="off" placeholder="待補"'+
    (fixed?' readonly aria-readonly="true"':'')+' value="'+esc(parts[k]??'')+'"></label>'
  }).join('')
  const reference=ref?'<div class="net-reference"><div><b>上月參考</b> · '+date(ref.ym)+'</div>'+
   '<span>健保 '+(ref.insurance===null?'未填':dollar(ref.insurance))+'　勞保 '+(ref.labor===null?'未填':dollar(ref.labor))+'</span>'+
   (ref.review?'<p>上月原表有註記，請先核對來源，再自行填入本月金額。</p>':
    ['insurance','labor'].some(k=>!locked(k)&&ref[k]!==null)?'<button class="net-use" type="button">帶入未填保費</button>':'')+'</div>':''
  const through=manager?month.through:t.through
  area.innerHTML='<p class="net-note">'+hint+'</p><div class="net-fields">'+fields+'</div>'+
    '<div class="net-tools"><button type="button" class="net-zeros">無其他加扣款</button>'+
    (draft?'<button type="button" class="net-draft">參考草稿加扣款</button>':'')+'</div>'+reference+
    (premium?'<p class="net-note">健保及勞保按月自動扣一次。請勿再填入其他扣款。</p>':
      manager&&s.lockedHealth?'<p class="net-note">健保取自生效中的「醫師薪資參數」。如需變更，請至參數頁修改。</p>':'')+
    (s.reviewDeduction?note('原其他扣款 '+dollar(s.reviewDeduction)+' 與保費同額，暫不列計。請先核對，再填入實際其他扣款。'):'')+
    '<div class="net-preview"><div><span>門診與醫令'+(through?' · '+Number(through.slice(5,7))+'/'+Number(through.slice(8)):'')+'</span><b>'+(s.gross===null?'待上傳':dollar(s.gross))+'</b></div>'+
    (premium&&Number.isFinite(s.gross)?'<div><span>扣保費後試算</span><b>'+dollar(netPreview_(s.gross,{...parts,bonus:0,deduction:0}))+'</b></div>':'')+
    '<div><span>'+(manager?'預估實領':'自行試算結果')+'</span><strong id="net-result" role="status"></strong></div></div>'+
    '<p class="net-note" id="net-status" aria-live="polite"></p>'+
    (manager?'<div class="net-actions"><button type="button" class="btn white net-back">取消</button><button type="button" class="btn net-save">儲存本月試算</button></div>':
      '<button type="button" class="btn net-back">關閉試算</button>')
  const field=k=>box.querySelector('#net-'+k)
  const back=area.querySelector('.net-back'),save=area.querySelector('.net-save')
  const result=area.querySelector('#net-result'),status=area.querySelector('#net-status')
  const fieldsArea=area.querySelector('.net-fields')
  const enabled=netFields.map(x=>x[0]).filter(k=>!locked(k))
  const read=()=>Object.fromEntries(netFields.map(([k])=>{
   const input=field(k)
   return [k,locked(k)?parts[k]:!input.validity.valid?NaN:input.value===''?null:input.valueAsNumber]
  }))
  const recalc=()=>{
    const p=read(),valid=netPartsValid_(p)
    const total=valid?netPreview_(s.gross,p):null
    result.textContent=total!==null?dollar(total):!valid?'請核對':s.gross===null?'待上傳':'待補'
    status.textContent=!valid?'請輸入 0 至 1 億元的金額，最多兩位小數。':
     manager?'儲存後只更新本人試算，不會發布或寄信。':total===null?'填完待補欄位就能看到結果。':'依本次填入的數值計算，實領以正式薪資單為準。'
    changed=enabled.some(k=>parts[k]!==p[k])
    if(save)save.disabled=!valid||!changed
  }
  const set=(k,v)=>{if(enabled.includes(k)&&v!==null)field(k).value=String(v)}
  fieldsArea.oninput=recalc
  const apply=area.querySelector('.net-use')
  if(apply)apply.onclick=()=>{for(const k of ['insurance','labor'])if(!field(k).value)set(k,ref[k]);recalc()}
  area.querySelector('.net-zeros').onclick=()=>{set('bonus',0);set('deduction',0);recalc()}
  if(!enabled.some(k=>k==='bonus'||k==='deduction'))area.querySelector('.net-zeros').hidden=true
  if(draft)area.querySelector('.net-draft').onclick=()=>{
    if(!window.confirm('以本月草稿的保費、停車補助與「其他加減項」取代可編輯欄位？自訂明細和備註不會帶入。'))return
    for(const k of ['insurance','labor','parking'])set(k,draft[k])
    set('bonus',Math.max(0,draft.adjust));set('deduction',Math.max(0,-draft.adjust));recalc()
  }
  back.onclick=cancel
  if(save){
   let confirmed=null
   function confirm(value){
    confirmed=value
    picker.disabled=!!value
    for(const k of enabled)field(k).readOnly=!!value
    for(const node of area.querySelectorAll('.net-tools,.net-use'))node.hidden=!!value
    back.textContent=value?'返回修改':'取消'
    save.textContent=value?'確認儲存':'儲存本月試算'
    if(value)status.textContent=owner.names[d]+' · '+label+'。確認後本人可見已填金額，空白項目保留待補。'
    else recalc()
   }
   back.onclick=()=>confirmed?confirm(null):cancel()
   save.onclick=()=>{
    if(!current()||!changed||picker.value!==d||owner.netMonth!==month)return
    const p=read()
    if(!netPartsValid_(p))return recalc()
    const duplicate=matchesPremium_(premium,p.deduction)
    if(!confirmed){
     if(duplicate&&!window.confirm('其他扣款 '+dollar(p.deduction)+' 與固定保費同額。請先核對來源。確定這是健保及勞保以外的另一筆扣款？'))return
     return confirm(p)
    }
    if(JSON.stringify(confirmed)!==JSON.stringify(p))return confirm(null)
    close()
    call({op:'estimate',id:d,ym:month.ym,version:owner.version,parts:p,...(duplicate?{otherConfirmed:true}:{})},page)
   }
  }
  recalc()
 }
 render()
 box.showModal()
}
// Show the saved calculation, never the current rate card. The trial tuples
// are [label, quantity, rate, amount]. Book items put the amount before rate.
function commissionMoney(n){
 return !hide&&n<=-.5?'−'+dollar(-n):dollar(n)
}
function commissionSum(lines){
 return lines.reduce((s,l)=>s+Math.round(l.amount*100),0)/100
}
// Presentation only. The saved unit price already includes the commission.
const selfPayShares={'自費中藥':15,'自費針灸':50,'穴位埋線':25,'減重處方':10,'減重藥錠':10}
function commissionName(label,price){
 const normalized=label.normalize('NFKC').replace(/\s+/g,'')
 const match=normalized.match(/^([^()]+)(?:\((\d+(?:\.\d+)?)元(?:\/天)?\))?(?:\((\d+(?:\.\d+)?)%\))?$/)
 if(!match||!Object.hasOwn(selfPayShares,match[1]))return esc(label)
 const [,name,base,printed]=match,share=selfPayShares[name]
 // Keep a different historical agreement or a conflicting original fee intact.
 if(printed&&Number(printed)!==share)return esc(label)
 if(base&&Number.isFinite(price)&&Math.abs(Number(base)*share-price*100)>.001)return esc(label)
 return '<span class="c-service">'+esc(name)+'</span><span class="c-share">('+share+'%)</span>'
}
function trialCommission(t){
 if(!t.commission)return ''
 const {lines,uncapped,tiers}=t.commission
 const count=whole
 const items=lines.map(([label,n,price,amount],j)=>{
  const unit=j===0?'節':j===19?'單位':j===24||j===26?'天':j===25?'隻':j>=20&&j<=23||j===27?'次':'人次'
  const hint=j===2&&t.assists?'純藥 '+count(n+t.assists)+' 人次，扣除協助開單 '+count(t.assists)+' 人次':
   j===18&&uncapped>n?'原有 '+count(uncapped)+' 人次，上限 '+count(n)+' 人次':
   j===17?'內針 '+count(t.both)+' 人次，'+(n?'超過 '+count(t.both-n)+' 人次的部分倒扣':'本月未超額'):''
  return {label:label.split('（')[0],n,price,amount,unit,hint,tiers:j===28?tiers:null,j,card:j>=2&&j<17?(j<10?'1':'2–6'):''}
 })
 const selfPay=[items[24],items[27],items[25],items[26],...items.slice(28)]
 const groups=[items.slice(0,2),items.slice(2,17),items.slice(18,24),selfPay,[items[17]]]
 if(commissionSum(items)!==t.gross)return note('抽成細項待核對')
 return commissionBook(groups,t.gross,false)
}
// Published records can predate the monthly uploader. Preserve the original
// description and never infer a missing quantity or a historical unit price.
function recordedCommission(record){
 const groups=Array.from({length:6},()=>[])
 for(const [j,[label,n,amount,price]] of record.items.entries()){
  if(!Number.isFinite(amount)||typeof label!=='string')return ''
  const title=label.normalize('NFKC').replace(/\s+/g,'')
  if(parkingLabel_(label)||premiumLabel_(label)||/^其他(加減項|加給|扣款)$/.test(title))continue
  const group=/^(開診|開單人次|協助開單)/.test(title)?0:
    /倒扣|針加開藥超額/.test(title)||amount<0?4:
    /^(傷科處理|整合醫療|[中高]度複雜)/.test(title)?2:
    /^(自費|穴位埋線|減重|助孕)/.test(title)?3:
    /^(純藥|傷藥|針藥|脫藥|針傷|純針|純傷|傷\(|門診)/.test(title)?1:5
  const card=group!==1?'':/(\(2[-–~]6\)|卡序2[-–~]6)/.test(title)?'2–6':/(\(1\)|卡序1)|^純藥/.test(title)?'1':''
  const unit=/^開診/.test(title)?'節':/^整合醫療/.test(title)?'單位':/^穴位埋線/.test(title)?'隻':
   /^(自費中藥|減重處方|減重藥錠)/.test(title)?'天':/^([中高]度複雜|自費針灸)/.test(title)?'次':group===5?'':'人次'
  const name=card?label.replace(/（(?:1|2–6)）$/,''):label
  groups[group].push({label:name,n,price,amount,unit,card,j})
 }
 const lines=groups.flat()
 if(!lines.length||!groups.slice(0,5).some(g=>g.length))return ''
 return commissionBook(groups,commissionSum(lines),true)
}
// Reading mode belongs to this login, never to the physician's payroll record.
let commissionChoice='',commissionViewport
function applyCommissionReading(book){
 const mode=commissionChoice||(commissionViewport.matches?'table':'large')
 book.dataset.reading=mode
 for(const button of book.querySelectorAll('.c-modes button')){
  button.setAttribute('aria-pressed',String(button.dataset.view===mode))
 }
}
function bindCommissionReading(book){
 if(!commissionViewport){
  commissionViewport=window.matchMedia('(min-width:768px)')
  commissionViewport.addEventListener('change',()=>{
   if(!commissionChoice)document.querySelectorAll('.commission-book[data-reading]').forEach(applyCommissionReading)
  })
 }
 for(const button of book.querySelectorAll('.c-modes button')){
  button.addEventListener('click',()=>{
   commissionChoice=button.dataset.view
   applyCommissionReading(book)
  })
 }
 applyCommissionReading(book)
}
function commissionBook(groups,total,recorded){
 const names=['開診與協助開單','門診抽成','醫令加成','自費抽成','超額倒扣','原單其他項目']
 const money=commissionMoney,count=whole
 const all=groups.flat()
 const title='<div class="book-title">'+h('抽成細項')+'<span class="item-count">'+(recorded?'原單明細':all.length+' 項')+'</span></div>'
 if(hide)return sec(title+'<p class="masked-lines">已隱藏單價及金額，請點選眼睛圖示查看細項。</p>','commission-book masked')
 const isZero=l=>l.n===0&&l.amount===0
 const modes='<div class="c-modes" role="group" aria-label="閱讀方式"><button type="button" data-view="large">大字</button><button type="button" data-view="table">表格</button></div>'
 const tools='<div class="c-top">'+title+modes+'</div><div class="c-tools"><label><input type="checkbox" class="show-zero"><span class="c-switch" aria-hidden="true"></span>顯示零數量項目</label>'+
  '<button type="button" class="expand-all">'+icon('fold')+'<span>全部收合</span></button></div>'
 const units={'人次':'人次','節':'節數','天':'天數','次':'次數','單位':'單位數','隻':'隻數'}
 function renderLine(l){
  const {label,n,price,amount,unit,hint,tiers,j,card}=l
  const numeric=Number.isFinite(n),graded=price==='分級計價'
  const qty=numeric?roundedMark(n)+count(n):n==null||n===''?'原單未列數量':esc(n)
  const rate=Number.isFinite(price)?roundedMark(price)+money(price):graded?'分級計價':'未列'
  const symbol=unit==='人次'?'people':unit==='節'||unit==='天'?'calendar':'count'
  const unitName=numeric&&units[unit]||'數量'
  const q='<span class="c-qty"><span class="c-label">'+icon(symbol)+unitName+'</span><span class="c-number"><span class="c-value">'+qty+'</span>'+
   (numeric&&!card&&unit?'<span class="c-suffix"> '+unit+'</span>':'')+'</span></span>'
  const r='<span class="c-rate"><span class="c-label">'+icon('price')+(graded?'計價':'單價')+'</span><span class="c-value">'+rate+'</span></span>'
  const op=numeric&&Number.isInteger(n)&&Number.isInteger(price)?'×':'·'
  const split=(tiers||[]).map(([q,p,share,fee])=>'<div class="tier"><span><span class="t-qty">'+count(q)+' 人次</span> × <span class="t-rate">'+roundedMark(p)+money(p)+'</span> × '+roundedMark(share)+count(share)+'%</span><b>'+money(fee)+'</b></div>').join('')
  return '<div data-item="'+j+'" class="commission-line'+(isZero(l)?' empty-item':'')+(amount<0?' negative':'')+(!numeric||graded?' text-value':'')+'">'+
   '<div class="c-line"><strong>'+commissionName(label,price)+'</strong><div class="c-calc">'+q+'<span class="c-times">'+op+'</span>'+r+'</div><b>'+money(amount)+'</b></div>'+
   (hint?'<div class="c-hint">'+icon('info')+'<span>'+esc(hint)+'</span></div>':'')+split+'</div>'
 }
 function renderLines(list,visits=false){
  const zero=list.every(isZero)
  const reason=list.length===1&&list[0].hint?list[0].hint:'本月沒有計薪數量'
  const columns='<div class="c-columns"><span>項目</span><span>'+icon(visits?'people':'count')+(visits?'人次':'數量')+'</span><span>'+icon('price')+'單價</span><span>金額</span></div>'
  return (zero?'<div class="no-items">'+esc(reason)+'</div>':'')+columns+list.map(renderLine).join('')
 }
 function card(lines,seq){
  const part=lines.filter(l=>l.card===seq)
  if(!part.length)return ''
  if(!seq)return renderLines(part)
  const qty=part.every(l=>Number.isFinite(l.n))?count(part.reduce((s,l)=>s+l.n,0))+' 人次':''
  return '<div class="card-title"><strong>卡序 '+seq+'</strong><span>'+qty+'</span><b>'+money(commissionSum(part))+'</b></div>'+renderLines(part,true)
 }
 function group(k){
  const lines=groups[k]
  if(!lines?.length)return ''
  const detail=k===1?['1','2–6',''].map(s=>card(lines,s)).join(''):renderLines(lines)
  // The monthly import excludes tablet orders. A reference is not a payroll row.
  const omitted=k===3&&!recorded&&!lines.some(l=>l.label.startsWith('減重藥錠'))?
   '<div class="c-omitted"><strong>'+commissionName('減重藥錠')+'</strong><span>未列入本月試算</span></div>':''
  const sub=commissionSum(lines)
  return '<details class="g g'+k+(sub<0?' negative':'')+'" open><summary>'+icon('right')+'<strong>'+names[k]+'</strong><b>'+money(sub)+'</b></summary><div class="group-content">'+detail+omitted+'</div></details>'
 }
 const contents=[[0,1],[2,3,4,5]].map(keys=>'<div class="stack">'+keys.map(group).join('')+'</div>').join('')
 const sum='<div class="commission-total"><span>'+(recorded?'原單項目小計':'門診與醫令小計')+'</span><b>'+money(total)+'</b></div>'
 const explanation=all.some(l=>roundedMark(l.price)||roundedMark(l.amount)||roundedMark(l.n)||l.tiers?.some(t=>t.some(roundedMark)))?
  '<p class="c-rounding">'+roundingNote+'</p>':''
 return sec(tools+explanation+'<div class="groups">'+contents+'</div>'+sum,'commission-book'+(recorded?' recorded':''))
}
function bindCommission(scope){
 const book=scope.querySelector('.commission-book:not(.masked)')
 if(!book||book.dataset.ready)return
 book.dataset.ready='true'
 bindCommissionReading(book)
 const toggle=book.querySelector('.expand-all'),zero=book.querySelector('.show-zero')
 const groups=[...book.querySelectorAll('details.g')],all=book.querySelectorAll('.commission-line').length
 const update=()=>{
  const open=groups.every(g=>g.open)
  toggle.querySelector('span').textContent=open?'全部收合':'全部展開'
  toggle.setAttribute('aria-expanded',String(open))
 }
 function filter(){
  book.classList.toggle('include-zero',zero.checked)
  const visible=zero.checked?all:all-book.querySelectorAll('.empty-item').length
  book.querySelector('.item-count').textContent=visible+' / '+all+' 項'
 }
 for(const g of groups)g.addEventListener('toggle',update)
 toggle.addEventListener('click',()=>{
  const next=!groups.every(g=>g.open)
  for(const g of groups)g.open=next
  update()
 })
 zero.addEventListener('change',filter)
 filter();update()
}
function verifiedAdminParts(v,a){
 const m=state?.netMonth,entry=m?.byId?.[a.id]
 if(!state?.admin||m?.ym!==v.ym||m.rev!==v.rev||m.through!==v.through||entry?.gross!==a.gross||
    entry.invalid||entry.closed||!netPartsValid_(entry.parts)||entry.net!==netPreview_(a.gross,entry.parts))return null
 return entry
}
// Interim amounts are deliberately nullable. A paid zero is different from
// an item for which no report has been supplied.
function validPending(r){
 const cents=v=>Math.round(v*100)
 const money=v=>v===null||Number.isFinite(v)&&Math.abs(v)<=1e8&&v===cents(v)/100
 const sum=a=>a.some(Number.isFinite)?a.filter(Number.isFinite).reduce((s,v)=>s+cents(v),0)/100:null
 const dateOk=x=>typeof x==='string'&&x.startsWith(r.ym+'-')&&/^20\d\d-\d\d-\d\d$/.test(x)
 if(!r?.partial||!dateOk(r.through)||!Array.isArray(r.cards)||r.cards.length!==3||
   !r.cards.every(c=>c&&money(c.amount)&&(!c.through||dateOk(c.through)))||
   ![r.sessionPay,r.assistPay,r.basic,r.loss,r.gain,r.parking,r.insurance,r.labor,r.known,r.afterPremium].every(money)||
   r.basic!==sum(r.cards.map(c=>c.amount)))return false
 const subtotal=sum([r.sessionPay,r.assistPay,r.basic,r.loss,r.gain])
 if(r.known!==(subtotal===null?null:sum([subtotal,r.parking])))return false
 return r.afterPremium===([r.known,r.insurance,r.labor].every(Number.isFinite)?sum([r.known,-r.insurance,-r.labor]):null)
}
function pendingMoney(v){
 return Number.isFinite(v)?dollar(v):'<span class="not-priced">待補</span>'
}
function pendingNote(r){
 const missing=[]
 if(r.scheduleSource!=='file')missing.push('全院班表')
 if(!r.visitsThrough)missing.push('就診月報')
 if(r.cards.some(c=>!c.through))missing.push('卡序')
 if(!r.medThrough)missing.push('醫令清單')
 if(r.missingTiers)missing.push('自費傷科分級')
 if(r.cards.some(c=>c.through&&c.amount===null)||r.cards.every(c=>c.through)&&r.loss===null||r.medThrough&&r.gain===null&&!r.missingTiers)missing.push('人次或截止日核對')
 if(r.known!==null&&(r.insurance===null||r.labor===null))missing.push('保費')
 return missing.length?'待補或核對　'+missing.join('、'):'本人的已知項目已列入'
}
function pendingRows(r){
 const dateHint=v=>v?esc(v.slice(5).replace('-','/')):''
 const coverage=(printed,actual)=>actual&&printed!==actual?'實績至 '+dateHint(actual)+'（原標示 '+dateHint(printed)+'）':dateHint(printed)
 const detail=(name,v,hint)=>row(name+(hint?'<small>'+esc(hint)+'</small>':''),pendingMoney(v))
 const known=r.known!==null
 const visits=r.visitsThrough?'月報至 '+dateHint(r.visitsThrough):''
 return '<div class="pending-lines">'+
  (r.scheduleSource==='book'?'<p class="pending-help">全院班表待補，目前依薪資簿班表計算。</p>':'')+
  detail('開診費',r.sessionPay,r.sessions===null?'':r.sessions+' 節　'+visits)+
  detail('協助開單費',r.assistPay,r.assists===null?'':r.assists+' 人次　'+visits)+
  r.cards.map((c,i)=>detail(['早診','午診','晚診'][i]+'看診抽成',c.amount,[coverage(c.through,c.cutoff),c.reason].filter(Boolean).join('　'))).join('')+
  detail('內針倒扣',r.loss,r.loss===null?'待三班同日資料核對':'')+
  detail('醫令加成',r.gain,[coverage(r.medThrough,r.medCutoff),r.missingTiers?'自費傷科 '+r.missingTiers+' 次待分級':'',r.medThrough&&r.gain===null&&!r.missingTiers?'超過截止日，未計入':''].filter(Boolean).join('　'))+
  detail('停車補助',known?r.parking:null,'')+
  detail('已知項目小計',r.known,'')+
  detail('健保',known&&r.insurance!==null?-r.insurance:null,'')+
  detail('勞保',known&&r.labor!==null?-r.labor:null,'')+
  '<div class="pending-end">'+detail('扣保費後試算',r.afterPremium,'')+'</div></div>'
}
function pendingHero(v,total,subtitle){
 const stamp='<div class="live-stamp"><span class="trial-type">期中試算・待補</span><span>截至 '+esc(v.through.slice(5).replace('-','/'))+'　·　第 '+v.rev+' 版</span></div>'
 return sec(stamp+payTotal('已知項目小計',total,7,false,'待補')+'<p>'+subtitle+'</p><p>待補項目及其他個人加扣款尚未計入。</p>','green live-total pending-hero')
}
function pendingAdminPanel(v){
 const total=key=>{
  const rows=v.rows.filter(r=>r.known!==null)
  return rows.length&&rows.every(r=>Number.isFinite(r[key]))?rows.reduce((s,r)=>s+Math.round(100*r[key]),0)/100:null
 }
 if(new Set(v.rows.map(r=>r.id)).size!==v.rows.length||v.rows.some(r=>r.ym!==v.ym||r.rev!==v.rev||r.through!==v.through||!validPending(r))||
   v.total!==total('known')||v.afterPremium!==total('afterPremium'))return note('待補試算金額待核對，請重新整理。')
 const lines=v.rows.map(r=>'<details><summary><span><strong>'+esc(r.name)+'</strong><small>'+esc(pendingNote(r))+'</small></span><b>'+pendingMoney(r.known)+'</b></summary>'+pendingRows(r)+'</details>').join('')
 return pendingHero(v,v.total,'已收 '+v.received+' / '+v.required+' 份　·　扣保費後 '+pendingMoney(v.afterPremium))+
  sec('<div class="book-title">'+h('各醫師試算')+'<small>已知小計</small></div>'+lines,'pending-group')
}
function adminCommissionPanel(v){
 if(!state?.admin||v.ym!==ym||!v.rows?.length||v.rows.some(r=>state.names[r.id]!==r.name))return ''
 if(v.partial)return pendingAdminPanel(v)
 const t=v.total,count=whole,parts=v.rows.map(a=>verifiedAdminParts(v,a))
 const ready=parts.every(x=>Number.isFinite(x?.net))
 const total=ready?parts.reduce((s,p)=>s+Math.round(p.net*100),0)/100:null
 const tag='<span class="trial-type">'+esc(v.status)+'</span>'
 const day=Number(v.through.slice(5,7))+' 月 '+Number(v.through.slice(-2))+' 日'
 const metrics=[['醫師',v.rows.length],['開診',t.sessions],['實看',t.real],['協助開單',t.assists]]
 const amount=ready?payTotal('全體預估實領',total):trialAmount(t,'本月試算合計')
 const hero=sec('<div class="live-stamp">'+tag+'<span>截至 '+day+'　·　第 '+v.rev+' 版</span></div>'+amount+
  '<div class="live-counts">'+metrics.map(([k,n])=>'<span>'+k+'<b>'+count(n)+'</b></span>').join('')+'</div>','green live-total')
 const warning=v.status==='待核對'?note('這批資料仍有待核對項目，請至行政月結查看。'):''
 const selected=v.rows.find(r=>r.id===v.selected)||v.rows[0]
 const people=v.rows.map((a,i)=>'<button type="button" class="live-doctor" data-doctor="'+esc(a.id)+'" aria-pressed="'+(a.id===selected.id)+'">'+
   '<span>'+esc(a.name)+'<small>'+a.sessions+' 診 · 實看 '+count(a.real)+' 人次</small></span><b>'+dollar(ready?parts[i].net:a.payable??a.gross)+'</b>'+icon('right')+'</button>').join('')
 const roster=sec('<div class="book-title">'+h('各醫師試算')+'<small>'+(ready?'預估實領':'試算應發')+'</small></div>'+people,'live-list')
 const recap=ready?'<details class="live-fold clinic-sum"><summary>全體加扣明細</summary>'+row('門診與醫令小計',dollar(t.gross))+
   netFields.map(([key,title,sign])=>row(title,signedPart(parts.reduce((s,r)=>s+Math.round(r.parts[key]*100),0)/100,sign))).join('')+
   row('全體預估實領',dollar(total))+'</details>':''
 return '<div class="commission-layout live-layout"><div class="pay-overview">'+hero+warning+roster+'</div>'+
  '<div class="live-detail">'+adminCommissionSheet(selected)+'</div><div class="pay-other"><div class="active-adjust">'+adminCommissionAdjust(v,selected)+'</div>'+recap+'</div></div>'
}
function adminCommissionSheet(a){
 return '<div class="detail-header" tabindex="-1"><strong>'+esc(a.name)+'</strong><span>開診 '+a.sessions+' 診</span><span>實看 '+whole(a.real)+' 人次</span><span>協助開單 '+whole(a.assists)+' 人次</span>'+
  '<button type="button" class="back-roster">返回名單</button></div>'+trialCommission(a)
}
function adminCommissionAdjust(v,a){
 const entry=verifiedAdminParts(v,a),p=entry?.parts,ready=Number.isFinite(entry?.net)
 const start='<div class="net-title">'+h(esc(a.name)+' · 本月加扣明細')+'</div>'+row('門診與醫令小計',dollar(a.gross))
 const avg=a.sessions?row('每診平均',averageLabel(a.real,a.sessions)):''
 const confirmed=ready?netFields.filter(([k])=>!['bonus','deduction'].includes(k)||p[k]!==0)
  .map(([k,title,sign])=>row(title,signedPart(p[k],sign))).join('')+
  '<div class="commission-total"><span>本月預估實領</span><b>'+dollar(entry.net)+'</b></div>':''
 const pending=ready?'':(a.parking?row('停車補助',dollar(a.parking)):'')+row('試算應發',dollar(a.payable??a.gross))+
  (Number.isFinite(a.afterPremium)?row('個人健保','− '+dollar(a.insurance))+row('個人勞保','− '+dollar(a.labor))+row('扣保費後試算',dollar(a.afterPremium)):'')+adminNetRow(a.id,v.rev)
 return sec(start+confirmed+pending+avg,'net-detail')
}
function bindAdminCommission(scope,v){
 const target=scope.querySelector('.live-layout')
 if(!target||target.dataset.ready||!state?.admin||!v||v.ym!==ym)return
 target.dataset.ready='true'
 bindCommission(target)
 const pane=target.querySelector('.live-detail'),buttons=[...target.querySelectorAll('.live-doctor')]
 target.addEventListener('click',e=>{
  if(!state?.admin||page!==10||v.ym!==ym||!root.contains(target)||busy)return
  if(e.target.closest('.back-roster')){
   target.querySelector('.live-doctor[aria-pressed="true"]')?.focus({preventScroll:true})
   target.querySelector('.live-list').scrollIntoView({block:'start'})
   return
  }
  const button=e.target.closest('.live-doctor')
  if(!button)return
  const a=v.rows.find(r=>r.id===button.dataset.doctor)
  if(!a||state.names[a.id]!==a.name)return
  if(button.getAttribute('aria-pressed')!=='true'){
   v.selected=a.id
   for(const b of buttons)b.setAttribute('aria-pressed',String(button===b))
   pane.innerHTML=adminCommissionSheet(a)
   target.querySelector('.active-adjust').innerHTML=adminCommissionAdjust(v,a)
   bindCommission(pane)
  }
  if(window.matchMedia('(max-width:939px)').matches){
   pane.querySelector('.detail-header').focus({preventScroll:true})
   pane.scrollIntoView({block:'start'})
  }
 })
}
function trialPage(t,n){
 if(t.partial)return picker()+pendingHero(t,t.known,'扣保費後試算　'+pendingMoney(t.afterPremium))+
  sec(h('我的試算明細')+'<p class="pending-help">'+esc(pendingNote(t))+'</p>'+pendingRows(t),'my-pending')
 const cutoff=Number(t.through.slice(5,7))+' 月 '+Number(t.through.slice(-2))+' 日'
 const tag='<div class="live-stamp"><span class="trial-type">'+esc(t.status)+'</span><span>截至 '+cutoff+'</span></div>'
 const metrics=[['開診',t.sessions,'診'],['實看',t.real,'人次'],['協助開單',t.assists,'人次']]
 const counts='<div class="live-counts">'+metrics.map(([k,v,u])=>'<span>'+k+'<b>'+whole(v)+' <small>'+u+'</small></b></span>').join('')+'</div>'
 const ready=Number.isFinite(t.estimate?.net)
 const money=n!==2?'':!t.estimate?trialAmount(t,'本月薪資試算'):
   payTotal(ready?'本月預估實領':'本月薪資試算',ready?t.estimate.net:knownAmount(t),7,ready&&dollar(t.estimate.net).length<=11)+
   (ready?'':'<p>'+(t.estimate.insurance!==null&&t.estimate.labor!==null?'已扣健保、勞保 · 預估實領待補':'已知項目小計 · 預估實領待補')+'</p>')
 const hero=sec(tag+money+counts,'green live-total my-trial')
 const avg=t.sessions?row('每診平均',averageLabel(t.real,t.sessions)):''
 if(n===4)return picker()+hero+distribution(t,t.real,avg)+jump('查看本月試算',2)
 const split=[['開診費',t.sessionPay],['協助開單',t.assistPay],['基本看診抽成',t.basic],['醫令加成',t.gain],['倒扣',t.loss]]
 if(!t.estimate&&t.parking)split.push(['每月停車補助',t.parking])
 const breakdown='<details class="live-fold trial-breakdown"><summary>試算明細</summary>'+
  split.map(([label,amount])=>row(label,commissionMoney(amount))).join('')+avg+'</details>'
 const info='<p class="trial-guide">依截止日累計，整月加扣款只計一次。診所更新後會自動重算，實領以正式薪資單為準。</p>'
 const extra=(t.estimate?personalAmounts(t,ready):'')+breakdown+info
 if(!t.commission)return picker()+hero+extra
 return '<div class="commission-layout"><div class="pay-overview">'+picker()+hero+'</div>'+trialCommission(t)+'<div class="pay-other">'+extra+'</div></div>'
}
function welcomeDoctor(){
 return sec('<div class="welcome-art">'+pic(5,false)+'</div><div class="identity">'+icon('check')+'已驗證本人 Gmail</div>'+
   '<h3>尚無已發布薪資</h3><p>診所上傳並核對當月報表後，這裡會顯示您的薪資試算。</p>'+
   jump('查看登入帳號',6),'empty-pay')
}
function doctorRow(r){
 const content='<span class="doctor-name">'+esc(r.name)+'</span><b>'+dollar(r.net)+'</b>'+chip(r)
 return btn(content,"choose('"+r.id+"',ym,11)",'row doctor-line')
}
function manageAccounts(docs){
 const registered=docs.filter(([d])=>state.accounts[d]).length
 const filter=groups([['all','全部',docs.length],['registered','已登記',registered],['missing','待確認',docs.length-registered]],'依登入信箱篩選')
 const link=state.registryUrl?'<a href="'+esc(state.registryUrl)+'" target="_blank" rel="noopener">編輯登記表 ↗</a>':''
 const tip=link?'在登記表 C 欄填入本人 Gmail，更新後請重新整理。':'需要新增或更改 Gmail 時，請聯絡診所擁有者。'
 const head='<div class="list-title">'+h('醫師登入信箱')+link+'</div>'
 const accounts=docs.filter(([d])=>listFilter==='all'||(state.accounts[d]?'registered':'missing')===listFilter).map(([d,name])=>{
  const email=state.accounts[d]
  const invite=email?btn(icon('mail')+'寄送啟動邀請',"send('invite',{to:state.accounts['"+d+"']},17,'"+d+"')",'invite-one'):''
  return '<div class="account-card"><div class="contact-name"><strong>'+esc(name)+'</strong>'+
   '<span class="chip '+(email?'':'gold')+'">'+(email?'已登記':'待確認')+'</span></div>'+invite+
   '<div class="address">'+(email?esc(email):'尚無可用的 Gmail')+'</div></div>'
 }).join('')
 const ownerLinks=state.sheet?'<a href="'+esc(state.sheet)+'" target="_blank" rel="noopener">開啟月薪資料 ↗</a>':''
 const shortcuts=sec(h('管理工具')+'<div class="quick-links">'+jump('發布管理',15)+jump('薪資提問',16)+jump('醫師薪資參數',13)+jump('異動紀錄',18)+rosterLink()+ownerLinks+'</div>','admin-tools')
 return (state.netMonth&&!hide?sec(netShortcut(),'net-shortcut'):'')+head+filter+sec((accounts||'<p>沒有符合的帳號</p>')+'<p class="hint">'+tip+'</p>','account-list')+
  deliveryLog()+shortcuts+'<div class="current-account">管理者 · '+esc(state.user)+'</div>'
}

const el=id=>document.getElementById(id),root=el('root')
let state=null,page=1,id='',ym='',busy=false,hide=false,editorMonth='',mode='all'
const titles=['','登入','我的薪資','薪資計算明細','門診分析','年度統計','個人設定','薪資單預覽','確認薪資','提出疑問','全體薪資總覽','醫師薪資紀錄','薪資輸入','健保與單價','薪資核對','發布管理','薪資提問','帳號管理','異動紀錄','出診月曆','班表與開診費']
const verbs={invite:'寄送啟動邀請',remind:'補寄薪資通知',account:'帳號設定',rule:'更新參數',estimate:'本月加扣款',draft:'儲存草稿',publish:'發布薪資',ask:'提出疑問',reply:'回覆提問',confirm:'確認薪資'}
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
// Round only for display. Keep signed half units symmetric and avoid a visible negative zero.
const wholeFormat=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:0})
const whole=n=>wholeFormat.format(Math.abs(n)<.5?0:n)
const roundedMark=n=>Number.isFinite(n)&&!Number.isInteger(n)?'≈':''
const dollar=n=>hide?'••••':Number.isFinite(n)?'$'+whole(n):'—'
const unitPrice=n=>(hide?'':roundedMark(n))+dollar(n)
const roundingNote='≈ 表示約數。各項與合計分別四捨五入，按原單價計薪。'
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
const tally=(rs,k)=>k==='net'?rs.reduce((s,x)=>s+Math.round(x.net*100),0)/100:rs.reduce((s,x)=>s+x[k],0)
const newest=rs=>rs.map(r=>r.ym).sort().pop()||''
const live=typeof livePayroll==='undefined'?null:livePayroll
function personalTrial(data){
 const t=data?.pendingTrial||data?.trial
 if(!t||data.admin!==false||!Object.hasOwn(data.names,t.id)||Object.keys(data.names).length!==1||
    !/^20\d\d-(0[1-9]|1[0-2])$/.test(t.ym)||typeof t.through!=='string'||!t.through.startsWith(t.ym+'-')||
    data.records.some(r=>r.ym===t.ym&&r.published))return null
 if(t.partial)return data.pendingTrial===t&&validPending(t)?t:null
 if(t.estimate){
  const {insurance,labor,bonus,deduction,net}=t.estimate
  const parts={parking:t.parking,insurance,labor,bonus,deduction}
  if(!netPartsValid_(parts)||!partMoney_(t.gross)||netPreview_(t.gross,parts)!==net||
     (t.parking===null?null:Math.round((t.gross+t.parking)*100)/100)!==t.payable)return null
 }else if(('parking' in t||'payable' in t)&&(!Number.isFinite(t.parking)||t.parking<0||
     !Number.isFinite(t.payable)||Math.round((t.gross+t.parking)*100)/100!==t.payable))return null
 return t
}
const lastMonth=data=>personalTrial(data)?.ym||(live?live.newestMonth(data):data.admin&&data.currentTrial?.ym||newest(data.records))
function doctorMonth(previous,next,month){
 if(!month||month===lastMonth(previous))return lastMonth(next)
 return next.records.some(r=>r.ym===month)||personalTrial(next)?.ym===month?month:lastMonth(next)
}
const rulesFor=(d,m)=>state.rules.filter(r=>r.id===d&&r.ym<=m).sort((a,b)=>b.ym.localeCompare(a.ym)||b.rev-a.rev)
function notify(msg){
 const banner=el('notice')
 banner.textContent=msg;banner.hidden=!msg
 root.style.setProperty('--notice-height',banner.offsetHeight+'px')
}
function logout(){if(!demo)forgetLogin();epoch++;state=null;id=ym=editorMonth='';hide=false;mode='all';commissionChoice='';go(1)}
let epoch=0
async function call(cmd=null,target=page,role){
 if(busy)return
 busy=true;document.body.classList.add('busy');notify('正在核對資料…')
 const ticket=++epoch
 try{
  const data=await transport(cmd,role)
  if(ticket!==epoch)return
  if(!state){id=Object.keys(data.names)[0];ym=lastMonth(data);target=data.admin?10:2;hide=false;try{hide=localStorage.getItem('mask:'+data.user)==='1'}catch{}}
  else if(!cmd&&!data.admin&&[2,4].includes(target))ym=doctorMonth(state,data,ym)
  else if(!cmd&&target===10&&data.admin&&ym===lastMonth(state)){
   if(editorMonth===ym)editorMonth=lastMonth(data)
   ym=lastMonth(data)
  }
  if(!demo&&state&&(state.user!==data.user||state.admin!==data.admin||(!data.admin&&!Object.hasOwn(data.names,id)))){
   logout();notify('帳號或權限已變更，請重新登入。');return
  }
  if(demo&&state?.admin!==data.admin){trail.length=0;currentView=null;pendingOnly=false}
  edits=new WeakMap()
  state=data
  if(cmd?.op==='draft')ym=cmd.ym
  if(cmd?.op==='estimate'&&state.netMonth?.ym===cmd.ym&&state.netMonth.byId[cmd.id])id=cmd.id
  if(!state.names[id])id=Object.keys(state.names)[0]
  if(!ym)ym=lastMonth(data)
  live?.clear()
  doctorUpdates.clear()
  go(target)
  if(cmd?.op==='estimate'){
   const current=state.netMonth?.ym===cmd.ym&&state.netMonth.byId[cmd.id]?.parts
   if(!current||Object.keys(cmd.parts).some(k=>current[k]!==cmd.parts[k])){
    notify('儲存結果待確認，請重新整理後核對本月加扣款。')
   }else{
    notify('本月加扣款已更新 · '+state.names[cmd.id]+'。未發布或寄信。')
    try{const ch=new BroadcastChannel('physician-payroll-month-refresh');ch.postMessage('refresh');ch.close()}catch{}
   }
  }else if(cmd)notify((data.mailResult?((cmd.op==='publish'?'薪資已發布，':'')+data.mailResult):verbs[cmd.op]+'已完成'))
 }catch(e){
  if(ticket!==epoch)return
  const message=String(e.message||e).replace(/^Error: /,'')
  if(!cmd||!state?.admin||/已失效|帳號不一致|限診所帳號|無查詢或操作權限/.test(message))logout()
  notify(message)
 }
 finally{busy=false;document.body.classList.remove('busy')}
}
// Revalidate the signed-in physician on every read. Tab signals carry no data.
// Never reload an open question, approval dialog or administrator form.
const doctorUpdates=(()=>{
 let timer,channel,pending,dirty=false,lastCheck=0
 const active=()=>!demo&&state?.admin===false&&[2,4].includes(page)
 function clear(){
  clearInterval(timer);timer=null;pending=null;lastCheck=0;dirty=false
  channel?.close();channel=null
 }
 async function sync(){
  if(!active()||document.hidden||busy||pending||root.querySelector('dialog[open]:not(.net-box)'))return
  const previous=state,ticket=epoch,job=pending={}
  const valid=()=>job===pending&&previous===state&&ticket===epoch
  lastCheck=Date.now();dirty=false
  try{
   const next=await transport(null)
   if(!valid())return
   if(next?.admin!==false||next.user!==previous.user||Object.keys(next.names).length!==1||next.names[id]!==previous.names[id]){
    logout();notify('帳號或權限已變更，請重新登入。');return
   }
   if(!active()){dirty=true;return}
   if(JSON.stringify(next)===JSON.stringify(previous))return
   ym=doctorMonth(previous,next,ym)
   state=next
   go(page)
  }catch(e){
   if(!valid())return
   if(e.loginEnded||!live){logout();notify('登入已失效，請重新登入。');return}
   if(active())notify('暫時無法更新，請以畫面標示的截止日為準。')
  }finally{
   if(job===pending){pending=null;if(dirty)sync()}
  }
 }
 function screen(){
  if(demo||state?.admin!==false){clear();return}
  if(!timer){
   lastCheck=Date.now()
   timer=setInterval(()=>{if(Date.now()-lastCheck>55000)sync()},60000)
   try{
    channel=new BroadcastChannel('physician-payroll-month-refresh')
    channel.onmessage=e=>{if(e.data==='refresh'){dirty=true;sync()}}
   }catch{}
  }
  if(dirty||Date.now()-lastCheck>55000)sync()
 }
 function focus(){if(active()&&!document.hidden&&(dirty||Date.now()-lastCheck>5000))sync()}
 window.addEventListener('focus',focus)
 document.addEventListener('visibilitychange',focus)
 return {clear,screen}
})()
function send(op,extra={},target=page,d=id,m=ym){
 if(busy||!state||root.querySelector('dialog[open]'))return
 const command={op,id:d,ym:m,version:state.version,...extra}
 confirmAction(op,state.names[d],m,extra,()=>call(command,target))
}
// Only the current login can navigate these views. Nothing goes into browser history or storage.
const trail=[]
let currentView=null,pendingOnly=false,edits=new WeakMap(),listFilter='all'
root.addEventListener('input',event=>{
 if([12,13].includes(page)&&event.target.matches('textarea,input[type=number],.entry input'))currentView.edited=true
})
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
 ym=state.admin?last.ym:doctorMonth(state,state,last.ym);editorMonth=last.editorMonth;mode=last.mode;pendingOnly=last.pendingOnly
 listFilter=last.listFilter||'all'
 go(last.n,last)
}
function showGroup(value){
 if(!state?.admin||busy||value===listFilter)return
 const allowed=page===15?['all','ready','blocked','sent']:page===17?['all','registered','missing']:[]
 if(!allowed.includes(value))return
 listFilter=value
 go(page)
}
function groups(options,label){
 return '<div class="filter-bar" role="group" aria-label="'+esc(label)+'">'+options.map(([key,text,count])=>
  '<button type="button" aria-label="'+esc(text)+'" aria-pressed="'+(key===listFilter)+'" data-click="showGroup(&#39;'+key+'&#39;)">'+esc(text)+'<b>'+count+'</b></button>'
 ).join('')+'</div>'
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
  live?.clear()
  doctorUpdates.clear()
  trail.length=0;currentView=null;pendingOnly=false;edits=new WeakMap();listFilter='all'
  root.innerHTML=loginPage();window.scrollTo(0,0)
  if(!demo)prepareGmail()
  return
 }
 const previous=trail[trail.length-1]
 if(!back&&!busy&&previous?.n===n&&previous.ym===ym&&[14,15].includes(n)&&[14,15].includes(currentView?.n))return backPage()
 const repeat=currentView?.n===n
 if(!back&&(!repeat||currentView.ym!==ym))listFilter='all'
 const leaving=!back&&currentView
 if(leaving){
  leaving.y=window.scrollY
  leaving.expanded=[...root.querySelectorAll('main details')].map(d=>d.open)
  if(!busy)keepEdits(leaving)
 }
 if(!back&&!repeat&&leaving){
  trail.push(leaving)
  if(trail.length>60)trail.shift()
  if(n===14)pendingOnly=pending
 }
 const a=state.admin,labels=a?['總覽','薪資','核對','管理']:['薪資','門診','年度','個人'],dest=a?[10,12,14,17]:[2,4,5,6]
 const active=a?(n===12||n===13||n===20?1:n===14||n===15?2:n>=16||n===6?3:0):(n>=4&&n<=6?n-3:0)
 let k=[0,0,4,1,4,0,4,1,6,7,5,6,1,3,7,6,7,8,8,4,3][n],plant=(n+1)%3
 const header=trail.length?subHeader(n,k):'<header><div><div class="brand">瑞恩中醫　'+(demo?'演練':a?'管理者':'醫師')+'</div><h2>'+titles[n]+'</h2><div class="tag">'+(a&&[10,14,15,16,17,18].includes(n)?'院務管理':esc(state.names[id]))+'</div></div>'+pic(k,[4,11,13,14,18].includes(n))+pic(plant).replace('pic herb','pic herb accent')+'<span class="sample">'+['人參','菊花','枸杞'][plant]+'</span></header>'
 const foot='<footer>'+dest.map((v,j)=>btn(pic((a?[3,7,6,5]:[7,2,1,4])[j],a?j===1:j===0)+labels[j],'go('+v+')',active===j?'on':'')).join('')+'</footer>'
 const tools='<div class="tools">'+btn(icon('refresh')+'重新整理','call()','')+btn(icon(hide?'hidden':'eye')+(hide?'顯示金額':'隱藏金額'),'toggleMask()','')+btn(icon('logout')+(demo&&n===6?'登出帳號':'登出'),'logout()','')+'</div>'
 const switcher=a&&[3,4,5,7,11,19].includes(n)?doctorSwitcher():''
 root.innerHTML='<article data-page="'+n+'">'+header+'<main>'+switcher+body(n)+tools+'</main>'+foot+'</article>'
 root.querySelector('footer .on')?.setAttribute('aria-current','page')
 const sameRecord=repeat&&leaving&&leaving.id===id&&leaving.ym===ym&&leaving.editorMonth===editorMonth
 const restore=back||(sameRecord&&leaving)
 if(restore)resumeEdits(restore)
 if(n===12&&!hide)preview()
 if(n===6){const src=localStorage.getItem('face:'+state.user);if(src){el('avatar').src=src;el('avatar').hidden=false}}
 if(restore)root.querySelectorAll('main details').forEach((d,i)=>{if(i<restore.expanded.length)d.open=restore.expanded[i]})
 currentView={n,id,ym,editorMonth,mode,pendingOnly,listFilter}
 if(restore&&edits.has(restore)){
  currentView.edited=restore.edited
  edits.set(currentView,edits.get(restore))
 }
 bindCommission(root)
 if(!live&&a&&n===10&&state.currentTrial)bindAdminCommission(root,state.currentTrial)
 if(!repeat)root.querySelector('header h2[tabindex]')?.focus({preventScroll:true})
 window.scrollTo(0,restore?.y||0)
 live?.screen()
 doctorUpdates.screen()
}
function subHeader(n,k){
 const review=n===14||n===15
 const side=review?'<button type="button" class="next-task" aria-label="'+(n===14?'前往發布管理':'前往薪資核對')+'" data-click="go('+(n===14?15:14)+')">'+(n===14?'發布管理':'薪資核對')+icon('right')+'</button>':pic(k,[4,11,13,18].includes(n))
 const tag=[12,13,20].includes(n)?esc(state.names[id])+' · '+date(editorMonth||ym):[2,3,4,5,6,7,8,9,11,19].includes(n)?esc(state.names[id]):demo?'演練':'瑞恩中醫'
 return '<header class="subhead">'+btn(icon('left')+'上一頁','backPage()','back-page')+
  '<div class="page-heading"><h2 tabindex="-1">'+titles[n]+'</h2><div class="tag">'+tag+'</div></div>'+side+'</header>'
}
function selectedDoctor(){return id}
function discardChanges(){
 return !currentView?.edited||window.confirm('這位醫師本月有未儲存的內容。要放棄變更並切換嗎？')
}
function switchDoctor(value){
 if(value===id)return
 if(!discardChanges()){root.querySelector('.editor-head select').value=id;return}
 id=value;go(page)
}
function changePayMonth(input){
 if(input.value===editorMonth)return
 if(!input.value||!discardChanges()){input.value=editorMonth;return}
 editorMonth=input.value;go(page)
}
function choose(d,m,n){id=d;ym=m;editorMonth=m;go(n)}
function picker(){
 const all=state.admin&&[10,14,15].includes(page)
 const t=personalTrial(state)
 const extra=t&&[2,4].includes(page)?[t.ym]:all&&live?live.months(state):all&&state.currentTrial?[state.currentTrial.ym]:[]
 const ms=[...new Set([...state.records.filter(r=>all||r.id===id).map(r=>r.ym),...extra])].sort()
 return monthControl(ms,ym)
}
function totals(r){
 return (r.parking?row('薪資小計',dollar(r.subtotal))+row('停車補助','＋ '+dollar(r.parking)):'')+
  row('應發薪資',dollar(r.gross))+row('個人健保','− '+dollar(r.insurance))+row('個人勞保',r.laborUnlisted?'原表未列':'− '+dollar(r.labor??0))+row('實領薪資',dollar(r.net))
}
function payBreakdown(r){
 return (r.parking?'小計 '+dollar(r.subtotal)+' ＋ 停車補助 '+dollar(r.parking)+'<br>':'')+
  '應發 '+dollar(r.gross)+'　− 個人健保 '+dollar(r.insurance)+(r.laborUnlisted?'　勞保原表未列':'　− 個人勞保 '+dollar(r.labor??0))
}
function averageLabel(total,visits){
 // The stored average already has one decimal. Round the original ratio just once.
 return averageVisits_(total,visits)===''?'':whole(total/visits)+' 人次'
}
function stats(r){
 const cells=[['開診',r.visits+' 診'],['門診',r.total+' 人次'],['協助開單',r.orders+' 人次'],['每診平均',averageLabel(r.total,r.visits)]]
 return sec(cells.map(([title,value])=>'<div><span>'+title+'</span><b>'+esc(value)+'</b></div>').join(''),'compact-stats')
}
function details(r,print=false){
 if(hide&&r.items.length)return note('已隱藏薪資項目中的單價與金額。')
 if(!r.items.length)return note('原表僅有月薪總額，尚無逐項明細。')
 const explanation=r.items.some(([,q,v,p])=>roundedMark(q)||roundedMark(v)||roundedMark(p))?'<p class="c-rounding">'+roundingNote+'</p>':''
 return explanation+r.items.filter(x=>!print||!r.parking||x[0]!=='停車補助').map(([t,q,v,p])=>{
  const quantity=Number.isFinite(q)?roundedMark(q)+whole(q):esc(q)
  const op=roundedMark(q)||roundedMark(p)?' · ':' × '
  const detail=(q==null||q===''?'未列數量':'數量 '+quantity)+(p!=null?op+unitPrice(p):'')
  return print?row(esc(t)+'<br><small>'+detail+'</small>',dollar(v)):
   '<details class="inline-fold detail-line"><summary>'+esc(t)+' <span>'+dollar(v)+'</span></summary><div class="hint">'+detail+'</div></details>'
 }).join('')
}
function miniPay(r,name,breakdown=true){
 return sec('<div class="review-heading"><strong>'+name+' · '+date(r.ym)+'</strong>'+chip(r)+'</div>'+
  '<div class="estimate">實領薪資 <strong>'+dollar(r.net)+'</strong></div>'+
  (breakdown?'<div class="estimate-parts">'+payBreakdown(r)+'</div>':''),'mini-pay')
}
function yearView(mine){
 const years=[...new Set(mine.map(x=>x.ym.slice(0,4)))]
 const y=years.includes(ym.slice(0,4))?ym.slice(0,4):newest(mine).slice(0,4)
 const list=mine.filter(x=>x.ym.startsWith(y)).sort((x,z)=>z.ym.localeCompare(x.ym))
 if(!list.length)return note('尚無年度薪資')
 const sum=tally(list,'net'),max=Math.max(...list.map(x=>x.net),1)
 const year=select(years.map(v=>[v,(+v-1911)+' 年度']),y,'ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(this.value)));go(5)')
 const months=list.map(x=>{
  const detail='<span>'+date(x.ym)+' <small>'+x.visits+' 診</small></span><b>'+dollar(x.net)+'</b>'
  const bar=hide?'':'<span class="year-value" aria-hidden="true" style="width:'+Math.max(0,Math.min(100,x.net*100/max))+'%"></span>'
  return btn(detail+bar,"choose(selectedDoctor(),'"+x.ym+"',3)",'row year-month')
 }).join('')
 return '<label class="switcher">查看年度'+year+'</label>'+sec(payTotal('累計實領薪資',sum,8)+list.length+' 個月　平均 '+dollar(sum/list.length),'green')+
  sec(h('各月實領')+months,'year-list')
}
function body(n){
 const a=state.admin,rs=state.records,all=rs.filter(r=>r.ym===ym),mine=rs.filter(r=>r.id===id),r=mine.find(r=>r.ym===ym),name=esc(state.names[id])
 const open=state.questions.filter(q=>!q.reply)
 if(n===6)return profile()
 if(n===16)return questions()
 if(n===19)return picker()+(r?.duty?dutyCalendar(r.duty,r.published?'實際出診':'草稿出診'):note(r?'本月只有開診總數，沒有逐日出診紀錄。':'尚無可查閱的逐日出診紀錄。'))+jump('返回薪資',a?11:2)
 if(n>=10&&n!==11)return adminPage(n,all,open)
 const trial=personalTrial(state)
 if(!r&&trial?.ym===ym&&trial.id===id&&[2,4].includes(n))return trialPage(trial,n)
 if(!a&&state.trialPending&&[2,4].includes(n)&&!r)return sec(h('本月試算核對中')+'<p>診所核對完成後，這裡會自動更新。</p>')
 if(!a&&trial&&!mine.length&&n===5)return sec(h('尚無已發布薪資')+'<p>年度統計只計入已發布的實領薪資。</p>'+jump('查看本月試算',2))
 if(!a&&!mine.length)return welcomeDoctor()
 if(n===5)return yearView(mine)
 if(!r)return note('目前沒有可查閱的薪資。薪資發布後才會顯示。')+(a?jump('回到全體總覽',10):'')
 const calendar=r.duty?jump(a?'查看出診月曆':'我的出診月曆',19):''
 if(n===2||n===11){
  const pay=sec(payTotal('本月實領薪資',r.net)+'<div class="pay-split">'+payBreakdown(r)+'</div>','green')
  const links=sec('<div class="quick-links">'+jump('薪資計算明細',3)+jump('預覽薪資單',7)+calendar+(a?jump('門診分析',4)+jump('年度統計',5):'')+'</div>','link-panel')
  const action=a?btn('建立修訂草稿',"editorMonth=ym;go(12)"):btn('核對本月薪資','go(8)')
  const status=a?review(r):r.confirmed?note('已確認 '+esc(r.confirmed)):open.some(q=>q.id===id&&q.ym===ym)?jump('查看提問進度',16):''
  const waiting=!a&&state.trialPending&&ym===newest(mine)?note('本月試算核對中。下方是已發布的薪資。'):''
  const extras=status+(a?links+action:action+links)+stats(r)
  const book=recordedCommission(r)
  if(!book)return waiting+picker()+pay+extras
  return waiting+'<div class="commission-layout"><div class="pay-overview">'+picker()+pay+'</div>'+book+'<div class="pay-other">'+extras+'</div></div>'
 }
 if(n===3)return miniPay(r,name)+sec(h('薪資項目')+details(r),'item-summary')+calendar+(a?review(r):'')+btn('預覽薪資單','go(7)')
 if(n===4)return picker()+stats(r)+calendar+distribution(r,r.total,row('每診平均實領',r.visits?dollar(r.net/r.visits):'—'))
 if(n===7)return sec('<center>瑞恩中醫診所<h2>醫師薪資單</h2>'+date(ym)+'　'+name+'<br>'+chip(r)+'</center>'+details(r,true)+'<hr>'+totals(r),'paper')+btn('列印／另存 PDF','window.print()')+(trail[trail.length-1]?.n===3?'':jump('查看計算明細',3))
 if(n===8){
  const action=r.confirmed?note('已確認 '+esc(r.confirmed)):open.some(q=>q.id===id&&q.ym===ym)?note('提問尚待回覆'):btn('確認本月薪資',"send('confirm',{},8)")
  return miniPay(r,name)+sec(jump('查看完整計算明細',3)+calendar+jump('查看門診人次',4),'link-panel')+action+
   '<div class="question-links">'+btn('提出疑問','go(9)','btn white')+btn('查詢回覆','go(16)','btn white')+'</div>'
 }
 if(n===9)return miniPay(r,name,false)+sec('<label class="reason-label">想確認哪一項？<textarea id="question" maxlength="800" placeholder="請填寫薪資項目和問題"></textarea></label>'+btn('送出問題',"send('ask',{text:val('question')},16)"))+jump('返回確認',8)
}
function profile(){
 const photo='<details class="fold avatar-settings"><summary>更換大頭照</summary><input aria-label="選擇大頭照" type="file" accept="image/*" data-change="photo(this)">'+btn('移除照片',"localStorage.removeItem('face:'+state.user);go(6)",'row')+'</details>'
 const preference=typeof prefs==='undefined'?btn('登入時隱藏金額　'+(localStorage.getItem('mask:'+state.user)==='1'?'開':'關'),"localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');go(6)",'row'):''
 return sec('<img id="avatar" class="profile" alt="大頭照" hidden><div class="review-heading"><strong>'+esc(state.names[id])+'</strong><span class="chip">'+esc(id)+'</span></div><div class="address">'+esc(state.user)+'</div>'+jump('我的提問紀錄',16)+preference,'profile-summary')+
  photo+'<p class="hint">此登入方式的照片與隱藏偏好僅保留至登出。</p>'
}
function photo(input){
 let file=input.files[0],user=state.user
 if(!file)return
 const img=new Image()
 img.onload=()=>{let c=document.createElement('canvas');c.width=c.height=160;c.getContext('2d').drawImage(img,0,0,160,160);localStorage.setItem('face:'+user,c.toDataURL('image/jpeg'));URL.revokeObjectURL(img.src);if(state?.user===user)go(6)}
 img.src=URL.createObjectURL(file)
}
function questions(){
 const questions=state.questions.slice().reverse()
 if(!questions.length)return sec('目前沒有提問','review-empty')
 if(state.admin)questions.sort((a,b)=>Number(!!a.reply)-Number(!!b.reply))
 return questions.map(q=>{
  const who=state.admin?esc(state.names[q.id])+' · ':''
  const header='<div class="review-heading"><strong>'+who+date(q.ym)+'</strong><span class="chip '+(q.reply?'':'gold')+'">'+(q.reply?'已回覆':'待回覆')+'</span></div>'
  const body='<small>'+esc(q.at)+'</small><p>'+esc(q.text)+'</p>'
  const answer=q.reply?'<div class="answer"><b>回覆</b><p>'+esc(q.reply)+'</p></div>':
   state.admin?'<textarea aria-label="回覆 '+esc(state.names[q.id])+'" placeholder="輸入回覆" maxlength="800" id="q'+q.qid+'"></textarea>'+btn('送出回覆',"send('reply',{text:val('q"+q.qid+"'),qid:"+q.qid+"},16,'"+q.id+"','"+q.ym+"')"):''
  return sec(header+body+(q.reply&&state.admin?'<details class="inline-fold"><summary>查看回覆</summary>'+answer+'</details>':answer),'question-card')
 }).join('')
}
function issueText(issue,r,detail){
 const difference=n=>n!==0&&Math.abs(n)<.5?'不到 1 元':dollar(Math.abs(n))
 const extra=/^未命名欄 (-?\d+(?:\.\d+)?) 元待確認$/.exec(issue)
 if(extra)return '請確認 '+dollar(Number(extra[1]))+' 的用途'
 const delta=/^實支差額 (-?\d+(?:\.\d+)?)$/.exec(issue)
 if(delta)return '實領與應發扣除健保、勞保後相差 '+difference(Number(delta[1]))
 if(issue==='原檔總計與支付不符'){
  const diff=r.fileTotal-(r.subtotal??r.gross)
  if(detail&&Number.isFinite(r.fileTotal)&&Number.isFinite(r.gross)&&diff)return (r.parking?'原檔合計比薪資小計':'原檔合計比應發薪資')+(diff>0?'多 ':'少 ')+difference(diff)
  return r.parking?'原檔合計和薪資小計不同':'原檔合計和應發薪資不同'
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
function recordLink(r,badge,detail='明細'){
 const summary='<span class="review-heading"><strong>'+esc(r.name)+'</strong>'+badge+'</span>'+
  '<span class="take-home">實領 <b>'+dollar(r.net)+'</b></span><span class="see-more">'+detail+icon('right')+'</span>'+reasons(r)
 return btn(summary,"choose('"+r.id+"',ym,11)",'review-link')
}
function reviewList(list,open){
 const pending=list.filter(r=>r.issues.length),shown=pendingOnly?pending:list
 const filter='<div class="review-filter"><span aria-live="polite">'+(pendingOnly?'待核對 '+pending.length+' 位':'本月共 '+list.length+' 位醫師')+'</span>'+
  '<button type="button" aria-label="'+(pendingOnly?'顯示全部':'只看待核對')+'" aria-pressed="'+pendingOnly+'" data-click="filterReview()">'+
  (pendingOnly?'顯示全部':'只看待核對 <b>'+pending.length+'</b>')+'</button></div>'
 const cards=shown.map(r=>sec(recordLink(r,chip(r))+(open.some(q=>q.id===r.id&&q.ym===r.ym)?jump('先回覆醫師提問',16):''),'review-card')).join('')
 return picker()+filter+(cards||sec(pendingOnly?'本月沒有待核對的薪資':'本月沒有薪資紀錄','review-empty'))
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
 const cell=(label,placeholder,value)=>'<span class="entry-cell"><input type="number" step="0.01" aria-label="'+label+'" placeholder="'+placeholder+'" value="'+esc(value)+'"><span class="entry-rounded" aria-hidden="true"></span></span>'
 return '<div class="entry"><input aria-label="項目名稱" placeholder="項目名稱，如門診抽成" maxlength="80" value="'+esc(line[0])+'">'+cell('數量','數量',line[1])+cell('單價或扣款','單價／扣款',line[2])+btn('×','removePayItem(this)','').replace('<button ','<button aria-label="移除這個項目" ')+'</div>'
}
function payload(){
 return {visits:num('visits'),orders:num('orders'),internal:num('internal'),injury:num('injury'),both:num('both'),parking:num('parking'),labor:num('labor'),adjust:num('adjust'),lines:[...document.querySelectorAll('.entry')].map(el=>[...el.querySelectorAll('input')].map((x,j)=>j?x.valueAsNumber:x.value)),reason:val('reason')}
}
function editorReview(){
 return dutyReview_(state.duty,id,editorMonth,state.records.find(r=>r.id===id&&r.ym===editorMonth))
}
function monthSource(m){
 const f=state.monthly?.[m]
 return f?.byId?f:state.assists
}
function payrollHold(r){
 const premium=premiumHold_(state.premiumPlan,r)
 if(premium)return premium
 const parking=parkingHold_(state.parkingPlan,r)
 if(parking)return parking
 if(staleRule_(state.rules||[],r))return '薪資參數已更新，請重新核對並儲存草稿。'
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
 const last=state?.admin&&(state.monthly?.[ym]||latestIntake())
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
 if(!v)return note('行政月結　'+esc(m.status)+'，截至 '+esc(m.through)+'。'+(m.status==='期中試算'?'等全月報表完成後再帶入抽成。':'請核對名冊、班別與單價，回行政月結重新試算。'))
 return '<div class="month-source"><div class="check-title"><strong>全月試算 · 第 '+esc(m.rev)+' 版</strong>'+btn('重新帶入全月試算','refillMonth()','mini-action')+'</div>'+
  '<div class="hint">'+(r?'保留原紀錄，重新帶入會替換自訂項目。':'已帶入人次、抽成與倒扣。請核對個人健保與勞保。')+'</div>'+
  '<div class="hint">'+(v.parking?'門診與醫令 '+dollar(v.gross)+' ＋ 停車補助 '+dollar(v.parking)+' ＝ '+dollar(v.payable)+'（未扣健勞保）':'試算小計（未加停車補助、未扣健保與勞保）'+dollar(v.gross))+'</div></div>'
}
function refillMonth(){
 const v=monthlyPay()
 if(!v||page!==12||hide||!el('lines'))return
 if(!window.confirm('重新帶入 '+state.names[id]+' '+date(editorMonth)+' 的全月試算？會替換畫面中的三類人次及項目明細，包括自訂列。停車補助、勞保、其他加減項和備註會保留，尚未儲存草稿。'))return
 for(const k of ['internal','injury','both'])el(k).value=v[k]
 el('lines').innerHTML=v.lines.map(entry).join('')
 currentView.edited=true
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
 const premium=fixedPremium_(state.premiumPlan,id,editorMonth)
 return r&&{...r,insurance:premium?.insurance??r.insurance,fixedPremium:premium,fixedParking:fixedParking_(state.parkingPlan,id,editorMonth),commission:r.commission||state.commissionDefaults,session:review?.personal?.fee??r.session,order:assist?.rate??r.order}
}
function preview(){
 let out=el('preview')
 if(!out)return
 if(el('item-count'))el('item-count').textContent=el('lines').childElementCount+' 項'
 // The original number input remains the only value read by payload and draft restoration.
 for(const input of out.closest('.edit-body').querySelectorAll('.entry-cell input')){
  const n=input.valueAsNumber,display=input.nextElementSibling
  display.textContent=roundedMark(n)?'≈'+whole(n):''
  input.classList.toggle('has-fraction',!!display.textContent)
 }
 const review=editorReview(),assist=editorAssist()
 if(assist?.problem){out.textContent=assist.problem;return}
 if(review?.problem){out.textContent=review.problem;return}
 try{
   const p=payload()
   const warning=intakeWarning(p)
   if(warning)throw Error(warning)
   if(assist&&repeatsOrders_(p.lines))throw Error('協助開單已由月報帶入，請移除重複項目。')
   const calc=calc_({...p,reason:'試算'},editorRule(review))
   out.innerHTML=(assist&&!assist.complete?'<div class="hint">期中試算含整月預排開診費，協助開單尚未補齊。</div>':'')+
    '<div class="estimate">預估實領 <strong>'+dollar(calc.net)+'</strong></div><div class="estimate-parts">'+payBreakdown(calc)+'</div>'+(calc.visits?'<div class="hint">每診平均 '+averageLabel(calc.total,calc.visits)+'</div>':'')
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
// Use the same eligibility checks for the counters, action buttons and confirmation.
function releaseState(r,questions){
 const question=questions.some(q=>!q.reply&&q.id===r.id&&q.ym===r.ym)
 if(r.published)return {key:'sent',question}
 if(question)return {key:'blocked',question}
 const hold=payrollHold(r)
 if(hold)return {key:'blocked',why:esc(hold)}
 if(r.duty&&dutyTiming(r.ym))return {key:'blocked',why:'月底核對完實際出診後才能發布。'}
 return {key:r.issues.length?'blocked':'ready'}
}
function publish(d){
 if(!state?.admin||page!==15||busy)return
 const r=state.records.find(x=>x.id===d&&x.ym===ym)
 if(!r||releaseState(r,state.questions).key!=='ready')return notify('這筆薪資目前無法發布，請重新核對。')
 const {draft,...data}=r
 const extra={expected:JSON.stringify(data)}
 if(!demo&&el('mail-'+d)?.checked)extra.to=state.accounts[d]
 send('publish',extra,15,d)
}
function releaseAction(r,info){
 if(info.question)return jump('先回覆醫師提問',16)
 if(info.key==='blocked')return info.why?'<div class="release-hold">'+info.why+'</div>':''
 const to=demo?'':state.accounts[r.id]
 if(info.key==='sent')return demo?'':to?
  btn(icon('mail')+'補寄薪資通知',"send('remind',{to:state.accounts['"+r.id+"']},15,'"+r.id+"')",'mail-again'):
  '<p class="hint">未登記有效 Gmail，無法補寄通知。</p>'
 const mail=demo?'':to?'<label class="mail-check release-mail"><input type="checkbox" id="mail-'+r.id+'"><span>同時寄通知信<small>'+esc(to)+'</small></span></label>':
  '<span class="hint">沒有可用 Gmail<br>只發布，不寄信</span>'
 return '<div class="publish-line">'+mail+btn('發布 '+esc(r.name)+' 薪資',"publish('"+r.id+"')",'btn publish-one')+'</div>'
}
function releases(list,open){
 const rows=list.map(r=>({r,info:releaseState(r,open)}))
 const count=key=>rows.filter(x=>x.info.key===key).length
 const labels={all:'全部',ready:'可發布',blocked:'待處理',sent:'已發布'}
 const filters=groups(Object.entries(labels).map(([k,t])=>[k,t,k==='all'?rows.length:count(k)]),'依發布狀態篩選')
 const shown=rows.filter(({info})=>listFilter==='all'||listFilter===info.key)
 const cards=shown.map(({r,info})=>{
  const badge=info.key==='sent'?chip(r):'<span class="chip '+(info.key==='blocked'?'orange':'ready')+'">'+labels[info.key]+'</span>'
  return sec(recordLink(r,badge,info.key==='blocked'&&!info.question?'核對明細':'明細')+releaseAction(r,info),'review-card release-card')
 }).join('')
 const empty={all:'本月沒有薪資紀錄',ready:'目前沒有可發布的薪資',blocked:'本月沒有待處理項目',sent:'本月尚未發布薪資'}
 return picker()+filters+(cards||sec(empty[listFilter],'review-empty'))
}
function deliveryLog(){
 const labels={self:'本人申請',invite:'啟動邀請',publish:'薪資通知'},mail=state.mailHistory||[]
 const rows=mail.map(x=>'<div class="log-line"><strong>'+esc(state.names[x.id]||x.id)+' · '+esc(labels[x.kind]||x.kind)+'</strong><span>'+esc(x.result)+'</span>'+
  '<small>'+esc(x.at)+(x.month?' · '+date(x.month):'')+(x.by?' · '+esc(x.by):'')+'</small></div>').join('')
 return '<details class="fold delivery"><summary>近期寄送紀錄 <span>'+mail.length+' 筆</span></summary>'+
  (rows?'<p class="hint">顯示最近 25 筆。已送出代表寄信服務已受理。</p>'+rows:'<p>尚無寄送紀錄</p>')+'</details>'
}
function editorPick(who,label){
 return '<div class="editor-head"><label>醫師'+who+'</label><label>'+label+'<input aria-label="'+label+'" type="month" value="'+esc(editorMonth)+'" data-change="changePayMonth(this)"></label></div>'
}
function step(n,title){
 return '<h3 class="edit-step"><span>'+n+'</span>'+title+'</h3>'
}
function saveRule(){
 const args={session:num('session'),order:num('order'),insurance:num('insurance')}
 if(el('acu')){
  args.commission={acu:num('acu'),tiers:[0,1,2].map(i=>num('tier'+i))}
  if(!validCommission_(args.commission))return notify('請確認自費針灸單價與各級比例。比例須大於 0 且不超過 100%。')
 }
 if(![args.session,args.order,args.insurance].every(n=>Number.isFinite(n)&&n>=0))return notify('請填寫健保與單價，沒有健保請填 0。')
 send('rule',args,13,selectedDoctor(),editorMonth)
}
function rulePage(who,rule,fixed,assist){
 const history=state.rules.filter(x=>x.id===id).reverse().map(x=>row(date(x.ym),'每診 '+unitPrice(x.session)+'／開單 '+unitPrice(x.order)+'／健保 '+dollar(x.insurance)+
  (x.commission?'<br>自費針灸 '+unitPrice(x.commission.acu)+'<br>傷科 '+x.commission.tiers.map(n=>roundedMark(n)+whole(n)+'%').join('、'):''))).join('')
 const profile=rule?.commission||state.commissionDefaults
 const commission=profile?'<div class="commission-settings">'+h('自費抽成')+
  field('acu','自費針灸（元／次）',profile.acu)+
  '<p class="hint">自費傷科依實收費用分級。下列比例會帶入這位醫師的月結試算。</p>'+
  [1200,1800,2000].map((fee,i)=>field('tier'+i,fee.toLocaleString('zh-TW')+' 元（%）',profile.tiers[i])).join('')+
  '<p class="hint">修改抽成後，請重算受影響的月結，再核對草稿。已發布薪資會保留。</p></div>':''
 const parking=fixedParking_(state.parkingPlan,id,editorMonth)
 const premium=fixedPremium_(state.premiumPlan,id,editorMonth)
 const form=(premium?readonly('insurance','個人健保',premium.insurance)+readonly('monthly-labor','個人勞保',premium.labor)+
  '<p class="hint">自 '+date(state.premiumPlan.from)+' 起，兩筆保費按薪資月份各扣一次。</p>':field('insurance','個人健保',rule?.insurance))+
  (parking==null?'':readonly('monthly-parking','每月停車補助',parking)+'<p class="hint">自 '+date(state.parkingPlan.from)+' 起，每月自動帶入一次。</p>')+
  (fixed?readonly('session','每節開診費',state.duty.fee):field('session','每診費用',rule?.session))+
  (assist?readonly('order','每次協助開單',assist.rate??''):field('order','每次協助開單',rule?.order))
 return sec(editorPick(who,'生效月份')+'<p class="hint">只套用到生效月起的新試算，保留原有薪資。</p>','edit-panel')+
  sec(h('每月費用（元）')+form+((fixed||assist)?'<p class="hint">灰底欄位由固定設定、班表或月報帶入。</p>':'')+
  commission+(assist?.problem?note(esc(assist.problem)):btn('儲存新版本','saveRule()')),'edit-panel rule-panel')+
  btn('薪資輸入','go(12)','btn white')+(history?'<details class="fold"><summary>歷史設定</summary>'+history+'</details>':'')
}
function previousPay(r){
 if(!r)return ''
 const hint=r.source?note('原始薪資帶入人次和已確認的停車補助、勞保，請核對其他費用。'):''
 return hint+'<details class="inline-fold old-pay"><summary>原紀錄 <span>實領 '+dollar(r.net)+'</span></summary>'+
  totals(r)+details(r)+'</details>'
}
function sourceSchedule(check){
 if(!check)return ''
 if(check.problem)return note(esc(check.problem))+jump('檢視當月班表',20)
 const v=check.personal
 return '<details class="inline-fold calendar-fold"><summary>出診月曆 <span>'+v.count+' 節 · '+dollar(v.amount)+'</span></summary>'+dutyCalendar(v,'待核對出診')+'</details>'+
  (v.cover||v.away||v.off?'<p class="calendar-changes">代診 '+v.cover+' 節 · 被代診 '+v.away+' 節 · 休診 '+v.off+' 節</p>':'')
}
function editorCounts(r,intake,check,assist){
 const input=(key,title)=>field(key,title,r?.[key]??intake?.[key]??0).replace('step="0.01"','inputmode="numeric" min="0" step="1"')
 const auto=(k,title,value)=>readonly(k,title,value??'').replace('step="0.01"','step="1"').replace('<label>','<label class="auto-filled">')
 const totals='<div class="count-fields pair'+(check&&assist?' all-auto':check||assist?' one-auto':'')+'">'+(check?auto('visits','開診次數',check.personal?.count):input('visits','開診次數'))+
   (assist?auto('orders','協助開單',assist.count):input('orders','協助開單'))+'</div>'
 return totals+'<div class="count-fields">'+input('internal','純內科')+input('injury','針傷科')+input('both','內針科')+'</div>'
}
function draftForm(who,r,rule,check,assist){
 const adj=r?.items.find(x=>x[0]==='其他加減項')?.[2]||0
 const intake=r?null:monthlyPay()
 const parking=fixedParking_(state.parkingPlan,id,editorMonth)
 const premium=fixedPremium_(state.premiumPlan,id,editorMonth)
 const parkingField=parking==null?field('parking','停車補助（元）',r?.parking??0):readonly('parking','停車補助（元）',parking)
 const laborField=premium?readonly('labor','勞保扣款（元）',premium.labor):field('labor','勞保扣款（元）',r?.labor??0)
 const parkingHint=premium?'每月固定停車補助、健保及勞保已自動帶入，重開或重新匯入只計一次。':parking==null?'兩欄都填正數，僅計入本月。沒有請填 0。':'每月固定停車補助已自動帶入，重開或重新匯入只計一次。勞保扣款請填正數，沒有請填 0。'
 const lines=r&&!r.source?r.items.slice(2).filter(x=>x[0]!=='其他加減項'&&!(r.parking&&x[0]==='停車補助')).map(x=>[x[0],x[1],x[3]]):(intake?.lines||[])
 const rateHint=premium?'固定健保 '+dollar(premium.insurance)+' · 勞保 '+dollar(premium.labor):rule?'個人健保 '+dollar(rule.insurance):'請先設定個人健保與單價'
 const start=sec(step(1,'醫師與月份')+editorPick(who,'薪資月份')+
  '<div class="rate-link"><span>'+rateHint+'</span>'+btn('醫師薪資參數'+icon('right'),'go(13)','mini-action')+'</div>'+
  (rule&&!assist&&!check?'<div class="hint">每診 '+unitPrice(rule.session)+' · 每次開單 '+unitPrice(rule.order)+'</div>':'')+
  previousPay(r),'edit-panel')
 const schedule=sourceSchedule(check)
 const verify=check?.personal&&!check.problem?'<label class="mail-check duty-verify"><input type="checkbox" id="duty-checked">我已核對本月出診、代診與休診</label>':''
 const counts=sec(step(2,'核對出診與人次')+monthlyCard(r)+
  (check?.personal?dutyTiming(editorMonth):'')+schedule+orderCard(assist,true)+editorCounts(r,intake,check,assist)+verify,'edit-panel')
 const items='<details class="inline-fold line-items" id="item-list"'+(lines.length>0&&lines.length<=2&&!intake?' open':'')+'>'+
  '<summary>計薪項目 <span id="item-count">'+lines.length+' 項</span></summary>'+
  '<p class="hint">扣款請填負單價。≈ 表示約數，點選欄位可核對計薪原值。</p><div id="lines">'+lines.map(entry).join('')+'</div></details>'
 const finish=sec(step(3,'調整金額與儲存')+items+btn(icon('cover')+'新增項目','addPayItem()','add-item')+
  (premium?readonly('draft-insurance','健保扣款（元）',premium.insurance):'')+
  '<div class="monthly-extras">'+parkingField+laborField+'</div>'+
  '<p class="hint">'+parkingHint+'</p>'+
  field('adjust','其他加減項',adj)+'<p class="hint">其他補貼填正數，扣款填負數。請勿重複填入停車補助、健保或勞保。</p>'+
  '<div id="preview" role="status" aria-live="polite"></div>'+
  '<label class="reason-label">核對依據或修訂原因（必填）<textarea id="reason" placeholder="例如：已核對本月班表與門診月報" maxlength="300"></textarea></label>'+
  (assist?.problem?note('請先核對協助開單，完成後才能儲存草稿。'):check?.problem?note('請先核對班表，完成後才能儲存草稿。'):!rule?note(premium?'保費已帶入。請回到第 1 步確認單價及抽成，儲存薪資參數。':'請回到第 1 步設定個人健保與單價。'):
    btn('儲存草稿','saveDraft()')+'<p class="hint center-hint">草稿只有管理者看得到，不會發布或寄信。</p>'),'edit-panel')
 return start+'<div class="edit-body" data-input="preview()">'+counts+finish+'</div>'
}
function addPayItem(){
 if(!state?.admin||page!==12||hide||!el('lines'))return
 currentView.edited=true
 el('item-list').open=true
 el('lines').insertAdjacentHTML('beforeend',entry())
 preview()
 el('lines').lastElementChild?.querySelector('input')?.focus()
}
function removePayItem(button){
 if(!state?.admin||page!==12||hide||!el('lines')?.contains(button))return
 currentView.edited=true
 button.closest('.entry')?.remove()
 preview()
}
function adminPage(n,list,open){
 const docs=Object.entries(state.names),who=select(docs,id,'switchDoctor(this.value)')
 const jumpDoc=doctorRow
 if(n===20)return rosterPreview(docs)
 if(n===10){
  const pay=sec(payTotal('本月實領合計',tally(list,'net'))+list.length+' 位醫師　'+tally(list,'visits')+' 診　'+tally(list,'total')+' 人次','green')
  const pending=btn('待核對 '+list.filter(r=>r.issues.length).length+' 筆','pendingReview()','row')
  const actions=sec('<div class="quick-links">'+pending+jump('發布管理',15)+jump('薪資提問 '+open.length+' 則',16)+rosterLink()+'</div>'+(!live&&state.netMonth?.ym===ym?netShortcut():''),'link-panel')
  const people=sec('<div class="list-title">'+h('各醫師實領')+'<small>含未發布</small></div>'+(list.map(jumpDoc).join('')||'<p class="hint">本月沒有薪資紀錄</p>'),'people')
  const f=state.monthly?.[ym]
  if(live&&f)return picker()+live.panel(f,list,pay,people,actions)
  if(!live&&state.currentTrial?.ym===ym){
   const trial=adminCommissionPanel(state.currentTrial)
   const fold=(title,html)=>'<details class="live-fold"><summary>'+title+'</summary>'+html+'</details>'
   if(list.length===state.currentTrial.rows.length&&list.every(r=>r.published))return picker()+pay+actions+people+fold('查看當月試算',trial)
   return picker()+trial+actions+(list.length?fold('查看薪資紀錄　'+list.length+' 位醫師',pay+people):'')+intakeSummary()
  }
  return picker()+pay+actions+people+intakeSummary()+(ym?btn('建立下月薪資',"editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);go(12)"):btn('薪資輸入','go(12)'))
 }
 if(n===12||n===13){
  if(hide)return note('編輯薪資前請先顯示金額。')
  editorMonth=editorMonth||ym
  const r=state.records.find(x=>x.id===id&&x.ym===editorMonth),check=editorReview(),rule=editorRule(check),assist=editorAssist()
  const fixed=state.duty&&(!state.duty.start||editorMonth>=state.duty.start.slice(0,7))
  return n===13?rulePage(who,rule,fixed,assist):draftForm(who,r,rule,check,assist)
 }
 if([14,15].includes(n)&&state.monthly?.[ym]&&!list.length){
  const f=state.monthly[ym]
  return picker()+sec(h('本月只有試算')+'<p>試算金額不會發布。'+(f.pay?'請核對全月試算並儲存薪資草稿。':'全月資料核對完成後，再建立薪資草稿。')+'</p>'+
   (f.pay&&!hide?btn('核對全月試算','openFullMonth()'):'')+jump('回總覽看試算',10),'live-empty')
 }
 if(n===14)return reviewList(list,open)
 if(n===15)return releases(list,open)
 if(n===17&&!demo)return manageAccounts(docs)
 if(n===17)return sec(h('管理者')+esc(state.user)+jump('醫師薪資參數',13)+jump('發布管理',15)+jump('薪資提問',16)+jump('異動紀錄',18)+(state.sheet?'<a href="'+state.sheet+'" target="_blank" rel="noopener">開啟月薪資料 ↗</a>':''))+note('僅登記本人診所帳號。儲存後可查閱該醫師歷次已發布薪資。清空並儲存即可停用。')+docs.map(([d,name])=>sec(h(esc(name)+'　'+d)+field('email'+d,'登入帳號',state.accounts[d]||'','email')+btn('儲存帳號',"send('account',{email:val('email"+d+"')},17,'"+d+"')"))).join('')
 if(n===18){
  const entries=state.log.filter(x=>mode==='all'||x.id===mode).reverse()
  const filter='<label class="switcher">查看醫師'+select([['all','所有醫師'],...docs],mode,'mode=this.value;go(18)')+'</label>'
  const history=entries.map(x=>'<details class="log-entry"><summary><span>'+esc(verbs[x.op]||x.op)+' · '+esc(state.names[x.id])+'</span><small>'+date(x.ym)+'</small></summary>'+
   '<div class="hint">第 '+esc(x.rev)+' 版 · '+esc(x.at)+'</div><div class="hint">'+esc(x.by)+'</div>'+(Number.isFinite(x.net)?row('實領薪資',dollar(x.net)):'')+'</details>').join('')
  return filter+sec(history||'尚無符合的異動紀錄','history')
 }
}
go(1)




if(!demo)startAuth()

// Use an explicit list of supported actions. Never evaluate a string from the DOM.
function clickUI(name,b){
 const index=/^go\((\d{1,2})\)$/.exec(name)
 if(index&&+index[1]>=1&&+index[1]<=20)return go(+index[1])
 let m
 if((m=/^showGroup\('(all|ready|blocked|sent|registered|missing)'\)$/.exec(name)))return showGroup(m[1])
 if((m=/^choose\('(D\d+)',ym,11\)$/.exec(name)))return choose(m[1],ym,11)
 if((m=/^choose\(selectedDoctor\(\),'(20\d\d-\d\d)',(page|3)\)$/.exec(name)))return choose(selectedDoctor(),m[1],m[2]==='page'?page:3)
 if((m=/^publish\('(D\d+)'\)$/.exec(name)))return publish(m[1])
 if((m=/^send\('(invite|remind)',\{to:state\.accounts\['(D\d+)'\]\},(15|17),'(D\d+)'\)$/.exec(name))&&m[2]===m[4])return send(m[1],{to:state.accounts[m[2]]},+m[3],m[2])
 if((m=/^send\('reply',\{text:val\('q(\d+)'\),qid:(\d+)\},16,'(D\d+)','(20\d\d-\d\d)'\)$/.exec(name))&&m[1]===m[2])return send('reply',{text:val('q'+m[1]),qid:+m[1]},16,m[3],m[4])
 switch(name){
 case 'backPage()':return backPage()
 case 'openNet()':return openNet()
 case 'filterReview()':return filterReview()
 case 'pendingReview()':return pendingReview()
 case 'openRoster()':return openRoster()
 case 'openFullMonth()':return openFullMonth()
 case 'refillMonth()':return refillMonth()
 case 'toggleMask()':return toggleMask()
 case 'call()':return call()
 case 'logout()':return logout()
 case 'saveDraft()':return saveDraft()
 case 'addPayItem()':return addPayItem()
 case 'window.print()':return window.print()
 case 'editorMonth=ym;go(12)':editorMonth=ym;return go(12)
 case 'editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);go(12)':
  editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);return go(12)
 case "send('confirm',{},8)":return send('confirm',{},8)
 case "send('ask',{text:val('question')},16)":return send('ask',{text:val('question')},16)
 case 'saveRule()':return saveRule()
 case "localStorage.removeItem('face:'+state.user);go(6)":localStorage.removeItem('face:'+state.user);return go(6)
 case "localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');go(6)":
  localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');return go(6)
 case 'removePayItem(this)':return removePayItem(b)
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
 case 'changePayMonth(this)':return changePayMonth(input)
 case 'choose(selectedDoctor(),this.value,page)':return choose(selectedDoctor(),input.value,page)
 case 'photo(this)':return photo(input)
 case 'mode=this.value;go(18)':mode=input.value;return go(18)
 case 'ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(this.value)));go(5)':
  ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(input.value)));return go(5)
 }
})
root.addEventListener('input',e=>{if(state&&e.target.closest('[data-input="preview()"]'))preview()})

})()