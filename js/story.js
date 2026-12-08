/* ============ STORY / 主线叙事 ============
 * 职责：序章、每夜章节卡（21:00 回顾“前一夜”已生效的选择）、Day5 黎明前的“真相揭示”。
 * 接口：G.Story.prologue(done) / onPhase() / finale(done)
 * 依赖：S、PHASES、G.CONTENT.notes（可缺失）、G.Modal（定义于 scenes.js，缺失时使用本文件自带兜底）。
 * 设定以 data.js 顶部“设定圣经”为准：前任=周明远；楼里共吞七人，玩家是第八个。
 * 弹窗串行：章节卡关闭后才轮到 scenes.js 的时段剧情（见 G.Modal.busy）。
 */
(function(){
var modal=null,card=null,M=null;
function ensure(){
if(modal)return;
if(window.G&&G.Modal&&typeof G.Modal.make==='function'){
try{M=G.Modal.make('storyModal',57,'rgba(0,0,0,.94)','max-width:34rem;width:100%;max-height:88vh;overflow-y:auto;padding:24px;border:1px solid #3f1d1d;border-radius:12px;background:#0b0b0e;color:#d6d6d6;line-height:1.9;font-size:15px','','');modal=M.modal;card=M.card;return;}
catch(e){console.error('G.Modal.make failed, fallback',e);M=null;}}
modal=document.createElement('div');
modal.id='storyModal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
modal.style.cssText='display:none;position:fixed;inset:0;z-index:57;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.94)';
card=document.createElement('div');
card.style.cssText='max-width:34rem;width:100%;max-height:88vh;overflow-y:auto;padding:24px;border:1px solid #3f1d1d;border-radius:12px;background:#0b0b0e;color:#d6d6d6;line-height:1.9;font-size:15px';
modal.appendChild(card);document.body.appendChild(modal);}
function pages(title,arr,done,lastLabel){
ensure();var i=0;
function draw(){
var last=i>=arr.length-1;
card.innerHTML='<div style="font-size:12px;letter-spacing:.3em;color:#ef4444">'+title+'</div>'
+'<div style="margin-top:14px">'+arr[i]+'</div>'
+'<div style="margin-top:18px;display:flex;justify-content:space-between;align-items:center"><span style="font-size:12px;color:#666">'+(i+1)+' / '+arr.length+'</span>'
+'<button id="stNext" style="padding:8px 18px;border-radius:6px;background:#7f1d1d;color:#fff;font-weight:bold">'+(last?(lastLabel||'继续'):'下一页 ➤')+'</button></div>';
modal.style.display='flex';
try{if(G.voiceText)G.voiceText(arr[i],0.9);}catch(e){}
card.querySelector('#stNext').onclick=function(){try{clickS();}catch(e){console.error('clickS failed',e);}if(last){try{if(G.voiceStop)G.voiceStop();}catch(e){}modal.style.display='none';if(done)done();}else{i++;draw();}};}
draw();}
function fl(k){return window.S&&S.flags?S.flags[k]:undefined;}
function hasItem(n){try{return typeof has==='function'&&has(n);}catch(e){return false;}}
function clueN(){return(window.S&&S.clues)?S.clues.length:0;}
function noteCount(){return(window.S&&S.flags&&Array.isArray(S.flags.notes))?S.flags.notes.length:0;}
function noteTotal(){try{return G.CONTENT.notes.length;}catch(e){return 12;}}

/* ---------- 序章 ---------- */
function prologue(done){
pages('序章 · 低价合租',[
'三个月前，你被裁了。<br>存款一天天见底，房租的短信一条条叠起来。直到你在某个租房群里，刷到那条帖子：<br><span style="color:#fca5a5">“低价合租：404室。月租600，包水电，限单人，需住满5天签正式合同。”</span>',
'市中心，600块。<br>你联系了中介小陈。他在电话里笑得很标准：“亲，这房子抢手，前任租客住满5天就‘升舱’了。”<br>你没有多想“升舱”是什么意思。你只想要一张能躺平的床。',
'临走前你随手搜了搜这个地址，只翻到一条去年的旧新闻：<br><span style="color:#aaa">“……租客周明远，男，28岁，7月19日起失联。警方调查后认定其‘自行离开’。”</span><br>新闻配图里，那扇门的门牌，被黑胶带贴住了。',
'你背着行李站在走廊里。声控灯在头顶一明一灭，对门的门缝里，有一道目光收了回去。<br><br>你不知道的是：这栋楼，十年前就登记停用了。<br>你更不知道，你是这间屋子里的<b style="color:#fca5a5">第八个租客</b>。'
],done,'走进404室');}

/* ---------- 每夜章节卡 ----------
 * 在第 d 天 21:00 弹出，回顾“前一夜”已经生效的选择与发现；所用 flag 均在前一天内设置，
 * 因此玩家读到的分支就是自己真正做过的事。 */
function chapterPages(d){
var n=noteCount(),t=noteTotal(),c=clueN();
if(d===2){
var a='白天，你回拨了小陈的号码，没人接。直到黄昏最后一声忙音断掉，他的头像才重新亮起来，像什么都没发生过。';
if(fl('oldHeFood'))a+='<br>嘴里还残着那只包子的味道，和一缕你不愿去想的头发。';
else if(fl('askedPast'))a+='<br>老头那句“他不是失踪，他是被留下了”，在你脑子里转了一整天。';
if(fl('talkedDoor'))a+='<br>你隔着门说过话。门外那个东西，现在认得你的声音了。';
return ['<b>第二夜 · 被改写的条款</b><br>'+a+'<br><br>合同第3条变了。你记得很清楚：第一天它写的是“绝对不要开门”。<br>有人，在你睡着的时候，改了规则。'];}
if(d===3){
var b='你开始拼出一个名字：<b>周明远</b>，28岁，程序员，去年7月3日入住，7月19日“失踪”。他留下的东西散在屋子各处。';
b+='<br>目前你找到了 <b>'+n+'/'+t+'</b> 份他的遗留档案。'+(n>=3?'足够看出他并不是疯了——他在一点一点地被替换。':'太少了，你还看不清他到底经历了什么。');
if(fl('calledPolice'))b+='<br>你报过警。接线员说，那栋楼早就停用了，没有这个住户。你整夜没合眼。';
if(fl('letHeIn'))b+='<br>老何昨天进过你的屋，对镜子鞠了一躬。他欠着这面镜子一个人。';
return ['<b>第三夜 · 前任</b><br>'+b+'<br><br>衣柜深处渗出水来。你隐约知道，那里藏着他最后想让人看到的东西。'];}
if(d===4){
var e4='今晚，小陈的消息一条接一条，热情得过分，像在催一笔迟迟不肯结的账。';
if(fl('badge'))e4+='<br>你把那枚工牌收了起来。背面那句“我也曾是中介，我也曾是租客”，你不敢细想。';
if(fl('wallKnock'))e4+='<br>墙里有人回应了你的敲击。那是一个想活的人，发出的暗号。';
if(fl('neighborTrust'))e4+='<br>对门的老何，你选择了相信他。这是你在这栋楼里唯一的赌注。';
if(fl('ll4_trust'))e4+='<br>房东说他在外地高速上，你信了。可他回消息的速度，快得不像在开车。';
return ['<b>第四夜 · 他们要你签字</b><br>'+e4+'<br><br>房东吴建国说他人在外地。<br>那么，今夜凌晨三点，会在门外砸门的“房东”，是谁？'];}
if(d===5){
var f='最后一夜。你把所有碎片摆在眼前：契约、血字、周明远的档案（<b>'+n+'/'+t+'</b>）、老何的名单。';
if(c>=5)f+='<br>紫光下的血字已经全部显影，五行，一行不缺。';
else if(c>0)f+='<br>紫光下的血字，你只读出了其中的 '+c+' 行。其余的，还藏在黑暗里。';
if(fl('signed'))f+='<br>你已经按下了那枚血指印。印泥是热的，到现在还没有变凉。';
if(fl('contractOriginal')||hasItem('契约原件'))f+='<br>真正的契约原件就在你手里，每一个指印都还是温的。';
if(fl('photo444'))f+='<br>你拍下了444里的一切，照片里每一张的角落都多了一个背对你的人。';
else if(c>=1)f+='<br>你手机里只存着几张拍下来的血字，够不够当证据，你自己也没底。';
else f+='<br>你的手机里，什么证据也没有。';
if(hasItem('染血的退租单'))f+='<br>那张染血的退租单，被你攥得起了皱。';
return ['<b>第五夜 · 轮到你</b><br>'+f+'<br><br>黎明之前，只有两条路：被留下，或者带着真相走出去。<br>这栋楼三十年里吞过七个人。<b>你不想当第八个。</b>'];}
return null;}
function onPhase(){
if(!window.S||S.over||PHASES[S.phaseIdx]!==21||S.day<2)return;
var k='ch_'+S.day;if(S.flags[k])return;S.flags[k]=true;
var p=chapterPages(S.day);if(!p)return;
try{
var rl='';
if(fl('caughtRuleChange'))rl='<br><span style="color:#a5b4fc">你已经对那份须知起了疑心，每一条都想再核对一遍。</span>';
else if(fl('obeyedFakeRule'))rl='<br><span style="color:#fca5a5">昨晚你照着须知做过一件事。直到现在，你的手心还留着那个动作的触感。</span>';
if(rl&&S.day>=3&&typeof p[0]==='string')p[0]=p[0].replace(/<br><br>/,rl+'<br><br>');
}catch(e){console.error('chapter rule line failed',e);}
setTimeout(function(){var go=function(){if(!window.S||S.over)return;pages('第 '+S.day+' 夜',p,null,'继续');};if(window.G&&G.Modal&&G.Modal.whenFree)G.Modal.whenFree(go);else go();},250);}

/* ---------- 黎明前的真相 ---------- */
function finale(done){
var n=noteCount(),t=noteTotal(),full=n>=Math.min(8,t);
var arr=['<b>黎明前 · 05:59</b><br>走廊的声控灯，在这一刻同时熄灭。整栋楼安静下来，像是在等你的答案。'];
/* ---- 碎片回顾：列出你亲手收进来的每一份前任档案；没找到的只给数量，不剧透内容 ---- */
try{
var got=(window.S&&S.flags&&Array.isArray(S.flags.notes))?S.flags.notes:[];
var all=(G.CONTENT&&G.CONTENT.notes)||[];
var gotT=[];
for(var i=0;i<all.length;i++)if(got.indexOf(all[i].id)>=0)gotT.push(all[i].title);
var miss=all.length-gotT.length;
arr.push('<b>你摊在地板上的东西</b><br>'
+(gotT.length?gotT.map(function(s){return '· '+s;}).join('<br>'):'<span style="color:#666">（什么也没有。你只带走了自己的恐惧。）</span>')
+'<br><br><span style="color:#888">前任遗留档案 '+gotT.length+'/'+all.length+'</span>'
+(miss>0?'<br><span style="color:#888">还有 '+miss+' 份，你始终没能找到。它们不会在天亮前开口。</span>':'')
+(full?'<br><span style="color:#a5b4fc">碎片合拢的那一刻，你听见了像骨头对齐的声音。</span>':''));
}catch(e){console.error('finale recap failed',e);}
if(full){
arr.push('你终于把所有碎片拼完整了。<br><br>三十年前，这栋楼的四层出过一件事，444被封成死胡同。房东吴建国和速租中介签下契约：<b>每逢中元前后补一个人，住满5夜，顶替444的死劫。</b><br>老何是第一个。他没能离开，成了看守。他说自己住了三年，其实是这栋楼里的日子不肯往前走，他自己早就数不清了。');
arr.push('周明远是第七个。去年7月，他发现了契约，把证据藏进衣柜、写在镜子后面，7月19日凌晨，他开了门。<br><br>“失踪”只是一个说法。他在你脚下的那一层，一直在等一个能看懂他留下的东西的人。<br><br><b>你是第八个。也是第一个，看懂了的人。</b>');
}else{
arr.push('你只拼出了一半真相：<br>这栋楼在吃人，中介与房东之间有一份契约，周明远不是失踪，而是被“留下”了。<br><br>但很多事情，你始终没能弄清：老何为什么还在，444到底是什么，谁，才是那个真正在门外的人。<br><span style="color:#888">（多探索各处，收集前任遗留档案，能看到完整的真相。）</span>');}
arr.push('天亮之前，最后一步。<br>你要把这一切，用你自己的方式，作个了结。');
pages('真相',arr,done,'迎接黎明');}

window.G=window.G||{};
G.Story={prologue:prologue,onPhase:onPhase,finale:finale};
})();
