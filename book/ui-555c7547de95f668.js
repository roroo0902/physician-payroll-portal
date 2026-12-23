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
function loginPage(){
 const gateway=demo?
   btn('醫師演練',"call(null,2,'doctor')")+btn('管理者演練',"call(null,10,'admin')",'btn white')+note('演練版使用虛構資料，重新載入即重設。'):
   '<a class="btn" id="gmail" target="_top" rel="noreferrer">'+icon('user')+'<span>準備 Gmail 登入…</span></a>'+
   btn(icon('lock')+'診所帳號登入','call()','btn white')+
   '<details class="activation"><summary>'+icon('mail')+'申請啟動信</summary>'+
   '<p>首次登入時，請同意 Google 確認您的電子郵件。若開啟了其他帳號，請改用只登入本人 Gmail 的視窗。</p>'+
   '<form onsubmit="event.preventDefault();requestMail(this)"><label>本人已登記的 Gmail<input name="address" type="email" autocomplete="email" required maxlength="74" placeholder="name@gmail.com"></label>'+
   '<p>每 10 分鐘可申請一次，每 24 小時最多 3 次。</p><button class="btn" type="submit">寄送啟動信</button><output aria-live="polite"></output></form></details>'
 return '<article class="login"><main><div class="gate"><div>瑞恩中醫診所</div><h1>醫師薪資簿</h1></div>'+
   sec('<div class="line">'+pic(3)+'<div><h2>歡迎回來</h2><small>'+(demo?'查閱個人薪資與門診紀錄':'醫師及管理者請用已登記的帳號')+'</small></div></div>'+gateway)+
   '<div class="caption">'+icon('lock')+'薪資僅供本人及授權管理者查閱</div></main></article>'
}
function payTotal(title,amount,art=7){
 const long=!hide&&dollar(amount).length>10
 const toggle='<button type="button" class="mask-pay" aria-label="'+(hide?'顯示':'隱藏')+'本頁金額" onclick="toggleMask()">'+icon(hide?'hidden':'eye')+'</button>'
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
 const link=state.ordersUrl?'<a href="'+esc(state.ordersUrl)+'" target="_blank" rel="noopener">看診彙總 ↗</a>':''
 const counts=split.map((n,j)=>'<div>'+'早午晚'[j]+'診 <b>'+n+'</b></div>').join('')
 return sec('<div class="order-head"><h3>協助開單</h3>'+dateLabel+'</div>'+price+'<div class="order-split">'+counts+'</div>'+
  (complete?'':'<p>僅計至 '+m+'/'+d+'，補齊全月資料後才能發布。</p>')+link+more,'order-summary')
}
function rosterPreview(docs){
 const s=state.duty
 if(!s)return note('請確認醫師班表及代診休診分頁。')+jump('返回管理總覽',10)
 const result=dutyMonth_(s,editorMonth),person=result.byId[id]
 const ctrl=sec('<label>排班醫師<select aria-label="排班醫師" onchange="switchDoctor(this.value)">'+options(docs,id)+'</select></label>'+
   '<label>試算月份<input type="month" value="'+esc(editorMonth)+'" onchange="if(this.value)editorMonth=this.value;go(page)"></label>')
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
   const action=next?' onclick="choose(selectedDoctor(),\''+next+'\',page)"':' disabled'
   return '<button type="button" aria-label="'+label+'"'+action+'>'+icon(key)+'</button>'
 }
 return '<div class="month">'+move(-1,'上一個薪資月份','left')+
   '<select aria-label="薪資月份" onchange="choose(selectedDoctor(),this.value,page)">'+options(ms.map(m=>[m,date(m)]),current)+'</select>'+
   move(1,'下一個薪資月份','right')+'</div>'
}
function doctorSwitcher(){
 const people=Object.entries(state.names)
 return '<label class="switcher">'+icon('user')+'切換醫師<select aria-label="切換醫師" onchange="viewDoctor(this.value)">'+options(people,id)+'</select></label>'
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
const btn=(t,fn,c='btn')=>'<button type="button" class="'+c+'" onclick="'+esc(fn)+'">'+t+'</button>'
const jump=(t,n)=>btn(t,'go('+n+')','row')
const row=(t,v)=>'<div class="row"><span>'+t+'</span><b>'+v+'</b></div>'
const sec=(html,c='')=>'<section class="'+c+'">'+html+'</section>'
const h=t=>'<h3>'+t+'</h3>',note=t=>'<div class="note">'+t+'</div>'
const field=(k,t,v='',type='number')=>'<label>'+t+'<input id="'+k+'" type="'+type+'" value="'+esc(v)+'" step="0.01"></label>'
const readonly=(k,t,v)=>field(k,t,v).replace('<input ','<input readonly aria-readonly="true" ')
const val=k=>el(k).value.trim(),num=k=>val(k)===''?NaN:Number(val(k))
const options=(items,v)=>items.map(([key,label])=>'<option value="'+esc(key)+'" '+(v===key?'selected':'')+'>'+esc(label)+'</option>').join('')
const select=(items,v,fn)=>'<select onchange="'+esc(fn)+'">'+options(items,v)+'</select>'
const status=r=>r.confirmed?'已確認':r.published?'已發布':r.issues.length?'待核對':r.draft?'草稿':'尚未發布'
const chip=r=>'<span class="chip '+(r.issues.length?'orange':r.published?'':'gold')+'">'+status(r)+'</span>'
const tally=(rs,k)=>rs.reduce((s,x)=>s+x[k],0)
const newest=rs=>rs.map(r=>r.ym).sort().pop()||''
const rulesFor=(d,m)=>state.rules.filter(r=>r.id===d&&r.ym<=m).sort((a,b)=>b.ym.localeCompare(a.ym)||b.rev-a.rev)
function notify(msg){el('notice').textContent=msg;el('notice').hidden=!msg}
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
function go(n){
 if(!state)n=1
 if(n===20&&!state?.admin)n=2
 page=n;notify('');window.scrollTo(0,0)
 if(n===1){root.innerHTML=loginPage();if(!demo)prepareGmail();return}
 const a=state.admin,labels=a?['總覽','薪資','核對','管理']:['薪資','門診','年度','個人'],dest=a?[10,12,14,17]:[2,4,5,6]
 const active=a?(n===12||n===13||n===20?1:n===14||n===15?2:n>=16||n===6?3:0):(n>=4&&n<=6?n-3:0)
 let k=[0,0,4,1,4,0,4,1,6,7,5,6,1,3,7,6,7,8,8,4,3][n],plant=(n+1)%3
 const header='<header><div><div class="brand">瑞恩中醫　'+(demo?'演練':a?'管理者':'醫師')+'</div><h2>'+titles[n]+'</h2><div class="tag">'+(a&&[10,14,15,16,17,18].includes(n)?'院務管理':esc(state.names[id]))+'</div></div>'+pic(k,[4,11,13,14,18].includes(n))+pic(plant).replace('pic herb','pic herb accent')+'<span class="sample">'+['人參','菊花','枸杞'][plant]+'</span></header>'
 const foot='<footer>'+dest.map((v,j)=>btn(pic((a?[3,7,6,5]:[7,2,1,4])[j],a?j===1:j===0)+labels[j],'go('+v+')',active===j?'on':'')).join('')+'</footer>'
 const tools='<div class="tools">'+btn(icon('refresh')+'重新整理','call()','')+btn(icon(hide?'hidden':'eye')+(hide?'顯示金額':'隱藏金額'),'toggleMask()','')+btn(icon('logout')+'登出','logout()','')+'</div>'
 const switcher=a&&[3,4,5,7,11,19].includes(n)?doctorSwitcher():''
 root.innerHTML='<article data-page="'+n+'">'+header+'<main>'+switcher+body(n)+tools+'</main>'+foot+'</article>'
 root.querySelector('footer .on')?.setAttribute('aria-current','page')
 if(n===12&&!hide)preview()
 if(n===6){const src=localStorage.getItem('face:'+state.user);if(src){el('avatar').src=src;el('avatar').hidden=false}}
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
 if(n===2||n===11)return top+sec(payTotal('本月實領薪資',r.net)+row('應發薪資',dollar(r.gross))+row('個人健保','− '+dollar(r.insurance)),'green')+stats(r)+sec(chip(r)+calendar+jump('薪資計算明細',3)+jump('預覽薪資單',7)+(a?jump('門診分析',4)+jump('年度統計',5):''))+(a?review(r)+btn('建立修訂草稿',"editorMonth=ym;go(12)")+jump('返回管理總覽',10):btn('核對本月薪資','go(8)'))
 if(n===3)return info+calendar+sec(h('薪資項目')+details(r))+(a?review(r):'')+btn('預覽薪資單','go(7)')+jump('返回薪資',a?11:2)
 if(n===4)return top+stats(r)+calendar+sec(h('門診人次分布')+['純內科','針傷科','內針科'].map((t,j)=>{let v=[r.internal,r.injury,r.both][j],pct=r.total?Math.round(v*100/r.total):0;return row(t,v+' 人次　'+pct+'%')+'<div class="track"><div style="width:'+pct+'%"></div></div>'}).join('')+row('每診平均實領',r.visits?dollar(r.net/r.visits):'—'))+jump('返回薪資',a?11:2)
 if(n===5){
 let y=ym.slice(0,4),years=[...new Set(mine.map(x=>x.ym.slice(0,4)))],list=mine.filter(x=>x.ym.startsWith(y)).sort((x,z)=>x.ym.localeCompare(z.ym))
 if(!list.length)return note('尚無年度薪資')
 const sum=tally(list,'net'),max=Math.max(...list.map(x=>x.net),1)
 return select(years.map(v=>[v,(+v-1911)+' 年度']),y,'ym=newest(state.records.filter(r=>r.id===selectedDoctor()&&r.ym.startsWith(this.value)));go(5)')+sec(payTotal('累計實領薪資',sum,8)+list.length+' 個月　平均 '+dollar(sum/list.length),'green')+sec(h('每月實領趨勢')+(hide?'':'<div class="bar">'+list.map(x=>'<button aria-label="'+date(x.ym)+'" style="height:'+Math.max(2,x.net*100/max)+'%" onclick="choose(selectedDoctor(),\''+x.ym+'\',3)"></button>').join('')+'</div>')+list.reverse().map(x=>btn(date(x.ym)+'　'+x.visits+' 診　'+dollar(x.net),"choose(selectedDoctor(),'"+x.ym+"',3)",'row')).join(''))
 }
 if(n===7)return sec('<center>瑞恩中醫診所<h2>醫師薪資單</h2>'+date(ym)+'　'+name+'<br>'+chip(r)+'</center>'+details(r,true)+'<hr>'+totals(r),'paper')+btn('列印／另存 PDF','window.print()')+jump('返回明細',3)
 if(n===8)return info+calendar+jump('查看完整計算明細',3)+jump('查看門診人次',4)+(r.confirmed?note('已確認 '+esc(r.confirmed)):open.some(q=>q.id===id&&q.ym===ym)?note('提問尚待回覆'):btn('確認本月薪資',"send('confirm',{},8)"))+btn('提出疑問','go(9)','btn white')+jump('查詢回覆',16)
 if(n===9)return info+sec(h('請填寫項目與問題')+'<textarea id="question" maxlength="800"></textarea>')+btn('送出問題',"send('ask',{text:val('question')},16)")+jump('返回確認',8)
}
function profile(){
 return sec(h(esc(state.names[id]))+row('代碼',id)+row('Google 帳號',esc(state.user))+'<p>大頭照與隱藏偏好只保留在這個瀏覽器。</p><img id="avatar" class="profile" hidden><input type="file" accept="image/*" onchange="photo(this)">'+btn('移除照片',"localStorage.removeItem('face:'+state.user);go(6)",'row')+btn('登入時隱藏金額　'+(localStorage.getItem('mask:'+state.user)==='1'?'開':'關'),"localStorage.setItem('mask:'+state.user,localStorage.getItem('mask:'+state.user)==='1'?'0':'1');go(6)",'row'))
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
function review(r){
 return sec(h('核對結果')+(r.issues.length?note(hide?'請顯示金額查看差異':r.issues.map(esc).join('<br>')):'未發現金額或人次差異')+row('狀態',chip(r))+(r.fileTotal?row('原檔總計',dollar(r.fileTotal)):'')+'<p>'+esc(r.reason||r.note)+'</p>'+(state.source?'<a href="'+state.source+'" target="_blank" rel="noopener">開啟原檔清冊 ↗</a>':''))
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
function editorAssist(){
 return orderReview_(state.assists,id,editorMonth,state.records.find(r=>r.id===id&&r.ym===editorMonth))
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
   if(assist&&repeatsOrders_(p.lines))throw Error('協助開單已由月報帶入，請移除重複項目。')
   const calc=calc_({...p,reason:'試算'},editorRule(review))
   out.innerHTML=(assist&&!assist.complete?note('期中試算含整月預排開診費，協助開單尚未補齊。'):'')+totals(calc)
 }
 catch(e){out.textContent=e.message}
}
function saveDraft(){
 const p=payload(),review=editorReview(),assist=editorAssist()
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
 const hold=orderHold_(state.assists,r)
 if(hold)return notify(hold)
 const {draft,...data}=r
 const extra={expected:JSON.stringify(data)}
 if(!demo&&el('mail-'+d)?.checked)extra.to=state.accounts[d]
 send('publish',extra,15,d)
}
function publicationOptions(r){
 const hold=orderHold_(state.assists,r)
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
 if(n===10)return picker()+sec(payTotal('本月實領合計',tally(list,'net'))+list.length+' 位醫師　'+tally(list,'visits')+' 診　'+tally(list,'total')+' 人次','green')+rosterLink()+sec(h('醫師薪資（含未發布）')+list.map(jumpDoc).join(''))+sec(jump('待核對 '+list.filter(r=>r.issues.length).length+' 筆',14)+jump('薪資提問 '+open.length+' 則待回覆',16)+jump('發布管理',15))+btn('建立下月薪資',"editorMonth=new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),1)).toISOString().slice(0,7);go(12)")
 if(n===12||n===13){
 if(hide)return note('編輯薪資前請先顯示金額。')
 editorMonth=editorMonth||ym
 const r=state.records.find(x=>x.id===id&&x.ym===editorMonth),check=editorReview(),rule=editorRule(check),assist=editorAssist()
 const fixed=state.duty&&(!state.duty.start||editorMonth>=state.duty.start.slice(0,7))
 const control=sec('<label>醫師'+who+'</label><label>適用月份<input type="month" value="'+editorMonth+'" onchange="if(this.value)editorMonth=this.value;go(page)"></label>')
 if(n===13)return control+orderCard(assist)+sec(h('每月薪資條件')+(fixed?readonly('session','每節開診費（全體統一）',state.duty.fee):field('session','每診費用',rule?.session))+(assist?readonly('order','每次協助開單（月報）',assist.rate??''):field('order','每次協助開單',rule?.order))+field('insurance','個人健保',rule?.insurance))+note('生效月起套用於新試算，不改動歷史版本。')+(!assist?.problem?btn('儲存新版本',"send('rule',{session:num('session'),order:num('order'),insurance:num('insurance')},13,selectedDoctor(),editorMonth)"):'')+jump('薪資輸入',12)+sec(h('歷史設定')+state.rules.filter(x=>x.id===id).reverse().map(x=>row(date(x.ym),'每診 '+dollar(x.session)+'／開單 '+dollar(x.order)+'／健保 '+dollar(x.insurance))).join(''))
 let adj=r?.items.find(x=>x[0]==='其他加減項')?.[2]||0
 let lines=r&&!r.source?r.items.slice(2).filter(x=>x[0]!=='其他加減項'):[]
 return control+jump('醫師薪資參數',13)+orderCard(assist)+verifyRoster(check)+(assist?.problem?'':rule?note('套用 '+date(rule.ym)+' 設定，開診 '+dollar(rule.session)+'、開單 '+dollar(rule.order)+'、健保 '+dollar(rule.insurance)):note(assist?'開單次數與單價已由月報帶入。請先在醫師薪資參數輸入個人健保。':'請先設定這位醫師的開單單價與個人健保。'))+(r?sec(h('原紀錄')+totals(r)+(r.source?note('重新建稿僅帶入人次，請逐項核對原始資料並補齊其他費用。'):'')+'<details><summary>原始明細</summary>'+details(r)+'</details>'):'')+'<div oninput="preview()">'+sec(h('開診與門診人次')+[['visits','開診次數'],['orders','協助開單'],['internal','純內科'],['injury','針傷科'],['both','內針科']].map(([k,t])=>k==='visits'&&check?readonly(k,'班表出診節數',check.personal?.count??''):k==='orders'&&assist?readonly(k,'協助開單人次（月報）',assist.count??''):field(k,t,r?.[k]??0)).join(''))+sec(h('門診、自費及加減項')+'<p>逐項填入名稱、數量和抽成單價。扣款以負單價輸入。</p><div id="lines">'+lines.map(x=>entry([x[0],x[1],x[3]])).join('')+'</div>'+btn('新增項目',"el('lines').insertAdjacentHTML('beforeend',entry());preview()",'btn white')+field('adjust','其他加減項',adj)+'<textarea id="reason" placeholder="核對依據或修訂原因（必填）" maxlength="300"></textarea><div id="preview"></div>')+'</div>'+(assist?.problem?note('請先核對協助開單，完成後才能儲存草稿。'):check?.problem?note('請先核對班表，完成後才能儲存草稿。'):btn('儲存草稿','saveDraft()'))
 }
 if(n===14||n===15)return picker()+jump(n===14?'前往發布管理':'前往薪資核對',n===14?15:14)+list.map(r=>sec(jumpDoc(r)+totals(r)+(r.issues.length?note(hide?'請顯示金額查看差異':r.issues.map(esc).join('<br>')):'')+(open.some(q=>q.id===r.id&&q.ym===r.ym)?jump('先處理未結案提問',16):n===15?publicationOptions(r):'')+(n===14?btn('檢視與修訂',"choose('"+r.id+"',ym,11)",'row'):''))).join('')
 if(n===17&&!demo)return manageAccounts(docs)
 if(n===17)return sec(h('管理者')+esc(state.user)+jump('醫師薪資參數',13)+jump('發布管理',15)+jump('薪資提問',16)+jump('異動紀錄',18)+(state.sheet?'<a href="'+state.sheet+'" target="_blank" rel="noopener">開啟月薪資料 ↗</a>':''))+note('僅登記本人診所帳號。儲存後可查閱該醫師歷次已發布薪資。清空並儲存即可停用。')+docs.map(([d,name])=>sec(h(esc(name)+'　'+d)+field('email'+d,'登入帳號',state.accounts[d]||'','email')+btn('儲存帳號',"send('account',{email:val('email"+d+"')},17,'"+d+"')"))).join('')
 if(n===18)return select([['all','所有醫師'],...docs],mode,'mode=this.value;go(18)')+state.log.filter(x=>mode==='all'||x.id===mode).reverse().map(x=>sec(row(verbs[x.op],esc(state.names[x.id])+'　'+date(x.ym))+'<p>#'+x.rev+'　'+esc(x.at)+'<br>'+esc(x.by)+' '+dollar(x.net)+'</p>')).join('')+(state.log.length?'':note('尚無異動'))
}
go(1)




if(!demo)startAuth()
