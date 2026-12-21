// Erzbomber – Voxel-Bergbau mit Bomben (Spiele > Allein spielen).
// Bomben auf eine Voxel-Insel werfen, Erze unter der Erde freisprengen, im Rucksack sammeln,
// verkaufen, im Shop Upgrades, Power-ups und neue Minen kaufen, Aufträge erfüllen.
// Eigener kleiner WebGL2-Renderer (Chunks mit gebackenem Licht + Umgebungsverdeckung, Instanzen für Teilchen).
// Spielstand in localStorage (gErzSave), verdientes Geld insgesamt als Rekord (gErzBest).
import { h } from './ui.js';
import { store } from './sketch.js';

// ---------------- Welt ----------------
const W = 48, D = 48, H = 64, CS = 16, NCX = W / CS, NCY = H / CS, NCZ = D / CS;
const idx = (x, y, z) => x + z * W + y * W * D;
const rgb = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

const BL = [];
function bl(id, n, hex, hp, o = {}) { BL[id] = { id, n, c: rgb(hex), hp, glow: o.glow || 0, top: o.top ? rgb(o.top) : null, ore: null }; }
const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, DEEP = 4, BED = 5, SAND = 6, SSTONE = 7, SNOW = 8, ICE = 9, BASALT = 10, MAGMA = 11, CRYROCK = 12, WOOD = 13, LEAF = 14, CACTUS = 15, CRYSTAL = 16, PINE = 17, ASH = 18, CHEST = 29;
bl(GRASS, 'Gras', '#7a5434', 1.5, { top: '#5fb83f' });
bl(DIRT, 'Erde', '#7a5434', 1.5);
bl(STONE, 'Stein', '#8a8d93', 4);
bl(DEEP, 'Tiefgestein', '#4f535c', 8);
bl(BED, 'Grundfels', '#24262b', Infinity);
bl(SAND, 'Sand', '#e6c98a', 1.3);
bl(SSTONE, 'Sandstein', '#c99d62', 3.5);
bl(SNOW, 'Schnee', '#7a5434', 1.4, { top: '#f4f8ff' });
bl(ICE, 'Eis', '#a9dcf5', 2.5, { glow: 0.12 });
bl(BASALT, 'Basalt', '#3d3437', 5);
bl(MAGMA, 'Magma', '#ff6a1a', 4, { glow: 0.85 });
bl(CRYROCK, 'Kristallfels', '#5a4f86', 5);
bl(WOOD, 'Holz', '#8a5a32', 1.2);
bl(LEAF, 'Laub', '#3f9a3a', 0.6);
bl(CACTUS, 'Kaktus', '#4f9a3d', 0.8);
bl(CRYSTAL, 'Kristall', '#b48cff', 2, { glow: 0.7 });
bl(PINE, 'Tanne', '#2f6b45', 0.6, { top: '#eef4ff' });
bl(ASH, 'Asche', '#4b3c3c', 1.6, { top: '#3a3235' });
bl(CHEST, 'Schatztruhe', '#8a5a2b', 3, { glow: 0.2 });

const ORES = [
  { k: 'kohle', n: 'Kohle', id: 20, c: '#262320', v: 3, hp: 3, g: 0 },
  { k: 'kupfer', n: 'Kupfer', id: 21, c: '#e0793a', v: 7, hp: 4, g: 0.05 },
  { k: 'eisen', n: 'Eisen', id: 22, c: '#e2c3a4', v: 12, hp: 6, g: 0.05 },
  { k: 'silber', n: 'Silber', id: 23, c: '#eef3f9', v: 24, hp: 8, g: 0.18 },
  { k: 'gold', n: 'Gold', id: 24, c: '#ffd23a', v: 45, hp: 10, g: 0.3 },
  { k: 'rubin', n: 'Rubin', id: 25, c: '#ff2d55', v: 90, hp: 14, g: 0.4 },
  { k: 'smaragd', n: 'Smaragd', id: 26, c: '#2ee68a', v: 150, hp: 18, g: 0.45 },
  { k: 'diamant', n: 'Diamant', id: 27, c: '#86f3ff', v: 300, hp: 24, g: 0.6 },
  { k: 'stern', n: 'Sternenerz', id: 28, c: '#cf86ff', v: 700, hp: 32, g: 0.85 },
];
const OREK = {};
for (const o of ORES) { bl(o.id, o.n, o.c, o.hp, { glow: o.g }); BL[o.id].ore = o; OREK[o.k] = o; }

const MINES = [
  { n: 'Grünhügel', d: 'Sanfte Wiesen. Viel Kohle und Kupfer.', cost: 0, hp: 1, sky: ['#7cc4f5', '#e4f4ff'], fog: '#d6ecfa', tint: [1, 1, 1], surf: GRASS, sub: DIRT, subD: 4, stone: STONE, amp: 5, cave: 0.74, deco: 'tree', chests: 4,
    ores: [['kohle', 70, 0.35, 1], ['kupfer', 42, 0.2, 0.85], ['eisen', 22, 0.06, 0.6], ['silber', 8, 0.02, 0.35]] },
  { n: 'Sonnenwüste', d: 'Sandstein und Dünen. Silber und etwas Gold.', cost: 2500, hp: 1.8, sky: ['#f6a562', '#fff0d2'], fog: '#f7dfbd', tint: [1.04, 0.99, 0.92], surf: SAND, sub: SAND, subD: 5, stone: SSTONE, amp: 7, cave: 0.75, deco: 'cactus', chests: 5,
    ores: [['kupfer', 55, 0.3, 1], ['eisen', 40, 0.15, 0.9], ['silber', 22, 0.05, 0.6], ['gold', 10, 0.02, 0.35]] },
  { n: 'Frostgipfel', d: 'Schnee und Eis. Gold und erste Rubine.', cost: 15000, hp: 3.2, sky: ['#8fb2f0', '#f0f5ff'], fog: '#e2eafb', tint: [0.95, 0.99, 1.06], surf: SNOW, sub: DIRT, subD: 3, stone: STONE, amp: 9, cave: 0.73, deco: 'pine', chests: 5, ice: true,
    ores: [['eisen', 50, 0.3, 1], ['silber', 38, 0.15, 0.9], ['gold', 22, 0.05, 0.6], ['rubin', 9, 0.02, 0.35]] },
  { n: 'Glutkrater', d: 'Asche, Basalt, Magma. Rubine und Smaragde.', cost: 90000, hp: 5.5, sky: ['#2b1420', '#a24a33'], fog: '#5c2a2a', tint: [1.08, 0.92, 0.86], surf: ASH, sub: BASALT, subD: 3, stone: BASALT, amp: 6, cave: 0.72, deco: 'spike', chests: 6, magma: true,
    ores: [['silber', 45, 0.3, 1], ['gold', 36, 0.15, 0.9], ['rubin', 24, 0.05, 0.6], ['smaragd', 10, 0.02, 0.35]] },
  { n: 'Kristalltiefe', d: 'Leuchtende Kristalle. Diamanten und Sternenerz.', cost: 500000, hp: 9, sky: ['#120c2e', '#4d3590'], fog: '#2e2360', tint: [0.94, 0.92, 1.1], surf: CRYROCK, sub: CRYROCK, subD: 2, stone: CRYROCK, amp: 8, cave: 0.71, deco: 'crystal', chests: 7,
    ores: [['gold', 45, 0.3, 1], ['smaragd', 34, 0.15, 0.9], ['diamant', 20, 0.05, 0.6], ['stern', 8, 0.02, 0.3]] },
];

// ---------------- Shop-Daten ----------------
const UPS = [
  { k: 'dmg', n: 'Sprengkraft', d: 'Mehr Schaden – nötig für hartes Gestein in tiefen Minen.', max: 25, base: 40, g: 1.55, val: (l) => 5 * Math.pow(1.22, l), fmt: (v) => v.toFixed(1).replace('.', ',') },
  { k: 'rad', n: 'Explosionsradius', d: 'Größere Krater, mehr Erze pro Bombe.', max: 12, base: 60, g: 1.7, val: (l) => 2.6 + l * 0.3, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
  { k: 'mag', n: 'Bombenlager', d: 'Mehr Bomben auf Vorrat.', max: 10, base: 50, g: 1.6, val: (l) => 3 + l, fmt: (v) => v + ' Bomben' },
  { k: 'rel', n: 'Nachladen', d: 'Neue Bomben kommen schneller.', max: 14, base: 45, g: 1.55, val: (l) => 2.4 * Math.pow(0.86, l), fmt: (v) => v.toFixed(2).replace('.', ',') + ' s' },
  { k: 'bag', n: 'Rucksack', d: 'Mehr Platz für Erze. Ist er voll, gehen neue Erze verloren.', max: 15, base: 30, g: 1.5, val: (l) => Math.round(40 * Math.pow(1.45, l)), fmt: (v) => v + ' Erze' },
  { k: 'price', n: 'Händler', d: 'Jedes Erz bringt mehr Geld.', max: 10, base: 150, g: 1.9, val: (l) => 1 + l * 0.12, fmt: (v) => '+' + Math.round((v - 1) * 100) + ' %' },
  { k: 'luck', n: 'Glückspilz', d: 'Chance, dass ein Erz doppelt zählt.', max: 8, base: 120, g: 1.8, val: (l) => l * 0.07, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'chain', n: 'Kettenreaktion', d: 'Chance auf zwei kleine Nachexplosionen.', max: 8, base: 200, g: 1.85, val: (l) => l * 0.09, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'auto', n: 'Auto-Verkauf', d: 'Verkauft alles automatisch, sobald der Rucksack voll ist.', max: 1, base: 2500, g: 1, val: (l) => l, fmt: (v) => (v ? 'an' : 'aus') },
];
const UPK = Object.fromEntries(UPS.map((u) => [u.k, u]));
const upCost = (u, l) => Math.round(u.base * Math.pow(u.g, l));
const PWS = [
  { k: 'regen', n: 'Bombenregen', e: '🌧️', d: '12 Bomben prasseln rund um dein Ziel.', cost: 250 },
  { k: 'mega', n: 'Megabombe', e: '💥', d: 'Riesiger Krater mit doppelter Kraft.', cost: 400 },
  { k: 'drill', n: 'Bohrbombe', e: '🔩', d: 'Bohrt 16 Blöcke tief, dann Boom.', cost: 300 },
  { k: 'scatter', n: 'Streubombe', e: '✴️', d: 'Teilt sich kurz über dem Boden in 7 Bomben.', cost: 350 },
  { k: 'radar', n: 'Erz-Radar', e: '📡', d: '15 s lang Erze im Boden sehen.', cost: 200 },
  { k: 'rush', n: 'Erzrausch', e: '✨', d: '30 s lang zählt jedes Erz doppelt.', cost: 500 },
];
const PWK = Object.fromEntries(PWS.map((p) => [p.k, p]));

const fmtN = (n) => { n = Math.floor(n); if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' Mrd'; if (n >= 1e6) return (n / 1e6).toFixed(2).replace('.', ',') + ' Mio'; return n.toLocaleString('de-DE'); };

// ---------------- Zufall & Rauschen ----------------
function hsh(x, y, z, s) {
  let k = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1) ^ Math.imul(s | 0, 0x85ebca6b);
  k = Math.imul(k ^ (k >>> 15), 0x2c1b3c6d); k = Math.imul(k ^ (k >>> 12), 0x297a2d39);
  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
}
function noise3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hsh(xi + i, yi + j, zi + k, s);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), fx), L(c(0, 1, 0), c(1, 1, 0), fx), fy), L(L(c(0, 0, 1), c(1, 0, 1), fx), L(c(0, 1, 1), c(1, 1, 1), fx), fy), fz);
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------- Mathe ----------------
function persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2), m = new Float32Array(16); m[0] = t / a; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }
function lookAt(e, c, u) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
function mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }

// ---------------- Shader ----------------
const VS_C = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aE;
uniform mat4 uVP; out vec3 vC; out float vL; out float vG; out vec3 vW;
void main(){ vW=aP; vC=aC.rgb; vL=aC.a*1.12; vG=aE.r; gl_Position=uVP*vec4(aP,1.); }`;
const FS_C = `#version 300 es
precision highp float; in vec3 vC; in float vL; in float vG; in vec3 vW;
uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform vec4 uFl[4]; uniform float uFlI[4]; uniform vec3 uTint; uniform float uTime; out vec4 o;
void main(){ vec3 c=vC*vL*uTint;
 for(int i=0;i<4;i++){ float d=distance(vW,uFl[i].xyz); float k=max(0.,1.-d/uFl[i].w); c+=vec3(1.,.62,.28)*uFlI[i]*k*k; }
 float g=vG*(.82+.18*sin(uTime*3.+vW.x*.7+vW.y*.5+vW.z*.3)); c=mix(c,vC*1.3,g);
 float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); c=mix(c,uFog,f*f*.9); o=vec4(c,1.); }`;
const VS_I = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iC; layout(location=5) in float iR;
uniform mat4 uVP; uniform vec3 uSun; out vec3 vC; out vec3 vR; out float vE; out vec3 vW;
mat3 rot(vec3 a,float t){ a=normalize(a); float s=sin(t),c=cos(t),q=1.-c;
 return mat3(q*a.x*a.x+c,q*a.x*a.y+a.z*s,q*a.z*a.x-a.y*s, q*a.x*a.y-a.z*s,q*a.y*a.y+c,q*a.y*a.z+a.x*s, q*a.z*a.x+a.y*s,q*a.y*a.z-a.x*s,q*a.z*a.z+c); }
void main(){ float id=float(gl_InstanceID); mat3 R=mat3(1.); if(iR!=0.) R=rot(vec3(sin(id*12.99),cos(id*78.23),.6+sin(id*3.7)),iR);
 vec3 p=R*(aP*iS)+iP; vec3 n=R*aN; vW=p; vR=iC.rgb; vC=iC.rgb*(.58+.42*max(dot(n,uSun),0.)+(n.y>.5?.06:0.)); vE=iC.a; gl_Position=uVP*vec4(p,1.); }`;
const FS_I = `#version 300 es
precision highp float; in vec3 vC; in vec3 vR; in float vE; in vec3 vW; uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform vec3 uTint; uniform float uX; uniform float uTime; out vec4 o;
void main(){ vec3 c=mix(vC*uTint,vR*1.25,vE);
 if(uX>0.){ o=vec4(mix(vR,vec3(1.),.3)*(.85+.25*sin(uTime*6.)),.82); return; }
 float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); c=mix(c,uFog,f*f*.9*(1.-vE)); o=vec4(c,1.); }`;

function prog(gl, vs, fs) {
  const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

// ---------------- CSS ----------------
function css() {
  if (document.getElementById('eb-css')) return;
  const s = document.createElement('style'); s.id = 'eb-css';
  s.textContent = `
  .eb { position:absolute; inset:0; overflow:hidden; color:#fff; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; font-family:var(--font,system-ui); }
  .eb canvas { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; }
  .eb-card { background:rgba(12,16,26,.6); -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); border-radius:16px; box-shadow:0 0 0 1px rgba(255,255,255,.09), 0 8px 24px rgba(0,0,0,.25); }
  .eb-tl { position:absolute; left:12px; top:12px; padding:10px 14px 12px; min-width:170px; }
  .eb-money { font:800 25px var(--font); display:flex; align-items:center; gap:8px; font-variant-numeric:tabular-nums; }
  .eb-coin { width:19px; height:19px; border-radius:50%; flex:none; display:inline-block; background:radial-gradient(circle at 35% 30%,#fff4b8,#ffc81f 45%,#c58600); box-shadow:inset 0 -2px 0 rgba(0,0,0,.25),0 0 0 1px rgba(0,0,0,.2); }
  .eb-mine { font:600 13px var(--font); opacity:.78; margin-top:2px; }
  .eb-prog { height:5px; border-radius:3px; background:rgba(255,255,255,.14); overflow:hidden; margin-top:7px; } .eb-prog i { display:block; height:100%; background:linear-gradient(90deg,#ffd84a,#ff8a3c); transition:width .3s; }
  .eb-tr { position:absolute; right:12px; top:12px; display:flex; gap:8px; }
  .eb-btn { height:48px; min-width:48px; padding:0 16px; border:0; border-radius:14px; font:750 16px var(--font); color:#fff; background:rgba(12,16,26,.62); -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); box-shadow:0 0 0 1px rgba(255,255,255,.1); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px; white-space:nowrap; }
  .eb-btn:active { transform:translateY(1px); } .eb-btn:disabled { opacity:.42; cursor:default; }
  .eb-btn.gold { background:linear-gradient(#ffd451,#f2a51c); color:#2b1900; box-shadow:0 3px 0 #a86a08; -webkit-backdrop-filter:none; backdrop-filter:none; }
  .eb-btn.green { background:linear-gradient(#5fd07a,#2fa653); box-shadow:0 3px 0 #1d7a39; -webkit-backdrop-filter:none; backdrop-filter:none; }
  .eb-bl { position:absolute; left:12px; bottom:12px; display:flex; flex-direction:column; gap:8px; width:236px; }
  .eb-bag { padding:10px 12px; cursor:pointer; display:flex; flex-direction:column; gap:6px; }
  .eb-bagh { display:flex; justify-content:space-between; font:700 14px var(--font); } .eb-bagh span { opacity:.75; font-weight:600; }
  .eb-bagbar { height:8px; border-radius:4px; background:rgba(255,255,255,.14); overflow:hidden; } .eb-bagbar i { display:block; height:100%; background:linear-gradient(90deg,#6fd3ff,#4f7cff); transition:width .2s; }
  .eb-bag.full .eb-bagbar i { background:linear-gradient(90deg,#ff7a5a,#ff3b3b); } .eb-bag.full { animation:ebp .9s infinite; }
  @keyframes ebp { 50% { box-shadow:0 0 0 2px #ff4b3b, 0 8px 24px rgba(0,0,0,.25); } }
  .eb-ores { display:flex; flex-wrap:wrap; gap:6px 10px; font:700 13px var(--font); } .eb-ores span { display:inline-flex; align-items:center; gap:4px; }
  .eb-sw { width:14px; height:14px; border-radius:4px; flex:none; display:inline-block; box-shadow:inset 0 0 0 1px rgba(0,0,0,.35); }
  .eb-pw { position:absolute; left:50%; bottom:12px; transform:translateX(-50%); display:flex; gap:7px; padding:7px; }
  .eb-pwb { width:56px; height:56px; border-radius:13px; border:0; background:rgba(255,255,255,.08); color:#fff; font-size:25px; position:relative; cursor:pointer; padding:0; line-height:56px; }
  .eb-pwb b { position:absolute; right:4px; bottom:3px; font:800 12px/1 var(--font); background:rgba(0,0,0,.55); border-radius:6px; padding:2px 4px; }
  .eb-pwb.on { background:#ffd451; box-shadow:0 0 0 3px #fff; } .eb-pwb.zero { opacity:.38; }
  .eb-ammo { position:absolute; right:12px; bottom:12px; padding:10px 12px; display:flex; flex-direction:column; align-items:flex-end; gap:7px; min-width:130px; }
  .eb-ammoh { font:700 13px var(--font); opacity:.8; }
  .eb-pips { display:flex; gap:5px; flex-wrap:wrap; max-width:210px; justify-content:flex-end; }
  .eb-pip { width:15px; height:15px; border-radius:50%; background:rgba(255,255,255,.08); box-shadow:inset 0 0 0 2px rgba(255,255,255,.18); }
  .eb-pip.on { background:radial-gradient(circle at 35% 30%,#6a6a6a,#121212 70%); box-shadow:inset 0 0 0 2px #ff6a3c; }
  .eb-rel { width:100%; height:4px; border-radius:2px; background:rgba(255,255,255,.12); overflow:hidden; } .eb-rel i { display:block; height:100%; background:#ff8a3c; }
  .eb-ft { position:absolute; left:0; top:0; pointer-events:none; font:850 17px var(--font); text-shadow:0 2px 0 rgba(0,0,0,.5),0 0 8px rgba(0,0,0,.4); white-space:nowrap; will-change:transform; }
  .eb-toast { position:absolute; top:76px; left:50%; transform:translateX(-50%); padding:10px 16px; font:700 15px var(--font); pointer-events:none; transition:opacity .35s; opacity:0; text-align:center; max-width:80%; }
  .eb-badges { position:absolute; top:76px; right:12px; display:flex; flex-direction:column; gap:6px; align-items:flex-end; pointer-events:none; }
  .eb-badge { padding:6px 12px; font:750 14px var(--font); }
  .eb-ov { position:absolute; inset:0; background:rgba(4,7,14,.55); display:flex; align-items:center; justify-content:center; padding:14px; z-index:5; }
  .eb-panel { width:min(780px,100%); max-height:100%; display:flex; flex-direction:column; overflow:hidden; background:rgba(16,20,32,.92); }
  .eb-ph { display:flex; align-items:center; gap:10px; padding:14px 14px 0; } .eb-ph h3 { margin:0; font:800 20px var(--font); flex:1; }
  .eb-tabs { display:flex; gap:6px; padding:12px 14px 8px; overflow-x:auto; }
  .eb-tab { padding:9px 15px; border-radius:12px; border:0; background:rgba(255,255,255,.08); color:#fff; font:700 15px var(--font); cursor:pointer; white-space:nowrap; } .eb-tab.on { background:#fff; color:#141824; }
  .eb-list { padding:6px 14px 16px; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:10px; -webkit-overflow-scrolling:touch; }
  .eb-item { background:rgba(255,255,255,.06); border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:7px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.05); }
  .eb-item.cur { box-shadow:inset 0 0 0 2px #ffd451; }
  .eb-item h4 { margin:0; font:800 16px var(--font); display:flex; gap:8px; align-items:center; } .eb-item p { margin:0; font:500 13px/1.35 var(--font); opacity:.75; flex:1; }
  .eb-lv { font:700 12.5px var(--font); opacity:.85; display:flex; justify-content:space-between; gap:6px; }
  .eb-lvbar { display:flex; gap:2px; } .eb-lvbar i { flex:1; height:4px; border-radius:2px; background:rgba(255,255,255,.14); } .eb-lvbar i.on { background:#ffd451; }
  .eb-item .eb-btn { height:42px; font-size:15px; }
  .eb-help { padding:18px 20px 20px; display:flex; flex-direction:column; gap:10px; font:500 15px/1.45 var(--font); overflow-y:auto; }
  .eb-help b { font-weight:800; } .eb-help ul { margin:0; padding-left:20px; display:flex; flex-direction:column; gap:6px; }
  .eb-err { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:30px; font:600 16px var(--font); color:var(--ink,#222); }
  @media (max-width:760px) { .eb-bl { width:190px; } .eb-pw { bottom:auto; top:120px; left:auto; right:8px; transform:none; flex-direction:column; } .eb-pwb { width:50px; height:50px; line-height:50px; font-size:22px; } .eb-money { font-size:21px; } }
  `;
  document.head.append(s);
}
const sw = (c) => h('i.eb-sw', { style: { background: `radial-gradient(circle at 30% 30%, rgba(255,255,255,.55) 0 18%, transparent 20%), ${c}` } });

// =====================================================================
export function erzbomber(fx) {
  css();
  const stage = fx.stage;
  const root = h('div.eb');
  stage.replaceChildren(root);
  const cv = h('canvas');
  root.append(cv);
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) { root.append(h('div.eb-err', { text: 'Dein Browser kann leider kein WebGL2 – Erzbomber braucht 3D-Grafik.' })); return Promise.resolve(null); }

  // ---------- Spielstand ----------
  const DEF = () => ({ v: 1, money: 0, earned: 0, mine: 0, unl: [0], up: { dmg: 0, rad: 0, mag: 0, rel: 0, bag: 0, price: 0, luck: 0, chain: 0, auto: 0 }, pw: { regen: 1, mega: 1, drill: 1, scatter: 1, radar: 1, rush: 0 }, bag: {}, orders: [], seed: (Math.random() * 1e9) | 0, holes: [], mute: false, help: false, st: { bombs: 0, blocks: 0, ores: 0 } });
  const S = Object.assign(DEF(), store.get('gErzSave', null) || {});
  S.up = Object.assign(DEF().up, S.up); S.pw = Object.assign(DEF().pw, S.pw); S.st = Object.assign(DEF().st, S.st);
  const U = (k) => UPK[k].val(S.up[k] || 0);
  let mine = MINES[S.mine] || MINES[0];

  // ---------- Welt-Daten ----------
  const N = W * D * H;
  const T = new Uint8Array(N), HP = new Float32Array(N);
  let ORIG = null;
  const SURF0 = new Int16Array(W * D);
  const R = { oreTotal: 1, oreLeft: 0 };
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  const getT = (x, y, z) => (inb(x, y, z) ? T[idx(x, y, z)] : 0);
  const solid = (x, y, z) => getT(x, y, z) !== 0;
  const maxHP = (t) => (t === BED ? Infinity : BL[t].hp * mine.hp);
  const topAt = (x, z) => { x = Math.max(0, Math.min(W - 1, x | 0)); z = Math.max(0, Math.min(D - 1, z | 0)); for (let y = H - 1; y >= 0; y--) if (T[idx(x, y, z)]) return y; return -1; };

  function generate(seed) {
    T.fill(0);
    const r = rng(seed), m = mine, s = seed & 0xffff;
    const hgt = new Int16Array(W * D);
    const base = Math.round(H * 0.66);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      let n = 0, a = 1, f = 0.045, t = 0;
      for (let o = 0; o < 4; o++) { n += (noise3(x * f, 0.5, z * f, s + o * 17) - 0.5) * a; t += a; a *= 0.5; f *= 2; }
      const hv = Math.max(8, Math.min(H - 10, Math.round(base + (n / t) * 2 * m.amp * 1.4)));
      hgt[x + z * W] = hv; SURF0[x + z * W] = hv;
      for (let y = 0; y <= hv; y++) {
        let b;
        const dep = hv - y;
        if (y === 0 || (y === 1 && hsh(x, y, z, s) < 0.6)) b = BED;
        else if (dep === 0) b = m.surf;
        else if (dep <= m.subD) b = m.sub;
        else if (y < H * 0.3) b = DEEP;
        else b = m.stone;
        T[idx(x, y, z)] = b;
      }
    }
    // Höhlen
    for (let y = 4; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, y, z); if (!T[i] || T[i] === BED) continue;
      if (y > hgt[x + z * W] - 6) continue;
      const v = noise3(x * 0.09, y * 0.13, z * 0.09, s + 99) * 0.7 + noise3(x * 0.2, y * 0.2, z * 0.2, s + 7) * 0.3;
      if (v > m.cave) T[i] = 0;
    }
    // Magma-Taschen
    if (m.magma) for (let y = 3; y < H * 0.5; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, y, z); if (T[i] !== DEEP && T[i] !== BASALT) continue;
      if (noise3(x * 0.14, y * 0.14, z * 0.14, s + 55) > 0.76) T[i] = MAGMA;
    }
    // Eis-Linsen
    if (m.ice) for (let y = 10; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, y, z); if (T[i] !== STONE) continue;
      if (noise3(x * 0.12, y * 0.12, z * 0.12, s + 66) > 0.77) T[i] = ICE;
    }
    // Erz-Adern
    const host = (t) => t === m.stone || t === DEEP || t === m.sub || t === MAGMA || t === ICE || t === BASALT;
    for (const [k, nv, t0, t1] of m.ores) {
      const o = OREK[k], len = o.v > 80 ? 3 : o.v > 20 ? 4 : 6;
      for (let v = 0; v < nv; v++) {
        let x = 1 + ((r() * (W - 2)) | 0), z = 1 + ((r() * (D - 2)) | 0);
        const hv = hgt[x + z * W], t = t0 + r() * (t1 - t0);
        let y = Math.round(2 + t * (hv - 5));
        const n = len + ((r() * len) | 0);
        for (let j = 0; j < n; j++) {
          if (inb(x, y, z)) { const i = idx(x, y, z); if (host(T[i])) T[i] = o.id; }
          const d = (r() * 6) | 0;
          if (d === 0) x++; else if (d === 1) x--; else if (d === 2) z++; else if (d === 3) z--; else if (d === 4) y++; else y--;
          x = Math.max(0, Math.min(W - 1, x)); z = Math.max(0, Math.min(D - 1, z)); y = Math.max(2, Math.min(H - 2, y));
        }
      }
    }
    // Schatztruhen
    for (let c = 0, tries = 0; c < m.chests && tries < 400; tries++) {
      const x = 2 + ((r() * (W - 4)) | 0), z = 2 + ((r() * (D - 4)) | 0), hv = hgt[x + z * W];
      const y = 3 + ((r() * Math.max(1, hv - 12)) | 0);
      const i = idx(x, y, z); if (host(T[i])) { T[i] = CHEST; c++; }
    }
    // Deko oben drauf
    const nDeco = m.deco === 'tree' ? 14 : m.deco === 'pine' ? 16 : m.deco === 'cactus' ? 12 : m.deco === 'spike' ? 14 : 18;
    for (let c = 0; c < nDeco; c++) {
      const x = 2 + ((r() * (W - 4)) | 0), z = 2 + ((r() * (D - 4)) | 0), y = hgt[x + z * W] + 1;
      if (y > H - 9 || T[idx(x, y - 1, z)] !== m.surf) continue;
      const put = (a, b, cc, t) => { if (inb(a, b, cc) && !T[idx(a, b, cc)]) T[idx(a, b, cc)] = t; };
      if (m.deco === 'tree') {
        const th = 3 + ((r() * 2) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, WOOD);
        for (let a = -2; a <= 2; a++) for (let b = -1; b <= 2; b++) for (let cc = -2; cc <= 2; cc++) if (a * a + b * b * 1.5 + cc * cc <= 5.2 && r() > 0.1) put(x + a, y + th + b, z + cc, LEAF);
      } else if (m.deco === 'pine') {
        const th = 2 + ((r() * 2) | 0);
        for (let j = 0; j < th + 3; j++) put(x, y + j, z, WOOD);
        for (let j = 0; j < 4; j++) { const rr = 2 - Math.floor(j / 1.6); for (let a = -rr; a <= rr; a++) for (let cc = -rr; cc <= rr; cc++) if (Math.abs(a) + Math.abs(cc) <= rr + 0.5) put(x + a, y + th + j, z + cc, PINE); }
        put(x, y + th + 4, z, PINE);
      } else if (m.deco === 'cactus') {
        const th = 2 + ((r() * 3) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, CACTUS);
        if (th > 2 && r() < 0.7) { const dx = r() < 0.5 ? 1 : -1; put(x + dx, y + 1, z, CACTUS); put(x + dx, y + 2, z, CACTUS); }
      } else if (m.deco === 'spike') {
        const th = 2 + ((r() * 4) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, BASALT);
        if (r() < 0.5) put(x, y + th, z, MAGMA);
        if (r() < 0.6) for (let a = -2; a <= 2; a++) for (let cc = -2; cc <= 2; cc++) { const q = idx(Math.max(0, Math.min(W - 1, x + 3 + a)), y - 1, Math.max(0, Math.min(D - 1, z + cc))); if (a * a + cc * cc < 4.5 && T[q] === ASH) T[q] = MAGMA; }
      } else {
        const th = 2 + ((r() * 4) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, CRYSTAL);
        if (r() < 0.6) put(x + 1, y, z, CRYSTAL);
      }
    }
    ORIG = T.slice();
  }
  function countOres() { let n = 0; for (let i = 0; i < N; i++) if (BL[T[i]] && BL[T[i]].ore) n++; return n; }
  function holesEncode() {
    const out = []; let i = 0;
    while (i < N) { if (ORIG[i] && !T[i]) { const s = i; while (i < N && ORIG[i] && !T[i]) i++; out.push(s, i - s); } else i++; }
    return out;
  }
  function loadMine(fresh) {
    mine = MINES[S.mine] || MINES[0];
    generate(S.seed);
    let tot = 0; for (let i = 0; i < N; i++) if (BL[ORIG[i]] && BL[ORIG[i]].ore) tot++;
    R.oreTotal = Math.max(1, tot);
    if (!fresh && Array.isArray(S.holes)) for (let k = 0; k + 1 < S.holes.length; k += 2) for (let i = S.holes[k], e = i + S.holes[k + 1]; i < e && i < N; i++) T[i] = 0;
    for (let i = 0; i < N; i++) HP[i] = T[i] ? maxHP(T[i]) : 0;
    R.oreLeft = countOres(); R.emptyWarn = false;
    root.style.background = `linear-gradient(180deg, ${mine.sky[0]}, ${mine.sky[1]})`;
    for (const c of chunks) c.dirty = true;
    if (!S.orders || !S.orders.length || fresh) S.orders = [newOrder(), newOrder(), newOrder()];
    camT[0] = W / 2; camT[2] = D / 2; camT[1] = avgTop() - 10;
  }
  const avgTop = () => { let s = 0; for (let i = 0; i < W * D; i++) s += SURF0[i]; return s / (W * D) - 2; };

  // ---------- Aufträge ----------
  function newOrder() {
    const list = mine.ores; const tot = list.reduce((a, o) => a + o[1], 0);
    let rr = Math.random() * tot, pick = list[0];
    for (const o of list) { rr -= o[1]; if (rr <= 0) { pick = o; break; } }
    const o = OREK[pick[0]];
    const n = Math.max(2, Math.round((o.v > 80 ? 3 : o.v > 20 ? 7 : 15) * (0.7 + Math.random() * 0.8)));
    return { k: o.k, n, r: Math.round(n * o.v * (1.9 + Math.random() * 0.6) * Math.pow(1.15, S.mine)) };
  }

  // ---------- GL ----------
  const PC = prog(gl, VS_C, FS_C), PI = prog(gl, VS_I, FS_I);
  const chunks = [];
  for (let cy = 0; cy < NCY; cy++) for (let cz = 0; cz < NCZ; cz++) for (let cx = 0; cx < NCX; cx++) chunks.push({ cx, cy, cz, vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, dirty: true });
  const chunkAt = (x, y, z) => chunks[((y / CS) | 0) * NCX * NCZ + ((z / CS) | 0) * NCX + ((x / CS) | 0)];
  function markDirty(x, y, z) {
    const c = chunkAt(x, y, z); if (c) c.dirty = true;
    const lx = x % CS, ly = y % CS, lz = z % CS;
    if (lx === 0 && x > 0) chunkAt(x - 1, y, z).dirty = true; if (lx === CS - 1 && x < W - 1) chunkAt(x + 1, y, z).dirty = true;
    if (ly === 0 && y > 0) chunkAt(x, y - 1, z).dirty = true; if (ly === CS - 1 && y < H - 1) chunkAt(x, y + 1, z).dirty = true;
    if (lz === 0 && z > 0) chunkAt(x, y, z - 1).dirty = true; if (lz === CS - 1 && z < D - 1) chunkAt(x, y, z + 1).dirty = true;
  }

  // Meshing
  let VB = new ArrayBuffer(20 * 65536), VF = new Float32Array(VB), VU = new Uint8Array(VB), IB = new Uint32Array(65536 * 1.5);
  let nv = 0, ni = 0;
  function grow() { const nb = new ArrayBuffer(VB.byteLength * 2); new Uint8Array(nb).set(VU); VB = nb; VF = new Float32Array(VB); VU = new Uint8Array(VB); const ib = new Uint32Array(IB.length * 2); ib.set(IB); IB = ib; }
  const AXS = [[0, 2, 1], [1, 0, 2], [2, 0, 1]];   // [Normale, u, v]
  const DIRS = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  const SHADE = [0.8, 0.8, 1, 0.56, 0.9, 0.9];
  const p3 = [0, 0, 0], o3 = [0, 0, 0];
  function aoAt(d, s, u, v, cu, cv) {
    o3[0] = p3[0]; o3[1] = p3[1]; o3[2] = p3[2]; o3[d] += s;
    const su = cu ? 1 : -1, sv = cv ? 1 : -1;
    o3[u] += su; const a = solid(o3[0], o3[1], o3[2]) ? 1 : 0;
    o3[v] += sv; const c = solid(o3[0], o3[1], o3[2]) ? 1 : 0;
    o3[u] -= su; const b = solid(o3[0], o3[1], o3[2]) ? 1 : 0;
    return a && b ? 0 : 3 - (a + b + c);
  }
  const AOV = [0.52, 0.68, 0.84, 1];
  function quad(d, s, u, v, u0, u1, v0, v1, col, L, glow) {
    if (nv + 4 >= VF.length / 5) grow();
    const base = nv;
    const cs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let k = 0; k < 4; k++) {
      const [uf, vf] = cs[k];
      const lt = L[0] * (1 - uf) * (1 - vf) + L[1] * uf * (1 - vf) + L[2] * uf * vf + L[3] * (1 - uf) * vf;
      const o = nv * 5;
      VF[o] = p3[0]; VF[o + 1] = p3[1]; VF[o + 2] = p3[2];
      VF[o + d] += s > 0 ? 1 : 0; VF[o + u] += uf; VF[o + v] += vf;
      const b = o * 4 + 12;
      VU[b] = col[0]; VU[b + 1] = col[1]; VU[b + 2] = col[2]; VU[b + 3] = Math.max(0, Math.min(255, lt * 227)); VU[b + 4] = glow * 255; VU[b + 5] = 0; VU[b + 6] = 0; VU[b + 7] = 0;
      nv++;
    }
    if (L[0] + L[2] > L[1] + L[3]) { IB[ni++] = base; IB[ni++] = base + 1; IB[ni++] = base + 2; IB[ni++] = base; IB[ni++] = base + 2; IB[ni++] = base + 3; }
    else { IB[ni++] = base + 1; IB[ni++] = base + 2; IB[ni++] = base + 3; IB[ni++] = base + 1; IB[ni++] = base + 3; IB[ni++] = base; }
  }
  const tmpC = [0, 0, 0], tmpC2 = [0, 0, 0], Lq = [0, 0, 0, 0];
  const jit = (c, f, out) => { out[0] = Math.min(255, c[0] * f); out[1] = Math.min(255, c[1] * f); out[2] = Math.min(255, c[2] * f); return out; };
  function meshChunk(ch) {
    nv = 0; ni = 0;
    const x0 = ch.cx * CS, y0 = ch.cy * CS, z0 = ch.cz * CS;
    for (let y = y0; y < y0 + CS; y++) for (let z = z0; z < z0 + CS; z++) for (let x = x0; x < x0 + CS; x++) {
      const i = idx(x, y, z), t = T[i]; if (!t) continue;
      const B = BL[t];
      const dm = t === BED ? 0 : Math.max(0, Math.min(1, 1 - HP[i] / maxHP(t)));
      const jf = (0.93 + hsh(x, y, z, 7) * 0.14) * (1 - 0.42 * dm);
      const dep = SURF0[x + z * W] - y;
      const df = dep > 1 ? Math.max(0.5, 1 - (dep - 1) * 0.013) : 1;
      for (let f = 0; f < 6; f++) {
        const [d, s] = DIRS[f], [, u, v] = AXS[d];
        p3[0] = x; p3[1] = y; p3[2] = z; p3[d] += s;
        const nx = p3[0], ny = p3[1], nz = p3[2];
        const edge = nx < 0 || nz < 0 || nx >= W || nz >= D || ny < 0;
        if (!edge && ny < H && T[idx(nx, ny, nz)]) continue;
        p3[0] = x; p3[1] = y; p3[2] = z;
        const sh = SHADE[f] * df;
        Lq[0] = AOV[aoAt(d, s, u, v, 0, 0)] * sh; Lq[1] = AOV[aoAt(d, s, u, v, 1, 0)] * sh; Lq[2] = AOV[aoAt(d, s, u, v, 1, 1)] * sh; Lq[3] = AOV[aoAt(d, s, u, v, 0, 1)] * sh;
        if (edge) { Lq[0] *= 0.82; Lq[1] *= 0.82; Lq[2] *= 0.82; Lq[3] *= 0.82; }
        if (B.ore || t === CHEST) {
          const hostT = y < H * 0.3 ? DEEP : mine.stone;
          const hc = jit(BL[hostT].c, jf, tmpC2);
          if (edge) { quad(d, s, u, v, 0, 1, 0, 1, hc, Lq, 0); continue; }
          if (t === CHEST) {
            const wc = jit(B.c, jf, tmpC); quad(d, s, u, v, 0, 1, 0, 1, wc, Lq, 0);
            const gc = [255 * (1 - 0.3 * dm), 196 * (1 - 0.3 * dm), 58 * (1 - 0.3 * dm)];
            if (d === 1) quad(d, s, u, v, 0.42, 0.58, 0, 1, gc, Lq, 0.5);
            else { quad(d, s, u, v, 0, 1, 0.55, 0.7, gc, Lq, 0.4); quad(d, s, u, v, 0.4, 0.6, 0.35, 0.55, gc, Lq, 0.6); }
            continue;
          }
          const oc = jit(B.c, jf * (0.95 + hsh(x, y, z, 3) * 0.1), tmpC);
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
            const isO = (a === 1 && b === 1) || hsh(x * 3 + a, y * 3 + b, z + f * 31, 11) < 0.42;
            quad(d, s, u, v, a / 3, (a + 1) / 3, b / 3, (b + 1) / 3, isO ? oc : hc, Lq, isO ? B.ore.g : 0);
          }
          continue;
        }
        const c0 = jit(B.c, jf, tmpC);
        if (B.top) {
          if (f === 2) { quad(d, s, u, v, 0, 1, 0, 1, jit(B.top, jf, tmpC2), Lq, B.glow); continue; }   // Deckel
          if (d !== 1) {   // Seite mit Gras-/Schnee-Rand oben
            quad(d, s, u, v, 0, 1, 0, 0.72, c0, Lq, B.glow);
            quad(d, s, u, v, 0, 1, 0.72, 1, jit(B.top, jf, tmpC2), Lq, B.glow);
            continue;
          }
        }
        quad(d, s, u, v, 0, 1, 0, 1, c0, Lq, B.glow);
      }
    }
    gl.bindVertexArray(ch.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, ch.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(VB, 0, nv * 20), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ch.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, IB.subarray(0, ni), gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    ch.n = ni; ch.dirty = false;
  }

  // Instanz-Würfel
  const CUBE = []; {
    const F = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
    for (const [d, s] of F) {
      const [, u, v] = AXS[d];
      const c = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (const [a, b] of c) { const p = [0, 0, 0], n = [0, 0, 0]; p[d] = s * 0.5; p[u] = a - 0.5; p[v] = b - 0.5; n[d] = s; CUBE.push(...p, ...n); }
    }
  }
  const MAXI = 4000, IS = 11;
  const IDATA = new Float32Array(MAXI * IS), XDATA = new Float32Array(1500 * IS);
  let icount = 0, xcount = 0;
  function mkInst() {
    const vao = gl.createVertexArray(), cb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(CUBE), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, MAXI * IS * 4, gl.DYNAMIC_DRAW);
    const at = (loc, n, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, IS * 4, off * 4); gl.vertexAttribDivisor(loc, 1); };
    at(2, 3, 0); at(3, 3, 3); at(4, 4, 6); at(5, 1, 10);
    gl.bindVertexArray(null);
    return { vao, ib };
  }
  const INST = mkInst(), XINST = mkInst();
  function box(x, y, z, sx, sy, sz, r, g, b, e, rot) {
    if (icount >= MAXI) return; const o = icount++ * IS;
    IDATA[o] = x; IDATA[o + 1] = y; IDATA[o + 2] = z; IDATA[o + 3] = sx; IDATA[o + 4] = sy; IDATA[o + 5] = sz;
    IDATA[o + 6] = r; IDATA[o + 7] = g; IDATA[o + 8] = b; IDATA[o + 9] = e; IDATA[o + 10] = rot || 0;
  }
  function xbox(x, y, z, s, c) {
    if (xcount >= 1500) return; const o = xcount++ * IS;
    XDATA[o] = x; XDATA[o + 1] = y; XDATA[o + 2] = z; XDATA[o + 3] = s; XDATA[o + 4] = s; XDATA[o + 5] = s;
    XDATA[o + 6] = c[0] / 255; XDATA[o + 7] = c[1] / 255; XDATA[o + 8] = c[2] / 255; XDATA[o + 9] = 1; XDATA[o + 10] = 0;
  }

  // ---------- Kamera ----------
  const camT = [W / 2, 40, D / 2];
  const cam = { yaw: 0.8, pitch: 0.82, dist: 80, eye: [0, 0, 0], vp: null, fov: 0.78 };
  let cw = 1, chh = 1, dpr = 1;
  function resize() {
    const r = root.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = Math.max(1, r.width); chh = Math.max(1, r.height);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(chh * dpr);
  }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  function camUpdate() {
    const cp = Math.cos(cam.pitch);
    const sx = (Math.random() - 0.5) * R.shake, sy = (Math.random() - 0.5) * R.shake, sz = (Math.random() - 0.5) * R.shake;
    cam.eye = [camT[0] + Math.sin(cam.yaw) * cp * cam.dist + sx, camT[1] + Math.sin(cam.pitch) * cam.dist + sy, camT[2] + Math.cos(cam.yaw) * cp * cam.dist + sz];
    const v = lookAt(cam.eye, [camT[0] + sx, camT[1] + sy, camT[2] + sz], [0, 1, 0]);
    cam.vp = mul(persp(cam.fov, cw / chh, 0.5, 600), v);
  }
  function rayAt(px, py) {
    const e = cam.eye, f = [camT[0] - e[0], camT[1] - e[1], camT[2] - e[2]]; let l = Math.hypot(...f); f[0] /= l; f[1] /= l; f[2] /= l;
    let r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; l = Math.hypot(...r); r = r.map((q) => q / l);
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const th = Math.tan(cam.fov / 2), nx = (px / cw) * 2 - 1, ny = 1 - (py / chh) * 2, a = cw / chh;
    const d = [f[0] + r[0] * nx * th * a + u[0] * ny * th, f[1] + r[1] * nx * th * a + u[1] * ny * th, f[2] + r[2] * nx * th * a + u[2] * ny * th];
    l = Math.hypot(...d); return [e, [d[0] / l, d[1] / l, d[2] / l]];
  }
  function pick(px, py) {
    const [o, d] = rayAt(px, py);
    let t0 = 0, t1 = 1e9; const mn = [0, 0, 0], mx = [W, H + 30, D];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < mn[a] || o[a] > mx[a]) return null; continue; }
      let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null;
    }
    let px3 = o[0] + d[0] * (t0 + 1e-4), py3 = o[1] + d[1] * (t0 + 1e-4), pz3 = o[2] + d[2] * (t0 + 1e-4);
    let x = Math.floor(px3), y = Math.floor(py3), z = Math.floor(pz3);
    const st = d.map((q) => (q > 0 ? 1 : -1));
    const tD = d.map((q) => Math.abs(1 / (q || 1e-9)));
    const pos = [px3, py3, pz3], c = [x, y, z];
    const tM = [0, 1, 2].map((a) => (d[a] > 0 ? (c[a] + 1 - pos[a]) : (pos[a] - c[a])) * tD[a]);
    for (let k = 0; k < 500; k++) {
      if (c[0] >= 0 && c[2] >= 0 && c[0] < W && c[2] < D && c[1] >= 0 && c[1] < H && T[idx(c[0], c[1], c[2])]) return { x: c[0], y: c[1], z: c[2] };
      const a = tM[0] < tM[1] ? (tM[0] < tM[2] ? 0 : 2) : (tM[1] < tM[2] ? 1 : 2);
      c[a] += st[a]; tM[a] += tD[a];
      if (c[0] < -1 || c[2] < -1 || c[0] > W || c[2] > D || c[1] < -1 || c[1] > H + 31) return null;
    }
    return null;
  }
  function project(x, y, z) {
    const m = cam.vp; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0) return null; return [(cx / w * 0.5 + 0.5) * cw, (1 - (cy / w * 0.5 + 0.5)) * chh];
  }

  // ---------- Laufzeit ----------
  Object.assign(R, { shake: 0, ammo: U('mag'), relT: 0, bombs: [], parts: [], fl: [], texts: [], sched: [], armed: null, radar: 0, radarList: [], radarC: null, rush: 0, hover: null, tapMark: 0, time: 0, saveT: 0, lastBoom: 0, fullWarn: 0 });

  // ---------- Ton ----------
  let AC = null, master = null, nbuf = null;
  function au() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = S.mute ? 0 : 0.55; master.connect(AC.destination); const n = AC.sampleRate * 1.5; nbuf = AC.createBuffer(1, n, AC.sampleRate); const dd = nbuf.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = Math.random() * 2 - 1; } catch (e) { AC = null; } }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function sBoom(size) {
    if (!AC || S.mute || R.time - R.lastBoom < 0.045) return; R.lastBoom = R.time;
    const t = AC.currentTime, src = AC.createBufferSource(); src.buffer = nbuf;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(90, t + 0.5 + size * 0.1);
    const g = AC.createGain(); env(g, t, 0.006, Math.min(0.9, 0.35 + size * 0.06), 0.5 + size * 0.12);
    src.connect(lp); lp.connect(g); g.connect(master); src.start(t); src.stop(t + 1.5);
    const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.45);
    const g2 = AC.createGain(); env(g2, t, 0.005, 0.6, 0.45); o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.6);
  }
  function sTone(f, dur, type = 'sine', vol = 0.18, delay = 0, f2) {
    if (!AC || S.mute) return; const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, 0.006, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  const sWhistle = (d) => sTone(1500, d, 'triangle', 0.035, 0, 420);
  const sPick = (tier) => { sTone(620 * Math.pow(1.1, tier), 0.12, 'sine', 0.12); sTone(1240 * Math.pow(1.1, tier), 0.1, 'sine', 0.05, 0.03); };
  const sCoins = () => { for (let i = 0; i < 6; i++) sTone(1200 + Math.random() * 900, 0.09, 'square', 0.035, i * 0.05); };
  const sBuy = () => { sTone(520, 0.1, 'triangle', 0.15); sTone(780, 0.14, 'triangle', 0.15, 0.08); };
  const sDeny = () => sTone(160, 0.16, 'square', 0.07);

  // ---------- Teilchen ----------
  function part(p) { if (R.parts.length > 2200) R.parts.shift(); R.parts.push(p); }
  function debris(x, y, z, c) {
    const a = Math.random() * 6.283, sp = 4 + Math.random() * 9;
    part({ k: 0, x, y, z, vx: Math.cos(a) * sp, vy: 5 + Math.random() * 11, vz: Math.sin(a) * sp, s: 0.22 + Math.random() * 0.25, c: [c[0] / 255, c[1] / 255, c[2] / 255], e: 0, life: 1.6 + Math.random() * 1.6, t: 0, rot: Math.random() * 6, rs: (Math.random() - 0.5) * 14 });
  }
  function fireBurst(x, y, z, Rr) {
    const n = Math.min(70, 14 + Rr * 9);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, b = Math.random() * 3.14, sp = (0.5 + Math.random()) * Rr * 2.4;
      part({ k: 1, x, y, z, vx: Math.cos(a) * Math.sin(b) * sp, vy: Math.abs(Math.cos(b)) * sp * 0.8 + 1, vz: Math.sin(a) * Math.sin(b) * sp, s: 0.5 + Math.random() * 0.6 * Rr * 0.35, c: [1, 0.85, 0.3], e: 1, life: 0.45 + Math.random() * 0.45, t: 0, rot: Math.random() * 6, rs: (Math.random() - 0.5) * 6 });
    }
    for (let i = 0; i < n * 0.3; i++) {
      const a = Math.random() * 6.283, sp = Math.random() * Rr * 0.9;
      part({ k: 2, x: x + Math.cos(a) * sp, y: y + Math.random() * Rr * 0.6, z: z + Math.sin(a) * sp, vx: Math.cos(a) * 1.2, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * 1.2, s: 0.35 + Math.random() * 0.45, c: [0.5, 0.5, 0.52], e: 0, life: 1.2 + Math.random() * 1.1, t: 0, rot: Math.random() * 6, rs: (Math.random() - 0.5) * 2 });
    }
    for (let i = 0; i < n * 0.4; i++) {
      const a = Math.random() * 6.283, sp = 8 + Math.random() * 14;
      part({ k: 4, x, y, z, vx: Math.cos(a) * sp, vy: 4 + Math.random() * 12, vz: Math.sin(a) * sp, s: 0.12, c: [1, 0.8, 0.35], e: 1, life: 0.5 + Math.random() * 0.6, t: 0, rot: 0, rs: 0 });
    }
  }
  function floatText(x, y, z, txt, col, big) {
    const el = h('div.eb-ft', { text: txt, style: { color: col || '#fff', fontSize: big ? '22px' : '' } });
    root.append(el); R.texts.push({ el, x, y, z, t: 0, life: big ? 2 : 1.4 });
    if (R.texts.length > 40) { const o = R.texts.shift(); o.el.remove(); }
  }

  // ---------- Bomben ----------
  function bombParams(type) {
    const r = U('rad'), d = U('dmg');
    if (type === 'mega') return [r * 2.1, d * 2.6];
    if (type === 'shard') return [r * 0.72, d * 0.8];
    if (type === 'drill') return [r * 1.15, d * 1.3];
    if (type === 'mini') return [r * 0.6, d * 0.6];
    return [r, d];
  }
  function spawnBomb(type, x, z, delay) {
    const ty = topAt(x, z);
    const b = { type, x: x + 0.5 + (Math.random() - 0.5) * 0.3, y: H + 18 + Math.random() * 6, z: z + 0.5 + (Math.random() - 0.5) * 0.3, vx: 0, vy: -8, vz: 0, ty, drill: 0, split: false, wob: Math.random() * 6 };
    if (delay) R.sched.push({ t: delay, fn: () => { R.bombs.push(b); sWhistle(1.1); } });
    else { R.bombs.push(b); sWhistle(1.1); }
    return b;
  }
  function fire(hit) {
    const a = R.armed;
    au();
    if (a) {
      if ((S.pw[a] || 0) <= 0) { R.armed = null; ui.pw(); return; }
      S.pw[a]--; R.armed = null; S.st.bombs++;
      if (a === 'regen') { for (let i = 0; i < 12; i++) { const an = Math.random() * 6.283, rr = 2 + Math.random() * 9; spawnBomb('rain', Math.max(0, Math.min(W - 1, Math.round(hit.x + Math.cos(an) * rr))), Math.max(0, Math.min(D - 1, Math.round(hit.z + Math.sin(an) * rr))), i * 0.22); } toast('🌧️ Bombenregen!'); }
      else if (a === 'radar') startRadar(hit);
      else if (a === 'rush') { R.rush = 30; toast('✨ Erzrausch – 30 s doppelte Erze!'); sBuy(); }
      else spawnBomb(a, hit.x, hit.z);
      ui.pw(); return;
    }
    if (R.ammo < 1) { sDeny(); toast('Keine Bomben – gleich kommt Nachschub.'); return; }
    R.ammo--; S.st.bombs++; spawnBomb('normal', hit.x, hit.z); ui.ammo();
  }
  function startRadar(hit) {
    R.radar = 15; R.radarC = [hit.x + 0.5, hit.y, hit.z + 0.5]; R.radarList = [];
    const rr = 20;
    for (let y = 0; y < H; y++) for (let z = Math.max(0, hit.z - rr); z < Math.min(D, hit.z + rr); z++) for (let x = Math.max(0, hit.x - rr); x < Math.min(W, hit.x + rr); x++) {
      const t = T[idx(x, y, z)]; if (!(BL[t] && (BL[t].ore || t === CHEST))) continue;
      const dx = x - hit.x, dy = (y - hit.y) * 0.8, dz = z - hit.z; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      R.radarList.push(idx(x, y, z));
    }
    toast(`📡 Radar: ${R.radarList.length} Erzblöcke in der Nähe`); sTone(900, 0.4, 'sine', 0.1, 0, 1800);
  }
  function bagCount() { let n = 0; for (const k in S.bag) n += S.bag[k]; return n; }
  function collect(o, x, y, z, agg) {
    let n = 1; if (Math.random() < U('luck')) n++; if (R.rush > 0) n *= 2;
    const cap = U('bag'), have = bagCount();
    if (have + n > cap) {
      if (S.up.auto) { sell(true); }
      else { n = Math.max(0, cap - have); if (!n) { if (R.time - R.fullWarn > 2.5) { R.fullWarn = R.time; toast('🎒 Rucksack voll! Verkaufe deine Erze.'); sDeny(); } return; } }
    }
    S.bag[o.k] = (S.bag[o.k] || 0) + n; S.st.ores += n;
    agg[o.k] = (agg[o.k] || 0) + n;
    const c = BL[o.id].c;
    for (let i = 0; i < 2; i++) part({ k: 3, x: x + 0.5, y: y + 0.5, z: z + 0.5, vx: (Math.random() - 0.5) * 3, vy: 9 + Math.random() * 4, vz: (Math.random() - 0.5) * 3, s: 0.35, c: [c[0] / 255, c[1] / 255, c[2] / 255], e: 0.7, life: 0.9, t: 0, rot: Math.random() * 6, rs: 8 });
  }
  function chest(x, y, z) {
    const coins = Math.round((90 + Math.random() * 260) * Math.pow(4.2, S.mine));
    S.money += coins; S.earned += coins;
    let extra = '';
    if (Math.random() < 0.4) { const p = PWS[(Math.random() * PWS.length) | 0]; S.pw[p.k] = (S.pw[p.k] || 0) + 1; extra = ` + ${p.e} ${p.n}`; }
    floatText(x + 0.5, y + 1.5, z + 0.5, `Schatz! +${fmtN(coins)}${extra}`, '#ffd451', true);
    sCoins(); setTimeout(sBuy, 200); ui.money(); ui.pw();
  }
  function removeBlock(i, x, y, z, agg, deb) {
    const t = T[i]; T[i] = 0; HP[i] = 0; S.st.blocks++;
    const B = BL[t];
    if (B.ore) { collect(B.ore, x, y, z, agg); R.oreLeft--; }
    else if (t === CHEST) chest(x, y, z);
    if (deb) { const c = B.ore ? B.c : (B.top && !solid(x, y + 1, z) ? B.top : B.c); debris(x + 0.5, y + 0.5, z + 0.5, c); }
    markDirty(x, y, z);
  }
  function explode(cx, cy, cz, Rr, dmg, agg0) {
    const agg = agg0 || {};
    const x0 = Math.max(0, Math.floor(cx - Rr)), x1 = Math.min(W - 1, Math.ceil(cx + Rr)), y0 = Math.max(0, Math.floor(cy - Rr)), y1 = Math.min(H - 1, Math.ceil(cy + Rr)), z0 = Math.max(0, Math.floor(cz - Rr)), z1 = Math.min(D - 1, Math.ceil(cz + Rr));
    const R2 = Rr * Rr; let kills = [];
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2) continue;
      const i = idx(x, y, z), t = T[i]; if (!t || t === BED) continue;
      const f = 1 - Math.pow(Math.sqrt(d2) / Rr, 1.6) * 0.72;
      HP[i] -= dmg * f;
      if (HP[i] <= 0) kills.push(i, x, y, z); else markDirty(x, y, z);
    }
    const nk = kills.length / 4, pd = Math.min(1, 70 / Math.max(1, nk));
    for (let k = 0; k < kills.length; k += 4) removeBlock(kills[k], kills[k + 1], kills[k + 2], kills[k + 3], agg, Math.random() < pd);
    fireBurst(cx, cy, cz, Rr);
    R.fl.push({ x: cx, y: cy, z: cz, r: Rr * 3.2, i: 1.2 }); if (R.fl.length > 4) R.fl.shift();
    R.shake = Math.min(2.2, R.shake + Rr * 0.12);
    sBoom(Rr);
    if (!agg0) showAgg(agg, cx, cy + 2, cz);
    if (U('chain') > 0 && Math.random() < U('chain')) {
      for (let j = 0; j < 2; j++) { const a = Math.random() * 6.283, rr = Rr * 0.9; R.sched.push({ t: 0.22 + j * 0.15, fn: () => { const [r2, d2] = bombParams('mini'); explode(cx + Math.cos(a) * rr, cy - 0.5, cz + Math.sin(a) * rr, r2, d2); } }); }
    }
    ui.bag(); ui.prog();
  }
  function showAgg(agg, x, y, z) {
    let k = 0, best = -1;
    for (const o of ORES) if (agg[o.k]) { floatText(x, y + k * 1.4, z, `+${agg[o.k]} ${o.n}`, o.k === 'kohle' ? '#d9d2c8' : o.c); k++; best = Math.max(best, ORES.indexOf(o)); }
    if (best >= 0) sPick(best);
  }
  function bombStep(b, dt) {
    if (b.drill > 0) {
      const sp = 26, step = Math.max(1, Math.ceil(sp * dt / 0.35));
      for (let s = 0; s < step; s++) {
        b.y -= sp * dt / step;
        const cx = Math.floor(b.x), cy = Math.floor(b.y), cz = Math.floor(b.z);
        if (cy <= 0 || getT(cx, cy, cz) === BED) { b.drill = 0; return true; }
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
          if (a * a + c * c > 1.6) continue;
          const x = cx + a, z = cz + c; if (!inb(x, cy, z)) continue;
          const i = idx(x, cy, z); if (T[i] && T[i] !== BED) { b.agg = b.agg || {}; removeBlock(i, x, cy, z, b.agg, Math.random() < 0.5); }
        }
        if (cy < b.lastY) { b.drill -= b.lastY - cy; b.lastY = cy; }
        if (Math.random() < 0.5) part({ k: 4, x: b.x, y: b.y + 0.5, z: b.z, vx: (Math.random() - 0.5) * 10, vy: 6 + Math.random() * 6, vz: (Math.random() - 0.5) * 10, s: 0.12, c: [1, 0.75, 0.3], e: 1, life: 0.5, t: 0, rot: 0, rs: 0 });
        if (b.drill <= 0) return true;
      }
      R.shake = Math.max(R.shake, 0.25);
      return false;
    }
    b.vy -= (b.type === 'mega' ? 44 : 38) * dt;
    const d = Math.hypot(b.vx, b.vy, b.vz) * dt, n = Math.max(1, Math.ceil(d / 0.3));
    for (let s = 0; s < n; s++) {
      const px = b.x, py = b.y, pz = b.z;
      b.x += b.vx * dt / n; b.y += b.vy * dt / n; b.z += b.vz * dt / n;
      if (b.x < 0 || b.z < 0 || b.x >= W || b.z >= D) { if (b.y < -10) return 'gone'; continue; }
      if (b.y < -5) return 'gone';
      if (b.type === 'scatter' && !b.split && b.y - b.ty < 13 && b.y > b.ty) {
        b.split = true;
        for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + Math.random() * 0.4, sp = 5 + Math.random() * 4; R.bombs.push({ type: 'shard', x: b.x, y: b.y, z: b.z, vx: Math.cos(a) * sp, vy: b.vy * 0.5 + 4, vz: Math.sin(a) * sp, ty: -1, drill: 0, split: true, wob: Math.random() * 6 }); }
        sTone(700, 0.15, 'square', 0.06);
        return 'gone';
      }
      if (solid(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z))) {
        if (b.type === 'drill') { b.drill = 16; b.lastY = Math.floor(b.y); b.vx = b.vz = 0; return false; }
        b.x = px; b.y = py; b.z = pz; return true;
      }
    }
    return false;
  }
  function drawBomb(b) {
    const sc = b.type === 'mega' ? 1.9 : b.type === 'shard' ? 0.6 : b.type === 'rain' ? 0.75 : 1;
    const band = b.type === 'mega' ? [1, 0.78, 0.2] : b.type === 'scatter' || b.type === 'shard' ? [0.7, 0.4, 1] : b.type === 'rain' ? [0.3, 0.7, 1] : [0.95, 0.25, 0.2];
    const wob = Math.sin(R.time * 9 + b.wob) * 0.04 * sc, x = b.x + wob, y = b.y, z = b.z;
    if (b.type === 'drill') {
      box(x, y + 0.6, z, 0.85, 1.2, 0.85, 0.55, 0.58, 0.62, 0); box(x, y + 0.95, z, 0.9, 0.18, 0.9, 0.95, 0.25, 0.2, 0);
      box(x, y - 0.15, z, 0.6, 0.45, 0.6, 0.7, 0.72, 0.76, 0); box(x, y - 0.5, z, 0.32, 0.35, 0.32, 0.85, 0.86, 0.9, 0);
      box(x, y + 1.35, z, 0.18, 0.25, 0.18, 1, 0.85, 0.3, b.drill > 0 ? 1 : 0.6);
    } else {
      const k = 0.11, bc = 0.12;
      box(x, y, z, 0.9 * sc, 0.9 * sc, 0.9 * sc, bc, bc, bc + 0.02, 0);
      box(x, y, z, 1.1 * sc, 0.66 * sc, 0.66 * sc, k, k, k + 0.02, 0); box(x, y, z, 0.66 * sc, 1.1 * sc, 0.66 * sc, k, k, k + 0.02, 0); box(x, y, z, 0.66 * sc, 0.66 * sc, 1.1 * sc, k, k, k + 0.02, 0);
      box(x, y, z, 1.13 * sc, 0.17 * sc, 1.13 * sc, band[0], band[1], band[2], 0.15);
      box(x, y + 0.62 * sc, z, 0.32 * sc, 0.2 * sc, 0.32 * sc, 0.5, 0.5, 0.52, 0);
      box(x, y + 0.82 * sc, z, 0.11 * sc, 0.26 * sc, 0.11 * sc, 0.55, 0.38, 0.2, 0);
      const fl = 0.7 + Math.random() * 0.3;
      box(x, y + 1.02 * sc, z, 0.2 * sc * fl, 0.2 * sc * fl, 0.2 * sc * fl, 1, 0.85, 0.3, 1);
    }
    if (b.y > 0 && b.x >= 0 && b.z >= 0 && b.x < W && b.z < D && b.drill <= 0) {
      const ty = topAt(b.x, b.z); if (ty >= 0 && ty < b.y) { const s = 0.9 * sc * Math.max(0.35, 1 - (b.y - ty) / 45); box(Math.floor(b.x) + 0.5, ty + 1.02, Math.floor(b.z) + 0.5, s, 0.04, s, 0.06, 0.06, 0.08, 0); }
    }
  }

  // ---------- Verkaufen / Shop ----------
  function bagValue() { let v = 0; for (const k in S.bag) v += (OREK[k] ? OREK[k].v : 0) * S.bag[k]; return Math.round(v * U('price')); }
  function sell(auto) {
    const v = bagValue(); if (!v) { if (!auto) { sDeny(); toast('Der Rucksack ist leer.'); } return; }
    S.money += v; S.earned += v; S.bag = {};
    au(); sCoins(); toast(`${auto ? 'Auto-Verkauf: ' : 'Verkauft: '}+${fmtN(v)} Münzen`);
    const bt = ui.sellBtn.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const el = h('div.eb-ft', { text: `+${fmtN(v)}`, style: { color: '#ffd451', fontSize: '24px', transform: `translate(${bt.left - rr.left + 20}px,${bt.top - rr.top - 10}px)` } }); root.append(el);
    el.animate([{ opacity: 1, transform: el.style.transform }, { opacity: 0, transform: `translate(${bt.left - rr.left + 20}px,${bt.top - rr.top - 70}px)` }], { duration: 1100, easing: 'ease-out' }).onfinish = () => el.remove();
    ui.money(); ui.bag(); save();
  }

  // ---------- Oberfläche ----------
  const ui = {};
  {
    const money = h('span', { text: '0' }), mineEl = h('div.eb-mine'), progI = h('i');
    const tl = h('div.eb-tl.eb-card', null, h('div.eb-money', null, h('i.eb-coin'), money), mineEl, h('div.eb-prog', null, progI));
    const muteB = h('button.eb-btn', { title: 'Ton', on: { click: () => { S.mute = !S.mute; if (master) master.gain.value = S.mute ? 0 : 0.55; muteB.textContent = S.mute ? '🔇' : '🔊'; save(); } } }, S.mute ? '🔇' : '🔊');
    const helpB = h('button.eb-btn', { title: 'Hilfe', text: '?', on: { click: () => showHelp() } });
    const shopB = h('button.eb-btn.gold', { on: { click: () => openShop('up') } }, '🛒 Shop');
    const tr = h('div.eb-tr', null, helpB, muteB, shopB);
    const bagH = h('div.eb-bagh'), bagI = h('i'), oresEl = h('div.eb-ores');
    const bag = h('div.eb-bag.eb-card', { on: { click: () => openShop('bag') } }, bagH, h('div.eb-bagbar', null, bagI), oresEl);
    const sellBtn = h('button.eb-btn.green', { on: { click: () => sell(false) } });
    const bl2 = h('div.eb-bl', null, bag, sellBtn);
    const pwBar = h('div.eb-pw.eb-card');
    const pwBtns = {};
    for (const p of PWS) {
      const cnt = h('b'), b = h('button.eb-pwb', { title: `${p.n}: ${p.d}`, on: { click: () => { au(); if ((S.pw[p.k] || 0) <= 0) { openShop('pw'); return; } R.armed = R.armed === p.k ? null : p.k; if (R.armed && p.k === 'rush') { fire({ x: 0, y: 0, z: 0 }); return; } ui.pw(); toast(R.armed ? `${p.e} ${p.n} bereit – tippe auf den Boden` : 'Normale Bombe'); sTone(700, 0.06, 'triangle', 0.08); } } }, p.e, cnt);
      pwBtns[p.k] = { b, cnt }; pwBar.append(b);
    }
    const pips = h('div.eb-pips'), relI = h('i');
    const ammo = h('div.eb-ammo.eb-card', null, h('div.eb-ammoh', { text: 'Bomben' }), pips, h('div.eb-rel', null, relI));
    const toastEl = h('div.eb-toast.eb-card'), badges = h('div.eb-badges');
    root.append(tl, tr, bl2, pwBar, ammo, toastEl, badges);
    let lastMoney = -1, lastAmmo = -1, lastMag = -1;
    Object.assign(ui, {
      sellBtn, toastEl, badges,
      money: () => { if (lastMoney !== S.money) { lastMoney = S.money; money.textContent = fmtN(S.money); } },
      prog: () => { const p = Math.max(0, R.oreLeft / R.oreTotal); progI.style.width = (p * 100).toFixed(1) + '%'; mineEl.textContent = `${mine.n} · Erze übrig ${Math.round(p * 100)} %`; },
      bag: () => {
        const n = bagCount(), cap = U('bag'); bagH.replaceChildren(h('b', { text: '🎒 Rucksack' }), h('span', { text: `${n} / ${cap}` }));
        bagI.style.width = Math.min(100, n / cap * 100) + '%'; bag.classList.toggle('full', n >= cap);
        oresEl.replaceChildren(...ORES.filter((o) => S.bag[o.k]).map((o) => h('span', null, sw(o.c), String(S.bag[o.k]))));
        const v = bagValue(); sellBtn.replaceChildren(h('span', { text: 'Verkaufen' }), h('i.eb-coin'), h('span', { text: fmtN(v) })); sellBtn.disabled = !v;
      },
      pw: () => { for (const p of PWS) { const n = S.pw[p.k] || 0; pwBtns[p.k].cnt.textContent = n; pwBtns[p.k].b.classList.toggle('zero', !n); pwBtns[p.k].b.classList.toggle('on', R.armed === p.k); } },
      ammo: () => {
        const mag = U('mag'), a = Math.floor(R.ammo);
        if (a !== lastAmmo || mag !== lastMag) { lastAmmo = a; lastMag = mag; pips.replaceChildren(...Array.from({ length: mag }, (_, i) => h('i.eb-pip' + (i < a ? '.on' : '')))); }
        relI.style.width = (R.ammo >= mag ? 100 : (R.relT / U('rel')) * 100) + '%';
      },
    });
  }
  let toastT = 0;
  function toast(t) { ui.toastEl.textContent = t; ui.toastEl.style.opacity = 1; toastT = 2.4; }
  function badges() {
    const list = [];
    if (R.rush > 0) list.push(`✨ Erzrausch ${Math.ceil(R.rush)} s`);
    if (R.radar > 0) list.push(`📡 Radar ${Math.ceil(R.radar)} s`);
    const key = list.join('|'); if (ui.badges.dataset.k === key) return; ui.badges.dataset.k = key;
    ui.badges.replaceChildren(...list.map((t) => h('div.eb-badge.eb-card', { text: t })));
  }

  let ov = null;
  function closeOv() { if (ov) { ov.remove(); ov = null; } }
  function overlay(title, build) {
    closeOv();
    const body = h('div', { style: { display: 'contents' } });
    const pan = h('div.eb-panel.eb-card', null, h('div.eb-ph', null, h('h3', { text: title }), h('button.eb-btn', { text: '✕', on: { click: closeOv } })), body);
    ov = h('div.eb-ov', { on: { pointerdown: (e) => { if (e.target === ov) closeOv(); } } }, pan);
    root.append(ov); build(body);
  }
  function lvBar(l, m) { if (m > 16) return h('div.eb-lvbar', null, h('i.on', { style: { flex: l / m } }), h('i', { style: { flex: 1 - l / m + 0.0001 } })); return h('div.eb-lvbar', null, ...Array.from({ length: m }, (_, i) => h('i' + (i < l ? '.on' : '')))); }
  function openShop(tab) {
    overlay('Shop', (body) => {
      const tabs = h('div.eb-tabs'), list = h('div.eb-list');
      const T5 = [['up', '⚙️ Upgrades'], ['pw', '🧨 Power-ups'], ['bag', '🎒 Rucksack'], ['orders', '📜 Aufträge'], ['mines', '⛏️ Minen'], ['stats', '📊 Statistik']];
      const moneyLine = h('div', { style: { padding: '8px 16px 0', font: '700 15px var(--font)', display: 'flex', alignItems: 'center', gap: '8px' } });
      const render = () => {
        moneyLine.replaceChildren(h('i.eb-coin'), h('span', { text: fmtN(S.money) + ' Münzen' }));
        tabs.replaceChildren(...T5.map(([k, n]) => h('button.eb-tab' + (k === tab ? '.on' : ''), { text: n, on: { click: () => { tab = k; render(); } } })));
        list.replaceChildren(...build(tab, render));
      };
      body.append(moneyLine, tabs, list); render();
    });
  }
  function build(tab, re) {
    const buyBtn = (cost, ok, fn, label) => h('button.eb-btn' + (ok ? '.gold' : ''), { disabled: !ok, on: { click: () => { if (S.money < cost) { sDeny(); return; } S.money -= cost; fn(); au(); sBuy(); ui.money(); save(); re(); } } }, label || '', h('i.eb-coin'), fmtN(cost));
    if (tab === 'up') return UPS.map((u) => {
      const l = S.up[u.k] || 0, maxd = l >= u.max, c = upCost(u, l);
      return h('div.eb-item', null, h('h4', { text: u.n }), h('p', { text: u.d }),
        h('div.eb-lv', null, h('span', { text: `Stufe ${l}/${u.max}` }), h('span', { text: maxd ? u.fmt(u.val(l)) : `${u.fmt(u.val(l))} → ${u.fmt(u.val(l + 1))}` })), lvBar(l, u.max),
        maxd ? h('button.eb-btn', { disabled: true, text: 'Maximal' }) : buyBtn(c, S.money >= c, () => { S.up[u.k] = l + 1; if (u.k === 'mag') R.ammo = Math.min(U('mag'), R.ammo + 1); ui.bag(); ui.ammo(); }, 'Kaufen '));
    });
    if (tab === 'pw') return PWS.map((p) => {
      const c = Math.round(p.cost * Math.pow(2.2, S.mine));
      return h('div.eb-item', null, h('h4', null, h('span', { text: p.e, style: { fontSize: '22px' } }), p.n), h('p', { text: p.d }), h('div.eb-lv', null, h('span', { text: `Im Lager: ${S.pw[p.k] || 0}` })),
        h('div', { style: { display: 'flex', gap: '6px' } }, buyBtn(c, S.money >= c, () => { S.pw[p.k] = (S.pw[p.k] || 0) + 1; ui.pw(); }, '1× '), buyBtn(c * 5, S.money >= c * 5, () => { S.pw[p.k] = (S.pw[p.k] || 0) + 5; ui.pw(); }, '5× ')));
    });
    if (tab === 'bag') {
      const items = ORES.filter((o) => S.bag[o.k]).map((o) => h('div.eb-item', null, h('h4', null, sw(o.c), o.n), h('div.eb-lv', null, h('span', { text: `${S.bag[o.k]} Stück` }), h('span', { text: `je ${fmtN(o.v * U('price'))}` })), h('div.eb-lv', null, h('span', { text: 'Wert' }), h('b', { text: fmtN(o.v * S.bag[o.k] * U('price')) }))));
      const v = bagValue();
      items.unshift(h('div.eb-item', null, h('h4', { text: `🎒 ${bagCount()} / ${U('bag')} Erze` }), h('p', { text: v ? 'Verkaufe alles auf einmal beim Händler.' : 'Noch leer. Sprenge Erze frei – sie landen automatisch hier.' }),
        h('button.eb-btn.green', { disabled: !v, on: { click: () => { sell(false); re(); } } }, 'Alles verkaufen ', h('i.eb-coin'), fmtN(v))));
      items.push(h('div.eb-item', null, h('h4', { text: 'Erz-Preise' }), ...mine.ores.map(([k]) => h('div.eb-lv', null, h('span', null, sw(OREK[k].c), ' ' + OREK[k].n), h('span', { text: fmtN(OREK[k].v * U('price')) })))));
      return items;
    }
    if (tab === 'orders') {
      return [...S.orders.map((o, i) => {
        const ore = OREK[o.k], have = S.bag[o.k] || 0, ok = have >= o.n;
        return h('div.eb-item', null, h('h4', null, sw(ore.c), `${o.n}× ${ore.n}`), h('p', { text: `Du hast ${have}. Belohnung statt Verkauf – fast doppelt so viel.` }),
          h('div.eb-lv', null, h('span', { text: 'Belohnung' }), h('span', null, h('i.eb-coin', { style: { width: '13px', height: '13px', verticalAlign: '-2px' } }), ' ' + fmtN(o.r))),
          h('button.eb-btn' + (ok ? '.green' : ''), { disabled: !ok, text: ok ? 'Abgeben' : `Noch ${o.n - have} fehlen`, on: { click: () => { if ((S.bag[o.k] || 0) < o.n) return; S.bag[o.k] -= o.n; if (!S.bag[o.k]) delete S.bag[o.k]; S.money += o.r; S.earned += o.r; S.orders[i] = newOrder(); au(); sCoins(); toast(`📜 Auftrag erfüllt: +${fmtN(o.r)}`); ui.money(); ui.bag(); save(); re(); } } }));
      }), h('div.eb-item', null, h('h4', { text: 'Neue Aufträge' }), h('p', { text: 'Passen dir die Aufträge nicht? Tausche alle drei aus.' }), buyBtn(Math.round(40 * Math.pow(3, S.mine)), S.money >= Math.round(40 * Math.pow(3, S.mine)), () => { S.orders = [newOrder(), newOrder(), newOrder()]; }, 'Tauschen '))];
    }
    if (tab === 'mines') {
      const out = MINES.map((m, i) => {
        const own = S.unl.includes(i), cur = S.mine === i;
        return h('div.eb-item' + (cur ? '.cur' : ''), null, h('h4', null, h('span.eb-sw', { style: { width: '18px', height: '18px', background: `linear-gradient(${m.sky[0]},${m.sky[1]})` } }), m.n), h('p', { text: m.d }),
          h('div.eb-ores', null, ...m.ores.map(([k]) => h('span', null, sw(OREK[k].c), OREK[k].n))),
          h('div.eb-lv', null, h('span', { text: `Gestein ×${String(m.hp).replace('.', ',')} härter` })),
          cur ? h('button.eb-btn', { disabled: true, text: 'Du bist hier' })
            : own ? h('button.eb-btn.green', { text: 'Hinreisen', on: { click: () => { switchMine(i); closeOv(); } } })
              : buyBtn(m.cost, S.money >= m.cost, () => { S.unl.push(i); setTimeout(() => { switchMine(i); closeOv(); }, 0); }, 'Freischalten '));
      });
      out.push(h('div.eb-item', null, h('h4', { text: '♻️ Mine neu befüllen' }), h('p', { text: `Neue Insel in ${mine.n} mit frischen Erzen. Der Rucksack bleibt.` }),
        h('button.eb-btn', { text: 'Neu befüllen', on: { click: (e) => { const b = e.currentTarget; if (b.dataset.sure) { refill(); closeOv(); } else { b.dataset.sure = 1; b.textContent = 'Sicher? Nochmal tippen'; } } } })));
      return out;
    }
    const st = S.st;
    return [h('div.eb-item', null, h('h4', { text: '📊 Statistik' }), ...[['Insgesamt verdient', fmtN(S.earned)], ['Bomben geworfen', fmtN(st.bombs)], ['Blöcke gesprengt', fmtN(st.blocks)], ['Erze gesammelt', fmtN(st.ores)], ['Minen freigeschaltet', `${S.unl.length} / ${MINES.length}`]].map(([a, b]) => h('div.eb-lv', null, h('span', { text: a }), h('b', { text: b }))))];
  }
  function switchMine(i) { save(); S.mine = i; S.seed = (Math.random() * 1e9) | 0; S.holes = []; R.bombs = []; R.parts = []; R.radar = 0; loadMine(true); toast(`⛏️ Willkommen in ${mine.n}!`); ui.prog(); ui.bag(); save(); }
  function refill() { S.seed = (Math.random() * 1e9) | 0; S.holes = []; R.bombs = []; R.radar = 0; loadMine(true); toast('♻️ Frische Insel – neue Erze warten!'); ui.prog(); save(); }
  function showHelp(first) {
    overlay('So geht Erzbomber', (body) => {
      body.append(h('div.eb-help', null,
        h('div', null, 'Unter der Erde liegen ', h('b', { text: 'Erze' }), '. Sprenge sie frei – sie landen von allein in deinem Rucksack.'),
        h('ul', null,
          h('li', null, h('b', { text: 'Tippen' }), ' auf den Boden: Bombe fällt genau dort runter. Der Ring zeigt den Krater.'),
          h('li', null, h('b', { text: 'Ziehen' }), ' dreht die Insel, ', h('b', { text: 'zwei Finger' }), ' zoomen und verschieben (Maus: Rad zoomt, Rechtsklick verschiebt).'),
          h('li', null, 'Bomben laden von selbst nach. Hartes Gestein braucht mehrere Treffer oder mehr ', h('b', { text: 'Sprengkraft' }), '.'),
          h('li', null, h('b', { text: 'Verkaufen' }), ' bringt Münzen. Im ', h('b', { text: 'Shop' }), ' gibt es Upgrades, Power-ups, Aufträge und neue Minen.'),
          h('li', null, 'Power-ups unten: antippen, dann auf den Boden tippen. ', h('b', { text: 'Schatztruhen' }), ' geben viele Münzen.'),
          h('li', null, 'Tasten: 1–6 Power-ups, V verkaufen, S Shop.')),
        h('button.eb-btn.gold', { text: first ? "Los geht's!" : 'Weiter', style: { alignSelf: 'center', marginTop: '6px', padding: '0 30px' }, on: { click: () => { S.help = true; save(); closeOv(); au(); } } })));
    });
  }

  // ---------- Speichern ----------
  function save() {
    S.holes = holesEncode();
    store.set('gErzSave', S);
    if (S.earned > store.get('gErzBest', 0)) store.set('gErzBest', Math.floor(S.earned));
  }

  // ---------- Eingabe ----------
  const ptr = new Map(); let gest = null, tapStart = null;
  const lp = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    au(); cv.setPointerCapture(e.pointerId);
    const p = lp(e); ptr.set(e.pointerId, p);
    if (ptr.size === 1) { tapStart = { p, t: performance.now(), moved: false, btn: e.button }; gest = null; }
    else { tapStart = null; const [a, b] = [...ptr.values()]; gest = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist: cam.dist }; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = lp(e);
    if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse') R.hover = pick(p[0], p[1]); return; }
    const old = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1 && tapStart) {
      if (!tapStart.moved && Math.hypot(p[0] - tapStart.p[0], p[1] - tapStart.p[1]) > 8) tapStart.moved = true;
      if (tapStart.moved) {
        const dx = p[0] - old[0], dy = p[1] - old[1];
        if (tapStart.btn === 2 || e.shiftKey) pan(dx, dy);
        else { cam.yaw -= dx * 0.0085; cam.pitch = Math.max(0.3, Math.min(1.45, cam.pitch + dy * 0.006)); }
      }
      if (e.pointerType === 'mouse') R.hover = null;
    } else if (ptr.size >= 2 && gest) {
      const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      cam.dist = Math.max(28, Math.min(150, gest.dist * gest.d / Math.max(20, d)));
      pan(m[0] - gest.m[0], m[1] - gest.m[1]); gest.m = m;
    }
  });
  const up = (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (tapStart && !tapStart.moved && ptr.size === 0 && performance.now() - tapStart.t < 600 && tapStart.btn !== 2) {
      const hit = pick(tapStart.p[0], tapStart.p[1]);
      if (hit) { fire(hit); R.hover = hit; R.tapMark = 1.2; }
    }
    if (ptr.size === 0) { tapStart = null; gest = null; } else if (ptr.size === 1) { gest = null; tapStart = null; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(28, Math.min(150, cam.dist * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  function pan(dx, dy) {
    const k = cam.dist * 0.0016, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    camT[0] = Math.max(0, Math.min(W, camT[0] - (c * dx - s * dy * 1.2) * k));
    camT[2] = Math.max(0, Math.min(D, camT[2] - (-s * dx - c * dy * 1.2) * k));
  }
  const onKey = (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const n = +e.key; if (n >= 1 && n <= 6) { const p = PWS[n - 1]; if ((S.pw[p.k] || 0) > 0) { R.armed = R.armed === p.k ? null : p.k; if (R.armed === 'rush') fire({ x: 0, y: 0, z: 0 }); ui.pw(); } }
    else if (e.key === 'v' || e.key === 'V') sell(false);
    else if (e.key === 's' || e.key === 'S') { if (ov) closeOv(); else openShop('up'); }
  };
  document.addEventListener('keydown', onKey);

  // ---------- Schleife ----------
  let raf = 0, last = performance.now(), alive = true;
  const sun = [0.45, 0.8, 0.35]; { const l = Math.hypot(...sun); sun[0] /= l; sun[1] /= l; sun[2] /= l; }
  const fogC = (m) => rgb(m.fog).map((q) => q / 255);
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; R.time += dt;
    // Nachladen
    const mag = U('mag');
    if (R.ammo < mag) { R.relT += dt; if (R.relT >= U('rel')) { R.relT = 0; R.ammo = Math.min(mag, R.ammo + 1); } } else R.relT = 0;
    ui.ammo();
    // Zeitpläne
    for (let i = R.sched.length - 1; i >= 0; i--) { const s = R.sched[i]; s.t -= dt; if (s.t <= 0) { R.sched.splice(i, 1); s.fn(); } }
    // Bomben
    for (let i = R.bombs.length - 1; i >= 0; i--) {
      const b = R.bombs[i], r = bombStep(b, dt);
      if (r === 'gone') { R.bombs.splice(i, 1); continue; }
      if (r === true) { R.bombs.splice(i, 1); const [rr, dd] = bombParams(b.type); if (b.agg) { explode(b.x, b.y, b.z, rr, dd, b.agg); showAgg(b.agg, b.x, b.y + 2, b.z); } else explode(b.x, b.y, b.z, rr, dd); }
    }
    // Teilchen
    const P = R.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      p.rot += p.rs * dt;
      if (p.k === 0 || p.k === 4) {
        p.vy -= 30 * dt;
        const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
        if (solid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) { if (p.k === 4) { p.t = p.life; continue; } p.vy *= -0.25; p.vx *= 0.55; p.vz *= 0.55; p.rs *= 0.5; if (Math.abs(p.vy) < 1) p.vy = 0; }
        else { p.x = nx; p.y = ny; p.z = nz; }
      } else if (p.k === 1) { p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; p.vy = p.vy * (1 - 2.5 * dt) + 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 2) { p.vx *= 1 - dt; p.vz *= 1 - dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 3) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    }
    // Zeiten
    if (R.radar > 0) R.radar -= dt; if (R.rush > 0) R.rush -= dt; if (R.tapMark > 0) R.tapMark -= dt;
    for (const f of R.fl) f.i *= Math.pow(0.02, dt);
    R.shake *= Math.pow(0.004, dt);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toastEl.style.opacity = 0; }
    badges();
    R.saveT += dt; if (R.saveT > 12) { R.saveT = 0; save(); }
    if (R.oreLeft / R.oreTotal < 0.06 && !R.emptyWarn) { R.emptyWarn = true; toast('Diese Mine ist fast leer – im Shop unter „Minen“ neu befüllen.'); }
    // Chunks neu bauen (höchstens 8 pro Bild)
    let rebuilt = 0; for (const c of chunks) if (c.dirty && rebuilt < 8) { meshChunk(c); rebuilt++; }
    render();
  }
  function render() {
    camUpdate();
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const fc = fogC(mine), fogR = [cam.dist + 15, cam.dist + 150];
    // Welt
    gl.useProgram(PC.p);
    gl.uniformMatrix4fv(PC.u.uVP, false, cam.vp); gl.uniform3fv(PC.u.uFog, fc); gl.uniform2fv(PC.u.uFogR, fogR); gl.uniform3fv(PC.u.uEye, cam.eye);
    gl.uniform3fv(PC.u.uTint, mine.tint); gl.uniform1f(PC.u.uTime, R.time);
    const fl = new Float32Array(16), fi = new Float32Array(4);
    R.fl.forEach((f, i) => { fl[i * 4] = f.x; fl[i * 4 + 1] = f.y; fl[i * 4 + 2] = f.z; fl[i * 4 + 3] = f.r; fi[i] = f.i; });
    for (let i = R.fl.length; i < 4; i++) fl[i * 4 + 3] = 1;
    gl.uniform4fv(PC.u.uFl, fl); gl.uniform1fv(PC.u.uFlI, fi);
    for (const c of chunks) if (c.n) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
    // Instanzen
    icount = 0;
    for (const b of R.bombs) drawBomb(b);
    for (const p of R.parts) {
      const a = p.t / p.life; let s = p.s, c = p.c, e = p.e;
      if (p.k === 0) { if (a > 0.75) s *= (1 - a) / 0.25; }
      else if (p.k === 1) { s *= 1 + a * 1.6; const q = a; c = q < 0.3 ? [1, 0.9 - q, 0.35 - q] : q < 0.6 ? [1, 0.5 - (q - 0.3), 0.08] : [0.55 - (q - 0.6), 0.2, 0.12]; e = Math.max(0, 1 - a * 1.3); if (a > 0.7) s *= (1 - a) / 0.3; }
      else if (p.k === 2) { s *= 0.7 + a * 1.1; if (a > 0.5) s *= (1 - a) / 0.5; const g = 0.42 + a * 0.3; c = [g, g, g + 0.02]; }
      else if (p.k === 3) { if (a > 0.7) s *= (1 - a) / 0.3; }
      else if (p.k === 4) { s *= 1 - a; }
      box(p.x, p.y, p.z, s, s, s, c[0], c[1], c[2], e, p.rot);
    }
    // Zielring
    const hv = R.hover && (R.tapMark > 0 || !('ontouchstart' in window) || R.armed) ? R.hover : null;
    if (hv) {
      let rr = bombParams(R.armed === 'mega' ? 'mega' : R.armed === 'drill' ? 'drill' : 'normal')[0];
      if (R.armed === 'regen') rr = 11; if (R.armed === 'radar') rr = 20; if (R.armed === 'scatter') rr = U('rad') * 2.4;
      const col = R.armed ? [1, 0.82, 0.3] : [1, 1, 1], ty = topAt(hv.x, hv.z) + 1.05, n = Math.max(16, Math.round(rr * 7)), pul = 0.8 + Math.sin(R.time * 6) * 0.2;
      for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R.time * 0.5; const px = hv.x + 0.5 + Math.cos(a) * rr, pz = hv.z + 0.5 + Math.sin(a) * rr; box(px, Math.max(ty, topAt(px, pz) + 1.05), pz, 0.22 * pul, 0.08, 0.22 * pul, col[0], col[1], col[2], 1); }
      box(hv.x + 0.5, ty + 0.02, hv.z + 0.5, 0.5, 0.06, 0.5, col[0], col[1], col[2], 1);
    }
    if (icount) {
      gl.useProgram(PI.p);
      gl.uniformMatrix4fv(PI.u.uVP, false, cam.vp); gl.uniform3fv(PI.u.uSun, sun); gl.uniform3fv(PI.u.uFog, fc); gl.uniform2fv(PI.u.uFogR, fogR); gl.uniform3fv(PI.u.uEye, cam.eye); gl.uniform3fv(PI.u.uTint, mine.tint); gl.uniform1f(PI.u.uX, 0); gl.uniform1f(PI.u.uTime, R.time);
      gl.bindVertexArray(INST.vao); gl.bindBuffer(gl.ARRAY_BUFFER, INST.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, IDATA.subarray(0, icount * IS));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, icount);
    }
    // Radar (durch die Erde sichtbar)
    if (R.radar > 0) {
      xcount = 0;
      for (const i of R.radarList) { const t = T[i]; if (!t) continue; const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0; xbox(x + 0.5, y + 0.5, z + 0.5, 0.5 + 0.12 * Math.sin(R.time * 5 + i), t === 20 ? [120, 112, 104] : BL[t].c); }
      if (xcount) {
        gl.useProgram(PI.p); gl.uniform1f(PI.u.uX, 1);
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(XINST.vao); gl.bindBuffer(gl.ARRAY_BUFFER, XINST.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, XDATA.subarray(0, xcount * IS));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, xcount);
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      }
    }
    gl.bindVertexArray(null);
    // Schwebende Texte
    for (let i = R.texts.length - 1; i >= 0; i--) {
      const t = R.texts[i]; t.t += 1 / 60;
      if (t.t > t.life) { t.el.remove(); R.texts.splice(i, 1); continue; }
      const p = project(t.x, t.y + t.t * 2.2, t.z);
      if (!p) { t.el.style.opacity = 0; continue; }
      t.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${t.t < 0.15 ? 0.6 + t.t / 0.15 * 0.4 : 1})`;
      t.el.style.opacity = t.t > t.life - 0.4 ? (t.life - t.t) / 0.4 : 1;
    }
  }

  // ---------- Start ----------
  loadMine(!S.holes || !S.holes.length ? !store.get('gErzSave', null) : false);
  ui.money(); ui.bag(); ui.pw(); ui.ammo(); ui.prog();
  for (const c of chunks) meshChunk(c);
  raf = requestAnimationFrame(frame);
  if (!S.help) showHelp(true);
  // Test-Zugriff
  window.__eb = { S, R, T, fire: (x, z) => fire({ x, y: topAt(x, z), z }), explode, topAt, pick, cam, camT, save, sell, openShop, switchMine, MINES, idx };

  return new Promise((resolve) => {
    const end = () => {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', onKey);
      try { save(); } catch (e) { /* egal */ }
      try { if (AC) AC.close(); } catch (e) { /* egal */ }
      const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      delete window.__eb;
      resolve({ score: Math.floor(S.earned) });
    };
    fx.signal.addEventListener('abort', end, { once: true });
  });
}
