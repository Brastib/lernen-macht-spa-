// Kartenkrieg: Echtzeit-Roguelike im Papierpanzer-Look. Alle fahren, springen und schießen gleichzeitig.
// Start nur mit der Standardkanone, nach jeder Runde eine Karte aus 5 (Pool in rogcards.js). Runden-Ziel einstellbar, auch endlos.
// Eigene Engine (die Papierpanzer-Arena in tanks.js ist rundenbasiert). Gelände = Höhenlinie, Explosionen graben Krater.
import { h, icon } from './ui.js';
import { isDark, inkOf, rng, FONT } from './sketch.js';
import { paintTank } from './tanks.js';
import { MOODS, mix, rgba, makeSky, drawMountains } from './tankfx.js';
import { CATS, RARE, CARD, statsFor, drawHand } from './rogcards.js';
import { MAP as TMAP } from './tankdata.js';
import { recordDuel, recordCpu } from './profiles.js';

// Arena-Größe: am Handy kleiner, damit die Panzer größer erscheinen (wird beim Start gesetzt)
let W = 1600, H = 900, NC = W / 4 + 1, FLOOR = H - 36, HOR = H * 0.52;
const CW = 4, G = 1500, BG = 1100, STEP = 1 / 120;
function arena(small) { W = small ? 1150 : 1600; H = small ? 650 : 900; NC = W / CW + 1; FLOOR = H - 36; HOR = H * 0.52; }
const MOOD_IDS = ['meadow', 'twin', 'canyon', 'islands', 'dunes', 'volcano', 'glacier', 'mesa', 'city', 'steps', 'moon', 'peaks'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const D2R = Math.PI / 180;
const FWC = ['#ff5a7a', '#ffd166', '#5ad1ff', '#7dff9a', '#c08aff', '#ff9a3c'];
export const ROGUE_KEYS = {
  p1: 'A/D fahren · W springen (halten = Düse) · Q/E zielen · S oder Leertaste schießen · Maus zielt, Klick schießt',
  p2: 'J/L oder ←/→ fahren · I oder ↑ springen · U/O oder ,/. zielen · K, ↓ oder Enter schießen',
};

export function rogue(fx, cfg) {
  return new Promise((done) => {
    arena(Math.max(innerWidth, innerHeight) < 1000);
    const dark = isDark(), ink = inkOf(dark);
    let rand = rng((cfg.seed || Date.now()) >>> 0);
    const target = cfg.target || 0;   // 0 = endlos
    const P = cfg.players.map((p, i) => ({ ...p, i, cards: [], wins: 0, kills: 0, deaths: 0, dmg: 0, slot: -1 }));
    let nh = 0; P.forEach((p) => { if (!p.cpu && !p.net) p.slot = nh++; });   // Online-Gäste (p.net) steuern vom eigenen Gerät

    // ---------- DOM ----------
    const cv = h('canvas.trgcv'), layer = h('div.trglayer');
    const pauseBtn = h('button.trgpause', { 'aria-label': 'Pause', on: { click: () => pause() } }, icon('pause'));
    const wrap = h('div.trg', null, cv, pauseBtn, layer);
    fx.stage.replaceChildren(wrap);
    let x = cv.getContext('2d');   // let: Figuren werden zum Verpixeln kurz auf eine kleine Leinwand gezeichnet
    let cw = 1, ch = 1, dpr = 1, sc = 1, ox = 0, oy = 0;
    const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); cw = Math.max(1, r.width); ch = Math.max(1, r.height); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); bgKey = ''; tDirty = true; };
    const ro = new ResizeObserver(size); ro.observe(wrap);

    // ---------- Zustand ----------
    const ground = new Float32Array(NC);
    let tanks = [], bullets = [], mines = [], parts = [], bolts = [], later = [], scorch = [], hazards = [], turrets = [];
    let phase = 'idle', cd = 0, endT = 0, ts = 1, shake = 0, time = 0, roundT = 0, stormT = 0, round = 0, winner = null, paused = false, banner = null, feed = [];
    let mood = MOODS.meadow, moodSeed = 1, roundDone = null, moodId = 'meadow';
    let touch = navigator.maxTouchPoints > 0;
    let bgCan = null, bgKey = '', tCan = null, tDirty = true;

    // ---------- Gelände ----------
    function genGround() {
      const kind = Math.floor(rand() * 6), s1 = rand() * 100, s2 = rand() * 100, f1 = 1 + Math.floor(rand() * 2);
      for (let i = 0; i < NC; i++) {
        const u = i / (NC - 1);
        let y = H * 0.7 - Math.sin(u * Math.PI * 2 * f1 + s1) * 38 - Math.sin(u * Math.PI * 7 + s2) * 16 - Math.sin(u * Math.PI * 15 + s1 * 2) * 5;
        const k2 = H / 900;
        if (kind === 0) y -= Math.exp(-((u - 0.5) ** 2) / 0.012) * 180 * k2;
        if (kind === 1) y += Math.exp(-((u - 0.5) ** 2) / 0.02) * 110 * k2;
        if (kind === 2) y -= (Math.exp(-((u - 0.28) ** 2) / 0.005) + Math.exp(-((u - 0.72) ** 2) / 0.005)) * 160 * k2;
        if (kind === 3) y -= Math.round(Math.sin(u * Math.PI * 3 + s1) * 2) * 50 * k2;
        if (kind === 4) y -= ((u - 0.5) * 2) ** 2 * 190 * k2;
        if (kind === 5) y -= Math.max(0, Math.sin(u * Math.PI * 5 + s2)) * 120 * k2;
        ground[i] = clamp(y, H * 0.3, FLOOR - 70);
      }
      for (let k = 0; k < 2; k++) for (let i = 1; i < NC - 1; i++) ground[i] = (ground[i - 1] + ground[i] * 2 + ground[i + 1]) / 4;
      scorch = []; tDirty = true;
    }
    const gAt = (px) => { const f = clamp(px, 0, W) / CW, i = Math.min(NC - 2, Math.floor(f)), t = f - i; return ground[i] * (1 - t) + ground[i + 1] * t; };
    function carve(cx, cy, r) {
      const i0 = Math.max(0, Math.floor((cx - r) / CW)), i1 = Math.min(NC - 1, Math.ceil((cx + r) / CW));
      for (let i = i0; i <= i1; i++) {
        const dx = i * CW - cx; if (Math.abs(dx) > r) continue;
        const dy = Math.sqrt(r * r - dx * dx), top = cy - dy, bot = cy + dy;
        if (ground[i] >= bot) continue;
        if (ground[i] >= top) ground[i] = Math.min(FLOOR, bot);
        else ground[i] = Math.min(FLOOR, ground[i] + (bot - top) * 0.55);   // Hohlraum unter der Erde: Boden sackt nach
      }
      tDirty = true;
    }

    // ---------- Panzer ----------
    function mkTank(p, x0) {
      const s = statsFor(p.cards);
      if (s.grow) s.hp += s.grow * 10 * p.cards.length;
      return { p, s, x: x0, y: gAt(x0) - 260, vx: 0, vy: 0, onG: false, hp: s.hp, max: s.hp, ang: x0 < W / 2 ? 40 : 140, ammo: s.mag, gap: 0, rel: 0, idle: 0,
        jl: s.jumps - 1, fuel: s.jet, shUp: s.shield > 0, shT: 0, poisT: 0, poisD: 0, poisSrc: null, slowT: 0, phT: 0, rev: s.revive, mineT: 0, shots: 0,
        ar: 40 * s.armor, arMax: 40 * s.armor, endure: s.endure, mirUp: s.mirror > 0, mirT: 0, blinkT: 0, adrT: 0, trailT: 0, wallT: 2.5, cloudT: 0, dropT: 0,
        burstQ: 0, burstT: 0, spinK: 0, weakT: 0, shredT: 0, blindT: 0, ramT: 0, orbT: Array(s.orbs).fill(0), dAng: 0, droneT: 1.2, cloaked: false,
        dead: false, hurt: 0, kick: 0, roll: 0, quiet: 0, jHeld: false, ai: { t: 0, dir: 0, aim: 45, err: 0, jump: 0 } };
    }
    const R = (t) => 30 * t.s.size, cyOf = (t) => t.y - 16 * t.s.size;
    const alive = () => tanks.filter((t) => !t.dead);
    const foesOf = (t, seeCloak) => tanks.filter((q) => !q.dead && q !== t && (!seeCloak || !q.cloaked || Math.hypot(q.x - t.x, q.y - t.y) < 170));
    const nearest = (t, list, px = t.x, py = cyOf(t)) => { let best = null, bd = 1e9; for (const q of list) { const d = Math.hypot(q.x - px, cyOf(q) - py); if (d < bd) { bd = d; best = q; } } return best ? { t: best, d: bd } : null; };
    function tiltOf(t) { const d = 16 * t.s.size; return t.onG ? Math.atan2(gAt(t.x + d) - gAt(t.x - d), 2 * d) * 0.9 : 0; }
    function rageK(t) { return t.s.rage ? Math.min(1, t.s.rage * (1 - t.hp / t.max) * 1.25) : 0; }
    function raise(cx, cy, r) {
      const i0 = Math.max(0, Math.floor((cx - r) / CW)), i1 = Math.min(NC - 1, Math.ceil((cx + r) / CW));
      for (let i = i0; i <= i1; i++) { const dx = i * CW - cx; if (Math.abs(dx) > r) continue; const top = cy - Math.sqrt(r * r - dx * dx); if (top < ground[i]) ground[i] = Math.max(H * 0.14, top); }
      tDirty = true;
    }

    function fire(t) {
      const s = t.s;
      if (t.gap > 0 || t.rel > 0 || (t.ammo <= 0 && !s.belt)) return;
      let mult = 1;
      if (s.lastShot && !s.belt && t.ammo === 1 && s.mag > 1) mult *= 1 + 2 * s.lastShot;
      if (s.firstShot && !s.belt && t.ammo === s.mag) mult *= 1 + 0.8 * s.firstShot;
      t.shots++;
      shoot(t, mult, { tele: s.tele > 0 && t.shots % Math.max(2, 4 - s.tele) === 0, mega: s.mega > 0 && t.shots % Math.max(2, 6 - s.mega) === 0 });
      if (s.burst) { t.burstQ = s.burst; t.burstT = 0.075; }
      if (!s.belt) t.ammo--;
      t.idle = 0;
      if (s.spin) t.spinK = Math.min(2 * s.spin, t.spinK + 0.22);
      t.gap = s.shotGap / (1 + rageK(t) * 0.6) / (t.adrT > 0 ? 1.8 : 1) / (1 + t.spinK);
      if (t.ammo <= 0 && !s.belt) t.rel = s.reload;
      if (s.recoil) { const a = t.ang * D2R; t.vx -= Math.cos(a) * 320 * s.recoil; t.vy += Math.sin(a) * 380 * s.recoil; if (t.vy < -40) t.onG = false; }
    }
    // Kugeln erzeugen (auch für Salven ohne Munition)
    function shoot(t, mult = 1, o = {}) {
      const s = t.s, rk = rageK(t), a = t.ang * D2R, sz = s.size, weak = t.weakT > 0 ? 0.65 : 1;
      const bx = t.x + Math.cos(a) * 38 * sz, by = t.y - 18 * sz - Math.sin(a) * 38 * sz;
      const mk = (px, py, aa, v, ex = {}) => {
        const b = { x: px, y: py, vx: Math.cos(aa) * v, vy: -Math.sin(aa) * v, o: t, dmg: s.dmg * (1 + rk) * mult * weak, r: s.brad, ex: s.exR, bnc: s.bounce, hom: s.homing, drl: s.drill ? 1.3 * s.drill : 0, acc: s.accel, grav: s.grav, life: 5, age: 0, tr: [], col: t.p.color,
          wave: s.wave, prc: s.pierce, wrp: s.wrap, boom: s.boomer, msp: s.midsplit, stk: s.sticky, fuse: s.fuse ? 1.5 : 0, comet: s.comet, ...ex };
        if (!ex.plain) {
          if (s.fuse) { b.dmg *= 1.4; b.ex *= 1.6; }
          if (s.crit && rand() < Math.min(0.7, 0.2 * s.crit)) { b.dmg *= 2.5; b.crit = true; }
          if (s.chaos) chaosMod(b);
        }
        bullets.push(b); return b;
      };
      const n = s.pellets, tw = s.twin;
      for (let k = 0; k < n; k++) {
        const aa = a + (n > 1 ? (k / (n - 1) - 0.5) * s.spread * 2 : 0) + (rand() - 0.5) * 0.02;
        const v = s.bspeed * (s.accel ? 0.45 : 1) * (n > 1 ? 0.92 + rand() * 0.16 : 1) * (t.powK || 1);
        for (let j = 0; j <= tw; j++) {
          const off = tw ? (j - tw / 2) * 10 : 0;
          const b = mk(bx + Math.sin(a) * off, by + Math.cos(a) * off, aa, v);
          if (k === 0 && j === 0 && o.tele) b.tele = true;
          if (k === 0 && j === 0 && o.mega) { b.dmg *= 2.5; b.ex *= 3; b.r *= 2.5; b.mega = true; }
        }
      }
      for (let k = 0; k < s.back; k++) mk(t.x - Math.cos(a) * 30 * sz, by, a + Math.PI + (k - (s.back - 1) / 2) * 0.12, s.bspeed * 0.9);
      for (let k = 0; k < 3 * s.swarm; k++) mk(bx, by, a + (rand() - 0.5) * 1.6, 420 + rand() * 160, { plain: true, r: 2.6, dmg: 7 * weak, ex: 20, hom: 2.4, grav: 0.15, bnc: 0, drl: 0, acc: 0, wave: 0, prc: 0, wrp: 0, boom: 0, msp: 0, stk: 0, fuse: 0, comet: 0, mini: true, life: 3 });
      t.kick = 1;
      for (let k = 0; k < 6; k++) parts.push({ k: 'fire', x: bx, y: by, vx: Math.cos(a) * 120 + (rand() - 0.5) * 80, vy: -Math.sin(a) * 120 + (rand() - 0.5) * 80, l: 0.18, m: 0.18, s: 5 + rand() * 6 * Math.sqrt(s.brad / 5) });
      parts.push({ k: 'smoke', x: bx, y: by, vx: Math.cos(a) * 40, vy: -30, l: 0.6, m: 0.6, s: 8 });
      shake = Math.max(shake, o.mega ? 6 : 1.5);
    }
    function chaosMod(b) {
      const r = Math.floor(rand() * 7);
      if (r === 0) b.hom += 1.6; else if (r === 1) b.msp = 1; else if (r === 2) b.bnc += 3; else if (r === 3) { b.dmg *= 2; b.ex *= 2.2; b.r *= 1.8; b.mega = true; }
      else if (r === 4) b.stk = 1; else if (r === 5) b.prc += 2; else b.wave += 1.5;
      b.col = FWC[Math.floor(rand() * FWC.length)];
    }

    // ---------- Schaden ----------
    function txt(px, py, s, c, size) { parts.push({ k: 'txt', x: px, y: py, vx: 0, vy: -70, l: 0.9, m: 0.9, txt: s, c, sz: size }); }
    function hurt(t, dmg, src, info = {}) {
      if (t.dead || dmg <= 0) return;
      if (t.phT > 0) return;
      if (t.s.dodge && !info.thorn && rand() < Math.min(0.6, 0.2 * t.s.dodge)) { txt(t.x, cyOf(t) - 40, 'Daneben!', '#cfe6ff'); return; }
      if (t.shUp) { t.shUp = false; t.shT = 6 / t.s.shield; parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.45, m: 0.45, s: R(t) * 1.6, c: '#7fe8ff' }); for (let k = 0; k < 14; k++) { const a = rand() * 6.28; parts.push({ k: 'spark', x: t.x + Math.cos(a) * R(t) * 1.4, y: cyOf(t) + Math.sin(a) * R(t) * 1.4, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, l: 0.35, m: 0.35, c: '#9ff0ff' }); } return; }
      let d = dmg;
      if (t.shredT > 0) d *= 1.3;
      if (t.s.still && t.onG && Math.abs(t.vx) < 25) d *= Math.pow(0.5, t.s.still);
      if (t.ar > 0) { const a = Math.min(t.ar, d); t.ar -= a; d -= a; if (d <= 0) { txt(t.x, cyOf(t) - 40, String(Math.round(a)), '#c9ccd6'); return; } }
      t.hp -= d; t.hurt = 1; t.quiet = 0;
      txt(t.x + (rand() - 0.5) * 20, cyOf(t) - 40, (info.crit ? 'KRIT ' : '') + Math.max(1, Math.round(d)), info.chain ? '#bfe3ff' : info.crit ? '#ff7a5a' : '#ffd166', info.crit ? 28 : 22);
      if (src && src !== t) {
        src.p.dmg += d;
        if (src.s.life && !src.dead) { src.hp = Math.min(src.max, src.hp + d * src.s.life); txt(src.x, cyOf(src) - 44, '+' + Math.round(d * src.s.life), '#7dff9a'); }
        if (info.fx) {
          const ss = src.s;
          if (ss.poison) { t.poisT = 3; t.poisD = 14 * ss.poison / 3; t.poisSrc = src; }
          if (ss.freeze) t.slowT = Math.min(4, 2 * ss.freeze);
          if (ss.weaken) t.weakT = 3;
          if (ss.shred) t.shredT = 3;
          if (ss.blind) t.blindT = 2 * ss.blind;
          if (ss.pull && !t.dead) { t.vx += Math.sign(src.x - t.x) * 420 * ss.pull; t.vy -= 160; t.onG = false; }
          if (ss.chain && !info.chain) {
            const o = nearest(t, tanks.filter((q) => !q.dead && q !== t && q !== src));
            if (o && o.d < 700) { bolts.push({ a: [t.x, cyOf(t)], b: [o.t.x, cyOf(o.t)], l: 0.3, c: src.p.color }); hurt(o.t, d * 0.6 * ss.chain, src, { fx: true, chain: true }); boomFx(o.t.x, cyOf(o.t), 26, true); }
          }
        }
        if (t.s.thorns && !info.thorn && !src.dead) hurt(src, d * 0.3 * t.s.thorns, null, { thorn: true });
      }
      if (t.s.cloud && t.cloudT <= 0) { hazards.push({ k: 'poison', x: t.x, y: cyOf(t), r: 120, t: 3, m: 3, o: t, dps: 14 * t.s.cloud }); t.cloudT = 2.5; }
      if (t.s.phase) t.phT = 0.8 + 0.4 * t.s.phase;
      if (t.hp <= 0) kill(t, src);
    }
    // Schaden über Zeit (Feuer, Lava, Gift, Aura): ohne Ausweichen/Panzerung
    function dot(t, amount, src) { if (t.dead || t.phT > 0) return; t.hp -= amount; t.quiet = 0; if (src && src !== t) src.p.dmg += amount; if (t.hp <= 0) kill(t, src); }
    function kill(t, src) {
      if (t.dead) return;
      if (t.endure > 0) { t.endure--; t.hp = 1; t.phT = 1.5; feed.push({ txt: `${t.p.name} hält durch!`, c: t.p.color, l: 3 }); parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.6, m: 0.6, s: 90, c: '#fff3c4' }); return; }
      if (t.rev > 0) {
        t.rev--; t.hp = t.max * 0.5; t.phT = 1.6; t.vy = -500; t.onG = false;
        feed.push({ txt: `${t.p.name} steht wieder auf!`, c: t.p.color, l: 3 });
        boom(t.x, cyOf(t), t, 30, 130, { kind: 'phoenix', fire: true, noSelf: true });
        return;
      }
      t.dead = true; t.hp = 0; t.p.deaths++; t.cloaked = false;
      if (src && src !== t) {
        src.p.kills++;
        if (!src.dead) {
          if (src.s.adren) src.adrT = 4;
          if (src.s.healKill) { src.hp = Math.min(src.max, src.hp + 35 * src.s.healKill); txt(src.x, cyOf(src) - 44, '+' + 35 * src.s.healKill, '#7dff9a'); }
        }
        if (src.s.chainKill) {
          const k = src.s.chainKill;
          later.push({ t: 0.15, f: () => boom(t.x, cyOf(t), src, 40 * k, 150 + 30 * (k - 1), { kind: 'core' }) });
          for (let j = 0; j < 4; j++) later.push({ t: 0.3 + j * 0.12, f: () => boom(t.x + (rand() - 0.5) * 220, cyOf(t) - rand() * 80, src, 12 * k, 55, { kind: 'core' }) });
        }
      }
      feed.push({ txt: src && src !== t ? `${src.p.name} → ${t.p.name}` : `${t.p.name} ist explodiert`, c: src ? src.p.color : t.p.color, l: 3.5 });
      // Panzer fliegt in die Luft: große Explosion + Nachknaller
      boom(t.x, cyOf(t), null, 0, 90, { kind: 'death' });
      for (let k = 1; k <= 3; k++) later.push({ t: 0.12 * k + rand() * 0.1, f: () => boomFx(t.x + (rand() - 0.5) * 70, cyOf(t) - rand() * 50, 30 + rand() * 25) });
      t.vy = -420; t.vx = (rand() - 0.5) * 300; t.onG = false;
      if (t.s.deathBlast) { const rr = 160 + 50 * (t.s.deathBlast - 1); later.push({ t: 0.25, f: () => boom(t.x, cyOf(t), t, 55 * t.s.deathBlast, rr, { kind: 'core' }) }); }
    }

    // ---------- Explosionen ----------
    function boomFx(px, py, r, small) {
      const n = Math.min(28, 6 + r / 5) * (parts.length > 500 ? 0.4 : 1);   // ruhiger: weniger Partikel
      parts.push({ k: 'flash', x: px, y: py, l: 0.12, m: 0.12, s: r * 1.9 });
      parts.push({ k: 'ring', x: px, y: py, l: 0.4, m: 0.4, s: r * 1.9, c: '#ffe2a8' });
      for (let k = 0; k < n; k++) { const a = rand() * 6.28, sp = rand() * r * 5; parts.push({ k: 'fire', x: px + Math.cos(a) * r * 0.3, y: py + Math.sin(a) * r * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, l: 0.35 + rand() * 0.4, m: 0.75, s: r * (0.25 + rand() * 0.35) }); }
      for (let k = 0; k < n * 0.5; k++) { const a = rand() * 6.28, sp = rand() * r * 2; parts.push({ k: 'smoke', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, l: 0.9 + rand() * 1.1, m: 2, s: r * (0.3 + rand() * 0.4) }); }
      for (let k = 0; k < n * 0.8; k++) { const a = rand() * 6.28, sp = 200 + rand() * r * 9; parts.push({ k: 'spark', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 0.25 + rand() * 0.45, m: 0.7, c: rand() < 0.5 ? '#fff3c4' : '#ffb347' }); }
      if (!small) for (let k = 0; k < n * 0.4; k++) { const a = Math.PI + rand() * Math.PI, sp = 150 + rand() * r * 6; parts.push({ k: 'chunk', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1.4, m: 1.4, s: 2 + rand() * 4, rot: rand() * 6, c: mix(mood.mtn[2], '#5a3a28', 0.5) }); }
      shake = Math.max(shake, Math.min(9, r / 10));
    }
    function boom(px, py, o, dmg, r, opt = {}) {
      const os = o ? o.s : null, shot = opt.kind === 'shot' && !opt.mini && !opt.after;
      if (os && os.mound && opt.kind === 'shot') raise(px, Math.max(py, gAt(px)) + r * 0.35, r * 0.8);
      else if (opt.kind !== 'death' || r > 0) carve(px, py, r * 0.85);
      if (scorch.length > 70) scorch.shift();
      scorch.push([px, py, r * 1.15]);
      boomFx(px, py, r);
      if (r > 130) for (let k = 0; k < 2; k++) later.push({ t: 0.08 + rand() * 0.3, f: () => boomFx(px + (rand() - 0.5) * r * 1.2, py + (rand() - 0.7) * r * 0.8, r * (0.3 + rand() * 0.25), true) });
      if (dmg > 0 || opt.kind === 'death') for (const t of tanks) {
        if (t.dead) continue;
        const d = Math.hypot(t.x - px, cyOf(t) - py), rr = r + R(t);
        if (d > rr) continue;
        const k = opt.direct === t ? 1 : Math.max(0.25, 1 - Math.max(0, d - R(t) * 0.5) / rr);
        const self = t === o;
        if (self && opt.noSelf) continue;
        if (dmg > 0) hurt(t, dmg * k * (self ? 0.35 : 1), o, { fx: !!o && !self && opt.kind !== 'core' && opt.kind !== 'mine', crit: opt.crit && opt.direct === t });
        if (t.dead) continue;
        if (os && os.frostBoom && !self) t.slowT = Math.max(t.slowT, 1.5 * os.frostBoom);
        let kn = (os ? os.knock : 1) * (opt.kind === 'death' ? 0.6 : 1) * Math.pow(0.3, t.s.anchor);
        if (os && os.suck && !self) kn *= -0.8;
        const imp = (110 + Math.max(dmg, 20) * 4.5) * kn * k, ang = Math.atan2(cyOf(t) - py - 10, t.x - px);
        t.vx += Math.cos(ang) * imp; t.vy += Math.min(-120 * k * Math.abs(kn), Math.sin(ang) * imp - 140 * k * Math.abs(kn)); t.onG = false;
      }
      // Türme können zerstört werden
      if (dmg > 0) for (let i = turrets.length - 1; i >= 0; i--) { const u = turrets[i]; if (u.o === o) continue; if (Math.hypot(u.x - px, u.y - 20 - py) < r + 22) { u.hp -= dmg; if (u.hp <= 0) { turrets.splice(i, 1); boomFx(u.x, u.y - 20, 50); } } }
      if (os && os.after && !opt.after && !opt.mini) for (let k = 1; k <= os.after; k++) later.push({ t: 0.4 * k, f: () => boom(px, py - 6, o, dmg * 0.6, r * 0.85, { after: true, kind: opt.kind }) });
      if (!os || !shot) return;
      if (os.split) for (let k = 0; k < os.split; k++) {
        const a = Math.PI * (0.15 + 0.7 * ((k + 0.5) / os.split)) + (rand() - 0.5) * 0.3, v = 380 + rand() * 260;
        bullets.push({ x: px, y: py - 8, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, o, dmg: dmg * 0.35, r: 3.5, ex: r * 0.55, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 1, life: 3, age: 0.2, tr: [], mini: true, col: o.p.color });
      }
      if (os.firework) for (let k = 0; k < 6 * os.firework; k++) {
        const a = Math.PI * (0.1 + 0.8 * rand()), v = 300 + rand() * 380;
        bullets.push({ x: px, y: py - 8, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, o, dmg: 7, r: 2.6, ex: 26, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 0.55, life: 0.45 + rand() * 0.45, age: 0.3, tr: [], mini: true, col: FWC[Math.floor(rand() * FWC.length)], fw: true });
      }
      const gy = gAt(px);
      if (os.puddle) hazards.push({ k: 'ink', x: px, y: gy, r: r * 1.2 + 24, t: 4 + os.puddle, m: 4 + os.puddle, o });
      if (os.lava) hazards.push({ k: 'lava', x: px, y: gy, r: r * 0.9 + 18, t: 3, m: 3, o, dps: 22 * os.lava });
      if (os.hole) hazards.push({ k: 'hole', x: px, y: py - 10, r: 260, t: 1.1, m: 1.1, o, dmg, rr: r });
      if (os.quake) { shake = Math.max(shake, 14); for (const t of tanks) if (!t.dead && t !== o && t.onG && Math.abs(t.x - px) < 340) { t.vy = -330 - 60 * os.quake; t.onG = false; hurt(t, 6 * os.quake, o, {}); } }
      if (os.storm) { const n = nearest(o, foesOf(o), px, py); if (n && n.d < 300) { bolts.push({ a: [px, py], b: [n.t.x, cyOf(n.t)], l: 0.3, c: '#bfe3ff' }); hurt(n.t, 10 * os.storm, o, { chain: true }); boomFx(n.t.x, cyOf(n.t), 22, true); } }
    }

    // ---------- Geschosse ----------
    function stepBullets(dt) {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (b.gone) { bullets.splice(i, 1); continue; }
        b.life -= dt; b.age += dt;
        // klebt (Haftbombe)
        if (b.stuck != null) {
          b.stuck -= dt;
          if (b.on) { if (b.on.dead) b.on = null; else { b.x = b.on.x + b.ox; b.y = cyOf(b.on) + b.oy; } }
          if (b.stuck <= 0) { explode(b, b.on || undefined); bullets.splice(i, 1); }
          continue;
        }
        if (b.acc) { const v = Math.hypot(b.vx, b.vy), cap = b.o.s.bspeed * 1.9; if (v < cap) { const f = 1 + 1.8 * b.acc * dt; b.vx *= f; b.vy *= f; } if (rand() < 0.5) parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: -10, l: 0.5, m: 0.5, s: 5 }); }
        b.vy += BG * b.grav * dt;
        if (b.hom) {
          const n = b.o ? nearest(b.o, foesOf(b.o, true), b.x, b.y) : null;
          if (n && b.age > 0.12) { const want = Math.atan2(cyOf(n.t) - b.y, n.t.x - b.x), cur = Math.atan2(b.vy, b.vx), v = Math.hypot(b.vx, b.vy); let d = want - cur; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; const na = cur + clamp(d, -3 * b.hom * dt, 3 * b.hom * dt); b.vx = Math.cos(na) * v; b.vy = Math.sin(na) * v; }
        }
        for (const t of tanks) if (!t.dead && t !== b.o) {
          if (t.s.magnet) { const dx = b.x - t.x, dy = b.y - cyOf(t), d = Math.hypot(dx, dy), RR = 170 + 40 * t.s.magnet; if (d < RR && d > 1) { const f = 3200 * t.s.magnet * (1 - d / RR) * dt; b.vx += dx / d * f; b.vy += dy / d * f; } }
          if (t.s.slowfield && !b.slowed && Math.hypot(b.x - t.x, b.y - cyOf(t)) < 190 + 30 * t.s.slowfield) { b.slowed = true; const f = Math.pow(0.35, t.s.slowfield); b.vx *= f; b.vy *= f; parts.push({ k: 'ring', x: b.x, y: b.y, l: 0.3, m: 0.3, s: 16, c: '#9fd8ff' }); }
        }
        if (b.msp && b.age > 0.33) {
          b.msp = 0; b.dmg *= 0.6; const v = Math.hypot(b.vx, b.vy), a0 = Math.atan2(b.vy, b.vx);
          for (const da of [-0.3, 0.3]) bullets.push({ ...b, tr: [], vx: Math.cos(a0 + da) * v, vy: Math.sin(a0 + da) * v, tele: false, mega: false });
          parts.push({ k: 'ring', x: b.x, y: b.y, l: 0.25, m: 0.25, s: 20, c: '#ffffff' });
        }
        if (b.boom && !b.turned && b.age > 0.6) { b.turned = true; b.noSelf = true; b.vx = -b.vx; b.vy = -b.vy * 0.5; b.hits = null; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.wave) { const v = Math.hypot(b.vx, b.vy) || 1, w = Math.cos(b.age * 16) * 320 * b.wave * dt; b.x += -b.vy / v * w; b.y += b.vx / v * w; }
        if (b.comet && rand() < 0.3) hazards.push({ k: 'fire', x: b.x, y: b.y, r: 14, t: 1.4, m: 1.4, o: b.o, dps: 14 * b.comet, fall: true, vy: 0 });
        if ((b.tr.length === 0 || Math.hypot(b.tr[b.tr.length - 1][0] - b.x, b.tr[b.tr.length - 1][1] - b.y) > 7)) { b.tr.push([b.x, b.y]); if (b.tr.length > 12) b.tr.shift(); }
        let hit = null;
        for (const t of tanks) if (!t.dead && (t !== b.o || (b.age > 0.5 && !b.noSelf)) && !(b.hits && b.hits.includes(t))) { if (Math.hypot(t.x - b.x, cyOf(t) - b.y) < R(t) + b.r) { hit = t; break; } }
        if (hit) {
          if (hit.mirUp && hit !== b.o) {   // Spiegelschild: Kugel fliegt zurück
            hit.mirUp = false; hit.mirT = 5 / hit.s.mirror; b.o = hit; b.age = 0; b.col = hit.p.color; b.hits = null; b.noSelf = true;
            b.vx = -b.vx * 1.1; b.vy = -Math.abs(b.vy) * 0.6 - 160; b.x += b.vx * dt * 2;
            parts.push({ k: 'ring', x: b.x, y: b.y, l: 0.4, m: 0.4, s: 40, c: '#e6f3ff' }); continue;
          }
          if (b.stk) { b.stuck = 1; b.on = hit; b.ox = b.x - hit.x; b.oy = b.y - cyOf(hit); b.dmg *= 1.6; b.ex *= 1.2; continue; }
          if (b.prc > 0) { b.prc--; (b.hits = b.hits || []).push(hit); hurt(hit, b.dmg * 0.8, b.o, { fx: true, crit: b.crit }); boomFx(b.x, b.y, 24, true); continue; }
          explode(b, hit); bullets.splice(i, 1); continue;
        }
        if (b.x < 0 || b.x > W) {
          if (b.wrp > 0) { b.wrp--; b.x = b.x < 0 ? W - 2 : 2; b.tr = []; parts.push({ k: 'ring', x: b.x, y: b.y, l: 0.3, m: 0.3, s: 22, c: b.col }); }
          else if (b.bnc > 0) { b.bnc--; b.vx = -b.vx * 0.85; b.x = clamp(b.x, 1, W - 1); }
          else { explode(b); bullets.splice(i, 1); continue; }
        }
        const gy = gAt(b.x);
        if (b.y >= gy) {
          if (b.drl > 0) { b.drl -= dt; if (Math.round(b.age * 120) % 3 === 0) carve(b.x, b.y, Math.max(9, b.r * 2.4)); if (rand() < 0.4) parts.push({ k: 'chunk', x: b.x, y: gy, vx: (rand() - 0.5) * 200, vy: -150 - rand() * 150, l: 0.8, m: 0.8, s: 2 + rand() * 2, rot: 0, c: mix(mood.mtn[2], '#5a3a28', 0.5) }); }
          else if (b.stk) { b.stuck = 1; b.on = null; b.y = gy - 2; b.dmg *= 1.6; b.ex *= 1.2; continue; }
          else if (b.bnc > 0 || b.fuse) {
            if (!b.fuse) b.bnc--;
            const sl = (gAt(b.x + 4) - gAt(b.x - 4)) / 8, nl = Math.hypot(sl, 1), nx = sl / nl, ny = -1 / nl, dot2 = b.vx * nx + b.vy * ny, damp = b.fuse ? 0.5 : 0.82;
            b.vx = (b.vx - 2 * dot2 * nx) * damp; b.vy = (b.vy - 2 * dot2 * ny) * damp; b.y = gy - 1;
            if (Math.abs(b.vy) > 60) for (let k = 0; k < 5; k++) parts.push({ k: 'spark', x: b.x, y: b.y, vx: (rand() - 0.5) * 300, vy: -rand() * 300, l: 0.25, m: 0.25, c: '#fff3c4' });
          } else { explode(b); bullets.splice(i, 1); continue; }
        }
        if (b.fuse && b.age >= b.fuse) { explode(b); bullets.splice(i, 1); continue; }
        if (b.life <= 0 || b.y > H + 60 || b.y < -500) { if (b.y < H && b.y > -60) explode(b); bullets.splice(i, 1); }
      }
    }
    function explode(b, direct) {
      boom(b.x, b.y, b.o, b.dmg, b.ex, { direct, kind: b.o ? 'shot' : 'storm', mini: b.mini, crit: b.crit });
      if (b.mega) for (let k = 0; k < 5; k++) later.push({ t: 0.1 + k * 0.07, f: () => boomFx(b.x + (rand() - 0.5) * b.ex * 1.6, b.y - rand() * b.ex, b.ex * 0.4, true) });
      if (b.tele && b.o && !b.o.dead) {
        const t = b.o; parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.4, m: 0.4, s: 60, c: t.p.color });
        t.x = clamp(b.x, 30, W - 30); t.y = Math.min(b.y - 30, gAt(t.x)); t.vx = 0; t.vy = -200; t.onG = false;
        parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.5, m: 0.5, s: 80, c: t.p.color });
      }
    }

    // ---------- Gefahrenzonen (Feuer, Lava, Tinte, Gift, Sog) und Türme ----------
    function stepHazards(dt) {
      for (let i = hazards.length - 1; i >= 0; i--) {
        const z = hazards[i]; z.t -= dt;
        if (z.fall) { z.vy += 900 * dt; z.y += z.vy * dt; const gy = gAt(z.x); if (z.y >= gy) { z.y = gy; z.fall = false; } }
        if (z.k === 'hole') {
          for (const t of tanks) if (!t.dead && t !== z.o) { const dx = z.x - t.x, dy = z.y - cyOf(t), d = Math.hypot(dx, dy); if (d < z.r && d > 4) { const f = 1500 * (1 - d / z.r) * dt; t.vx += dx / d * f; t.vy += dy / d * f; if (dy < -20) t.onG = false; } }
          for (const b of bullets) if (b.o !== z.o) { const dx = z.x - b.x, dy = z.y - b.y, d = Math.hypot(dx, dy); if (d < z.r && d > 4) { const f = 2500 * (1 - d / z.r) * dt; b.vx += dx / d * f; b.vy += dy / d * f; } }
          if (rand() < 0.6) { const a = rand() * 6.28, rr = z.r * (0.4 + rand() * 0.5); parts.push({ k: 'spark', x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr, vx: -Math.cos(a) * 300, vy: -Math.sin(a) * 300, l: 0.3, m: 0.3, c: '#c9a8ff' }); }
          if (z.t <= 0) { hazards.splice(i, 1); boom(z.x, z.y, z.o, z.dmg * 0.8, z.rr * 1.3, { after: true, kind: 'shot' }); }
          continue;
        }
        if (!z.fall && z.dps) for (const t of tanks) if (!t.dead && t !== z.o && Math.abs(t.x - z.x) < z.r + R(t) * 0.5 && Math.abs(t.y - z.y) < (z.k === 'poison' ? z.r : 26)) dot(t, z.dps * dt, z.o);
        if (z.k === 'ink') for (const t of tanks) if (!t.dead && t !== z.o && Math.abs(t.x - z.x) < z.r && Math.abs(t.y - z.y) < 26) t.slowT = Math.max(t.slowT, 0.35);
        if ((z.k === 'fire' || z.k === 'lava') && !z.fall && rand() < (z.k === 'lava' ? 0.35 : 0.15)) parts.push({ k: 'fire', x: z.x + (rand() - 0.5) * z.r * 1.4, y: z.y - 2, vx: 0, vy: -60 - rand() * 60, l: 0.4, m: 0.4, s: 4 + rand() * 5 });
        if (z.t <= 0) hazards.splice(i, 1);
      }
      if (hazards.length > 160) hazards.splice(0, hazards.length - 160);
    }
    function stepTurrets(dt) {
      for (const u of turrets) {
        u.y = gAt(u.x); u.cd -= dt;
        const n = nearest({ x: u.x, y: u.y, s: { size: 1 } }, u.o ? foesOf(u.o, true) : [], u.x, u.y - 34);
        if (!n) continue;
        const fake = { x: u.x, y: u.y - 18, s: { size: 1, bspeed: 900, grav: 1, accel: 0, homing: 0 } };
        const want = solveAim(fake, n.t); let d = want - u.ang; while (d > 180) d -= 360; while (d < -180) d += 360; u.ang += clamp(d, -200 * dt, 200 * dt);
        if (u.cd <= 0 && Math.abs(d) < 10 && phase === 'play') {
          u.cd = 1.5 / u.k; const a = u.ang * D2R;
          bullets.push({ x: u.x + Math.cos(a) * 22, y: u.y - 34 - Math.sin(a) * 22, vx: Math.cos(a) * 900, vy: -Math.sin(a) * 900, o: u.o, dmg: 10 * u.k, r: 4, ex: 30, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 1, life: 4, age: 0, tr: [], mini: true, noSelf: true, col: u.o.p.color });
          parts.push({ k: 'fire', x: u.x + Math.cos(a) * 22, y: u.y - 34 - Math.sin(a) * 22, vx: 0, vy: 0, l: 0.15, m: 0.15, s: 7 });
        }
      }
    }

    // ---------- Eingaben ----------
    const keys = new Set();
    const pads = [0, 1].map(() => ({ mv: null, am: null, mx: 0, my: 0, ax: 0, ay: 0 }));
    // ---------- Runden-Modus: abwechselnd, Sprung und Schuss mit der Schleuder (zurückziehen, loslassen) ----------
    const TURN = !!cfg.turns, SLING = 230;   // SLING: volle Kraft bei so viel Zug (Welt-Einheiten)
    let tAct = null, tState = 'aim', tWait = 0, tJumped = false, sling = null;
    function nextTurn() {
      const al = tanks.filter((t) => !t.dead); if (!al.length) { tAct = null; return; }
      if (tAct) tAct.powK = 1;
      const k = tAct ? tanks.indexOf(tAct) : -1;
      let n = null; for (let j = 1; j <= tanks.length; j++) { const q = tanks[(k + j) % tanks.length]; if (!q.dead) { n = q; break; } }
      tAct = n; tJumped = false; tWait = 0; sling = null;
      tState = n.p.cpu ? 'cpu' : 'aim'; if (n.p.cpu) tWait = 1.1;
      banner = { txt: `${n.p.name} ist dran`, l: 1.1, c: n.p.color };
    }
    const slingVec = () => { const lx = sling.sx - sling.cx, ly = sling.sy - sling.cy, d = Math.hypot(lx, ly), k = Math.min(1, d / SLING); return { lx, ly, d, k, a: Math.atan2(-ly, lx) }; };
    function slingDown(px, py, id) {
      if (phase !== 'play' || !tAct || tAct.p.cpu || tState !== 'aim' || sling) return false;
      const w = toWorld(px, py), near = Math.hypot(w.x - tAct.x, w.y - cyOf(tAct)) < 75 * tAct.s.size;
      sling = { id, sx: w.x, sy: w.y, cx: w.x, cy: w.y, kind: near && !tJumped && tAct.onG ? 'jump' : 'shot' };
      return true;
    }
    function slingMove(px, py, id) {
      if (!sling || sling.id !== id) return;
      const w = toWorld(px, py); sling.cx = w.x; sling.cy = w.y;
      if (sling.kind === 'shot') { const v = slingVec(); if (v.d > 12) tAct.ang = ((v.a / D2R) % 360 + 360) % 360; }
    }
    function slingUp(id) {
      if (!sling || sling.id !== id) return;
      const v = slingVec(), kind = sling.kind; sling = null;
      if (v.d < 25 || !tAct || tAct.dead || phase !== 'play') return;   // zu kurz: abgebrochen
      const t = tAct;
      if (kind === 'jump') {
        const sp = 300 + 1000 * v.k;
        t.vx = Math.cos(v.a) * sp; t.vy = -Math.sin(v.a) * sp; t.onG = false; tJumped = true;
        for (let k = 0; k < 8; k++) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 30, y: t.y, vx: (rand() - 0.5) * 90, vy: -20 - rand() * 50, l: 0.6, m: 0.6, s: 10 + rand() * 8 });
        return;
      }
      t.ang = ((v.a / D2R) % 360 + 360) % 360; t.powK = 0.35 + 0.9 * v.k;
      t.ammo = t.s.mag; t.gap = 0; t.rel = 0; fire(t);
      tState = 'fly'; tWait = 0;
    }
    function stepTurn(dt) {
      if (!tAct || tAct.dead) { if (tState !== 'fly' || !bullets.length) nextTurn(); if (!tAct) return; }
      if (tState === 'cpu') {
        tWait -= dt; if (tWait > 0) return;
        const t = tAct, foe = nearest(t, foesOf(t, true));
        if (foe) { const miss = (4 - (t.p.cpu || 2)) * 5; t.ang = solveAim(t, foe.t) + (rand() - 0.5) * 2 * miss; t.powK = 1; t.ammo = t.s.mag; t.gap = 0; t.rel = 0; fire(t); }
        tState = 'fly'; tWait = 0; return;
      }
      if (tState === 'fly') {
        tWait += dt;
        const calm = !bullets.length && !later.length && tanks.every((q) => q.dead || q.onG);
        if ((calm && tWait > 0.7) || tWait > 7) nextTurn();
      }
    }
    function drawSling() {
      if (!TURN || phase !== 'play' || !tAct || tAct.dead) return;
      const t = tAct, S = (wx, wy) => [ox + wx * sc, oy + wy * sc];
      // Ring um den Panzer, der dran ist
      const [tx, ty] = S(t.x, cyOf(t));
      x.strokeStyle = t.p.color; x.lineWidth = 3; x.setLineDash([6, 6]); x.beginPath(); x.arc(tx, ty, 75 * t.s.size * sc, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      if (tState === 'aim' && !t.p.cpu && !sling) {
        const tip = tJumped || !t.onG ? 'Ziehen und loslassen = Schuss' : 'Am Panzer ziehen = Sprung · woanders ziehen = Schuss';
        x.font = '600 15px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
        const w = x.measureText(tip).width + 28, by = ch - 34;
        x.fillStyle = 'rgba(10,12,22,.62)'; x.beginPath(); x.roundRect(cw / 2 - w / 2, by - 18, w, 36, 18); x.fill();
        x.fillStyle = '#fff'; x.fillText(tip, cw / 2, by);
      }
      if (!sling) return;
      const v = slingVec(), [a1, a2] = S(sling.sx, sling.sy), [b1, b2] = S(sling.cx, sling.cy);
      x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3; x.beginPath(); x.moveTo(a1, a2); x.lineTo(b1, b2); x.stroke();
      x.fillStyle = t.p.color; x.beginPath(); x.arc(b1, b2, 9, 0, Math.PI * 2); x.fill();
      if (v.d < 25) return;
      // Flugbahn vorhersagen
      let px, py, vx, vy, g;
      if (sling.kind === 'jump') { const sp = 300 + 1000 * v.k; px = t.x; py = t.y; vx = Math.cos(v.a) * sp; vy = -Math.sin(v.a) * sp; g = G * t.s.tgrav; }
      else { const sz = t.s.size, sp = t.s.bspeed * (t.s.accel ? 0.45 : 1) * (0.35 + 0.9 * v.k); px = t.x + Math.cos(v.a) * 38 * sz; py = t.y - 18 * sz - Math.sin(v.a) * 38 * sz; vx = Math.cos(v.a) * sp; vy = -Math.sin(v.a) * sp; g = BG * t.s.grav; }
      x.fillStyle = sling.kind === 'jump' ? 'rgba(255,255,255,.85)' : t.p.color;
      for (let k = 1; k <= 26; k++) {
        const tt = k * 0.045, wx = px + vx * tt, wy = py + vy * tt + 0.5 * g * tt * tt;
        if (wx < 0 || wx > W || (k > 3 && wy > gAt(wx))) break;
        const [qx, qy] = S(wx, wy); x.globalAlpha = 1 - k / 30; x.beginPath(); x.arc(qx, qy, 4.5, 0, Math.PI * 2); x.fill();
      }
      x.globalAlpha = 1;
      x.font = '700 14px system-ui'; x.textAlign = 'center'; x.fillStyle = '#fff';
      x.fillText(`${sling.kind === 'jump' ? 'Sprung' : 'Schuss'} ${Math.round(v.k * 100)} %`, b1, b2 - 22);
    }
    let mouse = null;
    const net = cfg.net || null, netIn = new Map(), netPick = new Map(), netHands = new Map();
    let netCv = null, netCx = null, netRes = null;
    const onKD = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (phase === 'pick' && pickKey) { pickKey(e); return; }
      if (e.code === 'KeyP') { pause(); return; }
      keys.add(e.code); if (/Arrow|Space/.test(e.code)) e.preventDefault();
    };
    const onKU = (e) => keys.delete(e.code);
    document.addEventListener('keydown', onKD); document.addEventListener('keyup', onKU);
    const K = (...c) => c.some((k) => keys.has(k));
    function inputOf(t) {
      const sl = t.p.slot, inp = { dir: 0, jump: false, fire: false, rot: 0, aimTo: null };
      if (t.p.net) {   // Online-Gast: Eingaben kommen übers Netz
        const n = netIn.get(t.p.net); if (!n) return inp;
        inp.dir = n.dir; inp.jump = n.jump; inp.fire = n.fire; inp.rot = n.rot;
        if (n.ang != null) inp.aimTo = n.ang;
        else if (n.pt) inp.aimTo = Math.atan2(-(n.pt[1] * H - (t.y - 16)), n.pt[0] * W - t.x) / D2R;
        return inp;
      }
      if (sl === 0) {
        inp.dir = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0); inp.jump = K('KeyW'); inp.fire = K('KeyS', 'Space'); inp.rot = (K('KeyQ') ? 1 : 0) - (K('KeyE') ? 1 : 0);
        if (nh === 1) { inp.dir += (K('ArrowRight', 'KeyL') ? 1 : 0) - (K('ArrowLeft', 'KeyJ') ? 1 : 0); inp.jump = inp.jump || K('ArrowUp', 'KeyI'); inp.fire = inp.fire || K('ArrowDown', 'KeyK', 'Enter'); inp.rot += (K('KeyU', 'Comma') ? 1 : 0) - (K('KeyO', 'Period') ? 1 : 0); }
        if (mouse) { inp.aimTo = Math.atan2(-(mouse.y - (t.y - 16)), mouse.x - t.x) / D2R; if (mouse.down) inp.fire = true; }
      } else if (sl === 1) {
        inp.dir = (K('ArrowRight', 'KeyL') ? 1 : 0) - (K('ArrowLeft', 'KeyJ') ? 1 : 0); inp.jump = K('ArrowUp', 'KeyI'); inp.fire = K('ArrowDown', 'KeyK', 'Enter', 'NumpadEnter'); inp.rot = (K('KeyU', 'Comma') ? 1 : 0) - (K('KeyO', 'Period') ? 1 : 0);
      }
      const pd = pads[sl];
      if (pd) {
        if (pd.mv) { const L = padLayout()[sl]; const dx = pd.mx / L.r, dy = pd.my / L.r; if (Math.abs(dx) > 0.2) inp.dir = clamp(dx * 1.4, -1, 1); if (dy < -0.5) inp.jump = true; }
        if (pd.am) { const L = padLayout()[sl], d = Math.hypot(pd.ax, pd.ay); if (d > 10) inp.aimTo = Math.atan2(-pd.ay, pd.ax) / D2R; if (d > L.r * 0.55) inp.fire = true; }
      }
      inp.dir = clamp(inp.dir, -1, 1);
      return inp;
    }
    // Touch: zwei Sticks pro Spieler (links Fahren/Springen, rechts Zielen/Feuern)
    function padLayout() {
      const r = Math.max(42, Math.min(62, Math.min(cw, ch) * 0.075)), y = ch - r - 22, L = [];
      if (nh <= 1) L.push({ mv: [r + 26, y], am: [cw - r - 26, y], r });
      else { L.push({ mv: [r + 20, y], am: [r * 3 + 50, y], r }); L.push({ mv: [cw - r - 20, y], am: [cw - r * 3 - 50, y], r }); }
      return L;
    }
    const onPD = (e) => {
      if (phase === 'pick' || paused) return;
      const rc = cv.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
      if (TURN) { if (slingDown(px, py, e.pointerId)) { cv.setPointerCapture(e.pointerId); e.preventDefault(); } return; }
      if (e.pointerType === 'mouse') { mouse = toWorld(px, py); mouse.down = e.button === 0; return; }
      touch = true;
      const L = padLayout();
      for (let s = 0; s < L.length; s++) {
        const l = L[s], pd = pads[s];
        if (!pd.mv && Math.hypot(px - l.mv[0], py - l.mv[1]) < l.r * 1.7) { pd.mv = e.pointerId; pd.mx = px - l.mv[0]; pd.my = py - l.mv[1]; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
        if (!pd.am && Math.hypot(px - l.am[0], py - l.am[1]) < l.r * 1.7) { pd.am = e.pointerId; pd.ax = px - l.am[0]; pd.ay = py - l.am[1]; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      }
    };
    const onPM = (e) => {
      const rc = cv.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
      if (TURN) { slingMove(px, py, e.pointerId); return; }
      if (e.pointerType === 'mouse') { const d = mouse && mouse.down; mouse = toWorld(px, py); mouse.down = d; return; }
      const L = padLayout();
      pads.forEach((pd, s) => {
        const l = L[s]; if (!l) return;
        const cl = (dx, dy) => { const d = Math.hypot(dx, dy), m = l.r; return d > m ? [dx / d * m, dy / d * m] : [dx, dy]; };
        if (pd.mv === e.pointerId) [pd.mx, pd.my] = cl(px - l.mv[0], py - l.mv[1]);
        if (pd.am === e.pointerId) [pd.ax, pd.ay] = cl(px - l.am[0], py - l.am[1]);
      });
    };
    const onPU = (e) => {
      if (TURN) { if (e.type === 'pointercancel') { if (sling && sling.id === e.pointerId) sling = null; } else slingUp(e.pointerId); return; }
      if (e.pointerType === 'mouse') { if (mouse) mouse.down = false; return; }
      pads.forEach((pd) => { if (pd.mv === e.pointerId) { pd.mv = null; pd.mx = pd.my = 0; } if (pd.am === e.pointerId) { pd.am = null; pd.ax = pd.ay = 0; } });
    };
    cv.addEventListener('pointerdown', onPD); cv.addEventListener('pointermove', onPM); cv.addEventListener('pointerup', onPU); cv.addEventListener('pointercancel', onPU);
    cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && mouse) mouse.down = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    const toWorld = (px, py) => ({ x: (px - ox) / sc, y: (py - oy) / sc });

    // ---------- Computer ----------
    function solveAim(t, tg) {
      const s = t.s, sx = t.x, sy = t.y - 16 * s.size, g = BG * s.grav, v = s.bspeed * (s.accel ? 1.05 : 1);
      let tx = tg.x, ty = cyOf(tg), tt = 0;
      for (let it = 0; it < 2; it++) {
        const dx = tx - sx, dy = sy - ty;
        let ang;
        if (g < 0) ang = Math.atan2(dy, dx) / D2R + (dx > 0 ? -1 : 1) * Math.min(28, Math.abs(dx) / 35);   // Umkehrkugeln: tiefer zielen
        else if (g < 1 || s.homing) ang = Math.atan2(dy, dx) / D2R + (s.homing && g >= 1 ? (dx > 0 ? 25 : -25) : 0);
        else {
          const ax = Math.abs(dx), disc = v ** 4 - g * (g * ax * ax + 2 * dy * v * v);
          const th = disc < 0 ? 45 * D2R : Math.atan2(v * v - Math.sqrt(disc), g * ax);
          ang = dx >= 0 ? th / D2R : 180 - th / D2R;
        }
        tt = Math.abs(dx) / Math.max(80, v * Math.abs(Math.cos(ang * D2R)));
        tx = tg.x + tg.vx * Math.min(1.2, tt) * 0.8; ty = cyOf(tg) + (tg.onG ? 0 : tg.vy * Math.min(0.5, tt) * 0.3);
        if (it === 1) return ang;
      }
      return 45;
    }
    function botInput(t, dt) {
      const ai = t.ai, lv = t.p.cpu || 2, inp = { dir: 0, jump: false, fire: false, rot: 0, aimTo: null };
      const foes = foesOf(t, true);
      if (!foes.length) { if (rand() < 0.01) ai.dir = rand() < 0.5 ? -1 : 1; inp.dir = ai.dir || 0; return inp; }
      const tg = foes.reduce((a, b) => (Math.abs(b.x - t.x) < Math.abs(a.x - t.x) ? b : a));
      ai.t -= dt;
      if (ai.t <= 0) {
        ai.t = 0.35 + rand() * 0.45;
        const dx = tg.x - t.x, d = Math.abs(dx), close = t.s.ram || t.s.aura ? 60 : 0, want = (close ? 80 : 300) + (ai.want = ai.want || rand() * 260) * (close ? 0.2 : 1);
        ai.dir = d > want + 90 ? Math.sign(dx) : d < want - 130 ? -Math.sign(dx) : rand() < 0.45 ? 0 : rand() < 0.5 ? -1 : 1;
        if ((t.x < 80 && ai.dir < 0) || (t.x > W - 80 && ai.dir > 0)) ai.dir = -ai.dir;
        ai.err = (rand() - 0.5) * [0, 34, 20, 10, 6][lv] + (t.blindT > 0 ? (rand() - 0.5) * 50 : 0);
        ai.jump = rand() < 0.025 * lv ? 0.2 : 0;
        // ausweichen: Kugel fliegt auf mich zu
        for (const b of bullets) if (b.o !== t && Math.hypot(b.x - t.x, b.y - t.y) < 260 && (b.vx * (t.x - b.x) > 0) && rand() < 0.08 * lv) { ai.jump = 0.25; break; }
      }
      inp.dir = ai.dir;
      if (ai.dir && gAt(t.x + ai.dir * 34) < t.y - 12) ai.jump = 0.3;
      if (ai.jump > 0) { ai.jump -= dt; inp.jump = true; }
      if (t.s.jet && t.y > cyOf(tg) + 160 && rand() < 0.02 * lv) ai.jump = 0.5;
      inp.aimTo = solveAim(t, tg) + ai.err;
      let d = inp.aimTo - t.ang; while (d > 180) d -= 360; while (d < -180) d += 360;
      if (ai.rest > 0) ai.rest -= dt; else if (rand() < dt * 0.35) ai.rest = 0.6 + rand() * 0.9;   // Bots machen Feuerpausen
      inp.fire = !(ai.rest > 0) && Math.abs(d) < 5 && roundT > 1.4 + (3 - lv) * 0.4 && !(t.s.cloak && t.cloaked && Math.abs(tg.x - t.x) > 500);
      return inp;
    }

    // ---------- Simulation ----------
    const NOIN = { dir: 0, jump: false, fire: false, rot: 0, aimTo: null };
    function stepTank(t, dt) {
      const s = t.s;
      t.hurt = Math.max(0, t.hurt - dt * 3); t.kick = Math.max(0, t.kick - dt * 6); t.phT = Math.max(0, t.phT - dt); t.slowT = Math.max(0, t.slowT - dt);
      if (t.dead) { t.vy += G * dt; t.x = clamp(t.x + t.vx * dt, 20, W - 20); t.y += t.vy * dt; const gy = gAt(t.x); if (t.y >= gy) { t.y = gy; t.vy = 0; t.vx *= 0.8; } if (rand() < 0.15) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 20, y: t.y - 20, vx: 0, vy: -40, l: 1.4, m: 1.4, s: 10 }); return; }
      for (const k of ['blinkT', 'adrT', 'weakT', 'shredT', 'blindT', 'cloudT', 'ramT', 'dropT']) if (t[k] > 0) t[k] -= dt;
      const inp = !TURN && (phase === 'play' || phase === 'end') ? (t.p.cpu ? botInput(t, dt) : inputOf(t)) : NOIN;
      // Zielen
      if (inp.aimTo != null) { let d = inp.aimTo - t.ang; while (d > 180) d -= 360; while (d < -180) d += 360; t.ang += clamp(d, -420 * dt, 420 * dt); }
      t.ang += inp.rot * 150 * dt;
      if (t.blindT > 0) t.ang += Math.sin(time * 17 + t.p.i) * 300 * dt;
      t.ang = ((t.ang % 360) + 360) % 360;
      // Feuer + Nachladen
      t.gap -= dt; t.idle += dt;
      if (t.rel > 0) { t.rel -= dt; if (t.rel <= 0) { t.ammo = s.mag; if (s.reloadBlast) boom(t.x, cyOf(t), t, 20 * s.reloadBlast, 95 + 15 * s.reloadBlast, { noSelf: true, kind: 'ring' }); } }
      else if (t.ammo < s.mag && t.idle > s.reload * 1.1) t.ammo = s.mag;
      if (inp.fire && phase === 'play') fire(t); else if (t.spinK > 0) t.spinK = Math.max(0, t.spinK - dt * 1.5);
      if (t.burstQ > 0) { t.burstT -= dt; if (t.burstT <= 0) { t.burstQ--; t.burstT = 0.075; shoot(t, 1, {}); } }
      t.cloaked = !!s.cloak && t.idle > 1.5 / s.cloak;
      // Fahren
      const sp = s.speed * (t.slowT > 0 ? 0.5 : 1) * (t.adrT > 0 ? 1.7 : 1), want = inp.dir * sp;
      if (!(TURN && !t.onG)) t.vx += (want - t.vx) * Math.min(1, dt * (t.onG ? 10 : 2.5));
      if (inp.dir) t.roll += inp.dir * dt * 8;
      let nx = clamp(t.x + t.vx * dt, 34 * s.size, W - 34 * s.size);
      if (gAt(nx) < t.y - (s.climb ? 70 : 16) * Math.max(0.8, s.size)) { nx = t.x; t.vx = 0; }
      t.x = nx;
      // Springen / Düse / Blinzeln
      const jp = inp.jump && !t.jHeld; t.jHeld = inp.jump;
      const dash = () => { if (s.dash && inp.dir) { t.vx += inp.dir * 560 * s.dash; for (let k = 0; k < 8; k++) parts.push({ k: 'fire', x: t.x - inp.dir * 26, y: cyOf(t), vx: -inp.dir * (200 + rand() * 200), vy: (rand() - 0.5) * 80, l: 0.25, m: 0.25, s: 6 }); } };
      if (jp) {
        if (t.onG) { t.vy = -s.jumpV; t.onG = false; t.jl = s.jumps - 1; dash(); for (let k = 0; k < 6; k++) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 30, y: t.y, vx: (rand() - 0.5) * 80, vy: -20, l: 0.5, m: 0.5, s: 7 }); }
        else if (t.jl > 0) { t.jl--; t.vy = -s.jumpV * 0.92; dash(); parts.push({ k: 'ring', x: t.x, y: t.y, l: 0.3, m: 0.3, s: 30, c: '#ffffff' }); }
        else if (s.blink && t.blinkT <= 0) {
          const dir = inp.dir || (Math.cos(t.ang * D2R) >= 0 ? 1 : -1);
          parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.4, m: 0.4, s: 50, c: t.p.color });
          t.x = clamp(t.x + dir * 190, 40, W - 40); if (t.y > gAt(t.x) - 4) t.y = gAt(t.x) - 4; t.vy = Math.min(t.vy, -160); t.blinkT = 3 / s.blink;
          parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.5, m: 0.5, s: 70, c: t.p.color });
        }
      } else if (inp.jump && !t.onG && s.jet && t.fuel > 0 && t.jl <= 0) {
        t.vy = Math.max(-420, t.vy - 2700 * dt); t.fuel -= dt;
        parts.push({ k: 'fire', x: t.x + (rand() - 0.5) * 16, y: t.y + 2, vx: (rand() - 0.5) * 40, vy: 260, l: 0.22, m: 0.22, s: 6 + rand() * 5 });
      }
      if (t.onG) {
        t.fuel = Math.min(s.jet, t.fuel + dt * 0.7);
        const gy = gAt(t.x);
        if (gy > t.y + 6) t.onG = false; else t.y = gy;
        if (t.vy < -1) t.onG = false;
      }
      if (!t.onG) {
        t.vy += G * s.tgrav * dt; t.y += t.vy * dt;
        if (t.y < 20) { t.y = 20; t.vy = Math.max(0, t.vy); }
        const gy = gAt(t.x);
        if (t.y >= gy && t.vy >= 0) {
          const v0 = t.vy;
          if (v0 > 700) { boomFx(t.x, t.y, 14, true); shake = Math.max(shake, 4); }
          if (s.stomp && v0 > 480) boom(t.x, t.y - 6, t, 24 * s.stomp, 80 + 15 * s.stomp, { noSelf: true, kind: 'stomp' });
          t.y = gy;
          if (s.bouncy && v0 > 260) t.vy = -v0 * Math.min(0.8, 0.55 + 0.1 * s.bouncy);
          else { t.vy = 0; t.onG = true; t.jl = s.jumps - 1; }
        }
      }
      // Status
      t.quiet += dt;
      if (s.regen && t.quiet > 2 && t.hp < t.max) { t.hp = Math.min(t.max, t.hp + s.regen * dt); if (rand() < 0.08) parts.push({ k: 'txt', x: t.x, y: cyOf(t) - 30, vx: 0, vy: -40, l: 0.5, m: 0.5, txt: '+', c: '#7dff9a' }); }
      if (s.shield && !t.shUp) { t.shT -= dt; if (t.shT <= 0) t.shUp = true; }
      if (s.mirror && !t.mirUp) { t.mirT -= dt; if (t.mirT <= 0) t.mirUp = true; }
      if (t.poisT > 0) { t.poisT -= dt; t.hp -= t.poisD * dt; t.quiet = 0; if (rand() < 0.2) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 30, y: cyOf(t), vx: 0, vy: -50, l: 0.6, m: 0.6, s: 5, c: '#6fdc5a' }); if (t.hp <= 0) { kill(t, t.poisSrc); if (t.dead) return; } }
      if (s.mines && t.onG && Math.abs(t.vx) > 40) {
        t.mineT += dt;
        if (t.mineT > 2.2 / s.mines) { t.mineT = 0; const mine = mines.filter((m) => m.o === t); if (mine.length >= 3 * s.mines) mines.splice(mines.indexOf(mine[0]), 1); mines.push({ x: t.x - Math.sign(t.vx) * 30, o: t, arm: 0.8 }); }
      }
      if (s.trail && t.onG && Math.abs(t.vx) > 40) { t.trailT -= dt; if (t.trailT <= 0) { t.trailT = 0.12; const fx0 = t.x - Math.sign(t.vx) * 30; hazards.push({ k: 'fire', x: fx0, y: gAt(fx0), r: 16, t: 2.5, m: 2.5, o: t, dps: 16 * s.trail }); } }
      if (s.wallUp && phase === 'play') {
        t.wallT -= dt;
        if (t.wallT <= 0) { t.wallT = 7 / s.wallUp; const n = nearest(t, foesOf(t)); if (n) { const wx = clamp(t.x + Math.sign(n.t.x - t.x) * 85, 20, W - 20); raise(wx, gAt(wx) + 22, 48); for (let k = 0; k < 10; k++) parts.push({ k: 'chunk', x: wx + (rand() - 0.5) * 60, y: gAt(wx), vx: (rand() - 0.5) * 200, vy: -200 - rand() * 200, l: 0.9, m: 0.9, s: 3, rot: 0, c: mix(mood.mtn[2], '#5a3a28', 0.5) }); } }
      }
      if (s.dropper && !t.onG && t.dropT <= 0 && phase === 'play') { t.dropT = 0.75 / s.dropper; bullets.push({ x: t.x, y: t.y + 6, vx: t.vx * 0.3, vy: 120, o: t, dmg: 16 * s.dropper, r: 5, ex: 48, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 1, life: 4, age: 0, tr: [], mini: true, noSelf: true, col: t.p.color }); }
      if (s.aura) for (const f of foesOf(t)) if (Math.hypot(f.x - t.x, f.y - t.y) < 170) { const a = 5 * s.aura * dt; dot(f, a, t); t.hp = Math.min(t.max, t.hp + a); }
      if (s.ram && t.ramT <= 0 && Math.abs(t.vx) > 140) for (const f of foesOf(t)) {
        if (Math.abs(f.x - t.x) < (R(t) + R(f)) * 0.95 && Math.abs(f.y - t.y) < 36) { hurt(f, 26 * s.ram, t, {}); f.vx += Math.sign(f.x - t.x) * 560 * Math.pow(0.3, f.s.anchor); f.vy -= 260; f.onG = false; t.ramT = 0.6; boomFx((t.x + f.x) / 2, cyOf(t), 22, true); break; }
      }
      if (s.orbs) {
        const n = t.orbT.length;
        for (let k = 0; k < n; k++) {
          if (t.orbT[k] > 0) { t.orbT[k] -= dt; continue; }
          const a = time * 3 + k * 6.283 / n, ox2 = t.x + Math.cos(a) * 58 * s.size, oy2 = cyOf(t) + Math.sin(a) * 58 * s.size;
          for (const b of bullets) if (b.o !== t && !b.gone && Math.hypot(b.x - ox2, b.y - oy2) < 10 + b.r) { b.gone = true; t.orbT[k] = 3; boomFx(ox2, oy2, 14, true); break; }
          if (t.orbT[k] > 0) continue;
          for (const f of foesOf(t)) if (Math.hypot(f.x - ox2, cyOf(f) - oy2) < R(f) + 8) { hurt(f, 14, t, {}); t.orbT[k] = 2.5; boomFx(ox2, oy2, 18, true); break; }
        }
      }
      if (s.drone) {
        t.dAng += dt * 2; t.droneT -= dt;
        if (t.droneT <= 0 && phase === 'play') {
          const dx0 = t.x + Math.cos(t.dAng) * 50, dy0 = cyOf(t) - 50 + Math.sin(t.dAng) * 12, n = nearest(t, foesOf(t, true), dx0, dy0);
          if (n && n.d < 900) { t.droneT = 1.1 / s.drone; const a = Math.atan2(cyOf(n.t) - dy0, n.t.x - dx0); bullets.push({ x: dx0, y: dy0, vx: Math.cos(a) * 800, vy: Math.sin(a) * 800, o: t, dmg: 7 * s.drone, r: 3, ex: 18, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 0, life: 2, age: 0, tr: [], mini: true, noSelf: true, col: t.p.color }); }
        }
      }
      if (stormT > 0 && rand() < 0.002) hurt(t, 4, null);
    }
    function step(dt) {
      time += dt; if (phase === 'play') roundT += dt;
      if (phase === 'count') { cd -= dt; if (cd <= 0) { phase = 'play'; banner = { txt: 'LOS!', l: 0.8 }; } }
      for (const t of tanks) stepTank(t, dt);
      if (TURN && phase === 'play') stepTurn(dt);
      // Panzer schieben sich auseinander
      for (let i = 0; i < tanks.length; i++) for (let j = i + 1; j < tanks.length; j++) {
        const a = tanks[i], b = tanks[j]; if (a.dead || b.dead) continue;
        const dx = b.x - a.x, need = (R(a) + R(b)) * 0.85;
        if (Math.abs(dx) < need && Math.abs(a.y - b.y) < 30) { const p = (need - Math.abs(dx)) / 2 * (dx < 0 ? -1 : 1); a.x = clamp(a.x - p, 20, W - 20); b.x = clamp(b.x + p, 20, W - 20); }
      }
      stepBullets(dt); stepHazards(dt); stepTurrets(dt);
      for (let i = mines.length - 1; i >= 0; i--) {
        const m = mines[i]; m.arm -= dt; m.y = gAt(m.x);
        if (m.arm > 0) continue;
        if (tanks.some((t) => !t.dead && t !== m.o && Math.hypot(t.x - m.x, t.y - m.y) < 34 + R(t) * 0.5)) { mines.splice(i, 1); boom(m.x, m.y - 4, m.o, 36, 75, { kind: 'mine' }); }
      }
      for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; l.t -= dt; if (l.t <= 0) { later.splice(i, 1); l.f(); } }
      // Tintensturm: nach 60 s fallen Bomben vom Himmel
      if (!TURN && phase === 'play' && roundT > 60) {
        if (!stormT) banner = { txt: 'Tintensturm!', l: 1.6 };
        stormT += dt;
        if (rand() < dt * Math.min(6, 1.2 + (roundT - 60) * 0.08)) bullets.push({ x: 40 + rand() * (W - 80), y: -20, vx: (rand() - 0.5) * 60, vy: 200, o: null, dmg: 22, r: 7, ex: 60, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 1, life: 6, age: 1, tr: [], col: '#2b2b33', storm: true });
      }
      if (phase === 'play') {
        const al = alive();
        if (al.length <= 1) { phase = 'end'; endT = 2.4; winner = al[0] || null; ts = 0.35; banner = { txt: winner ? `${winner.p.name} holt die Runde!` : 'Unentschieden!', l: 2.4, c: winner ? winner.p.color : null }; if (winner) winner.p.wins++; }
      }
      if (phase === 'end') { endT -= dt / ts; if (endT < 1.6) ts = Math.min(1, ts + dt * 2); if (endT <= 0) { phase = 'idle'; ts = 1; if (roundDone) { const f = roundDone; roundDone = null; f(winner); } } }
      // Partikel
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.l -= dt; if (p.l <= 0) { parts.splice(i, 1); continue; }
        if (p.k === 'fire') { p.vx *= 1 - dt * 3; p.vy = p.vy * (1 - dt * 3) - 90 * dt; }
        else if (p.k === 'smoke') { p.vx *= 1 - dt * 1.5; p.vy = p.vy * (1 - dt * 1.5) - 30 * dt; }
        else if (p.k === 'spark') p.vy += 900 * dt;
        else if (p.k === 'chunk') { p.vy += G * dt; p.rot += dt * 8; if (p.y > gAt(p.x) && p.vy > 0) { p.vy *= -0.35; p.vx *= 0.6; } }
        if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; }
      }
      if (parts.length > 700) parts.splice(0, parts.length - 700);
      for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].l -= dt; if (bolts[i].l <= 0) bolts.splice(i, 1); }
      for (let i = feed.length - 1; i >= 0; i--) { feed[i].l -= dt; if (feed[i].l <= 0) feed.splice(i, 1); }
      if (banner) { banner.l -= dt / Math.max(0.35, ts); if (banner.l <= 0) banner = null; }
      shake = Math.max(0, shake - dt * 30);
    }

    // ---------- Zeichnen ----------
    const dirtTop = () => mix(mood.mtn[1], '#9a6a44', 0.55), dirtBot = () => mix(mood.mtn[2], '#120c14', 0.55);
    // Gelände im Pixel-Look wie in der Papierpanzer-Arena: 3-px-Zellen, Gras/Schnee/Sand oben in Kartenfarbe, Erde mit Körnung, leuchtende Kante
    const hexRGB = (c) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    function drawTerrain() {
      const PC = 3, PW = Math.ceil(W / PC), PH = Math.ceil(H / PC);
      if (!tCan || tCan.width !== PW || tCan.height !== PH) { tCan = document.createElement('canvas'); tCan.width = PW; tCan.height = PH; tDirty = true; }
      if (!tDirty) return;
      tDirty = false;
      const t = tCan.getContext('2d'), img = t.createImageData(PW, PH), u = new Uint32Array(img.data.buffer), md = TMAP[moodId] || TMAP.meadow;
      const tp = hexRGB(md.top), s0 = hexRGB(md.soil[0]), s1 = hexRGB(md.soil[1]), rimC = hexRGB(mood.rim);
      const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      const put = (o, c, v) => { u[o] = 0xff000000 | (Math.max(0, Math.min(255, c[2] * v)) << 16) | (Math.max(0, Math.min(255, c[1] * v)) << 8) | Math.max(0, Math.min(255, c[0] * v)); };
      for (let px = 0; px < PW; px++) {
        const wx = px * PC + 1.5, i = Math.min(NC - 1, Math.max(0, Math.round(wx / CW))), g = ground[i];
        for (let py = Math.max(0, Math.floor(g / PC)); py < PH; py++) {
          const wy = py * PC + 1.5; if (wy < g) continue;
          const dd = wy - g, hh = (Math.imul(px, 374761393) ^ Math.imul(py, 668265263)) >>> 0, n = ((hh >>> 7) & 3) - 1.5;
          let c = dd < 2 ? lerp(tp, rimC, 0.35) : dd < 7 ? tp : dd < 10 ? lerp(tp, s0, 0.5) : lerp(s0, s1, Math.min(1, dd / 300));
          let v = 1 + n * 0.035;
          for (const [sx, sy, r] of scorch) { const q = Math.hypot(wx - sx, wy - sy); if (q < r) v *= 0.55 + 0.45 * (q / r); }
          if (dd >= 10 && ((hh >>> 3) & 31) === 0) v *= 0.82;   // kleine Steinchen
          put(py * PW + px, c, v);
        }
      }
      t.putImageData(img, 0, 0);
    }
    let plCan = null, bgPix = null;
    function drawBg() {
      const q = Math.min(1.4, sc * dpr), key = `${moodSeed}|${q}`;
      if (key !== bgKey) {
        bgKey = key; bgCan = makeSky(mood, W, H, HOR, q, moodSeed);
        const b = bgCan.getContext('2d'); b.setTransform(q, 0, 0, q, 0, 0); drawMountains(b, mood, 0, W, H, HOR, moodSeed % 1000);
        // Hintergrund verpixeln + Farbstufen wie in der Arena
        bgPix = document.createElement('canvas'); bgPix.width = Math.ceil(W / 4); bgPix.height = Math.ceil(H / 4); const bp = bgPix.getContext('2d'); bp.drawImage(bgCan, 0, 0, bgPix.width, bgPix.height);
        try { const im = bp.getImageData(0, 0, bgPix.width, bgPix.height), uu = new Uint32Array(im.data.buffer); for (let k = 0; k < uu.length; k++) uu[k] = (uu[k] & 0x00f0f0f0) | 0xff000000; bp.putImageData(im, 0, 0); } catch (e) { /* egal */ }
      }
      x.save(); x.imageSmoothingEnabled = false; x.drawImage(bgPix || bgCan, 0, 0, W, H); x.restore();
    }
    function drawTank(t, mode = 'all') {
      const s = t.s, sz = s.size * 1.08;
      if (mode !== 'ui') {
      x.save(); x.translate(t.x, t.y);
      if (t.phT > 0 && !t.dead) x.globalAlpha = 0.45 + 0.35 * Math.sin(time * 40);
      if (t.cloaked) x.globalAlpha = 0.14;
      if (t.hurt > 0) x.translate(Math.sin(t.hurt * 40) * 3 * t.hurt, 0);
      x.scale(sz, sz);
      x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(0, 4, 30, 5, 0, 0, Math.PI * 2); x.fill();
      const tl = tiltOf(t); x.rotate(tl);
      paintTank(x, { color: t.dead ? '#6b6b6b' : t.p.color, body: t.p.body || 'classic', pat: t.dead ? 'hatch' : t.p.pat, ang: t.ang + tl / D2R, roll: t.roll, kick: t.kick, wind: 0, tm: time, dead: t.dead }, dark, ink);
      if (t.slowT > 0 && !t.dead) { x.fillStyle = 'rgba(160,220,255,.35)'; x.beginPath(); x.ellipse(0, -10, 32, 18, 0, 0, Math.PI * 2); x.fill(); }
      if (t.hurt > 0.5 && !t.dead) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,240,220,${(t.hurt - 0.5) * 0.9})`; x.beginPath(); x.ellipse(0, -10, 30, 16, 0, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }
      x.restore();
      }
      if (t.dead || t.cloaked || mode === 'body') return;
      const cy = cyOf(t), r = R(t);
      if (s.aura) { x.strokeStyle = `rgba(255,60,80,${0.25 + 0.15 * Math.sin(time * 4)})`; x.lineWidth = 2; x.setLineDash([3, 7]); x.beginPath(); x.arc(t.x, t.y - 10, 170, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
      if (t.mirUp) { x.strokeStyle = 'rgba(230,243,255,.75)'; x.lineWidth = 2.5; x.beginPath(); x.arc(t.x, cy, r * 1.25, -1.2 + time, 0.2 + time); x.stroke(); x.beginPath(); x.arc(t.x, cy, r * 1.25, 1.9 + time, 3.3 + time); x.stroke(); }
      if (t.adrT > 0) for (let k = 0; k < 3; k++) { x.strokeStyle = 'rgba(255,90,60,.5)'; x.lineWidth = 2; x.beginPath(); const yy = cy - 10 + k * 10; x.moveTo(t.x - Math.sign(t.vx || 1) * (r + 6), yy); x.lineTo(t.x - Math.sign(t.vx || 1) * (r + 26), yy); x.stroke(); }
      if (s.orbs) t.orbT.forEach((o2, k) => { if (o2 > 0) return; const a = time * 3 + k * 6.283 / t.orbT.length, px = t.x + Math.cos(a) * 58 * s.size, py = cy + Math.sin(a) * 58 * s.size; const g = x.createRadialGradient(px, py, 0, px, py, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, rgba(t.p.color, 0.9)); g.addColorStop(1, rgba(t.p.color, 0)); x.fillStyle = g; x.beginPath(); x.arc(px, py, 14, 0, Math.PI * 2); x.fill(); });
      if (s.drone) { const px = t.x + Math.cos(t.dAng) * 50, py = cy - 50 + Math.sin(t.dAng) * 12; x.fillStyle = t.p.color; x.strokeStyle = ink; x.lineWidth = 1.5; x.beginPath(); x.roundRect(px - 9, py - 4, 18, 8, 3); x.fill(); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(px - 14, py - 7 + Math.sin(time * 60) * 1.5); x.lineTo(px - 4, py - 7); x.moveTo(px + 4, py - 7); x.lineTo(px + 14, py - 7 - Math.sin(time * 60) * 1.5); x.stroke(); }
      if (t.shUp) { x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(t.x, cy, r * 0.8, t.x, cy, r * 1.5); g.addColorStop(0, 'rgba(120,230,255,0)'); g.addColorStop(0.8, 'rgba(120,230,255,.28)'); g.addColorStop(1, 'rgba(120,230,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(t.x, cy, r * 1.5, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(160,240,255,.7)'; x.lineWidth = 1.5; x.beginPath(); x.arc(t.x, cy, r * 1.4, 0, Math.PI * 2); x.stroke(); x.restore(); }
      if (t.s.magnet) { x.strokeStyle = rgba(t.p.color, 0.18); x.setLineDash([4, 8]); x.lineWidth = 2; x.beginPath(); x.arc(t.x, cy, 170 + 40 * t.s.magnet, time * 0.5, time * 0.5 + Math.PI * 2); x.stroke(); x.setLineDash([]); }
      // Lebensbalken + Name + Munition
      const bw = 64, by = t.y - 70 * s.size - 8;
      x.fillStyle = 'rgba(10,12,20,.7)'; x.beginPath(); x.roundRect(t.x - bw / 2 - 2, by - 2, bw + 4, 10, 4); x.fill();
      const f = clamp(t.hp / t.max, 0, 1); x.fillStyle = f > 0.5 ? '#46d17a' : f > 0.25 ? '#f2b632' : '#ff5a4e'; x.beginPath(); x.roundRect(t.x - bw / 2, by, bw * f, 6, 3); x.fill();
      x.font = `700 15px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'bottom'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.65)'; x.strokeText(t.p.name, t.x, by - 3); x.fillStyle = '#fff'; x.fillText(t.p.name, t.x, by - 3);
      if (t.arMax > 0 && t.ar > 0) { x.fillStyle = '#d6d9e2'; x.fillRect(t.x - bw / 2, by - 1, bw * t.ar / t.arMax, 2.5); }
      const n = s.belt ? 0 : s.mag, pw = Math.min(8, 60 / Math.max(1, n));
      if (s.belt) { x.font = '700 12px system-ui'; x.textBaseline = 'top'; x.fillStyle = '#ffe08a'; x.fillText('∞', t.x, by + 7); }
      for (let k = 0; k < n; k++) { x.fillStyle = t.rel > 0 ? 'rgba(255,255,255,.2)' : k < t.ammo ? '#ffe08a' : 'rgba(255,255,255,.2)'; x.fillRect(t.x - n * pw / 2 + k * pw + 1, by + 9, pw - 2, 4); }
      if (t.rel > 0) { x.fillStyle = '#ffe08a'; x.fillRect(t.x - n * pw / 2, by + 9, n * pw * (1 - t.rel / s.reload), 4); }
      if (s.jet && t.fuel < s.jet) { x.fillStyle = '#7fd0ff'; x.fillRect(t.x - 20, by + 15, 40 * t.fuel / s.jet, 3); }
    }
    function drawHazards() {
      for (const z of hazards) {
        const f = Math.min(1, z.t / Math.min(0.6, z.m));
        if (z.k === 'ink') { x.fillStyle = `rgba(20,24,60,${0.75 * f})`; x.beginPath(); x.ellipse(z.x, z.y + 2, z.r, 7, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = `rgba(90,110,220,${0.35 * f})`; x.beginPath(); x.ellipse(z.x - z.r * 0.2, z.y, z.r * 0.4, 2.5, 0, 0, Math.PI * 2); x.fill(); }
        else if (z.k === 'lava') { const g = x.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); g.addColorStop(0, `rgba(255,220,120,${f})`); g.addColorStop(0.5, `rgba(255,110,30,${0.9 * f})`); g.addColorStop(1, 'rgba(180,30,10,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(z.x, z.y, z.r, 12, 0, 0, Math.PI * 2); x.fill(); }
        else if (z.k === 'fire') { x.save(); x.globalCompositeOperation = 'lighter'; const hh = z.fall ? 10 : 18 + Math.sin(time * 20 + z.x) * 5; const g = x.createRadialGradient(z.x, z.y - hh * 0.4, 0, z.x, z.y - hh * 0.4, hh); g.addColorStop(0, `rgba(255,230,140,${0.9 * f})`); g.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = g; x.beginPath(); x.arc(z.x, z.y - hh * 0.4, hh, 0, Math.PI * 2); x.fill(); x.restore(); }
        else if (z.k === 'poison') { const g = x.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); g.addColorStop(0, `rgba(120,230,90,${0.35 * f})`); g.addColorStop(1, 'rgba(60,160,40,0)'); x.fillStyle = g; x.beginPath(); x.arc(z.x, z.y, z.r, 0, Math.PI * 2); x.fill(); }
        else if (z.k === 'hole') { const k = 1 - z.t / z.m; const g = x.createRadialGradient(z.x, z.y, 0, z.x, z.y, 60 + k * 30); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.6, 'rgba(40,10,80,.7)'); g.addColorStop(1, 'rgba(120,60,220,0)'); x.fillStyle = g; x.beginPath(); x.arc(z.x, z.y, 60 + k * 30, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(200,160,255,.6)'; x.lineWidth = 2; for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(z.x, z.y, 30 + j * 18, time * (4 + j) , time * (4 + j) + 2); x.stroke(); } }
      }
    }
    function drawTurrets() {
      for (const u of turrets) {
        const c = u.o.p.color, a = u.ang * D2R;
        x.strokeStyle = ink; x.lineWidth = 2;
        x.save(); x.translate(u.x, u.y - 34); x.rotate(-a); x.fillStyle = mix(c, '#000000', 0.3); x.fillRect(0, -3.5, 24, 7); x.strokeRect(0, -3.5, 24, 7); x.restore();
        x.fillStyle = c; x.beginPath(); x.moveTo(u.x - 14, u.y); x.lineTo(u.x - 10, u.y - 30); x.lineTo(u.x + 10, u.y - 30); x.lineTo(u.x + 14, u.y); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = mix(c, '#ffffff', 0.4); x.beginPath(); x.arc(u.x, u.y - 34, 9, 0, Math.PI * 2); x.fill(); x.stroke();
        x.strokeStyle = 'rgba(0,0,0,.25)'; x.beginPath(); for (let k = -8; k < 10; k += 5) { x.moveTo(u.x + k, u.y - 2); x.lineTo(u.x + k + 4, u.y - 26); } x.stroke();
      }
    }
    function drawBullets() {
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (const b of bullets) {
        if (b.storm) continue;
        const c = mix(b.col, '#ffffff', 0.35);
        if (b.tr.length > 1) { for (let k = 1; k < b.tr.length; k++) { x.strokeStyle = rgba(c, k / b.tr.length * 0.55); x.lineWidth = b.r * 1.6 * (k / b.tr.length); x.beginPath(); x.moveTo(b.tr[k - 1][0], b.tr[k - 1][1]); x.lineTo(b.tr[k][0], b.tr[k][1]); x.stroke(); } }
        if (b.mega || b.crit) { const g2 = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 6); g2.addColorStop(0, 'rgba(255,90,60,.8)'); g2.addColorStop(1, 'rgba(255,90,60,0)'); x.fillStyle = g2; x.beginPath(); x.arc(b.x, b.y, b.r * 6, 0, Math.PI * 2); x.fill(); }
        const g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3.2); g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.beginPath(); x.arc(b.x, b.y, b.r * 3.2, 0, Math.PI * 2); x.fill();
      }
      x.restore();
      for (const b of bullets) {
        x.fillStyle = b.storm ? '#1d1d24' : b.stuck != null ? (Math.sin(time * 30) > 0 ? '#ff4a3a' : '#fffdf4') : '#fffdf4'; x.strokeStyle = b.storm ? '#ff5a4e' : ink; x.lineWidth = 1.5;
        x.beginPath(); x.arc(b.x, b.y, b.r, 0, Math.PI * 2); x.fill(); x.stroke();
        if (b.storm) { x.strokeStyle = 'rgba(255,90,78,.5)'; x.beginPath(); x.moveTo(b.x, b.y - 8); x.lineTo(b.x, b.y - 40); x.stroke(); }
      }
    }
    function drawParts(lighter) {
      for (const p of parts) {
        const f = p.l / p.m;
        if (lighter !== (p.k === 'fire' || p.k === 'spark' || p.k === 'flash')) continue;
        if (p.k === 'fire') { const r = p.s * (0.6 + (1 - f) * 0.9), c = f > 0.7 ? '#fff4c2' : f > 0.45 ? '#ffb347' : f > 0.2 ? '#ff5a2a' : '#7a2a1a'; x.globalAlpha = Math.min(1, f * 1.6); x.fillStyle = c; x.beginPath(); x.arc(p.x, p.y, r, 0, Math.PI * 2); x.fill(); }
        else if (p.k === 'spark') { x.globalAlpha = f; x.strokeStyle = p.c; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); x.stroke(); }
        else if (p.k === 'flash') { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); g.addColorStop(0, `rgba(255,250,230,${f})`); g.addColorStop(0.4, `rgba(255,190,90,${f * 0.6})`); g.addColorStop(1, 'rgba(255,120,40,0)'); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.s, 0, Math.PI * 2); x.fill(); }
        else if (p.k === 'smoke') { x.globalAlpha = f * 0.5; x.fillStyle = p.c || (dark ? '#4a4a55' : '#5a5560'); x.beginPath(); x.arc(p.x, p.y, p.s * (1 + (1 - f) * 1.4), 0, Math.PI * 2); x.fill(); }
        else if (p.k === 'chunk') { x.globalAlpha = Math.min(1, f * 2); x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = p.c; x.fillRect(-p.s, -p.s, p.s * 2, p.s * 2); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1; x.strokeRect(-p.s, -p.s, p.s * 2, p.s * 2); x.restore(); }
        else if (p.k === 'ring') { x.globalAlpha = f; x.strokeStyle = p.c || '#fff'; x.lineWidth = 3 * f + 1; x.beginPath(); x.arc(p.x, p.y, p.s * (1 - f * 0.8), 0, Math.PI * 2); x.stroke(); }
        else if (p.k === 'txt') { x.globalAlpha = Math.min(1, f * 2); x.font = `800 ${p.sz || 22}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(p.txt, p.x, p.y); x.fillStyle = p.c; x.fillText(p.txt, p.x, p.y); }
      }
      x.globalAlpha = 1;
    }
    function drawBolts() {
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const b of bolts) {
        x.strokeStyle = rgba(mix(b.c, '#ffffff', 0.5), b.l / 0.3); x.lineWidth = 3; x.shadowColor = '#bfe3ff'; x.shadowBlur = 12;
        x.beginPath(); x.moveTo(b.a[0], b.a[1]);
        for (let k = 1; k < 8; k++) { const f = k / 8; x.lineTo(b.a[0] + (b.b[0] - b.a[0]) * f + (rand() - 0.5) * 40, b.a[1] + (b.b[1] - b.a[1]) * f + (rand() - 0.5) * 40); }
        x.lineTo(b.b[0], b.b[1]); x.stroke();
      }
      x.restore();
    }
    function drawPads() {
      if (TURN || !touch || !nh || phase === 'pick') return;
      const L = padLayout();
      L.forEach((l, s) => {
        const pd = pads[s], p = P.find((q) => q.slot === s), col = p ? p.color : '#ffffff';
        const stick = ([cx, cy], dx, dy, on, label, fireR) => {
          x.fillStyle = 'rgba(10,12,22,.32)'; x.strokeStyle = rgba(col, 0.75); x.lineWidth = 2.5;
          x.beginPath(); x.arc(cx, cy, l.r, 0, Math.PI * 2); x.fill(); x.stroke();
          if (fireR) { x.setLineDash([5, 6]); x.strokeStyle = 'rgba(255,170,90,.55)'; x.beginPath(); x.arc(cx, cy, l.r * 0.55, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
          x.fillStyle = on ? rgba(col, 0.95) : 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(cx + dx, cy + dy, l.r * 0.42, 0, Math.PI * 2); x.fill();
          x.font = `600 12px system-ui`; const lw = x.measureText(label).width / 2 + 4; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(label, clamp(cx, lw, cw - lw), cy - l.r - 8);
        };
        stick(l.mv, pd.mx, pd.my, !!pd.mv, nh > 1 && p ? `${p.name} · Fahren` : 'Fahren · hoch = Sprung');
        stick(l.am, pd.ax, pd.ay, !!pd.am, 'Zielen · außen = Feuer', true);
      });
    }
    function drawHud() {
      // Punkte oben
      x.font = `700 15px ${FONT}`; x.textBaseline = 'middle';
      const items = P.map((p) => `${p.name} ${p.wins}`), wsum = items.reduce((a, s) => a + x.measureText(s).width + 34, 0) + 110;
      let px = cw / 2 - wsum / 2; const py = 26;
      x.fillStyle = 'rgba(10,12,22,.55)'; x.beginPath(); x.roundRect(px - 8, py - 17, wsum + 16, 34, 17); x.fill();
      x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.75)'; const rl = `Runde ${round}${target ? ` · Ziel ${target}` : ' · endlos'}`;
      x.font = `600 12px system-ui`; x.fillText(rl, px + 6, py); px += 110;
      x.font = `700 15px ${FONT}`;
      P.forEach((p, k) => { x.fillStyle = p.color; x.beginPath(); x.arc(px + 8, py, 7, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.fillText(items[k], px + 20, py); px += x.measureText(items[k]).width + 34; });
      // Abschuss-Liste
      x.textAlign = 'right'; x.font = `600 13px system-ui`;
      feed.slice(-4).forEach((f, k) => { const y = 62 + k * 22; x.globalAlpha = Math.min(1, f.l); x.fillStyle = 'rgba(10,12,22,.55)'; const w = x.measureText(f.txt).width + 20; x.beginPath(); x.roundRect(cw - 14 - w, y - 10, w, 20, 10); x.fill(); x.fillStyle = '#fff'; x.fillText(f.txt, cw - 24, y + 1); });
      x.globalAlpha = 1;
      // Countdown / Banner
      if (phase === 'count') big(String(Math.ceil(cd)), 96);
      else if (banner) big(banner.txt, banner.txt.length > 8 ? 46 : 80, banner.c, Math.min(1, banner.l * 2));
      if (paused) big('Pause', 64);
    }
    function big(txt, size, col, a = 1) {
      x.save(); x.globalAlpha = a; x.font = `800 ${Math.min(size, cw / Math.max(4, txt.length * 0.62))}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeText(txt, cw / 2, ch * 0.38); x.fillStyle = col || '#fff7e0'; x.fillText(txt, cw / 2, ch * 0.38); x.restore();
    }
    function draw() {
      sc = Math.min(cw / W, ch / H); ox = (cw - W * sc) / 2; oy = (ch - H * sc) / 2;
      if (!TURN && touch && nh && ch - H * sc > 200) oy = Math.max(8, (ch - H * sc) / 2 - 90);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = mix(mood.sky[0], '#000000', 0.3); x.fillRect(0, 0, cw, ch);
      const sh = shake > 0.3 ? [(Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake] : [0, 0];
      x.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + sh[0] * sc), dpr * (oy + sh[1] * sc));
      x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      drawBg();
      drawTerrain(); x.save(); x.imageSmoothingEnabled = false; x.drawImage(tCan, 0, 0, tCan.width * 3, tCan.height * 3); x.restore();
      { x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = rgba(mood.rim, 0.16); x.lineWidth = 9; x.beginPath(); for (let i = 0; i < NC; i += 2) i ? x.lineTo(i * CW, ground[i]) : x.moveTo(0, ground[0]); x.stroke(); x.restore(); }   // weiche Leuchtkante wie in der Arena
      for (const m of mines) { const blink = m.arm <= 0 && Math.sin(time * 10) > 0; x.fillStyle = '#2b2b33'; x.strokeStyle = m.o.p.color; x.lineWidth = 2; x.beginPath(); x.ellipse(m.x, m.y - 3, 10, 5, 0, Math.PI, 0); x.fill(); x.stroke(); x.fillStyle = blink ? '#ff4a3a' : '#6b2a24'; x.beginPath(); x.arc(m.x, m.y - 8, 2.5, 0, Math.PI * 2); x.fill(); }
      drawHazards(); drawTurrets();
      // Panzer, Teilchen, Geschosse im Pixel-Look (wie die Arena): kleiner zeichnen, hart vergrößern
      { const PS = 1.5, pw = Math.ceil(W / PS), ph = Math.ceil(H / PS);
        if (!plCan || plCan.width !== pw) { plCan = document.createElement('canvas'); plCan.width = pw; plCan.height = ph; }
        const main = x, pc = plCan.getContext('2d'); pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, pw, ph); pc.setTransform(1 / PS, 0, 0, 1 / PS, 0, 0); x = pc;
        try {
          for (const t of tanks) if (t.dead) drawTank(t, 'body');
          for (const t of tanks) if (!t.dead) drawTank(t, 'body');
          drawParts(false);
          x.save(); x.globalCompositeOperation = 'lighter'; drawParts(true); x.restore();
          drawBullets(); drawBolts();
        } finally { x = main; }
        x.save(); x.imageSmoothingEnabled = false; x.drawImage(plCan, 0, 0, pw * PS, ph * PS); x.restore(); }
      for (const t of tanks) drawTank(t, 'ui');
      if (stormT > 0) { x.fillStyle = `rgba(40,10,30,${Math.min(0.25, stormT * 0.02)})`; x.fillRect(0, 0, W, H); }
      x.restore();
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (netCx) try { netCx.drawImage(cv, ox * dpr, oy * dpr, W * sc * dpr, H * sc * dpr, 0, 0, netCv.width, netCv.height); } catch (e) { /* egal */ }
      drawHud(); drawPads(); drawSling();
    }

    // ---------- Schleife ----------
    let last = performance.now(), acc = 0;
    function frame(now) {
      if (fx.signal.aborted) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try {
        if (!paused && phase !== 'idle' && phase !== 'pick') { const spd = (cfg.debug && cfg.debug.fast) || 1; acc += dt * ts * spd; let n = 0; while (acc >= STEP && n < 12 * spd) { step(STEP); acc -= STEP; n++; } if (n >= 12 * spd) acc = 0; }
        else if (phase === 'pick' || phase === 'idle') { /* Standbild */ }
        draw();
      } catch (e) { console.error('Kartenkrieg', e); }
    }
    requestAnimationFrame(frame);

    // ---------- Runden ----------
    function startRound() {
      round++; roundT = 0; stormT = 0; time = 0;
      const mid = MOOD_IDS[Math.floor(rand() * MOOD_IDS.length)]; mood = MOODS[mid]; moodId = mid; moodSeed = 1 + Math.floor(rand() * 9999); bgKey = '';
      genGround(); bullets = []; mines = []; parts = []; bolts = []; later = []; feed = []; hazards = []; turrets = []; winner = null;
      const order = P.slice().sort(() => rand() - 0.5);
      tanks = order.map((p, k) => mkTank(p, order.length === 1 ? W / 2 : 120 + (W - 240) * k / (order.length - 1)));
      for (const t of tanks) if (t.s.turret) { const ux = clamp(t.x + (t.x < W / 2 ? 75 : -75), 30, W - 30); turrets.push({ x: ux, y: gAt(ux), o: t, hp: 45 * t.s.turret, cd: 2, ang: t.x < W / 2 ? 40 : 140, k: t.s.turret }); }
      phase = 'count'; cd = 3; ts = 1; banner = { txt: `Runde ${round}`, l: 0 }; tAct = null; sling = null;
      return new Promise((r) => { roundDone = r; });
    }
    let pickKey = null;
    function pickFor(p, roundWon) {
      return new Promise((resolve) => {
        const hand = drawHand(rand, 5);
        if (p.cpu) {   // Computer: lieber seltene Karten, sonst Zufall
          const best = hand.slice().sort((a, b) => (b.rar === 'e' ? 2 : b.rar === 'r' ? 1 : 0) - (a.rar === 'e' ? 2 : a.rar === 'r' ? 1 : 0) + (rand() - 0.5) * 1.6)[0];
          resolve(best); return;
        }
        let sel = 2;
        const cards = hand.map((c, k) => cardEl(c, k, () => choose(k)));
        const box = h('div.trgpick', null,
          h('div.trgpickhead', null, h('span.gdot', { style: { background: p.color } }), h('b', { text: `${p.name}: wähle eine Karte` }),
            h('small', { text: `${roundWon ? 'Runde gewonnen' : 'Runde verloren'} · ${p.cards.length} Karten im Deck` })),
          h('div.trgcards', null, ...cards),
          h('small.trgpickhint', { text: 'Tippen zum Nehmen · Tastatur: 1–5 oder ←/→ und Enter' }));
        layer.replaceChildren(box);
        const mark = () => cards.forEach((c, k) => c.classList.toggle('sel', k === sel));
        mark();
        function choose(k) { pickKey = null; box.classList.add('out'); cards[k].classList.add('took'); setTimeout(() => { layer.replaceChildren(); resolve(hand[k]); }, 380); }
        pickKey = (e) => {
          if (/^Digit[1-5]$/.test(e.code)) choose(+e.code.slice(5) - 1);
          else if (/ArrowLeft|KeyA|KeyJ/.test(e.code)) { sel = (sel + 4) % 5; mark(); }
          else if (/ArrowRight|KeyD|KeyL/.test(e.code)) { sel = (sel + 1) % 5; mark(); }
          else if (/Enter|Space/.test(e.code)) { e.preventDefault(); choose(sel); }
        };
      });
    }
    function cardEl(c, k, onClick) {
      const cat = CATS[c.cat];
      return h('button.trgcard.r' + c.rar, { style: { '--c': cat.col, '--d': `${k * 70}ms` }, on: { click: onClick } },
        h('span.trgcardtop', null, h('i', { text: cat.name }), h('em', { text: RARE[c.rar].name })),
        h('b.trgcardname', { text: c.name }),
        h('span.trgcardd', { text: c.d }),
        h('span.trgcardstats', null, ...c.up.map((s) => h('span.up', { text: s })), ...c.down.map((s) => h('span.down', { text: s }))),
        h('span.trgcardk', { text: String(k + 1) }));
    }
    function summary(picks) {
      return new Promise((resolve) => {
        const box = h('div.trgsum', null, h('b', { text: 'Neue Karten' }),
          h('div.trgsumrows', null, ...picks.map(([p, c]) => h('div.trgsumrow', null, h('span.gdot', { style: { background: p.color } }), h('span', { text: p.name }), h('em', { style: { '--c': CATS[c.cat].col }, text: c.name })))));
        layer.replaceChildren(box);
        setTimeout(() => { layer.replaceChildren(); resolve(); }, 1700);
      });
    }
    async function cardPhase(w) {
      phase = 'pick';
      const picks = [], who = P.filter((p) => !(cfg.pick === 'lose' && w && w.p === p));
      // Online-Gäste wählen gleichzeitig auf ihrem eigenen Gerät
      const far = who.filter((p) => p.net && !p.cpu).map((p) => netPickFor(p, w && w.p === p).then((c) => { p.cards.push(c.id); picks.push([p, c]); }));
      for (const p of who) {
        if (fx.signal.aborted) return;
        if (p.net && !p.cpu) continue;
        const c = await pickFor(p, w && w.p === p);
        p.cards.push(c.id); picks.push([p, c]);
      }
      if (far.length) {
        const wait = () => { if (!netHands.size) return; layer.replaceChildren(h('div.trgsum', null, h('b', { text: 'Warte auf Online-Spieler …' }),
          h('div.trgsumrows', null, ...P.filter((p) => netHands.has(p.net)).map((p) => h('div.trgsumrow', null, h('span.gdot', { style: { background: p.color } }), h('span', { text: `${p.name} wählt eine Karte` })))))); };
        wait(); const tw = setInterval(wait, 400);
        await Promise.all(far); clearInterval(tw); layer.replaceChildren();
      }
      if (fx.signal.aborted) return;
      picks.sort((a, b) => a[0].i - b[0].i);
      if (picks.length) await summary(picks);
    }
    // ---------- Online (js/net.js): Gäste sehen das Feld als Video und schicken Eingaben ----------
    function netPickFor(p, roundWon) {
      return new Promise((resolve) => {
        const hand = drawHand(rand, 5), id = p.net;
        netHands.set(id, { ids: hand.map((c) => c.id), won: roundWon ? 1 : 0 });
        let tm = 0;
        const fin = (k) => { if (!netPick.has(id)) return; clearTimeout(tm); netPick.delete(id); netHands.delete(id); resolve(hand[clamp(k | 0, 0, hand.length - 1)]); };
        netPick.set(id, fin);
        tm = setTimeout(() => fin(Math.floor(rand() * hand.length)), 45000);   // niemand wählt: Zufallskarte
      });
    }
    function netAct(id, a) {
      if (!a || typeof a !== 'object') return;
      if (a.t === 'in') {
        const num = (v) => (Number.isFinite(+v) ? +v : 0);
        netIn.set(id, { dir: clamp(num(a.d), -1, 1), jump: !!a.j, fire: !!a.f, rot: clamp(num(a.r), -1, 1), ang: a.a != null && Number.isFinite(+a.a) ? +a.a : null,
          pt: Array.isArray(a.p) && a.p.length === 2 ? [clamp(num(a.p[0]), 0, 1), clamp(num(a.p[1]), 0, 1)] : null });
      } else if (a.t === 'pick') { const f = netPick.get(id); if (f) f(a.k); }
    }
    function netLeave(id) {   // Gast weg: Panzer fährt als Computer weiter
      const p = P.find((q) => q.net === id); netIn.delete(id);
      if (p) { p.cpu = 2; feed.push({ txt: `${p.name} ist weg, Computer übernimmt`, l: 4 }); }
      const f = netPick.get(id); if (f) f(0);
    }
    function netState(id) {
      const me = P.find((p) => p.net === id), hand = netHands.get(id);
      const tk = (p) => tanks.find((t) => t.p === p);
      return { kind: 'rogue', ph: phase, r: round, tg: target, pause: paused ? 1 : 0, cd: phase === 'count' ? Math.ceil(cd) : 0,
        ban: banner && banner.l > 0 && /^(count|play|end)$/.test(phase) ? banner.txt : '', bc: banner && banner.c || '',
        pl: P.map((p) => { const t = tk(p); return [p.name, p.color, p.wins, t ? Math.max(0, Math.round(t.hp / t.max * 100)) : 0, !t || t.dead ? 1 : 0, p.cards.length]; }),
        me: me ? me.i : -1, cards: me ? me.cards : [], hand: hand ? hand.ids : null, won: hand ? hand.won : 0,
        wait: phase === 'pick' ? P.filter((p) => netHands.has(p.net) && p !== me).map((p) => p.name) : [],
        feed: feed.slice(-3).map((f) => f.txt), res: netRes };
    }
    if (net) {
      let stream = null;
      try { netCv = document.createElement('canvas'); netCv.width = 1280; netCv.height = Math.round(1280 * H / W / 2) * 2; netCx = netCv.getContext('2d'); stream = netCv.captureStream ? netCv.captureStream(30) : null; } catch (e) { netCv = null; netCx = null; stream = null; }
      net.attach({ stream, state: () => netState(''), stateFor: netState, act: netAct, leave: netLeave });
    }
    function pause() {
      if (paused || phase === 'pick' || phase === 'over') return;
      paused = true; keys.clear();
      const box = h('div.trgmenu', null, h('b', { text: 'Pause' }),
        h('div.trgdeck', null, ...P.map((p) => h('div.trgdeckrow', null, h('span.gdot', { style: { background: p.color } }), h('b', { text: `${p.name} · ${p.wins} Siege` }),
          h('span.trgdeckcards', null, ...(p.cards.length ? p.cards.map((id) => h('em', { style: { '--c': CATS[CARD[id].cat].col }, text: CARD[id].name })) : [h('small', { text: 'nur Standardkanone' })]))))),
        h('div.gresbtns', null,
          h('button.btn', { text: 'Spiel beenden', on: { click: () => { paused = false; layer.replaceChildren(); quit = true; if (roundDone) { const f = roundDone; roundDone = null; f(null); } } } }),
          h('button.btn.primary', { text: 'Weiter', on: { click: () => { paused = false; layer.replaceChildren(); last = performance.now(); } } })));
      layer.replaceChildren(box);
    }
    let quit = false;
    async function results() {
      phase = 'over';
      const rows = P.slice().sort((a, b) => b.wins - a.wins || b.kills - a.kills || b.dmg - a.dmg);
      const top = rows[0], tie = rows[1] && rows[1].wins === top.wins;
      netRes = { t: round === 0 ? 'Spiel beendet' : tie ? 'Unentschieden!' : `${top.name} gewinnt den Kartenkrieg!`, rows: rows.map((p) => [p.name, p.color, p.wins, p.kills, Math.round(p.dmg), p.cards]) };
      if (round > 0) {
        const hum = P.filter((p) => !p.cpu && !p.net && p.id);
        try {
          if (hum.length === 2 && P.length === 2) recordDuel('tanks', hum[0], hum[1], { w: tie ? null : top === hum[0] ? 0 : 1 });
          else hum.forEach((p) => recordCpu('tanks', p, { w: tie && top.wins === p.wins ? null : top === p ? 0 : 1 }));
        } catch (e) { /* Statistik egal */ }
      }
      return new Promise((resolve) => {
        const box = h('div.trgres', null,
          h('span.trgrestrophy', null, icon('trophy')),
          h('b.trgrestitle', { text: round === 0 ? 'Spiel beendet' : tie ? 'Unentschieden!' : `${top.name} gewinnt den Kartenkrieg!` }),
          h('small', { text: `${round} ${round === 1 ? 'Runde' : 'Runden'} gespielt` }),
          h('div.trgrestable', null, ...rows.map((p, k) => h('div.trgresrow', null,
            h('span.trgresplace', { text: String(k + 1) }), h('span.gdot', { style: { background: p.color } }),
            h('span.trgresname', null, h('b', { text: p.name }), h('small', { text: `${p.wins} Siege · ${p.kills} Abschüsse · ${Math.round(p.dmg)} Schaden` }),
              h('span.trgdeckcards', null, ...p.cards.map((id) => h('em', { style: { '--c': CATS[CARD[id].cat].col }, text: CARD[id].name }))))))),
          h('div.gresbtns', null, h('button.btn', { text: 'Fertig', on: { click: () => resolve(false) } }), h('button.btn.primary', { text: 'Nochmal', on: { click: () => resolve(true) } })));
        layer.replaceChildren(box);
      });
    }
    function cleanup() { ro.disconnect(); document.removeEventListener('keydown', onKD); document.removeEventListener('keyup', onKU); if (net) try { net.detach(); } catch (e) { /* egal */ } netCx = null; }
    fx.signal.addEventListener('abort', () => { cleanup(); done(null); }, { once: true });

    (async () => {
      for (;;) {
        quit = false; round = 0; P.forEach((p) => { p.cards = (cfg.startCards && cfg.startCards[p.i]) || []; p.wins = 0; p.kills = 0; p.deaths = 0; p.dmg = 0; });
        for (;;) {
          const w = await startRound();
          if (fx.signal.aborted) return;
          if (quit) break;
          if (target && P.some((p) => p.wins >= target)) break;
          await cardPhase(w);
          if (fx.signal.aborted) return;
        }
        const again = await results();
        layer.replaceChildren(); netRes = null;
        if (!again) { cleanup(); done(true); return; }
        rand = rng((Date.now() ^ 0x5bd1e995) >>> 0);
      }
    })();

    // Test-Zugang
    if (cfg.debug) Object.defineProperties(cfg.debug, { tanks: { get: () => tanks }, P: { get: () => P }, phase: { get: () => phase }, bullets: { get: () => bullets }, hazards: { get: () => hazards }, turrets: { get: () => turrets }, round: { get: () => round }, boom: { value: boom }, hurt: { value: hurt }, step: { value: step } });
  });
}
