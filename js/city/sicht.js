// Voxel City – 3D-Ansicht (WebGL2): Regionen aus je 4 × 4 Chunks in einem Puffer (wenige Zeichenaufrufe), Schattenkarte, Tag und Nacht,
// Regen mit nassen Straßen, Laternen als Rechnung im Shader, Innenansicht mit weggeschnittenem Dach, alles Bewegliche als Würfel-Instanzen.
import { MAT, M } from './material.js';
import { P, BLOCK, G0, von, bis, mod, hash, slotVon, kX, kZ, ampel, nachbarn, knoten, fussGruen } from './raster.js';
import { ARTEN, TIEF } from './bauplan.js';
import { TYP } from './verkehr.js';
const REG = 128;
// ---------- Matrizen (spaltenweise) ----------
export const mul = (a, b, o = new Float32Array(16)) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
const persp = (f, as, n, fa) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); };
const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const blick = (e, z, up) => { const f = norm([e[0] - z[0], e[1] - z[1], e[2] - z[2]]), s = norm(kreuz(up, f)), u = kreuz(f, s); return new Float32Array([s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, -dot(s, e), -dot(u, e), -dot(f, e), 1]); };

const LICHT = `
uniform vec3 uSun; uniform vec3 uSunC; uniform vec3 uSkyC; uniform vec3 uBodC; uniform vec3 uFogC; uniform vec2 uFog; uniform vec3 uEye; uniform float uNacht; uniform float uNass; uniform vec2 uStadt; uniform highp sampler2DShadow uSch; uniform mat4 uSM; uniform float uSchAn;
float schatten(vec3 w, vec3 n){ if(uSchAn<.5) return 1.; vec4 q=uSM*vec4(w+n*.18,1.); vec3 p=q.xyz*.5+.5; vec2 e=abs(p.xy-.5); if(max(e.x,e.y)>.495||p.z>1.) return 1.; float t=1./float(textureSize(uSch,0).x), s=0.; for(int i=0;i<4;i++) s+=texture(uSch,vec3(p.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*t*1.4,p.z-.0009)); s*=.25; return mix(s,1.,smoothstep(.42,.495,max(e.x,e.y))); }
float laterne(vec3 w){ if(uNacht<.02||w.x<uStadt.x||w.z<uStadt.x||w.x>uStadt.y||w.z>uStadt.y) return 0.; vec2 p=mod(w.xz,44.); float s=0.; vec2 L[4]=vec2[4](vec2(16.,42.2),vec2(16.,33.8),vec2(42.2,16.),vec2(33.8,16.)); for(int i=0;i<4;i++){ vec2 d=abs(p-L[i]); d=min(d,44.-d); float r=dot(d,d)+(w.y-13.)*(w.y-13.)*.5; s+=1./(1.+r*.055); } return s*uNacht; }
vec3 licht(vec3 c, vec3 n, vec3 w, float ao, float sh){ float d=max(dot(n,uSun),0.); vec3 l=mix(uBodC,uSkyC,n.y*.5+.5)*ao+uSunC*d*sh; l+=vec3(1.,.74,.42)*laterne(w)*.62*(.55+.45*max(n.y,0.))*ao; return c*l; }
vec3 nebel(vec3 c, vec3 w){ float f=clamp((distance(w,uEye)-uFog.x)/(uFog.y-uFog.x),0.,1.); return mix(c,uFogC,f*f); }`;
const SCHNITT = `
uniform vec4 uCut; uniform vec4 uCutW; uniform vec2 uCutY;   // uCut = Grundstück, uCutW = Wände zur Kamera (x, z, Vorzeichen), uCutY = Boden, Decke
bool weg(vec3 v){ if(uCutY.y<0.||v.x<uCut.x||v.x>=uCut.z||v.z<uCut.y||v.z>=uCut.w) return false; if(v.y>=uCutY.y) return true; return v.y>uCutY.x+.5&&((v.x-uCutW.x)*uCutW.z>=0.||(v.z-uCutW.y)*uCutW.w>=0.); }`;
const NORM = `const vec3 N6[6]=vec3[6](vec3(-1,0,0),vec3(1,0,0),vec3(0,-1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1));`;
const VS_VOX = `#version 300 es
layout(location=0) in uvec4 aA; layout(location=1) in uvec4 aB; uniform mat4 uVP; uniform vec3 uO; out vec3 vW; out float vAO; flat out int vN; flat out int vM;
void main(){ vec3 p=vec3(aA.xyz)+uO; vW=p; vN=int(aA.w&7u); vAO=float((aA.w>>3)&3u)/3.; vM=int(aB.x); vec3 r=vec3(aB.y&1u,(aB.y>>1)&1u,(aB.y>>2)&1u)*2.-1.; r[vN>>1]=0.; float z=(uVP*vec4(p,1.)).w; gl_Position=uVP*vec4(p+r*(.002+abs(z)*.00035),1.); }`;
const FS_VOX = `#version 300 es
precision highp float; precision highp int; in vec3 vW; in float vAO; flat in int vN; flat in int vM; uniform vec4 uPal[96]; uniform float uZeit; uniform float uFein; out vec4 o; ${NORM} ${LICHT} ${SCHNITT}
float H(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
void main(){ vec3 n=N6[vN], v=floor(vW-n*.5); if(weg(v)) discard; if(!gl_FrontFacing){ if(uCutY.y<0.||abs(uPal[vM].g-uPal[vM].r)>.12&&uPal[vM].g>uPal[vM].r) discard; o=vec4(vec3(.2,.21,.25)*(1.-.5*uNacht),1.); return; }
 vec4 pal=uPal[vM]; vec3 c=pal.rgb; int art=int(pal.a+.5); float dist=distance(vW,uEye);
 vec2 f=abs(n.y)>.5?vW.xz:abs(n.x)>.5?vW.zy:vW.xy; float fein=uFein*clamp(1.3-dist/150.,0.,1.);
 float k=H(floor(vec3(f*4.,float(vN)*7.)+v.y*13.*step(abs(n.y),.5)))-.5, kv=H(v+3.)-.5; c*=1.+k*.13*fein+kv*.07;
 float glanz=0., leucht=0.;
 if(art==6&&n.y>.5) c*=1.+.1*sin(vW.x*.11)*sin(vW.z*.13); else if(art==6) c=mix(vec3(.48,.33,.2),c,step(.72+.2*k,fract(vW.y)))*(1.+k*.1);
 if(art==5&&n.y>.5){ vec2 q=abs(fract(vW.xz)-.5); c*=1.-.13*step(.46,max(q.x,q.y))*fein; }
 if(art==2&&n.y>.5){ vec2 u=mod(vW.xz,44.)-32.; bool inS=vW.x>uStadt.x&&vW.z>uStadt.x&&vW.x<uStadt.y&&vW.z<uStadt.y, rx=u.x>=0., rz=u.y>=0.; vec2 m=u-6.; float w=0.;
  if(!inS){ w=step(abs(vW.z+6.),.13)*step(fract(vW.x*.125),.5); } else if(!(rx&&rz)){ float l=rx?m.x:m.y, s=rx?mod(vW.z-38.,44.):mod(vW.x-38.,44.); s=min(s,44.-s); if(s>4.2&&s<5.9) w=step(fract((l+4.)*.5),.5)*step(abs(l),3.8); else if(s>6.6) { w=step(abs(l),.13)*step(fract(s*.2),.5); } if(s>6.2&&s<6.6) w=step(.2,abs(l))*step(abs(l),3.8); }
  c=mix(c,vec3(.86,.87,.85),w*.85); }
 if(art==1){ vec3 fw=v; float an=step(.42+.35*step(.75,uNacht)*fract(uZeit*.00002+H(fw)*3.),H(floor(fw/vec3(2.,4.,2.))+11.)); leucht=uNacht*an; vec3 r=reflect(normalize(vW-uEye),n); c=mix(c,uSkyC*1.1,.28+.3*max(r.y,0.)); vec2 q=abs(fract(f)-.5); c*=1.-.25*step(.42,max(q.x,q.y))*fein; }
 if(art==4) leucht=.35+.65*uNacht;
 if(art==3&&n.y>.5){ float wv=sin(vW.x*1.3+uZeit*1.1)*sin(vW.z*1.1-uZeit*.9); c=mix(c,uSkyC,.35)+.05*wv; glanz=.5; }
 float sh=schatten(vW,n); vec3 col=c;
 if(n.y>.5&&uNass>.01&&(art==2||art==5||art==0)){ float pf=smoothstep(.52,.62,H(floor(vec3(vW.xz*.5,1.)))*.4+.6*(.5+.5*sin(vW.x*.33+1.7*sin(vW.z*.21)))); col*=1.-.38*uNass; glanz=max(glanz,uNass*(.25+.6*pf)); }
 col=licht(col,n,vW,.42+.58*vAO,sh);
 if(glanz>0.){ vec3 e=normalize(uEye-vW), r=reflect(-e,n); float fr=.15+.85*pow(1.-max(dot(e,n),0.),3.); col=mix(col,uSkyC*.9+uSunC*pow(max(dot(r,uSun),0.),60.)*sh*2.+vec3(1.,.75,.45)*laterne(vW)*.35,glanz*fr); }
 col=mix(col,pal.rgb*vec3(1.25,1.08,.72)*1.15,leucht*.9); o=vec4(nebel(col,vW),1.); }`;
const VS_BOX = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec2 iR; layout(location=5) in vec4 iC; uniform mat4 uVP; out vec3 vW; out vec3 vN; out vec4 vC;
void main(){ vec3 p=aP*iS, n=aN; float s=sin(iR.y), c=cos(iR.y); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c); s=sin(iR.x); c=cos(iR.x); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); vW=p+iP; vN=n; vC=iC; gl_Position=uVP*vec4(vW,1.); }`;
const FS_BOX = `#version 300 es
precision highp float; in vec3 vW; in vec3 vN; in vec4 vC; uniform float uBlend; out vec4 o; ${LICHT}
void main(){ vec3 n=normalize(vN); if(uBlend>.5){ o=vec4(nebel(vC.rgb,vW),vC.a); return; } float e=vC.a-1.; vec3 c=licht(vC.rgb,n,vW,.9,schatten(vW,n)); o=vec4(nebel(mix(c,vC.rgb*1.2,clamp(e,0.,1.)),vW),1.); }`;
const FS_TIEFE = (cut) => `#version 300 es
precision highp float; ${cut ? `in vec3 vW; flat in int vN; ${NORM} ${SCHNITT}` : ''} void main(){ ${cut ? 'if(weg(floor(vW-N6[vN]*.5))) discard;' : ''} }`;
const VS_HIM = `#version 300 es
out vec2 vQ; void main(){ vQ=vec2(float(gl_VertexID&1)*4.-1.,float(gl_VertexID>>1)*4.-1.); gl_Position=vec4(vQ,.99999,1.); }`;
const FS_HIM = `#version 300 es
precision highp float; in vec2 vQ; uniform mat4 uInv; uniform vec3 uFogC; uniform vec3 uZen; uniform vec3 uSun; uniform vec3 uSunC; uniform float uNacht; uniform float uWolk; uniform float uZeit; out vec4 o;
float H(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); } float R(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(vec3(i,1.)),H(vec3(i+vec2(1,0),1.)),f.x),mix(H(vec3(i+vec2(0,1),1.)),H(vec3(i+1.,1.)),f.x),f.y); }
void main(){ vec4 a=uInv*vec4(vQ,1.,1.), b=uInv*vec4(vQ,-1.,1.); vec3 d=normalize(a.xyz/a.w-b.xyz/b.w); float h=max(d.y,0.); vec3 c=mix(uFogC,uZen,pow(h,.55)); float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,900.)*4.+pow(s,24.)*.16)*(1.-uWolk);
 if(uNacht>.02&&d.y>0.){ vec3 q=floor(d*130.); c+=vec3(.9,.95,1.)*step(.9965,H(q))*uNacht*(1.-uWolk)*smoothstep(0.,.25,d.y); }
 if(d.y>.02){ vec2 p=floor((d.xz/d.y*3.+uZeit*.012)*6.)/6.; float w=smoothstep(.62-.42*uWolk,.78-.3*uWolk,R(p)*.65+R(p*2.3)*.35); c=mix(c,mix(vec3(1.),uFogC*.8,.25+.6*uWolk)*(1.-.82*uNacht),w*.75*smoothstep(.02,.2,d.y)); } o=vec4(c,1.); }`;
const VS_REG = `#version 300 es
uniform mat4 uVP; uniform vec3 uM; uniform float uZeit; uniform vec2 uG; out float vA; float h(float n){ return fract(sin(n)*43758.5453); }
void main(){ float i=float(gl_VertexID>>1); vec3 p=vec3(h(i*1.7),h(i*2.3+1.),h(i*3.1+2.)); p.y=fract(p.y-uZeit*(1.1+.4*h(i))); vec3 w=uM+(p-vec3(.5,0.,.5))*vec3(uG.x,uG.y,uG.x); if((gl_VertexID&1)==1) w+=vec3(.12,1.7,.05); vA=.5; gl_Position=uVP*vec4(w,1.); }`;
const FS_REG = `#version 300 es
precision mediump float; in float vA; uniform float uK; out vec4 o; void main(){ o=vec4(.75,.84,1.,vA*uK); }`;

export class Sicht {
  constructor(cv, { stufe = 'ipad' } = {}) {
    this.cv = cv; this.st = { handy: { dpr: 1.5, sch: 1024, rad: 5, lod: 3.2, fig: 90, regen: 700, takt: 3 }, ipad: { dpr: 1.75, sch: 1536, rad: 7, lod: 4.5, fig: 160, regen: 1200, takt: 2 }, pc: { dpr: 2, sch: 2048, rad: 9, lod: 6, fig: 260, regen: 2000, takt: 1 } }[stufe] || {};
    const gl = this.gl = cv.getContext('webgl2', { antialias: stufe !== 'handy', alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('kein WebGL2');
    this.skala = 1; this.reg = new Map(); this.info = { draws: 0, quads: 0 }; this.kam = { x: 16, z: 16, d: 95, yaw: 0.72, pitch: 0.86 }; this.cut = null; this.bild = 0; this.zeit = 0; this.kx = []; this.partikel = []; this.start();
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  start() {
    const gl = this.gl; this.P = { vox: this.prog(VS_VOX, FS_VOX), voxT: this.prog(VS_VOX, FS_TIEFE(true)), box: this.prog(VS_BOX, FS_BOX), boxT: this.prog(VS_BOX, FS_TIEFE(false)), him: this.prog(VS_HIM, FS_HIM), reg: this.prog(VS_REG, FS_REG) };
    const pal = new Float32Array(96 * 4); MAT.forEach((m, i) => { if (m) pal.set([...m.c.map((v) => Math.pow(v, 1.15)), m.art], i * 4); }); gl.useProgram(this.P.vox.p); gl.uniform4fv(this.P.vox.u.uPal, pal);
    this.ib = gl.createBuffer(); this.ibN = 0; this.index(60000); this.leer = gl.createVertexArray();
    // Würfel für Instanzen: Ursprung in der Mitte unten
    const w = []; for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, e = [[0, 0], [1, 0], [1, 1], [0, 1]], q = s ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of q) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s; p[u] = e[i][0]; p[v] = e[i][1]; n[a] = s ? 1 : -1; w.push(p[0] - 0.5, p[1], p[2] - 0.5, ...n); } }
    this.wb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.wb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(w), gl.STATIC_DRAW);
    this.fest = this.instanz(4096); this.blend = this.instanz(1500); this.statisch = this.instanz(1200); this.statR = -1;
    const n = this.st.sch; this.st.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.st.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.st.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.SM = new Float32Array(16);
  }
  index(q) { if (q <= this.ibN) return; const gl = this.gl, a = new Uint32Array(q * 6); for (let i = 0; i < q; i++) a.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.ibN = q; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); }
  instanz(max) {
    const gl = this.gl, I = { n: 0, max, d: new Float32Array(max * 12), vb: gl.createBuffer(), vao: gl.createVertexArray() }; gl.bindVertexArray(I.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.wb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, I.vb); gl.bufferData(gl.ARRAY_BUFFER, I.d.byteLength, gl.DYNAMIC_DRAW); let o = 0; for (const [l, s] of [[2, 3], [3, 3], [4, 2], [5, 4]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(l, 1); o += s * 4; } gl.bindVertexArray(null); return I;
  }
  box(I, x, y, z, sx, sy, sz, ry, rx, c, a = 1) { if (I.n >= I.max) return; const d = I.d; let o = I.n++ * 12; d[o++] = x; d[o++] = y; d[o++] = z; d[o++] = sx; d[o++] = sy; d[o++] = sz; d[o++] = ry; d[o++] = rx; d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o] = a; }
  // ---------- Regionen ----------
  netz(c, v) {
    const rx = Math.floor(c.cx / 4), rz = Math.floor(c.cz / 4), k = rx + ':' + rz; let r = this.reg.get(k); if (!r) { if (!v) return; r = { rx, rz, t: new Map(), n: 0, vb: null, vao: null, neu: true }; this.reg.set(k, r); } if (v && v.length) r.t.set(c.k, v); else r.t.delete(c.k); r.neu = true;
  }
  regionen() {
    const gl = this.gl, k = this.kam; let frei = 2; const l = [...this.reg.values()].filter((r) => r.neu).sort((a, b) => Math.hypot(a.rx * REG + 64 - k.x, a.rz * REG + 64 - k.z) - Math.hypot(b.rx * REG + 64 - k.x, b.rz * REG + 64 - k.z));
    for (const r of l) {
      if (!frei--) break; r.neu = false; let n = 0; for (const v of r.t.values()) n += v.length; if (!n) { if (r.vb) { gl.deleteBuffer(r.vb); gl.deleteVertexArray(r.vao); } this.reg.delete(r.rx + ':' + r.rz); continue; }
      this.index(Math.ceil(n / 32)); if (!r.vb) { r.vb = gl.createBuffer(); r.vao = gl.createVertexArray(); }
      gl.bindVertexArray(r.vao); gl.bindBuffer(gl.ARRAY_BUFFER, r.vb); if (n > (r.cap || 0) || n < r.cap / 3) { r.cap = Math.ceil(n * 1.2 / 32) * 32; gl.bufferData(gl.ARRAY_BUFFER, r.cap, gl.DYNAMIC_DRAW); } let o = 0; for (const v of r.t.values()) { gl.bufferSubData(gl.ARRAY_BUFFER, o, v); o += v.length; }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_BYTE, 8, 0); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 8, 4); gl.bindVertexArray(null); r.n = n / 32;
    }
  }
  sichtbar(r, m) {   // Region gegen den Bildausschnitt prüfen
    const x0 = r.rx * REG, z0 = r.rz * REG; const c = [0, 0, 0, 0, 0]; for (let i = 0; i < 8; i++) { const x = x0 + (i & 1) * REG, y = (i >> 2) * 90, z = z0 + (i >> 1 & 1) * REG, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], W = m[3] * x + m[7] * y + m[11] * z + m[15]; if (X < -W) c[0]++; if (X > W) c[1]++; if (Y < -W) c[2]++; if (Y > W) c[3]++; if (W < 0) c[4]++; } return !c.some((q) => q === 8);
  }
  // ---------- Kamera ----------
  matrizen() {
    const k = this.kam, as = this.cv.width / Math.max(1, this.cv.height), cp = Math.cos(k.pitch), sp = Math.sin(k.pitch); this.dir = [Math.sin(k.yaw) * cp, sp, Math.cos(k.yaw) * cp]; const ty = k.y || G0 + 2; this.eye = [k.x + this.dir[0] * k.d, ty + this.dir[1] * k.d, k.z + this.dir[2] * k.d];
    const fov = as < 1 ? 0.95 : 0.72; this.V = blick(this.eye, [k.x, ty, k.z], [0, 1, 0]); this.PM = persp(fov, as, Math.max(0.5, k.d * 0.02), 1100); this.VP = mul(this.PM, this.V); this.inv = inverse(this.VP);
  }
  strahl(px, py) { const r = this.cv.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = 1 - (py - r.top) / r.height * 2, q = (z) => { const m = this.inv, v = [0, 1, 2, 3].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]); return [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; }, a = q(-1), b = q(1); return { o: a, d: norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) }; }
  boden(px, py, y = G0) { const s = this.strahl(px, py); if (s.d[1] > -0.02) return null; const t = (y - s.o[1]) / s.d[1]; return [s.o[0] + s.d[0] * t, s.o[2] + s.d[2] * t]; }
  punkt(x, y, z) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * this.cv.clientWidth, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * this.cv.clientHeight]; }
  groesse() { const c = this.cv, d = Math.min(window.devicePixelRatio || 1, this.st.dpr) * this.skala, w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  // ---------- Licht ----------
  himmel(Z) {
    const h = Z.stunde, n = Z.nacht, wx = Z.S.wx, w = wx.wolken, a = (h - 6) / 13 * Math.PI, tag = h > 5.6 && h < 19.6, s = tag ? norm([Math.cos(a) * 0.9, Math.max(0.16, Math.sin(a)), 0.45]) : norm([-0.4, 0.8, 0.5]), mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), warm = tag ? Math.pow(1 - Math.max(0, Math.sin(a)), 2.2) : 0, bl = wx.st === 'Storm' && hash(Math.floor(this.zeit * 9), 5) < 0.012 ? 1.4 : 0;
    let sc = mix(mix([0.8, 0.73, 0.6], [0.98, 0.56, 0.3], warm), [0.3, 0.37, 0.56], n); sc = mix(sc, sc.map((v) => v * 0.28), w); let sky = mix(mix([0.46, 0.54, 0.66], [0.55, 0.47, 0.52], warm * 0.7), [0.27, 0.32, 0.5], n); sky = mix(sky, mix([0.6, 0.64, 0.7], [0.12, 0.14, 0.2], n), w * (0.7 - 0.45 * n)).map((v) => v + bl); const bod = mix([0.44, 0.41, 0.37], [0.17, 0.18, 0.27], n).map((v) => v * (1 - 0.25 * w) + bl);
    let fog = mix(mix([0.74, 0.86, 0.96], [0.98, 0.72, 0.5], warm * 0.8), [0.06, 0.08, 0.17], n); fog = mix(fog, mix([0.62, 0.67, 0.73], [0.07, 0.08, 0.12], n), w * 0.8); let zen = mix(mix([0.27, 0.53, 0.9], [0.38, 0.42, 0.7], warm), [0.02, 0.03, 0.1], n); zen = mix(zen, fog.map((v) => v * 0.85), w * 0.85);
    this.L = { s, sc, sky, bod, fog, zen, n, w };
  }
  setLicht(Pg, Z) { const gl = this.gl, u = Pg.u, L = this.L, R = this.st.rad * 32; gl.uniform3fv(u.uSun, L.s); gl.uniform3fv(u.uSunC, L.sc); gl.uniform3fv(u.uSkyC, L.sky); gl.uniform3fv(u.uBodC, L.bod); gl.uniform3fv(u.uFogC, L.fog); gl.uniform2f(u.uFog, this.kam.d + R * 0.35, this.kam.d + R * 0.98); gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uNacht, L.n); if (u.uNass) gl.uniform1f(u.uNass, Z.S.wx.nass); gl.uniform2f(u.uStadt, von(Z.S.r), bis(Z.S.r)); gl.uniform1i(u.uSch, 0); gl.uniformMatrix4fv(u.uSM, false, this.SM); gl.uniform1f(u.uSchAn, 1); }
  setCut(Pg) { const gl = this.gl, u = Pg.u, c = this.cut; if (!c) { gl.uniform2f(u.uCutY, 0, -1); return; } const sx = this.dir[0] > 0 ? 1 : -1, sz = this.dir[2] > 0 ? 1 : -1; gl.uniform4f(u.uCut, c.x0, c.z0, c.x0 + 16, c.z0 + 16); gl.uniform4f(u.uCutW, sx > 0 ? c.w[1] : c.w[0], sz > 0 ? c.w[3] : c.w[2], sx, sz); gl.uniform2f(u.uCutY, G0 + c.f * 4, G0 + c.f * 4 + 3); }
  ausgeblendet(x, y, z) { const c = this.cut; if (!c || x < c.x0 || z < c.z0 || x >= c.x0 + 16 || z >= c.z0 + 16) return false; if (y >= G0 + c.f * 4 + 3) return true; const sx = this.dir[0] > 0 ? 1 : -1, sz = this.dir[2] > 0 ? 1 : -1; return y > G0 + c.f * 4 && ((x - (sx > 0 ? c.w[1] : c.w[0])) * sx >= 0 || (z - (sz > 0 ? c.w[3] : c.w[2])) * sz >= 0); }

  // ---------- Bewegliches ----------
  person(I, x, y, z, d, look, geht, t, Z, o = {}) {
    const H = (k) => hash(look, k, 21), hemd = FARB[Math.floor(H(1) * FARB.length)], hose = HOSE[Math.floor(H(2) * HOSE.length)], haut = HAUT[Math.floor(H(3) * HAUT.length)], haar = HAAR[Math.floor(H(4) * HAAR.length)], g = 0.92 + H(5) * 0.16, s = Math.sin(d), c = Math.cos(d), sw = geht ? Math.sin(t * 9 + look) * 0.6 : 0, q = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    if (o.liegt) { this.box(I, x, y + 0.05, z, 0.5, 0.3, 1.7, d, 0, hemd); this.box(I, ...[q(0, 1)[0], y + 0.05, q(0, 1)[1]], 0.36, 0.36, 0.36, d, 0, haut); return; }
    for (const e of [-1, 1]) { const [a, b] = q(e * 0.14, 0); this.box(I, a, y + 0.72 * g, b, 0.2, -0.72 * g, 0.22, d, sw * e, hose); } this.box(I, x, y + 0.7 * g, z, 0.52, 0.62 * g, 0.3, d, 0, hemd);
    if (o.fern) { this.box(I, x, y + 1.33 * g, z, 0.36, 0.4, 0.36, d, 0, haut); return; }
    for (const e of [-1, 1]) { const [a, b] = q(e * 0.35, 0); this.box(I, a, y + 1.3 * g, b, 0.15, -0.58 * g, 0.18, d, e > 0 && o.schirm ? -2.4 : -sw * e, hemd); } this.box(I, x, y + 1.34 * g, z, 0.38, 0.36, 0.38, d, 0, haut); this.box(I, x, y + 1.62 * g, z, 0.42, 0.16, 0.42, d, 0, haar); const [hx, hz] = q(0, -0.12); this.box(I, hx, y + 1.42 * g, hz, 0.42, 0.24, 0.2, d, 0, haar);
    if (o.schirm) { const [a, b] = q(0.3, 0.15); this.box(I, a, y + 1.3, b, 0.05, 1, 0.05, d, 0, GRAU); this.box(I, a, y + 2.25, b, 1.25, 0.12, 1.25, d, 0, FARB[(look >>> 2) % FARB.length]); this.box(I, a, y + 2.36, b, 0.7, 0.12, 0.7, d, 0, FARB[(look >>> 2) % FARB.length]); }
  }
  auto(I, f, t, n) {
    const T = TYP[f.typ], s = Math.sin(f.d), c = Math.cos(f.d), y = G0, l = T.l, B = (a, h, b, sx, sy, sz, col, e = 1) => this.box(I, f.x + a * c + b * s, y + h, f.z - a * s + b * c, sx, sy, sz, f.d, 0, col, e), w = 1.8, lk = f.typ === 'lkw', fw = f.typ === 'feuer', rw = f.typ === 'rettung', col = lk ? [[0.93, 0.6, 0.16], [0.3, 0.55, 0.85], [0.35, 0.68, 0.42], [0.88, 0.86, 0.8]][f.farbe & 3] : fw ? [0.82, 0.13, 0.1] : rw ? [0.95, 0.95, 0.93] : AUTO[(f.farbe >>> 0) % AUTO.length];
    for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * 0.82, 0, b * l * 0.31, 0.3, 0.66, 0.68, SCHW);
    if (lk || fw) { B(0, 0.4, l / 2 - 0.95, w, 1.7, 1.8, col); B(0, 1.2, l / 2 - 0.08, w - 0.2, 0.7, 0.1, GLAS); B(0, 0.4, -0.95, w + 0.1, 0.25, l - 2.1, GRAU); if (fw) { B(0, 0.6, -0.95, w + 0.05, 1.5, l - 2.2, col); B(0, 1.2, -0.95, w + 0.1, 0.22, l - 2.4, WEISS); B(0, 2.15, -0.8, 0.7, 0.2, l - 2, [0.8, 0.82, 0.85]); } else if (f.last && f.last.mat != null) { B(0, 0.65, -0.95, w, 0.5, l - 2.3, col); B(0, 0.9, -0.95, w - 0.3, 0.7, l - 2.7, MAT[[M.beton, M.ziegel, M.stahl, M.holz, M.glas][f.last.mat]].c); } else { B(0, 0.65, -0.95, w + 0.08, 1.9, l - 2.3, f.last ? WEISS : [0.82, 0.83, 0.85]); if (f.last) B(0, 1.2, -0.95, w + 0.14, 0.5, l - 3.4, MAT[M.ware].c); } }
    else if (rw) { B(0, 0.35, 0, w, 0.9, l, col); B(0, 1.25, -0.5, w, 0.9, l - 1.2, col); B(0, 1.25, l / 2 - 0.95, w - 0.15, 0.7, 0.8, GLAS); B(0, 0.95, 0, w + 0.05, 0.25, l - 0.2, [0.85, 0.15, 0.12]); }
    else { const k = (f.farbe >>> 3) % 3; B(0, 0.32, 0, w, 0.62, l, col); B(0, 0.94, k === 1 ? -0.5 : -0.2, w - 0.2, 0.6, k === 1 ? l * 0.62 : l * 0.46, GLAS); B(0, 1.5, k === 1 ? -0.5 : -0.2, w - 0.25, 0.1, k === 1 ? l * 0.58 : l * 0.4, col); }
    const an = t * 3 % 1 < 0.5, v = lk || fw ? 0.75 : 0.62; for (const a of [-1, 1]) { B(a * 0.62, v, l / 2 + 0.02, 0.36, 0.2, 0.08, [1, 0.96, 0.8], n > 0.3 ? 2 : 1.2); B(a * 0.62, v, -l / 2 - 0.02, 0.36, 0.2, 0.08, f.brems ? [1, 0.12, 0.08] : [0.5, 0.05, 0.05], f.brems ? 2 : 1 + n * 0.5); if (an && (f.warn || f.blink === (a < 0 ? 1 : -1))) { for (const e of [1, -1]) B(a * 0.86, v, e * (l / 2 - 0.05), 0.16, 0.2, 0.2, [1, 0.6, 0.05], 2); } }
    if (f.sirene) { const q = t * 5 % 1 < 0.5; for (const a of [-1, 1]) B(a * 0.45, lk || fw ? 2.35 : 2.15, l / 2 - 1.1, 0.5, 0.28, 0.4, [0.15, 0.4, 1], (a > 0) === q ? 2 : 1); }
    if (n > 0.3 && f.v > -1) { const A = 0.16 * n; this.box(this.blend, f.x + s * (l / 2 + 3.4), y + 0.06, f.z + c * (l / 2 + 3.4), 2.3, 0.02, 6.4, f.d, 0, [1, 0.92, 0.66], A); }
  }
  kran(I, b, s, t) {   // Baukran: dreht sich nur, wenn wirklich gebaut wird
    const h = G0 + ARTEN[b.art].st * 4 + 9, x = s.x0 + 14.5, z = s.z0 + (s.pz ? 1.5 : 14.5), G = [0.95, 0.72, 0.12], w = b.kran = (b.kran || 0) + (b.pause ? 0 : 0.006), n = Math.sin(w) * 0.9 + (s.pz ? 0.75 : 2.4) + Math.PI, sx = Math.sin(n), sz = Math.cos(n);
    this.box(I, x, G0, z, 1, h - G0, 1, 0, 0, G); for (let y = G0 + 1; y < h; y += 2) this.box(I, x, y, z, 1.08, 0.25, 1.08, 0, 0, [0.6, 0.42, 0.06]); this.box(I, x + sx * 5, h, z + sz * 5, 0.7, 0.7, 15, n, 0, G); this.box(I, x - sx * 3.4, h - 0.9, z - sz * 3.4, 1.4, 1.5, 1.6, n, 0, GRAU); this.box(I, x, h + 0.6, z, 0.8, 1.6, 0.8, n, 0, G);
    const k = 7 + Math.sin(w * 1.7) * 3.5, tief = 4 + Math.sin(w * 2.6) * 3; this.box(I, x + sx * k, h - tief, z + sz * k, 0.08, tief, 0.08, 0, 0, SCHW); this.box(I, x + sx * k, h - tief - 0.7, z + sz * k, 1.6, 0.7, 0.8, n, 0, MAT[b.ph === 5 ? M.ziegel : b.ph === 6 ? M.holz : M.stahl].c);
  }
  fest_(r) {   // Laternen und Ampelmasten: ändern sich nur mit der Stadtgröße
    const I = this.statisch; if (this.statR === r) return; this.statR = r; if (I.max < (2 * r + 1) ** 2 * 12) { this.statisch = this.instanz((2 * r + 1) ** 2 * 12); } const J = this.statisch; J.n = 0;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const [x, z, dx, dz] of [[16, -1.8, 0, -1], [16, 33.8, 0, 1], [-1.8, 16, -1, 0], [33.8, 16, 1, 0]]) { const X = i * P + x, Z = j * P + z; this.box(J, X, G0, Z, 0.24, 5.4, 0.24, 0, 0, [0.2, 0.23, 0.28]); this.box(J, X + dx * 0.7, G0 + 5.2, Z + dz * 0.7, dx ? 1.7 : 0.3, 0.2, dz ? 1.7 : 0.3, 0, 0, [0.2, 0.23, 0.28]); this.box(J, X + dx * 1.2, G0 + 5.02, Z + dz * 1.2, dx ? 0.8 : 0.4, 0.18, dz ? 0.8 : 0.4, 0, 0, [1, 0.88, 0.6], 1.9); }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, J.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, J.d.subarray(0, J.n * 12));
  }
  sammle(Z, welt, koerper, ui) {
    const I = this.fest, B = this.blend, k = this.kam, S = Z.S, t = this.zeit, n = this.L.n, r = S.r, weit = Math.min(230, 60 + k.d * 1.1), nah = 26 + k.d * 0.5; I.n = 0; B.n = 0; this.fest_(r);
    const da = (x, z, w) => { const dx = x - k.x, dz = z - k.z; return dx * dx + dz * dz < w * w; };
    for (const f of S.fz) if (da(f.x, f.z, weit)) this.auto(I, f, t, n);
    // Personen draußen, dazu die im angeschauten Stockwerk
    const N = S.npc, cut = this.cut; let zahl = 0; this.leuteBild = []; for (let i = 0; i < N.n && zahl < this.st.fig; i++) { if (!N.an[i]) continue; if (N.wo[i] === 0) { if (!da(N.x[i], N.z[i], weit)) continue; const g = N.pf[i] && (N.pi[i] + 1) * 3 < N.pf[i].length; this.person(I, N.x[i], G0, N.z[i], N.d[i], N.look[i], g, t, Z, { schirm: S.wx.regen > 0.25 && hash(N.look[i], 9) < 0.8, fern: !da(N.x[i], N.z[i], nah) }); this.leuteBild.push([i, N.x[i], G0 + 1, N.z[i]]); zahl++; }
      else if (cut && N.haus[i] === cut.id && N.wo[i] !== 4) { const q = this.innen(Z, i, cut); if (!q || q[3] !== cut.f) continue; this.person(I, q[0], q[1], q[2], q[4], N.look[i], q[5], t, Z, { liegt: N.wo[i] === 5 || (N.st[i] === 7 && N.wo[i] === 1) }); this.leuteBild.push([i, q[0], q[1] + 1, q[2]]); zahl++; } }
    this.bildLeute = zahl;
    for (const key in S.haeuser) {
      const b = S.haeuser[key], s = slotVon(key), mx = s.x0 + 8, mz = s.z0 + 8; if (!da(mx, mz, weit + 20)) continue; const vz = s.pz ? s.z0 + 15.4 : s.z0 + 0.6;
      if (b.ph >= 3 && b.ph < 7 && ARTEN[b.art].st) this.kran(I, b, s, t);
      if (b.ph === 2) { const a = Math.sin(t * 0.8) * 0.7; this.box(I, s.x0 + 12.5, G0, vz + (s.pz ? -2 : 2), 1.8, 0.6, 2.6, 0, 0, SCHW); this.box(I, s.x0 + 12.5, G0 + 0.6, vz + (s.pz ? -2 : 2), 1.7, 1.2, 1.8, b.pause ? 0 : a, 0, [0.95, 0.7, 0.1]); this.box(I, s.x0 + 11, G0 + 1, vz + (s.pz ? -3.2 : 3.2), 0.4, 0.4, 3.2, b.pause ? 0.6 : a + 0.6, 0.35, [0.95, 0.7, 0.1]); }
      if (b.ph > 0 && b.ph < 8 && !b.pause) for (let i = 0; i < 3; i++) { const u = t * 0.35 + i * 2.1 + b.id, a = 2 + 11 * Math.abs((u * 0.3 + i * 0.37) % 2 - 1); this.person(I, s.x0 + a, G0 + (b.ph > 3 ? 0 : 0), i < 2 ? vz + (s.pz ? -1 : 1) : s.z0 + 14, i & 1 ? 1.57 : -1.57, 4000 + i + b.id * 7, true, t * 0.7, Z); this.box(I, s.x0 + a, G0 + 1.66, i < 2 ? vz + (s.pz ? -1 : 1) : s.z0 + 14, 0.5, 0.2, 0.5, 0, 0, [1, 0.82, 0.1]); }
      if (b.ph === 8 && (b.verkauf || (b.besitz === 'du' && ARTEN[b.art].wohn && !b.miete))) { const c = b.verkauf ? [0.16, 0.68, 0.36] : [0.18, 0.46, 0.92]; this.box(I, s.x0 + 3.2, G0, vz, 0.18, 2.6, 0.18, 0, 0, [0.35, 0.25, 0.16]); this.box(I, s.x0 + 3.2, G0 + 1.5, vz, 2.6, 1.3, 0.24, 0, 0, c, 1.25); this.box(I, s.x0 + 3.2, G0 + 1.9, vz, 1.8, 0.2, 0.3, 0, 0, WEISS); this.box(I, s.x0 + 3.2, G0 + 2.3, vz, 1.8, 0.2, 0.3, 0, 0, WEISS); }
      if (b.feuer > 0) { const h = ARTEN[b.art].st * 4 + 2, m = Math.floor(24 + b.feuer * 60); for (let i = 0; i < m; i++) { const u = hash(i, b.id), v = (t * (0.5 + u * 0.5) + u * 9) % 1, x = s.x0 + 1.5 + hash(i, b.id, 2) * 13, z = s.z0 + 1.5 + hash(i, b.id, 3) * 13, g = (1 - v) * (0.9 + u * 1.3); this.box(I, x, G0 + hash(i, b.id, 4) * h + v * 3, z, g, g, g, u * 6, 0, v < 0.4 ? [1, 0.8, 0.25] : [1, 0.42, 0.08], 2); } for (let i = 0; i < 14; i++) { const v = (t * 0.16 + i / 14) % 1, g = 1 + v * 4; this.box(B, s.x0 + 8 + Math.sin(i * 2 + t * 0.5) * 2 + v * 7, G0 + h + v * 24, s.z0 + 8 + Math.cos(i * 3) * 2, g, g, g, i, 0, [0.16, 0.15, 0.16], 0.55 * (1 - v)); } }
      if ((b.art === 'fabrik' || b.art === 'werk') && b.ph === 8 && b.dienst) { const X = s.x0 + 2, zz = s.pz ? s.z0 + 3 : s.z0 + 12; for (const x of [X + 1, X + 4]) for (let i = 0; i < 5; i++) { const v = (t * 0.13 + i / 5 + x) % 1, g = 0.9 + v * 2.4; this.box(B, x + v * 6, G0 + 17 + v * 12, zz, g, g, g, i, 0, n > 0.5 ? [0.3, 0.31, 0.36] : [0.86, 0.87, 0.9], 0.4 * (1 - v)); } }
    }
    for (const f of S.fz) if (f.loescht) { const b = S.haeuser[f.ziel]; if (!b) continue; const s = slotVon(b.key); for (let i = 0; i < 22; i++) { const v = (t * 1.5 + i / 22) % 1, x = f.x + (s.x0 + 8 - f.x) * v, z = f.z + (s.z0 + 8 - f.z) * v; this.box(B, x, G0 + 2.4 + Math.sin(v * Math.PI) * 6 + v * 3, z, 0.35, 0.35, 0.35, i, 0, [0.7, 0.88, 1], 0.7); } }
    if (cut) { const b = Z.haus(cut.id); if (b && b.lift) { const s = slotVon(b.key), x = s.x0 + 11, z = s.pz ? s.z0 + 4 : s.z0 + 12; if (Math.abs(b.lift.h - cut.f) < 0.9) this.box(I, x, G0 + b.lift.h * 4 - 0.1, z, 1.7, 0.16, 1.7, 0, 0, [0.95, 0.8, 0.35], 1.4); } }
    // Ampeln in der Nähe
    const ai = Math.round((k.x - 38) / P), aj = Math.round((k.z - 38) / P), w = Math.ceil(Math.min(weit, 130) / P); for (let i = Math.max(-r - 1, ai - w); i <= Math.min(r, ai + w); i++) for (let j = Math.max(-r - 1, aj - w); j <= Math.min(r, aj + w); j++) { const kn = knoten(i, j), x = kX(kn, r), z = kZ(kn), nb = nachbarn(kn, r); for (let d = 0; d < 4; d++) { const dx = [1, 0, -1, 0][d], dz = [0, 1, 0, -1][d]; if (!nb.some((q) => Math.sign(Math.round(kX(q, r) - x)) === -dx && Math.sign(Math.round(kZ(q) - z)) === -dz)) continue; const px = x - dx * 6.6 - dz * 4.4, pz = z - dz * 6.6 + dx * 4.4, a = ampel(kn, S.t, d); this.box(I, px, G0, pz, 0.2, 3.4, 0.2, 0, 0, SCHW); this.box(I, px, G0 + 3, pz, 0.5, 1.4, 0.5, 0, 0, SCHW); const Y = [4, 3.55, 3.1][a], c = [[1, 0.15, 0.1], [1, 0.75, 0.1], [0.2, 1, 0.4]][a]; this.box(I, px - dx * 0.24, G0 + Y, pz - dz * 0.24, 0.34, 0.34, 0.34, 0, 0, c, 2); if (d === 0) this.box(I, px, G0 + 2.2, pz, 0.44, 0.5, 0.44, 0, 0, fussGruen(kn, S.t) ? [0.2, 1, 0.4] : [0.9, 0.15, 0.1], 2); } }
    for (let i = 0; i < koerper.n; i++) { const g = koerper.g[i]; this.box(I, koerper.x[i], koerper.y[i], koerper.z[i], g, g, g, i, 0, (MAT[koerper.m[i]] || MAT[M.beton]).c); }
    if (ui.wahl) { const s = slotVon(ui.wahl), c = ui.farbe || [1, 0.85, 0.25], a = 0.5 + 0.2 * Math.sin(t * 4); for (const [x, z, sx, sz] of [[8, 0, 16.4, 0.4], [8, 16, 16.4, 0.4], [0, 8, 0.4, 16.4], [16, 8, 0.4, 16.4]]) this.box(B, s.x0 + x, G0 + 0.05, s.z0 + z, sx, 0.5, sz, 0, 0, c, a + 0.2); if (ui.flaeche) this.box(B, s.x0 + 8, G0 + 0.05, s.z0 + 8, 16, 0.1, 16, 0, 0, c, 0.3); }
    if (ui.flaechen) for (const [x, z, sx, sz, hh, c, a] of ui.flaechen) if (da(x, z, weit + 40)) this.box(B, x, G0 + 0.05, z, sx, hh, sz, 0, 0, c, a);   // farbige Karten (planer.js)
    if (ui.frei) for (const key of ui.frei) { const s = slotVon(key); if (da(s.x0 + 8, s.z0 + 8, weit)) this.box(B, s.x0 + 8, G0 + 0.05, s.z0 + 8, 15, 0.12, 15, 0, 0, [0.35, 1, 0.5], 0.26 + 0.08 * Math.sin(t * 3)); }
    const gl = this.gl; for (const Q of [I, B]) if (Q.n) { gl.bindBuffer(gl.ARRAY_BUFFER, Q.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Q.d.subarray(0, Q.n * 12)); }
  }
  innen(Z, i, cut) {   // Standort einer Person im Haus: [x, y, z, Stock, Drehung, geht]
    const N = Z.S.npc, b = Z.haus(cut.id), s = slotVon(b.key); if (!b) return null; const zf = (v) => (s.pz ? s.z0 + 16 - v : s.z0 + v), l = N.look[i];
    if (N.wo[i] === 3) { const e = b.lift.drin.findIndex((q) => q[0] === i); return [s.x0 + 10.7 + (e & 1) * 0.6, G0 + b.lift.h * 4 + 0.06, zf(11.7 + (e >> 1) * 0.6), Math.round(b.lift.h), Math.PI, false]; }
    if (N.wo[i] === 2) { const e = b.lift.warte.findIndex((q) => q[0] === i), f = Math.round(N.fl[i]); return [s.x0 + 10.6 + (e % 3) * 0.7, G0 + f * 4, zf(9.2 - Math.floor(e / 3) * 0.8), f, s.pz ? Math.PI : 0, false]; }
    const t = this.zeit * 0.12 + l, f = Math.round(N.fl[i]), a = Math.floor(t), u = Math.min(1, (t - a) * 6), p = (k, q) => 3.5 + hash(l, k, q) * (q ? 5 : 7), x = p(a, 0) + (p(a + 1, 0) - p(a, 0)) * u, z = p(a, 1) + (p(a + 1, 1) - p(a, 1)) * u; return [s.x0 + x, G0 + f * 4, zf(z), f, Math.atan2(p(a + 1, 0) - p(a, 0), (p(a + 1, 1) - p(a, 1)) * (s.pz ? -1 : 1)), u < 1 && N.st[i] !== 7];
  }
  // ---------- Bild ----------
  male(Z, welt, koerper, dt, ui = {}) {
    const gl = this.gl; this.bild++; this.zeit += dt; this.groesse(); this.matrizen(); this.himmel(Z); this.regionen(); this.sammle(Z, welt, koerper, ui); this.info.draws = 0; this.info.quads = 0; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const regs = [...this.reg.values()].filter((r) => r.n), boxen = (Pg) => { gl.useProgram(Pg.p); for (const I of [this.statisch, this.fest]) if (I.n) { gl.bindVertexArray(I.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, I.n); this.info.draws++; } };
    // Schatten: ein Ausschnitt um den Blickpunkt, auf ganze Texel gerastet (sonst flimmert es)
    if (this.bild % this.st.takt === 1 || this.st.takt === 1 || this.cut !== this.altCut) {
      this.altCut = this.cut; const R = Math.min(150, 26 + this.kam.d * 0.85), n = this.st.sch, k = this.kam, s = this.L.s, u = 2 * R / n; let V = blick([s[0] * 200, s[1] * 200, s[2] * 200], [0, 0, 0], [0, 1, 0]); const lx = V[0] * k.x + V[4] * G0 + V[8] * k.z, ly = V[1] * k.x + V[5] * G0 + V[9] * k.z, lz = V[2] * k.x + V[6] * G0 + V[10] * k.z; V[12] = -Math.round(lx / u) * u; V[13] = -Math.round(ly / u) * u; V[14] = -lz - 200; this.SM = mul(ortho(R, 20, 420), V);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); const Pg = this.P.voxT; gl.useProgram(Pg.p); gl.uniformMatrix4fv(Pg.u.uVP, false, this.SM); this.setCut(Pg);
      for (const r of regs) if (this.sichtbar(r, this.SM)) { gl.uniform3f(Pg.u.uO, r.rx * REG, 0, r.rz * REG); gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, r.n * 6, gl.UNSIGNED_INT, 0); this.info.draws++; } gl.useProgram(this.P.boxT.p); gl.uniformMatrix4fv(this.P.boxT.u.uVP, false, this.SM); boxen(this.P.boxT); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(...this.L.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.st.tex);
    const V = this.P.vox; gl.useProgram(V.p); gl.uniformMatrix4fv(V.u.uVP, false, this.VP); this.setLicht(V, Z); this.setCut(V); gl.uniform1f(V.u.uZeit, this.zeit); gl.uniform1f(V.u.uFein, 1); if (this.cut) gl.disable(gl.CULL_FACE);
    for (const r of regs.sort((a, b) => (a.rx - b.rx) * -Math.sign(this.dir[0]) + (a.rz - b.rz) * -Math.sign(this.dir[2]))) if (this.sichtbar(r, this.VP)) { gl.uniform3f(V.u.uO, r.rx * REG, 0, r.rz * REG); gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, r.n * 6, gl.UNSIGNED_INT, 0); this.info.draws++; this.info.quads += r.n; } gl.enable(gl.CULL_FACE);
    const X = this.P.box; gl.useProgram(X.p); gl.uniformMatrix4fv(X.u.uVP, false, this.VP); this.setLicht(X, Z); gl.uniform1f(X.u.uBlend, 0); gl.disable(gl.CULL_FACE); boxen(X); gl.enable(gl.CULL_FACE);
    const H = this.P.him; gl.useProgram(H.p); gl.depthFunc(gl.LEQUAL); gl.uniformMatrix4fv(H.u.uInv, false, this.inv); gl.uniform3fv(H.u.uFogC, this.L.fog); gl.uniform3fv(H.u.uZen, this.L.zen); gl.uniform3fv(H.u.uSun, this.L.s); gl.uniform3fv(H.u.uSunC, this.L.sc); gl.uniform1f(H.u.uNacht, this.L.n); gl.uniform1f(H.u.uWolk, this.L.w); gl.uniform1f(H.u.uZeit, this.zeit); gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3); this.info.draws++;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (this.blend.n) { gl.useProgram(X.p); gl.uniform1f(X.u.uBlend, 1); gl.bindVertexArray(this.blend.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.blend.n); this.info.draws++; }
    const rg = Z.S.wx.regen; if (rg > 0.02) { const Q = this.P.reg, d = Math.min(110, 30 + this.kam.d * 0.7); gl.useProgram(Q.p); gl.uniformMatrix4fv(Q.u.uVP, false, this.VP); gl.uniform3f(Q.u.uM, this.kam.x + this.dir[0] * this.kam.d * 0.3, G0, this.kam.z + this.dir[2] * this.kam.d * 0.3); gl.uniform1f(Q.u.uZeit, this.zeit); gl.uniform2f(Q.u.uG, d, d * 0.75); gl.uniform1f(Q.u.uK, Math.min(1, rg * 1.2)); gl.bindVertexArray(this.leer); gl.drawArrays(gl.LINES, 0, Math.floor(this.st.regen * rg) * 2); this.info.draws++; }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  ende() { const e = this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
}
const c3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const FARB = ['#d8433b', '#2f6fc4', '#34a05b', '#f0b429', '#8a55c9', '#ef7d2a', '#f4f1ea', '#2b2f3a', '#4fb3c9', '#e87fa5'].map(c3), HOSE = ['#2b3a5c', '#3a3a40', '#6b5b45', '#26262b', '#506a86'].map(c3), HAUT = ['#f5d1b3', '#dba982', '#a97550', '#734b30'].map(c3), HAAR = ['#3b2618', '#17130f', '#a8743a', '#6b6b70', '#8c3b20', '#e0c070'].map(c3), AUTO = ['#d8433b', '#2f6fc4', '#f4f4f2', '#2b2f3a', '#f0b429', '#34a05b', '#9aa3ad', '#7a3fa8', '#ef7d2a'].map(c3), SCHW = c3('#22252c'), GRAU = c3('#6d7683'), WEISS = c3('#f4f4f2'), GLAS = c3('#31465c');
function inverse(m) { const o = new Float32Array(16), a = Array.from(m), b = []; b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6]; b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
  o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; }
export { TIEF, BLOCK, mod };
