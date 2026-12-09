/* ============ PLAYER ============
 * 玩家档案：每位玩家拥有独立 ID，存档 / 检查点 / 结局图鉴全部按 ID 分开存放。
 * 场景一：同一台电脑、同一浏览器多人轮流玩 —— 各自进度互不干扰。
 * 场景二：不同设备 / 不同浏览器访问同一网址 —— 本地存储天然各自分开。
 * 旧版无玩家维度的存档会自动迁移到第一个玩家名下，避免升级后进度“消失”。
 */
window.G=window.G||{};
(function(){
const LIST_KEY='room404_players';
const CUR_KEY='room404_current_player';
const BASE_KEYS=['save','checkpoint','endings'];
function lsGet(k){try{return window.localStorage?window.localStorage.getItem(k):null;}catch(e){return null;}}
function lsSet(k,v){try{if(window.localStorage)window.localStorage.setItem(k,v);}catch(e){}}
function lsDel(k){try{if(window.localStorage)window.localStorage.removeItem(k);}catch(e){}}
function list(){try{const a=JSON.parse(lsGet(LIST_KEY)||'[]');return Array.isArray(a)?a.filter(p=>p&&p.id):[];}catch(e){return [];}}
function put(a){lsSet(LIST_KEY,JSON.stringify(a));}
function rid(){return 'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function current(){const id=lsGet(CUR_KEY);const a=list();for(let i=0;i<a.length;i++)if(a[i].id===id)return a[i];return null;}
/* 旧存档迁移：把无玩家维度的 save/checkpoint/endings 归到当前玩家名下 */
function migrateLegacy(){
const c=current();if(!c)return;
for(let i=0;i<BASE_KEYS.length;i++){
const b=BASE_KEYS[i],old=lsGet('room404_'+b);
if(old&&!lsGet('room404_'+b+'_'+c.id))lsSet('room404_'+b+'_'+c.id,old);
lsDel('room404_'+b);
}
}
/* 该玩家名下是否已有任何数据（存档/检查点/结局图鉴） */
function hasData(id){for(let i=0;i<BASE_KEYS.length;i++)if(lsGet('room404_'+BASE_KEYS[i]+'_'+id))return true;return false;}
/* 自动生成的占位档案：名字形如“玩家N”且没有任何数据 */
function isAuto(p){return !!p&&(p.auto===true||(!p.auto&&/^玩家\d+$/.test(p.name)));}
function create(name){
const nm=String(name||'').trim();
/* 新建具名玩家时清掉没有数据的占位档案，避免下拉里出现空的“玩家1” */
if(nm){const cur=current();if(cur&&isAuto(cur)&&!hasData(cur.id))remove(cur.id);}
const a=list();
const p={id:rid(),name:nm.slice(0,12)||('玩家'+(a.length+1)),created:Date.now(),auto:!nm};
a.push(p);put(a);lsSet(CUR_KEY,p.id);migrateLegacy();return p;
}
function ensure(){let c=current();if(!c)c=create('');else migrateLegacy();return c;}
function select(id){const a=list();for(let i=0;i<a.length;i++)if(a[i].id===id){lsSet(CUR_KEY,id);migrateLegacy();return true;}return false;}
/* 改名：只改昵称，存档 / 检查点 / 图鉴都跟着同一个 id，进度不受影响。 */
function rename(id,name){
const nm=String(name||'').trim().slice(0,12);
if(!nm)return null;
const a=list();
const p=a.find(function(x){return x.id===id;});
if(!p)return null;
p.name=nm;p.auto=false;put(a);return p;}
function remove(id){
put(list().filter(p=>p.id!==id));
for(let i=0;i<BASE_KEYS.length;i++)lsDel('room404_'+BASE_KEYS[i]+'_'+id);
if(!current()){const a=list();if(a.length)lsSet(CUR_KEY,a[0].id);}
}
function key(base){const c=ensure();return 'room404_'+base+'_'+(c?c.id:'default');}
G.Player={list:list,current:current,ensure:ensure,create:create,select:select,remove:remove,rename:rename,key:key,
id:function(){return ensure().id;}};
})();
