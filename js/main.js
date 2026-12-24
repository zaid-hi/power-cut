// Screens, controls, camera and the main loop
const store={get:(k,d)=>{try{return localStorage['pc_'+k]??d}catch(e){return d}},set:(k,v)=>{try{localStorage['pc_'+k]=v}catch(e){}}};
const opt={role:store.get('role','hide'),lvl:store.get('lvl','1'),q:store.get('q','1'),br:+store.get('br',100),sen:+store.get('sen',100)};
const A=new Sound;let R,scene,cam,world,G=null,host=null,mode='menu',myId=0,folk={},snaps={},solo=false,busy=false,hands;
const keys={},me={x:15,z:11,y:0,vy:0,slow:0,yaw:0,pitch:0,sp:0,spot:-1,cov:false,itch:0,br:1,lvl:1,on:true,stun:0,shake:0,ey:1.5,bob:0,step:0,vx:0,vz:0};
const role=()=>G&&G.pl[myId]?G.pl[myId].role:'watch',playing=()=>mode==='play'&&G&&(G.ph==='hide'||G.ph==='dark');
let lit=1,litT=-9,tube=1,adapt=0,shakeCam=0,fixing=-1,aim=null,overT=0,lastRound=0,wantLock=false;

// ---------- network glue
const net=new Net({want:n=>{if(!host)return 0;const i=host.free()||(()=>{const b=Object.keys(host.G.pl).map(Number).find(i=>host.G.pl[i].bot&&(host.G.ph==='lobby'));if(b)host.drop(b);return b||0})();if(i)net._n=n||'Guest '+i;return i},
 joined:id=>{host.add(id,net._n,false);flush();A.play('switch')},move:(id,d)=>{if(!host||!host.pos[id]||!Array.isArray(d)||d.length!==8||!d.every(Number.isFinite))return;const p=host.pos[id];p.x=clamp(d[0],0,W);p.z=clamp(d[1],0,D);p.yaw=wrap(d[2]);p.pitch=clamp(d[3],-1.5,1.5);p.sp=clamp(d[4],0,6);p.fl=d[5]|0;p.lvl=clamp(d[6],0,1);p.y=clamp(d[7],0,FH+1)},
 act:(id,a)=>host&&host.act(id,a),left:id=>{if(host){host.drop(id);flush()}},msg:m=>{if(m.k==='G')setState(m.g);else if(m.k==="e")onEv(m.e);else if(m.k==='M')moves(m)},end:m=>{toMenu();err(m)}});
const makeHost=()=>new Host({ev:e=>{net.isHost&&net.all({k:'e',e});onEv(e)}},{lvl:+opt.lvl});
function flush(){if(!host)return;host.dirty=host.dirtySoon=false;host.sentT=now();const g=JSON.parse(JSON.stringify(host.G));if(net.isHost)net.all({k:'G',g});setState(g)}
const act=a=>host?host.act(0,a):net.tx(net.up,{k:'a',a});
const flags=()=>(me.run?1:0)|(me.sneak?2:0)|(me.cov?4:0)|(fixing>=0?8:0)|(me.shake>0?16:0);
const r3=v=>Math.round(v*1000)/1000;
let lastT=now();
// a steady clock that keeps running when the host is looking at Discord
function tick(){const t=now(),dt=Math.min(.25,t-lastT);lastT=t;if(mode==='menu'&&!host&&!net.live)return;
 const mine=[r3(me.x),r3(me.z),r3(me.yaw),r3(me.pitch),r3(me.sp),flags(),role()==='seek'&&me.on&&!me.stun?r3(me.lvl):0,r3(me.y)];
 if(host){const p=host.pos[0];if(p&&G&&G.ph!=='lobby'){[p.x,p.z,p.yaw,p.pitch,p.sp,p.fl,p.lvl,p.y]=mine}for(let n=dt;n>0;n-=.05)host.tick(Math.min(n,.05));if(host.dirty||(host.dirtySoon&&t-host.sentT>.15)||t-(host.sentT||0)>1)flush();
  const l=Object.entries(host.pos).map(([i,p])=>[+i,r3(p.x),r3(p.z),r3(p.yaw),r3(p.pitch),r3(p.sp),p.fl,r3(p.lvl),r3(p.y)]),m={k:'M',t:Math.round(t*1000),l};if(net.isHost)net.all(m,true);moves(m)}
 else if(net.up)net.quick(net.up,{k:'m',d:mine})}
// others are drawn a moment behind so they move smoothly
let off,jit=20;function moves(m){if(!Array.isArray(m.l)||!isFinite(m.t))return;const n=performance.now()-m.t;if(off===undefined||Math.abs(n-off)>3000)off=n;const late=n-off;off=Math.min(n,off+.25);jit+=(clamp(late,0,150)*1.5-jit)*.05;for(const r of m.l){if(!Array.isArray(r)||r.length!==9||!r.every(Number.isFinite))continue;const B=snaps[r[0]]||(snaps[r[0]]=[]);if(B.length&&m.t<=B[B.length-1].t)continue;B.push({t:m.t,r});if(B.length>40)B.shift()}}
function where(i){const B=snaps[i];if(!B||!B.length)return null;const t=performance.now()-off-(host?60:clamp(65+jit,75,220));while(B.length>2&&B[1].t<=t)B.shift();const p=B[0].r,b=B[1]||B[0],q=b.r,far=hyp(p[1]-q[1],p[2]-q[2])>2.5,k=b===B[0]?0:far?1:clamp((t-B[0].t)/(b.t-B[0].t),0,1);return{x:lerp(p[1],q[1],k),z:lerp(p[2],q[2],k),yaw:p[3]+wrap(q[3]-p[3])*k,pitch:lerp(p[4],q[4],k),sp:lerp(p[5],q[5],k),fl:q[6],lvl:lerp(p[7],q[7],k),y:lerp(p[8],q[8],k)}}

// ---------- state from the host
function setState(g){const o=G;G=g;const m=G.pl[myId];g.at=now();
 if(G.lit!==lit){lit=G.lit;litT=now()}
 const occ={};for(const i in G.pl)if(G.pl[i].spot>=0)occ[G.pl[i].spot]=+i;world.set({occ,dec:G.dec,cov:G.cov,pulled:G.pulled,fuse:G.fuse,shut:G.shut});
 if(m&&G.round!==lastRound&&G.ph!=='lobby'){lastRound=G.round;begin()}
 if(m&&m.role==='hide'&&playing()){if(m.spot>=0&&me.spot!==m.spot&&!(me.left>now()))enter(m.spot);if(m.spot<0&&me.spot>=0&&me.left<now())me.spot=-1}
 if(G.ph==='lobby'&&mode==='play')show('menu');if(mode==='menu')lobby();else hudWho();
 if(G.ph==='end'&&(!o||o.ph!=='end'))ended()}
function begin(){const s=G.pl[myId].sp||SPAWN(0);Object.assign(me,{x:s[0],z:s[1],y:0,vy:0,slow:0,yaw:s[2],pitch:0,spot:-1,cov:false,itch:0,br:1,lvl:1,on:true,stun:0,shake:0,left:0,vx:0,vz:0,sneak:false});snaps={};show('play');$('#end').hidden=true;$('#pause').hidden=true;syncPanel();lock();$('#toasts').textContent='';
 const s1=role()==='seek';banner(s1?'You are the seeker':role()==='watch'?'Round in progress':'Hide!',s1?'Wait by the meters. When the current goes, find them all.':role()==='watch'?'You join in the next round.':'You have 20 seconds of light. '+(G.pl[G.first]?.n||'Someone')+' is seeking.',4.2,'good');keyList();if(A.ready)A.play('up',{v:.5})}
function enter(i){const s=SPOTS[i];me.back=[me.x,me.z];me.spot=i;me.cov=false;me.x=s.px;me.z=s.pz;me.y=s.y;me.vy=0;me.yaw=s.r*Math.PI/2+Math.PI;me.pitch=0;me.sp=0;me.itch=Math.max(me.itch,.0)}
function leaveSpot(){if(me.spot<0)return;const s=SPOTS[me.spot];act({a:'spot',i:-1});let q=me.back||[s.fx,s.fz];const l=s.y?1:0;if(GRID[cell(q[0],q[1],l)])q=nodeAt(nearFree(q[0],q[1],l));me.x=q[0];me.z=q[1];me.y=s.y;me.spot=-1;me.left=now()+.7;A.play(s.k==='cupboard'?'door':'rustle',{v:.6})}

const WORDS={sneeze:'ACHOO',slap:'SLAP',creak:'creeeak',spark:'fzzt',fixed:'CLUNK',puff:'fwump',rattle:'rattle',thud:'THUD'},arcs=[];
function arc(x,z,w,s=1,y=0){arcs.push({x,z,y,w,s,l:1.7})}
function onEv(e){const pl=G&&G.pl[e.by],mine=e.by===myId,nm=i=>i===myId?'You':G&&G.pl[i]?G.pl[i].n:'Someone';
 if(e.t==='noise'){const V={sneeze:[1,16],slap:[1,14],creak:[.9,14],spark:[.8,16],fixed:[1,26],puff:[.8,10],rattle:[.55,9],thud:[1,16]}[e.n];if(!V)return;if(!(mine&&e.n==='rattle'))A.play(e.n,{x:e.x,z:e.z,y:e.y,v:V[0],r:V[1]});if(e.n==='spark'||e.n==='fixed')world.spark(e.f,e.n==='fixed'?30:12);if(!mine&&e.n!=='rattle'&&role()!=='watch'&&hyp(e.x-me.x,e.z-me.z,(e.y||0)-me.y)<V[1]*1.5)arc(e.x,e.z,WORDS[e.n],e.n==='fixed'?1.3:1,e.y||0);
  if(e.n==='creak'||e.n==='slap'||e.n==='sneeze'){const s=pl&&pl.spot>=0?world.sp[pl.spot]:null;if(s)s.shake=1;if(mine)shakeCam=.5}if(e.n==='fixed')toast(nm(e.by)+' fixed a fuse. 40 seconds off.');if(e.n==='puff')world.puff(e.x,(e.y||0)+.9,e.z,7)}
 else if(e.t==='cut'){A.play('clunk',{v:1,wet:.5});A.play('down',{v:.9});A.play('ohh',{v:.5,delay:.55,wet:.6});A.play('shout',{v:.75,delay:1.35,wet:.8});setTimeout(()=>{if(playing())banner('"Current poyiduchu!"','Someone upstairs noticed the power has gone.',3)},1350);setTimeout(()=>A.play('shutter',{x:4,z:20,r:15}),300);shakeCam=.35}
 else if(e.t==='plink'){A.play('plink',{v:.75,wet:.4});if(role()==='hide'&&playing())banner('Freeze!','The lights are coming on.',1.2,'bad')}
 else if(e.t==='flash'){A.play('click',{v:.6});me.flashT=now()}
 else if(e.t==='off'){A.play('clunk',{v:.6,wet:.4});A.play('down',{v:.35})}
 else if(e.t==='enter'){const s=SPOTS[e.i];A.play(s.k==='cupboard'?'door':'rustle',{x:s.fx,z:s.fz,y:s.y,v:.6,r:5});if(s.k==='cupboard')world.sp[e.i].want=.35}
 else if(e.t==='swing'){A.play('swing',mine?{v:.7}:{...(where(e.by)||me),v:.6,r:5});if(folk[e.by])folk[e.by].grab=true}
 else if(e.t==='check'){const s=SPOTS[e.i];world.check(e.i);A.play(s.k==='cupboard'?'door':'rustle',{x:s.fx,z:s.fz,y:s.y,v:.9,r:10});if(mine&&!e.hit)wrong(s.k==='cupboard'?'Empty. Your torch dims.':s.k==='bed'?'Just pillows. Your torch dims.':'Just a coat. Your torch dims.')}
 else if(e.t==='pull'){A.play('rustle',{x:COVER[e.i].x,z:COVER[e.i].z,y:COVER[e.i].y,v:1,r:8});if(mine)wrong('Just furniture. Your torch dims.')}
 else if(e.t==='caught'){A.play('grab',{x:e.x,z:e.z,y:e.y,v:1,r:20});A.play('reed',{x:e.x,z:e.z,y:e.y,v:.9,r:24,delay:.18});world.puff(e.x,(e.y||0)+1,e.z,8);const h=e.how?' '+e.how:'';if(e.id===myId){me.cov=false;me.spot=-1;me.x=e.x;me.z=e.z;me.y=e.y||0;me.vy=0;me.stun=3;me.lvl=.9;me.on=true;shakeCam=1;banner('Caught'+h+'!',nm(e.by)+' got you. Now help them find the rest.',3.2,'bad');setTimeout(keyList,300)}else{toast(e.by===myId?'You caught '+nm(e.id)+h:nm(e.by)+' caught '+nm(e.id)+h);if(e.by===myId){banner('Got them!',nm(e.id)+' was'+(h||' out in the open')+'.',1.8,'good');me.lvl=Math.min(1,me.lvl+.3)}}}
 else if(e.t==='over'){A.play('fixed',{v:.7});if(e.win==='hide'){A.play('up',{v:.8});A.play('cheer',{v:.9,delay:.35,wet:.5})}A.play((e.win==='hide')===(role()==='hide')?'win':'lose',{v:.7,delay:e.win==='hide'?1.4:.7})}
 else if(e.t==='left')toast(e.n+' left')}
const wrong=m=>{me.lvl=Math.max(0,me.lvl-.2);toast(m);shakeCam=.2};
function ended(){overT=now()+3;const w=G.win,mine=G.pl[myId];$('#eh').textContent=w==='hide'?'The current is back':'Everybody found';banner(w==='hide'?'The current is back!':'Everybody found',G.why,3,'good');$('#ew').textContent=G.why;
 const T=$('#et');T.textContent='';const L=Object.entries(G.pl).sort((a,b)=>b[1].sc-a[1].sc),loud=Math.max(...L.map(l=>l[1].z)),fx=Math.max(...L.map(l=>l[1].f));for(const[i,p]of L){const tr=document.createElement('tr'),tt=p.ok?'Never found':+i===G.first?'First seeker':p.f&&p.f===fx?'Best with fuses':p.z>2&&p.z===loud?'Loudest in the building':'Found';for(const[k,v]of[p.n+(+i===myId&&p.n!=='You'?' (you)':''),p.c,p.f,p.z,p.sc].entries()){const td=document.createElement('td');td.textContent=v;if(!k){const s=document.createElement('small');s.textContent=tt;td.append(s)}tr.append(td)}T.append(tr)}
 $('#again').hidden=!host;$('#eg').hidden=!!host;$('#eroom').hidden=!host||solo;setTimeout(()=>{if(G&&G.ph==='end'&&mode==='play'){$('#end').hidden=false;$('#ban').classList.remove('on');syncPanel();unlock()}},TEST?600:3000)}

// ---------- screens
function show(m){mode=m;document.body.classList.toggle('m-menu',m==='menu');document.body.classList.toggle('m-play',m==='play');if(m==='menu'){unlock();for(const p of['#end','#pause'])$(p).hidden=true;syncPanel()}}
const syncPanel=()=>document.body.classList.toggle('panelled',$$('.panel').some(p=>!p.hidden));
const lock=()=>{wantLock=true;if(TEST)return;const act=!navigator.userActivation||navigator.userActivation.isActive,no=e=>{if(act||e&&(e.name==='WrongDocumentError'||e.name==='NotSupportedError'))noLock=true};try{const p=$('#c').requestPointerLock();p&&p.catch&&p.catch(no)}catch(e){no(e)}},unlock=()=>{wantLock=false;if(document.pointerLockElement)document.exitPointerLock()};
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)noLock=false;if(!document.pointerLockElement&&wantLock&&playing()){$('#pause').hidden=false;syncPanel();for(const k in keys)keys[k]=false}});
const err=m=>{$('#err').textContent=m||''};
function toMenu(){net.leave();host=null;G=null;solo=false;lastRound=0;snaps={};lit=1;litT=now();for(const i in folk)drop(i);world.set(null);$('#home').hidden=false;$('#lobby').hidden=true;show('menu');$('.sub').hidden=false;err('')}
addEventListener('pagehide',()=>net.leave());
const drop=i=>{folk[i].p.dispose(scene);delete folk[i]};
let noLock=false,banT=0;function banner(h,p,s=2.5,c=''){const b=$('#ban');b.className='on '+c;b.children[0].textContent=h;b.children[1].textContent=p||'';clearTimeout(banT);banT=setTimeout(()=>b.classList.remove('on'),s*1000)}
function toast(m){const p=document.createElement('p');p.textContent=m;$('#toasts').append(p);while($('#toasts').children.length>4)$('#toasts').firstChild.remove();setTimeout(()=>p.remove(),4200)}
function hudWho(){const u=$('#who'),k=JSON.stringify([Object.entries(G.pl).map(([i,p])=>[i,p.n,p.role,p.ok]),G.ph]);if(u._k===k)return;u._k=k;u.textContent='';for(const[i,p]of Object.entries(G.pl).sort((a,b)=>(a[1].role==='seek')-(b[1].role==='seek'))){const l=document.createElement('li');l.className=p.role;l.textContent=p.n+(+i===myId&&p.n!=='You'?' (you)':'')+' ';const s=document.createElement('small');s.textContent=p.role==='seek'?'seeking':p.role==='watch'?'next round':'hiding';l.append(s);u.append(l)}}
function keyList(){const r=role(),L=r==='seek'?[['Click','Grab or check'],['Shake mouse','Wake the torch'],['F','Torch on or off'],['Shift','Run (loud)'],['C','Creep']]:r==='hide'?[['E','Hide, or hold to fix'],['F','Throw on your sheet'],['Space','Hold in a sneeze'],['Shift','Run (loud)'],['C','Creep']]:[];const d=$('#keys');d.textContent='';for(const[a,b]of L){const t=document.createElement('dt'),k=document.createElement('kbd'),x=document.createElement('dd');k.textContent=a;t.append(k);x.textContent=b;d.append(t,x)}}
function lobby(){const inRoom=net.live&&!solo;$('#home').hidden=inRoom;$('#lobby').hidden=!inRoom;$('.sub').hidden=inRoom;if(!inRoom||!G)return;$('#code').textContent=net.code;const u=$('#lst');u.textContent='';const L=Object.entries(G.pl);for(const[i,p]of L){const l=document.createElement('li'),s=document.createElement('small');l.textContent=p.n+(+i===myId&&p.n!=='You'?' (you)':'');s.textContent=(p.bot?'Computer, ':'')+FOLK[p.o].t+(p.sc?', '+p.sc+' points':'');l.append(s);u.append(l)}
 $('#hostonly').hidden=!host;$('#waith').hidden=!!host;if(host){const s=$('#sk'),v=s.value||'-1';s.textContent='';for(const[i,n]of[['-1','Take turns'],...L.map(([i,p])=>[i,p.n])]){const o=document.createElement('option');o.value=i;o.textContent=n;s.append(o)}s.value=v;if(s.selectedIndex<0)s.value='-1';$('#go').disabled=L.length<2;$('#go').textContent=L.length<2?'Waiting for one more':'Start round';$('#bp').disabled=L.length>=MAXP}}
const myName=()=>{const n=cleanName($('#nm').value,'');store.set('nm',n);return n};
async function guard(f){if(busy)return;busy=true;err('');A.start();try{await f()}catch(e){err(e.message||'Something went wrong. Try again.')}busy=false}
const startSolo=()=>{A.start();solo=true;myId=0;host=makeHost();host.add(0,myName()||'You',false);for(let i=0;i<4;i++)host.bot();const s=opt.role==='any'?(Math.random()<.35?0:1):opt.role==='seek'?0:1+Math.floor(Math.random()*4);host.start(s);flush()};
$('#solo').onclick=startSolo;
$('#host').onclick=()=>guard(async()=>{$('#host').textContent='Making a room...';try{const c=await net.host();if(!c)return;solo=false;myId=0;host=makeHost();host.add(0,myName()||'Host',false);flush()}finally{$('#host').textContent='Make a room'}});
const doJoin=()=>guard(async()=>{const c=$('#cd').value.trim().toUpperCase();if(c.length!==5)throw new Error('The code has 5 letters.');const b=$('#jf button');b.textContent='Joining';try{host=null;solo=false;await net.join(c,myName());myId=net.id}finally{b.textContent='Join'}if(G)lobby()});
$('#jf').onsubmit=e=>{e.preventDefault();doJoin()};
$('#copy').onclick=async()=>{const u=/^http/.test(location.protocol)?location.origin+location.pathname+'?room='+net.code:'';try{await navigator.clipboard.writeText(u?'Come and play Power Cut: '+u:'Power Cut room code: '+net.code);$('#copy').textContent='Copied'}catch(e){$('#copy').textContent=net.code}setTimeout(()=>$('#copy').textContent='Copy invite',1500)};
$('#bp').onclick=()=>{host.bot();flush()};$('#bm').onclick=()=>{const b=Object.keys(host.G.pl).filter(i=>host.G.pl[i].bot).pop();if(b)host.drop(+b);flush()};
$('#go').onclick=()=>{host.G.lvl=+opt.lvl;host.start(+$('#sk').value);flush()};$('#leave').onclick=$('#ehome').onclick=$('#quit').onclick=toMenu;
$('#again').onclick=()=>{let s;if(solo)s=opt.role==='any'?undefined:opt.role==='seek'?0:1+Math.floor(Math.random()*4);host.start(s);flush()};
$('#eroom').onclick=()=>{host.toLobby();flush()};
$('#resume').onclick=()=>{$('#pause').hidden=true;syncPanel();lock()};
for(const[b,p]of[['#set','#sett'],['#pset','#sett'],['#how','#howp'],['#cred','#credp']])$(b).onclick=()=>{$(p).hidden=false;syncPanel()};for(const[b,p]of[['#sdone','#sett'],['#hdone','#howp'],['#cdone','#credp']])$(b).onclick=()=>{$(p).hidden=true;syncPanel()};
function sw(){for(const s of $$('.sw'))for(const b of s.children)b.setAttribute('aria-pressed',String(opt[s.dataset.key]===b.dataset.v))}
for(const s of $$('.sw'))for(const b of s.children)b.onclick=()=>{opt[s.dataset.key]=b.dataset.v;store.set(s.dataset.key,b.dataset.v);sw();if(s.dataset.key==='q')size();if(s.dataset.key==='lvl'&&host)host.G.lvl=+b.dataset.v};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b){A.start().then(()=>A.play('switch',{v:.7}))}});
for(const[id,k,f]of[['#s-br','br',v=>v+'%'],['#s-vol','vol',v=>v+'%'],['#s-sen','sen',v=>v+'%']]){const i=$(id);i.value=k==='vol'?A.vol:opt[k];const o=i.nextElementSibling;o.textContent=f(i.value);i.oninput=()=>{o.textContent=f(i.value);if(k==='vol')A.volume(+i.value);else{opt[k]=+i.value;store.set(k,i.value)}}}

// ---------- controls
const free=()=>playing()&&!document.body.classList.contains('panelled')&&(TEST||noLock||document.pointerLockElement);
addEventListener('keydown',e=>{if(e.target.matches&&e.target.matches('input,select'))return;if(mode!=='play')return;if(e.code==='Escape'&&noLock&&playing()){$('#pause').hidden=false;syncPanel();return}if(['Space','ArrowLeft','ArrowRight','Tab','KeyF','KeyR'].includes(e.code)&&!e.ctrlKey)e.preventDefault();if(e.repeat)return;keys[e.code]=true;if(!free()||me.stun>0)return;const r=role();
 if(e.code==='KeyE'&&r==='hide'){if(me.spot>=0)leaveSpot();else if(aim&&aim.k==='spot'){act({a:'spot',i:aim.i})}}
 if(e.code==='KeyF'){if(r==='seek'){me.on=!me.on;A.play('click',{v:.8})}else if(r==='hide'&&me.spot<0){me.cov=!me.cov;A.play('rustle',{v:.8})}}
 if(e.code==='KeyR'&&r==='seek')rattle(.075)});
addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
let sx=0,sd=0,rT=0;function rattle(k){if(G.ph!=='dark'||!me.on||G.lit)return;me.shake=.28;me.lvl=Math.min(.95,me.lvl+k);const t=now();if(t-rT>.12){rT=t;A.play('rattle',{v:.55});act({a:'noise',n:'rattle'})}}
function turn(dx,dy){const k=.0031*opt.sen/100;dx=clamp(dx,-400,400);dy=clamp(dy,-400,400);me.yaw=wrap(me.yaw-dx*k);me.pitch=clamp(me.pitch-dy*k,-1.52,1.52);
 // quick back and forth counts as shaking the torch
 if(role()==='seek'&&dx){const s=Math.sign(dx),t=now();if(s!==sd){if(sx>45&&t-me.flip<.3)rattle(.06);sd=s;sx=0;me.flip=t}sx+=Math.abs(dx)}}
me.flip=0;let mx=null,my=0;addEventListener('mousemove',e=>{const dx=noLock&&mx!==null?e.clientX-mx:e.movementX,dy=noLock&&mx!==null?e.clientY-my:e.movementY;mx=e.clientX;my=e.clientY;if(free()&&me.stun<=0&&!TEST)turn(dx,dy)});document.addEventListener('mouseleave',()=>{me.out=1});document.addEventListener('mouseenter',e=>{me.out=0;mx=e.clientX;my=e.clientY});
// arrow keys turn too, and when the browser won't capture the mouse, holding it near an edge keeps turning
function edges(dt){if(!free()||me.stun>0)return;let x=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0),y=0;if(noLock&&!TEST&&mx!==null){const w=innerWidth,h=innerHeight,a=w*.16,b=h*.12;x+=smooth(a,0,mx)-smooth(w-a,w,mx);y=smooth(b,0,my)-smooth(h-b,h,my)}if(x||y){me.yaw=wrap(me.yaw+x*2.6*dt);me.pitch=clamp(me.pitch+y*1.4*dt,-1.52,1.52)}}
addEventListener('mousedown',e=>{if(!free()||me.stun>0)return;if(e.button===0)grab()});$('#c').addEventListener('click',()=>{if(playing()&&!TEST&&!document.pointerLockElement&&!document.body.classList.contains('panelled'))lock()});
function grab(){if(role()!=='seek'||G.ph!=='dark')return;const t=now();if(t<(me.cd||0))return;me.cd=t+RULE.cool;me.swing=1;act({a:'grab',k:aim?aim.k:'',i:aim?aim.i:-1})}

// what am I looking at
function findAim(P){if(!playing()||me.spot>=0||me.stun>0)return null;const r=role(),f=[-Math.sin(me.yaw),-Math.cos(me.yaw)];let best=null;const tryIt=(x,z,y,d,max,o,wide=.55)=>{if(d>max||!same(y,me.y))return;const dx=x-me.x,dz=z-me.z,m=hyp(dx,dz)||1,c=(dx*f[0]+dz*f[1])/m;if(c<wide&&m>.5)return;const s=(1-c)*2+d*.3;if((!best||s<best.s)&&sees(me.x,me.z,me.y+1.5,x+(me.x-x)*.25,z+(me.z-z)*.25,y+1.5,WBOX))best={s,...o}};
 if(r==='hide'){FUSES.forEach((q,i)=>{if(G.fuse[i]<1)tryIt(q.x,q.z,q.y,hyp(q.fx-me.x,q.fz-me.z),1.2,{k:'fuse',i,s0:-1},.3)});const u=Object.values(G.pl).map(p=>p.spot);for(const s of SPOTS)if(!u.includes(s.i)&&!me.cov)tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,boxDist(s.b,me.x,me.z),1.05,{k:'spot',i:s.i})}
 else if(r==='seek'&&G.ph==='dark'){for(const i in P)if(G.pl[i]&&G.pl[i].role==='hide'&&G.pl[i].spot<0)tryIt(P[i].x,P[i].z,P[i].y,hyp(P[i].x-me.x,P[i].z-me.z),2.1,{k:'pl',i:+i,cov:P[i].fl&4},.7);for(const s of SPOTS)tryIt(clamp(me.x,s.b.x0,s.b.x1),clamp(me.z,s.b.z0,s.b.z1),s.y,boxDist(s.b,me.x,me.z),1.25,{k:'spot',i:s.i},.62);for(const i of G.cov)tryIt(COVER[i].x,COVER[i].z,COVER[i].y,hyp(COVER[i].x-me.x,COVER[i].z-me.z),1.9,{k:'cov',i},.7)}
 return best}

// ---------- looking out from a hiding place
const VEIL={cov:`<defs><filter id="b"><feGaussianBlur stdDeviation="9"/></filter><mask id="m"><rect width="1600" height="900" fill="#fff"/><g filter="url(#b)"><path d="M170 420Q230 190 480 200Q730 210 772 400Q770 610 500 640Q210 650 170 420Z"/><path d="M828 405Q850 195 1130 205Q1400 200 1440 430Q1420 660 1140 640Q850 620 828 405Z"/></g></mask></defs><g mask="url(#m)"><rect width="1600" height="900" fill="#cfc6b0"/><path d="M0 120Q400 40 800 150T1600 90M0 700Q300 820 760 740T1600 800M200 0Q260 420 120 900M1420 0Q1360 460 1500 900" stroke="#9f967f" stroke-width="16" fill="none" opacity=".6"/></g>`,
 cupboard:`<g fill="#1c1815">${Array.from({length:9},(_,i)=>`<rect y="${i*112-46}" width="1600" height="66" rx="5"/>`).join('')}<rect width="170" height="900"/><rect x="1430" width="170" height="900"/><rect x="788" width="24" height="900"/></g><g fill="#3a322a">${Array.from({length:9},(_,i)=>`<rect y="${i*112+13}" x="170" width="1260" height="6"/>`).join('')}</g>`,
 coat:`<defs><filter id="b"><feGaussianBlur stdDeviation="14"/></filter><mask id="m"><rect width="1600" height="900" fill="#fff"/><path filter="url(#b)" d="M800 40L1180 330L1090 640L900 860L700 860L510 640L420 330Z"/></mask></defs><g mask="url(#m)"><rect width="1600" height="900" fill="#4a4236"/><path d="M420 0L560 900M1180 0L1040 900M200 0L300 900M1400 0L1300 900" stroke="#2e2820" stroke-width="20" opacity=".7"/></g>`,
 bed:`<defs><filter id="b"><feGaussianBlur stdDeviation="16"/></filter><mask id="m"><rect width="1600" height="900" fill="#fff"/><path filter="url(#b)" d="M60 470Q800 -60 1540 470Q1400 730 800 700Q200 730 60 470Z"/></mask></defs><g mask="url(#m)"><rect width="1600" height="900" fill="#6d6250"/><path d="M0 760Q500 690 800 800T1600 740M0 140Q500 20 900 90T1600 60" stroke="#4a4234" stroke-width="18" fill="none" opacity=".7"/></g>`};
let veil='';function setVeil(k){if(k!==veil){veil=k;const v=$('#veil');if(k)v.innerHTML=`<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${VEIL[k]}</svg>`;v.style.opacity=k?1:0}if(k)$('#veil').style.filter=`brightness(${(.34+.66*tube).toFixed(2)})`}

// ---------- the frame
let prev=now(),fT=0;const vDir=new V3,vR=new V3;
function moveMe(dt){edges(dt);const r=role();me.slow=Math.max(0,me.slow-dt);me.stun=Math.max(0,me.stun-dt);me.shake=Math.max(0,me.shake-dt);const can=free()&&me.stun<=0&&me.spot<0&&r!=='watch';let ix=0,iz=0;if(can){ix=(keys.KeyD?1:0)-(keys.KeyA?1:0);iz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)}
 fixing=-1;if(can&&r==='hide'&&aim&&aim.k==='fuse'&&keys.KeyE&&!me.cov){fixing=aim.i;ix=iz=0}
 const m=hyp(ix,iz);me.run=!!(m&&(keys.ShiftLeft||keys.ShiftRight)&&!me.cov&&!(keys.KeyC));me.sneak=!!(can&&keys.KeyC&&!me.cov);const S=me.cov?SPEED.cover:me.sneak?SPEED.sneak:r==='seek'?(me.run?SPEED.seekRun:SPEED.seekWalk):me.run?SPEED.run:SPEED.walk;let tx=0,tz=0;if(m){const c=Math.cos(me.yaw),s=Math.sin(me.yaw);const q=S*(me.slow>0?.4:1);tx=(ix*c+iz*s)/m*q;tz=(-ix*s+iz*c)/m*q}
 me.vx=damp(me.vx,tx,m?14:17,dt);me.vz=damp(me.vz,tz,m?14:17,dt);const ox=me.x,oz=me.z;
 if(me.spot<0&&r!=='watch'){me.x+=me.vx*dt;me.z+=me.vz*dt;collide(me,.27);if(G&&G.shut)collide(me,.27,[SHUTTER]);
  // sheets, real or not, get in the way the same amount
  if(G)for(const q of[...G.cov.map(i=>COVER[i]),...covered])if(same(q.y,me.y)&&hyp(q.x-me.x,q.z-me.z)<.5&&!me.cov){const d=hyp(me.x-q.x,me.z-q.z)||1,k=.5-d;me.x+=(me.x-q.x)/d*k;me.z+=(me.z-q.z)/d*k;collide(me,.27)}
  // stairs, and jumping down through the gap in the railing
  const g=ground(me.x,me.z,me.y);if(me.y-g>.45||me.vy<0){me.vy-=13*dt;me.y+=me.vy*dt;if(me.y<=g){me.y=g;if(me.vy<-3){me.slow=.9;shakeCam=.5;act({a:'noise',n:'thud'})}me.vy=0}}else me.y=damp(me.y,g,22,dt)}
 me.sp=dt>0?damp(me.sp,hyp(me.x-ox,me.z-oz)/dt,18,dt):0;if(me.spot>=0)me.sp=0;
 // nose, dust and mosquitoes
 const k=me.spot>=0?SPOTS[me.spot].k:me.cov?'cov':'';if(r==='hide'&&G.ph==='dark'){const hold=keys.Space&&free()&&me.br>0&&k;me.br=clamp(me.br+(hold?-dt/4.5:keys.Space?0:dt/9),0,1);if(k){if(!hold)me.itch+=dt/ITCH[k];if(me.itch>=1){me.itch=.7;act({a:'noise',n:{cupboard:'creak',bed:'slap',coat:'sneeze',cov:'sneeze'}[k]})}}else me.itch=Math.max(0,me.itch-dt/9)}
 // torch runs down
 if(r==='seek'&&G.ph==='dark'&&me.on&&!G.lit&&me.shake<=0)me.lvl=Math.max(0,me.lvl-dt/27)}
let covered=[];
function steps(i,s,dt){const f=folk[i]||me;if(s.sp<.4){f.sd=.3;return}f.sd=(f.sd||0)+s.sp*dt;const run=s.fl&1,L=s.fl&4?.45:run?1.12:.74;if(f.sd<L)return;f.sd-=L;const own=i==myId,o=own?{v:0}:{x:s.x,z:s.z,y:s.y},stair=s.x>ST.x0&&s.x<ST.x1&&s.z>ST.z0&&s.y>.1&&s.y<FH-.1;if(s.fl&4)A.play('soft',{...o,v:own?.4:.45,r:3.5});else if(s.fl&2)own&&A.play('soft',{v:.2});else A.play('step',{...o,v:own?(run?.5:.24):(run?1:.5),r:run?9:4.5,rate:(run?1:.9)*(stair?.72:1)})}
// if the computer is struggling, draw fewer pixels
let fA=.016,scl=1,fC=0;function pace(d){if(d>.25||document.hidden){fC=0;return}fA+=(d-fA)*.03;fC+=d;if(fC>3){if(fA>.026&&scl>.55){scl=Math.max(.55,scl*.82);fC=0;size()}else if(fA<.0125&&scl<1){scl=Math.min(1,scl*1.12);fC=-9;size()}}}
function frame(){requestAnimationFrame(frame);const t=now(),dt=Math.min(.05,t-prev);pace(t-prev);prev=t;render(dt,t)}
function render(dt,t){fT=t;
 if(mode==='menu'&&!G){const c=t%15;const l=c<8.5||c>11.2&&c<11.6?1:0;if(l!==lit){lit=l;litT=t;document.body.classList.toggle('dark',!l);if(A.ready&&!busy){A.play(l?'plink':'clunk',{v:.3,wet:.4});if(!l)A.play('down',{v:.3})}}}else document.body.classList.toggle('dark',!lit);
 const a=t-litT;tube=lit?(a<.06?.7:a<.14?.05:a<.22?.85:a<.3?.15:a<.36?1:.94+.06*Math.min(1,a)):(a<.05?.4:a<.09?.75:a<.16?.1:.05*Math.exp(-(a-.16)*3));
 const showing=mode==='play'&&G;
 if(showing)moveMe(dt);
 // everyone else
 const P={};covered=[];const ids=G?Object.keys(G.pl).map(Number):[0,1,2,3,4,5];
 if(G)for(const i in folk)if(!G.pl[i]||folk[i].o!==G.pl[i].o)drop(i);
 ids.forEach((i,n)=>{const f=folk[i]||(folk[i]={o:G?G.pl[i].o:i,p:new Person(scene,G?G.pl[i].o:i)});let s,p=G&&G.pl[i];if(showing){s=i===myId?{x:me.x,z:me.z,y:me.y,yaw:me.yaw,pitch:me.pitch,sp:me.sp,fl:flags(),lvl:0}:where(i);if(!s){f.p.g.visible=f.p.cone.visible=f.p.flare.visible=false;return}if(i!==myId){P[i]=s;if(p.role==='hide'&&p.spot<0&&s.fl&4)covered.push(s);if(p.spot<0&&p.role!=='watch')steps(i,s,dt)}else if(me.spot<0)steps(i,s,dt)}
  else{const L=LINE[n%6];s={x:L[0],z:L[1],yaw:L[2],pitch:L[3]||0,sp:0,fl:L[4]&&!lit?4:0,lvl:0,look:Math.sin(t*.6+n*2)*.35}}
  const watched=showing&&role()==='watch'&&i===watchId;f.p.update(dt,t,{...s,sneak:s.fl&2,cov:s.fl&4,shake:s.fl&16,seek:showing&&p&&p.role==='seek',hid:p&&p.spot>=0,grab:f.grab,stun:showing&&p&&f.st>t},showing?i!==myId&&p.role!=='watch'&&!watched:true);f.grab=false});
 if(G&&showing)for(const i in P)if(folk[i].r&&folk[i].r!==G.pl[i].role&&G.pl[i].role==='seek'&&G.ph!=='hide')folk[i].st=t+2.6;if(G)for(const i in P)folk[i].r=G.pl[i].role;
 aim=showing?findAim(P):null;
 // camera
 if(showing){camera(dt,t,P)}else{const w=innerWidth/innerHeight,k=Math.sin(t*.13);cam.position.set(9.1+k*.12,1.55+Math.sin(t*.4)*.02,14.75);cam.lookAt(w>1.1?8.15:9.1,1.18,8);cam.rotation.z=0;hands.visible=false}
 // how bright things are: your eyes get used to the dark
 adapt=tube>.4?Math.max(0,adapt-dt*2.4):Math.min(1,adapt+dt*.36);const B=opt.br/100,sk=showing&&role()==='seek',ea=sk?0:.42+.58*adapt,dk=1-tube;LU.uDark.value=sk?1:0;const ey=sk?tube:1;EYEW.emissive.setRGB(ey*.9,ey*.9,ey*.9);
 LU.uTube.value=tube*1.12;LU.uMoon.value=(tube*.3+dk*ea*.95)*B;const am=(dk*ea*.04+tube*.02)*B;LU.uAmb.value.setRGB(am*.55,am*.95,am*1.35);LU.uRim.value=(dk*ea*.6+tube*.12)*B;world.moon.intensity=(tube*.25+dk*ea*1.5)*B;
 torches(P,t,dt,sk);
 if((world.fr=(world.fr||0)+1)%3===0)world.moon.shadow.needsUpdate=true;
 const own=showing&&me.spot>=0?world.sp[me.spot]:null;world.update(dt,t,tube,Object.values(P).concat(showing?[me]:[]));if(own){if(own.d)for(const d of own.d)d.visible=false;if(own.coat)own.coat.visible=own.legs.visible=false;if(own.head)own.head.visible=false;world.own=own}else if(world.own){if(world.own.d)for(const d of world.own.d)d.visible=true;world.own=null}
 for(const i in folk)if(folk[i].p.flare.visible)folk[i].p.flareTo(cam,P[i]?P[i].lvl:0);
 R.render(scene,cam);sound(P,t,dt);if(showing)hud(t,dt,P)}
let watchId=-1;
const LINE=[[9.75,9.5,Math.PI+.25,0],[8.75,10.6,Math.PI-.15,0],[9.35,11.9,Math.PI+.1,0,1],[8.72,8.6,Math.PI-.2,0],[9.7,7.6,Math.PI+.1,0],[9.9,11.1,Math.PI+.4,0]];
function camera(dt,t,P){const r=role();shakeCam=Math.max(0,shakeCam-dt*1.6);let x=me.x,z=me.z,Y=me.y,yaw=me.yaw,pt=me.pitch,ey=1.5;
 if(r==='watch'){const s=Object.keys(P).map(Number).filter(i=>G.pl[i].role==='seek');if(!s.includes(watchId))watchId=s[0]??-1;const q=P[watchId];if(q){x=q.x;z=q.z;Y=q.y;me.x=x;me.z=z;me.y=Y;yaw=me.wy=(me.wy??q.yaw)+wrap(q.yaw-(me.wy??q.yaw))*(1-Math.exp(-9*dt));pt=q.pitch}}
 else if(me.spot>=0){const s=SPOTS[me.spot],f=s.f;ey=s.k==='bed'?.84:1.46;const o=s.k==='bed'?-.72:s.k==='coat'?.12:.2;x=s.x+f[0]*o;z=s.z+f[1]*o}else ey=me.cov?1.02:me.sneak?1.02:1.5;
 me.ey=damp(me.ey,ey,me.spot>=0?30:11,dt);me.bob+=dt*me.sp*(me.cov?7:2.75);const k=clamp(me.sp/4.4,0,1),bx=Math.sin(me.bob)*.035*k,by=Math.abs(Math.cos(me.bob))*.05*k;cam.position.set(x+Math.cos(yaw)*bx,Y+me.ey+by+(me.stun>0?-Math.sin(Math.min(1,(3-me.stun)*1.2)*Math.PI/2)*.5*smooth(0,.6,me.stun):0),z-Math.sin(yaw)*bx);
 cam.rotation.set(pt+(Math.random()-.5)*.06*shakeCam,yaw+(Math.random()-.5)*.06*shakeCam,-bx*.25+(me.cov?Math.sin(me.bob)*.03*k:0)+(me.stun>0?Math.sin(me.stun*5)*.05:0),'YXZ');const fov=74+(me.run?5*k:0);if(Math.abs(cam.fov-fov)>.05){cam.fov=damp(cam.fov,fov,6,dt);cam.updateProjectionMatrix()}
 // hands
 const sk=r==='seek'&&me.stun<=0;hands.visible=sk&&G.ph!=='end';if(sk){me.swing=Math.max(0,(me.swing||0)-dt*2.7);const g=Math.sin(Math.min(1,(1-me.swing)*1.6)*Math.PI)*(me.swing>0?1:0),sh=me.shake>0?Math.sin(t*52)*.05:0;hands.userData.r.position.set(.27+bx*.4,-.25-by*.4+sh,-.5);hands.userData.r.rotation.set(.06+sh*2,.05,0);hands.userData.l.position.set(-.3+g*.2,-.62+g*.42,-.35-g*.42);hands.userData.l.rotation.set(-.5+g*.2,0,g*.3)}}
function torches(P,t,dt,sk){LU.uNear.value.set(cam.position.x,cam.position.y-.25,cam.position.z,0);const L=[];if(sk&&me.on&&me.stun<=0&&G.ph!=='end')L.push({my:1,lvl:me.lvl,d:-1});for(const i in P)if(G.pl[i].role==='seek'&&P[i].lvl>0)L.push({p:folk[i].p,lvl:P[i].lvl,d:hyp(P[i].x-me.x,P[i].z-me.z,(P[i].y-me.y)*2)});L.sort((a,b)=>a.d-b.d);
 world.torch.forEach((l,i)=>{const o=L[i];if(!o||mode!=='play'){l.intensity=0;l.shadow.autoUpdate=false;return}l.shadow.autoUpdate=true;let v=o.lvl;if(v<.35&&Math.sin(t*31)+Math.sin(t*47.3)+Math.sin(t*13.1)>1.1+v*2.4)v*=.35;const pw=.045+Math.pow(v,.75)*1;l.intensity=34*pw*(1-tube*.75)*Math.sqrt(opt.br/100);if(o.my)LU.uNear.value.w=(.02+.13*v)*(1-tube)*Math.sqrt(opt.br/100);l.color.setRGB(1,.62+.2*v,.3+.28*v);const open=o.my?smooth(FH+.6,FH+1.4,cam.position.y):o.p.mz.y>FH?1:0;l.distance=8+(9+9*open)*v;l.intensity*=1+.8*open;
  if(o.my){vDir.set(0,-.03,-1).applyQuaternion(cam.quaternion);me.td=me.td||vDir.clone();me.td.lerp(vDir,1-Math.exp(-16*dt)).normalize();vR.set(.12,-.1,-.14).applyQuaternion(cam.quaternion);l.position.copy(cam.position).add(vR);l.target.position.copy(cam.position).addScaledVector(me.td,8);hands.userData.lens.material.color.setRGB(.2+v*1.6,.17+v*1.3,.1+v*.8)}else{l.position.copy(o.p.mz);l.target.position.copy(o.p.mz).addScaledVector(o.p.dir,6)}});if(sk&&!me.on)hands.userData.lens.material.color.setRGB(.1,.09,.07)}
let hb=0,amb=6;
function sound(P,t,dt){if(!A.ready)return;const e=A.ear;e.x=cam.position.x;e.z=cam.position.z;e.y=cam.position.y-1.5;e.yaw=mode==='play'?me.yaw:0;const L=A.L,on=mode==='play'&&G&&G.ph!=='end';L.fan.to(tube>.5?.5:0,tube>.5?.8:.1);L.hum.to(tube>.5?(on?.045:.025):0,.03);L.crick.to(tube>.5?.12:.45,.8);let near=99;if(on&&G.ph==='dark'){const r=role();for(const i in P)if((G.pl[i].role==='seek')!==(r==='seek')&&(r!=='seek'))near=Math.min(near,hyp(P[i].x-me.x,P[i].z-me.z,(P[i].y-me.y)*2))}
 const dg=smooth(11,2,near);L.drone.to(on&&!lit?.1+dg*.3+smooth(60,0,G.t)*.12:0,.5);L.drone.l.frequency.setTargetAtTime(180+dg*700,A.c.currentTime,.3);L.mosq.to(on&&me.spot>=0&&SPOTS[me.spot].k==='bed'?smooth(.35,1,me.itch)*.5:0,.15);
 if(dg>.12&&role()==='hide'){hb-=dt;if(hb<0){hb=lerp(1.15,.44,dg);A.play('heart',{v:.25+dg*.75,wet:0})}}
 amb-=dt;if(amb<0){amb=9+Math.random()*13;if(mode==='play'){const k=pick(lit?['cooker','horn']:['dog','dog','horn']);A.play(k,{v:.13,wet:.6})}}
 if(on&&G.ph==='hide'){const s=Math.ceil(left());if(s!==me.ls){me.ls=s;if(s<=5&&s>0)A.play('tick',{v:.8})}}else if(on&&G.t<11){const s=Math.ceil(left());if(s!==me.ls){me.ls=s;if(s>0)A.play('tick',{v:.6})}}}
const left=()=>Math.max(0,G.t-(host?0:now()-G.at));
const KN={cupboard:'the cupboard',bed:'the bed',coat:'the coat'},IT={cupboard:['Keep still.','The door is starting to creak'],bed:['Keep still.','A mosquito has found you'],coat:['Keep still.','This coat is very dusty'],cov:['You are furniture.','The dust is tickling your nose']};
const arcC=$('#arcs'),ag=arcC.getContext('2d');
const setT=(e,v)=>{if(e._v!==v){e._v=v;e.textContent=v}},setH=(e,v)=>{if(e._v!==v){e._v=v;e.innerHTML=v}},disp=(e,v)=>{if(e._d!==v){e._d=v;e.style.display=v?'block':'none'}};
function hud(t,dt,P){const r=role(),T=left();setT($('#clock'),G.ph==='end'?'0:00':clock(T));$('#clock').classList.toggle('low',T<=10&&G.ph!=='end');setT($('#clab'),G.ph==='hide'?'Power goes in':G.ph==='dark'?'Power back in':'');G.fuse.forEach((f,i)=>$('#fz').children[i].style.setProperty('--k',f));
 const k=me.spot>=0?SPOTS[me.spot].k:me.cov?'cov':'';setVeil(r==='hide'&&playing()?k:'');
 let pr='';if(playing()&&me.stun<=0){if(r==='hide'){if(me.spot>=0)pr='<kbd>E</kbd> get out';else if(me.cov)pr='<kbd>F</kbd> take the sheet off';else if(aim)pr=aim.k==='fuse'?(fixing>=0?'Fixing. This is not quiet.':'Hold <kbd>E</kbd> to fix the fuse'):`<kbd>E</kbd> hide in ${KN[SPOTS[aim.i].k]}`}else if(r==='seek'){if(G.ph==='hide')pr='The shutter opens when the lights go out';else if(aim)pr=aim.k==='spot'?`Click to check ${KN[SPOTS[aim.i].k]}`:aim.k==='cov'||aim.cov?'Click to pull the sheet':'Click to grab!'}}if(playing()&&!free()&&!document.body.classList.contains('panelled'))pr='Click to take control';setH($('#prompt'),pr);$('#dot').classList.toggle('on',!!aim);
 disp($('#prog'),fixing>=0);if(fixing>=0)$('#prog i').style.width=G.fuse[fixing]*100+'%';
 const I=$('#itch');disp(I,r==='hide'&&!!k&&G.ph==='dark');if(k){setT(I.children[0],IT[k][me.itch>.55?1:0]);I.children[1].firstChild.style.width=me.itch*100+'%';I.classList.toggle('hot',me.itch>.75);I.lastElementChild.firstChild.style.width=me.br*100+'%'}
 const b=$('#bat');disp(b,r==='seek'&&G.ph!=='end');if(r==='seek'){[...b.children[1].children].forEach((c,i)=>c.classList.toggle('on',me.on&&me.lvl>i/5+.02));b.classList.toggle('low',G.ph==='dark'&&(me.lvl<.3||!me.on));setT(b.children[2],me.on?'Shake the mouse':'Torch is off')}
 const w=arcC.width=innerWidth,h=arcC.height=innerHeight;for(let i=arcs.length-1;i>=0;i--){const q=arcs[i];q.l-=dt;if(q.l<=0){arcs.splice(i,1);continue}const an=wrap(Math.atan2(-(q.x-me.x),-(q.z-me.z))-me.yaw),R0=Math.min(w,h)*.36+(1.7-q.l)*14,al=Math.min(1,q.l*1.4),c=-Math.PI/2-an;ag.strokeStyle=`rgba(242,179,61,${al*.9})`;ag.lineCap='round';for(let j=0;j<3;j++){ag.lineWidth=(6-j*1.7)*q.s;ag.beginPath();ag.arc(w/2,h/2,R0+j*12,c-.2+j*.045,c+.2-j*.045);ag.stroke()}ag.fillStyle=`rgba(255,236,190,${al})`;ag.font=`700 ${19*q.s}px "Baloo Thambi 2",sans-serif`;ag.textAlign='center';ag.textBaseline='middle';const up=q.y-me.y;ag.fillText(q.w+(up>1.5?' \u2191':up<-1.5?' \u2193':''),w/2+Math.cos(c)*(R0+54),h/2+Math.sin(c)*(R0+46))}}
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio,[.75,1.25,2][+opt.q])*scl);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(world)world.torch.forEach((l,i)=>{const s=[[512,256],[1024,512],[2048,1024]][+opt.q][i];if(l.shadow.mapSize.x!==s){l.shadow.mapSize.set(s,s);if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}})}

async function boot(){await new Promise(r=>setTimeout(r,30));try{await Promise.race([Promise.all([document.fonts.load('800 40px "Baloo Thambi 2"'),document.fonts.load('400 17px "Mukta Malar"')]),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 R=new THREE.WebGLRenderer({canvas:$('#c'),antialias:true,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1;scene=new THREE.Scene;scene.background=C3(0x0a1526);cam=new THREE.PerspectiveCamera(74,1,.05,90);cam.rotation.order='YXZ';scene.add(cam);world=new World(scene);
 hands=new THREE.Group;{const r=new THREE.Group,l=new THREE.Group,b=new Batch;b.geo('plain',cap(.036,.34),0x9a6442,new THREE.Matrix4().makeRotationX(Math.PI/2-.25).setPosition(.02,-.075,.2));b.ball('plain',0,-.022,.015,.043,0x9a6442,{sy:.8,sz:1.2});for(let i=0;i<4;i++)b.ball('plain',-.012,.012-.002*i,-.03+i*.024,.017,0x9a6442,{sx:1.5});const T=torchModel();r.add(b.build(),T);const c=new Batch;c.geo('plain',cap(.04,.46),0x9a6442,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(0,0,.25));c.ball('plain',0,0,-.03,.06,0x9a6442,{sy:.5});for(let i=0;i<4;i++)c.geo('plain',cap(.014,.06),0x9a6442,new THREE.Matrix4().makeRotationX(Math.PI/2).setPosition(-.039+i*.026,0,-.1));c.geo('plain',cap(.015,.045),0x9a6442,new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI/2,0,-.8)).setPosition(.07,0,-.045));l.add(c.build());hands.add(r,l);hands.userData={r,l,lens:T.userData.lens};hands.traverse(o=>{o.castShadow=false});cam.add(hands)}
 size();addEventListener('resize',size);$('#nm').value=store.get('nm','');sw();show('menu');const c=(QS.get('room')||'').toUpperCase().slice(0,5);if(c){$('#cd').value=c}
 try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'])));w.onmessage=tick}catch(e){setInterval(tick,50)}
 document.body.classList.remove('loading');if(QS.has('t'))window.__g={get G(){return G},get host(){return host},me,A,world,net,opt,keys,folk,get aim(){return aim},get tube(){return tube},get scl(){return scl},get noLock(){return noLock},turn,grab,act,leaveSpot,startSolo,render,get cam(){return cam},R,arcs,flush};frame()}
boot().catch(e=>{$('#lm').textContent='The game could not start. Try Chrome or Edge with graphics acceleration turned on.';console.error(e)});
