// Voxel City – alle Shader (WebGL2). Gerechnet wird mit linearem, ungeklemmtem Licht (HDR); erst FS_FERTIG macht daraus Bildschirmfarben.
// Uniform-Kürzel: uSun/uSunC Sonne oder Mond · uSkyC/uBodC Licht von oben und unten · uFogC/uZen Himmel am Horizont und oben
//   uWind = Richtung x, z (mal Stärke), zurückgelegter Weg, Stärke · uWet = Nässe, Regen, liegender Schnee, Bodennebel · uWolke = Wolkenschatten: Versatz x, z, Stärke
const AUS = `uniform float uLdr; vec4 aus(vec3 c,float a){ return vec4(uLdr>.5?sqrt(clamp(c*.25,0.,1.)):c,a); }`;   // ohne HDR-Puffer: Wurzel, damit helle Stellen nicht abreißen
// R = weiches Rauschen: Zufallswerte aus einer kleinen Textur, viel billiger als sie je Bildpunkt auszurechnen
const RAUSCH = `
float H(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
uniform highp sampler2D uRa; float R(vec2 p){ vec2 i=floor(p),f=p-i; return textureLod(uRa,(i+f*f*(3.-2.*f)+.5)/128.,0.).r; }`;
const LICHT = `
uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uSkyC; uniform vec3 uBodC; uniform vec3 uFogC; uniform vec3 uZen; uniform vec2 uFog; uniform vec3 uEye; uniform float uNacht; uniform vec4 uWet; uniform vec4 uWind; uniform vec3 uWolke; uniform vec2 uStadt; uniform highp sampler2DShadow uSch; uniform mat4 uSM; uniform float uGut; uniform vec4 uLi[4]; uniform int uLiN; uniform float uZeit;
${AUS} ${RAUSCH}
float schatten(vec3 w, vec3 n){
 vec4 q=uSM*vec4(w+n*.18,1.); vec3 p=q.xyz*.5+.5; vec2 e=abs(p.xy-.5); float rand=max(e.x,e.y); if(rand>.495||p.z>1.) return 1.;
 float t=1./float(textureSize(uSch,0).x), z=p.z-.0009, s=0.;
 if(uGut>1.5){ for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.); s+=texture(uSch,vec3(p.xy+o*t*1.5,z))*(2.-abs(o.x))*(2.-abs(o.y)); } s/=16.; }
 else { for(int i=0;i<4;i++) s+=texture(uSch,vec3(p.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*t*1.4,z)); s*=.25; }
 return mix(s,1.,smoothstep(.42,.495,rand)); }
float wolkenschatten(vec3 w){ if(uWolke.z<.01) return 1.; vec2 p=(w.xz-uSun.xz/max(uSun.y,.25)*w.y)*.0085+uWolke.xy; return 1.-uWolke.z*smoothstep(.46,.68,R(p)*.68+R(p*2.7+5.)*.32); }
// Straßenlaternen: stehen im festen Raster, darum reicht eine Rechnung statt vieler Lampen. rf = Spiegelrichtung, zweiter Wert = Glanz auf nassem Boden
vec2 laterne(vec3 w, vec3 rf){ if(uNacht<.02||w.x<uStadt.x||w.z<uStadt.x||w.x>uStadt.y||w.z>uStadt.y) return vec2(0.); vec2 p=mod(w.xz,44.); vec2 s=vec2(0.); vec2 L[4]=vec2[4](vec2(16.,42.8),vec2(16.,35.),vec2(42.8,16.),vec2(35.,16.));
 for(int i=0;i<4;i++){ vec2 d=L[i]-p; d-=44.*floor(d/44.+.5); float h=13.-w.y; s.x+=1./(1.+(dot(d,d)+(h<0.?h*h*5.:h*h*.5))*.075); if(rf.y>.02){ float k=max(dot(vec3(d.x,h,d.y),rf),0.); vec3 a=vec3(d.x,h,d.y)-rf*k; a.y*=.45; s.y+=1./(1.+dot(a,a)*2.6); } } return s*uNacht; }
vec3 punktlicht(vec3 w, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<uLiN;i++){ vec3 d=uLi[i].xyz-w; float q=dot(d,d); s+=vec3(1.,.42,.12)*uLi[i].w*max(dot(n,d)/sqrt(q)*.7+.3,0.)/(1.+q*.02); } return s; }
vec3 himmel(vec3 r){ return mix(uFogC,uZen,pow(max(r.y,0.),.6)); }
vec3 licht(vec3 c, vec3 n, vec3 w, float ao, float sh, float lat){
 vec3 l=mix(uBodC,uSkyC,n.y*.5+.5)*ao; l+=uBodC*uSunC*.12*(1.-abs(n.y))*ao*exp(-max(w.y-8.,0.)*.12);
 l+=uSunC*max(dot(n,uSun),0.)*sh; l+=vec3(1.,.55,.22)*1.35*lat*(.5+.5*max(n.y,0.))*ao; if(uLiN>0) l+=punktlicht(w,n); return c*l; }
vec3 nebel(vec3 c, vec3 w){ float d=distance(w,uEye), f=clamp((d-uFog.x)/(uFog.y-uFog.x),0.,1.); f*=f;
 if(uWet.w>.01){ float z=R(w.xz*.021+uWind.xy*.0+vec2(uZeit*.02,uWind.z*.012)); f=max(f,uWet.w*(.3+.75*z)*exp(-max(w.y-8.,0.)*.055)*smoothstep(8.,130.,d)*.92); }
 return mix(c,uFogC,f); }`;
const SCHNITT = `
uniform vec4 uCut; uniform vec4 uCutW; uniform vec2 uCutY;   // uCut = Grundstück, uCutW = Wände zur Kamera (x, z, Vorzeichen), uCutY = Boden, Decke
bool weg(vec3 v){ if(uCutY.y<0.||v.x<uCut.x||v.x>=uCut.z||v.z<uCut.y||v.z>=uCut.w) return false; if(v.y>=uCutY.y) return true; return v.y>uCutY.x+.5&&((v.x-uCutW.x)*uCutW.z>=0.||(v.z-uCutW.y)*uCutW.w>=0.); }
bool drin(vec3 v){ return uCutY.y>=0.&&v.x>=uCut.x&&v.x<uCut.z&&v.z>=uCut.y&&v.z<uCut.w; }`;
const NORM = `const vec3 N6[6]=vec3[6](vec3(-1,0,0),vec3(1,0,0),vec3(0,-1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1));`;

// ---------- Voxel ----------
// Laub schwingt im Wind: Die Auslenkung hängt nur vom Ort ab und ändert sich langsam, darum reißen die Flächen nicht auf.
export const VS_VOX = `#version 300 es
layout(location=0) in uvec4 aA; layout(location=1) in uvec4 aB; uniform mat4 uVP; uniform vec3 uO; uniform vec4 uPal[96]; uniform highp vec4 uWind; out vec3 vW; out vec3 vR; out float vAO; flat out int vN; flat out int vM;
void main(){ vec3 p=vec3(aA.xyz)+uO; vR=p; vN=int(aA.w&7u); vAO=float((aA.w>>3)&3u)/3.; vM=int(aB.x); int art=int(uPal[vM].a+.5);
 if(art==10||art==13){ float q=dot(p.xz,vec2(.13,.1))+p.y*.05, k=art==13?.5:1.; float s=sin(q-uWind.z*.55)*.6+sin(q*2.3-uWind.z*1.25)*.25; p.xz+=uWind.xy*(.22+.42*s)*k; p.y-=uWind.w*.1*abs(s)*k; }
 vW=p; vec3 r=vec3(aB.y&1u,(aB.y>>1)&1u,(aB.y>>2)&1u)*2.-1.; r[vN>>1]=0.; float z=(uVP*vec4(p,1.)).w; gl_Position=uVP*vec4(p+r*(.002+abs(z)*.00035),1.); }`;
export const FS_VOX = `#version 300 es
precision highp float; precision highp int; in vec3 vW; in vec3 vR; in float vAO; flat in int vN; flat in int vM; uniform vec4 uPal[96]; uniform float uFein; uniform vec4 uAn; uniform vec4 uLaub; uniform vec3 uGras; out vec4 o; ${NORM} ${LICHT} ${SCHNITT}
// Ringe von Regentropfen auf nassem Boden und Wasser: Neigung der Oberfläche
vec2 tropfen(vec2 p){ vec2 s=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(1.1+float(i)*.5)+float(i)*17.3, z=floor(q); float h=H(vec3(z,float(i)+3.)), t=fract(uZeit*(.9+.4*h)+h*7.); vec2 d=fract(q)-.5-(vec2(h,fract(h*13.))-.5)*.5; float l=length(d)+1e-4, k=l-t*.42; s+=d/l*sin(k*44.)*exp(-k*k*420.)*(1.-t); } return s; }
void main(){
 vec3 n=N6[vN], v=floor(vR-n*.5); if(weg(v)) discard;
 vec4 pal=uPal[vM]; int art=int(pal.a+.5); bool laub=art==10||art==13;
 if(!gl_FrontFacing){ if(uCutY.y<0.||laub) discard; o=aus(vec3(.035,.038,.052)*(1.-.5*uNacht),1.); return; }
 bool innen=drin(v); float nass=innen?0.:uWet.x, regen=innen?0.:uWet.y, schnee=innen?0.:uWet.z;
 vec3 c=pal.rgb, sicht=normalize(uEye-vW), nn=n; float dist=distance(vW,uEye);
 vec2 f=abs(n.y)>.5?vR.xz:abs(n.x)>.5?vR.zy:vR.xy; float fein=uFein*clamp(1.35-dist/140.,0.,1.), nah=uFein*clamp(1.5-dist/85.,0.,1.);
 float k=H(floor(vec3(f*4.,float(vN)*7.)+v.y*13.*step(abs(n.y),.5)))-.5, kv=H(v+3.)-.5; float glanz=0.; vec3 leucht=vec3(0.);
 c*=1.+k*.2*fein+kv*.12;
 if(art==6){ if(n.y>.5){ float g=R(vR.xz*.09), b=sin(dot(vR.xz,normalize(uWind.xy+vec2(.001,0.)))*.32-uWind.z*.9+g*5.); c=pal.rgb*uGras*(.78+.45*g)*(1.+k*.34*fein)*(1.+b*.16*uWind.w*R(vR.xz*.05-uWind.xy*uWind.z*.03)*2.); } else c=mix(vec3(.2,.095,.035),c*uGras,step(.72+.2*k,fract(vR.y)))*(1.+k*.2); }
 else if(art==10){ float b=clamp((R(floor(v.xz)*.16+3.)-.25)*2.,0.,1.), z=H(v+9.); c=mix(c*uLaub.rgb*(.8+.5*b),mix(vec3(.75,.23,.02),mix(vec3(.62,.05,.02),vec3(.8,.42,.04),b),z*.3+b*.7),uLaub.a); c=mix(c,vec3(.95,.5,.6),step(1.-uAn.w*.75,z)*step(.45,b)); c*=1.+k*.5*fein; }
 else if(art==13) c*=1.+k*.5*fein;
 else if(art==5&&n.y>.5){ vec2 q=abs(fract(vR.xz)-.5); c*=1.-.3*step(.46,max(q.x,q.y))*fein; }
 else if(art==7&&abs(n.y)<.5){ vec2 q=vec2(f.x*2.,f.y*4.); float r=floor(q.y); q.x+=.5*mod(r,2.); vec2 e=abs(fract(q)-.5); float fuge=max(step(.45,e.x),step(.4,e.y)); c*=1.+(H(vec3(floor(q),2.))-.5)*.5*nah; c=mix(c,vec3(.42,.38,.33),fuge*.6*nah); }
 else if(art==8){ vec2 q=f*vec2(2.,2.); q.x+=.5*mod(floor(q.y),2.); c*=1.+((H(vec3(floor(q),4.))-.5)*.4-step(.4,abs(fract(q.x)-.5))*.35+(fract(q.y)-.5)*.35)*nah; }
 else if(art==9){ float b=floor(f.y*3.); c*=1.+((H(vec3(b,floor(f.x*.5+b*.37),5.))-.5)*.45-step(.44,abs(fract(f.y*3.)-.5))*.35+(R(vec2(f.x*1.5,f.y*14.))-.5)*.3)*nah; }
 else if(art==11){ c*=1.+(R(f*.45+float(vN)*9.)-.5)*.2; if(abs(n.y)<.5) c*=1.-.14*smoothstep(3.,0.,vR.y-8.); }
 else if(art==12) glanz=.22;
 else if(art==14){ vec2 q=abs(fract(f*2.)-.5); c=mix(c,vec3(.35,.4,.5),step(.45,max(q.x,q.y))*fein*.7); glanz=.5; }
 vec2 wn=vec2(0.);
 if(art==2&&n.y>.5){ c*=.88+.24*R(vR.xz*.35); vec2 u=mod(vR.xz,44.)-32.; bool inS=vR.x>uStadt.x&&vR.z>uStadt.x&&vR.x<uStadt.y&&vR.z<uStadt.y, rx=u.x>=0., rz=u.y>=0.; vec2 m=u-6.; float w=0.;
  if(!inS){ w=step(abs(vR.z+6.),.13)*step(fract(vR.x*.125),.5); } else if(!(rx&&rz)){ float l=rx?m.x:m.y, s=rx?mod(vR.z-38.,44.):mod(vR.x-38.,44.); s=min(s,44.-s); if(s>4.2&&s<5.9) w=step(fract((l+4.)*.5),.5)*step(abs(l),3.8); else if(s>6.6) { w=step(abs(l),.13)*step(fract(s*.2),.5); } if(s>6.2&&s<6.6) w=step(.2,abs(l))*step(abs(l),3.8);
    float spur=exp(-pow(abs(abs(l)-2.)-.75,2.)*9.); c*=1.-.16*spur; schnee*=1.-.8*spur; }
  c=mix(c,vec3(.68,.69,.66),w*(.7+.3*R(vR.xz*3.))); schnee*=.62; }
 // Fenster: dahinter liegt ein gerechneter Raum mit Rückwand, Seiten und Vorhang, nachts mit Licht
 if(art==1){ vec3 rn=vec3(f/vec2(4.,4.),float(vN)); vec2 id=floor(rn.xy); float tief=dot(v+.5,abs(n)), h=H(vec3(id,floor(tief))+n*3.); float an=step(1.-uAn.x*(.75+.5*h),H(vec3(id*1.7+4.,floor(tief))+n));
  vec3 e=-sicht; vec2 et=abs(n.y)>.5?e.xz:abs(n.x)>.5?e.zy:e.xy; vec2 hit=fract(rn.xy)+et/max(abs(dot(e,n)),.12)*.55; vec2 rand=abs(hit-.5); float wand=step(max(rand.x,rand.y),.5);
  vec3 rm=mix(vec3(.5,.42,.33),mix(vec3(.6,.55,.5),vec3(.35,.42,.5),fract(h*7.)),fract(h*3.))*mix(.45,1.,wand); rm*=1.-.55*step(hit.y,.28)*step(fract(h*17.),.6)*wand; vec2 vq=fract(f); float vor=step(.62,fract(h*29.))*step(.35+.3*fract(h*5.),abs(vq.x-.5)*2.); rm=mix(rm,vec3(.75,.7,.62),vor*.7);
  vec3 lamp=fract(h*41.)<.72?vec3(1.,.5,.17):fract(h*41.)<.9?vec3(.95,.78,.55):vec3(.35,.55,1.)*(.75+.25*sin(uZeit*5.+h*40.)*sin(uZeit*3.1)); vec3 r=reflect(-sicht,n); float fr=.1+.75*pow(1.-max(dot(sicht,n),0.),4.);
  float tag=1.-uNacht; vec3 glas=mix(rm*uSkyC*.22,pal.rgb*uSkyC*.8,.45+.3*(1.-uFein)); vec3 sp=himmel(r)*(r.y<0.?.35:1.); float sg=pow(max(dot(r,uSun),0.),180.)*schatten(vW,n);
  vec3 g=glas*(1.-fr)+sp*fr*.9+uSunC*sg*3.; g+=rm*lamp*an*mix(.2,1.15,uNacht)*uAn.z; vec2 q=abs(vq-.5); float rahmen=step(.43,max(q.x,q.y))*fein; vec3 rc=licht(vec3(.42,.43,.45),n,vW,.4+.6*vAO,schatten(vW,n)*wolkenschatten(vW),laterne(vW,vec3(0.)).x); g=mix(g,rc,rahmen*.75);
  if(n.y>.5) g=mix(g,vec3(.8,.86,.95)*uSkyC,schnee); o=aus(nebel(g,vW),1.); return; }
 float ao=mix(.3,1.,vAO), sh=schatten(vW,n)*(uGut>.5?wolkenschatten(vW):1.);
 if(art==3&&n.y>.5){ float eis=smoothstep(.35,.8,schnee), st=.35+uWind.w; vec2 p=vR.xz; float z=uZeit; wn=vec2(cos(p.x*.7+p.y*.3+z*1.3)+.6*cos(p.x*1.9-p.y*1.1-z*2.1)+.5*cos(dot(p,uWind.xy)*2.6-uWind.z*2.),cos(p.y*.8-p.x*.25-z*1.1)+.6*cos(p.y*2.1+p.x*1.3+z*1.9))*.065*st; if(regen>.02&&nah>0.) wn+=tropfen(p)*.3*regen; wn*=1.-eis; nn=normalize(vec3(-wn.x,1.,-wn.y));
  float fr=.04+.96*pow(1.-max(dot(sicht,nn),0.),5.); vec3 r=reflect(-sicht,nn), tiefe=mix(vec3(.012,.075,.1),vec3(.03,.2,.2),.5+.5*sin(p.x*.05)*sin(p.y*.06)); vec3 w=tiefe*(uSkyC+uSunC*sh*max(uSun.y,0.)*.8); w=mix(w,himmel(r),fr+.06)+uSunC*pow(max(dot(r,uSun),0.),220.)*sh*7.; w=mix(w,licht(vec3(.62,.74,.82)*(1.+k*.1),n,vW,ao,sh,0.),eis); o=aus(nebel(w,vW),1.); return; }
 // Nässe: dunkler, Pfützen spiegeln Himmel und Lampen
 float pf=0.; bool gruen=art==6||laub; if(nass>.01&&!gruen){ c*=1.-(n.y>.5?.45:.2)*nass; if(n.y>.5){ pf=smoothstep(.5,.62,R(vR.xz*.16)*.65+R(vR.xz*.5)*.35)*nass*(art==2||art==5?1.:.5); glanz=max(glanz,nass*.3+.65*pf); if(regen>.02&&nah>0.){ wn=tropfen(vR.xz)*regen*nah; nn=normalize(vec3(-wn.x*.3,1.,-wn.y*.3)); } } }
 // Schnee: legt sich zuerst in Flecken, dann überall; an Bäumen und Dächern auch etwas an den Seiten
 if(schnee>.01){ float s=0.; if(n.y>.5) s=smoothstep(1.-schnee*1.25,1.15-schnee*.9,R(vR.xz*.35)*.6+H(floor(vec3(vR.xz*2.,1.)))*.4); else if(laub||art==8) s=step(1.-schnee*.45,fract(vR.y)*.75+k*.5); s*=smoothstep(0.,.15,schnee); c=mix(c,vec3(.83,.88,.95)*(1.+k*.08*fein),s*.95); glanz*=1.-s; leucht+=uSunC*step(.994,H(floor(vR*7.)))*s*sh*nah*.5*max(uSun.y,0.); }
 vec3 rf=reflect(-sicht,nn); vec2 lat=innen?vec2(uNacht*.75,0.):laterne(vW,glanz>.05&&n.y>.5?rf:vec3(0.)); vec3 col=licht(c,nn,vW,ao,sh,lat.x);
 if(laub||art==6) col+=c*uSunC*sh*.18*pow(max(dot(-sicht,uSun),0.),3.);
 if(glanz>.01){ float fr=.08+.92*pow(1.-max(dot(sicht,nn),0.),4.); vec3 sp=himmel(rf)*(art==12?.7:1.)+uSunC*pow(max(dot(rf,uSun),0.),70.)*sh*2.5; col=mix(col,sp,clamp(glanz*fr*(1.+pf),0.,.9)); col+=vec3(1.,.6,.27)*lat.y*glanz*2.4; }
 if(art==4) col=mix(col,pal.rgb*mix(.95,2.1,uNacht),.85);
 o=aus(nebel(col+leucht,vW),1.); }`;
export const FS_TIEFE = (cut) => `#version 300 es
precision highp float; ${cut ? `in vec3 vR; flat in int vN; ${NORM} ${SCHNITT}` : ''} void main(){ ${cut ? 'if(weg(floor(vR-N6[vN]*.5))) discard;' : ''} }`;

// ---------- Bewegliches: Würfel-Instanzen ----------
export const VS_BOX = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec2 iR; layout(location=5) in vec4 iC; uniform mat4 uVP; out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vC;
void main(){ vec3 p=aP*iS, n=aN; vL=aP; float s=sin(iR.y), c=cos(iR.y); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c); s=sin(iR.x); c=cos(iR.x); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); vW=p+iP; vN=n; vC=iC; gl_Position=uVP*vec4(vW,1.); }`;
// Farbe a: 1 bis 2 = leuchtet; beim Mischen: bis 1 = Deckkraft, darüber = Lichtkegel am Boden (weich auslaufend)
export const FS_BOX = `#version 300 es
precision highp float; precision highp int; in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vC; uniform float uBlend; uniform vec4 uRaum; out vec4 o; ${LICHT}   // uRaum = aufgeschnittenes Haus: dort brennt nachts Licht
void main(){ vec3 n=normalize(vN), c=vC.rgb*vC.rgb*(.3+.7*vC.rgb);
 if(uBlend>.5){ if(vC.a>1.){ float z=vL.z+.5, b=vL.x*2./(.35+.65*z); o=aus(c*2.2,(vC.a-1.)*clamp(1.-b*b,0.,1.)*(1.-z)*smoothstep(0.,.08,z)); return; } vec3 l=licht(c,n,vW,1.,1.,0.); o=aus(nebel(mix(c*(uSkyC+.35*uSunC),l,.4),vW),vC.a); return; }
 float e=clamp(vC.a-1.,0.,1.); vec3 s=normalize(uEye-vW), r=reflect(-s,n); float sh=schatten(vW,n)*(uGut>.5?wolkenschatten(vW):1.); if(n.y>.7&&uWet.z>.01) c=mix(c,vec3(.83,.88,.95),uWet.z*.7*(1.-e));
 bool innen=vW.x>uRaum.x&&vW.z>uRaum.y&&vW.x<uRaum.z&&vW.z<uRaum.w; vec3 q=licht(c,n,vW,.95,sh,innen?uNacht*.75:laterne(vW,vec3(0.)).x); q+=himmel(r)*(.02+.12*uWet.x+.3*pow(1.-max(dot(s,n),0.),4.))*step(-.1,r.y)*.5+uSunC*pow(max(dot(r,uSun),0.),50.)*sh*.35;
 o=aus(nebel(mix(q,c*mix(1.6,4.,uNacht)*1.3,e),vW),1.); }`;

// ---------- Grashalme und Blumen nahe der Kamera ----------
export const VS_GRAS = `#version 300 es
layout(location=0) in vec4 iG; uniform mat4 uVP; uniform highp vec4 uWind; uniform vec4 uM; uniform float uHoch; out vec3 vW; out vec2 vT; flat out float vS;
void main(){ int b=gl_VertexID/3, e=gl_VertexID%3; float s=iG.w, a=s*40.+float(b)*2.1, h=(.35+.5*fract(s*37.+float(b)*.31))*uHoch*smoothstep(uM.w,uM.w*.6,distance(iG.xz,uM.xz)); vec2 d=vec2(cos(a),sin(a)); vec3 p=iG.xyz+vec3(d.x,0.,d.y)*(.12+.13*float(b));
 if(e<2) p.xz+=vec2(-d.y,d.x)*(e==0?-.085:.085); else { float q=dot(iG.xz,vec2(.16,.12)); float w=.35+.45*sin(q-uWind.z*.9)+.25*sin(q*3.1-uWind.z*2.3+s*6.); p.y+=h; p.xz+=(uWind.xy*w*.9+d*.18)*h; } vW=p; vT=vec2(float(b),e==2?1.:0.); vS=s; gl_Position=uVP*vec4(p,1.); }`;
export const FS_GRAS = `#version 300 es
precision highp float; precision highp int; in vec3 vW; in vec2 vT; flat in float vS; uniform vec3 uGras; uniform float uBlume; out vec4 o; ${LICHT}
void main(){ vec3 c=vec3(.13,.42,.055)*uGras*(.55+.75*vT.y)*(.8+.5*fract(vS*91.)); if(fract(vS*53.)<uBlume&&vT.y>.5) c=fract(vS*7.)<.35?vec3(.9,.75,.08):fract(vS*7.)<.7?vec3(.85,.85,.9):vec3(.8,.12,.3); c=mix(c,vec3(.83,.88,.95),uWet.z*.6*vT.y); vec3 n=vec3(0.,1.,0.); o=aus(nebel(licht(c,n,vW,.6+.4*vT.y,schatten(vW,n)*wolkenschatten(vW),laterne(vW,vec3(0.)).x),vW),1.); }`;

// ---------- Himmel ----------
export const VS_VOLL = `#version 300 es
out vec2 vQ; out vec2 vT; void main(){ vQ=vec2(float(gl_VertexID&1)*4.-1.,float(gl_VertexID>>1)*4.-1.); vT=vQ*.5+.5; gl_Position=vec4(vQ,.99999,1.); }`;
export const FS_HIM = `#version 300 es
precision highp float; in vec2 vQ; uniform mat4 uInv; uniform vec3 uFogC; uniform vec3 uZen; uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uSonne; uniform vec4 uHim; uniform float uZeit; uniform vec2 uZug; out vec4 o; ${AUS} ${RAUSCH}   // uHim = Nacht, Wolken, Regenbogen, Blitz
float W(vec2 p){ return R(p)*.52+R(p*2.1+3.)*.27+R(p*4.3+7.)*.14+R(p*8.7)*.07; }
void main(){ vec4 a=uInv*vec4(vQ,1.,1.), b=uInv*vec4(vQ,-1.,1.); vec3 d=normalize(a.xyz/a.w-b.xyz/b.w); float h=max(d.y,0.), N=uHim.x, w=uHim.y; vec3 c=mix(uFogC,uZen,pow(h,.55));
 float s=max(dot(d,uSonne),0.); vec3 sf=mix(vec3(1.,.42,.13),vec3(1.,.9,.72),smoothstep(.02,.45,uSonne.y))*smoothstep(-.12,.05,uSonne.y); c+=sf*(pow(s,2200.)*26.+pow(s,60.)*.5+pow(s,7.)*.22)*(1.-w*.93);
 if(N>.02&&d.y>0.){ vec3 q=floor(d*150.); float z=H(q); c+=vec3(.85,.92,1.)*step(.9965,z)*(.5+.5*sin(uZeit*(1.+z*3.)+z*900.))*1.6*N*(1.-w)*smoothstep(0.,.25,d.y); vec3 m=normalize(vec3(-.4,.42,.5)); float t=dot(d,m); vec2 mk=vec2(dot(d,normalize(cross(m,vec3(0,1,0)))),d.y-m.y); c+=vec3(.95,.95,.85)*(step(.9985,t)*(.8+.5*H(vec3(floor(mk*220.),2.)))*1.7+pow(max(t,0.),90.)*.13)*N*(1.-w); }
 if(uHim.z>.01){ float t=acos(clamp(dot(d,-uSonne),-1.,1.)), q=(t-.70)/.045; if(q>0.&&q<1.) c+=clamp(vec3(1.5-abs(q*4.-3.2),1.5-abs(q*4.-2.),1.5-abs(q*4.-.9)),0.,1.)*.3*uHim.z*smoothstep(0.,.3,q)*smoothstep(1.,.7,q); }
 if(d.y>.015){ vec2 p=floor((d.xz/(d.y+.06)*2.2+uZug)*7.)/7.; float g=.6-.42*w, x=W(p), dk=smoothstep(g,g+.13,x), li=clamp((x-W(p+uSun.xz*.22))*5.+.55,0.,1.); vec3 wf=mix(uFogC*mix(.62,.5,w),uFogC*.55+uSunC*.42*(1.-w*.75)+uZen*.15,li); wf+=uHim.w*vec3(.8,.85,1.2)*x; c=mix(c,wf,dk*.92*smoothstep(.015,.16,d.y)); }
 o=aus(c,1.); }`;

// ---------- Niederschlag und Fliegendes: alles aus der Nummer der Ecke gerechnet, kein Speicher nötig ----------
// uArt 0 Regen · 1 Schnee · 2 Blätter · 3 Spritzer am Boden. uBox = Ausdehnung (Breite, Höhe); die Teilchen bleiben in der Welt stehen, wenn die Kamera fährt
export const VS_TEIL = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uM; uniform vec3 uEye; uniform vec2 uBox; uniform highp vec4 uWind; uniform vec2 uWeg; uniform float uZeit; uniform int uArt; out vec2 vT; out float vA; flat out float vS;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i=float(gl_VertexID/6); int e=gl_VertexID%6; vec2 q=vec2(e==1||e==2||e==4?1.:0.,e==2||e==4||e==5?1.:0.); vT=q; vec3 s=vec3(h(i*1.7+.1),h(i*2.3+1.),h(i*3.1+2.)); vS=s.x; vec3 B=vec3(uBox.x,uBox.y,uBox.x), g; vec3 p=s; q-=.5; vA=1.;
 if(uArt==3){ float t=uZeit*(1.6+s.y)+s.x*9.; p=vec3(h(i+floor(t)*7.7),0.,h(i*1.3+floor(t)*3.1)); vA=1.-fract(t); vec3 c=uM+(fract(p-uM/B)-.5)*B; c.y=8.07; gl_Position=uVP*vec4(c+vec3(q.x,0.,q.y)*(.25+fract(t)*.9),1.); return; }
 float v=uArt==0?46.:uArt==1?3.6:1.5; v*=.8+.4*s.y; p.y-=uZeit*v/B.y; p.xz+=uWeg*(uArt==0?.55:.8+.4*s.x)/B.xz;
 if(uArt>0) p.xz+=vec2(sin(uZeit*(1.+s.x)+i),cos(uZeit*(1.2+s.z)+i))*(uArt==1?.5:1.1)/B.xz;
 vec3 r=fract(p-vec3(uM.x,0.,uM.z)/B); vec3 c=vec3(uM.x,uM.y,uM.z)+(r-vec3(.5,0.,.5))*B; float w=max((uVP*vec4(c,1.)).w,.1); vA=smoothstep(0.,.08,r.x)*smoothstep(1.,.92,r.x)*smoothstep(0.,.08,r.z)*smoothstep(1.,.92,r.z)*smoothstep(1.,.85,r.y);
 vec3 z=normalize(uEye-c);
 if(uArt==0){ vec3 d=normalize(vec3(uWind.x*.5,-1.,uWind.y*.5)); g=normalize(cross(d,z))*q.x*max(.045,w*.0016)+d*q.y*2.6; }
 else { vec3 a=normalize(cross(vec3(0,1,0),z)), b=cross(z,a); if(uArt==1) g=(a*q.x+b*q.y)*max(.17,w*.0032)*(.6+.8*s.z); else { float t=uZeit*(2.+s.x*3.)+i; g=(vec3(cos(t),sin(t*.7)*.5,sin(t))*q.x+vec3(-sin(t)*.4,cos(t*.7),cos(t)*.4)*q.y)*.5*(.7+.6*s.z); } }
 gl_Position=uVP*vec4(c+g,1.); }`;
export const FS_TEIL = `#version 300 es
precision highp float; precision highp int; in vec2 vT; in float vA; flat in float vS; uniform int uArt; uniform vec3 uHell; uniform float uK; uniform float uBlatt; out vec4 o; ${AUS}
void main(){ float a=vA*uK; vec3 c=uHell; if(uArt==0) a*=.42*(1.-abs(vT.x*2.-1.))*vT.y; else if(uArt==1) c*=1.25; else if(uArt==3){ float l=length(vT-.5)*2.; a*=smoothstep(.55,.8,l)*smoothstep(1.,.85,l)*.6; } else c*=uBlatt>2.5?vec3(.35,.25,.12):uBlatt>1.5?(vS<.4?vec3(.85,.25,.03):vS<.75?vec3(.9,.55,.06):vec3(.55,.1,.03)):uBlatt>.5?vec3(.18,.45,.06):vec3(.95,.6,.7); if(a<.01) discard; o=aus(c,a); }`;

// ---------- Nachbearbeitung ----------
const LIES = `uniform highp sampler2D uT; uniform float uLdr; vec3 hol(vec2 p){ vec3 c=texture(uT,p).rgb; return uLdr>.5?c*c*4.:c; }`;
// Leuchten: helle Stellen herausziehen, schrittweise verkleinern, weich wieder vergrößern
export const FS_KLEIN = `#version 300 es
precision highp float; in vec2 vT; uniform vec2 uPx; uniform float uAb; uniform float uHell; out vec4 o; ${LIES} ${AUS.replace('uniform float uLdr;', '')}
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 q=hol(vT+(vec2(float(i&1),float(i>>1))-.5)*2.*uPx); if(uAb>.5){ q*=uHell; float h=max(q.r,max(q.g,q.b)); q*=max(h-.95,0.)/max(h,.001)/(1.+h*.12); } c+=q; } o=aus(c*.25,1.); }`;
export const FS_GROSS = `#version 300 es
precision highp float; in vec2 vT; uniform vec2 uPx; uniform float uK; out vec4 o; ${LIES} ${AUS.replace('uniform float uLdr;', '')}
void main(){ vec3 c=hol(vT)*4.; for(int i=0;i<4;i++){ vec2 q=(vec2(float(i&1),float(i>>1))-.5)*2.; c+=hol(vT+q*uPx)+hol(vT+(i<2?vec2(q.x,0.):vec2(0.,q.x))*uPx)*2.; } o=aus(c/16.*uK,1.); }`;
export const FS_FERTIG = `#version 300 es
precision highp float; in vec2 vT; uniform vec2 uPx; uniform highp sampler2D uG; uniform vec4 uFarb; uniform float uKante; out vec4 o; ${LIES}   // uFarb = Helligkeit, Leuchten, Nacht, Sättigung
vec3 film(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
float hell(vec3 c){ float l=dot(c,vec3(.3,.59,.11))*uFarb.x; return sqrt(l/(l+.6)); }
// Kanten glätten vor der Tonkurve: erst nur Helligkeiten vergleichen, dann entlang der Kante mitteln
void main(){ vec3 c=hol(vT);
 if(uKante>.5){ float m=hell(c), a=hell(hol(vT+vec2(-1.,-1.)*uPx)), b=hell(hol(vT+vec2(1.,-1.)*uPx)), d=hell(hol(vT+vec2(-1.,1.)*uPx)), e=hell(hol(vT+uPx)), lo=min(m,min(min(a,b),min(d,e))), hi=max(m,max(max(a,b),max(d,e)));
  if(hi-lo>max(.05,hi*.12)){ vec2 r=vec2(-((a+b)-(d+e)),(a+d)-(b+e)); r=clamp(r/(min(abs(r.x),abs(r.y))+max((a+b+d+e)*.03,.008)),-6.,6.)*uPx; vec3 x=.5*(hol(vT-r/6.)+hol(vT+r/6.)), y=x*.5+.25*(hol(vT-r*.5)+hol(vT+r*.5)); float q=hell(y); c=q<lo||q>hi?x:y; } }
 c=sqrt(film(c*uFarb.x)); c*=c*.1+.9;
 if(uFarb.y>0.){ vec3 g=texture(uG,vT).rgb; if(uLdr>.5) g=g*g*4.; vec3 k=sqrt(film(g*uFarb.y)); c=1.-(1.-c)*(1.-k); }
 float h=dot(c,vec3(.3,.59,.11)); c=mix(vec3(h),c,uFarb.w); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(1.),vec3(.93,.97,1.07),uFarb.z*.6); vec2 q=vT-.5; c*=1.-dot(q,q)*.38; o=vec4(c,1.); }`;
