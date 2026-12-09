/* ============ HORROR ============
 * 职责：恐怖演出引擎 G.Horror。依赖 G.EVENTS(events.js)、css/horror.css、audio.js 里的合成音效。
 * 所有对外方法内部 try/catch，环境缺失（无DOM、无AC、无S）时静默返回，绝不抛错；真正的异常会 console.error。
 * 浮层：#horrorLayer（position:fixed;pointer-events:none;z-index:60，高于猫眼 56 / 规则弹窗 58 / 锁 50；结局弹窗 60 之后插入，同层靠 DOM 顺序在其上）。
 * 特效总开关（G.Horror.enabled，按钮“特效”）关闭时：视觉与由特效触发的音效全部不出。
 * 对外：init onPhase onExplore onQuiet jump whisper flash blackout shakeScreen mirrorFace phoneBuzz weak reset stop
 * 事件字段 effect（可选）：'lockAP' -> S.apPenalty+1（上限2），由探索/AP 消耗逻辑自行读取（不读取则无副作用）。
 */
window.G=window.G||{};
(function(){
var KEY='room404_fx_v2'; // 换键：让旧的“关闭”记录失效，特效默认开启
var layer=null,inited=false,enabledFlag=true,idleTimer=null,cleaned=false;
var lastFlash=0,lastJump=0,lastBlack=0,lastWeak=0,lastEvtIds=[],exploreDone={};
var timers={},tseq=0;

function devOn(){try{return !!(window.G&&G.DEBUG)||localStorage.getItem('room404_dev')==='1';}catch(e){if(window.console)console.error('[Horror] devOn',e);return false;}}
/* safe：保持静默，开发模式（G.DEBUG 或 localStorage room404_dev=1）才输出 */
function safe(fn,where){try{return fn();}catch(e){if(window.console)console.error('[Horror] '+(where||'safe'),e);return undefined;}}
function fail(where,e){if(window.console)console.error('[Horror] '+where,e);}
function now(){return Date.now();}
function rm(){return safe(function(){return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);},'rm')||false;}
function doc(){return typeof document!=='undefined'?document:null;}
function st(){return safe(function(){return G.S||null;},'st');}
function over(){var s=st();return !!(s&&s.over);}
function sanity(){var s=st();return s&&typeof s.sanity==='number'?s.sanity:100;}
/* 理智阈值（按难度分档，见 js/state.js 的 SAN_T）：越难的档位越早触发这些演出。 */
var SAN_T_DEF={red:50,beat:40,garble:40,face:40,shock:30,foot:50,jump:30};
function sT(){try{return (typeof sanT==='function')?sanT():SAN_T_DEF;}catch(e){return SAN_T_DEF;}}
function curPhase(){var s=st();if(!s)return 21;var P=G.PHASES||[21,0,3,6];return P[s.phaseIdx];}
function isOn(){return enabledFlag;}
/* ---- 难度档演出配置（easy/normal/hard/nightmare）----
 * evtP：时段事件概率加成；evtN：单时段事件条数上限；extra：额外叠加轮数；
 * quiet：静默音概率倍率；idle：静默轮询间隔(ms)；expl：探索惊吓概率倍率；
 * jump：jump 触发概率倍率；aggro：高强度演出层级(0/1/2)。
 * 难度不再只影响理智数值，而是真正改变恐怖演出密度与强度。 */
var DFP={
easy:{evtP:-0.12,evtN:1,extra:0,quiet:0.6,idle:24000,expl:0.6,jump:0.4,aggro:0},
normal:{evtP:0,evtN:2,extra:0,quiet:1,idle:18000,expl:1,jump:1,aggro:0},
hard:{evtP:0.12,evtN:3,extra:1,quiet:1.45,idle:13000,expl:1.5,jump:1.8,aggro:1},
nightmare:{evtP:0.22,evtN:4,extra:2,quiet:1.9,idle:9000,expl:2.1,jump:2.5,aggro:2}};
function dfp(){var s=null;try{s=st();}catch(e){}return DFP[(s&&s.diff)||'normal']||DFP.normal;}
/* snd：所有音效统一经此，遵守特效开关；游戏结束后不再出声 */
function snd(name,a){if(!enabledFlag||over())return;safe(function(){if(typeof G[name]==='function')G[name](a);},'snd:'+name);}
/* 结局后：停掉全部计时器、清空浮层、撤掉残留动画类 */
function clearAll(){
for(var k in timers){clearTimeout(timers[k]);}
timers={};
var d=doc();
if(layer){while(layer.firstChild)layer.removeChild(layer.firstChild);}
if(d){safe(function(){
var m=d.getElementById('gameMain');if(m)m.classList.remove('hz-shake');
var p=d.getElementById('phonePane');if(p)p.classList.remove('hz-buzz');
var o=d.getElementById('darkOverlay');if(o)o.classList.remove('hz-flicker');},'clearAll');}}
function checkOver(){if(over()){if(!cleaned){cleaned=true;clearAll();}return true;}cleaned=false;return false;}
/* later：登记到 timers，可被 clearAll 取消；keep=true 的清理类回调在结局后也会执行（但 clearAll 已取消它们）。 */
function later(fn,ms,keep){
var id=++tseq;
timers[id]=setTimeout(function(){delete timers[id];if(!keep&&checkOver())return;safe(fn,'later');},ms);
return id;}
/* laterCtx：延迟回调里校验当前 day/phase 仍与登记时一致，否则丢弃 */
function laterCtx(fn,ms){
var s=st(),c=s?[s.day,s.phaseIdx]:null;
return later(function(){var s2=st();if(!s2||!c||s2.over||s2.day!==c[0]||s2.phaseIdx!==c[1])return;fn();},ms);}
function stripTags(h){return String(h==null?'':h).replace(/<[^>]*>/g,'');}
function garble(t,p){var out='',g='▓░▒█#';for(var i=0;i<t.length;i++){out+=(Math.random()<p&&t.charAt(i)!==' ')?g.charAt(Math.floor(Math.random()*g.length)):t.charAt(i);}return out;}
function el(cls,html){var d=doc();if(!d||!layer||over())return null;var e=d.createElement('div');e.className=cls;if(html)e.innerHTML=html;layer.appendChild(e);return e;}
function drop(e,ms){later(function(){if(e&&e.parentNode)e.parentNode.removeChild(e);},ms,true);}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function modalOpen(){
var d=doc();if(!d)return false;
return !!safe(function(){
if(d.body&&(d.body.classList.contains('modal-open')||(d.body.dataset&&d.body.dataset.modal)))return true;
return !!d.querySelector('[role="dialog"]:not(.hidden), .fixed.inset-0:not(.hidden)');},'modalOpen');}

/* ---- SVG（纯矢量带噪点剪影，无外部资源）：feTurbulence 侵蚀边缘与颗粒，id 每次随机避免冲突 ---- */
var SV={
face:{vb:'0 0 100 130',inner:'<defs><radialGradient id="gID" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#7d746b"/><stop offset=".6" stop-color="#2b2623"/><stop offset="1" stop-color="#070606"/></radialGradient></defs><path d="M0 130 C4 104 28 100 50 110 C72 100 96 104 100 130Z" fill="#050404"/><ellipse cx="50" cy="62" rx="33" ry="50" fill="url(#gID)"/><ellipse cx="37" cy="54" rx="8" ry="12" fill="#000"/><ellipse cx="63" cy="54" rx="8" ry="12" fill="#000"/><circle cx="37" cy="56" r="1.6" fill="#d8d0c4"/><circle cx="63" cy="56" r="1.6" fill="#d8d0c4"/><path d="M50 70 L47 84 L53 84Z" fill="#1a1512"/><path d="M41 90 Q50 116 59 90 Q50 96 41 90Z" fill="#000"/>'},
hand:{vb:'0 0 100 130',inner:'<defs><linearGradient id="gID" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a0808"/><stop offset="1" stop-color="#120000"/></linearGradient></defs><g fill="url(#gID)"><ellipse cx="50" cy="88" rx="26" ry="32"/><rect x="18" y="40" width="10" height="42" rx="5" transform="rotate(-14 23 80)"/><rect x="32" y="22" width="10" height="56" rx="5"/><rect x="47" y="16" width="10" height="60" rx="5"/><rect x="62" y="24" width="10" height="54" rx="5"/><rect x="76" y="46" width="10" height="36" rx="5" transform="rotate(20 81 80)"/></g><g fill="#2a0000"><rect x="36" y="112" width="3" height="18"/><rect x="58" y="116" width="3" height="14"/></g>'},
eye:{vb:'0 0 160 80',inner:'<path d="M5 40 Q80 -10 155 40 Q80 90 5 40Z" fill="#b8b0a4"/><path d="M20 40 Q60 30 80 22 M140 40 Q100 30 80 22" stroke="#6a1a1a" stroke-width="1.2" fill="none"/><circle cx="80" cy="40" r="22" fill="#3a0505"/><circle cx="80" cy="40" r="10" fill="#000"/>'},
shadow:{vb:'0 0 80 200',inner:'<path d="M40 4 C58 4 62 26 52 38 C70 48 78 90 70 196 L10 196 C2 90 10 48 28 38 C18 26 22 4 40 4Z" fill="#000"/><ellipse cx="33" cy="22" rx="3" ry="2" fill="#d8d0c4" opacity=".7"/><ellipse cx="47" cy="22" rx="3" ry="2" fill="#d8d0c4" opacity=".7"/>'}};
var WID={face:[17,170],hand:[17,170],eye:[24,240],shadow:[11,120]};
function svgOf(kind){
var d=SV[kind]||SV.face,id=String(Math.floor(Math.random()*1e6)),seed=Math.floor(Math.random()*90)+1;
return '<svg viewBox="'+d.vb+'" xmlns="http://www.w3.org/2000/svg"><defs><filter id="hzn'+id+'" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="'+seed+'" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.8 1.45" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></defs><g filter="url(#hzn'+id+')">'+d.inner.replace(/ID/g,id)+'</g></svg>';}

/* ---- 基础特效 ---- */
function flashFx(red){
if(!isOn()||!layer)return;
var t=now();if(t-lastFlash<3500)return;lastFlash=t;
var e=el('hz-flash'+(rm()?' hz-soft':'')+(red?' red':''));drop(e,rm()?1500:400);}
function blackoutFx(ms){
if(!isOn()||!layer)return;
var t=now();if(t-lastBlack<4000)return;lastBlack=t;
ms=Math.max(200,Math.min(1500,+ms||600));
var e=el('hz-black slow');if(!e)return;
if(rm()){e.style.setProperty('--bo','0.65');}
later(function(){e.classList.add('on');},20,true);
later(function(){e.classList.remove('on');},ms,true);
drop(e,ms+1400);}
function shakeFx(){
if(!isOn()||rm())return;var d=doc();if(!d)return;
var m=d.getElementById('gameMain');if(!m)return;
m.classList.remove('hz-shake');void m.offsetWidth;m.classList.add('hz-shake');
later(function(){m.classList.remove('hz-shake');},560,true);}
function tearFx(){
if(!isOn()||rm()||!layer)return;
var e=el('hz-tear');if(!e)return;e.style.top=Math.floor(Math.random()*80)+'%';drop(e,500);}
function edgeFx(ms){
if(!isOn()||!layer)return;
var e=el('hz-edge');if(!e)return;
later(function(){e.classList.add('on');},20,true);
later(function(){e.classList.remove('on');},ms||1800,true);drop(e,(ms||1800)+1200);}
function faceFx(kind,strong,ms){
if(!isOn()||!layer)return;
var e=el('hz-face'+(strong?' strong':''),svgOf(kind));if(!e)return;
var side=Math.random()<0.5,w=WID[kind]||WID.face;
e.style.width='clamp(64px,'+w[0]+'vmin,'+w[1]+'px)';e.style.top=(8+Math.random()*50)+'%';
if(side)e.style.left=(1+Math.random()*6)+'%';else e.style.right=(1+Math.random()*6)+'%';
later(function(){e.classList.add('on');},20,true);
later(function(){e.classList.remove('on');},ms||900,true);drop(e,(ms||900)+900);}
/* --mx/--my 由 explore.js 的 moveLight 以内联样式写在 #darkOverlay 上（百分比，相对 #exploreWrap），默认值在 :root。
 * 用 getComputedStyle(#darkOverlay) 读取，再换算成视口像素。 */
function torchPos(){
var d=doc(),o=d.getElementById('darkOverlay'),w=d.getElementById('exploreWrap');
var cs=o?getComputedStyle(o):null;
var mx=cs?parseFloat(cs.getPropertyValue('--mx')):NaN,my=cs?parseFloat(cs.getPropertyValue('--my')):NaN;
if(isNaN(mx))mx=50;if(isNaN(my))my=40;
var r=w?w.getBoundingClientRect():{left:0,top:0,width:window.innerWidth,height:window.innerHeight};
return {x:r.left+mx/100*r.width,y:r.top+my/100*r.height};}
function torchFx(withFace){
if(!isOn())return;var d=doc();if(!d)return;
var o=d.getElementById('darkOverlay');
if(o&&!rm()){o.classList.remove('hz-flicker');void o.offsetWidth;o.classList.add('hz-flicker');later(function(){o.classList.remove('hz-flicker');},1700,true);}
if(withFace&&layer){
var e=el('hz-face strong',svgOf('face'));if(!e)return;
var p=torchPos();
e.style.width='clamp(56px,11vmin,110px)';e.style.left=(p.x-45)+'px';e.style.top=(p.y-55)+'px';
later(function(){e.classList.add('on');},500,true);later(function(){e.classList.remove('on');},1100,true);drop(e,2200);}}
function textFx(t,ms,bad){
if(!isOn()||!layer)return;
var txt=stripTags(t);if(!txt)return;
var lo=sanity()<sT().garble||bad;
var e=el('hz-text'+(lo?' garble':''));if(!e)return;
e.textContent=lo?garble(txt,sanity()<sT().shock?0.12:0.05):txt;
later(function(){e.classList.add('on');},20,true);
later(function(){e.classList.remove('on');},ms||4200,true);drop(e,(ms||4200)+1200);}

/* ---- 对外接口 ---- */
function whisper(text){
if(!isOn())return;
if(text)textFx(text,3800,false);
snd('whisperSound');}
function flash(){flashFx(false);}
function blackout(ms){if(!isOn())return;blackoutFx(ms);snd('heartbeat',1.6);}
function shakeScreen(){if(!isOn())return;shakeFx();snd('lowRumble');}
function mirrorFace(){
if(!isOn())return;
faceFx('face',sanity()<sT().face,900);tearFx();snd('waterDrip');}
function phoneBuzz(){
var d=doc();if(!isOn())return;
snd('phoneRing');snd('buzz');
if(!d||rm())return;
var p=d.getElementById('phonePane');if(!p)return;
p.classList.remove('hz-buzz');void p.offsetWidth;p.classList.add('hz-buzz');
later(function(){p.classList.remove('hz-buzz');},700,true);}
/* jump：瞬显快消。先判开关（关闭时既不出画也不出声），画面与 stinger 在同一同步任务内。 */
function jump(kind){
if(!isOn()||over())return;
var t=now();if(t-lastJump<25000)return;lastJump=t;
kind=kind||pick(['face','hand','eye','shadow']);
if(!SV[kind])kind='face';
var e=el('hz-face hz-jump strong'+(kind==='shadow'?' tall':''),svgOf(kind));
snd('stinger');
if(!e)return;
if(!rm()){flashFx(true);edgeFx(1500);tearFx();shakeFx();}
else{flashFx(true);}
later(function(){e.classList.add('out');},rm()?500:140,true);
drop(e,rm()?1800:480);}
/* weak：弱异象，一次轻音效 + 一行短文字，不扣理智（opt.san 为 true 时 -1）。受冷却(10s)与特效开关约束。返回是否真的播放。 */
var WEAK=[
['waterDrip',null,'……滴。浴室里的水龙头，你没有开过。'],
['doorCreak',null,'门缝比刚才宽了一指。'],
['footsteps',2,'门外有两步，停在了锁孔的高度。'],
['breathSound',null,'锁芯里，有一口气吹了出来。'],
['whisperSound',null,'锁的另一头，有人念了一遍你刚按的数字。']];
function weak(opt){
if(!isOn()||over())return false;
var t=now();if(t-lastWeak<10000)return false;lastWeak=t;
var it=pick(WEAK);
snd(it[0],it[1]);
textFx(it[2],2800,false);
speakEvent(it[2],0.55,420);
/* 事件配音统一在 trigger() 里播放，这里不重复（weak() 没有事件对象 e，引用它会抛错） */
safe(function(){if(typeof G.log==='function')G.log('<span class="blood">'+it[2]+'</span>');},'weak.log');
if(opt&&opt.san===true)safe(function(){if(typeof G.modSan==='function')G.modSan(-1,'异象');},'weak.san');
return true;}

/* ---- fx 分发（关闭特效时整体不执行，包括音效） ---- */
function runFx(fx,ev){
if(!isOn()||over())return;
var p=curPhase();
switch(fx){
case 'flash':snd('stinger');flashFx(false);break;
case 'shake':shakeFx();snd('lowRumble');tearFx();break;
case 'whisper':snd('whisperSound');edgeFx(1600);break;
case 'blackout':blackoutFx(700);snd('heartbeat',1.8);break;
case 'mirror':mirrorFace();break;
case 'knock':snd('knock');if(Math.random()<0.4)snd('doorCreak');break;
case 'footsteps':snd('footsteps',6);break;
case 'breath':snd('breathSound');edgeFx(2200);break;
case 'phone':phoneBuzz();break;
case 'lights':torchFx(Math.random()<0.4&&(p===0||p===3));blackoutFx(380);snd('waterDrip');break;
default:break;}
var AG=dfp().aggro;if(AG>=1&&Math.random()<0.2*AG){edgeFx(1400);if(AG>=2)tearFx();}if(sanity()<sT().beat)snd('heartbeat',1.5);}

/* ---- 事件抽取 ---- */
function flg(k){var s=st();return !!(s&&s.flags&&s.flags[k]);}
/* 事件权重：已遵守假规则(S.flags.obeyedFakeRule，只读)时，obey 类事件权重 x2.5 */
function ew(e){var w=e.weight||1;if(e.obey&&flg('obeyedFakeRule'))w*=2.5;return w;}
function wpick(list){
var tot=0,i;for(i=0;i<list.length;i++)tot+=ew(list[i]);
var r=Math.random()*tot;
for(i=0;i<list.length;i++){r-=ew(list[i]);if(r<=0)return i;}
return list.length-1;}
/* Day3 21:00 为“无异象”的纯日常时段：不触发随机事件、不触发静默音效与探索惊吓 */
function calmPhase(){var s=st();return !!(s&&s.day===3&&curPhase()===21);}
function candidates(filter){
var s=st();if(!s||!Array.isArray(G.EVENTS))return[];
var ph=curPhase(),out=[];
for(var i=0;i<G.EVENTS.length;i++){
var e=G.EVENTS[i];if(!e||!e.id)continue;
if(s.day<e.minDay||s.day>e.maxDay)continue;
if(e.phases&&e.phases.indexOf(ph)<0)continue;
if(e.once&&s.flags&&s.flags['evt_'+e.id])continue;
if(lastEvtIds.indexOf(e.id)>=0)continue;
if(e.kind==='abrupt'&&((s.flags&&+s.flags.abruptCount)||0)>=(2+dfp().aggro))continue;
if(typeof e.cond==='function'){var ok=false;try{ok=!!e.cond(s);}catch(er){fail('cond:'+e.id,er);ok=false;}if(!ok)continue;}
if(filter&&!filter(e))continue;
out.push(e);}
return out;}
var OPEN_FALLBACK={id:'hz_open_fallback',text:'窗外很远的地方，有人敲了一下钟。你数着，只响了一声，像是在确认你已经睡下了。',fx:'whisper',san:-1,once:true};
function applyEffect(s,e){
if(!e||!e.effect)return;
if(e.effect==='lockAP'){s.apPenalty=Math.min(2,(s.apPenalty||0)+1);}}
/* 事件配音：把现成的固定台词绑到最该响的那一刻。
 * events.js 的 105 条随机恐怖事件此前全靠音效与文字撑气氛，却几乎不开口——
 * 玩家看见「门外有两个房东的声音」，却听不见任何人在说话。
 * 这里给其中最关键的 11 条接上 assets/voice/ 里已有的固定配音（不新增素材，只接线）。 */
var EVT_VOICE={
door_knob:'door_01',        /* 门把手被试探 —— 「查水表。开一下门。」 */
mimic_voice:'door_03',      /* 门外学你说话 —— 「你睡了吗？我知道你醒着。」 */
landlord_double:'door_02',  /* 两个「房东」同时开口 —— 「快开门，是我，房东。」 */
obey_door:'door_04',        /* 照做假规则的回响 —— 「多亏你按我说的做了。」 */
wall_help:'laohe_03',       /* 敲墙暗号 —— 「你要是需要有人带你走另一条路，敲墙三下。」 */
neighbor_gone:'laohe_04',   /* 对门一整夜没声 —— 「我是第一个。三十年了，门不认我。」 */
ab_eighth:'ghost_01',       /* 「第八个……是你。」 —— 「其实我就在你脚下的那一层。」 */
one_more:'agent_03',        /* 「还差一个。」 —— 「听话的租客，我们最疼了。」 */
sign_pressure:'agent_01',   /* 中介催你按指印 —— 「签这里就行，别看了，都是格式条款。」 */
mirror_wait:'mirror_01',    /* 镜子先照你 —— 「快走。」 */
mirror_broken_smile:'mirror_02' /* 碎镜里的笑脸 —— 「谢谢。那你，替我。」 */
};
/* 从事件文案里挑出「真正有人在说话」的那一句：引号里的低语优先（短、最吓人），
 * 没有引语就整段念。返回原文字符串（含引号），vHash 才能对上音频文件。 */
function spokenPart(t){
if(!t)return '';
var m=String(t).match(/“[^”]*”/g);
if(m&&m.length)for(var i=0;i<m.length;i++)if(String(m[i]).replace(/[“”]/g,'').length>=4)return m[i];
return String(t);}
/* 朗读事件文本：音频文件缺失时 voiceText 会静默跳过，不会报错。 */
function speakEvent(t,vol,delay){
try{if(typeof G.voiceText!=='function')return;var s=spokenPart(t);if(!s)return;
setTimeout(function(){try{G.voiceText(s,vol);}catch(e){}},delay||450);}catch(e){}}
function trigger(e){
var s=st();if(!s||s.over)return;
if(!s.flags)s.flags={};
s.flags['evt_'+e.id]=true;
lastEvtIds.push(e.id);if(lastEvtIds.length>6)lastEvtIds.shift();
/* 突发惊吓计数：宽容读写 S.flags.abruptCount */
if(e.kind==='abrupt'){s.flags.abruptCount=(+s.flags.abruptCount||0)+1;}
/* 伏笔：记录埋下的日期，供回响事件判断“跨夜” */
if(e.seed){s.flags['seed_'+e.seed]=true;s.flags['seed_'+e.seed+'_day']=s.day;}
safe(function(){if(typeof G.log==='function')G.log(e.kind==='abrupt'?'<span class="blood">'+e.text+'</span>':e.text);},'trigger.log');
textFx(e.text,e.kind==='abrupt'?2400:5200,e.kind==='abrupt');
var vid=EVT_VOICE[e.id];
if(vid)try{if(typeof G.voice==='function')setTimeout(function(){try{G.voice(vid,0.9);}catch(e){}},350);}catch(e){}
/* 事件正文第一次出声。理智低时屏幕上是乱码，声音念的却是原话。 */
speakEvent(e.text,e.kind==='abrupt'?0.85:0.72,vid?1500:450);
runFx(e.fx,e);
applyEffect(s,e);
/* 以 events.js 数据为准：正负均视为扣减；伤害按【时段】加权——越深的夜越疼。
/* 以 events.js 数据为准：正负均视为扣减；伤害按【时段】加权——越深的夜越疼。
 * 03:00 ×1.5 / 00:00 ×1.2 / 06:00 ×0.8 / 21:00 ×0.6。
 * 上限 -7：事件永远不足以一击打死你——当场判死(结局 01-B) 只留给剧情里的重击。 */
var rawEv=Math.round(e.san)||0;
var d=0;
if(rawEv){
var phEv=curPhase();
var fEv=(phEv===3?1.5:(phEv===0?1.2:(phEv===6?0.8:0.6)));
d=-Math.min(7,Math.max(1,Math.round(rawEv*fEv)));
}
if(d)safe(function(){if(typeof G.modSan==='function')G.modSan(d,'异象');},'trigger.san');}

function onPhase(){
try{
var s=st();if(!s||s.over)return;
var ph=curPhase();
exploreDone={}; /* 新时段重置探索惊吓计数 */
var PF=dfp(); /* 当前难度档演出配置 */
if(calmPhase())return; /* Day3 21:00：纯日常，无异象 */
var n=0,forced=false;
if(s.day===1&&ph===3&&!(s.flags&&s.flags.hz_opening)){
/* Day1 03:00 必出一次轻量开场异象 */
if(!s.flags)s.flags={};s.flags.hz_opening=true;forced=true;n=1;}
else{
var base=ph===3?0.8:ph===0?0.6:ph===21?0.3:0.25;
var p=Math.min(0.95,base+(100-sanity())/100*0.3+PF.evtP);
/* 已遵守假规则(只读 S.flags.obeyedFakeRule)：后续夜晚事件概率加成 */
if(s.day>=3&&ph!==21&&flg('obeyedFakeRule'))p=Math.min(0.95,p+0.12);
if(Math.random()<p)n=1;
if(n===1&&s.day>=3&&Math.random()<p*0.4)n=2;
/* 难度：easy 单时段最多 1 条；hard/nightmare 允许叠加额外异象 */
n=Math.min(n,PF.evtN);
while(PF.extra>0&&n<PF.evtN&&Math.random()<p*0.55)n++;}
var c=candidates(forced?function(e){return (Math.abs(e.san)||0)<=2;}:null);
/* 03:00 优先抽取“异化日常物件”(tag:'daily')：有可选项时 80% 只在其中抽 */
var dailyPool=null;
if(ph===3&&!forced){
dailyPool=c.filter(function(e){return e.tag==='daily';});
if(dailyPool.length&&Math.random()<0.8)c=dailyPool;}
for(var k=0;k<n;k++){
if(!c.length){if(forced){(function(ev){laterCtx(function(){trigger(ev);},1500);})(OPEN_FALLBACK);}break;}
var e=c[wpick(c)];
(function(ev,delay){laterCtx(function(){trigger(ev);},delay);})(e,forced?1500:k*2600+700);
c.splice(c.indexOf(e),1);
/* 同一时段最多抽一条突发惊吓，避免两条同时触发突破整局2次上限 */
if(e.kind==='abrupt')c=c.filter(function(x){return x.kind!=='abrupt';});}
if(n===0&&ph===3&&sanity()<sT().foot)laterCtx(function(){snd('footsteps',4);},900);
if(s.day>=4&&sanity()<sT().jump&&Math.random()<0.35*PF.jump)laterCtx(function(){jump();},3200);
/* 高难度：深夜追加一次高强度演出链 */
if(PF.aggro>=1&&ph===3&&Math.random()<0.18*PF.aggro){laterCtx(function(){jump();},2600);laterCtx(function(){blackout(520);},3500);laterCtx(function(){shakeScreen();},4400);}
/* 最后一夜（Day5 21:00 起，00:00 / 03:00 加重）：不管你还剩多少理智，这一夜都不给你安全感。
 * 纯演出层，不扣理智、不改结算——只负责把最后一夜压成真正的「最后一夜」。 */
if(s.day===5&&ph===21){later(function(){snd('lowRumble');},300);laterCtx(function(){snd('footsteps',2);},2600);safe(function(){if(typeof G.log==='function')G.log('<span class="blood">第五个夜晚。你数着门外的脚步，一共七下。</span>');},'finalNightStart.log');}
if(s.day===5&&(ph===0||ph===3)){
later(function(){snd('lowRumble');},300);
laterCtx(function(){snd('footsteps',3);},2200);
laterCtx(function(){snd('breathSound');},4200);
laterCtx(function(){snd('heartbeat',1.5);},6200);
laterCtx(function(){textFx(pick(['……还差一个。','别回头。','你听见了吧。','404。']),4200,true);},8200);
if(ph===3&&Math.random()<0.5)laterCtx(function(){jump();},10500);
safe(function(){if(typeof G.log==='function')G.log('<span class="blood">这是最后一夜。整栋楼都在听你的呼吸。</span>');},'finalNight.log');
}
}catch(e){fail('onPhase',e);}}

var EXPLORE={
bed:[['床底有什么东西往里缩了一下，快得你以为是错觉。','breath'],['你的手背被一缕头发扫过。床边没有人。','whisper']],
wardrobe:[['衣柜里挂着的衣服，全部齐刷刷朝你转了半圈。','lights'],['门缝里有东西在呼吸，一进一出，和你错开了半拍。','breath']],
ac:[['滴水声里，混进了一声很轻的笑。','whisper'],['空调出风口吹出的不是风，是一口带着潮气的叹息。','breath']],
mirror:[['镜子里的你没有跟着眨眼。','mirror'],['你的肩后，镜子里有一个很淡的轮廓，你转头，它也转了头。','mirror']],
desk:[['抽屉自己拉开了一指宽，里面有指甲刮过木头的声音。','knock'],['守则的页角被人翻动，沙沙响了一下，停了。','whisper']],
door:[['门外有人，把额头靠在了门上。你听得见木头轻轻的一声。','knock'],['猫眼里的光暗了一下，被什么东西挡住，又恢复。','flash']],
wall:[['手掌下的墙面，很轻很轻地，回弹了一下，像有人在里面按住你的手。','knock'],['墙里传来指甲一下一下刮擦的声音，节奏和你的心跳一样。','shake']]};
function onExplore(where){
try{
var s=st();if(!s||s.over)return;
if(calmPhase())return; /* Day3 21:00：纯日常，探索也无异象 */
var arr=EXPLORE[where];if(!arr)return;
/* 每阶段每地点各自计数：每个 day-phase-where 最多一次 */
var key=s.day+'-'+curPhase()+'-'+where;
if(exploreDone[key])return;
var p=(0.05+(100-sanity())/100*0.25+(curPhase()===3||curPhase()===0?0.05:0))*dfp().expl;
if(Math.random()>=p)return;
exploreDone[key]=true;
var it=pick(arr);
safe(function(){if(typeof G.log==='function')G.log('<span class="blood">'+it[0]+'</span>');},'explore.log');
textFx(it[0],4200,false);
runFx(it[1]);
var exPh=curPhase();safe(function(){if(typeof G.modSan==='function')G.modSan(exPh===3?-2:-1,'异象');},'explore.san');
}catch(e){fail('onExplore',e);}}

function onQuiet(){
try{
var s=st();if(!s||s.over){checkOver();return;}
var d=doc();if(d&&d.hidden)return;
if(modalOpen())return; /* 玩家处于模态/锁弹窗时不触发 */
if(calmPhase())return; /* Day3 21:00：长静默，onQuiet 静音 */
var sa=sanity();
var ph=curPhase();
var p=(0.08+(100-sa)/100*0.25+((ph===0||ph===3)?0.08:0))*dfp().quiet;
if(Math.random()>=p)return;
var r=Math.random();
if(r<0.22)snd('waterDrip');
else if(r<0.42)snd('footsteps',3);
else if(r<0.60)snd('breathSound');
else if(r<0.74)snd('doorCreak');
else if(r<0.86){snd('whisperSound');if(sa<sT().garble)textFx(pick(['……还差一个。','别回头。','你听见了吧。','404。']),3600,true);}
else if(sa<sT().shock)torchFx(Math.random()<0.25);
else snd('lowRumble');
}catch(e){fail('onQuiet',e);}}

function scheduleIdle(){
if(idleTimer){clearTimeout(idleTimer);idleTimer=null;}
idleTimer=setTimeout(function(){safe(onQuiet,'idle');scheduleIdle();},dfp().idle);}
function reset(){clearAll();cleaned=false;lastEvtIds=[];exploreDone={};lastFlash=lastJump=lastBlack=lastWeak=0;scheduleIdle();}

function init(){
try{
var d=doc();if(!d||!d.body)return;
try{enabledFlag=localStorage.getItem(KEY)!=='0';}catch(e){console.error('[Horror] init.readFx',e);enabledFlag=true;}
if(!layer||!layer.parentNode){
layer=d.getElementById('horrorLayer');
if(!layer){layer=d.createElement('div');layer.id='horrorLayer';layer.setAttribute('aria-hidden','true');d.body.appendChild(layer);}}
d.body.classList.toggle('hz-off',!enabledFlag);
cleaned=false;
if(!inited){
inited=true;
scheduleIdle();
}
}catch(e){fail('init',e);}}

var Horror={
init:init,onPhase:onPhase,onExplore:onExplore,onQuiet:onQuiet,refresh:scheduleIdle,
jump:jump,whisper:whisper,flash:flash,blackout:blackout,shakeScreen:shakeScreen,mirrorFace:mirrorFace,phoneBuzz:phoneBuzz,
weak:weak,reset:reset,stop:clearAll,trigger:trigger};
Object.defineProperty(Horror,'enabled',{enumerable:true,configurable:true,
get:function(){return enabledFlag;},
set:function(v){enabledFlag=!!v;safe(function(){localStorage.setItem(KEY,enabledFlag?'1':'0');},'enabled.store');
safe(function(){var d=doc();if(d&&d.body)d.body.classList.toggle('hz-off',!enabledFlag);},'enabled.class');
if(!enabledFlag)clearAll();}});
G.Horror=Horror;
safe(function(){var d=doc();if(d&&d.readyState!=='loading')init();else if(d)d.addEventListener('DOMContentLoaded',init);},'boot');
})();
