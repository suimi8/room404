/* ============ SCENES / PLACES / MORE ENDINGS ============
 * 职责：
 *  1. 剧情演出引擎 G.Scene.show：带选项的浮层小剧情，选项影响理智、标记(S.flags)、道具。
 *  2. G.SCENES：19 个时段各一段剧情（每进入时段触发一次，进度记录在 S.flags.sc_<key>）。
 *  3. 新地点：走廊/楼梯间(hall)、444暗门(r444)，由 explore() 分派到 G.Scene.place。
 *  4. 新结局 8~12 的文案，以及“已解锁结局”图鉴（localStorage: room404_endings）。
 * 仅依赖全局：S、PHASES、modSan、addItem、has、log、scene、save、renderTop、clickS。
 */
(function(){
window.G=window.G||{};
/* G.Modal：共享弹窗引擎（scenes.js 与 story.js 共用）。
 * make(id,z,bg,cardCss,cardClass,label)→{modal,card}；busy()=任一已登记弹窗正在显示；
 * whenFree(fn)=等所有弹窗关闭后再执行 fn（每400ms轮询，最多约16秒后强制执行），用于串行弹窗，避免叠两层。 */
if(!G.Modal){(function(){
var reg=[];
function make(id,z,bg,cardCss,cardClass,label){
var modal=document.createElement('div');
modal.id=id;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');if(label)modal.setAttribute('aria-label',label);
modal.style.cssText='display:none;position:fixed;inset:0;z-index:'+z+';align-items:center;justify-content:center;padding:16px;background:'+bg;
var card=document.createElement('div');
if(cardClass)card.className=cardClass;
card.style.cssText=cardCss;
modal.appendChild(card);document.body.appendChild(modal);reg.push(modal);
return {modal:modal,card:card};}
function busy(){for(var i=0;i<reg.length;i++){if(reg[i].style.display!=='none')return true;}return false;}
function whenFree(fn,tries){var n=tries||0;if(!busy()||n>=40)return fn();setTimeout(function(){whenFree(fn,n+1);},400);}
G.Modal={make:make,busy:busy,whenFree:whenFree};})();}
var modal=null,card=null;
function ensure(){
if(modal)return;
var M=G.Modal.make('sceneModal',55,'rgba(0,0,0,.88)','max-width:32rem;width:100%;max-height:86vh;overflow-y:auto','border border-neutral-700 rounded-xl p-5 bg-neutral-900','剧情');
modal=M.modal;card=M.card;}
function close(){if(modal)modal.style.display='none';}
function apply(c,def){
if(def&&def.key)S.flags['sc_'+def.key]=true;
if(c.inc)for(var k in c.inc)S.flags[k]=(S.flags[k]||0)+c.inc[k];
if(c.set)for(var k2 in c.set)S.flags[k2]=c.set[k2];
if(c.item)addItem(c.item);
if(c.san)modSan(c.san,c.why||'剧情');
if(c.log)log(c.log);
if(c.fn){try{c.fn();}catch(e){console.error('choice fn failed',e);}}
if(!S.over){try{renderTop();}catch(e){console.error('renderTop failed',e);}save(true);}}
function show(def,done){
ensure();
var ch=(def.choices||[]).filter(function(c){return !c.req||c.req();});
var h='<div class="text-xs tracking-widest text-purple-300">'+def.title+'</div><div class="mt-2 text-sm leading-7 text-neutral-200">'+def.text+'</div><div class="mt-4 space-y-2">';
ch.forEach(function(c,i){h+='<button data-i="'+i+'" class="scb block w-full text-left px-3 py-2 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-sm">➤ '+c.t+'</button>';});
if(!ch.length)h+='<button class="scb block px-4 py-2 rounded bg-neutral-800 text-sm" data-i="-1">离开</button>';
var _simg=(def.key==='4-21')?'<img src="assets/scene/special/agent_sign.webp" alt="" onerror="this.style.display=\'none\'" class="w-full h-40 object-cover rounded mb-3 border border-neutral-800">':'';
card.innerHTML=_simg+h+'</div>';
modal.style.display='flex';
try{var _vk={'1-21':'agent_01','1-3':'door_01','2-21':'agent_03','2-3':'ghost_01','3-6':'laohe_02','4-3':'door_02'}[def.key];if(_vk&&G.voice)setTimeout(function(){G.voice(_vk,0.85);},400);}catch(e){}
var bs=card.querySelectorAll('.scb');
for(var i=0;i<bs.length;i++)bs[i].onclick=(function(b){return function(){pick(ch[+b.getAttribute('data-i')],def,done);};})(bs[i]);}
function pick(c,def,done){
try{clickS();}catch(e){console.error('clickS failed',e);}
if(!c){if(def&&def.key)S.flags['sc_'+def.key]=true;close();return;}
apply(c,def);
try{var _rv={'1-0|走过去看':'mirror_01','2-0|对着镜子说':'mirror_02'};var _rk=def&&def.key?Object.keys(_rv).filter(function(k){var p=k.split('|');return def.key===p[0]&&c.t.indexOf(p[1])===0;})[0]:null;if(_rk&&G.voice)setTimeout(function(){G.voice(_rv[_rk],0.85);},300);else if(G.voiceText){var _wh=/^(小声|低声|轻声|压低声音)/.test(c.t||'');if(_wh){G.voiceText(c.t,0.3);setTimeout(function(){G.voiceText(c.res||'',0.9);},2400);}else setTimeout(function(){G.voiceText(c.res||'',0.9);},200);}}catch(e){}
card.innerHTML='<div class="text-sm leading-7 text-neutral-200">'+(c.res||'……')+'</div><button id="scNext" class="mt-4 px-4 py-2 rounded bg-red-900 hover:bg-red-800 text-sm font-bold">继续</button>';
card.querySelector('#scNext').onclick=function(){close();if(done)done();};}

/* ---------- 19 段时段剧情 ---------- */
var SCENES={
'1-21':{title:'DAY1 · 21:00　签约',text:'中介小陈把笔塞进你手里，笑得很标准：“签这里就行，别看了，都是格式条款。”走廊的声控灯在他背后一明一灭。',choices:[
{t:'一页一页读完再签',inc:{courage:1},res:'你读到第3条时，小陈的笑容僵了半秒。“……认真的租客，运气一般都不太差。”'},
{t:'懒得看，直接签',san:-1,inc:{agentAlly:1},res:'他收走合同，指尖冰凉。“爽快。我就喜欢你这样的。”'},
{t:'签之前，把每一页都拍下来',inc:{courage:1},res:'“拍照干嘛？”他问。你说习惯。他一直盯着你的手机屏幕，直到你收起来。'}]},
'1-0':{title:'DAY1 · 00:00　水声',text:'浴室的水声毫无征兆地停了。滴水声里，镜子那边传来一声很轻的、像是有人在吞咽的声音。',choices:[
{t:'走过去看',san:-3,inc:{courage:1},res:'镜中的你比你迟了一瞬才转过头。你看见他的嘴型在说两个字：“快走。”'},
{t:'背对镜子，慢慢退出浴室',res:'你严格照守则做了。背后有什么东西，一直等你走到门口才笑出声。'},
{t:'小声问：“谁在那？”',san:-2,res:'没有回答。但你的嘴，刚才好像自己动了一下。'}]},
'1-3':{title:'DAY1 · 03:00　查水表',text:'凌晨三点。门被敲了三下，间隔均匀，像拿尺子量过。“查水表。”门外的声音说，“开一下门。”',choices:[
{t:'屏住呼吸，装睡',san:1,res:'敲门声持续了七分钟。停下之后，你听见门外的人长长呼出一口气，像是失望，又像是在记下你的房号。'},
{t:'隔着门问：“这个点查什么水表？”',san:-3,set:{talkedDoor:true},res:'门外沉默了很久，然后用你的声音，把这句话原样重复了一遍。'},
{t:'把耳朵贴到门板上听',san:-2,inc:{courage:1},res:'你听见呼吸声。不是一个人的。是很多很多个，叠在一起，整整齐齐。'}]},
'1-6':{title:'DAY1 · 06:00　对门',text:'天亮了。对门的老头端着一袋热包子，站在你门口，袖口沾着旧灰，不知站了多久。他只说了一句：“新来的？吃点热的。”',choices:[
{t:'接过来吃',san:-3,set:{oldHeFood:true},res:'包子是温的，馅里有一缕很长的黑头发。老头说：“吃了就不怕了。”你不确定他说的是哪一种怕。'},
{t:'摆手拒绝',san:1,res:'他点点头，也不生气，转身回了屋。关门前他低声说了句：“你比上一个聪明。”'},
{t:'问他：“前一个租客呢？”',san:-1,set:{askedPast:true},res:'老头的脸沉了一下：“他不是失踪。他是被留下了。”说完，门关上了。'}]},
'2-21':{title:'DAY2 · 21:00　来电',text:'手机响了，是中介小陈。“哎呀，合同第3条印错了！别当真，你照新版做就行，以后查水表的来了，大方开门。”',choices:[
{t:'“照什么做？第1天明明不是这么写的。”',inc:{courage:1},res:'电话那头停了一下，笑声忽然高了半度：“你记性真好。这就不好办了呀。”'},
{t:'“好的好的，我记住了。”',san:-1,inc:{agentAlly:1},res:'“这就对了。听话的租客，我们最疼了。”他挂断前，似乎又低声补了一句：“快转正了。”'},
{t:'直接挂断',san:1,res:'你挂断后，手机又震了一下。屏幕上是一条没有号码的短信：“他在骗你。——前任”'}]},
'2-0':{title:'DAY2 · 00:00　镜中的声音',text:'浴室镜子里传来一个男人沙哑的声音：“……裂缝后面……帮我照一下……我写不动了……”',choices:[
{t:'举着手电，照向裂缝',san:-2,res:'光斑滑过裂缝的瞬间，镜面像呼吸一样起伏了一下。你隐约看见，缝隙深处有几行被抠出来的小字。'},
{t:'捂住耳朵，退到床边',res:'声音越来越低，最后变成了抽泣。你熬到困意涌上来，才发现自己一直在咬被角。'},
{t:'对着镜子说：“我帮你。”',san:-3,inc:{mirrorGaze:1},res:'镜中人慢慢抬起头。他的脸，和你的脸，有七成像。“谢谢。”他说，“那你替我。”'}]},
'2-3':{title:'DAY2 · 03:00　门缝',text:'敲门声停了。门缝下面，慢慢塞进来一张被水泡软的纸条，上面只有两个数字：19。',choices:[
{t:'捡起来看',san:-2,inc:{courage:1},res:'纸条背面有一行小字：“他们都说我是失踪，其实我就在你脚下的那层。”你低头，木地板正在微微发颤。'},
{t:'不碰它',san:1,res:'你盯着纸条，直到它一点点被门缝吸了回去，像有人在另一头拉扯。'},
{t:'踩住纸条，不让它离开',san:-3,res:'纸条下面传来撕扯感。你没能赢。门外的人只是又敲了三下，一下不多，一下不少。'}]},
'2-6':{title:'DAY2 · 06:00　房东',text:'房东吴建国站在门口，笑得很和气：“小伙子，清洁费300，一次性的，现金。”他的皮鞋底，湿漉漉地在地上洇出一圈水渍。',choices:[
{t:'给钱，息事宁人',san:-1,inc:{agentAlly:1},res:'他把钱数了三遍，才笑着走了。你闻到一股淡淡的，像是旧棺木的气味。'},
{t:'质问他合同为什么被改',san:-2,inc:{courage:1},res:'他笑容没变，嘴角却像被线拽着似的越咧越开：“改合同的……不是我。”'},
{t:'假装不在家',san:0,res:'他站了很久，一动不动。最后，你听见他在门外自言自语：“还没到时候。”'}]},
'3-21':{title:'DAY3 · 21:00　照片',text:'外卖员发来一张照片：昏暗的走廊，一扇门牌被黑胶带贴住的门。“哥，你们真的是4楼吗？我数了好几遍，这层明明是第四层，但我爬了四层楼梯……是第七层的高度。”',choices:[
{t:'回他：“你现在在哪？”',san:-1,res:'他没再回复。过了一会儿，你的门口传来“叮”的一声，像手机的提示音。你想起周明远日记里的那个序号：第七个人，第七层的高度——原来不是他数错了。'},
{t:'截图保存',inc:{courage:1},res:'截图里，照片的边角有一道很淡的人影，一直是同一个姿势：背对镜头，脚尖朝后。'},
{t:'报警',san:-2,set:{calledPolice:true},res:'接线员沉默片刻：“请问您的地址是……几号楼？”你报出地址，对方停了停：“那栋楼，十年前就登记停用了，没有这个住户。”'}]},
'3-0':{title:'DAY3 · 00:00　外套',text:'衣柜的门自己开了一条缝，前任的外套挂在最外面，袖口微微朝你这边弯，像一只正要伸出来的手。',choices:[
{t:'把柜门关上',san:-2,res:'关门的一瞬间，你感觉有什么东西在里面，用力地推了回来一次。'},
{t:'伸手摸摸口袋',san:-1,inc:{courage:1},res:'口袋里是一团被汗浸软的便利贴：“别穿我的衣服。别替我的名字。”'},
{t:'把外套穿上',san:-2,inc:{mirrorGaze:1},res:'大小刚好。镜子里的你，穿着同一件外套，却比你笑得更早、更开心。'}]},
'3-3':{title:'DAY3 · 03:00　天花板',text:'床上方的天花板传来细细的摩擦声。你一睁眼，一个倒挂的人影正沿着天花板缓缓爬到你正上方，头发垂下来，一缕一缕扫过你的脸。',choices:[
{t:'一动不动，装作没醒',san:-3,inc:{courage:1},res:'它在你上方停了整整十分钟。最后，它叹了口气：“……还没睡熟啊。”然后爬走了。'},
{t:'闭上眼，从一数到一百',san:-2,res:'数到九十七时，你的耳边有个声音替你说出了“九十八”。你再没敢睁眼。'},
{t:'猛地开灯',san:-2,res:'灯光亮起的刹那，天花板上什么都没有。只有一串湿漉漉的手印，在你的枕头上方，一路延伸到墙里。'}]},
'3-6':{title:'DAY3 · 06:00　老何',text:'对门的老头站在你门外，没敲门，只是低着头，压着嗓子说：“你也被骗了吧？他们……也这样骗过我。”',choices:[
{t:'请他进来说',san:-2,set:{letHeIn:true},res:'老何进门后，径直走到镜子前，对它深深鞠了一躬。“对不住了。”他说，“我当年，没能救下你。”'},
{t:'隔着门听他说完',san:2,res:'他说他姓何，一会儿说住了三年，一会儿又改口说三十年：“这栋楼里日子不往前走，我数不清了。我送走过的人，五个，还是七个……”他顿了顿，“我不是鬼，”他说，“我只是……还没被允许走。”'},
{t:'关门，不理他',res:'他在门外站了很久，最后把那袋东西挂在门把手上，一个字也没说就走了。'}]},
'4-21':{title:'DAY4 · 21:00　电子合同',text:'中介小陈发来一份“免租升级合同”：“只要签字，不用住满五天，立刻永久免租！”文末，是一枚鲜红的、尚未干透的指印图标。',choices:[
{t:'点开，仔细看看',san:-3,inc:{agentAlly:2},res:'合同第一条写着：“乙方自愿放弃一切人身权利。”你合上手机，手心全是汗，可它的屏幕却还在发烫。'},
{t:'截图留证，不回复',inc:{courage:1},res:'你把每一页都截了下来。小陈的头像，在你放下手机的那一刻，忽然变成了一张你从未见过的、模糊的脸。'},
{t:'拉黑',san:2,inc:{courage:1},res:'好友列表里，他的名字消失了。但你的备忘录里，多了一行字：“你拉不黑我。”'},
{t:'回他：“合同第3条，是你让人改的吧？”',req:function(){return !!(window.S&&S.clues&&S.clues.includes('c1'));},san:3,why:'当面戳穿小陈',res:'你把紫光下照出来的那行字原样发了过去。对话框上方的“正在输入”亮了很久，最后只回来一个句号。过了一会儿，他才补了一句：“这是……系统自动更新的。”这是他第一次没有用那个标准的语气说话。'}]},
'4-0':{title:'DAY4 · 00:00　墙里',get text(){var c=S.clues&&S.clues.length>=3;return (c?'整面墙的血字契约完全显影，一片殷红。':'墙纸后透出大片殷红，字迹糊成一团，只认得出几个指印的轮廓。')+'你听见墙里传来细碎的敲击声：咚、咚、咚，像有人，在用指节回应你的心跳。';},choices:[
{t:'也敲三下，回应',san:-2,set:{wallKnock:true},res:'墙里沉默了片刻，然后换成了很规律的敲击：长、短、长、长。你记不起在哪里听过，但觉得，那像是一个求救的暗号。'},
{t:'把耳朵贴上去听',san:-3,res:'你听见很多人在低声交谈，像是隔着很厚的水。每一个声音，都在叫同一个名字：你的名字。'},
{t:'离墙远一点，缩到床角',res:'你一整夜都盯着那面墙。天亮时，血字消失了，只剩一小片微微发潮的印子。'}]},
'4-3':{title:'DAY4 · 03:00　砸门',get text(){var k=has('黄铜备用钥匙'),r=has('染血的退租单');return '“房东”的砸门声再次炸响：“查水表——快开门！”你手里攥着手机'+(k?'、钥匙':'')+(r?'，还有那张一直贴身放着的退租单，纸角已经被汗浸硬。':'。你把口袋里的东西一件一件摸了一遍。');},choices:[
{t:'深呼吸，数到十',san:2,res:'数到七的时候，你的心跳慢了下来。门外的人，似乎在你数完之前，也停了一下。'},
{t:'看一眼手机里真房东的消息',san:1,res:'“别信任何自称房东的。”你反复读了三遍。胆子，好像回来了一点。'},
{t:'用被子蒙住头',san:-1,res:'被窝里很黑，也很闷。有什么东西，隔着被子，按住了你的肩膀。'}]},
'4-6':{title:'DAY4 · 06:00　工牌',text:'天亮了。你的门把手上，挂着一条工牌：“速租房产·小陈”。照片里那张脸不是小陈，是个和你有七成像的年轻人。',choices:[
{t:'收起来',san:-2,set:{badge:true},res:'工牌背面是一行手写的小字：“我也曾是中介。我也曾是租客。我也曾是……你。”'},
{t:'扔进垃圾桶',san:1,res:'你把它扔了。半小时后，它又挂回了你的门把手上，一尘不染。'},
{t:'用紫光照它',san:-1,inc:{courage:1},res:'紫光下，工牌背面浮现出一排名字，一个接一个，最后一个，是你的名字，旁边空着一格。'}]},
'5-21':{title:'DAY5 · 21:00　血印泥',text:'中介小陈亲自上门，笑得像个真人：“最后一晚了，辛苦啦。”他从公文包里取出一盒温热的印泥，“按下去，你就自由了，所有的账，一笔勾销。”',choices:[
{t:'按下血指印',san:10,set:{signed:true},res:'印泥是热的，像刚从谁身体里取出来。你感到久违的轻松，像终于被谁，接住了。'},
{t:'拒绝：“我不签。”',inc:{courage:1},res:'小陈的笑容慢慢消失：“那就，没有办法了。”他把印泥放在你桌上，转身走了。门没有响。'},
{t:'假装按下去，实际按在别处',san:-3,res:'小陈盯着你的指尖看了很久。“也行，”他说，“反正你迟早要按。”'}]},
'5-0':{title:'DAY5 · 00:00　镜碎',text:'浴室镜子碎了一地，每一块碎片里，都有一个你，同时抬起了头。最大的那块碎片里，镜中人向你伸出了一只手。',choices:[
{t:'握住那只手',san:-3,inc:{mirrorGaze:1},res:'镜中人的手冰凉。他低声说：“别怕。换一下而已。”'},
{t:'抄起东西砸碎它',san:-3,inc:{courage:1},res:'碎片散落一地，每一片里，都有一双眼睛，在盯着你。但是，它们不敢动。'},
{t:'后退，背对镜子',san:-1,res:'你一步一步退到门边。镜子里，所有的你，也一步一步，向你走近。'},
{t:'撕掉那份已按下指印的合同',req:function(){return S.flags.signed===true;},san:-4,set:{signed:false},res:'合同在你手里发出了尖叫声。你撕得很用力，它在碎成两半的瞬间，流出了黑色的、温热的液体。'}]},
'5-3':{title:'DAY5 · 03:00　全楼',text:'全楼所有的门，在同一刻，被敲响了。每一扇门外，都有一个人，在用你的声音，一遍一遍地喊：“开门，我回来了。”',choices:[
{t:'掏出打火机，点燃444的契约原件',req:function(){return has('契约原件')&&has('打火机');},san:-2,set:{burn:true},res:'火舌舔上纸页的刹那，整栋楼发出了一声长长的、像是被割断喉咙的哀鸣。敲门声，一间一间，熄了。'},
{t:'回想这几夜走过的路，稳稳站住',req:function(){return (S.flags.courage||0)>=4;},san:8,res:'你一次次没有退。门外的声音，隔着门，似乎也犹豫了一下。'},
{t:'对门外大喊：“我不是替身！”',san:-2,inc:{courage:1},res:'敲门声忽然停了一秒。接着，所有的声音，用同一种语气，笑了出来。'},
{t:'缩进被子，一动不动',san:1,res:'你抱着膝盖等天亮。有人隔着被子，一下一下，拍着你的背。你不敢回头。'}]}
};
Object.keys(SCENES).forEach(function(k){SCENES[k].key=k;});

/* ---------- 手机对话触发的剧情（由 data.js 里选项的 story 字段指定，每段只触发一次） ---------- */
var CHATSCENES={
ll_doubt:{title:'📱 房东 · 已读不回',text:'你的问题发出去后，对话框上方显示“对方正在输入……”。它持续了很久，久到你的手机发烫。最后弹出来的只有一句话：“你记性这么好，是想替他记着吗？”',choices:[
{t:'继续追问“他是谁”',san:-2,inc:{courage:1},res:'消息变成灰色：“对方已撤回一条消息”。撤回之前，你瞥见了半行字：“……住满五天的那个。”'},
{t:'把对话截图保存',inc:{courage:1},res:'截图保存成功。可相册里的缩略图，是一片纯黑，只在角落里有一个很小的、正在看你的人影。'},
{t:'关掉手机',san:1,res:'屏幕黑下去的一瞬间，你在倒影里看见自己身后，站着一个“人”。你没有回头。'}]},
ll_dream:{title:'📱 房东 · 他梦见了你',text:'房东发来一张照片：他家的防盗门，猫眼上贴着一只湿漉漉的、眯起来的眼睛。拍摄时间是一分钟前。',choices:[
{t:'回复：“我整晚都在房里”',san:-2,res:'房东：“我知道。所以我才怕。”然后他把你拉黑了。'},
{t:'给他打电话',san:-3,set:{calledLandlord:true},res:'电话接通，听筒里是你自己的呼吸声，一样，节奏相同，只落后一小截。'},
{t:'放下手机，检查门锁',san:1,res:'两道锁都扣得好好的。可猫眼那边，传来一声“嗒”，像有人收回了眼睛。'}]},
ag_uv:{title:'📱 中介 · 笑声',text:'小陈发来一条语音。点开后，没有说话，只有他一个人在笑，笑得越来越高，最后变成了某种你听不出是笑还是哭的声音。',choices:[
{t:'把语音转成文字',san:-1,inc:{courage:1},res:'转写结果只有四个字，重复了十几遍：“别照我。别照我。”'},
{t:'把语音删掉',san:1,res:'删除后，聊天记录里仍留着一个播放进度条，停在“0:07”，一直在往前走。'},
{t:'回他：“你果然怕紫光”',san:-2,inc:{agentAlly:-1,courage:1},res:'对方已读。三分钟后，你门口的地垫上，多了一张被撕下来的、印着紫色指印的名片。'}]},
ag_mirror:{title:'📱 中介 · 它认主了',text:'你回完那句话，手机屏幕上忽然浮现出一行小字：“好孩子，那就去看它一眼吧。它在等你。”浴室里，传来拧开水龙头的声音。',choices:[
{t:'去浴室看',san:-2,inc:{mirrorGaze:1},res:'镜子里的你已经站在门边，朝你招了招手。你听见自己的声音说：“你终于来了。”'},
{t:'不去，把浴室门反锁',san:-1,res:'你听见水声一直哗哗地响，直到天亮才停。你反锁的门，从里面，被敲了三下。'},
{t:'录一段视频',san:-2,inc:{courage:1},res:'视频里，浴室空空荡荡。但回放时，镜子里的“你”，一直在看镜头。'}]},
dl_sign:{title:'📱 外卖员 · 签收人',text:'外卖员把一张签收单拍给你：签名栏是你的名字，字迹歪歪扭扭。可日期，是十年前。',choices:[
{t:'放大看日期下面的小字',san:-2,inc:{courage:1},set:{readSign:true},res:'小字写着：“代签人：404 前任租客”。他一直在替你签收这栋楼里所有的东西。'},
{t:'问：“你为什么还敢来？”',san:1,res:'他说：“我也是被留下来的。给活人送一单，我就能多待一天。”'},
{t:'回：“别再给我送了”',san:-1,res:'他回了一个“好”，然后你的门口，传来了放下外卖的声音。'}]},
dl_chopsticks:{title:'📱 外卖员 · 一双筷子',text:'你的手机收到一张照片：你的门口，放着一份还烫手的饭盒，盒盖上摆着一双筷子。照片的右下角，有一只指甲发黑的手，正伸向饭盒。',choices:[
{t:'透过猫眼看一眼',san:-3,res:'猫眼里，门口空空荡荡。可地上有两双湿脚印，一双朝门，一双朝外，脚尖都是朝后的。'},
{t:'假装没看见',san:-1,res:'你倒头装睡。直到天亮，你都能听见筷子，敲着饭盒边缘，像在催你。'},
{t:'给他回一个“谢谢”',san:2,inc:{courage:1},res:'你说谢谢的那一刻，门外的敲击声停了。你感觉，似乎有谁，松了一口气。'}]},
nb_trust:{title:'📱 邻居 · 老何的真话',text:'老何很久没有回复。接着，他发来一张手写的纸：一份名单，七个名字，第一个就是他自己，前六个被划掉了，只有第七个，被圈了出来，圈旁边写着一个日期。',choices:[
{t:'问：“第七个是谁？”',san:-2,set:{neighborTrust:true},res:'“是你前面那个，周明远。”老何回，“也是我没能带出来的最后一个。这次，我想带你出去。”'},
{t:'把名单拍下来',inc:{courage:1},set:{neighborTrust:true},res:'你拍好照。老何发来一句话：“这就够了。有人记得他们，他们就还没消失。”'},
{t:'回：“你怎么证明你不是它们？”',san:-1,res:'他沉默了很久：“证明不了。只能等你自己看明白。”'}]},
nb_wall:{title:'📱 邻居 · 三声敲击',text:'你照他说的，走到墙边，敲了三下。墙那边安静了一秒，然后传来三声回应：长、短、长。紧接着，墙体深处，响起了老旧锁芯转动的声音。',choices:[
{t:'继续敲：长、短、长',san:-1,set:{neighborTrust:true,wallKnock:true},inc:{courage:1},res:'墙里有了一条很窄的缝。一股潮湿的、像地下室的冷风，吹到了你的脸上。'},
{t:'后退一步，不再回应',san:-2,res:'敲击声很急切起来，一下重过一下：“快！快！”你听出，那是老何的声音，带着哭腔。'},
{t:'把耳朵贴上去',san:-2,set:{neighborTrust:true},res:'墙那头的人压低声音说：“别带钥匙以外的东西。门后面……还有人在等。”'}]},
dy_end:{title:'📱 备忘录 · 最后四十秒',text:'你合上手机的瞬间，屏幕自己亮了。录音文件重新开始播放。那个“压得很低的、不紧不慢的、数数的声音”，这一次，数到了你的名字。',choices:[
{t:'把录音完整听完',san:-2,inc:{courage:1},set:{heardAll:true},res:'数数声停在“四十”。随后传来一个人的呼吸声，对着话筒说：“下一个。”你感觉有人，把手机，从你手里接了过去。'},
{t:'强行关机',san:-1,res:'黑屏之后，屏幕里映出一张你从没见过的脸。它在对你说话，你听不见，只看得懂口型：“谢谢你，听完了。”'},
{t:'把手机扔出去',san:-2,res:'手机落在地毯上，仍然在播放。你捂住耳朵，它的声音，从你的手掌里，一点点钻了进来。'}]}
};
Object.keys(CHATSCENES).forEach(function(k){CHATSCENES[k].key='chat_'+k;});
function chatStory(id){
var def=CHATSCENES[id];if(!def||!window.S||S.over||S.flags['sc_'+def.key])return;
setTimeout(function(){G.Modal.whenFree(function(){if(!window.S||S.over||S.flags['sc_'+def.key])return;show(def);});},500);}

/* ---------- 新地点 ---------- */
var HALL={
1:['🚪 你拉开门缝，探出半个身子。走廊长得有些过分，每扇门牌都被黑胶带贴着，分不清哪间是404。声控灯在你头顶，一明一灭。',
'🚪 你沿着走廊走了十几步，回头一看，404室的门竟离你那么远。'],
2:['🚪 走廊尽头的信箱半开着，你伸手一摸，一股潮湿的血腥味涌了出来。',
'🚪 楼梯间的楼层牌被人抠掉了一半，只剩下“4”和一个被划烂的数字。'],
3:['🚪 楼梯口堆着一排鞋，全是同一个款式、同一个尺码——你的。鞋尖整整齐齐，全朝着404室。',
'🚪 你往下走了一层。四层，又是四层。楼梯一圈圈地绕，像是永远走不到底。'],
4:['🚪 走廊的地砖上，有一串很淡的湿脚印，脚尖朝后，从楼梯间一路通到你的门口。',
'🚪 楼梯间的应急灯是红色的。红光里，墙上一整面都是密密麻麻的“正”字，数到最后一笔，是你的名字。'],
5:['🚪 走廊异常安静。尽头的安全通道，门上贴着一张封条，封条上的日期，是明天。',
'🚪 所有的门牌，都变成了你的房号。你站在走廊正中，听见每一扇门后，都有人在等你。']};
function hall(D){
var k='hall_'+D,n=S.flags[k]||0;S.flags[k]=n+1;
var arr=HALL[D]||HALL[5],t=arr[Math.min(n,arr.length-1)];
if(D>=2&&!S.flags.gotLighter&&!has('打火机')){S.flags.gotLighter=true;addItem('打火机');t+='<br>🔥 信箱的角落里，滚出一只旧打火机，侧面刻着“404”。你把它攥进了手心。';}
if(D===5&&has('黄铜备用钥匙'))t+='<br><span class="neon-purple">安全通道的锁孔，似乎和你口袋里那把钥匙，完全吻合。</span>';
scene(t);
if(D>=2&&!S.flags.knockCode)modSan(-1,'走廊的寒意');
if(D>=4&&S.flags.neighborTrust===true&&(S.flags.contractOriginal||has('契约原件'))&&!S.flags.sc_roll_names){
G.Scene.show({key:'roll_names',title:'走廊尽头 · 名单',text:'你手里的契约原件，页脚的名字被血洇开了。走廊尽头，老何背对你站着，手里捏着那张被划掉六个名字的纸。他没有回头：“我一个人念了三十年，没人应过。你……能念一遍吗？”',choices:[
{t:'把名字一个一个念出来：老何、老刀、许晴、孙浩、阿坤、方遥、周明远',san:3,res:'念到“周明远”时，墙里有人轻轻应了一声：“在。”你看见老何的肩膀抖了一下。他没有擦眼睛，只说：“再念一遍。这回，天亮之前，我想把每一个都听全。”'},
{t:'只念最后一个：周明远',san:1,res:'墙里很静。老何低声说：“还有六个。”他把那张纸折好，塞进你手里：“别丢。”'},
{t:'把名单收好，转身离开',res:'老何点点头，什么也没说。你走出很远，才听见他在身后，一个一个，用很低的声音念了起来。'}]});}}
function room444(D){
if(D<3||!S.boxOpened){
scene('🧱 走廊与卧室之间的墙面上，有一道几乎看不见的缝。缝里嵌着一个黄铜色的锁孔，形状你好像在哪里见过。');
modSan(-1,'墙缝');return;}
var took=has('契约原件');
var text=took
?'🔑 黄铜钥匙拧开了暗门。真正的444，空荡、潮湿，墙角摆着前任的旧床铺。桌上，空出了一块长方形的灰尘印子——原来放契约的位置。'
:'🔑 黄铜钥匙拧开了暗门。真正的444：一张旧床、一盏打翻的台灯，和桌上一份被血浸透的契约原件，页脚压着一枚旧戒指，内圈刻着一个“母”字——他日记里提过的，母亲留下的那枚。';
var ch=[];
if(!took)ch.push({t:'取走契约原件',san:-3,item:'契约原件',set:{contractOriginal:true},res:'原件比你想象中的更沉。纸面上，所有的血指印，都还是温的。'});
if(!S.flags.photo444)ch.push({t:'只拍下照片',san:-2,set:{photo444:true},inc:{courage:1},res:'你拍了十几张。回放时，每一张的角落里，都多了一个背对你的人。'});
ch.push({t:'转身离开',res:'你带上暗门。门缝合拢时，里面有人轻轻说了句：“慢走。”'});
S.flags.in444=true;
G.Scene.show({title:'444 · 真正的房间',text:text,choices:ch,key:'x444_'+D+'_'+(took?1:0)+'_'+(S.flags.photo444?1:0)});}
function place(where){var D=S.day;if(where==='hall')return hall(D);return room444(D);}

/* ---------- 新结局 8~12 ---------- */
var ENDS={
8:{cls:'max-w-lg w-full border border-red-800 rounded-xl p-6 bg-neutral-950',html:'<div class="text-red-500 tracking-widest text-xs">ENDING 08 · 血指印</div><h2 class="text-3xl font-black mt-1 text-red-300">自 愿</h2><p class="text-sm mt-3 leading-6 text-neutral-300">黎明到来前，你的账一笔勾销，一身轻松。没有人逼你。<br>天亮后你被放出了楼，没有人拦，没有人追。你找到工作，租到房子，一切都像是从头开始。<br>直到月底，一张催缴单从你的新门缝里塞进来：“押金、清洁费、人身权利使用费，合计——永久。”<br>你想撕，才发现每一页上，都有你自己按下的指印。小陈当时说的是“一笔勾销”，他没说，勾的是谁的账。<br>从此，每个月的三十号，你都会准时站在404的走廊里，替自己交一笔没有数额的钱。<br><br><b class="blood">判词：你以为自己自由了，其实只是换了一种还法。</b></p>'},
9:{cls:'max-w-lg w-full border border-yellow-700 rounded-xl p-6 bg-yellow-950',html:'<div class="text-yellow-400 tracking-widest text-xs">ENDING 09 · 金牌中介</div><h2 class="text-3xl font-black mt-1 text-yellow-200">继 任 者</h2><p class="text-sm mt-3 leading-6 text-yellow-100/90">你太听话了。听话到小陈亲手把工牌，别在了你的胸口。<br>“我干满了十年，该走了。”他笑着说，消失在晨光里。<br>你有了自己的签字笔，自己的话术，自己的提成：每签下一位租客，账户里多一笔钱，楼里多一阵欢呼。你搬进了更好的房子，穿上了更体面的衣服。<br>直到某个清晨，你对着镜子系领带，发现工牌上的照片，已经和小陈当年那张，对不上你，却对得上镜子里那个人。<br>当天下午，你发布了第一条招租帖：<b>“低价合租，404室，全天候免费保洁。”</b><br>评论区，很快就热闹了起来。<br><br><b class="blood">判词：你当上了经理，可从来没有人说过，经理可以下班。</b></p>'},
10:{cls:'max-w-lg w-full border border-orange-600 rounded-xl p-6 bg-orange-950',html:'<div class="text-orange-400 tracking-widest text-xs">ENDING 10 · 灰烬</div><h2 class="text-3xl font-black mt-1 text-orange-200">焚 契</h2><p class="text-sm mt-3 leading-6 text-orange-100/90">契约原件，在你的打火机里烧成一团明亮的火。整栋楼在尖叫，墙里的血字一行一行褪色。<br>天亮时，你站在一片废墟前，手里只剩一捧灰。<br>没有证据，没有警笛。但再也没有新的租客，被带进过404。<br><br><b>有人在灰烬里，轻轻说了一声：谢谢。</b></p>'},
11:{cls:'max-w-lg w-full border border-cyan-400 rounded-xl p-6 bg-cyan-950 shadow-[0_0_60px_rgba(34,211,238,0.35)]',html:'<div class="text-cyan-300 tracking-widest text-xs">ENDING 11 · 安魂 ★完美结局★</div><h2 class="text-3xl font-black mt-1 text-cyan-100">所 有 人 都 回 家 了</h2><p class="text-sm mt-3 leading-6 text-cyan-100/90">证据交到了警方手里。老何把那张名单，一个字一个字，亲口念了出来：老何、老刀、许晴、孙浩、阿坤、方遥、周明远。<br>每念一个，墙里就有一声回应。七个名字叫完，444的墙在晨光里碎成了粉末，八圈水渍同时干了。<br>老何站在走廊尽头，终于被“允许”离开。他对你深深鞠了一躬，然后，笑着，消失在阳光里，走过的地方，没有留下脚印。<br><br><b>你是第一个，把所有人，都带出来的租客。</b></p>'},
12:{cls:'max-w-lg w-full border border-fuchsia-700 rounded-xl p-6 bg-fuchsia-950',html:'<div class="text-fuchsia-400 tracking-widest text-xs">ENDING 12 · 疯语</div><h2 class="text-3xl font-black mt-1 text-fuchsia-200">你 说 的 话 没 人 信</h2><p class="text-sm mt-3 leading-6 text-fuchsia-100/90">你逃出来了，手里还攥着那把黄铜钥匙。<br>可你再也分不清，哪些是真的：门外的人，镜中的你，还有那条没有人回复的微信。<br>医生说你是“急性应激障碍”，轻轻拿走了钥匙。<br>当晚，病房的墙上，浮现出一行很淡的血字：<b>“找到你了。”</b></p>'}};
var NAMES=(window.G&&G.ENDING_NAMES)||{1:'违约代价',2:'完美租客',3:'连夜逃离',4:'真相大白',5:'替身',6:'邻居',7:'镜中人',8:'血指印',9:'金牌中介',10:'灰烬',11:'安魂',12:'疯语'}; // 唯一来源：data.js 的 ENDING_NAMES
function addEndings(){try{if(G.ENDINGS){for(var k in ENDS)G.ENDINGS[k]=ENDS[k];}}catch(e){console.error('addEndings failed',e);}}
addEndings();
function endingsKey(){return (window.G&&G.Player)?G.Player.key('endings'):'room404_endings_default';}
function got(){try{return JSON.parse(localStorage.getItem(endingsKey()))||[];}catch(e){console.error('read endings failed',e);return [];}}
function recordEnding(n){try{var a=got();if(a.indexOf(n)<0){a.push(n);localStorage.setItem(endingsKey(),JSON.stringify(a));}}catch(e){console.error('recordEnding failed',e);}}
function paintGallery(){
try{
var box=document.getElementById('endingGallery');
if(!box){var help=document.getElementById('helpBox');if(!help||!help.parentNode)return;box=document.createElement('div');box.id='endingGallery';box.className='mt-3 text-xs text-neutral-400 border border-neutral-800 rounded p-2';help.parentNode.insertBefore(box,help.nextSibling);}
var a=got(),h='🏁 已解锁结局 '+a.length+'/12：';
for(var i=1;i<=12;i++)h+=' <span style="color:'+(a.indexOf(i)>=0?'#d8b4fe':'#555')+'">'+(a.indexOf(i)>=0?i+'·'+NAMES[i]:i+'·？？？')+'</span>';
box.innerHTML=h;}catch(e){console.error('paintGallery failed',e);}}
function onPhase(){
if(!window.S||S.over)return;
var key=S.day+'-'+PHASES[S.phaseIdx],def=SCENES[key];
if(!def||S.flags['sc_'+key])return;
setTimeout(function(){G.Modal.whenFree(function(){if(!window.S||S.over||S.flags['sc_'+key])return;show(def);});},700);}
window.G=window.G||{};
G.Scene={show:show,chatStory:chatStory,onPhase:onPhase,place:place,recordEnding:recordEnding,paintGallery:paintGallery,addEndings:addEndings};
G.SCENES=SCENES;
paintGallery();
})();
