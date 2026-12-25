// Rooms: the host's browser runs the round and passes everyone's position on. PeerJS's free public service only introduces the browsers.
const MAXP=6,ABC='ABCDEFGHJKLMNPQRSTUVWXYZ',PRE='power-cut-3-',TIMEOUT=10000;
const cleanName=(n,d)=>String(n||'').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').trim().slice(0,14)||d;
class Net{
 constructor(on){this.on=on;this.reset()}
 reset(){this.peer=this.up=null;this.isHost=false;this.code='';this.id=0;this.con=new Map();clearInterval(this.hb)}
 get live(){return!!this.code}
 open(id){return new Promise((y,x)=>{const p=new Peer(id,{debug:0}),t=setTimeout(()=>{p.destroy();x(new Error('Could not reach the room service. Check your internet and try again.'))},12000);p.once('open',()=>{clearTimeout(t);y(p)});p.once('error',e=>{clearTimeout(t);p.destroy();x(e)})})}
 say(e){const t=e&&e.type;return t==='peer-unavailable'?new Error('No room with that code. Check it with your friend.'):t?new Error('Could not reach the room service. Check your internet and try again.'):e}
 beat(){let was=performance.now();this.hb=setInterval(()=>{const n=performance.now(),held=n-was>3500;was=n;   // held: this computer itself froze for a moment, so the silence proves nothing
  if(held)for(const c of this.isHost?this.con.values():[this.up])if(c)c.seen=n;
  for(const c of this.isHost?[...this.con.values()]:[this.up])if(c){this.tx(c,{k:'p'});if(n-c.seen>(this.isHost?14000:10000))this.lost(c)}},2000)}
 tx(c,m){try{if(c&&c.open)c.send(m)}catch(e){}}
 // movement goes on its own channel that never waits for a lost packet
 fast(c,f){try{const d=c.fast=c.peerConnection.createDataChannel('move',{negotiated:true,id:900,ordered:false,maxRetransmits:0});d.onmessage=e=>{c.seen=performance.now();try{f(JSON.parse(e.data))}catch(x){}}}catch(e){c.fast=null}}
 quick(c,m){const f=c.fast;if(f&&f.readyState==='open'){if(f.bufferedAmount<6000)f.send(JSON.stringify(m))}else this.tx(c,m)}
 async host(){this.leave();const me=this.tok={};let p,code;for(let i=0;!p;i++){code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>ABC[v%24]).join('');try{p=await this.open(PRE+code)}catch(e){if(e.type!=='unavailable-id'||i>4)throw this.say(e)}}
  if(this.tok!==me){p.destroy();return null}this.peer=p;this.code=code;this.isHost=true;this.beat();p.on('error',()=>{});p.on('disconnected',()=>setTimeout(()=>{if(this.peer===p&&!p.destroyed)p.reconnect()},1500));
  p.on('connection',c=>{c.seen=performance.now();this.con.set(c.connectionId,c);c.on('open',()=>this.fast(c,m=>this.guest(c,m)));c.on('data',m=>this.guest(c,m));const l=()=>this.lost(c);c.on('close',l);c.on('error',l)});return code}
 guest(c,m){c.seen=performance.now();if(!m||typeof m!=='object')return;if(m.k==='hi'&&!c.rid){const id=this.on.want(cleanName(m.n,''));if(!id){this.tx(c,{k:'full'});return}c.rid=id;this.tx(c,{k:'ok',i:id});this.on.joined(id);return}if(!c.rid)return;if(m.k==='m')this.on.move(c.rid,m.d);else if(m.k==='a')this.on.act(c.rid,m.a)}
 async join(code,name){this.leave();const me=this.tok={};let p;try{p=await this.open(undefined)}catch(e){throw this.say(e)}if(this.tok!==me){p.destroy();return}
  try{await new Promise((y,x)=>{const t=setTimeout(()=>x(new Error('Found the room but could not connect. A strict office or mobile network can block this. Try another Wi-Fi.')),TIMEOUT),fin=(f,v)=>{clearTimeout(t);f(v)};p.on('error',e=>fin(x,this.say(e)));const c=p.connect(PRE+code,{serialization:'json',reliable:true});this.up=c;c.seen=performance.now();
   c.on('open',()=>{this.fast(c,m=>this.on.msg(m));this.tx(c,{k:'hi',n:name})});c.on('close',()=>{fin(x,new Error('The room closed.'));this.lost(c)});
   c.on('data',m=>{c.seen=performance.now();if(!m||typeof m!=='object')return;if(m.k==='full')fin(x,new Error('That room is full. It holds '+MAXP+' people.'));else if(m.k==='ok'){this.id=m.i|0;this.code=code;this.peer=p;this.on.ok&&this.on.ok(this.id);fin(y)}else this.on.msg(m)})})}
  catch(e){p.destroy();this.up=null;throw e}if(this.tok!==me){p.destroy();return}this.beat()}
 lost(c){if(this.isHost){if(!this.con.delete(c.connectionId))return;try{c.close()}catch(e){}if(c.rid)this.on.left(c.rid)}else if(c===this.up&&this.code){this.leave();this.on.end('The host left, so the room closed.')}}
 all(m,quick){for(const c of this.con.values())if(c.rid)quick?this.quick(c,m):this.tx(c,m)}
 leave(){this.tok=null;const p=this.peer;this.reset();if(p)p.destroy()}
}
