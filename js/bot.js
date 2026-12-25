// A search follows the house layout. Only sight and sound can interrupt it.
const BOT_LEVELS=[
 {pace:1.9,run:3.7,range:5,cone:.36,react:.7,ear:.5,inspect:1.7,sweep:5.5},
 {pace:2.3,run:4.25,range:7,cone:.44,react:.4,ear:.75,inspect:1.4,sweep:4.2},
 {pace:2.9,run:4.6,range:9,cone:.52,react:.2,ear:1,inspect:1.15,sweep:2.6}
];
const botDist=(p,q)=>hyp(p.x-q.x,p.z-q.z,2*(p.y-q.y));
const botYaw=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const botCosts=new Float32Array(GN*2);
const botDoor=s=>({x:s.fx,z:s.fz,y:s.y});

class Bot{
 constructor(h,id){this.h=h;this.id=id;this.reset()}
 get p(){return this.h.pos[this.id]}
 get me(){return this.h.G.pl[this.id]}
 get level(){return BOT_LEVELS[this.h.G.lvl]||BOT_LEVELS[1]}
 reset(){
  this.time=0;this.speed=0;this.stop();
  this.spot=null;this.checked=new Set();this.skip=[];this.inspect=0;
  this.focus=new Map();this.target=null;this.clue=null;this.witness=false;
  this.pause=0;this.threat=null;this.rethink=0;this.bolt=0;
  this.phase=Math.random()*TAU;
  this.upstairs=Math.random()<.38;
  this.switchAfter=3+Math.floor(Math.random()*5);
 }
 stop(){this.path=null;this.jam=0;this.repath=0}
 turn(yaw,dt,rate=4){
  const p=this.p,d=wrap(yaw-p.yaw);
  p.yaw=wrap(p.yaw+clamp(d*Math.min(1,dt*10),-rate*dt,rate*dt));
 }
 // Follow the map's smoothed stair and doorway waypoints. Return false on
 // arrival or a blocked route so callers can choose another destination.
 walk(q,speed,dt,look=null){
  const p=this.p;
  if(!this.path||this.time>=this.repath){
   this.path=route(p.x,p.z,p.y,q.x,q.z,q.y);
   this.repath=look?this.time+.24:Infinity;
  }
  const path=this.path;
  while(path?.length&&hyp(path[0][0]-p.x,path[0][1]-p.z)<.09)path.shift();
  if(!path?.length||this.jam>.65){this.stop();return false}
  const dx=path[0][0]-p.x,dz=path[0][1]-p.z,d=hyp(dx,dz);
  const yaw=Math.atan2(-dx,-dz),running=speed>SPEED.walk+1;
  this.turn(look?botYaw(p,look):yaw+(running?0:.24*Math.sin(this.time*2+this.phase)),dt,running?7:4);
  this.speed=Math.min(speed,this.speed+dt*12);
  const step=Math.min(d,this.speed*dt),x=p.x,z=p.z;
  p.x+=dx*step/d;p.z+=dz*step/d;
  collide(p,.25);
  p.y=Math.max(ground(p.x,p.z,p.y),p.y-7*dt);
  p.sp=hyp(p.x-x,p.z-z)/dt;
  if(running)p.fl|=1;
  this.jam=p.sp<.2?this.jam+dt:0;
  return true;
 }
 tick(dt){
  const p=this.p,m=this.me,ph=this.h.G.ph;
  if(!p||!m||dt<=0)return;
  this.time+=dt;p.sp=0;p.fl=0;p.lvl=0;
  if(ph==='dark'&&m.role==='seek'){
   p.lvl=1;this.seek(dt);
  }else if((ph==='hide'||ph==='dark')&&UP(m))this.hide(dt);
  if(!p.sp)this.speed=0;
 }
 hear(e){
  if(this.h.G.ph!=='dark'||!this.p||String(e.by)===String(this.id))return;
  const source=this.h.G.pl[e.by],d=botDist(this.p,e),t=this.time;
  if(!source)return;
  if(this.me.role==='hide'){
   if(source.role==='seek'&&d<9)this.threat={x:e.x,y:e.y,z:e.z,at:t};
   return;
  }
  if(this.me.role!=='seek'||!UP(source)||this.witness||this.target&&t-this.target.at<.7)return;
  const range={creak:5,step:9,thud:12}[e.n];
  if(!range||d>range*this.level.ear||this.clue&&t-this.clue.at<.85)return;
  const error=(1+d*.16)/this.level.ear;
  const c={x:e.x+(Math.random()-.5)*error,y:e.y,z:e.z+(Math.random()-.5)*error,at:t};
  this.stop();this.pause=0;this.inspect=0;this.target=null;
  this.spot=null;this.clue=c;
  if(e.n==='creak'){
   // Investigate the nearest plausible hiding place, even if it is empty.
   for(const s of SPOTS)if(botDist(s,c)<3&&(!this.spot||botDist(s,c)<botDist(this.spot,c)))this.spot=s;
   if(this.spot)this.clue=null;
  }
 }
 sawEnter(id,i){
  if(this.me.role!=='seek'||this.h.G.ph!=='dark')return;
  const f=this.focus.get(String(id));
  if(!f||this.time-f.at>.18||f.exposure<this.level.react)return;
  this.stop();this.target=this.clue=null;this.pause=this.inspect=0;
  this.spot=SPOTS[i];this.witness=true;
 }
 scan(dt){
  const p=this.p,L=this.level,H=this.h;
  let best=null,score=Infinity;
  for(const id of H.who('hide')){
   const m=H.G.pl[id],q=H.pos[id],key=String(id);
   if(!UP(m)||m.spot>=0||!q){this.focus.delete(key);continue}
   const d=botDist(p,q),low=q.fl&2;
   const pitch=Math.atan2(q.y-p.y-(low?.7:.2),hyp(q.x-p.x,q.z-p.z));
   if(d>L.range*(low?.72:1)||Math.abs(wrap(botYaw(p,q)-p.yaw))>L.cone||
      Math.abs(pitch-p.pitch)>.7||!sees(p.x,p.z,p.y+1.5,q.x,q.z,q.y+(low?.8:1.3))){
    this.focus.delete(key);continue;
   }
   const f=this.focus.get(key)||{exposure:0};
   f.at=this.time;f.exposure+=dt;this.focus.set(key,f);
   const rank=d-(this.target?.id===id?2:0);
   if(f.exposure>=L.react&&rank<score){
    best={id,x:q.x,y:q.y,z:q.z,pitch,at:this.time};score=rank;
   }
  }
  return best;
 }
 sweep(){
  this.stop();this.base=this.p.yaw;this.pause=this.level.sweep*(.8+Math.random()*.4);
  this.duration=this.pause;this.direction=Math.random()<.5?-1:1;
 }
 seek(dt){
  const p=this.p,H=this.h,t=this.time,L=this.level,seen=this.scan(dt);
  const ready=(H.cd[this.id]||0)<=H.T;
  p.pitch=damp(p.pitch,seen?seen.pitch:-.09,7,dt);
  if(seen){
   if(this.target?.id!==seen.id)this.stop();
   this.target=seen;this.clue=this.spot=null;this.witness=false;this.inspect=this.pause=0;
   if(ready&&canTag(p,H.pos[seen.id])){
    H.act(this.id,{a:'tag'});this.target=null;this.sweep();return;
   }
  }
  if(this.target||this.clue){
   const q=this.target||this.clue;
   if(t-q.at>4||!this.walk(q,L.run,dt,seen)){
    if(seen){this.turn(botYaw(p,seen),dt,7);return}
    this.target=this.clue=null;this.sweep();
   }
   return;
  }
  if(this.pause>0){
   this.pause-=dt;
   this.turn(this.base+this.direction*1.55*Math.sin(TAU*(1-this.pause/this.duration)),dt,3.5);
   return;
  }
  if(!this.spot){
   if(this.checked.size===SPOTS.length)this.checked.clear();
   this.spot=this.choose(true);
   if(!this.spot){this.sweep();return}
  }
  const s=this.spot;
  if(canReachSpot(p,s,1.55)){
   this.stop();this.turn(botYaw(p,s),dt);
   p.pitch=damp(p.pitch,s.k==='under'?-.5:-.22,12,dt);
   this.inspect+=dt;
   if(!ready||this.inspect<(this.witness?.35:L.inspect))return;
   H.act(this.id,{a:'check',i:s.i});this.checked.add(s.i);
  }else if(this.walk(botDoor(s),this.witness?L.run:L.pace,dt))return;
  else this.skip[s.i]=t+8;
  this.spot=null;this.witness=false;this.inspect=0;this.sweep();
 }
 // The seeker never reads reservations or occupancy. Hiders coordinate
 // destinations and favour routes that lead away from the last warning.
 choose(search,danger=null){
  const p=this.p,H=this.h;
  flood(p.x,p.z,p.y,botCosts);
  const reserved=[];
  const upstairsFirst=search&&(!this.checked.size?this.upstairs:
   this.checked.size===this.switchAfter&&![...this.checked].some(i=>SPOTS[i].y));
  if(!search)for(const b of Object.values(H.bots)){
   if(b!==this&&UP(b.me)&&b.spot)reserved.push(b.spot);
  }
  let best=null,score=Infinity;
  for(const s of SPOTS){
   if(this.skip[s.i]>this.time||search&&this.checked.has(s.i))continue;
   const dist=botCosts[nearFree(s.fx,s.fz,s.y?1:0)];
   if(!(dist<1e6))continue;
   let cost=dist;
   if(search){
    // loosely nearby, never a fixed round: a place next to his room is not a death sentence
    cost=cost*.45+Math.random()*24;
    // Sometimes start upstairs, otherwise break up the ground-floor circuit.
    if(s.y&&upstairsFirst)cost=cost*.35+Math.random()*12-50;
   }
   else{
    if(H.inSpot(s.i)>=0||reserved.includes(s))continue;
    cost+=Math.random()*(danger?5:32);
    if(!danger&&H.G.ph==='hide'&&this.upstairs&&s.y)cost-=dist*.75+18;
    for(const other of reserved)cost+=Math.max(0,10-botDist(s,other))*2;
    if(danger){
     const path=route(p.x,p.z,p.y,s.fx,s.fz,s.y);
     if(!path)continue;
     cost-=Math.min(13,botDist(s,danger))*1.35;
     for(const [x,z] of path){
      if(hyp(x-p.x,z-p.z)>6)break;
      if(hyp(x-danger.x,z-danger.z)<botDist(p,danger)-.6){cost+=20;break}
     }
    }
   }
   if(cost<score){best=s;score=cost}
  }
  return best;
 }
 hide(dt){
  const H=this.h,p=this.p,t=this.time,m=this.me,dark=H.G.ph==='dark';
  const k=dark&&H.pos[H.who('seek')[0]];
  // Peek through the cupboard front or from the foot of the bed.
  const s0=SPOTS[m.spot],eye=s0?botDoor(s0):p;
  const yaw=s0?botYaw(s0,eye):p.yaw;
  const visible=k&&botDist(p,k)<11&&Math.abs(wrap(botYaw(eye,k)-yaw))<(s0?.95:1.45)&&
   sees(eye.x,eye.z,p.y+(s0?.k==="bed"?.4:1.4),k.x,k.z,k.y+1.5);
  if(visible)this.threat={x:k.x,y:k.y,z:k.z,at:t};
  const danger=this.threat&&t-this.threat.at<3?this.threat:null;
  if(m.spot>=0){
   this.spot=SPOTS[m.spot];
   if(!danger||this.bolt>t||botDist(p,danger)>8||botDist(p,danger)<4)return;
   this.bolt=t+20;
   if(Math.random()>.42)return;
   this.skip[m.spot]=t+12;H.act(this.id,{a:'spot',i:-1});
   this.spot=null;this.stop();
  }
  if(danger&&t>=this.rethink){
   this.rethink=t+1.8;
   if(this.spot&&botDist(this.spot,danger)<botDist(p,danger)+1){
    this.skip[this.spot.i]=t+4;this.spot=null;this.stop();
   }
  }
  if(!this.spot)this.spot=this.choose(false,danger);
  const s=this.spot;
  if(!s)return;
  if(canReachSpot(p,s,1.3)){
   if(visible&&botDist(p,k)<8)this.skip[s.i]=t+6;
   else{
    H.act(this.id,{a:'spot',i:s.i});
    if(m.spot===s.i){this.stop();return}
    this.skip[s.i]=t+5;
   }
  }else if(this.walk(botDoor(s),danger||!dark?SPEED.run:SPEED.walk,dt))return;
  else this.skip[s.i]=t+6;
  this.spot=null;this.stop();
 }
}

