// The round itself. Only the host's browser runs this; everyone else is told the result.
// Times in seconds, distances in metres, speeds in metres a second.
const RULE={few:[1,2.6,1.75,1.3,1.1,1.1],slip:18,hide:10,repair:75,coop:.6,pals:6,close:1.2,forgive:.35,lead:.55,great:.025,miss:.08,sk:1.15,kickLoss:.05,decay:1/170,gate:10,live:150,cap:720,heal:10,unhook:1.6,pick:1.6,hook:1,stage:50,bleed:100,wiggle:16,vault:.9,brk:2,kick:1.5,hatch:1.5,stun:2.4,lit:2.5,reach:1.9,arc:.95,hitCd:1.5,missCd:.9,checkCd:1.1,burst:1.5,safe:5};   // few: faster repairs when there are only 1, 2 or 3 survivors; slip: a lone survivor can work himself off the hook
const SPEED={walk:2.3,run:4,crouch:1.15,crawl:.65,burst:5.6,kill:4.6,carry:3.7,back:3.2,recover:1.6};   // recover: the killer just after a swing
// computer players' names by look (o = 0..5: man, woman, man, woman, man, woman) and a second name if somebody already has the first
const NAMES=['Imran','Kavya','Arjun','Salma','Mani','Leela'],NAMES2=['Babu','Priya','Ravi','Meena','Gopal','Latha'];
const GOOD=['gen','gate','unhook','heal','hatch'],BAD=['break','kick','pick','hook','close'];   // things done by holding E, by side
const SPAWNS=[[12,4.3,0],[18,14.9,.6],[24.6,13.2,.4],[17.6,3.2,2.6],[20.9,8.2,2.2],[25.2,17.9,2.6],[3.4,8.6,3.6],[16.4,17.4,2.4]];
const clock=t=>{t=Math.max(0,Math.ceil(t));return(t/60|0)+':'+String(t%60).padStart(2,'0')};
const far3=(a,b)=>hyp(a.x-b.x,a.z-b.z,((a.y||0)-(b.y||0))*2);   // a floor apart counts as further away
const PLAY=p=>p.role==='hide'&&p.st!=='dead'&&p.st!=='out',UP=p=>p.role==='hide'&&(p.st==='ok'||p.st==='hurt');
class Host{
 constructor(out,opt={}){this.out=out;this.opt={lvl:1,...opt};this.pos={};this.bots={};this.T=0;this.clean();this.G={ph:'lobby',t:0,eg:-1,lit:1,shut:0,round:0,first:0,win:'',why:'',lvl:this.opt.lvl,need:3,done:0,gp:0,gen:[],gate:[{p:0,on:0},{p:0,on:0}],pal:PALS.map(()=>0),hatch:null,pl:{}};dyn(this.G)}
 clean(){this.hold={};this.cd={};this.sk={};this.skT={};this.safe={};this.wig={};this.stunT={};this.nT={};this.burstT={};this.litT=0;this.fixT=0;this.stepT=0;this.groan={}}
 fresh(role){return{role,st:'ok',spot:-1,hk:-1,hs:0,ht:0,w:0,by:-1,hl:0,ac:null,gs:0,rs:0,hn:0}}
 nextLook(id){const u=new Set(Object.values(this.G.pl).map(p=>p.o));return[0,1,2,3,4,5].find(i=>!u.has(i))??id%6}
 add(id,name,bot){const o=this.nextLook(id),mid=this.G.ph!=='lobby';this.G.pl[id]={n:name,o,bot:bot?1:0,sc:0,ks:0,...this.fresh(mid?'watch':'hide'),sp:[15,13.2,0,0]};this.pos[id]={x:15,z:13.2,y:0,yaw:0,pitch:0,sp:0,fl:0,lvl:0};if(bot)this.bots[id]=new Bot(this,id);this.push()}
 free(){for(let i=1;i<MAXP;i++)if(!this.G.pl[i])return i;return 0}
 bot(){const i=this.free();if(!i)return;const u=Object.values(this.G.pl).map(p=>String(p.n).toLowerCase()),o=this.nextLook(i),same=k=>k%2===o%2,L=[NAMES[o],NAMES2[o],...NAMES2.filter((n,k)=>same(k))];this.add(i,L.find(n=>!u.includes(n.toLowerCase()))||NAMES[o],true)}
 // Somebody left. In a running round a computer player takes the place, so nobody else's round is spoiled.
 drop(id){const G=this.G,p=G.pl[id];if(!p)return;const live=(G.ph==='dark'||G.ph==='hide');this.out.ev({t:'left',n:p.n});this.stop(id);
  if(live&&!p.bot&&p.role!=='watch'&&(p.role==='seek'||PLAY(p))){p.bot=1;p.sub=1;this.bots[id]=new Bot(this,id);this.push();return}
  if(p.role==='seek'){const c=this.load(id);if(c>=0)this.loose(c,'stun')}
  delete G.pl[id];delete this.pos[id];delete this.bots[id];if(live&&p.role==='seek')this.finish('hide','The Lineman is gone.');else if(live)this.checkEnd();this.push()}
 ids(){return Object.keys(this.G.pl).map(Number)}
 who(r){return this.ids().filter(i=>this.G.pl[i].role===r)}
 // who the killer is carrying (-1: nobody)
 load(k){for(const i in this.G.pl){const p=this.G.pl[i];if(p.st==='carry'&&p.by===+k)return+i}return-1}
 push(){this.dirty=true}
 noise(n,id,x,y,z,o){const e={t:'noise',n,by:id,x,y,z,...o};this.out.ev(e);this.tell(e)}
 tell(e){for(const i in this.bots)this.bots[i].hear(e)}
 start(seeker){const G=this.G;for(const i of this.ids())if(G.pl[i].sub&&this.ids().length>2){delete G.pl[i];delete this.pos[i];delete this.bots[i]}const ids=this.ids();if(ids.length<2)return;
  let s=seeker!==undefined&&seeker>=0&&G.pl[seeker]?seeker:null;if(s===null){const m=Math.min(...ids.map(i=>G.pl[i].ks));s=pick(ids.filter(i=>G.pl[i].ks===m))}
  this.clean();for(const i of ids)Object.assign(G.pl[i],this.fresh(i===s?'seek':'hide'));G.pl[s].ks++;const n=ids.length-1;
  const roof=shuffle(GENS.filter(g=>g.y>0)).slice(0,Math.random()<.5?1:2),low=shuffle(GENS.filter(g=>!g.y)).slice(0,5-roof.length);
  Object.assign(G,{ph:'hide',t:RULE.hide,eg:-1,lit:1,shut:1,round:G.round+1,first:s,win:'',why:'',need:n<=2?2:n>=5?4:3,done:0,gp:0,gen:[...low,...roof].map(g=>({i:g.i,p:0,on:0,k:0})),gate:GATES.map(()=>({p:0,on:0})),pal:this.lay9(),hatch:null});dyn(G);this.many=n>1;this.size=n;
  const S=shuffle(SPAWNS.filter(a=>!G.gen.some(g=>!GENS[g.i].y&&boxDist(GENS[g.i].b,a[0],a[1])<.6)));let k=0;
  for(const i of ids){const q=i===s?[METER.x,METER.z,-Math.PI/2,0]:[...S[k++%S.length],0];Object.assign(this.pos[i],{x:q[0],z:q[1],y:0,yaw:q[2],pitch:0,sp:0,fl:0,lvl:0});G.pl[i].sp=q}
  for(const i in this.bots)this.bots[i].reset();this.out.ev({t:'round'});this.push()}
 // six of the nine pallets are there each round, at least one of them on the roof; the others count as already broken (2)
 lay9(){const up=pick(PALS.filter(p=>p.y>0)).i,L=[up,...shuffle(PALS.map(p=>p.i).filter(i=>i!==up)).slice(0,RULE.pals-1)];return PALS.map(p=>L.includes(p.i)?0:2)}
 finish(win,why){const G=this.G;if(G.ph!=='dark'&&G.ph!=='hide')return;G.ph='end';G.t=0;G.eg=-1;G.lit=win==='hide'?1:0;G.win=win;G.why=why;for(const i in G.pl){const p=G.pl[i];p.ac=null;p.spot=-1}this.clean();this.out.ev({t:'over',win});this.push()}
 checkEnd(){const G=this.G;if(G.ph!=='dark'&&G.ph!=='hide')return;const h=this.who('hide').map(i=>G.pl[i]);if(h.some(PLAY))return;const o=h.filter(p=>p.st==='out').length,d=h.length-o;
  this.finish(o>d?'hide':d>o||!h.length?'seek':'draw',!h.length?'Nobody is left in the building.':!o?'Nobody got out.':!d?(o===1?'The last one got out.':'Everybody got out.'):o+' got out, '+d+' did not.')}
 toLobby(){const G=this.G;for(const i of this.ids())if(G.pl[i].bot){delete G.pl[i];delete this.pos[i];delete this.bots[i]}this.clean();Object.assign(G,{ph:'lobby',t:0,eg:-1,lit:1,shut:0,gp:0,done:0,gen:[],gate:GATES.map(()=>({p:0,on:0})),pal:PALS.map(()=>0),hatch:null});for(const i in G.pl)Object.assign(G.pl[i],this.fresh('hide'));dyn(G);this.push()}
 // --- things people do
 act(id,a){const G=this.G,P=G.pl[id],p=this.pos[id];if(!P||!p||!a||typeof a!=='object'||G.ph!=='hide'&&G.ph!=='dark'||P.role==='watch')return;const i=a.i|0,K=P.role==='seek';if(K&&(G.ph!=='dark'||this.stunT[id]>0)&&a.a!=='let')return;
  switch(a.a){
  case'let':this.stop(id);break;
  case'hold':if(this.can(id,a.k,i)){const h=this.hold[id];if(h&&h.k===a.k&&h.i===i)return;this.stop(id);this.hold[id]={k:a.k,i,p:0};this.skT[id]=(a.k==='gen'&&!p.sk1?6.5:3)+Math.random()*(p.sk1?4:2.5);if(a.k==='gen'){p.sk1=1;const g=this.gen(i);if(g.k){g.k=0}}P.ac={k:a.k,i,p:0};this.push()}break;
  case'skill':this.answer(id,clamp(a.ok|0,0,2));break;
  case'spot':if(K)return;if(i<0){this.leave(id);return}{const s=SPOTS[i];if(!s||!UP(P)||P.spot>=0||!same(s.y,p.y)||boxDist(s.b,p.x,p.z)>1.7||this.inSpot(i)>=0)return;this.stop(id);P.spot=i;p.fl=0;this.out.ev({t:'enter',i,by:id});this.noise('creak',id,s.x,s.y,s.z,{q:1});for(const b in this.bots)this.bots[b].sawEnter(id,i);this.push()}break;
  case'drop':{const l=PALS[i];if(K||!l||G.pal[i]||!UP(P)||P.spot>=0||!same(l.y,p.y)||boxDist(l.b,p.x,p.z)>1.7)return;this.stop(id);G.pal[i]=1;dyn(G);this.out.ev({t:'drop',i,by:id});this.noise('thud',id,l.x,l.y,l.z);
   for(const k of this.who('seek')){const q=this.pos[k];if(same(l.y,q.y)&&boxDist(l.b,q.x,q.z)<.85)this.stun(k,'stun')}this.push()}break;
  case'vault':{const l=PALS[i];if(K||!l||G.pal[i]!==1||!UP(P)||P.spot>=0||!same(l.y,p.y)||boxDist(l.b,p.x,p.z)>1.6)return;this.stop(id);this.noise('vault',id,l.x,l.y,l.z)}break;
  case'wiggle':if(P.st==='hook'&&!this.many){const l=this.wig[id]??this.T-.2,d=this.T-l;if(d<.07)return;this.wig[id]=this.T;P.w+=Math.min(d,.4)/RULE.slip;this.dirtySoon=true;if(P.w>=1){P.w=0;this.fin(id,'unhook',id)}return}if(P.st==='carry'){const l=this.wig[id]??this.T-.2,d=this.T-l;if(d<.07)return;this.wig[id]=this.T;P.w+=Math.min(d,.4)/RULE.wiggle;this.dirtySoon=true;if(P.w>=1){const k=P.by;this.loose(id,'wiggle');this.stun(k,'wiggle')}}break;
  case'hit':if(K)this.swing(id,a.s,a.p);break;
  case'check':if(K)this.check(id,i);break;
  case'put':if(K){const c=this.load(id);if(c>=0){this.lay(c);this.push()}}break;
  case'noise':if((this.nT[id]||0)>this.T||!['thud','creak'].includes(a.n))return;this.nT[id]=this.T+.5;this.noise(a.n,id,p.x,p.y,p.z)}}
 gen(i){return this.G.gen.find(g=>g.i===i)}
 inSpot(i){for(const k in this.G.pl)if(this.G.pl[k].spot===i)return+k;return-1}
 // may this player do (or go on doing) this now
 can(id,k,i){const G=this.G,P=G.pl[id],p=this.pos[id],K=P.role==='seek';if(G.ph!=='dark'&&!(G.ph==='hide'&&k==='gen'&&!K))return false;
  if(K){if(!BAD.includes(k))return false;const c=this.load(id);if(k==='hook'){const h=HOOKS[i];return c>=0&&!!h&&same(h.y,p.y)&&Math.min(hyp(h.x-p.x,h.z-p.z),hyp(h.fx-p.x,h.fz-p.z))<1.7&&!this.onHook(i)}if(c>=0)return false;
   if(k==='close'){const h=G.hatch&&G.hatch.on&&HATCHES[G.hatch.i];return!!h&&same(h.y,p.y)&&hyp(h.x-p.x,h.z-p.z)<1.8}
   if(k==='break'){const l=PALS[i];return!!l&&G.pal[i]===1&&same(l.y,p.y)&&boxDist(l.b,p.x,p.z)<1.5}
   if(k==='kick'){const g=this.gen(i);return!!g&&!g.on&&!g.k&&!G.gp&&g.p>0&&same(GENS[i].y,p.y)&&boxDist(GENS[i].b,p.x,p.z)<1.4}
   const q=G.pl[i];return!!q&&q.st==='down'&&same(this.pos[i].y,p.y)&&hyp(this.pos[i].x-p.x,this.pos[i].z-p.z)<2}
  if(!GOOD.includes(k)||!UP(P)||P.spot>=0)return false;
  if(k==='gen'){const g=this.gen(i);return!!g&&!g.on&&!G.gp&&same(GENS[i].y,p.y)&&boxDist(GENS[i].b,p.x,p.z)<1.2}
  if(k==='gate'){const g=GATES[i];return!!g&&!!G.gp&&!G.gate[i].on&&same(0,p.y)&&hyp(g.fx-p.x,g.fz-p.z)<1.4}
  if(k==='hatch'){const h=G.hatch&&G.hatch.on&&HATCHES[G.hatch.i];return!!h&&same(h.y,p.y)&&hyp(h.x-p.x,h.z-p.z)<1.5}
  const q=G.pl[i],o=this.pos[i];if(!q||i===id||q.role!=='hide'||!same(o.y,p.y))return false;const d=hyp(o.x-p.x,o.z-p.z);
  if(k==='unhook')return q.st==='hook'&&Math.min(d,hyp(HOOKS[q.hk].fx-p.x,HOOKS[q.hk].fz-p.z))<1.8;
  return(q.st==='hurt'||q.st==='down')&&q.spot<0&&d<1.9&&!(this.hold[i]&&this.hold[i].k==='heal')}
 onHook(i){for(const k in this.G.pl){const p=this.G.pl[k];if(p.st==='hook'&&p.hk===i)return true}return false}
 stop(id){const P=this.G.pl[id];if(this.hold[id]){const h=this.hold[id];delete this.hold[id];if(this.sk[id]&&h.k==='gen'){delete this.sk[id];this.bang(id,h.i)}delete this.sk[id];if(P)P.ac=null;this.push()}else if(P&&P.ac){P.ac=null;this.push()}}
 leave(id){const P=this.G.pl[id];if(P.spot<0)return;const s=SPOTS[P.spot],p=this.pos[id];this.out.ev({t:'leave',i:P.spot,by:id});P.spot=-1;[p.x,p.z]=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));p.y=s.y;this.push()}
 // --- generators
 bang(id,i){const g=this.gen(i);if(!g||g.on)return;g.p=Math.max(0,g.p-RULE.miss);const s=GENS[i];this.noise('bang',id,s.x,s.y,s.z,{i});this.push()}
 answer(id,ok){const s=this.sk[id],h=this.hold[id];if(!s||!h||h.k!=='gen')return;delete this.sk[id];const g=this.gen(h.i);if(!g||g.on)return;if(!ok)this.bang(id,h.i);else if(ok===2){g.p=Math.min(.999,g.p+RULE.great);this.dirtySoon=true}}
 surge(){this.G.lit=1;this.litT=RULE.lit;this.out.ev({t:'lit',on:1})}
 power(){const G=this.G;if(G.gp)return;G.gp=1;G.eg=RULE.live;for(const i in this.hold)if(this.hold[i].k==='gen')this.quit(i);this.out.ev({t:'power'});this.tell({t:'noise',n:'power',by:-1,x:15,y:0,z:11});this.push()}
 quit(id){delete this.sk[id];this.stop(id)}   // stop without a bang
 // --- the killer
 // seen: the moment the killer's own screen was showing. A friend far away sees everybody slightly late, so the hit is judged on what he saw (this.then), at most 0.4 seconds back
 swing(id,seen,from){if((this.cd[id]||0)>this.T||this.load(id)>=0)return;this.stop(id);const G=this.G,p={...this.pos[id]};this.out.ev({t:'swing',by:id});let b=-1,best=9;
  // where he says he stood, if that is close to where he was last seen
  if(Array.isArray(from)&&from.length===3&&from.every(Number.isFinite)&&hyp(from[0]-p.x,from[1]-p.z)<1.2){p.x=from[0];p.z=from[1];p.yaw=from[2]}
 
  for(const i of this.who('hide')){const h=G.pl[i],old=this.then&&Number.isFinite(seen)&&this.then(i,seen),q=old||this.pos[i],bd=RULE.reach+.1+(!old&&id&&!G.pl[id].bot?RULE.forgive:0);if(!UP(h)||h.spot>=0||(this.safe[i]||0)>this.T||!same(q.y,p.y))continue;const d=hyp(q.x-p.x,q.z-p.z);if(d>bd||d>best||d>.7&&Math.abs(wrap(Math.atan2(-(q.x-p.x),-(q.z-p.z))-p.yaw))>RULE.arc||!sees(p.x,p.z,p.y+1.35,q.x,q.z,q.y+1.35,WBOX))continue;b=i;best=d}
  this.cd[id]=this.T+(b>=0?RULE.hitCd:RULE.missCd);if(b<0)return;const h=G.pl[b];this.quit(b);h.hl=0;G.pl[id].hn++;h.hn++;if(h.st==='ok'){h.st='hurt';this.burstT[b]=this.T+RULE.burst;this.safe[b]=this.T+.9;this.groan[b]=2;this.out.ev({t:'hit',id:b,by:id,st:'hurt'})}
  else{h.st='down';h.ht=RULE.bleed;this.out.ev({t:'hit',id:b,by:id,st:'down'});this.out.ev({t:'down',id:b})}if(this.bots[b])this.bots[b].hurt();this.push()}
 check(id,i){const s=SPOTS[i],p=this.pos[id];if(!s||(this.cd[id]||0)>this.T||this.load(id)>=0||!same(s.y,p.y)||boxDist(s.b,p.x,p.z)>1.9)return;this.stop(id);this.cd[id]=this.T+RULE.checkCd;const h=this.inSpot(i);this.out.ev({t:'check',i,by:id,hit:h>=0?1:0});this.noise('creak',id,s.x,s.y,s.z,{q:1});if(h>=0){this.leave(h);this.take(id,h)}}
 take(id,i){const h=this.G.pl[i];this.quit(i);h.st='carry';h.by=id;h.w=0;h.hl=0;delete this.wig[i];this.out.ev({t:'pick',id:i,by:id});this.push()}
 lay(i){const h=this.G.pl[i],p=this.pos[i];h.st='down';h.by=-1;h.w=0;h.ht=h.ht>5?h.ht:RULE.bleed;[p.x,p.z]=nodeAt(nearFree(p.x,p.z,layer(p.x,p.z,p.y)))}
 loose(i,how){const h=this.G.pl[i],k=this.pos[h.by]||this.pos[i],p=this.pos[i];this.stop(h.by);h.st='hurt';h.by=-1;h.w=0;const r=.8,x=k.x+Math.cos(k.yaw)*r,z=k.z-Math.sin(k.yaw)*r;[p.x,p.z]=nodeAt(nearFree(x,z,layer(k.x,k.z,k.y)));p.y=ground(p.x,p.z,k.y);this.safe[i]=this.T+1.5;this.burstT[i]=this.T+RULE.burst;p.lock=0;this.out.ev({t:'free',id:i,how,x:p.x,y:p.y,z:p.z});this.push()}
 stun(k,why){const c=this.load(k);if(c>=0)this.loose(c,'stun');this.stop(k);this.stunT[k]=RULE.stun;this.cd[k]=this.T+RULE.stun;this.out.ev({t:'stun',id:k,why});if(this.bots[k])this.bots[k].stunned()}
 hang(id,i){const G=this.G,c=this.load(id);if(c<0)return;const h=G.pl[c];h.st='hook';h.hk=i;h.by=-1;h.w=0;h.hs++;h.ht=RULE.stage;G.pl[id].sc+=2;G.pl[id].gs++;this.place(c);this.out.ev({t:'hook',id:c,i});if(h.hs>=3)this.die(c);this.push()}
 die(i){const G=this.G,h=G.pl[i];if(!PLAY(h))return;this.quit(i);h.st='dead';h.hk=-1;h.spot=-1;h.by=-1;h.ac=null;if(G.pl[G.first])G.pl[G.first].sc+=3;this.out.ev({t:'dead',id:i});this.push()}
 exit(i,how){const h=this.G.pl[i];this.quit(i);h.st='out';h.sc+=4;h.spot=-1;this.out.ev({t:'out',id:i,how});this.push()}
 place(i){const P=this.G.pl[i],p=this.pos[i];if(P.st==='carry'){const k=this.pos[P.by];if(!k){this.lay(i);return}p.x=k.x;p.z=k.z;p.y=k.y;p.yaw=k.yaw;p.sp=0;p.fl=0}else if(P.st==='hook'){const h=HOOKS[P.hk];p.x=h.x;p.z=h.z;p.y=h.y;p.yaw=h.r*Math.PI/2+Math.PI;p.sp=0;p.fl=0}else if(P.spot>=0){const s=SPOTS[P.spot];p.x=s.px;p.z=s.pz;p.y=s.y;p.sp=0;p.fl=0}}
 // --- a hold that reached its end
 fin(id,k,i){const G=this.G,P=G.pl[id];if(k==='unhook'){const h=G.pl[i],o=this.pos[i],s=HOOKS[h.hk];h.st='hurt';h.hk=-1;h.hl=0;if(id!==i){P.rs++;P.sc+=2}h.w=0;[o.x,o.z]=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));o.y=s.y;this.safe[i]=this.T+RULE.safe;this.safe[id]=Math.max(this.safe[id]||0,this.T+1);this.burstT[i]=this.T+RULE.burst;o.lock=0;this.out.ev({t:'unhook',id:i,by:id,x:o.x,y:o.y,z:o.z});this.noise('groan',i,o.x,o.y,o.z,{loud:1})}
  else if(k==='heal'){const h=G.pl[i];h.st=h.st==='down'?'hurt':'ok';h.hl=0;h.ht=0;P.sc++;this.out.ev({t:'heal',id:i,by:id})}
  else if(k==='hatch')this.exit(id,'hatch');
  else if(k==='pick')this.take(id,i);
  else if(k==='close'){G.hatch.on=0;this.out.ev({t:'hatchshut',i:G.hatch.i,by:id});this.power()}
  else if(k==='hook')this.hang(id,i);
  else if(k==='break'){G.pal[i]=2;dyn(G);const l=PALS[i];this.out.ev({t:'break',i});this.noise('thud',id,l.x,l.y,l.z)}
  else if(k==='kick'){const g=this.gen(i);g.p=Math.max(0,g.p-RULE.kickLoss);g.k=g.p>0?1:0;this.out.ev({t:'kick',i});this.noise('thud',id,GENS[i].x,GENS[i].y,GENS[i].z)}this.push()}
 tick(dt){const G=this.G;if(!(dt>0))return;this.T+=dt;
  if(G.ph==='hide'){G.t-=dt;if(G.t<=0){G.ph='dark';G.t=0;G.lit=0;G.shut=0;this.out.ev({t:'cut'});this.push()}}else if(G.ph==='dark')G.t+=dt;
  if(G.ph==='hide'||G.ph==='dark'){if(!this.who('seek').length)this.finish('hide','The Lineman is gone.');else{this.world(dt);this.holds(dt);this.people(dt);this.checkEnd()}}
  for(const i in this.bots)this.bots[i].tick(dt);if(G.ph==='hide'||G.ph==='dark')for(const i of this.who('hide'))this.place(i)}
 world(dt){const G=this.G;if(this.litT>0){this.litT-=dt;if(this.litT<=0){G.lit=0;this.out.ev({t:'lit',on:0});this.push()}}
  for(const k in this.stunT)if(this.stunT[k]>0)this.stunT[k]-=dt;
  for(const g of G.gen)if(g.k&&!g.on){g.p-=dt*RULE.decay;this.dirtySoon=true;if(g.p<=0)g.p=g.k=0}
  if(G.ph==='dark'&&!G.gp&&G.t>RULE.cap)this.power();
  if(G.eg>=0){G.eg=Math.max(0,G.eg-dt);if(G.eg<=0){for(const i of this.who('hide'))this.die(i);return}}
  // the last one alive gets a way out through a drain hatch
  if(!G.hatch&&G.ph==='dark'){const L=this.who('hide').filter(i=>PLAY(G.pl[i]));if(L.length===1&&(this.many||G.gp)){const p=this.pos[L[0]],H=HATCHES.map(h=>[far3(h,p)+Math.random()*6,h.i]).sort((a,b)=>a[0]-b[0]);G.hatch={i:H[1][1],on:1};this.out.ev({t:'hatch',i:G.hatch.i});this.push()}}}
 holds(dt){const G=this.G,on={},ids=Object.keys(this.hold);for(const id of ids){const h=this.hold[id];if(!h)continue;if(!this.can(+id,h.k,h.i)){h.k==='gen'&&G.gp?this.quit(id):this.stop(id);continue}if(h.k==='gen')(on[h.i]=on[h.i]||[]).push(+id)}
  this.fixT-=dt;const fix=this.fixT<=0;if(fix)this.fixT=1.6;
  for(const i in on){const g=this.gen(+i),L=on[i].filter(id=>this.hold[id]&&this.hold[id].k==='gen');if(!L.length||G.gp)continue;g.k=0;g.p+=dt*(1+RULE.coop*(L.length-1))*(RULE.few[this.size]||1)/RULE.repair;this.dirtySoon=true;if(fix)this.noise('fix',L[0],GENS[i].x,GENS[i].y,GENS[i].z,{i:+i,p:g.p});
   if(g.p>=1){g.p=1;g.on=1;G.done++;for(const id of L){G.pl[id].gs++;G.pl[id].sc++;this.quit(id)}this.out.ev({t:'gen',i:+i});this.surge();this.tell({t:'noise',n:'gen',by:L[0],x:GENS[i].x,y:GENS[i].y,z:GENS[i].z,i:+i});if(G.done>=G.need)this.power();this.push();continue}
   for(const id of L){G.pl[id].ac.p=g.p;const s=this.sk[id];if(s){s.t-=dt;if(s.t<=0){delete this.sk[id];this.bang(id,+i)}continue}this.skT[id]-=dt;if(this.skT[id]<=0){this.skT[id]=7+Math.random()*8;const e={t:'skill',id,at:.35+Math.random()*.45,w:.15,great:.045};this.sk[id]={t:RULE.lead+RULE.sk+1.1};this.out.ev(e);if(this.bots[id])this.bots[id].skill(e)}}}
  for(const id of ids){const h=this.hold[id],P=G.pl[id];if(!h||h.k==='gen'||!P)continue;if(!this.can(+id,h.k,h.i)){this.stop(id);continue}this.dirtySoon=true;
   if(h.k==='gate'){const g=G.gate[h.i];const first=ids.find(j=>this.hold[j]&&this.hold[j].k==='gate'&&this.hold[j].i===h.i);if(first===id)g.p=Math.min(1,g.p+dt/RULE.gate);P.ac.p=g.p;if(fix)this.noise('creak',+id,GATES[h.i].x,0,GATES[h.i].z,{g:h.i});if(g.p>=1){g.on=1;P.sc++;dyn(G);this.quit(id);this.out.ev({t:'gate',i:h.i});this.tell({t:'noise',n:'gate',by:+id,x:GATES[h.i].x,y:0,z:GATES[h.i].z,i:h.i});this.push()}continue}
   if(h.k==='heal'){const q=G.pl[h.i];q.hl=Math.min(1,q.hl+dt/RULE.heal);P.ac.p=q.hl;if(q.hl>=1){this.quit(id);this.fin(+id,'heal',h.i)}continue}
   h.p+=dt/{unhook:RULE.unhook,hatch:RULE.hatch,pick:RULE.pick,hook:RULE.hook,break:RULE.brk,kick:RULE.kick,close:RULE.close}[h.k];P.ac.p=Math.min(1,h.p);if(h.p>=1){this.quit(id);this.fin(+id,h.k,h.i)}}}
 people(dt){const G=this.G,H=this.who('hide'),standing=H.some(i=>UP(G.pl[i])),carried=H.some(i=>G.pl[i].st==='carry');this.stepT-=dt;const st=this.stepT<=0;if(st)this.stepT=.6;
  for(const i of H){const P=G.pl[i],p=this.pos[i];this.place(i);
   if(P.st==='hook'){P.ht-=dt*(standing||carried||!this.many?1:6);this.dirtySoon=true;if(P.ht<=0){if(P.hs<2){P.hs=2;P.ht=RULE.stage;this.out.ev({t:'stage',id:i});this.push()}else this.die(i)}}
   else if(P.st==='down'){if(!Object.values(this.hold).some(h=>h.k==='heal'&&h.i===i||h.k==='pick'&&h.i===i))P.ht-=dt*(standing?1:2);this.dirtySoon=true;if(P.ht<=0)this.die(i)}
   if(PLAY(P)&&P.st!=='carry'&&P.st!=='hook'&&P.spot<0&&G.gp&&p.y<1)for(const g of GATES)if(G.gate[g.i].on&&p.x>g.ex.x0-.2&&p.x<g.ex.x1+.2&&p.z>g.ex.z0&&p.z<g.ex.z1){this.exit(i,'gate');break}
   if((P.st==='hurt'||P.st==='down')&&PLAY(P)){this.groan[i]=(this.groan[i]??4)-dt;if(this.groan[i]<=0){this.groan[i]=5+Math.random()*4;this.noise('groan',i,p.x,p.y,p.z,P.spot>=0?{q:1}:{})}}
   if(st&&UP(P)&&P.spot<0&&(p.fl&1)&&p.sp>3)this.tell({t:'noise',n:'step',by:i,x:p.x,y:p.y,z:p.z})}}
}
