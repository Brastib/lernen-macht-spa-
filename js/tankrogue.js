// Kartenkrieg: Echtzeit-Roguelike im Papierpanzer-Look. Alle fahren, springen und schießen gleichzeitig.
// Start nur mit der Standardkanone, nach jeder Runde eine Karte aus 5 (Pool in rogcards.js). Runden-Ziel einstellbar, auch endlos.
// Eigene Engine (die Papierpanzer-Arena in tanks.js ist rundenbasiert). Gelände = Höhenlinie, Explosionen graben Krater.
import { h, icon } from './ui.js';
import { isDark, inkOf, rng, FONT } from './sketch.js';
import { paintTank } from './tanks.js';
import { MOODS, mix, rgba, makeSky, drawMountains } from './tankfx.js';
import { CATS, RARE, CARD, statsFor, drawHand } from './rogcards.js';
import { recordDuel, recordCpu } from './profiles.js';

// Arena-Größe: am Handy kleiner, damit die Panzer größer erscheinen (wird beim Start gesetzt)
let W = 1600, H = 900, NC = W / 4 + 1, FLOOR = H - 36, HOR = H * 0.52;
const CW = 4, G = 1500, BG = 1100, STEP = 1 / 120;
function arena(small) { W = small ? 1150 : 1600; H = small ? 650 : 900; NC = W / CW + 1; FLOOR = H - 36; HOR = H * 0.52; }
const MOOD_IDS = ['meadow', 'twin', 'canyon', 'islands', 'dunes', 'volcano', 'glacier', 'mesa', 'city', 'steps', 'moon', 'peaks'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const D2R = Math.PI / 180;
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
    let nh = 0; P.forEach((p) => { if (!p.cpu) p.slot = nh++; });

    // ---------- DOM ----------
    const cv = h('canvas.trgcv'), layer = h('div.trglayer');
    const pauseBtn = h('button.trgpause', { 'aria-label': 'Pause', on: { click: () => pause() } }, icon('pause'));
    const wrap = h('div.trg', null, cv, pauseBtn, layer);
    fx.stage.replaceChildren(wrap);
    const x = cv.getContext('2d');
    let cw = 1, ch = 1, dpr = 1, sc = 1, ox = 0, oy = 0;
    const size = () => { const r = wrap.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); cw = Math.max(1, r.width); ch = Math.max(1, r.height); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); bgKey = ''; tDirty = true; };
    const ro = new ResizeObserver(size); ro.observe(wrap);

    // ---------- Zustand ----------
    const ground = new Float32Array(NC);
    let tanks = [], bullets = [], mines = [], parts = [], bolts = [], later = [], scorch = [];
    let phase = 'idle', cd = 0, endT = 0, ts = 1, shake = 0, time = 0, roundT = 0, stormT = 0, round = 0, winner = null, paused = false, banner = null, feed = [];
    let mood = MOODS.meadow, moodSeed = 1, roundDone = null;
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
      return { p, s, x: x0, y: gAt(x0) - 260, vx: 0, vy: 0, onG: false, hp: s.hp, max: s.hp, ang: x0 < W / 2 ? 40 : 140, ammo: s.mag, gap: 0, rel: 0, idle: 0,
        jl: s.jumps - 1, fuel: s.jet, shUp: s.shield > 0, shT: 0, poisT: 0, poisD: 0, poisSrc: null, slowT: 0, phT: 0, rev: s.revive, mineT: 0, shots: 0,
        dead: false, hurt: 0, kick: 0, roll: 0, quiet: 0, jHeld: false, ai: { t: 0, dir: 0, aim: 45, err: 0, jump: 0 } };
    }
    const R = (t) => 30 * t.s.size, cyOf = (t) => t.y - 16 * t.s.size;
    const alive = () => tanks.filter((t) => !t.dead);
    function tiltOf(t) { const d = 16 * t.s.size; return t.onG ? Math.atan2(gAt(t.x + d) - gAt(t.x - d), 2 * d) * 0.9 : 0; }
    function rageK(t) { return t.s.rage ? Math.min(1, t.s.rage * (1 - t.hp / t.max) * 1.25) : 0; }

    function fire(t) {
      if (t.gap > 0 || t.rel > 0 || t.ammo <= 0) return;
      const s = t.s, rk = rageK(t), a = t.ang * D2R, sz = s.size;
      const bx = t.x + Math.cos(a) * 38 * sz, by = t.y - 18 * sz - Math.sin(a) * 38 * sz;
      t.shots++;
      const tele = s.tele > 0 && t.shots % Math.max(2, 4 - s.tele) === 0;
      for (let k = 0; k < s.pellets; k++) {
        const aa = a + (s.pellets > 1 ? (k / (s.pellets - 1) - 0.5) * s.spread * 2 : 0) + (rand() - 0.5) * 0.02;
        const v = s.bspeed * (s.accel ? 0.45 : 1) * (s.pellets > 1 ? 0.92 + rand() * 0.16 : 1);
        bullets.push({ x: bx, y: by, vx: Math.cos(aa) * v, vy: -Math.sin(aa) * v, o: t, dmg: s.dmg * (1 + rk), r: s.brad, ex: s.exR, bnc: s.bounce, hom: s.homing, drl: s.drill ? 1.3 * s.drill : 0, acc: s.accel, grav: s.grav, life: 5, age: 0, tr: [], tele: tele && k === 0, col: t.p.color });
      }
      t.ammo--; t.idle = 0; t.gap = s.shotGap / (1 + rk * 0.6);
      if (t.ammo <= 0) t.rel = s.reload;
      t.kick = 1;
      for (let k = 0; k < 6; k++) parts.push({ k: 'fire', x: bx, y: by, vx: Math.cos(a) * 120 + (rand() - 0.5) * 80, vy: -Math.sin(a) * 120 + (rand() - 0.5) * 80, l: 0.18, m: 0.18, s: 5 + rand() * 6 * Math.sqrt(s.brad / 5) });
      parts.push({ k: 'smoke', x: bx, y: by, vx: Math.cos(a) * 40, vy: -30, l: 0.6, m: 0.6, s: 8 });
      shake = Math.max(shake, 1.5);
    }

    // ---------- Schaden ----------
    function hurt(t, dmg, src, info = {}) {
      if (t.dead || dmg <= 0) return;
      if (t.phT > 0) return;
      if (t.shUp) { t.shUp = false; t.shT = 6 / t.s.shield; parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.45, m: 0.45, s: R(t) * 1.6, c: '#7fe8ff' }); for (let k = 0; k < 14; k++) { const a = rand() * 6.28; parts.push({ k: 'spark', x: t.x + Math.cos(a) * R(t) * 1.4, y: cyOf(t) + Math.sin(a) * R(t) * 1.4, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, l: 0.35, m: 0.35, c: '#9ff0ff' }); } return; }
      t.hp -= dmg; t.hurt = 1; t.quiet = 0;
      parts.push({ k: 'txt', x: t.x + (rand() - 0.5) * 20, y: cyOf(t) - 40, vx: 0, vy: -70, l: 0.9, m: 0.9, txt: String(Math.max(1, Math.round(dmg))), c: info.chain ? '#bfe3ff' : '#ffd166' });
      if (src && src !== t) {
        src.p.dmg += dmg;
        if (src.s.life && !src.dead) { src.hp = Math.min(src.max, src.hp + dmg * src.s.life); parts.push({ k: 'txt', x: src.x, y: cyOf(src) - 44, vx: 0, vy: -60, l: 0.7, m: 0.7, txt: '+' + Math.round(dmg * src.s.life), c: '#7dff9a' }); }
        if (info.fx) {
          if (src.s.poison) { t.poisT = 3; t.poisD = 14 * src.s.poison / 3; t.poisSrc = src; }
          if (src.s.freeze) t.slowT = Math.min(4, 2 * src.s.freeze);
          if (src.s.chain && !info.chain) {
            const o = tanks.filter((q) => !q.dead && q !== t && q !== src).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
            if (o && Math.hypot(o.x - t.x, o.y - t.y) < 700) { bolts.push({ a: [t.x, cyOf(t)], b: [o.x, cyOf(o)], l: 0.3, c: src.p.color }); hurt(o, dmg * 0.6 * src.s.chain, src, { fx: true, chain: true }); boomFx(o.x, cyOf(o), 26, true); }
          }
        }
      }
      if (t.s.phase) t.phT = 0.8 + 0.4 * t.s.phase;
      if (t.hp <= 0) kill(t, src);
    }
    function kill(t, src) {
      if (t.dead) return;
      if (t.rev > 0) {
        t.rev--; t.hp = t.max * 0.5; t.phT = 1.6; t.vy = -500; t.onG = false;
        feed.push({ txt: `${t.p.name} steht wieder auf!`, c: t.p.color, l: 3 });
        boom(t.x, cyOf(t), t, 30, 130, { kind: 'phoenix', fire: true });
        return;
      }
      t.dead = true; t.hp = 0; t.p.deaths++;
      if (src && src !== t) src.p.kills++;
      feed.push({ txt: src && src !== t ? `${src.p.name} → ${t.p.name}` : `${t.p.name} ist explodiert`, c: src ? src.p.color : t.p.color, l: 3.5 });
      // Panzer fliegt in die Luft: große Explosion + Nachknaller
      boom(t.x, cyOf(t), null, 0, 90, { kind: 'death' });
      for (let k = 1; k <= 3; k++) later.push({ t: 0.12 * k + rand() * 0.1, f: () => boomFx(t.x + (rand() - 0.5) * 70, cyOf(t) - rand() * 50, 30 + rand() * 25) });
      t.vy = -420; t.vx = (rand() - 0.5) * 300; t.onG = false;
      if (t.s.deathBlast) { const rr = 160 + 50 * (t.s.deathBlast - 1); later.push({ t: 0.25, f: () => boom(t.x, cyOf(t), t, 55 * t.s.deathBlast, rr, { kind: 'core' }) }); }
    }

    // ---------- Explosionen ----------
    function boomFx(px, py, r, small) {
      const n = Math.min(60, 10 + r / 3);
      parts.push({ k: 'flash', x: px, y: py, l: 0.16, m: 0.16, s: r * 2.6 });
      parts.push({ k: 'ring', x: px, y: py, l: 0.4, m: 0.4, s: r * 1.9, c: '#ffe2a8' });
      for (let k = 0; k < n; k++) { const a = rand() * 6.28, sp = rand() * r * 5; parts.push({ k: 'fire', x: px + Math.cos(a) * r * 0.3, y: py + Math.sin(a) * r * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, l: 0.35 + rand() * 0.4, m: 0.75, s: r * (0.25 + rand() * 0.35) }); }
      for (let k = 0; k < n * 0.5; k++) { const a = rand() * 6.28, sp = rand() * r * 2; parts.push({ k: 'smoke', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, l: 0.9 + rand() * 1.1, m: 2, s: r * (0.3 + rand() * 0.4) }); }
      for (let k = 0; k < n * 0.8; k++) { const a = rand() * 6.28, sp = 200 + rand() * r * 9; parts.push({ k: 'spark', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 0.25 + rand() * 0.45, m: 0.7, c: rand() < 0.5 ? '#fff3c4' : '#ffb347' }); }
      if (!small) for (let k = 0; k < n * 0.4; k++) { const a = Math.PI + rand() * Math.PI, sp = 150 + rand() * r * 6; parts.push({ k: 'chunk', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1.4, m: 1.4, s: 2 + rand() * 4, rot: rand() * 6, c: mix(mood.mtn[2], '#5a3a28', 0.5) }); }
      shake = Math.max(shake, Math.min(22, r / 5));
    }
    function boom(px, py, o, dmg, r, opt = {}) {
      if (opt.kind !== 'death' || r > 0) carve(px, py, r * 0.85);
      if (scorch.length > 70) scorch.shift();
      scorch.push([px, py, r * 1.15]);
      boomFx(px, py, r);
      if (r > 90) for (let k = 0; k < 4; k++) later.push({ t: 0.08 + rand() * 0.3, f: () => boomFx(px + (rand() - 0.5) * r * 1.2, py + (rand() - 0.7) * r * 0.8, r * (0.3 + rand() * 0.25), true) });
      if (dmg > 0 || opt.kind === 'death') for (const t of tanks) {
        if (t.dead) continue;
        const d = Math.hypot(t.x - px, cyOf(t) - py), rr = r + R(t);
        if (d > rr) continue;
        const k = opt.direct === t ? 1 : Math.max(0.25, 1 - Math.max(0, d - R(t) * 0.5) / rr);
        const self = t === o;
        if (dmg > 0) hurt(t, dmg * k * (self ? 0.35 : 1), o, { fx: !!o && !self && opt.kind !== 'core' && opt.kind !== 'mine' });
        const kn = (o ? o.s.knock : 1) * (opt.kind === 'death' ? 0.6 : 1), imp = (160 + Math.max(dmg, 20) * 7) * kn * k, ang = Math.atan2(cyOf(t) - py - 10, t.x - px);
        t.vx += Math.cos(ang) * imp; t.vy += Math.min(-120 * k * kn, Math.sin(ang) * imp - 140 * k * kn); t.onG = false;
      }
      if (o && o.s.after && !opt.after && !opt.mini) for (let k = 1; k <= o.s.after; k++) later.push({ t: 0.4 * k, f: () => boom(px, py - 6, o, dmg * 0.6, r * 0.85, { after: true, kind: opt.kind }) });
      if (o && o.s.split && !opt.mini && !opt.after && opt.kind === 'shot') for (let k = 0; k < o.s.split; k++) {
        const a = Math.PI * (0.15 + 0.7 * ((k + 0.5) / o.s.split)) + (rand() - 0.5) * 0.3, v = 380 + rand() * 260;
        bullets.push({ x: px, y: py - 8, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, o, dmg: dmg * 0.35, r: 3.5, ex: r * 0.55, bnc: 0, hom: 0, drl: 0, acc: 0, grav: 1, life: 3, age: 0.2, tr: [], mini: true, col: o.p.color });
      }
    }

    // ---------- Geschosse ----------
    function stepBullets(dt) {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.life -= dt; b.age += dt;
        if (b.acc) { const v = Math.hypot(b.vx, b.vy), cap = b.o.s.bspeed * 1.9; if (v < cap) { const f = 1 + 1.8 * b.acc * dt; b.vx *= f; b.vy *= f; } if (rand() < 0.5) parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: -10, l: 0.5, m: 0.5, s: 5 }); }
        b.vy += BG * b.grav * dt;
        if (b.hom) {
          let best = null, bd = 1e9;
          for (const t of tanks) if (!t.dead && t !== b.o) { const d = Math.hypot(t.x - b.x, cyOf(t) - b.y); if (d < bd) { bd = d; best = t; } }
          if (best && b.age > 0.12) { const want = Math.atan2(cyOf(best) - b.y, best.x - b.x), cur = Math.atan2(b.vy, b.vx), v = Math.hypot(b.vx, b.vy); let d = want - cur; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; const na = cur + clamp(d, -3 * b.hom * dt, 3 * b.hom * dt); b.vx = Math.cos(na) * v; b.vy = Math.sin(na) * v; }
        }
        for (const t of tanks) if (!t.dead && t !== b.o && t.s.magnet) { const dx = b.x - t.x, dy = b.y - cyOf(t), d = Math.hypot(dx, dy), RR = 170 + 40 * t.s.magnet; if (d < RR && d > 1) { const f = 3200 * t.s.magnet * (1 - d / RR) * dt; b.vx += dx / d * f; b.vy += dy / d * f; } }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if ((b.tr.length === 0 || Math.hypot(b.tr[b.tr.length - 1][0] - b.x, b.tr[b.tr.length - 1][1] - b.y) > 7)) { b.tr.push([b.x, b.y]); if (b.tr.length > 12) b.tr.shift(); }
        let hit = null;
        for (const t of tanks) if (!t.dead && (t !== b.o || b.age > 0.5)) { if (Math.hypot(t.x - b.x, cyOf(t) - b.y) < R(t) + b.r) { hit = t; break; } }
        if (hit) { explode(b, hit); bullets.splice(i, 1); continue; }
        if (b.x < 0 || b.x > W) {
          if (b.bnc > 0) { b.bnc--; b.vx = -b.vx * 0.85; b.x = clamp(b.x, 1, W - 1); }
          else { explode(b); bullets.splice(i, 1); continue; }
        }
        const gy = gAt(b.x);
        if (b.y >= gy) {
          if (b.drl > 0) { b.drl -= dt; if (Math.round(b.age * 120) % 3 === 0) carve(b.x, b.y, Math.max(9, b.r * 2.4)); if (rand() < 0.4) parts.push({ k: 'chunk', x: b.x, y: gy, vx: (rand() - 0.5) * 200, vy: -150 - rand() * 150, l: 0.8, m: 0.8, s: 2 + rand() * 2, rot: 0, c: mix(mood.mtn[2], '#5a3a28', 0.5) }); }
          else if (b.bnc > 0) {
            b.bnc--; const sl = (gAt(b.x + 4) - gAt(b.x - 4)) / 8, nl = Math.hypot(sl, 1), nx = sl / nl, ny = -1 / nl, dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 0.82; b.vy = (b.vy - 2 * dot * ny) * 0.82; b.y = gy - 1;
            for (let k = 0; k < 5; k++) parts.push({ k: 'spark', x: b.x, y: b.y, vx: (rand() - 0.5) * 300, vy: -rand() * 300, l: 0.25, m: 0.25, c: '#fff3c4' });
          } else { explode(b); bullets.splice(i, 1); continue; }
        }
        if (b.life <= 0 || b.y > H + 60) { if (b.y < H) explode(b); bullets.splice(i, 1); }
      }
    }
    function explode(b, direct) {
      boom(b.x, b.y, b.o, b.dmg, b.ex, { direct, kind: 'shot', mini: b.mini });
      if (b.tele && !b.o.dead) {
        const t = b.o; parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.4, m: 0.4, s: 60, c: t.p.color });
        t.x = clamp(b.x, 30, W - 30); t.y = Math.min(b.y - 30, gAt(t.x)); t.vx = 0; t.vy = -200; t.onG = false;
        parts.push({ k: 'ring', x: t.x, y: cyOf(t), l: 0.5, m: 0.5, s: 80, c: t.p.color });
      }
    }

    // ---------- Eingaben ----------
    const keys = new Set();
    const pads = [0, 1].map(() => ({ mv: null, am: null, mx: 0, my: 0, ax: 0, ay: 0 }));
    let mouse = null;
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
        if (g < 1 || s.homing) ang = Math.atan2(dy, dx) / D2R + (s.homing && g >= 1 ? (dx > 0 ? 25 : -25) : 0);
        else {
          const ax = Math.abs(dx), disc = v ** 4 - g * (g * ax * ax + 2 * dy * v * v);
          let th = disc < 0 ? 45 * D2R : Math.atan2(v * v - Math.sqrt(disc), g * ax);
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
      const foes = tanks.filter((q) => !q.dead && q !== t);
      if (!foes.length) return inp;
      const tg = foes.reduce((a, b) => (Math.abs(b.x - t.x) < Math.abs(a.x - t.x) ? b : a));
      ai.t -= dt;
      if (ai.t <= 0) {
        ai.t = 0.25 + rand() * 0.35;
        const dx = tg.x - t.x, d = Math.abs(dx), want = 300 + (ai.want = ai.want || rand() * 260);
        ai.dir = d > want + 90 ? Math.sign(dx) : d < want - 130 ? -Math.sign(dx) : rand() < 0.45 ? 0 : rand() < 0.5 ? -1 : 1;
        if ((t.x < 80 && ai.dir < 0) || (t.x > W - 80 && ai.dir > 0)) ai.dir = -ai.dir;
        ai.err = (rand() - 0.5) * [0, 18, 9, 3.5][lv];
        ai.jump = rand() < 0.04 * lv ? 0.2 : 0;
        // ausweichen: Kugel fliegt auf mich zu
        for (const b of bullets) if (b.o !== t && Math.hypot(b.x - t.x, b.y - t.y) < 260 && (b.vx * (t.x - b.x) > 0) && rand() < 0.22 * lv) { ai.jump = 0.25; break; }
      }
      inp.dir = ai.dir;
      if (ai.dir && gAt(t.x + ai.dir * 34) < t.y - 12) ai.jump = 0.3;
      if (ai.jump > 0) { ai.jump -= dt; inp.jump = true; }
      if (t.s.jet && t.y > cyOf(tg) + 160 && rand() < 0.02 * lv) ai.jump = 0.5;
      inp.aimTo = solveAim(t, tg) + ai.err;
      let d = inp.aimTo - t.ang; while (d > 180) d -= 360; while (d < -180) d += 360;
      inp.fire = Math.abs(d) < 8 && roundT > 0.6 + (3 - lv) * 0.25;
      return inp;
    }

    // ---------- Simulation ----------
    function stepTank(t, dt) {
      const s = t.s;
      t.hurt = Math.max(0, t.hurt - dt * 3); t.kick = Math.max(0, t.kick - dt * 6); t.phT = Math.max(0, t.phT - dt); t.slowT = Math.max(0, t.slowT - dt);
      if (t.dead) { t.vy += G * dt; t.x = clamp(t.x + t.vx * dt, 20, W - 20); t.y += t.vy * dt; const gy = gAt(t.x); if (t.y >= gy) { t.y = gy; t.vy = 0; t.vx *= 0.8; } if (rand() < 0.15) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 20, y: t.y - 20, vx: 0, vy: -40, l: 1.4, m: 1.4, s: 10 }); return; }
      const inp = phase === 'play' || phase === 'end' ? (t.p.cpu ? botInput(t, dt) : inputOf(t)) : { dir: 0, jump: false, fire: false, rot: 0, aimTo: null };
      // Zielen
      if (inp.aimTo != null) { let d = inp.aimTo - t.ang; while (d > 180) d -= 360; while (d < -180) d += 360; t.ang += clamp(d, -420 * dt, 420 * dt); }
      t.ang += inp.rot * 150 * dt; t.ang = ((t.ang % 360) + 360) % 360;
      // Feuer + Nachladen
      t.gap -= dt; t.idle += dt;
      if (t.rel > 0) { t.rel -= dt; if (t.rel <= 0) t.ammo = s.mag; }
      else if (t.ammo < s.mag && t.idle > s.reload * 1.1) t.ammo = s.mag;
      if (inp.fire && phase === 'play') fire(t);
      // Fahren
      const sp = s.speed * (t.slowT > 0 ? 0.5 : 1), want = inp.dir * sp;
      t.vx += (want - t.vx) * Math.min(1, dt * (t.onG ? 10 : 2.5));
      if (inp.dir) t.roll += inp.dir * dt * 8;
      let nx = clamp(t.x + t.vx * dt, 34 * s.size, W - 34 * s.size);
      if (gAt(nx) < t.y - 16 * Math.max(0.8, s.size)) { nx = t.x; t.vx = 0; }
      t.x = nx;
      // Springen / Düse
      const jp = inp.jump && !t.jHeld; t.jHeld = inp.jump;
      if (jp) {
        if (t.onG) { t.vy = -s.jumpV; t.onG = false; t.jl = s.jumps - 1; for (let k = 0; k < 6; k++) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 30, y: t.y, vx: (rand() - 0.5) * 80, vy: -20, l: 0.5, m: 0.5, s: 7 }); }
        else if (t.jl > 0) { t.jl--; t.vy = -s.jumpV * 0.92; parts.push({ k: 'ring', x: t.x, y: t.y, l: 0.3, m: 0.3, s: 30, c: '#ffffff' }); }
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
        t.vy += G * dt; t.y += t.vy * dt;
        if (t.y < 20) { t.y = 20; t.vy = Math.max(0, t.vy); }
        const gy = gAt(t.x);
        if (t.y >= gy && t.vy >= 0) { if (t.vy > 700) { boomFx(t.x, t.y, 14, true); shake = Math.max(shake, 4); } t.y = gy; t.vy = 0; t.onG = true; t.jl = s.jumps - 1; }
      }
      // Status
      t.quiet += dt;
      if (s.regen && t.quiet > 2 && t.hp < t.max) { t.hp = Math.min(t.max, t.hp + s.regen * dt); if (rand() < 0.08) parts.push({ k: 'txt', x: t.x, y: cyOf(t) - 30, vx: 0, vy: -40, l: 0.5, m: 0.5, txt: '+', c: '#7dff9a' }); }
      if (s.shield && !t.shUp) { t.shT -= dt; if (t.shT <= 0) t.shUp = true; }
      if (t.poisT > 0) { t.poisT -= dt; t.hp -= t.poisD * dt; t.quiet = 0; if (rand() < 0.2) parts.push({ k: 'smoke', x: t.x + (rand() - 0.5) * 30, y: cyOf(t), vx: 0, vy: -50, l: 0.6, m: 0.6, s: 5, c: '#6fdc5a' }); if (t.hp <= 0) kill(t, t.poisSrc); }
      if (s.mines && t.onG && Math.abs(t.vx) > 40) {
        t.mineT += dt;
        if (t.mineT > 2.2 / s.mines) { t.mineT = 0; const mine = mines.filter((m) => m.o === t); if (mine.length >= 3 * s.mines) mines.splice(mines.indexOf(mine[0]), 1); mines.push({ x: t.x - Math.sign(t.vx) * 30, o: t, arm: 0.8 }); }
      }
      if (stormT > 0 && rand() < 0.002) hurt(t, 4, null);
    }
    function step(dt) {
      time += dt; if (phase === 'play') roundT += dt;
      if (phase === 'count') { cd -= dt; if (cd <= 0) { phase = 'play'; banner = { txt: 'LOS!', l: 0.8 }; } }
      for (const t of tanks) stepTank(t, dt);
      // Panzer schieben sich auseinander
      for (let i = 0; i < tanks.length; i++) for (let j = i + 1; j < tanks.length; j++) {
        const a = tanks[i], b = tanks[j]; if (a.dead || b.dead) continue;
        const dx = b.x - a.x, need = (R(a) + R(b)) * 0.85;
        if (Math.abs(dx) < need && Math.abs(a.y - b.y) < 30) { const p = (need - Math.abs(dx)) / 2 * (dx < 0 ? -1 : 1); a.x = clamp(a.x - p, 20, W - 20); b.x = clamp(b.x + p, 20, W - 20); }
      }
      stepBullets(dt);
      for (let i = mines.length - 1; i >= 0; i--) {
        const m = mines[i]; m.arm -= dt; m.y = gAt(m.x);
        if (m.arm > 0) continue;
        if (tanks.some((t) => !t.dead && t !== m.o && Math.hypot(t.x - m.x, t.y - m.y) < 34 + R(t) * 0.5)) { mines.splice(i, 1); boom(m.x, m.y - 4, m.o, 36, 75, { kind: 'mine' }); }
      }
      for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; l.t -= dt; if (l.t <= 0) { later.splice(i, 1); l.f(); } }
      // Tintensturm: nach 60 s fallen Bomben vom Himmel
      if (phase === 'play' && roundT > 60) {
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
      if (parts.length > 1400) parts.splice(0, parts.length - 1400);
      for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].l -= dt; if (bolts[i].l <= 0) bolts.splice(i, 1); }
      for (let i = feed.length - 1; i >= 0; i--) { feed[i].l -= dt; if (feed[i].l <= 0) feed.splice(i, 1); }
      if (banner) { banner.l -= dt / Math.max(0.35, ts); if (banner.l <= 0) banner = null; }
      shake = Math.max(0, shake - dt * 30);
    }

    // ---------- Zeichnen ----------
    const dirtTop = () => mix(mood.mtn[1], '#9a6a44', 0.55), dirtBot = () => mix(mood.mtn[2], '#120c14', 0.55);
    function drawTerrain() {
      const q = Math.min(1.6, sc * dpr);
      if (!tCan || tCan.width !== Math.round(W * q)) { tCan = document.createElement('canvas'); tCan.width = Math.round(W * q); tCan.height = Math.round(H * q); tDirty = true; }
      if (!tDirty) return;
      tDirty = false;
      const t = tCan.getContext('2d'); t.setTransform(q, 0, 0, q, 0, 0); t.clearRect(0, 0, W, H);
      const path = () => { t.beginPath(); t.moveTo(0, H); for (let i = 0; i < NC; i++) t.lineTo(i * CW, ground[i]); t.lineTo(W, H); t.closePath(); };
      path();
      const g = t.createLinearGradient(0, 250, 0, H); g.addColorStop(0, dirtTop()); g.addColorStop(1, dirtBot()); t.fillStyle = g; t.fill();
      t.save(); path(); t.clip();
      // Erdschichten
      t.beginPath(); for (let i = 0; i < NC; i++) i ? t.lineTo(i * CW, ground[i] + 9) : t.moveTo(0, ground[0] + 9); t.strokeStyle = rgba(mix(mood.rim, dirtTop(), 0.55), 0.55); t.lineWidth = 16; t.stroke();
      for (const [d, a] of [[48, 0.07], [110, 0.06], [190, 0.05], [290, 0.045]]) { t.beginPath(); for (let i = 0; i < NC; i += 2) { const y = ground[i] * 0.7 + (H * 0.68) * 0.3 + d + Math.sin(i * 0.04 + d) * 8; i ? t.lineTo(i * CW, y) : t.moveTo(0, y); } t.strokeStyle = `rgba(0,0,0,${a * 2})`; t.lineWidth = 2; t.stroke(); }
      // Schraffur (Papier-Look)
      t.strokeStyle = 'rgba(0,0,0,.12)'; t.lineWidth = 1.2; t.beginPath(); for (let d = -H; d < W; d += 14) { t.moveTo(d, H); t.lineTo(d + H * 0.6, 0); } t.stroke();
      // Brandflecken
      for (const [sx, sy, r] of scorch) { const rg = t.createRadialGradient(sx, sy, 0, sx, sy, r); rg.addColorStop(0, 'rgba(10,6,4,.55)'); rg.addColorStop(0.6, 'rgba(20,10,6,.25)'); rg.addColorStop(1, 'rgba(20,10,6,0)'); t.fillStyle = rg; t.fillRect(sx - r, sy - r, r * 2, r * 2); }
      t.restore();
      // Leuchtkante
      t.beginPath(); for (let i = 0; i < NC; i++) i ? t.lineTo(i * CW, ground[i]) : t.moveTo(0, ground[0]);
      t.strokeStyle = 'rgba(0,0,0,.6)'; t.lineWidth = 5; t.stroke();
      t.shadowColor = mood.rim; t.shadowBlur = 14; t.strokeStyle = mood.rim; t.lineWidth = 2.6; t.stroke(); t.shadowBlur = 0;
    }
    function drawBg() {
      const q = Math.min(1.4, sc * dpr), key = `${moodSeed}|${q}`;
      if (key !== bgKey) {
        bgKey = key; bgCan = makeSky(mood, W, H, HOR, q, moodSeed);
        const b = bgCan.getContext('2d'); b.setTransform(q, 0, 0, q, 0, 0); drawMountains(b, mood, 0, W, H, HOR, moodSeed % 1000);
      }
      x.drawImage(bgCan, 0, 0, W, H);
    }
    function drawTank(t) {
      const s = t.s, sz = s.size * 1.08;
      x.save(); x.translate(t.x, t.y);
      if (t.phT > 0 && !t.dead) x.globalAlpha = 0.45 + 0.35 * Math.sin(time * 40);
      if (t.hurt > 0) x.translate(Math.sin(t.hurt * 40) * 3 * t.hurt, 0);
      x.scale(sz, sz);
      x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(0, 4, 30, 5, 0, 0, Math.PI * 2); x.fill();
      const tl = tiltOf(t); x.rotate(tl);
      paintTank(x, { color: t.dead ? '#6b6b6b' : t.p.color, body: t.p.body || 'classic', pat: t.dead ? 'hatch' : t.p.pat, ang: t.ang + tl / D2R, roll: t.roll, kick: t.kick, wind: 0, tm: time, dead: t.dead }, dark, ink);
      if (t.slowT > 0 && !t.dead) { x.fillStyle = 'rgba(160,220,255,.35)'; x.beginPath(); x.ellipse(0, -10, 32, 18, 0, 0, Math.PI * 2); x.fill(); }
      if (t.hurt > 0.5 && !t.dead) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,240,220,${(t.hurt - 0.5) * 0.9})`; x.beginPath(); x.ellipse(0, -10, 30, 16, 0, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }
      x.restore();
      if (t.dead) return;
      const cy = cyOf(t), r = R(t);
      if (t.shUp) { x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(t.x, cy, r * 0.8, t.x, cy, r * 1.5); g.addColorStop(0, 'rgba(120,230,255,0)'); g.addColorStop(0.8, 'rgba(120,230,255,.28)'); g.addColorStop(1, 'rgba(120,230,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(t.x, cy, r * 1.5, 0, Math.PI * 2); x.fill(); x.strokeStyle = 'rgba(160,240,255,.7)'; x.lineWidth = 1.5; x.beginPath(); x.arc(t.x, cy, r * 1.4, 0, Math.PI * 2); x.stroke(); x.restore(); }
      if (t.s.magnet) { x.strokeStyle = rgba(t.p.color, 0.18); x.setLineDash([4, 8]); x.lineWidth = 2; x.beginPath(); x.arc(t.x, cy, 170 + 40 * t.s.magnet, time * 0.5, time * 0.5 + Math.PI * 2); x.stroke(); x.setLineDash([]); }
      // Lebensbalken + Name + Munition
      const bw = 64, by = t.y - 70 * s.size - 8;
      x.fillStyle = 'rgba(10,12,20,.7)'; x.beginPath(); x.roundRect(t.x - bw / 2 - 2, by - 2, bw + 4, 10, 4); x.fill();
      const f = clamp(t.hp / t.max, 0, 1); x.fillStyle = f > 0.5 ? '#46d17a' : f > 0.25 ? '#f2b632' : '#ff5a4e'; x.beginPath(); x.roundRect(t.x - bw / 2, by, bw * f, 6, 3); x.fill();
      x.font = `700 15px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'bottom'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.65)'; x.strokeText(t.p.name, t.x, by - 3); x.fillStyle = '#fff'; x.fillText(t.p.name, t.x, by - 3);
      const n = s.mag, pw = Math.min(8, 60 / n);
      for (let k = 0; k < n; k++) { x.fillStyle = t.rel > 0 ? 'rgba(255,255,255,.2)' : k < t.ammo ? '#ffe08a' : 'rgba(255,255,255,.2)'; x.fillRect(t.x - n * pw / 2 + k * pw + 1, by + 9, pw - 2, 4); }
      if (t.rel > 0) { x.fillStyle = '#ffe08a'; x.fillRect(t.x - n * pw / 2, by + 9, n * pw * (1 - t.rel / s.reload), 4); }
      if (s.jet && t.fuel < s.jet) { x.fillStyle = '#7fd0ff'; x.fillRect(t.x - 20, by + 15, 40 * t.fuel / s.jet, 3); }
    }
    function drawBullets() {
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (const b of bullets) {
        if (b.storm) continue;
        const c = mix(b.col, '#ffffff', 0.35);
        if (b.tr.length > 1) { for (let k = 1; k < b.tr.length; k++) { x.strokeStyle = rgba(c, k / b.tr.length * 0.55); x.lineWidth = b.r * 1.6 * (k / b.tr.length); x.beginPath(); x.moveTo(b.tr[k - 1][0], b.tr[k - 1][1]); x.lineTo(b.tr[k][0], b.tr[k][1]); x.stroke(); } }
        const g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3.2); g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.beginPath(); x.arc(b.x, b.y, b.r * 3.2, 0, Math.PI * 2); x.fill();
      }
      x.restore();
      for (const b of bullets) {
        x.fillStyle = b.storm ? '#1d1d24' : '#fffdf4'; x.strokeStyle = b.storm ? '#ff5a4e' : ink; x.lineWidth = 1.5;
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
        else if (p.k === 'txt') { x.globalAlpha = Math.min(1, f * 2); x.font = `800 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(p.txt, p.x, p.y); x.fillStyle = p.c; x.fillText(p.txt, p.x, p.y); }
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
      if (!touch || !nh || phase === 'pick') return;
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
      if (touch && nh && ch - H * sc > 200) oy = Math.max(8, (ch - H * sc) / 2 - 90);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = mix(mood.sky[0], '#000000', 0.3); x.fillRect(0, 0, cw, ch);
      const sh = shake > 0.3 ? [(Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake] : [0, 0];
      x.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + sh[0] * sc), dpr * (oy + sh[1] * sc));
      x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      drawBg();
      drawTerrain(); x.drawImage(tCan, 0, 0, W, H);
      for (const m of mines) { const blink = m.arm <= 0 && Math.sin(time * 10) > 0; x.fillStyle = '#2b2b33'; x.strokeStyle = m.o.p.color; x.lineWidth = 2; x.beginPath(); x.ellipse(m.x, m.y - 3, 10, 5, 0, Math.PI, 0); x.fill(); x.stroke(); x.fillStyle = blink ? '#ff4a3a' : '#6b2a24'; x.beginPath(); x.arc(m.x, m.y - 8, 2.5, 0, Math.PI * 2); x.fill(); }
      for (const t of tanks) if (t.dead) drawTank(t);
      for (const t of tanks) if (!t.dead) drawTank(t);
      drawParts(false);
      x.save(); x.globalCompositeOperation = 'lighter'; drawParts(true); x.restore();
      drawBullets(); drawBolts();
      if (stormT > 0) { x.fillStyle = `rgba(40,10,30,${Math.min(0.25, stormT * 0.02)})`; x.fillRect(0, 0, W, H); }
      x.restore();
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawHud(); drawPads();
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
      const mid = MOOD_IDS[Math.floor(rand() * MOOD_IDS.length)]; mood = MOODS[mid]; moodSeed = 1 + Math.floor(rand() * 9999); bgKey = '';
      genGround(); bullets = []; mines = []; parts = []; bolts = []; later = []; feed = []; winner = null;
      const order = P.slice().sort(() => rand() - 0.5);
      tanks = order.map((p, k) => mkTank(p, order.length === 1 ? W / 2 : 120 + (W - 240) * k / (order.length - 1)));
      phase = 'count'; cd = 3; ts = 1; banner = { txt: `Runde ${round}`, l: 0 };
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
      const picks = [];
      for (const p of P) {
        if (fx.signal.aborted) return;
        if (cfg.pick === 'lose' && w && w.p === p) continue;
        const c = await pickFor(p, w && w.p === p);
        p.cards.push(c.id); picks.push([p, c]);
      }
      if (picks.length) await summary(picks);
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
      if (round > 0) {
        const hum = P.filter((p) => !p.cpu);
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
    function cleanup() { ro.disconnect(); document.removeEventListener('keydown', onKD); document.removeEventListener('keyup', onKU); }
    fx.signal.addEventListener('abort', () => { cleanup(); done(null); }, { once: true });

    (async () => {
      for (;;) {
        quit = false; round = 0; P.forEach((p) => { p.cards = []; p.wins = 0; p.kills = 0; p.deaths = 0; p.dmg = 0; });
        for (;;) {
          const w = await startRound();
          if (fx.signal.aborted) return;
          if (quit) break;
          if (target && P.some((p) => p.wins >= target)) break;
          await cardPhase(w);
          if (fx.signal.aborted) return;
        }
        const again = await results();
        layer.replaceChildren();
        if (!again) { cleanup(); done(true); return; }
        rand = rng((Date.now() ^ 0x5bd1e995) >>> 0);
      }
    })();

    // Test-Zugang
    if (cfg.debug) Object.assign(cfg.debug, { get tanks() { return tanks; }, get P() { return P; }, get phase() { return phase; }, get bullets() { return bullets; }, get parts() { return parts; }, boom, hurt, step, get round() { return round; }, ground });
  });
}
