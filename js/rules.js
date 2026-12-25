// The host owns the countdown, hiding places, tags and result.
const RULE={hide:20,dark:180,reach:2.5,arc:.72};
const SPEED={walk:2.3,run:4,crouch:1.15,kill:4.6};
const NAMES=['Imran','Kavya','Arjun','Salma','Mani','Leela'];
const SPAWNS=[[17,8.2,3.4],[12.4,8.3,2.4],[23,17.8,0],[13.4,17.8,.6],[18,20.6,0],[27,9,2.2],[9.2,15.6,5.2],[17.2,11.2,3]];
const UP=p=>p?.role==='hide'&&p.st==='ok';
const far3=(a,b)=>hyp(a.x-b.x,a.z-b.z,((a.y||0)-(b.y||0))*2);
const clock=t=>{const s=Math.max(0,Math.ceil(t));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function canReachSpot(p,s,range){
 if(!s||!same(p.y,s.y)||boxDist(s.b,p.x,p.z)>range)return false;
 // Stop at the front surface so a wall between two rooms blocks the search.
 const x=clamp(p.x,s.b.x0,s.b.x1),z=clamp(p.z,s.b.z0,s.b.z1);
 return sees(p.x,p.z,p.y+1.1,x,z,s.y+.55,SOUND);
}
function canTag(p,q){
 const dx=q.x-p.x,dz=q.z-p.z,d=hyp(dx,dz);
 if(d>RULE.reach||!same(q.y,p.y)||Math.abs(wrap(Math.atan2(-dx,-dz)-p.yaw))>RULE.arc)return false;
 const eye=p.y+1.68,head=q.y+(q.fl&2?1:1.55);
 if(Math.abs(Math.atan2(head-eye,Math.max(.8,d))-(p.pitch||0))>.93)return false;
 // the second look is low down, so nobody is caught through the bars of a window
 return sees(p.x,p.z,eye,q.x,q.z,head)&&sees(p.x,p.z,p.y+.6,q.x,q.z,q.y+.6,WBOX);
}
class Host{
 constructor(out,opt={}){
  this.out=out;this.opt=opt;this.pos={};this.bots={};this.T=0;
  this.G={ph:'lobby',t:0,round:0,first:-1,lvl:opt.lvl??1,pl:{},lit:1,shut:0,win:'',why:'',
   gen:[],gate:GATES.map(()=>({on:0,p:0})),pal:PALS.map(()=>2)};
  this.reset();dyn(this.G)
 }
 reset(){this.cd={};this.creak={};this.noiseAt={};this.stepT=0}
 ids(){return Object.keys(this.G.pl).map(Number)}
 who(r){return this.ids().filter(i=>this.G.pl[i].role===r)}
 free(){for(let i=1;i<MAXP;i++)if(!this.G.pl[i])return i;return 0}
 push(){this.dirty=true}
 fresh(role){return{role,st:'ok',spot:-1,foundAt:null,sp:[15,13.2,0,0]}}
 add(id,n,bot){
  const used=new Set(Object.values(this.G.pl).map(p=>p.o));
  const o=[0,1,2,3,4,5].find(i=>!used.has(i))??id%6;
  this.G.pl[id]={n:n||NAMES[o],o,bot:+!!bot,ks:0,...this.fresh(this.G.ph==='lobby'?'hide':'watch')};
  this.pos[id]={x:15,z:13.2,y:0,yaw:0,pitch:0,sp:0,fl:0,lvl:0};
  if(bot)this.bots[id]=new Bot(this,id);this.push()
 }
 bot(){const id=this.free();if(id)this.add(id,'',true)}
 remove(id){delete this.G.pl[id];delete this.pos[id];delete this.bots[id]}
 drop(id){
  const g=this.G,p=g.pl[id];if(!p)return;
  this.out.ev({t:'left',n:p.n});
  if((g.ph==='hide'||g.ph==='dark')&&!p.bot&&p.role!=='watch'){
   p.bot=p.sub=1;this.bots[id]=new Bot(this,id)
  }else this.remove(id);
  this.push()
 }
 quit(id){delete this.cd[id]}
 start(seeker){
  const g=this.G,ids=this.ids();if(ids.length<2)return;
  if(!ids.includes(seeker)){
   const k=Math.min(...ids.map(i=>g.pl[i].ks));
   seeker=pick(ids.filter(i=>g.pl[i].ks===k))
  }
  this.reset();
  Object.assign(g,{ph:'hide',t:RULE.hide,round:g.round+1,first:seeker,lit:1,shut:1,win:'',why:''});
  g.pl[seeker].ks++;
  const spawns=shuffle(SPAWNS);
  for(const i of ids){
   const k=i===seeker,[x,z,yaw]=k?[METER.x,METER.z,-Math.PI/2]:spawns.pop();
   Object.assign(g.pl[i],this.fresh(k?'seek':'hide'),{sp:[x,z,yaw,0]});
   Object.assign(this.pos[i],{x,z,y:0,yaw,pitch:0,sp:0,fl:0,lvl:0,lock:0})
  }
  dyn(g);for(const b of Object.values(this.bots))b.reset();
  this.out.ev({t:'round'});this.push()
 }
 toLobby(){
  for(const i of this.ids())if(this.G.pl[i].bot)this.remove(i);else Object.assign(this.G.pl[i],this.fresh('hide'));
  Object.assign(this.G,{ph:'lobby',t:0,shut:0,lit:1,win:'',why:''});dyn(this.G);this.push()
 }
 finish(win){
  const g=this.G;if(g.ph==='end')return;
  const left=Object.values(g.pl).filter(UP).length;
  Object.assign(g,{ph:'end',t:0,lit:1,shut:0,win,why:win==='seek'?'Everyone was found.':left===1?'One hider made it to lights on.':left+' hiders made it to lights on.'});
  this.out.ev({t:'over',win});this.push()
 }
 inSpot(i){return this.ids().find(id=>this.G.pl[id].spot===i)??-1}
 noise(n,id,p){
  if(this.G.ph!=='dark')return;
  const e={t:'noise',n,by:id,x:p.x,y:p.y,z:p.z};
  for(const b of Object.values(this.bots))b.hear(e);
  if(n!=='step')this.out.ev(e)
 }
 catch(id,how){
  const g=this.G,m=g.pl[id];if(!UP(m))return;const at=m.spot;
  if(m.spot>=0){const s=SPOTS[m.spot],p=this.pos[id];[p.x,p.z]=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));p.y=s.y}
  m.spot=-1;m.st='caught';m.foundAt=Math.round(RULE.dark-g.t);
  this.out.ev({t:'caught',id,by:g.first,how,i:at});this.push();
  if(!Object.values(g.pl).some(UP))this.finish('seek')
 }
 act(id,a){
  const g=this.G,m=g.pl[id],p=this.pos[id];
  if(!m||!p||!a||!['hide','dark'].includes(g.ph)||a.round!=null&&a.round!==g.round)return;
  const i=a.i,s=SPOTS[i];
  if(UP(m)){
   if(a.a==='noise'&&a.n==='thud'&&this.T>=(this.noiseAt[id]||0)){
    this.noiseAt[id]=this.T+.5;this.noise('thud',id,p)
   }
   if(a.a!=='spot'||!Number.isInteger(i))return;
   if(i===-1&&m.spot>=0){
    const old=SPOTS[m.spot];m.spot=-1;
    [p.x,p.z]=nodeAt(nearFree(old.fx,old.fz,old.y?1:0));p.y=old.y;
    this.out.ev({t:'leave',i:old.i,by:id});this.noise('creak',id,old);this.push()
   }else if(m.spot<0&&canReachSpot(p,s,1.35)&&this.inSpot(i)<0){
    m.spot=i;this.creak[id]=this.T+34+Math.random()*14;
    for(const b of Object.values(this.bots))b.sawEnter(id,i);
    Object.assign(p,{x:s.px,z:s.pz,y:s.y,fl:0,sp:0});
    this.out.ev({t:'enter',i,by:id});this.noise('creak',id,s);this.push()
   }
   return
  }
  if(id!==g.first||g.ph!=='dark'||(this.cd[id]||0)>this.T)return;
  if(a.a==='check'&&Number.isInteger(i)&&canReachSpot(p,s,1.6)){
   this.cd[id]=this.T+.6;const h=this.inSpot(i);
   this.out.ev({t:'check',i,by:id,hit:h>=0});if(h>=0)this.catch(h,s.k)
  }else if(a.a==='tag'){
   this.cd[id]=this.T+.45;let best=-1,d=Infinity;
   const from=a.p;
   const eye=Array.isArray(from)&&from.length===4&&from.every(Number.isFinite)&&hyp(from[0]-p.x,from[1]-p.z)<1.1&&sees(p.x,p.z,p.y+1.5,from[0],from[1],p.y+1.5,WBOX)?
    {...p,x:from[0],z:from[1],yaw:from[2],pitch:from[3]}:p;
   for(const j of this.who('hide')){
    const h=g.pl[j];if(!UP(h)||h.spot>=0)continue;
    const q=Number.isFinite(a.s)&&this.then?.(j,a.s)||this.pos[j];
    if(!canTag(eye,q))continue;
    const score=far3(eye,q)+3*Math.abs(wrap(Math.atan2(eye.x-q.x,eye.z-q.z)-eye.yaw));
    if(score<d){d=score;best=j}
   }
   if(best>=0)this.catch(best,'tag');else this.out.ev({t:'miss',by:id})
  }
 }
 tick(dt){
  const g=this.G;if(dt<=0||!['hide','dark'].includes(g.ph))return;
  this.T+=dt;g.t-=dt;
  if(g.t<=1e-6){
   if(g.ph==='dark'){this.finish('hide');return}
   Object.assign(g,{ph:'dark',t:RULE.dark,lit:0,shut:0});
   this.pos[g.first].lvl=1;this.out.ev({t:'cut'});this.push()
  }
  const steps=(this.stepT-=dt)<=0;if(steps)this.stepT=.6;
  for(const i of this.ids()){
   const m=g.pl[i],p=this.pos[i];
   if(m.role==='seek'&&g.ph==='hide'){p.sp=p.lvl=0;continue}
   this.bots[i]?.tick(dt);
   if(g.ph==='end')return;
   if(!UP(m)||g.ph!=='dark')continue;
   if(m.spot>=0){
    if(this.T>=this.creak[i]){this.noise('creak',i,SPOTS[m.spot]);this.creak[i]=this.T+34+Math.random()*14}
   }else if(steps&&(p.fl&1)&&p.sp>3)this.noise('step',i,p)
  }
  this.dirtySoon=true
 }
}