// Screens, controls, cameras and the main loop. Wrapped so nothing here clashes with the other files.
(()=>{
const store={get:(k,d)=>{try{return localStorage['pc3_'+k]??d}catch(e){return d}},set:(k,v)=>{try{localStorage['pc3_'+k]=v}catch(e){}}};
const CALM=matchMedia('(prefers-reduced-motion: reduce)').matches;   // the computer itself is set to reduce motion
const opt={role:store.get('role','hide'),lvl:store.get('lvl','1'),q:store.get('q','1'),fill:store.get('fill','1'),br:+store.get('br',100),sen:+store.get('sen',100),shk:+store.get('shk',CALM?30:100),mot:+store.get('mot',CALM?20:100),fov:+store.get('fov',0)};
window.opt=opt;   // world.js looks at opt.q
const V=THREE.Vector3,A=new Sound;
let R,pipe,scene,cam,arms,world,G=null,host=null,mode='menu',myId=0,folk={},snaps={},solo=false,busy=false,ready=false;
const keys={},me={x:15,z:11,y:0,vx:0,vz:0,vy:0,yaw:0,pitch:0,face:0,sp:0,spot:-1,sneak:false,run:false,stun:0,rec:0,slow:0,burst:0,ey:1.5,bob:0,st:'ok',cd:0,swing:0};
const P={};                       // where everybody else is this frame
const my=()=>G&&G.pl[myId]||null,role=()=>my()?my().role:'watch',stOf=()=>my()?my().st:'dead',alive=()=>['ok','hurt','down','carry','hook'].includes(stOf());
const playing=()=>mode==='play'&&G&&(G.ph==='hide'||G.ph==='dark'),killerId=()=>{for(const i in G.pl)if(G.pl[i].role==='seek')return+i;return-1};
const lone=()=>Object.values(G.pl).filter(p=>p.role==='hide').length===1,wrig=()=>stOf()==='carry'||stOf()==='hook'&&lone();
const watching=()=>role()==='watch'||role()==='hide'&&!alive();
let lit=0,litT=-9,tube=0,adapt=0,shakeCam=0,aim=null,pal=null,hold=null,skill=null,lastRound=0,wantLock=false,noLock=false,watchId=-1,hitFx=0,hurtFx=0,chase=0,near=99,cutT=0;
const snd=(n,o)=>{try{if(A.ready)return A.play(n,o)}catch(e){if(TEST)console.warn('sound '+n+' '+e.message)}},loop=(n,g,t)=>{try{const l=A.L&&A.L[n];if(l)l.to(g,t)}catch(e){}};
const sees2=(a,b,h=1.3)=>sees(a.x,a.z,a.y+h,b.x,b.z,b.y+h);
const roomAt=(x,z,y=0)=>{if(z<-.1||z>D+.1)return'Outside';if(y>2){const r=ROOMS2.find(r=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1);return r?r.n:'Terrace'}if(inCourt(x,z))return'Courtyard';const r=ROOMS.find(r=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1);return r?r.n:'Corridor'};

// ---------- network glue
const net=new Net({want:n=>{if(!host)return 0;net._back=0;
  // somebody who dropped out of this round gets his own place back from the computer
  const L=host.G,mine=n&&(L.ph==='hide'||L.ph==='dark')&&Object.keys(L.pl).map(Number).find(i=>L.pl[i].sub&&L.pl[i].n===n);if(mine){net._back=1;return mine}
  const i=host.free()||(()=>{if(host.G.ph!=='lobby'&&host.G.ph!=='end')return 0;const b=Object.keys(host.G.pl).map(Number).find(i=>host.G.pl[i].bot);if(b)host.drop(b);return b||0})();if(i)net._n=n||'Guest '+i;return i},
 joined:id=>{if(net._back){const p=host.G.pl[id];host.quit(id);delete host.bots[id];p.bot=p.sub=0;host.pos[id].lock=now()+1}else host.add(id,net._n,false);flush();snd('click')},move:(id,d)=>{if(!host||!host.pos[id]||!Array.isArray(d)||d.length!==8||!d.every(Number.isFinite))return;put(id,d)},
 act:(id,a)=>host&&a&&typeof a==='object'&&host.act(id,a),left:id=>{if(host){host.drop(id);flush()}},msg:m=>{if(m.k==='G')setState(m.g);else if(m.k==='e')onEv(m.e);else if(m.k==='M')moves(m)},ok:i=>{myId=i},end:m=>{toMenu();err(m)}});
// the host only takes a player's own movement while that player is free to move
function put(id,d){const p=host.pos[id],s=host.G.pl[id];if(!p||!s||s.role==='watch'||['carry','hook','dead','out'].includes(s.st)&&s.role==='hide'){p.lock=now()+.45;return}if((p.lock||0)>now())return;p.x=clamp(d[0],0,W);p.z=clamp(d[1],-3.2,D+3.2);p.yaw=wrap(d[2]);p.pitch=clamp(d[3],-1.5,1.5);p.sp=clamp(d[4],0,7);p.fl=d[5]|0;p.lvl=clamp(d[6],0,1);p.y=clamp(d[7],0,FH+1)}
const makeHost=()=>{past=[];const h=new Host({ev:e=>{if(host&&(e.t==='free'||e.t==='unhook'||e.t==='round'))for(const i in host.pos)if(e.t==='round'||+i===e.id)host.pos[i].lock=now()+(e.t==='round'?.5:.25);net.isHost&&net.all({k:'e',e});onEv(e)}},{lvl:+opt.lvl});h.then=back;return h};
function flush(){if(!host)return;host.dirty=host.dirtySoon=false;host.sentT=now();const g=JSON.parse(JSON.stringify(host.G));if(net.isHost)net.all({k:'G',g});setState(g)}
const act=a=>host?host.act(0,a):net.tx(net.up,{k:'a',a});
const doing=()=>!!(my()&&my().ac);
const flags=()=>(me.run?1:0)|(me.sneak?2:0)|(doing()?8:0)|(me.vault?16:0)|(me.stun>0||me.rec>0?32:0);
const r3=v=>Math.round(v*1000)/1000,frozen=()=>solo&&(making||!TEST&&playing()&&!free()||!$('#pause').hidden||document.hidden);
let lastT=now();
// where somebody was a moment ago, for judging a hit by what a far-away killer saw
let past=[];const back=(i,s)=>{const L=past.length;if(!L)return null;s=Math.max(s,past[L-1].t-400);let k=L-1;while(k>0&&past[k].t>s)k--;const a=past[k].l.find(r=>r[0]===+i),b=(past[k+1]||past[k]).l.find(r=>r[0]===+i);if(!a||!b)return null;const g=(past[k+1]||past[k]).t-past[k].t,u=g>0?clamp((s-past[k].t)/g,0,1):0;return{x:lerp(a[1],b[1],u),z:lerp(a[2],b[2],u),y:lerp(a[8],b[8],u)}};
// a steady clock in a worker: it keeps running when the host looks at another tab
function tick(){const t=now(),dt=Math.min(.25,t-lastT);lastT=t;if(!ready||mode==='menu'&&!host&&!net.live)return;if(host&&frozen())return;
 const s=role()==='seek',mine=[r3(me.x),r3(me.z),r3(s?me.yaw:me.face),r3(me.pitch),r3(me.sp),flags(),s?(me.stun>0?.35:1):0,r3(me.y)];
 if(host){if(G&&G.ph!=='lobby')put(0,mine);for(let n=dt;n>0;n-=.05)host.tick(Math.min(n,.05));if(host.dirty||(host.dirtySoon&&t-host.sentT>.15)||t-(host.sentT||0)>1)flush();
  const l=Object.entries(host.pos).map(([i,p])=>[+i,r3(p.x),r3(p.z),r3(p.yaw),r3(p.pitch),r3(p.sp),p.fl|0,r3(p.lvl),r3(p.y)]),m={k:'M',t:Math.round(t*1000),l};if(net.isHost){net.all(m,true);past.push(m);if(past.length>12)past.shift()}moves(m)}
 else if(net.up)net.quick(net.up,{k:'m',d:mine})}
// others are drawn a moment behind so they move smoothly
let off,jit=20;
function moves(m){if(!Array.isArray(m.l)||!isFinite(m.t))return;const n=performance.now()-m.t;if(off===undefined||Math.abs(n-off)>3000)off=n;const late=n-off;off=Math.min(n,off+.25);jit+=(clamp(late,0,150)*1.5-jit)*.05;for(const r of m.l){if(!Array.isArray(r)||r.length!==9||!r.every(Number.isFinite))continue;const B=snaps[r[0]]||(snaps[r[0]]=[]);if(B.length&&m.t<=B[B.length-1].t)continue;B.push({t:m.t,r});if(B.length>40)B.shift()}}
const behind=()=>host?60:clamp(65+jit,75,220);
function where(i){const B=snaps[i];if(!B||!B.length)return null;const t=performance.now()-off-behind();while(B.length>2&&B[1].t<=t)B.shift();const p=B[0].r,b=B[1]||B[0],q=b.r,far=hyp(p[1]-q[1],p[2]-q[2])>2.5,k=b===B[0]?0:far?1:clamp((t-B[0].t)/(b.t-B[0].t),0,1);return{x:lerp(p[1],q[1],k),z:lerp(p[2],q[2],k),yaw:p[3]+wrap(q[3]-p[3])*k,pitch:lerp(p[4],q[4],k),sp:lerp(p[5],q[5],k),fl:q[6],lvl:lerp(p[7],q[7],k),y:lerp(p[8],q[8],k)}}
const newest=i=>{const B=snaps[i];if(!B||!B.length)return null;const r=B[B.length-1].r;return{x:r[1],z:r[2],yaw:r[3],y:r[8]}};

// ---------- state from the host
function setState(g){const o=G;G=g;G.at=now();const m=G.pl[myId];dyn(G);
 if(G.lit!==lit){lit=G.lit;litT=now()}
 const occ={};for(const i in G.pl)if(G.pl[i].spot>=0)occ[G.pl[i].spot]=+i;
 world.set({gen:G.gen||[],gate:G.gate||[],pal:G.pal||[],hatch:G.hatch||null,shut:G.shut,occ,gp:G.gp,ph:G.ph});
 if(m&&G.round!==lastRound&&G.ph!=='lobby'&&(G.ph!=='end'||mode==='play')){lastRound=G.round;begin()}
 if(m&&m.role==='hide'){const st=m.st,was=me.st;
  if(st!==was){me.st=st;hold=null;if(st!=='ok'&&st!=='hurt')skill=null;
   // the host has moved us (carried, hung up, let go): take its position
   if(['carry','hook'].includes(was)&&!(me.rel>now()-1)){me.follow=now()+.4;me.vx=me.vz=0}}
  if(m.spot!==me.spot){if(m.spot>=0)enter(m.spot);else exitSpot()}}
 if(hold&&m){if(m.ac){hold.on=true;hold.p=m.ac.p}else if(hold.on||now()-hold.t>.7)hold=null}
 if(G.ph==='lobby'&&mode==='play')show('menu');if(mode==='menu')lobby();else squad();
 if(G.ph==='end'&&(!o||o.ph!=='end'))ended()}
function begin(){const s=G.pl[myId].sp||[15,12.8,0,0];Object.assign(me,{x:s[0],z:s[1],yaw:s[2],face:s[2],y:s[3]||0,vy:0,vx:0,vz:0,pitch:role()==='seek'?0:-.12,follow:0,spot:-1,sneak:false,run:false,stun:0,rec:0,slow:0,burst:0,st:my().st,left:0,vault:null,swing:0,arm:2.1,cd:0});
 snaps={};hold=skill=null;pings.length=0;hitFx=hurtFx=chase=0;adapt=.55;watchId=-1;if(G.ph==='dark'&&role()!=='watch')me.follow=now()+1;show('play');$('#end').hidden=$('#pause').hidden=true;sync();$('#log').textContent='';cutT=1;lock();
 {const n=+store.get('rounds',0),K=role()==='seek'?[['Click','Swing'],['E','Use'],['Esc','Menu']]:[['Shift','Run'],['C','Crouch'],['E','Use'],['Space','Dial, pallet'],['Esc','Menu']];$('#keys').innerHTML=K.map(([a,b])=>'<div><dt><kbd>'+esc(kl(a))+'</kbd></dt><dd>'+b+'</dd></div>').join('');$('#keys').hidden=n>=2||role()==='watch';store.set('rounds',n+1)}
 const k=role()==='seek';note(k?'You are the killer':role()==='watch'?'Round in progress':'You are a survivor',k?'Hit them, hook them, let nobody leave.':role()==='watch'?'You join in the next round.':'Repair the generators, open a gate, get out.',4.4)}
function enter(i){const s=SPOTS[i];me.spot=i;me.x=s.px;me.z=s.pz;me.y=s.y;me.vx=me.vz=me.vy=me.sp=0;me.face=me.yaw=s.r*Math.PI/2+Math.PI;me.pitch=0;cutT=.55;hold=null}
function exitSpot(){const s=SPOTS[me.spot];me.spot=-1;if(!s)return;const q=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));me.x=s.fx;me.z=s.fz;me.y=s.y;collide(me,.27);if(!sees(s.fx,s.fz,s.y+1.2,me.x,me.z,s.y+1.2,WBOX)){me.x=q[0];me.z=q[1]}}

// ---------- things that happen
const release=e=>{me.burst=RULE.burst;if(!isFinite(e.x)||!isFinite(e.z))return;Object.assign(me,{x:e.x,z:e.z,y:e.y||0,vx:0,vz:0,vy:0,follow:0,rel:now(),st:'hurt'});if(my())my().st='hurt'};
const pings=[],ping=(e,s=1)=>pings.push({x:e.x,z:e.z,y:e.y||0,s,l:2.1}),shake=v=>shakeCam=Math.max(shakeCam,v);
function onEv(e){if(!G||!e)return;const mine=e.by===myId,I=e.id===myId,k=role()==='seek',nm=i=>i===myId?'You':G.pl[i]?G.pl[i].n:'Someone',at=(o,r=14,v=1)=>o?{x:o.x,y:o.y||0,z:o.z,r,v}:{v};
 const who=i=>i===myId?{x:me.x,y:me.y,z:me.z}:where(i)||{x:0,y:0,z:0},T=e.t,vox=(n,i)=>{const p=G.pl[i];return n+(p?FOLK_F[p.o]?'_f':'_m':'')},scr=o=>snd(vox('scream',e.id),o);
 if(T==='noise'){const far=hyp(e.x-me.x,e.z-me.z,((e.y||0)-me.y)*2),n=e.n;
  if(n==='bang'){snd('bang',at(e,40));world.fxAt('spark',e.x,(e.y||0)+.8,e.z,26);if(k||far<14)ping(e,1.5);if(mine||far<4)shake(.6)}
  else if(n==='fix'){if(far<16)snd('repair',at(e,12,.8))}
  else if(n==='groan'){snd(vox('groan',e.by),at(e,k?13:7,mine?.35:.8))}
  else if(n==='thud'){snd('down',at(e,14,.6));world.fxAt('dust',e.x,(e.y||0)+.05,e.z,8);if(k&&!mine&&far<22)ping(e)}
  else if(n==='creak'){if(e.g>=0){snd('gatelever',at(e,26,.8));if(k&&far<26)ping(e,1.2)}else snd('cupboard',at(e,9,.5));if(k&&far<12&&!(e.g>=0)&&!mine)ping(e,.8)}
  else if(n==='vault'){if(!mine)snd('vault',at(e,14,.9));if(k&&!mine&&far<24)ping(e)}}
 else if(T==='round')snd('thunder',{v:.7});
 else if(T==='cut'){snd('blackout',{v:.9});if(k)note('The shutter is open','Find them.',2.4)}
 else if(T==='skill'){if(e.id===myId&&hold&&!skill){skill={at:e.at,w:e.w,g:e.great,t:now()+WARN,done:0};snd('skillping',{v:1})}}
 else if(T==='gen'){const g=GENS[e.i];snd('gendone',at(g,60));snd('surge',{v:.8,delay:.1});world.fxAt('spark',g.x,g.y+1,g.z,30);const d=(G.gen||[]).filter(q=>q.on||q.i===e.i).length,l=G.need-d;if(l>0)log(l===1?'Generator running. <b>1 more</b> to go.':'Generator running. <b>'+l+' more</b> to go.')}
 else if(T==='power'){snd('power',{v:1});note('The exit gates have power',k?'Guard them. Nobody leaves.':watching()?'':'Open one and get out.',4,k?'bad':'')}
 else if(T==='gate'){snd('gateopen',at(GATES[e.i],60));log('The <b>'+gateName(e.i)+'</b> is open.')}
 else if(T==='swing'){if(mine)return;snd('swing',at(who(e.by),9,.8));if(folk[e.by])folk[e.by].grab=true}
 else if(T==='hit'){const q=who(e.id);snd('hit',I?{v:1}:at(q,22));scr(at(q,34,.9));world.fxAt('blood',q.x,q.y+1.2,q.z,18);if(folk[e.by])folk[e.by].hitT=now();
  if(I){hitFx=1;shake(1);me.burst=RULE.burst;hold=skill=null;me.vault=null}if(mine){me.rec=1.5;me.landed=true;me.stop=.085;me.punch=1;shake(.35)}}
 else if(T==='down'){snd('down',at(who(e.id),20));if(I){note('You are down','Crawl to a friend. He is coming to pick you up.',3.4,'bad');shake(.8)}else log('<b>'+esc(nm(e.id))+'</b> is down.')}
 else if(T==='pick'){if(I&&P[e.by]){me.yaw=P[e.by].yaw;me.pitch=-.18}snd('pick',at(who(e.id),16));if(I)note('He has you','Tap A and D to break free.',2.6,'bad')}
 else if(T==='free'){scr(at(who(e.id),20,.5));if(I)release(e);log('<b>'+esc(nm(e.id))+'</b> broke free.')}
 else if(T==='hook'){const h=HOOKS[e.i];snd('hook',at(h,50));scr(at(h,60,1));world.fxAt('blood',h.x,h.y+1.6,h.z,16);if(I){hitFx=1;shake(1);me.yaw=h.r*Math.PI/2+.45;me.pitch=-.12}else log('<b>'+esc(nm(e.id))+'</b> is on a hook in the '+roomAt(h.x,h.z,h.y).toLowerCase()+'.')}
 else if(T==='stage'){if(I){note('You are fading','If nobody comes soon, you die here.',3,'bad');hitFx=.7}snd('struggle',at(who(e.id),24))}
 else if(T==='unhook'){snd('rescue',at(who(e.id),26));if(I)release(e);log('<b>'+esc(nm(e.by))+'</b> got <b>'+esc(nm(e.id)).replace('You','you')+'</b> off the hook.')}
 else if(T==='heal'){snd('heal',at(who(e.id),7,.7));if(I)log('You are patched up.')}
 else if(T==='dead'){scr(at(who(e.id),70,.9));if(I)note('You died','You can watch the others until the round ends.',3.6,'bad');else log('<b>'+esc(nm(e.id))+'</b> is dead.')}
 else if(T==='out'){snd('escape',I?{v:1}:{v:.5});if(I)note('You got out',e.how==='hatch'?'Down the hatch and gone.':'Through the gate and gone.',3.6);else log('<b>'+esc(nm(e.id))+'</b> escaped.')}
 else if(T==='drop'){const p=PALS[e.i];snd('pallet',at(p,30));world.shake('pal',e.i);world.fxAt('dust',p.x,p.y+.1,p.z,14);if(hyp(p.x-me.x,p.z-me.z)<4)shake(.3);if(k&&!mine)ping(p)}
 else if(T==='stun'){snd('stun',at(who(e.id),26));if(I){me.stun=2.4;me.vault=null;hold=null;shake(1)}else if(folk[e.id])folk[e.id].st=now()+2.4}
 else if(T==='break'){const p=PALS[e.i];snd('break',at(p,30));world.fxAt('splinter',p.x,p.y+.5,p.z,26);if(mine)shake(.5)}
 else if(T==='kick'){const g=GENS[e.i];snd('kick',at(g,26));world.shake('gen',e.i);world.fxAt('spark',g.x,g.y+.6,g.z,10);if(mine)shake(.4)}
 else if(T==='enter'||T==='leave'||T==='check'){const s=SPOTS[e.i];if(!s)return;snd(s.k==='cupboard'?'cupboard':'underbed',at({x:s.fx,y:s.y,z:s.fz},T==='check'?14:7,T==='check'?1:.6));world.shake('spot',e.i);if(T==='check'&&mine&&!e.hit)log('Empty.')}
 else if(T==='hatch'){const h=HATCHES[e.i];snd('hatch',at(h,40));if(k||!watching())note(k?'A hatch has opened':'You are the last one',k?'Find it before they do.':'A hatch is open somewhere. Find it and get out.',4)}
 else if(T==='hatchshut'){const h=HATCHES[e.i]||HATCHES[(G.hatch||{}).i];snd('hatch',h?at(h,40):{v:.6});if(h)world.fxAt('dust',h.x,h.y+.05,h.z,14);note('The hatch is shut',k?'They must use a gate now. Guard them.':watching()?'':'Open a gate and get out.',4,k?'':'bad')}
 else if(T==='over'){snd((e.win==='seek')===k&&e.win!=='draw'?'win':'lose',{v:.8,delay:.5})}
 else if(T==='left')log('<b>'+esc(e.n)+'</b> left.')}
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const gateName=i=>i?'store room gate':'parking gate';
const FATE={dead:'Killed',out:'Escaped'};
function ended(){const w=G.win,m=my(),k=m&&m.role==='seek',S=Object.values(G.pl).filter(p=>p.role==='hide'),o=S.filter(p=>p.st==='out').length;hold=skill=null;
 $('#eh').textContent=!m||m.role==='watch'?(w==='seek'?'The killer wins':w==='hide'?'Survivors win':'Nobody wins'):k?(o===0?'Nobody left':w==='seek'?'You win':w==='hide'?'They got away':'A draw'):m.st==='out'?'You got out':'You died';
 $('#ew').textContent=G.why||'';
 const T=$('#et');T.textContent='';for(const[i,p]of Object.entries(G.pl).filter(q=>q[1].role!=='watch').sort((a,b)=>(a[1].role==='seek')-(b[1].role==='seek')||(b[1].st==='out')-(a[1].st==='out'))){const s=p.role==='seek',tr=T.insertRow();tr.className=s?'k':'';[p.n+(+i===myId&&p.n!=='You'?' (you)':''),s?'Killer':FATE[p.st]||'Left inside',s?'':p.gs||0,s?'':p.rs||0,s?p.gs||0:p.hs||0].forEach((v,j)=>{const c=tr.insertCell();c.textContent=v;if(j===1&&p.st==='dead')c.className='bad'})}
 $('#again').hidden=!host;$('#egw').hidden=!!host;$('#eroom').hidden=!host||solo;setTimeout(()=>{if(G&&G.ph==='end'&&mode==='play'){$('#end').hidden=false;$('#pause').hidden=true;$('#note').classList.remove('on');sync();unlock()}},TEST?900:3200)}

// ---------- screens
function show(m){mode=m;document.body.classList.toggle('m-menu',m==='menu');document.body.classList.toggle('m-play',m==='play');if(m==='menu'){unlock();for(const p of $$('.panel'))p.hidden=true;for(const i of['blood','pulse','flash','hidev'])fade(i,0);sync()}}
const sync=()=>document.body.classList.toggle('panelled',$$('.panel').some(p=>!p.hidden)),panelled=()=>document.body.classList.contains('panelled');
const view=id=>{for(const v of $$('.view'))v.hidden=v.id!==id;err('')};
let freedAt=-9;   // Chrome refuses to take the mouse again for a moment after Esc: that is not a real refusal
const lock=()=>{wantLock=true;if(TEST)return;const a=!navigator.userActivation||navigator.userActivation.isActive,no=e=>{if(now()-freedAt<1.6){setTimeout(()=>{if(wantLock&&playing()&&!panelled()&&!document.pointerLockElement)lock()},1650-(now()-freedAt)*1000);return}if(a||e&&(e.name==='WrongDocumentError'||e.name==='NotSupportedError'))noLock=true};try{const c=$('#c');if(!c.requestPointerLock){noLock=true;return}const p=c.requestPointerLock();p&&p.catch&&p.catch(no)}catch(e){no(e)}},unlock=()=>{wantLock=false;if(document.pointerLockElement)document.exitPointerLock()};
function pause(){if(!playing())return;$('#pause').hidden=false;$('#pp').textContent=solo?'The round is stopped until you come back.':'The round keeps going while this is open.';$('#pause h2').textContent=solo?'Paused':'Menu';sync();for(const k in keys)keys[k]=false;rest();if(solo&&A.c&&A.c.suspend)A.c.suspend().catch(()=>{})}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)noLock=false;else freedAt=now();if(!document.pointerLockElement&&wantLock&&playing()&&!panelled())pause()});
document.addEventListener('visibilitychange',()=>{for(const k in keys)keys[k]=false;rest();prev=now();if(document.hidden&&solo)pause()});
const err=m=>{$('#err').textContent=m||''};
function toMenu(){net.leave();host=null;G=null;solo=false;lastRound=0;snaps={};lit=0;litT=-9;for(const i in folk)drop(i);dyn(null);world.set(null);more('calm');world.outline([]);outKey='';world.aim(null);aimKey='';show('menu');view('home')}
addEventListener('pagehide',()=>net.leave());
const drop=i=>{folk[i].p.dispose(scene);delete folk[i]};
let noteT=0;function note(h,p,s=2.6,c=''){const b=$('#note');b.className='on '+c;b._chush=undefined;b.children[0].textContent=h;b.children[1].textContent=ks(p)||'';clearTimeout(noteT);noteT=setTimeout(()=>b.classList.remove('on'),Math.min(s,2.8)*1000)}
function log(m){const p=document.createElement('p');p.innerHTML=m;const L=$('#log');L.append(p);while(L.children.length>4)L.firstChild.remove();setTimeout(()=>p.remove(),5200)}
function lobby(){const room=net.live&&!solo;if(room){if($('#lobby').hidden)view('lobby')}else{if(!$('#lobby').hidden)view('home');return}if(!G)return;$('#code').textContent=net.code;const u=$('#lst');u.textContent='';const L=Object.entries(G.pl);for(const[i,p]of L){const l=document.createElement('li'),s=document.createElement('small');l.textContent=p.n+(+i===myId&&p.n!=='You'?' (you)':'');s.textContent=p.bot?'Computer':+i===0?'Host':'Ready';l.append(s);u.append(l)}
 $('#hostonly').hidden=!host;$('#waith').hidden=!!host;if(host){const s=$('#sk'),v=s.value||'-1';s.textContent='';for(const[i,n]of[['-1','Take turns'],...L.filter(q=>!q[1].bot).map(([i,p])=>[i,p.n]),['b','A computer player']]){const o=document.createElement('option');o.value=i;o.textContent=n;s.append(o)}s.value=v;if(s.selectedIndex<0)s.value='-1';const no=L.length<2&&opt.fill!=='1';$('#go').disabled=no;$('#go').textContent=no?'Waiting for one more':'Start round'}}
for(const[a,b]of[['#nm','#nm2'],['#nm2','#nm']])$(a).addEventListener('input',()=>$(b).value=$(a).value);
const myName=()=>{const n=cleanName($('#nm').value,'');store.set('nm',n);return n};
async function guard(f){if(busy||!ready)return;busy=true;err('');A.start();try{await f()}catch(e){err(e.message||'Something went wrong. Try again.')}busy=false}
// empty places go to computer players, up to one killer and four survivors
function seats(){const ids=()=>Object.keys(host.G.pl).map(Number);if(solo||opt.fill==='1'){while(ids().length<5&&host.free())host.bot()}else for(const i of ids())if(host.G.pl[i].bot)host.drop(i)}
function startRound(s){host.G.lvl=+opt.lvl;if(host.opt)host.opt.lvl=+opt.lvl;seats();if(s==='b'&&!Object.values(host.G.pl).some(p=>p.bot))host.bot();if(Object.keys(host.G.pl).length<2){host.toLobby();flush();err('Your friends have left. Wait for one, or let computer players fill in.');return}if(s==='b'){const b=Object.keys(host.G.pl).filter(i=>host.G.pl[i].bot);s=b.length?+pick(b):undefined}else s=s===undefined||+s<0?undefined:+s;host.start(s);flush()}
const soloRole=()=>opt.role==='seek'?0:opt.role==='any'&&Math.random()<.4?0:'b';
const startSolo=()=>{if(!ready)return;A.start();net.leave();solo=true;myId=0;lastRound=0;host=makeHost();host.add(0,myName()||'You',false);startRound(soloRole())};
$('#solo').onclick=startSolo;
$('#host').onclick=()=>guard(async()=>{const b=$('#host');b.textContent='Making a room';try{const c=await net.host();if(!c)return;solo=false;myId=0;lastRound=0;host=makeHost();host.add(0,myName()||'Host',false);flush()}finally{b.textContent='Make a room'}});
const doJoin=()=>guard(async()=>{const c=$('#cd').value.trim().toUpperCase();if(c.length!==5)throw new Error('The code has 5 letters.');const b=$('#jf button');b.textContent='Joining';try{host=null;solo=false;lastRound=0;await net.join(c,myName());myId=net.id}finally{b.textContent='Join'}if(G){if(G.ph!=='lobby'&&mode==='menu')setState(G);else lobby()}});
$('#jf').onsubmit=e=>{e.preventDefault();doJoin()};
$('#copy').onclick=async()=>{const u=/^http/.test(location.protocol)?location.origin+location.pathname+'?room='+net.code:'';try{await navigator.clipboard.writeText(u||net.code);$('#copy').textContent='Copied'}catch(e){$('#copy').textContent='Could not copy. Read out the code.'}setTimeout(()=>$('#copy').textContent='Copy invite link',1800)};
$('#go').onclick=()=>startRound($('#sk').value);$('#leave').onclick=$('#ehome').onclick=$('#quit').onclick=toMenu;
$('#again').onclick=()=>startRound(solo?soloRole():$('#sk').value);
$('#eroom').onclick=()=>{host.toLobby();flush()};
$('#resume').onclick=()=>{$('#pause').hidden=true;sync();lock()};
for(const b of $$('[data-p]'))b.onclick=()=>{$('#'+b.dataset.p).hidden=false;sync()};for(const b of $$('[data-x]'))b.onclick=()=>{b.closest('.panel').hidden=true;sync()};
for(const b of $$('[data-go]'))b.onclick=()=>{view(b.dataset.go);if(b.dataset.go==='joinv')$('#cd').focus()};
function sw(){for(const s of $$('.sw'))for(const b of s.children)b.setAttribute('aria-pressed',String(opt[s.dataset.key]===b.dataset.v))}
for(const s of $$('.sw'))for(const b of s.children)b.onclick=()=>{const k=s.dataset.key;opt[k]=b.dataset.v;store.set(k,b.dataset.v);sw();if(k==='q'){store.set('qset',1);requality()}if(k==='lvl'&&host)host.G.lvl=+b.dataset.v;if(k==='fill'&&G)lobby()};
document.addEventListener('click',e=>{if(e.target.closest('button'))Promise.resolve(A.start()).then(()=>snd('click',{v:.6}))});
for(const[id,k]of[['#s-br','br'],['#s-vol','vol'],['#s-sen','sen'],['#s-shk','shk'],['#s-mot','mot'],['#s-fov','fov']]){const i=$(id);i.value=k==='vol'?A.vol:opt[k];const o=i.nextElementSibling,lab=()=>o.textContent=k==='fov'?(+i.value?(i.value>0?'+':'')+i.value+'\u00b0':'Normal'):i.value+'%';lab();i.oninput=()=>{lab();if(k==='vol')A.volume(+i.value);else{opt[k]=+i.value;store.set(k,i.value)}}}

// ---------- controls
const free=()=>playing()&&!panelled()&&(TEST||noLock||document.pointerLockElement),down=(...c)=>c.some(k=>keys[k]);
// Keys can be changed in Settings. The rest of the game only knows the usual ones: kc() turns the key you pressed into the usual key it stands for
const BINDS=[['KeyW','Forward'],['KeyS','Back'],['KeyA','Left'],['KeyD','Right'],['ShiftLeft','Run'],['KeyC','Crouch'],['KeyE','Use'],['Space','Dial, pallet'],['KeyR','Drop them (killer)']],bind={};for(const[k]of BINDS)bind[k]=k;
try{const b=JSON.parse(store.get('keys','{}')),v=BINDS.map(([k])=>typeof b[k]==='string'?b[k]:k);if(new Set(v).size===v.length)BINDS.forEach(([k],i)=>bind[k]=v[i])}catch(e){}
const kc=c=>{for(const[k]of BINDS)if(bind[k]===c)return k;return bind[c]&&bind[c]!==c?'':c==='ShiftRight'&&bind.ShiftLeft!=='ShiftLeft'?'':c};
const kn=k=>{const c=bind[k]||k;return c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):{ShiftLeft:'Shift',ShiftRight:'Right Shift',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',Minus:'-',Equal:'=',Backquote:'`'}[c]||c.replace(/([a-z])([A-Z0-9])/g,'$1 $2')};
// key names inside a label or a sentence
const LAB={'W A S D':['KeyW','KeyA','KeyS','KeyD'],Shift:['ShiftLeft'],C:['KeyC'],E:['KeyE'],R:['KeyR'],A:['KeyA'],D:['KeyD'],Space:['Space']},kl=t=>LAB[t]?LAB[t].map(kn).join(' '):t,ks=t=>t&&t.replace(/\b(A and D|E|Space)\b/g,m=>m==='A and D'?kn('KeyA')+' and '+kn('KeyD'):kl(m));
let asking=null;const KB=document.createElement('div');KB.className='keyset';$('#sett .acts').before(KB);
function labels(){for(const k of $$('#howp kbd,#wig b')){k._k=k._k||k.textContent;k.textContent=kl(k._k)}KB.textContent='';const h=document.createElement('p');h.className='hint';h.textContent=asking?'Press the new key. Esc keeps the old one.':'Keys. Click one to change it.';KB.append(h);for(const[k,n]of BINDS){const b=document.createElement('button'),d=document.createElement('kbd');b.type='button';b.append(n,d);d.textContent=asking===k?'...':kn(k);b.onclick=()=>{asking=asking===k?null:k;labels()};KB.append(b)}if(BINDS.some(([k])=>bind[k]!==k)){const b=document.createElement('button');b.type='button';b.textContent='Usual keys';b.onclick=()=>{for(const[k]of BINDS)bind[k]=k;asking=null;store.set('keys','{}');labels()};KB.append(b)}}
function rebind(e){e.preventDefault();e.stopImmediatePropagation();const c=e.code,k=asking;if(c==='Escape'){asking=null;labels();return}if(!c||/^(Control|Alt|Meta|Arrow|F\d|Tab|Enter|CapsLock|ContextMenu|NumpadEnter)/.test(c))return;
 const o=BINDS.find(([q])=>q!==k&&bind[q]===c);if(o)bind[o[0]]=bind[k];bind[k]=c;asking=null;for(const q in keys)keys[q]=false;store.set('keys',JSON.stringify(bind));labels()}
labels();
addEventListener('keydown',e=>{if(asking){if($('#sett').hidden){asking=null;labels()}else{rebind(e);return}}if(e.target.matches&&e.target.matches('input,select'))return;const code=kc(e.code);
 if(e.code==='Escape'){const p=['#sett','#howp','#credp'].map($).find(p=>!p.hidden);if(p){p.hidden=true;sync();return}if(mode==='play'&&playing()&&!document.pointerLockElement){if($('#pause').hidden)pause();else $('#resume').click()}return}
 if(mode!=='play'||panelled())return;if(!e.ctrlKey&&!e.metaKey&&(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab','KeyF'].includes(e.code)||code!==e.code))e.preventDefault();if(e.repeat||!code)return;keys[code]=true;if(!free())return;
 if(code==='KeyE')useKey();if(code==='Space')spaceKey();if(code==='KeyR'&&role()==='seek'&&carrying()>=0){letGo();act({a:'put'});snd('down',{v:.5})}
 if((code==='KeyA'||code==='KeyD')&&playing()&&wrig()&&me.wk!==code){me.wk=code;act({a:'wiggle'});snd('struggle',{v:.25})}
 if(watching()&&(code==='KeyE'||code==='Space'))nextWatch()},true);
addEventListener('keyup',e=>{const code=kc(e.code);keys[e.code]=false;if(code)keys[code]=false;if(code==='KeyE')letGo()});addEventListener('blur',()=>{for(const k in keys)keys[k]=false;rest()});
function letGo(){if(hold){hold=null;skill=null;if(playing())act({a:'let'})}}
// the hands come off without you meaning it (menu, other tab): playing alone that must not blow up the generator
function rest(){if(hold&&solo&&host&&playing()){hold=skill=null;host.quit(0);flush()}else letGo()}
// a button pressed a moment too early still counts: it is kept for a fifth of a second and tried again
const EARLY=.2,wantU=()=>me.qu=now()+EARLY;
function again(){const t=now();if(me.qh>t&&swing(true))me.qh=0;if(me.qu>t&&!me.vault&&aim&&!hold&&me.stun<=0){me.qu=0;const tap=aim.k==='spot'||aim.k==='check';if(tap||keys.KeyE)useKey()}if(me.qs>t&&pal&&!skill&&!me.vault&&me.spot<0){me.qs=0;spaceKey()}}
function useKey(){if(watching())return;if(me.vault||me.stun>0&&me.stun<EARLY){wantU();return}if(me.stun>0)return;const k=role();if(k==='hide'&&me.spot>=0){act({a:'spot',i:-1});return}if(hold)return;if(!aim){wantU();return}
 if(aim.k==='spot'){act({a:'spot',i:aim.i});return}if(aim.k==='check'){if(now()<me.cd){if(me.cd-now()<EARLY)wantU();return}me.cd=now()+.9;me.swing=1;act({a:'check',i:aim.i});return}
 hold={k:aim.k,i:aim.i,x:aim.x,z:aim.z,y:aim.y,t:now(),p:0,on:false};act({a:'hold',k:aim.k,i:aim.i})}
function spaceKey(){if(skill&&!skill.done){hitSkill();return}if(role()!=='hide'||me.spot>=0||stOf()!=='ok'&&stOf()!=='hurt'||skill||me.vault)return;if(!pal){me.qs=now()+EARLY;return}letGo();
 if(pal.up){act({a:'drop',i:pal.i});const p=PALS[pal.i],x=p.ax==='x',v=x?me.vz||-Math.cos(me.face):me.vx||-Math.sin(me.face);   // step clear on the side you were heading for
  if(x&&Math.abs(me.z-p.z)<.42)me.z=p.z+Math.sign(v||1)*.42;else if(!x&&Math.abs(me.x-p.x)<.42)me.x=p.x+Math.sign(v||1)*.42}else vault(pal.i)}
const NEEDLE=RULE.sk,WARN=RULE.lead??.55;   // the chime comes first, the needle starts a moment later
function hitSkill(){if(now()<skill.t)return;const s=skill,n=(now()-s.t)/NEEDLE,ok=n>=s.at&&n<=s.at+s.g?2:n>=s.at&&n<=s.at+s.w?1:0;s.done=now();s.n=n;s.ok=ok;act({a:'skill',ok});snd(ok===2?'skillgreat':ok?'skillgood':'skillbad',{v:.9});if(!ok)shake(.6);setTimeout(()=>{if(skill===s)skill=null},ok?380:520)}
function vault(i){const p=PALS[i],x=p.ax==='x',half=Math.max(0,p.w/2-.32);const to=x?{x:clamp(me.x,p.x-half,p.x+half),z:p.z+(me.z<p.z?.85:-.85)}:{z:clamp(me.z,p.z-half,p.z+half),x:p.x+(me.x<p.x?.85:-.85)};me.vault={t:0,fx:me.x,fz:me.z,tx:to.x,tz:to.z};me.face=Math.atan2(-(to.x-me.x),-(to.z-me.z));me.vx=me.vz=0;act({a:'vault',i});snd('vault',{v:.8})}
function turn(dx,dy){const k=.0024*opt.sen/100;dx=clamp(dx,-400,400);dy=clamp(dy,-400,400);me.yaw=wrap(me.yaw-dx*k);me.pitch=clamp(me.pitch-dy*k,...lims())}
const lims=()=>role()==='seek'?[-1.45,1.45]:[-1.25,1.05];
let mx=null,myy=0;addEventListener('mousemove',e=>{const dx=noLock&&mx!==null?e.clientX-mx:e.movementX,dy=noLock&&mx!==null?e.clientY-myy:e.movementY;mx=e.clientX;myy=e.clientY;if(free()&&!TEST)turn(dx,dy)});document.addEventListener('mouseenter',e=>{mx=e.clientX;myy=e.clientY});
// arrow keys turn too, and when the browser won't capture the mouse, holding it near an edge keeps turning
function edges(dt){if(!free())return;let x=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0),y=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);if(noLock&&!TEST&&mx!==null){const w=innerWidth,h=innerHeight,a=w*.16,b=h*.12;x+=smooth(a,0,mx)-smooth(w-a,w,mx);y+=smooth(b,0,myy)-smooth(h-b,h,myy)}if(x||y){me.yaw=wrap(me.yaw+x*2.6*dt);me.pitch=clamp(me.pitch+y*1.4*dt,...lims())}}
addEventListener('mousedown',e=>{if(e.button!==0)return;keys.Mouse=true;if(free()){if(watching())nextWatch();else swing()}});addEventListener('mouseup',()=>{keys.Mouse=false});
$('#c').addEventListener('click',()=>{if(playing()&&!TEST&&!document.pointerLockElement&&!panelled())lock()});
addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault()});
function swing(kept){if(role()!=='seek'||G.ph!=='dark'||hold||carrying()>=0)return;const t=now(),w=Math.max(me.stun,me.rec,me.cd-t);if(w>0){if(!kept&&w<EARLY)me.qh=t+EARLY+.02;return}me.cd=t+.65;me.swing=1;me.lunge=.34;me.landed=false;me.strike=.16;snd('swing',{v:.8});return true}
function nextWatch(){const L=watchList();if(L.length)watchId=L[(L.indexOf(watchId)+1)%L.length]}
const watchList=()=>{const a=Object.keys(P).map(Number).filter(i=>G.pl[i]&&G.pl[i].role==='hide'&&!['dead','out'].includes(G.pl[i].st));return a.length?a:Object.keys(P).map(Number).filter(i=>G.pl[i]&&G.pl[i].role==='seek')};

// ---------- what can I use here
const canHold=()=>stOf()==='ok'||stOf()==='hurt',carrying=()=>{for(const i in G.pl)if(G.pl[i].st==='carry'&&G.pl[i].by===myId)return+i;return-1};
function findAim(){pal=null;if(!playing()||me.spot>=0||me.stun>0||me.vault||watching())return null;const r=role(),f=[-Math.sin(me.yaw),-Math.cos(me.yaw)];let best=null;
 // d: distance to it, max: how far it works, w: how much it matters (lower wins)
 const tryIt=(x,z,y,d,max,o,w=0,wide=-.2)=>{if(d>max||!same(y,me.y))return;const dx=x-me.x,dz=z-me.z,m=hyp(dx,dz),c=m>.35?(dx*f[0]+dz*f[1])/m:1;if(c<wide)return;const s=(1-c)*.9+d*.35+w;if(!best||s<best.s)best={s,...o,x,z,y}};
 const pals=G.pal||[];
 if(r==='hide'){if(!canHold())return null;
  if(!G.gp&&(G.ph==='dark'||G.ph==='hide'))for(const g of G.gen||[])if(!g.on){const s=GENS[g.i];tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,boxDist(s.b,me.x,me.z),.95,{k:'gen',i:g.i},0,.05)}
  if(G.gp)(G.gate||[]).forEach((g,i)=>{if(!g.on){const s=GATES[i];tryIt(s.lx,s.lz,0,hyp(s.fx-me.x,s.fz-me.z),1.1,{k:'gate',i},-.2)}});
  if(G.hatch&&G.hatch.on){const h=HATCHES[G.hatch.i];tryIt(h.x,h.z,h.y,hyp(h.x-me.x,h.z-me.z),1.3,{k:'hatch',i:h.i},-.6,-1)}
  for(const i in P){const q=G.pl[i],p=P[i];if(!q||q.role!=='hide'||q.spot>=0)continue;const d=hyp(p.x-me.x,p.z-me.z);if(q.st==='hook')tryIt(p.x,p.z,p.y,d,1.7,{k:'unhook',i:+i},-.7);else if(q.st==='down'||q.st==='hurt'&&p.sp<.6)tryIt(p.x,p.z,p.y,d,1.35,{k:'heal',i:+i},-.35,.2)}
  const u=Object.values(G.pl).map(p=>p.spot);for(const s of SPOTS)if(!u.includes(s.i))tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,Math.min(boxDist(s.b,me.x,me.z),hyp(s.fx-me.x,s.fz-me.z)),.8,{k:'spot',i:s.i},.25,.35);
  let bd=1.15;pals.forEach((v,i)=>{const p=PALS[i];if(v>1||!same(p.y,me.y))return;const d=boxDist(p.b,me.x,me.z);if(d<bd){bd=d;pal={i,up:v===0}}})}
 else if(r==='seek'&&G.ph==='dark'){const c=carrying();
  if(c>=0)HOOKS.forEach(h=>{if(Object.values(G.pl).some(p=>p.st==='hook'&&p.hk===h.i))return;tryIt(h.x,h.z,h.y,Math.min(hyp(h.x-me.x,h.z-me.z),hyp(h.fx-me.x,h.fz-me.z)),1.7,{k:'hook',i:h.i},-1,0)});
  else for(const i in P){const q=G.pl[i],p=P[i];if(q&&q.st==='down')tryIt(p.x,p.z,p.y,hyp(p.x-me.x,p.z-me.z),1.7,{k:'pick',i:+i},-1,.1)}
  if(c<0){pals.forEach((v,i)=>{const p=PALS[i];if(v===1)tryIt(clamp(me.x,p.b.x0,p.b.x1),clamp(me.z,p.b.z0,p.b.z1),p.y,boxDist(p.b,me.x,me.z),1.2,{k:'break',i},-.3,.3)});
   if(!G.gp)for(const g of G.gen||[])if(!g.on&&!g.k&&g.p>.005){const s=GENS[g.i];tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,boxDist(s.b,me.x,me.z),1.1,{k:'kick',i:g.i},0,.4)}
   if(G.hatch&&G.hatch.on){const h=HATCHES[G.hatch.i];tryIt(h.x,h.z,h.y,hyp(h.x-me.x,h.z-me.z),1.4,{k:'close',i:h.i},-.6,-1)}
   for(const s of SPOTS)tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,boxDist(s.b,me.x,me.z),1.15,{k:'check',i:s.i},.1,.5)}}
 return best}

// ---------- my own movement
const SPD=iz=>{const S=SPEED,st=stOf();if(role()==='seek')return me.rec>0?S.recover:carrying()>=0?S.carry:iz>0?S.back:S.kill;if(st==='down')return S.crawl;if(me.sneak)return S.crouch;return me.burst>0?S.burst:me.run?S.run:S.walk};
function moveMe(dt){edges(dt);const r=role(),st=stOf();for(const k of['stun','rec','slow','burst','lunge'])me[k]=Math.max(0,(me[k]||0)-dt);me.stop=Math.max(0,(me.stop||0)-dt);if(!(me.stop>0))me.swing=Math.max(0,me.swing-dt*1.9);
 if(watching()){me.sp=0;return}
 // carried or on a hook: go where the host says
 if(r==='hide'&&(st==='carry'||st==='hook'||me.follow>now())||r==='seek'&&me.follow>now()){const q=me.follow>now()?newest(myId):where(myId);if(q){const k=1-Math.exp(-14*dt);me.x=lerp(me.x,q.x,k);me.z=lerp(me.z,q.z,k);me.y=lerp(me.y,q.y,k);me.face=q.yaw}me.sp=0;me.run=me.sneak=false;return}
 if(me.vault){const v=me.vault;v.t+=dt/RULE.vault;const k=smooth(0,1,v.t);me.x=lerp(v.fx,v.tx,k);me.z=lerp(v.fz,v.tz,k);me.sp=1;if(v.t>=1){me.vault=null;collide(me,.27)}return}
 const can=free()&&me.stun<=0&&me.spot<0&&!hold&&G.ph!=='end';let ix=0,iz=0;if(can){ix=(keys.KeyD?1:0)-(keys.KeyA?1:0);iz=(keys.KeyS?1:0)-(keys.KeyW?1:0)}
 const m=hyp(ix,iz);me.sneak=!!(r==='hide'&&can&&keys.KeyC&&canHold());me.run=!!(r==='hide'&&m&&down('ShiftLeft','ShiftRight')&&!me.sneak&&canHold());
 let S=SPD(iz)*(me.slow>0?.5:1);if(me.lunge>0&&!me.landed)S*=1.35;
 let tx=0,tz=0;if(m){const c=Math.cos(me.yaw),s=Math.sin(me.yaw);tx=(ix*c+iz*s)/m*S;tz=(-ix*s+iz*c)/m*S}
 const ac=m?(r==='seek'?9:10):12;me.vx=damp(me.vx,tx,ac,dt);me.vz=damp(me.vz,tz,ac,dt);const ox=me.x,oz=me.z;
 if(me.spot<0){const n=Math.ceil(hyp(me.vx,me.vz)*dt/.1)||1;for(let i=0;i<n;i++){me.x+=me.vx*dt/n;me.z+=me.vz*dt/n;const rad=r==='seek'?.32:.27;collide(me,rad);if(G.shut)collide(me,rad,[SHUTTER])}
  const g=ground(me.x,me.z,me.y);if(me.y-g>.45||me.vy<0){me.vy-=13*dt;me.y+=me.vy*dt;if(me.y<=g){me.y=g;if(me.vy<-3){me.slow=.8;shake(.5);act({a:'noise',n:'thud'})}me.vy=0}}else me.y=damp(me.y,g,20,dt)}
 me.sp=dt>0?damp(me.sp,hyp(me.x-ox,me.z-oz)/dt,18,dt):0;if(me.spot>=0)me.sp=0;
 if(r==='seek'){me.face=me.yaw;if(me.strike>0){me.strike-=dt;if(me.strike<=0){act({a:'hit',s:Math.round(performance.now()-off-behind()),p:[r3(me.x),r3(me.z),r3(me.yaw)]});me.miss=.45}}if(me.miss>0){me.miss-=dt;if(me.miss<=0&&!me.landed&&me.rec<=0)me.rec=.6}}
 else{let w=null;if(hold&&aim)w=Math.atan2(-(aim.x-me.x),-(aim.z-me.z));else if(m&&hyp(me.vx,me.vz)>.2)w=Math.atan2(-me.vx,-me.vz);if(w!==null)me.face=wrap(me.face+wrap(w-me.face)*(1-Math.exp(-(st==='down'?3:9)*dt)))}
 if(hold&&!keys.KeyE&&!TEST)letGo();
 if(skill&&!skill.done&&now()-skill.t>NEEDLE*Math.min(1,skill.at+skill.w+.06))hitSkill()}

// footsteps, scratch marks and blood trails
const mk=(k,x,y,z,w)=>world.mark(k,x,y,z,w);
// a step is heard when a foot meets the floor: left at .12 of a stride, right at .62. The killer's own feet follow the dip of his view
const stride=v=>clamp(1.79+(v-2)*.38,1.3,2.9);
function stepped(f,s,dt,own,k,run){if(own&&k){const n=Math.floor((me.bob+.35)/Math.PI);if(n===f.sn)return false;f.sn=n;return true}
 const p=folk[f===me?myId:f.id];if(p&&p.vis&&p.p.ph!==undefined){const n=Math.floor((p.p.ph+.88)%1*2);if(n===f.sn)return false;f.sn=n;return true}
 f.sd=(f.sd||0)+s.sp*dt;const L=k?1.35:run?1.25:.8;if(f.sd<L)return false;f.sd-=L;return true}
function trail(i,s,dt,own){const f=own?me:folk[i],p=G.pl[i];if(f&&!own)f.id=i;if(!f||p.spot>=0||['carry','hook','dead','out'].includes(p.st)&&p.role==='hide'){return}
 const k=p.role==='seek',hurt=!k&&(p.st==='hurt'||p.st==='down');if(hurt){f.bl=(f.bl||0)+dt*(.5+s.sp*.5);if(f.bl>1){f.bl=0;mk('blood',s.x+(Math.random()-.5)*.25,s.y,s.z+(Math.random()-.5)*.25,Math.random()*TAU)}}
 if(s.sp<.4){f.sd=.3;return}const run=s.fl&1;if(!k&&run){f.sc=(f.sc||0)+s.sp*dt;if(f.sc>.55){f.sc=0;if(role()==='seek')mk('scratch',s.x,s.y,s.z,s.yaw)}}
 if(!stepped(f,s,dt,own,k,run))return;if(!k&&(s.fl&2||p.st==='down')){if(own)snd('step',{v:.07});return}
 const wet=s.y<.5?inCourt(s.x,s.z):s.y>3&&roomAt(s.x,s.z,s.y)==='Terrace',o=own?{v:k?.34:run?.42:.2}:{x:s.x,y:s.y,z:s.z,v:k?1:run?.85:.45,r:k?13:run?10:5};snd(k?'stepkiller':wet?'stepwet':'step',o);if(k&&wet)snd('stepwet',{...o,v:(o.v||.3)*.6});if(wet&&(run||k))world.fxAt('splash',s.x,s.y+.02,s.z,k?6:4)}

// ---------- cameras
// how far a line gets before something solid, 0..1
function reach(ax,ay,az,bx,by,bz,pad){let t=1;const dx=bx-ax,dy=by-ay,dz=bz-az;const one=s=>{if(s.rail||s.tank||s.h-(s.y0||0)<.3)return;let p=pad;if(ax>s.x0-p&&ax<s.x1+p&&az>s.z0-p&&az<s.z1+p&&ay>(s.y0||0)-p&&ay<s.h+p){p=.015;if(ax>s.x0-p&&ax<s.x1+p&&az>s.z0-p&&az<s.z1+p&&ay>(s.y0||0)-p&&ay<s.h+p)return}
  let a=0,b=t;for(const[o,d,l,h]of[[ax,dx,s.x0-p,s.x1+p],[ay,dy,(s.y0||0)-p,s.h+p],[az,dz,s.z0-p,s.z1+p]]){if(Math.abs(d)<1e-7){if(o<l||o>h)return;continue}let u=(l-o)/d,v=(h-o)/d;if(u>v)[u,v]=[v,u];if(u>a)a=u;if(v<b)b=v;if(a>=b)return}if(a<t)t=a};
 for(const s of SOLID)one(s);for(const s of SLAB)one(s);for(const s of DYN)one(s);if(G&&G.shut)one(SHUTTER);return t}
const piv=new V,shd=new V,want=new V,fwd=new V;
function spring(dt,x,y,z,yaw,pitch,hgt,arm,side){const c=Math.cos(yaw),s=Math.sin(yaw);me.py=me.py===undefined||Math.abs(me.py-y-hgt)>1.6?y+hgt:damp(me.py,y+hgt,12,dt);const Y=me.py;
 // head, then out to the shoulder, then back along the view
 me.side=damp(me.side??side,side,6,dt);let k=reach(x,Y,z,x+c*me.side,Y+.06,z-s*me.side,.16);const sx=x+c*me.side*k,sz=z-s*me.side*k,sy=Y+.06;fwd.set(-s*Math.cos(pitch),Math.sin(pitch),-c*Math.cos(pitch));
 const A2=arm*(1-.22*smooth(.35,1,-pitch)-.25*smooth(.3,1,pitch));let t=A2*reach(sx,sy,sz,sx-fwd.x*A2,sy-fwd.y*A2,sz-fwd.z*A2,.17);
 const g=ground(sx,sz,Math.max(0,sy-1.2));if(sy-fwd.y*t<g+.16&&fwd.y>.01)t=Math.min(t,Math.max(.1,(sy-g-.16)/fwd.y));
 // squeezed against a wall: rise above the shoulder and look over it
 {const w=.42*smooth(.62,.2,t/A2),r=w>.01?w*reach(sx,sy,sz,sx,sy+w,sz,.14):0;me.lift=damp(me.lift||0,r,7,dt)}
 me.arm=t<me.arm?damp(me.arm,t,38,dt):damp(me.arm,t,3.6,dt);if(me.arm>t+.05)me.arm=t+.05;if(!(me.arm>=0))me.arm=t;const T=Math.min(me.arm,t+.0);cam.position.set(sx-fwd.x*T,sy-fwd.y*T+me.lift,sz-fwd.z*T);return T+me.lift*.6}
let body=null;
// your own body turns see-through when the camera is pushed right up against it
function ghost(k){const f=folk[myId];if(!f)return;const p=f.p;if(p.fade){p.fade(k);return}f.p.g.visible=f.p.g.visible&&k>.06;const m=p.mat;if(!m||!f.p.g.visible)return;if(k<.98&&!m.alphaHash){m.alphaHash=true;m.needsUpdate=true}m.opacity=k}
// hiding: you look out from inside. The cupboard's own doors make way for a slatted pair you can see through
let slats=null;
function inside(t){const s=SPOTS[me.spot],b=Math.sin(t*1.5)*.006;if(s.k==='bed')cam.position.set(s.x+s.f[0]*.35,s.y+.2+b,s.z+s.f[1]*.35);else cam.position.set(s.x+s.f[0]*.02,s.y+1.37+b,s.z+s.f[1]*.02);me.py=undefined;me.arm=.3}
function hidden(warm){const i=mode==='play'&&G&&role()==='hide'&&!watching()?me.spot:-1,c=i>=0&&SPOTS[i].k==='cupboard';if(world.sp)world.sp.forEach((o,j)=>{if(o.d)for(const d of o.d)d.visible=!(c&&j===i)});
 if((c||warm)&&!slats){slats=new THREE.Group;const m=new THREE.MeshBasicMaterial({color:new THREE.Color(.0022,.0026,.0028)}),e=new THREE.MeshBasicMaterial({color:new THREE.Color(.012,.0135,.0145)}),bx=(x,y,w,h,d,q)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),q||m);o.position.set(x,y,.3);slats.add(o);return o};bx(0,.6,.96,1.0,.02);bx(0,1.82,.96,.14,.02);for(const x of[-.45,0,.45])bx(x,1.43,x?.07:.026,.68,.024);for(let k=0;k<9;k++){const o=bx(0,1.165+k*.068,.94,.016,.01,e);o.rotation.x=.5}const dk=new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.86,depthWrite:false,side:THREE.DoubleSide}),pl=(w,h,x,y,z,rx,ry)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),dk);o.position.set(x,y,z);o.rotation.set(rx,ry,0);slats.add(o)};pl(.92,1.74,0,1.02,-.2,0,0);for(const x of[-.44,.44])pl(.5,1.74,x,1.02,.05,0,Math.PI/2);for(const y of[.15,1.72])pl(.92,.5,0,y,.05,Math.PI/2,0);scene.add(slats)}
 {const nr=c?.2:.05;if(cam.near!==nr){cam.near=nr;cam.updateProjectionMatrix()}}   // the hanger is right in front of the eyes
 if(slats){slats.visible=c;if(c){const s=SPOTS[i];slats.position.set(s.x,s.y,s.z);slats.rotation.y=s.r*Math.PI/2}}}
const BASE={ok:1.52,hurt:1.46,down:.72,carry:1.75,hook:1.7};
function camera(dt,t){const r=role();shakeCam=Math.max(0,shakeCam-dt*1.7);const sh=shakeCam*shakeCam*opt.shk/100;let fov=68,roll=0;cutT=Math.max(0,cutT-dt*1.1);
 if(watching()&&r!=='seek'){const L=watchList();if(!L.includes(watchId))watchId=L[0]??-1;const q=P[watchId],p=G.pl[watchId];if(q){if(p.role==='seek'){me.x=q.x;me.y=q.y;me.z=q.z}else{me.x=q.x;me.y=q.y;me.z=q.z}spring(dt,q.x,q.y,q.z,me.yaw,me.pitch,p.role==='seek'?1.8:BASE[p.st]||1.5,2.7,.3)}else if(!me.arm)me.arm=2}
 else if(r==='seek'){me.py=undefined;me.ey=damp(me.ey<1.3?1.76:me.ey,me.stun>0?1.5:1.76,7,dt);me.bob+=dt*me.sp/stride(me.sp)*TAU;me.punch=Math.max(0,(me.punch||0)-dt*5);const mo=opt.mot/100,k=clamp(me.sp/4.6,0,1)*mo,b=Math.sin(me.bob)*.03*k,u=Math.abs(Math.cos(me.bob))*.045*k;cam.position.set(me.x+Math.cos(me.yaw)*b,me.y+me.ey-u,me.z-Math.sin(me.yaw)*b);roll=-b*.22+(me.stun>0?Math.sin(t*3.1)*.09*smooth(0,.7,me.stun)*mo:0);fov=78+opt.fov+(me.lunge>0?4*mo:0)}
 else{const st=stOf(),hid=me.spot>=0,busy=hold&&hold.on,indoor=!(me.y>3&&roomAt(me.x,me.z,me.y)==='Terrace')&&!inCourt(me.x,me.z);let x=me.x,y=me.y,z=me.z,h=BASE[st]||1.5,arm=indoor?2.05:2.4,side=.5;if(me.sneak){h=1.05;arm-=.25}if(busy){h=hold.k==='gen'?1.12:1.4;arm=1.7;side=.6}if(st==='carry'||st==='hook'){arm=3.3;side=.35;h=1.95}if(st==='down')arm=2;const stair=me.x>ST.x0-.2&&me.x<ST.x1+.2&&me.z>ST.z0-.7;if(stair){arm=Math.min(arm,1.25);side=.22}
  if(hid){inside(t);me.camT=9;fov=72}else{me.hh=damp(me.hh??h,h,7,dt);me.ra=damp(me.ra??arm,arm,4,dt);const T=spring(dt,x,y,z,me.yaw,me.pitch,me.hh,me.ra,side);me.camT=T;const mo=opt.mot/100,k=clamp(me.sp/4,0,1)*(me.run?1:.35)*mo,ph=folk[myId]?folk[myId].p.ph*TAU:0;cam.position.y-=Math.cos(ph*2-2.1)*.012*k;roll=Math.sin(ph)*.004*k;fov=68+opt.fov+(me.run?4*k:0)-(busy?4*mo:0);if(st==='hurt')roll+=Math.sin(t*.9)*.006*mo}}
 const fl=(me.stun>0&&r==='seek'?-.35*smooth(0,.6,me.stun):0)*(.3+.7*opt.mot/100)-(r==='seek'?(me.punch||0)*(me.punch||0)*.03*opt.shk/100:0);cam.rotation.set(me.pitch+fl+(Math.random()-.5)*.07*sh,me.yaw+(Math.random()-.5)*.07*sh,roll+(Math.random()-.5)*.03*sh,'YXZ');if(Math.abs(cam.fov-fov)>.04){cam.fov=dt>0?damp(cam.fov,fov,7,dt):fov;cam.updateProjectionMatrix()}}
// menu: a few slow shots through the building while he walks his round on the far side
const SHOTS=[{a:[8.9,1.35,15.2],b:[8.9,1.5,13.4],l:[9.1,1.25,6],l2:[9.3,1.2,6],w:[[9.2,6.8],[9.1,10]]},{a:[20.7,1.45,8.2],b:[20.2,1.5,8.8],l:[10.5,1,14.6],l2:[11.5,1,14.8],w:[[9,14.9],[19,15.1]]},{a:[21.2,1.5,6.9],b:[19.8,1.45,6.9],l:[9,1.15,7.1],l2:[9,1.2,7.1],w:[[14.5,7],[10,7]]}],SHL=19;
const menuS={x:0,y:0,z:0,yaw:0,pitch:-.08,sp:1.1,fl:0,lvl:1,st:'ok',ac:'',grab:false,carry:false,carrier:null,hook:null,hid:false,stun:0};
function menuCam(t){const n=Math.floor(t/SHL)%SHOTS.length,k=(t%SHL)/SHL,s=SHOTS[n],e=k*k*(3-2*k)*.6+k*.4;cam.position.set(...s.a.map((v,i)=>lerp(v,s.b[i],e)));cam.position.y+=Math.sin(t*.7)*.012;cam.up.set(0,1,0);cam.lookAt(...s.l.map((v,i)=>lerp(v,s.l2[i],e)));if(innerWidth>1000)cam.rotateY(.2);if(Math.abs(cam.fov-52)>.1){cam.fov=52;cam.updateProjectionMatrix()}
 const[a,b]=s.w,q=clamp(k*1.1-.05,0,1);menuS.x=lerp(a[0],b[0],q);menuS.z=lerp(a[1],b[1],q);menuS.yaw=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]))+Math.sin(t*.5)*.35;menuS.sp=hyp(b[0]-a[0],b[1]-a[1])/SHL*1.1;const x=t%SHL;fade('cutto',Math.max(smooth(.9,0,x),smooth(SHL-.7,SHL,x)))}

// ---------- the frame
let prev=now(),fA=.016,scl=1,fC=0;
// if the computer is struggling, draw fewer pixels
let slow=0;
// still slow at the fewest pixels: one step down in quality, kept for next time. It waits for the end of the round, because new shaders take some seconds. It never steps back up by itself, and leaves a choice made in Settings alone
function ease(d){slow=scl<=.5&&fA>1/38?slow+d:playing()&&slow>=7?slow:Math.max(0,slow-d);if(slow<7||opt.q==='0'||store.get('qset',0)||making||playing())return;slow=0;opt.q=String(+opt.q-1);store.set('q',opt.q);scl=.75;fC=-4;sw();requality()}
// changing the picture size costs a small stop of its own, so: few, larger steps down, and back up only between rounds
const SCL=[1,.8,.63,.5];let inRound=false,roomy=false;function pace(d){const p=playing();if(inRound&&!p)roomy=fA<.011;inRound=p;if(d>.25||document.hidden){fC=0;return}fA+=(Math.min(d,.06)-fA)*.03;ease(d);fC+=d;if(fC<4)return;const i=SCL.findIndex(s=>s<=scl+.01);if(fA>.0245&&i<3){scl=SCL[i+1];fC=-2;size()}else if(roomy&&i>0&&!p){roomy=false;scl=SCL[i-1];fC=-2;size()}}
function frame(){requestAnimationFrame(frame);const q=net.up&&performance.now()-net.up.seen>4000;disp($('#quiet'),!!q);const t=now(),dt=Math.min(.05,Math.max(0,t-prev));pace(t-prev);prev=t;if(making||frozen()&&ready&&mode==='play'&&skip++&3)return;meter(t);try{render(frozen()?0:dt,t);errN=0}catch(e){if(errN++<3)console.error(e);}}
let errN=0,skip=0;
// ?fps=1 shows how fast it runs, for anybody reporting a slow computer
const fpsE=QS.has('fps')?document.body.appendChild(Object.assign(document.createElement('pre'),{id:'fps'})):null,fpsL=[];let fpsT=0,fpsP=0;
function meter(t){if(!fpsE)return;if(frozen()){fpsL.length=0;fpsP=fpsT=t;return}fpsL.push((t-fpsP)*1000);fpsP=t;if(t-fpsT<1)return;fpsT=t;const s=fpsL.splice(0).sort((a,b)=>a-b);fpsE.textContent=s.length+' fps, slowest '+Math.round(s[s.length-1])+' ms, size '+Math.round(scl*100)+'%, '+R.info.render.calls+' draws'}
const lu=(k,v)=>{if(LU[k])LU[k].value=v};
function render(dt,t){const on=mode==='play'&&G;
 // the building's lights: dead, except when a generator starts and the current surges
 const a=t-litT;let flick=0;if(!on){const c=t%23;flick=c>9&&c<9.5?[.7,0,.9,.2,.6][Math.floor((c-9)*10)]||0:0}
 const wait=on&&G.ph==='hide';   // before the cut the last tubes are already failing
 tube=wait?(.2+.05*Math.sin(t*50))*(Math.sin(t*1.3)+Math.sin(t*3.7)>1.45?.15:1)*smooth(0,1.2,a):lit?(a<.05?.8:a<.12?.05:a<.2?1:a<.27?.25:a>2.1?(Math.sin(t*61)>.1?1:.3):1):on?(a<.06?.5:a<.12?0:a<.16?.35:a<.6?.12*(1-(a-.16)/.44):0):flick;document.body.classList.toggle('dark',tube<.3);document.body.classList.toggle('nolock',noLock&&!TEST);
 if(on)moveMe(dt);
 for(const i in P)delete P[i];
 if(G)for(const i in folk)if(i!=='m'&&(!G.pl[i]||folk[i].key!==keyOf(G.pl[i])))drop(i);
 if(on&&folk.m)drop('m');
 if(on)for(const i in G.pl){if(+i===myId)continue;const s=where(i);if(s)P[i]=s}
 if(on)people(dt,t);else if(!G||mode==='menu'){const f=folk.m||(folk.m={p:new Person(scene,0,true)});f.p.update(dt,t,menuS,true)}
 aim=on?findAim():null;if(hold){const q=['heal','unhook','pick'].includes(hold.k)&&P[hold.i];aim={...hold,...(q?{x:q.x,z:q.z,y:q.y}:0)}}
 if(on&&free())again();
 if(on)camera(dt,t);else menuCam(t);hidden();
 // how the killer near me changes the picture
 const K=on?killerId():-1,kp=K===myId?me:P[K];near=99;const live=on&&G.ph==='dark'&&!watching();
 if(live&&role()==='hide'&&kp)near=hyp(kp.x-me.x,kp.z-me.z,(kp.y-me.y)*3.5);
 let ch=0;if(live&&kp){if(role()==='hide'){if(near<14&&me.spot<0&&(me.run||near<6)&&sees2(kp,me))ch=1}else for(const i in P){const p=P[i];if(G.pl[i].role==='hide'&&canRun(G.pl[i])&&p.fl&1&&same(p.y,me.y)&&hyp(p.x-me.x,p.z-me.z)<13&&(p.x-me.x)*-Math.sin(me.yaw)+(p.z-me.z)*-Math.cos(me.yaw)>0&&sees2(p,me))ch=1}}
 me.ch=ch?2.5:Math.max(0,(me.ch||0)-dt);chase=damp(chase,me.ch>0?1:0,me.ch>0?2.2:.8,dt);hitFx=Math.max(0,hitFx-dt*1.5);const st=on?stOf():'ok';hurtFx=damp(hurtFx,on&&role()==='hide'&&!watching()?({hurt:.5,down:.9,carry:.75,hook:.85}[st]||0):0,3,dt);
 light(dt,t,on);
 const crowd=Object.values(P);if(on&&!watching())crowd.push(me);if(!on)crowd.push(menuS);world.update(dt,t,tube,crowd);
 if(on)marks(t);
 pipe.render(scene,cam,{t,dt,torch:me.spill&&on?[world.torch[0]]:world.torch,moon:world.moon,dark:LU.uDark?LU.uDark.value:0,tube,hurt:clamp(hurtFx*.22+hitFx*.6,0,1),chase,lamps:world.lamps||[],water:world.water||null,bright:opt.br/100,beam:on&&role()==='seek'?.38:on?.65:.42,exposure:on&&role()!=='seek'?1.7-.7*tube:1});
 sound(t,dt,on);if(on)hud(t,dt)}
const canRun=p=>p.st==='ok'||p.st==='hurt',keyOf=p=>p.o+(p.role==='seek'?'k':'');
function people(dt,t){const list=Object.keys(G.pl).map(Number).sort((a,b)=>(G.pl[b].role==='seek')-(G.pl[a].role==='seek'));   // the killer first: whoever he carries hangs from him
 for(const i of list){const p=G.pl[i],own=i===myId,f=folk[i]||(folk[i]={key:keyOf(p),p:new Person(scene,p.o,p.role==='seek')}),s=own?{x:me.x,y:me.y,z:me.z,yaw:me.face,pitch:me.pitch,sp:me.sp,fl:flags(),lvl:0}:P[i];
  if(!s){f.p.g.visible=false;continue}if(p.role!=='watch')trail(i,s,dt,own);
  const by=p.st==='carry'?folk[p.by]:null,h=p.st==='hook'||p.st==='dead'&&p.hk>=0?HOOKS[p.hk]:null,vis=p.role!=='watch'&&p.st!=='out'&&p.spot<0&&!(own&&p.role==='seek');
  f.p.update(dt,t,{...s,st:p.st||'ok',ac:p.ac?p.ac.k:'',grab:!!f.grab,carry:Object.values(G.pl).some(q=>q.st==='carry'&&q.by===i),carrier:by?by.p:null,mine:p.st==='carry'&&p.by===myId,hook:h,hid:p.spot>=0,stun:own?me.stun>0:f.st>t},vis);f.grab=false;f.vis=vis}
 if(role()==='hide'&&!watching())ghost(['carry','hook'].includes(stOf())?1:smooth(.22,.62,me.camT||2))}
const td=new V,tr=new V;let expo=1;
function light(dt,t,on){const sk=on&&role()==='seek',wk=sk,B=1,dk=1-tube;adapt=tube>.4?Math.max(0,adapt-dt*2.4):Math.min(1,adapt+dt*.4);const ea=sk?0:.62+.28*adapt;
 lu('uDark',wk?1-tube:0);lu('uTube',tube*1.05);lu('uLamp',sk?tube*.4:.8);lu('uMoon',(tube*.25+dk*ea*(on?.98:1.1))*B);const am=(dk*ea*(on?.11:.07)+tube*.03)*B;if(LU.uAmb)LU.uAmb.value.setRGB(am*1.08,am,am*.86);if(LU.uRim)LU.uRim.value=(dk*ea*.45+tube*.08)*B;
 if(world.moon)world.moon.intensity=(tube*.25+dk*ea*2.1)*B;
 const L=[];if(sk&&G.ph!=='end')L.push({mine:1,d:-1,lvl:me.stun>0?.4:1});if(!on)L.push({p:folk.m&&folk.m.p,lvl:.9,d:0});else for(const i in P)if(G.pl[i].role==='seek'&&P[i].lvl>0&&folk[i])L.push({p:folk[i].p,lvl:P[i].lvl,d:hyp(P[i].x-me.x,P[i].z-me.z,(P[i].y-me.y)*2)});L.sort((a,b)=>a.d-b.d);
 if(LU.uNear)LU.uNear.value.set(cam.position.x,cam.position.y-.25,cam.position.z,sk&&L.length?(.09*L[0].lvl)*dk*Math.sqrt(B):0);
 // an old torch: a loose contact makes it dip now and then
 const n=Math.sin(t*1.7)+Math.sin(t*2.93+1)+Math.sin(t*.61),dip=n>2.35?(Math.sin(t*47)>0?.45:.85):1,fl=dip*(1+.025*Math.sin(t*23)+.02*Math.sin(t*37));
 const spill=sk&&L.length===1&&L[0].mine;if(sk){const q=cam.position,a=7*reach(q.x,q.y,q.z,q.x+td.x*7,q.y+td.y*7,q.z+td.z*7,.02);me.ahead=damp(me.ahead||3,clamp(a,.8,5),8,dt);expo=damp(expo,clamp(.1+Math.pow(a/4.6,1.25),.13,1.75),7,dt)}
 if(spill)L.push({mine:1,lvl:L[0].lvl*.2,wide:1});me.spill=spill;
 (world.torch||[]).forEach((l,i)=>{const o=L[i];const u=l.userData;if(u.ang===undefined){u.ang=l.angle;u.pen=l.penumbra}const wa=o&&o.wide?1.02:o&&o.mine?Math.max(u.ang,.47):u.ang,wp=o&&o.wide?1:o&&o.mine?.85:u.pen;if(l.angle!==wa){l.angle=wa;l.penumbra=wp}if(!o||!o.p&&!o.mine){l.intensity=0;l.shadow.autoUpdate=false;return}if(o.wide){l.shadow.autoUpdate=false;l.shadow.needsUpdate=(me.fr=(me.fr|0)+1)%3===0}else l.shadow.autoUpdate=true;const base=l.userData.base??(l.userData.base=l.userData.power||60);l.intensity=base*o.lvl*fl*(me.stun>0&&o.mine&&Math.sin(t*40)>.2?.3:1)*(1-tube*.6)*(o.mine?Math.sqrt(B)*expo:1);
  if(o.mine){fwd.set(0,-.03,-1).applyQuaternion(cam.quaternion);if(td.lengthSq()<.5)td.copy(fwd);td.lerp(fwd,1-Math.exp(-13*dt)).normalize();const lens=arms&&arms.lens;tr.set(-.17,-.13,-.12).applyQuaternion(cam.quaternion);l.position.copy(cam.position).add(tr);const k=reach(cam.position.x,cam.position.y,cam.position.z,l.position.x,l.position.y,l.position.z,.05);if(k<1)l.position.lerpVectors(cam.position,l.position,k*.8);l.target.position.copy(cam.position).addScaledVector(td,me.ahead||4)}
  else{l.position.copy(o.p.mz);l.target.position.copy(o.p.mz).addScaledVector(o.p.dir,8)}if(!l.target.parent)scene.add(l.target)});
 if(arms){const v=sk&&G.ph!=='end';if(arms.g){arms.g.visible=v;const w=Math.tan(cam.fov*Math.PI/360)/.81;arms.g.scale.set(w,w,1)}arms.update(me.stop>0?dt*.06:dt,t,{sp:me.sp,bob:me.bob,mot:opt.mot/100,swing:me.swing,carry:on?carrying()>=0:false,stun:me.stun,on:v,pitch:me.pitch})}}

// ---------- soft outlines and the highlight on what you can use
let outKey='',aimKey='';const COL={gen:0xd9b48a,hook:0xc4552c,gate:0xd98a3e,friend:0xd98a3e,hatch:0xcfd2cb};
const hatchNear=L=>{if(G.hatch&&G.hatch.on&&dist(HATCHES[G.hatch.i])<9)L.push({k:'hatch',i:G.hatch.i,col:COL.hatch})};
function marks(t){const L=[],r=role();if(playing()){if(r==='seek'){if(carrying()>=0)HOOKS.forEach(h=>{if(!Object.values(G.pl).some(p=>p.st==='hook'&&p.hk===h.i))L.push({k:'hook',i:h.i,col:COL.hook})});if(!G.gp)for(const g of G.gen||[])if(!g.on)L.push({k:'gen',i:g.i,col:COL.gen});for(const i in P)if(G.pl[i].st==='down'&&folk[i]&&hyp(P[i].x-me.x,P[i].z-me.z,(P[i].y-me.y)*2)<10)L.push({k:'player',i:+i,col:COL.hook,obj:folk[i].p.g});hatchNear(L)}
  else{for(const i in P)if(['hook','down'].includes(G.pl[i].st)&&folk[i])L.push({k:'player',i:+i,col:COL.friend,obj:folk[i].p.g});if(!G.gp&&['ok','hurt'].includes(stOf()))for(const g of G.gen||[])if(!g.on&&hyp(GENS[g.i].x-me.x,GENS[g.i].z-me.z,(GENS[g.i].y-me.y)*2)<12)L.push({k:'gen',i:g.i,col:COL.gen});if(G.hatch&&G.hatch.on&&!watching()&&dist(HATCHES[G.hatch.i])<9)L.push({k:'hatch',i:G.hatch.i,col:COL.hatch})}
  if(G.gp)(G.gate||[]).forEach((g,i)=>L.push({k:'gate',i,col:COL.gate}))}
 const k=L.map(o=>o.k+o.i).join();if(k!==outKey){outKey=k;world.outline(L)}
 const K={gen:'gen',kick:'gen',gate:'gate',hatch:'hatch',close:'hatch',spot:'spot',check:'spot',hook:'hook',break:'pal'},u=aim&&K[aim.k]?[K[aim.k],aim.i]:pal?['pal',pal.i]:[null];if(u.join()!==aimKey){aimKey=u.join();world.aim(...u)}}

// ---------- sound that follows the scene
let hb=0,beat=0,thunder=20,kb=3,br=0,lastSting=-99;const more=(f,...a)=>{try{if(A[f])A[f](...a)}catch(e){if(TEST)console.warn(f+' '+e.message)}};
function sound(t,dt,on){beat=Math.max(0,beat-dt*2.6);if(!A.ready)return;const own=on&&!watching(),sv=own&&role()==='hide',e=A.ear;if(e){e.x=sv?me.x:cam.position.x;e.y=sv?me.y:Math.max(0,cam.position.y-1.6);e.z=sv?me.z:cam.position.z;e.yaw=on?me.yaw:cam.rotation.y}
 const x=on?me.x:cam.position.x,z=on?me.z:cam.position.z,y=on?me.y:0,out=inCourt(x,z)&&y<2||y>3&&roomAt(x,z,y)==='Terrace',near2=!out&&y<2&&x>6&&x<24&&z>5&&z<17;more('place',{outdoor:out?1:near2?.45:.12,room:out?.15:near2?.6:1});
 const dg=sv&&G.ph==='dark'?smooth(12,2.5,near):0,hs=dg>(me.hs||0)?me.hs=damp(me.hs||0,dg,2.5,dt):me.hs=damp(me.hs||0,dg,.35,dt),live=on&&G.ph!=='end';
 loop('chase',live?chase:0,.6);loop('drone',live?.16+dg*.3:.2,.8);more('hush',hs);loop('rain',1-.4*hs,.6);loop('drips',(out?.1:.4)*(1-.85*hs),.8);   // the night goes quiet when he is close, and takes its time to come back
 loop('hum',tube*.45,.04);loop('torchbuzz',live&&own&&role()==='seek'&&G.ph==='dark'?.12:0,.3);more('ambience',live?1:.6);
 if(on)more('gens',(G.gen||[]).map(g=>({x:GENS[g.i].x,y:GENS[g.i].y,z:GENS[g.i].z,p:g.p,on:g.on,k:g.k})));else more('gens',[]);
 const tk=G&&G.ph==='dark'&&sv?dg:0;if(A.terror)A.terror(tk);if(tk>.04){hb-=dt;if(hb<=0){hb=lerp(1.12,.4,Math.pow(tk,.8));if(!A.terror)snd('heart',{v:.2+tk*.8});beat=.3+tk*.7}}
 if(tk>0&&near<10){kb-=dt;const k=P[killerId()];if(kb<0&&k){kb=3.2+Math.random()*2;snd('killerbreath',{x:k.x,y:k.y,z:k.z,v:.9})}
  if(k&&near<7.5&&t-lastSting>38&&me.spot<0&&(k.x-me.x)*-Math.sin(me.yaw)+(k.z-me.z)*-Math.cos(me.yaw)>near*.5&&sees2(k,me)){lastSting=t;snd('sting',{v:.7})}}
 if(sv&&canHold()){br-=dt*(me.run?1:stOf()==='hurt'?.7:0);if(br<0){br=2.6;snd('breath',{v:stOf()==='hurt'?.8:.5})}}
 thunder-=dt;if(thunder<0){thunder=26+Math.random()*44;snd('thunder',{v:.3+Math.random()*.4,pitch:.85+Math.random()*.3})}}

// ---------- head-up display
const left=()=>Math.max(0,(G.ph==='hide'?G.t:G.eg)-(host?0:now()-G.at));
const setT=(e,v)=>{if(e._v!==v){e._v=v;e.textContent=v}},disp=(e,v)=>{if(e._d!==v){e._d=v;e.style.display=v?'block':'none'}},cls=(e,c,v)=>{const k='_c'+c;if(e[k]!==!!v){e[k]=!!v;e.classList.toggle(c,!!v)}};
const _f={};function fade(id,v){v=Math.round(v*100)/100;if(_f[id]!==v){_f[id]=v;$('#'+id).style.opacity=v}}
const IC={ok:'<circle cx="16" cy="9" r="4.500"/><path d="M6.500 28c0-7 3.500-11 9.500-11s9.500 4 9.500 11"/>',hurt:'<circle cx="17" cy="9" r="4.500"/><path d="M6.500 28c0-7 3.500-11 9.500-11 3 0 5.300 1 7 2.800M25.500 28 13 21.500M10 25l5.500-7"/>',down:'<circle cx="6.500" cy="20" r="3.700"/><path d="M11 23c5-5 10-4 18-1M13 26h16M3 29h26"/>',carry:'<path d="M9 29V13M9 13c4-4 12-4 15 3l1 7"/><circle cx="9" cy="7" r="3.600"/><circle cx="24.500" cy="25.500" r="2.600"/>',hook:'<path d="M17 2v9c0 0 7 3.500 7 10a7.500 7.500 0 0 1-15 0l3.500 2M12 5h10"/>',dead:'<path d="M9 29v-6c-3-2-4-5-4-8 0-6 5-11 11-11s11 5 11 11c0 3-1 6-4 8v6zM11 13l4 4M15 13l-4 4M18 13l4 4M22 13l-4 4"/>',out:'<path d="M14 4H6v24h8M12 16h15M22 10.500 27.500 16 22 21.500"/>',seek:'<path d="M8 28V12c0-5 3-8 8-8s8 3 8 8v16M8 14h16M12 20v.1M20 20v.1"/>',watch:'<path d="M3 16c4-6 8-8 13-8s9 2 13 8c-4 6-8 8-13 8s-9-2-13-8z"/><circle cx="16" cy="16" r="3.500"/>'};
const DO={gen:'Repairing',gate:'Opening the gate',unhook:'Rescuing',heal:'Healing',hatch:'At the hatch'};
function squad(){const u=$('#who'),L=Object.entries(G.pl).filter(q=>q[1].role!=='seek').sort((a,b)=>(+b[0]===myId)-(+a[0]===myId)||a[0]-b[0]),k=L.map(([i,p])=>[i,p.n,p.role,p.st,p.hs,p.ac&&p.ac.k,p.spot>=0,p.hk].join()).join('|')+role();if(u._k===k)return;u._k=k;u.textContent='';const sk=role()==='seek';
 for(const[i,p]of L){const l=document.createElement('li'),st=p.role==='watch'?'watch':p.st||'ok';l.className=st;l.dataset.i=i;const w={ok:'',hurt:'Hurt',down:'Down',carry:'Carried off',hook:p.hs>=2?'On a hook, fading':'On a hook',dead:'Dead',out:'Escaped',watch:'Next round'}[st]||(sk?'':p.spot>=0?'Hiding':'');
  l.innerHTML=`<svg viewBox="0 0 32 32">${IC[st]||IC.ok}</svg><p>${esc(p.n)}<small></small></p><span class="hs"><i></i><i></i></span><span class="bar"><i></i></span>`;const ac=!sk&&p.ac&&DO[p.ac.k];l.querySelector('small').textContent=ac&&(st==='ok'||st==='hurt')?ac+(st==='hurt'?', hurt':''):w||'Healthy';l.querySelector('.hs').hidden=!p.hs;[...l.querySelectorAll('.hs i')].forEach((e,j)=>e.className=j<(p.hs||0)?'on':'');if(st==='hook'||st==='down')l.classList.add('bared');u.append(l)}}
const floorOf=y=>y>2?1:0,dist=(q)=>hyp(q.x-me.x,q.z-me.z)+Math.abs(floorOf(q.y||0)-floorOf(me.y))*40,nearest=L=>L.reduce((b,q)=>!b||dist(q)<dist(b)?q:b,null);
const placeOf=q=>{const n=roomAt(q.x,q.z,q.y||0),f=floorOf(q.y||0)-floorOf(me.y),d=hyp(q.x-me.x,q.z-me.z);return n+(f>0?', above you. Take the stairs up.':f<0?', below you. Take the stairs down.':d<2.5?', right here':', '+Math.round(d)+' m')};
// one plain line that says what to do now, and where
function goal(){const r=role(),m=my(),S=Object.entries(G.pl).filter(q=>q[1].role==='hide'),gens=G.gen||[],leftG=Math.max(0,G.need-gens.filter(g=>g.on).length),open=(G.gate||[]).map((g,i)=>g.on?GATES[i]:null).filter(Boolean),T=Math.ceil(left()),n=(k,m='')=>k+m+(k===1?' generator':' generators');
 if(G.ph==='end')return['The round is over',''];
 if(r==='watch')return['Watching this round','Click to follow someone else. You join in the next round.'];
 if(r==='seek'){if(G.ph==='hide')return['Wait for the shutter','It opens in '+T+' seconds.'];if(me.stun>0)return['Stunned',''];
  const c=carrying();if(c>=0){const h=nearest(HOOKS.filter(h=>!S.some(q=>q[1].st==='hook'&&q[1].hk===h.i)));return['Take '+G.pl[c].n+' to a hook',h?'Nearest hook: '+placeOf(h):'',h,1]}
  const d=S.find(q=>q[1].st==='down');if(d)return[G.pl[d[0]].n+' is on the floor. Pick them up.','Hold E next to them, then carry them to a hook.'];
  if(G.hatch&&G.hatch.on){const q=HATCHES[G.hatch.i],c=dist(q)<9;return['Find the open hatch and shut it',c?'Hold E next to it. '+placeOf(q):'One survivor is left, and looking for it too.',c?q:null,1]};
  if(open.length)return['Guard the open gate',placeOf({x:open[0].ix,z:open[0].iz,y:0}),{x:open[0].ix,z:open[0].iz,y:0}];
  if(G.gp){const g=nearest(GATES.map(g=>({x:g.ix,z:g.iz,y:0})));return['The gates have power. Stop them leaving.','Nearest gate: '+placeOf(g),g]}
  const hot=nearest(gens.filter(g=>!g.on).map(g=>GENS[g.i]));return['Hunt the survivors. Hit each one twice.','They need '+n(leftG,gens.some(g=>g.on)?' more':'')+'. '+(hot?'Nearest: '+placeOf(hot):''),hot]}
 const st=m.st;if(st==='dead')return['You died','Click to watch someone else.'];if(st==='out')return['You escaped','Click to watch someone else.'];
 if(st==='hook'&&lone())return['Work yourself off the hook: tap A and D','Keep going. Nobody else is coming.',null,1];if(st==='hook')return['Hold on. A friend can lift you off.',m.hs>=2?'This is your last chance.':'If nobody comes in time, it gets worse.'];if(st==='carry')return['Break free before he reaches a hook','Tap A and D, one after the other.',null,1];
 if(st==='down'){const f=nearest(Object.keys(P).filter(i=>G.pl[i].role==='hide'&&canRun(G.pl[i])).map(i=>P[i]));return['Crawl to a friend to get healed',f?'Nearest: '+placeOf(f):'Nobody is left to heal you.',f,1]}
 if(hold&&hold.on){if(hold.k==='gen')return['Keep holding E to repair','Press Space when the needle is in the marked zone.'];if(hold.k==='gate')return['Keep holding E to open the gate','Then run out.',null,1]}
 if(G.ph==='hide'){const g=nearest(gens.map(g=>GENS[g.i]));return['Get to a generator. He is out in '+T+' s',g?'Nearest: '+placeOf(g):'',g]}
 if(G.hatch&&G.hatch.on&&!open.length)return['Find the open hatch and get out',G.gp?'You can also open a gate.':'It is somewhere on the '+(floorOf(HATCHES[G.hatch.i].y)?'terrace.':'ground floor.'),dist(HATCHES[G.hatch.i])<9?HATCHES[G.hatch.i]:null,1];
 if(open.length){const g=nearest(open.map(g=>({x:g.x,z:g.z,y:0,ix:g.ix,iz:g.iz})));return['A gate is open. Run out.',cap(placeOf(g).replace(/^Outside/,'Gate')),g,1]}
 if(G.gp){const g=nearest(GATES.map(g=>({x:g.fx,z:g.fz,y:0})));return['Open an exit gate','Hold E at the lever. '+placeOf(g),g,1]}
 const hk=S.filter(q=>+q[0]!==myId&&q[1].st==='hook').map(q=>q[0])[0],g=nearest(gens.filter(g=>!g.on).map(g=>GENS[g.i]));
 if(hk&&P[hk])return['Get '+G.pl[hk].n+' off the hook',placeOf(P[hk]),P[hk],1];
 return['Repair '+n(leftG,gens.some(g=>g.on)?' more':'')+' to power the gates',g?'Nearest: '+placeOf(g):'',g]}
const cap=s=>s[0].toUpperCase()+s.slice(1);
// first-round tips: each shows once, ever, for its side
const TIPS=[['s1','hide','W A S D','Move. The mouse turns your view.',()=>1],['s2','hide','Shift','Run. It is loud, and it leaves marks he can follow.',()=>me.tt>9],['s3','hide','E','Hold to repair. More people on one generator is faster.',()=>aim&&aim.k==='gen'],['s4','hide','Space','Press when the needle is inside the marked zone.',()=>hold&&hold.k==='gen'&&hold.on,1],['s5','hide','C','He is close. Crouch, stay out of his light, or hide.',()=>near<13],['s6','hide','Space','Drop the pallet as he follows you through. It stuns him.',()=>pal&&pal.up,1],['s7','hide','E','Get inside. If he saw you go in, he will look.',()=>aim&&aim.k==='spot'],['s8','hide','E','You are hurt. A friend can heal you. One more hit puts you down.',()=>stOf()==='hurt'],
 ['k1','seek','W A S D','Move. Your torch is all you can see by.',()=>1],['k2','seek','Click','Swing. It takes two hits to put a survivor on the floor.',()=>G.ph==='dark'&&Object.values(P).some(p=>hyp(p.x-me.x,p.z-me.z)<9),1],['k3','seek','E','Hold to kick it. It loses progress until someone touches it again.',()=>aim&&aim.k==='kick'],['k4','seek','E','Search it. They hide in cupboards and under beds.',()=>aim&&aim.k==='check'],['k5','seek','E','Hold to pick them up, then carry them to a hook.',()=>Object.values(G.pl).some(p=>p.st==='down')],['k6','seek','','Bright scratches on the floor show where someone ran.',()=>me.tt>45]];
let tipT=0,tipGap=0;function tips(dt){me.tt=(me.lr===G.round?me.tt||0:0)+dt;me.lr=G.round;tipT-=dt;tipGap-=dt;const e=$('#tip');const r=role(),bad=!playing()||watching()||r==='hide'&&!canHold(),fit=q=>q[1]===r&&!store.get('tip_'+q[0],0)&&q[4]();if(bad)tipT=0;const hot=bad?null:TIPS.find(q=>q[5]&&fit(q));if(tipT>0&&!hot)return;cls(e,'on',false);if(bad||!hot&&(tipGap>0||skill))return;const q=hot||TIPS.find(fit);if(!q)return;store.set('tip_'+q[0],1);e.children[0].textContent=kl(q[2]);e.children[1].textContent=q[3];cls(e,'on',true);tipT=6.5;tipGap=9}
const USE={gen:['Repair the generator'],gate:['Open the gate'],unhook:i=>['Lift '+G.pl[i].n+' off the hook'],heal:i=>[(G.pl[i].st==='down'?'Get '+G.pl[i].n+' back up':'Heal '+G.pl[i].n)],hatch:['Drop into the hatch'],close:['Shut the hatch','Hold'],break:['Break the pallet'],kick:['Kick the generator','It will lose progress'],pick:i=>['Pick up '+G.pl[i].n],hook:['Hang them on the hook'],spot:i=>[SPOTS[i].k==='bed'?'Hide under the bed':'Hide in the cupboard',0],check:i=>[SPOTS[i].k==='bed'?'Look under the bed':'Open the cupboard',0]};
const fxC=$('#fx'),fg=fxC.getContext('2d');let fxW=0,fxOn=false;
function hud(t,dt){const r=role(),g=goal(),W2=watching();
 setT($('#side'),r==='seek'?'Killer':r==='watch'?'Watching':W2&&watchId>=0&&G.pl[watchId]?'Watching '+G.pl[watchId].n:'Survivor');setT($('#gm'),ks(g[0]));cls($('#gm'),'hot',g[3]);setT($('#gd').lastElementChild,ks(g[1])||'');const ar=$('#garr');disp(ar,!!g[2]);if(g[2]){const an=Math.atan2(-(g[2].x-me.x),-(g[2].z-me.z))-me.yaw;ar.style.transform=`rotate(${(-an*57.3).toFixed(0)}deg)`}
 const E=G.ph==='dark'&&G.eg>=0;disp($('#eg'),E);cls($('#keys'),'obscured',E||W2);if(E){setT($('#eg time'),clock2(left()));cls($('#eg'),'low',left()<31)}
 const on=(G.gen||[]).filter(q=>q.on).length,lf=Math.max(0,G.need-on);setT($('#gens b'),G.gp?'':String(lf));setT($('#gens span'),G.gp?'The gates have power':lf===1?'generator left':'generators left');cls($('#gens'),'done',G.gp);
 for(const l of $('#who').children){const p=G.pl[l.dataset.i];if(p&&(p.st==='hook'||p.st==='down')){const m=p.st==='hook'?RULE.stage:RULE.bleed;l.querySelector('.bar i').style.width=clamp((p.ht-(host?0:now()-G.at))/m,0,1)*100+'%'}}
 // what E and Space do here
 let u=null,sm='';if(playing()&&!W2){if(me.spot>=0)u=['E','Get out',0];else if(aim){const q=USE[aim.k],v=typeof q==='function'?q(aim.i):q;u=['E',v[0],v[1]!==0];sm=v[1]||''}}
 const U=$('#u1'),h=hold&&hold.on;cls(U,'on',!!u);cls(U,'go',h);if(u){setT(U.children[1],kl(u[0]));setT(U.querySelector('p'),h&&hold.k==='gen'?'Repairing':u[1]);let pr=0;if(h){if(hold.k==='gen'){const q=(G.gen||[]).find(q=>q.i===hold.i);pr=q?q.p:0}else if(hold.k==='gate')pr=(G.gate[hold.i]||{}).p||0;else pr=hold.p}else if(aim&&aim.k==='gen'){const q=G.gen.find(q=>q.i===aim.i);pr=q?q.p:0}else if(aim&&aim.k==='gate')pr=(G.gate[aim.i]||{}).p||0;me.pr=Math.abs((me.pr||0)-pr)>.3?pr:damp(me.pr||0,pr,9,dt);U.querySelector('#ring').style.strokeDashoffset=(176*(1-me.pr)).toFixed(1);setT(U.querySelector('small'),h||pr>.01&&(aim&&(aim.k==='gen'||aim.k==='gate'))?Math.floor(pr*100)+'%':u[2]?sm||'Hold':sm)}
 const s2=playing()&&pal&&!skill&&me.spot<0&&!W2,s3=playing()&&r==='seek'&&carrying()>=0;cls($('#u2'),'on',!!s2||s3);cls($('#note'),'hush',!!u||!!skill||!!s2||s3);if(s3){setT($('#u2 b'),kl('R'));setT($('#u2 p'),'Drop them')}else if(s2){setT($('#u2 b'),kl('Space'));setT($('#u2 p'),pal.up?'Drop the pallet':'Jump over')}
 cls($('#dot'),'on',!!aim);disp($('#dot'),playing()&&!W2&&me.spot<0&&(r==='seek'||canHold()));
 const wg=playing()&&wrig();disp($('#wig'),wg);if(wg){const a=me.wk==='KeyA';cls($('#wig').querySelectorAll('b')[0],'h',!a);cls($('#wig').querySelectorAll('b')[1],'h',a);setT($('#wig span'),stOf()==='hook'?'Work free':'Break free');$('#wig i').style.width=clamp(my().w||0,0,1)*100+'%'}
 document.body.classList.toggle('unheld',playing()&&!free()&&!panelled());if(playing()&&!free()&&!panelled()){cls(U,'on',true);setT(U.children[1],'');setT(U.querySelector('p'),'Click to take control');setT(U.querySelector('small'),'')}
 fade('blood',clamp(hurtFx*.62+hitFx*.4,0,1));fade('flash',hitFx*hitFx);fade('pulse',clamp(beat+chase*.15,0,1));fade('hidev',me.spot>=0&&r==='hide'?1:0);fade('cutto',Math.max(cutT>0?smooth(0,1,cutT):0,0));
 tips(dt);draw(t,dt)}
const clock2=t=>{t=Math.max(0,Math.ceil(t));return(t/60|0)+':'+String(t%60).padStart(2,'0')};
// noise directions and the timing dial, drawn sharp at any screen size
function draw(t,dt){const any=pings.length||skill;if(!any&&!fxOn)return;const dpr=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;if(fxC.width!==Math.round(w*dpr)||fxC.height!==Math.round(h*dpr)){fxC.width=Math.round(w*dpr);fxC.height=Math.round(h*dpr)}fg.setTransform(dpr,0,0,dpr,0,0);fg.clearRect(0,0,w,h);fxOn=!!any;if(!any)return;
 for(let i=pings.length-1;i>=0;i--){const q=pings[i];q.l-=dt;if(q.l<=0){pings.splice(i,1);continue}const an=wrap(Math.atan2(-(q.x-me.x),-(q.z-me.z))-me.yaw),c=-Math.PI/2-an,al=Math.min(1,q.l*.9)*.9,R0=Math.min(w,h)*.37,o=(2.1-q.l);fg.lineCap='butt';
  for(let j=0;j<3;j++){const a=al*(1-j*.3)*clamp(o*7-j,0,1);fg.strokeStyle=`rgba(224,146,78,${a})`;fg.lineWidth=(4-j)*q.s;const d=(.13-j*.028)*q.s;fg.beginPath();fg.arc(w/2,h/2,R0+j*9*q.s,c-d,c+d);fg.stroke()}
  const up=q.y-me.y;if(Math.abs(up)>1.5){const x=w/2+Math.cos(c)*(R0-20),y=h/2+Math.sin(c)*(R0-20),s=up>0?-1:1;fg.fillStyle=`rgba(224,146,78,${al})`;fg.beginPath();fg.moveTo(x-6,y-3*s);fg.lineTo(x+6,y-3*s);fg.lineTo(x,y+5*s);fg.fill()}}
 if(skill){const s=skill,x=w/2,y=h/2,R0=64,a0=-Math.PI/2,e=s.done?now()-s.done:0,al=s.done?clamp(1-e/.38,0,1):clamp((now()-s.t+WARN)*9,0,1),n=s.done?s.n:clamp((now()-s.t)/NEEDLE,0,1),g=s.done?1+e*.35*(s.ok?1:-.3):1;fg.save();fg.translate(x,y);fg.scale(g,g);fg.globalAlpha=al;
  fg.fillStyle='rgba(5,7,8,.62)';fg.beginPath();fg.arc(0,0,R0+13,0,TAU);fg.fill();fg.lineCap='butt';fg.strokeStyle='rgba(207,210,203,.5)';fg.lineWidth=2;fg.beginPath();fg.arc(0,0,R0,0,TAU);fg.stroke();
  for(let i=0;i<40;i++){const a=a0+i/40*TAU,l=i%10?4:9;fg.strokeStyle='rgba(207,210,203,.4)';fg.lineWidth=1;fg.beginPath();fg.moveTo(Math.cos(a)*(R0-3),Math.sin(a)*(R0-3));fg.lineTo(Math.cos(a)*(R0-3-l),Math.sin(a)*(R0-3-l));fg.stroke()}
  fg.strokeStyle=s.done&&!s.ok?'#8a2a1c':'#cfd2cb';fg.lineWidth=9;fg.beginPath();fg.arc(0,0,R0,a0+s.at*TAU,a0+(s.at+s.w)*TAU);fg.stroke();fg.strokeStyle=s.ok===2?'#ffd9a8':'#d9843a';fg.lineWidth=13;fg.beginPath();fg.arc(0,0,R0,a0+s.at*TAU,a0+(s.at+s.g)*TAU);fg.stroke();
  const a=a0+n*TAU;fg.strokeStyle=s.done&&!s.ok?'#c0402a':'#f3efe6';fg.lineWidth=3;fg.beginPath();fg.moveTo(Math.cos(a)*16,Math.sin(a)*16);fg.lineTo(Math.cos(a)*(R0+9),Math.sin(a)*(R0+9));fg.stroke();
  fg.fillStyle='#cfd2cb';fg.font='600 16px "Sofia Sans Semi Condensed",sans-serif';fg.textAlign='center';fg.textBaseline='middle';fg.fillText(s.done?s.ok===2?'Perfect':s.ok?'Good':'Missed':kl('Space'),0,1);fg.restore()}}
// dried blood creeping in from the edges, painted once
function paintBlood(){const c=$('#blood'),w=c.width=960,h=c.height=540,g=c.getContext('2d'),I=g.createImageData(w,h),r=rng(77),N=(n)=>{const a=new Float32Array((n+2)*(n+2));for(let i=0;i<a.length;i++)a[i]=r();return(x,y)=>{x*=n;y*=n;const i=x|0,j=y|0,u=smooth(0,1,x-i),v=smooth(0,1,y-j),k=j*(n+2)+i;return lerp(lerp(a[k],a[k+1],u),lerp(a[k+n+2],a[k+n+3],u),v)}},n1=N(7),n2=N(19),n3=N(60),n4=N(170);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,e=Math.min(Math.min(u,1-u)*1.55,Math.min(v,1-v)*1.1),n=n1(u,v)*.5+n2(u,v)*.27+n3(u,v)*.15+n4(u,v)*.08,k=smooth(.13,-.1,e-(n-.4)*.42),d=clamp(k*(.55+n*.7),0,1),o=(y*w+x)*4;I.data[o]=38+34*n3(u,v)*(1-k*.6);I.data[o+1]=3;I.data[o+2]=2;I.data[o+3]=d*235}g.putImageData(I,0,0);
 for(let i=0;i<110;i++){const s=r()*4|0,q=r(),d=Math.pow(r(),1.6)*.13,x=s<2?q*w:s===2?d*w*.7:w-d*w*.7,y=s===0?d*h:s===1?h-d*h:q*h;g.fillStyle=`rgba(${34+r()*18|0},3,2,${.35+r()*.4})`;g.beginPath();g.ellipse(x,y,.5+r()*1.6,.5+r()*2.2,r()*3,0,TAU);g.fill()}}
function size(){const w=innerWidth,h=innerHeight,q=+opt.q,pr=Math.min(devicePixelRatio||1,[.7,1,1.5][q])*scl;R.setPixelRatio(1);const W3=Math.max(320,Math.round(w*pr)),H3=Math.max(180,Math.round(h*pr));R.setSize(W3,H3,false);pipe.size(W3,H3,q);cam.aspect=w/h;cam.updateProjectionMatrix();if(world&&world.quality)world.quality(q);else if(world&&world.torch)world.torch.forEach((l,i)=>{const s=[[512,256],[1024,512],[2048,1024]][q][i];if(s&&l.shadow.mapSize.x!==s){l.shadow.mapSize.set(s,s);if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}})}

// ---------- start-up
const HINTS=['Two people repair a generator faster than one.','His torch is the only light he has. Stay out of it.','Running is loud. Crouching is not.','The third time you are hooked, you die.','A pallet dropped on his head buys you two seconds.','The last one alive gets a hatch.'];
// build every kind of picture before it is needed, so nothing stutters later
// The people made here are kept, hidden: throwing them away would throw their shaders away too
let spare=null;async function warmUp(on=()=>{}){const w=spare||(spare=[0,1,2,3,4,5,0,'k'].map(i=>new Person(scene,i==='k'?0:i,i==='k'))),own=!folk.m&&mode!=='play',v=arms.g&&arms.g.visible;if(own){folk.m={p:new Person(scene,0,true)};menuS.x=9;menuS.z=7}w.forEach((q,i)=>q.g.parent||scene.add(q.g));w.forEach((q,i)=>q.update(.016,1,{...menuS,x:9+i*.5,z:7},true));{const m=w[6].mat;if(m){m.alphaHash=true;m.needsUpdate=true;m.opacity=.5}}   // the last one is see-through, as you are when the camera is close
 if(own){folk.m.p.update(.016,1,menuS,true);menuCam(0)}if(arms.g)arms.g.visible=true;for(const l of world.torch)l.shadow.autoUpdate=true;
 // the soft outlines too: built late, they froze the picture the first time one came into view
 const ol=(n,k)=>Array.from({length:n},(_,i)=>({k,i}));world.outline([...ol(GENS.length,'gen'),...ol(HOOKS.length,'hook'),...ol(GATES.length,'gate'),...ol(HATCHES.length,'hatch'),{k:'player',i:0,obj:w[0].g}]);world.aim('gen',0);
 hidden(1);slats.visible=true;slats.position.set(9,0,6);try{await pipe.warm(scene,cam,null,v=>on(v*.85))}catch(e){}if(arms.g)arms.g.visible=v;prev=now();render(.016,now());
 // the graphics card only really builds a shader when it is first drawn: look all round once, with both torches and his hands in view
 const cp=cam.position.clone(),cr=cam.rotation.clone();if(arms.g){arms.update(.016,1,{sp:0,swing:0,carry:false,stun:0,on:true,pitch:0});arms.g.visible=true}slats.visible=true;for(const[x,y,z,n]of[[15,1.6,11,4],[15,FH+1.6,11,2]])for(let i=0;i<n;i++){cam.position.set(x,y,z);cam.rotation.set(-.1,i/n*TAU,0,'YXZ');cam.updateMatrixWorld(true);slats.position.set(x,y-1.4,z-1.2);w.forEach((q,j)=>q.g.position.set(x-Math.sin(i/n*TAU+(j-3)*.2)*2.5,y-1.6,z-Math.cos(i/n*TAU+(j-3)*.2)*2.5));for(const l of world.torch){l.intensity=20;l.position.set(x,y,z);l.target.position.set(x-Math.sin(i/n*TAU)*3,y-.3,z-Math.cos(i/n*TAU)*3);if(!l.target.parent)scene.add(l.target);l.shadow.autoUpdate=true}pipe.render(scene,cam,{t:now(),dt:.016,torch:world.torch,moon:world.moon,dark:i%2,tube:0,hurt:0,chase:0,lamps:world.lamps||[],water:world.water||null});on(.85+.15*(i+1)/n*(n>2?.7:1));await new Promise(r=>setTimeout(r,10))}
 cam.position.copy(cp);cam.rotation.copy(cr);if(arms.g)arms.g.visible=v;slats.visible=false;world.outline([]);world.aim(null);outKey=aimKey='';for(const q of w){q.g.visible=false;scene.remove(q.g)}prev=now()}
// another picture quality needs new shaders: show that something is happening instead of hanging
let making=false;const made={};async function requality(){if(making||!ready)return;if(made[opt.q]){size();return}making=true;const q=opt.q;$('#lm').textContent='Preparing the picture';$('#lt').textContent='';$('#lbar i').style.width='0%';document.body.classList.add('loading');await new Promise(r=>setTimeout(r,60));try{size();await warmUp(v=>$('#lbar i').style.width=(v*100).toFixed(1)+'%')}catch(e){console.error(e)}made[q]=1;making=false;fA=.016;slow=0;document.body.classList.remove('loading');if(opt.q!==q)requality()}
async function boot(){const W4={};let shown=0;const say=(m)=>{$('#lm').textContent=m},bar=()=>{let s=0,n=0;for(const k in W4){s+=W4[k][0]*W4[k][1];n+=W4[k][1]}shown=Math.max(shown,s/n);$('#lbar i').style.width=(shown*100).toFixed(1)+'%'},job=(k,w)=>{W4[k]=[0,w];return v=>{if(typeof v==='number'&&isFinite(v))W4[k][0]=clamp(v>1?v/100:v,0,1);bar()}};
 $('#lt').textContent=pick(HINTS);const ht=setInterval(()=>$('#lt').textContent=pick(HINTS),5000);
 const run=async(k,o,w)=>{const p=job(k,w);if(o&&o.load)await o.load(p);p(1)};const jf=job('fonts',1),jw=job('world',30);say('Loading surfaces');
 await new Promise(r=>setTimeout(r,20));paintBlood();
 R=new THREE.WebGLRenderer({canvas:$('#c'),antialias:false,powerPreference:'high-performance',stencil:false});R.debug.checkShaderErrors=QS.has('dbg');R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;window.__R=R;
 scene=new THREE.Scene;scene.background=C3?C3(0x04070b):new THREE.Color(0x04070b);cam=new THREE.PerspectiveCamera(68,1,.05,120);cam.rotation.order='YXZ';scene.add(cam);
 const F=Promise.race([Promise.all(['800 40px "Big Shoulders Stencil"','600 20px "Sofia Sans Extra Condensed"','400 17px "Sofia Sans Semi Condensed"'].map(f=>document.fonts.load(f))).catch(()=>{}),new Promise(r=>setTimeout(r,3000))]).then(()=>jf(1));
 const get=n=>{try{return(0,eval)('typeof '+n+'!=="undefined"?'+n+':null')}catch(e){return null}};
 const sp=run('audio',A,3).catch(e=>console.warn('Sound did not load',e));
 await run('mats',get('Mats'),14);say('Loading the building');await run('props',get('Props'),14);say('Loading the people');await run('people',get('People'),14);say('Loading sounds');await Promise.race([sp,new Promise(r=>setTimeout(r,15000))]);await F;
 say('Building Kaveri Nivas');await new Promise(r=>setTimeout(r,30));
 pipe=new Pipeline(R);world=new World(scene);if(world.moon){const c=world.moon.color,y=c.r*.3+c.g*.6+c.b*.1;c.lerp(new THREE.Color(y,y,y),.45)}jw(.15);await new Promise(r=>setTimeout(r,10));arms=new ViewArms(cam);size();world.set(null);
 addEventListener('resize',size);$('#nm').value=$('#nm2').value=store.get('nm','');sw();show('menu');view('home');ready=true;
 // draw both kinds of picture once so the first round does not stutter
 say('Warming up');{let top=0;await warmUp(v=>{top=Math.max(top,v);jw(.15+.85*top);say('Preparing the lights and shadows, '+Math.round(top*100)+'%')})}jw(1);made[opt.q]=1;
 const c=(QS.get('room')||'').toUpperCase().slice(0,5);if(c){view('joinv');$('#cd').value=c}
 try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'])));w.onmessage=tick}catch(e){setInterval(tick,50)}
 clearInterval(ht);document.body.classList.remove('loading');
 if(QS.has('t'))window.__g={get G(){return G},get host(){return host},me,A,world,net,opt,keys,folk,P,get pipe(){return pipe},get arms(){return arms},get aim(){return aim},get pal(){return pal},get hold(){return hold},get skill(){return skill},set skill(v){skill=v},get tube(){return tube},get scl(){return scl},set scl(v){scl=v},ease,set fA(v){fA=v},get fps(){return 1/fA},get noLock(){return noLock},get mode(){return mode},turn,swing,act,useKey,letGo,spaceKey,startSolo,render,get cam(){return cam},R,scene,pings,flush,onEv,goal,store,note,toMenu};frame()}
boot().catch(e=>{document.body.classList.add('loading');$('#lm').textContent='The game could not start. Use a recent Chrome or Edge and turn graphics acceleration on.';$('#lt').textContent='';console.error(e)});
})();
