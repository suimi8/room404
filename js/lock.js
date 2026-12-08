/* ============ LOCK ============
 * 职责：衣柜铁盒4位密码锁——打开弹窗 openLock、拨轮按钮、数字键盘输入、
 * 确认开锁（4419）、关闭弹窗（含 ESC），以及拨轮显示刷新 dialPaint。
 * lockCursor 为唯一光标：键盘输入写入光标位并后移；点拨轮按钮则光标移到该位的下一位。
 */
let lockCursor=0;
let lockLastFocus=null;
function lockIsOpen(){return !document.getElementById('lockModal').classList.contains('hidden');}
function lockCursorPaint(){for(let i=0;i<4;i++){const el=document.getElementById('d'+i);if(el){el.classList.toggle('lock-cur',i===lockCursor);el.setAttribute('aria-valuenow',(S&&S.dials)?S.dials[i]:0);}}}
function dialPaint(){for(let i=0;i<4;i++){const el=document.getElementById('d'+i);if(el)el.textContent=(S&&S.dials)?S.dials[i]:0;}lockCursorPaint();}
function openLock(){
if(!S)return;
lockLastFocus=document.activeElement;
document.getElementById('lockModal').classList.remove('hidden');
document.getElementById('lockMsg').textContent='';
lockCursor=0;dialPaint();
const p=document.getElementById('lockPanel');if(p)p.focus({preventScroll:true});}
function closeLock(){
document.getElementById('lockModal').classList.add('hidden');
if(lockLastFocus&&lockLastFocus.focus&&document.contains(lockLastFocus)){try{lockLastFocus.focus({preventScroll:true});}catch(e){console.error('lock focus restore failed',e);}}
lockLastFocus=null;}
function lockSetDigit(idx,v){if(!S)return;S.dials[idx]=v;const el=document.getElementById('d'+idx);if(el)el.textContent=v;}
document.querySelectorAll('.dbtn').forEach(b=>b.onclick=()=>{
if(!S)return;clickS();
const d=+b.dataset.d;
lockSetDigit(d,(S.dials[d]+ +b.dataset.v+10)%10);
lockCursor=(d+1)%4;lockCursorPaint();});
document.querySelectorAll('.dial').forEach((el,i)=>el.addEventListener('click',()=>{lockCursor=i;lockCursorPaint();}));
document.getElementById('btnLockClose').onclick=()=>{clickS();closeLock();};
function lockConfirm(){
if(!S||S.over)return;
clickS();const code=S.dials.join('');
const msg=document.getElementById('lockMsg');
if(code==='4419'){
msg.textContent='咔哒——开了！';try{if(typeof G.lockOpen==='function')G.lockOpen();else ding();}catch(e){console.error('lockOpen failed',e);}closeLock();
if(!S.boxOpened){S.boxOpened=true;addItem('黄铜备用钥匙');addItem('染血的退租单');checkUVAutoCollect();
scene('🔓 <b>咔哒——</b>铁盒弹开，一股陈年的血腥味涌了出来。<br>🔑【黄铜备用钥匙】，齿痕被磨得发亮，像被人攥了很久。<br>🩸【染血退租单】：前任写着“他们要我住满5夜顶命，我不签！”<br><br>字迹到最后一行已经歪成一团，像是写到一半，有人从背后碰了他的肩膀。');
renderTop();renderContract();renderChat();save(true);}
}else{
S.lockFails=(S.lockFails||0)+1;
msg.textContent='不对（'+code+'），锁纹丝不动，还渗出血…（第'+S.lockFails+'次）';
try{if(typeof G.lockFail==='function')G.lockFail();else scare();}catch(e){console.error('lockFail failed',e);}
modSan(-5,'开锁失败');
if(S.lockFails%3===0&&!S.over){try{const H=G.Horror;if(H&&typeof H.weak==='function')H.weak();else if(H&&typeof H.flash==='function')H.flash();}catch(e){console.error('Horror lock omen failed',e);}}}}
document.getElementById('btnLockOk').onclick=lockConfirm;
document.addEventListener('keydown',e=>{
if(!lockIsOpen())return;
if(e.key==='Escape'){e.preventDefault();closeLock();return;}
if(!S)return;
if(/^[0-9]$/.test(e.key)){
e.preventDefault();
lockSetDigit(lockCursor,+e.key);
lockCursor=(lockCursor+1)%4;lockCursorPaint();clickS();
}else if(e.key==='Backspace'){
e.preventDefault();
lockCursor=(lockCursor+3)%4;lockSetDigit(lockCursor,0);lockCursorPaint();clickS();
}else if(e.key==='ArrowLeft'){e.preventDefault();lockCursor=(lockCursor+3)%4;lockCursorPaint();
}else if(e.key==='ArrowRight'){e.preventDefault();lockCursor=(lockCursor+1)%4;lockCursorPaint();
}else if(e.key==='Enter'){
const t=e.target;if(t&&t.tagName==='BUTTON')return;
e.preventDefault();lockConfirm();}
});
Object.assign(G,{openLock,closeLock,dialPaint});
