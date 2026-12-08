/* ============ RULES / CONTRACT ============
 * 职责：按天数生成入住守则 rulesFor/rulesForDay、渲染守则页 renderContract、紫光自动收集线索 checkUVAutoCollect，
 *       以及规则机制：每晚被悄悄改动（RULES_CHANGES）、被改规则的陷阱判断 ruleTrap、守则页查看记录 rulesSeen_D{day}。
 * 文案与改动表来自 data.js（RULES_BASE / RULES_CHANGES / UV_CLUES / NPC_CLAIMS）。
 *
 * flag 约定（只做标记，不影响 flow.js 结算）：
 *   rulesSeen_D{day}      玩家在第 day 天打开过守则页（renderContract 内、面板可见时设置）
 *   obeyedFakeRule        玩家照做了被篡改的假规则（由 explore/scenes 触发点调用 G.markObeyedRule(id) 设置）
 *   obeyedRule_{id}       同上，细分到具体规则 id
 *   caughtRuleChange      发现并指出篡改（由 explore.js 的紫光照合同分支设置，依赖 rulesWereSeen()）
 */
/* 截至第 d 天（含）生效的改动：{规则下标: 改动条目}，同一下标取最新一条 */
function ruleChangesAt(d){
const m={};
(RULES_CHANGES||[]).forEach(c=>{if(c.day<=d)m[c.idx]=c;});
return m;}
function rulesForDay(d){
const base=RULES_BASE.slice(),m=ruleChangesAt(d);
Object.keys(m).forEach(k=>{base[k]=m[k].text;});
return base;}
function rulesFor(){return rulesForDay(S.day);}

/* 玩家是否在 Day2 起（含当天）打开过守则页；供 explore.js 判定 caughtRuleChange */
function rulesWereSeen(){
if(typeof S==='undefined'||!S||!S.flags)return false;
for(let d=2;d<=S.day;d++){if(S.flags['rulesSeen_D'+d]||S.flags['deskSeen_D'+d])return true;}
return false;}
/* 仅在守则面板实际可见时记录；advance/addClue 等后台刷新不算“打开过” */
function markRulesSeen(){
const pane=document.getElementById('contractPane');
if(!pane||pane.classList.contains('hidden'))return;
S.flags['rulesSeen_D'+S.day]=true;}

/* ---- 被改规则的陷阱判断 ---- */
function ruleTrapEntry(id){return (RULES_CHANGES||[]).find(c=>c.id===id)||null;}
/* 该规则被篡改后，照做是否会带来后果（纯数据判断，不看天数） */
function ruleTrap(id){const c=ruleTrapEntry(id);return !!(c&&c.trap);}
/* 该篡改规则在当前天数是否已生效 */
function ruleActive(id){const c=ruleTrapEntry(id);return !!(c&&typeof S!=='undefined'&&S&&S.day>=c.day);}
function ruleTrapIds(){return (RULES_CHANGES||[]).filter(c=>c.trap).map(c=>c.id);}
/* 触发点调用：玩家照做了某条假规则。仅当该规则是陷阱且已生效才记账，返回是否记账 */
function markObeyedRule(id){
if(typeof S==='undefined'||!S||!S.flags)return false;
if(!ruleTrap(id)||!ruleActive(id))return false;
S.flags.obeyedFakeRule=true;
S.flags['obeyedRule_'+id]=true;
return true;}

/* ---- NPC 说法与线索对照：返回当前已被已持有线索戳穿的说法 ---- */
function npcClaimsRefuted(npcId){
const list=(NPC_CLAIMS&&NPC_CLAIMS[npcId])||[];
return list.filter(c=>c.refutedBy&&S&&S.clues.includes(c.refutedBy));}

/* ---- 守则页底部：昨夜抄录。仅当玩家前一天打开过守则页才显示前一天版本，不做任何差异标注 ---- */
function renderRuleArchive(anchor){
let ar=document.getElementById('ruleArchive');
const show=S.day>=2&&!!S.flags['rulesSeen_D'+(S.day-1)];
if(!show){if(ar)ar.style.display='none';return;}
if(!ar){
ar=document.createElement('details');ar.id='ruleArchive';ar.className='mt-3 text-xs';ar.style.opacity='.85';
anchor.parentNode.appendChild(ar);}
ar.style.display='';
const key='D'+(S.day-1);
if(ar.dataset.ver===key)return; // 同一版本不重建，保留折叠/展开状态
ar.dataset.ver=key;ar.innerHTML='';
const sm=document.createElement('summary');sm.textContent='昨夜抄录（你手机里拍的）';sm.style.cursor='pointer';ar.appendChild(sm);
rulesForDay(S.day-1).forEach(r=>{const p=document.createElement('div');p.className='mt-1';p.textContent=r;ar.appendChild(p);});
}

function renderContract(){
const ol=document.getElementById('ruleList');ol.innerHTML='';
markRulesSeen();
const cur=ruleChangesAt(S.day);
rulesFor().forEach((r,i)=>{const li=document.createElement('li');li.textContent=r;if(cur[i]){li.style.color='#b91c1c';li.style.fontWeight='bold';}ol.appendChild(li);});
document.getElementById('contractVer').textContent='v'+S.day+'.0'+(S.day>=2?' · 篡改中…':'');
const box=document.getElementById('uvContractClues');
const all=UV_CLUES;
let html='';
Object.keys(all).forEach(id=>{if(S.clues.includes(id))html+='<div class="uv-hidden">🔦 '+all[id]+'</div>';});
if(html)html+='<div class="text-xs mt-2" style="color:inherit;opacity:.7">已显影紫光线索：'+S.clues.length+'/5（需UV开启状态可见）</div>';
else html='<div class="text-xs mt-1" style="opacity:.7">纸面干净——直到你用紫光照它。（先拿紫光笔，再点“紫光灯照射合同”）</div>';
box.innerHTML=html;
renderRuleArchive(box);
}
function checkUVAutoCollect(){
if(!S)return;
// c4铁盒、c5猫眼识破：条件满足即入账，不依赖UV开关
if(S.boxOpened&&!S.clues.includes('c4'))addClue('c4','铁盒真相');
if(S.examined.door_uv&&!S.clues.includes('c5'))addClue('c5','黎明前发证据');
// c1/c2/c3：需持有紫光笔且UV开启，且已是第2天起（显影时间）
if(!S.uvOn||!has('紫光验钞笔')||S.day<2)return;
if(S.examined.desk_uv&&!S.clues.includes('c1'))addClue('c1','合同第3条是假的');
if(S.examined.mirror_uv&&!S.clues.includes('c2'))addClue('c2','44是楼19是忌');
if(S.examined.wall_uv&&!S.clues.includes('c3'))addClue('c3','替死鬼契约');
}
Object.assign(G,{rulesFor,rulesForDay,ruleChangesAt,renderContract,checkUVAutoCollect,rulesWereSeen,ruleTrap,ruleActive,ruleTrapIds,markObeyedRule,npcClaimsRefuted});
