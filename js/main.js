/* ============ MAIN / WIRING ============
 * 职责：入口——进入游戏 enterGame、手电筒/热点/按钮等全部事件绑定、低理智惊吓定时器、
 * 调试面板、静音按钮、关键事件存档（离开页面时静默存档）、游戏内 toast / 确认浮层（gameConfirm）。
 * 锁相关绑定（拨轮/键盘/确认/关闭）在 lock.js 内；“发送证据”按钮由 chat.js 渲染。
 * 内联 onclick 用到的 openLock/resistDoor/forceOpen 都是各自文件里的顶层函数声明，天然是全局，无需再挂 window。
 */
document.getElementById('exploreWrap').addEventListener('mousemove',moveLight);
document.getElementById('exploreWrap').addEventListener('touchmove',moveLight,{passive:true});

/* ---- 游戏内 toast：替代 alert ---- */
function toast(msg,ms){
const box=document.getElementById('toastBox');if(!box)return;
const d=document.createElement('div');d.className='toast-item';d.setAttribute('role','status');d.innerHTML=msg;
box.appendChild(d);
while(box.childElementCount>3)box.removeChild(box.firstChild);
setTimeout(()=>{d.style.opacity='0';setTimeout(()=>{if(d.parentNode)d.parentNode.removeChild(d);},400);},ms||2600);}

/* ---- 游戏内确认浮层：替代 confirm。opts={yes,no} ---- */
let _confirmYes=null;
function gameConfirm(html,onYes,opts){
opts=opts||{};
const m=document.getElementById('confirmModal');
if(!m){if(onYes)onYes();return;}
document.getElementById('confirmMsg').innerHTML=html;
const y=document.getElementById('confirmYes'),n=document.getElementById('confirmNo');
y.textContent=opts.yes||'确定';n.textContent=opts.no||'取消';
_confirmYes=onYes||null;
m.classList.remove('hidden');
try{n.focus();}catch(e){console.error(e);}}
function closeConfirm(ok){
const m=document.getElementById('confirmModal');if(!m||m.classList.contains('hidden'))return;
m.classList.add('hidden');
const f=_confirmYes;_confirmYes=null;
if(ok&&f){try{f();}catch(e){console.error('confirm callback failed',e);}}}
document.getElementById('confirmYes').onclick=()=>{clickS();closeConfirm(true);};
document.getElementById('confirmNo').onclick=()=>{clickS();closeConfirm(false);};
document.addEventListener('keydown',e=>{const m=document.getElementById('confirmModal');if(e.key==='Escape'&&m&&!m.classList.contains('hidden')){e.stopPropagation();closeConfirm(false);}},true);

function enterGame(){
document.getElementById('titleScreen').classList.add('hidden');
const g=document.getElementById('gameScreen');g.classList.remove('hidden');g.classList.add('flex');
if(document.getElementById('debugToggle').checked)document.getElementById('btnDebugPanel').classList.remove('hidden');
setMute(isMuted());
startHeart();
try{G.Horror&&G.Horror.init();}catch(e){console.error('Horror.init failed',e);}
paintFxBtn();
try{if(G.CHATS&&G.CHATS.diary){const d=document.getElementById('cbtnDiary');if(d)d.classList.remove('hidden');if(S&&S.chat&&S.chat.diary===undefined)S.chat.diary=0;}}catch(e){console.error(e);}
}
function paintFxBtn(){const b=document.getElementById('btnFx');if(!b)return;let on=true;try{on=!(G.Horror&&G.Horror.enabled===false);}catch(e){console.error(e);}b.textContent=on?'👁 特效:开':'👁 特效:关';b.setAttribute('aria-pressed',on?'true':'false');}
function hideModal(id){document.getElementById(id).classList.add('hidden');}

// renderTop 在 explore.js 中定义；这里包一层，让今日目标条随顶栏一起刷新（main.js 最后加载，此时 renderTop 已存在）
(function(){
if(typeof renderTop!=='function')return;
const _rt=renderTop;
renderTop=function(){const r=_rt.apply(this,arguments);try{renderGoal();}catch(e){console.error('renderGoal failed',e);}try{renderNotes();}catch(e){console.error('renderNotes failed',e);}return r;};
})();

function hasSave(){try{return !!localStorage.getItem(saveKey());}catch(e){console.error(e);return false;}}
/* 恐怖内容提醒：开始/读档前先确认；弹窗内可直接开关声音（与右上角 🔊 共用同一静音状态） */
function warnFirst(cb){
const m=document.getElementById('warnModal');if(!m){cb();return;}
const snd=document.getElementById('warnSnd');
function paintSnd(){let mu=false;try{mu=!!(G.isMuted&&G.isMuted());}catch(e){}snd.textContent=mu?'🔇 声音：已关闭（点击开启）':'🔊 声音：已开启（点击关闭）';}
function close(){m.style.display='none';}
paintSnd();m.style.display='flex';
snd.onclick=()=>{try{initAudio();let mu=false;try{mu=!!(G.isMuted&&G.isMuted());}catch(e){}if(G.setMute)G.setMute(!mu);}catch(e){console.error(e);}paintSnd();};
document.getElementById('warnNo').onclick=()=>{close();};
document.getElementById('warnYes').onclick=()=>{close();cb();};}
/* 昵称是排行榜的刚需：默认的「玩家N」不算名字，没有自定义昵称就不开局。 */
function playerHasName(){try{const p=(window.G&&G.Player&&G.Player.current)?G.Player.current():null;return !!(p&&p.name&&!/^玩家\d+$/.test(p.name));}catch(e){return false;}}
function requirePlayerName(){
if(playerHasName())return true;
/* 自动改名：输入框里已经填了昵称 → 直接给当前档案改名（同一个 id，进度不动），不用另建档案 */
try{
var P0=(window.G&&G.Player)?G.Player:null;
var cur0=null;
if(P0!==null){if(typeof P0.current==='function'){cur0=P0.current();}}
var inp0=document.getElementById('playerName');
var typed0=inp0?String(inp0.value||'').trim():'';
if(typed0!==''){
if(cur0===null){
/* 全新浏览器：还没有任何玩家档案 → 直接按输入的昵称建档 */
if(typeof P0.create==='function'){P0.create(typed0);inp0.value='';try{if(window.G){if(typeof G.paintPlayers==='function')G.paintPlayers();}}catch(e){}return true;}}
else if(typeof P0.rename==='function'){
P0.rename(cur0.id,typed0);
inp0.value='';
try{if(window.G){if(typeof G.paintPlayers==='function')G.paintPlayers();}}catch(e){}
return true;}}
}catch(e){console.error('auto rename failed',e);}
const nm=document.getElementById('playerName');
if(nm){nm.focus();nm.classList.add('border-red-500');nm.classList.remove('border-neutral-700');}
toast('请先在上方「玩家档案」填昵称并点「新建」——排行榜要记的就是这个名字');
return false;}

document.getElementById('btnNew').onclick=()=>{if(!requirePlayerName())return;warnFirst(()=>{initAudio();document.getElementById('rulesModal').classList.remove('hidden');});};
document.querySelectorAll('.diffBtn').forEach(b=>b.onclick=()=>{
const diff=b.dataset.diff;
if(hasSave()){
gameConfirm('已有一份存档。<br><b class="blood">开始新游戏会覆盖它，旧的进度将无法找回。</b><br>确定要重新签署合同吗？',()=>{hideModal('rulesModal');startNew(diff);},{yes:'覆盖并重新开始',no:'保留存档'});
return;}
hideModal('rulesModal');startNew(diff);});
function startNew(diff){initAudio();S=newState();S.diff=diff||'normal';S.startedAt=Date.now();try{if(G.Horror&&G.Horror.refresh)G.Horror.refresh();}catch(e){console.error('Horror.refresh failed',e);}S.dials=[0,0,0,0];dialPaint();enterGame();renderTop();renderChat();renderContract();scene(STORY['1-21'],true);log('📝 已签署《404室入住须知》，欢迎入住。');renderTop();renderChat();renderContract();save(true);saveCheckpoint();ding();
const _go=()=>{try{G.Scene&&G.Scene.onPhase()}catch(e){console.error(e);}};
try{if(G.Story)G.Story.prologue(_go);else _go();}catch(e){console.error('Story.prologue failed',e);_go();}}
document.getElementById('btnLoad').onclick=()=>{
if(!hasSave()){toast('没有存档，先签署合同吧。');return;}
if(!requirePlayerName())return;
warnFirst(doLoad);};
function doLoad(){
const s=load();
if(!s){toast('没有存档，先签署合同吧。');return;}
initAudio();S=s;try{if(G.Horror&&G.Horror.refresh)G.Horror.refresh();}catch(e){console.error('Horror.refresh failed',e);}
try{const c=loadCheckpoint();if(!c||s.day>c.day)saveCheckpoint();}catch(e){console.error(e);}
dialPaint();enterGame();
scene(STORY[S.day+'-'+PHASES[S.phaseIdx]]||'噩梦继续…');
renderTop();renderChat();renderContract();
log('🌙 读档：Day'+S.day+' '+fmtT());
// 读档后补触发一次当前时段的钩子（各模块用 S.flags 去重，已看过的场景不会重复弹出）
try{runPhaseHooks();}catch(e){console.error('runPhaseHooks failed',e);}
// Day4 03:00 的“反锁+念退租单”按钮要补回来
try{if(typeof appendDoorChoice==='function')appendDoorChoice();}catch(e){console.error('appendDoorChoice failed',e);}};
document.getElementById('btnHelp').onclick=()=>document.getElementById('helpBox').classList.toggle('hidden');
/* “回到当天清晨重试”：从每日 06:00 的检查点副本恢复（与“读档”同一套渲染/钩子流程，重进游戏） */
function retryFromCheckpoint(){
const s=loadCheckpoint();
if(!s){toast('没有可用的检查点。');return;}
s.startedAt=Date.now();initAudio();S=s;try{if(G.Horror&&G.Horror.refresh)G.Horror.refresh();}catch(e){console.error('Horror.refresh failed',e);}dialPaint();enterGame();
scene(STORY[S.day+'-'+PHASES[S.phaseIdx]]||'时间退回了清晨…');
renderTop();renderChat();renderContract();
log('🌅 时间退回了 '+fmtT()+'。');
try{runPhaseHooks();}catch(e){console.error('runPhaseHooks failed',e);}
try{if(typeof appendDoorChoice==='function')appendDoorChoice();}catch(e){console.error('appendDoorChoice failed',e);}}
document.getElementById('btnTitle').onclick=()=>{save(true);location.reload();};
document.getElementById('btnMute').onclick=()=>{initAudio();setMute();};
document.getElementById('btnAdvance').onclick=advance;
document.getElementById('btnFx').onclick=()=>{try{if(G.Horror){G.Horror.enabled=(G.Horror.enabled===false);}}catch(e){console.error(e);}paintFxBtn();};
document.getElementById('btnUV').onclick=()=>{if(!S||!has('紫光验钞笔'))return;S.uvOn=!S.uvOn;buzz();checkUVAutoCollect();renderTop();renderContract();log(S.uvOn?'🔦 紫光灯 <b>开启</b>：照合同/镜/墙试试':'🔦 紫光灯关闭');};
document.getElementById('btnUVContract').onclick=()=>{if(!S)return;if(!has('紫光验钞笔')){toast('先去床底找紫光笔');return;}S.uvOn=true;if(S.day>=2)S.examined.desk_uv=true;buzz();checkUVAutoCollect();renderTop();renderContract();log(S.day>=2?'🔦 紫光照射合同，血字浮现！':'🔦 紫光照射合同：只有几道旧擦痕，血字要到第2夜才会显影。');};
/* 右栏：守则、档案、日志三行常驻；手机为右下角浮窗（phoneFab 开关，新消息自动弹出） */
function setPhone(open){
const p=document.getElementById('phonePane'),f=document.getElementById('phoneFab'),b=document.getElementById('phoneBadge');
if(!p)return;
p.classList.toggle('hidden',!open);
if(f)f.classList.toggle('hidden',!!open);
if(open){if(b)b.classList.add('hidden');try{renderChat();}catch(e){console.error('renderChat failed in setPhone',e);}}}
function showPane(which){
if(which==='phone'){setPhone(true);return;}
if(which==='contract'){renderContract();const c=document.getElementById('contractPane');if(c)c.scrollIntoView({block:'nearest'});}
if(which==='notes'){renderNotes();const n=document.getElementById('notesPane');if(n)n.scrollIntoView({block:'nearest'});}}
{const f=document.getElementById('phoneFab');if(f)f.onclick=()=>{clickS();setPhone(true);};}
{const x=document.getElementById('phoneClose');if(x)x.onclick=()=>{clickS();setPhone(false);};}
document.getElementById('btnBreath').onclick=()=>{if(S)holdBreath();};
document.getElementById('btnLookContract').onclick=()=>{clickS();showPane('contract');};
Object.assign(G,{setPhone,showPane});

/* ---- 玩家档案面板：切换 / 新建 / 删除玩家，进度各自独立 ---- */
(function(){
var P=window.G&&G.Player;
var sel=document.getElementById('playerSel');
var nm=document.getElementById('playerName');
var add=document.getElementById('btnPlayerAdd');
var del=document.getElementById('btnPlayerDel');
if(!P||!sel)return;
function esc(s){return String(s).replace(/&/g,String.fromCharCode(38)).replace(/</g,String.fromCharCode(60)).replace(/>/g,String.fromCharCode(62)).replace(/"/g,String.fromCharCode(34)).replace(/'/g,String.fromCharCode(39));}
function hasSaveOf(id){try{return !!window.localStorage.getItem('room404_save_'+id);}catch(e){return false;}}
function paint(){
var a=P.list(),c=P.current();
var h='';
for(var i=0;i<a.length;i++)h+='<option value="'+a[i].id+'"'+(c&&c.id===a[i].id?' selected':'')+'>'+esc(a[i].name)+(hasSaveOf(a[i].id)?'（有存档）':'')+'</option>';
sel.innerHTML=h;
var load=document.getElementById('btnLoad');
if(load&&c)load.textContent=hasSaveOf(c.id)?'🌙 继续噩梦（读取存档）':'🌙 继续噩梦（该玩家暂无存档）';
/* 顶栏也显示当前玩家，避免玩到一半换人 */
try{
var bar=document.querySelector('#gameScreen .sticky');
if(bar){
var tag=document.getElementById('stPlayer');
if(!tag){tag=document.createElement('span');tag.id='stPlayer';tag.className='text-xs text-neutral-500';bar.insertBefore(tag,bar.firstChild);}
tag.textContent='👤 '+(c?c.name:'—');
}
}catch(e){}
}
P.ensure();paint();
sel.onchange=function(){if(P.select(sel.value)){paint();toast('已切换玩家：'+P.current().name);}};
add.onclick=function(){
var v=(nm.value||'').trim();
if(!v){toast('先给新玩家起个名字');return;}
P.create(v);nm.value='';paint();toast('已新建玩家：'+P.current().name);
};
del.onclick=function(){
var c=P.current();if(!c)return;
gameConfirm('删除玩家 <b>'+esc(c.name)+'</b>？<br>该玩家的存档、检查点与结局图鉴会被<b class="blood">永久删除</b>，无法找回。',function(){
P.remove(c.id);P.ensure();paint();toast('已删除该玩家');
},{yes:'永久删除',no:'取消'});
};
/* 改名当前玩家：排行榜记的就是这个名字；只改昵称，进度不动 */
var rnm=document.getElementById('btnPlayerRename');
if(rnm)rnm.onclick=function(){
var c=P.current();
if(!c){toast('先新建一个玩家档案');return;}
var v=String(nm.value||'').trim();
if(!v){toast('请先在输入框里填新昵称');nm.focus();return;}
P.rename(c.id,v);nm.value='';paint();toast('已改名为 '+v);
};
var back=document.getElementById('btnTitle');
if(back)back.addEventListener('click',function(){setTimeout(paint,60);});
window.G.paintPlayers=paint;
})();
document.querySelectorAll('.cbtn').forEach(b=>b.onclick=()=>{clickS();ding();S.contact=b.dataset.c;renderChat();});
// 热点：鼠标/触屏点击 + 键盘（Enter/空格）
[['hot-bed','bed'],['hot-wardrobe','wardrobe'],['hot-ac','ac'],['hot-mirror','mirror'],['hot-desk','desk'],['hot-door','door'],['hot-wall','wall'],['hot-hall','hall'],['hot-r444','r444']].forEach(([id,w])=>{
const el=document.getElementById(id);
el.addEventListener('click',()=>{if(S)explore(w);});
el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(S)explore(w);}});
});
document.getElementById('btnPeepClose').onclick=()=>{clickS();hideModal('peepholeModal');};
document.getElementById('btnPeepOpen').onclick=()=>{
if(!S||S.over)return;
const T=PHASES[S.phaseIdx];
if(T===3){clickS();forceOpen();} // forceOpen 内含二次确认
else{clickS();scene('🚪 白天开门：走廊空荡，对门紧闭。你赶紧关门。');hideModal('peepholeModal');modSan(-2,'开门窥视');}};
// ESC 关闭猫眼（锁的 ESC 在 lock.js 内；确认浮层打开时由其捕获阶段处理 ESC）
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('peepholeModal').classList.contains('hidden')){clickS();hideModal('peepholeModal');}});
// 发送证据按钮由 chat.js 渲染；这里用事件委托在点击后静默存档
document.getElementById('choiceBox').addEventListener('click',e=>{
const b=e.target.closest&&e.target.closest('#btnSendEv');
if(b)setTimeout(()=>save(true),0);});
// 任意弹窗是否打开：G.Modal 登记的动态弹窗（剧情/章节卡/真相）+ 静态 modal（规则/猫眼/锁/结局/确认）
function anyModalOpen(){
try{if(G.Modal&&typeof G.Modal.busy==='function'&&G.Modal.busy())return true;}catch(e){console.error(e);}
const ids=['rulesModal','peepholeModal','lockModal','endingModal','confirmModal'];
for(let i=0;i<ids.length;i++){const el=document.getElementById(ids[i]);if(el&&!el.classList.contains('hidden'))return true;}
return false;}
// 低理智时随机惊吓文字；任何弹窗（含结局弹窗）打开时不触发
// 阈值随难度分档 fright（此前写死 35，等于简单难度和噩梦难度一样被叫名）
setInterval(()=>{const FT=(typeof sanT==='function')?sanT().fright:35;if(!S||S.over||S.sanity>=FT||Math.random()>=0.25||anyModalOpen())return;
log('<span class="blood">…你听见柜门后有人轻声念你的名字</span>');beep(70,0.5,'sine',0.12);},12000);
// 离开/切后台时静默存档
window.addEventListener('beforeunload',()=>save(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save(true);});
// 调试：所有调试触发的结局都带 debug:true，不会删除真实存档、不记录图鉴
function dbgGiveAll(){['紫光验钞笔','黄铜备用钥匙','染血的退租单'].forEach(i=>{if(!has(i))S.inv.push(i);});['c1','c2','c3','c4','c5'].forEach(c=>{if(!S.clues.includes(c))S.clues.push(c);});}
document.getElementById('btnDebugPanel').onclick=()=>document.getElementById('debugPanel').classList.toggle('hidden');
document.getElementById('debugSan').oninput=e=>{
if(!S||S.over)return;
S.sanity=+e.target.value;
document.getElementById('debugSanV').textContent=S.sanity;
renderSan();
if(S.sanity<=0)ending(1,{reason:'sanity',debug:true});};
document.getElementById('dbgAll').onclick=()=>{if(!S)return;dbgGiveAll();S.boxOpened=true;S.flags.heard19=true;S.examined={desk_uv:true,mirror_uv:true,wall_uv:true,door_uv:true};renderTop();renderContract();log('🛠 已全道具+全线索');};
document.getElementById('dbgDay').onclick=()=>{if(!S)return;S.day=5;S.phaseIdx=3;S.ap=3;renderTop();renderChat();renderContract();scene(STORY['5-6']);};
document.getElementById('dbgEnd1').onclick=()=>{if(S)ending(1,{reason:'door',debug:true});};
document.getElementById('dbgEnd2').onclick=()=>{if(S)ending(2,{debug:true});};
document.getElementById('dbgEnd3').onclick=()=>{if(!S)return;if(!has('黄铜备用钥匙'))S.inv.push('黄铜备用钥匙');renderTop();ending(3,{debug:true});};
document.getElementById('dbgEnd4').onclick=()=>{if(!S)return;dbgGiveAll();S.evidenceSent=true;renderTop();ending(4,{debug:true});};
Object.assign(G,{enterGame,toast,gameConfirm,retryFromCheckpoint});
