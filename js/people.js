// The residents. Each player is one of six.
const FOLK=[
 {t:'Uncle in lungi',skin:0x9a6442,hair:'bald',tache:1,top:0xf4efe2,low:'lungi',lc:0x3f6fa8,vest:1,belly:1.18,h:1},
 {t:'Nightie aunty',skin:0xa9734e,hair:'bun',top:0xd9577e,low:'gown',lc:0xd9577e,fl:1,belly:1.12,h:.95},
 {t:'Cricket boy',skin:0x8a5838,hair:'mop',top:0xf2b33d,low:'shorts',lc:0x2f4f6f,belly:.86,h:.84},
 {t:'College didi',skin:0xb07c55,hair:'plait',top:0x3f9a86,low:'gown2',lc:0xe9e0cc,belly:.88,h:.94},
 {t:'Watchman',skin:0x7d4e32,hair:'cap',tache:1,top:0xa08a5a,low:'pants',lc:0x6d5c39,belly:1,h:1.03},
 {t:'Paati',skin:0x96643f,hair:'grey',top:0x9c4a34,low:'gown',lc:0x5f7f3f,belly:.95,h:.86,specs:1}];
const _sm={};const sk=(c,m)=>_sm[c+(m||'')]||(_sm[c+(m||'')]=lam({color:c,map:m?matOf(m).map:null}));
const msh=(g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;return o};
const GB=new THREE.SphereGeometry(1,20,14),GH=new THREE.SphereGeometry(1,22,12,0,TAU,0,Math.PI*.56),GCY=(a,b,h)=>new THREE.CylinderGeometry(b,a,h,16),cap=(r,l)=>new THREE.CapsuleGeometry(r,l,5,12);
// eyes show up in the dark, except to a seeker, who only has the torch
const EYEW=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0xffffff}),EYEB=new THREE.MeshBasicMaterial({color:0x140c08});
function torchModel(){const b=new Batch;b.cyl('plain',0,0,0,.021,.021,.15,0xb0382a,{rx:Math.PI/2});b.cyl('plain',0,0,-.09,.021,.036,.05,STEEL,{rx:-Math.PI/2});b.cyl('plain',0,0,-.122,.039,.039,.018,STEEL,{rx:Math.PI/2});b.box('plain',0,.024,-.01,.012,.01,.03,0x20282a,{r:0});for(const z of[.03,.045,.06])b.cyl('plain',0,0,z,.0225,.0225,.005,0x7c2419,{rx:Math.PI/2});const g=b.build(),l=new THREE.Mesh(new THREE.CircleGeometry(.034,18),new THREE.MeshBasicMaterial({color:0xffe6a8}));l.rotation.y=Math.PI;l.position.z=-.1325;g.add(l);g.userData.lens=l;return g}
class Person{
 constructor(scene,o){const f=this.f=FOLK[o%6],g=this.g=new THREE.Group,B=this.b=new THREE.Group,skin=sk(f.skin),top=sk(f.top,f.fl?'cloth':null),low=sk(f.lc,f.low==='lungi'?'stripe':f.fl?'cloth':null);g.add(B);scene.add(g);B.scale.setScalar(f.h);this.o=o;this.ph=0;this.bl=2;this.sw=0;this.sp=0;
  const hip=this.hip=new THREE.Group;hip.position.y=.78;B.add(hip);
  hip.add(msh(cap(.165,.3),top,0,.24,0,f.belly,1,.86*f.belly));if(f.vest)for(const s of[-1,1])hip.add(msh(GB,skin,s*.165,.44,0,.075,.085,.08));
  hip.add(msh(GCY(.055,.06,.12),skin,0,.55,0));
  const legs=this.legs=[-1,1].map(s=>{const L=new THREE.Group;L.position.set(s*.085,0,0);const pants=f.low==='pants',bare=f.low==='shorts'||f.low==='lungi';L.add(msh(cap(.062,.52),pants?low:f.low==='gown2'?low:skin,0,-.36,0));if(f.low==='shorts')L.add(msh(GCY(.095,.085,.3),low,0,-.12,0));L.add(msh(rbox(.1,.05,.25,.024),sk(0x3a2a20),0,-.745,.035));L.add(msh(GB,skin,0,-.71,.03,.045,.035,.09));hip.add(L);return L});
  if(['lungi','gown','gown2'].includes(f.low)){const n=f.low==='lungi'?[.54,.2]:f.low==='gown'?[.66,.23]:[.42,.21];this.skirt=msh(GCY(n[1],.155*f.belly,n[0]),f.low==='gown2'?top:low,0,.04-n[0]/2,0,1,1,.86);hip.add(this.skirt);if(f.low==='lungi')hip.add(msh(GB,low,0,.05,.12*f.belly,.05,.045,.03))}
  this.arms=[-1,1].map(s=>{const A=new THREE.Group;A.position.set(s*.205*Math.max(1,f.belly*.95),.42,0);A.add(msh(cap(.047,.42),skin,0,-.23,0));if(!f.vest)A.add(msh(cap(.062,f.low==='gown2'?.24:.12),top,0,-.09-(f.low==='gown2'?.06:0),0));A.add(msh(GB,skin,0,-.5,0,.055,.06,.05));hip.add(A);return A});
  const H=this.head=new THREE.Group;H.position.set(0,.72,0);hip.add(H);H.add(msh(GB,skin,0,.02,0,.185,.2,.18));for(const s of[-1,1])H.add(msh(GB,skin,s*.185,0,-.01,.035,.055,.03));H.add(msh(GB,skin,0,-.02,.185,.035,.04,.04));
  this.eyes=[-1,1].map(s=>{const e=new THREE.Group;e.position.set(s*.07,.045,.152);e.add(new THREE.Mesh(GB,EYEW),new THREE.Mesh(GB,EYEB));e.children[0].scale.set(.047,.055,.03);e.children[1].scale.set(.02,.024,.015);e.children[1].position.z=.022;H.add(e);return e});
  const hc=f.hair==='grey'?0xc9c4ba:0x1d1512,hm=sk(hc);if(f.hair!=='bald'&&f.hair!=='cap')H.add(msh(GH,hm,0,.035,-.022,.203,.205,.198));if(f.hair==='bald'){H.add(msh(GB,hm,-.165,.03,-.05,.04,.075,.11),msh(GB,hm,.165,.03,-.05,.04,.075,.11),msh(GB,hm,0,.0,-.15,.15,.08,.05))}if(f.hair==='mop')for(let i=0;i<7;i++)H.add(msh(GB,hm,Math.sin(i*2.4)*.1,.17+Math.cos(i*1.7)*.03,Math.cos(i*2.4)*.1+.02,.075,.05,.075));
  if(f.hair==='bun'||f.hair==='grey')H.add(msh(GB,hm,0,.06,-.21,.085,.085,.075));if(f.hair==='plait')for(let i=0;i<5;i++)H.add(msh(GB,i===4?sk(0xc4453a):hm,0,-.06-i*.085,-.19-Math.sin(i*.6)*.02,.048-i*.004,.055,.045));
  if(f.hair==='cap'){const c=sk(0x4a3f28);H.add(msh(GCY(.19,.205,.1),c,0,.13,0),msh(GB,c,0,.18,0,.205,.045,.205),msh(rbox(.24,.018,.13,.008),sk(0x1d1512),0,.095,.2),msh(GB,sk(BRASS),0,.14,.2,.025,.03,.01))}
  if(f.tache)for(const s of[-1,1]){const m=msh(GB,sk(0x1d1512),s*.045,-.07,.178,.055,.02,.02);m.rotation.z=-s*.25;H.add(m)}if(f.specs)for(const s of[-1,1]){const m=msh(new THREE.TorusGeometry(.058,.007,6,20),sk(0x20282a),s*.07,.045,.185);H.add(m)}
  if([1,3,5].includes(o%6))H.add(msh(GB,sk(0xb3202a),0,.115,.17,.014,.014,.006));
  // seekers wear a red towel and carry a torch
  this.towel=new THREE.Group;const tw=msh(new THREE.TorusGeometry(.13,.042,8,18),sk(0xc23b2a,'stripe'),0,.51,.01,1,1,1);tw.rotation.x=Math.PI/2-.15;this.towel.add(tw,msh(rbox(.09,.3,.03,.012),sk(0xc23b2a,'stripe'),.1,.36,.165));hip.add(this.towel);
  this.torch=torchModel();this.torch.position.set(0,-.53,.03);this.torch.rotation.x=-Math.PI/2;this.arms[0].add(this.torch);this.flare=new THREE.Sprite(new THREE.SpriteMaterial({map:glow(),color:0xffd98a,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));scene.add(this.flare);
  const cg=new THREE.ConeGeometry(1.9,5.5,28,1,true);cg.translate(0,-2.75,0);cg.rotateX(Math.PI/2);this.cone=new THREE.Mesh(cg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{k:{value:1}},vertexShader:'varying float d;varying vec3 n,v;void main(){d=clamp(abs(position.z)/5.5,0.,1.);n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float k;varying float d;varying vec3 n,v;void main(){float f=pow(abs(dot(normalize(n),v)),1.6);gl_FragColor=vec4(vec3(1.,.82,.5)*pow(1.-d,2.2)*f*.34*k,1.);}'}));scene.add(this.cone);
  this.cover=coverMesh(o);g.add(this.cover);this.toes=new THREE.Group;for(const s of[-1,1])this.toes.add(msh(rbox(.1,.05,.24,.024),sk(0x3a2a20),s*.1,.03,.32));g.add(this.toes);this.mz=new V3;this.dir=new V3}
 // s: {x,z,yaw,pitch,sp (speed),run,sneak,seek,lvl (torch),cov,hid (in a spot),grab,stun}
 update(dt,t,s,vis){const g=this.g;g.visible=vis&&!s.hid;g.position.set(s.x,s.y||0,s.z);g.rotation.y=s.yaw+Math.PI;const cov=!!s.cov;this.b.visible=!cov;this.cover.visible=cov;this.sp=damp(this.sp,s.sp,12,dt);
  if(cov){const w=Math.min(1,this.sp/.6);this.ph+=dt*this.sp*9;this.cover.rotation.set(Math.sin(this.ph)*.05*w,0,Math.cos(this.ph)*.07*w);this.cover.position.y=Math.abs(Math.sin(this.ph))*.035*w;this.toes.visible=w>.25;this.toes.children[0].position.z=.26+Math.sin(this.ph)*.1;this.toes.children[1].position.z=.26-Math.sin(this.ph)*.1}else this.toes.visible=false;
  const k=clamp(this.sp/2.4,0,1),run=smooth(2.8,4,this.sp);this.ph+=cov?0:dt*(this.sp*2.7+.001);const sw=Math.sin(this.ph),am=(.55+.4*run)*k,sn=this.sn=damp(this.sn||0,s.sneak?1:0,10,dt);
  this.legs[0].rotation.x=sw*am-sn*.5;this.legs[1].rotation.x=-sw*am-sn*.5;this.hip.position.y=.78-sn*.2+Math.abs(Math.cos(this.ph))*.045*k+(k<.1?Math.sin(t*2+this.o)*.006:0);this.hip.rotation.x=.05*k+run*.2+sn*.42;this.hip.rotation.z=Math.sin(this.ph)*.04*k;if(sn>.02)for(const l of this.legs){l.scale.y=1-sn*.24}else for(const l of this.legs)l.scale.y=1;
  if(this.skirt){this.skirt.scale.x=1+k*.12;this.skirt.rotation.x=-sn*.35;this.skirt.position.x=Math.sin(this.ph)*.012*k}
  this.sw=Math.max(0,this.sw-dt*2.6);if(s.grab)this.sw=1;const gs=Math.sin(Math.min(1,(1-this.sw)*1.7)*Math.PI)*(this.sw>0?1:0);
  this.arms[1].rotation.set(-sw*am*.9-gs*1.7-(s.stun?2.7:0),0,.12+(s.stun?.3:0));this.arms[0].rotation.set(s.stun?-2.7:s.seek?-1.4+s.pitch*-.9-this.hip.rotation.x:sw*am*.9,0,s.stun?-.4:s.seek?.06:-.12);if(s.shake)this.arms[0].rotation.x+=Math.sin(t*50)*.25;
  this.head.rotation.x=-s.pitch*.7-this.hip.rotation.x*.8;this.head.rotation.y=s.look||0;
  this.bl-=dt;if(this.bl<0)this.bl=1.6+Math.random()*3.4;const lid=this.bl<.12?.1:1;for(const e of this.eyes)e.scale.set(s.stun?1.3:1,lid*(s.stun?1.4:1),1);
  this.towel.visible=this.torch.visible=!!s.seek;const on=s.seek&&g.visible&&s.lvl>0;this.cone.visible=this.flare.visible=on;this.torch.userData.lens.material.color.setRGB(.15+s.lvl*1.4,.13+s.lvl*1.15,.1+s.lvl*.7);
  const cp=Math.cos(s.pitch);this.dir.set(-Math.sin(s.yaw)*cp,Math.sin(s.pitch),-Math.cos(s.yaw)*cp);this.mz.set(s.x+Math.cos(s.yaw)*.19+this.dir.x*.68,(s.y||0)+(1.18-sn*.25)*this.f.h,s.z-Math.sin(s.yaw)*.19+this.dir.z*.68);
  if(on){this.cone.position.copy(this.mz);this.cone.lookAt(this.mz.x-this.dir.x,this.mz.y-this.dir.y,this.mz.z-this.dir.z);this.cone.rotateY(Math.PI);this.cone.material.uniforms.k.value=s.lvl;this.flare.position.copy(this.mz).addScaledVector(this.dir,.04)}}
 flareTo(cam,lvl){const x=cam.position.x-this.mz.x,y=cam.position.y-this.mz.y,z=cam.position.z-this.mz.z,d=hyp(x,y,z),c=(x*this.dir.x+y*this.dir.y+z*this.dir.z)/d;this.flare.material.opacity=lvl*(.25+.75*smooth(.75,.98,c));this.flare.scale.setScalar(.25+lvl*(smooth(.8,1,c)*1.5))}
 dispose(s){s.remove(this.g,this.cone,this.flare)}
}
