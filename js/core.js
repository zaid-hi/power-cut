// Small helpers shared by every file
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k,wrap=a=>{a=(a+Math.PI)%TAU;return(a<0?a+TAU:a)-Math.PI},damp=(a,b,l,dt)=>lerp(a,b,1-Math.exp(-l*dt)),smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(a,r=Math.random)=>a[Math.floor(r()*a.length)],shuffle=(a,r=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const hyp=Math.hypot,now=()=>performance.now()/1000;
const QS=new URLSearchParams(location.search),TEST=QS.get('t')==='1';

// Models and pictures are stored as text inside small script files, so the game also works when opened straight from the folder.
const ASSET={},_pk={};
const loadPack=n=>_pk[n]||(_pk[n]=new Promise((y,x)=>{const s=document.createElement('script');s.src='assets/'+n+'.js';s.onload=y;s.onerror=()=>x(new Error('Could not load '+n));document.head.append(s)}));
const assetBuf=k=>{const s=atob(ASSET[k]),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer};
const assetTex=async(k,o={})=>{const bmp=await createImageBitmap(new Blob([assetBuf(k)]),{imageOrientation:o.flipY?'flipY':'none',colorSpaceConversion:'none',premultiplyAlpha:'none'});const t=new THREE.Texture(bmp);t.flipY=false;t.wrapS=t.wrapT=o.clamp?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.colorSpace=o.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=o.aniso||8;t.needsUpdate=true;return t};
let _gl;const assetGLB=k=>new Promise((y,x)=>{if(!_gl){_gl=new TX.GLTFLoader();_gl.setMeshoptDecoder(TX.MeshoptDecoder)}_gl.parse(assetBuf(k),'',y,x)});
