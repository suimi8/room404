/* ============ SCENE IMAGE ============
 * 点击热点时在场景文字上方显示对应配图。
 * 优先级：assets/scene/<where>_uv > <where>_d<day> > <where>
 * 只请求下面 HAVE 表登记过的文件，避免无谓的 404 与多余请求（加载更快）。
 * 新增场景图后，请在 HAVE 表补登记后缀：'' = 基础图，_dN = 第 N 天，_uv = 紫光。
 * 都不存在时用 CC0 贴图 + 滤镜兜底。加载失败静默。尊重“特效”开关（body.hz-off 时不加滤镜动效）。
 */
(function(){
window.G=window.G||{};
var FALLBACK={
bed:'assets/visual/textures/Wallpaper001B_768.webp',
wardrobe:'assets/visual/textures/Rust009_768.webp',
ac:'assets/visual/textures/Concrete036_768.webp',
mirror:'assets/visual/textures/PaintedPlaster016_768.webp',
desk:'assets/visual/textures/Wallpaper002C_768.webp',
door:'assets/visual/textures/Rust009_768.webp',
wall:'assets/visual/textures/PaintedPlaster015_768.webp',
hall:'assets/visual/photos/hallway_corridor_720.webp',
r444:'assets/visual/photos/old_hall_1024.webp'};
var CAP={bed:'床铺',wardrobe:'衣柜',ac:'空调',mirror:'镜子',desk:'书桌',door:'防盗门',wall:'墙面',hall:'走廊',r444:'444'};
/* 已存在的场景图变体登记：'' 基础图 / _dN 第 N 天 / _uv 紫光 */
var HAVE={
ac:[''],
bed:['','_d5','_uv'],
desk:['','_uv'],
door:['','_d4','_uv'],
hall:['','_d3'],
mirror:['','_d3','_uv'],
r444:[''],
wall:['','_d3','_d4','_uv'],
wardrobe:['','_d3']};
var cache={};
function probe(url,cb){
if(cache[url]!==undefined){cb(cache[url]);return;}
var im=new Image();
im.onload=function(){cache[url]=true;cb(true);};
im.onerror=function(){cache[url]=false;cb(false);};
im.src=url;}
function show(where){
try{
var box=document.getElementById('sceneImg');if(!box||!where)return;
var S=window.S;var day=S&&S.day||1;
var uv=S&&S.uvOn;
var vs=HAVE[where];
if(!vs){apply(FALLBACK[where],true);return;}
var list=[];
if(uv&&vs.indexOf('_uv')>=0)list.push('assets/scene/'+where+'_uv.webp');
var dv='_d'+day;
if(vs.indexOf(dv)>=0)list.push('assets/scene/'+where+dv+'.webp');
if(vs.indexOf('')>=0)list.push('assets/scene/'+where+'.webp');
var tok=(show._t=(show._t||0)+1);
(function next(i){
if(tok!==show._t)return;
if(i>=list.length){apply(FALLBACK[where],true);return;}
probe(list[i],function(ok){if(tok!==show._t)return;if(ok)apply(list[i],false);else next(i+1);});})(0);
function apply(url,fb){
if(!url)return;
box.style.backgroundImage='url("'+url+'")';
box.style.filter=fb?'grayscale(.8) brightness(.6) contrast(1.2)':'brightness(.85)';
var cap=document.getElementById('sceneImgCap');if(cap)cap.textContent=CAP[where]||'';
box.classList.remove('hidden');}
}catch(e){}}
/* 显示指定图片（专属事件图，如邻居门）；加载失败静默，不改变当前画面 */
function showUrl(url,capText){
try{
var box=document.getElementById('sceneImg');if(!box||!url)return;
var tok=(show._t=(show._t||0)+1);
probe(url,function(ok){if(tok!==show._t||!ok)return;
box.style.backgroundImage='url("'+url+'")';box.style.filter='brightness(.85)';
var cap=document.getElementById('sceneImgCap');if(cap)cap.textContent=capText||'';
box.classList.remove('hidden');});
}catch(e){}}
G.SceneImg={show:show,showUrl:showUrl};
})();
