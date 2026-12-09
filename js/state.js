/* ============ STATE ============
 * 职责：全局命名空间 G 的创建、阶段常量、存档状态结构、迁移、存取档、
 * 道具/线索基础操作、时间格式化、日志与场景文字输出。
 * 全局状态存放在 G.S；为保持原有代码零改动，同时在 window 上定义 S 访问器指向 G.S。
 */
window.G=window.G||{};
const PHASES=[21,0,3,6];
G.PHASES=PHASES;
G.S=null;
Object.defineProperty(window,'S',{configurable:true,get(){return G.S;},set(v){G.S=v;}});
const SAVE_KEY='room404_save';
const CHECKPOINT_KEY='room404_checkpoint';
/* 玩家维度：存档键带上玩家 ID，同一台电脑换人玩进度互不干扰。
 * 无玩家系统时回退到旧的固定键，保证旧存档仍可读取。 */
function saveKey(){return (window.G&&G.Player)?G.Player.key('save'):SAVE_KEY;}
function checkpointKey(){return (window.G&&G.Player)?G.Player.key('checkpoint'):CHECKPOINT_KEY;}
const SAVE_VERSION=2;
const LOG_MAX=100;
const DIFFS=['easy','normal','hard','nightmare'];
const CONTACTS=['landlord','agent','delivery','neighbor','diary'];
/* ---- 理智阈值分档（恐性演出按难度提前/推后）----
 * 背景：低理智演出原本全部写死在固定数值上（渗红角 <50、心跳 <40、低语乱码 <40、
 *       镜中脸扭曲 <40、深夜脚步 <50、跳脸/抖动/故障字 <30），而 normal 难度真实通关的
 *       理智谷底只有 57 —— 最吓人的那几层画面在 normal/hard 档一次都不会出现。
 * 规则：阈值 =「理智低于多少时演出开始出现」；数值越高 = 越早出现 = 越吓人。
 *   easy 最晚（几乎看不到这些画面）→ nightmare 最早（整周都泡在里面）。
 * 各档真实理智谷底：easy≈96 / normal≈60 / hard≈43 / nightmare≈37。
 *   red 渗血红角 / beat 心跳加速 / garble 低语乱码·疯语 / face 镜中脸扭曲
 *   shock 抖动+故障字 / foot 深夜脚步 / jump 跳脸
 */
/* 分档阈值：数字越大 = 越早触发 = 越吓人；easy 最安静，nightmare 最先发作。
 * red 渗红角 / beat 心跳 / garble 故障字 / face 脸部异变 / shock 画面抖动 / foot 深夜脚步 / jump 惊吓跳。
 * 新增（此前写死在各处，绕过了分档，导致简单难度和噩梦难度一样吓人）：
 *   abrupt 突发惊吓（events.js 的 kind:'abrupt' 事件池）
 *   breath 呼吸环境音 / whisper 低语环境音（audio.js）
 *   fright  理智过低时的随机叫名（main.js）
 * normal 一列保持旧行为不变（60 / 45 / 30 / 35），难度往上才加密，往下才变安静。 */
const SAN_T={
easy:     {red:45,beat:35,garble:35,face:35,shock:25,foot:45,jump:25,abrupt:30,breath:40,whisper:25,fright:30},
normal:   {red:64,beat:54,garble:54,face:54,shock:44,foot:64,jump:44,abrupt:60,breath:45,whisper:30,fright:35},
hard:     {red:72,beat:62,garble:62,face:62,shock:52,foot:72,jump:52,abrupt:62,breath:55,whisper:45,fright:50},
nightmare:{red:80,beat:70,garble:70,face:70,shock:60,foot:80,jump:60,abrupt:64,breath:65,whisper:55,fright:60}};
function sanT(){try{var d=(window.S&&window.S.diff)||'normal';return SAN_T[d]||SAN_T.normal;}catch(e){return SAN_T.normal;}}
G.SAN_T=SAN_T;
function newState(){return {version:SAVE_VERSION,day:1,phaseIdx:0,ap:3,sanity:100,diff:'normal',inv:[],uvOn:false,clues:[],boxOpened:false,evidenceSent:false,doorOpened3am:false,fakeDoorResisted:false,lockFails:0,contact:'landlord',examined:{},flags:{},chat:{landlord:0,agent:0,delivery:0,neighbor:0},dials:[0,0,0,0],over:false,startedAt:0};}
function clampInt(v,lo,hi,def){v=Math.round(Number(v));if(!isFinite(v))return def;return Math.max(lo,Math.min(hi,v));}
function isObj(o){return !!o&&typeof o==='object'&&!Array.isArray(o);}
/* migrate：补全缺失字段、校验类型、钳制范围；旧存档（无 version）可直接读取 */
function migrate(s){
if(!isObj(s))return null;
const n=newState();
for(const k in n)if(s[k]===undefined||s[k]===null)s[k]=n[k];
s.day=clampInt(s.day,1,5,1);
s.phaseIdx=clampInt(s.phaseIdx,0,PHASES.length-1,0);
s.ap=clampInt(s.ap,0,9,3);
s.sanity=clampInt(s.sanity,1,100,100); // 存档不可能处于理智归零状态
s.lockFails=clampInt(s.lockFails,0,9999,0);
if(DIFFS.indexOf(s.diff)<0)s.diff='normal';
if(CONTACTS.indexOf(s.contact)<0)s.contact='landlord';
if(!Array.isArray(s.inv))s.inv=[];
if(!Array.isArray(s.clues))s.clues=[];
s.inv=s.inv.filter(x=>typeof x==='string');
s.clues=s.clues.filter(x=>typeof x==='string');
if(!isObj(s.flags))s.flags={};
if(!isObj(s.examined))s.examined={};
if(!isObj(s.chat))s.chat={};
for(const k in n.chat)if(s.chat[k]===undefined)s.chat[k]=n.chat[k];
if(!Array.isArray(s.dials)||s.dials.length!==4)s.dials=[0,0,0,0];
s.dials=s.dials.map(d=>clampInt(d,0,9,0));
['uvOn','boxOpened','evidenceSent','doorOpened3am','fakeDoorResisted'].forEach(k=>{s[k]=!!s[k];});
s.over=false;
s.version=SAVE_VERSION;if(!s.startedAt)s.startedAt=Date.now();
return s;}
/* save(silent)：silent 为真时不写日志（自动存档用）；未传参（如每日06:00）则显示日志 */
function save(silent){
if(!S||S.over)return false;
try{localStorage.setItem(saveKey(),JSON.stringify(S));}catch(e){console.error('save failed',e);if(!silent)log('⚠ 无法写入存档（浏览器禁用了本地存储）');return false;}
if(!silent)log('💾 已自动存档 Day'+S.day);
return true;}
function load(){try{const raw=localStorage.getItem(saveKey());if(!raw)return null;const s=JSON.parse(raw);return isObj(s)?migrate(s):null;}catch(e){console.error('load failed',e);return null}}
/* 检查点存档：每日 06:00 自动存档时额外写入一份副本。结局触发后主存档会被删除，
 * 但检查点保留，供“回到当天清晨”的重试入口使用（调试结局不写入） */
function saveCheckpoint(){if(!S)return false;try{localStorage.setItem(checkpointKey(),JSON.stringify(S));return true;}catch(e){console.error('checkpoint save failed',e);return false;}}
function loadCheckpoint(){try{const raw=localStorage.getItem(checkpointKey());if(!raw)return null;const s=JSON.parse(raw);return isObj(s)?migrate(s):null;}catch(e){console.error('checkpoint load failed',e);return null}}
function hasCheckpoint(){try{return !!localStorage.getItem(checkpointKey());}catch(e){console.error(e);return false;}}
function clearCheckpoint(){try{localStorage.removeItem(checkpointKey());}catch(e){console.error(e);}}
function has(i){return !!S&&S.inv.includes(i)}
function addItem(i){if(!has(i)){S.inv.push(i);renderInv();ding();log('🎒 获得道具【'+i+'】');try{if(G.voiceText)setTimeout(function(){G.voiceText('找到了'+i,0.9);},250);}catch(e){}save(true);}}
function addClue(id,txt){if(!S.clues.includes(id)){S.clues.push(id);renderClueCnt();log('🔦 <span class="neon-purple">紫光线索'+S.clues.length+'/5：'+txt+'</span>');buzz();try{if(G.voiceText)setTimeout(function(){G.voiceText('发现线索：'+txt,0.9);},250);}catch(e){}if(S.clues.length>=5)log('✨ 集齐5条隐藏线索！真相拼图完整——别忘了黎明前发证据。');renderContract();save(true);}}
function fmtT(){let h=PHASES[S.phaseIdx];return (h<10?'0'+h:h)+':00';}
/* 日志：增量插入到最前，最多保留 LOG_MAX 条 */
function log(t){const el=document.getElementById('actionLog');if(!el)return;const d=document.createElement('div');d.innerHTML='› '+t;el.insertBefore(d,el.firstChild);while(el.childElementCount>LOG_MAX)el.removeChild(el.lastElementChild);el.scrollTop=0;}
function scene(t,silent){document.getElementById('sceneText').innerHTML=t;try{if(!silent&&G.voiceText&&typeof t==='string'&&t.length>8)setTimeout(function(){G.voiceText(t,0.9);},120);}catch(e){}}
function renderClueCnt(){document.getElementById('clueCnt').textContent='🔦 线索 '+S.clues.length+'/5';}
Object.assign(G,{newState,migrate,save,load,saveCheckpoint,loadCheckpoint,hasCheckpoint,clearCheckpoint,has,addItem,addClue,fmtT,log,scene,renderClueCnt});
