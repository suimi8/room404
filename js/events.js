/* ============ EVENTS ============
 * 职责：随机/条件恐怖事件表 G.EVENTS（纯数据）。由 horror.js 的 onPhase 按权重抽取。
 * 字段：{id,minDay,maxDay,phases,cond?,weight,text(HTML),san(-1~-4,扣理智幅度；正负均按扣减处理),fx,once,effect?}
 * effect（可选）：'lockAP' -> horror.js 触发时令 S.apPenalty+1（上限2）；探索/AP 消耗逻辑若读取则“本时段下一次探索多耗1AP”，不读取则无副作用。
 * 约定：san 写成负数。文案不含任何系统式提示，只描述“发生了什么”。
 * 轻度事件（|san|<=1 的小异响）设置 maxDay，Day4-5 不再抽取。
 */
window.G=window.G||{};
(function(){
var N=[0,3],NN=[21,0,3];
function E(id,minDay,maxDay,phases,weight,fx,san,once,text,cond,effect,extra){
var o={id:id,minDay:minDay,maxDay:maxDay,phases:phases,weight:weight,text:text,san:san,fx:fx,once:!!once};
if(cond)o.cond=cond;
if(effect)o.effect=effect;
if(extra){for(var k in extra)o[k]=extra[k];}
return o;}
/* 读取 flag 的宽容助手：flags 缺失时不抛错 */
function fl(S,k){return !!(S&&S.flags&&S.flags[k]);}
/* 跨夜回响：伏笔 seed_xxx 已埋下，且埋下的那一天早于今天（horror.js 触发伏笔事件时写入 flags[seed+'_day']） */
function after(name){return function(S){
if(!fl(S,'seed_'+name))return false;
var d=(S.flags&&S.flags['seed_'+name+'_day'])||0;
return d<S.day;};}
/* 突发惊吓的抽取条件：Day3~5 且理智低于分档阈值 abrupt（次数上限 2 次由 horror.js 控制）。
 * 此前写死 <60，等于简单难度和噩梦难度一样挨惊吓；现改为按难度分档：
 * easy 30（几乎不发生）/ normal 60（维持原行为）/ hard 62 / nightmare 64。 */
function sanTier(S){
try{var T=(window.G&&G.SAN_T)||null;var d=(S&&S.diff)||'normal';
return (T&&(T[d]||T.normal))||{abrupt:60};}catch(e){return {abrupt:60};}}
function lowSan(S){return !!S&&S.day>=3&&S.day<=5&&S.sanity<sanTier(S).abrupt;}
/* 遵守假规则：只读 S.flags.obeyedFakeRule（由规则机制设置） */
function obeyed(S){return fl(S,'obeyedFakeRule');}
var L=[
/* ---- Day1 起：轻微异样 ---- */
E('mirror_lag',1,5,N,10,'mirror',-2,false,
`你经过浴室门口，余光里镜中的“你”还在往前走。你已经停下了。它慢了半拍，才停住，也慢了半拍，才转过头来。`),
E('phone_self',1,5,N,9,'phone',-2,false,
`手机在桌上震了一下。来电显示是你自己的号码。你没有接，它响到第九声，自己挂断了。接着进来一条短信：<span class="blood">“我在你身后。”</span>`),
E('bed_breath',1,5,N,9,'breath',-2,false,
`床底传来呼吸声，又慢又长，很有耐心。你屏住气，那呼吸也停了——停得和你一样久。`),
E('wardrobe_eye',1,5,N,8,'lights',-3,false,
`衣柜门的缝里有一只眼睛，没有眨。你看过去，门缝里就只剩一条黑。你再移开视线，那条缝好像宽了一点。`),
E('bath_water_stop',1,3,[21,0,6],9,'whisper',-1,false,
`浴室里的水声突然停了。你整晚都没有开过水龙头。`),
E('ceiling_steps',1,5,N,9,'footsteps',-2,false,
`天花板上有脚步声，从门口一路走到你的床正上方，停住了。楼上，本来是封死的天台。`),
E('door_knob',1,5,[0,3],8,'knock',-2,false,
`防盗门的把手缓缓转到底，又缓缓回去。链锁轻轻晃了一下，像有人在试探你到底有没有睡着。`),
E('slippers_turn',1,3,[21,0,6],8,'whisper',-1,false,
`门口的拖鞋摆得整整齐齐，鞋尖对着床。鞋底沾着潮湿的泥。你记得自己放的方向是反的。`),
E('hair_sink',1,3,[21,6],7,'shake',-1,false,
`洗手池里缠着一团长长的黑发。你是短发。你把它冲走，下水口里咕噜一声，像有人咽了下口水。`),
E('fridge_bowl',1,5,[21,0,6],6,'flash',-2,true,
`冰箱里多了一只碗，你没放过。碗里的东西还冒着热气。你关上门再打开，里面空了，只剩一圈水渍，形状像一个小小的嘴。`),
E('ac_count',1,5,[3],7,'whisper',-2,false,
`空调的滴水声变慢了。滴答与滴答之间，有个很轻的声音在数数。数到“十九”，它停下了，像在等你接下一个数。`),
E('closet_ajar',1,3,NN,7,'knock',-1,false,
`衣柜门开了一指宽。你上一次关它的时候，是用肩膀顶着合上的。`),
E('dawn_birds',1,2,[6],6,'whisper',-1,false,
`天亮了，窗外的鸟叫了一声。过了几秒，又叫了一声，音调、停顿，和刚才一模一样。`),
/* ---- Day2 起：与守则、合同、墙呼应 ---- */
E('mirror_extra',2,5,N,8,'mirror',-3,true,
`镜子里，你身后站着一个人。你猛地回头——床边只有一件挂着的外套。再看镜子，那件外套根本没有挂在那里。`),
E('wall_knock',2,5,N,9,'knock',-3,false,
`你无意识地敲了两下墙，墙里<span class="blood">回敲了两下</span>。你试着敲三下，里面也敲三下，然后连着敲了十几下，越来越急，像是在求你。`),
E('mimic_voice',2,5,[3],9,'whisper',-3,false,
`门外有个熟悉的声音在学你说话。你叹气，它也叹气。你小声说“别过来”，它一字不差地，贴着门缝，对你说了一遍。`),
E('bulbs_out',2,5,N,8,'lights',-2,false,
`走廊的声控灯一盏一盏熄灭，顺着你门口的方向过来。最后一盏灭掉之前，你听见很轻的一声“嗒”，像是有什么东西踩在了地上。`),
E('peep_eye',2,5,[3],8,'flash',-3,false,
`猫眼外面亮着。那不是走廊的灯——是一只眼睛，贴在猫眼的另一头，正和你对视。你不知道它看了多久。`),
E('bath_handprint',2,5,[0,3],8,'mirror',-2,false,
`浴室镜上浮出一枚湿漉漉的手印，五指张开。你凑近看——手印是从镜子里面按出来的。`),
E('neighbor_breath',2,5,[21,0,6],7,'knock',-2,false,
`对门传来三下敲门声，然后是很长的安静。接着，有人把脸贴在了你这边的门缝上，轻轻吸了一口气。`),
E('wall_444',2,5,N,7,'shake',-3,true,
`墙皮剥落了一小块，露出里面刷白的数字：<span class="blood">444</span>。你伸手抹了一下，指缝里留下一点红色的粉末，像干掉的血。`),
E('contract_line',2,5,[21,0],7,'whisper',-2,false,
`书桌上的合同被翻到了最后一页，你没有碰过。页脚多了一行小字，墨还没干，笔迹和你的一模一样。`),
E('voice_memo',2,5,N,6,'phone',-3,false,
`手机自己开始播放录音。是你的声音，很低，很平：<span class="blood">“我不是第一个。”</span>录音的时间是明天凌晨。`),
E('bed_weight',2,5,N,8,'breath',-2,false,
`床垫另一侧缓缓下陷，像有人在床边坐下。被角被轻轻地拉了一下，又拉了一下。`),
E('shadow_taller',2,5,[3],7,'blackout',-3,false,
`灯闪了一下。再亮时，墙上多出一个没有来源的影子，比你高出一个头，肩膀朝着你的方向缓缓转了过来。`),
/* ---- Day3 起：与前任、19日、铁盒呼应 ---- */
E('july19_calendar',3,5,[0],7,'whisper',-2,true,
`手机日历自己翻到了七月。十九号那一格被涂满了红，红色还在往边上洇。你想关掉，屏幕不接受任何触碰。`,
function(S){return !!(S.flags&&S.flags.heard19)||S.day>=4;}),
E('ex_tenant_voice',3,5,N,8,'whisper',-3,false,
`耳边很近的地方，有人轻声说话：“别回头，它还没走。”那是个年轻男人的声音，很累，很哑，像是已经说了很多遍。`),
E('name_call',3,5,[3],8,'whisper',-3,false,
`隔壁有人用你最熟悉的声音，喊你的小名，叫你出来吃饭。声音那么温柔，那么近，你家人从来没来过这栋楼。`),
E('sleep_paralysis',3,5,[0],7,'breath',-3,false,
`你想翻身，却动不了。有什么东西正一寸一寸，沿着床尾爬上来，被子随着它的重量微微起伏。`),
E('box_key_cold',3,5,N,7,'footsteps',-3,false,
`口袋里的铁盒钥匙忽然冰得发痛。门外的脚步声停在了你的门口，不敲，也不走，像在等你自己把它拿出来。`,
function(S){return !!S.boxOpened||(S.inv&&S.inv.indexOf('黄铜备用钥匙')>=0);}),
E('shoes_wet',3,5,[21,0,6],6,'shake',-2,false,
`你的另一双鞋在门口，里面是湿的，像刚被人穿着走过很远的路。鞋带系成了你从来不用的结。`),
E('clothes_dance',3,5,[0],6,'lights',-2,false,
`挂在衣柜门把上的外套，无风自己晃了起来。很慢，很规律，像有人在里面一下一下地呼吸。`),
/* ---- Day4 起：强度上升，真假房东、契约 ---- */
E('wet_footprints',4,5,[0,3],8,'footsteps',-4,false,
`湿脚印从浴室一路延伸到你的脚边，每一个都是<span class="blood">脚尖朝后</span>。你低头看自己的脚——也是湿的。`,null,'lockAP'),
E('agent_ring',4,5,[0,3],7,'phone',-3,false,
`手机响了，是中介。你没接。语音留言自动播放：“亲，别紧张呀，今晚会有人替你守夜的。你听，他已经到门口了。”`),
E('landlord_double',4,5,[3],7,'knock',-4,false,
`门外同时传来两个“房东”的声音，一个在门左边，一个在门右边，说着同样的话，只差了半秒钟。`),
E('floor_whisper',4,5,N,7,'whisper',-3,false,
`床板下有很多人在小声说话，听不清内容，只能分辨出一个共同的词，反复出现，像在把某个名字传给你。`),
E('screen_selfie',4,5,[0],6,'phone',-4,true,
`手机相册里多了一张你的照片。拍摄角度来自天花板，照片里你正躺在床上，眼睛睁着。而你现在，是站着的。`,
function(S){return !!S.evidenceSent;}),
/* ---- Day4-5 新增高强度事件 ---- */
E('stair_count',4,5,[0,3],8,'footsteps',-3,false,
`楼梯间有人在上楼。你数着：一层、二层、三层。第四层的台阶，他踩得极稳，没有停。可这栋楼的楼梯，只通到三层。`),
E('peep_reflect',4,5,[3],8,'flash',-4,false,
`你把眼睛凑近猫眼。走廊里站着一个人，背对着你，穿着你今天穿的那件外套。他的后脑勺上，有一只和你一样的耳坠。`,null,'lockAP'),
E('tap_red',4,5,N,7,'mirror',-3,false,
`水龙头自己拧开了。流出来的水先是清的，接着变得温热，最后是一股铁锈味的暗红。水槽里的水位在涨，漫过了你看不见的东西的手腕。`),
E('sheet_drag',4,5,[0,3],8,'breath',-4,false,
`床单一点点被往床下拖。你抓住它，对面的力道立刻松了。然后你听见床底下有人笑了一声，把你抓过的那一小块，拽了回去。`,null,'lockAP'),
E('door_other_side',4,5,[3],8,'knock',-4,false,
`门板从外面被人靠住了。你听得见衣料摩擦的声音，还有一个人在慢慢滑坐下去。他坐在门口，背抵着门，和你背抵着的，是同一块木头。`),
E('wall_palms',4,5,N,7,'shake',-3,false,
`整面墙同时凸起无数只手掌的形状，一排一排，高低不一。最靠近你的那只，正对着你的掌心，指节在微微弯曲，要和你十指相扣。`),
E('clock_wrong',4,5,[0,3],6,'lights',-3,false,
`手机上的时间跳到了你还没经历的几点。你退出重进，它又变回来。这时楼道里传来整点的钟声，响了四下，比应有的次数多了一下。`),
E('shoe_full',4,5,[21,0,6],7,'whisper',-3,false,
`你的拖鞋里各塞着一只手掌大小的白纸人，眉眼画得潦草，嘴却涂得很红。你把它们扔进垃圾桶，转身的瞬间，听见它们爬出来的声音。`),
E('voice_inside',4,5,[3],8,'whisper',-4,false,
`门外有人在读你签过的合同，一条一条，声音正是你自己的。读到第五条，他停下来，问：“这一条，你确定你读过吗？”`),
E('bed_seen',5,5,[0,3],8,'blackout',-4,false,
`灯灭的前一秒，你看见床上躺着一个人，盖着你的被子，脸朝着天花板。灯亮起来，床上只有一个凹下去的人形，还是温的。`,null,'lockAP'),
E('count_down',5,5,N,7,'whisper',-3,false,
`有人在隔壁倒数。十、九、八……你听着它一路数到一。什么也没有发生。然后，数数声从你的头顶重新开始：十、九、八……`),
/* ---- Day5：终局 ---- */
E('mirror_broken_smile',5,5,[0,3],8,'mirror',-4,true,
`碎裂的镜面里，每一块碎片都映着同一张笑着的脸。只有你，没有笑。`),
E('one_more',5,5,[0,3],8,'whisper',-3,false,
`楼里所有的声音同时安静下来。有人在墙里很轻很轻地说：“还差一个。”`),
E('lights_all',5,5,N,7,'blackout',-3,false,
`整栋楼的灯在同一瞬间灭了。黑暗里，有无数人在同时调整呼吸，让它和你的呼吸一致。`),

/* ---- 异化日常物件（tag:'daily'）：03:00 优先抽取。没有怪声，只有一件东西不对劲 ---- */
E('daily_cup',3,5,[3],9,'whisper',-2,false,
`床头的水杯是满的。你睡前明明喝光了。杯沿上有一圈口红印，颜色你从没用过，水面还在一圈一圈地晃。`,null,null,{tag:'daily'}),
E('daily_slipper',3,5,[3],9,'shake',-2,false,
`拖鞋被摆到了床沿下，鞋尖朝上，像有人刚从床上下来。你把手伸进去，鞋里是温的，鞋跟压出的凹痕比你的脚小一圈。`,null,null,{tag:'daily'}),
E('daily_takeout',3,5,[3],9,'knock',-3,false,
`门把手上挂着一袋外卖，你没点过。袋口扎得很紧，里面有筷子碰碗沿的声音，一下，一下。小票上的收件人写着：<span class="blood">周明远</span>。`,function(S){return !fl(S,'refusedDelivery');},null,{tag:'daily'}),
E('daily_charger',3,5,[3],8,'phone',-2,false,
`充电线插在床头，手机却在你手里。线头那端亮着，没有接任何东西，墙上的电量图标却一格一格往上涨，涨满了，才灭。`,null,null,{tag:'daily'}),
E('daily_toothbrush',3,5,[3],7,'whisper',-2,false,
`牙刷是湿的，刷毛朝外，歪向另一边。你昨晚刷完，是立着放进杯子里的。杯里多了一圈泡沫，泡沫上浮着一根头发。`,null,null,{tag:'daily'}),

/* ---- 突发惊吓（kind:'abrupt'）：一两句截断短句，无铺垫、无反转。整局最多2次，Day3~5 且理智<60 ----
 * 次数由 horror.js 以 S.flags.abruptCount 控制；这里的 cond 只负责日期与理智。 */
E('ab_nails',3,5,[0,3],3,'knock',-3,false,
`床底下，有人在咬指甲。`,lowSan,null,{kind:'abrupt'}),
E('ab_toilet',3,5,[0,3],3,'whisper',-3,false,
`有人从马桶里，叫了你的名字。`,lowSan,null,{kind:'abrupt'}),
E('ab_shadow',3,5,[0,3],3,'blackout',-4,false,
`灯还亮着。你没有影子。`,lowSan,null,{kind:'abrupt'}),
E('ab_ear',3,5,[0,3],3,'breath',-3,false,
`耳后，有人笑了一声。`,lowSan,null,{kind:'abrupt'}),
E('ab_door',3,5,[0,3],3,'flash',-4,false,
`门不是你关的。`,lowSan,null,{kind:'abrupt'}),
E('ab_screen',3,5,[0,3],3,'phone',-3,false,
`手机屏幕里，你的身后，有人。`,lowSan,null,{kind:'abrupt'}),
E('ab_eighth',3,5,[0,3],3,'whisper',-3,false,
`第八个。……不对，是你。`,lowSan,null,{kind:'abrupt'}),
E('ab_wall_teeth',3,5,[0,3],3,'shake',-4,false,
`墙里有牙。`,lowSan,null,{kind:'abrupt'}),

/* ---- 跨夜伏笔与回响：seed 事件触发时由 horror.js 写 flags.seed_xxx 与 seed_xxx_day；回响事件读取后才可抽到 ---- */
/* 1 押金 */
E('seed_deposit',2,3,[21,0],7,'whisper',-1,true,
`抽屉里压着一张押金收条，你没见过。金额栏是空的，付款人一栏写着“周明远”，日期是明天。`,null,null,{seed:'deposit'}),
E('echo_deposit',3,5,[0,3],9,'phone',-3,true,
`手机进来一条银行短信：“您的押金已被取走，本月第八笔。”你翻出抽屉里那张收条，对着灯看。那不是收据，是领取单。前面七个人的押金，早就被领走了。`,after('deposit')),
/* 2 楼梯粉笔 */
E('seed_stairs',1,3,[21,6],7,'footsteps',-1,true,
`楼梯拐角的墙上有一排粉笔竖线，数不全，到你这一层的位置戛然而止。你下楼时又看了一眼，粉末落在栏杆上，还是潮的。`,null,null,{seed:'stairs'}),
E('echo_stairs',3,5,[0,3],9,'knock',-3,true,
`你开门看了一眼楼梯间。粉笔线数全了，整整七道。第八道画在你的门框上，粉末落在你的鞋面。那排线不是记数，是在排队。`,after('stairs')),
/* 3 水渍多一圈 */
E('seed_waterring',1,3,[21,6],7,'shake',-1,true,
`天花板角上有一圈淡黄的水渍，像茶杯底留下的印子。入住那天，那里还是白的。`,null,null,{seed:'waterring'}),
E('echo_waterring',2,5,[0,3],9,'whisper',-3,true,
`水渍又多了一圈，两圈叠着，圆心正对你的枕头。你举起手比了比，两圈之间的距离，刚好是一个人的肩宽。那不是渗水，是有人一夜一夜地趴在上面。`,after('waterring')),
/* 4 墙里敲三下 */
E('seed_knock3',2,3,[0],7,'knock',-1,true,
`隔壁的墙里敲了三下，停住，像在等人应声。你没有回。`,null,null,{seed:'knock3'}),
E('echo_knock3',3,5,[3],9,'knock',-3,true,
`墙里今晚只敲了两下，然后什么也没有。你忽然懂了：上一回的三下，是在问“有人吗”。今晚的两下，是在说“记住了，你没应”。`,after('knock3')),

/* ---- 遵守假规则的后果（obey:true）：只读 S.flags.obeyedFakeRule，由规则机制设置 ---- */
E('obey_count',3,5,N,8,'whisper',-3,false,
`你照那条规则做了。现在每次关灯，黑暗里都有一个声音替你数完剩下的，数到你没数的那一个，才停。`,obeyed,null,{obey:true}),
E('obey_strike',3,5,N,8,'lights',-3,true,
`墙上的守则，有一条被划掉了。划痕是新的，墨还没渗进纸里。你认得那条，是你照做过的那一条。划痕下面多出一行：<span class="blood">谢谢配合。</span>`,obeyed,null,{obey:true}),
E('obey_door',4,5,[0,3],8,'knock',-4,false,
`门外的人说：“多亏你按我说的做了。”他没有再敲门，只是从门缝里递进来一张纸。那是你昨晚照做时，在床头写下的东西，字迹还是你的。`,obeyed,'lockAP',{obey:true}),
/* ---- 玩家此前选择（flag）带来的回响：改变事件触发条件 ---- */
E('echo_bun',3,5,[0,3],6,'whisper',-2,true,
`冰箱最下层又多了一样东西，用旧报纸包着，还是温的。你不敢拆。报纸的中缝，印着一只缺了口的包子。`,
function(S){return fl(S,'oldHeFood');}),
E('echo_talked',2,5,[3],6,'whisper',-3,false,
`门外有节奏地敲着。每一下之间的间隔，都和你那天隔着门说话时，它学你说话的节奏，一模一样。`,
function(S){return fl(S,'talkedDoor');}),
E('echo_recited',5,5,[3],8,'knock',-4,true,
`门外有人背对着门，用你那天念砸了的调子，把那段话完整地念了一遍。一个字都没有错。`,
function(S){return fl(S,'rentRecitedNaked');}),
E('echo_knockcode',4,5,[3],5,'knock',-1,false,
`你背靠着门，听见墙里传来一下一下拖动重物的声音，从你的门口，一路拖向走廊尽头。跟着，门外那湿漉漉的脚步声，也朝那边去了。`,
function(S){return fl(S,'knockCode');}),

/* ---- D4-D5 补充：时段恐怖事件链 ----
 * 链A 假规则：caughtRuleChange / obeyedFakeRule
 */
E('rule_shadow',4,5,[21,0],7,'whisper',-3,false,
`守则摊在桌上，被你指出的那一条下面，洇出了一道新的墨痕，还在慢慢变宽，像有人在纸的背面写字。`,
function(S){return fl(S,'caughtRuleChange');}),
E('rule_glance',4,5,[0,3],7,'lights',-4,true,
`守则的最后多了一条你没见过的。你一个字一个字地读，越读越熟，那字迹，像你自己的。`,
function(S){return fl(S,'caughtRuleChange');}),
E('obey_sign',4,5,[3],8,'shake',-4,false,
`墙上被划掉的那条旁边，多了一个指印。五指张开，纹路清晰，不是你的手。`,
function(S){return fl(S,'obeyedFakeRule');}),
E('obey_watch',5,5,[0,3],7,'breath',-4,false,
`门外很轻地说：“你做得很好。就快结束了。”它没有敲门，像是在给你的最后一次表现打分。`,
function(S){return fl(S,'obeyedFakeRule');}),
/* 链B 邻居与墙：neighborTrust / wallKnock / knockCode */
E('neighbor_wallmsg',4,5,[21,0],7,'knock',-3,true,
`墙里传来指甲刮擦的声音，很慢，很有耐心。你在墙上找到一道湿痕，划拉出来的笔画你认不全，只认得出最前面的两个：救、我。`,
function(S){return fl(S,'neighborTrust');}),
E('neighbor_gone',4,5,[0,3],8,'footsteps',-4,true,
`对门一整夜没有声音。你才发现，这栋楼里所有让你发毛的动静里，你唯一习惯了、甚至盼着的，是隔壁那一个。`,
function(S){return fl(S,'neighborTrust');}),
E('wall_help',4,5,[3],8,'knock',-3,false,
`你把那串暗号敲给了墙。墙里回敲的，是同一串，只是每一下都慢了很多，像有人用尽了最后的力气。`,
function(S){return fl(S,'wallKnock')&&!fl(S,'knockCode');}),
E('knock_answer',5,5,[0,3],6,'knock',-2,false,
`今晚门外什么也没有来。墙里只敲了三下，不轻不重，敲完就安静了。墙那头有人隔着墙，陪你把这一夜听完了。`,
function(S){return fl(S,'knockCode');}),
E('neighbor_last',5,5,[21],7,'whisper',-3,true,
`门缝下塞进来一张纸条，字迹你认得，是对门的：“别开今晚的门。无论谁敲。”纸的边缘是湿的。`,
function(S){return fl(S,'neighborTrust');}),
/* 链C 契约：signed / contractOriginal */
E('contract_warm',4,5,[21,0],7,'breath',-3,false,
`合同你收进了抽屉最底层。半夜你去摸了一次，纸是温的。又摸了一次，还是温的，温度和一只刚刚收回去的手背一样。`,
function(S){return fl(S,'signed');}),
E('contract_names',4,5,[0,3],8,'whisper',-4,false,
`契约原件上的指印在黑暗里一个一个泛出暗红。你数了数，一共七个。第七个是新的，红得发亮，还湿着，位置刚好留给了掌心最大的那块。`,
function(S){return fl(S,'contractOriginal');}),
E('sign_pressure',4,5,[3],8,'phone',-4,false,
`中介发来消息：“指印今晚就要按的哦，纸都替您铺好啦。”你桌上确实多了一张白纸。纸角有一枚旧的、暗红的印，边缘已经开始发黑。`,
function(S){return S.flags.signed!==true;}),
E('contract_echo',5,5,[0,3],8,'mirror',-4,true,
`镜子里，你朝你伸出手。那只手的掌心里托着那份合同，指印的位置，不偏不倚，正对着你的胸口。`,
function(S){return fl(S,'signed');}),
/* 链D 镜子：mirrorGaze（计数） */
E('mirror_wait',4,5,[0,3],7,'mirror',-3,false,
`你没有走近浴室，镜子先照了你。镜面从里面蒙上一层雾，一圈一圈的，像有人贴得很近，把它哈出来的。`,
function(S){return (S.flags.mirrorGaze||0)>=1;}),
E('mirror_swap',5,5,[3],8,'mirror',-4,true,
`你眨了眼。镜子里那个没有眨。它只是安安静静地等你眨完，才慢慢地、慢慢地合上眼。`,
function(S){return (S.flags.mirrorGaze||0)>=2;}),
/* 链E 证据：evidenceSent */
E('evidence_hush',4,5,[21,0],7,'phone',-3,false,
`手机自己放出了你发出的那条消息，用你自己的声音念了一遍：“都记下来了。”念完的瞬间，整层楼的灯同时闪了一下，像有什么东西，听见了。`,
function(S){return !!S.evidenceSent;}),
E('evidence_hunt',5,5,[0,3],8,'footsteps',-4,false,
`门外的脚步声在找东西。抽屉、床底、墙缝，每一个角落都被翻过一遍，翻得很仔细，也很有礼貌。它只翻你的门外。`,
function(S){return !!S.evidenceSent;}),
E('evidence_watch',5,5,[3],7,'flash',-3,false,
`前置摄像头自己亮了一下就灭了。相册里多出一张全黑的照片，角落里有一个模糊的人影，举着手机，和你举的角度一模一样。`,
function(S){return !!S.evidenceSent;}),
/* 链F 新的跨夜伏笔与回响 */
E('seed_corridor',2,3,[21,6],6,'footsteps',-1,true,
`走廊尽头传来拖动什么东西的声音，走两下，停一下。再响的时候，停的位置比刚才近了一点。`,null,null,{seed:'corridor'}),
E('echo_corridor',4,5,[0,3],9,'knock',-4,true,
`拖动声今晚停在了你的门口。你贴着门听，那东西被人轻轻地立了起来，靠在门板上，和你背抵着门的时候，一样沉。`,after('corridor')),
/* 链G 日期：heard19 */
E('ring_19',4,5,[0],7,'phone',-3,false,
`手机只响了一下就停了。通知栏里多出一条日历提醒，你从来没建过：“7月19日，还差一个。”`,
function(S){return fl(S,'heard19');}),
/* 无条件补充：覆盖各时段的常规异样 */
E('kettle_cold',4,5,[21],7,'whisper',-2,false,
`烧水壶自己响了一声，跳了闸。你倒出来的水是凉的。水面上接住一个瘦长的人影，晃了晃，才散开。`),
E('hallway_hum',4,5,[21,6],6,'breath',-2,false,
`走廊里有人在哼歌，调子很熟。你跟着哼了半句才想起来，那是你小时候哄自己睡觉用的那首。它停了，等你接着哼。`),
E('curtain_breathe',4,5,[6],7,'lights',-2,false,
`天蒙蒙亮。窗帘朝着屋里鼓起一个完整的人形，肩膀、腰、腿，都在。三秒之后，布落了下去，像那个人终于肯走了。`),
E('ceiling_low',5,5,[0,3],7,'blackout',-3,false,
`天花板比白天低了一截。你踮脚比了比，低下去的这一截，刚好是你站起来时，头的高度。`),
E('breath_last',5,5,[6],8,'breath',-3,false,
`天亮了。屋子里那道呼吸声没有散，只是放得很轻很轻，轻得像在等你先开口，说一句“明天见”。`)
];
G.EVENTS=L;
})();
