// The building: a ground floor around an open courtyard, and a roof terrace above it. Metres. x runs east, z runs south, y is up.
// r is which way a thing faces: 0 south, 1 east, 2 north, 3 west.
const W=30,D=22,H=3,FH=3.2;   // FH: height of the terrace floor
const ROOMS=[
 {n:'Kitchen',x0:0,z0:0,x1:8,z1:6,tube:[[4,.2,0],[4,5.8,0]],fan:[4.4,3],wall:0xd8c48e,dado:0x5f8f7c,floor:'check'},
 {n:'Hall',x0:8,z0:0,x1:16,z1:6,tube:[[12,.2,0],[8.2,4.8,1]],fan:[11.5,2.9],wall:0xc9d3b4,dado:0x3f7f78,floor:'mosaic'},
 {n:'Puja room',x0:16,z0:0,x1:20,z1:6,tube:[[19.8,3.4,1]],wall:0xe0a868,dado:0xa4492f,floor:'red'},
 {n:'Store room',x0:20,z0:0,x1:30,z1:6,tube:[[24,.2,0],[28,5.8,0]],wall:0xb9b49e,dado:0x6f6a5a,floor:'cement'},
 {n:'Bedroom',x0:0,z0:6,x1:8,z1:16,tube:[[.2,10.5,1],[7.8,13.4,1]],fan:[4,10.5],wall:0xb7c9d6,dado:0x4b7196,floor:'red'},
 {n:'Bachelors\' room',x0:22,z0:6,x1:30,z1:16,tube:[[29.8,8.7,1],[29.8,13.3,1],[22.2,9,1]],fan:[25.6,11],wall:0xd9cda2,dado:0x8a7f3e,floor:'check'},
 {n:'Parking',x0:0,z0:16,x1:10,z1:22,tube:[[7,16.2,0],[7,21.8,0]],wall:0xb5b8ac,dado:0x5c6a62,floor:'cement'},
 {n:'Stairs',x0:10,z0:16,x1:14,z1:22,tube:[[13.8,16.9,1]],wall:0xc8b99a,dado:0x9b5a3a,floor:'red'},
 {n:'Small bedroom',x0:14,z0:16,x1:22,z1:22,tube:[[18.6,21.8,0],[14.2,17.6,1]],fan:[18,19],wall:0xd8b3a6,dado:0x9a5866,floor:'mosaic'},
 {n:'Tailor',x0:22,z0:16,x1:30,z1:22,tube:[[26,21.8,0],[27.6,16.2,0]],fan:[26,19],wall:0xcfd8c9,dado:0x4f8a63,floor:'cement'},
 {n:'Corridor',x0:8,z0:6,x1:22,z1:16,tube:[[10,6.2,0],[16.2,6.2,0],[12,15.8,0],[19.8,15.8,0],[8.2,9,1],[21.8,13,1]],wall:0xdcc79a,dado:0x2f6f6b,floor:'mosaic'}];
const ROOMS2=[
 {n:'Watchman\'s room',x0:0,z0:16,x1:8,z1:22,tube:[[4,21.8,0]],wall:0xc2cfb0,dado:0x6b7d4a},
 {n:'Tank room',x0:22,z0:0,x1:30,z1:6,tube:[[26,.2,0]],wall:0xc4b9a6,dado:0x7a5a48},
 {n:'Stair head',x0:10,z0:16,x1:14,z1:22,tube:[[13.8,19,1]],wall:0xc8b99a,dado:0x9b5a3a},
 {n:'Terrace',x0:0,z0:0,x1:30,z1:22,tube:[[12,15.8,0],[25,6.2,0],[4,15.8,0],[15,.25,0],[29.75,13,1],[17,21.75,0],[.25,6,1],[26,21.75,0]],wall:0xd8c79c,dado:0xb08a5a}];
const COURT={x0:10,z0:8,x1:20,z1:14},METER={x0:0,z0:18,x1:4,z1:22,x:2,z:20};
const inCourt=(x,z)=>x>COURT.x0&&x<COURT.x1&&z>COURT.z0&&z<COURT.z1;
// walls: [axis, line, from, to, doors [centre,width]]
const WALLS=[['x',0,0,W,[]],['x',D,0,W,[]],['z',0,0,D,[]],['z',W,0,D,[]],
 ['x',6,0,W,[[3,1.3],[10.2,1.3],[14.2,2],[18,1.3],[21,1.3],[27,1.3]]],
 ['x',16,0,W,[[5,1.3],[9,1.3],[12,2.4],[18,1.3],[26,1.3]]],
 ['z',8,0,6,[[3,1.3]]],['z',16,0,6,[[4,1.3]]],['z',20,0,6,[]],
 ['z',8,6,16,[[11,1.4]]],['z',22,6,16,[[11,1.4]]],
 ['z',10,16,22,[[18,1.5]]],['z',14,16,22,[]],['z',22,16,22,[[19,1.3]]],
 ['x',18,0,4,[]],['z',4,18,22,[[20,1.3]]]];
const WALLS2=[['x',16,10,14,[[12,2]]],['z',10,16,22,[[16.75,1.1]]],['z',14,16,22,[]],['x',22,10,14,[]],
 ['x',6,22,30,[[25,1.3]]],['z',22,0,6,[[3,1.3]]],['x',0,22,30,[]],['z',30,0,6,[]],
 ['x',16,0,8,[[4,1.3]]],['z',8,16,22,[[19,1.3]]],['x',22,0,8,[]],['z',0,16,22,[]]];
// low wall round the edge of the roof
const PARAPET=[['x',0,0,22],['x',22,8,10],['x',22,14,30],['z',0,0,16],['z',30,6,22]];
// railing round the courtyard, with two gaps you can jump through
const RAILS=[['x',8,10,20],['x',14,10,20],['z',10,8,12],['z',10,13.2,14],['z',20,8,12],['z',20,13.2,14],['x',17.4,12,14]];
const DOORH=2.15,TH=.1;
const SOLID=[],WBOX=[],DOORS=[];   // SOLID: {x0,z0,x1,z1,h}
for(const[ax,c,a,b,ds,y0]of[...WALLS.map(w=>[...w,0]),...WALLS2.map(w=>[...w,FH])]){const e=ax==='x'?TH:0;let p=a-e;const put=(q0,q1)=>{if(q1-q0<.02)return;const s=ax==='x'?{x0:q0,x1:q1,z0:c-TH,z1:c+TH,y0,h:y0?FH+2.6:H}:{z0:q0,z1:q1,x0:c-TH,x1:c+TH,y0,h:y0?FH+2.6:H};SOLID.push(s);WBOX.push(s)};
 for(const[m,w]of ds){put(p,m-w/2);DOORS.push({ax,c,m,w,y:y0});p=m+w/2}put(p,b+e)}
const bar=(ax,c,a,b,t,y0,h,o)=>SOLID.push(ax==='x'?{x0:a,x1:b,z0:c-t,z1:c+t,y0,h,...o}:{z0:a,z1:b,x0:c-t,x1:c+t,y0,h,...o});
for(const[ax,c,a,b]of PARAPET)bar(ax,c,a,b,.1,FH,FH+1.05);for(const[ax,c,a,b]of RAILS)bar(ax,c,a,b,.04,FH,FH+.95,{rail:1});
// the staircase: up the east side, half landing at the back, then up the west side
const ST={x0:10,x1:14,xm:12,z0:17.4,z1:20.6,zb:22,h:FH/2};
SOLID.push({x0:11.94,x1:12.06,z0:ST.z0,z1:ST.z1,y0:0,h:FH+.95},{x0:10.1,x1:11.94,z0:19.7,z1:21.9,y0:0,h:1.45});
// floors, as things you can't see or hear through
const SLAB=[[0,30,0,8],[0,10,8,22],[20,30,8,22],[14,20,14,22],[10,14,14,17.4]].map(b=>({x0:b[0],x1:b[1],z0:b[2],z1:b[3],y0:3,h:FH}));
for(let i=0;i<4;i++){const a=ST.z0+i*.8;SLAB.push({x0:12,x1:14,z0:a,z1:a+.8,y0:0,h:i*.4+.1},{x0:10,x1:12,z0:a,z1:a+.8,y0:FH-(i+1)*.4-.25,h:FH-(i+1)*.4})}SLAB.push({x0:10,x1:14,z0:20.6,z1:22,y0:0,h:1.5});
// the floor under a point, for somebody whose feet are at height y
function ground(x,z,y=0){const L=[];if(x>ST.x0&&x<ST.x1&&z>ST.z0){const k=clamp((z-ST.z0)/(ST.z1-ST.z0),0,1);if(x>=ST.xm)L.push(k*ST.h);else L.push(FH-k*ST.h,0)}else{L.push(0);if(!inCourt(x,z))L.push(FH)}let b=-1;for(const h of L)if(h<=y+.5&&h>b)b=h;return b<0?Math.min(...L):b}
const layer=(x,z,y=0)=>x>ST.x0&&x<ST.x1&&z>ST.z0?(x<ST.xm?(y>1.2?1:0):0):y>2?1:0;
const same=(a,b)=>Math.abs((a||0)-(b||0))<1.3;
// size of each kind of thing: width, depth, height
const KIND={cupboard:[1,.62,1.95],bed:[1.12,2.05,.5],counter:[3.6,.62,.9],counter2:[2.2,.62,.9],fridge:[.72,.7,1.55],drum:[.58,.58,.95],gas:[.34,.34,.66],table:[1.25,.8,.76],sofa:[2,.86,.84],tv:[1.2,.46,1.14],low:[1,.6,.42],altar:[1.7,.7,1.15],rack:[1.7,.42,1.9],carton:[.85,.75,1.25],trunk:[.95,.6,.5],carrom:[.85,.85,.62],sewing:[1.05,.52,1],cutting:[2.3,.95,.88],rolls:[1.8,.42,1.5],dresser:[1,.45,1.5],desk:[1.1,.55,.78],stairs:[1.8,4.2,2.6],scooter:[.62,1.7,1.05],pillar:[.36,.36,H],shoes:[.95,.3,.62],pot:[.4,.4,.5],tulsi:[.95,.95,1.0],bench:[1.5,.4,.46],mannequin:[.42,.42,1.6],pump:[.4,.4,1.1],meters:[2,.2,0],mat:[0,0,0],tank:[1.35,1.35,1.55],dish:[.5,.5,.9]};
const FURN=[
 ['counter',2.15,.43,0],['counter2',.43,1.85,1],['fridge',5.1,.5,0],['gas',4.3,.32,0],['drum',7.45,.6,0],['table',4.7,3.2,0],
 ['sofa',11,.6,0],['low',11,2.1,0],['tv',12.2,5.62,2],
 ['altar',18,.5,0],['trunk',19.5,1.6,3],
 ['rack',24,2.7,1],['rack',26.4,3.1,0],['carton',20.6,.6,0],['carton',21.5,.55,0],['trunk',29.4,4.6,3],['drum',29.4,2.6,0],
 ['desk',22.5,7.4,1],['carrom',24.9,11,0],['trunk',22.5,9.2,1],
 ['cutting',26,19.2,0],['sewing',29.5,18.3,3],['sewing',29.5,20.2,3],['rolls',24.2,21.65,2],['mannequin',23,20.6,1],['mannequin',28.5,16.6,0],
 ['dresser',18.8,21.6,2],['desk',14.45,19,1],
 ['scooter',6.1,20.6,0],['scooter',7.2,20.7,0],['scooter',8.3,20.6,0],['scooter',1.3,17,1],
 ['desk',7.55,13.6,3],['trunk',.6,14.4,1],
 ['shoes',8.3,13.2,1],['shoes',21.7,8.6,3],['shoes',13.95,15.72,2],['bench',12.2,6.4,0],
 ['tulsi',15,11,0],['pump',10.9,9,0],['pot',19.4,8.6,0],['pot',10.6,13.4,0],['pot',8.4,6.5,0],['pot',21.6,15.5,0],
 ...[[10,8],[13.33,8],[16.67,8],[20,8],[10,14],[13.33,14],[16.67,14],[20,14],[10,11],[20,11]].map(p=>['pillar',p[0],p[1],0]),
 ...[['tank',24.6,9.2,0],['tank',24.6,11.4,0],['dish',18.6,19.6,0],['dish',2.2,2,0],['drum',8.6,15.3,0],['pot',21,7,0],['pot',9.4,7.2,0],['pot',28.9,21,0],['pot',14.6,21.3,0],['bench',17,15.1,0],['carton',7,.75,0],['desk',.42,17.4,1],['trunk',7.35,17.1,3],['rack',23.7,1.35,0],['trunk',29.4,4.9,3],['carton',28.4,.6,0]].map(f=>[...f,FH])];
// hiding spots: cupboards, beds, coat hooks
const SPOTS=[
 ...[[22.6,.42,0],[29.58,1.2,3],[8.42,1.1,1],[7.58,8,3],[22.42,14.4,1],[21.58,21.1,3]].map(p=>({k:'cupboard',x:p[0],z:p[1],r:p[2]})),
 ...[[14.5,.72,3],[28.86,7.7,3],[28.86,9.9,3],[28.86,12.1,3],[28.86,14.3,3],[1.16,8.6,1],[1.16,11.8,1],[15.9,20.85,2],[18.4,10.9,0]].map(p=>({k:'bed',x:p[0],z:p[1],r:p[2]})),
 ...[[15,15.86,2],[15.9,15.86,2],[8.14,7.8,1],[21.86,14.6,3],[6.6,16.14,0],[7.5,16.14,0],[26.2,21.86,2],[27.2,21.86,2],[28.2,21.86,2]].map(p=>({k:'coat',x:p[0],z:p[1],r:p[2]})),
 ...[['cupboard',29.57,2.6,3],['cupboard',7.57,21,3],['bed',2.6,8.8,0],['bed',4.6,8.8,0],['bed',6.6,8.8,0],['bed',27.6,15.6,3],['bed',1.16,20.4,1],['coat',27.3,5.86,2],['coat',28.2,5.86,2],['coat',1.6,16.14,0],['coat',2.5,16.14,0]].map(p=>({k:p[0],x:p[1],z:p[2],r:p[3],y:FH}))];
const FACE=[[0,1],[1,0],[0,-1],[-1,0]];
const rect=(x,z,k,r)=>{const[w,d,h]=KIND[k],s=r%2;return{x0:x-(s?d:w)/2,x1:x+(s?d:w)/2,z0:z-(s?w:d)/2,z1:z+(s?w:d)/2,h}};
for(const[k,x,z,r,y=0]of FURN){const b=rect(x,z,k,r);b.y0=y;b.h+=y;if(b.h-y>.3&&b.x1>b.x0)SOLID.push(b)}
SPOTS.forEach((s,i)=>{s.i=i;s.y=s.y||0;s.f=FACE[s.r];if(s.k==='coat'){s.b={x0:s.x-.22,x1:s.x+.22,z0:s.z-.22,z1:s.z+.22,h:0};s.px=s.x+s.f[0]*.22;s.pz=s.z+s.f[1]*.22}else{s.b=rect(s.x,s.z,s.k,s.r);s.b.y0=s.y;s.b.h+=s.y;SOLID.push(s.b);s.px=s.x;s.pz=s.z}
 const o=s.k==='bed'?0:s.k==='coat'?.5:.75;s.fx=s.x+s.f[0]*o;s.fz=s.z+s.f[1]*o});
const FUSES=[{x:.11,z:4.7,r:1},{x:27.6,z:.11,r:0},{x:25.6,z:.11,r:0,y:FH}].map(f=>({y:0,...f,fx:f.x+FACE[f.r][0]*.6,fz:f.z+FACE[f.r][1]*.6}));
// places where furniture may be standing under a dust sheet
const COVER=[[6.9,5.2],[8.75,5.3],[15.2,2.6],[16.8,1.2],[23,4.9],[28.6,3.6],[22.7,12.8],[24.6,6.8],[24.2,17],[28,17.6],[14.7,17],[20.9,17],[9.4,21.3],[4.6,21.3],[6.9,7],[4.3,10.4],[11.2,12.2],[17.4,8.9],[20.9,10.2],[12,9.8]].map(p=>({x:p[0],z:p[1],y:0})).concat([[5.2,4.6],[9,3],[16,19],[21,17.5],[27.5,19.3],[26,13],[5.5,13.4],[27,3.2],[21.5,10]].map(p=>({x:p[0],z:p[1],y:FH})));
const DROPS=[[20,12.6],[10,12.6]];
// washing on the lines in the courtyard: you can walk through it but not see through it
const SHEETS=[{x0:11.6,x1:13.3,z:9.4,c:0xe9dfc6},{x0:13.6,x1:15,z:9.4,c:0xc65b3c},{x0:16.1,x1:17.7,z:9.4,c:0x7fa9b5},{x0:12.3,x1:14,z:12.7,c:0xd9a441},{x0:15.6,x1:17.4,z:12.7,c:0xe6e2d3},{x0:11.5,x1:13.3,z:3.4,c:0x9fc0a8,y:FH},{x0:13.7,x1:15.3,z:3.4,c:0xd98a6a,y:FH},{x0:17,x1:18.8,z:5.4,c:0xe9dfc6,y:FH}];SHEETS.forEach(s=>s.y=s.y||0);
const SIGHT=[...SOLID.filter(s=>!s.rail&&s.h-s.y0>=.45),...SLAB,...SHEETS.map(s=>({x0:s.x0,x1:s.x1,z0:s.z-.03,z1:s.z+.03,y0:s.y+.35,h:s.y+1.95,cloth:1}))],SOUND=[...WBOX,...SLAB];
// can point a see point b (heights are real heights, not above the floor)
function sees(ax,az,ya,bx,bz,yb,list=SIGHT){const dx=bx-ax,dz=bz-az,dy=yb-ya;for(const s of list){let t0=0,t1=1;
 if(Math.abs(dx)<1e-6){if(ax<s.x0||ax>s.x1)continue}else{let a=(s.x0-ax)/dx,b=(s.x1-ax)/dx;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0>=t1)continue;if(Math.abs(dz)<1e-6){if(az<s.z0||az>s.z1)continue}else{let a=(s.z0-az)/dz,b=(s.z1-az)/dz;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0>=t1)continue;if(Math.abs(dy)<1e-6){if(ya<(s.y0||0)||ya>s.h)continue}else{let a=((s.y0||0)-ya)/dy,b=(s.h-ya)/dy;if(a>b)[a,b]=[b,a];if(a>t0)t0=a;if(b<t1)t1=b}
 if(t0<t1)return false}return true}
// push a round person out of anything solid
function collide(p,rad=.27,list=SOLID){const lo=(p.y||0)+.4,hi=(p.y||0)+1.5;for(let k=0;k<2;k++)for(const s of list){if(s.h<lo||(s.y0||0)>hi)continue;const cx=clamp(p.x,s.x0,s.x1),cz=clamp(p.z,s.z0,s.z1),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;if(d>=rad*rad)continue;
 if(d>1e-9){const m=Math.sqrt(d);p.x=cx+dx/m*rad;p.z=cz+dz/m*rad}else{const e=[p.x-s.x0,s.x1-p.x,p.z-s.z0,s.z1-p.z],i=e.indexOf(Math.min(...e));if(i===0)p.x=s.x0-rad;else if(i===1)p.x=s.x1+rad;else if(i===2)p.z=s.z0-rad;else p.z=s.z1+rad}}}
const boxDist=(b,x,z)=>hyp(x-clamp(x,b.x0,b.x1),z-clamp(z,b.z0,b.z1));
const SHUTTER={x0:3.9,x1:4.1,z0:19.35,z1:20.65,h:2.2};
// walking grid for computer players: layer 0 is the ground floor and first flight, layer 1 the second flight and terrace
const GS=.25,GW=W/GS,GD=D/GS,GN=GW*GD,GRID=new Uint8Array(GN*2);
for(let l=0;l<2;l++){const y=l*FH,S=SOLID.filter(s=>s.h>=y+.4&&(s.y0||0)<=y+1.5);for(let j=0;j<GD;j++)for(let i=0;i<GW;i++){const x=(i+.5)*GS,z=(j+.5)*GS;GRID[l*GN+j*GW+i]=l&&(inCourt(x,z)||x>ST.xm&&x<ST.x1&&z>ST.z0)||S.some(s=>boxDist(s,x,z)<.3)?1:0}}
const cell=(x,z,l=0)=>l*GN+clamp(Math.floor(z/GS),0,GD-1)*GW+clamp(Math.floor(x/GS),0,GW-1),nodeAt=n=>{const l=n>=GN?1:0,c=n-l*GN;return[(c%GW+.5)*GS,((c/GW|0)+.5)*GS,l]};
function nearFree(x,z,l=0){const n=cell(x,z,l);if(!GRID[n])return n;const c=n-l*GN,ci=c%GW,cj=c/GW|0,y=l*FH+1.9;let b=-1,bd=1e9;for(let r=1;r<14&&b<0;r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){if(i<0||j<0||i>=GW||j>=GD||GRID[l*GN+j*GW+i])continue;const px=(i+.5)*GS,pz=(j+.5)*GS,d=hyp(px-x,pz-z)+(sees(x,z,y,px,pz,y,WBOX)?0:9);if(d<bd){bd=d;b=l*GN+j*GW+i}}return b}
const clearLine=(a,b)=>{if(a[2]!==b[2])return false;const n=Math.ceil(hyp(b[0]-a[0],b[1]-a[1])/.12);for(let i=0;i<=n;i++)if(GRID[cell(lerp(a[0],b[0],i/n),lerp(a[1],b[1],i/n),a[2])])return false;return true};
const LI=ST.xm/GS,LJ0=Math.ceil(20.9/GS),LJ1=Math.floor(21.6/GS),gC=new Float32Array(GN*2),gF=new Int32Array(GN*2);
function route(x0,z0,y0,x1,z1,y1){const s=nearFree(x0,z0,layer(x0,z0,y0)),e=nearFree(x1,z1,layer(x1,z1,y1));if(s<0||e<0)return null;gC.fill(1e9);gC[s]=0;gF[s]=-1;const ek=e%GN,ei=ek%GW,ej=ek/GW|0,el=e>=GN,h=c=>{const l=c>=GN,k=l?c-GN:c,i=k%GW,j=k/GW|0;if(l!==el){const a=i-LI,b=j-LJ0,x=LI-ei,y=LJ0-ej;return Math.max(0,Math.sqrt(a*a+b*b)+Math.sqrt(x*x+y*y)-6)}return Math.sqrt((i-ei)*(i-ei)+(j-ej)*(j-ej))},Q=[[h(s),s]];
 const push=v=>{let i=Q.push(v)-1;while(i){const p=i-1>>1;if(Q[p][0]<=Q[i][0])break;[Q[p],Q[i]]=[Q[i],Q[p]];i=p}},pop=()=>{const t=Q[0],l=Q.pop();if(Q.length){Q[0]=l;let i=0;for(;;){let a=2*i+1;if(a>=Q.length)break;if(a+1<Q.length&&Q[a+1][0]<Q[a][0])a++;if(Q[i][0]<=Q[a][0])break;[Q[a],Q[i]]=[Q[i],Q[a]];i=a}}return t};
 const done=new Uint8Array(GN*2),go=(c,n,g)=>{if(g<gC[n]){gC[n]=g;gF[n]=c;push([g+h(n),n])}};while(Q.length){const c=pop()[1];if(done[c])continue;done[c]=1;if(c===e)break;const l=c>=GN?1:0,o=l*GN,k=c-o,ci=k%GW,cj=k/GW|0;
  if(cj>=LJ0&&cj<=LJ1){if(!l&&ci===LI+1)go(c,GN+cj*GW+LI-1,gC[c]+1);if(l&&ci===LI-1)go(c,cj*GW+LI+1,gC[c]+1)}
  for(let dj=-1;dj<2;dj++)for(let di=-1;di<2;di++){if(!di&&!dj)continue;const i=ci+di,j=cj+dj;if(i<0||j<0||i>=GW||j>=GD)continue;const n=o+j*GW+i;if(GRID[n]||di&&dj&&(GRID[o+cj*GW+i]||GRID[o+j*GW+ci]))continue;go(c,n,gC[c]+(di&&dj?1.4142:1))}}
 if(!done[e])return null;const P=[];for(let c=e;c>=0;c=gF[c])P.push(nodeAt(c));P.reverse();const O=[];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+40);while(j>i+1&&!clearLine(P[i],P[j]))j--;O.push(P[j]);i=j}return O.length?O:[P[0]]}
