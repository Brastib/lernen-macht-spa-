// Erzbomber – Tag und Nacht (ab 3.9): Uhr, Sonnen- und Mondbahn, Lichtfarben, Himmel, Lichtkegel und Lichtkarte der Laternen.
// Gezeichnet wird in erzbomber.js; hier stehen nur Rechnung und Shader. Ein Tag dauert DAY_LEN Sekunden Spielzeit (S.st.play),
// deshalb braucht der Spielstand kein neues Feld. p = 0…1: 0 Sonnenaufgang · 0,38 Mittag · 0,76 Sonnenuntergang · danach Nacht.
export const DAY_LEN = 600, SUNSET = 0.76, START = 0.14;   // neue Spieler beginnen am Morgen
const cl = (x) => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lumF = (c) => 0.3 + 0.7 * Math.min(1, (c[0] + c[1] + c[2]) / 2.4);   // dunkle Minen (Lava, All) bekommen auch einen dunkleren Abend
const dirOf = (el, az) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
const AZ0 = Math.atan2(0.35, 0.45), DEG = Math.PI / 180;

// Licht: S = Farbe im Schatten, L = Farbe in der Sonne (Tag = genau die Werte aus 2.97)
const LT = { day: [[0.56, 0.6, 0.74], [1.05, 1.02, 0.96]], dawn: [[0.5, 0.5, 0.68], [1.14, 0.92, 0.78]], dusk: [[0.5, 0.45, 0.64], [1.18, 0.84, 0.6]], night: [[0.27, 0.33, 0.56], [0.46, 0.56, 0.86]] };

export const clockP = (play) => ((play / DAY_LEN + START) % 1 + 1) % 1;

// Zustand des Himmels. fix = Tageszeit steht still (Schalter aus oder Ruhig-Modus) → exakt das Aussehen bis 3.8
export function dayState(p, sky, fog, fix) {
  if (fix) { const l = Math.hypot(0.45, 0.8, 0.35), s = [0.45 / l, 0.8 / l, 0.35 / l]; return { p: 0.38, sun: s, disc: s, moon: [0, -1, 0], st: 1, S: LT.day[0], L: LT.day[1], top: sky[0], bot: sky[1], fog, night: 0, lamp: 0, win: [0, 0, 0], warm: 0 }; }
  const a = p / SUNSET, el = (58 * Math.sin(Math.PI * Math.min(1, a)) - 4) * DEG, az = AZ0 - 1.35 + 2.7 * Math.min(1, a);
  const q = cl((p - SUNSET) / (1 - SUNSET)), mel = (54 * Math.sin(Math.PI * q) - 4) * DEG, maz = AZ0 - 1.1 + 2.2 * q, isNight = p > SUNSET;
  const day = p < 0.45 ? ss(0.02, 0.13, p) : 1 - ss(0.58, 0.7, p), night = p < 0.45 ? 1 - ss(0, 0.05, p) : ss(0.7, 0.79, p), gold = Math.max(0, 1 - day - night), gk = p < 0.45 ? 'dawn' : 'dusk';
  const m3 = (d, g, n) => d.map((v, i) => v * day + g[i] * gold + n[i] * night);
  const fg = lumF(sky[1]), gt = gk === 'dawn' ? [[0.4, 0.46, 0.72], [1, 0.76, 0.6]] : [[0.36, 0.32, 0.6], [1, 0.6, 0.36]];
  const gTop = mix(sky[0], gt[0].map((v) => v * fg), 0.62), gBot = mix(sky[1], gt[1].map((v) => v * fg), 0.72), gFog = mix(fog, gt[1].map((v) => v * fg * 0.92), 0.55);
  const nTop = sky[0].map((v, i) => v * 0.07 + [0.012, 0.02, 0.06][i]), nBot = sky[1].map((v, i) => v * 0.12 + [0.03, 0.055, 0.15][i]), nFog = fog.map((v, i) => v * 0.13 + [0.03, 0.05, 0.13][i]);
  return {
    p, S: m3(LT.day[0], LT[gk][0], LT.night[0]), L: m3(LT.day[1], LT[gk][1], LT.night[1]),
    // Lichtrichtung: tief stehende Sonne wirft höchstens 2,2-fach lange Schatten; beim Wechsel Sonne ↔ Mond ist die Schattenstärke 0
    sun: isNight ? dirOf(Math.max(30 * DEG, mel), maz) : dirOf(Math.max(24 * DEG, el), az), st: isNight ? ss(1 * DEG, 20 * DEG, mel) * 0.85 : ss(0, 13 * DEG, el),
    disc: dirOf(isNight ? -0.4 : el, az), moon: dirOf(isNight ? mel : -0.4, maz),
    top: m3(sky[0], gTop, nTop), bot: m3(sky[1], gBot, nBot), fog: m3(fog, gFog, nFog), night, warm: gold,
    lamp: p < 0.45 ? 1 - ss(0.015, 0.05, p) : ss(0.66, 0.715, p),   // Laternen und Autolichter
    win: p < 0.45 ? [p < 0.06 ? 1 : 0, 1, p / 0.05] : [cl((p - 0.64) / 0.13), cl((p - 0.8) / 0.17), 0],   // Fenster: gehen nacheinander an, nachts nach und nach aus, der Rest am Morgen
  };
}

// Gemeinsame Licht-Uniforms (kommt in GLSL_SH, also in jeden Shader)
export const GLSL_DAY = `
uniform float uSt; uniform vec3 uSC; uniform vec3 uLC;
vec3 grade(vec3 c,float sh){ c*=mix(uSC,uLC,sh); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.06); return c; }
float lightOf(float nd,float sh,float back){ return mix(.5,mix(back,mix(.32,1.,sh),smoothstep(0.,.3,nd)),uSt); }`;

// Fenster (Alpha 10…249 = Nummer des Fensters, siehe tools/city_voxel.py): jedes hat eigene An- und Ausschaltzeit und Lichtfarbe
export const GLSL_WIN = `
uniform vec3 uWin; uniform float uLamp;
float winOn(float id){ float t=fract(id*.61803), t2=fract(id*.38197+.31), t3=fract(id*.7548+.17);
 return clamp((uWin.x-.02-t*.85)*30.,0.,1.)*clamp((t2*1.7+.06-uWin.y)*30.,0.,1.)*(1.-clamp((uWin.z-t)*30.,0.,1.))*step(t3,.8); }
vec3 winCol(float id,float g){ float c=fract(id*.41421); return (c<.07?vec3(.56,.78,1.):mix(vec3(1.,.74,.4),vec3(1.,.9,.66),c))*(.86+.34*g); }`;

// Himmel: ein Dreieck ganz hinten (nur dort gerechnet, wo sonst nichts ist). Sonne, Mond und Sterne im Würfel-Stil
export const VS_SKY = `#version 300 es
uniform vec3 uF; uniform vec3 uR; uniform vec3 uU; out vec3 vD;
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vD=uF+uR*p.x+uU*p.y; gl_Position=vec4(p,1.,1.); }`;
export const FS_SKY = `#version 300 es
precision highp float; in vec3 vD; uniform vec3 uTop; uniform vec3 uBot; uniform vec3 uFogC; uniform vec3 uDisc; uniform vec3 uMoon; uniform float uNight; uniform float uWarm; uniform float uTime; out vec4 o;
float H(vec3 p){ p=fract(p*vec3(.1031,.1137,.0973)); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec2 face(vec3 d,vec3 s){ vec3 r=normalize(cross(vec3(0.,1.,0.),s)), u=cross(s,r); return vec2(dot(d,r),dot(d,u))/max(dot(d,s),.001); }
void main(){ vec3 d=normalize(vD); vec3 c=mix(uBot,uTop,smoothstep(-.02,.5,d.y)); c=mix(uFogC,c,smoothstep(-.12,.02,d.y));
 float a=max(dot(d,uDisc),0.); c+=vec3(1.,.5,.2)*uWarm*pow(a,5.)*.4;
 if(uNight>.01&&d.y>-.05){ vec3 m=abs(d); vec3 q=d/max(m.x,max(m.y,m.z))*70.; vec3 g=floor(q), f=abs(fract(q)-.5); float n=H(g+7.);
  if(n>.991&&max(f.x,max(f.y,f.z))<.5) c+=vec3(.8,.88,1.)*uNight*smoothstep(-.02,.2,d.y)*(.35+.65*fract(n*913.))*(.75+.25*sin(uTime*1.5+n*4000.)); }
 if(dot(d,uDisc)>0.){ vec2 p=face(d,uDisc); float m=max(abs(p.x),abs(p.y)); c=mix(c,mix(vec3(1.,.97,.8),vec3(1.,.74,.38),uWarm),m<.06?1.:m<.085?.42:m<.115?.18:0.); }
 if(dot(d,uMoon)>0.){ vec2 p=face(d,uMoon); float m=max(abs(p.x),abs(p.y)); if(m<.05){ vec2 g=floor((p+.05)*80.); c=mix(vec3(.93,.95,1.),vec3(.7,.75,.86),step(.68,H(vec3(g,3.)))); } else if(m<.075) c+=vec3(.1,.13,.2); else if(m<.11) c+=vec3(.04,.055,.09); }
 o=vec4(c,1.); }`;

// Leuchten (additiv): Art 0 = Schein zur Kamera, 1 = Lichtkegel flach auf der Straße
export const GSTRIDE = 11;
export const VS_GLOW = `#version 300 es
layout(location=0) in vec3 iP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iC; uniform mat4 uVP; uniform vec3 uCR; uniform vec3 uCU; uniform vec3 uEye; uniform vec2 uFogR; out vec2 vQ; out vec3 vC; flat out float vK;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vK=iA.w; vec3 p; float d=distance(iP,uEye);
 if(iA.w>1.5){ vQ=q*2.-1.; p=iP+vec3(vQ.x*iA.x,0.,vQ.y*iA.x); } else if(iA.w<.5){ vQ=q*2.-1.; p=iP+(uCR*vQ.x+uCU*vQ.y)*iA.x+(uEye-iP)/d*.6; } else { vQ=vec2(q.x*2.-1.,q.y); float s=sin(iA.z), c=cos(iA.z), x=vQ.x*iA.x*(.3+.7*q.y), z=q.y*iA.y; p=iP+vec3(x*c+z*s,0.,-x*s+z*c); }
 float f=clamp((d-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); vC=iC.rgb*iC.a*(1.-f*f); gl_Position=uVP*vec4(p,1.); }`;
export const FS_GLOW = `#version 300 es
precision mediump float; in vec2 vQ; in vec3 vC; flat in float vK; out vec4 o;
void main(){ float k; if(vK>1.5){ float r=length(vQ); k=smoothstep(1.,.72,r)*(.75+.25*r); } else if(vK<.5){ float r=max(0.,1.-length(vQ)); k=r*r; } else { float x=1.-vQ.x*vQ.x; k=x*x*(1.-vQ.y)*(1.-vQ.y)*smoothstep(0.,.06,vQ.y); } o=vec4(vC*k,0.); }`;

// Schatten von Menschen, Hunden und Autos: das Modell selbst wird entlang der Lichtrichtung flach auf den Boden gedrückt.
// Farbe = genau das Verhältnis Schatten/Sonne der übrigen Welt; wo schon Hausschatten liegt, passiert nichts.
export const vsFlat = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP; uniform mat4 uM; uniform vec3 uSd; out vec3 vW;
void main(){ vec4 w=uM*vec4(aP/64.,1.); float h=max(w.y-uSd.y,0.); w.xz-=uSd.xz*h; w.y=uSd.y; vW=w.xyz; gl_Position=uVP*w; }`;
export const fsFlat = (sh) => `#version 300 es
precision highp float; in vec3 vW; ${sh}
uniform vec3 uEye; uniform vec2 uFogR; out vec4 o;
void main(){ vec3 r=mix(uSC,uLC,mix(.5,.32,uSt))/mix(uSC,uLC,mix(.5,1.,uSt)); float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(vec3(1.),r,shadowAt(vW)*(1.-f*f)),1.); }`;

// Lichtkarte von oben: Laternen und Schaufenster einmal eingerechnet, dann kostet Laternenlicht nur einen Texturzugriff je Pixel
export function lightMap(size, x0, z0, span, spots, innen = []) {   // innen = Rechtecke mit Raumlicht, stehen im Alpha-Wert
  const F = new Float32Array(size * size * 3), k = size / span;
  for (const s of spots) {
    const cx = (s.x - x0) * k, cz = (s.z - z0) * k, r = s.r * k;
    for (let j = Math.max(1, Math.floor(cz - r)); j <= Math.min(size - 2, cz + r); j++) for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(size - 2, cx + r); i++) {
      const d = ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (r * r); if (d >= 1) continue; const f = (1 - d) * (1 - d) * s.i, o = (j * size + i) * 3;
      F[o] += s.c[0] * f; F[o + 1] += s.c[1] * f; F[o + 2] += s.c[2] * f;
    }
  }
  const U = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) { for (let c = 0; c < 3; c++) U[i * 4 + c] = Math.min(255, F[i * 3 + c] * 127.5); U[i * 4 + 3] = 0; }
  for (const [a, b, c, d] of innen) for (let j = Math.max(0, Math.round((b - z0) * k)); j < Math.min(size, Math.round((d - z0) * k)); j++) for (let i = Math.max(0, Math.round((a - x0) * k)); i < Math.min(size, Math.round((c - x0) * k)); i++) U[(j * size + i) * 4 + 3] = 255;
  return U;
}
