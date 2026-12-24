// The round itself. Only the host's browser runs this; everyone else is told the result.
const RULE={hide:20,dark:240,cut:40,fix:6,flash:2,cool:.85,reach:3.1};
const SPEED={walk:2.5,run:4.35,sneak:1.25,cover:.75,seekWalk:2.6,seekRun:4.7};
const NAMES=['Babu','Kamala','Chintu','Priya','Murugan','Paati','Selvi','Ravi','Gopal','Latha'];
// where the furniture under dust sheets, lumpy beds and hanging coats are is shuffled every round
class Host{
 constructor(out,opt={}){this.out=out;this.opt={lvl:1,...opt};this.pos={};this.bots={};this.cd={};this.G={ph:'lobby',t:0,lit:1,shut:0,round:0,pl:{},dec:[],cov:[],pulled:[],fuse:[0,0,0],first:0,next:0,win:'',why:'',lvl:this.opt.lvl}}
 add(id,name,bot){const u=new Set(Object.values(this.G.pl).map(p=>p.o));const o=[0,1,2,3,4,5].find(i=>!u.has(i))??id%6,mid=this.G.ph!=='lobby'&&this.G.ph!=='end';this.G.pl[id]={n:name,o,bot:bot?1:0,role:mid?'watch':'hide',spot:-1,sc:0,c:0,f:0,z:0,out:0};this.pos[id]={x:15,z:12.2,y:0,yaw:0,pitch:0,sp:0,fl:0,lvl:0,t:0};if(bot)this.bots[id]=new Bot(this,id);this.push()}
 free(){for(let i=1;i<MAXP;i++)if(!this.G.pl[i])return i;return 0}
 bot(){const i=this.free();if(!i)return;const u=Object.values(this.G.pl).map(p=>p.n);this.add(i,pick(NAMES.filter(n=>!u.includes(n))),true)}
 drop(id){const p=this.G.pl[id];if(!p)return;delete this.G.pl[id];delete this.pos[id];delete this.bots[id];this.out.ev({t:'left',n:p.n});if((this.G.ph==='dark'||this.G.ph==='hide')&&p.role!=='watch'){const s=this.who('seek'),h=this.who('hide');if(!s.length)this.finish('hide','The seeker left the building.');else if(!h.length)this.finish('seek','Nobody left to find.')}this.push()}
 who(r){return Object.keys(this.G.pl).map(Number).filter(i=>this.G.pl[i].role===r)}
 push(){this.dirty=true}
 noise(t,id,x,z,o={}){const e={t:'noise',n:t,by:id,x,z,y:0,...o};this.out.ev(e);if(this.G.pl[id]&&this.G.pl[id].role==='hide')this.G.pl[id].z++;for(const b of Object.values(this.bots))b.hear(e)}
 start(seeker){const G=this.G,ids=Object.keys(G.pl).map(Number);if(ids.length<2)return;G.round++;
  let s=seeker!==undefined&&seeker>=0&&G.pl[seeker]?seeker:null;if(s===null){const m=Math.min(...ids.map(i=>G.pl[i].out));s=pick(ids.filter(i=>G.pl[i].out===m))}
  for(const i of ids)Object.assign(G.pl[i],{role:i===s?'seek':'hide',spot:-1,c:0,f:0,z:0});G.pl[s].out++;G.first=s;G.ph='hide';G.t=RULE.hide;G.lit=1;G.shut=1;G.win=G.why='';G.fuse=[0,0,0];G.pulled=[];
  const beds=shuffle(SPOTS.filter(s=>s.k==='bed')).slice(0,8),coats=shuffle(SPOTS.filter(s=>s.k==='coat')).slice(0,8);G.dec=[...beds,...coats].map(s=>s.i);G.cov=shuffle(COVER.map((_,i)=>i)).slice(0,14);this.fl=27+Math.random()*6;this.flOff=0;this.pl0=false;this.cd={};this.sparkT=0;
  let k=0;for(const i of ids){const p=this.pos[i],q=i===s?[METER.x,METER.z,-Math.PI/2]:SPAWN(k++);Object.assign(p,{x:q[0],z:q[1],y:0,yaw:q[2],pitch:0,sp:0,fl:0,lvl:0});G.pl[i].sp=q}
  for(const b of Object.values(this.bots))b.reset();this.out.ev({t:'round'});this.push()}
 finish(win,why){const G=this.G;if(G.ph==='end')return;G.ph='end';G.t=0;G.win=win;G.why=why;G.lit=win==='hide'?1:0;G.endAt=0;for(const i in G.pl){const p=G.pl[i];if(win==='hide'&&p.role==='hide'){p.sc+=3;p.ok=1}else p.ok=0;if(win==='seek'&&+i===G.first)p.sc+=2;p.spot=-1}this.out.ev({t:'over',win});this.push()}
 act(id,a){const G=this.G,P=G.pl[id];if(!P||!a)return;const p=this.pos[id];
  if(a.a==='spot'&&P.role==='hide'&&(G.ph==='hide'||G.ph==='dark')){const i=a.i|0;if(i<0){P.spot=-1;this.push();return}const s=SPOTS[i];if(!s||!same(s.y,p.y)||boxDist(s.b,p.x,p.z)>2.2||Object.values(G.pl).some(q=>q.spot===i))return;P.spot=i;p.fl&=~4;this.out.ev({t:'enter',i,by:id});for(const b of Object.values(this.bots))b.sawEnter&&b.sawEnter(id,i);this.push()}
  else if(a.a==='noise'&&P.role!=='watch'&&['sneeze','slap','creak','rattle','puff','thud'].includes(a.n))this.noise(a.n,id,p.x,p.z,{y:p.y});
  else if(a.a==='grab'&&P.role==='seek'&&G.ph==='dark')this.grab(id,a)}
 grab(id,a){const G=this.G,t=now(),p=this.pos[id];if((this.cd[id]||0)>t)return;this.cd[id]=t+RULE.cool;this.out.ev({t:'swing',by:id});const i=a.i|0,R=RULE.reach;
  if(a.k==='pl'){const h=G.pl[i],q=this.pos[i];if(h&&h.role==='hide'&&h.spot<0&&same(q.y,p.y)&&hyp(q.x-p.x,q.z-p.z)<R&&sees(p.x,p.z,p.y+1.4,q.x,q.z,q.y+1.4,WBOX))this.caught(id,i,q.fl&4?'under a sheet':'')}
  else if(a.k==='spot'){const s=SPOTS[i];if(!s||!same(s.y,p.y)||boxDist(s.b,p.x,p.z)>R)return;const h=Object.keys(G.pl).find(k=>G.pl[k].spot===i);this.out.ev({t:'check',i,by:id,hit:h!==undefined?1:0});if(h!==undefined)this.caught(id,+h,{cupboard:'in the cupboard',bed:'in bed',coat:'in a coat'}[s.k]);else{if(G.dec.includes(i)){G.dec=G.dec.filter(k=>k!==i);this.push()}this.noise('puff',id,s.x,s.z,{y:s.y})}}
  else if(a.k==='cov'&&G.cov.includes(i)&&same(COVER[i].y,p.y)&&hyp(COVER[i].x-p.x,COVER[i].z-p.z)<R){G.cov=G.cov.filter(k=>k!==i);G.pulled.push(i);this.out.ev({t:'pull',i,by:id});this.noise('puff',id,COVER[i].x,COVER[i].z,{y:COVER[i].y});this.push()}}
 caught(by,id,how){const G=this.G,h=G.pl[id],q=this.pos[id];if(h.spot>=0){const s=SPOTS[h.spot];q.x=s.fx;q.z=s.fz;q.y=s.y}h.role='seek';h.spot=-1;q.fl=0;q.lvl=0;G.pl[by].c++;G.pl[by].sc++;this.cd[id]=now()+3.2;this.out.ev({t:'caught',id,by,how,x:q.x,z:q.z,y:q.y});if(this.bots[id])this.bots[id].turned();for(const b of Object.values(this.bots))b.forget(id);const left=this.who('hide').length;if(!left)this.finish('seek','Everyone was found with '+clock(G.t)+' to go.');this.push()}
 tick(dt){const G=this.G;if(G.ph==='hide'){G.t-=dt;if(G.t<=0){G.ph='dark';G.t=RULE.dark;G.lit=0;G.shut=0;this.out.ev({t:'cut'});this.push()}}
  else if(G.ph==='dark'){G.t-=dt;
   if(this.flOff>0){this.flOff-=dt;if(this.flOff<=0){G.lit=0;this.fl=27+Math.random()*6;this.pl0=false;this.out.ev({t:'off'});this.push()}}
   else{this.fl-=dt;if(this.fl<.9&&!this.pl0&&G.t>12){this.pl0=true;this.out.ev({t:'plink'});for(const b of Object.values(this.bots))b.plink()}if(this.fl<=0&&this.pl0){G.lit=1;this.flOff=RULE.flash;this.out.ev({t:'flash'});this.push()}}
   this.sparkT-=dt;const busy=[0,0,0];for(const i of this.who('hide')){const p=this.pos[i];if(!(p.fl&8)||G.pl[i].spot>=0)continue;const f=FUSES.findIndex((f,k)=>G.fuse[k]<1&&same(f.y,p.y)&&hyp(p.x-f.fx,p.z-f.fz)<1.35);if(f<0)continue;busy[f]=1;G.fuse[f]=Math.min(1,G.fuse[f]+dt/RULE.fix);this.dirtySoon=true;if(this.sparkT<=0){this.sparkT=1.25;this.noise('spark',i,FUSES[f].x,FUSES[f].z,{f,y:FUSES[f].y})}if(G.fuse[f]>=1){G.pl[i].f++;G.pl[i].sc++;G.t=Math.max(8,G.t-RULE.cut);this.noise('fixed',i,FUSES[f].x,FUSES[f].z,{f,y:FUSES[f].y});this.push()}}
   if((this.stT=(this.stT||0)-dt)<0){this.stT=.6;for(const i of this.who('hide')){const p=this.pos[i];if(p.fl&1&&p.sp>3)for(const b of Object.values(this.bots))b.hear({n:'step',by:i,x:p.x,z:p.z,y:p.y})}}
   if(G.t<=0){const h=this.who('hide').map(i=>G.pl[i].n);this.finish('hide',h.join(h.length===2?' and ':', ')+' lasted until the power came back.')}}
  for(const i in this.bots)this.bots[i].tick(dt)}
 toLobby(){const G=this.G;G.ph='lobby';G.lit=1;G.shut=0;for(const i in G.pl){G.pl[i].role='hide';G.pl[i].spot=-1}this.push()}
}
const SPAWN=k=>[[13.4,10.6,.5],[16.6,10.6,-.5],[13.6,11.9,2.4],[16.4,11.9,-2.4],[15,12.1,3.1]][k%5];
const clock=t=>{t=Math.max(0,Math.ceil(t));return(t/60|0)+':'+String(t%60).padStart(2,'0')};
