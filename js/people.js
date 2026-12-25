// The people in the building: six residents and the Lineman. Bodies and walking come from Microsoft Rocketbox (MIT);
// everything else (repairing, crawling, being carried, hanging, the killer's clothes and tools) is made here.
const FOLK=[{n:'Imran',t:'Delivery rider'},{n:'Kavya',t:'Nursing student'},{n:'Arjun',t:'Office clerk'},{n:'Salma',t:'School teacher'},{n:'Mani',t:'Night watchman'},{n:'Leela',t:'Seamstress'}];
const FOLK_F=[0,1,0,1,0,1];
// main joints, always in this order
const J_={Pl:0,Sp:1,S1:2,S2:3,Nk:4,Hd:5,LC:6,LU:7,LF:8,LH:9,RC:10,RU:11,RF:12,RH:13,LT:14,LK:15,LA:16,LO:17,RT:18,RK:19,RA:20,RO:21};
const JP=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20],JN=22;
const J_TOP=[3,4,5,6,7,8,9,10,11,12,13],J_LL=[14,15,16,17],J_RL=[18,19,20,21],J_LA=[6,7,8,9],J_RA=[10,11,12,13];
const _qa=new THREE.Quaternion,_qb=new THREE.Quaternion,_qc=new THREE.Quaternion,_eu=new THREE.Euler,_va=new THREE.Vector3,_vb=new THREE.Vector3,_vc=new THREE.Vector3,_vd=new THREE.Vector3,_ve=new THREE.Vector3,_ma=new THREE.Matrix4,_mb=new THREE.Matrix4,_one=new THREE.Vector3(1,1,1);
const qeu=(x,y,z,o='YXZ')=>_qa.setFromEuler(_eu.set(x,y,z,o));
const easeIO=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
const wob=(t,a=0)=>Math.sin(t*1.7+a)*.5+Math.sin(t*2.9+a*2.3)*.3+Math.sin(t*4.7+a*1.1)*.2; // smooth, never quite repeating

// ---- files
const People={ready:false,c:{},r:{},
 async load(on=()=>{}){if(this._p)return this._p;return this._p=(async()=>{
  await Promise.all([loadPack('people'),loadPack('people2')]);on(.4);
  {const b=assetBuf('ppl_clips'),n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let o=4+n;for(const c of h){c.a=new Int16Array(b,o,c.f*91);o+=c.f*182;this.c[c.n]=c}}
  const L=['p0','p1','p2','p3','p4','p5','k'];let i=0;for(const k of L){if(!ASSET['ppl_'+k])continue;this.r[k]=rigData(assetBuf('ppl_'+k));
   const[c,n,r]=await Promise.all([assetTex('ppl_'+k+'_c',{srgb:true}),assetTex('ppl_'+k+'_n'),assetTex('ppl_'+k+'_r')]);this.r[k].tex=[c,n,r];on(.4+.6*++i/L.length)}
  KB.t=await Promise.all([assetTex('ppl_st_c',{srgb:true}),assetTex('ppl_st_n'),assetTex('ppl_st_r')]);this.ready=true})()}};
function rigData(b){const v=new DataView(b),n=v.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let o=4+n;const c=h.n,take=(T,k)=>{const a=new T(b.slice(o,o+k*T.BYTES_PER_ELEMENT));o+=k*T.BYTES_PER_ELEMENT;return a};
 const P=take(Int16Array,c*4),N=take(Int8Array,c*4),U=take(Uint16Array,c*2),J=take(Uint8Array,c*4),W=take(Uint8Array,c*4),I=take(Uint16Array,h.ni),p=new Float32Array(c*3);for(let i=0;i<c;i++)for(let k=0;k<3;k++)p[i*3+k]=P[i*4+k]/32767*h.sc+h.cen[k];
 const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));const nn=new Int8Array(c*3);for(let i=0;i<c;i++)for(let k=0;k<3;k++)nn[i*3+k]=N[i*4+k];g.setAttribute('normal',new THREE.BufferAttribute(nn,3,true));g.setAttribute('uv',new THREE.BufferAttribute(U,2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4,true));g.setIndex(new THREE.BufferAttribute(I,1));
 const nb=h.b.length,par=h.par,bp=h.b.map(a=>new THREE.Vector3(a[0],a[1],a[2])),bq=h.b.map(a=>new THREE.Quaternion(a[3],a[4],a[5],a[6])),inv=h.b.map((a,i)=>new THREE.Matrix4().compose(bp[i],bq[i],_one).invert());
 // joint positions relative to the parent joint; the parent list here hangs thighs on the pelvis and shoulders on the chest
 const off=bp.map((p,i)=>par[i]<0?new THREE.Vector3:p.clone().sub(bp[par[i]]).applyQuaternion(bq[par[i]].clone().invert())),rel=bq.map((q,i)=>par[i]<0?q.clone():bq[par[i]].clone().invert().multiply(q));
 return{g,nb,par,bp,bq,inv,off,rel,hip:bp[0].y,parts:h.parts}}

// ---- a pose: world directions of every joint in the body's own space (y up, facing -z), pelvis place, how closed the hands are
class Pose{constructor(){this.q=new Float32Array(JN*4);this.p=new Float32Array(3);this.f=new Float32Array(4)} // f: left hand, right hand, jaw, eyelids
 copy(o){this.q.set(o.q);this.p.set(o.p);this.f.set(o.f);return this}
 mix(o,k){if(k<=0)return this;const a=this.q,b=o.q;for(let i=0;i<88;i+=4){const s=a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]+a[i+3]*b[i+3]<0?-k:k,j=1-k;let x=a[i]*j+b[i]*s,y=a[i+1]*j+b[i+1]*s,z=a[i+2]*j+b[i+2]*s,w=a[i+3]*j+b[i+3]*s;const l=1/Math.sqrt(x*x+y*y+z*z+w*w);a[i]=x*l;a[i+1]=y*l;a[i+2]=z*l;a[i+3]=w*l}for(let i=0;i<3;i++)this.p[i]+=(o.p[i]-this.p[i])*k;for(let i=0;i<4;i++)this.f[i]+=(o.f[i]-this.f[i])*k;return this}
 get(i,q){return q.fromArray(this.q,i*4)}set(i,q){q.toArray(this.q,i*4)}
 turn(list,q){for(const i of list){_qc.fromArray(this.q,i*4).premultiply(q);_qc.toArray(this.q,i*4)}}
 // bend the back: x forward is minus, y turn, z tilt; shared over the three back joints, arms and head go along
 bend(x,y,z,head=1){for(const[i,k]of[[1,.33],[2,.68]]){this.turn([i],qeu(x*k,y*k,z*k))}this.turn([3,6,7,8,9,10,11,12,13],qeu(x,y,z));this.turn([4],qeu(x*(.5+.5*head),y*(.5+.5*head),z*(.5+.5*head)));this.turn([5],qeu(x*head,y*head,z*head))}
 look(x,y,z=0){this.turn([4],qeu(x*.4,y*.45,z*.4));this.turn([5],qeu(x,y,z))}}
class Bones_{ // solves positions for one body
 constructor(R){this.R=R;this.w=new Float32Array(JN*3)}
 fk(P){const w=this.w,o=this.R.off;w[0]=P.p[0];w[1]=P.p[1];w[2]=P.p[2];for(let i=1;i<JN;i++)this.at(P,i,o);return this}
 at(P,i,o=this.R.off){const w=this.w,p=JP[i];_va.copy(o[i]).applyQuaternion(_qb.fromArray(P.q,p*4));w[i*3]=w[p*3]+_va.x;w[i*3+1]=w[p*3+1]+_va.y;w[i*3+2]=w[p*3+2]+_va.z}
 v(i,out){return out.fromArray(this.w,i*3)}
 // put the end of an arm or leg at a point. pole: where elbow or knee points. end: wanted direction of hand or foot, or null to keep it as it is
 limb(P,a,x,y,z,px,py,pz,k=1,end=null){const b=a+1,c=a+2,A=this.v(a,new THREE.Vector3),C=this.v(c,_vb),T=_vc.set(x,y,z);if(k<1)T.lerpVectors(C,T,k);const o=this.R.off,l1=o[b].length(),l2=o[c].length(),d=_vd.copy(T).sub(A);let L=d.length();const mx=(l1+l2)*.9985,mn=Math.abs(l1-l2)+.03;d.divideScalar(L||1);L=clamp(L,mn,mx);
  const e=_ve.set(px,py,pz);e.addScaledVector(d,-e.dot(d)).normalize();const ca=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),sa=Math.sqrt(1-ca*ca);
  const m=new THREE.Vector3().copy(d).multiplyScalar(ca).addScaledVector(e,sa),t=new THREE.Vector3().copy(d).multiplyScalar(L).addScaledVector(m,-l1).normalize(),z_=new THREE.Vector3().crossVectors(d,e).normalize();
  const oB=new THREE.Quaternion().fromArray(P.q,b*4),oC=new THREE.Quaternion().fromArray(P.q,c*4),oD=c+1<JN&&JP[c+1]===c&&a>=14?new THREE.Quaternion().fromArray(P.q,(c+1)*4):null,Y=new THREE.Vector3(),q=new THREE.Quaternion;
  Y.crossVectors(z_,m);q.setFromRotationMatrix(_ma.makeBasis(m,Y,z_));if(k<1)q.slerp(_qb.fromArray(P.q,a*4),(1-k)*.5);P.set(a,q);Y.crossVectors(z_,t);q.setFromRotationMatrix(_ma.makeBasis(t,Y,z_));P.set(b,q);
  if(a<14){if(end)P.set(c,k<1?oC.slerp(end,k):end);else P.set(c,q.multiply(oB.invert()).multiply(oC))}else if(end){const rel=oC.clone().invert().multiply(oD);P.set(c,k<1?oC.slerp(end,k):end);P.set(c+1,_qa.fromArray(P.q,c*4).clone().multiply(rel))}
  for(let i=a+1;i<=(a>=14?a+3:a+2);i++)this.at(P,i)}}
// hand direction from where the fingers point and where the palm looks
const palm=(fx,fy,fz,px,py,pz)=>{const x=new THREE.Vector3(fx,fy,fz).normalize(),y=new THREE.Vector3(px,py,pz);y.addScaledVector(x,-y.dot(x)).normalize();const z=new THREE.Vector3().crossVectors(x,y);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const _cp=new Pose;
function clipAt(P,n,u,dst){const c=People.c[n],a=c.a;u-=Math.floor(u);const f=u*(c.f-1),i=Math.min(c.f-2,f|0),k=f-i,o=i*91,s=(1-k)/32767,e=k/32767;for(let j=0;j<88;j+=4){let x=a[o+j]*s+a[o+91+j]*e,y=a[o+j+1]*s+a[o+92+j]*e,z=a[o+j+2]*s+a[o+93+j]*e,w=a[o+j+3]*s+a[o+94+j]*e;const l=1/Math.sqrt(x*x+y*y+z*z+w*w);P.q[j]=x*l;P.q[j+1]=y*l;P.q[j+2]=z*l;P.q[j+3]=w*l}for(let j=0;j<3;j++)P.p[j]=(a[o+88+j]*(1-k)+a[o+179+j]*k)/1e4;return P}
// ping-pong for standing clips, so the end never jumps to the start
const loopU=(n,t)=>{const d=People.c[n].d,u=(t/d)%2;return u>1?2-u:Math.min(u,.9999)};

// ---- materials
const BLOOD_GLSL=`
float pbh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float pbn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(pbh(i),pbh(i+vec3(1,0,0)),f.x),mix(pbh(i+vec3(0,1,0)),pbh(i+vec3(1,1,0)),f.x),f.y),mix(mix(pbh(i+vec3(0,0,1)),pbh(i+vec3(1,0,1)),f.x),mix(pbh(i+vec3(0,1,1)),pbh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
function skinMat(R,o={}){const[c,n,r]=R.tex,m=new THREE.MeshStandardMaterial({map:c,normalMap:n,roughnessMap:r,metalnessMap:r,roughness:1,metalness:1,alphaTest:.42,side:o.two?THREE.DoubleSide:THREE.FrontSide,normalScale:new THREE.Vector2(o.two?.55:1.1,(o.flip?-1:1)*(o.two?.55:1.1))});
 if(typeof patchLit==='function')patchLit(m,{sss:o.sss,rim:o.rim===undefined?.25:o.rim,wet:.5,noise:0});
 const u=m.userData.hurt={value:0},ow=m.userData.own={value:0},p=m.onBeforeCompile,k=m.customProgramCacheKey;m.onBeforeCompile=(s,g)=>{p&&p.call(m,s,g);s.uniforms.uHurt=u;s.uniforms.uOwn=ow;s.vertexShader='varying vec3 vBP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBP=position;');
  s.fragmentShader='#define PPL\n'+s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uHurt,uOwn;float pSl=0.;varying vec3 vBP;'+BLOOD_GLSL).replace('#include <map_fragment>',`#include <map_fragment>
float bldK=0.;vec3 pGr=vec3(0.);if(uHurt>.01){float bn=pbn(vBP*vec3(13.,7.,13.))*.55+pbn(vBP*34.)*.3+pbn(vBP*90.)*.15;float d1=length((vBP-vec3(.10,1.08,-.11))*vec3(1.,.62,1.)),d2=length((vBP-vec3(.13,1.40,-.04))*vec3(1.,.8,1.)),d3=length((vBP-vec3(.11,.78,-.08))*vec3(1.4,.42,1.));bldK=max(max(smoothstep(.20,.05,d1-(bn-.5)*.30),smoothstep(.12,.02,d2-(bn-.5)*.22)*.8),smoothstep(.13,.02,d3-(bn-.55)*.26)*.8)*uHurt;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.040,.004,.003)*(.6+.8*bn),bldK*.92);}`).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(dot(normal,vViewPosition)<0.){normal=-normal;\n#ifdef USE_NORMALMAP_TANGENTSPACE\ntbn[2]=normal;\n#endif\n}').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+pGr-dot(pGr,normal)*normal);').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
if(uHole<-.5){
// hair and black cloth are never glossy; cloth gets a fine weave, skin fine unevenness
float pCl=smoothstep(.60,.70,texelRoughness.g),pDk=1.-smoothstep(.012,.05,dot(diffuseColor.rgb,vec3(.33)));
{vec4 a=texture2D(uNoise,vMapUv*vec2(9.,5.6)),b=texture2D(uNoise,vMapUv*vec2(41.,26.)+.3);float f=(a.g-.5)*.5+(b.g-.5);
diffuseColor.rgb*=1.+f*mix(.10,.42,pCl);roughnessFactor=clamp(roughnessFactor+f*.22+pCl*.08,.3,1.);roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.8),pDk);}
}else{vec3 q=mat3(.80,.36,-.48,-.48,.86,-.16,.36,.36,.86)*vBP*230.;float pFar=1.-smoothstep(.45,1.5,length(vViewPosition));float n0=pbn(q),n1=pbn(vBP*31.);vec3 gr=vec3(pbn(q+vec3(.6,0.,0.)),pbn(q+vec3(0.,.6,0.)),pbn(q+vec3(0.,0.,.6)))-n0;
pGr=gr*.34*pFar;
if(uHole>.5){float ax=abs(vBP.x),sl=(1.-smoothstep(uWr-.035,uWr-.015,ax))*smoothstep(.20,.27,ax);pSl=sl;texelRoughness.r=mix(texelRoughness.r,1.,sl);{vec3 s=vec3(ax*34.,vBP.y*9.,vBP.z*9.);s.x+=2.4*pbn(vBP*13.);float f0=pbn(s),f1=pbn(s*2.1+3.);float hh=(f0+.35*f1)*.016;vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp),sn=normalize(cross(sx,sy)),r1=cross(sy,sn),r2=cross(sn,sx);float dt=dot(sx,r1);vec3 fd=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)/max(abs(dt),1e-9);fd*=min(1.,1.4/max(length(fd),.001));float tw=sin((ax*.8+vBP.y+vBP.z)*2600.),wv=pbn(vBP*vec3(900.,900.,900.));pGr-=fd*sl;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(textureLod(map,vMapUv,5.).rgb,vec3(.33)))*vec3(1.05,.98,.86)*.34,.94*sl)*(1.+sl*(.16*tw*pFar+.30*(wv-.5)))*mix(1.,.45+.9*f0,sl);roughnessFactor=mix(roughnessFactor,clamp(.74+.2*(f1-.5),.6,1.),sl);}}
roughnessFactor=clamp(max(roughnessFactor,.50)*(.92+.30*n1)+(n0-.5)*.12*pFar+.05,.48,1.);diffuseColor.rgb*=.86+.16*n1+.24*(n0-.5)*pFar;}
roughnessFactor=mix(roughnessFactor,.34,bldK*.8);`).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(uHole>-.5)metalnessFactor*=uHole>.5?smoothstep(.55,.9,metalnessFactor)*(1.-pSl):0.;else{metalnessFactor*=.5;diffuseColor.rgb*=1.-.6*metalnessFactor;}').replace('#include <alphahash_fragment>','#ifdef USE_ALPHAHASH\nif(diffuseColor.a<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;\n#endif')};
 {const b=m.onBeforeCompile,h={value:R.parts?(o.two?1:0):-1};m.onBeforeCompile=(s,g)=>{b.call(m,s,g);s.uniforms.uHole=h;s.uniforms.uWr={value:Math.abs(R.bp[9].x)};s.fragmentShader='uniform float uHole,uWr;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=uOwn*vec3(1.,.84,.62)*diffuseColor.rgb*(.25+.75*max(0.,dot(normal,vec3(.55,.45,.70))));\nif(uHole>.5)outgoingLight*=.03+.97*smoothstep(.0002,.0012,dot(diffuseColor.rgb,vec3(.34)));\n#include <opaque_fragment>')}}m.customProgramCacheKey=()=>(k?k.call(m):'')+'ppl';return m}

// ---- one body on screen
const FAKE_BONES=[];
class Rig{constructor(R,mat,geo){this.R=R;const nb=R.nb;while(FAKE_BONES.length<nb)FAKE_BONES.push(new THREE.Bone);const sk=this.sk=new THREE.Skeleton(FAKE_BONES.slice(0,nb),R.inv);sk.update=()=>{};const m=this.m=new THREE.SkinnedMesh(geo||R.g,mat);m.bindMode='detached';m.bindMatrix.identity();m.bindMatrixInverse.identity();m.skeleton=sk;m.castShadow=m.receiveShadow=true;m.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),1.7);m.boundingBox=new THREE.Box3(new THREE.Vector3(-1.5,-.5,-1.5),new THREE.Vector3(1.5,2.6,1.5));m.computeBoundingSphere=m.computeBoundingBox=()=>{};sk.computeBoneTexture();
  this.b=new Bones_(R);this.P=new Pose;this.wp=R.bp.map(p=>p.clone());this.wq=R.bq.map(q=>q.clone());this.blinkT=1+Math.random()*3;this.write()}
 write(){const{R,P,b,wp,wq,sk}=this,BM=sk.boneMatrices;b.fk(P);for(let i=0;i<R.nb;i++){if(i<JN){wq[i].fromArray(P.q,i*4);wp[i].fromArray(b.w,i*3)}else{const p=R.par[i];wq[i].copy(wq[p]).multiply(R.rel[i]);if(i<52){const s=i<37?0:1,n=(i-22)%15,j=n%3,fi=(n/3)|0,c=P.f[s];if(fi===0)wq[i].multiply(_qa.setFromEuler(_eu.set(0,-c*(j?0:.35),c*[.15,.55,.7][j])));else wq[i].multiply(_qa.setFromEuler(_eu.set(0,(fi-2.2)*.05*(1-c)*(s?-1:1),c*[1.18,1.0,.95][j]+(fi-2.5)*.05)))}
    else if(i===52)wq[i].multiply(_qa.setFromEuler(_eu.set(0,0,P.f[2]*-.36)));else if(P.f[3]>.01)wq[i].premultiply(_qc.copy(wq[5]).multiply(_qb.copy(R.bq[5]).invert()).multiply(_qa.setFromEuler(_eu.set(-P.f[3]*.42,0,0))).multiply(_qb.copy(wq[5]).multiply(_qa.copy(R.bq[5]).invert()).invert()));
    wp[i].copy(R.off[i]).applyQuaternion(wq[p]).add(wp[p])}
   _ma.compose(wp[i],wq[i],_one).multiply(R.inv[i]).toArray(BM,i*16)}
  if(sk.boneTexture)sk.boneTexture.needsUpdate=true}}

// ---- body motion shared by survivors and the killer
const GAIT={m:[[0,'mIdle'],[.95,'mWalkS'],[1.25,'mWalk'],[2,'mWalkF'],[3.3,'mRun'],[5.8,'mRunF']],f:[[0,'fIdle'],[1.2,'fWalk'],[2,'fWalkF'],[3.2,'fRun'],[5.6,'fRunF']],h:[[0,'mIdle'],[1.3,'fHurtW'],[3,'fHurtR'],[6,'fHurtR']],k:[[0,'mAngry'],[1,'mWalkS'],[1.7,'mWalkF'],[3.4,'mRun'],[6,'mRunF']]};
const _g1=new Pose,_g2=new Pose;
// returns the length of one full stride (two steps) at this speed
function gait(P,set,v,ph,t,idle){const G=GAIT[set];let i=0;while(i<G.length-2&&v>=G[i+1][0])i++;const k=clamp((v-G[i][0])/(G[i+1][0]-G[i][0]),0,1),A=i===0&&idle?idle:G[i][1],B=G[i+1][1],cA=People.c[A],cB=People.c[B];clipAt(P,A,cA.s?ph:loopU(A,t));if(k>0)P.mix(clipAt(_cp,B,ph),k);P.f.fill(0);return cA.s?lerp(cA.s,cB.s,k):cB.s}

class Person{
 constructor(scene,o,killer){this.o=o;this.k=!!killer;const R=this.R=People.r[killer?'k':'p'+o%6],F=this.F=!killer&&!!FOLK_F[o%6],g=this.g=new THREE.Group;scene.add(g);g.rotation.order='YXZ';this.sc=killer?1.1:[1,.98,1.01,.97,.985,.965][o%6];
  this.mat=skinMat(R,killer?{two:1,rim:.34,sss:{color:0x3a3426,strength:.15}}:{sss:{color:0xc04c30,strength:.9,thin:.2},rim:.3});this.rig=new Rig(R,this.mat);g.add(this.rig.m);g.scale.setScalar(this.sc);
  this.P=new Pose;this.S={};this.w={};this.ph=Math.random();this.v=0;this.hu=0;this.t0=Math.random()*50;this.yaw=null;this.yr=0;this.mv=0;this.ls='';this.ts=0;this.vt=9;this.sw=9;this.fr=0;this.lx=0;this.ly=0;this.nt=0;this.px=null;this.br=0;
  this.mz=new THREE.Vector3;this.dir=new THREE.Vector3(0,0,-1);this.hand={L:new THREE.Matrix4,R:new THREE.Matrix4};if(this.k&&typeof dressKiller==='function')dressKiller(this)}
 pose(n){return this.S[n]||(this.S[n]=new Pose)}
 update(dt,t,s,vis){const g=this.g;dt=Math.min(dt,.1);g.visible=!!vis&&!s.hid;const b=this.rig.b;t+=this.t0;this.vt+=dt;this.sw+=dt;this.ts+=dt;
  if(s.grab)this.sw=0;const st=s.st||'ok',vb=!!(s.fl&16);if(vb&&!this.vb)this.vt=0;this.vb=vb;if(st!==this.ls){this.was=this.ls;this.ls=st;this.ts=0}
  // which way the body really moves, for sideways and backward steps
  let sp=s.sp||0;if(this.px!==null&&dt>0){const dx=s.x-this.px,dz=s.z-this.pz,d=hyp(dx,dz);if(d>.002&&d<1){const a=wrap(Math.atan2(-dx,-dz)-s.yaw);this.md=a}}this.px=s.x;this.pz=s.z;
  this.v=damp(this.v,sp,9,dt);if(this.yaw===null)this.yaw=s.yaw;const dy=wrap(s.yaw-this.yaw);this.yaw=s.yaw;this.yr=damp(this.yr,clamp(dy/Math.max(dt,.004),-5,5),8,dt);
  const md=sp>.25?(this.md||0):0,rev=Math.abs(md)>2.0?-1:1,ma=rev<0?wrap(md+Math.PI):md;this.mv=damp(this.mv,clamp(ma,-1.35,1.35),9,dt);
  const hurt=!this.k&&(st==='hurt'||st==='down'||st==='carry'||st==='hook'||st==='dead');this.hu=damp(this.hu,st==='hurt'?1:0,5,dt);this.mat.userData.hurt.value=damp(this.mat.userData.hurt.value,hurt?1:this.k?.28:0,4,dt);
  // carried people sit on the killer's shoulder; everybody else stands where the host says
  const C=st==='carry'&&s.carrier&&s.carrier.g?s.carrier:null;if(C){g.position.copy(C.g.position);g.rotation.y=C.g.rotation.y;this.C=C}else{g.position.set(s.x,s.y||0,s.z);g.rotation.y=s.yaw}
  this.mat.userData.own.value=s.mine?.10:0;this.rig.m.castShadow=!s.mine;if(!g.visible){this.aim(s);return}
  const c=this.c={t,dt,v:this.v/this.sc,s,st,rev,ac:s.ac||''};
  // choose what the body is doing
  let want='lo';if(this.k){if(s.stun)want='stun';else if(c.ac==='break')want='stomp';else if(c.ac==='kick')want='kick';else if(c.ac==='pick')want='pick';else if(c.ac==='hook')want='lift'}
  else if(st==='down')want=this.ts<.55?'fall':'crawl';else if(st==='carry')want='carried';else if(st==='hook')want='hang';else if(st==='dead')want=this.was==='hook'||this.dh?'hang':'dead';else if(vb||this.vt<.85)want='vault';
  else if(c.ac==='gen'||c.ac==='hatch')want='work';else if(c.ac==='heal')want='heal';else if(c.ac==='gate')want='lever';else if(c.ac==='unhook')want='reach';else if(s.fl&2)want='cr';
  if(st==='hook')this.dh=1;else if(st!=='dead')this.dh=0;
  if(!(want in this.w))this.w[want]=0;const rate={vault:14,fall:9,crawl:5,hang:9,carried:9,dead:5,stun:12}[want]||8.5;let tot=0,A=null;
  for(const n in this.w){this.w[n]=damp(this.w[n],n===want?1:0,rate,dt);if(this.w[n]<.008&&n!==want){delete this.w[n];continue}}
  if(!this.init){this.init=1;for(const n in this.w)this.w[n]=n===want?1:0}
  for(const n in this.w){const w=this.w[n],Q=this.pose(n);this['p_'+n](Q,c);tot+=w;if(!A)A=this.P.copy(Q);else if(tot>0)A.mix(Q,w/tot)}
  if(this.k)this.arms(A,c);
  // breathing, blinking, mouth
  const ex=this.br=damp(this.br,clamp(this.v/4,0,1)+(this.hu||st==='down'?.7:0),1,dt),bt=t*(1.5+ex*2.2);if(st!=='dead'){const q=Math.sin(bt)*(.012+.016*ex);A.turn([3],qeu(q,0,0));A.turn([6],qeu(0,0,-q*1.6));A.turn([10],qeu(0,0,q*1.6));A.f[2]=Math.max(A.f[2],(ex>.3?.10+.10*Math.sin(bt):0)+(this.hu>.5||st==='hook'?.12:0))}
  this.nt-=dt;if(this.nt<0)this.nt=1.2+Math.random()*3.6;A.f[3]=st==='dead'?.75:Math.max(A.f[3],this.nt<.14?Math.sin(this.nt/.14*Math.PI):0);
  this.rig.P=A;this.rig.write();this.aim(s);if(this.after)this.after(dt,t,s,c)}
 aim(s){const cp=Math.cos(s.pitch||0),d=this.dir.set(-Math.sin(s.yaw)*cp,Math.sin(s.pitch||0),-Math.cos(s.yaw)*cp);if(!this.k){this.mz.set(s.x,(s.y||0)+1.2,s.z);return}
  if(this.lens&&this.g.visible)this.mz.copy(this.lens).applyMatrix4(this.g.matrixWorld.compose(this.g.position,this.g.quaternion,this.g.scale));else this.mz.set(s.x-Math.cos(s.yaw)*.24+d.x*.62,(s.y||0)+1.32+d.y*.5,s.z+Math.sin(s.yaw)*.24+d.z*.62)}
 // ---- standing, walking, running
 p_lo(P,c){const F=this.F,b=this.rig.b,v=c.v,K=this.k;this.fr=damp(this.fr,1,1,c.dt);
  const idle=K?'mIdle':c.s.froze?(F?'fIdle':'mIdle'):F?'fNerv':'mNerv';let st=gait(P,K?'k':F?'f':'m',v,this.ph,c.t,idle);
  if(this.hu>.01){const s2=gait(_g1,'h',v,this.ph,c.t,idle);P.mix(_g1,this.hu);st=lerp(st,s2,this.hu)}
  if(this.lastT!==c.t){this.lastT=c.t;this.ph=(this.ph+c.rev*c.dt*v/st+1)%1}const kY=this.R.hip/(F?.923:.895);P.p[1]*=kY;P.p[0]*=.8;
  // feet go where the body goes, chest keeps looking ahead
  const m=this.mv,mw=clamp(v/.8,0,1);if(Math.abs(m)>.02){const q=(k)=>qeu(0,m*k*mw,0);P.turn([0,...J_LL,...J_RL],q(1));P.turn([1],q(.7));P.turn([2],q(.4));P.turn([3,...J_LA,...J_RA],q(.15))}
  const run=smooth(2.6,3.8,v);P.bend(clamp(-run*(K?.02:.07)-.02,-.3,.1),0,clamp(-this.yr*.022*mw,-.16,.16),.2);
  const pi=c.s.pitch||0,sc=1-smooth(.4,1.6,v),look=c.s.look||0;P.look(pi*.55,look+(K||c.s.froze?0:sc*wob(c.t*.42,this.o)*.55*(c.s.pitch!==undefined&&c.s.own?0:1)));P.turn([3],qeu(pi*.12,0,0));
  if(!K){ // shoulders up, a little folded in: they are afraid
   P.turn([6],qeu(0,0,-.10));P.turn([10],qeu(0,0,.10));P.f[0]=.30+run*.35;P.f[1]=.34+run*.35;if(this.hu>.02){b.fk(P);b.v(2,_vb);const h=this.hu*.95;b.limb(P,11,_vb.x+.115,_vb.y-.05,_vb.z-.135,.8,-.45,.35,h,palm(-.95,-.1,-.25,-.35,0,.9));P.f[1]=lerp(P.f[1],.42,h);P.bend(-.13*this.hu,0,.07*this.hu,.3)}}
  else P.f[0]=P.f[1]=.9}
 // ---- crouched
 p_cr(P,c){const b=this.rig.b,F=this.F,v=c.v,st=gait(P,F?'f':'m',Math.min(v,1.2)*.96,this.ph,c.t,F?'fIdle':'mIdle')*.8;if(this.lastT!==c.t){this.lastT=c.t;this.ph=(this.ph+c.rev*c.dt*v/st+1)%1}
  P.p[1]*=this.R.hip/(F?.923:.895);b.fk(P);const L=b.v(16,new THREE.Vector3),R=b.v(20,new THREE.Vector3),z0=P.p[2];L.z=z0+(L.z-z0)*.8;R.z=z0+(R.z-z0)*.8;P.p[1]-=.33;P.p[2]+=.10;L.x-=.04;R.x+=.04;
  P.turn([0],qeu(-.35,0,0));P.bend(-.85,wob(c.t*.5)*.06,0,.35);P.look((c.s.pitch||0)*.5+.12,(c.s.look||0)+wob(c.t*.5,2+this.o)*.42*(1-smooth(.2,1,v)));b.fk(P);
  const aL=this.foot(P,16),aR=this.foot(P,20);b.limb(P,14,L.x,L.y,L.z,-.28,.15,-1,1,aL);b.limb(P,18,R.x,R.y,R.z,.28,.15,-1,1,aR);
  b.v(3,_vb);const sw=Math.sin(this.ph*TAU)*.07*clamp(v,0,1),X=_vb.x,Y=_vb.y,Z=_vb.z;b.limb(P,7,X-.17,Y-.33+wob(c.t*.8)*.01,Z-.20+sw,-.75,-.5,.45,1,palm(.35,-.35,-1,.3,-.9,.1));b.limb(P,11,X+.15,Y-.30,Z-.25-sw,.75,-.5,.45,1,palm(-.35,-.2,-1,-.3,-.9,.1));P.f[0]=.4;P.f[1]=.42;
  if(this.hu>.05){b.limb(P,11,X+.06,Y-.28,Z-.06,.8,-.3,.5,this.hu,palm(-.95,-.1,-.25,-.35,0,.9))}}
 foot(P,i){return new THREE.Quaternion().fromArray(P.q,i*4)}
 flat(i,yaw=0,pit=0){return new THREE.Quaternion().setFromEuler(new THREE.Euler(pit,yaw,0,'YXZ')).multiply(this.R.bq[i])}
 rest(P,c){const n=this.F?'fIdle':'mIdle';clipAt(P,n,loopU(n,c.t));P.p[0]=P.p[2]=0;P.p[1]*=this.R.hip/(this.F?.923:.895);P.f.fill(0);P.f[0]=P.f[1]=.3}
 // ---- kneeling at a machine, both hands busy
 p_work(P,c){const b=this.rig.b,t=c.t;this.rest(P,c);const lo=c.ac==='hatch'?1:0,r=Math.sin(t*.9);P.p[0]=.03;P.p[1]=.50;P.p[2]=.10;P.turn([0],qeu(-.12,.12,0));P.turn([1,2,3,4,5,...J_LA,...J_RA],qeu(-.08,.08,0));P.bend(-.42-lo*.35+wob(t*.7)*.04,wob(t*.6,1)*.10,.04*r,.3);P.look(-.06+wob(t*.8,3)*.10-lo*.3+.18*smooth(.93,1,Math.sin(t*.37)),wob(t*.45,5)*.16+.9*smooth(.95,1,Math.sin(t*.29+this.o)));b.fk(P);
  b.limb(P,14,-.15,.10,-.20,-.25,.35,-1,1,this.flat(16,.18));b.limb(P,18,.13,.115,.45,.18,-.55,-1,1,this.flat(20,-.05,-1.12));
  // right hand turns a spanner in short hard pulls, left hand holds the part steady and shifts now and then
  const u=(t*.75)%1,tw=u<.35?easeIO(u/.35):1-easeIO((u-.35)/.65),jl=wob(t*1.3)*.012,h=lo?-.42:0,sh=smooth(.55,.75,Math.sin(t*.42));
  b.limb(P,7,-.17+.05*sh+jl,.66+h+.10*sh,-.375,-.8,-.55,.25,1,palm(.35,.25,-1,.75,-.5,-.2));b.limb(P,11,.17-.03*tw,.80+h*1.1-.15*tw,-.36-.02*tw,.85,-.45,.3,1,palm(-.35,.35-.75*tw,-1,-.75,-.5,-.1));P.f[0]=.55;P.f[1]=.86}
 // ---- dressing someone's wound: bent over, close hand work
 p_heal(P,c){const b=this.rig.b,t=c.t;this.rest(P,c);P.p[1]-=.13;P.p[2]=.10;P.turn([0],qeu(-.18,0,0));P.bend(-.42+wob(t*.6)*.03,wob(t*.7)*.08,0,.4);P.look(-.12+wob(t*.7,2)*.05,wob(t*.6,4)*.12);b.fk(P);b.limb(P,14,-.13,.10,-.12,-.2,.1,-1,1,this.flat(16,.15));b.limb(P,18,.14,.10,.16,.25,.1,-1,1,this.flat(20,-.25));
  const u=t*2.1;b.limb(P,7,-.10+Math.cos(u)*.035,1.02+Math.sin(u)*.03,-.40,-.85,-.5,.3,1,palm(.55,.1,-1,.5,-.6,-.5));b.limb(P,11,.09+Math.cos(u+2.4)*.055,1.06+Math.sin(u+2.4)*.05,-.39,.85,-.5,.3,1,palm(-.55,.1,-1,-.5,-.6,-.5));P.f[0]=.5;P.f[1]=.6}
 // ---- hauling a rusty lever down with body weight
 p_lever(P,c){const b=this.rig.b,t=c.t;this.rest(P,c);const u=(t*.55)%1,h=easeIO(u<.62?u/.62:1-(u-.62)/.38),sh=wob(t*9)*.006*h;P.p[1]-=.05+.12*h;P.p[2]=.12+.07*h;P.turn([0],qeu(-.10+.08*h,0,0));P.bend(-.20-.12*h,0,sh*3,.4);P.look(.05,.7*smooth(.9,1,Math.sin(t*.5+this.o)));b.fk(P);b.limb(P,14,-.13,.10,-.16,-.15,.1,-1,1,this.flat(16,.1));b.limb(P,18,.15,.10,.30,.2,.1,-1,1,this.flat(20,-.35));
  const y=1.38-.34*h+sh;b.limb(P,7,-.055,y+.05,-.40+.03*h,-.8,-.6,.35,1,palm(.35,.25,-1,.4,-.9,-.2));b.limb(P,11,.065,y-.03,-.40+.03*h,.8,-.6,.35,1,palm(-.35,.25,-1,-.4,-.9,-.2));P.f[0]=P.f[1]=.92}
 // ---- lifting someone off a hook
 p_reach(P,c){const b=this.rig.b,t=c.t,s=c.s;this.rest(P,c);let d=9;for(const k of HOOKS)if(Math.abs((s.y||0)-k.y)<1)d=Math.min(d,Math.hypot(k.x-s.x,k.z-s.z));const Z=-clamp(d-.44,0,.75)/this.sc,h=.5+.5*Math.sin(t*2.6);P.p[1]-=.10-.07*h;P.p[2]=.03+Z;P.bend(.02-.05*h,0,0,.4);P.look(.38,0);b.fk(P);b.limb(P,14,-.14,.10,-.10+Z,-.2,.1,-1,1,this.flat(16,.15));b.limb(P,18,.15,.10,.18+Z,.2,.1,-1,1,this.flat(20,-.25));b.limb(P,7,-.17,1.22+.09*h,-.31+Z,-.8,-.6,.2,1,palm(.3,.7,-1,.8,.3,-.4));b.limb(P,11,.17,1.34+.09*h,-.33+Z,.8,-.6,.2,1,palm(-.3,.7,-1,-.8,.3,-.4));P.f[0]=P.f[1]=.35}
 // ---- over a fallen pallet: hand down, hips over, legs swung to the side
 p_vault(P,c){const b=this.rig.b,u=clamp(this.vt/.82,0,1);this.rest(P,c);const up=Math.sin(Math.PI*clamp((u-.10)/.74,0,1)),a=smooth(0,.25,u),e=smooth(.72,1,u),mid=a*(1-e);P.p[1]+=.30*up-.10*(1-up)*mid-.12*e*(1-smooth(.9,1,u));P.p[0]=.10*mid;P.turn([0],qeu(-.35*mid,0,-.42*up));P.bend(-.75*mid,-.12*up,-.25*up,.25);P.look(.12,0);b.fk(P);
  const hx=P.p[0],hy=P.p[1];b.limb(P,14,hx-.05+.34*up,lerp(.10,hy-.36,up),lerp(-.10,-.30+.5*(u-.5),up)-.25*Math.sin(u*Math.PI*2)*.5,-.1,.6,-1,1,this.flat(16,0,-.5*up));b.limb(P,18,hx+.12+.36*up,lerp(.10,hy-.30,up),lerp(.18,-.12-.45*(u-.5),up),.3,.6,-1,1,this.flat(20,0,-.7*up));
  // the left hand stays on the wood while the body passes over it
  const hz=lerp(-.55,.45,smooth(.12,.85,u));b.limb(P,7,-.26,.98,hz,-.8,.2,.5,mid,palm(.1,-.35,-1,0,-1,0));b.v(3,_vb);b.limb(P,11,_vb.x+.38,_vb.y-.05,_vb.z-.28,.8,-.4,.5,mid*.8);P.f[0]=.15;P.f[1]=.4}
 // ---- hit, knees give way
 p_fall(P,c){const b=this.rig.b,u=clamp(this.ts/.6,0,1),k=easeIO(u);this.rest(P,c);P.p[1]=lerp(P.p[1],.42,k);P.p[2]=.05-.10*k;P.turn([0],qeu(-.5*k,.25*k,.15*k));P.bend(-.9*k,.2*k,.1*k,.6);b.fk(P);b.limb(P,14,-.14,.10,.18*k,-.3,-.2,-1,1,this.flat(16,.1,-.7*k));b.limb(P,18,.15,.10,.34*k,.3,-.2,-1,1,this.flat(20,-.1,-.9*k));b.limb(P,7,-.24,lerp(1,.18,k),-.50,-.9,0,.4,1,palm(.1,-.3,-1,0,-1,0));b.limb(P,11,.12,lerp(1,.62,k),-.20,.9,0,.4,1,palm(-.9,0,-.4,0,0,1));P.f[2]=.8;P.f[0]=.1}
 // ---- crawling on the belly
 prone(P,x,y,roll=0){ // whole body from standing straight to lying face down, head toward -z
  for(let i=0;i<JN;i++)P.set(i,this.R.bq[i]);P.f.fill(0);P.turn([...Array(JN).keys()],qeu(x,0,0));if(roll)P.turn([...Array(JN).keys()],_qa.setFromAxisAngle(_va.set(0,0,1),roll));P.p[0]=0;P.p[1]=y;P.p[2]=.42}
 p_crawl(P,c){const b=this.rig.b,mv=clamp(c.v/.5,0,1),dead=0;if(this.lastT!==c.t){this.lastT=c.t;this.ph=(this.ph+c.dt*c.v/.62+1)%1}const a=this.ph*TAU,s=Math.sin(a),co=Math.cos(a);this.prone(P,-1.47,.135+.02*mv*Math.abs(co));P.turn([0],_qa.setFromAxisAngle(_va.set(0,0,1),.16*s*mv));P.turn([0],_qa.setFromAxisAngle(_va.set(0,1,0),.10*s*mv));P.bend(.42+wob(c.t*1.1)*.03,-.13*s*mv,-.10*s*mv,1);P.look(.62+(c.s.pitch||0)*.2,wob(c.t*.7,this.o)*.35);b.fk(P);
  const z=b.v(3,_vb).z,x0=_vb.x,reach=(q)=>{const u=((q%1)+1)%1;return u<.4?[lerp(-.08,-.46,easeIO(u/.4)),Math.sin(u/.4*Math.PI)*.07]:[lerp(-.46,-.08,(u-.4)/.6),0]},[lz,ly]=mv>.05?reach(this.ph):[-.34,0],[rz,ry]=mv>.05?reach(this.ph+.5):[-.12,0];
  b.limb(P,7,x0-.25,.045+ly,z-.12+lz,-1,.12,.25,1,palm(.18,-.08,-1,0,-1,0));b.limb(P,11,x0+.25,.045+ry,z-.12+rz,1,.12,.25,1,palm(-.18,-.08,-1,0,-1,0));const pz=P.p[2],k1=mv*Math.max(0,s),k2=mv*Math.max(0,-s)*.6;
  b.limb(P,14,-.13-.13*k1,.10,pz+.78-.27*k1,-.9,.02,-.5,1,this.flat(16,.3+.5*k1,-1.45));b.limb(P,18,.13+.12*k2,.10,pz+.79-.2*k2,.9,.02,-.5,1,this.flat(20,-.35-.4*k2,-1.45));P.f[0]=.22+.3*(ly>0?0:1);P.f[1]=.22+.3*(ry>0?0:1);P.f[2]=.25+.15*Math.sin(c.t*2.4)}
 p_dead(P,c){const b=this.rig.b;this.prone(P,-1.52,.125,.22);P.bend(.03,.12,.12,1);P.look(-.05,1.05);b.fk(P);b.v(3,_vb);const x=_vb.x,z=_vb.z;b.limb(P,7,x-.34,.045,z-.30,-1,.05,.2,1,palm(.1,-.05,-1,0,-1,0));b.limb(P,11,x+.33,.05,z+.36,1,.12,0,1,palm(.35,-.05,1,0,-1,0));b.limb(P,14,-.22,.10,P.p[2]+.70,-1,.05,-.4,1,this.flat(16,.5,-1.45));b.limb(P,18,.12,.09,P.p[2]+.80,1,.05,-.3,1,this.flat(20,-.5,-1.5));P.f[0]=.3;P.f[1]=.42;P.f[2]=.35}
 // ---- over the killer's left shoulder, folded at the hips, head down his back
 p_carried(P,c){const b=this.rig.b,t=c.t,C=this.C,k=(C?C.sc:1.1)/this.sc,w=.45+.55*clamp((c.s.w||0)*2+Math.max(0,Math.sin(t*1.3))*.6,0,1),a=t*7.5;let x=-.235*k,y=1.56*k,z=0;if(C&&!c.s.mine){const W=C.rig.wp;x=(W[7].x*.62+W[3].x*.38-.05)*k;y=(W[7].y+.115)*k;z=W[7].z*k}
  const R=(l,th,yy=0)=>{const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(th,0,0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI+yy,0)));for(const i of l){_qc.copy(q).multiply(this.R.bq[i]);P.set(i,_qc)}};const wr=Math.sin(a)*.10*w;P.f.fill(0);
  R([0],1.62,wr*.4);R([1],2.02,wr*.6);R([2],2.46,wr);R([3,6,10],2.80,wr*1.3);R([4],2.86+wr*.6,wr);R([5],2.66+Math.sin(a*.5)*.14*w,wr*2);R([7,8,9,11,12,13],3.0);const kl=Math.sin(a)*.30*w,kr=Math.sin(a+2.6)*.30*w;R([14],.40+kl*.5);R([18],.32+kr*.5);R([15,16,17],-.10+kl);R([19,20,21],-.02+kr);P.p[0]=x;P.p[1]=y+.075;P.p[2]=z-.10;if(c.s.mine){P.p[0]-=.13;P.p[1]-=.19;P.p[2]-=.20}b.fk(P);b.v(3,_vb);const bx=_vb.x,by=_vb.y,bz=_vb.z;
  // arms hang and beat weakly at his back
  b.limb(P,7,bx+.15,by-.56+Math.max(0,Math.sin(a*.8))*.16*w,bz+.06-.10*Math.sin(a*.8)*w,.6,.1,.8,1);b.limb(P,11,bx-.17,by-.57+Math.max(0,Math.sin(a*.8+2))*.16*w,bz+.08-.10*Math.sin(a*.8+2)*w,-.6,.1,.8,1);P.f[0]=P.f[1]=.4+.4*w;P.f[2]=.3+.3*w}
 // ---- on the hook: the iron goes in behind the right shoulder and comes out in front, and all the weight hangs from it
 p_hang(P,c){const b=this.rig.b,t=c.t,dead=c.st==='dead',e=Math.exp(-this.ts*1.1),fight=dead?0:.25+.75*clamp(Math.sin(t*.55)+(c.s.w||0)*2,0,1),sw=Math.sin(t*2.1)*(.03+.16*e),s2=Math.sin(t*1.4+1)*(.03+.08*e),br=dead?0:Math.sin(t*2.6)*.02,sag=dead?1:1-.55*fight;const all=[...Array(JN).keys()];for(const i of all)P.set(i,this.R.bq[i]);P.f.fill(0);
  P.turn(all,qeu(-.06+sw,.10+s2,.17+s2*.5));P.bend(-.22-.20*sag+br,.10,.10+.06*sag,.7);P.turn([10,11,12,13],qeu(0,0,.42));P.turn([6,7,8,9],qeu(-.10,0,.20));
  P.look(-.52*sag-.02+.34*fight*Math.max(0,Math.sin(t*.8)),.26*sag+.22*Math.sin(t*.9)*fight,.24*sag+.06);
  // the shoulder sits in the bend of the hook
  const HY=1.885/this.sc;P.p[0]=P.p[1]=P.p[2]=0;b.fk(P);b.v(10,_vb);b.v(11,_vc);P.p[0]=-(_vb.x*.45+_vc.x*.55);P.p[1]=HY-(_vb.y*.45+_vc.y*.55)-.01;P.p[2]=-.095/this.sc-(_vb.z*.45+_vc.z*.55);b.fk(P);b.v(3,_vb);const x=_vb.x,y=_vb.y,z=_vb.z,px=P.p[0],py=P.p[1],pz=P.p[2],kk=Math.sin(t*5.2)*.13*fight*(.5+.5*Math.sin(t*.9));
  b.limb(P,14,px-.07,py-.79+Math.max(0,kk)*.8,pz+.06+sw*.8+kk,-.12,0,-1,1,this.flat(16,.25,-.95));b.limb(P,18,px+.13,py-.74+Math.max(0,-kk)*.8,pz+.17+sw-kk,.25,0,-1,1,this.flat(20,-.3,-1.05));
  // the left hand goes up to the iron in front of the wound, the right arm is useless
  const g=dead?0:smooth(.40,.60,fight),gm=Math.sin(g*Math.PI);b.v(11,_vc);const rx=_vc.x,ry=_vc.y,rz=_vc.z;b.limb(P,11,rx+.05+s2*.2,ry-.53,rz-.02+sw*.5,.7,0,.7,1);b.v(7,_vc);
  b.limb(P,7,lerp(_vc.x-.05+s2*.3,.005,g)-.06*gm,lerp(_vc.y-.52,HY+.03+kk*.15,g),lerp(_vc.z-.05+sw*.6,-.235/this.sc,g)-.16*gm,-.8,lerp(0,-.9,g),lerp(.5,-.25,g),1,g>.5?palm(.75,.55,.25,-.25,.1,1):null);P.f[0]=lerp(.34,.95,g);P.f[1]=.36;P.f[2]=dead?.5:.30+.50*fight;P.f[3]=dead?.85:clamp(.62-.75*fight+.5*Math.max(0,Math.sin(t*3.3))*fight,.0,.8)}
 // ---- the killer's jobs
 p_stomp(P,c){const b=this.rig.b;this.rest(P,c);const u=(this.w.stomp>.02?c.t*1.05:0)%1,up=u<.55?easeIO(u/.55):1-Math.pow(clamp((u-.55)/.13,0,1),2),hit=u>.68?Math.exp(-(u-.68)*14):0;P.p[1]-=.06+.05*hit;P.p[2]=.05*up;P.p[0]=-.05;P.bend(-.15-.25*(1-up),0,.05,.5);P.look(-.35,0);b.fk(P);b.limb(P,14,-.15,.10,.12,-.2,.1,-1,1,this.flat(16,.2));b.limb(P,18,.12,.12+.52*up,-.38+.10*up,.15,.5,-1,1,this.flat(20,0,.35*up))}
 p_kick(P,c){const b=this.rig.b;this.rest(P,c);const u=(c.t*.9)%1,wu=u<.45?easeIO(u/.45):0,h=u>=.45?Math.exp(-Math.pow((u-.56)/.12,2)):0;P.p[1]-=.05;P.p[2]=.06-.14*h;P.bend(.02+.16*h-.10*wu,.2*h,0,.5);P.look(-.2,0);b.fk(P);b.limb(P,14,-.14,.10,.10,-.2,.1,-1,1,this.flat(16,.2));b.limb(P,18,.12,.10+.18*wu+.42*h,.10+.32*wu-.62*h,.15,.4,-1,1,this.flat(20,0,-.4*wu+.45*h))}
 p_pick(P,c){const b=this.rig.b;this.rest(P,c);const u=.5+.5*Math.sin(c.t*2.2);P.p[1]-=.34-.05*u;P.p[2]=.16;P.turn([0],qeu(-.5,0,0));P.bend(-1.05+.1*u,0,0,.5);P.look(-.05,0);b.fk(P);b.limb(P,14,-.2,.10,-.05,-.35,.1,-1,1,this.flat(16,.3));b.limb(P,18,.2,.10,.12,.35,.1,-1,1,this.flat(20,-.3))}
 p_lift(P,c){const b=this.rig.b;this.rest(P,c);const u=.5+.5*Math.sin(c.t*3);P.p[1]-=.04*u;P.bend(.06,-.1,0,.5);P.look(.3,0);b.fk(P);b.limb(P,14,-.18,.10,-.10,-.2,.1,-1,1,this.flat(16,.2));b.limb(P,18,.18,.10,.16,.2,.1,-1,1,this.flat(20,-.25))}
 p_stun(P,c){const b=this.rig.b,t=c.t;this.rest(P,c);const s=Math.sin(t*3.1);P.p[0]=.06*s;P.p[1]-=.13;P.p[2]=.12;P.turn([0],qeu(-.1,0,0));P.bend(-.55+.06*s,.18*s,.14*s,1);P.look(-.25,.25*Math.sin(t*4.3));b.fk(P);b.limb(P,14,-.22,.10,-.08,-.3,.1,-1,1,this.flat(16,.3));b.limb(P,18,.22,.10,.22,.3,.1,-1,1,this.flat(20,-.35))}
 // torch in the left hand, blade in the right, on top of whatever the legs do
 arms(P,c){const b=this.rig.b,s=c.s,t=c.t,pi=clamp(s.pitch||0,-1,1),stun=this.w.stun||0,cw=this.cw=damp(this.cw||0,s.carry?1:0,8,c.dt),v=clamp(this.v/4,0,1),bob=Math.sin(this.ph*TAU*2)*.012*v;b.fk(P);b.v(3,_vb);const x=_vb.x,y=_vb.y,z=_vb.z;
  const T=(a,h,e,k,q,pl)=>b.limb(P,a,x+h[0],y+h[1],z+h[2],pl[0],pl[1],pl[2],k,q);
  // torch: held beside the ribs, always along the line of sight; when carrying, the arm locks the legs down and the torch sticks out in front
  const tq=_q1.setFromEuler(new THREE.Euler(pi,0,0)).multiply(TORCH_GRIP),ty=-.20+pi*.22+bob;T(7,[lerp(-.20,-.13,cw),lerp(ty,-.13,cw),lerp(-.33,-.36,cw)+Math.max(0,pi)*.05],0,1-stun*.9,tq,[-.8,-.7,.35]);
  if(stun>.02){b.v(5,_vb);b.limb(P,7,_vb.x-.07,_vb.y+.05,_vb.z-.13,-.9,-.2,-.3,stun,palm(.5,.8,.2,.2,-.1,1))}b.fk(P);
  // blade: hangs low and a little out, comes up before a blow
  const u=this.sw,hang=[.27+.07*cw,-.50+bob,-.06+.05*cw],hq=GR.h;let k=1,h=hang,q=hq,pl=[.7,.1,.75];const jobs=(this.w.pick||0)+(this.w.lift||0);
  if(jobs>.02){h=[lerp(.27,.14,jobs),lerp(-.50,(this.w.lift||0)>(this.w.pick||0)?.12:-.62,jobs),lerp(-.06,-.34,jobs)]}
  if(u<1.05){const A=[.34,.34,.10],B=[-.10,-.30,-.44],D=[-.20,-.46,-.24],qA=GR.a,qB=GR.b,qD=GR.d,wu=easeIO(u/.16),st=easeIO((u-.16)/.13),fo=easeIO((u-.29)/.18),re=easeIO((u-.55)/.5),m=(a,b_,k)=>a.map((e,i)=>lerp(e,b_[i],k));h=m(m(m(m(hang,A,wu),B,st),D,fo),hang,re);q=hq.clone().slerp(qA,wu).slerp(qB,st).slerp(qD,fo).slerp(hq,re);
   const tw=lerp(lerp(lerp(0,-.55,wu),.5,st),0,re),bd=lerp(lerp(lerp(0,.12,wu),-.42,st),0,re);P.bend(bd,tw*-1,0,.35);b.fk(P);b.v(3,_vb);h=[_vb.x-x+h[0],_vb.y-y+h[1],_vb.z-z+h[2]]}
  T(11,h,0,1-stun*.85,q,pl);if(stun>.02){b.v(5,_vb);b.limb(P,11,_vb.x+.16,_vb.y-.02,_vb.z-.10,.9,-.3,-.2,stun*.9)}P.f[0]=P.f[1]=.85}
 dispose(scene){scene.remove(this.g);this.mat.dispose();this.rig.sk.dispose();if(this.gone)this.gone(scene)}
}
const _q1=new THREE.Quaternion,_gx=new THREE.Vector3,_gy=new THREE.Vector3,_gz=new THREE.Vector3,_gq=new THREE.Quaternion;
// closed hand round a stick: which way the stick points (out on the thumb side of the right hand) and where the knuckles look
const gripQ=(z,x)=>{_gz.copy(z).normalize();_gx.copy(x).addScaledVector(_gz,-_gz.dot(x)).normalize();_gy.crossVectors(_gz,_gx);return _gq.setFromRotationMatrix(_ma.makeBasis(_gx,_gy,_gz)).clone()};
const gripV=(a,b)=>gripQ(new THREE.Vector3(...a),new THREE.Vector3(...b)),TORCH_GRIP=gripV([0,0,1],[-.12,-1,0]),GR={h:gripV([.05,-.42,-.90],[0,-.9,.4]),a:gripV([.12,.78,.62],[-.1,.6,-.78]),b:gripV([-.45,-.12,-.9],[-.8,-.5,.4]),d:gripV([-.75,-.5,.1],[-.2,-.7,.7])};

// ---- the Lineman's things
const KB={};
function bladeGeo(){if(KB.g)return KB.g;const n=46,P=[],U=[],I=[];let x=0,y=.075,a=0;const path=[];for(let i=0;i<=n;i++){const u=i/n;path.push([x,y,a,u]);const st=.60/n;a=u<.60?-.10*u:a+(1.75/(n*.40));x+=Math.sin(a)*st;y+=Math.cos(a)*st}
 for(const[px,py,an,u]of path){const w=u<.60?lerp(.040,.066,smooth(0,.55,u)):lerp(.066,.002,Math.pow((u-.60)/.40,1.25)),t=lerp(.0034,.0012,u),nx=Math.cos(an),ny=-Math.sin(an),nk=(u>.1&&u<.9)?Math.max(0,Math.sin(u*47)*Math.sin(u*31+1)-.55)*.006:0,e=[[0,t*.8],[.10,t],[.62,t],[1,.0002]];for(const s of[1,-1])for(const[k,h]of e){const d=k*w-(k===1?nk:0);P.push(px+nx*d,py+ny*d,h*s);U.push(.1+u*.7,.35+k*.075)}}
 for(let i=0;i<n;i++)for(let s=0;s<2;s++)for(let k=0;k<3;k++){const b=i*8+s*4+k,c=b+8;s?I.push(b,b+1,c,c,b+1,c+1):I.push(b,c,b+1,b+1,c,c+1)}for(let i=0;i<n;i++){const b=i*8,c=b+8;I.push(b,b+4,c,c,b+4,c+4)}
 let g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();
 {const p=g.attributes.position,N=g.attributes.normal,m=new Map;for(let i=0;i<p.count;i++){const f=Math.round(N.getZ(i)*2),k=[p.getX(i).toFixed(4),p.getY(i).toFixed(4),p.getZ(i).toFixed(5),f].join();const v=m.get(k)||m.set(k,new THREE.Vector3).get(k);v.x+=N.getX(i);v.y+=N.getY(i);v.z+=N.getZ(i);v.l=(v.l||[]);v.l.push(i)}for(const v of m.values()){const q=v.clone().normalize();for(const i of v.l)N.setXYZ(i,q.x,q.y,q.z)}}return KB.g=g}
// The killer's things in the world and in his own hands use one shader; uSpill is 0 in the world
function spillOn(m){const S=m.userData.spill={u:{value:0}},p=m.onBeforeCompile,k=m.customProgramCacheKey;m.onBeforeCompile=(s,r)=>{p&&p.call(m,s,r);s.uniforms.uSpill=S.u;s.fragmentShader='uniform float uSpill;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`{vec3 vd=normalize(vViewPosition),l1=normalize(vec3(.15,.80,-.05)),l2=normalize(vec3(-.75,.25,.30));float a=max(0.,dot(normal,l1)*.7+.3),b=max(0.,dot(normal,l2))+.42*max(0.,normal.z)+.5*max(0.,dot(normal,vec3(.62,.42,.66)));vec3 h1=normalize(l1+vd),h2=normalize(l2+vd);float gl=exp2(9.*(1.-roughnessFactor));float sp=(pow(max(0.,dot(normal,h1)),gl)*.9+pow(max(0.,dot(normal,h2)),gl)*.35)*(gl+6.)*.05*mix(.05,.6,metalnessFactor);vec3 al=diffuseColor.rgb;
#ifdef PPL
sp*=mix(.85,.16,smoothstep(.50,.72,roughnessFactor));al=max(al,vec3(.034,.030,.025));
#endif
outgoingLight+=uSpill*vec3(1.,.86,.66)*(al*(a*a*.9+b*.35)+mix(vec3(1.),al,metalnessFactor)*sp);}
#include <opaque_fragment>`)};m.customProgramCacheKey=()=>(k?k.call(m):'')+'vm';return m}
function gearMat(o={}){const m=new THREE.MeshStandardMaterial({map:KB.t[0],normalMap:KB.t[1],roughnessMap:KB.t[2],metalnessMap:KB.t[2],metalness:.75,roughness:1,normalScale:new THREE.Vector2(.8,.8),side:THREE.DoubleSide,...o});if(typeof patchLit==='function')patchLit(m,{rim:.1,wet:.4});return spillOn(m)}
function makeBlade(vm){const g=new THREE.Group,M=gearMat({normalScale:new THREE.Vector2(.14,.14)}),add=(h,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const k=new THREE.Mesh(h,m);k.position.set(x,y,z);k.scale.set(sx,sy,sz);k.castShadow=k.receiveShadow=true;g.add(k);return k};add(bladeGeo(),M);
 // tang, two rivets, a grip wound with black insulating tape
 const pr=[];for(let i=0;i<=60;i++){const u=i/60;pr.push(new THREE.Vector2(i===0||i===60?.001:.0145+.0025*Math.sin(u*Math.PI)+.0012*((i%4)/4)+(u<.07?.004:0),lerp(-.085,.082,u)))}const tape=new THREE.MeshStandardMaterial({color:0x0c0c0d,roughness:.5});if(typeof patchLit==='function')patchLit(tape,{rim:.2});spillOn(tape);g.userData.m=[M,tape];
 add(new THREE.LatheGeometry(pr,vm?28:14),tape,0,0,0,1.25,1,.85);const c=new THREE.CylinderGeometry(.0205,.0195,.014,18);add(c,M,0,.083,0,1.3,1,.8);return g}
function makeTorch(vm){const g=new THREE.Group,N=vm?40:18,p=[[.0128,-.1125],[.0148,-.1118],[.0175,-.108],[.0178,-.100],[.0165,-.098],[.0165,-.094],[.0175,-.092]];for(let i=0;i<14;i++){const y=-.086+i*.0095;p.push([.0172,y],[.0178,y+.002],[.0178,y+.006],[.0172,y+.008])}p.push([.0175,.052],[.019,.060],[.024,.078],[.0315,.094],[.0335,.100],[.0335,.120],[.0315,.123],[.0300,.122],[.0290,.116]);const h=new THREE.LatheGeometry(p.map(a=>new THREE.Vector2(...a)),N);{const U=h.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,.2+Math.abs(U.getX(i)*2-1)*.24,U.getY(i)*.9)}const cap=new THREE.CircleGeometry(.0129,N);{const U=cap.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,.28+U.getX(i)*.08,.42+U.getY(i)*.08)}
 const M=gearMat({color:0x9a968c,metalness:.55,normalScale:new THREE.Vector2(.12,.12)}),b=new THREE.Mesh(h,M);b.castShadow=!vm;b.receiveShadow=true;const s=new THREE.Mesh(new THREE.BoxGeometry(.012,.030,.008),M);s.position.set(.0,.028,.0185);const s2=new THREE.Mesh(new THREE.BoxGeometry(.008,.010,.006),spillOn(patchLit(new THREE.MeshStandardMaterial({color:0x3a0d08,roughness:.5}),{rim:.1,wet:.4})));s2.position.set(0,.032,.0235);
 const L=new THREE.MeshBasicMaterial({color:0xffe2ad}),l=new THREE.Mesh(new THREE.CircleGeometry(.0292,26),L);l.rotation.x=-Math.PI/2;l.position.y=.1175;const e=new THREE.Mesh(cap,M);e.rotation.x=Math.PI/2;e.position.y=-.1125;g.add(b,s,s2,l,e);g.userData={lens:L,m:[M,L,s2.material]};return g} // beam along +y
const _hm=new THREE.Matrix4,HAND_BLADE=new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,-1,0)).setPosition(.052,.046,-.004),HAND_TORCH=new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0)).setPosition(.050,.048,-.056);
function holdIn(rig,j,loc,obj){obj.matrix.compose(rig.wp[j],rig.wq[j],_one).multiply(loc)}
const setLens=(o,v)=>o.userData.lens.color.setRGB(.06+2.6*v,.055+2.1*v,.05+1.35*v);
function kitTex(){return KB.t}

// the wet tails of the coat: a sheet of small weights hung from the belt, pushed out by the legs
class CoatTails{constructor(p){this.p=p;const T=this.T=p.R.parts.tail,C=this.C=T.length,R=this.R=11,n=C*R;this.a=new Float32Array(n*3);this.b=new Float32Array(n*3);this.ok=false;this.acc=0;this.seg=.056;
  const w=this.w=C*2-1,h=this.h=R*2-1,U=new Float32Array(w*h*2),I=[];for(let j=0;j<h;j++)for(let i=0;i<w;i++){U[(j*w+i)*2]=.377+.371*i/(w-1);U[(j*w+i)*2+1]=.669+.329*j/(h-1);if(i<w-1&&j<h-1){const q=j*w+i;I.push(q,q+1,q+w,q+1,q+w+1,q+w)}}const g=this.g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(w*h*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(w*h*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(I);const m=this.m=new THREE.Mesh(g,p.mat);m.castShadow=m.receiveShadow=true;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.8,0),1.2);p.g.add(m);
  this.rest=[];for(let i=0;i<C-1;i++)this.rest.push(hyp(T[i][0]-T[i+1][0],T[i][2]-T[i+1][2])*p.sc)}
 step(dt,anch,caps,H){const{a,b,C,R}=this,seg=this.seg*this.p.sc,g=7.5*H*H;for(let i=C*3;i<a.length;i+=3)for(let k=0;k<3;k++){const v=(a[i+k]-b[i+k])*.965;b[i+k]=a[i+k];a[i+k]+=clamp(v,-.09,.09)-(k===1?g:0)}
  a.set(anch,0);const con=(p,q,l,s,wp)=>{const dx=a[q]-a[p],dy=a[q+1]-a[p+1],dz=a[q+2]-a[p+2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-5,f=(d-l)/d*s,u=wp?0:.5,v=wp?1:.5;a[p]+=dx*f*u;a[p+1]+=dy*f*u;a[p+2]+=dz*f*u;a[q]-=dx*f*v;a[q+1]-=dy*f*v;a[q+2]-=dz*f*v};
  for(let it=0;it<5;it++){for(let j=1;j<R;j++){const fl=1+.035*j;for(let i=0;i<C;i++){const q=(j*C+i)*3;con(q-C*3,q,seg,1,j===1);if(i)con(q-3,q,this.rest[i-1]*fl,.7);if(j>1)con(q-C*6,q,seg*1.97,.35,j===2)}}
   for(let i=C*3;i<a.length;i+=3)for(const c of caps){const px=a[i]-c[0],py=a[i+1]-c[1],pz=a[i+2]-c[2];let u=(px*c[3]+py*c[4]+pz*c[5])/c[6];u=u<0?0:u>1?1:u;const x=px-c[3]*u,y=py-c[4]*u,z=pz-c[5]*u,r=c[7]+(c[8]-c[7])*u,d2=x*x+y*y+z*z;if(d2<r*r){const d=Math.sqrt(d2)||1e-4,f=(r-d)/d;a[i]+=x*f;a[i+1]+=y*f;a[i+2]+=z*f;b[i]+=(a[i]-b[i])*.25;b[i+2]+=(a[i+2]-b[i+2])*.25}}}}
 update(dt){const{p,a,b,C,R}=this,rig=p.rig,G=p.g;G.updateMatrix();const M=G.matrix,S=rig.sk.boneMatrices,an=this.an||(this.an=new Float32Array(C*3));_hm.fromArray(S,0).premultiply(M);for(let i=0;i<C;i++){_va.set(...this.T[i]).applyMatrix4(_hm);_va.toArray(an,i*3)}
  const s=p.sc,W=k=>_va.copy(rig.wp[k]).applyMatrix4(M),caps=[];for(const[x,y,r1,r2]of[[14,15,.112,.088],[15,16,.088,.083],[18,19,.112,.088],[19,20,.088,.083]]){const A=W(x).clone(),B=W(y).clone().sub(A);caps.push([A.x,A.y,A.z,B.x,B.y,B.z,B.lengthSq(),r1*s,r2*s])}
  if(!this.ok||hyp(an[0]-a[0],an[2]-a[2])>1.2){this.ok=true;for(let j=0;j<R;j++)for(let i=0;i<C;i++){const q=(j*C+i)*3;const k=1+.03*j;a[q]=G.position.x+(an[i*3]-G.position.x)*k;a[q+1]=an[i*3+1]-j*this.seg*s;a[q+2]=G.position.z+(an[i*3+2]-G.position.z)*k}b.set(a);for(let i=0;i<30;i++)this.step(0,an,caps,1/60)}
  this.acc=Math.min(this.acc+dt,.05);while(this.acc>=1/60){this.acc-=1/60;this.step(0,an,caps,1/60)}
  // finer sheet for drawing, in the body's space
  const{w,h}=this,P=this.g.attributes.position.array,N=this.g.attributes.normal.array;_hm.copy(M).invert();const e=_hm.elements;for(let j=0;j<R;j++)for(let i=0;i<C;i++){const q=(j*C+i)*3,o=(j*2*w+i*2)*3,x=a[q],y=a[q+1],z=a[q+2];P[o]=e[0]*x+e[4]*y+e[8]*z+e[12];P[o+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[o+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
  const mid=(o,A,B,Z,D)=>{for(let k=0;k<3;k++)P[o+k]=(P[B+k]+P[Z+k])*.5625-(P[A+k]+P[D+k])*.0625};for(let j=0;j<h;j+=2)for(let i=1;i<w;i+=2){const o=(j*w+i)*3;mid(o,i>1?o-9:o-3,o-3,o+3,i<w-2?o+9:o+3)}for(let j=1;j<h;j+=2)for(let i=0;i<w;i++){const o=(j*w+i)*3,r=w*3;mid(o,j>1?o-r*3:o-r,o-r,o+r,j<h-2?o+r*3:o+r)}
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(j*w+i)*3,l=i?o-3:o,r=i<w-1?o+3:o,u=j?o-w*3:o,d=j<h-1?o+w*3:o,ax=P[r]-P[l],ay=P[r+1]-P[l+1],az=P[r+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const q=1/(Math.sqrt(x*x+y*y+z*z)||1);N[o]=x*q;N[o+1]=y*q;N[o+2]=z*q}
  this.g.attributes.position.needsUpdate=this.g.attributes.normal.needsUpdate=true}}
function dressKiller(p){const g=p.g,bl=makeBlade(),to=makeTorch();for(const o of[bl,to]){o.matrixAutoUpdate=false;g.add(o)}p.tails=new CoatTails(p);p.lens=new THREE.Vector3;
 // two wet points far back in the eye holes
 const em=new THREE.MeshStandardMaterial({color:0x050404,roughness:.08,metalness:0});if(typeof patchLit==='function')patchLit(em,{rim:0});spillOn(em);const eg=new THREE.SphereGeometry(.0085,12,8),ey=new THREE.Group;ey.matrixAutoUpdate=false;for(const e of p.R.parts.eyes){const m=new THREE.Mesh(eg,em);m.position.set(e[0],e[1],e[2]);ey.add(m)}g.add(ey);p.eyes=ey;
 p.after=(dt,t,s)=>{holdIn(p.rig,13,HAND_BLADE,bl);holdIn(p.rig,9,HAND_TORCH,to);p.lens.set(0,.13,0).applyMatrix4(to.matrix);ey.matrix.fromArray(p.rig.sk.boneMatrices,5*16);setLens(to,s.lvl===undefined?1:s.lvl);p.tails.update(dt)};p.gone=()=>{p.tails.g.dispose();em.dispose();for(const o of[bl,to])for(const m of o.userData.m)m.dispose()}}

// ---- what the killer sees of himself
// The arms fill a third of his screen, so they get a finer mesh: scraps left by the cut are dropped, then every triangle is split in four and pushed out to a smooth curve
function roundArms(g){const A=g.attributes,I=Array.from(g.index.array),P=A.position,id=new Map,w=[],key=i=>P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4);for(const i of I)if(w[i]===undefined){const k=key(i);let v=id.get(k);if(v===undefined)id.set(k,v=id.size);w[i]=v}
 const up=Array.from({length:id.size},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i};for(let i=0;i<I.length;i+=3){up[find(w[I[i]])]=find(w[I[i+1]]);up[find(w[I[i+2]])]=find(w[I[i+1]])}const cnt={};for(let i=0;i<I.length;i+=3){const r=find(w[I[i]]);cnt[r]=(cnt[r]||0)+1}
 const ix=[];for(let i=0;i<I.length;i+=3)if(cnt[find(w[I[i]])]>=30)ix.push(I[i],I[i+1],I[i+2]);KB.scraps=[I.length/3,ix.length/3,Object.values(cnt).sort((a,b)=>b-a).slice(0,12)];
 // one smooth normal per place, shared across texture seams so nothing cracks open
 const N=new Float32Array(id.size*3),a=new THREE.Vector3,b=new THREE.Vector3,c=new THREE.Vector3;for(let i=0;i<ix.length;i+=3){a.fromBufferAttribute(P,ix[i]);b.fromBufferAttribute(P,ix[i+1]).sub(a);c.fromBufferAttribute(P,ix[i+2]).sub(a);b.cross(c);for(let k=0;k<3;k++){const j=w[ix[i+k]]*3;N[j]+=b.x;N[j+1]+=b.y;N[j+2]+=b.z}}
 let V=[],map=new Map;const vid=i=>{let v=map.get(i);if(v===undefined){const j=w[i]*3,l=Math.hypot(N[j],N[j+1],N[j+2])||1,s=[];for(let k=0;k<4;k++)if(A.skinWeight.getComponent(i,k)>0)s.push([A.skinIndex.getComponent(i,k),A.skinWeight.getComponent(i,k)]);map.set(i,v=V.length);V.push({p:[P.getX(i),P.getY(i),P.getZ(i)],n:[N[j]/l,N[j+1]/l,N[j+2]/l],u:[A.uv.getX(i),A.uv.getY(i)],s})}return v};let T=ix.map(vid);
 for(let r=0;r<1;r++){const E=new Map,O=[],mid=(i,j)=>{const k=i<j?i+'_'+j:j+'_'+i;let m=E.get(k);if(m!==undefined)return m;const x=V[i],y=V[j],h=x.p.map((v,q)=>(v+y.p[q])/2),pr=z=>{const d=(h[0]-z.p[0])*z.n[0]+(h[1]-z.p[1])*z.n[1]+(h[2]-z.p[2])*z.n[2];return h.map((v,q)=>v-d*z.n[q])},e=pr(x),f=pr(y),n=x.n.map((v,q)=>v+y.n[q]),l=Math.hypot(...n)||1,S={};for(const[z,q]of[...x.s,...y.s])S[z]=(S[z]||0)+q/2;let s=Object.entries(S).map(([z,q])=>[+z,q]).sort((a,b)=>b[1]-a[1]).slice(0,4);const t=s.reduce((a,b)=>a+b[1],0);s=s.map(([z,q])=>[z,q/t]);E.set(k,m=V.length);V.push({p:h.map((v,q)=>v*.25+(e[q]+f[q])*.375),n:n.map(v=>v/l),u:[(x.u[0]+y.u[0])/2,(x.u[1]+y.u[1])/2],s});return m};for(let i=0;i<T.length;i+=3){const[a,b,c]=[T[i],T[i+1],T[i+2]],d=mid(a,b),e=mid(b,c),f=mid(c,a);O.push(a,d,f,d,b,e,f,e,c,d,e,f)}T=O}
 const o=new THREE.BufferGeometry,F=(n,k,f)=>o.setAttribute(n,new THREE.Float32BufferAttribute(V.flatMap(f),k));F('position',3,v=>v.p);F('normal',3,v=>v.n);F('uv',2,v=>v.u);const si=new Uint16Array(V.length*4),sw=new Float32Array(V.length*4);V.forEach((v,i)=>v.s.forEach(([z,q],k)=>{si[i*4+k]=z;sw[i*4+k]=q}));o.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));o.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));o.setIndex(T);return o}
class ViewArms{constructor(camera){const R=People.r.k,g=this.g=new THREE.Group;camera.add(g);this.R=R;this.sw=9;this.cw=0;this.sn=0;this.ph=0;this.v=0;this.on=1;this.lagX=this.lagY=0;
  if(!KB.arms){const G=R.g,J=G.attributes.skinIndex,W=G.attributes.skinWeight,I=G.index.array,n0=R.parts.tri[0]*3,n=n0+R.parts.tri[1]*3,cut=R.bp[13].x+.016,PX=G.attributes.position,ok=i=>{let s=0;for(let k=0;k<4;k++){const j=J.getComponent(i,k);if(j>=7&&j<=9||j>=11&&j<=13||j>=22&&j<52)s+=W.getComponent(i,k)}return s>.55},ix=[];for(let i=0;i<n;i+=3)if(ok(I[i])&&ok(I[i+1])&&ok(I[i+2])&&(m=>i<n0?m>cut-.075:m<cut)((Math.abs(PX.getX(I[i]))+Math.abs(PX.getX(I[i+1]))+Math.abs(PX.getX(I[i+2])))/3))ix.push(I[i],I[i+1],I[i+2]);const h=KB.arms=new THREE.BufferGeometry;for(const k in G.attributes)h.setAttribute(k,G.attributes[k]);h.setIndex(ix);KB.arms=roundArms(h)}
  this.fill={value:1.7};this.mat=this.spill(skinMat(R,{two:1,rim:.05}));this.rig=new Rig(R,this.mat,KB.arms);this.rig.m.castShadow=false;this.rig.m.frustumCulled=false;this.mat.userData.hurt.value=0;const bl=this.bl=makeBlade(1),to=this.to=makeTorch(1);for(const o of[bl,to]){o.matrixAutoUpdate=false;o.traverse(m=>{if(m.isMesh){m.castShadow=false;m.frustumCulled=false}});for(const m of o.userData.m)if(m.isMeshStandardMaterial)this.spill(m);g.add(o)}
  g.add(this.rig.m);this.eye=R.parts.eyes[0][1]+.02;this.P=new Pose;this.lens=new THREE.Vector3;this.dir=new THREE.Vector3(0,0,-1);this.cam=camera;this.yaw=null}
 // light thrown back from the torch beam: without it his own hands would be black
 spill(m){if(!m.userData.spill)spillOn(m);m.userData.spill.u=this.fill;return m}
 update(dt,t,o={}){dt=Math.min(dt,.1);const P=this.P,R=this.R,b=this.rig.b,g=this.g;this.sw+=dt;if(o.swing&&!this.was)this.sw=0;this.was=!!o.swing;this.v=damp(this.v,o.sp||0,8,dt);const mv=clamp(this.v/4,0,1)*(.35+.65*(o.mot??1));this.ph=o.bob??0;this.cw=damp(this.cw,o.carry?1:0,7,dt);this.sn=damp(this.sn,o.stun>0?1:0,o.stun>0?14:5,dt);this.on=o.on===undefined?1:+o.on;const cw=this.cw,sn=this.sn;
  // hands trail a little behind quick turns
  const q=this.cam.getWorldQuaternion(_q2),e=_eu.setFromQuaternion(q,'YXZ');if(this.yaw===null){this.yaw=e.y;this.pi=e.x}const dy=clamp(wrap(e.y-this.yaw),-.3,.3),dp=clamp(e.x-this.pi,-.3,.3);this.yaw=e.y;this.pi=e.x;this.lagX=clamp(damp(this.lagX+dy*.13,0,9,dt),-.05,.05);this.lagY=clamp(damp(this.lagY+dp*.11,0,9,dt),-.04,.04);
  const bx=Math.sin(this.ph)*.016*mv+Math.sin(t*.9)*.003,by=-Math.abs(Math.cos(this.ph))*.020*mv+Math.sin(t*1.6)*.0035,sh=sn*Math.sin(t*23)*.008;for(let i=0;i<JN;i++)P.set(i,R.bq[i]);P.p[0]=0;P.p[1]=R.hip;P.p[2]=0;P.turn(J_TOP,qeu(-.12,0,0));b.fk(P);
  const E=this.eye,Z0=.05,T=(a,x,y,z,px,py,pz,Q)=>b.limb(P,a,x,y+E,z,px,py,pz,1,Q),mx=(a,c,k)=>a.map((v,i)=>lerp(v,c[i],k));
  this.fill.value=.06+1.7*this.on;let L=mx([-.165,-.185,-.42],[-.15,-.15,-.40],cw);L=mx(L,[-.12,-.03,-.27],sn);const beam=new THREE.Vector3(.045+this.lagX*.8,.05-this.lagY+.02*cw,-1).normalize(),tq=gripQ(_vb.copy(beam).negate(),_vc.set(.58,.81,0)).clone();if(sn>.02)tq.slerp(gripQ(_vb.set(.35,-.75,.5),_vc.set(.7,.5,.1)),sn);
  T(7,L[0]+bx*.8+this.lagX+sh,L[1]+by+this.lagY,L[2]+Z0,-.75,-.75,.15,tq);
  const u=this.sw;let H=[.33,-.24,-.43],B=[.04,.62,-.78],F=[-.93,.3,0];if(cw>0){H=mx(H,[.27,-.33,-.36],cw);B=mx(B,[-.25,.45,-.85],cw)}
  if(u<.95){const wu=easeIO(u/.13),st=easeIO((u-.13)/.12),fo=easeIO((u-.25)/.16),re=easeIO((u-.48)/.46);const m=(a,w,s,f)=>mx(mx(mx(mx(a,w,wu),s,st),f,fo),a,re);H=m(H,[.33,.10,-.27],[-.02,-.13,-.50],[-.26,-.36,-.36]);B=m(B,[.30,.88,.30],[-.62,.12,-.78],[-.85,-.42,-.25]);F=m(F,[-.35,.35,-.86],[-.75,-.55,.35],[-.35,-.75,.5]);const k=wu*(1-re);g.rotation.set(-.05*st*(1-re)+.03*wu*(1-st),.07*(st*2-1)*k,.05*k*(1-2*st))}else g.rotation.set(0,0,0);
  if(sn>.01){H=mx(H,[.12,-.02,-.29],sn);B=mx(B,[.35,.85,.1],sn);F=mx(F,[-.8,.3,-.4],sn)}
  T(11,H[0]+bx+this.lagX*1.3-sh,H[1]+by*1.15+this.lagY*1.2,H[2]+Z0,.8,-.75,.2,gripQ(_vb.set(...B),_vc.set(...F)));P.f[0]=1.2;P.f[1]=1.12;this.rig.P=P;this.rig.write();g.position.set(0,-E+.0,-Z0*0);
  holdIn(this.rig,13,HAND_BLADE,this.bl);holdIn(this.rig,9,HAND_TORCH,this.to);setLens(this.to,this.on);this.lens.set(0,.13,0).applyMatrix4(this.to.matrix);g.updateWorldMatrix(true,false);this.lens.applyMatrix4(g.matrixWorld);this.dir.copy(beam).transformDirection(this.cam.matrixWorld)}
 set visible(v){this.g.visible=v}get visible(){return this.g.visible}
 dispose(){this.g.removeFromParent();this.mat.dispose();this.rig.sk.dispose();for(const o of[this.bl,this.to])for(const m of o.userData.m)m.dispose()}}
const _q2=new THREE.Quaternion;
