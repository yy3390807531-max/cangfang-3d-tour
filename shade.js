import * as T from 'three';
// Screen-space contact shade, bounded in view metres. Skip it on the low preset and in aerial view.
let target,pass,eye,quad;
export function draw(renderer,scene,cam,quality,active,touch){
 if(!quality||!active||touch&&quality===1){
  if(target){target.dispose();target=null}
  renderer.render(scene,cam);return;
 }
 const {width:w,height:h}=renderer.domElement;
 if(!pass){
  pass=new T.Scene();eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthTest:false,depthWrite:false,uniforms:{image:{value:null},depth:{value:null},proj:{value:new T.Matrix4()},res:{value:new T.Vector2()},fine:{value:1}},
   vertexShader:`varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`
    varying vec2 at;
    uniform sampler2D image,depth;
    uniform mat4 proj;uniform vec2 res;uniform float fine;
    vec3 positionAt(vec2 st){
     float z=texture2D(depth,st).x;
     vec4 p=proj*vec4(vec3(st,z)*2.-1.,1.);return p.xyz/p.w;
    }
    void main(){
     vec4 color=texture2D(image,at);
     vec3 p=positionAt(at);
     vec3 n=normalize(cross(dFdx(p),dFdy(p)));
     if(p.z> -65.&&color.a>.96){
      float radius=clamp(.075-.016*p.z,.1,.52);
      float pixels=clamp(.52*radius*res.y/max(.01,-p.z*proj[1][1]),3.,45.);
      float rot=6.28318*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float ao=0.;float taps=mix(10.,20.,fine);
      for(int i=0;i<20;i++){
       if(float(i)>=taps)break;
       rot+=2.39996;
       float u=(float(i)+.6)/taps;
       vec2 st=at+vec2(cos(rot),sin(rot))*(1.+u*u*pixels)/res;
       vec3 v=positionAt(st)-p;
       float dist=length(v);
       float cosine=max(0.,(dot(n,v)-.0017)/(dist+.0001)-.10);
       ao+=cosine*(1.-smoothstep(.025,radius,dist));
      }
      color.rgb*=max(.39,1.-ao*2.5/taps);
     }
     gl_FragColor=color;
     #include <colorspace_fragment>
    }`
  }));pass.add(quad);
 }
 if(!target||target.width!==w||target.height!==h){
  target?.dispose();target=new T.WebGLRenderTarget(w,h,{samples:touch?0:2,depthTexture:new T.DepthTexture(w,h),colorSpace:T.SRGBColorSpace});
 }
 const u=quad.material.uniforms;u.proj.value.copy(cam.projectionMatrixInverse);u.res.value.set(w,h);u.image.value=target.texture;u.depth.value=target.depthTexture;u.fine.value=+(quality===2);
 renderer.info.autoReset=false;renderer.info.reset();renderer.setRenderTarget(target);renderer.render(scene,cam);
 renderer.setRenderTarget(null);renderer.render(pass,eye);renderer.info.autoReset=true;
}
export function stone(o){
 const m=o.material;
 if(!/granite|plinth|Paving/.test(m.name)||!m.map)return;
 m.map.anisotropy=4;m.bumpMap=m.map;m.bumpScale=m.name==='Pale granite'?.003:m.name==='Rough granite'?.065:.012;
 if(m.name==='Pale granite'){m.color.multiply(new T.Color(.93,.984,1.034));m.roughness=.73}
}
export function mineral(m,tag){
 // Layer a fine grain and broad plaster breakup in world space; no change to silhouettes or inscriptions.
 let prev=m.onBeforeCompile;
 m.onBeforeCompile=(s,r)=>{
  prev(s,r);
  if(tag==='tree'||tag==='water'||tag==='sign')return;
  let code=`
   vec3 surfaceN=normalize(cross(dFdx(wp),dFdy(wp)));
   vec3 a=abs(surfaceN);
   vec2 grainUV=a.y>max(a.x,a.z)?wp.xz:vec2(wp.x*.83+wp.z*.61,wp.y);
   float coat=noise2(grainUV*.66)*.66+noise2(grainUV*3.7)*.34;
   float dust=noise2(grainUV*74.)*.6+noise2(grainUV*19.)*.4;
   float f=1.-smoothstep(12.,39.,length(vViewPosition));
   float mask=1.-smoothstep(.035,.151,diffuseColor.g);
   float warm=smoothstep(.06,.33,diffuseColor.r-diffuseColor.b);
   diffuseColor.rgb*=1.+.28*(coat-.5)+f*.23*(dust-.5);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.09,1.08,1.12),mask);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.99,1.01,1.15),warm);
   vec2 fromHome=wp.xz-vec2(16.,-115.);
   float depth=dot(fromHome,vec2(.559,-.829));
   float across=abs(dot(fromHome,vec2(.829,.559)));
   float indoor=smoothstep(3.26,5.12,depth)*(1.-smoothstep(8.97,9.25,depth))*(1.-smoothstep(5.5,6.1,across))*(1.-smoothstep(14.3,15.12,wp.y));
   diffuseColor.rgb*=1.-.935*indoor;
   float weather=clamp(1.-abs(wp.y-11.10)*2.,0.,1.)*warm;
   diffuseColor.rgb*=1.-weather*(.31-.26*coat);
  `;
  let start=s.fragmentShader.indexOf('vec2 p=wp.xz+');
  if(start>=0){let end=s.fragmentShader.indexOf(';',s.fragmentShader.indexOf('diffuseColor.rgb*=',start));s.fragmentShader=s.fragmentShader.slice(0,start)+code+s.fragmentShader.slice(end+1)}
  if(tag!=='veg')s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float hg=(dust-.5)*f*.0016;
   vec3 tang=dFdx(-vViewPosition),bitang=dFdy(-vViewPosition);
   normal=normalize(normal - clamp(dFdx(hg)/max(.001,length(tang)),-.19,.19)*normalize(tang)-clamp(dFdy(hg)/max(.001,length(bitang)),-.19,.19)*normalize(bitang));`);
 };
}
export function resetLight(){
 if(target){target.dispose();target=null}
 if(quad){quad.geometry.dispose();quad.material.dispose()}
 pass=eye=quad=null;
}


