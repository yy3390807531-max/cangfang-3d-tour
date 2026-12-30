import {Tour} from './tour.js?v=gait2'
let tour,vc=0,vf=0,autoFrames=0,autoTime=0
import * as T from 'three'
import {OrbitControls} from './vendor/controls/OrbitControls.js'
import {World,fetchData} from './world.js?v=gait2'
import {key} from './nav.js?v=gait2'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],V=T.Vector3
const icons={walk:'M14 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 14 4M6 13l1-4 5-2 3 5 4 1M12 7l-2 7 5 3 1 5M10 14l-1 4-4 4',sky:'M2 9l10-6 10 6-10 6zM2 13l10 6 10-6M2 17l10 6 10-6',quality:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4h4v4H9zM15 10h4v4h-4zM6 16h4v4H6z',screen:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.25',map:'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15m6-12v15',close:'M6 6l12 12M18 6 6 18'}
all('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[e.dataset.icon]+'"/></svg>'))
const spots=[
 ['home','胡耀邦故居','黄墙青瓦，沿石阶走进故居天井。',13.2,8.60,-96.3,.599,.31,'故居门楼'],
 ['plaza','耀邦广场','广场生平导览 · 公开版不展示雕像复制。',-361.5,11,-103,-.247,.217,'耀邦广场'],
 ['museum','纪念馆','从馆前广场望向纪念馆正门。',-9,12,34.8,-3.115,.088,'纪念馆正门'],
 ['gate','故园门坊','穿过门坊，沿林荫路向前。',-292.44,4.26,-118.7,-.052,.105],
 ['creek','溪畔石桥','石券与溪岸为形态试配，桥号待核。',-129.8,3.55,-141.7,-2.91,-.04],
 ['lake','湖东院落','湖东建筑名称与功能尚待核实。',74,7.62,-463,-1.12,-.09,'湖东院落1'],
 ['walk','苍坊村道','民居外观依照片推定，未逐户测绘。',-211,3.89,-194.47,1.584,0],
 ['visit','游客中心','建筑与前坪位置为研究性推定。',-885.5,6.48,65,.629,.096]
]
let timer,idx=0,over=false,yaw=0,pitch=0,yEye=0,locked=false,joy=[0,0],down=new Set(),busy=true,w,orbit,graph,xyz,route=null,mapImage=new Image(),lastmap=0,viewbox,drag,frame=0,paused=false
const p=new V(),canvas=$('#world'),touch=matchMedia('(pointer:coarse)').matches,maps=[$('#map'),$('#bigmap')]
function notice(msg){clearTimeout(timer);$('#message').textContent=msg;$('#message').hidden=false;timer=setTimeout(()=>$('#message').hidden=true,3500)}
function text(s){$('#place').textContent=s[1];$('#desc').textContent=s[2];$('#zone').textContent=over?'湖南 · 浏阳     /     全域视角':'湖南 · 浏阳    /    0'+(idx+1)+'   '+(idx>=4?'研究复原':'苍坊景区');all('#rail button').forEach((b,i)=>b.classList.toggle('active',!over&&i===idx));$('#hint').textContent=over?'拖动旋转   ·   滚轮缩放   ·   右键平移   ·   双击道路落地':'W A S D  移动     ·     拖动环顾  /  滚轮调距     ·     Shift 加速     ·     M 地图'}
let stickId=null,pace=0
function reset(){stickId=null;pace=0;document.body.classList.remove("moving");vc=vf=0;down.clear();joy=[0,0];drag=null;$('#stick').dataset.pace='移动';$('#stick i').style.transform=''}
function mode(b){over=b;orbit.enabled=b;w.camera.fov=b?55:(innerWidth<innerHeight?83:60);w.camera.updateProjectionMatrix();$('#walk').classList.toggle('on',!b);$('#sky').classList.toggle('on',b);document.body.classList.toggle('overview',b);reset();document.exitPointerLock?.();$('#atlas').close();$('#prefs').hidden=true;busy=true;w.error=null;w.renderer.shadowMap.enabled=!b&&!!w.opts.shadow}
function jump(i,custom=null){
 $('#message').hidden=true;document.body.classList.remove('away')
 if(!w?.db)return;tour.exit();vc=vf=0;mode(false);idx=i;let s=spots[i]
 p.set(s[3],s[4],s[5]);yaw=s[6];pitch=i===0?.035:i===1?.042:-.10;if(i===0)yaw-=.038
 if(!custom&&i===0&&innerWidth<innerHeight){p.set(12.35,8.15,-94.97);pitch=-.046}
 if(custom){p.copy(custom);pitch=-.143}
 yEye=p.y+1.62;w.plan(p,false,true);text(custom?['','沿途漫游','从路网落地，实地通行条件以现场为准。']:s)
 if(custom){$('#zone').textContent='湖南 · 浏阳    /    研究路网';all('#rail button').forEach(b=>b.classList.remove('active'))}
 else all('#rail button')[i]?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'nearest'})
 cancel()
}
function aerial(){
 if(!w?.db||over)return;document.body.classList.remove('away');tour.exit();mode(true);cancel();text(['','苍坊全景','沿山脊、溪流与村道，俯瞰整个研究区域。'])
 orbit.target.set(-120,5,-105);w.camera.position.set(-375,375,318);orbit.update();w.plan(orbit.target,true,true)
}
function quality(i){w.quality(i);w.renderer.shadowMap.enabled=!over&&!tour.room&&i>0;all('[data-q]').forEach(b=>b.classList.toggle('on',+b.dataset.q===i));$('#prefs').hidden=true;if(w.db&&!tour.room){w.plan(over?orbit.target:p,over,true);busy=true}}
function move(dt){
 const right=Number(down.has('KeyD')||down.has('ArrowRight'))-Number(down.has('KeyA')||down.has('ArrowLeft'))
 const front=Number(down.has('KeyW')||down.has('ArrowUp'))-Number(down.has('KeyS')||down.has('ArrowDown'))
 const scale=(down.has('ShiftLeft')||down.has('ShiftRight')?3.34:1.54)/Math.max(1,Math.hypot(right,front))
 const reach=Math.hypot(...joy),gain=(1.54*T.MathUtils.clamp((reach-.1)/.63,0,1)+1.54*T.MathUtils.smoothstep(reach,.76,1))/Math.max(reach,.1)
 const tx=right||front?right*scale:joy[0]*gain,tz=right||front?front*scale:-joy[1]*gain
 const moving=Math.hypot(tx,tz)>.01
 if(moving!==!!pace){pace=+moving;document.body.classList.toggle('moving',moving)}
 if(!moving){vc=vf=0;return}
 // Bound each integration step independently of rendering cadence.
 for(let t=dt;t>.00001;){
  const step=Math.min(1/60,t);t-=step
  vc=T.MathUtils.damp(vc,tx,21,step);vf=T.MathUtils.damp(vf,tz,21,step)
  w.nav.move(p,(Math.sin(yaw)*vf+Math.cos(yaw)*vc)*step,(-Math.cos(yaw)*vf+Math.sin(yaw)*vc)*step)
 }
 if(!tour.room)w.plan(p,false)
}
function at(i){return new V(xyz[3*i],xyz[3*i+1],xyz[3*i+2])}
function nearest(x,z){
 let id=-1,d=Infinity
 for(let i of graph.used){let a=(xyz[3*i]-x)**2+(xyz[3*i+2]-z)**2;if(a<d){id=i;d=a}}
 return [id,Math.sqrt(d)]
}
function cancel(){route=null;$('#route').hidden=true}
function guide(i){
 if(over){notice('请先在下方选择步行起点');$('#atlas').close();return}
 const [start,d]=nearest(p.x,p.z),s=spots[i],end=graph.dest[s[8]]??nearest(s[3],s[5])[0]
 if(d>50){$('#atlas').close();notice('离路网较远，请先靠近道路或使用地点传送');return}
 let dist=new Float64Array(xyz.length/3).fill(Infinity),pre=new Int32Array(dist.length).fill(-1),q=[start];dist[start]=0
 for(let j=0;j<q.length;j++){let a=q[j];for(let [b,c]of graph.edges[a]||[])if(dist[b]>dist[a]+c+.0001){dist[b]=dist[a]+c;pre[b]=a;q.push(b)}}
 $('#atlas').close()
 if(!isFinite(dist[end])){notice('审慎路网中未连通，请使用地点传送');return}
 let pts=[];for(let a=end;a!==-1;a=pre[a])pts.push(a)
 route={pts:pts.reverse(),title:s[1],dist,index:0};$('#route').hidden=false;notice('沿蓝绿色路线前进 · 仅引导至最近路网点')
}
let zoom=1,pan=[-375,249],panStart,slid=false
function mapZoom(n){
 zoom=Math.max(1,Math.min(8,zoom*n))
 if(zoom===1)pan=[-375,249]
 else if(!panStart&&zoom===2&&n>1)pan=over?[orbit.target.x,orbit.target.z]:[p.x,p.z]
 drawMap(true)
}
function drawMap(big=false){
 let c=maps[+big],x=c.getContext('2d')
 if(big){c.width=Math.round(c.clientWidth*2);c.height=Math.round(c.clientHeight*2)}
 let W=c.width,H=c.height,pos=over?orbit.target:p,ox=big?pan[0]:pos.x,oz=big?pan[1]:pos.z,scale=big?zoom*Math.min(W/2630,H/2400):W/(over?2200:155)
 if(big)viewbox={ox,oz,scale,W,H}
 let X=a=>(a-ox)*scale+W/2,Z=b=>(b-oz)*scale+H/2
 x.fillStyle='#274735';x.fillRect(0,0,W,H)
 if(mapImage.naturalWidth)x.drawImage(mapImage,X(-1690),Z(-950.9375),2630*scale,2399.875*scale)
 x.fillStyle='#142e2c52';x.fillRect(0,0,W,H)
 function line(ids,col,l){x.beginPath();for(let i of ids)x.lineTo(X(xyz[3*i]),Z(xyz[3*i+2]));x.strokeStyle=col;x.lineJoin='round';x.lineCap='round';x.lineWidth=l;x.stroke()}
 for(let a of graph.lines){
 if(!big&&(X(a.x2)<0||X(a.x1)>W||Z(a.z2)<0||Z(a.z1)>H))continue
 line(a.ids,'#f9e0a6c9',big||over?2:5)
 }
 if(route){line(route.pts,'#032d2e',big?10:19);line(route.pts,'#52ffdf',big?6:11)
 if(!big){let best=Infinity,k=0;route.pts.forEach((a,i)=>{let d=(xyz[3*a]-p.x)**2+(xyz[3*a+2]-p.z)**2;if(d<best){best=d;k=i}})
 let rest=route.dist[route.pts.at(-1)]-route.dist[route.pts[k]]
 $('#route').textContent=route.title+' · '+(rest<4&&best<36?'已到达路网点':Math.round(rest)+' m'+(best>100?' · 返回路线':''))+'   ×'
 }}
 if(big||over)spots.forEach((s,i)=>{let tx=X(s[3]),ty=Z(s[5]);x.fillStyle='#fff6db';x.beginPath();x.arc(tx,ty,15,0,7);x.fill();x.fillStyle='#9c3321';x.font='bold 23px sans-serif';x.textAlign='center';x.fillText(i+1,tx,ty+8)})
 if(!over){x.save();x.translate(X(p.x),Z(p.z));x.rotate(yaw);x.fillStyle='#fff4d545';x.beginPath();x.moveTo(0,0);x.arc(0,0,big?45:120,-2.2,-.94);x.fill();x.beginPath();x.moveTo(0,-30);x.lineTo(20,21);x.lineTo(0,12);x.lineTo(-20,21);x.closePath();x.fillStyle='#bd422b';x.fill();x.strokeStyle='white';x.lineWidth=5;x.stroke();x.restore()}
}
function mapOpen(){if(!graph||tour.room)return;reset();zoom=1;pan=[-375,249];$('#atlas').showModal();drawMap(true)}
function turn(dx,dy){yaw+=dx*.004;pitch=T.MathUtils.clamp(pitch-dy*.0036,-.98,.63)}
function bind(){
 for(let [i,s]of spots.entries()){
  let b=document.createElement('button');b.innerHTML='<img src="assets/'+s[0]+'.webp" alt=""><span>'+s[1]+'</span>';b.onclick=()=>jump(i);$('#rail').append(b)
  let row=document.createElement('div');row.innerHTML='<button>'+(i+1)+' '+s[1]+'</button><button>引导</button>';row.firstChild.onclick=b.onclick;row.lastChild.onclick=()=>guide(i);$('#list').append(row)
 }
 $('#walk').onclick=()=>jump(idx);$('#sky').onclick=aerial;$('#mini').onclick=$('#mapBtn').onclick=mapOpen
 $('#guide .close').onclick=()=>$('#guide').close();$('#help').onclick=()=>{reset();$('#guide').showModal()}
 $('#quality').onclick=()=>$('#prefs').hidden=!$('#prefs').hidden
 all('[data-q]').forEach(b=>b.onclick=()=>{tour.auto=false;quality(+b.dataset.q)});$('#atlas .close').onclick=()=>$('#atlas').close()
 $('#route').onclick=cancel;$('#cancelPath').onclick=()=>{cancel();$('#atlas').close()}
 let bm=$('#bigmap')
 $('#plus').onclick=()=>mapZoom(2);$('#minus').onclick=()=>mapZoom(.5)
 bm.onwheel=e=>{e.preventDefault();mapZoom(e.deltaY<0?2:.5)}
 bm.onpointerdown=e=>{slid=false;panStart=[e.clientX,e.clientY,...pan];bm.setPointerCapture(e.pointerId)}
 bm.onpointermove=e=>{if(!panStart||zoom===1)return;let dx=e.clientX-panStart[0],dy=e.clientY-panStart[1];if(Math.hypot(dx,dy)>5)slid=true
 if(slid){pan=[T.MathUtils.clamp(panStart[2]-2*dx/viewbox.scale,-1650,900),T.MathUtils.clamp(panStart[3]-2*dy/viewbox.scale,-900,1398)];drawMap(true)}}
 bm.onpointerup=bm.onpointercancel=()=>panStart=null
 $('#bigmap').onclick=e=>{if(slid)return;let {ox,oz,scale,W,H}=viewbox,x=ox+(e.offsetX*2-W/2)/scale,z=oz+(e.offsetY*2-H/2)/scale
 let i=spots.findIndex(s=>Math.hypot(s[3]-x,s[5]-z)*scale<20);if(i>=0)return jump(i)
 let [id,d]=nearest(x,z);if(d<38)jump(idx,at(id));else $('#atlas').querySelector('.mapFooter span').textContent='附近没有可用路线，请点选金色路网'}
 $('#screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error()}catch{document.body.classList.toggle('clean');notice('此设备使用沉浸模式，轻触画面恢复界面')}}
 window.addEventListener('keydown',e=>{if($('dialog[open]'))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(e.code==='KeyM')mapOpen();if(e.code==='KeyH')document.body.classList.toggle('clean');if(e.code==='Escape')document.body.classList.remove('clean');down.add(e.code)})
 window.addEventListener('keyup',e=>down.delete(e.code));window.addEventListener('blur',reset)
 document.addEventListener('visibilitychange',()=>{reset();last=performance.now()})
 document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)reset()})
 canvas.onpointerdown=e=>{if(e.pointerType==='touch'&&document.body.classList.contains('clean')){document.body.classList.remove('clean');return}
 if(!over&&!drag){drag=[e.pointerId,e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}$('#prefs').hidden=true}
 canvas.onpointermove=e=>{if(over)return;if(document.pointerLockElement===canvas)return turn(e.movementX,e.movementY);if(drag&&drag[0]===e.pointerId){turn(e.clientX-drag[1],e.clientY-drag[2]);drag=[e.pointerId,e.clientX,e.clientY]}}
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.[0]===e.pointerId)drag=null}
 canvas.ondblclick=e=>{
 if(document.body.classList.contains('clean'))return document.body.classList.remove('clean')
 if(over&&w.loaded.has('far')){let r=new T.Raycaster();r.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),w.camera);let hit=r.intersectObject(w.loaded.get('far').root,true)[0];if(hit){let [id,d]=nearest(hit.point.x,hit.point.z);if(d<45)return jump(idx,at(id))}return notice('请双击道路附近，或从地图选择地点')}
 if(!touch)canvas.requestPointerLock?.()?.catch(()=>notice('可按住鼠标拖动转向'))
 }
 const stick=$('#stick')
 function push(e){
  const b=stick.getBoundingClientRect(),radius=b.width*.36,x=(e.clientX-b.x-b.width/2)/radius,z=(e.clientY-b.y-b.height/2)/radius,d=Math.max(1,Math.hypot(x,z))
  joy=[x/d,z/d];$('#stick i').style.transform='translate('+joy[0]*radius*.78+'px,'+joy[1]*radius*.78+'px)'
  stick.dataset.pace=Math.hypot(...joy)>.86?'快跑':Math.hypot(...joy)>.1?'步行':'移动'
 }
 stick.onpointerdown=e=>{if(stickId!==null)return;stickId=e.pointerId;stick.setPointerCapture(stickId);push(e)}
 stick.onpointermove=e=>{if(stickId===e.pointerId)push(e)}
 stick.onpointercancel=stick.onpointerup=stick.onlostpointercapture=e=>{if(stickId!==e.pointerId)return;joy=[0,0];stickId=null;stick.dataset.pace='移动';$('#stick i').style.transform=''}
 addEventListener('resize',()=>{w.camera.fov=over?55:innerWidth<innerHeight?83:60;w.resize();if($('#atlas').open)drawMap(true)})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;reset();notice('正在恢复图形环境')})
 canvas.addEventListener('webglcontextrestored',()=>{paused=false;quality(0);notice('已恢复，切换为流畅画质')})
}
let last=0
function loop(now){
 requestAnimationFrame(loop)
 if(paused||document.hidden)return
 let dt=last?T.MathUtils.clamp((now-last)/1000,0,.15):0;last=now
 if(w.ready&&busy){
 if(!over){let y=w.nav.test(p.x,p.z,p.y,true);if(y!=null)p.y=y;yEye=p.y+1.62}
 busy=false;if(!$('#splash').hidden){$('#splash').style.opacity=0;setTimeout(()=>$('#splash').hidden=true,380)}
 }
 if(over){tour.update(dt,yaw,pitch,true);orbit.update();orbit.target.x=T.MathUtils.clamp(orbit.target.x,-1650,900);orbit.target.z=T.MathUtils.clamp(orbit.target.z,-900,1398)}
 else{
  if(!busy&&!$('dialog[open]'))move(dt)
  tour.update(dt,yaw,pitch,false)
 }
 if(now-lastmap>160){tour.nearby();if(!over){const s=spots[idx];document.body.classList.toggle('away',Math.hypot(p.x-s[3],p.z-s[5])>29)}if(!tour.room)drawMap();lastmap=now;let f=1-(w.queue.length+w.inflight.size)/Math.max(1,w.want.size);$('#progress i').style.width=f>=1?'0':100*f+'%';$('#splash i').style.width=30+70*f+'%';$('#loading').hidden=!busy||!$('#splash').hidden
 if(w.error&&busy){$('#stage').textContent='附近分区加载失败，请重试';$('#retry').hidden=false;$('#loading').textContent='分区加载失败 · 点此重试'}}
 if(tour.room)w.renderer.render(tour.inside,w.camera);else w.render(now*.001,over?orbit.target:p);frame++
 if(tour.auto&&!tour.room&&!busy&&!over&&w.level>0&&dt>0&&frame>18){autoTime+=dt;autoFrames++;if(autoTime>5){if(autoFrames/autoTime<19){quality(w.level-1);notice('已自动调整为更流畅的画质')}autoFrames=autoTime=0}}
}
$('#loading').onclick=()=>{if(w.error){w.error=null;w.plan(over?orbit.target:p,over,true);$('#loading').textContent='正在载入附近区域…'}}
async function init(){
 const q=touch||innerWidth<700?0:1;w=new World(canvas,q,notice)
 orbit=new OrbitControls(w.camera,canvas);orbit.enabled=false;orbit.enableDamping=true;orbit.maxPolarAngle=1.42;orbit.minDistance=50;orbit.maxDistance=2400;orbit.target.set(-130,0,0)
 $('#stage').textContent='正在准备道路与植被'
 const actor=fetchData('visitor.glb')
 actor.catch(()=>{})
 const [r,buf]=await Promise.all([fetchData('paths.json',true),fetchData('paths.bin'),w.init()]);xyz=new Float32Array(buf)
 graph={used:new Set(),lines:[],edges:[],dest:r.dest}
 for(let [kind,ids,width,name,oneway]of r.segments){
 let a={ids,name,x1:Infinity,x2:-Infinity,z1:Infinity,z2:-Infinity}
 for(let j=0;j<ids.length;j++){let i=ids[j],v=at(i);graph.used.add(i);a.x1=Math.min(a.x1,v.x);a.x2=Math.max(a.x2,v.x);a.z1=Math.min(a.z1,v.z);a.z2=Math.max(a.z2,v.z)
 if(j){let k=ids[j-1],d=at(k).distanceTo(v);if(oneway!=="yes")(graph.edges[i]??=[]).push([k,d]);(graph.edges[k]??=[]).push([i,d])}}
 graph.lines.push(a)
 }
 tour=new Tour(w,p,notice,{reset,over:()=>over,out:()=>jump(idx),bio:()=>{jump(1,new V(-370.6,11,-112.5));yaw=-1.29;pitch=-.1},automatic:()=>quality(q),indoor:()=>{mode(false);busy=false;cancel();yaw=-.115;pitch=-.12;w.renderer.shadowMap.enabled=false}})
 $('#stage').textContent='正在准备人物与导览';await tour.init(actor);mapImage.src='assets/map.webp';bind();quality(q);jump(0);$('#stage').textContent='正在载入故居与林地';requestAnimationFrame(loop)
 if(location.search==='?qa')window.review={get state(){return {clip:tour.clip,arm:tour.boom,room:tour.room,frame,over,busy,pos:p.toArray(),yaw,pitch,tiles:w.loaded.size,nav:w.nav.tiles.size,draws:w.renderer.info.render.calls,triangles:w.renderer.info.render.triangles,memory:{...w.renderer.info.memory},route:route?.pts.length}}}
}
init().catch(e=>{console.error(e);$('#retry').hidden=false;$('#stage').textContent='载入失败，请检查网络和 WebGL 2 支持后重试。'})
