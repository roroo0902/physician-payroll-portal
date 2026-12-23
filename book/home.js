'use strict';
// Never copy an incoming URL, login proof, account hint, or browser history.
const portal=document.querySelector('link[rel="canonical"]').href;
const byId=id=>document.getElementById(id);
const share=document.querySelector('.share'),note=byId('notice'),address=document.querySelector('.copy-text');
const qr=byId('qr');
share.hidden=false;
const ua=navigator.userAgent;
const apple=/iP(hone|od|ad)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const webview=/Line\/|FBAN\/|FBAV\/|FB_IAB\/|MicroMessenger|Instagram|;\s*wv\)/i.test(ua)||
  (apple&&/AppleWebKit/i.test(ua)&&!/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(ua)&&!navigator.standalone);
const banner=byId('embedded');
if(apple||webview){
  document.body.classList.add('browser-help');
  banner.hidden=false;
  banner.textContent=webview
    ?(apple?'點右下角指南針，或從選單選擇「用 Safari 開啟」。':'請從選單選「使用預設瀏覽器開啟」，再登入 Google。')
    :'若在 App 裡，請點右下角的指南針，用 Safari 開啟。';
}
async function copyHome(info=note,destination=address){
  try{
    await navigator.clipboard.writeText(portal);
    destination.hidden=true;
    info.textContent=webview||info!==note?(apple?'已複製，請開啟 Safari 貼上網址。':'已複製，請在預設瀏覽器貼上網址。'):'已複製薪資簿入口網址';
  }catch{
    info.textContent='請長按或選取下方網址複製';
    destination.textContent=portal;
    destination.hidden=false;
    const range=document.createRange();
    range.selectNodeContents(destination);
    const selection=window.getSelection();
    if(selection){selection.removeAllRanges();selection.addRange(range)}
  }
}
byId('copy').addEventListener('click',()=>copyHome());
const rescue=byId('login-help');
const browser=apple?'Safari':/Firefox\//i.test(ua)?'Firefox':/Edg(?:A|iOS)?\//i.test(ua)?'Edge':'瀏覽器';
byId('browser-tip').textContent=webview?banner.textContent:'在 '+browser+' 的一般分頁即可登入，無須登出其他帳號。';
function showHelp(active){
  document.body.classList.toggle('recovering',active);
  rescue.hidden=!active;
  if(active){byId('rescue-note').textContent='';byId('rescue-url').hidden=true;}
}
function checkReturn(){
  // Remember only that this tab just left the entry, never the chosen account or a return URL.
  const attempted=history.state?.payrollLaunch===true;
  if(attempted)try{history.replaceState(null,'')}catch{}
  showHelp(attempted||location.hash==='#login-help');
}
for(const link of document.querySelectorAll('#legacy,.activation')){
  link.addEventListener('click',e=>{
    if(webview||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    try{history.replaceState({payrollLaunch:true},'')}catch{}
  });
}
window.addEventListener('pageshow',checkReturn);
window.addEventListener('hashchange',()=>showHelp(location.hash==='#login-help'));
byId('rescue-copy').addEventListener('click',()=>copyHome(byId('rescue-note'),byId('rescue-url')));
byId('hide-help').addEventListener('click',()=>{
  showHelp(false);
  if(location.hash==='#login-help')try{history.replaceState(null,'',portal)}catch{}
  byId('enter').focus();
});
if(webview){
  const enter=byId('enter');
  enter.textContent='複製薪資簿網址';
  enter.setAttribute('role','button');
  enter.href='#embedded';
  enter.addEventListener('click',async event=>{
    event.preventDefault();
    await copyHome();
    note.scrollIntoView({block:'center'});
  });
  enter.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();enter.click()}});
  document.querySelector('.hint').textContent=apple?'也可以複製網址，貼到 Safari 的一般分頁。':'貼到瀏覽器後，選擇已登記的 Google 帳號。';
  document.querySelector('.activation').hidden=true;
  byId('legacy').hidden=true;
  byId('rescue-enter').hidden=true;
}
byId('showQR').addEventListener('click',()=>{
  if(typeof qr.showModal==='function')qr.showModal();
  else location.href='entry-qr.png';
});
byId('closeQR').addEventListener('click',()=>qr.close());
qr.addEventListener('click',event=>{
  if(event.target!==qr)return;
  const b=qr.getBoundingClientRect();
  if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)qr.close();
});
