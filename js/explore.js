/* ============ EXPLORE ============
 * 职责：左栏探索——行动点 needAP、顶栏/道具栏/黑暗遮罩渲染（renderTop/renderInv/updateOverlay）、
 * 手电筒跟随 moveLight、各热点探索逻辑 explore、猫眼 openPeephole/renderPeep、反锁抗门 resistDoor。
 * 事件绑定（mousemove/touchmove/热点点击）统一放在 main.js。
 */
const DOOR_BTN='<button onclick="resistDoor()" class="mt-2 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 rounded font-bold">🚪 应对门外的声音</button>';
// Day4 03:00 终极抉择尚未解决（未通过应对流程稳住）
function doorPending(){return S.day===4&&PHASES[S.phaseIdx]===3&&!S.fakeDoorResisted;}
// 在当前场景文字末尾补上应对入口（具体判定在 doorConfront），保证该时段内任何操作后都能找到它
function appendDoorChoice(){
try{
if(typeof S==='undefined'||!S||S.over||!doorPending())return;
const el=document.getElementById('sceneText');
if(!el)return;
if(el.querySelector('button[onclick*="resistDoor"]'))return;
el.insertAdjacentHTML('beforeend','<div class="mt-2">'+DOOR_BTN+'</div>');
}catch(e){console.error('appendDoorChoice failed',e);}}
// 往场景区末尾追加HTML（不重解析已有内容）
function sceneAppend(html){const el=document.getElementById('sceneText');if(el)el.insertAdjacentHTML('beforeend',html);}
// rulesWereSeen 统一定义在 rules.js（含 deskSeen_D 兜底）
// 猫眼：按被篡改的第3条“03:00请开门”行事（Day2~3），识破后不再触发惩罚；先走游戏内二次确认
function obeyFakeDoorRule(){
if(S.over)return;clickS();
if(!(S.day>=2&&S.day<=3&&PHASES[S.phaseIdx]===3))return;
if(typeof gameConfirm==='function'){gameConfirm('须知第3条说：凌晨三点听见敲门，请立即开门。<br>你要照做吗？',doObeyFakeDoor,{yes:'照做，开门',no:'再想想'});}else doObeyFakeDoor();}
function doObeyFakeDoor(){
if(S.over)return;
if(!(S.day>=2&&S.day<=3&&PHASES[S.phaseIdx]===3))return;
document.getElementById('peepholeModal').classList.add('hidden');
if(S.flags.caughtRuleChange){scene('🚪 你想起紫光下的字，把手从门锁上收了回来。须知上的这一条，你不再当真。');log('🔍 你没有照第3条行事。');return;}
if(S.flags.obeyedFakeRule){scene('🚪 你又把门拉开一道缝。走廊里没有人，只有地上一排湿印，朝你的鞋边延伸。');modSan(-3,'再次照做假规则');if(!S.over)renderTop();return;}
S.flags.obeyedFakeRule=true;
try{if(typeof markObeyedRule==='function')markObeyedRule('r3_door');}catch(e){console.error('markObeyedRule failed',e);}
scene('🚪 你按须知第3条，把门拉开一道缝。走廊里没有人，声控灯亮着，地上有一排湿印，一直延伸到你的鞋边。你关上门，发现门内侧的把手是湿的。');
modSan(-4,'照做假规则·开门');log('你按须知上写的，开了门。'+(dbgOn()?'（调试：这条规则是被篡改的假规则）':''));try{if(G.voice)setTimeout(function(){G.voice('door_04',0.85);},900);}catch(e){}
if(!S.over)renderTop();}
// 已完成的一次性探索：重复点击只给提示，不扣AP/理智。返回提示文字，或 null 表示正常探索
function repeatHint(where){
const D=S.day,uv=S.uvOn&&has('紫光验钞笔');
const pend=notePending(where); // 该热点还有没收走的档案时，不能用“已看过”的提示把探索挡掉
if(uv&&D>=2&&!pend){
if(where==='desk'&&S.examined.desk_uv)return '🔦 守则上的荧光血字你已经抄下来了，再看也不会有新东西。';
if(where==='mirror'&&S.examined.mirror_uv)return '🪞 镜子背面的刻痕你已经看清了，不必再盯着它。';
if(where==='wall'&&S.examined.wall_uv)return '🧱 墙上的荧光契约你已经读过了，线索已记录。';}
if(!pend){
if(where==='bed'&&uv&&!penAvailable()&&S.examined.bed_uv)return '🛏️ 床单上的荧光指印你已经看过了，它们仍指向衣柜。';
if(where==='mirror'&&!uv&&S.flags['mirv_'+D])return '🪞 镜子里的东西你今天已经看过了。再盯下去只会让它看清你。';
if(where==='door'&&D<=3&&S.flags['peep_'+D]&&!S.flags.neighborPending&&!neighborAvailable())return '👁 猫眼你今天已经看过了，走廊还是那个样子。别再看了。';}
if(where==='wardrobe'&&!S.boxOpened&&D>=3&&S.flags['wd_'+D])return '🚪 衣柜深处那只生锈铁盒还在。<br><button onclick="openLock()" class="mt-2 px-3 py-1.5 bg-green-800 rounded">🔓 尝试开锁</button>';
return null;}
// 该热点还有没收走的档案（天数已到）时，不能用“已看过”的提示把探索挡掉，否则那份档案永远拿不到
function notePending(where){
try{var C=CT();if(!C||!C.notes||!Array.isArray(S.flags.notes))return false;
var list=C.notes.filter(function(x){return x.where===where&&S.day>=x.minDay;});
for(var i=0;i<list.length;i++)if(!S.flags.notes.includes(list[i].id))return true;
return false;}catch(e){console.error('notePending failed',e);return false;}}
// 门这份档案（D3 起）还没收走时，不允许用“猫眼今天看过了”把探索挡掉，否则它永远拿不到
function doorNotePending(){try{var C=CT();if(!C||!C.notes||!Array.isArray(S.flags.notes))return false;var n=C.notes.find(function(x){return x.where==='door';});return !!(n&&S.day>=n.minDay&&!S.flags.notes.includes(n.id));}catch(e){console.error('doorNotePending failed',e);return false;}}
// 紫光笔是否仍可在床底拿到：Day1 00:00 首次出现；错过后Day2起被塞回床板缝
function penAvailable(){return !has('紫光验钞笔')&&((S.day===1&&PHASES[S.phaseIdx]===0)||S.day>=2);}
// 场景被覆盖后，重新补回仍未解决的一次性交互（终极抉择按钮、邻居隔门选项），不额外扣资源
function neighborAvailable(){const C=CT();return !!(C&&C.neighbor&&C.neighbor.options&&S.day>=3&&PHASES[S.phaseIdx]!==3&&!S.flags.neighborDone);}
function appendNeighborChoice(){
try{
if(S.over||!S.flags.neighborPending||S.flags.neighborDone)return;
const C=CT();if(!C||!C.neighbor||!C.neighbor.options)return;
const el=document.getElementById('sceneText');if(!el)return;
if(el.querySelector('button[onclick^="neighborPick"]'))return;
const btns=C.neighbor.options.map((o,i)=>'<button onclick="neighborPick('+i+')" class="block w-full text-left mt-1 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded text-xs">➤ '+o.t+'</button>').join('');
el.insertAdjacentHTML('beforeend','<div class="mt-2 text-xs text-neutral-400">🚪 门外的人还在等你回应：</div><div class="mt-1">'+btns+'</div>');
}catch(e){console.error('appendNeighborChoice failed',e);}}
function appendPending(){appendDoorChoice();appendNeighborChoice();}
/* ---- 假规则触发点：r1_unlock（门）、r5_talk（门）、r4_count（空调） ---- */
const TRAPS={
r1_unlock:{label:'照须知第1条，不反锁，让门保持开着',ask:'须知第1条说：21:00后请保持门锁开启，夜间巡查员需要随时进出。<br>你要照做吗？',san:-4,
ok:'🚪 你把锁舌退回去，留了一道能被推开的门。夜里有人来过——你没醒，但门把手上多了一层潮气，地上的拖鞋被摆成了朝外。',
seen:'🚪 你盯着门锁看了一会儿，没有动它。紫光下那几行字还在你脑子里。'},
r4_count:{label:'照须知第4条，床头放一盆清水，数滴数',ask:'须知第4条说：在床头放一盆清水接住滴水，并记下每晚的滴数。<br>你要照做吗？',san:-3,
ok:'🥣 你端来一盆水放在床头，开始数。数到第十九滴，水面上映出的不是天花板，而是一张倒着的脸。你把盆推远，却发现笔记本上已经多了一行你没写过的数字。',
seen:'🥣 你没有去接水。数滴水的人，是被数的那一个。'},
r5_talk:{label:'照须知第5条，开门和对门邻居彻夜长谈',ask:'须知第5条说：凌晨可开门与对门邻居彻夜长谈，分享你的房间。<br>你要照做吗？',san:-5,
ok:'🚪 你拉开门，对门的人坐在你的门槛上，像等了很久。你们聊到天亮，聊的全是你的房间：哪面墙薄，哪块地板会响，你睡在哪一侧。他记得很认真。',
seen:'🚪 你没有开门。隔着门板，有人轻轻“嗯”了一声，像是记下了什么。'}};
function trapActive(id){try{return typeof ruleActive==='function'&&ruleActive(id);}catch(e){console.error('trapActive failed',e);return false;}}
function trapButtons(where){
try{
if(S.over)return;const D=S.day,T=PHASES[S.phaseIdx];let ids=[];
if(where==='door'){if(D>=3&&(T===21||T===0))ids.push('r1_unlock');if(D>=4&&T===0)ids.push('r5_talk');}
if(where==='ac'&&D>=3)ids.push('r4_count');
ids=ids.filter(id=>trapActive(id)&&!S.flags['trapDone_'+id]);
if(!ids.length)return;
sceneAppend('<div class="mt-2">'+ids.map(id=>'<button onclick="obeyTrap(\''+id+'\')" class="block w-full text-left mt-1 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded text-xs">➤ '+TRAPS[id].label+'</button>').join('')+'</div>');
}catch(e){console.error('trapButtons failed',e);}}
function obeyTrap(id){
if(S.over||!TRAPS[id]||S.flags['trapDone_'+id]||!trapActive(id))return;clickS();
if(typeof gameConfirm==='function')gameConfirm(TRAPS[id].ask,()=>doObeyTrap(id),{yes:'照做',no:'再想想'});else doObeyTrap(id);}
function doObeyTrap(id){
if(S.over||S.flags['trapDone_'+id])return;const t=TRAPS[id];
S.flags['trapDone_'+id]=true;
if(S.flags.caughtRuleChange){scene(t.seen);log('🔍 你没有照须知行事。');return;}
try{if(typeof markObeyedRule==='function')markObeyedRule(id);}catch(e){console.error('markObeyedRule failed',e);}
scene(t.ok);modSan(t.san,'照做假规则');log('你照须知上写的做了。'+(dbgOn()?'（调试：这条规则是被篡改的假规则）':''));try{if(G.voice)setTimeout(function(){G.voice('door_04',0.85);},900);}catch(e){}
if(!S.over){renderTop();save(true);}}
function needAP(){if(S.ap<=0){scene('😮‍💨 你太累了（AP耗尽），请点【流转时间】。');appendPending();return false;}S.ap--;if((S.apPenalty||0)>0){S.ap=Math.max(0,S.ap-1);S.apPenalty=0;try{log('🕯️ 刚才那阵异响耗掉了你的力气，多费了一点精神。');}catch(e){console.error(e);}}renderTop();return true;}
function renderTop(){
document.getElementById('stDay').textContent='第'+S.day+'天 / 共5天';
document.getElementById('stTime').textContent=fmtT();
document.getElementById('phoneClock').textContent=fmtT();
document.getElementById('stAP').textContent=S.ap;
renderSan();renderInv();renderClueCnt();
document.getElementById('btnUV').classList.toggle('hidden',!has('紫光验钞笔'));
document.getElementById('btnUV').textContent='🔦 切换紫光灯 (UV): '+(S.uvOn?'开':'关');
document.getElementById('modeTag').textContent=(PHASES[S.phaseIdx]===0||PHASES[S.phaseIdx]===3)?'· 🌑深夜手电筒生效中':'· 白天';
document.body.classList.toggle('uv-on',S.uvOn&&has('紫光验钞笔'));
const show=(id,on)=>document.getElementById(id).classList.toggle('hidden',!on);
show('alert-bed',penAvailable());
show('alert-ac',PHASES[S.phaseIdx]===3);
show('alert-wardrobe',S.day>=3&&!S.boxOpened);
show('alert-mirror',S.day>=2&&!S.examined.mirror_uv);
show('alert-door',S.day>=4&&PHASES[S.phaseIdx]===3);
show('alert-wall',S.day>=2&&has('紫光验钞笔')&&!S.examined.wall_uv);
show('alert-desk',S.day>=2&&!S.examined.desk_uv&&has('紫光验钞笔'));
document.getElementById('rip-door').classList.toggle('hidden',!(S.day>=4&&PHASES[S.phaseIdx]===3));
document.getElementById('rip-wardrobe').classList.toggle('hidden',S.day!==3);
updateOverlay();}
function renderInv(){const b=document.getElementById('invBar');b.innerHTML=S.inv.map(i=>'<span class="px-1.5 py-0.5 bg-purple-900/60 border border-purple-700 rounded">'+i+'</span>').join('')||'<span class="text-neutral-600">空</span>';}
function updateOverlay(){const o=document.getElementById('darkOverlay');const night=(PHASES[S.phaseIdx]===0||PHASES[S.phaseIdx]===3);if(!night){o.className='off';return;}o.className='';o.classList.toggle('uv',S.uvOn);}
function moveLight(e){const r=document.getElementById('exploreWrap').getBoundingClientRect();const p=(e.touches&&e.touches[0])||e;const x=p.clientX-r.left,y=p.clientY-r.top;if(x<0||y<0||x>r.width||y>r.height)return;const o=document.getElementById('darkOverlay');o.style.setProperty('--mx',(x/r.width*100)+'%');o.style.setProperty('--my',(y/r.height*100)+'%');}

function explore(where){
if(S.over)return;clickS();
const rh=repeatHint(where);
if(rh){scene(rh);appendPending();return;}
if(!needAP())return;
try{if(G.SceneImg)G.SceneImg.show(where);}catch(e){}
const D=S.day,T=PHASES[S.phaseIdx],uv=S.uvOn&&has('紫光验钞笔');
if(where==='bed'){
if(penAvailable()){
addItem('紫光验钞笔');
if(D===1)scene('🛏️ <b>床底</b>：指尖摸到冰凉的笔状物——【紫光验钞笔】！前任用胶带把它粘在床板下。<br><span class="text-purple-300">右上已出现 <b>[切换紫光灯 (UV)]</b>。去【书桌/守则】或【浴室镜】【墙壁】开紫光照射试试。</span>');
else scene('🛏️ <b>床板缝</b>：你整理床铺时，指尖碰到一截崭新的胶带——【紫光验钞笔】被人重新粘在了床板下。是房东，还是隔壁那位邻居趁你不在悄悄塞回来的？<br><span class="text-purple-300">右上已出现 <b>[切换紫光灯 (UV)]</b>。开紫光去照【书桌/守则】【浴室镜】【墙壁】。</span>');
modSan(-2,'床底灰尘与头发');}
else if(uv){S.examined.bed_uv=true;scene('🔦 紫光扫过床单：大片荧光指印全部指向衣柜，隐约写着“<span class="blood">别让他穿你的鞋</span>”。');modSan(-3,'荧光指印');}
else scene('🛏️ 床铺潮湿，枕头下有张纸条：“第1夜别照镜子，第2夜别信合同，第4夜别开门。”');}
if(where==='desk'){
if(uv){
if(D>=2){
S.examined.desk_uv=true;checkUVAutoCollect();
scene('🔦 紫光照射《租客守则》：纸面浮现血色荧光字——<br><span class="blood">“合同第3条是假的！千万别在3点开门！真正的房间号不是404，看镜子背面！”</span><br>墨迹还在往下滴。你后背发凉。<br><span class="text-purple-300">✔ 紫光线索已记录（共'+S.clues.length+'/5）</span>');
if(!S.flags.caughtRuleChange&&rulesWereSeen()){
S.flags.caughtRuleChange=true;
sceneAppend('<div class="mt-2 pt-2 border-t border-neutral-800">你把紫光下的字和刚才白纸上的第3条对了一遍，两处正好相反。须知是被人改过的，这一点现在有了凭据。心里反而稳了一点。</div>');
modSan(3,'识破须知被篡改');log('🔍 你确认了须知被篡改。之后遇到那条假规则，不必再照做。');}}
else scene('🔦 紫光扫过守则，只有几道旧擦痕——血字似乎要到<span class="text-purple-300">第2夜</span>（合同被篡改后）才会显影。');
modSan(-3,'血字');}
else{S.examined.desk=true;if(D>=2)S.flags['deskSeen_D'+D]=true;scene('📜 书桌上摊着《入住须知》v'+D+'.0。'+(D>=2?'<span class="blood">第3条不知何时变成了“3点请开门查水表”——你记得第1天明明是“绝不开门”！</span>':'字迹工整，暂时正常。')+'<br>纸页边缘有一道不自然的反光，像是墨迹底下还压着别的东西。');}}
if(where==='mirror'){
if(uv){
if(D>=2){S.examined.mirror_uv=true;checkUVAutoCollect();scene('🪞 紫光照进镜子裂缝背面——刻痕在荧光下灼灼发光：<span class="blood" style="font-size:22px">44</span><br>旁边小字：“本栋被封印的真实楼层 <b>4层4号死胡同</b>”。<br>✔ 前两位密码 <b>44</b> 已获得！后两位……也许藏在某个人消失的那一天里。');modSan(-4,'镜中倒影慢了半拍');}
else{scene('🪞 紫光扫过镜面，只有水雾和几道旧划痕——裂缝背面还<span class="text-purple-300">看不清</span>。刻痕似乎要到第2夜才会显形。你迅速移开了光。');modSan(-2,'镜面水雾');}}
else if(D===5&&(T===0||T===3)&&S.flags.caughtRuleChange){
S.examined.mirror=true;S.flags['mirv_'+D]=true;
scene('🪞 守则第2条要你盯着镜子回应它。你想起紫光下的字，没有开口。镜中的人嘴唇动了动，没有声音，过了一会儿便不动了。');
modSan(-1,'镜子对视');log('🔍 你没有照第2条回应镜子。');}
else if(D===5&&(T===0||T===3)){
S.examined.mirror=true;S.flags['mirv_'+D]=true;S.flags.obeyedFakeRule=true;
scene('🪞 守则第2条说“盯着镜子回应它”——你照做了。<br>镜中的你一动不动，嘴却先开了口，用你的声音报出一个房号：<span class="blood">“444。”</span>下一秒，你发现自己的嘴也在同步张合……<br><span class="blood">被篡改的守则，听从它就是在把自己交出去。</span><br><span class="text-xs text-neutral-400">镜面上，你的呼吸雾里多出了第二个人的轮廓。</span>');
S.flags.mirrorGaze=(S.flags.mirrorGaze||0)+1;
modSan(-17,'照做篡改守则·回应镜中的“你”');}
else{S.examined.mirror=true;S.flags['mirv_'+D]=true;scene('🪞 镜面布满水雾，裂缝像蜈蚣。镜中的你嘴角似乎先动了一下……你迅速移开视线。'+(D>=2?'<br>裂缝后 ∇ 有刻痕，肉眼看不清——需要紫光。':'')+'<br>盯着看会掉理智。');modSan(-3,'镜子对视');}}
if(where==='wall'){
if(uv){
if(D>=2){S.examined.wall_uv=true;checkUVAutoCollect();scene('🧱 紫光扫过墙壁：整面墙浮现荧光契约——<br><span class="blood">“速租中介×房东吴：每年献祭一名住满5夜者，顶替444死劫。血指印即成交。”</span><br>落款是前三任租客的血指印。');modSan(-5,'献祭契约');}
else{scene('🧱 紫光扫过墙纸：只有一片模糊的暗红，字迹<span class="text-purple-300">还看不清</span>。要等到第2夜，它才会真正显影。');modSan(-2,'墙纸渗红');}}
else scene('🧱 墙纸鼓包，隐约透出暗红，像有字要渗出来。肉眼什么也看不清——也许需要特殊光。');
knockCount();if(!S.over)knockCheck();}
if(where==='ac'){
scene('❄️ 老旧空调'+(T===3?'正 <span class="blood">滴血</span>，滴答声像倒计时。接水盆里浮着一张纸角，写着“19”':'内机结霜，风口悬着水珠')+'。守则第4条说“属正常”——正常个鬼。');
modSan(-2,'空调滴血');
if(T===3&&D>=2)log('🩸 空调血滴拼出 <b>19</b> 的形状？这个数字，你好像在哪里听人提起过。');}
if(where==='wardrobe'){
if(S.boxOpened){scene('🚪 衣柜已空，只剩血手印和一张退租单复印件。黄铜钥匙在你兜里发烫。');}
else if(D>=3){S.flags['wd_'+D]=true;scene('🚪 衣柜深处渗水，衣服后藏着一只 <b>生锈铁盒</b>，4位密码锁。你闻到血腥味。<br><button onclick="openLock()" class="mt-2 px-3 py-1.5 bg-green-800 rounded">🔓 尝试开锁</button>');modSan(-2,'衣柜渗水');}
else scene('🚪 衣柜里挂着前任的外套，口袋有半张车票：<b>7月1×</b>日，日期被血糊住。后半截也许在手机记录里。');}
if(where==='door'){if(signPending()){showSign();}else if(!neighborEvent()){S.flags['peep_'+D]=true;openPeephole();}try{collectNote('door');}catch(e){console.error('collectNote(door) failed',e);}}
else if(where==='hall'||where==='r444'){try{G.Scene&&G.Scene.place(where)}catch(e){console.error('Scene.place failed',e);}}
else{try{lookExtra(where);collectNote(where);}catch(e){console.error('lookExtra/collectNote failed',e);}}
if(uv&&!S.over&&Math.random()<0.5)modSan(-1,'紫光灼眼');
renderTop();
if(where!=='door')appendPending();
if(where==='door'||where==='ac')trapButtons(where);
try{G.Horror&&G.Horror.onExplore(where)}catch(e){console.error('Horror.onExplore failed',e);}
}

/* ============ PEEPHOLE ============ */
function openPeephole(){clickS();document.getElementById('peepholeModal').classList.remove('hidden');renderPeep();}
function renderPeep(){
const D=S.day,T=PHASES[S.phaseIdx];
const fig=document.getElementById('peepFigure'),emo=document.getElementById('peepEmoji'),desc=document.getElementById('peepDesc'),info=document.getElementById('peepInfo');
info.textContent='Day'+D+' '+fmtT();fig.classList.add('hidden');fig.classList.remove('flex');
let txt='';
if(D===1&&T===21){txt='走廊空无一人，声控灯稳定。对门444的门牌被黑胶带贴成了404。';emo.textContent='🚪';}
else if(D<=2){txt='灯光闪烁，走廊尽头一闪而过佝偻黑影。没看清。';emo.textContent='🌑';if(Math.random()<0.6){fig.classList.remove('hidden');fig.classList.add('flex');}knock();modSan(-2,'猫眼窥视');}
else if(D===3){txt='一个倒立的人影贴在天花板上，头缓缓转向猫眼！';emo.textContent='🙃';fig.classList.remove('hidden');fig.classList.add('flex');scare();modSan(-5,'倒立人影');}
else if(D===4&&T===3){
// 看清真相只是“识破”（入账线索c5），并不等于稳住——必须点“反锁+念退租单”(resistDoor)才算抗住
S.examined.door_uv=true;
if(S.fakeDoorResisted){txt='门外已经安静，只剩门缝下一滩慢慢变干的水渍。';emo.textContent='🚪';checkUVAutoCollect();}
else{
const first=!S.examined.door_seen;S.examined.door_seen=true;
txt='“查水表！快开门！”门外的声音，和你微信里那位吴建国一模一样。手机里，那位吴建国说他人在几百公里外的高速上。<br>声控灯的光落在走廊地面上——灯下站着人，地上却没有他的影子。他的鞋尖朝着走廊深处，裤脚一直在滴水。<br>'+DOOR_BTN;
emo.textContent='🧍';fig.classList.remove('hidden');fig.classList.add('flex');knock();setTimeout(knock,1200);
checkUVAutoCollect();
if(first)log('👁 门外的东西还没有走。'+(dbgOn()?'（判定依据：你攒下的矛盾说法与那张纸）':''));
modSan(first?-5:-2,'真假房东');}}
else{txt='空荡走廊，地上有一双朝你走来的湿脚印，却看不见人。';emo.textContent='👣';scare();modSan(-3,'无形脚印');}
if(D>=2&&D<=3&&T===3&&!S.over){txt+='<br><button onclick="obeyFakeDoorRule()" class="mt-2 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 rounded text-xs">🚪 按须知第3条，开门</button>';}
desc.innerHTML=txt+(dbgOn()?'<br><span class="text-xs text-neutral-500">（夜视高对比滤镜+扫描噪点，直视掉理智）</span>':'');
// 猫眼实景图：assets/scene/special/；图缺失时回落到 style.css 里的绿色渐变
try{const pv=document.getElementById('peepView');if(pv){const nm=(D===4&&T===3&&!S.fakeDoorResisted)?'peep_landlord':'peep_empty';
pv.style.backgroundImage='linear-gradient(rgba(0,0,0,.3),rgba(0,0,0,.3)),url("assets/scene/special/'+nm+'.webp"),radial-gradient(circle at 50% 55%,#3a4a3e 0%,#1b241d 60%,#0a0f0b 100%)';
pv.style.backgroundSize='cover';pv.style.backgroundPosition='center';}}catch(e){}
}
function resistDoor(){
if(S.over)return;clickS();
if(!(S.day===4&&PHASES[S.phaseIdx]===3)){scene('🔒 此刻门外并没有那个东西，不必这样做。');return;}
doorConfront();}
/* Day4 03:00 真假房东：玩家对照手机里的矛盾说法与已掌握的证据自行判断；判定只写进调试提示（dbgOn()） */
function doorEvidenceOk(){return !!(S.examined.door_uv||S.clues.includes('c5')||S.flags.caughtRuleChange||S.flags.ll4_trust||S.flags.ll4_doubt||S.flags.neighborTrust||(typeof npcClaimsRefuted==='function'&&npcClaimsRefuted('landlord').length));}
function doorPen(n){S.apPenalty=Math.min((S.apPenalty||0)+n,2);}
function doDoorResist(free){
if(S.fakeDoorResisted)return;
S.fakeDoorResisted=true;
// c5 保底：无论是否开过猫眼，走反锁路径同样入账（与猫眼同一入账路径）
if(!S.examined.door_uv){S.examined.door_uv=true;log('👁 反锁的瞬间，你从门缝里看清了门外的东西。');}
checkUVAutoCollect();
try{const pm=document.getElementById('peepholeModal');if(pm)pm.classList.add('hidden');}catch(e){console.error('peephole hide failed',e);}
modSan(free?1:-3,'生死抉择');ding();log('门外的抓挠声渐渐远了。'+(dbgOn()?'（调试：抉择已完成）':''));
// 抉择已完成：清掉旁白里残留的“走到门边”入口，避免已结算后仍显示
try{document.querySelectorAll('#sceneText button[onclick*="resistDoor"]').forEach(function(b){var w=b.parentNode;b.remove();if(w&&w.classList&&w.classList.contains('mt-2')&&!w.children.length&&!w.textContent.trim())w.remove();});}catch(e){console.error('clear door btn failed',e);}
if(!S.over)renderTop();save(true);}
function doorConfront(){
if(S.over||!doorPending())return;
const dbg=typeof dbgOn==='function'?dbgOn():false;
const ready=has('染血的退租单')&&doorEvidenceOk();
const ch=[
{t:'摘下门链，应声开门',res:'你的手搭上了门链。',fn:function(){try{G.Modal.whenFree(function(){G.forceOpen();});}catch(e){console.error('forceOpen failed',e);}}},
{t:'隔着门开口：“你到底是谁？”',req:function(){return !S.flags.dcAns;},res:'门外安静了一拍。然后，用你的声音、你的换气习惯，把这句话原样念了回来。这一夜剩下的时间，你手脚发沉，做什么都慢一拍。',fn:function(){S.flags.dcAns=true;S.flags.answeredFakeDoor=true;if(S.flags.talkedDoor)modSan(-8,'它记得你的声音');else modSan(-6,'隔着门应答');doorPen(1);log('你隔着门应了一声。');}},
ready?{t:'把那张退租单贴着门缝，一字一句念出来',res:'你把两道链锁扣死，背靠着门坐下，把那张纸贴着门缝，一字一句地念：“本人租期已满，不再续租。”念到最后一个字，抓挠声戛然而止——<br><span class="text-green-300">安静了。你撑过了真假房东这一夜。</span>',fn:doDoorResist}
:{t:'把退租单贴着门缝，一字一句念出来',req:function(){return !S.flags.dcNaked;},res:'你凭着记忆往外念，念到一半就接不下去——纸上的字，你其实没有亲眼读过。门外的声音替你念完了剩下的部分，比你快半句，然后笑了一声。',fn:function(){S.flags.dcNaked=true;S.flags.rentRecitedNaked=true;modSan(-5,'空口念诵');doorPen(1);log('你把那段话念了出来。');}},
S.flags.knockCode?{t:'扣死门链，一声不吭',res:'你扣死两道链锁，退回床边，把呼吸压到几乎没有。墙那头传来三下不轻不重的回敲，接着，什么动静都朝走廊尽头移远了，门外的东西跟了出去。<br><span class="text-green-300">这一夜，墙里有人替你守着。</span>',fn:function(){doDoorResist(true);log('墙里有人替你把门外的东西引开了。');}}
:{t:'扣死门链，一声不吭',req:function(){return !S.flags.dcSilent;},res:'你扣死门链，咬住被角，一声不出。门外的声音等了很久，换成抓挠。它没有走，也从来不打算走。',fn:function(){S.flags.dcSilent=true;modSan(-3,'沉默对峙');doorPen(1);log('你没有出声。门外的声音还在。');}}];
const txt='“我是房东，查水表，快开门。”门外的声音，和你微信里那位吴建国一般无二。而天黑前，那位吴建国发消息说，他在几百公里外的高速上。<br>两道门链垂在门内侧，被擦得很亮。'+(dbg?'<br><span class="text-xs text-neutral-500">（调试判定：念退租单=持有【染血的退租单】+任一矛盾证据：识破须知／照过猫眼／回过房东深夜消息／信任老何）</span>':'');
if(G.Scene&&typeof G.Scene.show==='function'){G.Scene.show({title:'Day4 03:00 · 门外',text:txt,choices:ch},function(){appendPending();if(!S.over)renderTop();});}
else{scene('……门外还在砸门。');appendDoorChoice();}}
/* ---- 剧情内容接入（G.CONTENT 缺失时全部静默回退） ---- */
function CT(){try{return G.CONTENT||null}catch(e){console.error('CONTENT access failed',e);return null}}
// 热点“再看一眼”：按当天第几次访问依次取文案，附在场景文字后（理智消耗上限 -1，避免叠加过重）
function lookExtra(where){
const C=CT();if(!C||!C.look||!C.look[where])return;
const arr=C.look[where][S.day];if(!arr||!arr.length)return;
const k='look_'+where+'_'+S.day;const n=S.flags[k]||0;S.flags[k]=n+1;
const e=arr[Math.min(n,arr.length-1)];if(!e)return;
sceneAppend('<div class="mt-2 pt-2 border-t border-neutral-800">'+e.t+'</div>');
if(e.flag)S.flags[e.flag]=true;
if(e.san&&n%2===0)modSan(Math.max(e.san,-1),'异样');}
// 前任遗留档案：对应热点、天数够、未收集则必得
function collectNote(where){
const C=CT();if(!C||!C.notes)return;
if(!Array.isArray(S.flags.notes))S.flags.notes=[];
const nt=C.notes.find(x=>x.where===where&&S.day>=x.minDay&&!S.flags.notes.includes(x.id));
if(!nt)return;
S.flags.notes.push(nt.id);
sceneAppend('<div class="mt-2 text-purple-300">📓 你发现了一份遗留档案：《'+nt.title+'》（已收入“档案”标签）</div>');
log('📓 获得档案：'+nt.title);try{renderNotes();}catch(e){console.error('renderNotes failed',e);}ding();save(true);}
function renderNotes(){
const C=CT(),list=document.getElementById('notesList'),prog=document.getElementById('notesProg');
if(!list||!prog)return;
const all=(C&&C.notes)||[],got=(S&&Array.isArray(S.flags.notes))?S.flags.notes:[];
prog.textContent=got.length+'/'+all.length;
list.innerHTML=all.map(n=>got.includes(n.id)
?'<div class="border border-purple-900 rounded p-2 bg-purple-950/30"><b class="text-purple-200">'+n.title+'</b><div class="text-xs mt-1 text-neutral-300 leading-5">'+n.text+'</div></div>'
:'<div class="border border-neutral-800 rounded p-2 text-neutral-600">？？？</div>').join('')||'<div class="text-xs text-neutral-500">暂无档案。</div>';}
// 邻居隔门对话：Day3起、非03:00的时段，防盗门首次触发一次
function neighborEvent(){
const C=CT();if(!C||!C.neighbor||!C.neighbor.options)return false;
if(S.day<3||PHASES[S.phaseIdx]===3||S.flags.neighborDone)return false;
const nb=C.neighbor;
const btns=nb.options.map((o,i)=>'<button onclick="neighborPick('+i+')" class="block w-full text-left mt-1 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded text-xs">➤ '+o.t+'</button>').join('');
scene(nb.intro+'<div class="mt-2">'+btns+'</div>');S.flags.neighborPending=true;try{if(G.SceneImg&&G.SceneImg.showUrl)G.SceneImg.showUrl('assets/scene/special/neighbor_door.webp','');}catch(e){}try{if(G.voice)setTimeout(function(){G.voice('laohe_01',0.85);},500);}catch(e){}return true;}
function neighborPick(i){
if(S.over||!S.flags.neighborPending)return;clickS();
const o=CT().neighbor.options[i];if(!o)return;
S.flags.neighborPending=false;S.flags.neighborDone=true;
if(o.trust){S.flags.neighborTrust=true;try{knockCheck();}catch(e){console.error('knockCheck failed',e);}}
scene(o.reply||'');try{if(o.trust&&G.voice)setTimeout(function(){G.voice('laohe_03',0.85);},400);}catch(e){}modSan(o.san||0,'隔门对话');if(!S.over)renderTop();}
// 屏息：不耗AP，仅凶时03:00有效；连续使用可能被“听见”
function holdBreath(){
if(S.over)return;clickS();
if(PHASES[S.phaseIdx]!==3){scene('🫁 现在不是需要屏息的时候。');return;}
const n=S.flags.breathN=(S.flags.breathN||0)+1;
if(Math.random()<Math.min(0.15*(n-1),0.7)){scene('🫁 你憋气太久，忍不住抽了一口气——门外的敲击声<span class="blood">戛然而止</span>。它听见了。');modSan(-3,'被听见');}
else{scene('🫁 你捂住口鼻，把呼吸压到几乎没有。门外的脚步在门前停了很久，终于走远。');modSan(2,'屏息');}
if(!S.over)renderTop();}
/* ---- 敲墙暗号（谜题二）：对照邻居两次说法与墙内刻痕，累计三次敲墙后老何隔墙回应 ---- */
function knockCount(){S.flags.knockWall=(S.flags.knockWall||0)+1;if(S.flags.wallKnock&&!S.flags.knockWallCred){S.flags.knockWallCred=true;S.flags.knockWall++;}}
function knockCheck(){
if(S.over||S.flags.knockCode||S.day<3)return;
if((S.flags.knockWall||0)<3||!S.flags.neighborTrust||!S.flags.wallCarving)return;
S.flags.knockCode=true;
sceneAppend('<div class="mt-2 pt-2 border-t border-neutral-800">你按记熟的那个节奏敲了三下。墙那头静了一秒，回敲了三下，不轻不重，末了又轻轻多了一下，像有人在墙里点头。</div>');
modSan(2,'墙里的回应');log('🖐 墙里有人应了三下。');save(true);}
/* ---- 门把签收单（谜题二后半）：对照“代签人是自己/日期是十年前”与“对门无人居住”的档案，自行决定收不收 ---- */
function signPending(){return !!(S.day>=4&&PHASES[S.phaseIdx]!==3&&S.flags.readSign&&!S.flags.signDone&&Array.isArray(S.flags.notes)&&S.flags.notes.includes('n_note_neighbor'));}
function showSign(){S.flags.signSeen=true;scene('📦 门把手上挂着一袋外卖，袋口扎得很紧，里面传出筷子碰碗沿的声音。签收单被雨水泡皱了，折痕里还卡着另一张更旧的——纸已经发黄，签收栏的名字，却和你的一笔不差。<br><button onclick="takeSign()" class="mt-2 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 rounded text-xs">📦 拆开袋子，看清楚签收单</button>');modSan(-1,'签收单');}
function takeSign(){
if(!S||S.over||!S.flags.signSeen)return;clickS();
S.flags.signRead=true;
scene('📦 你把两张签收单并排摆在手心。新的那张，日期是今天，签收人是你；旧的那张，纸都脆了，日期是十年前，签收人的名字，也是你的。<br><button onclick="refuseSign()" class="mt-2 px-3 py-1.5 bg-green-800 rounded text-xs">📦 原样挂回门外，不收</button> <button onclick="acceptSign()" class="mt-2 px-3 py-1.5 bg-red-800 rounded text-xs">📦 拿进屋</button>');}
function refuseSign(){
if(!S||S.over||!S.flags.signRead)return;clickS();
S.flags.refusedDelivery=true;S.flags.signDone=true;
modSan(2,'拒收');log('📦 你把那袋东西原样挂了回去。');
scene('📦 你把袋子原样挂回门外，没有碰里面的筷子。指尖离开袋口的瞬间，里面安安静静。');save(true);}
function acceptSign(){
if(!S||S.over||!S.flags.signRead)return;clickS();
S.flags.tookFakeFood=true;S.flags.signDone=true;
modSan(-3,'来路不明的食物');log('📦 你收下了那袋外卖。');
scene('📦 你把饭盒拿进屋，放在桌上。筷子只有一双。可你分明听见，桌子对面，也有人在嚼。');save(true);}
Object.assign(G,{needAP,renderTop,renderInv,updateOverlay,moveLight,explore,openPeephole,renderPeep,resistDoor,doorConfront,doDoorResist,doorEvidenceOk,doorPending,appendDoorChoice,appendNeighborChoice,appendPending,sceneAppend,penAvailable,lookExtra,collectNote,renderNotes,neighborEvent,neighborPick,holdBreath,knockCheck,signPending,showSign,takeSign,refuseSign,acceptSign});
window.neighborPick=neighborPick;window.takeSign=takeSign;window.refuseSign=refuseSign;window.acceptSign=acceptSign;
