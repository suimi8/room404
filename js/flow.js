/* ============ TIME FLOW / ENDINGS ============
 * 职责：时间流转 advance、3点强行开门 forceOpen、结局展示 ending、第5天黎明结算 settle、今日目标条 renderGoal。
 * 剧情文本 STORY 与结局文案 ENDINGS 定义在 data.js；理智归零变体文案可选地放在 G.ENDINGS_SANITY（缺省回退到 ENDINGS[1]）。
 * UI 辅助 gameConfirm / toast 定义在 main.js（运行时才调用，均做了判空）。
 */
// Day4 03:00 终极抉择：未点“反锁+念退租单”就离开该时段 => 没能稳住，大幅扣理智（只扣一次）
const DOOR_FAIL_SAN=-30;
const ADV_GUARD_MS=700; // 防连点：700ms 内重复推进无效
let _lastAdv=0;
/* 每日理智回复量：随天数递减（Day5 约为 Day1 的一半），让后几天有真实的理智压力；
 * 天亮只够「喘一口气」，不再是一夜满血复活——恐惧要能跨夜累积。
 * 难度倍率由 modSan 内按 S.diff 应用。t[0]=06:00 天亮回复、t[1]=21:00 入夜回复 */
const DAY_GAIN={1:[18,7],2:[15,6],3:[12,5],4:[10,4],5:[8,3]};
function dayGain(h){const t=DAY_GAIN[S.day]||DAY_GAIN[5];return h===6?t[0]:t[1];}
function doorFailPenalty(){
if(S.fakeDoorResisted||S.flags.doorFailed)return false;
/* 回过话 / 空口念过 / 扣死门链沉默对峙，都算「你给出了回应」——当场已经付过代价
 *（-3 ~ -8），门外的东西确实没走，但不该再追加「一句不吭」的重罚。
 * 真正从头到尾一声不吭的人，才吃这一记。 */
if(S.flags.dcAns||S.flags.dcNaked||S.flags.dcSilent)return false;
S.flags.doorFailed=true;
// 失败代价设绝对上限：难度倍率下最终最多扣 40 点理智，保证「低理智线」结局(5/12)仍可抵达
// 注意 modSan 内部还会再乘一次难度倍率，这里按 40/df 反推传入值，避免倍率被乘两次
const df={easy:0.7,normal:1,hard:1.85,nightmare:2.0}[S.diff||'normal']||1;
const cap=Math.max(10,Math.floor(40/df));
// noBreak：这一记是「没能稳住」，不是把脑子打穿——不触发结局 01-B 神志归零
// 用 Math.abs 显式表达「惩罚的绝对值」：净效果 = 扣 min(|DOOR_FAIL_SAN|, cap) 点理智（normal 即 30 点）
modSan(-Math.min(Math.abs(DOOR_FAIL_SAN),cap),'没能稳住·真假房东',{noBreak:1});
return true;}
// 当前是否处于 Day4 03:00 且抉择尚未解决（离开该时段会触发惩罚）；
// 已经回应过门外声音的（dcAns/dcNaked/dcSilent）视为已处理，不再被拦、也不再吃重罚
function doorUnresolved(){return !!S&&S.day===4&&S.phaseIdx===2&&!S.fakeDoorResisted&&!S.flags.doorFailed&&!S.flags.dcAns&&!S.flags.dcNaked&&!S.flags.dcSilent;}
function doForceOpen(){
if(!S||S.over)return;
const pm=document.getElementById('peepholeModal');if(pm)pm.classList.add('hidden');
S.doorOpened3am=true;ending(1,{reason:'door'});}
function forceOpen(){
if(!S||S.over)return;
if(typeof gameConfirm==='function')gameConfirm('门外的声音还在催你。<br><b class="blood">此刻开门，很可能就是终点。</b><br>你真的要开门吗？',doForceOpen,{yes:'开门',no:'再想想'});
else doForceOpen();}
// 依次触发各模块的时段钩子（读档后也会补触发一次；各模块自带 flag 去重）
function runPhaseHooks(){
['Horror','Story','Scene'].forEach(function(name){
try{if(G[name]&&typeof G[name].onPhase==='function')G[name].onPhase();}catch(e){console.error(name+'.onPhase failed',e);}});
try{if(typeof G.phoneNotify==='function')G.phoneNotify();}catch(e){console.error('phoneNotify failed',e);}}
function advance(){
if(!S||S.over)return;
if(Date.now()-_lastAdv<ADV_GUARD_MS)return;
if(doorUnresolved()&&typeof gameConfirm==='function'){
gameConfirm('门外的东西还在敲门，而你始终没有给出任何回应。<br>就这样熬到天亮，恐怕不会毫发无伤。'+((typeof dbgOn==='function'&&dbgOn())?'<br><span class="text-xs text-neutral-500">（调试：未解决抉择，离开时段将扣30理智）</span>':'')+'<br>确定要就这样熬过去吗？',doAdvance,{yes:'硬撑到天亮',no:'回去处理'});
return;}
doAdvance();}
function doAdvance(){
if(!S||S.over)return;
if(Date.now()-_lastAdv<ADV_GUARD_MS)return;
_lastAdv=Date.now();clickS();
if(S.day===5&&S.phaseIdx===3){
if(G.Story&&!S.flags.finaleShown){S.flags.finaleShown=true;try{G.Story.finale(function(){settle();});return;}catch(e){console.error('Story.finale failed',e);}}
settle();return;}
let failNote='';
if(doorUnresolved()){
if(doorFailPenalty()){if(S.over)return;failNote='<div class="mt-2 blood">你始终没敢反锁，也没念出退租单。门外的东西在门缝前站了一整夜，天亮时才退去——你的魂也被它抓走了一块。</div>';}}
S.phaseIdx++;
if(S.phaseIdx>3){S.phaseIdx=0;S.day++;}
S.ap=3;S.apPenalty=0;
const key=S.day+'-'+PHASES[S.phaseIdx];
scene((STORY[key]||'时间流转…')+failNote);
if(S.day===2&&S.phaseIdx===0)log('📝 合同的纸页，摸上去似乎和昨天不一样了。'+(dbgOn()?'（调试：合同被篡改，可用紫光查看）':''));
if(S.day===3&&S.phaseIdx===0)log('🔒 衣柜里传来金属碰撞的轻响。'+(dbgOn()?'（调试：衣柜里有铁盒）':''));
if(S.day===4&&S.phaseIdx===2){knock();log('‼️ 急促的敲门声。手机也在震。');try{if(G.voice)setTimeout(function(){G.voice('door_03',0.85);},700);}catch(e){}}
if(PHASES[S.phaseIdx]===3)modSan(-1,'凶时侵蚀');else if(PHASES[S.phaseIdx]===6)modSan(dayGain(6),'天亮了，你喘过一口气');else if(PHASES[S.phaseIdx]===21)modSan(dayGain(21),'灯亮着，心稍微安定');
if(S.over)return;
renderTop();renderChat();renderContract();
if(PHASES[S.phaseIdx]===6){save();saveCheckpoint();} // 每日清晨自动存档+检查点副本：放在理智回复与界面刷新之后；检查点供结局后“回到当天清晨”的重试入口使用
runPhaseHooks();}

/* ---- 今日目标提示条：分阶段指路。只给“下一步去哪/看什么”，不直接给完整答案 ---- */
function goalText(){
if(!S)return '';
const n=S.clues.length;let t='';
if(n>=5&&!S.evidenceSent)t=(S.boxOpened&&S.day>=4)?'证据攒齐了。打开手机，右下角有「发送证据给警方」的入口——黎明前一定要发出去。':'证据攒得差不多了。留意手机里能把它们发出去的入口——天亮之前。';
else if(S.day===1)t=has('紫光验钞笔')?'右上角亮起了 [切换紫光灯 (UV)]——开着它，去照【书桌/守则】【浴室镜】【墙壁】。':'先熟悉这间屋子。夜深（00:00）之后，摸一摸床底——地图上的红点在提醒你。';
else if(S.day===2)t=has('紫光验钞笔')?'合同被人动过手脚。开紫光去书桌照一照《入住须知》，再照照镜子背面和墙壁。':'那支笔被人重新粘回了床板缝，先去床底把它拿回来——再开紫光照守则。';
else if(S.day===3)t=S.boxOpened?'铁盒里的东西不该只有你知道，想想该让谁看见。':'衣柜深处的铁盒是四位数字锁。前两位在镜子背面，后两位是前任出事的日子——手机里有人提起过。';
else if(S.day===4)t='深夜门外的声音未必可信，对照手机里真房东的消息再做决定；手里若有那张退租单，就贴着门缝念出来。';
else t='黎明将至。如果证据还没发出去，打开手机——天亮后就晚了。';
return t+'（线索 '+n+'/5）';}
function renderGoal(){
const el=document.getElementById('goalText');
if(!el||!S)return;
el.textContent=goalText();}

/* ---- 结局 ---- */
// 结局音效表；未列出的结局：n>=5 默认 ding，n===2 无声
const ENDING_SFX={1:function(){scare();},3:function(){ding();},4:function(){ding();setTimeout(ding,600);},7:function(){scare();}};
/* ending(n,opts)：opts.reason==='sanity' 走理智归零变体文案；opts.debug 为调试触发——不删除真实存档、不记录结局图鉴 */
function ending(n,opts){
opts=opts||{};
if(!S||S.over)return;S.over=true;
if(!opts.debug){try{localStorage.removeItem(saveKey());}catch(e){console.error('clear save failed',e);}}
stopHeart();
const m=document.getElementById('endingModal'),c=document.getElementById('endingCard');
m.classList.remove('hidden');
/* “回到当天清晨重试”：读取每日 06:00 的检查点副本；调试结局（opts.debug）或无检查点时不显示 */
const retry=(opts.debug||!hasCheckpoint())?'':'<button onclick="retryFromCheckpoint()" class="flex-1 bg-neutral-700 border border-neutral-500 py-2 rounded font-bold">🌅 回到当天清晨</button>';
const again='<div class="mt-4 flex gap-2">'+retry+'<button onclick="location.reload()" class="flex-1 bg-red-800 py-2 rounded font-bold">重回标题</button></div>';
let E=ENDINGS[n];
if(n===1&&opts.reason==='sanity'&&G.ENDINGS_SANITY&&G.ENDINGS_SANITY.html)E=G.ENDINGS_SANITY;
if(!E)E=ENDINGS[2];
const sfx=ENDING_SFX[n]||(n>=5?ENDING_SFX[3]:null);
if(sfx)sfx();
try{const _ev={1:'door_01',2:'agent_02',4:'ghost_02',6:'laohe_04',7:'mirror_03'}[n];
if(!opts.debug&&G.voice){
var _narrated=false;
var _narrate=function(){if(_narrated)return;_narrated=true;playEndingNarration(n,opts);};
if(_ev){setTimeout(function(){G.voice(_ev,0.9,function(){_narrate();});},900);
setTimeout(function(){_narrate();},14000); /* 固定台词加载失败/被打断时的兜底：判词旁白绝不能哑掉 */
}else _narrate();}}catch(e){console.error('ending voice failed',e);}
c.className=E.cls||ENDINGS[1].cls;
var _ei={1:'door',5:'door',7:'mirror'}[n]||'dawn';
var _eimg='<img src="assets/scene/special/ending_'+_ei+'.webp" alt="" onerror="this.style.display=\'none\'" class="w-full h-40 object-cover rounded mb-3 border border-neutral-800">';
c.innerHTML=_eimg+E.html+endingEpilogues(n)+again;
if(!opts.debug){try{G.Scene&&G.Scene.recordEnding(n);}catch(e){console.error('recordEnding failed',e);}}
if(!opts.debug){try{G.Leaderboard&&G.Leaderboard.onEnding(n,opts);}catch(e){console.error('leaderboard submit failed',e);}}
}
/* 结局旁白：end_NN.mp3 整篇朗读结局正文，判词在最后一句落地。
 * 素材由 tools/_gen_end_voice.mjs 生成（edge-tts 神经语音，文件名 end_01…end_12 / end_01b）。
 * 固定台词（door_01 等）先响，念完再接旁白 —— 两者共用同一个语音源，不会叠音。 */
function playEndingNarration(n,opts){
try{
if(!G.voice)return;
var key=(n===1&&opts&&opts.reason==='sanity')?'01b':(n<10?'0'+n:''+n);
G.voice('end_'+key,0.92);
}catch(e){console.error('ending narration failed',e);}}
/* 结局尾声：按 flags 追加叙事尾注（纯氛围文案，不含玩法/数值提示） */
function endingEpilogues(n){
if(!S)return '';
var f=S.flags||{},out=[];
if(f.talkedDoor&&(n===1||n===5))out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">你曾隔着门说过话。它记得你的声音——最后那一声呼唤，学得惟妙惟肖。</p>');
if(f.oldHeFood&&n===6)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">你吃过他递来的热的。铁门合拢前，老何低声说了句：“吃过我的东西，路上不会饿。”</p>');
if((f.courage||0)>=4&&n===2)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">这几夜你其实怕过很多次，又一次次站了回来。只是这一次，没有人看见。</p>');
if(f.badge&&n===9)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">那条工牌一直挂在你胸口。照片里那张脸，如今终于对得上了。</p>');
if(f.calledPolice&&n===2)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">你报过警。电话那头的沉默，和今晚走廊里的沉默，是同一种。</p>');
if(f.ll4_trust&&n===4)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">笔录里，房东反复说着同一句话：“他信了我那晚的消息，所以活了下来。”</p>');
if(f.ll4_doubt&&n===4)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">做笔录时警察问你，那晚为什么谁都不信。你想了很久，没有答上来。</p>');
if(f.photo444&&n===10)out.push('<p class="text-sm mt-3 leading-6 text-neutral-400">灰烬里没有留下证据，只有你手机里的十几张照片，和一间再也没有人住过的404。</p>');
return out.length?'<div class="mt-3 border-t border-neutral-800 pt-3">'+out.join('')+'</div>':'';}
/* 结算优先级链（自上而下，先命中者生效）：
 * 理智归零/开门→1；真相线(线索5+钥匙+证据，Day4抉择成功，且未按血指印)：契约原件未焚毁+邻居信任→11，否则→4；
 * 焚毁(未签约)→10；签约（收下工牌且胆识过人可替代中介盟友）→9；签约→8；邻居（敲墙暗号可放宽理智门槛）→6；
 * 沉迷镜中（gaze≥3 且理智≤50 或本周最低≤50）→7；低理智无钥匙→5；
 * 有钥匙低理智→12；有钥匙→3；其余→2（尾声按 flags 追加）。
 * 4/11 的判定条件保持不变；新增分支只消费 scenes/story/explore/data 已写入的 flags */
function settle(){
if(S.doorOpened3am)return ending(1,{reason:'door'});
if(S.sanity<=0)return ending(1,{reason:'sanity'});
doorFailPenalty(); // 兜底：读档/调试跳过Day4时仍检查
if(S.over)return;
const hasKey=has('黄铜备用钥匙');
const minSan=(S.flags&&S.flags.minSan!=null)?S.flags.minSan:S.sanity; // 本周最低理智：低理智线(5/7/12)判定依据
// Day4 抉择失败（doorFailed 且未反锁）时，不得进入真结局4 / 完美结局11，降级到下方较差结局
const doorOk=!!S.fakeDoorResisted&&!S.flags.doorFailed;
// 签约线（已按血指印）不得进入真结局：只能落到 8/9
const full=S.clues.length>=5&&hasKey&&S.evidenceSent&&doorOk&&S.flags.signed!==true;
// 焚毁后契约原件视为不存在，不再满足结局11
if(full&&S.flags.contractOriginal&&!S.flags.burn&&S.flags.neighborTrust===true)return ending(11);
if(full)return ending(4);
// 焚毁线：未满足4/11时即可到结局10（不再被“已发证据”堵死）；签约线优先于焚毁
if(S.flags.burn&&S.flags.signed!==true)return ending(10);
if(S.flags.signed===true&&((S.flags.agentAlly||0)>=3||(S.flags.badge&&(S.flags.courage||0)>=4)))return ending(9);
if(S.flags.signed===true)return ending(8);
if(S.flags.neighborTrust===true&&!S.evidenceSent&&(S.sanity>=40||(S.flags.wallKnock&&S.sanity>=25)))return ending(6);
// 镜中侵蚀：来源=2-0/3-0/5-0/ag_mirror/Day5照做守则2条；老何进屋对镜鞠躬(letHeIn)也算一分
const gaze=(S.flags.mirrorGaze||0)+(S.flags.letHeIn?1:0);
if(gaze>=3&&(S.sanity<=50||minSan<=50))return ending(7);
// （原“已发证据+线索齐+无钥匙→5”是死分支：sendEvidence 要求持有钥匙，已删除）
if(minSan<=20&&!hasKey)return ending(5);
if(hasKey&&minSan<=30)return ending(12);
if(hasKey)return ending(3);
return ending(2);
}
Object.assign(G,{doorFailPenalty,forceOpen,advance,ending,settle,runPhaseHooks,goalText,renderGoal});
