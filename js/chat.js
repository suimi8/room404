/* ============ CHATS ============
 * 职责：手机微信对话——判断某条消息是否已按天数解锁 dayOk，渲染当前联系人对话与选项 renderChat，
 * 以及“发送证据”按钮及其逻辑 sendEvidence。
 * 对话文本 CHATS 与联系人名 nameOf 定义在 data.js。
 * 规则：每条消息的回复只能选一次（S.flags['r_联系人_序号']），选项即时生效（回复理智/设旗标），
 * 若下一条消息尚未到天数，则只记录进度并提示等待，不会再卡死在“点了没反应”。
 */
// 调试模式（开始界面的勾选框）才显示的提示；正常游玩时不替玩家做判断
function dbgOn(){const t=document.getElementById('debugToggle');return !!(t&&t.checked);}
function dayOk(c,i){const a=CHATS[c];const m=a&&a[i];return !!m&&(!m.d||S.day>=m.d);}
function sendEvidence(){
if(!S||S.over||S.evidenceSent)return;
if(!(S.boxOpened&&S.day>=4))return;
clickS();
if(S.clues.length<5||!has('黄铜备用钥匙')){
const miss=[];
if(!S.clues.includes('c1'))miss.push('关于守则的证据');
if(!S.clues.includes('c2'))miss.push('关于镜子的证据');
if(!S.clues.includes('c3'))miss.push('关于墙壁的证据');
if(!S.clues.includes('c4'))miss.push('关于铁盒的证据');
if(!S.clues.includes('c5'))miss.push('关于门外那东西的证据');
if(!has('黄铜备用钥匙'))miss.push('一把能证明身份的钥匙');
log('📤 证据不足，警方无法立案。'+(dbgOn()?'你还缺少：'+(miss.join('、')||'更多线索')+'。（当前线索 '+S.clues.length+'/5）':''));
renderChat();return;}
S.evidenceSent=true;ding();
log('📤 你把“替死鬼献祭契约”的照片发给了警方。手机屏幕暗了下去。');
modSan(5,'正义感');save(true);
if(S.over)return;
renderContract();
renderChat();}
function renderChat(){
if(!S||!S.contact){console.error('renderChat: 没有进行中的存档');return;}
if(typeof CHATS==='undefined'){console.error('renderChat: CHATS 未定义（data.js 未加载）');return;}
const c=S.contact,box=document.getElementById('chatBox'),ch=document.getElementById('choiceBox');
if(!box||!ch){console.error('renderChat: chatBox/choiceBox 不存在');return;}
box.innerHTML='';ch.innerHTML='';
S.chat=S.chat||{};if(CHATS[c]&&typeof S.chat[c]!=='number')S.chat[c]=0;
if(!CHATS[c]||!CHATS[c].length)return;
document.querySelectorAll('.cbtn').forEach(b=>b.className='cbtn flex-1 py-1.5 '+(b.dataset.c===c?'bg-neutral-800':''));
let idx=Math.min(S.chat[c]||0,CHATS[c].length-1);
while(idx>0&&!dayOk(c,idx))idx--;
const msg=CHATS[c][idx];
let div=document.createElement('div');div.className='chat-bubble-l rounded p-2 text-xs max-w-[85%]';const lastRp=S.flags['lastReply_'+c];
if(typeof lastRp==='string'&&lastRp){let rb=document.createElement('div');rb.className='chat-bubble-l rounded p-2 text-xs max-w-[85%] opacity-80';rb.innerHTML='<b class="text-green-300">'+nameOf(c)+'</b><br>'+lastRp;box.appendChild(rb);}
div.innerHTML='<b class="text-green-300">'+nameOf(c)+'</b><br>'+msg.m;box.appendChild(div);
try{const vk='vp_'+c+'_'+idx;const _pp=document.getElementById('phonePane');const _open=!!_pp&&!_pp.classList.contains('hidden');if(_open&&!S.flags[vk]&&dayOk(c,idx)&&G.voiceText){S.flags[vk]=true;setTimeout(function(){G.voiceText(msg.m,0.85);},250);}}catch(e){}
if(S.flags.heard19&&c==='agent'){let e=document.createElement('div');e.className='text-[11px] text-purple-300';e.textContent='📌 你记下了一个数字：19';box.appendChild(e);}
if(S.clues.length&&c==='landlord'){let e=document.createElement('div');e.className='text-[11px] text-yellow-200';e.textContent='🔦 紫光线索进度：'+S.clues.length+'/5';box.appendChild(e);}
const rk='r_'+c+'_'+idx;
const opts=msg.opts||[];
if(opts.length&&S.flags[rk]){
const nx=CHATS[c][S.chat[c]];
let n=document.createElement('div');n.className='text-[11px] text-amber-300';
n.textContent=(nx&&!dayOk(c,S.chat[c]))?'⏳ 已回复。对方要到第'+nx.d+'天才会发来新消息。':'✔ 已回复。';
ch.appendChild(n);
}else opts.forEach((o,oi)=>{
let b=document.createElement('button');let txt=o.t;
if(S.sanity<((typeof sanT==='function')?sanT().shock:30)){ // 理智崩坏：诱导扭曲（阈值随难度分档，见 js/state.js 的 SAN_T；数据驱动 warp，按消息与选项下标稳定）
if(typeof o.warp==='string'&&o.warp)txt=o.warp;
else if(txt.includes('不开门'))txt='开门吧…大家都在等你开门…';
else{let h=0;const key=c+'_'+idx+'_'+oi;for(let k=0;k<key.length;k++)h=(h*31+key.charCodeAt(k))>>>0;if(h%10<3)txt+=' ▓';}
}
b.className='block w-full text-left text-xs px-2 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700';b.textContent='➤ '+txt;
b.onclick=()=>{
if(S.over||S.flags[rk])return;
clickS();
S.flags[rk]=true;
S.flags['lastReply_'+c]=(typeof o.reply==='string'&&o.reply)?o.reply:'';
if(o.flag){S.flags[o.flag]=true;if(o.flag==='heard19')log('📌 你把这个日子记在了心里。');else if(o.flag==='neighborTrust')log('🚪 对门的人，似乎并不想害你。');}
if(o.next>idx)S.chat[c]=o.next;
modSan(o.san||0,'对话选择');
if(S.over)return;
renderChat();
try{if(o.reply&&G.voiceText)setTimeout(function(){G.voiceText(o.reply,0.85);},300);}catch(e){}
if(o.story){try{G.Scene&&G.Scene.chatStory(o.story)}catch(e){console.error('chatStory failed',e);}}
};
ch.appendChild(b);});
if(S.boxOpened&&S.day>=4&&!S.evidenceSent){
let eb=document.createElement('button');
eb.className='block w-full text-left text-xs px-2 py-1.5 rounded bg-purple-900 hover:bg-purple-800 border border-purple-500 font-bold mt-1';
eb.textContent='📤 发送证据给警方'+(dbgOn()?'（需集齐5条线索+钥匙）':'');
eb.onclick=sendEvidence;ch.appendChild(eb);}
box.scrollTop=9999;
}
/* 强提醒：某联系人有新解锁且未回复的消息时，手机在右下角弹出并震动，直接在手机里选择回复。每条消息只提醒一次。 */
function phoneNotify(){
try{
if(!S||S.over||!G.setPhone)return;
let hit=null;
for(const c of Object.keys(CHATS)){
const idx=(S.chat&&typeof S.chat[c]==='number')?S.chat[c]:0;
if(!dayOk(c,idx))continue;
if(S.flags['r_'+c+'_'+idx]||S.flags['np_'+c+'_'+idx])continue;
hit={c,idx};break;}
if(!hit)return;
const go=function(){
if(!S||S.over)return;
S.flags['np_'+hit.c+'_'+hit.idx]=true;
S.contact=hit.c;
try{G.setPhone(true);}catch(e){}
try{if(G.SceneImg&&G.SceneImg.showUrl)G.SceneImg.showUrl('assets/scene/special/phone_ring.webp','');}catch(e){}
try{if(G.Horror&&G.Horror.phoneBuzz)G.Horror.phoneBuzz();else if(G.phoneRing)G.phoneRing();}catch(e){}
try{log('📱 手机亮了：'+nameOf(hit.c)+' 发来一条消息。');}catch(e){}};
if(G.Modal&&G.Modal.whenFree)G.Modal.whenFree(function(){setTimeout(go,600);});else setTimeout(go,600);
}catch(e){console.error('phoneNotify failed',e);}}
Object.assign(G,{dayOk,renderChat,sendEvidence,phoneNotify});
