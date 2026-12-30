import {draw,resetLight} from './shade.js'
import * as T from 'three'
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js'
import {Nav,key,dist} from './nav.js?v=gait2'
const V=T.Vector3,loader=new GLTFLoader(),tex=new T.TextureLoader()
const sizes=[{pixel:1,detail:30,range:126,tree:25,far:185,shadow:0},{pixel:1.45,detail:51,range:154,tree:56,far:280,shadow:1024},{pixel:2,detail:88,range:235,tree:85,far:400,shadow:2048}]
export async function fetchData(path,json=false){
 const packed=path.startsWith('nav/') || (path.startsWith('tiles/')&&!['tiles/forest.glb','tiles/green.glb'].includes(path))
 const url='assets/'+path+(packed?'.gzbin':path==='visitor.glb'?'?v=gait2':'')
 for(let i=0;i<3;i++)try{
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),i===2?45000:20000)
 try{
 let r=await fetch(url,{signal:c.signal})
 if(!r.ok)throw Error(path+' '+r.status)
 if(!packed)return await(json?r.json():r.arrayBuffer())
 if(typeof DecompressionStream==='function'&&r.body)return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const {gunzipSync}=await import('./vendor/fflate.js')
 return gunzipSync(new Uint8Array(await r.arrayBuffer())).slice().buffer
 }finally{clearTimeout(timeout)}
 }catch(e){if(i===2)throw e;await new Promise(ok=>setTimeout(ok,700*(i+1)))}
}
const waterShader=`
vec3 eye=normalize(cameraPosition-vP);
vec2 r=vP.xz;
float ripple=sin(r.x*3.+r.y*5.+tick*1.8)*.45+sin(r.y*12.-tick*1.4+sin(r.x*3.))*.24+sin(r.x*2.+r.y*28.+tick*2.)*.19;
vec3 N=normalize(vec3(ripple*.13,1.,sin(r.y*21.+r.x*3.+tick)*.047));
vec3 ray=reflect(-eye,N);
float fres=pow(1.-clamp(dot(eye,N),0.,1.),3.);
vec3 ref=mix(vec3(.105,.21,.145),vec3(.64,.803,.91),smoothstep(-.02,.45,ray.y));
diffuseColor.rgb=mix(vec3(.035,.122,.092),ref,.27+.47*fres)+.026*ripple+vec3(.8,.7,.49)*pow(max(0.,dot(ray,normalize(vec3(-.48,.72,.46)))),155.);
`
async function glb(k){
 let buf=await fetchData('tiles/'+k+'.glb')
 return (await loader.parseAsync(buf,'')).scene
}
export class World{
 constructor(canvas,quality,notice){
 this.notice=notice;this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
 const r=this.renderer; r.outputColorSpace=T.SRGBColorSpace;r.shadowMap.type=T.PCFSoftShadowMap
 this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(62,1,.049,5500);this.scene.background=new T.Color(0xdee7e5)
 this.scene.fog=new T.FogExp2(0xd8e4e1,.008)
 this.sun=new T.DirectionalLight(0xffeed2,2.29);this.sun.castShadow=true
 Object.assign(this.sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:2,far:160});this.sun.shadow.normalBias=.029;this.sun.shadow.bias=-.00015
 this.sky=new T.HemisphereLight(0xfff9ed,0xd3d7c5,1.72)
 this.scene.add(this.sky,this.sun,this.sun.target)
 this.dome=new T.Mesh(new T.SphereGeometry(3400,32,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 dir;
 void main(){vec3 d=normalize(dir);float h=max(0.,d.y);vec3 c=mix(vec3(.84,.89,.89),vec3(.19,.45,.72),pow(h,.53));float s=pow(max(dot(d,normalize(vec3(-.48,.72,.46))),0.),8.);gl_FragColor=vec4(c+s*vec3(.42,.32,.16),1.);
 #include <colorspace_fragment>
 }`}))
 this.dome.renderOrder=-100;this.scene.add(this.dome)
 this.tick={value:0};this.mats={};this.loaded=new Map();this.queue=[];this.inflight=new Set();this.loads=0;this.want=new Map();this.over=false;this.groves=[];this.p=new V();this.focus=new V();this.quality(quality)
 }
 quality(index){
 resetLight();this.level=index;this.opts=sizes[index];let sh=this.sun.shadow
 if(sh.map&&sh.map.width!==this.opts.shadow){sh.map.dispose();sh.map=null}
 sh.mapSize.setScalar(this.opts.shadow||512);this.renderer.shadowMap.enabled=!!this.opts.shadow;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true
 this.resize();this.last=null;this.treeCenter=null
 for(let m of Object.values(this.mats))m.needsUpdate=true
 }
 resize(){const c=this.camera;c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.opts.pixel,Math.sqrt(4100000/(innerWidth*innerHeight))));this.renderer.setSize(innerWidth,innerHeight,false)}
 material(name){
 if(this.mats[name])return this.mats[name]
 const leaf=['leaf','foliage','plant'].includes(name),photo=false,water=name==='water'
 let mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:!photo,roughness:name==='glass'?.24:.87,metalness:0})
 let id=({ground:0,road:1,mud:2,roof:3,wood:4,stone:5,plaster:6,solid:7})[name],tile
 if(id!==undefined){tile=tex.load('assets/tex/b'+id+'.webp');tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.anisotropy=4}
 if(leaf){tile=tex.load('assets/tex/leaf.webp');tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.anisotropy=2}
 if(water)mat=new T.MeshBasicMaterial({side:T.DoubleSide})
 mat.customProgramCacheKey=()=>name
 mat.onBeforeCompile=s=>{
  s.uniforms.tick=this.tick
  s.vertexShader='varying vec3 vP;uniform float tick;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 wp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    wp=instanceMatrix*wp;
   #endif
   vP=(modelMatrix*wp).xyz;
   ${leaf?'transformed.x+=sin(tick*1.46+vP.x*.76+vP.z*.42)*'+(name==='plant'?'clamp(position.y*.013,0.,.095)':'.012')+';':''}`)
  s.fragmentShader='varying vec3 vP;uniform float tick;\n'+s.fragmentShader
  if(leaf){s.uniforms.sprig={value:tile}
 s.fragmentShader='uniform sampler2D sprig;\\n'.replace('\\n','\n')+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 n=abs(normalize(cross(dFdx(vP),dFdy(vP))));
 vec2 xz=n.y>.66?vP.xz:(n.x>n.z?vP.zy:vP.xy);
 vec4 fr=texture2D(sprig,xz*.395);
 vec4 coarse=texture2D(sprig,xz*.219+vec2(.26,.61));
 float fade=1.-smoothstep(11.,48.,distance(vP,cameraPosition));
 float treelight=.74+.30*fr.a+.15*coarse.a+(fr.g-.35)*.83;
 diffuseColor.rgb*=mix(1.,clamp(treelight,.56,1.42),fade);`)
  }else if(tile){s.uniforms.surface={value:tile}
   s.fragmentShader='uniform sampler2D surface;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 dN=abs(normalize(cross(dFdx(vP),dFdy(vP))));
   vec2 uvS=dN.y>.66?vP.xz:(dN.x>dN.z?vP.zy:vP.xy);
   float grain=texture2D(surface,uvS*${name==='ground'?'.10':name==='roof'?'.54':'.26'}).r;
   diffuseColor.rgb*=clamp(1.+(grain-.722)*${name==='ground'?'1.38':'1.72'},.58,1.4);`)
  }
  if(water)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',waterShader)
 }
 return this.mats[name]=mat
 }
 async init(){
 const [manifest,trees,forest,green]=await Promise.all([fetchData('manifest.json',true),fetchData('trees.bin'),glb('forest'),glb('green')])
 this.db=manifest;this.trees=new Float32Array(trees);this.nav=new Nav(this.trees);this.navKeys=new Set(manifest.collision);this.models=[]
 for(let scene of [forest,green])scene.traverse(o=>{if(o.isMesh)this.models[+o.name.slice(4)]=o.geometry})
 this.blocks=new Map()
 for(let i=0;i<this.trees.length;i+=8){let k=key(this.trees[i],-this.trees[i+1]);if(!this.blocks.has(k))this.blocks.set(k,[]);this.blocks.get(k).push(i)}
 this.billboard=new T.PlaneGeometry(1,1);this.billboard.translate(0,.5,0)
 this.cards=['crown1','crown0','crown1','pine4','crown2','crown0'].map(name=>{
  let map=tex.load('assets/tex/'+name+'.webp');map.colorSpace=T.SRGBColorSpace;let material=new T.MeshBasicMaterial({map,alphaTest:.39,side:T.DoubleSide,color:0xd9e2c7})
  material.onBeforeCompile=s=>{s.uniforms.tick=this.tick;s.vertexShader='uniform float tick;\\n'.replace('\\n','\n')+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=.008*uv.y*uv.y*sin(instanceMatrix[3].x+tick*1.22+uv.y);')}
  return material})
 }
 vegetation(p,over){
 if(this.treeCenter&&this.treeCenter.distanceTo(p)<(over?100:12)&&this.treeOver===over)return
 this.treeCenter=p.clone();this.treeOver=over
 const b=new Map(),a=this.trees,range=this.opts.far,near=this.opts.tree,mat=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),scale=new V(),pos=new V()
 for(let k of this.groves){this.scene.remove(k);k.dispose()}this.groves=[]
 for(let [cell,ids]of this.blocks){
  if(!over&&dist(cell,p.x,p.z)>range)continue
  for(let i of ids){
   let t=a[i+3],d=Math.hypot(a[i]-p.x,-a[i+1]-p.z),grass=t>=6
   if(grass&&(over||d>near*.83))continue
   if(!over&&d>range)continue
   let flat=over||d>near||(!grass&&d>12)
   if(flat&&((over&&this.level===0&&i%24)||(d>200&&!over&&i%16)))continue
   let id=flat?t+10:t;if(!b.has(id))b.set(id,[]);b.get(id).push(i)
  }
 }
 for(let [id,list]of b){
  let flat=id>=10,t=id%10,geo=flat?this.billboard:this.models[t]
  if(!geo)continue
  let m=new T.InstancedMesh(geo,flat?this.cards[t]:this.material('plant'),list.length*(flat?2:1))
  m.receiveShadow=!flat;m.castShadow=!flat&&t<6
  let j=0
  for(let i of list){
   pos.set(a[i],a[i+2],-a[i+1])
   for(let k=0;k<(flat?2:1);k++){
    q.setFromEuler(e.set(0,a[i+4]+k*1.571,0));scale.set(a[i+5]*(flat?10:1),a[i+7]*(flat?10.65:1),a[i+6])
    m.setMatrixAt(j++,mat.compose(pos,q,scale))
   }
  }
  m.computeBoundingSphere();this.scene.add(m);this.groves.push(m)
 }
 this.renderer.shadowMap.needsUpdate=true
 }
 async load(id,asset){
  if(id[0]==='@'){
   let k=id.slice(1),b=await fetchData('nav/'+k+'.bin')
   if(this.want.has(id)){this.nav.put(k,b);this.loaded.set(id,{asset})}return
  }
  let root=await glb(asset)
  if(this.want.get(id)!==asset){this.release(root);return}
  root.traverse(o=>{if(o.isMesh){let name=o.material.name;o.material.dispose();o.material=this.material(name);o.castShadow=asset!=='far'&&!['ground','water','road'].includes(name);o.receiveShadow=true;o.frustumCulled=true;o.geometry.computeBoundingSphere()}})
  this.drop(id);this.scene.add(root);this.loaded.set(id,{asset,root});this.loads++;this.renderer.shadowMap.needsUpdate=true
 }
 release(root){root.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(!Object.values(this.mats).includes(o.material))o.material.dispose()}})}
 drop(id){let old=this.loaded.get(id);if(!old)return;if(old.root){this.scene.remove(old.root);this.release(old.root)}else this.nav.tiles.delete(id.slice(1));this.loaded.delete(id)}
 plan(p,over,force=false){
  if(!force&&this.last&&this.last.distanceTo(p)<6&&over===this.over)return
  this.last=p.clone();this.over=over;let want=new Map(),near=[]
  if(over)want.set('far','far')
  else{
   let keys=Object.keys(this.db.cells).filter(k=>k.includes('_')&&dist(k,p.x,p.z)<this.opts.range).sort((a,b)=>dist(a,p.x,p.z)-dist(b,p.x,p.z))
   for(let k of keys){
    let d=dist(k,p.x,p.z)
    if(d<17&&this.navKeys.has(k)){want.set('@'+k,k);if(d<3)near.push('@'+k)}
    if(d<24)near.push(k)
    let useProxy=this.db.proxy[k]&&(d>this.opts.detail||this.level===0||(this.level===1&&d>5))
    want.set(k,useProxy?'p'+k:k)
   }
  }
  this.want=want;this.near=over?['far']:near
  for(let id of this.loaded.keys())if(!want.has(id))this.drop(id)
  let need=[...want].filter(([id,a])=>this.loaded.get(id)?.asset!==a)
  this.queue=need.sort(([a],[b])=>Number(near.includes(b))-Number(near.includes(a)))
  this.vegetation(p,over);this.pump()
 }
 pump(){
  while(this.inflight.size<3&&this.queue.length){
   let j=this.queue.findIndex(([id])=>!this.inflight.has(id));if(j<0)break
   let [id,a]=this.queue.splice(j,1)[0];if(this.loaded.get(id)?.asset===a)continue
   this.inflight.add(id);this.load(id,a).catch(e=>{if(this.want.get(id)!==a)return;console.error(id,e);this.error='资源读取失败 '+a;this.notice(this.error)}).finally(()=>{this.inflight.delete(id);this.pump()})
  }
 }
 get ready(){return this.near?.every(id=>this.loaded.has(id))}
 render(t,focus){
  this.tick.value=t;this.dome.position.copy(this.camera.position)
  if(this.focus.distanceToSquared(focus)>4){
   this.focus.copy(focus);this.sun.target.position.copy(focus);this.sun.position.copy(focus).add(new V(-38,65,43));this.renderer.shadowMap.needsUpdate=true
  }
  this.scene.fog.density=this.over?.00017:1.30/this.opts.range
  draw(this.renderer,this.scene,this.camera,this.level,!this.over&&this.level===2,false)
 }
}
