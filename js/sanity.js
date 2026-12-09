/* ============ SANITY ============
 * 职责：理智值增减 modSan 与理智相关的视觉渲染 renderSan（血角、抖动、故障字）。
 * modSan：正负值一视同仁地回复/扣除；先渲染、记日志，理智归零后再触发结局一（只触发一次，reason:'sanity' 走理智归零文案）。
 */
function modSan(d,why,opts){
if(!S||S.over)return;
d=Math.round(d)||0;if(!d)return;
const hit=d; // 原始伤害量级：难度倍率只放大数值，不改变「这一击有多重」
// 难度倍率：扣减放大、回复缩小（老存档无 diff 字段按普通处理）
// 曲线依据（tools/difficulty_balance.mjs + tools/difficulty_tune.mjs 实测，bot=最优路线）：
//   easy     0.70/1.20 → 本周最低理智 78（宽裕，适合第一次玩）
//   normal   1.00/1.00 → 70（尚有余量）
//   hard     1.25/1.05 → 26（会被逼到崩溃边缘，但仍能爬回来）
//   nightmare1.30/1.10 → 15（贴着地板走，随时可能塌）
// 原值 hard 1.50/0.90、nightmare 1.60/0.90 会让最优路线也一路贴地到 1 点，
// 理智变成一条只会往下走的曲线，低理智线结局(5/7/12)与高恐演出都失去意义。
const DF={easy:[0.7,1.2],normal:[1,1],hard:[1.25,1.05],nightmare:[1.30,1.10]}[S.diff||'normal']||[1,1];
d=d<0?-Math.max(1,Math.round(-d*DF[0])):Math.max(1,Math.round(d*DF[1]));
if(!S.flags)S.flags={};
const before=S.sanity;
const crashed=!!S.flags.sanityCrash;
/* 理智不再当场归零：普通伤害只会把你压到 1 点（「崩溃边缘」），你不会当场死掉。
 * 「低理智线」结局(5 替身 / 7 镜中人 / 12 疯语)判的是「这一周被掏空到什么程度」，
 * 必须活到黎明结算才有资格判——中途被结局 1 抢走，数学上永远够不到。
 * S.flags.minSan 记录本周最低理智；S.flags.sanityCrash 标记「还在崩溃里」，
 * 理智爬回 12 点以上才算真的清醒。
 * 唯一的当场判死：已经站在崩溃边缘，又被一次够重的重击（原始伤害 ≥8）正面打穿
 * → 结局 01-B 神志归零。脚本惩罚（没能稳住 -30）不参与打穿判定；
 * 判定用原始伤害而非倍率后的数值——倍率只该放大痛感，不该把一次普通异象变成致命一击。 */
const raw=before+d;
/* hit 是「这一击的原始伤害量级」——d<0，所以 hit 恒为负数。判定「够不够重」必须用绝对值：
 * Math.abs(hit)>=8 即「原始伤害 ≥8 点」。
 * 此前写成 hit>=8，而 hit 永远是负数 → 条件永不成立 → 结局 01-B 神志归零在真实操作下完全够不到
 * （tools/difficulty_audit.mjs 的 zero=0% 即由此而来）。
 * 判定用原始量级而非倍率后的数值：难度倍率只该放大痛感，不该把一次普通异象变成致命一击。 */
if(d<0&&raw<=0&&Math.abs(hit)>=8&&!(opts&&opts.noBreak)){
S.sanity=0;renderSan();
log('<span class="blood">🧠 理智 '+d+'（'+why+'）——这一次，没有再爬回来。</span>');
ending(1,{reason:'sanity'});return;}
if(d<0&&raw<=1){
S.sanity=1;
if(S.flags.minSan==null||S.flags.minSan>1)S.flags.minSan=1;
renderSan();
if(!crashed){
S.flags.sanityCrash=true;
try{if(typeof G!=='undefined'&&G.Horror&&typeof G.Horror.shakeScreen==='function')G.Horror.shakeScreen();}catch(e){}
log('<span class="blood">🧠 理智 '+d+'（'+why+'）——脑子空了一下。世界安静得可怕。</span>');
}else log('<span class="blood">🧠 理智 '+d+'（'+why+'）——还是没能撑住。</span>');
return;}
S.sanity=Math.max(1,Math.min(100,raw));
if(S.flags.minSan==null||S.flags.minSan>S.sanity)S.flags.minSan=S.sanity;
renderSan();
if(d<0)log('🧠理智 '+d+'（'+why+'）');
else log('💚理智 +'+d+'（'+why+'）'+(S.sanity===before?'（已满）':''));
if(crashed&&d>0&&S.sanity>=12){S.flags.sanityCrash=false;log('<span class="text-green-300">💚 你把散架的脑子重新拼了回来。</span>');}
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
const ST=(typeof sanT==='function')?sanT():{red:50,garble:50,shock:30}; // 分档阈值：见 js/state.js 的 SAN_T
/* 理智条配色随难度分档（此前写死 60/30，等于简单难度和噩梦难度一样早变红）：
 * 绿 = 还清醒（未触发任何低理智演出，阈值 garble）
 * 黄 = 开始出现心跳/故障字/深夜脚步（阈值 garble）
 * 红 = 画面抖动、故障字、突发惊吓已经上场（阈值 shock）
 * easy 35/25、normal 54/44、hard 62/52、nightmare 70/60 —— 数字越大 = 越晚变红 = 越安静。 */
if(b){b.style.width=S.sanity+'%';b.className='h-full '+(S.sanity>ST.garble?'bg-green-500':S.sanity>ST.shock?'bg-yellow-500':'bg-red-600');}
if(v){v.style.opacity=S.sanity<ST.red?((ST.red-S.sanity)/ST.red*0.9+0.1):0;v.className='pointer-events-none absolute inset-0 z-10 transition '+(S.sanity<ST.red?'vignette-red':'');}
document.body.classList.toggle('shake',S.sanity<ST.shock&&S.sanity>0);
if(sc)sc.classList.toggle('glitch',S.sanity<ST.shock);}
Object.assign(G,{modSan,renderSan});
