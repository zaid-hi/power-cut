// Computer players. They only use what a person could see or hear.
// Killer: sp speed, see torch range, react seconds before he believes his eyes, look how often he checks hiding places, ear hearing, aim pause before a swing.
// mem how long he follows somebody he lost sight of, give when he gives up a chase, rest how long he stands after losing somebody or using a hook.
// Survivors: skill/great skill check chances, pal chance to use a pallet, wary how early they notice him, bold how early they go for a rescue.
const BL=[{sp:.92,see:7.5,react:1.1,look:.2,ear:.45,aim:.6,mem:.5,give:18,rest:2.2,skill:.72,great:.12,pal:.5,wary:.8,bold:.6},
 {sp:.96,see:8.5,react:.9,look:.3,ear:.6,aim:.5,mem:1,give:26,rest:1.5,skill:.84,great:.25,pal:.72,wary:.95,bold:.8},
 {sp:1,see:8.8,react:.8,look:.4,ear:.65,aim:.46,mem:1,give:26,rest:1.4,skill:.94,great:.45,pal:.9,wary:1,bold:1}];
const AREAS=[[6.3,2],[2.3,4.2],[10.2,3.4],[13.2,4.6],[18.2,3.2],[21.8,3.4],[28,4.9],[22.9,1.4],[2.6,7.4],[6,14.8],[2.2,14],[24,7],[24,13.6],[27,6.9],[24,17.4],[28,16.9],[25,20.7],[16.4,17.4],[20.4,18.4],[11,17],[6,17.1],[8.7,17],[9,7.2],[12.4,7],[16,7],[21,7],[21,11],[21,15],[17,14.9],[13,14.9],[9,14.6],[9,11],[12,9],[18,9],[18,13],[12,13],[7,20.6],...[[9,4.6],[4,3],[15,5],[20.6,4.6],[21,1.4],[24.4,2],[28.2,3.4],[23.6,7.4],[27,8],[26.4,12.6],[23.4,14.6],[24,19],[19,18],[16.6,20.4],[17,15.4],[12,14.9],[4,14],[8.9,12],[3,5],[2.6,17.4],[6,20.6],[9,20.4],[21,12]].map(a=>[...a,FH])].map(([x,z,y=0],i)=>({i,x,z,y,c:cell(...(q=>[q[0],q[1],y?1:0])(nodeAt(nearFree(x,z,y?1:0))))}));
const FK=new Float32Array(GN*2),FS=new Float32Array(GN*2);
const cellOf=p=>nearFree(p.x,p.z,layer(p.x,p.z,p.y)),toYaw=(p,x,z)=>Math.atan2(-(x-p.x),-(z-p.z));
class Bot{
 constructor(h,id){this.h=h;this.id=id;this.reset()}
 get p(){return this.h.pos[this.id]}get me(){return this.h.G.pl[this.id]}get L(){return BL[this.h.G.lvl]||BL[1]}
 reset(){this.path=this.goal=null;this.t=Math.random()*3;this.ph=Math.random()*9;this.v=0;this.wy=null;this.va=null;this.stuck=0;this.rp=0;this.think=Math.random()*.4;
  this.task=null;this.idle=0;this.T=null;this.chase=0;this.fear=0;this.fleeT=0;this.hideT=0;this.sk=null;this.wg=0;this.palT={};this.bad={};   // survivor
  this.seen={};this.last=null;this.todo=[];this.clue=null;this.wait=0;this.been={};this.aim=0;this.recover=0;this.tabu=0;this.leaveHook=0;this.hatchSeen=false;this.kicked=0;this.tgt=null}   // killer
 // --- moving
 go(x,z,y,pal=0){const g=this.goal,p=this.p;if(g&&this.path&&same(g[2],y)&&hyp(g[0]-x,g[1]-z)<.3&&g[3]===pal)return true;this.path=route(p.x,p.z,p.y,x,z,y,pal);this.goal=[x,z,y,pal];this.stuck=0;return!!this.path}
 halt(){this.path=this.goal=null}
 // the next dropped pallet this way leads across, when we are right in front of it
 gate(){if(!this.path)return-1;const p=this.p,G=this.h.G;for(let i=0;i<G.pal.length;i++){if(G.pal[i]!==1)continue;const l=PALS[i];if(!same(l.y,p.y)||boxDist(l.b,p.x,p.z)>.85)continue;const s=l.ax==='x'?p.z-l.z:p.x-l.x;let q=[p.x,p.z];for(let k=0;k<Math.min(3,this.path.length);k++){const n=this.path[k],e=l.ax==='x'?n[1]-l.z:n[0]-l.x;if(e*s<0){const a=l.ax==='x'?lerp(q[0],n[0],Math.abs(s)/(Math.abs(s)+Math.abs(e)))-l.x:lerp(q[1],n[1],Math.abs(s)/(Math.abs(s)+Math.abs(e)))-l.z;if(Math.abs(a)<l.w/2+.4)return i}q=n}}return-1}
 move(dt,sp){const p=this.p,ox=p.x,oz=p.z;if(this.va){const v=this.va;v.t+=dt;const k=clamp(v.t/RULE.vault,0,1);p.x=lerp(v.x,v.X,k);p.z=lerp(v.z,v.Z,k);p.fl|=16;p.sp=1.4;this.face(toYaw({x:v.x,z:v.z},v.X,v.Z),dt,9);if(k>=1){this.va=null;this.rp=0}return false}
  let q=this.path&&this.path[0];if(q&&hyp(q[0]-p.x,q[1]-p.z)<(this.path.length>1?.2:.12)&&(layer(p.x,p.z,p.y)===q[2]||this.path.length>1)){this.path.shift();if(!this.path.length)this.path=null;q=this.path&&this.path[0]}
  this.v=q?Math.min(sp,this.v+dt*14):Math.max(0,this.v-dt*18);
  if(q){const d=hyp(q[0]-p.x,q[1]-p.z)||1,s=Math.min(d,this.v*dt);p.x+=(q[0]-p.x)/d*s;p.z+=(q[1]-p.z)/d*s;if(d>.15)this.wy=toYaw(p,q[0],q[1])}
  collide(p,.25);const g=ground(p.x,p.z,p.y);p.y=g<p.y-.55?Math.max(g,p.y-7*dt):g;const v=hyp(p.x-ox,p.z-oz)/dt;p.sp=lerp(p.sp,v,Math.min(1,dt*12));if(p.sp<.05)p.sp=0;
  if(this.path&&v<Math.min(.25,sp*.3)){this.stuck+=dt;if(this.stuck>.7){this.stuck=0;const o=this.goal;this.jam=(this.jam||0)+1;this.path=o?route(p.x,p.z,p.y,o[0],o[1],o[2],o[3]):null;if(this.jam>2){this.jam=0;const n=nodeAt(cellOf(p));p.x=lerp(p.x,n[0],.5);p.z=lerp(p.z,n[1],.5);if(this.task)this.bad[this.task.k+this.task.i]=this.t+12;this.task=null;this.halt()}}}else{this.stuck=0;if(v>1)this.jam=0}return!this.path}
 face(a,dt,k=7){const p=this.p,d=wrap(a-p.yaw);p.yaw=wrap(p.yaw+clamp(d*Math.min(1,dt*10),-k*dt,k*dt))}
 tick(dt){const G=this.h.G,m=this.me,p=this.p;if(!m||!p)return;this.t+=dt;if(G.ph!=='dark'&&G.ph!=='hide'||m.role==='watch'||m.st==='dead'||m.st==='out'){p.sp=0;p.fl=0;p.lvl=0;return}
  if(m.role==='seek')this.seek(dt);else this.live(dt)}
 look(q,h=1.45){const p=this.p;return sees(p.x,p.z,p.y+1.5,q.x,q.z,q.y+h)}
 // ================= killer
 hear(e){const m=this.me,p=this.p,G=this.h.G;if(!m||!p||e.by===this.id)return;const d=far3(e,p);
  if(m.role!=='seek'){if(this.h.who('seek').includes(e.by)&&m.role==='hide'&&d<14&&e.n!=='power')this.T={...this.T,x:e.x,z:e.z,y:e.y,at:this.t,d,see:false};return}
  if(G.ph!=='dark'||this.last&&this.last.t<1||this.h.load(this.id)>=0)return;const R={step:8,fix:9,groan:e.q?3.5:e.loud?16:6,vault:15,thud:17,creak:e.q?5:10,bang:99,gen:99,gate:99,power:0}[e.n]||0;if(d>R*(R>50?1:this.L.ear))return;
  if(R>50&&d>14&&Math.random()>.35+.4*this.L.ear)return;if(R<50&&Math.random()>.5+.4*this.L.ear)return;const w=e.n==='step'?2:e.n==='fix'?2.5:R>50?1.5:3;if(this.clue&&this.clue.w>w&&this.t-this.clue.at<4)return;
  const j=1+d*.07;this.clue={x:e.x+(Math.random()-.5)*j,z:e.z+(Math.random()-.5)*j,y:e.y,w,at:this.t,n:e.n};if(!this.todo.length||w>=2)this.newClue=true}
 sawEnter(id,i){const s=this.seen[id];if(this.me&&this.me.role==='seek'&&s&&s.now){this.todo=[i];this.last=null;this.halt()}}
 stunned(){this.halt();this.v=0;this.aim=0;this.rp=0}
 hurt(){this.halt();this.va=null;this.task=null;this.chase=5;this.fleeT=0;this.hideT=0;const k=this.h.who('seek')[0],q=this.h.pos[k];if(q)this.T={x:q.x,z:q.z,y:q.y,at:this.t,d:far3(q,this.p),see:true}}
 seek(dt){const H=this.h,G=H.G,p=this.p,L=this.L,m=this.me,t=this.t;p.fl=0;p.lvl=1;p.pitch=damp(p.pitch,-.06,4,dt);
  if(G.ph!=='dark'){p.sp=0;p.lvl=0;this.face(-Math.PI/2+Math.sin(t*.8)*.5,dt,2);return}
  if(H.stunT[this.id]>0){p.fl|=32;p.sp=0;this.v=0;p.pitch=damp(p.pitch,-.6,5,dt);return}
  if(this.recover>0){this.recover-=dt;p.fl|=32;this.move(dt,SPEED.recover);if(this.wy!==null&&this.path)this.face(this.wy,dt,4);return}
  if(m.ac){p.fl|=8;this.v=0;p.sp=0;const h=H.hold[this.id],o=h&&(h.k==='break'?PALS:h.k==='kick'?GENS:h.k==='hook'?HOOKS:null);const q=o?o[h.i]:h&&H.pos[h.i];if(q&&hyp(q.x-p.x,q.z-p.z)>.2)this.face(toYaw(p,q.x,q.z),dt,6);return}
  this.eyes(dt);
  const c=H.load(this.id);if(c>=0){this.last=null;this.haul(dt);return}
  // an open hatch he can see: shut it
  if(G.hatch&&G.hatch.on&&(!this.last||this.last.t>.5)){const h=HATCHES[G.hatch.i],hd=far3(h,p);if(this.hatchSeen||hd<9&&Math.abs(wrap(toYaw(p,h.x,h.z)-p.yaw))<.7&&this.look(h,.2)){this.hatchSeen=true;if(hd<1.3){this.halt();this.move(dt,0);this.face(toYaw(p,h.x,h.z),dt);H.act(this.id,{a:'hold',k:'close',i:h.i});return}if(this.go(h.x,h.z,h.y,9)){this.move(dt,SPEED.kill*L.sp);if(this.wy!==null)this.face(this.wy,dt);return}}}
  // a pallet in the way: break it
  const pl=this.gate();if(pl>=0){this.move(dt,0);this.face(toYaw(p,p.x+(PALS[pl].ax==='x'?0:PALS[pl].x-p.x),p.z+(PALS[pl].ax==='x'?PALS[pl].z-p.z:0)),dt);H.act(this.id,{a:'hold',k:'break',i:pl});return}
  if(this.last){this.hunt(dt);return}
  // somebody on the ground nearby
  let dn=-1,dd=99;for(const i of H.who('hide'))if(G.pl[i].st==='down'){const d=far3(H.pos[i],p);if(d<dd&&(d<7||this.seen[i]&&this.seen[i].fell)){dd=d;dn=i}}
  if(dn>=0){const q=H.pos[dn];if(dd<1.4){this.halt();this.move(dt,0);this.face(toYaw(p,q.x,q.z),dt);if((this.wait-=dt)<=0)H.act(this.id,{a:'hold',k:'pick',i:dn});return}this.wait=.35;this.rp-=dt;if(this.rp<=0){this.rp=.6;this.halt();this.go(q.x,q.z,q.y,9)}this.move(dt,SPEED.kill*L.sp);if(this.wy!==null)this.face(this.wy,dt);return}
  if(this.newClue){this.newClue=false;this.halt();this.todo=[];this.tgt=null;this.wait=0}
  if(this.todo.length){const s=SPOTS[this.todo[0]];if(same(s.y,p.y)&&boxDist(s.b,p.x,p.z)<1.1){this.halt();this.move(dt,0);this.face(toYaw(p,s.x,s.z),dt);this.aim+=dt;if(this.aim>.6){this.aim=0;H.act(this.id,{a:'check',i:s.i});this.todo.shift();this.wait=.7}return}if(!this.path&&!this.go(s.fx,s.fz,s.y,9)){this.todo.shift();return}if(this.move(dt,SPEED.kill*.8*L.sp)&&(this.tries=(this.tries||0)+1)>2){this.tries=0;this.todo.shift()}if(this.wy!==null)this.face(this.wy,dt);return}
  if(this.wait>0){this.wait-=dt;this.move(dt,0);this.face(p.yaw+Math.sin(t*1.7+this.ph)*1.3,dt,2.2);return}
  if(this.clue){const c=this.clue;if(!c.on){c.on=1;this.halt();if(!this.go(c.x,c.z,c.y,9)){this.clue=null;return}}if(this.move(dt,SPEED.kill*L.sp)){this.clue=null;this.wait=.5+Math.random()*.6;if(Math.random()<L.look*1.3)this.search(3.4,1)}this.sweep(dt);if(t-c.at>14)this.clue=null;return}
  this.patrol(dt)}
 sweep(dt){if(this.wy!==null)this.face(this.wy+Math.sin(this.t*1.9+this.ph)*.5*(this.path&&this.path.length?1:.4),dt,4)}
 // who can he see in the torch light
 eyes(dt){const H=this.h,G=H.G,p=this.p,L=this.L;let b=null;for(const i of H.who('hide')){const h=G.pl[i],q=H.pos[i],s=this.seen[i]||(this.seen[i]={k:0});s.now=false;if(h.st==='down'){const d=far3(q,p);if(d<L.see&&this.look(q,.5))s.fell=true;continue}s.fell=false;if(!UP(h)||h.spot>=0){s.k=0;continue}
   const d=far3(q,p);if(d>24){s.k=0;continue}const a=Math.abs(wrap(toYaw(p,q.x,q.z)-p.yaw)),low=q.fl&2,R=G.lit?20:L.see*(low?.7:1);let can=d<R&&a<(G.lit?1:.44)||d<1.6&&a<1.6;if(can&&!this.look(q,low?.8:1.45))can=false;
   s.k=can?s.k+dt*(d<5?1.8:q.sp>2?1.3:.9):Math.max(0,s.k-dt*.6);s.now=can&&s.k>L.react;if(s.now&&(H.safe[i]||0)<H.T+1){const w=d-(h.st==='hurt'?2:0)-(this.last&&this.last.id===i?3:0);if(!b||w<b.w)b={id:i,w}}}
  if(b){const q=H.pos[b.id];if(!this.last){this.aim=0;this.rp=0}this.last={id:b.id,x:q.x,z:q.z,y:q.y,t:0,far:(this.last&&this.last.id===b.id?this.last.far:0)};this.todo=[];this.clue=null;this.tgt=null}else if(this.last)this.last.t+=dt}
 hunt(dt){const H=this.h,G=H.G,p=this.p,L=this.L,l=this.last,h=G.pl[l.id],q=H.pos[l.id];if(!h||!UP(h)){this.last=null;this.halt();this.wait=.3;return}
  // scratch marks and footsteps lead him on for a moment after he loses sight
  if(l.t>0&&l.t<L.mem&&h.spot<0&&q.fl&1){l.x=q.x;l.z=q.z;l.y=q.y}
  const d=hyp(q.x-p.x,q.z-p.z),close=l.t<.3&&same(q.y,p.y);l.far+=dt;
  if(close&&d<1.85&&Math.abs(wrap(toYaw(p,q.x,q.z)-p.yaw))<.6&&this.look(q,1.2)){this.aim+=dt;if(this.aim>L.aim&&(H.cd[this.id]||0)<=H.T){this.aim=0;const n=this.me.hn;H.act(this.id,{a:'hit'});this.recover=this.me.hn>n?RULE.hitCd:RULE.missCd;p.fl|=32;this.rp=0;return}}else this.aim=Math.max(0,this.aim-dt*.5);
  // gives up a long chase that goes nowhere
  if(l.far>L.give&&d>4){this.last=null;this.halt();this.wait=L.rest;for(const k in this.seen)this.seen[k].k=0;return}
  const there=far3(l,p);this.rp-=dt;if(this.rp<=0||!this.path&&there>.6){this.rp=there<5?.2:.35;this.halt();this.go(l.x,l.z,l.y,9)}
  const lunge=close&&d<2.6&&d>1.2?1.12:1;this.move(dt,SPEED.kill*L.sp*lunge);p.fl|=1;if(close&&d<6)this.face(toYaw(p,q.x,q.z),dt,7);else if(this.wy!==null)this.face(this.wy,dt,7);
  if(l.t>.4&&there<.8||l.t>L.mem+2.5){this.last=null;this.halt();this.search(4.5,Math.random()<L.look*2?2:1);if(!this.todo.length)this.wait=L.rest}}
 // hiding places round here that are worth opening
 search(r,n){const p=this.p,A=[];for(const s of SPOTS){const d=boxDist(s.b,p.x,p.z);if(d<r&&same(s.y,p.y)&&(this.been['s'+s.i]??-99)<this.t-25&&sees(p.x,p.z,p.y+1.5,s.fx,s.fz,s.y+1.5,WBOX))A.push([d+Math.random()*2,s.i])}this.todo=A.sort((a,b)=>a[0]-b[0]).slice(0,n).map(a=>a[1]);for(const i of this.todo)this.been['s'+i]=this.t}
 haul(dt){const p=this.p,H=this.h,L=this.L;if(!this.tgt||this.tgt.k!=='hook'||H.onHook(this.tgt.i)){flood(p.x,p.z,p.y,FK,9);let b=null;for(const h of HOOKS)if(!H.onHook(h.i)){const d=FK[nearFree(h.fx,h.fz,h.y?1:0)];if(!b||d<b.d)b={k:'hook',i:h.i,d}}if(!b){H.act(this.id,{a:'put'});return}this.tgt=b;this.halt()}
  const h=HOOKS[this.tgt.i];if(same(h.y,p.y)&&hyp(h.fx-p.x,h.fz-p.z)<.6){this.halt();this.move(dt,0);this.face(toYaw(p,h.x,h.z),dt);H.act(this.id,{a:'hold',k:'hook',i:h.i});this.wait=L.rest;this.leaveHook=this.t;this.hookAt=h;return}
  if(!this.path&&!this.go(h.fx,h.fz,h.y,30)){this.tgt=null;H.act(this.id,{a:'put'});return}const g=this.gate();if(g>=0){H.act(this.id,{a:'put'});return}this.move(dt,SPEED.carry);if(this.wy!==null)this.face(this.wy,dt,5)}
 patrol(dt){const H=this.h,G=H.G,p=this.p,L=this.L,t=this.t;
  // rooms he has just looked over
  if((this.lk=(this.lk||0)-dt)<=0){this.lk=.5;for(const a of AREAS)if(same(a.y,p.y)&&hyp(a.x-p.x,a.z-p.z)<3.5&&sees(p.x,p.z,p.y+1.5,a.x,a.z,a.y+1.2))this.been['area'+a.i]=t}
  if(!this.tgt||this.tgt.k==='hook'){const A=[];if(G.gp)for(const g of GATES)A.push({k:'gate',i:g.i,x:g.ix,z:g.iz,y:0,w:9+(G.gate[g.i].on?3:0)});else for(const g of G.gen)if(!g.on){const s=GENS[g.i];A.push({k:'gen',i:g.i,x:s.fx,z:s.fz,y:s.y,w:g.p>0?6:3.5})}
   for(const a of AREAS)if(Math.random()<.3)A.push({k:'area',i:a.i,x:a.x,z:a.z,y:a.y,w:G.gp?0:2.2});let b=null;for(const a of A){const d=far3(a,p),n=this.been[a.k+a.i]??-60;let w=a.w+Math.min(60,t-n)*.12-d*.17+Math.random()*4;if(this.hookAt&&t-this.leaveHook<25&&far3(this.hookAt,a)<8)w-=5;if(!b||w>b.w)b={...a,w}}if(!b)return;this.tgt=b;this.been[b.k+b.i]=t;this.halt();if(!this.go(b.x,b.z,b.y,9)){this.tgt=null;this.wait=.5;return}}
  const o=this.tgt;if(this.move(dt,SPEED.kill*(o.k==='area'?.8:.92)*L.sp)){if(o.k==='gen'){const g=H.gen(o.i);if(g&&!g.on&&!g.k&&g.p>.05&&!G.gp&&this.kicked!==o.i+1){this.kicked=o.i+1;H.act(this.id,{a:'hold',k:'kick',i:o.i});this.wait=.6;this.tgt=null;return}}this.tgt=null;this.kicked=0;this.wait=.5+Math.random()*1.2;if(Math.random()<L.look)this.search(4,1)}this.sweep(dt)}
 // ================= survivors
 skill(e){const L=this.L,r=Math.random();this.sk={t:RULE.lead+clamp(e.at,.1,1)*RULE.sk+.05,ok:r<L.skill*L.great?2:r<L.skill?1:0}}
 // what this person knows about the killer
 danger(dt){const H=this.h,G=H.G,p=this.p,L=this.L;if(G.ph!=='dark'){this.T=null;this.chase=0;return}const k=H.who('seek')[0],q=H.pos[k];if(!q)return;const d=far3(q,p),inSpot=this.me.spot>=0;let see=d<(G.lit?22:15*L.wary)&&this.look(q);if(inSpot&&d>5)see=false;
  const close=d<8.5*L.wary;   // heartbeat: he is near, and his boots tell roughly where
  if(see||close)this.T={x:q.x,z:q.z,y:q.y,yaw:q.yaw,at:this.t,d,see};else if(this.T){this.T.see=false;this.T.d=far3(this.T,p);if(this.t-this.T.at>7)this.T=null}
  const aimed=see&&d<11&&Math.abs(wrap(toYaw(q,p.x,p.z)-q.yaw))<.5&&H.stunT[k]>0!==true;if(aimed&&H.load(k)<0)this.fear=Math.min(2,this.fear+dt*(d<6?3:1.2));else this.fear=Math.max(0,this.fear-dt*.5);
  if(this.fear>.55&&aimed||see&&d<4&&H.load(k)<0)this.chase=3.2;else this.chase=Math.max(0,this.chase-dt*(d>15?2:d>10?1:.6))}
 live(dt){const H=this.h,G=H.G,p=this.p,m=this.me,L=this.L;p.fl=0;p.lvl=0;p.pitch=0;this.danger(dt);const T=this.T,d=T?T.d:99;
  if(m.st==='hook'&&H.many){this.halt();this.task=null;return}
  if(m.st==='carry'||m.st==='hook'){this.halt();this.task=null;this.wg-=dt;if(this.wg<=0){this.wg=.22+Math.random()*(.5-.12*G.lvl);H.act(this.id,{a:'wiggle'})}return}
  if(m.st==='down'){this.va=null;this.think-=dt;if(this.think<=0){this.think=2.5;let b=null;const g=GATES.find(g=>G.gate[g.i].on&&hyp(g.ix-p.x,g.iz-p.z)<14&&p.y<1);if(g)this.exitWalk=g.i;else this.exitWalk=-1;for(const i of H.who('hide'))if(i!==this.id&&UP(G.pl[i])){const q=H.pos[i],e=far3(q,p);if(!b||e<b.e)b={e,q}}this.halt();if(g)this.go(g.ix,g.iz,0);else if(b&&b.e<20&&d>3)this.go(b.q.x,b.q.z,b.q.y)}
   if(Object.values(H.hold).some(h=>h.k==='heal'&&h.i===this.id)){this.move(dt,0);return}if(this.exitWalk>=0&&!this.path)this.leaveBy(this.exitWalk,dt,SPEED.crawl);else this.move(dt,SPEED.crawl);if(this.wy!==null)this.face(this.wy,dt,2);return}
  if(this.va){this.move(dt,0);return}
  if(m.spot>=0){this.halt();this.v=0;p.yaw=SPOTS[m.spot].r*Math.PI/2+Math.PI;this.hideT-=dt;if(G.eg>=0&&G.eg<40||(this.hideT<=0&&d>7&&!(T&&T.see))||this.hideT<-25&&d>4.5){H.act(this.id,{a:'spot',i:-1});this.task=null;this.idle=.3}return}
  const burst=(H.burstT[this.id]||0)>H.T,run=burst?SPEED.burst:SPEED.run;
  // the way out is right there
  if(G.gp&&p.y<1&&this.nearExit(dt,run,d))return;
  if(this.chase>0&&T){if(m.ac)H.act(this.id,{a:'let'});this.task=null;this.flee(dt,run,T);return}
  this.fleeT=0;
  // he is close but has not seen me: stop work, slip away or hide
  const rescue=this.task&&this.task.k==='unhook'&&m.ac;const nearHim=T&&d<(T.see?7.5:5.5)*L.wary&&!rescue&&H.load(H.who('seek')[0])<0;
  if(nearHim&&!(this.task&&this.task.k==='sneak')){const g=m.ac&&m.ac.k==='gen'&&H.gen(m.ac.i),gt=m.ac&&m.ac.k==='gate'&&G.gate[m.ac.i];if(!(g&&g.p>.95||gt&&gt.p>.88||m.ac&&d>4.6&&!T.see&&Math.random()>dt*1.2)){if(m.ac){if(H.sk[this.id]&&this.sk){H.act(this.id,{a:'skill',ok:this.sk.ok});this.sk=null}H.act(this.id,{a:'let'})}this.sneak(T)}}
  if(this.sk){this.sk.t-=dt;if(this.sk.t<=0){H.act(this.id,{a:'skill',ok:this.sk.ok});this.sk=null}}
  if(m.ac){this.halt();this.move(dt,0);p.sp=0;p.fl|=8;const o=this.task;if(!o||o.k!==m.ac.k){H.act(this.id,{a:'let'});return}this.busy(dt,o);return}
  if(this.idle>0){this.idle-=dt;this.move(dt,0);this.face(p.yaw+Math.sin(this.t*1.3+this.ph)*.8,dt,2);return}
  this.think-=dt;if(!this.task||this.think<=0&&!['spot','sneak'].includes(this.task.k)){this.think=.9+Math.random()*.5;const o=this.plan(d);if(!this.task||!o||o.k!==this.task.k||o.i!==this.task.i){if(!this.task||!o||o.w>(this.task.w||0)*0+(this.score||0)+6||!this.valid(this.task)){this.task=o;this.score=o?o.w:0;this.halt()}}}
  if(!this.task){this.idle=.6;return}this.work(dt,run,d)}
 valid(o){const H=this.h,G=H.G,q=G.pl[o.i];return o.k==='gen'?!!H.gen(o.i)&&!H.gen(o.i).on&&!G.gp:o.k==='gate'?!!G.gp&&!G.gate[o.i].on:o.k==='leave'?!!G.gate[o.i].on:o.k==='unhook'?!!q&&q.st==='hook':o.k==='heal'?!!q&&(q.st==='hurt'||q.st==='down')&&q.spot<0:o.k==='hatch'?!!G.hatch&&!!G.hatch.on:true}
 // mates already doing this
 crew(k,i){let n=0;const G=this.h.G;for(const j in G.pl){if(+j===this.id)continue;const b=this.h.bots[j],a=G.pl[j].ac;if(a&&a.k===k&&a.i===i||b&&b.task&&b.task.k===k&&b.task.i===i&&UP(G.pl[j]))n++}return n}
 plan(d){const H=this.h,G=H.G,p=this.p,m=this.me,L=this.L,A=[],t=this.t,T=this.T;let fl=false;const F=(x,z,y)=>{if(!fl){flood(p.x,p.z,p.y,FS,3.6);fl=true}return FS[nearFree(x,z,y?1:0)]},safe=(o,r)=>!T||far3(T,o)>r,put=(k,i,w)=>{if((this.bad[k+i]||0)<t)A.push({k,i,w:w+Math.random()*3})};
  const mates=H.who('hide').filter(i=>i!==this.id);
  if(G.hatch&&G.hatch.on){const h=HATCHES[G.hatch.i];if(safe(h,5))put('hatch',G.hatch.i,120-F(h.x,h.z,h.y)*.6)}
  if(G.gp)for(const g of GATES){const e=F(g.ix,g.iz,0);if(G.gate[g.i].on){if(safe(g,4))put('leave',g.i,95-e*.7)}else{const n=this.crew('gate',g.i),w=75-e*.8-n*14+G.gate[g.i].p*25;if(safe(g,6))put('gate',g.i,w)}}
  for(const i of mates){const q=G.pl[i],o=H.pos[i];if(q.st==='hook'){const h=HOOKS[q.hk],e=F(h.fx,h.fz,h.y),n=this.crew('unhook',i);if(n||e>1e8)continue;const kd=T?far3(T,h):99,late=q.ht<e/3.5+14,mt=e/3.5+4;if(G.eg>=0&&G.eg<e/3.5+25)continue;if(kd<7*L.bold+(late?-3:2)&&!late)continue;put('unhook',i,(late?100:86)-e*.5-(m.st==='hurt'?8:0)+(q.ht<mt?-40:0))}
   else if((q.st==='hurt'||q.st==='down')&&q.spot<0){const e=F(o.x,o.z,o.y),n=this.crew('heal',i);if(n||e>30||G.eg>=0&&(G.eg<45||q.st==='hurt'))continue;if(!safe(o,7))continue;put('heal',i,(q.st==='down'?82:64)-e*1.1-(m.st==='hurt'?4:0))}}
  if(!G.gp)for(const g of G.gen){if(g.on)continue;const s=GENS[g.i],e=F(s.fx,s.fz,s.y);if(e>1e8||!safe(s,6))continue;const n=this.crew('gen',g.i);put('gen',g.i,50-e*.6+g.p*14-(n===1?1:n*9)+(this.lastGen===g.i?3:0))}
  if(!A.length){const a=pick(AREAS);return{k:'area',i:a.i,w:1}}return A.sort((a,b)=>b.w-a.w)[0]}
 busy(dt,o){const H=this.h,p=this.p;const q=o.k==='gen'?GENS[o.i]:o.k==='gate'?{x:GATES[o.i].lx,z:GATES[o.i].lz}:o.k==='hatch'?HATCHES[o.i]:H.pos[o.i];if(q)this.face(toYaw(p,q.x,q.z),dt);if(o.k==='gen'){this.lastGen=o.i;this.think-=dt;if(this.think<=0){this.think=2+Math.random();const n=this.plan(99);if(n&&(n.k==='unhook'||n.k==='heal'&&H.G.pl[n.i].st==='down')&&!H.sk[this.id]){H.act(this.id,{a:'let'});this.task=n;this.score=n.w}}}}
 work(dt,run,d){const H=this.h,G=H.G,p=this.p,o=this.task,m=this.me;if(!this.valid(o)){this.task=null;this.idle=.25+Math.random()*.6;return}let x,z,y,at=.35;
  // stand still when somebody comes to bandage me
  if(m.st==='hurt'&&o.k!=='unhook'&&o.k!=='leave'&&d>7&&(this.held||0)<12)for(const j in H.bots){const b=H.bots[j];if(o.k==='heal'&&o.i===+j&&this.id<+j)continue;if(b.task&&b.task.k==='heal'&&b.task.i===this.id&&far3(b.p,p)<5||H.hold[j]&&H.hold[j].k==='heal'&&H.hold[j].i===this.id){this.held=(this.held||0)+dt;this.halt();this.move(dt,0);if(b.p)this.face(toYaw(p,b.p.x,b.p.z),dt);return}}
  if(this.held>0)this.held-=dt*.3;for(const j in H.hold)if(H.hold[j].k==='heal'&&H.hold[j].i===this.id&&d>5){this.halt();this.move(dt,0);return}
  if(o.k==='gen'){if(!o.s){const g=GENS[o.i],S=[[0,.72],[0,-.72],[1.02,0],[-1.02,0]].map(([a,b])=>g.r%2?[b,a]:[a,b]).map(([a,b])=>({x:g.x+a,z:g.z+b})).filter(s=>!shutCell(cell(s.x,s.z,g.y?1:0)));o.s=S.map(s=>[hyp(s.x-p.x,s.z-p.z)*.4+Math.random()+(this.h.ids().some(i=>i!==this.id&&same(this.h.pos[i].y,g.y)&&hyp(this.h.pos[i].x-s.x,this.h.pos[i].z-s.z)<.6||this.h.bots[i]&&i!==this.id&&this.h.bots[i].task&&this.h.bots[i].task.s&&hyp(this.h.bots[i].task.s.x-s.x,this.h.bots[i].task.s.z-s.z)<.5)?9:0),s]).sort((a,b)=>a[0]-b[0])[0][1]}({x,z}=o.s);y=GENS[o.i].y}
  else if(o.k==='gate'){const g=GATES[o.i];x=g.fx;z=g.fz;y=0;if(this.crew('gate',o.i)&&G.gate[o.i].p>0){x=lerp(g.fx,g.ix,.8);z=g.iz+(g.r===0?.9:-.9)}}
  else if(o.k==='leave'){const g=GATES[o.i];x=g.ix;z=g.iz;y=0;at=1}
  else if(o.k==='unhook'){const h=HOOKS[G.pl[o.i].hk];x=h.fx;z=h.fz;y=h.y;at=.6}
  else if(o.k==='heal'){const q=H.pos[o.i];x=q.x;z=q.z;y=q.y;at=1.1}
  else if(o.k==='hatch'){const h=HATCHES[o.i];x=h.x;z=h.z;y=h.y;at=.6}
  else if(o.k==='area'){const a=AREAS[o.i];x=a.x;z=a.z;y=a.y}
  else if(o.k==='spot'||o.k==='sneak'){if(o.spot>=0){const s=SPOTS[o.spot];if(H.inSpot(o.spot)>=0){this.task=null;return}x=s.fx;z=s.fz;y=s.y}else({x,z,y}=o)}
  if(same(y,p.y)&&hyp(x-p.x,z-p.z)<at){if(o.k==='area'||o.k==='sneak'&&!(o.spot>=0)){this.halt();this.move(dt,0);p.fl|=2;o.n=(o.n||0)+dt;if(o.n>1.5+(o.k==='sneak'?2:0)&&(d>7||o.n>9)){this.task=null}return}
   if(o.spot>=0){this.halt();H.act(this.id,{a:'spot',i:o.spot});if(m.spot<0)this.task=null;else this.hideT=3+Math.random()*5;return}
   if(o.k==='leave'){this.leaveBy(o.i,dt,run);return}
   this.halt();this.move(dt,0);if(o.k==='gate'&&hyp(GATES[o.i].fx-p.x,GATES[o.i].fz-p.z)>1)return;if(G.ph==='hide'){const c=GENS[o.i];if(c)this.face(toYaw(p,c.x,c.z)+Math.sin(this.t*.9+this.ph)*.7,dt,2);return}H.act(this.id,{a:'hold',k:o.k,i:o.i});if(!m.ac&&(o.no=(o.no||0)+dt)>1){this.bad[o.k+o.i]=this.t+6;this.task=null}return}
  if(o.k==='heal'){this.rp-=dt;if(this.rp<=0||!this.path){this.rp=.7;this.halt();if(!this.go(x,z,y,3.6)){this.bad['heal'+o.i]=this.t+8;this.task=null;return}}}else if(!this.path&&!this.go(x,z,y,3.6)){this.bad[o.k+o.i]=this.t+8;this.task=null;return}
  if(this.jump())return;
  // how to go: quiet when he may be about, quick when it is far or urgent
  const hurry=G.ph==='hide'||G.eg>=0||o.k==='unhook'||o.k==='hatch'||o.k==='leave';if(this.gaitT===undefined||(this.gaitT-=dt)<=0){this.gaitT=2+Math.random()*3;this.gait=hurry||d>16&&Math.random()<.65?1:0}
  const low=d<8&&!hurry||o.k==='sneak'&&d>3.5&&!(this.T&&this.T.see),fast=!low&&(this.gait||hurry||o.k==='sneak'||o.spot>=0&&d<6);if(low)p.fl|=2;else if(fast)p.fl|=1;this.move(dt,low?SPEED.crouch*(o.k==='sneak'?1:1.05):fast?run:SPEED.walk);if(this.wy!==null)this.face(this.wy,dt,8)}
 // climb over a dropped pallet that is in the way
 jump(){const i=this.gate();if(i<0||this.va)return false;const l=PALS[i],p=this.p,s=l.ax==='x'?p.z-l.z:p.x-l.x,k=s>0?-1:1,w=l.w/2-.32;this.h.act(this.id,{a:'vault',i});this.va={t:0,x:p.x,z:p.z,X:l.ax==='x'?clamp(p.x,l.x-w,l.x+w):l.x+k*.55,Z:l.ax==='x'?l.z+k*.55:clamp(p.z,l.z-w,l.z+w)};return true}
 // slip away or hide before he sees me
 sneak(T){const p=this.p;flood(p.x,p.z,p.y,FS,0,16);let b=null;for(const s of SPOTS){if(this.h.inSpot(s.i)>=0)continue;const e=FS[nearFree(s.fx,s.fz,s.y?1:0)];if(e>9||e>far3(T,{x:s.fx,z:s.fz,y:s.y})-1.5)continue;const w=9-e+Math.random()*4-(T.see?3:0);if(w>2&&(!b||w>b.w))b={w,o:{k:'sneak',i:-1,spot:s.i}}}
  for(const a of AREAS){const e=FS[a.c],k=far3(T,a);if(e>14||k<7||e>k)continue;const w=k*.45-e*.5+Math.random()*3+(sees(T.x,T.z,T.y+1.5,a.x,a.z,a.y+1,WBOX)?-4:2);if(!b||w>b.w)b={w,o:{k:'sneak',i:-1,x:a.x,z:a.z,y:a.y}}}this.task=b?b.o:null;this.halt();if(!b)this.chase=1}
 flee(dt,run,T){const H=this.h,G=H.G,p=this.p,L=this.L;const k=H.who('seek')[0],q=H.pos[k];
  // drop a pallet between us
  if(T.see||T.d<4)for(const l of PALS){if(G.pal[l.i]||!same(l.y,p.y))continue;const mine=l.ax==='x'?p.z-l.z:p.x-l.x,his=l.ax==='x'?q.z-l.z:q.x-l.x,on=l.ax==='x'?Math.abs(p.x-l.x):Math.abs(p.z-l.z);if(boxDist(l.b,p.x,p.z)<1.15&&Math.abs(mine)>.35&&on<l.w/2+.5&&mine*his<0&&same(q.y,l.y)&&T.d<3.8){const c=this.palT[l.i];if(!c||c.t<this.t-6)this.palT[l.i]={t:this.t,ok:Math.random()<L.pal};if(this.palT[l.i].ok&&(Math.abs(his)<.95||T.d<2.4||T.d<3.8&&Math.random()<dt*2)){H.act(this.id,{a:'drop',i:l.i});this.fleeT=0;break}}}
  this.fleeT-=dt;if(this.fleeT<=0||!this.path){this.fleeT=.55;const run0=SPEED.run;flood(T.x,T.z,T.y,FK,9,46);flood(p.x,p.z,p.y,FS,3.6,34);let b=null;const gap=FK[cellOf(p)];
   for(const a of AREAS){const s=FS[a.c],e=FK[a.c];if(s>32||s<3||a.i===this.fA&&s<4)continue;const lead=Math.min(e,55)/SPEED.kill-s/run0;if(lead<-.1)continue;let w=Math.min(lead,4)*2.2+Math.min(s,20)*.3+(a.i===this.fA?2.5:0)+(sees(T.x,T.z,T.y+1.5,a.x,a.z,a.y+1.4,WBOX)?-1.5:1.5);for(const l of PALS)if(!G.pal[l.i]&&same(l.y,a.y)&&hyp(l.x-a.x,l.z-a.z)<3.4)w+=1.6*L.pal;if(!b||w>b.w)b={w,a}}
   if(G.gp)for(const g of GATES)if(G.gate[g.i].on){const c=cell(g.ix,g.iz,0),s=FS[c],e=FK[c];if(s<40&&e/SPEED.kill-s/run0>-.1)b={w:99,a:{i:-2-g.i,x:g.ix,z:g.iz,y:0}}}
   if(!b)for(const a of AREAS){const w=FK[a.c]-FS[a.c]*1.05+Math.random();if(FS[a.c]<1e8&&FS[a.c]>2&&(!b||w>b.w))b={w,a}}
   if(b){this.fA=b.a.i;if(!this.goal||hyp(this.goal[0]-b.a.x,this.goal[1]-b.a.z)>.3||!this.path){this.halt();this.go(b.a.x,b.a.z,b.a.y,gap<4?9:3.6)}}
   // far enough and out of sight: get into a hiding place
   if(!T.see&&T.d>8&&(this.chase<2.2)&&Math.random()<.4){this.chase=0;this.sneak(T);return}}
  if(this.jump())return;p.fl|=1;this.move(dt,run);if(this.wy!==null)this.face(this.wy,dt,9)}
 // through an open gate, straight out
 leaveBy(i,dt,sp){const p=this.p,g=GATES[i];this.path=[[g.x,(g.ex.z0+g.ex.z1)/2,0]];this.goal=null;this.stuck=0;this.move(dt,sp);p.fl|=sp>3?1:0;if(this.wy!==null)this.face(this.wy,dt,8)}
 nearExit(dt,run,d){const G=this.h.G,p=this.p,H=this.h;for(const g of GATES){if(!G.gate[g.i].on)continue;const inside=g.r===2?D-p.z:p.z,e=hyp(p.x-g.x,p.z-g.z);if(e>2.2&&inside>0)continue;if(Math.abs(p.x-g.x)>.8&&inside>0)continue;
   if(this.me.ac)H.act(this.id,{a:'let'});this.leaveBy(g.i,dt,run);return true}return false}
}
