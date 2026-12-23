'use strict';
// Never copy an incoming URL, login proof, account hint, or browser history.
const portal=document.querySelector('link[rel="canonical"]').href;
const byId=id=>document.getElementById(id);
const share=document.querySelector('.share'),note=byId('notice'),address=document.querySelector('.copy-text');
const qr=byId('qr');
share.hidden=false;
if(/Line\/|FBAN\/|FBAV\/|FB_IAB\/|MicroMessenger|Instagram|;\s*wv\)/i.test(navigator.userAgent)){
  byId('embedded').hidden=false;
}
byId('copy').addEventListener('click',async()=>{
  try{
    await navigator.clipboard.writeText(portal);
    address.hidden=true;
    note.textContent='已複製薪資簿入口網址';
  }catch{
    note.textContent='請長按或選取下方網址複製';
    address.textContent=portal;
    address.hidden=false;
    const range=document.createRange();
    range.selectNodeContents(address);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
});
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
