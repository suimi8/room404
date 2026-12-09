/* ============ LEADERBOARD ============
 * 排行榜：首页展示「每个结局的通关时长」榜单，每条记录带玩家昵称。
 * 数据流：
 *   结算时 → 把 {昵称, 结局, 用时, 难度} 提交到后端（Vercel Serverless Function + Blob），
 *            同时在本机 localStorage 留一份；
 *   首页   → 拉取榜单并与本机记录合并去重，按结局分组展示各结局最快的若干条。
 * 降级策略：后端不可达时回落到本机记录并标「离线榜单」，不影响游戏本体运行。
 * 昵称   ：取自首页已有的「玩家档案」面板（G.Player）；没有自定义昵称时记为「匿名租客」。
 */
window.G=window.G||{};
(function(){
const API='https://room404-api.vercel.app/api/lb';
const LS_KEY='room404_lb_local';
const DIFF_NAMES={easy:'轻松',normal:'普通',hard:'困难',nightmare:'噩梦'};
const TOPN=10;
/* 防污染门槛：一局真实通关至少跨过第 2 夜、耗时 ≥ 60 秒。
 * 秒退 / 探针直调 ending() 的假成绩不写本机记录、也不提交后端。 */
const MIN_MS=60000, MIN_DAY=2;
/* 昵称黑名单：与后端 api/lb.js 同一套规则，挡住探针/调试脚本留下的假成绩 */
const NAME_DENY=/探针|probe|调试/i;

function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
function esc(s){
var E=String.fromCharCode(38),m={};
m[E]='amp;';m['<']='lt;';m['>']='gt;';m[String.fromCharCode(34)]='quot;';m[String.fromCharCode(39)]='#39;';
return String(s==null?'':s).replace(/[&<>"']/g,function(c){return E+m[c];});
}
function fmtMs(ms){
  if(!isFinite(ms)||ms<=0)return '—';
  const s=Math.round(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),ss=s%60;
  if(h>0)return h+':'+String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0');
  return m+':'+String(ss).padStart(2,'0');
}
function playerName(){try{const p=(window.G&&G.Player&&G.Player.current)?G.Player.current():null;return p&&p.name?p.name:'';}catch(e){return '';}}
function isAutoName(n){return !n||/^玩家\d+$/.test(n);}
function localRecs(){try{const a=JSON.parse(lsGet(LS_KEY)||'[]');return Array.isArray(a)?a.filter(function(r){return r&&r.ending&&r.ms&&r.ms>=MIN_MS&&!NAME_DENY.test(r.name||'');}):[];}catch(e){return [];}}
function pushLocal(r){const a=localRecs();a.push(r);try{lsSet(LS_KEY,JSON.stringify(a.slice(-500)));}catch(e){}}

let cache=null,cacheAt=0,offline=false;

/* 合并服务端与本机记录，按 name|ending|ms|at 去重 */
function merge(){
  const all=(cache||[]).concat(localRecs());
  const seen={},out=[];
  for(let i=0;i<all.length;i++){
    const r=all[i];if(!r||!r.ending||!r.ms)continue;
    if(r.ms<MIN_MS)continue;                 // 秒退/探针假成绩（后端已清，本机残留也挡掉）
    if(NAME_DENY.test(r.name||''))continue;      // 探针/调试昵称：不是真人成绩
    const k=r.name+'|'+r.ending+'|'+r.ms; // 不含 at：本机记录与服务端记录的 at 不同，会被误判成两条
    if(seen[k])continue;seen[k]=1;out.push(r);
  }
  return out;
}

async function load(force){
  if(cache&&!force&&Date.now()-cacheAt<30000)return cache;
  try{
    const r=await fetch(API+'?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw 0;
    const j=await r.json();
    if(j&&Array.isArray(j.records)){cache=j.records;cacheAt=Date.now();offline=false;}
    return cache||[];
  }catch(e){offline=true;return cache||[];}
}

async function submit(rec){
  try{
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec)});
    if(!r.ok)throw 0;
    const j=await r.json();
    if(j&&Array.isArray(j.records)){cache=j.records;cacheAt=Date.now();offline=false;}
    return true;
  }catch(e){offline=true;return false;}
}

/* 结算钩子：由 flow.js 在结局落定后调用 */
function onEnding(n,opts){
  opts=opts||{};
  if(opts.debug)return;
  try{
    const p=playerName();
    const nm=isAutoName(p)?'匿名租客':p;
    const st=(window.S&&window.S.startedAt)?window.S.startedAt:0;
    if(!st)return;                    // 老存档没有起始时间 → 不上榜
    const ms=Math.max(1000,Date.now()-st);
    if(ms<MIN_MS)return;                      // 用时过短 → 不是通关
    const day=(window.S&&window.S.day)||0;
    if(day<MIN_DAY)return;                    // 没跨过第 2 夜 → 不是通关
    const rec={name:nm,ending:n,ms:ms,diff:(window.S&&window.S.diff)||'normal',at:Date.now()};
    pushLocal(rec);
    submit(rec);
  }catch(e){console.error('leaderboard onEnding failed',e);}
}

function noteText(total){
  const when=new Date();
  const hh=String(when.getHours()).padStart(2,'0'),mm=String(when.getMinutes()).padStart(2,'0');
  const me=playerName();
  const tip=isAutoName(me)?'（当前是默认昵称「'+(me||'玩家')+'」，在上方「玩家档案」新建昵称后开局，榜单才会显示你的名字）':('（榜单记的是昵称「'+me+'」）');
  return (offline?'离线榜单（后端暂不可达，显示本机记录）':'共 '+total+' 条记录 · '+hh+':'+mm+' 更新')+' '+tip;
}

function paint(el){
  if(!el)return;
  const all=merge();
  const byEnd={};
  for(let i=0;i<all.length;i++){const r=all[i];if(!byEnd[r.ending])byEnd[r.ending]=[];byEnd[r.ending].push(r);}
  for(const k in byEnd)byEnd[k].sort(function(a,b){return a.ms-b.ms;});
  const N=(window.G&&G.ENDING_NAMES)||{};
  const me=playerName();
  let h='';
  for(let i=1;i<=12;i++){
    const list=byEnd[i]||[];
    h+='<div class="border-t border-neutral-800/70 py-1 first:border-t-0">';
    h+='<div class="flex items-center gap-2 text-[11px] tracking-wider">'
      +'<span class="text-neutral-600">'+String(i).padStart(2,'0')+'</span>'
      +'<span class="text-neutral-300 font-bold">'+(esc(N[i]||('结局'+i)))+'</span>'
      +'<span class="text-neutral-600 ml-auto">'+(list.length?list.length+' 条':'—')+'</span></div>';
    if(!list.length){
      h+='<div class="text-[11px] text-neutral-700 pl-5 mt-0.5">还没有人走到这里</div>';
    }else{
      h+='<div class="mt-0.5">';
      for(let j=0;j<Math.min(TOPN,list.length);j++){
        const r=list[j];
        const mine=me&&r.name===me;
        h+='<div class="flex items-center gap-2 text-[11px] py-0.5 pl-5 '+(mine?'text-red-300':'text-neutral-400')+'">'
          +'<span class="text-neutral-600 w-3">'+(j+1)+'</span>'
          +'<span class="'+(mine?'font-bold text-red-300':'text-neutral-300')+' truncate max-w-[7rem]">'+esc(r.name)+'</span>'
          +'<span class="ml-auto font-mono '+(mine?'text-red-300':'text-neutral-200')+'">'+fmtMs(r.ms)+'</span>'
          +'<span class="text-neutral-600 w-8 text-right">'+esc(DIFF_NAMES[r.diff]||r.diff||'')+'</span></div>';
      }
      if(list.length>TOPN)h+='<div class="text-[11px] text-neutral-700 pl-8">还有 '+(list.length-TOPN)+' 条记录</div>';
      h+='</div>';
    }
    h+='</div>';
  }
  el.innerHTML=h;
  const note=document.getElementById('lbNote');
  if(note)note.textContent=noteText(all.length);
}

function init(){
  const btn=document.getElementById('lbRefresh');
  const box=document.getElementById('lbList');
  if(btn)btn.addEventListener('click',function(){btn.textContent='载入中…';load(true).then(function(){paint(box);btn.textContent='刷新';});});
  if(!box)return;
  load().then(function(){paint(box);});
}

G.Leaderboard={load:load,submit:submit,onEnding:onEnding,paint:paint,init:init,fmtMs:fmtMs,playerName:playerName};
if(document.readyState!=='loading')setTimeout(init,0);else document.addEventListener('DOMContentLoaded',init);
})();
