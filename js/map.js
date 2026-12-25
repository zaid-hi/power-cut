// Kaveri High School: classrooms round an open quadrangle, half an upper floor, and the roof terrace. Metres. x runs east, z runs south, y is up.
// r is which way a thing faces: 0 south, 1 east, 2 north, 3 west.
const W=36,D=25,H=3,FH=3.2;   // FH: height of the upper floor
const ROOMS=[
 {n:'Class 6',x0:0,z0:0,x1:10,z1:7,tube:[[5,.2,0],[6,6.8,0]],fan:[5.4,3.4]},
 {n:'Class 7',x0:10,z0:0,x1:18,z1:7,tube:[[14,.2,0],[14,6.8,0]],fan:[13.4,3.4]},
 {n:'Library',x0:18,z0:0,x1:26,z1:7,tube:[[22,.2,0],[22,6.8,0]],fan:[22,5]},
 {n:'Staff room',x0:26,z0:0,x1:36,z1:7,tube:[[31,.2,0],[29.6,6.8,0]],fan:[31,3.3]},
 {n:'Science lab',x0:0,z0:7,x1:8,z1:19,tube:[[.2,11.2,1],[.2,14.8,1],[7.8,13,1]],fan:[4,11.4]},
 {n:"Principal's office",x0:28,z0:7,x1:36,z1:12,tube:[[35.8,9.6,1],[30.4,7.2,0]],fan:[31.6,9.6]},
 {n:'Class 8',x0:28,z0:12,x1:36,z1:19,tube:[[35.8,15.6,1],[28.2,15.5,1]],fan:[32,15.7]},
 {n:'Canteen',x0:0,z0:19,x1:10,z1:25,tube:[[6.4,24.8,0],[5,19.2,0]],fan:[6.2,21.8]},
 {n:'Stairs',x0:10,z0:19,x1:14,z1:25,tube:[[13.8,19.9,1]]},
 {n:'Entrance',x0:14,z0:19,x1:22,z1:25,tube:[[14.2,22,1],[21.8,22,1]]},
 {n:'Toilets',x0:22,z0:19,x1:26,z1:25,tube:[[22.2,22,1],[23.4,24.8,0]]},
 {n:'Sports room',x0:26,z0:19,x1:36,z1:25,tube:[[31.5,24.8,0],[30,19.2,0]],fan:[31,22]},
 {n:'Corridor',x0:8,z0:7,x1:28,z1:19,tube:[[14,7.2,0],[22,7.2,0],[15.2,18.8,0],[21,18.8,0],[8.2,13,1],[27.8,12,1]]}];
const ROOMS2=[
 {n:'Class 9',x0:0,z0:0,x1:10,z1:7,tube:[[5,.2,0],[6,6.8,0]]},
 {n:'Class 10',x0:10,z0:0,x1:18,z1:7,tube:[[14,.2,0],[14,6.8,0]]},
 {n:'Computer room',x0:18,z0:0,x1:26,z1:7,tube:[[22,.2,0],[22,6.8,0]]},
 {n:'Exam hall',x0:0,z0:7,x1:8,z1:19,tube:[[.2,11.2,1],[7.8,13,1],[.2,16,1]]},
 {n:'Stair head',x0:10,z0:19,x1:14,z1:25,tube:[[13.8,22,1]]},
 {n:'Terrace',x0:0,z0:0,x1:36,z1:25,tube:[[14,7.2,0],[22,7.2,0],[8.2,13,1],[12,18.8,0],[31,.25,0],[35.75,8,1],[35.75,18,1],[20,24.75,0],[30,24.75,0],[5,24.75,0]]}];
const COURT={x0:10.5,z0:9.5,x1:25.5,z1:16.5},METER={x0:0,z0:21,x1:4,z1:25,x:2,z:23};
const inCourt=(x,z)=>x>COURT.x0&&x<COURT.x1&&z>COURT.z0&&z<COURT.z1;
// walls: [axis, line, from, to, doors [centre,width]]. The opening at z=25 is the school gate, locked for the night.
const WALLS=[['x',0,0,W,[]],['x',D,0,W,[[18,2.4]]],['z',0,0,D,[]],['z',W,0,D,[]],
 ['x',7,0,W,[[3.4,1.2],[9,1.2],[11.4,1.2],[16.6,1.2],[19.4,1.2],[24.6,1.2],[27,1.2],[32,1.2]]],
 ['z',10,0,7,[]],['z',18,0,7,[]],['z',26,0,7,[[3.5,1.2]]],
 ['z',8,7,19,[[8.4,1.2],[17.6,1.2]]],['z',28,7,19,[[10.4,1.2],[13.2,1.2],[17.8,1.2]]],['x',12,28,W,[]],
 ['x',19,0,W,[[9,1.2],[12,2.4],[18,3],[24,1.2],[27.2,1.2],[33,1.2]]],
 ['z',10,19,D,[[21,1.5]]],['z',14,19,D,[]],['z',22,19,D,[]],['z',26,19,D,[]],
 ['x',21,0,4,[]],['z',4,21,D,[[23,1.3]]]];
const WALLS2=[['x',7,0,26,[[3.4,1.2],[9,1.2],[11.4,1.2],[16.6,1.2],[19.4,1.2],[24.6,1.2]]],['z',10,0,7,[]],['z',18,0,7,[]],['z',26,0,7,[[3.5,1.2]]],['x',0,0,26,[]],['z',0,0,19,[]],
 ['z',8,7,19,[[8.4,1.2],[17.6,1.2]]],['x',19,0,8,[[4,1.2]]],
 ['x',19,10,14,[[12,2]]],['z',10,19,D,[[19.75,1.1]]],['z',14,19,D,[]],['x',D,10,14,[]]];
// barred windows between classrooms and corridor: [axis, line, centre, width, floor]. You can see and hear through them.
const WY0=1.12,WY1=2.28;
const IWIN=[['x',7,14,1.7,0],['x',7,22,1.7,0],['z',8,11.4,1.7,0],['z',8,14.7,1.7,0],['z',28,8.5,.9,0],['z',28,15.5,1.7,0],['x',7,14,1.7,1],['x',7,22,1.7,1],['z',8,11.2,1.5,1],['z',8,14.9,1.5,1]];
// low wall round the edge of the roof
const PARAPET=[['x',0,26,W],['z',W,0,D],['x',D,0,10],['x',D,14,W],['z',0,19,D]];
// railing round the quadrangle, with two gaps you can jump through
const RAILS=[['x',9.5,10.5,25.5],['x',16.5,10.5,25.5],['z',10.5,9.5,12.8],['z',10.5,14,16.5],['z',25.5,9.5,12.8],['z',25.5,14,16.5],['x',20.4,12,14]];
const DOORH=2.15,TH=.1;
const SOLID=[],WBOX=[],DOORS=[];   // SOLID: {x0,z0,x1,z1,h}
for(const[ax,c,a,b,ds,y0]of[...WALLS.map(w=>[...w,0]),...WALLS2.map(w=>[...w,FH])]){const e=ax==='x'?TH:0;let p=a-e;const put=(q0,q1)=>{if(q1-q0<.02)return;const s=ax==='x'?{x0:q0,x1:q1,z0:c-TH,z1:c+TH,y0,h:y0?FH+2.6:H}:{z0:q0,z1:q1,x0:c-TH,x1:c+TH,y0,h:y0?FH+2.6:H};SOLID.push(s);WBOX.push(s)};
 const L=[...ds.map(d=>[...d,0]),...IWIN.filter(q=>q[0]===ax&&q[1]===c&&(q[4]?FH:0)===y0&&q[2]>a&&q[2]<b).map(q=>[q[2],q[3],1])].sort((p,q)=>p[0]-q[0]);
 for(const[m,w,win]of L){put(p,m-w/2);if(win)for(const[lo,hi]of[[0,WY0],[WY1,y0?2.6:H]]){const g=ax==='x'?{x0:m-w/2,x1:m+w/2,z0:c-TH,z1:c+TH}:{z0:m-w/2,z1:m+w/2,x0:c-TH,x1:c+TH};Object.assign(g,{y0:y0+lo,h:y0+hi});SOLID.push(g);WBOX.push(g)}else DOORS.push({ax,c,m,w,y:y0,gate:c===0||c===D?1:0});p=m+w/2}put(p,b+e)}
const bar=(ax,c,a,b,t,y0,h,o)=>SOLID.push(ax==='x'?{x0:a,x1:b,z0:c-t,z1:c+t,y0,h,...o}:{z0:a,z1:b,x0:c-t,x1:c+t,y0,h,...o});
for(const[ax,c,a,b]of PARAPET)bar(ax,c,a,b,.1,FH,FH+1.05);for(const[ax,c,a,b]of RAILS)bar(ax,c,a,b,.04,FH,FH+.95,{rail:1});
// the staircase: up the east side, half landing at the back, then up the west side
const ST={x0:10,x1:14,xm:12,z0:20.4,z1:23.6,zb:25,h:FH/2};
SOLID.push({x0:11.94,x1:12.06,z0:ST.z0,z1:ST.z1,y0:0,h:FH+.95},{x0:10.1,x1:11.94,z0:22.7,z1:24.9,y0:0,h:1.45});
// floors, as things you can't see or hear through
const SLAB=[[0,W,0,9.5],[0,10,9.5,D],[25.5,W,9.5,D],[14,25.5,16.5,D],[10,10.5,9.5,20.4],[10.5,14,16.5,20.4]].map(b=>({x0:b[0],x1:b[1],z0:b[2],z1:b[3],y0:3,h:FH}));
for(let i=0;i<4;i++){const a=ST.z0+i*.8;SLAB.push({x0:12,x1:14,z0:a,z1:a+.8,y0:0,h:i*.4+.1},{x0:10,x1:12,z0:a,z1:a+.8,y0:FH-(i+1)*.4-.25,h:FH-(i+1)*.4})}SLAB.push({x0:10,x1:14,z0:ST.z1,z1:ST.zb,y0:0,h:1.5});
// ceilings of the upper rooms
for(const r of ROOMS2)if(r.n!=='Terrace')SLAB.push({x0:r.x0,x1:r.x1,z0:r.z0,z1:r.z1,y0:FH+2.5,h:FH+2.8});
// the floor under a point, for somebody whose feet are at height y
function ground(x,z,y=0){const L=[];if(x>ST.x0&&x<ST.x1&&z>ST.z0){const k=clamp((z-ST.z0)/(ST.z1-ST.z0),0,1);if(x>=ST.xm)L.push(k*ST.h);else L.push(FH-k*ST.h,0)}else{L.push(0);if(!inCourt(x,z))L.push(FH)}let b=-1;for(const h of L)if(h<=y+.5&&h>b)b=h;return b<0?Math.min(...L):b}
const layer=(x,z,y=0)=>x>ST.x0&&x<ST.x1&&z>ST.z0?(x<ST.xm?(y>1.2?1:0):0):y>2?1:0;
const same=(a,b)=>Math.abs((a||0)-(b||0))<1.3;
// size of each kind of thing: width, depth, height
const KIND={cupboard:[1,.62,1.95],stall:[1.08,1.3,2.1],under:[1.5,.8,.78],dbench:[1.3,.9,.76],sdesk:[.8,1,.78],labtable:[3.2,1.1,.9],books:[2.2,.5,2.02],bookwall:[2,.36,2.02],longtable:[2.2,.9,.76],pctable:[2.5,.7,1.14],showcase:[1.7,.45,1.85],tt:[2.74,1.52,.76],mats:[2,1.1,.62],basin:[2.4,.46,.86],taps:[2.2,.56,1.02],flag:[1.7,1.7,.48],tree:[2.7,2.7,.46],trunkt:[.62,.62,3],junk:[2.8,1.7,1.3],stallx:[1.08,1.3,2.1],counter:[3.6,.62,.9],drum:[.58,.58,.95],gas:[.34,.34,.66],sofa:[2,.86,.84],rack:[1.7,.42,1.9],carton:[.85,.75,1.25],trunk:[.95,.6,.5],carrom:[.85,.85,.62],desk:[1.1,.55,.78],pillar:[.36,.36,H],pot:[.4,.4,.5],bench:[1.5,.4,.46],tank:[1.35,1.35,1.55],dish:[.5,.5,.9],cycle:[.5,1.7,1.0]};
const grid3=(k,X,Z,r,y=0,skip=[])=>X.flatMap((x,i)=>Z.map((z,j)=>[k,x,z,r,y])).filter((_,n)=>!skip.includes(n));
const FURN=[
 ...grid3('dbench',[3.9,5.4,6.9],[1.25,3.4,5.45],3),
 ...grid3('dbench',[11.55,13.05,14.55],[1.25,3.4,5.35],1),
 ...grid3('dbench',[30,32.2,34.5],[15.2,16.7],2),
 ...grid3('dbench',[4.2,5.7,7.2],[1.25,3.4,5.45],3,FH,[7]),
 ...grid3('dbench',[13.6,15.1,16.6],[1.25,3.4,5.35],3,FH,[2]),
 ...grid3('sdesk',[1.5,3.2,4.9],[10.9,12.6,14.3,16],2,FH,[7]),
 ['books',20.4,2.6,1],['books',22.1,2.6,1],['books',23.8,2.6,1],['bookwall',18.29,3.6,1],['longtable',22,5.45,0],
 ['longtable',30,3.4,0],['longtable',32.2,3.4,0],['rack',35.68,5.2,3],['sofa',28.3,.6,0],
 ['showcase',30,11.66,2],['sofa',30.2,7.56,0],
 ['labtable',4,10.1,0],['labtable',4,12.6,0],['labtable',4,15,0],['rack',7.68,13.05,3],
 ['counter',6.6,24.58,2],['longtable',6.4,21.6,0],['bench',6.4,20.85,0],['bench',6.4,22.35,0],['drum',9.5,24.5,0],['drum',9.5,23.8,0],['gas',8.7,24.65,0],
 ['showcase',14.34,22,1],['bench',21.68,22.3,3],['pot',16.3,24.6,0],['pot',19.7,24.6,0],
 ['stallx',25.24,24.2,3],['basin',22.34,22,1],
 ['tt',31,22,0],['rack',31.5,24.68,2],['mats',28.1,24.25,0],['carrom',34.9,20.2,0],
 ['taps',15.2,18.6,2],['bench',22,7.32,0],['bench',8.32,13,1],['desk',27.62,15.5,3],['pot',10.0,8.9,0],['pot',26.0,17.1,0],['pot',10.0,17.1,0],['pot',26.0,8.9,0],
 ['flag',14.2,13,0],['tree',21.3,13,0],['trunkt',21.3,13,0],['cycle',20.75,18.35,3],['cycle',22.2,8.4,1],
 ...[[10.5,9.5],[14.25,9.5],[18,9.5],[21.75,9.5],[25.5,9.5],[10.5,16.5],[14.25,16.5],[18,16.5],[21.75,16.5],[25.5,16.5],[10.5,11.8],[25.5,11.8]].map(p=>['pillar',p[0],p[1],0]),
 ...[['pctable',20.6,.5,0],['pctable',23.3,.5,0],['pctable',20.6,3.15,2],['pctable',20.6,3.86,0],['pctable',23.4,3.15,2],['pctable',23.4,3.86,0],
  ['tank',30.4,8.4,0],['tank',30.4,10.6,0],['dish',33.4,20.6,0],['junk',29.2,4.2,0],['junk',18.2,22.6,1],['junk',3,22.6,0],['drum',26.7,6.2,0],['bench',17,18.2,0],['carton',34.9,1,0],['pot',34.9,12.6,0]].map(f=>[...f,FH])];
// hiding places: steel almirahs, toilet cubicles, and under the big tables
const SPOTS=[
 ...[[31,.42,0],[35.58,1.6,3],[35.58,8.1,3],[.42,11.2,1],[.42,14.8,1],[.42,20,1],[21.58,20.2,3],[26.42,22.4,1],[35.58,23.2,3],[9.58,1.6,3],[35.58,12.75,3],[25.58,1.2,3]].map(p=>({k:'cupboard',x:p[0],z:p[1],r:p[2]})),
 ...[[25.24,20.9],[25.24,22],[25.24,23.1]].map(p=>({k:'stall',x:p[0],z:p[1],r:3})),
 ...[[1.8,3.4,1],[16.6,3.4,3],[32,13.5,0],[4,17.3,2],[33,9.8,3]].map(p=>({k:'under',x:p[0],z:p[1],r:p[2]})),
 ...[['cupboard',25.58,1.3,3],['cupboard',18.42,5.3,1],['cupboard',9.58,1.6,3],['cupboard',7.58,13.05,3],['cupboard',.42,17.9,1],['under',1.8,3.4,1],['under',11.7,3.4,1],['under',4,8.7,0]].map(p=>({k:p[0],x:p[1],z:p[2],r:p[3],y:FH}))];
const FACE=[[0,1],[1,0],[0,-1],[-1,0]];
const rect=(x,z,k,r)=>{const[w,d,h]=KIND[k],s=r%2;return{x0:x-(s?d:w)/2,x1:x+(s?d:w)/2,z0:z-(s?w:d)/2,z1:z+(s?w:d)/2,h}};
for(const[k,x,z,r,y=0]of FURN){const b=rect(x,z,k,r);b.y0=y;b.h+=y;if(b.h-y>.3&&b.x1>b.x0)SOLID.push(b)}
SPOTS.forEach((s,i)=>{s.i=i;s.y=s.y||0;s.f=FACE[s.r];s.b=rect(s.x,s.z,s.k,s.r);s.b.y0=s.y;s.b.h+=s.y;SOLID.push(s.b);s.px=s.x;s.pz=s.z;
 // where you stand to get in
 const o=s.k==='under'?.95:s.k==='stall'?1.12:.75;s.fx=s.x+s.f[0]*o;s.fz=s.z+s.f[1]*o});
// The school gate: scenery, shut all night. ex is the lane outside.
const GENS=[],HOOKS=[],PALS=[],HATCHES=[];
const GATES=[{x:18,z:D,r:2,w:2.4,lx:16.4,lz:D-.12,fx:16.4,fz:D-.7,ix:18,iz:D-.8,ex:{x0:16.9,z0:D+1.2,x1:19.1,z1:D+3}}].map((g,i)=>({i,y:0,...g,b:{x0:g.x-g.w/2,x1:g.x+g.w/2,z0:g.z-.1,z1:g.z+.1,y0:0,h:H}}));
for(const g of GATES){const a=D+.1,b=D+3,l=g.x-g.w/2,r=g.x+g.w/2,e=D+3;SOLID.push({x0:l-.2,x1:l,z0:a,z1:b,y0:0,h:H,alc:1},{x0:r,x1:r+.2,z0:a,z1:b,y0:0,h:H,alc:1},{x0:l-.2,x1:r+.2,z0:e,z1:e+.2,y0:0,h:H,alc:1})}
// gaps in the terrace railing where you can jump down into the courtyard
const DROPS=[[25.5,13.4],[10.5,13.4]];
// the watchman's washing on the terrace: you can walk through it but not see through it. ln: where its line runs
const SHEETS=[{x0:28.9,x1:30.6,z:15,c:0xe9dfc6,ln:[28.4,33.6,.09]},{x0:31.2,x1:32.8,z:15,c:0x7fa9b5,ln:[28.4,33.6,.09]},{x0:28.7,x1:30.3,z:17.6,c:0xd9a441,ln:[28.4,33.6,.09]},{x0:21.4,x1:23,z:20.4,c:0xe6e2d3,ln:[20.8,24.8,.09]}].map(s=>({...s,y:FH}));
const SIGHT=[...SOLID.filter(s=>!s.rail&&s.h-s.y0>=.45),...SLAB,...SHEETS.map(s=>({x0:s.x0,x1:s.x1,z0:s.z-.03,z1:s.z+.03,y0:s.y+.35,h:s.y+1.95,cloth:1}))],SOUND=[...WBOX,...SLAB];
// Things that change during a round: generators in use, closed gates, dropped pallets. dyn(G) rebuilds the list; call it when any of them changes.
const DYN=[];let _dynKey='';
function dyn(G){const g=G&&G.ph!=='lobby'?G:null,k=g?[(g.gen||[]).map(e=>e.i),(g.gate||[]).map(e=>e.on?1:0),g.pal||[]].join('|'):'';if(k===_dynKey&&DYN.length)return DYN;_dynKey=k;DYN.length=0;
 if(g)for(const e of g.gen||[])DYN.push({...GENS[e.i].b,k:'gen',i:e.i});for(const e of GATES)if(!(g&&g.gate&&g.gate[e.i]&&g.gate[e.i].on))DYN.push({...e.b,k:'gate',i:e.i});if(g)(g.pal||[]).forEach((v,i)=>{if(v===1)DYN.push({...PALS[i].b,k:'pal',i})});gridDyn();return DYN}
// can point a see point b (heights are real heights, not above the floor)
function sees(ax,az,ya,bx,bz,yb,list=SIGHT){return ray(ax,az,ya,bx,bz,yb,list)&&ray(ax,az,ya,bx,bz,yb,DYN)}
function ray(ax,az,ya,bx,bz,yb,list){const dx=bx-ax,dz=bz-az,dy=yb-ya;for(const s of list){let t0=0,t1=1;
 if(Math.abs(dx)<1e-6){if(ax<s.x0||ax>s.x1)continue}else{let a=(s.x0-ax)/dx,b=(s.x1-ax)/dx;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0>=t1)continue;if(Math.abs(dz)<1e-6){if(az<s.z0||az>s.z1)continue}else{let a=(s.z0-az)/dz,b=(s.z1-az)/dz;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0>=t1)continue;if(Math.abs(dy)<1e-6){if(ya<(s.y0||0)||ya>s.h)continue}else{let a=((s.y0||0)-ya)/dy,b=(s.h-ya)/dy;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0<t1)return false}return true}
// push a round person out of anything solid
function collide(p,rad=.27,list=SOLID){const lo=(p.y||0)+.4,hi=(p.y||0)+1.5;for(let k=0;k<(list===SOLID?4:2);k++)for(const s of k%2&&list===SOLID?DYN:list){if(s.h<lo||(s.y0||0)>hi)continue;const cx=clamp(p.x,s.x0,s.x1),cz=clamp(p.z,s.z0,s.z1),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;if(d>=rad*rad)continue;
 if(d>1e-9){const m=Math.sqrt(d);p.x=cx+dx/m*rad;p.z=cz+dz/m*rad}else{const e=[p.x-s.x0,s.x1-p.x,p.z-s.z0,s.z1-p.z],i=e.indexOf(Math.min(...e));if(i===0)p.x=s.x0-rad;else if(i===1)p.x=s.x1+rad;else if(i===2)p.z=s.z0-rad;else p.z=s.z1+rad}}}
const boxDist=(b,x,z)=>hyp(x-clamp(x,b.x0,b.x1),z-clamp(z,b.z0,b.z1));
const SHUTTER={x0:3.9,x1:4.1,z0:22.35,z1:23.65,h:2.2};
// walking grid for computer players: layer 0 is the ground floor and first flight, layer 1 the second flight and terrace
const GS=.25,GW=W/GS,GD=D/GS,GN=GW*GD,GRID=new Uint8Array(GN*2);
for(let l=0;l<2;l++){const y=l*FH,S=SOLID.filter(s=>s.h>=y+.4&&(s.y0||0)<=y+1.5);for(let j=0;j<GD;j++)for(let i=0;i<GW;i++){const x=(i+.5)*GS,z=(j+.5)*GS;GRID[l*GN+j*GW+i]=l&&(inCourt(x,z)||x>ST.xm&&x<ST.x1&&z>ST.z0)||S.some(s=>boxDist(s,x,z)<.3)?1:0}}
// GDY: the same grid for things that change: 1 solid, 2 a dropped pallet (can be vaulted or broken)
const GDY=new Uint8Array(GN*2);
function gridDyn(){GDY.fill(0);for(const s of DYN){const l=(s.y0||0)>2?1:0,v=s.k==='pal'?2:1;for(let j=Math.max(0,Math.floor((s.z0-.35)/GS));j<Math.min(GD,(s.z1+.35)/GS);j++)for(let i=Math.max(0,Math.floor((s.x0-.35)/GS));i<Math.min(GW,(s.x1+.35)/GS);i++)if(boxDist(s,(i+.5)*GS,(j+.5)*GS)<.3){const n=l*GN+j*GW+i;if(GDY[n]!==1)GDY[n]=v}}}
const shutCell=n=>GRID[n]||GDY[n]===1;
const cell=(x,z,l=0)=>l*GN+clamp(Math.floor(z/GS),0,GD-1)*GW+clamp(Math.floor(x/GS),0,GW-1),nodeAt=n=>{const l=n>=GN?1:0,c=n-l*GN;return[(c%GW+.5)*GS,((c/GW|0)+.5)*GS,l]};
function nearFree(x,z,l=0){const n=cell(x,z,l);if(!shutCell(n))return n;const c=n-l*GN,ci=c%GW,cj=c/GW|0,y=l*FH+.6;let b=-1,bd=1e9;for(let r=1;r<14&&b<0;r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){if(i<0||j<0||i>=GW||j>=GD||shutCell(l*GN+j*GW+i))continue;const px=(i+.5)*GS,pz=(j+.5)*GS,d=hyp(px-x,pz-z)+(sees(x,z,y,px,pz,y,WBOX)?0:9);if(d<bd){bd=d;b=l*GN+j*GW+i}}return b}
const clearLine=(a,b,pal)=>{if(a[2]!==b[2])return false;const n=Math.ceil(hyp(b[0]-a[0],b[1]-a[1])/.12);for(let i=0;i<=n;i++){const c=cell(lerp(a[0],b[0],i/n),lerp(a[1],b[1],i/n),a[2]);if(GRID[c]||GDY[c]===1||GDY[c]&&!pal)return false}return true};
const LI=ST.xm/GS,LJ0=Math.ceil(23.9/GS),LJ1=Math.floor(24.6/GS),gC=new Float32Array(GN*2),gF=new Int32Array(GN*2),gD=new Uint8Array(GN*2);
// one-way links: jumping from the terrace into the courtyard through the gaps in the railing
const HOP=new Map();for(const[x,z]of DROPS)for(const o of[-.25,0,.25]){const s=x<W/2?1:-1;HOP.set(cell(x-.4*s,z+o,1),cell(x+.6*s,z+o,0))}
// smallest-first queue used by route and flood
const qk=new Float32Array(GN*18),qv=new Int32Array(GN*18);let qn=0;
const qPush=(k,v)=>{if(qn>=qk.length)return;let i=qn++;while(i){const p=i-1>>1;if(qk[p]<=k)break;qk[i]=qk[p];qv[i]=qv[p];i=p}qk[i]=k;qv[i]=v};
const qPop=()=>{const v=qv[0],k=qk[--qn],x=qv[qn];let i=0;for(;;){let a=2*i+1;if(a>=qn)break;if(a+1<qn&&qk[a+1]<qk[a])a++;if(k<=qk[a])break;qk[i]=qk[a];qv[i]=qv[a];i=a}qk[i]=k;qv[i]=x;return v};
// neighbours of every free cell, worked out once: NBS[c]..NBS[c+1] in NBN (cell) and NBW (cost, 5 = one cell, 20 = a metre)
const NBS=new Int32Array(GN*2+1),NBN=new Int32Array(GN*18),NBW=new Uint8Array(GN*18);
{let q=0;for(let c=0;c<GN*2;c++){NBS[c]=q;if(GRID[c])continue;const l=c>=GN?1:0,o=l*GN,k=c-o,ci=k%GW,cj=k/GW|0,put=(n,w)=>{NBN[q]=n;NBW[q++]=w};
 if(cj>=LJ0&&cj<=LJ1){if(!l&&ci===LI+1)put(GN+cj*GW+LI-1,10);if(l&&ci===LI-1)put(cj*GW+LI+1,10)}if(l&&HOP.has(c))put(HOP.get(c),30);
 for(let dj=-1;dj<2;dj++)for(let di=-1;di<2;di++){if(!di&&!dj)continue;const i=ci+di,j=cj+dj;if(i<0||j<0||i>=GW||j>=GD||GRID[o+j*GW+i]||di&&dj&&(GRID[o+cj*GW+i]||GRID[o+j*GW+ci]))continue;put(o+j*GW+i,di&&dj?7:5)}}NBS[GN*2]=q}
// walking distance in metres from a point to every cell, into the array out (1e9 = cannot get there). pal: extra metres for a dropped pallet, 0 = cannot pass
const BK=128,bH=new Int32Array(BK),bN=new Int32Array(GN*18),bV=new Int32Array(GN*18),gI=new Int32Array(GN*2);
function flood(x,z,y,out,pal=0,max=1e6){const s=nearFree(x,z,layer(x,z,y));out.fill(1e9);if(s<0)return out;const pw=Math.min(90,Math.round(pal*5));max*=20;gI.fill(1e9);bH.fill(-1);let q=1,left=1;gI[s]=0;bV[0]=s;bN[0]=-1;bH[0]=0;
 for(let g=0;left>0&&g<=max;g++){const b=g%BK;let e=bH[b];while(e>=0){bH[b]=bN[e];left--;const c=bV[e];if(gI[c]===g&&out[c]===1e9){out[c]=g/20;for(let k=NBS[c],K=NBS[c+1];k<K;k++){const n=NBN[k],d=GDY[n];if(d===1||d&&!pw)continue;const v=g+NBW[k]+(d?pw:0);if(v<gI[n]){gI[n]=v;const t=v%BK;bV[q]=n;bN[q]=bH[t];bH[t]=q++;left++}}}e=bH[b]}}return out}
// way from one point to another as a list of [x,z,layer]. pal: extra metres a dropped pallet costs (0 = go round them)
function route(x0,z0,y0,x1,z1,y1,pal=0){const s=nearFree(x0,z0,layer(x0,z0,y0)),e=nearFree(x1,z1,layer(x1,z1,y1));if(s<0||e<0)return null;gC.fill(1e9);gD.fill(0);gC[s]=0;gF[s]=-1;qn=0;const ek=e%GN,ei=ek%GW,ej=ek/GW|0,el=e>=GN,p=pal*5,h=c=>{const l=c>=GN,k=l?c-GN:c,i=k%GW,j=k/GW|0;if(!l&&el){const a=i-LI,b=j-LJ0,x=LI-ei,y=LJ0-ej;return 4.9*Math.max(0,Math.sqrt(a*a+b*b)+Math.sqrt(x*x+y*y)-6)}return 4.9*Math.max(0,Math.sqrt((i-ei)*(i-ei)+(j-ej)*(j-ej))-(l!==el?4:0))};
 qPush(h(s),s);while(qn){const c=qPop();if(gD[c])continue;gD[c]=1;if(c===e)break;const g=gC[c];for(let k=NBS[c],K=NBS[c+1];k<K;k++){const n=NBN[k],d=GDY[n];if(gD[n]||d===1||d&&!pal)continue;const v=g+NBW[k]+(d?p:0);if(v<gC[n]){gC[n]=v;gF[n]=c;qPush(v+h(n),n)}}}
 if(!gD[e])return null;return smoothPath(e,gF,pal)}
function smoothPath(e,from,pal){const P=[];for(let c=e;c>=0;c=from[c])P.push(nodeAt(c));P.reverse();const O=[];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+40);while(j>i+1&&!clearLine(P[i],P[j],pal))j--;O.push(P[j]);i=j}return O.length?O:[P[0]]}
dyn(null);
