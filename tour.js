import * as T from 'three'
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js'
import {fetchData} from './world.js?v=gait2'
const $=s=>document.querySelector(s),V=T.Vector3,loader=new GLTFLoader()
const names={N:'新展 · 改革开放的开拓者',O:'旧展 · 心在人民',G:'油画 · 人民的耀邦',A:'艺术馆 · 永恒的怀念',C:'文物馆 · 天井与回廊'}
const model=async path=>loader.parseAsync(await fetchData(path),'')
function dispose(group){
 if(!group)return
 group.removeFromParent();group.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(let v of Object.values(o.material))if(v?.isTexture)v.dispose();o.material.dispose()}})
}
export class Tour{
 constructor(w,p,notice,actions){Object.assign(this,{w,p,notice,actions,arm:4.26,boom:4.26,room:'',token:0,speed:0,clip:'idle',face:0,panels:[],distance:0,auto:true})
 this.inside=new T.Scene();this.inside.background=new T.Color(0x879897)
 this.inside.add(new T.HemisphereLight(0xfff1db,0xe1c5a9,1.5))
 for(let x of [-3.6,3.6])for(let z of [-3.2,3.2]){const l=new T.PointLight(0xffecd4,14,12,1.65);l.position.set(x,3.88,z);this.inside.add(l)}
 }
 async init(actor){
 const [g,items,extra]=await Promise.all([actor.then(buf=>loader.parseAsync(buf,'')),fetchData('exhibits/items.json',true),fetchData('exhibits/collision.json',true)])
 this.items=Object.fromEntries(items.map(j=>[j.id,j]));this.w.nav.extras=extra
 this.actor=new T.Group();const root=g.scene;this.actor.add(root);root.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(root,true),s=1.76/(box.max.y-box.min.y)
 root.scale.multiplyScalar(s);root.position.y-=box.min.y*s;this.restY=root.position.y;this.phase=this.step=this.sprint=0
 root.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.material.roughness=.84;this.bones=o.skeleton.bones.length}})
 this.mixer=new T.AnimationMixer(root);this.actions3={}
 for(let a of g.animations){if(!['walk','run','idle','wave'].includes(a.name))continue
 const c=this.mixer.clipAction(a);this.actions3[a.name]=c;c.play();c.setEffectiveWeight(a.name==='idle'?1:0)}
 this.shadow=new T.Mesh(new T.CircleGeometry(.38,32),new T.MeshBasicMaterial({color:0x182020,transparent:true,opacity:.32,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=.026;this.shadow.scale.set(.73,1,1);this.actor.add(this.shadow)
 this.w.scene.add(this.actor)
 this.bind()
 }
 bind(){
 for(let [k,label]of Object.entries(names)){let btn=document.createElement('button');btn.dataset.room=k;btn.textContent=label;btn.onclick=()=>this.enter(k);$('#rooms').append(btn)}
 $('#hall').onclick=()=>{this.actions.reset();document.exitPointerLock?.();$('#catalog').showModal()}
 $('#leave').onclick=()=>this.actions.out()
 $('#layer').onchange=e=>{this.w.nav.signs=e.target.checked;this.plaza();this.notice(e.target.checked?'数字生平导览已开启':'广场数字生平已隐藏')}
 $('#life').onclick=()=>{this.w.nav.signs=true;$('#layer').checked=true;$('#catalog').close();this.actions.bio()}
 $('#read').onclick=()=>this.open(this.focus)
 for(const s of ['catalog','item'])$('#'+s+' .close').onclick=()=>$('#'+s).close()
 $('#item').onclose=()=>this.stop()
 $('#say').onclick=()=>this.speak()
 $('#enlarge').onclick=()=>$('#enlarge').classList.toggle('zoom')
 $('#auto').onclick=()=>{this.auto=true;this.actions.automatic();this.notice('自动画质已开启')}
 $('#world').addEventListener('wheel',e=>{if(this.actions.over())return;e.preventDefault();this.arm=T.MathUtils.clamp(this.arm+e.deltaY*.004,1.65,5.5)},{passive:false})
 $('#world').addEventListener('pointerdown',e=>{if(e.isPrimary)this.down=[e.clientX,e.clientY,e.pointerId]})
 $('#world').addEventListener('pointerup',e=>{if(this.actions.over()||!this.down||e.pointerId!==this.down[2]||Math.hypot(e.clientX-this.down[0],e.clientY-this.down[1])>7)return
 const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),this.w.camera)
 let hit=ray.intersectObjects(this.panels,false)[0];if(hit&&hit.distance<19)this.open(hit.object.userData.guideId)})
 window.addEventListener('keydown',e=>{if(!e.repeat&&!$('dialog[open]')&&e.code==='KeyE'&&this.focus&&!this.actions.over())this.open(this.focus)})
 }
 stop(){if('speechSynthesis'in window)speechSynthesis.cancel();$('#say').textContent='播放讲解';this.saying=false}
 speak(){
 if(this.saying){this.stop();return}
 if(!('speechSynthesis'in window)){this.noticeVoice();return}
 let v=speechSynthesis.getVoices().find(v=>v.localService&&/^zh[-_]/i.test(v.lang))
 if(!v){this.noticeVoice();return}
 let u=new SpeechSynthesisUtterance(this.current.zhNarration);u.lang=v.lang;u.voice=v;u.rate=.93;this.voice=u
 u.onend=()=>{if(this.voice===u)this.stop()};u.onerror=()=>{if(this.voice===u){this.stop();this.noticeVoice()}}
 this.saying=true;$('#say').textContent='停止讲解';speechSynthesis.speak(u)
 }
 noticeVoice(){$('#voice').textContent='此浏览器未提供可用的本机中文语音，请阅读下方讲解词。'}
 open(id){
 let j=this.items[id];if(!j)return
 this.actions.reset();document.exitPointerLock?.();this.stop();this.current=j
 $('#item h2').textContent=j.title;$('#period').textContent=j.period+'   /   '+id
 $('#itemCopy').textContent=j.body;$('#voice').textContent='';$('#enlarge').classList.remove('zoom')
 $('#poster').src='assets/exhibits/'+id+'.png'
 $('#credit').textContent=id[0]==='P'?'作品索引 · 仅列题名与史料，未复制作品。':j.caption
 let refs=$('#refs');refs.replaceChildren()
 for(let {title,url}of [...j.sourceLinks.map(url=>({url,title:new URL(url).hostname})),...j.context]){const a=document.createElement('a');a.href=url;a.textContent=title+' ↗';a.rel='noopener noreferrer';a.target='_blank';refs.append(a)}
 $('#item').showModal()
 }
 index(root){
 this.panels=[];$('#shelf').replaceChildren();this.focus=null;$('#read').hidden=true
 root?.traverse(m=>{if(m.userData.guideId){const id=m.userData.guideId;this.panels.push(m)
 if(this.room){let b=document.createElement('button');b.textContent=this.items[id].title;b.onclick=()=>this.open(id);$('#shelf').append(b)}}})
 }
 async plaza(){
 const p=this.p,need=!this.room&&!this.actions.over()&&this.w.nav.signs&&Math.hypot(p.x+365,p.z+117)<60
 if(!need){if(this.overlay){dispose(this.overlay);this.overlay=null;if(!this.room)this.index(null)}return}
 if(this.overlay||this.fetching)return;this.fetching=true
 try{const g=await model('exhibits/P.glb');this.overlay=g.scene;this.w.scene.add(this.overlay);if(!this.room)this.index(this.overlay);this.overlay.updateMatrixWorld(true)}
 catch{this.notice('广场导览加载失败')}finally{this.fetching=false}
 this.plaza()
 }
 exit(){
 this.token++;this.room='';this.w.nav.room='';this.w.scene.add(this.actor);dispose(this.exhibit);this.exhibit=null;this.index(null);document.body.classList.remove('interior');$('#catalog').close();this.offset=0;this.speed=0;this.prev=null;this.phase=0;this.step=0;this.sprint=0;this.clip="idle"
 }
 async enter(k){
 this.actions.reset();const version=++this.token;$('#wait').textContent='正在准备展厅…'
 try{let g=await model('exhibits/'+k+'.glb');if(version!==this.token||!$('#catalog').open){dispose(g.scene);return}
 this.actions.indoor();this.exit();this.room=k;this.w.nav.room=k;this.plaza();this.inside.add(g.scene,this.actor);this.exhibit=g.scene
 g.scene.traverse(o=>{if(o.isMesh){const colors={'磨石':[.26,.246,.209],'灰缝':[.054,.052,.046],'纸白':[.66,.59,.46],'胡桃木':[.13,.057,.032],'黛绿':[.019,.088,.077],'绛色':[.285,.064,.04],'黑钢':[.016,.019,.015],'香槟铜':[.54,.312,.117]}
 for(let [k,clr]of Object.entries(colors))if(o.material.name.includes(k))o.material.color.setRGB(...clr)
 if(o.material.name.includes('柔光')){o.material.emissive.set(0xffebc3);o.material.emissiveIntensity=1.2}
 if(o.material.name.includes('玻璃')){o.material.transmission=0;o.material.transparent=true;o.material.opacity=.21;o.material.depthWrite=false}
 o.material.side=T.DoubleSide}})
 this.index(g.scene);document.body.classList.add('interior');$('#hallname').textContent=names[k];this.p.set(0,0,3.92);this.boom=2.2;this.face=Math.PI;this.inside.updateMatrixWorld(true)
 }catch(e){this.notice('展厅载入失败');console.error(e)}finally{$('#wait').textContent=''}}
 update(dt,yaw,pitch,over){
 const p=this.p,cam=this.w.camera
 this.actor.visible=!over
 if(over)return
 if(!this.prev){this.prev=p.clone();this.face=Math.PI-yaw;this.camFloor=this.ground=p.y}
 const dx=p.x-this.prev.x,dz=p.z-this.prev.z,d=Math.hypot(dx,dz);this.prev.copy(p)
 if(d>.8){this.ground=p.y;this.face=Math.PI-yaw}
 const moving=d>.0004&&d<.8
 if(moving){this.distance+=d;const a=Math.atan2(dx,dz)-this.face;this.face+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*17))}
 // Use actual post-collision travel, shared stride phase and normalized weights.
 const speed=moving?d/Math.max(dt,.001):0
 this.speed=speed
 this.step+=(T.MathUtils.smoothstep(speed,0,.68)-this.step)*(1-Math.exp(-dt*(moving?27:19)))
 this.sprint+=(T.MathUtils.smoothstep(speed,1.82,2.78)-this.sprint)*(1-Math.exp(-dt*22))
 this.clip=speed<.05?'idle':this.sprint>.5?'run':'walk'
 const {idle,walk,run}=this.actions3
 this.phase=(this.phase+(moving?d:0)/T.MathUtils.lerp(1.28,1.78,this.sprint))%1
 idle.setEffectiveWeight(1-this.step)
 walk.setEffectiveWeight(this.step*(1-this.sprint))
 run.setEffectiveWeight(this.step*this.sprint)
 for(const a of [walk,run]){a.paused=true;a.time=this.phase*a.getClip().duration}
 this.mixer.update(dt)
 this.ground=T.MathUtils.damp(this.ground,p.y,42,dt)
 this.camFloor=T.MathUtils.damp(this.camFloor,this.ground,12,dt)
 this.actor.position.set(p.x,this.ground,p.z);this.actor.rotation.y=this.face
 this.actor.children[0].position.y=this.restY+.012*this.step*(1-this.sprint)
  const focus=new V(p.x,this.camFloor+1.36,p.z),dir=new V(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 const side=innerWidth<innerHeight?.42:.65
 const right=new V(Math.cos(yaw),0,Math.sin(yaw))
 let max=this.arm
 for(let t=.12;t<this.arm+.1;t+=.105){let q=focus.clone().addScaledVector(dir,t).addScaledVector(right,side*Math.min(1,t/2.45));if(!this.w.nav.cameraClear(q.x,q.y,q.z)){max=Math.max(.06,t-.19);break}}
 this.boom=Math.min(max,this.boom+dt*4.8)
 this.actor.visible=this.boom>.82
 cam.position.copy(focus).addScaledVector(dir,this.boom).addScaledVector(right,side*Math.min(1,this.boom/2.45));cam.rotation.set(pitch,-yaw,0,'YXZ')
 if(!this.actor.visible)cam.position.y+=.23
 }
 nearby(){
 this.plaza()
 let best=3.95;this.focus=null
 if(!this.actions.over())for(let m of this.panels){let pos=new T.Box3().setFromObject(m).getCenter(new V()),d=pos.distanceTo(this.p);if(d<best){best=d;this.focus=m.userData.guideId}}
 $('#read').hidden=!this.focus;if(this.focus)$('#read').textContent='阅读 · '+this.items[this.focus].title
 }
}
