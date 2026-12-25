// Surfaces: real scanned textures, plus one shared lighting patch that adds the building's own light, damp, dirt, wetness,
// caustics, soft shadows, light through thin things and rim light to every material.
let FXQ=1;   // 0 low, 1 medium, 2 high (set by Pipeline.size)
const LU={uLM:{value:null},uLX:{value:null},uNoise:{value:null},uRefl:{value:null},uReflM:{value:new THREE.Matrix4()},uReflP:{value:new THREE.Vector2(-99,0)},   // plane height, strength
 uTube:{value:0},uLamp:{value:1},uMoon:{value:1},uAmb:{value:new THREE.Color(.030,.040,.050)},uRim:{value:.4},uDark:{value:0},uTime:{value:0},uPipe:{value:0},
 uNear:{value:new THREE.Vector4(0,-9,0,0)},uSpark:{value:new THREE.Vector4(0,-9,0,0)},uBn:{value:new THREE.Vector4(0,-9,0,0)},uSN:{value:new THREE.Vector2(.1,.03)},
 uNL:{value:3},uNB:{value:6},uNT:{value:14},   // loop lengths, see FX_SHADOW
 uTank:{value:new THREE.Vector4(-99,-99,-98,-98)},uTankT:{value:0},
 uLp:{value:[0,1,2,3,4,5].map(()=>new THREE.Vector4(0,-99,0,1))},uLc:{value:[0,1,2,3,4,5].map(()=>new THREE.Vector3)},uLr:{value:[0,1,2,3,4,5].map(()=>new THREE.Vector4(-99,-99,99,99))}};

// ---- noise picture: R big soft clouds, G other clouds, B fine grain, A bright water lines for caustics. Made in code, tiles.
function fxNoise(N=512){const d=new Uint8Array(N*N*4),r=rng(77),lat=(n,s)=>{const q=rng(s),a=new Float32Array(n*n);for(let i=0;i<n*n;i++)a[i]=q();return a};
 const oct=(f,o,s)=>{const out=new Float32Array(N*N);let amp=1,tot=0;for(let k=0;k<o;k++){const n=f<<k,a=lat(n,s+k*13);tot+=amp;for(let y=0;y<N;y++){const v=y/N*n,j=v|0,b=v-j,bb=b*b*(3-2*b),j1=(j+1)%n;for(let x=0;x<N;x++){const u=x/N*n,i=u|0,c=u-i,cc=c*c*(3-2*c),i1=(i+1)%n;out[y*N+x]+=amp*((a[j*n+i]*(1-cc)+a[j*n+i1]*cc)*(1-bb)+(a[j1*n+i]*(1-cc)+a[j1*n+i1]*cc)*bb)}}amp*=.55}
  let lo=9,hi=-9;for(const v of out){if(v<lo)lo=v;if(v>hi)hi=v}for(let i=0;i<out.length;i++)out[i]=(out[i]-lo)/(hi-lo);return out};
 const A=oct(4,6,1),B=oct(5,6,51),C=oct(24,4,91),n=9,P=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)P.push([(i+.1+.8*r())/n,(j+.1+.8*r())/n]);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N+(A[y*N+x]-.5)*.05,v=y/N+(B[y*N+x]-.5)*.05,ci=Math.floor(u*n),cj=Math.floor(v*n);let f1=9,f2=9;for(let j=cj-1;j<=cj+1;j++)for(let i=ci-1;i<=ci+1;i++){const p=P[((j%n+n)%n)*n+(i%n+n)%n],dx=p[0]+Math.floor(i/n)-u,dy=p[1]+Math.floor(j/n)-v,q=dx*dx+dy*dy;if(q<f1){f2=f1;f1=q}else if(q<f2)f2=q}
  const e=(Math.sqrt(f2)-Math.sqrt(f1))*n,o=(y*N+x)*4;d[o]=A[y*N+x]*255;d[o+1]=B[y*N+x]*255;d[o+2]=C[y*N+x]*255;d[o+3]=255*Math.pow(Math.max(0,1-e*1.15),2.2)}
 const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}

// ---- the shared shader pieces
const FX_HEAD=`
varying vec3 vWP,vWN;uniform sampler2D uLM,uLX,uNoise,uRefl;uniform mat4 uReflM;uniform vec2 uReflP,uSN;uniform float uTube,uLamp,uMoon,uRim,uDark,uTime,uPipe,uTankT;uniform vec3 uAmb;uniform vec4 uSpark,uNear,uBn,uTank,uFx,uSss;uniform float uThin,uMask;
uniform vec4 uLp[6],uLr[6];uniform vec3 uLc[6];
float fxCau=1.,fxDif=1.,fxSpc=1.;
vec4 fxLM(vec2 p,float up1){vec2 q=vec2(p.x/WW,clamp(p.y,.15,DD-.15)/(DD*2.));return textureLod(uLM,vec2(q.x,q.y+(up1>.5?.5:0.)),0.);}
vec4 fxLX(vec2 p,float up1){vec2 q=vec2(p.x/WW,clamp(p.y,.15,DD-.15)/(DD*2.));return textureLod(uLX,vec2(q.x,q.y+(up1>.5?.5:0.)),0.);}
float fxLum(vec3 c){return dot(c,vec3(.25,.6,.15));}
// two moving sheets of bright lines; where both are bright the water has focused the light
float fxCaustic(vec2 p,float t){p+=.07*vec2(sin(p.y*3.+t*.9),cos(p.x*3.3-t*.8));float a=texture2D(uNoise,p*.16+vec2(.013,.021)*t).a,b=texture2D(uNoise,p*.21-vec2(.019,.011)*t+.37).a;return pow(min(a,b),1.15)*3.4+.55*min(1.,a*b*2.);}
// rings from rain drops: returns slope
vec2 fxRings(vec2 p,float t){vec2 s=vec2(0.);for(int k=0;k<2;k++){float f=k==0?3.6:5.3;vec2 g=p*f+float(k)*7.7,c=floor(g);float h=fract(sin(dot(c,vec2(12.98,78.23))+float(k)*3.1)*43758.5),tt=t*(1.1+h*.5)+h*9.,ph=fract(tt),h2=fract(h*91.7+floor(tt)*.37);
 vec2 d=fract(g)-vec2(.3+.4*h2,.3+.4*fract(h2*57.3));float r=length(d),w=(r-ph*.42)*34.;s+=d/(r+.001)*sin(w)*exp(-w*w*.09)*(1.-ph)*(1.-ph);}return s;}
`,
// Compile time matters here: every surface shader is built on first load, one after another in Firefox. The graphics compiler unrolls
// loops whose length it knows and copies the code out again and again, so lengths come in as uniforms (uNL lights, uNB and uNT samples)
// and both torches and the moon go through one copy of the shadow code (FX_LIGHTS).
FX_SHADOW=`
#ifdef USE_SHADOWMAP
uniform int uNL,uNB,uNT;const mat2 fxGA=mat2(-.7373667,.6754927,-.6754927,-.7373667);
#define getShadow fxOldShadow
#include <shadowmap_pars_fragment>
#undef getShadow
float fxD(int m,vec2 u){vec4 t;if(m==0)t=textureLod(spotShadowMap[0],u,0.);else if(m==1)t=textureLod(spotShadowMap[1],u,0.);else t=textureLod(directionalShadowMap[0],u,0.);return unpackRGBAToDepth(t);}
float fxShadow(int m,vec2 sz,float inten,float bias,float radius,vec4 c){bool par=c.w==1.;c.xyz/=c.w;c.z+=bias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;vec2 px=1./sz;
#if FXQ==0
 vec2 f=fract(c.xy*sz-.5),u=(floor(c.xy*sz-.5)+.5)*px;vec4 s=step(vec4(c.z),vec4(fxD(m,u),fxD(m,u+vec2(px.x,0.)),fxD(m,u+vec2(0.,px.y)),fxD(m,u+px)));return mix(1.,mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y),inten);
#else
 if(uPipe<.5){vec2 f=fract(c.xy*sz-.5),u=(floor(c.xy*sz-.5)+.5)*px;vec4 s=step(vec4(c.z),vec4(fxD(m,u),fxD(m,u+vec2(px.x,0.)),fxD(m,u+vec2(0.,px.y)),fxD(m,u+px)));return mix(1.,mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y),inten);}
 vec3 h3=fract(vec3(floor(gl_FragCoord.xy).xyx)*.1031);h3+=dot(h3,h3.yzx+33.33);float a=6.2832*fract((h3.x+h3.y)*h3.z);mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
 float bz=0.,bn=0.,sr=par?11.:7.;vec2 v=R[0];for(int i=0;i<uNB;i++){float d=fxD(m,c.xy+v*sqrt((float(i)+.5)/6.)*sr*px);v=fxGA*v;if(d<c.z){bz+=d;bn+=1.;}}
 if(bn<.5)return 1.;if(bn>5.5&&FXTAP<20)return 1.-inten;bz/=bn;float pen=par?(c.z-bz)*170.*radius:((1.-bz)/(max(1.-c.z,1e-5))-1.)*16.*radius;pen=clamp(pen,1.1,sr);
 float s=0.;v=R*vec2(.7648422,.6442177);for(int i=0;i<uNT;i++){s+=step(c.z,fxD(m,c.xy+v*sqrt((float(i)+.5)/float(FXTAP))*pen*px));v=fxGA*v;}
 return mix(1.,s/float(FXTAP),inten);
#endif
}
#endif
`,FX_RE=`
void RE_Direct_FX(const in IncidentLight dl0,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial material,inout ReflectedLight rl){IncidentLight dl=dl0;dl.color*=fxCau/(1.+fxLum(dl.color)*.24);
 vec3 d0=rl.directDiffuse,s0=rl.directSpecular;RE_Direct_Physical(dl,gp,gn,gv,gc,material,rl);rl.directDiffuse=d0+(rl.directDiffuse-d0)*fxDif;rl.directSpecular=s0+(rl.directSpecular-s0)*fxSpc;
#ifdef FX_SSS
 float nl=dot(gn,dl.direction),wr=max(0.,(nl+.45)/1.45);wr=wr*wr-max(0.,nl)*.5;
 float fw=pow(clamp(dot(gv,-normalize(dl.direction+gn*.25)),0.,1.),4.);
 vec3 body=mix(vec3(.35),material.diffuseColor,.75);
 rl.directDiffuse+=dl.color*uSss.rgb*uSss.a*(body*max(0.,wr)*.26*(1.-uThin)+body*(max(0.,-nl)*.3*mix(.12,.8,uThin)+fw*mix(.10,.42,uThin)));
#endif
}
#undef RE_Direct
#define RE_Direct RE_Direct_FX
`,FX_SURF=`
vec3 fxN=normalize(vWN);
#ifdef DOUBLE_SIDED
fxN*=faceDirection;
#endif
float fxUp1=step(3.1,vWP.y),fxY=vWP.y-fxUp1*FHH;bool fxOut=vWP.x<-.3||vWP.x>WW+.3||vWP.z<-.3||vWP.z>DD+.3;
vec4 fxE=fxOut||uFx.w<.5?vec4(fxOut&&uFx.w>.5?.6:0.,0.,.2,0.):fxLX(vWP.xz+fxN.xz*.25,fxUp1);
float fxPud=0.,fxWet=0.;bool fxTank=uFx.w>.5&&vWP.y<.0&&vWP.x>uTank.x-.06&&vWP.x<uTank.z+.06&&vWP.z>uTank.y-.06&&vWP.z<uTank.w+.06;
if(uFx.x>0.){bool flat_=abs(fxN.y)>.6;vec2 nq=flat_?vWP.xz:abs(fxN.x)>abs(fxN.z)?vec2(vWP.z+3.7*sign(fxN.x)+vWP.x*.31,vWP.y):vec2(vWP.x+1.9*sign(fxN.z)+vWP.z*.31,vWP.y);
 vec4 n1=texture2D(uNoise,nq*.105),n2=texture2D(uNoise,nq*.47+.31);float cl=n1.r*.65+n2.g*.35,g2=n1.g*.7+n2.r*.3;
 float stain=smoothstep(.5,.78,cl+fxE.b*.34);
 float wall=1.-abs(fxN.y);
#if FXQ>0
 float run=texture2D(uNoise,vec2(nq.x*.55,nq.y*.035+.2)).b;stain=max(stain,wall*smoothstep(.56,.86,run*.75+cl*.4)*smoothstep(.3,2.8,fxY)*.75);
#endif
 float low=wall*exp(-max(0.,fxY)*4.2)*(.55+.9*n2.b),cor=fxE.g*step(.6,fxN.y)*(.35+.9*n2.g);
 float dirt=clamp(max(low,cor),0.,1.);
 vec3 c=diffuseColor.rgb;c*=1.+(n1.g-.5)*.34*uFx.x;c=mix(c,c*vec3(.46,.44,.36),stain*.72*uFx.x);c=mix(c,vec3(.036,.030,.022)+c*.28,dirt*.7*uFx.x);
 c=mix(c,c*vec3(.55,.66,.40),uFx.x*smoothstep(.56,.8,g2+fxE.b*.25)*smoothstep(1.4,0.,fxY)*.6);
 diffuseColor.rgb=c;roughnessFactor=clamp(roughnessFactor*(1.+(n2.r-.5)*.5*uFx.x)+dirt*.15-stain*.12,.05,1.);
 // water: films on what the rain reaches, puddles where the floor dips
 float por=1.-metalnessFactor;fxWet=clamp(uFx.y*(fxE.r*(.55+.6*n2.g)+stain*.45*fxE.b+(uFx.y>1.05?(uFx.y-1.):0.)),0.,1.);
 if(fxN.y>.92&&uFx.y>0.){float lv=g2*.8+n2.b*.2+fxE.r*.10+fxE.b*.17-.02+(uFx.y-1.)*.12;fxPud=smoothstep(.60,.645,lv)*min(1.,uFx.y);fxWet=max(fxWet,smoothstep(.52,.62,lv)*min(1.,uFx.y));}
 diffuseColor.rgb*=mix(1.,.56,fxWet*por);diffuseColor.rgb*=mix(1.,.72,fxPud);roughnessFactor=mix(roughnessFactor,max(.2,roughnessFactor*.4),fxWet);roughnessFactor=mix(roughnessFactor,.045,fxPud);
 if(fxPud>0.){vec3 gn=normalize(vNormal)
#ifdef DOUBLE_SIDED
 *faceDirection
#endif
 ;
#if FXQ>0
 if(fxE.r>.3){vec2 s=fxRings(vWP.xz,uTime)*.20*fxE.r;gn=normalize(gn+(viewMatrix*vec4(s.x,0.,s.y,0.)).xyz);}
#endif
 normal=normalize(mix(normal,gn,fxPud));}
 normal=normalize(mix(normal,normalize(vNormal)*(gl_FrontFacing?1.:-1.),fxWet*.68*(1.-fxPud)));
}else if(uFx.y>0.){fxWet=clamp(uFx.y*fxE.r,0.,1.);diffuseColor.rgb*=mix(1.,.62,fxWet*(1.-metalnessFactor));
#ifdef PPL
roughnessFactor=mix(roughnessFactor,max(uHole<-.5?.34:.40,roughnessFactor*.74),fxWet);
#else
roughnessFactor=mix(roughnessFactor,max(.16,roughnessFactor*.45),fxWet);
#endif
}
if(fxOut&&uFx.w>.5&&vWP.y>3.2&&abs(fxN.y)<.5)fxCau=.42;
if(uFx.w>.5&&vWP.y<1.1&&!fxOut){vec2 e=max(max(uTank.xy-vWP.xz,vWP.xz-uTank.zw),0.);if(fxTank)fxCau=.25+4.*fxCaustic(vWP.xz+vWP.y*vec2(.35,.5),uTime);}
`,FX_LIGHT=`
{vec3 V=normalize(cameraPosition-vWP),N=inverseTransformDirection(normal,viewMatrix);float up=fxN.y;
 vec4 l=vec4(.55,.0,.55,1.);vec3 dir=vec3(0.,1.,0.);vec3 w=vec3(uTube,uLamp*(1.-uDark),uMoon*.58*(1.-uDark));
 if(uFx.w>.5){vec2 q=vWP.xz+fxN.xz*.36;if(fxOut)l=vec4(0.,0.,.4,1.);else{l=fxLM(q,fxUp1);
#if FXQ>0
  vec4 lx=fxLM(q+vec2(.45,0.),fxUp1)-l,lz=fxLM(q+vec2(0.,.45),fxUp1)-l;float L0=dot(l.rgb,w)+.002;vec2 g=vec2(dot(lx.rgb,w),dot(lz.rgb,w))/L0*2.6;dir=normalize(vec3(g.x,.55,g.y));
#endif
 }}
 float ao=mix(l.a,1.,smoothstep(0.,1.1,fxY));
#ifdef USE_ROUGHNESSMAP
 ao*=mix(1.,texelRoughness.r,.85);
#endif
 float k0=.5+.5*dot(fxN,dir),k1=.5+.5*dot(N,dir),nk=clamp(mix(1.,(k1+.12)/(k0+.12),.9),.15,2.2)*mix(.55,1.18,k0);
 vec3 T=vec3(.90,1.,.88)*l.r*w.x*(up>0.?1.:mix(1.,.62,-up)),P=vec3(1.,.47,.15)*l.g*w.y*(up>0.?mix(1.,.6,up):mix(1.,.8,-up)),M=vec3(.43,.60,.80)*l.b*w.z*(up>0.?mix(.66,1.,up):mix(.66,.34,-up));
 vec3 L=(T+P+M)*nk+uAmb*2.6*(.7+.3*N.y)*(1.-uDark),Ls=T+P+M+uAmb;vec3 S=vec3(0.);
 vec3 sd=uSpark.xyz-vWP;float d2=dot(sd,sd);L+=vec3(.6,.8,1.)*uSpark.w*max(0.,dot(normalize(sd),N)*.7+.3)/(1.+d2*1.4);
 vec3 nd=uNear.xyz-vWP;float n2=length(nd);L+=vec3(1.,.72,.42)*uNear.w*max(0.,dot(nd/n2,N)*.6+.4)*pow(max(0.,1.-n2/2.6),2.);
 vec3 bd=uBn.xyz-vWP;float b2=dot(bd,bd);L+=vec3(1.,.8,.56)*uBn.w*max(0.,dot(bd,N)/sqrt(b2+.01)*.6+.4)/(1.+b2*1.6)*smoothstep(25.,4.,b2);
 float rr=max(.2,material.roughness),a2=rr*rr*rr*rr;
 for(int i=0;i<FXLAMP;i++){vec3 p=uLp[i].xyz-vWP;float d=length(p),r=uLp[i].w;if(d<r){vec4 b=uLr[i];p/=d;float f=pow(1.-d/r,2.)/(d*d+.12)*smoothstep(.12,-.05,max(max(b.x-vWP.x,vWP.x-b.z),max(b.y-vWP.z,vWP.z-b.w)))*step(abs(uLp[i].y-vWP.y),2.9);
  L+=uLc[i]*f*max(0.,dot(N,p)*.8+.2);vec3 h=normalize(p+V);float nh=max(0.,dot(N,h)),q=nh*nh*(a2-1.)+1.;S+=uLc[i]*f*max(0.,dot(N,p))*a2/(q*q)*.25;}}
 // light bounced off the tank's water on to walls and pillars round it
 if(uFx.w>.5&&!fxOut){if(fxTank){L*=(.3+1.6*fxCau)*2.6;}
  else{vec2 e=max(max(uTank.xy-vWP.xz,vWP.xz-uTank.zw),0.);float de=length(e);if(de<4.2&&vWP.y<3.3){vec2 cc=vec2((uTank.x+uTank.z)*.5,(uTank.y+uTank.w)*.5)-vWP.xz;float fc=max(0.,dot(normalize(vec3(cc.x,-.8-vWP.y*.6,cc.y)),fxN)*.8+.2);
   vec2 cp=abs(fxN.y)>.6?vWP.xz*.8:vec2(abs(fxN.x)>abs(fxN.z)?vWP.z:vWP.x,vWP.y*1.35);float cv=fxCaustic(cp*1.15,uTime*1.25);L+=cv*fc*pow(1.-de/4.2,1.5)*(1.-.85*uThin)*(fxN.y>.7?.35:1.)*(vec3(.45,.66,.92)*w.z*1.2+vec3(1.,.86,.62)*uTankT*1.6);}}}
 // broad highlight from where the baked light comes from
#if FXQ>0
 vec3 H=normalize(dir+V);float nh=max(0.,dot(N,H)),q=nh*nh*(a2-1.)+1.;S+=Ls*min(6.,a2/(q*q))*.20*max(0.,dot(N,dir));
#endif
 float nv=clamp(dot(N,V),0.,1.);vec3 F=material.specularColor+(max(vec3(1.-material.roughness),material.specularColor)-material.specularColor)*pow(1.-nv,5.);
 vec3 ind=material.diffuseColor*L*ao;
#ifdef FX_SSS
 // thin things glow a little with the light that is behind them
 vec3 LB=uFx.w>.5&&!fxOut?(vec3(.9,1.,.88)*w.x*fxLM(vWP.xz-fxN.xz*.5,fxUp1).r+vec3(1.,.47,.15)*w.y*fxLM(vWP.xz-fxN.xz*.5,fxUp1).g+vec3(.3,.5,1.)*w.z*fxLM(vWP.xz-fxN.xz*.5,fxUp1).b):vec3(0.);
 ind+=mix(vec3(.3),material.diffuseColor,.75)*uSss.rgb*uSss.a*LB*.55*uThin;
#endif
 vec3 env=reflectedLight.indirectSpecular*Ls*2.4*ao*(1.-.62*fxPud*(1.-fxE.r));   // a puddle indoors mirrors a dark room, not the sky
#if FXQ>0
 // the mirrored picture of the scene: sharp in puddles, blurred on wet floor
 if(uReflP.y>0.&&fxN.y>.9&&abs(vWP.y-uReflP.x)<.07&&!fxTank){float k=max(fxPud,smoothstep(.62,.16,roughnessFactor)*.9)*(uReflP.x<1.?smoothstep(3.,1.2,length(max(max(vec2(${COURT.x0.toFixed(1)},${COURT.z0.toFixed(1)})-vWP.xz,vWP.xz-vec2(${COURT.x1.toFixed(1)},${COURT.z1.toFixed(1)})),0.))):smoothstep(.35,1.,fxE.r));if(k>.02){vec4 rp=uReflM*vec4(vWP.x,uReflP.x,vWP.z,1.);vec2 ru=rp.xy/rp.w+(N.xz-fxN.xz)*vec2(.09,.09);
  vec3 rc=textureLod(uRefl,ru,clamp((roughnessFactor-.045)*13.,0.,6.)).rgb;float fr=mix(.12,1.,pow(1.-nv,3.4))*mix(.75,1.,fxPud);env=mix(env,rc*fr*uReflP.y,k);ind*=1.-fr*k*.6;}}
#endif
 vec3 sp=S*F*ao+env;
 float rim=pow(1.-nv,3.2);vec3 rl=(vec3(.42,.66,1.)*(.10+l.b*1.1)*w.z+vec3(.8,1.,.9)*l.r*w.x*.5+vec3(1.,.55,.2)*l.g*w.y*.8);
 ind+=rl*rim*uFx.z*uRim*1.5*(.35+.65*smoothstep(-.6,.9,N.y+.35*dot(N.xz,vec2(-.3,-.4))))*2.1*(.35+diffuseColor.rgb*1.6);
 reflectedLight.indirectDiffuse=ind;reflectedLight.indirectSpecular=sp;}
`,FX_END=`
 if(fxTank){float dp=max(0.,.012-vWP.y);vec3 vv=normalize(cameraPosition-vWP);float pth=dp*(1.+1./max(.35,vv.y));vec3 ab=exp(-vec3(.45,.18,.22)*pth);outgoingLight=outgoingLight*ab+vec3(.012,.030,.030)*(1.-ab)*fxLum(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)*4.;}
 outgoingLight=min(outgoingLight,vec3(28.));
`;
// two torches and the moon: their light first, then one shared loop for shadow and shading. near: extra shadow offset for thin things
const fxLights=(near,sun)=>{const c=THREE.ShaderChunk.lights_fragment_begin,a=c.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'),b=c.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
 const spot=i=>`getSpotLightInfo(spotLights[${i}],geometryPosition,directLight);fxQ=vSpotLightCoord[${i}].xyz/vSpotLightCoord[${i}].w;if(all(lessThan(abs(fxQ*2.-1.),vec3(1.))))directLight.color*=texture2D(spotLightMap[${i}],fxQ.xy).rgb;fxLC[${i}]=directLight.color;fxLD[${i}]=directLight.direction;\n`,
  sh=(L,i,co,x)=>`{q=${co}[${i}];z=${L}[${i}].shadowMapSize;p=vec3(${L}[${i}].shadowIntensity,${L}[${i}].shadowBias${x},${L}[${i}].shadowRadius);}`,nr=near?'-uSN.x*uSN.y/(q.w*q.w)':'';
 return c.slice(0,a)+`vec3 fxLC[3],fxLD[3],fxQ;
${spot(0)}${spot(1)}getDirectionalLightInfo(directionalLights[0],directLight);fxLC[2]=directLight.color;fxLD[2]=directLight.direction;directLight.visible=true;
for(int k=0;k<uNL;k++){directLight.color=fxLC[k];directLight.direction=fxLD[k];float lum=dot(directLight.color,vec3(1.));if(lum<=1e-7)continue;
 if(receiveShadow&&lum>1e-5){vec4 q;vec2 z;vec3 p;if(k==0)${sh('spotLightShadows',0,'vSpotLightCoord',nr)}else if(k==1)${sh('spotLightShadows',1,'vSpotLightCoord',nr)}else${sh('directionalLightShadows',0,'vDirectionalShadowCoord',near?'-uSN.y*.03':'')}
  directLight.color*=fxShadow(k,z,p.x,p.y,p.z,q);}
 ${sun?'if(k==2){fxDif=4.6;fxSpc=.32;}':''}RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
`+c.slice(b)};
const _lit=new Set;let _fxKeys=0;
// Adds all of that to a standard material. opts: noise 0..1 dirt and damp, wet 0..2 how much rain and puddles show, rim 0..2,
// sss {color,strength,thin 0..1} light through it, world:false for things that aren't in the building, mask: tint only the painted parts
function patchLit(m,o={}){if(!m||m.userData&&m.userData.fx)return m;if(!m.isMeshStandardMaterial){if(m.isMeshLambertMaterial||m.isMeshPhongMaterial){const n=new THREE.MeshStandardMaterial({color:m.color,map:m.map,normalMap:m.normalMap||null,side:m.side,vertexColors:m.vertexColors,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,emissive:m.emissive,emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,roughness:.85});return patchLit(n,o)}return m}
 const s=o.sss,sc=s?new THREE.Color(s.color===undefined?0xffffff:s.color):null,u={uFx:{value:new THREE.Vector4(o.noise===undefined?0:o.noise,o.wet===undefined?.6:o.wet,o.rim===undefined?.35:o.rim,o.world===false?0:1)},uSss:{value:s?new THREE.Vector4(sc.r,sc.g,sc.b,s.strength===undefined?1:s.strength):new THREE.Vector4},uThin:{value:s?(s.thin===undefined?(s.strength||1):s.thin):0},uMask:{value:o.mask?1:0}};
 m.userData.fx=u;m.dithering=false;if(s&&m.side===THREE.FrontSide&&m.shadowSide===null)m.shadowSide=THREE.FrontSide;
 if(!m.defaultAttributeValues)m.defaultAttributeValues={color:[1,1,1],uv:[0,0]};
 const tag=s?'s':'';m.customProgramCacheKey=()=>'fx'+FXQ+tag;
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,LU,u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP,vWN;').replace('#include <project_vertex>',`#include <project_vertex>
{vec4 q=vec4(transformed,1.);
#ifdef USE_BATCHING
q=batchingMatrix*q;
#endif
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vWP=(modelMatrix*q).xyz;vWN=inverseTransformDirection(transformedNormal,viewMatrix);}`);
  let f=sh.fragmentShader;const D_=`#define FXQ ${FXQ}\n#define FXTAP ${FXQ>1?20:14}\n#define FXLAMP ${FXQ?6:3}\n#define WW ${W}.\n#define DD ${D}.\n#define FHH ${FH}\n${s?'#define FX_SSS\n':''}`;
  f=D_+f;f=f.replace('#include <common>','#include <common>'+FX_HEAD).replace('#include <shadowmap_pars_fragment>',FX_SHADOW).replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>'+FX_RE);
  // uMask 1: the vertex colour only paints where the picture's alpha says so. A number, not another shader
  f=f.replace('#include <color_fragment>',`
#if defined(USE_MAP)&&(defined(USE_COLOR)||defined(USE_INSTANCING_COLOR))&&!defined(USE_COLOR_ALPHA)
if(uMask>.5){float pa=max(sampledDiffuseColor.a,.94*smoothstep(.44,.58,texture2D(uNoise,vMapUv*.17+.4).g));diffuseColor.rgb*=mix(vec3(.50,.47,.42),vColor.rgb,pa);diffuseColor.a=opacity;}else diffuseColor.rgb*=vColor.rgb;
#else
#include <color_fragment>
#endif
`);
  f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>'+FX_SURF);
  f=f.replace('#include <lights_fragment_begin>',fxLights(s,true)).replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+FX_LIGHT).replace('#include <opaque_fragment>',FX_END+'#include <opaque_fragment>');
  // opaque things tell the picture stage how much of their light is soft light, so contact shading only darkens that part
  f=f.replace('#include <dithering_fragment>',`#include <dithering_fragment>
#ifdef OPAQUE
if(uPipe>.5)gl_FragColor.a=clamp(fxLum(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular*.5)/(fxLum(outgoingLight)+1e-5),.12,1.);
#endif`);
  sh.fragmentShader=f};
 _lit.add(new WeakRef(m));m.needsUpdate=true;return m}

// ---- light baking: tubes, puja lamp and moon are worked out once on a floor plan and then turned up and down
const _WIN=[[3,0,0,1.3],[9.7,0,0,1.2],[25.1,0,0,1.3],[0,10.2,1,1.3],[0,13.2,1,1.3],[30,11,3,1.1],[30,8.8,3,1.1],[7.2,22,2,4],[17.4,22,2,1.3],[30,19.25,3,1.1]];
function bakeLight(){const N=200,M=147,d=new Uint16Array(N*M*8),x=new Uint8Array(N*M*8),h=THREE.DataUtils.toHalfFloat;const win=typeof WINDOWS==='undefined'?_WIN:WINDOWS;
 for(let l=0;l<2;l++)bakeFloor(l,N,M,win,(c,r,g,b,a,e,w,q)=>{const o=(l*N*M+c)*4;d[o]=h(r);d[o+1]=h(g);d[o+2]=h(b);d[o+3]=h(a);x[o]=e*255;x[o+1]=w*255;x[o+2]=q*255;x[o+3]=255});
 const mk=(a,t)=>{const T=new THREE.DataTexture(a,N,M*2,THREE.RGBAFormat,t);T.minFilter=T.magFilter=THREE.LinearFilter;T.needsUpdate=true;return T};LU.uLX.value=mk(x,THREE.UnsignedByteType);LU.uLM.value=mk(d,THREE.HalfFloatType);
 return LU.uLM.value}
function bakeFloor(l,N,M,WN,put){const Y=l*FH,R=new Float32Array(N*M),G=new Float32Array(N*M),B=new Float32Array(N*M),A=new Float32Array(N*M),EX=new Float32Array(N*M),DT=new Float32Array(N*M),DP=new Float32Array(N*M),here=SOLID.filter(s=>s.h>Y+.1&&(s.y0||0)<Y+2.5&&!s.rail),blk=here.filter(s=>s.h>=Y+1.5),WB=WBOX.filter(s=>(s.y0||0)===Y),inn=new Uint8Array(N*M),y1=Y+1.5,y2=Y+1.4,rooms=l?ROOMS2:ROOMS,lr=rng(31+l),leak=[];
 for(let i=0;i<13;i++)leak.push([lr()*W,lr()*D,.7+lr()*1.5]);
 const pts=[];for(const r of rooms)for(const[x,z,v]of r.tube)for(const o of[-.45,0,.45])pts.push([x+(v?0:o),z+(v?o:0)]);
 const sky=[],win=[];if(!l){for(let z=COURT.z0+.8;z<COURT.z1;z+=1.8)for(let x=COURT.x0+.9;x<COURT.x1;x+=1.9)sky.push([x,z])}else for(const q of[[3.4,19.7],[9,7.7],[11.4,7.7],[16.6,7.7],[19.4,7.7],[24.6,7.7],[14,7.7],[22,7.7],[8.7,8.4],[8.7,11.2],[8.7,14.9],[8.7,17.6],[4,19.7],[26.7,3.5],[12,18.4],[9.4,19.75]])sky.push(q);
 for(const[x,z,r,w,up]of WN){if((up?1:0)!==l)continue;const n=2;for(let i=0;i<n;i++){const o=((i+.5)/n-.5)*w,f=FACE[r];win.push([x+f[0]*.15+(r%2?0:o),z+f[1]*.15+(r%2?o:0),f,.62])}}
 const RM=ROOMS2.filter(r=>r.n!=='Terrace'),inside=(x,z)=>l&&RM.some(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1);
 const lamp=ROOMS.find(r=>/puja/i.test(r.n)),lx=18;
 // each light only has to look at the walls near it
 const near=(L,R0,S)=>L.forEach(p=>p.S=S.filter(s=>boxDist(s,p[0],p[1])<R0));near(pts,l?10.5:8.5,blk);near(sky,9,WB);near(win,7,WB);const gb=blk.filter(s=>boxDist(s,lx,.95)<11);
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){const c=j*N+i,x=(i+.5)/N*W,z=(j+.5)/M*D;
  if(l)EX[c]=inside(x,z)?0:1;else EX[c]=smooth(.75,-.15,boxDist(COURT,x,z));
  let dw=9;for(const s of WB)dw=Math.min(dw,boxDist(s,x,z));DT[c]=smooth(.55,.02,dw);for(const[a,b,q]of leak)DP[c]=Math.max(DP[c],smooth(q,q*.25,hyp(a-x,b-z)));
  if(WB.some(s=>x>s.x0&&x<s.x1&&z>s.z0&&z<s.z1)){inn[c]=1;continue}
  for(const P of pts){const a=P[0],b=P[1],q=Math.sqrt((a-x)*(a-x)+(b-z)*(b-z));if(q<(l?10.5:8.5)&&sees(a,b,y1,x,z,y2,P.S))R[c]+=(l?.62:.52)/(1+q*q*(l?.17:.34))*smooth(l?10.5:8.5,5,q)}
  if(lamp){const q=hyp(lx-x,.95-z);if(q<11&&sees(lx,.95,1.5,x,z,1.4,gb))G[c]=1.15/(1+q*q*.3)*smooth(11,5,q)}
  if(l&&!inside(x,z))B[c]=.8;else for(const P of sky){const a=P[0],b=P[1],q=Math.sqrt((a-x)*(a-x)+(b-z)*(b-z));if(q<9&&(q<.1||sees(a,b,y1,x,z,y2,P.S)))B[c]+=(l?.4:.055)/(1+q*q*(l?.5:.24))*smooth(9,4,q)}if(!l&&inCourt(x,z))B[c]+=.3;
  for(const P of win){const a=P[0],b=P[1],f=P[2],p=P[3],q=Math.sqrt((a-x)*(a-x)+(b-z)*(b-z));if(q<7&&sees(a,b,y1,x,z,y2,P.S))B[c]+=p*.62*(.35+.65*Math.max(0,((x-a)*f[0]+(z-b)*f[1])/(q+.01)))/(1+q*q*.5)*smooth(7,3,q)}
  let q=9;for(const s of here)q=Math.min(q,boxDist(s,x,z));A[c]=.42+.58*smooth(-.05,.6,q)}
 for(const r of l?RM:ROOMS){let s=[0,0,0],n=0;const cells=[];for(let j=Math.floor(r.z0/D*M);j<r.z1/D*M;j++)for(let i=Math.floor(r.x0/W*N);i<r.x1/W*N;i++){const c=j*N+i;if(inn[c]||c>=N*M)continue;cells.push(c);s[0]+=R[c];s[1]+=G[c];s[2]+=B[c];n++}for(const c of cells){R[c]=R[c]*.72+s[0]/n*.38;G[c]+=s[1]/n*.2;B[c]+=s[2]/n*.42+(l?.03:.055)}}
 for(let p=0;p<3;p++)for(let j=1;j<M-1;j++)for(let i=1;i<N-1;i++){const c=j*N+i;if(inn[c]!==1)continue;let n=0,r=0,g=0,b=0,a=0;for(const k of[-1,1,-N,N])if(inn[c+k]!==1){n++;r+=R[c+k];g+=G[c+k];b+=B[c+k];a+=A[c+k]}if(n){R[c]=r/n;G[c]=g/n;B[c]=b/n;A[c]=a/n;inn[c]=2}}
 for(let c=0;c<N*M;c++)put(c,Math.min(R[c],1.6),G[c],Math.min(B[c],1.5),A[c]||.6,EX[c],DT[c],DP[c])}

// ---- the list of surfaces. t: texture set, m: metres one picture covers, tint: vertex colour is the paint colour (others: use near-white)
const SURF={
 plasterDamp:{t:'damp',m:2.6,r:1,noise:.8,wet:1},plasterPeel:{t:'peel',m:2.2,r:1,noise:.8,wet:1,mask:1},paintWall:{t:'paint',m:2.4,r:1,noise:1,wet:1},dado:{t:'dado',m:2.2,r:.8,noise:.9,wet:1,mask:1},ceiling:{t:'ceil',m:3,r:1,noise:.9,wet:.3},
 floorMosaic:{t:'mosaic',m:1.7,r:.85,noise:.9,wet:1},floorCheck:{t:'check',m:1.8,r:.85,noise:.9,wet:1},floorRed:{t:'red',m:2,r:.85,noise:.9,wet:1},concrete:{t:'conc',m:2.4,r:1,noise:.9,wet:1},concreteWet:{t:'conc',m:2.4,r:.9,noise:1,wet:1.45},terrace:{t:'terr',m:3,r:1,noise:1,wet:1.15},brick:{t:'brick',m:1.8,r:1,noise:.8,wet:1},stone:{t:'stone',m:1.6,r:.95,noise:.8,wet:1.1},
 woodOld:{t:'plank',m:1.5,r:1,noise:.6,wet:.4},woodDark:{t:'wood',m:1.3,r:.85,noise:.5,wet:.35},rustMetal:{t:'rust',m:1.1,r:.95,noise:.4,wet:.8,rim:.4},paintedMetal:{t:'pmetal',m:1.2,r:.95,noise:.5,wet:.8,mask:1,rim:.4},
 steel:{c:0x9aa0a4,r:.38,me:.95,noise:.6,wet:.7,rim:.4},chrome:{c:0xd8dcde,r:.16,me:1,noise:.3,wet:.5,rim:.4},cloth:{t:'cloth',m:.55,r:1,noise:.35,wet:.8,rim:.5},clothThin:{t:'cloth',m:.55,r:1,noise:.35,wet:.15,rim:.6,double:1,sss:{color:0xfff0dc,strength:1.5,thin:1}},
 leather:{t:'leather',m:.8,r:.8,noise:.3,wet:.7,rim:.5},plastic:{c:0xffffff,r:.48,noise:.55,wet:.7,rim:.4},rubber:{c:0x1b1c1d,r:.72,noise:.4,wet:.8,rim:.5},cable:{c:0x16161a,r:.95,noise:0,wet:0,rim:.02},asphalt:{t:'conc',m:2.4,r:1,noise:.9,wet:.2},glassDirty:{c:0x9fb4b4,r:.16,noise:.5,wet:.6,rim:.5,glass:1},paper:{c:0xe8dfc8,r:.93,noise:.7,wet:.3,sss:{color:0xffe6bc,strength:.8,thin:1}},
 skin:{c:0x9a6246,r:.48,noise:0,wet:.8,rim:1,sss:{color:0xffb494,strength:.6,thin:.2}},enamel:{c:0xf0ede2,r:.2,noise:.6,wet:.6,rim:.3},leaf:{c:0x74776a,r:.72,noise:.2,wet:.25,rim:.05,double:1,sss:{color:0xa9b86a,strength:.7,thin:1}}};
const FXTX={};   // name -> {c,n,a}
const Mats={_c:{},small:0,ready:false,
 async load(cb){LU.uNoise.value=LU.uNoise.value||fxNoise();if(!LU.uRefl.value){LU.uRefl.value=new THREE.DataTexture(new Uint8Array(4),1,1);LU.uRefl.value.needsUpdate=true}
  if(!this._l)this._l=(async()=>{const P=['surf1','surf2','surf3'];let k=0;for(const p of P){try{await loadPack(p)}catch(e){console.warn(e.message)}if(cb)cb(++k/P.length*.4)}
   const K=Object.keys(ASSET).filter(k=>k.startsWith('s_')),t=[];let n=0;for(const k of K){const[,name,ch]=k.split('_');t.push((async()=>{let x=await assetTex(k,{srgb:ch==='c'});if(this.small&&x.image.width>512){const b=x.image,q=this.small>1?.25:.5;x.image=await createImageBitmap(b,{resizeWidth:b.width*q,resizeHeight:b.height*q,resizeQuality:'medium',premultiplyAlpha:'none',colorSpaceConversion:'none'});b.close();x.needsUpdate=true}(FXTX[name]=FXTX[name]||{})[ch]=x;delete ASSET[k];if(cb)cb(.4+.6*++n/K.length)})())}
   await Promise.all(t);this.ready=true;if(cb)cb(1)})();return this._l},
 // opts: color, double, scale (makes the pattern bigger), rough, vc:false (ignore vertex colours), transparent, opacity, noise, wet, rim, sss, key
 get(name,o={}){const k=name+JSON.stringify(o);if(this._c[k])return this._c[k];const s=SURF[name]||(console.warn('No surface called '+name),SURF.concrete),x=s.t&&FXTX[s.t],q=1/(s.m||1)/(o.scale||1);
  const tx=t=>{if(!t)return null;const c=t.clone();c.repeat.set(q,q);c.needsUpdate=false;if(t.image)c.version=t.version;return c};
  const m=new THREE.MeshStandardMaterial({name,color:o.color===undefined?(s.c===undefined?0xffffff:s.c):o.color,roughness:o.rough===undefined?s.r:o.rough,metalness:s.me||0,vertexColors:o.vc!==false,side:o.double||s.double?THREE.DoubleSide:THREE.FrontSide});m.shadowSide=THREE.DoubleSide;   // both faces cast, or moonlight leaks in along every joint
  if(x){m.map=tx(x.c);m.normalMap=tx(x.n);m.roughnessMap=tx(x.a);if(s.me)m.metalnessMap=m.roughnessMap;const b=o.bump===undefined?1:o.bump;m.normalScale.set(b,b)}
  if(s.glass){m.transparent=true;m.opacity=.38;m.depthWrite=false}if(o.transparent)m.transparent=true;if(o.opacity!==undefined)m.opacity=o.opacity;
  const g=(a,b)=>o[a]===undefined?(s[a]===undefined?b:s[a]):o[a];patchLit(m,{noise:g('noise',0),wet:g('wet',.6),rim:g('rim',.12),sss:g('sss'),mask:s.mask&&x,world:o.world});return this._c[k]=m},
 quality(q){if(q===FXQ)return;FXQ=q;LU.uNT.value=q>1?20:14;for(const r of _lit){const m=r.deref();m?m.needsUpdate=true:_lit.delete(r)}}};
