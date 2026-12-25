// The picture stage: mirror pass, HDR scene, contact shade, fog with real beams, glow, then ACES film look.
const FXQUAD=(()=>{const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const m=new THREE.Mesh(g);m.frustumCulled=false;return m})(),FXCAM=new THREE.Camera;
const fxPass=(frag,u,def={})=>new THREE.ShaderMaterial({defines:def,uniforms:u,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;precision highp sampler2D;varying vec2 vUv;\n'+frag});
const FXG={bayer:`float bay(vec2 p){ivec2 i=ivec2(p)&3;int k=i.x^i.y;return(float(((k&1)<<3)|((i.y&1)<<2)|((k>>1)<<1)|(i.y>>1))+.5)/16.;}`,
 sky:`vec3 sky(vec3 d,sampler2D nz,float t,vec3 md){float h=max(d.y,0.);vec2 p=d.xz/(h+.22);float c=texture2D(nz,p*.05+t*.0016).r*.65+texture2D(nz,p*.13-t*.002).g*.35;float m=max(0.,dot(d,md));vec3 s=mix(vec3(.016,.022,.029),vec3(.005,.008,.013),smoothstep(0.,.7,h));s+=vec3(.034,.033,.031)*exp(-h*5.5);s*=.35+.9*c;s+=vec3(.20,.26,.33)*(pow(m,9.)*.09+pow(m,90.)*.45)*smoothstep(.75,.3,c);return s;}`};
class Pipeline{
 constructor(r){this.r=r;this.w=this.h=2;this.q=-1;this.f=0;this.K={bn:0,tk:0};this.bp=new THREE.Vector3;r.info.autoReset=false;
  const gl=r.getContext(),e=r.extensions;this.ok=!!(e.has('EXT_color_buffer_float')||e.has('EXT_color_buffer_half_float'));this.r32=e.has('EXT_color_buffer_float');
  r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=this.ok?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;
  if(!LU.uNoise.value)LU.uNoise.value=fxNoise();this.blk=new THREE.DataTexture(new Uint8Array(4),1,1);this.blk.needsUpdate=true;if(!LU.uRefl.value)LU.uRefl.value=this.blk;
  this.vc=new THREE.PerspectiveCamera;this.vc.matrixAutoUpdate=false;this.vc.matrixWorldAutoUpdate=false;this._env();if(this.ok)this._mats()}
 // a small grey night room with a few soft openings; the building's own light colours it, so it is only a pattern of reflections
 _env(){const N=128,M=64,d=new Float32Array(N*M*4),n=rng(5),L=[];for(let i=0;i<7;i++)L.push([n()*N,M*(.40+.18*n()),2+n()*5,3+n()*7,1.5+n()*4]);for(let y=0;y<M;y++)for(let x=0;x<N;x++){const v=y/M;let k=.10+.16*smooth(.3,.9,v);for(const[a,b,w,h,p]of L){let dx=Math.abs(x-a);dx=Math.min(dx,N-dx);k+=p*smooth(w+2,w-1,dx)*smooth(h+2,h-1,Math.abs(y-b))}const o=(y*N+x)*4;d[o]=d[o+1]=d[o+2]=k;d[o+3]=1}
  const t=new THREE.DataTexture(d,N,M,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;const g=new THREE.PMREMGenerator(this.r);this.env=g.fromEquirectangular(t).texture;g.dispose();t.dispose()}
 _mats(){const T=()=>({value:null}),V=(...a)=>({value:a.length>3?new THREE.Vector4(...a):a.length>2?new THREE.Vector3(...a):new THREE.Vector2(...a)}),N=v=>({value:v});
  const cam=this.uc={tD:T(),uNF:V(.1,100),uPI:N(new THREE.Matrix4),uCW:N(new THREE.Matrix4),uCP:V(0,0,0),uPx:V(0,0)};
  this.mDepth=fxPass(`uniform sampler2D tD;uniform vec2 uNF,uPx;float L(vec2 o){float d=textureLod(tD,vUv+o*uPx,0.).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
void main(){float a=L(vec2(-.5));gl_FragColor=vec4(a,0.,0.,1.);}`,{tD:cam.tD,uNF:cam.uNF,uPx:V(0,0)});
  this.mAO=fxPass(FXG.bayer+`uniform sampler2D tL;uniform vec2 uR,uP;uniform float uRad;
vec3 P(vec2 u){float z=textureLod(tL,u,0.).r;return vec3((u*2.-1.)*uP*z,z);}
void main(){vec3 p=P(vUv);if(p.z>40.){gl_FragColor=vec4(1.);return;}vec2 q=1./uR;vec3 a=P(vUv+vec2(q.x,0.))-p,b=p-P(vUv-vec2(q.x,0.)),c=P(vUv+vec2(0.,q.y))-p,d=p-P(vUv-vec2(0.,q.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));if(n.z>0.)n=-n;
 float r0=bay(gl_FragCoord.xy),ph=r0*6.2832,s=0.,rr=min(uRad/(p.z*uP.y)*.5,.22);
 for(int i=0;i<AON;i++){float f=(float(i)+r0)/float(AON),t=ph+float(i)*2.39996;vec2 u=vUv+vec2(cos(t)*uR.y/uR.x,sin(t))*rr*(f*f*.9+.05);vec3 v=P(clamp(u,0.,1.))-p;float vv=dot(v,v),vn=dot(v,n)-.012*p.z*.25-.004;s+=max(0.,vn)/(vv+.012)*smoothstep(uRad*uRad*1.6,uRad*uRad*.4,vv)*uRad;}
 float o=pow(max(0.,1.-s*1.9/float(AON)),1.5);gl_FragColor=vec4(o,o,o,1.);}`,{tL:T(),uR:V(1,1),uP:V(1,1),uRad:N(.62)},{AON:10});
  this.mBlur=fxPass(`uniform sampler2D tX,tL;uniform vec2 uPx;void main(){float z=textureLod(tL,vUv,0.).r,w=0.;vec4 s=vec4(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 u=vUv+(vec2(x,y)-1.5)*uPx+uPx*.5;float k=1./(.02+abs(textureLod(tL,u,0.).r-z)/z);s+=textureLod(tX,u,0.)*k;w+=k;}gl_FragColor=s/w;}`,{tX:T(),tL:T(),uPx:V(1,1)});
  const tor=k=>`uniform sampler2D tS${k};uniform mat4 uSM${k};uniform vec3 uTP${k},uTD${k},uTC${k};uniform vec4 uTA${k};`;   // A: cos outer, cos inner, distance, decay
  const beam=(k,n)=>`if(uTC${k}.x+uTC${k}.y+uTC${k}.z>.001){vec3 co=ro-uTP${k};float c2=uTA${k}.x*uTA${k}.x,dv=dot(rd,uTD${k}),cv=dot(co,uTD${k}),a=dv*dv-c2,b=dv*cv-dot(rd,co)*c2,c=cv*cv-dot(co,co)*c2,h=b*b-a*c,ta=0.,tb=0.;
 if(h>0.){h=sqrt(h);float t0=(-b-h)/a,t1=(-b+h)/a;if(t0>t1){float s=t0;t0=t1;t1=s;}if(a<0.){if(cv+dv*(t0+t1)*.5>0.){ta=t0;tb=t1;}}else if(dv>0.){ta=t1;tb=1e3;}else{ta=0.;tb=t0;}}
 ta=max(ta,.02);tb=min(tb,min(tz,uTA${k}.z+length(co)));if(tb>ta){float dl=-dot(co,rd),dd=max(.13,length(co+rd*dl)),A=atan((ta-dl)/dd),B=atan((tb-dl)/dd);vec3 S=vec3(0.);float g=.45;
  for(int i=0;i<${n};i++){float t=dl+dd*tan(mix(A,B,(float(i)+jit)/float(${n})));vec3 p=ro+rd*t,l=p-uTP${k};float r=length(l);l/=r;float cs=dot(l,uTD${k}),f=smoothstep(uTA${k}.x,uTA${k}.y,cs);if(f>0.){vec4 s=uSM${k}*vec4(p,1.);s.xyz/=s.w;float sh=step(s.z-.0006,unpackRGBAToDepth(textureLod(tS${k},s.xy,0.)));
   float w=pow(clamp(1.-pow(r/uTA${k}.z,4.),0.,1.),2.)*pow(r,2.-uTA${k}.w);vec2 q=(s.xy-.5)*2.;f*=.5+1.6*exp(-dot(q,q)*7.);float m=-dot(l,rd);float ph=.55+.8*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);S+=uTC${k}*(f*sh*w*ph*den(p)*exp(-t*uDen*.55)*smoothstep(.1,1.5,r)*mix(smoothstep(-.6,2.2,t),smoothstep(.3,4.5,t),uDark));}}
  col+=S*(B-A)/dd/float(${n})*.125;}}`;
  this.mFog=fxPass('#include <packing>\n'+FXG.bayer+`uniform sampler2D tL,uNoise,uLM,tM;uniform mat4 uPI,uCW,uMM;uniform vec3 uCP,uMC,uMD;uniform float uT,uDen,uDark,uTube,uLamp,uMoon;uniform vec4 uLp[8];uniform vec3 uLc[8];${tor(0)}${tor(1)}
float gy;
float den(vec3 p){float f=p.y>3.1?3.2:0.;float n=textureLod(uNoise,p.xz*.071+vec2(uT*.011,p.y*.09-uT*.007),1.).r*.65+textureLod(uNoise,p.xz*.19+vec2(p.y*.21-uT*.021,uT*.013),1.).g*.5;return uDen*(.30+1.9*smoothstep(.34,.86,n))*(.72+1.55*exp(-max(0.,p.y-f)*1.25));}
void main(){float z=textureLod(tL,vUv,0.).r;vec4 v=uPI*vec4(vUv*2.-1.,1.,1.);vec3 vd=v.xyz/v.w;float k=length(vd)/-vd.z;vec3 rd=normalize((uCW*vec4(vd,0.)).xyz),ro=uCP;float tz=z*k,jit=bay(gl_FragCoord.xy);vec3 col=vec3(0.);
 float far=min(tz,24.),tr=1.,pt=0.;float lum=(1.-uDark);
 // room fog lit by the building's own light, with moonlight cut out by the moon's shadow picture
 for(int i=0;i<MST;i++){float x=(float(i)+jit)/float(MST),t=far*x*x,dt=2.*far*x/float(MST);vec3 p=ro+rd*t;float d=den(p);bool out_=p.x<0.||p.x>WW||p.z<0.||p.z>DD;vec4 l=out_?vec4(0.,0.,.5,1.):textureLod(uLM,vec2(p.x/WW,clamp(p.z,.15,DD-.15)/(DD*2.)+(p.y>3.1?.5:0.)),0.);
  if(p.y>5.9)l.r=0.;vec3 c=vec3(.90,1.,.88)*l.r*uTube*.28+(vec3(1.,.45,.13)*l.g*uLamp*.55+vec3(.40,.56,.78)*l.b*uMoon*.11)*lum;
  if(uMC.z>.0005){vec4 s=uMM*vec4(p,1.);float sh=all(lessThan(abs(s.xyz-.5),vec3(.5)))?step(s.z-.002,unpackRGBAToDepth(textureLod(tM,s.xy,0.))):0.;float m=dot(rd,-uMD);c+=uMC*sh*.75*(.30+.9*pow(max(0.,-m),6.)+.25*m*m);}
  c*=mix(1.,exp(-max(0.,p.y-1.6)*.26),lum);col+=c*d*tr*dt;tr*=exp(-d*dt);}
 float rest=max(0.,min(tz,70.)-24.);float tf=exp(-rest*uDen*.42);col+=tr*(1.-tf)*vec3(.034,.042,.052)*uMoon*.42*lum;tr*=tf;
 ${beam(0,'TST')}
 ${beam(1,'(TST/2+1)')}
 for(int i=0;i<LMP;i++){vec3 o=ro-uLp[i].xyz;float b=dot(rd,o),c=sqrt(max(.0001,dot(o,o)-b*b)+.004);float g=(atan((min(tz,40.)+b)/c)-atan(b/c))/c;col+=uLc[i]*g*uDen*.075*uLp[i].w*exp(-length(o)*uDen*.5);}
 gl_FragColor=vec4(min(col,vec3(20.)),tr);}`.replaceAll('WW',W+'.').replaceAll('DD',D+'.'),{tL:T(),uNoise:LU.uNoise,uLM:LU.uLM,tM:T(),uPI:cam.uPI,uCW:cam.uCW,uCP:cam.uCP,uMM:N(new THREE.Matrix4),uMC:V(0,0,0),uMD:V(0,1,0),uT:LU.uTime,uDen:N(.05),uDark:LU.uDark,uTube:LU.uTube,uLamp:LU.uLamp,uMoon:LU.uMoon,uLp:N([...Array(8)].map(()=>new THREE.Vector4(0,-99,0,0))),uLc:N([...Array(8)].map(()=>new THREE.Vector3)),
   ...Object.fromEntries([0,1].flatMap(k=>[['tS'+k,T()],['uSM'+k,N(new THREE.Matrix4)],['uTP'+k,V(0,0,0)],['uTD'+k,V(0,0,-1)],['uTC'+k,V(0,0,0)],['uTA'+k,V(.8,.9,20,2)]]))},{MST:10,TST:9,LMP:8});
  const COMP=`uniform sampler2D tC,tF,tA,tL;uniform vec2 uHx,uNF;uniform sampler2D tD;uniform float uAOn;
// half-size fog and shade are read back by depth so edges stay clean
void half_(vec2 uv,out vec4 fog,out float ao){float d=textureLod(tD,uv,0.).r,z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));vec2 g=uv/uHx-.5,f=fract(g),b=(floor(g)+.5)*uHx;fog=vec4(0.);ao=0.;float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1),u=b+o*uHx,k2=mix(1.-f,f,o);float k=(k2.x*k2.y+.01)/(.015+abs(textureLod(tL,u,0.).r-z)/z);fog+=textureLod(tF,u,0.)*k;ao+=textureLod(tA,u,0.).r*k;w+=k;}fog/=w;ao/=w;}
`;const uh={tC:T(),tF:T(),tA:T(),tL:T(),tD:cam.tD,uHx:V(1,1),uNF:cam.uNF,uAOn:N(1)};this.uh=uh;
  this.mPre=fxPass(`uniform sampler2D tC,tF;uniform vec2 uPx;uniform float uTh;vec3 S(vec2 o){vec2 u=vUv+o*uPx;vec4 f=textureLod(tF,u,0.);vec3 c=min(textureLod(tC,u,0.).rgb*f.a+f.rgb,vec3(24.));return c/(1.+max(c.r,max(c.g,c.b))*.35);}
void main(){vec3 c=S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.));c*=.25;float m=max(c.r,max(c.g,c.b));c/=max(.05,1.-m*.35);float l=max(c.r,max(c.g,c.b)),s=clamp(l-uTh+.35,0.,.7);s=s*s/1.4;gl_FragColor=vec4(c*max(s,l-uTh)/max(l,1e-4)+c*.018,1.);}`,{tC:uh.tC,tF:uh.tF,uPx:V(1,1),uTh:N(.8)});
  this.mDn=fxPass(`uniform sampler2D tX;uniform vec2 uPx;void main(){vec3 s=textureLod(tX,vUv,0.).rgb*4.;s+=textureLod(tX,vUv+uPx*vec2(-1.,-1.),0.).rgb+textureLod(tX,vUv+uPx*vec2(1.,-1.),0.).rgb+textureLod(tX,vUv+uPx*vec2(-1.,1.),0.).rgb+textureLod(tX,vUv+uPx,0.).rgb;gl_FragColor=vec4(s/8.,1.);}`,{tX:T(),uPx:V(1,1)});
  this.mUp=fxPass(`uniform sampler2D tX;uniform vec2 uPx;uniform float uK;void main(){vec2 p=uPx;vec3 s=textureLod(tX,vUv+vec2(-2.*p.x,0.),0.).rgb+textureLod(tX,vUv+vec2(2.*p.x,0.),0.).rgb+textureLod(tX,vUv+vec2(0.,2.*p.y),0.).rgb+textureLod(tX,vUv-vec2(0.,2.*p.y),0.).rgb;s+=2.*(textureLod(tX,vUv+p,0.).rgb+textureLod(tX,vUv-p,0.).rgb+textureLod(tX,vUv+vec2(p.x,-p.y),0.).rgb+textureLod(tX,vUv+vec2(-p.x,p.y),0.).rgb);gl_FragColor=vec4(s/12.*uK,1.);}`,{tX:T(),uPx:V(1,1),uK:N(1)});this.mUp.blending=THREE.CustomBlending;this.mUp.blendSrc=this.mUp.blendDst=THREE.OneFactor;this.mUp.blendEquation=THREE.AddEquation;this.mUp.transparent=true;
  this.mOut=fxPass(COMP+FXG.sky+`uniform sampler2D tB,uNoise;uniform mat4 uPI,uCW;uniform vec3 uMD;uniform float uT,uBl,uEx,uHurt,uChase,uDark,uMoon,uSkyK,uGr,uCA,uTM;uniform vec2 uRes;
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081;return clamp(B*(a/b),0.,1.);}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 e=vUv-.5;float r2=dot(e,e);vec2 ca=e*r2*uCA;vec4 c0=textureLod(tC,vUv,0.);vec3 c=c0.rgb;if(uCA>0.){c.r=textureLod(tC,vUv-ca,0.).r;c.b=textureLod(tC,vUv+ca,0.).b;}
 vec4 fog;float ao;half_(vUv,fog,ao);
 if(uSkyK>0.){float d=textureLod(tD,vUv,0.).r;if(d>=1.){vec4 v=uPI*vec4(vUv*2.-1.,1.,1.);c+=sky(normalize((uCW*vec4(v.xyz/v.w,0.)).xyz),uNoise,uT,uMD)*uSkyK*(1.-uDark)*(1.-min(1.,c0.a));}}
 c*=mix(1.,ao,c0.a*uAOn);c=c*fog.a+fog.rgb;c+=textureLod(tB,vUv,0.).rgb*uBl;c*=uEx;
 // grade: cold shadows, slightly drained colour, firm contrast; danger drains and reddens the edges
 float l=dot(c,vec3(.2126,.7152,.0722));float sat=.74-.38*uHurt-.10*uChase;c=max(vec3(0.),mix(vec3(l),c,sat));vec3 cold=c*vec3(.86,1.01,1.07),warm=c*vec3(1.06,1.,.90);c=mix(cold,warm,smoothstep(.04,.9,l));c=.17*pow(c/.17+1e-6,vec3(1.10));
 float vg=smoothstep(.95,.12,r2*(1.25+uChase*.75+uHurt*.6));c*=mix(.32,1.,vg);c+=vec3(.10,.004,.002)*uHurt*(1.-vg)*(.7+.3*sin(uT*5.2))*(1.+l*3.);
 if(uTM>.5)c=aces(c*1.72);else c=clamp(c,0.,1.);
 float g=hs(gl_FragCoord.xy+fract(uT*7.13)*vec2(311.7,173.3))+hs(gl_FragCoord.xy*1.37+fract(uT*5.71)*vec2(97.1,251.9))-1.;
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,c));float y=dot(c,vec3(.3,.6,.1));c+=g*uGr*(.012+.075*sqrt(max(y,0.))*(1.-y))*smoothstep(0.,.03,y);c+=g*.55/255.;gl_FragColor=vec4(c,1.);}`,{...uh,tB:T(),uNoise:LU.uNoise,uPI:cam.uPI,uCW:cam.uCW,uMD:this.mFog.uniforms.uMD,uT:LU.uTime,uBl:N(.55),uEx:N(1),uHurt:N(0),uChase:N(0),uDark:LU.uDark,uMoon:LU.uMoon,uSkyK:N(1),uGr:N(.6),uCA:N(.010),uTM:N(1),uRes:V(1,1)});
  this.mFX=fxPass(`uniform sampler2D tX;uniform vec2 uPx;float L(vec3 c){return dot(c,vec3(.3,.6,.1));}void main(){vec3 m=textureLod(tX,vUv,0.).rgb;float a=L(textureLod(tX,vUv+uPx*vec2(-1.,-1.),0.).rgb),b=L(textureLod(tX,vUv+uPx*vec2(1.,-1.),0.).rgb),c=L(textureLod(tX,vUv+uPx*vec2(-1.,1.),0.).rgb),d=L(textureLod(tX,vUv+uPx,0.).rgb),e=L(m),mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));if(mx-mn<max(.03,mx*.1)){gl_FragColor=vec4(m,1.);return;}
 vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008));g=clamp(g*r,-6.,6.)*uPx;vec3 A=.5*(textureLod(tX,vUv-g*.1667,0.).rgb+textureLod(tX,vUv+g*.1667,0.).rgb),B=A*.5+.25*(textureLod(tX,vUv-g*.5,0.).rgb+textureLod(tX,vUv+g*.5,0.).rgb);float l=L(B);gl_FragColor=vec4(l<mn||l>mx?A:B,1.);}`,{tX:T(),uPx:V(1,1)})}
 size(w,h,q=1){w=Math.max(2,w|0);h=Math.max(2,h|0);Mats.quality(q);if(w===this.w&&h===this.h&&q===this.q)return;this.w=w;this.h=h;this.q=q;if(!this.ok)return;for(const t of this.rts||[]){t.depthTexture&&t.depthTexture.dispose();t.dispose()}
  const s=q?1:.72,a=this.a=Math.round(w*s),b=this.b=Math.round(h*s),hw=a+1>>1,hh=b+1>>1,HF=THREE.HalfFloatType,RT=(x,y,o={})=>{const t=new THREE.WebGLRenderTarget(Math.max(1,x),Math.max(1,y),{type:HF,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o});this.rts.push(t);return t};this.rts=[];
  const dt=new THREE.DepthTexture(a,b);dt.type=THREE.UnsignedIntType;this.main=RT(a,b,{depthBuffer:true,samples:q?Math.min(q>1?4:2,this.r.capabilities.maxSamples):0,depthTexture:dt});
  this.half=RT(hw,hh,{type:this.r32?THREE.FloatType:HF,format:THREE.RedFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});this.ao=[0,1].map(()=>RT(hw,hh,{type:THREE.UnsignedByteType}));this.fog=[0,1].map(()=>RT(hw,hh));
  this.bl=[];for(let i=0,x=hw,y=hh;i<(q?6:5);i++){this.bl.push(RT(x,y));x=x+1>>1;y=y+1>>1}
  const rw=q>1?a>>1:Math.min(a>>1,720);this.refl=q?RT(rw,Math.round(rw*b/a),{depthBuffer:true,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}):null;this.ldr=q?null:RT(a,b,{type:THREE.UnsignedByteType});
  const d=(m,o)=>{for(const k in o)if(m.defines[k]!==o[k]){m.defines[k]=o[k];m.needsUpdate=true}};d(this.mAO,{AON:[6,10,16][q]});d(this.mFog,{MST:[6,10,16][q],TST:[5,9,14][q],LMP:q?8:4});LU.uRefl.value=this.blk;LU.uReflP.value.set(-99,0)}
 draw(m,t){FXQUAD.material=m;this.r.setRenderTarget(t);this.r.render(FXQUAD,FXCAM)}
 // ---- timing: set p.prof=true, read p.ms
 t(n){if(!this.prof)return;const gl=this.r.getContext(),e=this._tq||(this._tq=gl.getExtension('EXT_disjoint_timer_query_webgl2'));if(!e)return;if(this._q){gl.endQuery(e.TIME_ELAPSED_EXT);this._q=null}if(n){const q=gl.createQuery();gl.beginQuery(e.TIME_ELAPSED_EXT,q);this._q=q;(this._qs=this._qs||[]).push([n,q])}
  this._qs=(this._qs||[]).filter(([k,q])=>{if(q===this._q||!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))return true;const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;this.ms=this.ms||{};(this.ms[k]=this.ms[k]||[]).push(v);gl.deleteQuery(q);return false})}
 // where a torch beam lands, for the bounced light
 hit(p,d,max){let t=max;const f=p.y>FH-.1?FH:0;if(d.y<-1e-4)t=Math.min(t,(f-p.y)/d.y);if(d.y>1e-4)t=Math.min(t,((f?FH+2.6:H)-p.y)/d.y);for(const s of SOLID){let a=0,b=t;const y0=s.y0||0;for(const[o,v,l,h]of[[p.x,d.x,s.x0,s.x1],[p.y,d.y,y0,s.h],[p.z,d.z,s.z0,s.z1]]){if(Math.abs(v)<1e-6){if(o<l||o>h){b=-1;break}continue}let m=(l-o)/v,n=(h-o)/v;if(m>n)[m,n]=[n,m];if(m>a)a=m;if(n<b)b=n}if(b>a&&a>.05)t=Math.min(t,a)}return t}
 render(scene,cam,o={}){const r=this.r,dt=o.dt||.016,dark=o.dark||0,T=(o.torch||[]).filter(Boolean),moon=o.moon,u=LU,F=this.f++;r.info.reset();
  u.uTime.value=(o.t||0)%600;u.uDark.value=dark;if(o.tube!==undefined)u.uTube.value=o.tube*.62;if(o.moonK!==undefined)u.uMoon.value=o.moonK;u.uPipe.value=this.ok?1:0;
  // safe ceilings, so a caller cannot turn the night into day
  u.uMoon.value=Math.min(u.uMoon.value,1.15);u.uRim.value=Math.min(u.uRim.value,.5);{const c=u.uAmb.value,k=.115/Math.max(.115,c.g);if(k<1)c.multiplyScalar(k)}
  if(!scene.environment){scene.environment=this.env;scene.environmentIntensity=.55}
  // small lamps near the camera light the walls round them
  const cp=cam.getWorldPosition(this._v||(this._v=new THREE.Vector3)),lk=1-dark,L=(o.lamps||[]).filter(l=>l.i>.01).map(l=>[l,hyp(l.x-cp.x,(l.y-cp.y)*2,l.z-cp.z)]).sort((a,b)=>a[1]-b[1]).slice(0,8).map(a=>a[0]);
  for(let i=0;i<8;i++){const l=L[i];if(i<6){const p=u.uLp.value[i],c=u.uLc.value[i];if(l){p.set(l.x,l.y,l.z,l.range||4.5);c.set(l.r,l.g,l.b).multiplyScalar(l.i*lk*.55);const R=l.y>FH-.1?ROOMS2:ROOMS,m=R.find(r=>r.n!=='Terrace'&&l.x>=r.x0&&l.x<=r.x1&&l.z>=r.z0&&l.z<=r.z1);m?u.uLr.value[i].set(m.x0,m.z0,m.x1,m.z1):u.uLr.value[i].set(-99,-99,99,99)}else{p.set(0,-99,0,1);c.set(0,0,0)}}
   if(this.ok){const p=this.mFog.uniforms.uLp.value[i],c=this.mFog.uniforms.uLc.value[i];if(l){p.set(l.x,l.y,l.z,1);c.set(l.r,l.g,l.b).multiplyScalar(l.i*lk)}else{p.set(0,-99,0,0);c.set(0,0,0)}}}
  // torch: bounce and light thrown up by the tank water
  let bn=0,tk=0;const a=this._a||(this._a=new THREE.Vector3),b=this._b||(this._b=new THREE.Vector3);T.forEach((s,i)=>{s.getWorldPosition(a);s.target.getWorldPosition(b).sub(a).normalize();s._p=(s._p||new THREE.Vector3).copy(a);s._d=(s._d||new THREE.Vector3).copy(b);if(i||s.intensity<.01||!s.visible)return;
   u.uSN.value.x=s.shadow.camera.near;const m=s.distance||20,h=this.hit(a,b,m),I=s.intensity;bn=I*Math.pow(Math.max(0,1-h/m),2)/(1+h*h*.55)*.05*lk;this.bp.copy(a).addScaledVector(b,Math.max(0,h-.3));
   if(b.y<-.02&&a.y<3){const k=-a.y/b.y,x=a.x+b.x*k,z=a.z+b.z*k,q=u.uTank.value,e=hyp(Math.max(q.x-x,x-q.z,0),Math.max(q.y-z,z-q.w,0));tk=I/(1+k*k)*.05*smooth(1.6,0,e)*(k<m?1:0)}});
  this.K.bn=damp(this.K.bn,Math.min(bn,1.6),14,dt);this.K.tk=damp(this.K.tk,Math.min(tk,1.5),10,dt);u.uBn.value.set(this.bp.x,this.bp.y,this.bp.z,this.K.bn);u.uTankT.value=this.K.tk;
  const mi=moon?moon.intensity:0;if(moon){moon.intensity=Math.min(mi,1.6)*lk;moon.shadow.autoUpdate=false;if(moon.castShadow&&(F<3||lk>.01&&F%[4,2,1][this.q<0?1:this.q]===0))moon.shadow.needsUpdate=true}
  if(!this.ok){r.setRenderTarget(null);r.toneMappingExposure=(o.exposure||1)*(o.bright||1)*1.7;r.render(scene,cam);if(moon)moon.intensity=mi;return}
  r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const bg=scene.background,ac=r.autoClear;const flat=!bg||bg.isColor;if(flat)scene.background=null;r.autoClear=true;const sk=.55*lk;
  // mirror
  const wt=o.water,up=cp.y>FH,py=up?FH:(wt?wt.y:.012);const md=hyp(Math.max(COURT.x0-cp.x,cp.x-COURT.x1,0),Math.max(COURT.z0-cp.z,cp.z-COURT.z1,0)),mk=up?1:smooth(this.q>1?14:9,this.q>1?10:6,md);if(this.refl&&o.mirror!==false&&cp.y>py+.05&&mk>0){u.uReflP.value.y=u.uReflP.value.y?mk:0;if(F%(this.q>1?2:3)===0||!u.uReflP.value.y||Math.abs(u.uReflP.value.x-py)>.01){this.t('mirror');const v=this.vc,m=this._m||(this._m=new THREE.Matrix4),n=this._n||(this._n=new THREE.Matrix4);m.set(1,0,0,0, 0,-1,0,2*py, 0,0,1,0, 0,0,0,1);n.makeScale(1,-1,1);v.matrixWorld.multiplyMatrices(m,cam.matrixWorld).multiply(n);v.matrixWorldInverse.copy(v.matrixWorld).invert();v.matrixWorld.decompose(v.position,v.quaternion,v.scale);v.near=cam.near;v.far=cam.far;v.projectionMatrix.copy(cam.projectionMatrix);
    // cut away everything below the water
    const pl=(this._pl||(this._pl=new THREE.Plane)).set(b.set(0,1,0),-(py-.015)).applyMatrix4(v.matrixWorldInverse),P=v.projectionMatrix.elements,c4=(this._c4||(this._c4=new THREE.Vector4)).set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),qx=(Math.sign(c4.x)+P[8])/P[0],qy=(Math.sign(c4.y)+P[9])/P[5],k=2/(c4.x*qx+c4.y*qy-c4.z+c4.w*(1+P[10])/P[14]);P[2]=c4.x*k;P[6]=c4.y*k;P[10]=c4.z*k+1;P[14]=c4.w*k;v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    u.uReflM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(cam.projectionMatrix).multiply(v.matrixWorldInverse);
    const vis=[];for(const x of[wt&&wt.mesh,...(o.hide||[])])if(x&&x.visible){x.visible=false;vis.push(x)}
    u.uRefl.value=this.blk;u.uReflP.value.set(-99,0);u.uPipe.value=0;r.setRenderTarget(this.refl);r.setClearColor((this._cc||(this._cc=new THREE.Color)).setRGB(.050,.066,.092).multiplyScalar(lk),1);r.clear();r.render(scene,v);for(const x of vis)x.visible=true;u.uPipe.value=1;u.uRefl.value=this.refl.texture;u.uReflP.value.set(py,mk)}}else{u.uRefl.value=this.blk;u.uReflP.value.set(-99,0)}
  this.t('scene');r.setRenderTarget(this.main);r.setClearColor(0,0);r.clear();r.render(scene,cam);scene.background=bg;if(moon)moon.intensity=mi;r.autoClear=false;
  const C=this.uc,dtx=this.main.depthTexture;C.tD.value=dtx;C.uNF.value.set(cam.near,cam.far);C.uPI.value.copy(cam.projectionMatrixInverse);C.uCW.value.copy(cam.matrixWorld);C.uCP.value.copy(cp);
  const hw=this.half.width,hh=this.half.height;this.t('ao');this.mDepth.uniforms.uPx.value.set(1/this.a,1/this.b);this.draw(this.mDepth,this.half);
  const A=this.mAO.uniforms;A.tL.value=this.half.texture;A.uR.value.set(hw,hh);A.uP.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5]);const no=this.off||{};this.draw(this.mAO,this.ao[0]);const B=this.mBlur.uniforms;B.tL.value=this.half.texture;B.uPx.value.set(1/hw,1/hh);B.tX.value=this.ao[0].texture;this.draw(this.mBlur,this.ao[1]);
  this.t('fog');const f=this.mFog.uniforms;f.tL.value=this.half.texture;f.uDen.value=no.fog?0:(o.fog===undefined?.021:o.fog)*lerp(1,.42,smooth(FH+.1,FH+1.2,cp.y));if(moon){moon.getWorldPosition(a);moon.target.getWorldPosition(b);f.uMD.value.copy(a).sub(b).normalize()}const ms=moon&&moon.shadow.map;if(ms){f.tM.value=ms.texture;f.uMM.value.copy(moon.shadow.matrix);const y=moon.color.r*.3+moon.color.g*.6+moon.color.b*.1;f.uMC.value.set(lerp(moon.color.r,y,.4),lerp(moon.color.g,y,.4),lerp(moon.color.b,y,.4)).multiplyScalar(mi*lk)}else{f.tM.value=this.blk;f.uMC.value.set(0,0,0)}
  for(const k of[0,1]){const s=T[k],on=s&&s.visible&&s.intensity>.01&&s.shadow&&s.shadow.map;f['tS'+k].value=on?s.shadow.map.texture:this.blk;if(on){f['uSM'+k].value.copy(s.shadow.matrix);f['uTP'+k].value.copy(s._p);f['uTD'+k].value.copy(s._d);f['uTC'+k].value.set(s.color.r,s.color.g,s.color.b).multiplyScalar(s.intensity*(o.beam===undefined?1:o.beam)*(1-.25*dark));f['uTA'+k].value.set(Math.cos(s.angle),Math.cos(s.angle*(1-s.penumbra)),s.distance||30,s.decay)}else f['uTC'+k].value.set(0,0,0)}
  this.draw(this.mFog,this.fog[0]);B.tX.value=this.fog[0].texture;this.draw(this.mBlur,this.fog[1]);
  this.t('bloom');const h=this.uh;h.tC.value=this.main.texture;h.tF.value=this.fog[1].texture;h.tA.value=this.ao[1].texture;h.tL.value=this.half.texture;h.uHx.value.set(1/hw,1/hh);h.uAOn.value=no.ao?0:1;
  this.mPre.uniforms.uPx.value.set(1/this.a,1/this.b);this.draw(this.mPre,this.bl[0]);for(let i=1;i<this.bl.length;i++){const s=this.bl[i-1];this.mDn.uniforms.tX.value=s.texture;this.mDn.uniforms.uPx.value.set(1/s.width,1/s.height);this.draw(this.mDn,this.bl[i])}
  for(let i=this.bl.length-1;i>0;i--){const s=this.bl[i];this.mUp.uniforms.tX.value=s.texture;this.mUp.uniforms.uPx.value.set(1/s.width,1/s.height);this.mUp.uniforms.uK.value=.85;this.draw(this.mUp,this.bl[i-1])}
  this.t('film');const O=this.mOut.uniforms;O.tB.value=this.bl[0].texture;O.uBl.value=no.bloom?0:.38;O.uEx.value=(o.exposure||1)*(o.bright||1);O.uTM.value=no.aces?0:1;O.uHurt.value=o.hurt||0;O.uChase.value=o.chase||0;O.uSkyK.value=flat?.5:0;O.uCA.value=this.q>0?.0045+.012*(o.hurt||0)+.004*(o.chase||0):0;
  if(this.ldr){this.draw(this.mOut,this.ldr);this.mFX.uniforms.tX.value=this.ldr.texture;this.mFX.uniforms.uPx.value.set(1/this.a,1/this.b);this.draw(this.mFX,null)}else this.draw(this.mOut,null);this.t(null);r.autoClear=ac}
 // compile everything before the round so nothing hitches: await p.warm(scene,camera,o,on) once the world and people are in the scene
 // on(0..1) reports real progress. Firefox cannot build shaders in the background, so there they go one at a time with a pause after each
 async warm(scene,cam,o,on=()=>{}){const r=this.r,gl=r.getContext(),nap=ms=>new Promise(f=>setTimeout(f,ms)),P=()=>r.info.programs;if(!scene.environment){scene.environment=this.env;scene.environmentIntensity=.55}
  // waits for the programs made since number n, then lets the page draw. (A fence looks nicer, but Firefox answers those over a second late)
  const done=async n=>{for(const p of P().slice(n))gl.getProgramParameter(p.program,gl.LINK_STATUS);await nap(16)};
  try{if(r.extensions.has('KHR_parallel_shader_compile')){r.setRenderTarget(this.ok&&this.main||null);r.compile(scene,cam);this._fxWarm();const A=P().slice();for(const t=now();now()-t<120;){const k=A.filter(p=>p.isReady()).length;on(k/A.length*.85);if(k===A.length)break;await nap(30)}}
   else{const L=[],seen=new Set;scene.traverse(m=>{if(!m.material||!(m.isMesh||m.isPoints||m.isLine||m.isSprite))return;const k=[].concat(m.material).map(x=>x.id)+'|'+(m.geometry?m.geometry.id:0)+(m.isInstancedMesh?'i':'')+(m.receiveShadow?'r':'');if(!seen.has(k)){seen.add(k);L.push(m)}});
    for(let i=0;i<L.length;i++){const n=P().length;r.setRenderTarget(this.ok&&this.main||null);r.compile({traverse:f=>f(L[i]),traverseVisible(){}},cam,scene);if(P().length>n){await done(n);on((i+1)/L.length*.8)}}
    const F=this._fxList();for(let i=0;i<F.length;i++){const n=P().length;this._fxWarm(F[i]);await done(n);on(.8+.05*(i+1)/F.length)}}
   // pictures go to the graphics card a few at a time
   const T=new Set;scene.traverse(m=>{for(const x of[].concat(m.material||[]))for(const k of['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'])if(x[k]&&x[k].image)T.add(x[k])});let i=0,t=now();for(const x of T){r.initTexture(x);i++;if(now()-t>.03){on(.85+.15*i/T.size);await nap(4);t=now()}}}catch(e){console.warn(e)}
  r.setRenderTarget(null);on(1);await nap(0);if(o){this.render(scene,cam,o);await nap(4);this.render(scene,cam,o)}}
 // the picture stage's own shaders, each with the kind of target it is drawn to
 _fxList(){return this.ok?[this.mDepth,this.mAO,this.mBlur,this.mFog,this.mPre,this.mDn,this.mUp,this.mOut,...(this.ldr?[this.mFX]:[])]:[]}
 _fxWarm(m){for(const x of m?[m]:this._fxList()){FXQUAD.material=x;this.r.setRenderTarget(x===this.mFX||x===this.mOut&&!this.ldr?null:this.half);this.r.compile(FXQUAD,FXCAM)}}
 // the tank's water: mirror picture, rain rings, highlights from torch and moon, see-through when you look straight down
 static water(rect=typeof TANK2==='undefined'?{x0:13.3,z0:9.9,x1:16.7,z1:12.1}:TANK2,y=.012){const m=new THREE.MeshStandardMaterial({color:0,roughness:.07,metalness:0,transparent:true,depthWrite:true});m.blending=THREE.CustomBlending;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.OneMinusSrcAlphaFactor;m.customProgramCacheKey=()=>'fxw'+FXQ;_lit.add(new WeakRef(m));
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,LU,{uFx:{value:new THREE.Vector4(0,0,0,1)},uSss:{value:new THREE.Vector4},uThin:{value:0},uMask:{value:0},uNT:{value:8}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP,vWN;').replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=vec3(0.,1.,0.);');
   s.fragmentShader=`#define FXQ ${FXQ}\n#define FXTAP 8\n#define WW ${W}.\n#define DD ${D}.\n`+s.fragmentShader.replace('#include <common>','#include <common>'+FX_HEAD).replace('#include <shadowmap_pars_fragment>',FX_SHADOW).replace('#include <lights_fragment_begin>',fxLights(false,false))
   .replace('#include <normal_fragment_maps>',`vec2 wp=vWP.xz;float e=.035;
#define WV(q) (texture2D(uNoise,(q)*.23+uTime*vec2(.011,.017)).r*.6+texture2D(uNoise,(q)*.61-uTime*vec2(.021,.013)).g*.3)
float w0=WV(wp);vec2 sl=vec2(WV(wp+vec2(e,0.))-w0,WV(wp+vec2(0.,e))-w0)/e*.045;sl+=fxRings(wp,uTime)*.15+fxRings(wp*1.7+3.1,uTime*1.13)*.08;vec3 wN=normalize(vec3(-sl.x,1.,-sl.y));normal=normalize((viewMatrix*vec4(wN,0.)).xyz);`)
   .replace('#include <opaque_fragment>',`vec3 V=normalize(cameraPosition-vWP);float nv=max(.0,dot(wN,V)),F=.12+.88*pow(1.-nv,3.3);vec4 l=fxLM(wp,0.);vec3 Lc=vec3(.9,1.,.88)*l.r*uTube+(vec3(1.,.5,.16)*l.g*uLamp+vec3(.4,.56,.84)*l.b*uMoon*.58)*(1.-uDark);
 vec3 rf=reflectedLight.indirectSpecular/max(F,.05)*Lc*1.5;if(uReflP.y>0.){vec4 q=uReflM*vec4(vWP.x,uReflP.x,vWP.z,1.);rf=textureLod(uRefl,q.xy/q.w+wN.xz*vec2(.32,.32)*clamp(3./q.w,.15,1.),.4).rgb;}
 float mu=.12;outgoingLight=min(reflectedLight.directSpecular,vec3(24.))+rf*F+vec3(.020,.045,.042)*Lc*mu*2.;diffuseColor.a=clamp(F+mu*(1.-F),0.,1.);
#include <opaque_fragment>`)};
  const g=new THREE.PlaneGeometry(rect.x1-rect.x0,rect.z1-rect.z0);g.rotateX(-Math.PI/2);const M=new THREE.Mesh(g,m);M.position.set((rect.x0+rect.x1)/2,y,(rect.z0+rect.z1)/2);M.receiveShadow=true;M.renderOrder=2;return M}
}
