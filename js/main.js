// Screens, controls, cameras and the main loop. Wrapped so nothing here clashes with the other files.
(()=>{
const store={get:(k,d)=>{try{return localStorage['pc3_'+k]??d}catch(e){return d}},set:(k,v)=>{try{localStorage['pc3_'+k]=v}catch(e){}}};
const CALM=matchMedia('(prefers-reduced-motion: reduce)').matches;   // the computer itself is set to reduce motion
const opt={role:store.get('role','hide'),lvl:store.get('lvl','1'),q:store.get('q','1'),fill:store.get('fill','1'),br:+store.get('br',100),sen:+store.get('sen',100),shk:+store.get('shk',CALM?30:100),mot:+store.get('mot',CALM?20:100),fov:+store.get('fov',0)};
window.opt=opt;   // world.js looks at opt.q
const V=THREE.Vector3,A=new Sound;
let R,pipe,scene,cam,arms,world,G=null,host=null,mode='menu',myId=0,folk={},snaps={},solo=false,busy=false,ready=false;
const keys={},me={x:15,z:11,y:0,vx:0,vz:0,vy:0,yaw:0,pitch:0,sp:0,spot:-1,sneak:false,run:false,slow:0,ey:1.55,bob:0,st:'ok',cd:0,swing:0,tk:-9};
const P={};                       // where everybody else is this frame
const my=()=>G&&G.pl[myId]||null,role=()=>my()?my().role:'watch',alive=()=>UP(my());
const playing=()=>mode==='play'&&G&&(G.ph==='hide'||G.ph==='dark'),killerId=()=>{for(const i in G.pl)if(G.pl[i].role==='seek')return+i;return-1};
// found, or joined in the middle of a round: you look through somebody else's eyes
const watching=()=>role()==='watch'||role()==='hide'&&!alive(),taken=()=>now()-me.tk<TAKEN,TAKEN=2.5;
const eyeOf=()=>watching()&&!taken()?watchId:myId,eyeRole=()=>{const p=G&&G.pl[eyeOf()];return p?p.role:'watch'},eyeSpot=()=>watching()?taken()?-1:G.pl[watchId]?G.pl[watchId].spot:-1:me.spot;
let lit=0,litT=-9,tube=0,adapt=0,shakeCam=0,aim=null,lastRound=0,wantLock=false,noLock=false,watchId=-1,hitFx=0,chase=0,near=99,cutT=0;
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
function put(id,d){const p=host.pos[id],s=host.G.pl[id];if(!p||!s||s.role==='watch'||s.role==='hide'&&!UP(s)){p.lock=now()+.45;return}if(s.spot>=0||s.role==='seek'&&host.G.ph==='hide'){p.yaw=wrap(d[2]);p.pitch=clamp(d[3],-1.5,1.5);return}if((p.lock||0)>now())return;p.x=clamp(d[0],0,W);p.z=clamp(d[1],-3.2,D+3.2);p.yaw=wrap(d[2]);p.pitch=clamp(d[3],-1.5,1.5);p.sp=clamp(d[4],0,7);p.fl=d[5]|0;p.lvl=clamp(d[6],0,1);p.y=clamp(d[7],0,FH+1)}
const makeHost=()=>{past=[];const h=new Host({ev:e=>{if(host&&(e.t==='leave'||e.t==='round'))for(const i in host.pos)if(e.t==='round'||+i===e.by)host.pos[i].lock=now()+(e.t==='round'?.5:.25);net.isHost&&net.all({k:'e',e});onEv(e)}},{lvl:+opt.lvl});h.then=back;return h};
function flush(){if(!host)return;host.dirty=host.dirtySoon=false;host.sentT=now();const g=JSON.parse(JSON.stringify(host.G));if(net.isHost)net.all({k:'G',g});setState(g)}
const act=a=>{a.round=G&&G.round;return host?host.act(0,a):net.tx(net.up,{k:'a',a})};
const flags=()=>(me.run?1:0)|(me.sneak?2:0);
const r3=v=>Math.round(v*1000)/1000,frozen=()=>solo&&(making||!TEST&&playing()&&!free()||!$('#pause').hidden||document.hidden);
let lastT=now();
// where somebody was a moment ago, for judging a hit by what a far-away killer saw
let past=[];const back=(i,s)=>{const L=past.length;if(!L)return null;s=Math.max(s,past[L-1].t-400);let k=L-1;while(k>0&&past[k].t>s)k--;const a=past[k].l.find(r=>r[0]===+i),b=(past[k+1]||past[k]).l.find(r=>r[0]===+i);if(!a||!b)return null;const g=(past[k+1]||past[k]).t-past[k].t,u=g>0?clamp((s-past[k].t)/g,0,1):0;return{x:lerp(a[1],b[1],u),z:lerp(a[2],b[2],u),y:lerp(a[8],b[8],u)}};
// a steady clock in a worker: it keeps running when the host looks at another tab
function tick(){const t=now(),dt=Math.min(.25,t-lastT);lastT=t;if(!ready||mode==='menu'&&!host&&!net.live)return;if(host&&frozen())return;
 const s=role()==='seek',mine=[r3(me.x),r3(me.z),r3(me.yaw),r3(me.pitch),r3(me.sp),flags(),s&&G.ph==='dark'?1:0,r3(me.y)];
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
 world.set({gen:[],gate:G.gate||[],pal:G.pal||[],hatch:null,shut:G.shut,occ,ph:G.ph});
 if(m&&G.round!==lastRound&&G.ph!=='lobby'&&(G.ph!=='end'||mode==='play')){lastRound=G.round;begin()}
 if(m&&m.role==='hide'){me.st=m.st;if(m.spot!==me.spot&&UP(m)){if(m.spot>=0)enter(m.spot);else exitSpot()}}
 if(G.ph==='lobby'&&mode==='play')show('menu');if(mode==='menu')lobby();else squad();
 if(G.ph==='end'&&(!o||o.ph!=='end'))ended()}
function begin(){const s=G.pl[myId].sp||[18,12.8,0,0],k=role()==='seek';Object.assign(me,{x:s[0],z:s[1],yaw:s[2],y:s[3]||0,vy:0,vx:0,vz:0,pitch:0,follow:0,spot:-1,sneak:false,run:false,slow:0,st:my().st,swing:0,strike:0,lunge:0,cd:0,tk:-9,ey:1.55,cnt:0});
 snaps={};pings.length=0;hitFx=chase=0;adapt=.55;watchId=-1;if(G.ph==='dark'&&role()!=='watch')me.follow=now()+1;show('play');$('#end').hidden=$('#pause').hidden=true;sync();$('#log').textContent='';cutT=k?0:1;lock();
 {const n=+store.get('rounds',0),K=k?[['Click','Catch'],['E','Search'],['Esc','Menu']]:[['Shift','Run'],['C','Crouch'],['E','Hide, get out'],['Esc','Menu']];$('#keys').innerHTML=K.map(([a,b])=>'<div><dt><kbd>'+esc(kl(a))+'</kbd></dt><dd>'+b+'</dd></div>').join('');$('#keys').hidden=n>=2||role()==='watch';store.set('rounds',n+1)}
 if(!k)note(role()==='watch'?'Round in progress':'Hide',role()==='watch'?'You join in the next round.':G.ph==='hide'?'One of us is looking for everyone. Do not be found.':'',3)}
function enter(i){const s=SPOTS[i];me.spot=i;me.x=s.px;me.z=s.pz;me.y=s.y;me.vx=me.vz=me.vy=me.sp=0;me.yaw=s.r*Math.PI/2+Math.PI;me.pitch=0;cutT=.55}
function exitSpot(){const s=SPOTS[me.spot];me.spot=-1;if(!s)return;const q=nodeAt(nearFree(s.fx,s.fz,s.y?1:0));me.x=s.fx;me.z=s.fz;me.y=s.y;collide(me,.27);if(!sees(s.fx,s.fz,s.y+1.2,me.x,me.z,s.y+1.2,WBOX)){me.x=q[0];me.z=q[1]}}

// ---------- things that happen
const pings=[],ping=(e,s=1)=>pings.push({x:e.x,z:e.z,y:e.y||0,s,l:2.1}),shake=v=>shakeCam=Math.max(shakeCam,v);
function onEv(e){if(!G||!e)return;const mine=e.by===myId,I=e.id===myId,k=role()==='seek',nm=i=>i===myId?'You':G.pl[i]?G.pl[i].n:'Someone',at=(o,r=14,v=1)=>o?{x:o.x,y:o.y||0,z:o.z,r,v}:{v};
 const who=i=>i===myId&&!watching()?{x:me.x,y:me.y,z:me.z}:where(i)||{x:0,y:0,z:0},T=e.t,vox=(n,i)=>{const p=G.pl[i];return n+(p?FOLK_F[p.o]?'_f':'_m':'')},scr=o=>snd(vox('scream',e.id),o);
 if(T==='noise'){const far=hyp(e.x-me.x,e.z-me.z,((e.y||0)-me.y)*2),n=e.n;
  if(n==='thud'){snd('down',at(e,14,.6));world.fxAt('dust',e.x,(e.y||0)+.05,e.z,8);if(k&&far<22)ping(e)}
  else if(n==='creak'){snd('cupboard',at(e,9,.5));if(k&&far<12)ping(e,.8);else if(mine&&alive()&&!e.moved&&near<9)me.cl=log('Your hiding place creaked.')}}
 else if(T==='round')snd('thunder',{v:.7});
 else if(T==='cut'){snd('blackout',{v:.9});cutT=k?.9:0;if(k)note('Find them','Look inside everything.',2.4);else if(alive())note('Lights out',me.spot>=0?'Stay still.':'He is coming.',2.2,'bad')}
 else if(T==='miss'){if(folk[e.by])folk[e.by].grab=true;if(mine)return;if(eyeOf()===e.by)me.swing=1;snd('swing',at(who(e.by),9,.8))}
 else if(T==='caught'){const q=who(e.id);snd('hit',I?{v:1}:at(q,24));if(I)snd('sting',{v:1});scr(I?{v:.8}:at(q,40,.9));if(folk[e.by])folk[e.by].grab=true;if(folk[e.id]&&SPOTS[e.i]){folk[e.id].out={s:SPOTS[e.i],t:now()};world.open(e.i,3.6)}
  if(I){me.tk=now();me.cx=me.x;me.cz=me.z;me.cy=me.y;me.ch0=me.spot>=0?1.45:me.ey;me.spot=-1;me.st='caught';hitFx=.55;shake(1);watchId=-1}
  else{world.fxAt('blood',q.x,q.y+1.2,q.z,14);if(mine){{const l=Object.values(G.pl).filter(UP).length-(UP(G.pl[e.id])?1:0);note('Found '+nm(e.id),l?l+' still hiding':'',1.9)}me.landed=true;me.stop=.085;me.punch=1;shake(.35)}else if(eyeOf()===e.by)me.swing=1;const l=Object.values(G.pl).filter(UP).length-(UP(G.pl[e.id])?1:0);log('<b>'+esc(nm(e.id))+'</b> was found. '+(l?l+' still hiding.':''))}}
 else if(T==='enter'||T==='leave'||T==='check'){const s=SPOTS[e.i];if(!s)return;const c=T==='check';snd(s.k==='under'?'underbed':'cupboard',at({x:s.fx,y:s.y,z:s.fz},c?14:7,c?1:.6));if(c){world.check(e.i);if(mine)me.ckT=now();if(folk[e.by])folk[e.by].grab=true;if(mine&&!e.hit)log('Empty.')}else{world.open(e.i,.9);world.shake('spot',e.i,.5)}}
 else if(T==='over'){if(e.win==='hide')snd('power',{v:1});snd((e.win==='seek')===k?'win':'lose',{v:.7,delay:.9})}
 else if(T==='left')log('<b>'+esc(e.n)+'</b> left.')}
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
function ended(){const w=G.win,m=my(),k=m&&m.role==='seek',S=Object.values(G.pl).filter(p=>p.role==='hide'),f=S.filter(p=>!UP(p)).length;
 $('#eh').textContent=!m||m.role==='watch'?(w==='seek'?'The seeker wins':'The hiders win'):k?(w==='seek'?'You found them all':'Time ran out'):UP(m)?'You were not found':'You were found';
 $('#ew').textContent=G.why||'';
 const T=$('#et');T.textContent='';for(const[i,p]of Object.entries(G.pl).filter(q=>q[1].role!=='watch').sort((a,b)=>(b[1].role==='seek')-(a[1].role==='seek')||(b[1].foundAt??999)-(a[1].foundAt??999))){const s=p.role==='seek',tr=T.insertRow();tr.className=s?'k':'';[p.n+(+i===myId&&p.n!=='You'?' (you)':''),s?'Seeker, found '+f+' of '+S.length:UP(p)?'Never found':'Found',s?'':clock(p.foundAt??RULE.dark)].forEach((v,j)=>{const c=tr.insertCell();c.textContent=v;if(j===1&&!s&&!UP(p))c.className='bad'})}
 $('#again').hidden=!host;$('#egw').hidden=!!host;$('#eroom').hidden=!host||solo;setTimeout(()=>{if(G&&G.ph==='end'&&mode==='play'){$('#end').hidden=false;$('#pause').hidden=true;$('#note').classList.remove('on');sync();unlock()}},TEST?900:taken()?3400:3000)}

// ---------- screens
function show(m){mode=m;document.body.classList.toggle('m-menu',m==='menu');document.body.classList.toggle('m-play',m==='play');if(m==='menu'){unlock();for(const p of $$('.panel'))p.hidden=true;for(const i of['blood','pulse','flash','hidev','cutto'])fade(i,0);sync()}}
const sync=()=>document.body.classList.toggle('panelled',$$('.panel').some(p=>!p.hidden)),panelled=()=>document.body.classList.contains('panelled');
const view=id=>{for(const v of $$('.view'))v.hidden=v.id!==id;err('')};
let freedAt=-9;   // Chrome refuses to take the mouse again for a moment after Esc: that is not a real refusal
const lock=()=>{wantLock=true;if(TEST)return;const a=!navigator.userActivation||navigator.userActivation.isActive,no=e=>{if(now()-freedAt<1.6){setTimeout(()=>{if(wantLock&&playing()&&!panelled()&&!document.pointerLockElement)lock()},1650-(now()-freedAt)*1000);return}if(a||e&&(e.name==='WrongDocumentError'||e.name==='NotSupportedError'))noLock=true};try{const c=$('#c');if(!c.requestPointerLock){noLock=true;return}const p=c.requestPointerLock();p&&p.catch&&p.catch(no)}catch(e){no(e)}},unlock=()=>{wantLock=false;if(document.pointerLockElement)document.exitPointerLock()};
function pause(){if(!playing())return;$('#pause').hidden=false;$('#pp').textContent=solo?'The round is stopped until you come back.':'The round keeps going while this is open.';$('#pause h2').textContent=solo?'Paused':'Menu';sync();for(const k in keys)keys[k]=false;if(solo&&A.c&&A.c.suspend)A.c.suspend().catch(()=>{})}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)noLock=false;else freedAt=now();if(!document.pointerLockElement&&wantLock&&playing()&&!panelled())pause()});
document.addEventListener('visibilitychange',()=>{for(const k in keys)keys[k]=false;prev=now();if(document.hidden&&solo)pause()});
const err=m=>{$('#err').textContent=m||''};
function toMenu(){net.leave();host=null;G=null;solo=false;lastRound=0;snaps={};lit=0;litT=-9;for(const i in folk)drop(i);dyn(null);world.set(null);more('calm');world.aim(null);aimKey='';show('menu');view('home')}
addEventListener('pagehide',()=>net.leave());
const drop=i=>{folk[i].p.dispose(scene);delete folk[i]};
let noteT=0;function note(h,p,s=2.6,c=''){const b=$('#note');b.className='on '+c;b._chush=undefined;b.children[0].textContent=h;b.children[1].textContent=ks(p)||'';clearTimeout(noteT);noteT=setTimeout(()=>b.classList.remove('on'),Math.min(s,2.8)*1000)}
function log(m){const p=document.createElement('p');p.innerHTML=m;const L=$('#log');L.append(p);while(L.children.length>4)L.firstChild.remove();setTimeout(()=>p.remove(),5200);return p}
function lobby(){const room=net.live&&!solo;if(room){if($('#lobby').hidden)view('lobby')}else{if(!$('#lobby').hidden)view('home');return}if(!G)return;$('#code').textContent=net.code;const u=$('#lst');u.textContent='';const L=Object.entries(G.pl);for(const[i,p]of L){const l=document.createElement('li'),s=document.createElement('small');l.textContent=p.n+(+i===myId&&p.n!=='You'?' (you)':'');s.textContent=p.bot?'Computer':+i===0?'Host':'Ready';l.append(s);u.append(l)}
 $('#hostonly').hidden=!host;$('#waith').hidden=!!host;if(host){const s=$('#sk'),v=s.value||'-1';s.textContent='';for(const[i,n]of[['-1','Take turns'],...L.filter(q=>!q[1].bot).map(([i,p])=>[i,p.n]),['b','A computer player']]){const o=document.createElement('option');o.value=i;o.textContent=n;s.append(o)}s.value=v;if(s.selectedIndex<0)s.value='-1';const no=L.length<2&&opt.fill!=='1';$('#go').disabled=no;$('#go').textContent=no?'Waiting for one more':'Start round'}}
for(const[a,b]of[['#nm','#nm2'],['#nm2','#nm']])$(a).addEventListener('input',()=>$(b).value=$(a).value);
const myName=()=>{const n=cleanName($('#nm').value,'');store.set('nm',n);return n};
async function guard(f){if(busy||!ready)return;busy=true;err('');A.start();try{await f()}catch(e){err(e.message||'Something went wrong. Try again.')}busy=false}
// empty places go to computer players, up to one seeker and four hiders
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
const BINDS=[['KeyW','Forward'],['KeyS','Back'],['KeyA','Left'],['KeyD','Right'],['ShiftLeft','Run'],['KeyC','Crouch'],['KeyE','Hide, search']],bind={};for(const[k]of BINDS)bind[k]=k;
try{const b=JSON.parse(store.get('keys','{}')),v=BINDS.map(([k])=>typeof b[k]==='string'?b[k]:k);if(new Set(v).size===v.length)BINDS.forEach(([k],i)=>bind[k]=v[i])}catch(e){}
const kc=c=>{for(const[k]of BINDS)if(bind[k]===c)return k;return bind[c]&&bind[c]!==c?'':c==='ShiftRight'&&bind.ShiftLeft!=='ShiftLeft'?'':c};
const kn=k=>{const c=bind[k]||k;return c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):{ShiftLeft:'Shift',ShiftRight:'Right Shift',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\',Minus:'-',Equal:'=',Backquote:'`'}[c]||c.replace(/([a-z])([A-Z0-9])/g,'$1 $2')};
// key names inside a label or a sentence
const LAB={'W A S D':['KeyW','KeyA','KeyS','KeyD'],Shift:['ShiftLeft'],C:['KeyC'],E:['KeyE']},kl=t=>LAB[t]?LAB[t].map(kn).join(' '):t,ks=t=>t&&t.replace(/\bE\b/g,kl);
let asking=null;const KB=document.createElement('div');KB.className='keyset';$('#sett .acts').before(KB);
function labels(){for(const k of $$('#howp kbd')){k._k=k._k||k.textContent;k.textContent=kl(k._k)}KB.textContent='';const h=document.createElement('p');h.className='hint';h.textContent=asking?'Press the new key. Esc keeps the old one.':'Keys. Click one to change it.';KB.append(h);for(const[k,n]of BINDS){const b=document.createElement('button'),d=document.createElement('kbd');b.type='button';b.append(n,d);d.textContent=asking===k?'...':kn(k);b.onclick=()=>{asking=asking===k?null:k;labels()};KB.append(b)}if(BINDS.some(([k])=>bind[k]!==k)){const b=document.createElement('button');b.type='button';b.textContent='Usual keys';b.onclick=()=>{for(const[k]of BINDS)bind[k]=k;asking=null;store.set('keys','{}');labels()};KB.append(b)}}
function rebind(e){e.preventDefault();e.stopImmediatePropagation();const c=e.code,k=asking;if(c==='Escape'){asking=null;labels();return}if(!c||/^(Control|Alt|Meta|Arrow|F\d|Tab|Enter|CapsLock|ContextMenu|NumpadEnter)/.test(c))return;
 const o=BINDS.find(([q])=>q!==k&&bind[q]===c);if(o)bind[o[0]]=bind[k];bind[k]=c;asking=null;for(const q in keys)keys[q]=false;store.set('keys',JSON.stringify(bind));labels()}
labels();
addEventListener('keydown',e=>{if(asking){if($('#sett').hidden){asking=null;labels()}else{rebind(e);return}}if(e.target.matches&&e.target.matches('input,select'))return;const code=kc(e.code);
 if(e.code==='Escape'){const p=['#sett','#howp','#credp'].map($).find(p=>!p.hidden);if(p){p.hidden=true;sync();return}if(mode==='play'&&playing()&&!document.pointerLockElement){if($('#pause').hidden)pause();else $('#resume').click()}return}
 if(mode!=='play'||panelled())return;if(!e.ctrlKey&&!e.metaKey&&(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab','KeyF'].includes(e.code)||code!==e.code))e.preventDefault();if(e.repeat||!code)return;keys[code]=true;if(!free())return;
 if(code==='KeyE')useKey();
 if(watching()&&!taken()){if(e.code==='Space'&&solo&&role()==='hide')startRound(soloRole());else if(code==='KeyE'||e.code==='Space')nextWatch()}},true);
addEventListener('keyup',e=>{const code=kc(e.code);keys[e.code]=false;if(code)keys[code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
// a button pressed a moment too early still counts: it is kept for a fifth of a second and tried again
const EARLY=.2;
function again(){const t=now();if(me.qh>t&&swing(true))me.qh=0;if(me.qu>t&&aim){me.qu=0;useKey()}}
function useKey(){if(watching()||!playing())return;if(me.spot>=0){if(now()-(me.inT||0)>.35)act({a:'spot',i:-1});return}if(!aim){me.qu=now()+EARLY;return}
 if(aim.k==='spot'){act({a:'spot',i:aim.i});return}const w=me.cd-now();if(w>0){if(w<EARLY)me.qu=now()+w+.02;return}me.cd=now()+.65;me.swing=1;me.landed=true;act({a:'check',i:aim.i})}
function turn(dx,dy){const k=.0024*opt.sen/100;dx=clamp(dx,-400,400);dy=clamp(dy,-400,400);me.yaw=wrap(me.yaw-dx*k);me.pitch=clamp(me.pitch-dy*k,...lims())}
const lims=()=>role()==='seek'?[-1.45,1.45]:[-1.25,1.05];
let mx=null,myy=0;addEventListener('mousemove',e=>{const dx=noLock&&mx!==null?e.clientX-mx:e.movementX,dy=noLock&&mx!==null?e.clientY-myy:e.movementY;mx=e.clientX;myy=e.clientY;if(free()&&!TEST)turn(dx,dy)});document.addEventListener('mouseenter',e=>{mx=e.clientX;myy=e.clientY});
// arrow keys turn too, and when the browser won't capture the mouse, holding it near an edge keeps turning
function edges(dt){if(!free())return;let x=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0),y=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);if(noLock&&!TEST&&mx!==null){const w=innerWidth,h=innerHeight,a=w*.16,b=h*.12;x+=smooth(a,0,mx)-smooth(w-a,w,mx);y+=smooth(b,0,myy)-smooth(h-b,h,myy)}if(x||y){me.yaw=wrap(me.yaw+x*2.6*dt);me.pitch=clamp(me.pitch+y*1.4*dt,...lims())}}
addEventListener('mousedown',e=>{if(e.button!==0)return;keys.Mouse=true;if(free()){if(watching()){if(!taken())nextWatch()}else if(role()==='seek')swing()}});addEventListener('mouseup',()=>{keys.Mouse=false});
$('#c').addEventListener('click',()=>{if(playing()&&!TEST&&!document.pointerLockElement&&!panelled())lock()});
addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault()});
// a click is a grab at whoever is in front of you. With nobody there, it opens the hiding place you are looking at
function swing(kept){if(role()!=='seek'||G.ph!=='dark')return;const t=now(),w=me.cd-t;if(w>0){if(!kept&&w<EARLY)me.qh=t+w+.02;return}
 if(aim&&!Object.values(P).some((p,i)=>p.role==='hide'&&p.up&&p.spot<0&&same(p.y,me.y)&&hyp(p.x-me.x,p.z-me.z)<RULE.reach+.6&&(p.x-me.x)*-Math.sin(me.yaw)+(p.z-me.z)*-Math.cos(me.yaw)>0)){useKey();return true}
 me.cd=t+.5;me.swing=1;me.lunge=.3;me.landed=false;me.strike=.09;snd('swing',{v:.8});return true}
function nextWatch(){const L=watchList();if(L.length){watchId=L[(L.indexOf(watchId)+1)%L.length];cutT=.35;me.ey=1.55}}
const watchList=()=>[...Object.keys(P).map(Number).filter(i=>G.pl[i]&&UP(G.pl[i])),killerId()].filter(i=>P[i]);

// ---------- what can I use here
function findAim(){if(!playing()||me.spot>=0||watching())return null;const r=role(),f=[-Math.sin(me.yaw),-Math.cos(me.yaw)];if(r==='seek'&&G.ph!=='dark')return null;let best=null;
 const u=r==='hide'?Object.values(G.pl).map(p=>p.spot):[],range=r==='hide'?1.25:1.5;
 for(const s of SPOTS){if(u.includes(s.i)||!canReachSpot(me,s,range))continue;const d=boxDist(s.b,me.x,me.z),dx=clamp(me.x,s.b.x0,s.b.x1)-me.x,dz=clamp(me.z,s.b.z0,s.b.z1)-me.z,m=hyp(dx,dz),c=m>.3?(dx*f[0]+dz*f[1])/m:1;if(c<.45)continue;const q=(1-c)*.9+d*.35;if(!best||q<best.q)best={q,k:r==='hide'?'spot':'check',i:s.i,x:s.x,z:s.z,y:s.y}}
 return best}

// ---------- my own movement
function moveMe(dt){const r=role();me.slow=Math.max(0,me.slow-dt);me.lunge=Math.max(0,(me.lunge||0)-dt);me.stop=Math.max(0,(me.stop||0)-dt);if(!(me.stop>0))me.swing=Math.max(0,me.swing-dt*1.9);
 if(watching())return;edges(dt);
 // back in a round after dropping out: go where the host has you
 if(me.follow>now()){const q=newest(myId);if(q){me.x=q.x;me.z=q.z;me.y=q.y}me.sp=0;me.run=me.sneak=false;return}
 const can=free()&&me.spot<0&&!(r==='seek'&&G.ph==='hide');let ix=0,iz=0;if(can){ix=(keys.KeyD?1:0)-(keys.KeyA?1:0);iz=(keys.KeyS?1:0)-(keys.KeyW?1:0)}
 const m=hyp(ix,iz);me.sneak=!!(r==='hide'&&can&&keys.KeyC);me.run=!!(r==='hide'&&m&&down('ShiftLeft','ShiftRight')&&!me.sneak);
 let S=(r==='seek'?iz>0?SPEED.kill*.72:SPEED.kill:me.sneak?SPEED.crouch:me.run?SPEED.run:SPEED.walk)*(me.slow>0?.5:1);if(me.lunge>0&&!me.landed)S*=1.35;
 let tx=0,tz=0;if(m){const c=Math.cos(me.yaw),s=Math.sin(me.yaw);tx=(ix*c+iz*s)/m*S;tz=(-ix*s+iz*c)/m*S}
 const ac=m?(r==='seek'?9:10):12;me.vx=damp(me.vx,tx,ac,dt);me.vz=damp(me.vz,tz,ac,dt);const ox=me.x,oz=me.z;
 if(me.spot<0){const n=Math.ceil(hyp(me.vx,me.vz)*dt/.1)||1;for(let i=0;i<n;i++){me.x+=me.vx*dt/n;me.z+=me.vz*dt/n;const rad=r==='seek'?.32:.27;collide(me,rad);if(G.shut)collide(me,rad,[SHUTTER])}
  const g=ground(me.x,me.z,me.y);if(me.y-g>.45||me.vy<0){me.vy-=13*dt;me.y+=me.vy*dt;if(me.y<=g){me.y=g;if(me.vy<-3){me.slow=.8;shake(.5);act({a:'noise',n:'thud'})}me.vy=0}}else me.y=damp(me.y,g,20,dt)}
 me.sp=dt>0?damp(me.sp,hyp(me.x-ox,me.z-oz)/dt,18,dt):0;if(me.spot>=0)me.sp=0;
 if(me.strike>0){me.strike-=dt;if(me.strike<=0)act({a:'tag',s:Math.round(performance.now()-off-behind()),p:[r3(me.x),r3(me.z),r3(me.yaw),r3(me.pitch)]})}}

// footsteps
// a step is heard when a foot meets the floor: left at .12 of a stride, right at .62. The killer's own feet follow the dip of his view
const stride=v=>clamp(1.79+(v-2)*.38,1.3,2.9);
function stepped(f,s,dt,own,k,run){if(own){const n=Math.floor((me.bob+.35)/Math.PI);if(n===f.sn)return false;f.sn=n;return true}
 const p=folk[f===me?myId:f.id];if(p&&p.vis&&p.p.ph!==undefined){const n=Math.floor((p.p.ph+.88)%1*2);if(n===f.sn)return false;f.sn=n;return true}
 f.sd=(f.sd||0)+s.sp*dt;const L=k?1.35:run?1.25:.8;if(f.sd<L)return false;f.sd-=L;return true}
function trail(i,s,dt,own){const f=own?me:folk[i],p=G.pl[i];if(f&&!own)f.id=i;if(!f||p.spot>=0||p.role==='hide'&&!UP(p))return;
 if(s.sp<.4){f.sd=.3;return}const k=p.role==='seek',run=s.fl&1;
 if(!stepped(f,s,dt,own,k,run))return;if(!k&&s.fl&2){if(own)snd('step',{v:.07});return}
 const wet=s.y<.5?inCourt(s.x,s.z):s.y>3&&roomAt(s.x,s.z,s.y)==='Terrace',o=own?{v:k?.34:run?.42:.2}:{x:s.x,y:s.y,z:s.z,v:k?1:run?.85:.45,r:k?13:run?10:5};snd(k?'stepkiller':wet?'stepwet':'step',o);if(k&&wet)snd('stepwet',{...o,v:(o.v||.3)*.6});if(wet&&(run||k))world.fxAt('splash',s.x,s.y+.02,s.z,k?6:4)}

// ---------- cameras
// how far a line gets before something solid, 0..1
function reach(ax,ay,az,bx,by,bz,pad){let t=1;const dx=bx-ax,dy=by-ay,dz=bz-az;const one=s=>{if(s.rail||s.tank||s.h-(s.y0||0)<.3)return;let p=pad;if(ax>s.x0-p&&ax<s.x1+p&&az>s.z0-p&&az<s.z1+p&&ay>(s.y0||0)-p&&ay<s.h+p){p=.015;if(ax>s.x0-p&&ax<s.x1+p&&az>s.z0-p&&az<s.z1+p&&ay>(s.y0||0)-p&&ay<s.h+p)return}
  let a=0,b=t;for(const[o,d,l,h]of[[ax,dx,s.x0-p,s.x1+p],[ay,dy,(s.y0||0)-p,s.h+p],[az,dz,s.z0-p,s.z1+p]]){if(Math.abs(d)<1e-7){if(o<l||o>h)return;continue}let u=(l-o)/d,v=(h-o)/d;if(u>v)[u,v]=[v,u];if(u>a)a=u;if(v<b)b=v;if(a>=b)return}if(a<t)t=a};
 for(const s of SOLID)one(s);for(const s of SLAB)one(s);for(const s of DYN)one(s);if(G&&G.shut)one(SHUTTER);return t}
const fwd=new V,lookM=new THREE.Matrix4,lookQ=new THREE.Quaternion,lookV=new V,UPV=new V(0,1,0);
// hiding: you look out from inside. The cupboard's own doors make way for a slatted pair you can see through
let slats=null;
function inside(t){const s=SPOTS[eyeSpot()],b=Math.sin(t*1.5)*.006;if(s.k==='under')cam.position.set(s.x+s.f[0]*.16,s.y+.47+b,s.z+s.f[1]*.16);else cam.position.set(s.x+s.f[0]*.02,s.y+1.37+b,s.z+s.f[1]*.02)}
function hidden(warm){const i=mode==='play'&&G?eyeSpot():-1,c=i>=0&&SPOTS[i].k!=='under';if(world.sp)world.sp.forEach((o,j)=>{if(o.d)for(const d of o.d)d.visible=!(c&&j===i)});
 if((c||warm)&&!slats){slats=new THREE.Group;const m=new THREE.MeshBasicMaterial({color:new THREE.Color(.0022,.0026,.0028)}),e=new THREE.MeshBasicMaterial({color:new THREE.Color(.012,.0135,.0145)}),bx=(x,y,w,h,d,q)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),q||m);o.position.set(x,y,.3);slats.add(o);return o};slats.e=e;slats.m=m;bx(0,.6,.96,1.0,.02);bx(0,1.82,.96,.14,.02);for(const x of[-.45,0,.45])bx(x,1.43,x?.07:.026,.68,.024);for(let k=0;k<9;k++){const o=bx(0,1.165+k*.068,.94,.016,.01,e);o.rotation.x=.5}const dk=new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.86,depthWrite:false,side:THREE.DoubleSide}),pl=(w,h,x,y,z,rx,ry)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),dk);o.position.set(x,y,z);o.rotation.set(rx,ry,0);slats.add(o)};pl(.92,1.74,0,1.02,-.2,0,0);for(const x of[-.44,.44])pl(.5,1.74,x,1.02,.05,0,Math.PI/2);for(const y of[.15,1.72])pl(.92,.5,0,y,.05,Math.PI/2,0);scene.add(slats)}
 {const nr=c?.2:.05;if(cam.near!==nr){cam.near=nr;cam.updateProjectionMatrix()}}   // the hanger is right in front of the eyes
 if(slats){slats.visible=c;if(c){const s=SPOTS[i];slats.position.set(s.x,s.y,s.z);slats.rotation.y=s.r*Math.PI/2}}}
// always through somebody's eyes: your own, or after you are found, those of whoever you watch
function camera(dt,t){shakeCam=Math.max(0,shakeCam-dt*1.7);cutT=Math.max(0,cutT-dt*1.1);const sh=shakeCam*shakeCam*opt.shk/100,mo=opt.mot/100;let fov=74+opt.fov,roll=0,dip=0;
 if(watching()&&taken()){caughtCam(dt,sh);return}
 let r=role(),fl=me.sneak?2:0,run=me.run;
 if(watching()){const W=watchList();if(!W.includes(watchId)){watchId=W[0]??-1;me.vr=0}const q=P[watchId];if(!q)return;r=G.pl[watchId].role;fl=q.fl&2;run=q.fl&1;me.x=q.x;me.y=q.y;me.z=q.z;me.sp=q.sp;if(me.vr!==watchId){me.vr=watchId;me.yaw=q.yaw;me.pitch=q.pitch}me.yaw=wrap(me.yaw+wrap(q.yaw-me.yaw)*(1-Math.exp(-12*dt)));me.pitch=damp(me.pitch,q.pitch,9,dt)}else me.vr=-1;
 const k=r==='seek',spot=eyeSpot();
 if(spot>=0){inside(t);if(watching()){const s=SPOTS[spot];me.yaw=s.r*Math.PI/2+Math.PI;me.pitch=0}fov=72+opt.fov}
 else{me.ey=damp(me.ey,k?1.76:fl?.95:1.55,9,dt);me.bob+=dt*me.sp/stride(me.sp)*TAU;me.punch=Math.max(0,(me.punch||0)-dt*5);
  const w=clamp(me.sp/(k?4.6:4),0,1)*mo,b=Math.sin(me.bob)*.03*w,u=Math.abs(Math.cos(me.bob))*(k?.045:run?.05:.03)*w,br=Math.sin(t*1.6)*.004*(1-w)*mo;
  cam.position.set(me.x+Math.cos(me.yaw)*b,me.y+me.ey-u+br,me.z-Math.sin(me.yaw)*b);roll=-b*.22;fov=(k?78:74)+opt.fov+(me.lunge>0||run?4*mo:0);if(k)dip=-(me.punch||0)*(me.punch||0)*.03*opt.shk/100}
 cam.rotation.set(me.pitch+dip+(Math.random()-.5)*.07*sh,me.yaw+(Math.random()-.5)*.07*sh,roll+(Math.random()-.5)*.03*sh,'YXZ');if(Math.abs(cam.fov-fov)>.04){cam.fov=dt>0?damp(cam.fov,fov,7,dt):fov;cam.updateProjectionMatrix()}}
// found: he is right in front of you. Your head is pulled round to his face, then you drop
function caughtCam(dt,sh){const e=now()-me.tk,q=P[killerId()],f=smooth(1.05,1.75,e);cam.position.set(me.cx,me.cy+lerp(me.ch0,.34,f*f),me.cz);
 if(q){lookV.set(q.x,q.y+1.9-f*.25,q.z);lookM.lookAt(cam.position,lookV,UPV);lookQ.setFromRotationMatrix(lookM);cam.quaternion.slerp(lookQ,1-Math.exp(-(e<.5?16:7)*dt))}
 cam.rotateZ(f*.012+(Math.random()-.5)*.05*sh);cam.rotateX((Math.random()-.5)*.05*sh);me.yaw=Math.atan2(-(lookV.x-me.cx),-(lookV.z-me.cz));if(Math.abs(cam.fov-62)>.1){cam.fov=damp(cam.fov,62,6,dt);cam.updateProjectionMatrix()}}
// where he stands while that happens: close, on the side he really came from, on open floor
function loom(){const i=killerId(),q=P[i];if(!q||!watching()||!taken())return;const a0=Math.atan2(q.x-me.cx,q.z-me.cz);if(me.la===undefined||me.lt!==me.tk){me.lt=me.tk;let b=-1;for(let n=0;n<16;n++){const a=a0+(n%2?1:-1)*Math.ceil(n/2)*TAU/16,x=me.cx+Math.sin(a)*.95,z=me.cz+Math.cos(a)*.95,o={x,z,y:me.cy};collide(o,.24);const s=1-n*.03-hyp(o.x-x,o.z-z)*3+(sees(me.cx,me.cz,me.cy+1.3,o.x,o.z,me.cy+1.3)?0:-2);if(s>b||n===0){b=s;me.la=a}}}
 q.x=me.cx+Math.sin(me.la)*.95;q.z=me.cz+Math.cos(me.la)*.95;q.y=me.cy;q.yaw=me.la;q.pitch=0;q.sp=0;q.fl=0}
// menu: a few slow shots through the building while he walks his round on the far side
const SHOTS=[{a:[9.3,1.45,8.7],b:[10.4,1.5,8.5],l:[24,1.2,8.0],l2:[24,1.25,8.1],w:[[13,8.8],[25,8.2]]},{a:[9.1,1.55,.9],b:[8.7,1.5,1.5],l:[2.2,1.05,4.6],l2:[1.6,1.1,4.4],w:[[2.5,6.35],[8.8,6.35]]},{a:[11.2,1.5,16],b:[12.4,1.5,15.6],l:[22,1.9,12.4],l2:[22,1.8,12],w:[[13,10.3],[24,10.3]]}],SHL=19;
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
 // the building's lights: failing while everyone hides, dead for the search, back on at the end
 const a=t-litT;let flick=0;if(!on){const c=t%23;flick=c>9&&c<9.5?[.7,0,.9,.2,.6][Math.floor((c-9)*10)]||0:0}
 const wait=on&&G.ph==='hide';
 tube=wait?(.5+.06*Math.sin(t*50))*(Math.sin(t*1.3)+Math.sin(t*3.7)>1.45?.2:1)*smooth(0,1.2,a)*(G.t<2.2&&Math.sin(t*41)>0?.3:1):lit?(a<.05?.8:a<.12?.05:a<.2?1:a<.27?.25:a>2.1?(Math.sin(t*61)>.1?1:.3):1):on?(a<.06?.5:a<.12?0:a<.16?.35:a<.6?.12*(1-(a-.16)/.44):0):flick;document.body.classList.toggle('dark',tube<.3);document.body.classList.toggle('nolock',noLock&&!TEST);
 if(on)moveMe(dt);
 for(const i in P)delete P[i];
 if(G)for(const i in folk)if(i!=='m'&&(!G.pl[i]||folk[i].key!==keyOf(G.pl[i])))drop(i);
 if(on&&folk.m)drop('m');
 if(on)for(const i in G.pl){if(+i===myId&&!watching())continue;const s=where(i);if(s){s.role=G.pl[i].role;s.up=UP(G.pl[i]);s.spot=G.pl[i].spot;P[i]=s}}if(on)loom();
 if(on)people(dt,t);else if(!G||mode==='menu'){const f=folk.m||(folk.m={p:new Person(scene,0,true)});f.p.update(dt,t,menuS,true)}
 aim=on?findAim():null;
 if(on&&free())again();
 if(on)camera(dt,t);else menuCam(t);hidden();
 // how the killer near me changes the picture
 const K=on?killerId():-1,kp=K===myId?me:P[K];near=99;const live=on&&G.ph==='dark'&&!watching();
 if(live&&role()==='hide'&&kp)near=hyp(kp.x-me.x,kp.z-me.z,(kp.y-me.y)*3.5);
 let ch=0;if(live&&kp){if(role()==='hide'){if(near<11&&me.spot<0&&(me.run||near<6)&&sees2(kp,me))ch=1}else for(const i in P){const p=P[i];if(p.role==='hide'&&p.up&&p.spot<0&&p.fl&1&&same(p.y,me.y)&&hyp(p.x-me.x,p.z-me.z)<13&&(p.x-me.x)*-Math.sin(me.yaw)+(p.z-me.z)*-Math.cos(me.yaw)>0&&sees2(p,me))ch=1}}
 me.ch=ch?2.5:Math.max(0,(me.ch||0)-dt);chase=damp(chase,me.ch>0?1:0,me.ch>0?2.2:.8,dt);hitFx=Math.max(0,hitFx-dt*1.5);
 light(dt,t,on);
 const crowd=Object.values(P);if(on&&!watching())crowd.push(me);if(!on)crowd.push(menuS);world.update(dt,t,tube,crowd);
 if(on)marks(t);
 pipe.render(scene,cam,{t,dt,torch:me.spill&&on?[world.torch[0]]:world.torch,moon:world.moon,dark:LU.uDark?LU.uDark.value:0,tube,hurt:clamp(hitFx*.6,0,1),chase,lamps:world.lamps||[],water:world.water||null,bright:opt.br/100,beam:on&&eyeRole()==='seek'?.38:on?.65:.42,exposure:on&&eyeRole()!=='seek'?1.7-.7*tube:1});
 sound(t,dt,on);if(on)hud(t,dt)}
const keyOf=p=>p.o+(p.role==='seek'?'k':'');
function people(dt,t){const seen=eyeOf();
 for(const i of Object.keys(G.pl).map(Number)){const p=G.pl[i],own=i===myId&&!watching(),f=folk[i]||(folk[i]={key:keyOf(p),p:new Person(scene,p.o,p.role==='seek')}),s=own?{x:me.x,y:me.y,z:me.z,yaw:me.yaw,pitch:me.pitch,sp:me.sp,fl:flags(),lvl:0}:P[i];
  if(!s){f.p.g.visible=false;continue}
  // dragged out of a hiding place: seen inside it for a moment, then down on the floor in front
  let st=p.st==='caught'?'dead':'ok';const o=f.out;if(o&&p.st==='caught'){const a=now()-o.t,k=smooth(1.0,1.8,a),q=o.s;if(a<60){s.x=lerp(q.px,q.fx,k*.8);s.z=lerp(q.pz,q.fz,k*.8);s.yaw=Math.atan2(-q.f[0],-q.f[1]);s.y=q.y;if(a<1.05){st='ok';s.fl=q.k==='under'?2:0;s.sp=0;s.froze=1}}}else if(o&&now()-o.t>3)f.out=null;if(p.role!=='watch')trail(i,s,dt,own);
  // you never see your own body, nor that of whoever you are looking through
  const vis=p.role!=='watch'&&p.spot<0&&i!==seen;
  f.p.update(dt,t,{...s,st,ac:'',grab:!!f.grab,carry:false,carrier:null,hook:null,hid:p.spot>=0,stun:0},vis);f.grab=false;f.vis=vis}}
const td=new V,tr=new V;let expo=1;
function light(dt,t,on){const sk=on&&eyeRole()==='seek',wk=sk,B=1,dk=1-tube;adapt=tube>.4?Math.max(0,adapt-dt*2.4):Math.min(1,adapt+dt*.4);const ea=sk?0:.62+.28*adapt;
 lu('uDark',wk?1-tube:0);lu('uTube',tube*1.05);lu('uLamp',sk?tube*.4:.8);lu('uMoon',(tube*.25+dk*ea*(on?.98:1.1))*B);const am=(dk*ea*(on?.11:.07)+tube*.03)*B;if(LU.uAmb)LU.uAmb.value.setRGB(am*1.08,am,am*.86);if(LU.uRim)LU.uRim.value=(dk*ea*.45+tube*.08)*B;
 if(world.moon)world.moon.intensity=(tube*.25+dk*ea*2.1)*B;
 const L=[];if(sk&&G.ph!=='end')L.push({mine:1,d:-1,lvl:G.ph==='dark'?1:0});if(!on)L.push({p:folk.m&&folk.m.p,lvl:.9,d:0});else for(const i in P)if(+i!==eyeOf()&&G.pl[i].role==='seek'&&P[i].lvl>0&&folk[i])L.push({p:folk[i].p,lvl:P[i].lvl,d:hyp(P[i].x-me.x,P[i].z-me.z,(P[i].y-me.y)*2)});L.sort((a,b)=>a.d-b.d);
 if(LU.uNear)LU.uNear.value.set(cam.position.x,cam.position.y-.25,cam.position.z,sk&&L.length?(.09*L[0].lvl)*dk*Math.sqrt(B):0);
 if(LU.uNear&&on&&watching()&&taken()){const e=now()-me.tk;LU.uNear.value.set(cam.position.x,cam.position.y+.12,cam.position.z,.95*smooth(0,.1,e)*smooth(2.3,1.5,e))}
 // an old torch: a loose contact makes it dip now and then
 const n=Math.sin(t*1.7)+Math.sin(t*2.93+1)+Math.sin(t*.61),dip=n>2.35?(Math.sin(t*47)>0?.45:.85):1,fl=dip*(1+.025*Math.sin(t*23)+.02*Math.sin(t*37));
 const spill=sk&&L.length===1&&L[0].mine;if(sk){const q=cam.position,a=7*reach(q.x,q.y,q.z,q.x+td.x*7,q.y+td.y*7,q.z+td.z*7,.02);me.ahead=damp(me.ahead||3,clamp(a,.8,5),8,dt);expo=damp(expo,clamp(.1+Math.pow(a/4.6,1.25),.13,1.75),7,dt)}
 if(spill)L.push({mine:1,lvl:L[0].lvl*.2,wide:1});me.spill=spill;
 (world.torch||[]).forEach((l,i)=>{const o=L[i];const u=l.userData;if(u.ang===undefined){u.ang=l.angle;u.pen=l.penumbra}const wa=o&&o.wide?1.02:o&&o.mine?Math.max(u.ang,.47):u.ang,wp=o&&o.wide?1:o&&o.mine?.85:u.pen;if(l.angle!==wa){l.angle=wa;l.penumbra=wp}if(!o||!o.p&&!o.mine){l.intensity=0;l.shadow.autoUpdate=false;return}if(o.wide){l.shadow.autoUpdate=false;l.shadow.needsUpdate=(me.fr=(me.fr|0)+1)%3===0}else l.shadow.autoUpdate=true;const base=l.userData.base??(l.userData.base=l.userData.power||60);l.intensity=base*o.lvl*fl*(1-tube*.6)*(o.mine?Math.sqrt(B)*expo:1);
  if(o.mine){fwd.set(0,-.03,-1).applyQuaternion(cam.quaternion);if(td.lengthSq()<.5)td.copy(fwd);td.lerp(fwd,1-Math.exp(-13*dt)).normalize();const lens=arms&&arms.lens;tr.set(-.17,-.13,-.12).applyQuaternion(cam.quaternion);l.position.copy(cam.position).add(tr);const k=reach(cam.position.x,cam.position.y,cam.position.z,l.position.x,l.position.y,l.position.z,.05);if(k<1)l.position.lerpVectors(cam.position,l.position,k*.8);l.target.position.copy(cam.position).addScaledVector(td,me.ahead||4)}
  else{l.position.copy(o.p.mz);l.target.position.copy(o.p.mz).addScaledVector(o.p.dir,8)}if(!l.target.parent)scene.add(l.target)});
 if(arms){const v=sk&&G.ph==='dark';if(arms.g){arms.g.visible=v;const w=Math.tan(cam.fov*Math.PI/360)/.81;arms.g.scale.set(w,w,1)}arms.update(me.stop>0?dt*.06:dt,t,{sp:me.sp,bob:me.bob,mot:opt.mot/100,swing:me.swing,carry:false,stun:0,on:v,pitch:me.pitch})}}

// ---------- the highlight on the hiding place in front of you
function marks(){world.aim(aim?'spot':null,aim?aim.i:0)}

// ---------- sound that follows the scene
let hb=0,beat=0,thunder=20,kb=3,br=0,lastSting=-99;const more=(f,...a)=>{try{if(A[f])A[f](...a)}catch(e){if(TEST)console.warn(f+' '+e.message)}};
function sound(t,dt,on){beat=Math.max(0,beat-dt*2.6);if(!A.ready)return;const own=on&&!watching(),sv=own&&role()==='hide',e=A.ear;if(e){e.x=sv?me.x:cam.position.x;e.y=sv?me.y:Math.max(0,cam.position.y-1.6);e.z=sv?me.z:cam.position.z;e.yaw=on?me.yaw:cam.rotation.y}
 const x=on?me.x:cam.position.x,z=on?me.z:cam.position.z,y=on?me.y:0,out=inCourt(x,z)&&y<2||y>3&&roomAt(x,z,y)==='Terrace',near2=!out&&y<2&&x>7&&x<29&&z>6&&z<20;more('place',{outdoor:out?1:near2?.45:.12,room:out?.15:near2?.6:1});
 const dg=sv&&G.ph==='dark'?smooth(12,2.5,near):0,hs=dg>(me.hs||0)?me.hs=damp(me.hs||0,dg,2.5,dt):me.hs=damp(me.hs||0,dg,.35,dt),live=on&&G.ph!=='end';
 loop('chase',live?chase:0,.6);loop('drone',live?.16+dg*.3:.2,.8);more('hush',hs);loop('rain',1-.4*hs,.6);loop('drips',(out?.1:.4)*(1-.85*hs),.8);   // the night goes quiet when he is close, and takes its time to come back
 loop('hum',tube*.45,.04);loop('torchbuzz',live&&own&&role()==='seek'&&G.ph==='dark'?.12:0,.3);more('ambience',live?1:.6);
 more('gens',[]);
 const tk=G&&G.ph==='dark'&&sv?dg:0;if(A.terror)A.terror(tk);if(tk>.04){hb-=dt;if(hb<=0){hb=lerp(1.12,.4,Math.pow(tk,.8));if(!A.terror)snd('heart',{v:.2+tk*.8});beat=.3+tk*.7}}
 if(tk>0&&near<10){kb-=dt;const k=P[killerId()];if(kb<0&&k){kb=3.2+Math.random()*2;snd('killerbreath',{x:k.x,y:k.y,z:k.z,v:.9})}
  if(k&&near<6&&t-lastSting>30&&me.spot<0&&(k.x-me.x)*-Math.sin(me.yaw)+(k.z-me.z)*-Math.cos(me.yaw)>near*.5&&sees2(k,me)){lastSting=t;snd('sting',{v:.7})}}
 if(sv&&alive()&&G.ph==='dark'){br-=dt*(me.run?1:me.spot>=0&&near<7?.8:0);if(br<0){br=2.6;snd('breath',{v:me.run?.5:.35})}}
 thunder-=dt;if(thunder<0){thunder=26+Math.random()*44;snd('thunder',{v:.3+Math.random()*.4,pitch:.85+Math.random()*.3})}}

// ---------- head-up display
const left=()=>Math.max(0,G.t-(host?0:now()-G.at));
const setT=(e,v)=>{if(e._v!==v){e._v=v;e.textContent=v}},disp=(e,v)=>{if(e._d!==v){e._d=v;e.style.display=v?'block':'none'}},cls=(e,c,v)=>{const k='_c'+c;if(e[k]!==!!v){e[k]=!!v;e.classList.toggle(c,!!v)}};
const _f={};function fade(id,v){v=Math.round(v*100)/100;if(_f[id]!==v){_f[id]=v;$('#'+id).style.opacity=v}}
const IC={ok:'<circle cx="16" cy="9" r="4.500"/><path d="M6.500 28c0-7 3.500-11 9.500-11s9.500 4 9.500 11"/>',caught:'<path d="M9 29v-6c-3-2-4-5-4-8 0-6 5-11 11-11s11 5 11 11c0 3-1 6-4 8v6zM11 13l4 4M15 13l-4 4M18 13l4 4M22 13l-4 4"/>',watch:'<path d="M3 16c4-6 8-8 13-8s9 2 13 8c-4 6-8 8-13 8s-9-2-13-8z"/><circle cx="16" cy="16" r="3.500"/>'};
function squad(){const u=$('#who'),L=Object.entries(G.pl).filter(q=>q[1].role!=='seek').sort((a,b)=>(+b[0]===myId)-(+a[0]===myId)||a[0]-b[0]),k=L.map(([i,p])=>[i,p.n,p.role,p.st,p.foundAt].join()).join('|');if(u._k===k)return;u._k=k;u.textContent='';
 for(const[i,p]of L){const l=document.createElement('li'),st=p.role==='watch'?'watch':p.st==='caught'?'caught':'ok';l.className=st;l.innerHTML=`<svg viewBox="0 0 32 32">${IC[st]}</svg><p>${esc(p.n)}<small></small></p>`;l.querySelector('small').textContent=st==='ok'?'Still hiding':st==='caught'?'Found':'Next round';u.append(l)}}
const floorOf=y=>y>2?1:0,dist=(q)=>hyp(q.x-me.x,q.z-me.z)+Math.abs(floorOf(q.y||0)-floorOf(me.y))*40,nearest=L=>L.reduce((b,q)=>!b||dist(q)<dist(b)?q:b,null);
const placeOf=q=>{const n=roomAt(q.x,q.z,q.y||0),f=floorOf(q.y||0)-floorOf(me.y),d=hyp(q.x-me.x,q.z-me.z);return n+(f>0?', above you. Take the stairs up.':f<0?', below you. Take the stairs down.':d<2.5?', right here':', '+Math.round(d)+' m')};
// one plain line that says what to do now, and where
function goal(){const r=role(),n=Object.values(G.pl).filter(UP).length;
 if(G.ph==='end')return['The round is over',''];
 if(r==='watch')return['Watching this round','Click to follow someone else. You join in the next round.'];
 if(r==='seek')return G.ph==='hide'?['They are hiding','You can only listen.']:['Find '+(n===1?'the last hider':n+' hiders'),'Open cupboards and toilets, look under tables. Click to catch anyone you see.'];
 if(!alive())return['You were found',solo?'Space starts a new round. Click to watch someone else.':'Click to watch someone else.'];
 if(me.spot>=0)return G.ph==='dark'&&near<6?['He is close','Do not get out now.',null,1]:['You are hidden',G.ph==='hide'?'Stay here until the lights come back.':'It creaks now and then. You can move when he is far away.'];
 if(G.ph==='hide'){const u=Object.values(G.pl).map(p=>p.spot),s=SPOTS.filter(s=>!u.includes(s.i)&&floorOf(s.y)===floorOf(me.y)).reduce((b,s)=>!b||dist(s)<dist(b)?s:b,null);return['Find a place to hide',s?'Nearest '+({under:'table: ',stall:'toilet: '}[s.k]||'cupboard: ')+placeOf({x:s.fx,z:s.fz,y:s.y}):'',s&&{x:s.fx,z:s.fz}]}
 return near<8?['He is close. Stay out of his light','Crouch behind something, or run.',null,1]:['Stay hidden until the lights come back','Get in somewhere, or crouch in the dark.']}
// first-round tips: each shows once, ever, for its side
const TIPS=[['h1','hide','W A S D','Move. The mouse looks around.',()=>1],['h2','hide','E','Get in. You can see out, and he has to open it to find you.',()=>aim,1],['h3','hide','E','Get out again, if you want to move somewhere better.',()=>me.spot>=0&&me.tt>12],['h4','hide','C','Crouch. You are lower and your steps make no sound.',()=>G.ph==='dark'&&me.spot<0],['h5','hide','Shift','Run. He can hear it.',()=>me.tt>9&&me.spot<0],
 ['c1','seek','W A S D','Move. Your torch is all you can see by.',()=>G.ph==='dark'],['c2','seek','E','Search it. Someone may be inside.',()=>aim,1],['c3','seek','Click','Catch them. One touch is enough.',()=>Object.values(P).some(p=>p.role==='hide'&&p.up&&p.spot<0&&hyp(p.x-me.x,p.z-me.z)<9&&sees2(p,me)),1],['c4','seek','','An orange arc shows where a sound came from.',()=>pings.length]];
let tipT=0,tipGap=0,tipIn=false;function tips(dt){if((me.spot>=0)!==tipIn){tipIn=me.spot>=0;tipT=0;tipGap=Math.max(tipGap>3?0:tipGap,1.5)}me.tt=(me.lr===G.round?me.tt||0:0)+dt;me.lr=G.round;tipT-=dt;tipGap-=dt;const e=$('#tip');const r=role(),bad=!playing()||watching(),fit=q=>q[1]===r&&!store.get('tip_'+q[0],0)&&q[4]();if(bad)tipT=0;const hot=bad?null:TIPS.find(q=>q[5]&&fit(q));if(tipT>0&&!hot)return;cls(e,'on',false);if(bad||!hot&&tipGap>0)return;const q=hot||TIPS.find(fit);if(!q)return;store.set('tip_'+q[0],1);e.children[0].textContent=kl(q[2]);e.children[1].textContent=q[3];cls(e,'on',true);tipT=6;tipGap=7}
const USE={spot:i=>({under:'Hide under the table',stall:'Hide in the toilet'}[SPOTS[i].k]||'Hide in the cupboard'),check:i=>({under:'Look under the table',stall:'Open the toilet door'}[SPOTS[i].k]||'Open the cupboard')};
const fxC=$('#fx'),fg=fxC.getContext('2d');let fxW=0,fxOn=false;
function hud(t,dt){const r=role(),g=goal(),W2=watching(),T=left(),cnt=r==='seek'&&G.ph==='hide';
 setT($('#side'),r==='seek'?'Seeker':r==='watch'?'Watching':W2?!taken()&&G.pl[watchId]?'Watching '+G.pl[watchId].n+(G.pl[watchId].role==='seek'?', the seeker':''):'':'Hider');setT($('#gm'),g[0]);cls($('#gm'),'hot',g[3]);setT($('#gd').lastElementChild,ks(g[1])||'');const ar=$('#garr');disp(ar,!!g[2]);if(g[2]){const an=Math.atan2(-(g[2].x-me.x),-(g[2].z-me.z))-me.yaw;ar.style.transform=`rotate(${(-an*57.3).toFixed(0)}deg)`}
 disp($('#eg'),playing()&&!cnt);setT($('#eg span'),G.ph==='hide'?'He starts looking in':r==='seek'?'Time left to find them':'Lights come back in');setT($('#eg time'),clock(T));cls($('#eg'),'low',T<(G.ph==='hide'?6:31));cls($('#keys'),'obscured',W2);
 disp($('#count'),cnt);if(cnt)setT($('#count time'),String(Math.ceil(T)));if(G.ph==='hide'&&T<5.5&&Math.ceil(T)!==me.cnt){me.cnt=Math.ceil(T);snd('click',{v:.5})}
 // what E does here
 let u='';if(playing()&&!W2)u=me.spot>=0?'Get out':aim&&now()-(me.ckT||-9)>1.3?USE[aim.k](aim.i):'';const U=$('#u1');cls($('#use'),'low',me.spot>=0);cls($('#use'),'dim',me.spot>=0&&near<10);if(me.cl&&(me.spot<0||W2)){me.cl.remove();me.cl=null}
 if(slats&&slats.visible){const k=smooth(8,1.6,near);slats.e.color.setRGB(.012+.07*k,.0135+.05*k,.0145+.028*k);slats.m.color.setRGB(.0022+.006*k,.0026+.0045*k,.0028+.003*k)}
 if(playing()&&!free()&&!panelled()){cls(U,'on',true);setT(U.children[1],'');setT(U.querySelector('p'),'Click to take control')}
 else{cls(U,'on',!!u);if(u){setT(U.children[1],kl('E'));setT(U.querySelector('p'),u)}}
 cls($('#note'),'hush',!!u&&me.spot<0&&r==='hide');cls($('#dot'),'on',!!aim);disp($('#dot'),playing()&&!W2&&me.spot<0&&!cnt);
 document.body.classList.toggle('unheld',playing()&&!free()&&!panelled());
 const e=now()-me.tk,end=W2&&taken()?Math.max(smooth(1.6,2.15,e)*smooth(2.5,2.3,e)):0;
 fade('blood',clamp(hitFx*.4+(W2&&taken()?.5:0),0,1));fade('flash',hitFx*hitFx);fade('pulse',clamp(beat+chase*.15,0,1));fade('hidev',eyeSpot()>=0?1:0);fade('cutto',cnt?1:Math.max(cutT>0?smooth(0,1,cutT):0,end));
 tips(dt);draw(t,dt)}
// noise directions and the timing dial, drawn sharp at any screen size
function draw(t,dt){const any=pings.length;if(!any&&!fxOn)return;const dpr=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;if(fxC.width!==Math.round(w*dpr)||fxC.height!==Math.round(h*dpr)){fxC.width=Math.round(w*dpr);fxC.height=Math.round(h*dpr)}fg.setTransform(dpr,0,0,dpr,0,0);fg.clearRect(0,0,w,h);fxOn=!!any;if(!any)return;
 for(let i=pings.length-1;i>=0;i--){const q=pings[i];q.l-=dt;if(q.l<=0){pings.splice(i,1);continue}const an=wrap(Math.atan2(-(q.x-me.x),-(q.z-me.z))-me.yaw),c=-Math.PI/2-an,al=Math.min(1,q.l*.9)*.9,R0=Math.min(w,h)*.37,o=(2.1-q.l);fg.lineCap='butt';
  for(let j=0;j<3;j++){const a=al*(1-j*.3)*clamp(o*7-j,0,1);fg.strokeStyle=`rgba(224,146,78,${a})`;fg.lineWidth=(4-j)*q.s;const d=(.13-j*.028)*q.s;fg.beginPath();fg.arc(w/2,h/2,R0+j*9*q.s,c-d,c+d);fg.stroke()}
  const up=q.y-me.y;if(Math.abs(up)>1.5){const x=w/2+Math.cos(c)*(R0-20),y=h/2+Math.sin(c)*(R0-20),s=up>0?-1:1;fg.fillStyle=`rgba(224,146,78,${al})`;fg.beginPath();fg.moveTo(x-6,y-3*s);fg.lineTo(x+6,y-3*s);fg.lineTo(x,y+5*s);fg.fill()}}
 }
// dried blood creeping in from the edges, painted once
function paintBlood(){const c=$('#blood'),w=c.width=960,h=c.height=540,g=c.getContext('2d'),I=g.createImageData(w,h),r=rng(77),N=(n)=>{const a=new Float32Array((n+2)*(n+2));for(let i=0;i<a.length;i++)a[i]=r();return(x,y)=>{x*=n;y*=n;const i=x|0,j=y|0,u=smooth(0,1,x-i),v=smooth(0,1,y-j),k=j*(n+2)+i;return lerp(lerp(a[k],a[k+1],u),lerp(a[k+n+2],a[k+n+3],u),v)}},n1=N(7),n2=N(19),n3=N(60),n4=N(170);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,e=Math.min(Math.min(u,1-u)*1.55,Math.min(v,1-v)*1.1),n=n1(u,v)*.5+n2(u,v)*.27+n3(u,v)*.15+n4(u,v)*.08,k=smooth(.13,-.1,e-(n-.4)*.42),d=clamp(k*(.55+n*.7),0,1),o=(y*w+x)*4;I.data[o]=38+34*n3(u,v)*(1-k*.6);I.data[o+1]=3;I.data[o+2]=2;I.data[o+3]=d*235}g.putImageData(I,0,0);
 for(let i=0;i<110;i++){const s=r()*4|0,q=r(),d=Math.pow(r(),1.6)*.13,x=s<2?q*w:s===2?d*w*.7:w-d*w*.7,y=s===0?d*h:s===1?h-d*h:q*h;g.fillStyle=`rgba(${34+r()*18|0},3,2,${.35+r()*.4})`;g.beginPath();g.ellipse(x,y,.5+r()*1.6,.5+r()*2.2,r()*3,0,TAU);g.fill()}}
function size(){const w=innerWidth,h=innerHeight,q=+opt.q,pr=Math.min(devicePixelRatio||1,[.7,1,1.5][q])*scl;R.setPixelRatio(1);const W3=Math.max(320,Math.round(w*pr)),H3=Math.max(180,Math.round(h*pr));R.setSize(W3,H3,false);pipe.size(W3,H3,q);cam.aspect=w/h;cam.updateProjectionMatrix();if(world&&world.quality)world.quality(q);else if(world&&world.torch)world.torch.forEach((l,i)=>{const s=[[512,256],[1024,512],[2048,1024]][q][i];if(s&&l.shadow.mapSize.x!==s){l.shadow.mapSize.set(s,s);if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}})}

// ---------- start-up
const HINTS=['His torch is the only light he has. Stay out of it.','He has to open a cupboard to know you are in it.','Running is loud. Crouching is silent.','A dark corner behind the furniture can be better than a cupboard.','If he saw you climb in, he will look there first.','You can change your hiding place while he is busy upstairs.'];
// build every kind of picture before it is needed, so nothing stutters later
// The people made here are kept, hidden: throwing them away would throw their shaders away too
let spare=null;async function warmUp(on=()=>{}){const w=spare||(spare=[0,1,2,3,4,5,0,'k'].map(i=>new Person(scene,i==='k'?0:i,i==='k'))),own=!folk.m&&mode!=='play',v=arms.g&&arms.g.visible;if(own){folk.m={p:new Person(scene,0,true)};menuS.x=9;menuS.z=7}w.forEach((q,i)=>q.g.parent||scene.add(q.g));w.forEach((q,i)=>q.update(.016,1,{...menuS,x:9+i*.5,z:7},true));
 if(own){folk.m.p.update(.016,1,menuS,true);menuCam(0)}if(arms.g)arms.g.visible=true;for(const l of world.torch)l.shadow.autoUpdate=true;
 world.aim('spot',0);
 hidden(1);slats.visible=true;slats.position.set(9,0,6);try{await pipe.warm(scene,cam,null,v=>on(v*.85))}catch(e){}if(arms.g)arms.g.visible=v;prev=now();render(.016,now());
 // the graphics card only really builds a shader when it is first drawn: look all round once, with both torches and his hands in view
 const cp=cam.position.clone(),cr=cam.rotation.clone();if(arms.g){arms.update(.016,1,{sp:0,swing:0,carry:false,stun:0,on:true,pitch:0});arms.g.visible=true}slats.visible=true;for(const[x,y,z,n]of[[17,1.6,11.5,4],[27.5,FH+1.6,17,2]])for(let i=0;i<n;i++){cam.position.set(x,y,z);cam.rotation.set(-.1,i/n*TAU,0,'YXZ');cam.updateMatrixWorld(true);slats.position.set(x,y-1.4,z-1.2);w.forEach((q,j)=>q.g.position.set(x-Math.sin(i/n*TAU+(j-3)*.2)*2.5,y-1.6,z-Math.cos(i/n*TAU+(j-3)*.2)*2.5));for(const l of world.torch){l.intensity=20;l.position.set(x,y,z);l.target.position.set(x-Math.sin(i/n*TAU)*3,y-.3,z-Math.cos(i/n*TAU)*3);if(!l.target.parent)scene.add(l.target);l.shadow.autoUpdate=true}pipe.render(scene,cam,{t:now(),dt:.016,torch:world.torch,moon:world.moon,dark:i%2,tube:0,hurt:0,chase:0,lamps:world.lamps||[],water:world.water||null});on(.85+.15*(i+1)/n*(n>2?.7:1));await new Promise(r=>setTimeout(r,10))}
 cam.position.copy(cp);cam.rotation.copy(cr);if(arms.g)arms.g.visible=v;slats.visible=false;world.aim(null);for(const q of w){q.g.visible=false;scene.remove(q.g)}prev=now()}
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
 await run('mats',get('Mats'),14);say('Loading the school');await run('props',get('Props'),14);say('Loading the people');await run('people',get('People'),14);say('Loading sounds');await Promise.race([sp,new Promise(r=>setTimeout(r,15000))]);await F;
 say('Opening Kaveri High School');await new Promise(r=>setTimeout(r,30));
 pipe=new Pipeline(R);world=new World(scene);if(world.moon){const c=world.moon.color,y=c.r*.3+c.g*.6+c.b*.1;c.lerp(new THREE.Color(y,y,y),.45)}jw(.15);await new Promise(r=>setTimeout(r,10));arms=new ViewArms(cam);size();world.set(null);
 addEventListener('resize',size);$('#nm').value=$('#nm2').value=store.get('nm','');sw();show('menu');view('home');ready=true;
 // draw both kinds of picture once so the first round does not stutter
 say('Warming up');{let top=0;await warmUp(v=>{top=Math.max(top,v);jw(.15+.85*top);say('Preparing the lights and shadows, '+Math.round(top*100)+'%')})}jw(1);made[opt.q]=1;
 const c=(QS.get('room')||'').toUpperCase().slice(0,5);if(c){view('joinv');$('#cd').value=c}
 try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'])));w.onmessage=tick}catch(e){setInterval(tick,50)}
 clearInterval(ht);document.body.classList.remove('loading');
 if(QS.has('t'))window.__g={get G(){return G},get host(){return host},me,A,world,net,opt,keys,folk,P,get pipe(){return pipe},get arms(){return arms},get aim(){return aim},get tube(){return tube},get scl(){return scl},set scl(v){scl=v},ease,set fA(v){fA=v},get fps(){return 1/fA},get noLock(){return noLock},get mode(){return mode},turn,swing,act,useKey,startSolo,get watchId(){return watchId},set watchId(v){watchId=v},taken,watching,startRound,hud,render,get cam(){return cam},R,scene,pings,flush,onEv,goal,store,note,toMenu};frame()}
boot().catch(e=>{document.body.classList.add('loading');$('#lm').textContent='The game could not start. Use a recent Chrome or Edge and turn graphics acceleration on.';$('#lt').textContent='';console.error(e)});
})();
