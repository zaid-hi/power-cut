const far3=(a,b)=>hyp(a.x-b.x,a.z-b.z,((a.y||0)-(b.y||0))*2);   // a floor apart counts as further away
// Computer players. They only use what a person could see or hear.
const BL=[{sp:.8,see:.55,look:.35,react:.9,ear:.55,grab:.7},{sp:.89,see:.7,look:.46,react:.68,ear:.65,grab:.5},{sp:.93,see:.8,look:.58,react:.5,ear:.78,grab:.36}];
const AREAS=[[6,2],[2.3,4.8],[10,3.4],[14.5,3.6],[17.6,3],[22.6,3.4],[27.8,2],[25,5],[4,8],[4,12.5],[6,15],[24,8.4],[26.5,11.2],[24,13.6],[24.6,18.2],[27.6,19],[25,20.7],[16.4,18.4],[20,18.6],[11,18],[11,20.6],[6,18.4],[9,20.2],[9,7],[15,7],[21,7],[21,15],[13,15],[9,14],[13,11.7],[17,11.7],...[[4.6,11.2],[9,4.6],[15,5],[21,4.6],[26,3],[27,8],[26,14],[26,19],[18,18],[16,15.2],[4,14.6],[4,19],[9,12],[12,16.6]].map(a=>[...a,FH])];
class Bot{
 constructor(h,id){this.h=h;this.id=id;this.reset()}
 get p(){return this.h.pos[this.id]}get me(){return this.h.G.pl[this.id]}get L(){return BL[this.h.G.lvl]||BL[1]}
 reset(){this.path=null;this.goal=null;this.wait=0;this.itch=0;this.lim=.75+Math.random()*.35;this.seen={};this.last=null;this.todo=[];this.lvl=1;this.ph=Math.random()*9;this.wy=null;this.been={};this.stun=0;this.cov=0;this.t=0;this.want=null;this.fear=0;this.shake=0}
 turned(){const i=this.itch;this.reset();this.stun=3.2;this.lvl=.9}
 forget(id){if(this.last&&this.last.id===id)this.last=null;delete this.seen[id]}
 // --- moving
 go(x,z,y,run){this.run=run;const g=this.goal;if(g&&same(g[2],y)&&hyp(g[0]-x,g[1]-z)<.3&&this.path)return true;this.path=route(this.p.x,this.p.z,this.p.y,x,z,y);this.goal=[x,z,y];return!!this.path}
 stop(){this.path=null;this.goal=null}
 move(dt,sp){const p=this.p,o=[p.x,p.z];if(this.path&&this.path.length){let q=this.path[0],d=hyp(q[0]-p.x,q[1]-p.z);if(d<.18){this.path.shift();if(!this.path.length)this.path=null;q=this.path&&this.path[0]}if(q){d=hyp(q[0]-p.x,q[1]-p.z)||1;const s=Math.min(d,sp*dt);p.x+=(q[0]-p.x)/d*s;p.z+=(q[1]-p.z)/d*s;this.wy=Math.atan2(-(q[0]-p.x),-(q[1]-p.z))}}collide(p,.25);p.y=ground(p.x,p.z,p.y);const v=hyp(p.x-o[0],p.z-o[1])/dt;p.sp=lerp(p.sp,v,.4);
  if(this.path&&v<.2){this.stuck=(this.stuck||0)+dt;if(this.stuck>.8){this.stuck=0;const g=this.goal;this.path=g?route(p.x,p.z,p.y,g[0],g[1],g[2]):null}}else this.stuck=0;return!this.path}
 face(a,dt,k=7){const p=this.p;p.yaw=wrap(p.yaw+clamp(wrap(a-p.yaw),-k*dt,k*dt))}
 tick(dt){const G=this.h.G,m=this.me;if(!m)return;this.t+=dt;const p=this.p;if(G.ph==='lobby'||G.ph==='end'||m.role==='watch'){p.sp=0;p.fl=0;p.lvl=0;return}if(this.stun>0){this.stun-=dt;p.sp=0;p.fl=0;p.lvl=0;return}m.role==='seek'?this.seek(dt):this.hide(dt)}
 // --- seeker
 hear(e){const m=this.me;if(!m||e.by===this.id)return;const p=this.p,d=far3(e,p);if(m.role==='seek'){if(this.h.G.ph!=='dark'||this.last||this.h.G.pl[e.by]&&this.h.G.pl[e.by].role==='seek')return;const far={sneeze:15,slap:13,creak:12,spark:17,fixed:22,step:7,thud:15}[e.n]||0;if(d<far*this.L.ear&&Math.random()<.35+.6*this.L.ear){const j=e.n==='step'?1.4:.9;this.clue={x:e.x+(Math.random()-.5)*j,z:e.z+(Math.random()-.5)*j,y:e.y||0,n:e.n};this.stop();this.todo=[];this.wait=0}}}
 sawEnter(id,i){const s=this.seen[id];if(this.me&&this.me.role==='seek'&&s&&s.now){this.todo=[{k:'spot',i}];this.last=null;this.stop()}}
 plink(){if(!this.me||this.me.role!=='hide'||this.me.spot>=0)return;this.flash=3.4}
 seek(dt){const G=this.h.G,p=this.p,L=this.L;p.fl=0;if(G.ph!=='dark'){p.sp=0;this.lvl=1;p.lvl=0;this.face(-Math.PI/2+Math.sin(this.t*.8)*.6,dt,2);return}
  // torch
  if(!G.lit)this.lvl=Math.max(0,this.lvl-dt/30);if(this.lvl<.22&&this.shake<=0)this.shake=1.3;if(this.shake>0){this.shake-=dt;p.fl|=16;this.lvl=Math.min(.9,this.lvl+dt*.55);if((this.rt=(this.rt||0)-dt)<0){this.rt=.17;this.h.noise('rattle',this.id,p.x,p.z)}}p.lvl=this.lvl;
  // eyes
  let best=null;for(const i of this.h.who('hide')){const h=G.pl[i],q=this.h.pos[i],s=this.seen[i]||(this.seen[i]={k:0,now:false});s.now=false;if(h.spot>=0){s.k=0;continue}const d=far3(q,p),a=Math.abs(wrap(Math.atan2(-(q.x-p.x),-(q.z-p.z))-p.yaw)),cov=q.fl&4,still=q.sp<.15;const rng=G.lit?15:(4.5+5.5*this.lvl)*L.see;let can=d<rng&&a<(G.lit?1:.46)||d<1.7&&a<1.5&&!cov;if(can&&!sees(p.x,p.z,p.y+1.5,q.x,q.z,q.y+(q.fl&2||cov?.85:1.45)))can=false;if(can&&cov&&still)can=d<4&&Math.random()<dt*.16*L.look;if(can&&cov&&still){this.todo=[{k:'pl',i}];continue}
   s.k=can?s.k+dt*(d<4?1.6:1):Math.max(0,s.k-dt*.5);if(s.k>L.react){s.now=can;if(can&&(!best||d<best.d))best={id:i,d,x:q.x,z:q.z,y:q.y}}}
  if(best){if(!this.last)this.gw=L.grab;this.last={...best,t:0};this.clue=null;this.todo=this.todo.filter(t=>t.k!=='spot')}
  if(this.last){const l=this.last;l.t+=dt;if(!best&&l.t<.5){const q=this.h.pos[l.id];if(q){l.x=q.x;l.z=q.z;l.y=q.y}}const d=far3(l,p);if(best&&d<1.45){this.gw-=dt;if(this.gw<=0){this.gw=.9;this.h.grab(this.id,{k:'pl',i:l.id});return}}if((this.rp=(this.rp||0)-dt)<=0){this.rp=same(l.y,p.y)?.25:.6;this.stop();this.go(l.x,l.z,l.y,true)}this.move(dt,SPEED.seekRun*L.sp*.94);p.fl|=1;this.face(Math.atan2(-(l.x-p.x),-(l.z-p.z)),dt,9);if(!best&&(d<.7||l.t>3.2)){this.last=null;this.stop();this.near(p.x,p.z,3.4,2)}return}
  // check something nearby
  if(this.todo.length){const o=this.todo[0];let x,z,fx,fz,y;if(o.k==='spot'){const s=SPOTS[o.i];[x,z,fx,fz,y]=[s.x,s.z,s.fx,s.fz,s.y]}else if(o.k==='cov'){const c=COVER[o.i];if(!G.cov.includes(o.i)){this.todo.shift();return}x=fx=c.x;z=fz=c.z;y=c.y}else{const q=this.h.pos[o.i];if(!q||G.pl[o.i].role!=='hide'){this.todo.shift();return}x=fx=q.x;z=fz=q.z;y=q.y}
   const d=!same(y,p.y)?99:o.k==='spot'?boxDist(SPOTS[o.i].b,p.x,p.z):hyp(x-p.x,z-p.z);if(d<(o.k==='spot'?.75:1.3)){this.stop();this.move(dt,0);this.face(Math.atan2(-(x-p.x),-(z-p.z)),dt);o.w=(o.w||0)+dt;if(o.w>.75){this.h.grab(this.id,o);this.todo.shift();this.wait=.7}}else{if(!this.path&&!this.go(fx,fz,y)){this.todo.shift();return}if(this.move(dt,SPEED.seekWalk*L.sp)){o.f=(o.f||0)+1;if(o.f>2)this.todo.shift()}if(this.wy!==null)this.face(this.wy,dt)}return}
  if(this.wait>0){this.wait-=dt;this.move(dt,0);this.face(p.yaw+Math.sin(this.t*2.1+this.ph)*1.2,dt,2.4);return}
  if(!this.path){if(this.clue&&!this.clue.on){this.clue.on=1;this.go(this.clue.x,this.clue.z,this.clue.y,this.clue.n==='fixed'||this.clue.n==='spark')}else{const A=AREAS.map((a,i)=>[i,far3({x:a[0],z:a[1],y:a[2]},p)*.5-Math.min(60,this.t-(this.been[i]??-60))*.35+Math.random()*7]).sort((a,b)=>a[1]-b[1])[0][0];this.been[A]=this.t;this.go(AREAS[A][0],AREAS[A][1],AREAS[A][2]||0,Math.random()<.2)}}
  const c=this.clue;if(this.move(dt,(this.run?SPEED.seekRun*.85:SPEED.seekWalk*1.08)*L.sp)){if(c&&c.on){this.near(p.x,p.z,2.6,2);this.clue=null;this.wait=.5}else{this.wait=.4+Math.random()*.9;if(Math.random()<L.look)this.near(p.x,p.z,3.6,1)}}if(this.run)p.fl|=1;if(this.wy!==null)this.face(this.wy+Math.sin(this.t*2.4+this.ph)*.55,dt,5)}
 // things worth checking: anything that looks like it could hold a person
 near(x,z,r,n){const G=this.h.G,L=[];for(const s of SPOTS){const d=boxDist(s.b,x,z),Y=this.p.y;if(d<r&&same(s.y,Y)&&(s.k==='cupboard'||G.dec.includes(s.i)||Object.values(G.pl).some(p=>p.spot===s.i))&&sees(x,z,Y+1.5,s.fx,s.fz,Y+1.5,WBOX))L.push([d+Math.random()*1.5,{k:'spot',i:s.i}])}for(const i of G.cov){const d=hyp(COVER[i].x-x,COVER[i].z-z),Y=this.p.y;if(d<r&&same(COVER[i].y,Y)&&sees(x,z,Y+1.5,COVER[i].x,COVER[i].z,Y+1.5,WBOX))L.push([d+.8+Math.random()*2,{k:'cov',i}])}this.todo=L.sort((a,b)=>a[0]-b[0]).slice(0,n).map(l=>l[1])}
 // --- hider
 hide(dt){const G=this.h.G,p=this.p,m=this.me,L=this.L;p.lvl=0;p.pitch=0;p.fl=0;
  let threat=null;for(const i of this.h.who('seek')){const q=this.h.pos[i],d=far3(q,p);if(!threat||d<threat.d)threat={d,x:q.x,z:q.z,y:q.y,see:d<11&&sees(q.x,q.z,q.y+1.5,p.x,p.z,p.y+1.4),q}}const T=threat&&G.ph==='dark'?threat:{d:99,see:false};
  if(m.spot>=0){const s=SPOTS[m.spot];p.x=s.px;p.z=s.pz;p.y=s.y;p.sp=0;p.yaw=s.r*Math.PI/2+Math.PI;if(G.ph==='dark')this.itch+=dt/ITCH[s.k];if(this.itch>1){this.h.noise({cupboard:'creak',bed:'slap',coat:'sneeze'}[s.k],this.id,s.x,s.z,{y:s.y});this.itch=.72}
   if(G.ph==='dark'&&this.itch>this.lim*.9&&T.d>5.5&&!G.lit){this.h.act(this.id,{a:'spot',i:-1});p.x=s.fx;p.z=s.fz;[p.x,p.z]=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));p.y=s.y;this.want=null;this.stop()}return}
  this.itch=Math.max(0,this.itch-dt/9);
  if(this.flash>0){this.flash-=dt;if(T.d>2.2){p.fl|=4;this.move(dt,0);return}}
  if(this.cov>0){this.cov-=dt;p.fl|=4;p.sp=0;if(T.see&&T.d<1.6&&T.q.sp>2)this.cov=0;return}
  if(T.see&&T.d<7){this.fear=2.5;const facing=Math.abs(wrap(Math.atan2(-(p.x-T.x),-(p.z-T.z))-T.q.yaw))<.7;if(!facing&&T.d>3.2&&Math.random()<dt*2.2){this.cov=3+Math.random()*3;this.stop();return}if(!this.flee||this.flee<this.t){this.flee=this.t+1.8;this.want=this.choose(T);this.stop()}}
  this.fear=Math.max(0,this.fear-dt);if(!this.want)this.want=this.choose(T);const w=this.want;
  if(w.fuse!==undefined){if(G.fuse[w.fuse]>=1){this.want=null;return}const f=FUSES[w.fuse];if(same(f.y,p.y)&&hyp(p.x-f.fx,p.z-f.fz)<.7){this.stop();this.move(dt,0);this.face(Math.atan2(-(f.x-p.x),-(f.z-p.z)),dt);if(T.d<4.5&&T.see||T.d<3){this.want=null;return}p.fl|=8;return}if(!this.path&&!this.go(f.fx,f.fz,f.y)){this.want=null;return}}
  else{const s=SPOTS[w.spot];if(Object.values(G.pl).some(q=>q.spot===w.spot)){this.want=null;return}if(same(s.y,p.y)&&boxDist(s.b,p.x,p.z)<.6&&!(T.see&&T.d<6&&this.fear>1.2&&Math.random()<.9)){this.h.act(this.id,{a:'spot',i:w.spot});this.lim=.7+Math.random()*.4;this.stop();return}if(!this.path&&!this.go(s.fx,s.fz,s.y)){this.want=null;return}}
  const run=G.ph==='hide'||this.fear>0||T.d>12&&Math.random()<.5;if(run)p.fl|=1;const near=T.d<5.5&&!this.fear;if(near)p.fl|=2;if(this.move(dt,(near?SPEED.sneak:run?SPEED.run*.93*L.sp:SPEED.walk)))this.goal=null;if(this.wy!==null)this.face(this.wy,dt,10)}
 choose(T){const G=this.h.G,p=this.p;if(G.ph==='dark'&&this.fear<=0&&G.t<RULE.dark-15&&Math.random()<.5){const F=[0,1,2].filter(i=>G.fuse[i]<1&&(T.d>90||far3(FUSES[i],T)>6));if(F.length)return{fuse:pick(F)}}
  const busy=Object.values(G.pl).map(q=>q.spot);const L=SPOTS.filter(s=>!busy.includes(s.i)).map(s=>[s.i,far3(s,p)*(G.ph==='hide'?.25:.6)-(T.d<90?far3(s,T)*.7:0)+Math.random()*9]).sort((a,b)=>a[1]-b[1]);return{spot:L[0][0]}}
}
// seconds before each kind of hiding place gives you away
const ITCH={cupboard:30,bed:26,coat:22,cov:14};
