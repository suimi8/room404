/* ============ AUDIO ============
 * 职责：全部 WebAudio 音效与心跳定时器（initAudio/startDrone/beep/ding/clickS/buzz/knock/heartbeat/scare/startHeart/stopHeart），
 * 以及静音开关 setMute。所有声音经 master 增益 -> DynamicsCompressor -> destination 输出，静音时 master 置 0。
 * 新增：lockFail()（低频闷响）、lockOpen()（先静默一拍再清脆声），供 lock.js 调用；同时挂在 G 与 G.Audio 上。
 * 心跳随理智加速（1.6s -> 0.7s），并在 body 上写 CSS 变量 --heart-ms 与类 .san-pulse，供红边脉动动画使用。
 * 页面隐藏时 AC.suspend，可见时 resume。
 */
let AC=null,heartTimer=null,master=null,comp=null,muted=false,droneTimer=null,droneNodes=null,noiseBuf=null;
let sampleBus=null,sampleLp=null,hbLoopSrc=null,hbLoopGain=null,hbLoopLp=null,samplesTried=false;const samples={},loops={},SAMPLE_FILES=[['dripA','assets/audio/drip_shortly.mp3'],['dripB','assets/audio/drip_reversed.mp3'],['heartbeat','assets/audio/heartbeat_11wks.ogg'],
['knock','assets/audio/knock_bathroom_door.mp3'],['lock','assets/audio/door_lock_unlock.mp3'],['jiggle','assets/audio/doorknob_jiggle.mp3'],['creak','assets/audio/door_creak_long.mp3'],['squeak','assets/audio/door_wood_squeak.mp3'],
['floor','assets/audio/floorboard_creak.mp3'],['scrape','assets/audio/board_scrape_drag.mp3'],['hum','assets/audio/fluorescent_ballast_hum.mp3'],['room','assets/audio/room_tone_faint_fan.mp3'],
['drone','assets/audio/drone_otamotone_wow.mp3'],['presence','assets/audio/tone_presence_loop.mp3'],['whoosh','assets/audio/whoosh_slow_low.mp3'],['flute','assets/audio/eerie_flute_squeal.mp3'],
['whisper','assets/audio/whisper_mcu.mp3'],['scream','assets/audio/woman_terrified_scream.mp3'],['breath','assets/audio/breathing_deep.mp3'],['pant','assets/audio/panting_slow.mp3'],
['vib','assets/audio/phone_vibration.mp3'],['dial','assets/audio/rotary_phone_dial.mp3'],['gurgle','assets/audio/drain_gurgle.mp3'],['motor','assets/audio/massager_low_motor_purr.mp3'],
['bulb','assets/audio/lightbulb_pop_shatter.mp3'],['tick','assets/audio/clock_tick_grandfather_loop.mp3'],['arcs','assets/audio/electrical_arcs_zaps.mp3']];
try{muted=localStorage.getItem('room404_mute')==='1';}catch(e){}
function curS(){try{return (typeof S!=='undefined')?S:null;}catch(e){return null;}}
function out(){return master||(AC&&AC.destination);}
/* 声像：StereoPanner 不可用时返回 null，调用方直接连 out() */
function panNode(p){if(!AC||!AC.createStereoPanner||!p)return null;try{const n=AC.createStereoPanner();n.pan.value=Math.max(-1,Math.min(1,p));n.connect(out());return n;}catch(e){return null;}}
function initAudio(){
if(AC){if(AC.state==='suspended'){try{AC.resume();}catch(e){}}return;}
try{
AC=new (window.AudioContext||window.webkitAudioContext)();
master=AC.createGain();master.gain.value=muted?0:1;
if(AC.createDynamicsCompressor){
comp=AC.createDynamicsCompressor();
try{comp.threshold.value=-18;comp.knee.value=24;comp.ratio.value=6;comp.attack.value=0.004;comp.release.value=0.2;}catch(e){}
master.connect(comp);comp.connect(AC.destination);
}else{master.connect(AC.destination);}
if(AC.state==='suspended'){try{AC.resume();}catch(e){}}
startDrone();loadSamples();loadVoiceIndex();
}catch(e){console.error('[Audio] init failed',e);AC=null;master=null;comp=null;}}
/* 真实采样（assets/audio，来源见 assets/CREDITS.md）：AC 创建后（首次交互）才加载；任何失败都静默，继续使用合成音效 */
function loadSamples(){
if(!AC||samplesTried)return;samplesTried=true;
try{sampleLp=AC.createBiquadFilter();sampleLp.type='lowpass';sampleLp.frequency.value=5000;sampleBus=AC.createGain();sampleBus.gain.value=0.6;sampleLp.connect(sampleBus);sampleBus.connect(out());}catch(e){sampleBus=null;return;}
/* 分两批：小文件立即加载；大文件（>250KB）延后 6 秒、逐个加载，避免首屏抢带宽 */
const HEAVY={whisper:1,arcs:1,room:1,pant:1,dial:1,knock:1,squeak:1,gurgle:1,scrape:1,hum:1};
function loadOne(f,next){
try{fetch(f[1]).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();})
.then(function(b){return new Promise(function(ok,no){var p=AC.decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no);});})
.then(function(buf){samples[f[0]]=buf;}).catch(function(){}).then(function(){if(next)next();});}catch(e){if(next)next();}}
SAMPLE_FILES.forEach(function(f){if(!HEAVY[f[0]])loadOne(f);});
setTimeout(function(){const q=SAMPLE_FILES.filter(function(f){return HEAVY[f[0]];});
(function go(){const f=q.shift();if(f)loadOne(f,go);})();},6000);}
/* playSample(key,音量,变速,声像,起点秒,时长秒)：给定时长时截取片段并做淡入淡出（长素材只取一段） */
function playSample(k,v,rate,pan,off,dur){
if(!AC||!sampleLp||!samples[k])return false;
try{const b=samples[k],s=AC.createBufferSource(),g=AC.createGain(),t=AC.currentTime;s.buffer=b;s.playbackRate.value=rate||1;
const vol=v||0.5;
if(dur){const o=(off===undefined||off===null)?Math.random()*Math.max(0,b.duration-dur):off;
g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(0.08,dur*0.2));g.gain.setValueAtTime(vol,t+Math.max(0.1,dur*0.7));g.gain.linearRampToValueAtTime(0.0001,t+dur);
s.connect(g);const p=panNode(pan);if(p)g.connect(p);else g.connect(sampleLp);s.start(t,o,dur);return true;}
g.gain.value=vol;s.connect(g);const p=panNode(pan);if(p)g.connect(p);else g.connect(sampleLp);s.start(t,off||0);return true;}catch(e){return false;}}
/* 环境循环层（灯管嗡鸣/房间底噪）：目标增益随天数与理智变化，缓慢过渡；未加载则跳过 */
function ambLoop(k,target,freq){
if(!AC||!samples[k])return;
try{const t=AC.currentTime;let L=loops[k];
if(!L&&target>0){const s=AC.createBufferSource(),lp=AC.createBiquadFilter(),g=AC.createGain();s.buffer=samples[k];s.loop=true;lp.type='lowpass';lp.frequency.value=freq||1200;g.gain.value=0;s.connect(lp);lp.connect(g);g.connect(out());s.start(0,Math.random()*Math.max(0,samples[k].duration-1));L=loops[k]={g:g,lp:lp};}
if(L){L.g.gain.setTargetAtTime(target,t,3);if(freq)L.lp.frequency.setTargetAtTime(freq,t,3);}}catch(e){}}
/* 心跳采样循环：理智<50 时低通闷响渐强；其余时间静音 */
function hbLoopTick(san){
if(!AC||!sampleLp||!samples.heartbeat)return;
try{
const t=AC.currentTime,target=san<50?0.35*(50-san)/50:0;
if(!hbLoopSrc&&target>0){hbLoopSrc=AC.createBufferSource();hbLoopSrc.buffer=samples.heartbeat;hbLoopSrc.loop=true;hbLoopLp=AC.createBiquadFilter();hbLoopLp.type='lowpass';hbLoopLp.frequency.value=260;hbLoopGain=AC.createGain();hbLoopGain.gain.value=0;hbLoopSrc.connect(hbLoopLp);hbLoopLp.connect(hbLoopGain);hbLoopGain.connect(out());hbLoopSrc.start();}
if(hbLoopGain)hbLoopGain.gain.setTargetAtTime(target,t,2);
if(sampleLp)sampleLp.frequency.setTargetAtTime(5000-3200*Math.min(1,Math.max(0,(100-san)/100)),t,3);
}catch(e){}}
/* 底噪：锯齿+正弦经低通，慢速 LFO 调制截止频率；随天数/理智缓慢变化 */
function startDrone(){
if(!AC||droneNodes)return;
try{
const o1=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),lp=AC.createBiquadFilter();
o1.type='sawtooth';o1.frequency.value=55;o2.type='sine';o2.frequency.value=55.7;
lp.type='lowpass';lp.frequency.value=220;lp.Q.value=2;
g.gain.value=0.035;
o1.connect(lp);o2.connect(lp);lp.connect(g);g.connect(out());
const lfo=AC.createOscillator(),lg=AC.createGain();
lfo.type='sine';lfo.frequency.value=0.07;lg.gain.value=80;lfo.connect(lg);lg.connect(lp.frequency);
o1.start();o2.start();lfo.start();
droneNodes={o1,o2,g,lp,lfo};
if(droneTimer)clearInterval(droneTimer);
droneTimer=setInterval(droneTick,4000);droneTick();
}catch(e){console.error('[Audio] drone failed',e);}}
function droneTick(){
if(!AC||!droneNodes)return;
const s=curS();const day=(s&&s.day)||1,san=(s&&typeof s.sanity==='number')?s.sanity:100;
const t=AC.currentTime,k=Math.min(1,Math.max(0,(100-san)/100));
try{
droneNodes.g.gain.setTargetAtTime(0.03+0.012*(day-1)+0.03*k,t,3);
droneNodes.o1.frequency.setTargetAtTime(55-1.5*k,t,4);
droneNodes.o2.frequency.setTargetAtTime(55.7+0.5*(day-1)+1.2*k,t,4);
droneNodes.lp.frequency.setTargetAtTime(180+60*(day-1)+160*k,t,4);
droneNodes.lfo.frequency.setTargetAtTime(0.06+0.04*k,t,4);
}catch(e){}
hbLoopTick(san);
ambLoop('room',0.05+0.02*(day-1),900+500*k);
ambLoop('hum',day>=2?0.015+0.012*(day-2)+0.03*k:0,2500);
ambLoop('motor',day>=4?0.02+0.05*k:0,300);
/* 环境音阈值随难度分档（此前写死 45 / 30，等于简单难度和噩梦难度一样在喘）：
 * breath  easy 40 / normal 45 / hard 55 / nightmare 65
 * whisper easy 25 / normal 30 / hard 45 / nightmare 55 */
const AT=(typeof sanT==='function')?sanT():{breath:45,whisper:30};
if(san<AT.breath&&Math.random()<0.12)playSample('breath',0.14,0.85+Math.random()*0.2,(Math.random()<0.5?-1:1)*0.7);
if(san<AT.whisper&&Math.random()<0.1)playSample('whisper',0.1,1,(Math.random()<0.5?-1:1)*0.6,undefined,3.5);
if(day>=3&&Math.random()<0.06)playSample('floor',0.2,0.9+Math.random()*0.2,(Math.random()<0.5?-1:1)*0.8);
if(Math.random()<0.35)playSample(Math.random()<0.5?'dripA':'dripB',0.18+0.12*k,0.9+Math.random()*0.2,(Math.random()<0.5?-1:1)*(0.2+Math.random()*0.6));}
/* beep：6~8ms 起音包络，避免点击爆音 */
function beep(f,d,type='sine',v=0.15,pan){
if(!AC)return;
// 参数兜底：频率/时长/音量一旦是 NaN 或 Infinity，写进 AudioParam 会抛
// "The provided float value is non-finite"，并中断整条音效链（真浏览器实测过）。
if(!isFinite(f)||f<=0)f=440;
if(!isFinite(d)||d<=0)d=0.1;
if(!isFinite(v)||v<0)v=0;
if(AC.state==='suspended'){try{AC.resume();}catch(e){}}
try{
const t0=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
o.type=type;o.frequency.value=f;
const a=Math.min(0.008,d*0.4);
g.gain.setValueAtTime(0.0001,t0);
g.gain.linearRampToValueAtTime(Math.max(0.0002,v),t0+a);
g.gain.exponentialRampToValueAtTime(0.0001,t0+Math.max(d,a+0.01));
o.connect(g);
const p=panNode(pan);
g.connect(p||out());
o.start(t0);o.stop(t0+Math.max(d,a+0.01)+0.02);
}catch(e){console.error('[Audio] beep',e);}}
function ding(){beep(880,0.15);setTimeout(()=>beep(1320,0.2),120);}
function clickS(){beep(2400,0.05,'square',0.06);}
/* 噪声 Buffer 缓存：一次生成 2 秒白噪，之后用 loop/offset 复用 */
function getNoise(){
if(!AC)return null;
if(noiseBuf&&noiseBuf.sampleRate===AC.sampleRate)return noiseBuf;
const n=Math.floor(AC.sampleRate*2),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);
for(let i=0;i<n;i++)a[i]=Math.random()*2-1;
noiseBuf=b;return b;}
function noiseSrc(){const s=AC.createBufferSource();s.buffer=getNoise();s.loop=true;return s;}
function buzz(){
if(!AC)return;
playSample('vib',0.25,1,0,0);
try{
const t0=AC.currentTime,s=noiseSrc(),f=AC.createBiquadFilter(),g=AC.createGain();
f.type='highpass';f.frequency.value=3000;
g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.3,t0+0.008);g.gain.linearRampToValueAtTime(0.0001,t0+0.4);
s.connect(f);f.connect(g);g.connect(out());s.start(t0,Math.random()*1.5);s.stop(t0+0.42);
}catch(e){console.error('[Audio] buzz',e);}
beep(120,0.4,'sawtooth',0.08);}
function knock(){
if(!AC)return;
const pan=(Math.random()<0.5?-1:1)*(0.3+Math.random()*0.5);
playSample('knock',0.3,1,pan,undefined,2.2);
[0,0.35,0.7].forEach(t=>{setTimeout(()=>{if(!AC)return;
try{
const t0=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
o.type='sine';o.frequency.setValueAtTime(90,t0);o.frequency.exponentialRampToValueAtTime(35,t0+0.3);
g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.6,t0+0.006);g.gain.exponentialRampToValueAtTime(0.001,t0+0.35);
o.connect(g);const p=panNode(pan);g.connect(p||out());o.start(t0);o.stop(t0+0.4);
}catch(e){}
},t*1000);});}
/* heartbeat(s)：s 为强度倍率（默认1，保持原签名兼容）；s>1 时加一层低频重击与第二拍余震 */
function heartbeat(s){s=(typeof s==='number'&&s>0)?s:1;const v=Math.min(0.9,0.5*s);beep(55,0.18,'sine',v);setTimeout(()=>beep(50,0.22,'sine',v),280);if(s>1){setTimeout(()=>tn(42,0.3,'sine',Math.min(0.7,0.3*s),0,30),20);setTimeout(()=>tn(38,0.35,'sine',Math.min(0.7,0.28*s),0,28),300);}}
function scare(){if(!AC)return;playSample(Math.random()<0.5?'scream':'flute',0.22,0.9+Math.random()*0.2,0,0,2.5);beep(200,0.6,'sawtooth',0.4);beep(60,0.8,'square',0.3);knock();}
/* 心率：理智<40 起跳，间隔 1600ms（san=40）线性加速到 700ms（san=0）；用 setTimeout 链以便每拍重算 */
function heartMs(){const s=curS();const san=(s&&typeof s.sanity==='number')?s.sanity:100;const T=(typeof sanT==='function')?sanT():{beat:40};const k=Math.min(1,Math.max(0,(T.beat-san)/T.beat));return Math.round(1600-900*k);}
function setPulse(on,ms){
try{const b=document.body;if(!b)return;b.classList.toggle('san-pulse',!!on);if(on)b.style.setProperty('--heart-ms',ms+'ms');else b.style.removeProperty('--heart-ms');}catch(e){}}
function startHeart(){
stopHeart();
const tick=()=>{
const s=curS();
const BT=(typeof sanT==='function')?sanT().beat:40;if(s&&!s.over&&typeof s.sanity==='number'&&s.sanity<BT){const ms=heartMs();setPulse(true,ms);heartbeat();heartTimer=setTimeout(tick,ms);}
else{setPulse(false);heartTimer=setTimeout(tick,1000);}
};
heartTimer=setTimeout(tick,1000);}
function stopHeart(){if(heartTimer){clearTimeout(heartTimer);heartTimer=null;}setPulse(false);}
function setMute(m){
muted=(m===undefined)?!muted:!!m;
if(master){try{master.gain.value=muted?0:1;}catch(e){}}
try{localStorage.setItem('room404_mute',muted?'1':'0');}catch(e){}
const b=document.getElementById('btnMute');
if(b){b.textContent=muted?'🔇':'🔊';b.setAttribute('aria-pressed',muted?'true':'false');b.setAttribute('aria-label',muted?'取消静音':'静音');}
return muted;}
function isMuted(){return muted;}
/* ---- 恐怖演出用合成音效（全部经 out()/master，静音时增益为0；AC 为空时静默返回） ---- */
/* tn：带包络的振荡器。f起始频率,d时长,type波形,v音量,delay延迟秒,endF可选终止频率,pan可选声像 */
function tn(f,d,type,v,delay,endF,pan){if(!AC)return;try{const t0=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t0);if(endF)o.frequency.exponentialRampToValueAtTime(Math.max(1,endF),t0+d);g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v,t0+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);o.connect(g);const p=panNode(pan);g.connect(p||out());o.start(t0);o.stop(t0+d+0.02);}catch(e){}}
/* nz：滤波噪声（复用缓存噪声 Buffer）。d时长,ft滤波类型,f中心频率,q,v音量,delay,f2可选扫频终点,pan可选声像 */
function nz(d,ft,f,q,v,delay,f2,pan){if(!AC)return;try{const s=noiseSrc(),fl=AC.createBiquadFilter();fl.type=ft;const t0=AC.currentTime+(delay||0);fl.frequency.setValueAtTime(f,t0);if(f2)fl.frequency.linearRampToValueAtTime(f2,t0+d);fl.Q.value=q||1;const g=AC.createGain();g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v,t0+d*0.4);g.gain.linearRampToValueAtTime(0.0001,t0+d);s.connect(fl);fl.connect(g);const p=panNode(pan);g.connect(p||out());s.start(t0,Math.random()*1.5);s.stop(t0+d+0.02);}catch(e){}}
function whisperSound(){if(!AC)return;playSample('whisper',0.12,1,(Math.random()<0.5?-1:1)*0.6,undefined,3.5);nz(1.7,'bandpass',1800,6,0.14,0,1100);nz(1.3,'bandpass',2600,8,0.08,0.55,1900);nz(0.9,'bandpass',900,4,0.06,1.2,700);}
function breathSound(){if(!AC)return;playSample('breath',0.18,0.9+Math.random()*0.15,(Math.random()<0.5?-1:1)*0.5);nz(1.3,'bandpass',520,2,0.12,0,380);nz(1.6,'bandpass',420,2,0.14,1.7,260);}
/* 脚步：从一侧逐步移向另一侧（左右声像渐变） */
function footsteps(n){if(!AC)return;if(Math.random()<0.6)playSample('floor',0.22,0.85+Math.random()*0.25,(Math.random()<0.5?-1:1)*0.7);n=(typeof n==='number'&&n>0)?Math.min(12,n|0):5;const from=Math.random()<0.5?-0.8:0.8,to=-from*0.3;for(let i=0;i<n;i++){const d=i*(0.5+(i%2?0.06:-0.04)),pan=n>1?from+(to-from)*i/(n-1):from;tn(78,0.14,'sine',0.38,d,38,pan);nz(0.09,'lowpass',420,1,0.22,d,0,pan);}}
function doorCreak(){if(!AC)return;playSample(Math.random()<0.5?'creak':'squeak',0.28,0.95+Math.random()*0.1,(Math.random()<0.5?-1:1)*0.4,undefined,3.2);tn(140,1.2,'sawtooth',0.05,0,330);tn(143,1.2,'sawtooth',0.04,0.02,340);nz(1.2,'bandpass',900,10,0.05,0,1500);}
function stinger(){if(!AC)return;tn(466,0.5,'sawtooth',0.16,0);tn(494,0.5,'sawtooth',0.16,0);tn(698,0.45,'square',0.08,0);tn(1318,0.3,'sawtooth',0.05,0,900);nz(0.35,'highpass',3500,1,0.18,0);}
function phoneRing(){if(!AC)return;playSample('dial',0.2,1,0,0,2.4);for(let k=0;k<2;k++){for(let i=0;i<6;i++){const t=k*1.2+i*0.075;tn(440,0.06,'sine',0.09,t);tn(480,0.06,'sine',0.09,t);}}}
function waterDrip(){if(!AC)return;tn(1300,0.09,'sine',0.13,0,520);tn(900,0.12,'sine',0.05,0.18,420);}
function lowRumble(){if(!AC)return;nz(2.6,'lowpass',90,1,0.4,0);tn(32,2.6,'sine',0.32,0,26);}
/* lockFail：低频闷响（锁纹丝不动）——短促的低频下扫 + 一点低通噪声 */
function lockFail(){if(!AC)return;tn(110,0.32,'sine',0.5,0,42);tn(70,0.4,'triangle',0.28,0.02,36);nz(0.18,'lowpass',260,1,0.18,0);}
/* lockOpen：先静默一拍（约 0.28s），再清脆的两声金属音 */
function lockOpen(){if(!AC)return;const d0=0.28;setTimeout(function(){playSample('lock',0.3,1,0,0,2.2);},280);tn(2400,0.07,'square',0.07,d0);tn(1760,0.18,'sine',0.16,d0+0.06);tn(2640,0.32,'sine',0.12,d0+0.2);nz(0.05,'highpass',5000,1,0.08,d0);}
/* 页面隐藏时挂起，可见时恢复 */
try{document.addEventListener('visibilitychange',()=>{
if(!AC)return;
try{if(document.visibilityState==='hidden'){if(AC.state==='running')AC.suspend();}
else if(AC.state==='suspended'){AC.resume();}}catch(e){}});}catch(e){}
/* 配音（assets/voice，小米 MiMo TTS 生成）：按需加载并缓存；同一时间只播一条；走 master 故静音有效；失败静默 */
const voiceBufs={};let voiceCur=null;
/* 语音文件优先读 mp3（体积小、加载快），没有再回退 wav；两者都没有则静默跳过 */
function fetchVoice(id){
const p='assets/voice/'+id;
return fetch(p+'.mp3').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();})
.catch(function(){return fetch(p+'.wav').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();});});
}
/* 已知配音清单（assets/voice/index.json）：命中清单外的直接跳过，避免控制台刷一串 404 */
let voiceIndex=null,voiceIndexTried=false;
function voiceHas(id){if(!voiceIndex)return true;return !!voiceIndex[id];}
function loadVoiceIndex(){
if(voiceIndexTried)return;voiceIndexTried=true;
try{fetch('assets/voice/index.json').then(function(r){return r.ok?r.json():null;})
.then(function(j){if(j&&j.ids){voiceIndex={};j.ids.forEach(function(i){voiceIndex[i]=1;});}});}catch(e){}
}
function voice(id,vol,onend){
if(!AC||!id||muted)return;
try{
voiceStop(); // 固定台词与文本朗读共用同一个“当前语音源”，杜绝多段声音重叠
const vtok=voiceTok; // 记录发起时刻：期间若被更新的语音取代，则本次不再播放
const play=function(buf){try{
if(vtok!==voiceTok)return; // 已有更新的语音在播，本次放弃
if(voiceCur){try{voiceCur.stop();}catch(e){}voiceCur=null;}
const s=AC.createBufferSource(),g=AC.createGain(),lp=AC.createBiquadFilter();
s.buffer=buf;lp.type='lowpass';
const st=curS(),san=(st&&typeof st.sanity==='number')?st.sanity:100;
lp.frequency.value=7000-3500*Math.min(1,Math.max(0,(100-san)/100));
g.gain.value=vol||0.8;s.connect(lp);lp.connect(g);g.connect(out());
s.onended=function(){if(voiceCur===s)voiceCur=null;if(typeof onend==='function'){try{onend();}catch(e){console.error('voice onend failed',e);}}};voiceCur=s;s.start();}catch(e){}};
if(voiceBufs[id]){play(voiceBufs[id]);return;}
if(!voiceHas(id))return;
fetchVoice(id).then(function(b){return new Promise(function(ok,no){var p=AC.decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no);});})
.then(function(buf){voiceBufs[id]=buf;play(buf);}).catch(function(){});
}catch(e){}}
/* 文本配音：按文本内容哈希查找 assets/voice/t_<hash>.wav（与 tools/gen_voice_all.mjs 的算法一致）。
 * 以 <br> 分段依次播放；新调用会打断旧的；文件缺失或加载失败时静默跳过该段；走 master，静音有效。 */
let voiceTok=0;
function vStrip(s){return String(s).replace(/<[^>]*>/g,'').replace(/\s+/g,'');}
function vHash(s){let h=5381;const t=vStrip(s);for(let i=0;i<t.length;i++)h=((h*33)^t.charCodeAt(i))>>>0;return h.toString(36);}
function voiceStop(){voiceTok++;if(voiceCur){try{voiceCur.stop();}catch(e){}voiceCur=null;}}
function voiceText(html,vol){
if(!AC||muted||!html)return;
const tok=++voiceTok;
if(voiceCur){try{voiceCur.stop();}catch(e){}voiceCur=null;}
/* 分段规则须与 tools/gen_voice_all.mjs 的 pieces() 完全一致：先按 <br> 分段，再把“……”引号内的话单独拆成一段，去标签去空白后不足 4 字的丢弃 */
const segs=[];
String(html).split(/<br\s*\/?>/i).map(function(x){return x.trim();}).forEach(function(seg){
String(seg).split(/(“[^”]*”)/).forEach(function(p){if(p&&vStrip(p).length>=4)segs.push(p);});});
let i=0;
function playBuf(buf){
try{
const s=AC.createBufferSource(),g=AC.createGain(),lp=AC.createBiquadFilter();
s.buffer=buf;lp.type='lowpass';
const st=curS(),san=(st&&typeof st.sanity==='number')?st.sanity:100;
lp.frequency.value=7000-3500*Math.min(1,Math.max(0,(100-san)/100));
g.gain.value=vol||0.85;s.connect(lp);lp.connect(g);g.connect(out());
s.onended=function(){if(voiceCur===s)voiceCur=null;next();};voiceCur=s;s.start();
}catch(e){next();}}
function next(){
if(tok!==voiceTok||i>=segs.length)return;
const id='t_'+vHash(segs[i++]);
if(voiceBufs[id]){playBuf(voiceBufs[id]);return;}
if(!voiceHas(id)){next();return;}
fetchVoice(id).then(function(b){return new Promise(function(ok,no){var p=AC.decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no);});})
.then(function(buf){voiceBufs[id]=buf;if(tok===voiceTok)playBuf(buf);})
.catch(function(){next();});}
next();}
const AudioApi={voice,voiceText,voiceStop,lockFail,lockOpen,footsteps,knock,heartbeat,stinger};
Object.assign(G,{voice,voiceText,voiceStop,initAudio,startDrone,beep,ding,clickS,buzz,knock,heartbeat,scare,startHeart,stopHeart,setMute,isMuted,whisperSound,breathSound,footsteps,doorCreak,stinger,phoneRing,waterDrip,lowRumble,lockFail,lockOpen,Audio:AudioApi});
