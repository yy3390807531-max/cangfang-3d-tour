export const key=(x,z)=>Math.floor(x/96)+'_'+Math.floor(z/96);
export function dist(k,x,z){let [i,j]=k.split('_').map(Number);return Math.hypot(Math.max(0,Math.abs(x-96*i-48)-48),Math.max(0,Math.abs(z-96*j-48)-48))}
const clamp=x=>Math.min(1,Math.max(0,x))
function edge(x,z,a,b,c,d,e,f,h){
 let u=d-a,v=f-c,t=clamp(((x-a)*u+(z-c)*v)/(u*u+v*v||1)),y=b+t*(e-b);
 return y>h+.33&&y<h+1.7&&(x-a-t*u)**2+(z-c-t*v)**2<.056
}
export function against(lines,x,z,r=.28){
 for(let [a,b,c,d]of lines){if(x<Math.min(a,c)-r||x>Math.max(a,c)+r||z<Math.min(b,d)-r||z>Math.max(b,d)+r)continue
 const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1));if((x-a-t*u)**2+(z-b-t*v)**2<r*r)return true}
 return false
}
export class Nav{
 room='';extras=null;signs=true;tiles=new Map(); trunks=new Map()
 constructor(trees){for(let i=0;i<trees.length;i+=8){if(trees[i+3]>5)continue;let x=trees[i],z=-trees[i+1],k=Math.floor(x/4)*10000+Math.floor(z/4);if(!this.trunks.has(k))this.trunks.set(k,[]);this.trunks.get(k).push([x,z,trees[i+2],.17+.13*trees[i+5]])}}
 put(k,b){let d=new Uint32Array(b);this.tiles.set(k,[d,new Float32Array(b,(1025+d[1024])*4)])}
 test(x,z,h,spawn=false,probe=false){
 if(this.room)return Math.abs(x)>6.78||Math.abs(z)>6.88||against(this.extras.walls[this.room],x,z)?null:0
 if(this.extras&&this.signs&&Math.abs(x+365)<17&&Math.abs(z+114)<14&&against(this.extras.walls.P,x,z))return null
 let tile=this.tiles.get(key(x,z));if(!tile)return null;
 let [idx,a]=tile,cell=(Math.floor(x/3)&31)+32*(Math.floor(z/3)&31)
 let soil=-1e4,road=-1e4,flat=-1e4,water=-1e4,blocked=false;
 for(let i=idx[cell]+1025;i<idx[cell+1]+1025;i++){
  let n=idx[i]*10,t=a[n+9],ax=a[n],ay=a[n+1],az=a[n+2],bx=a[n+3],by=a[n+4],bz=a[n+5],cx=a[n+6],cy=a[n+7],cz=a[n+8]
  if(t===2){
   if(spawn||Math.max(ay,by,cy)<=h+.33||Math.min(ay,by,cy)>h+1.69)continue
   if(edge(x,z,ax,ay,az,bx,by,bz,h)||edge(x,z,bx,by,bz,cx,cy,cz,h)||edge(x,z,cx,cy,cz,ax,ay,az,h))blocked=true
   continue
  }
  let u=bx-ax,v=bz-az,w=cx-ax,r=cz-az,d=u*r-v*w;if(Math.abs(d)<1e-8)continue
  let p=((x-ax)*r-(z-az)*w)/d,q=((z-az)*u-(x-ax)*v)/d;
  // Permit a 2 mm edge snap on road edges and 5 mm on level tread joints. Vertical obstacles remain rigid.
  let eps=t===3?.002/Math.abs(d):t===1&&Math.max(ay,by,cy)-Math.min(ay,by,cy)<.012?.005/Math.abs(d):0;
  if(p< -eps*Math.hypot(w,r)-1e-5||q< -eps*Math.hypot(u,v)-1e-5||p+q>1+eps*Math.hypot(u-w,v-r)+1e-5)continue
  let y=ay+p*(by-ay)+q*(cy-ay)
  if(t===0)soil=Math.max(soil,y)
  if(t===4)water=Math.max(water,y)
  if(t===3&&y<h+1.2)road=Math.max(road,y)
  if(t===1){
   if(y>h+.37&&y<h+1.66&&!spawn)blocked=true;
   if(y<=h+(spawn?.65:.37))flat=Math.max(flat,y)
  }
 }
 if(this.extras&&Math.abs(x+114.487)<.04&&Math.abs(z+136.326)<.04){
 const m=this.extras.bridge
 for(const ids of m.f){const [[a,b,c],[d,e,f],[g,i,j]]=ids.map(n=>m.v[n]),den=(d-a)*(i-b)-(e-b)*(g-a),u=((x-a)*(i-b)+(z+b)*(g-a))/den,v=(-(d-a)*(z+b)-(x-a)*(e-b))/den
 if(u>=0&&v>=0&&u+v<=1)road=c+u*(f-c)+v*(j-c)}
 }
 let y=road>h-.47?road:soil
 if(flat>y-.045&&flat>h-.56)y=Math.max(y,flat)
 // Confirm support on both sides of the narrow creek deck joint. Never override a blocker.
 if(!probe&&!blocked&&Math.abs(x+130.29)<1.7&&Math.abs(z+139.64)<1.7&&y<h-.11&&y>h-.36&&y>water+.015){
  const a=this.test(x,z-.036,h,false,true),b=this.test(x,z+.036,h,false,true)
  if(a!=null&&b!=null&&Math.abs(a-b)<.04&&Math.abs(a-h)<.06)y=(a+b)/2
 }
 if(spawn)return y>water+.015&&Math.abs(y-h)<2.5?y:null
 if(blocked||y<=water+.015||y>h+.37||y<h-.46)return null
 for(let xx=Math.floor((x-.5)/4);xx<=Math.floor((x+.5)/4);xx++)for(let zz=Math.floor((z-.5)/4);zz<=Math.floor((z+.5)/4);zz++){
  let trunks=this.trunks.get(xx*10000+zz);if(trunks)for(let [a,b,c,r]of trunks)if(Math.abs(h-c)<2&&(x-a)**2+(z-b)**2<r*r)return null
 }
 return y
 }
 cameraClear(x,y,z){
 if(this.room)return y<4.15&&Math.abs(x)<6.84&&Math.abs(z)<6.86&&!against(this.extras.walls[this.room],x,z,.17)
 if(this.signs&&this.extras&&Math.abs(x+365)<17&&Math.abs(z+114)<14&&y<13.32&&against(this.extras.walls.P,x,z,.18))return false
 const tile=this.tiles.get(key(x,z));if(!tile)return false
 const [idx,a]=tile,cell=(Math.floor(x/3)&31)+32*(Math.floor(z/3)&31)
 for(let i=idx[cell]+1025;i<idx[cell+1]+1025;i++){
 let n=idx[i]*10,t=a[n+9],ax=a[n],ay=a[n+1],az=a[n+2],bx=a[n+3],by=a[n+4],bz=a[n+5],cx=a[n+6],cy=a[n+7],cz=a[n+8]
 if(Math.max(ay,by,cy)<y-.17)continue
 if(t===2){if(Math.min(ay,by,cy)<y+.16&&against([[ax,az,bx,bz],[bx,bz,cx,cz],[cx,cz,ax,az]],x,z,.155))return false;continue}
 const u=bx-ax,v=bz-az,w=cx-ax,r=cz-az,d=u*r-v*w;if(Math.abs(d)<1e-8)continue
 const b=((x-ax)*r-(z-az)*w)/d,c=((z-az)*u-(x-ax)*v)/d
 if(b>=0&&c>=0&&b+c<=1){const h=ay+(by-ay)*b+(cy-ay)*c;if(t===1?Math.abs(h-y)<.21:h>y-.18)return false}
 }
 return true
 }
 move(p,dx,dz){
 let count=Math.ceil(Math.hypot(dx,dz)/.09);if(!count)return
 for(let i=0;i<count;i++){
  let ok=false
  for(let [a,b]of [[dx,dz],[dx,0],[0,dz]]){
   if(!(a||b))continue;let x=p.x+a/count,z=p.z+b/count,y=this.test(x,z,p.y)
   if(y!=null){p.x=x;p.z=z;p.y=y;ok=true;break}
  }
  if(!ok)break
 }
 }
}





