// Sound. Recordings (all CC0, credits at the top of the file) live in assets/audio1.js; hums and spare sounds are made here.
// Positions are in metres. Everything runs through one safety limiter, so nothing can clip.
const SND_SR=48000;
const sndNoise=()=>Math.random()*2-1;
// Names main.js may use -> clips in the pack. A list picks between groups.
const SND_ALIAS={scream:['scream_m','scream_f'],groan:['groan_m','groan_f'],fix:['repair'],thud:['down'],switch:['click'],drop:['pallet'],free:['stun'],unhook:['rescue'],torch:['click'],dead:['lose'],step_wet:['stepwet'],step_wood:['stepwood']};
// Trim, reach in metres, room echo, random pitch spread, and how strongly the sound ducks the ambience.
const SND_SET={step:[.85,13,.16,.07],stepwet:[.85,15,.2,.08],stepwood:[.7,15,.18,.07],stepmetal:[.6,18,.28,.06],stepkiller:[.95,26,.3,.05],
 bang:[1,46,.4,.05,.6],repair:[.75,17,.16,.09],skillping:[.6,14,.1,.015],skillgood:[.65,14,.12,.02],skillgreat:[.75,16,.2,.01],skillbad:[.95,46,.35,.03,.6],
 gendone:[1,55,.4,.01,.5],surge:[1,60,.45,.01,.6],blackout:[.95,60,.45,.01,.4],power:[1,70,.5,0,.4],gatelever:[.8,30,.3,.05],gateopen:[1,55,.4,.01,.3],
 swing:[.65,15,.12,.08],hit:[1,30,.25,.05,.5],down:[.85,22,.22,.05],pick:[.6,14,.15,.05],struggle:[.55,14,.14,.08],hook:[1,48,.4,.02,.6],
 scream:[.8,60,.5,.05],scream_m:[.8,60,.5,.05],scream_f:[.72,60,.5,.05],groan:[.5,14,.22,.06],groan_m:[.5,14,.22,.06],groan_f:[.5,14,.22,.05],breath:[.4,8,.08,.06],killerbreath:[.6,12,.15,.04],
 rescue:[.75,22,.22,.03],heal:[.4,9,.08,.08],stun:[1,32,.28,.04,.4],pallet:[1,38,.32,.04,.4],vault:[.7,20,.18,.07],break:[1,38,.32,.05,.3],kick:[1,36,.32,.04,.3],
 cupboard:[.6,15,.2,.06],underbed:[.5,10,.1,.06],creak:[.45,18,.35,.09],distant:[.3,40,.6,.1],heart:[.6,9,0,.01],thunder:[.9,200,.25,.07],hatch:[.9,34,.35,.02],
 escape:[.8,40,.3,0,.4],win:[.8,40,.3,0,.6],lose:[.9,40,.3,0,.6],click:[.5,7,.06,.05],sting:[.95,40,.3,.01,.7],spark:[.5,16,.2,.12],putt:[.7,24,.25,.05]};
// Plain made-in-code sounds, only heard if the pack is missing.
const sndSpare={
 make(sr,d,f){const n=d*sr|0,o=new Float32Array(n);let y=0,z=0,m=1e-6;for(let i=0;i<n;i++){const t=i/sr;y+=(sndNoise()-y)*f.lp;z+=(y-z)*f.hp;const ph=TAU*(f.f1*t+(f.f0-f.f1)*(1-Math.exp(-t*24))/24);o[i]=((y-z)*f.n+Math.sin(ph)*f.s+(f.m?Math.sin(t*TAU*f.m)*Math.sin(t*TAU*f.m*1.47)*Math.exp(-t*7)*.5:0))*Math.min(1,t/f.a)*Math.exp(-t/f.d);m=Math.max(m,Math.abs(o[i]))}for(let i=0;i<n;i++)o[i]*=f.p/m*Math.min(1,(n-i)/400);return o},
 kind(k){const S=(d,o)=>[d,{lp:.25,hp:.01,n:1,s:0,m:0,f0:90,f1:45,a:.002,d:.08,p:.8,...o}];
  if(/^step/.test(k))return S(.2,{n:.8,s:.6,d:.03,lp:.18,p:.5});if(/heart/.test(k))return S(.3,{n:0,s:1,f0:75,f1:44,d:.07,p:.9});
  if(/breath|heal|swing|pick|struggle|underbed|cloth/.test(k))return S(.5,{lp:.2,hp:.05,a:.12,d:.14,p:.35});if(/scream|groan/.test(k))return S(.9,{lp:.12,hp:.03,a:.08,d:.25,p:.4});
  if(/repair|click|skill(g|p)|cupboard|gate|kick|hook|rescue|hatch|creak/.test(k))return S(.5,{m:430,n:.7,d:.09,p:.6});if(/thunder/.test(k))return S(5,{lp:.02,hp:.001,a:.15,d:1.4,p:.8});return S(1.4,{n:.8,s:1,lp:.12,d:.28,p:.9})},
};
// Level of each endless bed at gain 1. Beds stay far under the hits, so a step in the dark can be heard.
const SND_BED={rainout:.25,gutter:.2,drips:.4,crick:.16,drone:.36,chase1:.5,chase2:.5,chase3:.46,genrun:.17,hum:.4,torchbuzz:.6};
class Sound{
 constructor(){let v=70;try{v=+(localStorage.pc_vol??70)}catch(e){}this.vol=v;this.b={};this.ready=false;this.real=false;this.ear={x:15,z:11,y:0,yaw:0};this.L={};this.G=[];this.last={};this.bag={};this.n=0;this.out01=0;this.pk=null}
 // Fetch the pack early if you like (menu); start() does it anyway.
 load(){return this.pk||(this.pk=(typeof loadPack==='function'?loadPack('audio1'):Promise.reject()).then(()=>true,()=>false))}
 start(){if(this.c){if(this.c.state!=='running')this.c.resume().catch(()=>{});return this.go}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return Promise.resolve();
  let c;try{c=new AC({latencyHint:'interactive'})}catch(e){return Promise.resolve()}this.c=c;c.resume?.().catch(()=>{});this.graph(c);return this.go=this.fill(c)}
 graph(c){const G=(v,to)=>{const g=c.createGain();g.gain.value=v;if(to)g.connect(to);return g};
  // master: volume -> limiter -> soft ceiling at -1.2 dB
  const cv=new Float32Array(4097);for(let i=0;i<4097;i++){const x=(i/2048-1)*2,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.62?a:.62+.25*Math.tanh((a-.62)/.25))}
  this.end=G(1,c.destination);const sh=c.createWaveShaper();sh.curve=cv;sh.connect(this.end);const half=G(.5,sh);
  const lm=c.createDynamicsCompressor();lm.threshold.value=-7;lm.knee.value=5;lm.ratio.value=14;lm.attack.value=.002;lm.release.value=.16;const mk=G(.72,half);lm.connect(mk);
  this.g=G((this.vol/100)**1.6,lm);this.out=G(1,this.g);
  this.amb=G(1,this.out);this.mus=G(1,this.out);// quiet beds and music step back under strong hits
  // two spaces: a hard concrete room and the open courtyard with its late slaps
  const ir=(d,k,lp0,lp1,slaps)=>{const n=d*c.sampleRate|0,b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const o=b.getChannelData(ch);let y=0,e=0;for(let i=0;i<n;i++){const t=i/c.sampleRate,a=1-Math.exp(-TAU*lerp(lp0,lp1,Math.min(1,t/d*1.6))/c.sampleRate);y+=(sndNoise()-y)*a;o[i]=y*Math.exp(-t*k)*Math.min(1,t/.004)}for(const[t,g]of slaps){const s=(t+(ch?.0017:0)*(1+t*9))*c.sampleRate|0;for(let i=0;i<260&&s+i<n;i++)o[s+i]+=sndNoise()*g*Math.exp(-i/60)*.5}for(let i=0;i<n;i++)e+=o[i]*o[i];e=1/Math.sqrt(e);for(let i=0;i<n;i++)o[i]*=e}return b};
  const V=(b,g)=>{const v=c.createConvolver();v.normalize=false;v.buffer=b;const h=c.createBiquadFilter();h.type='highpass';h.frequency.value=130;const r=G(g,this.out);v.connect(h).connect(r);const s=G(1,v);return{s,r}};
  this.rm=V(ir(1.7,4.4,5200,900,[[.007,.5],[.013,.4],[.021,.34],[.031,.25],[.043,.18]]),.8);this.ct=V(ir(2.8,2.7,4200,600,[[.036,.5],[.061,.42],[.088,.3],[.12,.24],[.17,.16]]),.7);
  this.send=G(1);this.ct.w=G(0,this.ct.s);this.rm.w=G(1,this.rm.s);this.send.connect(this.ct.w);this.send.connect(this.rm.w);
  this.pan().connect(this.out)}// a spare panner now makes the browser load its head model before the first step
 async fill(c){const ok=await this.load(),jobs=[];let meta=null;
  if(ok){try{meta=JSON.parse(atob(ASSET.snd_loops))}catch(e){}
   for(const key in ASSET){const m=/^snd_(.+)_(\d+)$/.exec(key);if(m)jobs.push((async()=>{try{const b=await c.decodeAudioData(assetBuf(key));(this.b[m[1]]=this.b[m[1]]||[])[+m[2]]=b;delete ASSET[key]}catch(e){}})())}}
  await Promise.all(jobs);for(const k in this.b)this.b[k]=this.b[k].filter(Boolean);this.real=!!this.b.step?.length;
  const buf=(a,sr)=>{const b=c.createBuffer(1,a.length,sr);b.copyToChannel(a,0);return b};
  for(const k in SND_SET)if(!this.b[k]?.length&&!SND_ALIAS[k]){const[d,o]=sndSpare.kind(k);this.b[k]=[buf(sndSpare.make(24000,d,o),24000)]}
  this.meta=meta||{pad:0,len:{}};
  const N=c.sampleRate,tone=(d,f)=>{const n=d*N|0,o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=f(i/N,i);return buf(o,N)};
  // tube light ballast: 100 Hz and its hard edges, with a slow uneven tremble
  this.b.hum=[tone(4,t=>{let s=0;for(const[h,g]of[[100,.5],[200,.28],[300,.3],[500,.12],[700,.15],[900,.07],[1300,.06],[2100,.025]])s+=Math.sin(TAU*h*t+h)*g;return Math.tanh(s*1.2)*.3*(1+.12*Math.sin(TAU*.5*t)+.07*Math.sin(TAU*1.75*t+1))})];
  let hy=0,cr=0;this.b.torchbuzz=[tone(5,t=>{const x=sndNoise();hy+=(x-hy)*.4;if(Math.random()<.00006)cr=1;cr*=.985;return(Math.sin(TAU*200*t)*.10+Math.sin(TAU*600*t)*.05+Math.sin(TAU*3000*t)*.02)*(1+.3*Math.sin(TAU*1.4*t))+(x-hy)*(.012+cr*.35)})];
  if(!this.b.rainout){let a=0;const r=k=>tone(6,()=>{a+=(sndNoise()-a)*k;return a*.35});this.b.rainout=[r(.5)];this.b.gutter=[r(.12)];this.b.drips=[tone(1,()=>0)];this.b.crick=[tone(1,()=>0)];this.b.genrun=[tone(1,t=>Math.tanh(Math.sin(TAU*25*t)*2+Math.sin(TAU*50*t)+Math.sin(TAU*75*t))*.4)];this.b.drone=[tone(8,t=>[55,58.25,82.5].reduce((s,f,i)=>s+Math.sin(TAU*Math.round(f*8)/8*t)*(.5+.5*Math.sin(TAU*t*(i+1)/8)),0)*.25)];const p=(q,v)=>tone(1.5,t=>{const x=t%q;return Math.sin(TAU*(48*x+3*(1-Math.exp(-x*30))))*Math.exp(-x*9)*v});this.b.chase1=[p(.5,.7)];this.b.chase2=[p(.25,.25)];this.b.chase3=[tone(1.5,t=>Math.sin(TAU*330*t)*Math.sin(TAU*350*t)*.12)]}
  this.loops();this.ready=true;if(this._pl)this.place(this._pl)}
 volume(v){this.vol=v;try{localStorage.pc_vol=v}catch(e){}if(this.g)this.g.gain.setTargetAtTime((v/100)**1.6,this.c.currentTime,.03)}
 src(k,rate=1,off=0,at=0){const c=this.c,s=c.createBufferSource(),b=this.b[k][0],p=this.meta.len[k]?this.meta.pad:0,n=this.meta.len[k]||b.duration;s.buffer=b;s.loop=true;s.loopStart=p;s.loopEnd=Math.min(p+n,b.duration);s.playbackRate.value=rate;s.start(at,p+off%n);return s}
 // a looping bed; wide = second copy from another place in the loop on the other ear, so it fills the space
 loop(k,o={}){const c=this.c,a=c.createGain(),l=c.createBiquadFilter();a.gain.value=0;l.type='lowpass';l.frequency.value=o.f||20000;l.connect(a).connect(o.to||this.amb);const n=this.meta.len[k]||this.b[k][0].duration;
  if(o.wide)for(const s of[-1,1]){const p=c.createStereoPanner();p.pan.value=s*o.wide;this.src(k,s>0?1:.985,s>0?0:n*.47,o.at||0).connect(p).connect(l)}else this.src(k,1,0,o.at||0).connect(l);
  if(o.wet){const w=c.createGain();w.gain.value=o.wet;a.connect(w).connect(this.send)}let cur=0;const T=SND_BED[k]||1;
  return{a,l,to:(v,t=.2)=>{if(!(Math.abs(v-cur)>.002)&&!(v===0&&cur))return;cur=v;a.gain.setTargetAtTime(v*T,c.currentTime,Math.max(.005,t))}}}
 loops(){const c=this.c,at=c.currentTime+.06,W=[this.loop('rainout',{wide:.8,f:9000}),this.loop('rainout',{wide:.5,f:420}),this.loop('gutter',{wide:.7,f:2600,wet:.12})];
  const ch=[1,2,3].map(i=>this.loop('chase'+i,{to:this.mus,at,wet:.05})),t2=this;let rv=0,ck=0;
  const rain=(t=.5)=>{const o=t2.out01;W[0].to(rv*(.04+.96*o**1.3)*.85,t);W[1].to(rv*(1-.6*o)*1.1,t);W[2].to(rv*(.3+.25*o)*.75,t);W[0].l.frequency.setTargetAtTime(2200+9500*o,c.currentTime,t)};
  this.L={hum:this.loop('hum',{f:3800}),torchbuzz:this.loop('torchbuzz'),drips:this.loop('drips',{wide:.6,wet:.5}),crick:this.loop('crick',{wide:.7,f:5200,wet:.1}),drone:this.loop('drone',{wide:.45,to:this.mus,f:900}),
   rain:{to:(v,t)=>{rv=v;rain(t)},upd:rain},
   // 0..1: pulse first, then the driving strings and metal, then the high tremolo and brass
   chase:{to:(v,t=.8)=>{v=clamp(v,0,1);const m=v>ck?t:t*1.8;ck=v;ch[0].to(v<=0?0:.35+.5*smooth(0,.45,v),m);ch[1].to(.8*smooth(.25,.65,v),m);ch[2].to(.78*smooth(.55,1,v),m);ch[0].l.frequency.setTargetAtTime(500+12000*smooth(.05,.6,v),c.currentTime,m)}},
   terror:{to:v=>this.terror(v)}};this.L.dread=this.L.drone;
  this.hb=0;this.tk=0;this._am=c.currentTime+6;clearInterval(this.iv);this.iv=setInterval(()=>this.tick(),90)}
 // How open the listener's spot is to the sky, and how much echo the room has. Call it often; it glides.
 // 0..1: insects, drips and stray noises stop as danger comes close
 hush(v){this.hv=v;if(this.L&&this.L.crick)this.L.crick.to(Math.round((.25+.6*(this.out01||0))*Math.max(0,1-v*1.5)*(this.mood?1:.5)*20)/20,v>.3?.35:1.6)}
 place(o){this._pl=o;const v=clamp(o.outdoor??0,0,1),r=clamp(o.room??(1-v),0,1);if(!this.ready||Math.abs(v-this.out01)<.01&&Math.abs(r-(this.rm01??-1))<.01)return;this.out01=v;this.rm01=r;const t=this.c.currentTime;this.ct.w.gain.setTargetAtTime(.25+.75*v,t,.4);this.rm.w.gain.setTargetAtTime(.25+.75*r,t,.4);this.L.rain.upd(.45)}
 // Killer near: 0 none, 1 on top of you. Runs the heartbeat by itself.
 terror(k){this.tk=clamp(k||0,0,1)}
 tick(){if(!this.ready||this.c.state!=='running')return;const t=this.c.currentTime;
  if(this.tk>.03){if(this.hb<t){const k=this.tk;this.hb=t+lerp(1.12,.4,k**.8);this.play('heart',{v:.22+.78*k**1.2,wet:0})}}else if(this.hb<t)this.hb=t+.1;
  if(this.mood&&!(this.hv>.35)&&t>this._am){this._am=t+11+Math.random()*21;const a=Math.random()*TAU,d=9+Math.random()*9,e=this.ear;this.play(Math.random()<.62?'distant':'creak',{x:e.x+Math.cos(a)*d,z:e.z+Math.sin(a)*d,y:e.y+(Math.random()<.5?3.2:0),v:.55*this.mood,r:30,far:1})}}
 // Now and then a far creak or door somewhere in the building. 0 off .. 1
 ambience(k){this.mood=k}
 // How a sound at x,y,z reaches the ear: gain, brightness and direction
 hear(x,y,z,far){const e=this.ear,dx=x-e.x,dy=(y||0)-(e.y||0),dz=z-e.z,d=hyp(dx,dy,dz);let blk=0;const up=Math.abs(dy)>1.7;
  if(d>.7&&typeof sees==='function'){try{const see=(ax,az,ay)=>sees(ax,az,ay,x,z,(y||0)+1.2,typeof SOUND==='undefined'?undefined:SOUND);if(!see(e.x,e.z,(e.y||0)+1.5)){blk=1;
    // a way round a door frame or corner lets part of it through
    const n=1/Math.max(.1,hyp(dx,dz)),px=-dz*n*1.1,pz=dx*n*1.1;if(!up&&(see(e.x+px,e.z+pz,(e.y||0)+1.5)||see(e.x-px,e.z-pz,(e.y||0)+1.5)))blk=.5}}catch(_){}}
  if(up&&blk)blk=1.35;
  let g=1/(1+(d/far*2.8)**2);g*=smooth(1.5,.8,d/far*.62);g*=[1,.8,.55][Math.round(Math.min(blk,1)*2)]*(blk>1?.72:1);
  let f=clamp(17000*Math.exp(-d/17),1800,17000);if(blk)f=Math.min(f,blk<1?3400:blk>1?620:1150);
  const cy=Math.cos(e.yaw),sy=Math.sin(e.yaw),q=1/Math.max(d,.001);return{d,g,f,blk,rx:(dx*cy-dz*sy)*q,ry:dy*q,rz:(dx*sy+dz*cy)*q}}
 aim(p,h){const k=smooth(0,1.1,h.d),c=this.c.currentTime,X=h.rx*k,Y=h.ry*k,Z=h.rz*k-(1-k)*.9;if(p.positionX){p.positionX.setValueAtTime(X,c);p.positionY.setValueAtTime(Y,c);p.positionZ.setValueAtTime(Z,c)}else p.setPosition(X,Y,Z)}
 pan(){const p=this.c.createPanner();p.panningModel='HRTF';p.distanceModel='linear';p.rolloffFactor=0;p.refDistance=1;return p}
 choose(k){const a=SND_ALIAS[k];if(a)k=a.length>1?pick(a):a[0];const n=this.b[k]?.length;if(!n)return null;let q=this.bag[k];if(!q||!q.length){q=shuffle([...Array(n).keys()]);if(n>1&&q[q.length-1]===this.last[k])q.unshift(q.pop());this.bag[k]=q}const i=q.pop();this.last[k]=i;return[k,this.b[k][i]]}
 // o: x,y,z where; v volume; r reach in metres; delay seconds; wet 0..1 echo; pitch (or rate) 1 = normal. Without x it plays in your head.
 play(name,o={}){if(!this.ready||this.c.state!=='running'||o.v===0)return;const S=SND_SET[name]||SND_SET[SND_ALIAS[name]?.[0]]||[.6,15,.15,.05],c=this.c,t=c.currentTime+Math.max(0,o.delay||0);
  const K=name+(o.x===undefined?'':(o.x*2|0)+','+(o.z*2|0));if(!this.tm)this.tm={};if(t-(this.tm[K]??-9)<.045&&t>=(this.tm[K]??-9))return;
  let v=S[0]*(o.v??1)*(.92+Math.random()*.16),h=null;
  if(o.x!==undefined&&Number.isFinite(o.x)&&Number.isFinite(o.z)){h=this.hear(o.x,o.y||0,o.z,o.r||S[1]);v*=h.g;if(v<.003)return}
  if(this.n>44&&v<.12)return;const q=this.choose(name);if(!q)return;this.tm[K]=t;
  const s=c.createBufferSource(),g=c.createGain(),wet=c.createGain();s.buffer=q[1];s.playbackRate.value=clamp((o.pitch||o.rate||1)*(1+(Math.random()*2-1)*S[3]),.25,4);g.gain.value=v;s.connect(g);const N=[s,g,wet];
  const w=o.wet??S[2];
  if(h){const l=c.createBiquadFilter(),p=this.pan();l.type='lowpass';l.Q.value=.3;l.frequency.value=h.f;this.aim(p,h);g.connect(l).connect(p).connect(this.out);l.connect(wet);wet.gain.value=Math.min(1.1,w*(1+h.d/11)*(h.blk?1.5:1));N.push(l,p)}else{g.connect(this.out);g.connect(wet);wet.gain.value=w*.7}
  if(w>0)wet.connect(this.send);
  if(S[4]&&v>.2){const k=1-S[4]*Math.min(1,v)*.75,T=.5+S[4];for(const m of[this.amb.gain,this.mus.gain]){m.cancelScheduledValues(t);m.setTargetAtTime(k,t,.015);m.setTargetAtTime(1,t+.18+T*.4,T)}}
  this.n++;s.onended=()=>{this.n--;for(const x of N)x.disconnect()};s.start(t);return s}
 // Generators: call every frame (or a few times a second) with [{x,y,z,p,on,k}]. p rising = somebody works on it: it coughs and catches more often. on = steady engine.
 gens(list){if(!this.ready||!list||this.c.state!=='running')return;const c=this.c,t=c.currentTime,go=!(t-(this._gt||-1)<.1);
  for(let i=0;i<Math.max(list.length,this.G.length);i++){const e=list[i];let s=this.G[i];
   if(s&&(!e||e.x!==s.x||e.z!==s.z||!e.on&&s.on)){this.stopGen(s);s=this.G[i]=null}if(!e)continue;
   if(!s)s=this.G[i]={x:e.x,z:e.z,p:e.p||0,up:-9,dn:-9,nx:0,on:0};
   if(e.p>s.p+1e-5){s.up=t;s.p=e.p}else if(e.p<s.p-1e-5){if(e.p<s.p-.05)s.up=-9;s.dn=t;s.p=e.p}
   if(e.on){if(!s.on){s.on=1;s.g=c.createGain();s.g.gain.value=0;s.l=c.createBiquadFilter();s.l.type='lowpass';s.a=c.createGain();s.a.gain.value=0;s.a.gain.setTargetAtTime(1,t+(this.fresh?1.6:0),.9);s.w=c.createGain();s.w.gain.value=.22;s.pn=this.pan();s.s=this.src('genrun',.96+(i%5)*.022,i*.7);s.s.connect(s.a).connect(s.g).connect(s.l).connect(s.pn).connect(this.amb);s.l.connect(s.w).connect(this.send);s.at=0}
    if(go||!s.at){const h=this.hear(e.x,e.y||0,e.z,30);s.g.gain.setTargetAtTime(h.g*SND_BED.genrun,t,.12);s.l.frequency.setTargetAtTime(h.f*.8,t,.12);this.aim(s.pn,h);s.at=1}}
   else if(t>s.nx){const p=e.p||0,o={x:e.x,y:e.y||0,z:e.z};
    if(t-s.up<.7){// worked on: starts as lone dry coughs, ends almost running
     const n=1+(Math.random()*(1+p*5)|0);let d=0;for(let j=0;j<n;j++){this.play('putt',{...o,v:(.3+.6*p)*(1-j*.05),pitch:.72+.42*p+j*.012,delay:d});d+=lerp(.24,.105,p)*(.92+Math.random()*.16)}if(Math.random()<.10)this.play('spark',{...o,v:.35});s.nx=t+d+lerp(.95,.06,p**.7)*(.6+Math.random()*.8)}
    else if(e.k||t-s.dn<.7){this.play('spark',{...o,v:.5});if(Math.random()<.4)this.play('putt',{...o,v:.3,pitch:.55});s.nx=t+.9+Math.random()*1.8}
    else s.nx=t+.12}}
  if(go)this._gt=t;this.fresh=true}
 stopGen(s){if(s.s){const t=this.c.currentTime,N=[s.s,s.a,s.g,s.l,s.w,s.pn];s.a.gain.cancelScheduledValues(t);s.a.gain.setTargetAtTime(0,t,.15);s.s.onended=()=>N.forEach(x=>x.disconnect());s.s.stop(t+1);s.s=null}}
 // Everything quiet at once (leaving a match)
 calm(t=.6){this.terror(0);this.mood=0;for(const s of this.G)if(s)this.stopGen(s);this.G=[];this.fresh=false;for(const k of['hum','torchbuzz','drone','chase','rain','drips','crick'])this.L[k]?.to(0,t)}
}
