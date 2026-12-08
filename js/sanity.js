/* ============ SANITY ============
 * 职责：理智值增减 modSan 与理智相关的视觉渲染 renderSan（血角、抖动、故障字）。
 * modSan：正负值一视同仁地回复/扣除；先渲染、记日志，理智归零后再触发结局一（只触发一次，reason:'sanity' 走理智归零文案）。
 */
function modSan(d,why){
if(!S||S.over)return;
d=Math.round(d)||0;if(!d)return;
// 难度倍率：扣减放大、回复缩小（老存档无 diff 字段按普通处理）
const DF={easy:[0.7,1.2],normal:[1,1],hard:[1.85,0.8],nightmare:[2.0,0.8]}[S.diff||'normal']||[1,1];
d=d<0?-Math.max(1,Math.round(-d*DF[0])):Math.max(1,Math.round(d*DF[1]));
const before=S.sanity;
S.sanity=Math.max(0,Math.min(100,before+d));
renderSan();
if(d<0)log('🧠理智 '+d+'（'+why+'）');
else log('💚理智 +'+d+'（'+why+'）'+(S.sanity===before?'（已满）':''));
if(S.sanity<=0)ending(1,{reason:'sanity'});
}
/* 走廊图叠层：首次渲染时懒加载，失败静默；理智越低越明显（0.05 → 0.35） */
let _hallState=0; // 0 未加载 1 加载中 2 就绪 -1 失败
function paintHall(){
try{
const el=document.getElementById('hallOverlay');if(!el||!S)return;
if(_hallState===0){_hallState=1;const im=new Image();
im.onload=function(){el.style.backgroundImage='url("assets/visual/photos/hallway_corridor_720.webp")';_hallState=2;el.classList.add('ready');paintHall();};
im.onerror=function(){_hallState=-1;};
im.src='assets/visual/photos/hallway_corridor_720.webp';return;}
if(_hallState!==2)return;
el.style.setProperty('--hall-op',(0.05+(100-S.sanity)/100*0.3).toFixed(3));
}catch(e){}}
function renderSan(){
if(!S)return;
paintHall();
const $=id=>document.getElementById(id);
const st=$('stSan'),b=$('sanBar'),v=$('sanVignette'),sc=$('sceneText');
if(st)st.textContent=S.sanity;
if(b){b.style.width=S.sanity+'%';b.className='h-full '+(S.sanity>60?'bg-green-500':S.sanity>30?'bg-yellow-500':'bg-red-600');}
if(v){v.style.opacity=S.sanity<50?((50-S.sanity)/50*0.9+0.1):0;v.className='pointer-events-none absolute inset-0 z-10 transition '+(S.sanity<50?'vignette-red':'');}
document.body.classList.toggle('shake',S.sanity<30&&S.sanity>0);
if(sc)sc.classList.toggle('glitch',S.sanity<30);}
Object.assign(G,{modSan,renderSan});
