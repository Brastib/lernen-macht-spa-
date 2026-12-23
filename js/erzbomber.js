// Erzbomber – Voxel-Bergbau mit Bomben (Spiele > Allein spielen).
// Bomben auf eine Voxel-Insel werfen, Erze unter der Erde freisprengen, im Rucksack sammeln,
// verkaufen, im Shop Upgrades und neue Minen kaufen, Aufträge erfüllen.
// Eigener kleiner WebGL2-Renderer (Chunks mit gebackenem Licht + Umgebungsverdeckung, Instanzen für Teilchen).
// Spielstand pro Profil in localStorage (gErzSave_<Profil-ID>, Gäste gErzSave_gast; alter gemeinsamer Stand gErzSave
// geht an das erste Profil, das öffnet). Verdientes Geld insgesamt als Rekord (gErzBest = bester aller Spieler).
import { geraet, setGeraet, rateGeraet } from './geraet.js';
import { openJoel } from './joel.js';
import { h } from './ui.js';
import { store } from './sketch.js';
import { bombMeshes, bombTint, bombTip, bombFlame, bombIcon } from './erzbomben.js';
import { surf, buildRoads, spawnCars, addBus, RD } from './erzstrassen.js';
import { createBetrieb } from './erzbetrieb.js';
import { createBahn, STATIONEN } from './erzbahn.js';
import { createBahnkarte } from './erzbahnkarte.js';
import { grasProg, grasBau } from './erzgras.js';
import { createSturz, STURZ0 } from './erzsturz.js';
import { createAlltag } from './erzalltag.js';
import { createBasis } from './erzbasis.js';
import { createTiere } from './erztiere.js';
import { createBaustelle } from './erzbaustelle.js';
import { createLed } from './erzled.js';
import { gebirge } from './erzberge.js';
import { createLife, AMT_WHO } from './erzstadt.js';
import { createKampagne, KAMP0, KAPITEL, KBLOCKS, KTEX, KB } from './erzkampagne.js';
import { PREST0, pReq, pGain, PUPS, PUPK, LOOKS_P, WEG, BLEIBT } from './erzprestige.js';
import { ZIELE, MGRP } from './erzziele.js';
import { createDev, DEV } from './erzdev.js';
import { createWinter, GLSL_WINTER } from './erzwinter.js';
import { createRaeumen } from './erzraeumen.js';
import { createSpieler } from './erzspieler.js';
import { createFahndung } from './erzfahndung.js';
import { createKlang } from './erzklang.js';
import { createGeschenk } from './erzgeschenk.js';
import { createMusik } from './erzmusik.js';
import { createKlatsch } from './erzklatsch.js';
import { createDemo } from './erzdemo.js';
import { createVerhalten } from './erzverhalten.js';
import { clockP, dayState, GLSL_DAY, GLSL_WIN, VS_SKY, FS_SKY, VS_GLOW, FS_GLOW, GSTRIDE, lightMap } from './erztag.js';
import { pixIcon, hasIcon, oreURL, iconURL, blockURL, mineURL, faceSvg } from './erzicons.js';

// ---------------- Welt ----------------
// Kartengröße hängt von der Mine ab (W×D), Höhe ist fest. W/D/NCX/NCZ werden beim Laden einer Mine gesetzt.
let W = 48, D = 48, NCX = 3, NCZ = 3;
const H = 64, CS = 16, NCY = H / CS;
const idx = (x, y, z) => x + z * W + y * W * D;
const rgb = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

const BL = [];
function bl(id, n, hex, hp, o = {}) { BL[id] = { id, n, c: rgb(hex), hp, glow: o.glow || 0, top: o.top ? rgb(o.top) : null, ore: null }; }
const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, DEEP = 4, BED = 5, SAND = 6, SSTONE = 7, SNOW = 8, ICE = 9, BASALT = 10, MAGMA = 11, CRYROCK = 12, WOOD = 13, LEAF = 14, CACTUS = 15, CRYSTAL = 16, PINE = 17, ASH = 18, CHEST = 29, MOSS = 34, STEM = 35, CAP = 36, REGO = 37, METEOR = 38, OBSID = 39, VOIDR = 40;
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
bl(MOSS, 'Leuchtmoos', '#3a2f45', 1.6, { top: '#7d5fe0' });
bl(STEM, 'Pilzstiel', '#e8dfcc', 1.2);
bl(CAP, 'Pilzhut', '#ff4fa3', 0.8, { glow: 0.35 });
bl(REGO, 'Mondstaub', '#5d5a66', 2, { top: '#8b8896' });
bl(METEOR, 'Meteorgestein', '#2e2630', 6, { glow: 0.15 });
bl(OBSID, 'Obsidian', '#3b2a4c', 7, { top: '#55406e' });
bl(VOIDR, 'Leerenfels', '#2c2340', 8, { glow: 0.08 });
for (const [id, n, c, hp, glow] of KBLOCKS) bl(id, n, c, hp, { glow });   // Bauwerke der Kampagne (ab 41)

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
  { k: 'mond', n: 'Mondstein', id: 30, c: '#bfe6ff', v: 1500, hp: 20, g: 0.7 },
  { k: 'meteor', n: 'Meteoreisen', id: 31, c: '#ff9a4a', v: 3200, hp: 23, g: 0.75 },
  { k: 'drache', n: 'Drachenglas', id: 32, c: '#ff3dc8', v: 7000, hp: 26, g: 0.85 },
  { k: 'aether', n: 'Ätherium', id: 33, c: '#f4f0ff', v: 15000, hp: 29, g: 1 },
];
const OREK = {};
for (const o of ORES) { bl(o.id, o.n, o.c, o.hp, { glow: o.g }); BL[o.id].ore = o; OREK[o.k] = o; }

const MINES = [
  { n: 'Grünhügel', size: 64, shape: 'hills', d: 'Sanfte Wiesen. Viel Kohle und Kupfer.', cost: 0, hp: 1, sky: ['#7cc4f5', '#e4f4ff'], fog: '#d6ecfa', tint: [1, 1, 1], surf: GRASS, sub: DIRT, subD: 3, stone: STONE, amp: 5, cave: 0.74, deco: 'tree', chests: 4,
    ores: [['kohle', 70, 0.35, 1], ['kupfer', 42, 0.2, 0.85], ['eisen', 22, 0.06, 0.6], ['silber', 8, 0.02, 0.35]] },
  { n: 'Sonnenwüste', size: 64, shape: 'dunes', d: 'Sandstein und Dünen. Silber und etwas Gold.', cost: 2000, hp: 1.8, sky: ['#f6a562', '#fff0d2'], fog: '#f7dfbd', tint: [1.04, 0.99, 0.92], surf: SAND, sub: SAND, subD: 5, stone: SSTONE, amp: 7, cave: 0.75, deco: 'cactus', chests: 5,
    ores: [['kupfer', 55, 0.3, 1], ['eisen', 40, 0.15, 0.9], ['silber', 22, 0.05, 0.6], ['gold', 10, 0.02, 0.35]] },
  { n: 'Frostgipfel', size: 64, shape: 'peaks', d: 'Schnee und Eis. Gold und erste Rubine.', cost: 9000, hp: 3.2, sky: ['#8fb2f0', '#f0f5ff'], fog: '#e2eafb', tint: [0.95, 0.99, 1.06], surf: SNOW, sub: DIRT, subD: 3, stone: STONE, amp: 9, cave: 0.73, deco: 'pine', chests: 5, ice: true,
    ores: [['eisen', 50, 0.3, 1], ['silber', 38, 0.15, 0.9], ['gold', 22, 0.05, 0.6], ['rubin', 9, 0.02, 0.35]] },
  { n: 'Glutkrater', size: 80, shape: 'crater', d: 'Asche, Basalt, Magma. Rubine und Smaragde.', cost: 40000, hp: 5.5, sky: ['#2b1420', '#a24a33'], fog: '#5c2a2a', tint: [1.08, 0.92, 0.86], surf: ASH, sub: BASALT, subD: 3, stone: BASALT, amp: 6, cave: 0.72, deco: 'spike', chests: 6, magma: true,
    ores: [['silber', 45, 0.3, 1], ['gold', 36, 0.15, 0.9], ['rubin', 24, 0.05, 0.6], ['smaragd', 10, 0.02, 0.35]] },
  { n: 'Kristalltiefe', size: 80, shape: 'spires', d: 'Leuchtende Kristalle. Diamanten und Sternenerz.', cost: 160000, hp: 9, sky: ['#120c2e', '#4d3590'], fog: '#2e2360', tint: [0.94, 0.92, 1.1], surf: CRYROCK, sub: CRYROCK, subD: 2, stone: CRYROCK, amp: 8, cave: 0.71, deco: 'crystal', chests: 7,
    ores: [['gold', 45, 0.3, 1], ['smaragd', 34, 0.15, 0.9], ['diamant', 20, 0.05, 0.6], ['stern', 8, 0.02, 0.3]] },
  { n: 'Pilzgrotte', size: 80, shape: 'terraces', d: 'Leuchtmoos und Riesenpilze. Sternenerz und Mondstein.', cost: 600000, hp: 13, sky: ['#0d1a2a', '#2f6b7a'], fog: '#1f4652', tint: [0.92, 1.02, 1.08], surf: MOSS, sub: MOSS, subD: 2, stone: CRYROCK, amp: 7, cave: 0.7, deco: 'mush', chests: 7,
    ores: [['diamant', 45, 0.3, 1], ['stern', 32, 0.15, 0.9], ['mond', 18, 0.05, 0.6], ['meteor', 4, 0.02, 0.25]] },
  { n: 'Meteoritenfeld', size: 96, shape: 'craters', d: 'Krater aus dem All. Meteoreisen und Mondstein.', cost: 2200000, hp: 19, sky: ['#05060c', '#1d2340'], fog: '#151a30', tint: [0.96, 0.96, 1.04], surf: REGO, sub: REGO, subD: 3, stone: METEOR, amp: 4, cave: 0.72, deco: 'meteor', chests: 8,
    ores: [['stern', 45, 0.3, 1], ['mond', 32, 0.15, 0.9], ['meteor', 18, 0.05, 0.6], ['drache', 4, 0.02, 0.25]] },
  { n: 'Drachenschlund', size: 96, shape: 'canyon', d: 'Obsidian, Lava und die Leere. Drachenglas und Ätherium.', cost: 8000000, hp: 27, sky: ['#14040c', '#5a0f2c'], fog: '#3a0a1e', tint: [1.12, 0.98, 1.08], surf: OBSID, sub: OBSID, subD: 3, stone: VOIDR, amp: 10, cave: 0.7, deco: 'obsid', chests: 9, magma: true, deep: OBSID,
    ores: [['mond', 45, 0.3, 1], ['meteor', 32, 0.15, 0.9], ['drache', 18, 0.05, 0.6], ['aether', 5, 0.02, 0.25]] },
];

// ---------------- Shop-Daten ----------------
// Kostenkurve ab 2.90: c(l) = c0 · e^(a·l + b·l²), festgelegt über drei Ankerpunkte (Stufe 0, Mitte, letzte Stufe).
// So sind die ersten Stufen bezahlbar, die Hälfte etwa ab der Sonnenwüste und die letzten Stufen erst in den tiefen Minen.
function curve(c0, cMid, cEnd, max) {
  const m = Math.floor(max / 2), e = max - 1, y1 = Math.log(cMid / c0), y2 = Math.log(cEnd / c0);
  const b = (y2 / e - y1 / m) / (e - m), a = y1 / m - b * m;
  return (l) => c0 * Math.exp(a * l + b * l * l);
}
const nice = (v) => { if (v < 100) return Math.round(v); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const UPS = [
  { k: 'dmg', ic: 'blast', c: '#ff5a3c', n: 'Sprengkraft', d: 'Mehr Schaden – nötig für hartes Gestein in tiefen Minen.', max: 10, bomb: true, cost: curve(15, 150000, 2e9, 10), val: (l) => 5 * Math.pow(1.22, l), fmt: (v) => v.toFixed(1).replace('.', ',') },
  { k: 'rad', ic: 'ring', c: '#ffb02e', n: 'Explosionsradius', d: 'Größere Krater, mehr Erze pro Bombe.', max: 10, bomb: true, cost: curve(60, 1500, 2e6, 10), val: (l) => 2.6 + l * 0.36, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
  { k: 'bag', ic: 'bag', c: '#4f8cff', n: 'Rucksack', d: 'Mehr Platz für Erze. Ist er voll, gehen neue Erze verloren.', max: 10, cost: curve(40, 1000, 3e6, 10), val: (l) => Math.round(40 * Math.pow(1.6, l)), fmt: (v) => v + ' Erze' },
  { k: 'price', ic: 'tag', c: '#ffc93d', n: 'Händler', d: 'Jedes Erz bringt mehr Geld.', max: 10, cost: curve(200, 2500, 3e6, 10), val: (l) => 1 + l * 0.1, fmt: (v) => '+' + Math.round((v - 1) * 100) + ' %' },
  { k: 'luck', ic: 'clover', c: '#2ee68a', n: 'Glückspilz', d: 'Chance, dass ein Erz doppelt zählt.', max: 8, cost: curve(250, 3000, 2e6, 8), val: (l) => l * 0.06, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'chain', ic: 'chain', c: '#a66bff', n: 'Kettenreaktion', d: 'Chance auf zwei kleine Nachexplosionen.', max: 8, cost: curve(400, 5000, 3e6, 8), val: (l) => l * 0.08, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'soft', mine: 1, ic: 'pick', c: '#e6c98a', n: 'Sandbrecher', d: 'Mehr Schaden gegen weiches Material (Erde, Sand, Schnee, Asche).', max: 6, base: 1500, g: 1.7, val: (l) => 1 + l * 0.3, fmt: (v) => '×' + v.toFixed(1).replace('.', ',') },
  { k: 'deep', mine: 2, ic: 'layers', c: '#7fd0ff', n: 'Tiefenzünder', d: 'Bomben zünden tiefer im Boden – du kommst schneller nach unten.', max: 4, base: 6000, g: 1.8, val: (l) => l * 0.6, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
  { k: 'crit', mine: 3, ic: 'target', c: '#ff7a4a', n: 'Volltreffer', d: 'Chance auf eine Explosion mit doppeltem Schaden.', max: 6, base: 25000, g: 1.75, val: (l) => l * 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'orebrk', mine: 4, ic: 'gem', c: '#86f3ff', n: 'Erzbrecher', d: 'Erze und Truhen nehmen mehr Schaden – harte Erze fallen schneller.', max: 6, base: 100000, g: 1.75, val: (l) => 1 + l * 0.2, fmt: (v) => '×' + v.toFixed(1).replace('.', ',') },
  { k: 'eff', mine: 5, ic: 'reload', c: '#b48cff', n: 'Schnelllader', d: 'Alle Bomben laden schneller nach.', max: 6, base: 400000, g: 1.75, val: (l) => l * 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'echo', mine: 6, ic: 'wave', c: '#2ee6a8', n: 'Nachbeben', d: 'Chance auf eine zweite, schwächere Explosion an derselben Stelle.', max: 5, base: 1500000, g: 1.8, val: (l) => l * 0.08, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'midas', mine: 7, ic: 'coin', c: '#ffd23a', n: 'Midas-Hand', d: 'Alle Erze sind mehr wert – beim Verkaufen und bei Kunden.', max: 8, base: 5000000, g: 1.7, val: (l) => 1 + l * 0.06, fmt: (v) => '+' + Math.round((v - 1) * 100) + ' %' },
  { k: 'auto', ic: 'bot', c: '#2ee6c0', n: 'Auto-Verkauf', d: 'Kann verkaufen, sobald der Rucksack voll ist. Ein-/Ausschalter neben „Verkaufen“.', max: 1, base: 2500, g: 1, val: (l) => l, fmt: (v) => (v ? 'an' : 'aus') },
];
const UPK = Object.fromEntries(UPS.map((u) => [u.k, u]));
// 3.0 (Spieler-Feedback): ab der 5. Stufe kosten alle Upgrades nur noch die Hälfte (Bomben und Werkstatt)
const LATE = (l) => (l >= 4 ? 0.5 : 1);
const upCost = (u, l) => nice((u.cost ? u.cost(l) : u.base * Math.pow(u.g, l)) * LATE(l));
const upOpen = (u, unl) => !u.mine || unl.includes(u.mine);   // Zonen-Upgrade erst in seiner Mine kaufbar
// Power-ups gibt es seit 6.19 nicht mehr. Die alten Preise braucht nur noch die einmalige Auszahlung vorhandener Bestände.
const PWALT = { regen: 250, radar: 170, rush: 420, find: 150, moles: 480 };
// Arsenal: Bombentypen zum Freischalten (Münzen + Mine erreicht) und Aufwerten (Stufe 1–5)
const BOMBS = [
  // mag = Ladungen, rel = Sekunden je Ladung (nur die ausgerüstete Bombe lädt nach), sp = eigenes Spezial-Upgrade
  { k: 'std', n: 'Standardbombe', rolle: 'Allrounder', d: 'Zuverlässige Grundbombe: zündet sofort und lädt am schnellsten nach. Ohne Spezialeffekt, dafür immer brauchbar.', unlock: 0, mine: 0, r: 1.35, rg: 0.7, kraft: 1.4, dm: 1, mag: 3, rel: 1.8, col: '#ff5a3c',
    sp: { n: 'Zündverstärker', d: 'Chance, dass eine Ladung beim Werfen nicht verbraucht wird.', ic: 'clover', max: 5, val: (l) => l * 0.06, fmt: (v) => Math.round(v * 100) + ' %' } },
  { k: 'scatter', n: 'Streubombe', rolle: 'Viele Ziele auf der Fläche', d: 'Teilt sich kurz über dem Boden in viele kleine Bomben. Jede ist schwächer, zusammen treffen sie viele Ziele auf einer großen Fläche.', unlock: 250, mine: 1, r: 1, rg: 0.72, kraft: 5, dm: 1, mag: 1, rel: 2.4, col: '#a66bff',
    sp: { n: 'Teilbomben', d: 'Mehr Teilbomben. Je mehr es sind, desto schwächer wird jede einzelne.', ic: 'chain', max: 5, val: (l) => 5 + l, fmt: (v) => v + ' Stück' } },
  { k: 'drill', n: 'Joel’s Po Piekser', rolle: 'Tiefe Erze', d: 'Bohrt sich durch viele Schichten, jagt danach Erzadern und explodiert am Ende. Ist das Gestein zu hart für den Bohrkopf, bleibt er stecken und explodiert dort. Mehr Sprengkraft bringt ihn weiter.', unlock: 5000, mine: 3, r: 2.2, rg: 1, kraft: 20, dm: 1.5, mag: 2, rel: 4, col: '#ff8a3c',
    sp: { n: 'Bohrtiefe', d: 'Tieferer Schacht, bevor die Erzjagd beginnt.', ic: 'depth', max: 5, val: (l) => 18 + l * 2, fmt: (v) => v + ' Blöcke' } },
  { k: 'napalm', n: 'Feuerbombe', rolle: 'Dauerschaden nach unten', d: 'Hinterlässt eine brennende Fläche, die mehrere Sekunden Schaden macht und sich nach unten frisst. Mehrere Feuer an derselben Stelle brennen nicht stärker, nur länger.', unlock: 1200, mine: 2, r: 1.7, rg: 1.2, kraft: 16, dm: 0.6, mag: 1, rel: 4, col: '#ff7a1a',
    sp: { n: 'Brenndauer', d: 'Das Feuer brennt länger und kommt tiefer.', ic: 'flame', max: 5, val: (l) => 4 + l, fmt: (v) => v + ' s' } },
  { k: 'mega', n: 'Große Bombe', rolle: 'Harter Fels, ein großer Krater', d: 'Zündet erst nach einer kurzen Lunte. Dann ein riesiger Krater mit enormem Schaden in der Mitte, der zum Rand hin stark abnimmt.', unlock: 18000, mine: 4, r: 2.1, rg: 1.35, kraft: 28, dm: 2.2, mag: 1, rel: 5, col: '#ffd23a',
    sp: { n: 'Felsbrecher', d: 'Mehr Schaden gegen hartes Gestein.', ic: 'pick', max: 5, val: (l) => 1.3 + l * 0.2, fmt: (v) => '×' + v.toFixed(1).replace('.', ',') } },
  // ab 2.93: Spezialbomben ohne normale Explosion – eigene Mechanik (R.fx) und eigene Upgrade-Bäume (ups). dm = Grundkraft gegen hartes Gestein.
  { k: 'quake', n: 'Seismische Bombe', rolle: 'Fläche und Vorarbeit', d: 'Eine Bodenwelle trägt flach eine große Fläche ab, wirft Bäume um und macht das Gestein darunter brüchig. Die nächste Bombe hat es dort leichter.', unlock: 30000, mine: 4, kraft: 36, dm: 1.5, mag: 1, rel: 5, col: '#e0a050', hagel: 3, mech: true,
    ups: [
      { k: 'range', s: 'Reichweite', n: 'Wellenreichweite', d: 'Wie weit die Welle läuft.', ic: 'wave', max: 6, val: (l) => 10 + l * 3, fmt: (v) => v.toFixed(1).replace('.', ',').replace(',0', '') + ' Blöcke' },
      { k: 'width', s: 'Breite', n: 'Wellenbreite', d: 'Wie viele Ebenen die Welle auf einmal abträgt.', ic: 'layers', max: 4, val: (l) => 2 + l, fmt: (v) => v + ' Ebenen' },
      { k: 'speed', s: 'Tempo', n: 'Ausbreitungsgeschwindigkeit', d: 'Wie schnell sich die Welle ausbreitet.', ic: 'up', max: 5, val: (l) => 6 + l * 2.5, fmt: (v) => v + ' Blöcke/s' },
      { k: 'cap', s: 'Kapazität', n: 'Abbaukapazität', d: 'Wie viele Blöcke eine Welle höchstens abbaut.', ic: 'stack', max: 6, val: (l) => 300 + l * 200, fmt: (v) => v + ' Blöcke' }] },
  { k: 'laser', n: 'Laserschneidbombe', rolle: 'Präzise durch harten Fels', d: 'Ein starker, schmaler Strahl in Blickrichtung der Kamera. Schneidet auch durch hartes Gestein, trifft aber nur, was genau auf der Linie liegt.', unlock: 250000, mine: 6, kraft: 75, dm: 2.4, mag: 1, rel: 4, col: '#ff3b5c', hagel: 3, mech: true,
    ups: [
      { k: 'cnt', s: 'Laser', n: 'Anzahl der Laser', d: 'Mehr Laserlinien pro Bombe (erst quer dazu, dann parallele Schnitte).', ic: 'target', max: 5, val: (l) => 3 + l, fmt: (v) => v + ' Laser' },
      { k: 'len', s: 'Länge', n: 'Schnittlänge', d: 'Wie weit jeder Laser in beide Richtungen schneidet.', ic: 'ring', max: 6, val: (l) => 22 + l * 3, fmt: (v) => v.toFixed(1).replace('.', ',').replace(',0', '') + ' Blöcke' },
      { k: 'extra', s: 'Extra', n: 'Zusätzliche Schnitte', d: 'Jeder Laser schneidet danach noch einmal zwei Ebenen tiefer.', ic: 'layers', max: 3, val: (l) => 1 + l, fmt: (v) => '+' + v + (v === 1 ? ' Schnitt' : ' Schnitte') },
      { k: 'speed', s: 'Tempo', n: 'Schnittgeschwindigkeit', d: 'Wie schnell die Laser schneiden.', ic: 'up', max: 5, val: (l) => 7 + l * 4, fmt: (v) => v + ' Blöcke/s' }] },
  { k: 'recy', n: 'Recyclingbombe', rolle: 'Sofort Münzen', d: 'Zerlegt Blöcke rund um den Einschlag, Erze zuerst. Zusätzlich zum Erz im Rucksack gibt es sofort Münzen: einen Anteil vom Wert des zerlegten Materials. Dafür wenig Kraft gegen hartes Gestein.', unlock: 90000, mine: 5, kraft: 55, dm: 0.9, mag: 1, rel: 5, col: '#2ee6c8', hagel: 2, mech: true,
    ups: [
      { k: 'cnt', s: 'Markiert', n: 'Markierte Blöcke', d: 'Wie viele Blöcke pro Bombe markiert werden.', ic: 'stack', max: 6, val: (l) => 190 + l * 65, fmt: (v) => v + ' Blöcke' },
      { k: 'speed', s: 'Tempo', n: 'Abbaugeschwindigkeit', d: 'Wie schnell die Nanopartikel zerlegen.', ic: 'reload', max: 5, val: (l) => 16 + l * 14, fmt: (v) => v + ' Blöcke/s' },
      { k: 'rad', s: 'Radius', n: 'Markierungsradius', d: 'Wie weit um den Einschlag markiert wird.', ic: 'ring', max: 5, val: (l) => 4 + l * 0.9, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
      { k: 'cap', s: 'Härte', n: 'Maximale Abbaukapazität', d: 'Wie hartes Gestein die Nanopartikel noch zerlegen können.', ic: 'pick', max: 6, val: (l) => 1 + l * 0.35, fmt: (v) => '×' + v.toFixed(2).replace('.', ',') },
      { k: 'share', s: 'Anteil', n: 'Recycling-Anteil', d: 'Wie viel vom Wert des zerlegten Materials sofort als Münzen ausgezahlt wird.', ic: 'coin', max: 5, val: (l) => 0.25 + l * 0.025, fmt: (v) => Math.round(v * 100) + ' %' }] },
  { k: 'gift', n: 'Geschenk: Santas Rache', rolle: 'Wichtel auf der Fläche, Finale in der Mitte', d: 'Das Paket wackelt, der Deckel fliegt weg und Wichtel springen heraus. Jeder rennt auf eigene Faust durch die Mine, manche jagen deinem Ziel nach. Sie knallen einer nach dem anderen, zum Schluss folgt am Paket eine große goldene Explosion.', unlock: 400000, mine: 6, kraft: 100, dm: 1.7, mag: 1, rel: 5, col: '#ff4a5c', hagel: 2, mech: true,
    ups: [
      { k: 'anz', s: 'Wichtel', n: 'Mehr Wichtel', d: 'Wie viele Wichtel aus dem Paket springen.', ic: 'chain', max: 4, val: (l) => 13 + l, fmt: (v) => v + ' Wichtel' },
      { k: 'rad', s: 'Radius', n: 'Explosionsradius', d: 'Wie groß die Explosion jedes Wichtels ist. Das Finale wächst mit.', ic: 'ring', max: 6, val: (l) => 3.9 + l * 0.3, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
      { k: 'fin', s: 'Finale', n: 'Großes Finale', d: 'Radius der goldenen Explosion am Ende, gemessen am Radius der Wichtel.', ic: 'blast', max: 5, val: (l) => 1.7 + l * 0.12, fmt: (v) => '×' + v.toFixed(2).replace('.', ',') }] },
  { k: 'bh', n: 'Black Hole', rolle: 'Alles in einem Umkreis', d: 'Saugt Blöcke in einem begrenzten Umkreis an, verschlingt alles, was nicht zu hart ist, und fällt am Ende mit einem Knall in sich zusammen. Sehr stark, braucht aber am längsten zum Nachladen. Goldener Skin: das White Hole, das alles wegstößt.', unlock: 1200000, mine: 7, kraft: 50, dm: 4, mag: 1, rel: 7, col: '#b26bff', hagel: 2, mech: true,
    ups: [
      { k: 'rad', s: 'Radius', n: 'Gravitationsradius', d: 'Wie weit das schwarze Loch Blöcke ansaugt.', ic: 'ring', max: 5, val: (l) => 7 + l * 0.9, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
      { k: 'pull', s: 'Sog', n: 'Anziehungskraft', d: 'Saugt schneller und reißt auch härteres Gestein heraus.', ic: 'blast', max: 6, val: (l) => 1.5 + l * 0.35, fmt: (v) => '×' + v.toFixed(2).replace('.', ',') },
      { k: 'dur', s: 'Dauer', n: 'Dauer des schwarzen Lochs', d: 'Wie lange das schwarze Loch bestehen bleibt.', ic: 'reload', max: 5, val: (l) => 3.5 + l * 0.8, fmt: (v) => v.toFixed(1).replace('.', ',') + ' s' },
      { k: 'max', s: 'Maximum', n: 'Maximal eingesogene Blöcke', d: 'Wie viele Blöcke ein schwarzes Loch höchstens verschlingt.', ic: 'stack', max: 6, val: (l) => 700 + l * 420, fmt: (v) => v + ' Blöcke' }] },
];
// Update-Ankündigungen (neuestes zuerst). Neues Update = neuer Eintrag oben; wird einmal pro Profil automatisch angekündigt.
const UPDATES = [
  { id: 'bomben-760', ver: '7.6', title: 'BOMBEN-BALANCE', sub: 'Jede Mine bringt neue, stärkere Bomben', hero: { bomb: 'bh', tag: 'Neu', d: 'Neue Bomben schaltest du jetzt Mine für Mine frei. Jede ist spürbar stärker als die alten – die Standardbombe reicht für den Anfang, aber nicht für die Tiefe.' },
    items: [
      { ic: 'pick', n: 'Guter Start', d: 'Die Standardbombe lädt schneller (1,8 s), macht größere Krater und ihre ersten Upgrades kosten nur ein paar Münzen.' },
      { ic: 'layers', n: 'Neue Bomben je Mine', d: 'Sonnenwüste: Streubombe · Frostgipfel: Feuerbombe · Glutkrater: Po Piekser · Kristalltiefe: Große und Seismische Bombe · Pilzgrotte: Recycling · Meteoritenfeld: Laser und Geschenk · Drachenschlund: Black Hole.' },
      { ic: 'blast', n: 'Schneller nachladen', d: 'Alle Spezialbomben laden deutlich kürzer nach, viele haben mehr Reichweite oder mehr Ladung.' },
      { ic: 'up', n: 'Faire Upgrades', d: 'Upgrade-Preise richten sich nach der Bombe und steigen viel sanfter. Sprengkraft bringt jetzt +15 % je Stufe.' }],
    foot: 'Deine gekauften Bomben und Upgrade-Stufen bleiben. Weil die Sprengkraft neu berechnet wird, wirkt eine hochgerüstete Standardbombe in tiefen Minen jetzt deutlich schwächer.' },
  { id: 'polizei-750', ver: '7.5', title: 'FAIRE POLIZEI, ECHTE TÖNE', sub: 'Schlauer, aber mit Augen statt Hellsehen', hero: { ic: 'find', tag: 'Neu', d: 'Die Polizei lässt dich in Ruhe, solange du nichts anstellst. Danach muss sie dich wirklich sehen. Hinter Häusern, in einer Gruppe oder beim langsamen Gehen fällst du weniger auf.' },
    items: [
      { ic: 'pick', n: 'Sie denken mit', d: 'Zwei laufen hinterher, die anderen schneiden dir den Weg ab. Verlieren sie dich, sucht jeder an einer anderen Stelle, auch hinter geparkten Autos.' },
      { ic: 'ok', n: 'Stehen bleiben hilft', d: 'Wer stehen bleibt, wird ohne Gewalt festgenommen. Streifenwagen rammen keine Fußgänger mehr, und vor dem Taser wird gewarnt.' },
      { ic: 'layers', n: 'Verstecken', d: 'Der Hubschrauber sieht nur, was in seinem Lichtkegel ist. Gehst du vor ihren Augen in ein Haus, bewachen sie eine Weile den Eingang.' },
      { ic: 'snd', n: 'Echte Aufnahmen', d: 'Schritte im Schnee, Motor, Autotüren, Hupe, Hubschrauber und Explosionen sind jetzt richtige Aufnahmen. Die piepsende Sirene ist weg.' }] },
  { id: 'finanzamt-740', ver: '7.4', title: 'DAS FINANZAMT IST OFFEN', sub: 'Schalterhalle, Flure, Archiv', hero: { ic: 'coin', tag: 'Neu', d: 'Auch das Finanzamt hat jetzt drei Etagen: unten die Schalterhalle, darüber Büros und Besprechung, oben Archiv und Amtsleitung. Treppe und Aufzug liegen wie im Bauamt hinten rechts.' },
    items: [
      { ic: 'help', n: 'Nummer ziehen', d: 'Am roten Automaten bekommst du eine Wartenummer. Es kann dauern.' },
      { ic: 'pick', n: 'Beamte bei der Arbeit', d: 'An den Schaltern, in den Büros und im Archiv ist etwas los. Wer dir begegnet, grüßt.' },
      { ic: 'find', n: 'Etwas zu entdecken', d: 'Formulare, das Einnahmen-Diagramm und der Tresor der Amtsleitung.' }], foot: 'Als Nächstes kommt die Klinik mit vier Etagen und Dach.' },
  { id: 'jagd-730', ver: '7.3', title: 'JAGD UND BRUCH', sub: 'Die ganze Polizei jagt dich, und Sachen gehen wirklich kaputt', hero: { ic: 'cam', tag: 'Neu', d: 'Sobald du herumläufst, hat dich die Polizei auf dem Schirm. Renn (Sprint), flüchte in die U-Bahn oder ins Haus.' },
    items: [
      { ic: 'help', n: 'Alle Streifen jagen dich', d: 'Streifenwagen verlassen ihre Spur und rammen dich, Beamte rennen hinterher, schlagen zu und schießen mit dem Taser.' },
      { ic: 'ok', n: 'Lebensbalken', d: 'Ist er leer, wirst du festgenommen. Ohne Treffer füllt er sich wieder.' },
      { ic: 'wrench', n: 'Verletzte', d: 'Wen eine Rohbombe trifft, dem bricht ein Bein oder Arm ab (Würfel, kein Blut). Er ruft um Hilfe, und alle Uniformierten gehen auf dich los. Helfer bringen ihn wieder auf die Beine.' },
      { ic: 'wrench', n: 'Rüstung und Sturmgewehr', d: 'Soldaten halten durch ihre Rüstung viel mehr aus. Ist einer ausgeschaltet, liegt sein Sturmgewehr da: einsammeln und mit „Feuern“ (Taste G) auf Uniformierte schießen.' },
      { ic: 'pick', n: 'Mehr Wumms', d: 'Die Druckwelle schleudert Figuren durch die Luft, Helme fliegen davon. Das Gewehr hat Mündungsfeuer und Rückstoß und reißt Stücke aus den Wänden.' },
      { ic: 'pick', n: 'Voxel brechen heraus', d: 'Rohbomben reißen echte Löcher in Häuser und Dinge. Die Würfel fliegen herum und bleiben liegen, bis die Bauarbeiter da waren.' }] },
  { id: 'bauamt-720', ver: '7.2', title: 'DAS BAUAMT IST OFFEN', sub: 'Drei Etagen mit Treppenhaus und Aufzug', hero: { ic: 'layers', tag: 'Neu', d: 'Lauf ins Bauamt hinein: unten Empfang und Wartebereich, darüber Büros und Zeichensaal, ganz oben Besprechung, Amtsleitung und Modellarchiv.' },
    items: [
      { ic: 'ok', n: 'Treppe und Aufzug', d: 'Beides liegt hinten rechts. Den Aufzug rufst du mit E, innen wählst du die Etage.' },
      { ic: 'pick', n: 'Hier wird gearbeitet', d: 'Im Amt sitzen Leute an ihren Plätzen, zeichnen Pläne, holen Akten und halten Besprechungen. Am Empfang wirst du begrüßt.' },
      { ic: 'find', n: 'Hinsetzen und ansehen', d: 'Freie Stühle kannst du benutzen, Infotafel, Stadtmodell und Neubauplan ansehen.' }], foot: 'Das Finanzamt ist inzwischen auch offen.' },
  { id: 'fahndung-710', ver: '7.1', title: 'FAHNDUNG IN ERZSTADT', sub: 'Rohbomben, Militär, Flucht und Reparatur', hero: { ic: 'cam', tag: 'Neu', d: 'Nur beim Herumlaufen: Mit B oder dem roten Knopf wirfst du Rohbomben. Die Stadt reagiert – und repariert sich danach wieder.' },
    items: [
      { ic: 'pick', n: 'Rohbomben', d: 'Fenster gehen zu Bruch, Fassaden werden rußig, Bänke und Schilder kippen um. Kein Krater, kein Haus stürzt ein.' },
      { ic: 'help', n: 'Militär-Fahndungsamt', d: 'Erst Polizei, dann Soldaten, Straßensperren und Hubschrauber, zuletzt Panzer. Alle teilen sich einen Funk.' },
      { ic: 'ok', n: 'Flucht', d: 'Verschwinde in der U-Bahn fahr mit und steig an einer anderen Station wieder aus. Bewohner flüchten in Häuser oder hinter Autos.' },
      { ic: 'wrench', n: 'Bauarbeiter und Briefkästen', d: 'Nach der Aufregung wird alles repariert. Finanzamt, Bauamt, Post und Klinik haben eigene Briefkästen.' }] },
  { id: 'ubahn-707', ver: '7.0.7', title: 'AB IN DIE U-BAHN', sub: 'Selbst hinuntergehen und mitfahren', hero: { ic: 'cam', tag: 'Neu', d: 'Lauf an einer U-Bahn-Station die Treppe hinunter. Unten geht es durch die Halle und die Sperren zum Bahnsteig. Hält ein Zug, steig an einer offenen Tür ein (E).' },
    items: [
      { ic: 'layers', n: 'U1 und U2 fahren', d: 'Während der Fahrt kannst du im Wagen herumlaufen oder dich hinsetzen. An der nächsten Station gehst du durch die offene Tür hinaus.' },
      { ic: 'wrench', n: 'Nicht mehr im Baum stecken', d: 'An Bäumen stößt du jetzt nur noch am Stamm an.' },
      { ic: 'ok', n: 'Schilder', d: 'Der Netzplan an den Eingängen hat jetzt Pfosten, und der U-Mast steht vorn an der Ecke.' }] },
  { id: 'spieler-700', ver: '7.0', title: 'DU SELBST IN ERZSTADT', sub: 'Laufen, Autofahren und Busfahren', hero: { ic: 'cam', tag: 'Neu', d: 'Im Menü oben rechts gibt es „Selbst durch die Stadt laufen“. Deine Figur läuft, sprintet, springt und klettert in der Mine Wände hoch (Springen halten). Mit V wechselst du zwischen Ich-Sicht und Kamera von hinten.' },
    items: [
      { ic: 'ok', n: 'Läden zum Hineingehen', d: 'Erzhandel, Post, Café, Burger-Laden, Döner-Laden, Apotheke und ein Wohnhaus sind offen. Die Türen gehen von allein auf.' },
      { ic: 'pick', n: 'Autos fahren', d: 'Steig in geparkte Autos ein oder hol dir mit T ein eigenes, zum Beispiel den Sportwagen. An der Ampel kannst du bei anderen mitfahren.' },
      { ic: 'layers', n: 'Bus fahren', d: 'Steig durch die offene Tür ein, lauf während der Fahrt herum oder setz dich hin. An der nächsten Haltestelle geht es wieder hinaus.' },
      { ic: 'wrench', n: 'Eigene Tasten', d: 'Esc öffnet das Menü. Dort kannst du jede Taste ändern. Am Handy gibt es links einen Stick und rechts Knöpfe.' }], foot: 'Finanzamt und Klinik von innen, U-Bahn, Hubschrauber und Kran sind noch nicht dabei.' },
  { id: 'schnee-621', ver: '6.21', title: 'SCHNEE UND SCHATTEN', sub: 'Viele Fehler behoben, Schneemänner und glatte Wege', hero: { ic: 'gem', tag: 'Neu', d: 'Kinder rollen Schneekugeln, stapeln sie und setzen dem Schneemann den Hut auf. Auf glatten Wegen kann jemand ausrutschen. Wo Salz liegt, passiert das fast nie.' },
    items: [
      { ic: 'ok', n: 'Echte Schatten', d: 'Leute, Tiere und Autos werfen jetzt Schatten, die sich richtig über Bordsteine, Stufen und Mauern legen. Die schwarzen Platten unter den Autos sind weg.' },
      { ic: 'pick', n: 'Winterdienst', d: 'Gestreut wird mit einem richtigen Streuwagen. Das Salz bleibt etwa zehn Minuten sichtbar liegen. Die Schaufel ruht beim Gehen auf der Schulter.' },
      { ic: 'layers', n: 'Fußspuren', d: 'Spuren sieht man jetzt überall im Schnee, auch auf Gehwegen und in der Mine. Schneehaufen sind runder und verschieden geformt, der Schneefall ist feiner.' },
      { ic: 'wrench', n: 'Kein Kreiseln mehr', d: 'Leute liefen um ihr Ziel herum, wenn dort schon jemand stand. Jetzt stellen sie sich daneben.' },
      { bomb: 'gift' }], foot: 'Die Wichtel haben jetzt Knie und Füße, die beim Laufen richtig aufsetzen.' },
  { id: 'leben-619', ver: '6.19', title: 'WEIHNACHTEN IN ERZSTADT', sub: 'Musik, Schneeschipper und eine Stadt, die redet', hero: { ic: 'snd', tag: 'Neu', d: 'Auf dem Markt, im Laden, im Café und beim Akkordeonspieler am Brunnen läuft Weihnachtsmusik. Je näher du bist, desto lauter. In der Hilfe kannst du sie abschalten.' },
    items: [
      { bomb: 'gift' },
      { ic: 'layers', n: 'Mehr Platz zum Spielen', d: 'Die Anzeigen sind kleiner und ruhiger. Kamera, U-Bahn, Neuigkeiten, Ton und Hilfe stecken jetzt im Menü oben rechts. Der Verkaufen-Knopf erscheint, sobald etwas im Rucksack ist.' },
      { ic: 'coin', n: 'Keine Power-ups mehr', d: 'Bombenhagel, Radar, Erzrausch, Truhenspürer und Bohr-Schwarm sind weg. Was du noch hattest, wurde dir in Münzen ausgezahlt. Truhen, Story und Meilensteine geben dafür Münzen.' },
      { ic: 'ok', n: 'Echte Reifenspuren', d: 'Jedes Auto zieht vier durchgehende Spuren, passend zu seinen Rädern. Der Schnee auf den Dächern bleibt beim Fahren an seinem Platz.' },
      { ic: 'pick', n: 'Winterdienst', d: 'Schneeschipper räumen die Wege vor den Türen, Schneeschieber den Gehweg, andere streuen Salz, und auf der Straße fährt ein Räumfahrzeug. Der Schnee landet auf Haufen am Rand.' },
      { ic: 'gem', n: 'Winterstimmung', d: 'Mützen, Schals, Atemwolken, bereifte Bäume und eine Schneeballschlacht am Brunnen. Die Deko wird ab Dezember Stück für Stück aufgehängt und nach dem 6. Januar wieder abgebaut.' },
      { ic: 'news', n: 'Die Leute reden mit', d: 'Jeder hat einen Namen, eine eigene Art und eigene Bedürfnisse. Sie sprechen über das, was wirklich passiert: deine Bomben, Staus, Schnee und Weihnachten. Manchmal streiten sie auch.' },
      { ic: 'ok', n: 'Bewegungen mit Grund', d: 'Gesten passen jetzt zur Lage: Wer friert, reibt sich die Arme. Wer lange wartet, schaut auf die Uhr. Nach einem Knall drehen sich alle hin, und beim Reden nickt oder schüttelt der andere den Kopf.' },
      { ic: 'bahn', n: 'Echte U-Bahn', d: 'Zwei Linien, fünf Stationen und durchgehende Tunnel. Die Züge fahren nicht mehr in den Berg. Fahrgäste gehen die Treppe hinunter, durch die Sperre und steigen ein. Tippe auf einen Eingang oder auf das Zug-Symbol und schau unter die Erde.' },
      { ic: 'bell', n: 'Demos', d: 'Zu viel Krach, Stau oder Papierkram? Dann ziehen die Leute mit Schildern um die Häuser. Das passiert selten und immer aus einem Grund.' }] },
  { id: 'gross-618', ver: '6.18', title: 'DAS GROSSE WINTER-UPDATE', sub: 'Prestige, eine neue Story, neun faire Bomben und Weihnachten', hero: { ic: 'crown', tag: 'Neu', d: 'Prestige: Hast du genug verdient, fängst du neu an und behältst dauerhafte Vorteile. Das erste Prestige ist nach gut einer halben Stunde bis einer Stunde drin.' },
    items: [
      { ic: 'box', n: 'Operation Steuersturz', d: 'Die Story ist komplett neu: acht Kapitel, eins in jeder Mine. Du sprengst Stahlkammern, Sender, eine Grabmaschine und vieles mehr. Jedes Kapitel bringt ein Relikt mit dauerhaftem Bonus.' },
      { bomb: 'bh', n: 'Alle Bomben ab 75 Münzen', d: 'Jede Bombe hat jetzt ihren eigenen Zweck. Bohrer und Schwarzes Loch sind schwächer, dafür kannst du alles schon in der ersten Mine kaufen. Deine Upgrades bleiben.' },
      { ic: 'trophy', n: 'Meilensteine', d: 'Dauerhafte Ziele mit Prestigepunkten, Titeln und Bomben-Looks. Sie ersetzen die alten Erfolge. Was du schon geschafft hast, zählt sofort.' },
      { ic: 'gem', n: 'Winter in der Stadt', d: 'Schnee fällt und bleibt liegen, auf Dächern, Straßen und Autos. Reifen und Schuhe hinterlassen Spuren. Dazu Lichterketten, Kränze, Buden und Weihnachtsbäume bis zum 6. Januar.' },
      { ic: 'rush', n: 'Silvester', d: 'Am 31. Dezember um Mitternacht (Uhr im Spiel) feiert die ganze Stadt mit Feuerwerk.' },
      { ic: 'ok', n: 'Aufgeräumt', d: 'Aufgaben, Steuern, Bauamt-Gebühren und das Feuerwerk alle 100 Bomben sind weg. Was du an Gebühren und Steuern bezahlt hattest, bekommst du zurück.' }] },
  { id: 'joel-560', ver: '5.6', title: 'JOEL-MODUS', sub: 'Joels eigenes Spiel ist jetzt mit drin', hero: { ic: 'gem', tag: 'Neu', d: 'Joels Spiel „Blast Isle“ mit seiner eigenen Oberfläche. Du startest es in der Hilfe oder im Menü unter „Joel-Modus“. Dein Erzbomber-Spielstand bleibt davon getrennt.' },
    items: [
      { ic: 'plus', n: 'Flummi-Bombe', d: 'Springt bis zu viermal über die Insel, sprengt bei jedem Aufprall Blöcke und explodiert am Schluss.' },
      { ic: 'pick', n: 'Stärkere Bomben', d: 'Streubombe und Weihnachtsbombe sind deutlich stärker, die Upgrades der ersten Bombe viel günstiger.' },
      { ic: 'layers', n: 'Die Stadt ist echter', d: 'Ampelkreuzungen mit Fußgängerampeln und Rot-Gelb, Zebrastreifen mit Schild, Taxis in Elfenbein. Fenster leuchten nur noch, wenn es dunkel wird.' },
      { ic: 'ok', n: 'Kein Konto mehr', d: 'Der Fortschritt wird automatisch auf dem Gerät gespeichert.' }] },
  { id: 'tiere-550', ver: '5.5', title: 'TIERE ÜBERALL', sub: 'Weiden, Rehe, Katzen und Schmetterlinge', hero: { ic: 'news', tag: 'Neu', d: 'Vor der Stadt gibt es jetzt Weiden mit Kühen, Schafen und Pferden. Bauern bringen Heu und Wasser, streicheln und bürsten die Tiere. Am Waldrand leben Rehe.' },
    items: [
      { ic: 'find', n: 'Katze gegen Ratte', d: 'Ratten huschen an den Häusern entlang, Katzen schleichen sich an und jagen sie. Manchmal erwischen sie eine, manchmal nicht.' },
      { ic: 'gem', n: 'Schmetterlinge', d: 'Bunte Schmetterlinge flattern tagsüber von Blume zu Blume.' },
      { ic: 'user', n: 'Alle reagieren aufeinander', d: 'Leute streicheln Katzen, erschrecken vor Ratten und locken Tiere an den Zaun. Hunde bellen Katzen an, und bei großen Explosionen oder dem Hubschrauber laufen die Tiere weg.' }] },
  { id: 'reden-540', ver: '5.4', title: 'LEUTE, DIE REDEN', sub: 'Gespräche, Bewegungen und viele Fehler', hero: { ic: 'news', tag: 'Neu', d: 'Die Leute begrüßen sich, reden abwechselnd, hören zu, nicken und lachen. Es gibt viele neue Gespräche und kleine Geschichten, die beim nächsten Mal weitergehen.' },
    items: [
      { ic: 'user', n: 'Gespräche starten immer', d: 'Will jemand mit dir reden, kannst du ihn jetzt im Shop unter „Aufgaben“ sofort hereinrufen. Vorher blieb der Knopf manchmal gesperrt.' },
      { ic: 'find', n: 'Niemand läuft auf der Stelle', d: 'Die Schritte passen jetzt genau zur Bewegung, und niemand dreht sich mehr im Kreis. Trupps gehen ordentlich in zwei Reihen.' },
      { ic: 'rush', n: 'Rennen, Aufstehen, Hinsetzen', d: 'Beim Rennen gehen die Knie hoch. Im Bus und auf der Bank beugen sich die Leute vor, bevor sie aufstehen.' },
      { ic: 'layers', n: 'Dinge richtig in der Hand', d: 'Burger, Döner, Becher, Handy, Zeitung, Koffer, Pakete und Werkzeug liegen jetzt wirklich in den Händen. Die Arme beugen sich dabei am Ellbogen. Röcke haben Falten und schwingen mit den Beinen.' },
      { ic: 'gem', n: 'Mehr Leben in der Stadt', d: 'Leute strecken sich, gähnen oder binden sich die Schuhe. Hunde wedeln und machen Sitz, Brunnen sprudeln, Autos federn beim Bremsen, und in der Kaserne gibt es Frühsport.' },
      { ic: 'layers', n: 'Weniger, was ineinander steckt', d: 'Bäume, Zäune, Ampeln und Leute stehen sich nicht mehr so oft im Weg, und die Tür des Postautos ragt nicht mehr ins Rad.' },
      { ic: 'wrench', n: 'Köpfe wieder dran', d: 'Einige Passanten hatten seit dem letzten Update keinen Kopf mehr. Er ist wieder da.' }] },
  { id: 'kran-530', ver: '5.3', title: 'HIER WIRD GEBAUT', sub: 'Kran, Baustelle und kleinere Anzeigen', hero: { ic: 'news', tag: 'Neu', d: 'Der Kran bewegt sich jetzt wirklich: Er holt Steine, Decken und Balken und setzt sie aufs Haus. Das Haus wächst Stockwerk für Stockwerk, bis das Dach drauf ist.' },
    items: [
      { ic: 'rush', n: 'Kleineres Handy-HUD', d: 'Knöpfe und Meldungen sind kleiner, und der Hinweis auf Updates ist nur noch ein kleines Schildchen.' },
      { ic: 'find', n: 'Bessere Bewegungen', d: 'Beim Gehen stehen die Füße fest auf dem Boden, der Oberkörper dreht mit, und Leute laufen weich an. Auch Hämmern, Rechen und Ducken sehen echter aus.' },
      { ic: 'layers', n: 'Neue Zäune und Absperrungen', d: 'Bauzaun mit Gitter und Warnlampen, Betonsperren mit Schlagbaum und durchgehender Stacheldraht an der Kaserne.' },
      { ic: 'gem', n: 'Neue Mündungen', d: 'Blaster und Panzer haben vorne keinen roten Stempel mehr, sondern eine richtige Mündung.' },
      { ic: 'wrench', n: 'Repariert', d: 'Der Hubschrauber verschwindet nicht mehr, wenn man weit herauszoomt. Staub und Sternchen in der Stadt sind jetzt sichtbar.' }] },
  { id: 'panzer-520', ver: '5.2', title: 'PANZER, LICHTER, OFFENE TÜREN', sub: 'Flüssiger, lebendiger, mehr zu entdecken', hero: { ic: 'news', tag: 'Neu', d: 'Die Kaserne reicht jetzt bis vor die Berge: Panzer drehen ihre Runden über eine Rampe, dazu Garagen, Bunker und Flakstände. Nachts fliegt der Hubschrauber mit Suchscheinwerfer über die Stadt.' },
    items: [
      { ic: 'rush', n: 'Läuft besser auf dem Handy', d: 'Die Lern-App fragt einmal, ob du auf Handy, iPad oder PC spielst. Danach richten sich Knöpfe und Grafik. Wird es trotzdem langsam, spart das Spiel von selbst weiter und merkt sich das.' },
      { ic: 'find', n: 'Niemand läuft mehr durch andere', d: 'Leute weichen sich aus, warten am Zebrastreifen und gehen ohne Ruckeln. Knie und Ellbogen beugen sich jetzt.' },
      { ic: 'layers', n: 'Echte Scheiben', d: 'Autos und Busse haben durchsichtige Scheiben. Auf den Leuchtanzeigen von Bus, Kino, Apotheke und Haltestelle wechselt der Text.' },
      { ic: 'bag', n: 'Türen und Hausnummern', d: 'Haustüren schwingen auf, wenn jemand hineingeht. Jedes Haus hat seine eigene Nummer.' },
      { ic: 'sun', n: 'Gebirge am Horizont', d: 'Statt einzelner Klötze steht jetzt ein ganzes Gebirge hinter der Stadt. Dazu Hecken, Büsche und kleine Hügel.' },
      { ic: 'gem', n: 'Mehr Details', d: 'Neue Blaster und Megafone, eine richtig eingerichtete Apotheke, Bäume mit Gittern im Gehweg und viele verschiedene Schilder.' },
      { ic: 'wrench', n: 'Aufgeräumt', d: 'Nichts flackert mehr in der Straße, Gullydeckel sind fast überall weg, Kleidung steckt nicht mehr ineinander, und beim Sitzen hängen alle Beine nach unten.' }] },
  { id: 'basis-510', ver: '5.1', title: 'DIE FINANZAMT-BASIS', sub: 'Eure Wunschliste, Punkt für Punkt', hero: { ic: 'news', tag: 'Neu', d: 'Am Stadtrand steht jetzt eine Kaserne. Keine Soldaten, sondern Beamte mit Stempel-Blastern: Wachtürme, Antreteplatz, Schießstand, Steuerpanzer, Geldspeicher und ein Hubschrauber, der Runden dreht.' },
    items: [
      { ic: 'bag', n: 'Ein richtiger Dönerladen', d: 'Aus dem Pommes-Laden wurde ein Dönerladen mit drehenden Spießen, Salattheke und Fladenbrot. Pommes gibt es jetzt beim Burger.' },
      { ic: 'find', n: 'Läden erkennt man von weitem', d: 'Brezel, Riesenblüte und Kino-Leuchtschrift an der Fassade, viel mehr Einrichtung innen. Bäckerei, Blumenladen und Kino gibt es nur noch je einmal.' },
      { ic: 'sun', n: 'Feierabend', d: 'Abends gehen die Leute nach Hause, das Basketballspiel hört auf, und in den Läden fallen die Rollläden. Nur der Erzhandel hat immer auf.' },
      { ic: 'rush', n: 'Raser und Polizei', d: 'Manche fahren zu schnell oder über Rot. Ist die Polizei in der Nähe, gibt es Blaulicht und einen Strafzettel. Zu Fuß läuft jetzt auch eine Streife.' },
      { ic: 'layers', n: 'Rechts ran', d: 'Post, Bus und Taxi halten am Bordstein. Andere Autos fahren vorsichtig daran vorbei.' },
      { ic: 'gem', n: 'Autos mit mehr Details', d: 'Türfugen, Chrom, Tagfahrlicht, Nebellampen, Schiebedach, Armaturenbrett und feine Felgen. Am Steuer sitzt jetzt ein ganzer Mensch.' },
      { ic: 'layers', n: 'Laub und Rasen', d: 'Neue Bäume verlieren Blätter, und jemand recht sie zusammen. Das Gras wächst bis zu einer Grenze, bis der Rasenmäher kommt.' },
      { ic: 'cam', n: 'Neues Umland', d: 'Der Zug fährt in einen richtigen Tunnelberg. Jedes Dorf hat eigene Häuser und einen eigenen Plan. Die hintere Häuserreihe schaut zur äußeren Straße.' },
      { ic: 'bag', n: 'Bissen für Bissen', d: 'Beim Essen wird gehoben, abgebissen und gekaut, und Burger und Döner werden dabei kleiner.' },
      { ic: 'wrench', n: 'Zurücksetzen friert nicht mehr ein', d: 'Wer seinen Spielstand gelöscht hat, saß danach in einem eingefrorenen Spiel fest. Das ist behoben.' },
      { ic: 'wrench', n: 'Weniger steckt ineinander', d: 'Köpfe ragen nicht mehr durch Autodächer, Arme nicht mehr durch Buswände. Gullydeckel sind kleiner und viel seltener.' }] },
  { id: 'story-500', ver: '5.0', title: 'OPERATION STEUERSTURZ', sub: 'Die große Story mit Mister X geht weiter', hero: { ic: 'news', tag: 'Story', d: 'Das Finanzamt dreht durch, und Mister X hat einen Plan. Die Geschichte startet von selbst, sobald du die mysteriöse Box und ihre Folgen erlebt hast. Deine Antworten zählen.' },
    items: [
      { ic: 'coin', n: 'Eine kleine Nachzahlung', d: 'Herr Pfennig kommt persönlich in den Laden und will 999.999.000 €. Du darfst Nein sagen.' },
      { ic: 'layers', n: 'Die Stadt verändert sich', d: 'Gleich nach der Forderung hängen Banner an den Häusern, und Truppen stehen überall. Später wird es noch schlimmer. Das bleibt so.' },
      { ic: 'rush', n: 'Verfolgungsjagd', d: 'Mister X flieht im schwarzen Sportwagen quer durch die Stadt. Finanzamt, Polizei und Bauamt hinterher. Du kannst mitfahren oder weitersprengen.' },
      { ic: 'news', n: 'Patrouillen und Ausgangssperre', d: 'Trupps brüllen ins Megafon und kontrollieren Leute. Die einen salutieren, andere ducken sich weg, filmen oder schimpfen zurück. Dazu Plakate an jeder Ecke.' },
      { ic: 'find', n: 'Mister X in der Stadt', d: 'Er liegt mit Fernglas auf Dächern, schleicht an Wänden entlang, telefoniert in Gassen und flieht vor Patrouillen. Tipp ihn an, wenn du ihn entdeckst.' },
      { ic: 'ok', n: 'Deine Entscheidung', d: 'Mister X wird dich etwas fragen. Beide Antworten sind erlaubt, und beide haben Folgen.' },
      { ic: 'layers', n: 'Straßen und Häuser mit Spuren', d: 'Gehwegplatten, einzelne Bordsteine, Kanaldeckel, Straßenabläufe, Risse, Flickstellen und Ölflecken. An den Häusern Regenspuren und Moos am Sockel.' },
      { ic: 'wrench', n: 'Mehr Rücksicht auf dem Gehweg', d: 'Leute weichen einander und den Ampelmasten aus, statt hindurchzulaufen.' },
      { ic: 'cam', n: 'Bessere Zuschauen-Kamera', d: 'Sie steckt nicht mehr in Häusern und Bäumen, wenn du jemandem folgst.' }] },
  { id: 'block-402', ver: '4.2', title: 'JOELS BLÖCKE', sub: 'Neues Aussehen für den Ruhig-Modus', hero: { ic: 'gem', tag: 'Neu', d: 'Der Ruhig-Modus hat eigene Blöcke mit feinen Pixeln: leuchtendes Gras, gemaserter Stein und Erze mit dunklem Rand. Du findest ihn in der Hilfe unter „Grafik“.' },
    items: [
      { ic: 'news', n: 'Burger-Spieß', d: 'Im Burger-Laden hängt ein neues Angebot auf den Tafeln. Tippe auf den Laden und schau durch die Scheibe.' }] },
  { id: 'stadt-400', ver: '4.0', title: 'DAS GROSSE STADT-UPDATE', sub: 'Tippe auf eine Etappe, um zu sehen, was drinsteckt',
    hero: { ic: 'sun', n: 'Eine Stadt, die wirklich lebt', tag: 'Neu', d: 'Tag und Nacht, neue Häuser, eingerichtete Läden, Busse, Bahn und Post. Tippe auf einen Laden, um hineinzuschauen, oder auf einen Menschen, um ihm zuzuschauen!' },
    items: [], stages: [
      { ic: 'sun', n: 'Etappe 1: Tag und Nacht', items: [
        { ic: 'sun', n: 'Ein ganzer Tag in 10 Minuten', d: 'Morgen, Tag, Abend und Nacht wechseln sich ab. Licht, Himmel und alle Schatten wandern mit.' },
        { ic: 'moon', n: 'Die Stadt bei Nacht', d: 'Laternen, Schaufenster und Autolichter leuchten. Fenster gehen einzeln an und aus, und manche Laterne bleibt dunkel.' },
        { ic: 'cam', n: 'Blick in den Himmel', d: 'Zieh die Kamera ganz flach: Dann siehst du Sonne, Mond, Sterne und die Skyline.' },
        { ic: 'wrench', n: 'Neue Straßenmöbel', d: 'Laternen, Bänke, Mülleimer, Ampeln, Briefkästen und Hydranten sind neu gebaut, in echten Größen.' }] },
      { ic: 'layers', n: 'Etappe 2: Häuser und Läden', items: [
        { ic: 'layers', n: '16 neue Häuser', d: 'Altbau, Fachwerk, Backstein und modern: jedes mit eigenem Dach, Balkonen, Hausnummer, Regenrinne und Farbe. Keine Kopien mehr nebeneinander.' },
        { ic: 'bag', n: 'Der Erzhandel von innen', d: 'Tippe auf den Erzhandel und schau durch die große Scheibe: Theke, Erzregal, Schautisch, Lager und Verkäufer.' },
        { ic: 'user', n: 'Echte Türen', d: 'Türen schwingen auf. Kunden stöbern im Laden, und Mister X, Joel und die Ämter laufen bis an die Theke. Reden geht erst, wenn sie da sind.' },
        { ic: 'find', n: 'Alle Läden sind eingerichtet', d: 'Burger, Pommes, Café, Apotheke, Post und ein Wohnhaus lassen sich antippen. Auch Bäckerei, Blumenladen, Kino, Klinik und Ämter haben Leben hinter Glas.' }] },
      { ic: 'news', n: 'Etappe 3: Menschen und Gespräche', items: [
        { ic: 'news', n: 'Neue Bewegungen', d: 'Telefonieren, Zeitung lesen, trinken, auf die Uhr schauen, umsehen. Jeder geht ein bisschen anders.' },
        { ic: 'ok', n: 'Ruhigere Leute', d: 'Niemand springt mehr wegen jeder Bombe von der Bank. Bewegungen gehen weich ineinander über.' },
        { ic: 'bell', n: 'Mehr Gespräche', d: 'Auf der Bank wird zu zweit geplaudert. Nachts, bei offenen Steuern oder Ärger mit dem Bauamt reden die Leute darüber.' },
        { ic: 'bag', n: 'Essen gehen', d: 'Leute bestellen an der Theke, essen am Tisch oder nehmen Pommes mit. Von Nahem siehst du, wie sie kauen, reden und blinzeln.' },
        { ic: 'magnet', n: 'Müll und Stadtreinigung', d: 'Die einen treffen den Eimer, andere lassen alles fallen. Der Müll bleibt liegen, bis die Stadtreinigung ihn mit der Zange aufhebt.' },
        { ic: 'cam', n: 'Zuschauen', d: 'Tippe jemanden an, und die Kamera folgt ihm ganz nah.' },
        { ic: 'trophy', n: 'Basketball', d: 'Auf dem Platz wird zwei gegen zwei gespielt: dribbeln, passen, werfen, treffen.' },
        { ic: 'tag', n: 'Hunde an der Leine', d: 'Fünf Größen, sichtbare Leine, und ab und zu wird geschnüffelt.' }] },
      { ic: 'cart', n: 'Etappe 4: Autos und Post', items: [
        { ic: 'cart', n: '12 neue Fahrzeuge', d: 'Vom Kleinwagen bis zum Laster, mit Spiegeln, Wischern, Kennzeichen, Sitzen und Fahrer. Räder rollen und lenken in Kurven ein.' },
        { ic: 'box', n: 'Die Post', d: 'Eine Filiale am Stadtrand und gelbe Postautos. Der Bote steigt aus, öffnet die Hecktüren, nimmt ein Paket aus dem Regal und bringt es zur Haustür.' }] },
      { ic: 'swap', n: 'Etappe 5: Bus und Bahn', items: [
        { ic: 'swap', n: 'Busse', d: 'Rote Busse halten an Haltestellen. Die Leute steigen einzeln über die Stufe ein, gehen zum Sitzplatz, setzen sich und steigen woanders aus.' },
        { ic: 'depth', n: 'Die Bahn', d: 'Hinter der Stadt kommt ein Zug aus dem Tunnel und hält am Bahnhof. Der Weg dorthin führt durch die Unterführung.' }] },
      { ic: 'clover', n: 'Etappe 6: Landschaft', items: [
        { ic: 'clover', n: 'Gras, das sich bewegt', d: 'Grasbüschel wiegen sich im Wind und weichen Menschen und Hunden aus.' },
        { ic: 'layers', n: 'Dörfer in der Ferne', d: 'Kleine Dörfer mit Kirche, Hecken an den Feldern und ein Bahndamm zwischen Stadt und Land.' },
        { ic: 'reload', n: 'Windräder', d: 'Zwei Bauarten, jedes mit eigener Richtung, Größe und Geschwindigkeit.' }] },
      { ic: 'plus', n: 'Kleinigkeiten', items: [
        { ic: 'ok', n: 'An der Straße', d: 'Der gelbe Taster an der Ampel zeigt zum Zebrastreifen. Parkwege führen bis zum Gehweg, und Parks haben eigene Laternen.' },
        { ic: 'news', n: 'In der Luft', d: 'Vögel kommen nur noch selten, Schornsteine sind innen hohl, und Wolken haben mehr Formen.' },
        { ic: 'help', n: 'In der Hilfe', d: 'Neu: „Immer Tag“ als Schalter und eine Anzeige der Bildrate.' },
        { ic: 'rush', n: 'Flüssiger', d: 'Es wird nur gezeichnet, was im Bild ist. Wird es zu langsam, sinkt die Auflösung automatisch.' }] },
      { ic: 'wrench', n: 'Fehler behoben', items: [
        { ic: 'wrench', n: 'Stadt fehlte manchmal', d: 'War die Stadt schneller geladen als das erste Bild, tauchte sie gar nicht auf.' },
        { ic: 'wrench', n: 'Gespräche ohne Besucher', d: 'Man konnte mit Leuten reden, die noch gar nicht da waren, und mehrere Besucher kamen gleichzeitig.' },
        { ic: 'wrench', n: 'Häuser im Basketballplatz', d: 'Häuser ragten in den Sportplatz, die Parks und den Parkplatz. Die Bänke im Park standen mitten auf dem Weg.' },
        { ic: 'wrench', n: 'Wolken', d: 'Wolken verschwanden plötzlich oder drehten sich ruckartig.' },
        { ic: 'wrench', n: 'Autos', d: 'Autos fuhren beim Rechtsabbiegen über die Gehwegecke. Springt die Ampel um, halten sie jetzt noch an.' },
        { ic: 'wrench', n: 'Update-Hinweis', d: 'Er verschwand nach 25 Sekunden für immer. Jetzt bleibt er, bis du ihn öffnest oder schließt.' }] }] },
  { id: 'stadt-302', ver: '3.2', title: 'DIE STADT LEBT', sub: 'Bewohner mit Tagesablauf, zwei neue Ämter und Balance', hero: { bomb: 'bh', tag: 'Viel stärker', d: 'Das Schwarze Loch ist jetzt mit Abstand die mächtigste Bombe: viel größerer Radius, mehr Sog, dreimal so viele Blöcke. Es zieht Erze zuerst heraus, und jedes zweite zählt doppelt.' },
    items: [
      { ic: 'news', n: 'Richtige Tagesabläufe', d: 'Die Leute gehen zur Arbeit, essen Pommes, sitzen auf Bänken, quatschen, joggen, führen Hunde aus und schauen dir beim Sprengen zu.' },
      { ic: 'layers', n: 'Echtes Straßennetz', d: 'Kreuzungen mit Ampeln, Zebrastreifen an jeder Ecke, Rechtsverkehr und Häuserblocks. Autos und Leute halten sich an Rot und Grün.' },
      { ic: 'blast', n: 'Achtung, Bombe!', d: 'Fällt etwas vom Himmel, schauen alle hoch: Manche filmen, manche jubeln, manche rennen. Sprechblasen kannst du in der Hilfe ausschalten.' },
      { ic: 'ok', n: 'Das Bauamt', d: 'Frau Klöppel fragt nach deiner Baugenehmigung. Sie gilt für immer, und Erz aus dieser Mine bringt 5 % mehr.' },
      { ic: 'coin', n: 'Das Finanzamt', d: 'Herr Pfennig möchte 8 % Steuern auf deine Verkäufe, aber nie mehr als ein Fünftel deines Geldes. Wer pünktlich zahlt, bekommt ein Power-up.' },
      { ic: 'gem', n: 'Neue Landschaft', d: 'Hinter der Stadt liegen jetzt saubere Felder, Wäldchen und Berge. Nichts flackert mehr ineinander.' },
      { ic: 'layers', n: 'Ruhig-Modus', d: 'In der Hilfe unter „Grafik“: nur die Insel, genau wie in der allerersten Version. Ohne Stadt, mit dem neuen HUD.' },
      { bomb: 'drill', n: 'Bohrer etwas schwächer', d: 'Eine Erzader weniger, kleinerer Magnet und etwas längeres Nachladen. Alle Bomben sind im Flug etwas kleiner.' },
      { ic: 'help', n: 'Fehler behoben', d: 'Das Update-Log scrollt auf dem Handy bis ganz unten, und Symbole liegen nicht mehr über der Schrift.' }] },
  { id: 'pro-300', ver: '3.0', title: 'DAS PROFI-UPDATE', sub: 'Neuer Bohrer, neues HUD, alles im Voxel-Stil', hero: { bomb: 'drill', tag: 'Neu', d: 'Der Bohrer denkt jetzt mit: Nach dem Schacht jagt er selbst von Erzader zu Erzader, ein Magnet zieht Erze am Weg heraus. Du siehst ihn als Umriss unter der Erde, mit Live-Anzeige für Tiefe und Erze.' },
    items: [
      { ic: 'hunt', n: 'Bohrer-Upgrades', d: 'Neu: Erzjagd und Erzmagnet. Mit genug Stufen bekommt er einen besseren Kopf: Stahl, Titan, Rubin, Diamant.' },
      { ic: 'moles', n: 'Bohr-Schwarm', d: 'Neues Power-up (Taste T): Fünf Mini-Bohrer graben sich ein und suchen selbst Erze. Einer ist geschenkt.' },
      { ic: 'coin', n: 'Upgrades günstiger', d: 'Euer Feedback: Ab der 5. Stufe kostet jedes Upgrade nur noch die Hälfte – bei allen Bomben und in der Werkstatt.' },
      { ic: 'rush', n: 'Pixel-HUD', d: 'Alle Symbole, Anzeigen, Knöpfe, Gesichter und der ganze Shop sind neu gezeichnet – im gleichen Stil wie die Welt.' },
      { bomb: 'std', n: 'Bomben wie am Anfang', d: 'Alle Bomben haben wieder die schlichte Form der allerersten Version – sauberer gebaut und besser zu erkennen.' }, { ic: 'layers', n: 'Ruhigere Grafik', d: 'Weniger Muster, damit du Erze schneller siehst. Wer es verspielt mag: Hilfe → Grafik → Viele Details.' }] },
  { id: 'voxel-299', ver: '2.99', title: 'DAS VOXEL-UPDATE', sub: 'Dasselbe Spiel – komplett neu gebaut', hero: { bomb: 'mega', tag: 'Neu', d: 'Die ganze Stadt besteht jetzt aus Würfeln: 22 neu entworfene Häuser und Läden, Fachwerkhäuser, Hochhäuser, Taxi, Polizei, Lieferwagen und neue Bewohner mit echten Pixel-Gesichtern.' },
    items: [
      { ic: 'gem', n: 'Pixel-Texturen', d: 'Gras, Erde, Stein, Holz, Laub und Magma haben jetzt eine eigene Pixel-Oberfläche. Erze glitzern als kleine Kristall-Nester im Gestein.' },
      { ic: 'bag', n: 'Neuer Erzhandel', d: 'Mit großem Schaufenster, Dachkristall und richtiger Ladentür.' },
      { ic: 'news', n: 'Mehr Leben', d: 'Kirschbäume, Blumen, Dachgärten, Brunnen und Wolken, die um die Stadt ziehen.' },
      { ic: 'trophy', n: 'Alles bleibt', d: 'Dein Spielstand, deine Minen, Bomben und Preise sind unverändert.' }] },
  { id: 'bal-298', ver: '2.98', title: 'BOMBEN-UPDATE', sub: 'Teil 3: Pixel-Bomben, Bohrrausch und faire Wirtschaft', hero: { bomb: 'drill', tag: 'Neu', d: 'BOHRRAUSCH: Beim Bohren sammelt die Bohrbombe Energie. Ist sie voll, tippst du auf den Blitz (Taste F) – dann bohrt sie doppelt so schnell, breiter und tiefer, lädt fast sofort nach und bringt Bonus-Erze.' },
    items: [
      { ic: 'blast', n: 'Pixel-Bomben', d: 'Alle Bomben sind jetzt echte Pixel-Modelle aus Würfeln – jede mit eigener Form, größer im Flug und mit passendem Pixel-Bild im Shop.' },
      { ic: 'up', n: 'Upgrades neu', d: 'Höchstens 10 Stufen pro Upgrade. Sprengkraft, Explosionsradius und Cooldown für jede Bombe – die ersten Stufen sind viel günstiger. Deine bisherigen Stufen wurden umgerechnet.' },
      { ic: 'layers', n: 'Erze tiefer', d: 'Ab der zweiten Mine liegen die Erze vor allem in der Mitte der Mine. Nur die Oberfläche abzutragen lohnt sich dort nicht mehr – grab tiefer!' },
      { ic: 'trophy', n: 'Goldene Skins', d: 'Viel stärkerer Goldglanz, Glitzerspur beim Fallen und länger leuchtende Goldpartikel. Neu: 5.000 Meisterschaftspunkte nötig (bereits verdiente Skins bleiben).' }],
    foot: 'Hinweis: Ab Mine 2 werden die Erze neu verteilt. Bereits gesprengte Löcher bleiben erhalten.' },
  { id: 'stadt-1', ver: '2.95', title: 'BOMBEN-UPDATE', sub: 'Teil 2: Die Stadt, Mr. X, neue Werkzeuge und stärkere Bomben', hero: { bomb: 'bh', tag: 'Highlight', d: 'Das schwarze Loch zieht Blöcke immer schneller in sich hinein – mit Akkretionsscheibe, Verzerrung und Kollaps. Goldener Skin: das White Hole, das alles wegstößt.' },
    items: [{ bomb: 'quake' }, { bomb: 'laser' }, { bomb: 'recy' },
      { bomb: 'drill', n: 'Bohrbombe überarbeitet', d: 'Breiterer Schacht durch jedes Gestein, tiefer und mit vier Seitenstollen am Ende. Ideal für die wertvollen tiefen Erze.' },
      { bomb: 'scatter', n: 'Streubombe stärker', d: 'Stärkere und größere Teilbomben, schneller nachgeladen. Alle Waffen sind etwas stärker – und etwas teurer.' },
      { ic: 'gem', n: 'Die Stadt', d: 'Dein Grundstück liegt jetzt mitten in einer Stadt: Straßen, Autos, Passanten, Läden – und dein eigener ERZHANDEL.' },
      { ic: 'bell', n: 'Mr. X', d: 'Ein Mann im Anzug kommt mit einer mysteriösen Box in deinen Laden. Was machst du?' },
      { ic: 'find', n: 'Truhenspürer', d: 'Neues Werkzeug (Taste R): zeigt Richtung, Entfernung und Tiefe der nächsten Truhe – nur den ungefähren Bereich.' },
      { ic: 'radar', n: 'X-Ray-Radar', d: 'Das Radar zeigt jetzt auch Truhen und Passanten durch alle Blöcke hindurch.' },
      { ic: 'trophy', n: 'Goldene Skins', d: 'Mit goldenem Skin gibt es 8 % Chance auf ein Bonus-Erz, und Effekte halten länger.' },
      { ic: 'up', n: 'Grafik & Balancing', d: 'Plastischere Blöcke, kürzere Power-up-Cooldowns, günstigere Power-ups und ein fairerer Gold-Krater.' }],
    foot: 'Die Stadt ist nur Kulisse – gesprengt wird weiter auf deinem Grundstück. Die neuen Bomben schaltest du im Shop unter „Bomben“ frei.' },
  { id: 'bomben-1', ver: '2.93', title: 'BOMBEN-UPDATE', sub: 'Vier neue Bomben mit ganz eigenen Abbau-Mechaniken', hero: { bomb: 'bh', tag: 'Highlight' },
    items: [{ bomb: 'quake' }, { bomb: 'laser' }, { bomb: 'recy' }], foot: 'Die neuen Bomben schaltest du im Shop unter „Bomben“ frei, sobald du genug Münzen hast. Jede hat eigene Upgrades.' },
];
const BOMBK = Object.fromEntries(BOMBS.map((b) => [b.k, b]));
const OLDB = { cluster: 'scatter', dyn: 'mega', atom: 'mega', seeker: 'drill' };   // ab 2.91 zusammengelegt
const OLDU = { cluster: 400, dyn: 3500, seeker: 110000, atom: 400000 };   // Freischaltpreise der alten Bomben
// Sprengkraft je Bombe (ab 7.6): jede Bombe hat eine eigene Grundkraft (kraft), passend zur Härte ihrer Mine.
// Upgrades bringen je Stufe +15 % (höchstens ×2,5). So wird die Standardbombe in tiefen Minen schwach und jede neue Bombe lohnt sich.
const DMG_TOP = 36;   // nur noch zum Umrechnen alter Spielstände
const bDmg = (k, l) => 5 * BOMBK[k].kraft * (1 + 0.15 * l);
const oldBase = (k) => ({ drill: 4, napalm: 8, mega: 12, quake: 12, laser: 16, recy: 20, bh: 24 }[k] || 0);   // Grundkraft bis 6.10 – nur noch zum Umrechnen alter Spielstände
// Upgrade-Preise je Bombe (ab 7.6): 4 % vom Kaufpreis für die erste Stufe (mindestens 20), danach je Stufe ×1,4.
const TRF = { dmg: 1, rad: 1.4, rel: 1.2, mag: 2, sp: 1.6, x: 1.3, dx: 1.5 };
const bUpCost = (k, tr, l) => nice(Math.max(20, BOMBK[k].unlock * 0.04) * (TRF[tr] || 1.3) * Math.pow(1.4, l));
// Bohrrausch (2.98): eigene Upgrades der Bohrbombe
const DRILLX = [
  { k: 'dhunt', n: 'Erzjagd', d: 'So viele Erzadern steuert der Bohrer nach dem Schacht selbst an.', ic: 'hunt', max: 5, val: (l) => 3 + l, fmt: (v) => v + ' Adern' },
  { k: 'dmag', n: 'Erzmagnet', d: 'Zieht Erze im Umkreis direkt aus dem Gestein.', ic: 'magnet', max: 5, val: (l) => 3 + l * 0.3, fmt: (v) => v.toFixed(1).replace('.', ',') + ' Blöcke' },
  { k: 'dspd', n: 'Bohrgeschwindigkeit', d: 'Der Bohrer frisst sich schneller durchs Gestein.', ic: 'drill', max: 5, val: (l) => 1 + l * 0.18, fmt: (v) => '×' + v.toFixed(2).replace('.', ',') },
  { k: 'dchg', n: 'Energieaufladung', d: 'Der Bohrrausch lädt sich schneller auf (Energie pro abgebautem Block).', ic: 'bolt', max: 5, val: (l) => 1 + l * 0.25, fmt: (v) => '×' + v.toFixed(2).replace('.', ',') },
  { k: 'dbon', n: 'Bonus-Erz-Chance', d: 'Während des Bohrrauschs: Chance auf ein zusätzliches Erz pro Erzblock.', ic: 'clover', max: 5, val: (l) => 0.15 + l * 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
  { k: 'ddur', n: 'Bohrrausch-Dauer', d: 'Wie lange der Bohrrausch anhält.', ic: 'reload', max: 5, val: (l) => 8 + l * 1.5, fmt: (v) => v.toFixed(1).replace('.', ',').replace(',0', '') + ' s' },
];
const DRILL_POW = 4;       // Bohrkopf: Schaden je Block auf dem Weg = Sprengkraft × 4. Was das übersteht, ist ein Hindernis.
const MEGA_FUSE = 1.3;     // Große Bombe: Sekunden bis zur Zündung
const QUAKE_CRACK = 0.4;   // Seismik: Schaden an den Schichten unter der Welle (Anteil der Block-Härte, zerstört nie)
const ROCK_VAL = 0.12;     // Recycling: Gestein zählt 12 % vom günstigsten Erz der Mine
const DRILL_NEED = 1500;   // abgebaute Blöcke für einen vollen Bohrrausch (ohne Upgrade)
// Upgrade-Spuren jeder Bombe (S.bup[k]): Sprengkraft und Radius wie in UPS, dazu Nachladen, Lager und ein eigenes Spezial-Upgrade
const BTR = {
  rel: { n: 'Cooldown', d: 'Neue Ladungen kommen schneller (kürzere Abklingzeit).', ic: 'reload', c: '#4fb3ff', max: () => 10, cost: (l) => 90 * Math.pow(3.1, l), val: (l, b) => b.rel * Math.pow(0.9, l * 0.8), fmt: (v) => v.toFixed(v < 10 ? 2 : 1).replace('.', ',') + ' s' },
  mag: { n: 'Bombenlager', d: 'Mehr Ladungen auf Vorrat.', ic: 'stack', c: '#9fb0c4', max: (b) => (b.k === 'std' ? 6 : 3), cost: (l) => 150 * Math.pow(4.2, l), val: (l, b) => b.mag + l, fmt: (v) => v + (v === 1 ? ' Ladung' : ' Ladungen') },
  sp: { cost: (l) => 250 * Math.pow(3.6, l) },
};
// Meisterschaft: Erze, die mit einer Bombe gesammelt werden (Herausforderungen geben Extra-Punkte). Ziel erreicht → goldener Skin.
const MAST = 5000;   // 2.98: goldene Skins erst ab 5.000 Punkten (vorher 2.000)

// ---------------- Icons (eigene SVGs) ----------------
// Bomben-Icons: Pixel-Bilder aus denselben Voxel-Modellen wie im Spiel (js/erzbomben.js)
// Bohrkopf-Stufen (3.0): je mehr Upgrades im Bohrer stecken, desto besser der Kopf. +8 % Tempo je Stufe, +1 Erzader ab dem Rubinkopf (3.2, vorher je Stufe).
const HEADS = [{ n: 'Stahlkopf', at: 0, c: [0.78, 0.81, 0.87] }, { n: 'Titankopf', at: 10, c: [0.5, 0.74, 1] }, { n: 'Rubinkopf', at: 24, c: [1, 0.34, 0.42] }, { n: 'Diamantkopf', at: 42, c: [0.5, 1, 0.98] }];
let headLv = 0;   // aktuelle Stufe des Spielers (für Icons und Modell)
const bombSvg = (k, gold) => bombIcon(k, BOMBK[k] ? BOMBK[k].col : '#ff5a3c', gold, k === 'drill' ? HEADS[headLv].c : undefined, k === 'drill' ? 'h' + headLv : '');
// Symbole: Pixel-Icons aus js/erzicons.js
const uiIcon = (k, cls = 'eb-ui') => pixIcon(k, cls);
const svgEl = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };

const fmtN = (n) => { n = Math.floor(n); if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' Mrd'; if (n >= 1e6) return (n / 1e6).toFixed(2).replace('.', ',') + ' Mio'; return n.toLocaleString('de-DE'); };

// ---------------- Zufall & Rauschen ----------------
// Nur fürs Aussehen (Helligkeit je Block): mischt jede Achse einzeln, damit keine Streifen entstehen. hsh() bleibt unverändert – daran hängen die Welten.
function mixH(x, y, z) { let k = Math.imul(x + 1, 0x9e3779b1); k ^= k >>> 15; k = Math.imul(k + y, 0x85ebca6b); k ^= k >>> 13; k = Math.imul(k + z, 0xc2b2ae35); k ^= k >>> 16; k = Math.imul(k, 0x27d4eb2d); return ((k ^ (k >>> 15)) >>> 0) / 4294967296; }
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
// 2.97: gemeinsames Licht für Blockwelt, Stadt und Effekte – Sonnenschatten (Schattenkarte) + einheitliche Farbstimmung
const GLSL_SH = `
uniform highp sampler2DShadow uShM; uniform mat4 uL; uniform float uShOn; uniform float uShS; uniform highp sampler2DShadow uDnM; uniform mat4 uDL; uniform vec3 uDn;
float pcf(highp sampler2DShadow m,vec3 q,float t){ return .25*(texture(m,vec3(q.xy+vec2(-.7,-.7)*t,q.z))+texture(m,vec3(q.xy+vec2(.7,-.7)*t,q.z))+texture(m,vec3(q.xy+vec2(-.7,.7)*t,q.z))+texture(m,vec3(q.xy+vec2(.7,.7)*t,q.z))); }
float shadowAt(vec3 w){ if(uShOn<.5) return 1.; float s=1.; vec4 p=uL*vec4(w,1.); vec3 q=p.xyz*.5+.5;
 if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.){ q.z-=.00055; s=pcf(uShM,q,1./uShS); }
 if(uDn.x>.5&&s>0.){ vec3 d=(uDL*vec4(w,1.)).xyz; float e=max(abs(d.x),abs(d.y)); if(e<1.&&d.z<1.){ d=d*.5+.5; d.z-=uDn.z; s*=mix(pcf(uDnM,d,1./uDn.y),1.,smoothstep(.85,1.,e)); } } return s; }   // zweite Karte: Leute, Tiere, Autos. Fällt dadurch richtig über Bordsteine, Stufen und Mauern
${GLSL_DAY}`;
const VS_C = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aE;
uniform mat4 uVP; out vec3 vC; out float vL; out float vG; out vec3 vW; flat out vec3 vX;
void main(){ vW=aP; vC=aC.rgb; vL=aC.a*1.12; vG=aE.r; vX=floor(aE.gba*255.+.5); gl_Position=uVP*vec4(aP,1.); }`;
// 2.99: Pixel-Texturen (8×8 je Block) werden im Shader gerechnet – keine Bilddateien. vX = (Zweitfarbe RGB565 hoch, niedrig, Art).
// Art: 1 Gras 2 Erde 3 Stein 4 Sand 5 Holz 6 Laub 7 Kristall/Eis 8 Magma · +64 Seite mit Gras-/Schneerand · +128 Erz (Zweitfarbe = Erz)
const FS_C = `#version 300 es
precision highp float; in vec3 vC; in float vL; in float vG; in vec3 vW; flat in vec3 vX;
${GLSL_SH}
${GLSL_WINTER}
uniform vec4 uLr; uniform vec3 uSun;
uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform vec4 uFl[4]; uniform float uFlI[4]; uniform vec3 uTint; uniform float uTime; uniform float uDet; uniform float uOld; uniform float uFein; out vec4 o;
float H(vec3 p){ p=fract(p*vec3(.1031,.1137,.0973)); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
// Feine Blöcke (4.2): 16×16 Pixel je Block, Muster läuft über Blockgrenzen weiter. Kerne der Erznester liegen auf geraden Pixeln.
float kern(vec2 p,vec2 a,vec2 g){ vec2 q=max(a-p,p-a-g+1.); return max(q.x,q.y)<=0.?2.:(max(q.x,0.)+max(q.y,0.)<=1.?1.:0.); }
vec3 fein(vec3 base,vec3 c2,int kind,bool side,bool ore,vec2 uv,vec2 fr,vec3 fn,float det,inout float g){
 vec2 w=floor(uv*16.+.001), p=min(floor(fr*16.),15.); float s=dot(fn,vec3(3.,7.,13.)), n=H(vec3(w,s+1.)), f=1.; vec3 al=base;
 if(side&&p.y>=14.-floor(H(vec3(w.x,s,5.))*2.6)){ al=c2; f=p.y>14.5?.8:.62+.1*n; return al*f; }
 if(kind==1){ float m=H(vec3(floor((w.x+w.y)*.5),floor((w.x-w.y)*.5+H(vec3(w.x,2.,s))),s)); f=m<.2?.74:m<.45?.9:m>.82?1.13:1.02; f+=(n-.5)*.1; if(base.g>base.r*1.25) al=clamp(base*vec3(1.06,1.2,.92),0.,1.); }
 else if(kind==2){ float m=H(vec3(floor((w.x+floor(H(vec3(w.y,4.,s))*4.))/3.),w.y,s)); f=.84+.24*floor(m*4.)/3.+(n-.5)*.1; }
 else if(kind==4) f=.95+.09*H(vec3(floor(w.x/4.+w.y*.37),w.y,s))+(n-.5)*.06;
 else if(kind==5) f=fn.y>.5?.88+.2*mod(floor(length(p-7.5)*.7),2.):.8+.28*H(vec3(w.x,floor(w.y/5.),s))+(n-.5)*.06;
 else if(kind==6) f=n<.22?.7:n>.8?1.18:.96;
 else if(kind==7){ float q=mod(w.x+w.y+floor(H(vec3(floor(w/5.),s))*6.),11.); f=q<1.?1.24:q<3.?1.1:.95+.06*n; }
 else if(kind==8){ float q=H(vec3(floor(w/3.),s)); if(q<.5){ f=.42+.2*n; g*=.25; } else f=1.05+.1*n; }
 else { float y=w.y+floor(H(vec3(floor(w.x/4.),s,9.))*2.), m=H(vec3(floor((w.x+floor(H(vec3(y,s,2.))*6.))/6.),y,s)); f=.86+.2*floor(m*4.)/3.+(n-.5)*.07; }
 al*=mix(1.,f,det);
 if(ore){ float k=max(max(kern(p,vec2(2.,10.),vec2(2.,2.)),kern(p,vec2(6.,12.),vec2(2.,2.))),max(max(kern(p,vec2(12.,10.),vec2(2.,2.)),kern(p,vec2(8.,6.),vec2(4.,2.))),max(kern(p,vec2(2.,4.),vec2(2.,2.)),kern(p,vec2(12.,2.),vec2(2.,2.)))));
  if(k>1.5) al=mix(c2,vec3(1.),(mod(p.x,2.)<.5&&mod(p.y,2.)>.5)?.38*det:.06); else { if(k>.5) al=mix(c2,mix(c2,base,.2)*.34,det*.92); g=0.; } }
 return al; }
void main(){
 vec3 nn=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(nn,uEye-vW)<0.) nn=-nn; nn=sign(nn)*step(vec3(.5),abs(nn)); vec3 fn=abs(nn); bool top=fn.y>.5; vec2 uv=top?vW.xz:(fn.x>.5?vW.zy:vW.xy);
 vec3 b=floor(vW-nn*.02), sd=b*vec3(1.31,1.73,2.17)+fn*vec3(3.1,5.3,7.9); vec2 fr=fract(uv), pc=min(floor(fr*8.),7.), fw2=fwidth(uv); float fw=max(fw2.x,fw2.y)*8., det=1.-smoothstep(.9,3.,fw);
 float n=H(vec3(pc,1.)+sd), f=1., g=vG; vec3 al=vC; int tp=int(vX.z), kind=tp&63;
 float c16=vX.x*256.+vX.y; vec3 c2=vec3(floor(c16/2048.)/31.,mod(floor(c16/32.),64.)/63.,mod(c16,32.)/31.);
 vec3 fa=vC; float fg=vG, d16=1.-smoothstep(.55,1.5,fw); if(uFein>.5) fa=fein(vC,c2,kind,(tp&64)!=0,tp>=128,uv,fr,fn,d16,fg);
 if(uOld>.5){   /* Ruhig: Aussehen der allerersten Version */
  vec3 q=vC; float gg=vG; if(uFein>.5){ q=fa; gg=fg; } else if((tp&64)!=0&&fr.y>.72) q=c2; if(uFein<.5&&tp>=128){ vec2 ce=floor(fr*3.); if((ce.x==1.&&ce.y==1.)||H(vec3(ce,9.)+sd)<.42) q=c2; else gg=0.; }
  vec3 c=q*vL*uTint; for(int i=0;i<4;i++){ float d=distance(vW,uFl[i].xyz); float k=max(0.,1.-d/uFl[i].w); c+=vec3(1.,.62,.28)*uFlI[i]*k*k; }
  gg*=.82+.18*sin(uTime*3.+vW.x*.7+vW.y*.5+vW.z*.3); c=mix(c,q*1.3,gg); float ff=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(c,uFog,ff*ff*.9),1.); return; }
 bool rim=(tp&64)!=0&&pc.y>=6.-floor(H(vec3(pc.x,3.,2.)+sd)*2.2); if(rim){ al=c2; kind=1; if(pc.y<6.) f=.9; }
 if(kind==1){ f*=.9+.2*floor(n*4.)/3.; if(uDet>.9&&top&&H(b*1.7+.3)>.93&&g<.05&&vC.g>vC.r*1.25){ vec2 q=abs(pc-vec2(3.+floor(H(b)*3.),4.)); float m=q.x+q.y; vec3 fc=H(b+5.)<.4?vec3(1.,.95,.9):H(b+5.)<.7?vec3(1.,.82,.25):vec3(1.,.5,.62); if(m<1.5&&det>.05) al=m<.5?vec3(1.,.72,.15):fc; } }
 else if(kind==2) f=n<.13?.78:n>.9?1.2:.94+.1*n;
 else if(kind==3){ f=.9+.17*H(vec3(floor(pc/vec2(3.,2.)),2.)+sd); if(n<.08) f*=.82; else if(n>.93) f*=1.12; }
 else if(kind==4) f=.95+.08*n-(mod(pc.y+floor(H(vec3(pc.x,1.,4.)+sd)*2.),4.)<1.?.05:0.);
 else if(kind==5) f=top?.9+.18*mod(floor(length(pc-3.5)),2.):.84+.26*H(vec3(pc.x,floor(pc.y/3.),4.)+sd);
 else if(kind==6) f=n<.2?.7:n>.8?1.2:.98;
 else if(kind==7){ float q=mod(pc.x+pc.y+floor(H(sd)*5.),6.); f=q<1.?1.22:q<2.?1.1:.95+.06*n; }
 else if(kind==8){ float q=H(vec3(floor(pc/2.),5.)+sd); if(q<.5){ f=.42+.2*n; g*=.25; } else f=1.05+.1*n; }
 if(tp>=128){ float in_=0.; vec3 oc=c2; g=0.;   // Erz: 4 Pixel-Nester mit Glanz oben links, Schatten unten rechts
  for(int i=0;i<4;i++){ float fi=float(i); vec2 ce=vec2(mod(fi,2.)*4.+1.+floor(H(sd+fi*1.7)*2.),floor(fi/2.)*4.+1.+floor(H(sd+fi*2.9+4.)*2.)), q=pc-ce; float rr=1.+floor(H(sd+fi*3.7+9.)*2.);
   if(abs(q.x)+abs(q.y)<=rr){ in_=1.; float sg=q.y-q.x*(top?-1.:1.); al=mix(oc,vec3(1.),sg>.5?.35:0.)*(sg<-.5?.72:1.); f=1.; g=vG; } } }
 if(uFein>.5){ al=fa; g=fg; } else al*=mix(1.,f,det*uDet);
 if(top&&(kind==1||kind==6)) { float sq=schnee(vW,nn,vec4(0.,0.,0.,-99.)), tq=texture(uTr,(vW.xz-uLr.xy)*uLr.z).r; al=mix(al,vec3(.8,.85,.93)*(1.-smoothstep(.05,.36,tq)*vec3(.26,.22,.15)),sq); }   // Winter: Schnee nur auf Gras und Laub, Erze und Krater bleiben gut sichtbar
 vec3 c=al*vL*uTint; if(top) c*=1.03;
 float ed=min(min(fr.x,1.-fr.x),min(fr.y,1.-fr.y)); if(uFein<.5) c*=mix(.93,.88+.12*step(.0625,ed)+0.,det*.8);
 float nd=dot(nn,uSun), sh=nd>.02&&uSt>.01?shadowAt(vW+nn*.06):.0; c=grade(c*.98,lightOf(nd,sh,.62));
 for(int i=0;i<4;i++){ float d=distance(vW,uFl[i].xyz); float k=max(0.,1.-d/uFl[i].w); c+=vec3(1.,.62,.28)*uFlI[i]*k*k; }
 c+=al*feuerlicht(vW,nn);
 g*=.82+.18*sin(uTime*3.+vW.x*.7+vW.y*.5+vW.z*.3); c=mix(c,al*1.3,g);
 float ff=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); c=mix(c,uFog,ff*ff*.9); o=vec4(c,1.); }`;
// Texturart je Block (siehe FS_C)
const TEXK = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 3, 6: 4, 7: 4, 8: 2, 9: 7, 10: 3, 11: 8, 12: 3, 13: 5, 14: 6, 15: 5, 16: 7, 17: 6, 18: 2, 34: 2, 35: 5, 36: 6, 37: 4, 38: 3, 39: 7, 40: 3, ...KTEX };
const c565 = (c) => ((c[0] >> 3) << 11) | ((c[1] >> 2) << 5) | (c[2] >> 3);

const VS_I = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS; layout(location=4) in vec4 iC; layout(location=5) in float iR;
uniform mat4 uVP; uniform vec3 uSun; uniform float uSt; out vec3 vC; out vec3 vR; out float vE; out vec3 vW; out vec3 vP;
mat3 rot(vec3 a,float t){ a=normalize(a); float s=sin(t),c=cos(t),q=1.-c;
 return mat3(q*a.x*a.x+c,q*a.x*a.y+a.z*s,q*a.z*a.x-a.y*s, q*a.x*a.y-a.z*s,q*a.y*a.y+c,q*a.y*a.z+a.x*s, q*a.z*a.x+a.y*s,q*a.y*a.z-a.x*s,q*a.z*a.z+c); }
void main(){ float id=float(gl_InstanceID); mat3 R=mat3(1.); if(iR>0.) R=rot(vec3(sin(id*12.99),cos(id*78.23),.6+sin(id*3.7)),iR); else if(iR<0.){ float q=-iR, c=cos(q), s=sin(q); R=mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
 vec3 p=R*(aP*iS)+iP; vec3 n=R*aN; vW=p; vP=aP*iS*6.-aN*.02+20.; vR=iC.rgb; vC=iC.rgb*(.58+.42*mix(.45,max(dot(n,uSun),0.),uSt)+(n.y>.5?.06:0.)); vE=iC.a; gl_Position=uVP*vec4(p,1.); }`;
const FS_I = `#version 300 es
precision highp float; in vec3 vC; in vec3 vR; in float vE; in vec3 vW; in vec3 vP;
float H(vec3 p){ p=fract(p*vec3(.1031,.1137,.0973)); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
${GLSL_SH}
uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform vec3 uTint; uniform float uX; uniform float uTime; out vec4 o;
void main(){ vec3 c=mix(vC*uTint,vR*1.25,vE); if(uX<.5) c*=.9+.2*floor(H(floor(vP))*4.)/3.;
 if(uX>1.5){ o=vec4(vR*(1.05+.2*sin(uTime*7.)),.93); return; }
 if(uX>0.){ o=vec4(mix(vR,vec3(1.),.3)*(.85+.25*sin(uTime*6.)),.82); return; }
 c=mix(grade(c,mix(.5,shadowAt(vW+vec3(0.,.08,0.)),uSt)),c,vE);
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
  .eb { --gold:#ffc93d; --gold2:#f29d12; --glass:rgba(13,17,27,.66); --line:rgba(255,255,255,.1); position:absolute; inset:0; overflow:hidden; color:#fff; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; font-family:var(--font,system-ui); }
  .eb canvas { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; }
  .eb-ui { width:22px; height:22px; flex:none; }
  .eb-bic { width:100%; height:100%; display:block; filter:drop-shadow(0 2px 2px rgba(0,0,0,.35)); }
  .eb-g { background:linear-gradient(180deg,rgba(30,36,52,.72),rgba(12,15,24,.74)); -webkit-backdrop-filter:blur(14px) saturate(1.3); backdrop-filter:blur(14px) saturate(1.3); border-radius:18px; box-shadow:inset 0 1px 0 rgba(255,255,255,.12), 0 0 0 1px rgba(0,0,0,.25), 0 10px 30px rgba(0,0,0,.28); }
  .eb-coin { width:20px; height:20px; border-radius:50%; flex:none; display:inline-block; background:radial-gradient(circle at 34% 30%,#fff6c2 0 12%,#ffd23a 30%,#e8a00c 70%,#b37200); box-shadow:inset 0 -2px 0 rgba(0,0,0,.22), inset 0 0 0 2px rgba(255,255,255,.18), 0 1px 2px rgba(0,0,0,.4); }
  .eb-coin.s { width:14px; height:14px; }
  /* oben links */
  .eb-tl { position:absolute; left:14px; top:14px; display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
  .eb-cash { display:flex; align-items:center; gap:10px; height:50px; padding:0 18px 0 12px; position:relative; }
  .eb-cash .eb-coin { width:28px; height:28px; }
  .eb-cash b { font:850 26px/1 var(--font); letter-spacing:-.3px; font-variant-numeric:tabular-nums; text-shadow:0 2px 0 rgba(0,0,0,.25); }
  .eb-plus { position:absolute; left:100%; top:50%; margin-left:8px; transform:translateY(-50%); font:850 17px var(--font); color:var(--gold); text-shadow:0 2px 0 rgba(0,0,0,.4); white-space:nowrap; pointer-events:none; animation:ebplus 1.3s ease-out forwards; }
  @keyframes ebplus { 0%{opacity:0;transform:translate(-6px,-50%) scale(.8)} 15%{opacity:1;transform:translate(0,-50%) scale(1.08)} 70%{opacity:1} 100%{opacity:0;transform:translate(8px,-110%)} }
  .eb-mc { padding:9px 13px 11px; min-width:200px; }
  .eb-mch { display:flex; align-items:center; gap:8px; font:750 14px var(--font); }
  .eb-dot { width:12px; height:12px; border-radius:4px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.35); flex:none; }
  .eb-mcs { display:flex; justify-content:space-between; gap:12px; font:600 12px var(--font); opacity:.72; margin:5px 0 6px; }
  .eb-bar { height:6px; border-radius:3px; background:rgba(255,255,255,.12); overflow:hidden; }
  .eb-bar i { display:block; height:100%; border-radius:3px; background:linear-gradient(90deg,#ffe16a,#ff9a3c); transition:width .35s; }
  /* oben rechts */
  .eb-tr { position:absolute; right:14px; top:14px; display:flex; gap:8px; align-items:center; }
  .eb-ib { width:50px; height:50px; border:0; color:#fff; cursor:pointer; display:grid; place-items:center; padding:0; }
  .eb-shop { height:50px; padding:0 20px 0 16px; border:0; border-radius:16px; cursor:pointer; display:flex; align-items:center; gap:9px; font:850 17px var(--font); color:#2a1700; background:linear-gradient(180deg,#ffe07a,#ffbe2e 55%,#f09a12); box-shadow:inset 0 1px 0 rgba(255,255,255,.6), 0 3px 0 #a7630a, 0 10px 24px rgba(240,154,18,.35); position:relative; }
  .eb-shop .eb-ui { width:24px; height:24px; }
  .eb-shop.new::after { content:''; position:absolute; right:-4px; top:-4px; width:14px; height:14px; border-radius:50%; background:#ff3b4f; box-shadow:0 0 0 3px rgba(13,17,27,.8); animation:ebpop 1.6s infinite; }
  @keyframes ebpop { 50% { transform:scale(1.25); } }
  button.eb-ib:active, .eb-shop:active, .eb-slot:active, .eb-pb:active, .eb-sell:active { transform:translateY(1px) scale(.98); }
  .eb-badges { position:absolute; top:74px; right:14px; display:flex; flex-direction:column; gap:6px; align-items:flex-end; pointer-events:none; }
  .eb-badge { display:flex; align-items:center; gap:8px; padding:7px 12px 7px 9px; font:750 14px var(--font); }
  .eb-badge .eb-ui { width:18px; height:18px; color:var(--gold); }
  /* Rucksack unten links */
  .eb-bl { position:absolute; left:14px; bottom:14px; width:244px; display:flex; flex-direction:column; gap:8px; }
  .eb-bag { padding:11px 13px 12px; cursor:pointer; display:flex; flex-direction:column; gap:8px; }
  .eb-bagh { display:flex; align-items:center; gap:8px; font:750 14px var(--font); } .eb-bagh .eb-ui { width:19px; height:19px; opacity:.9; }
  .eb-bagh span { margin-left:auto; font:700 13px var(--font); opacity:.75; font-variant-numeric:tabular-nums; }
  .eb-seg { display:flex; gap:3px; height:8px; } .eb-seg i { flex:1; border-radius:3px; background:rgba(255,255,255,.12); } .eb-seg i.on { background:linear-gradient(180deg,#7fdcff,#3f8cff); } .eb-bag.full .eb-seg i.on { background:linear-gradient(180deg,#ff8a6a,#ff3b3b); }
  .eb-bag.full { animation:ebfull 1s infinite; } @keyframes ebfull { 50% { box-shadow:inset 0 1px 0 rgba(255,255,255,.12), 0 0 0 2px #ff4b3b, 0 10px 30px rgba(0,0,0,.28); } }
  .eb-ores { display:flex; flex-wrap:wrap; gap:5px; min-height:0; } .eb-ores:empty::before { content:'${'Noch keine Erze – sprenge tiefer!'}'; font:600 12px var(--font); opacity:.55; }
  .eb-chip { display:inline-flex; align-items:center; gap:5px; padding:3px 8px 3px 4px; border-radius:9px; background:rgba(255,255,255,.08); font:750 12.5px var(--font); font-variant-numeric:tabular-nums; }
  .eb-sw { width:15px; height:15px; border-radius:5px; flex:none; display:inline-block; box-shadow:inset 0 0 0 1px rgba(0,0,0,.35), inset 0 -2px 0 rgba(0,0,0,.2); }
  .eb-sell { height:52px; border:0; border-radius:16px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; font:850 17px var(--font); color:#fff; background:linear-gradient(180deg,#6be08a,#2fae58 60%,#258f48); box-shadow:inset 0 1px 0 rgba(255,255,255,.45), 0 3px 0 #1b6e37, 0 10px 22px rgba(47,174,88,.3); }
  .eb-sell:disabled { filter:grayscale(1); opacity:.5; cursor:default; box-shadow:inset 0 1px 0 rgba(255,255,255,.2), 0 3px 0 rgba(0,0,0,.3); }
  .eb-sell b { font-variant-numeric:tabular-nums; }
  /* Bomben-Leiste unten Mitte */
  .eb-hot { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:7px; max-width:calc(100% - 560px); }
  .eb-selname { display:flex; align-items:center; gap:10px; padding:6px 14px; font:800 14px var(--font); white-space:nowrap; }
  .eb-selname small { font:650 12.5px var(--font); opacity:.7; }
  .eb-slots { display:flex; gap:6px; padding:7px; overflow-x:auto; max-width:100%; scrollbar-width:none; } .eb-slots::-webkit-scrollbar { display:none; }
  .eb-slot { position:relative; width:58px; height:58px; flex:none; border:0; padding:8px; border-radius:15px; cursor:pointer; background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.03)); box-shadow:inset 0 0 0 1px rgba(255,255,255,.08); transition:transform .12s, box-shadow .12s; }
  .eb-slot.sel { background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,.07)); box-shadow:inset 0 0 0 2px var(--c), 0 0 18px -2px var(--c); transform:translateY(-3px); }
  .eb-slot .k { position:absolute; left:5px; top:4px; font:800 10px var(--font); opacity:.6; }
  .eb-slot .n { position:absolute; right:4px; bottom:3px; min-width:18px; height:18px; padding:0 4px; box-sizing:border-box; border-radius:9px; background:rgba(0,0,0,.65); font:850 11.5px/18px var(--font); text-align:center; }
  .eb-cd { position:absolute; inset:0; border-radius:15px; pointer-events:none; background:conic-gradient(rgba(6,8,14,.72) var(--p,0%), transparent 0); display:grid; place-items:center; font:850 15px var(--font); text-shadow:0 1px 3px #000; }
  .eb-slot.lock { opacity:.85; } .eb-slot.lock .eb-bic { filter:grayscale(1) brightness(.55); }
  .eb-slot.lock .lk { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font:800 10.5px var(--font); color:var(--gold); text-shadow:0 1px 2px #000; }
  .eb-slot.lock .lk .eb-ui { width:18px; height:18px; color:#fff; }
  .eb-slot.eb-swap { width:auto; min-width:58px; padding:6px 10px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; color:#fff; background:rgba(255,255,255,.07); }
  .eb-slot.eb-swap .eb-ui { width:22px; height:22px; } .eb-slot.eb-swap small { font:750 10.5px var(--font); opacity:.8; }
  .eb-item .eb-bar.gold i, .eb-bar.gold i { background:linear-gradient(90deg,#b8860b,#ffd23a,#fff1a8); }
  .eb-item.eb-spc { box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--c) 45%, transparent); }
  .eb-uphd .eb-btn { margin-top:4px; }
  .eb-big.eb-rew { flex-wrap:wrap; } .eb-big.eb-rew b { font-size:16px; } .eb-rew small { flex-basis:100%; margin-left:0; }
  /* Black Hole: Bildschirm-Linse über dem 3D-Bild */
  .eb-bh { position:absolute; left:0; top:0; pointer-events:none; z-index:1; will-change:transform; }
  .eb-bh > i { position:absolute; border-radius:50%; display:block; }
  .eb-bhl { inset:0; -webkit-backdrop-filter:blur(2.4px) saturate(1.9) brightness(.86) hue-rotate(-12deg); backdrop-filter:blur(2.4px) saturate(1.9) brightness(.86) hue-rotate(-12deg); -webkit-mask:radial-gradient(circle, transparent 23%, #000 31%, #000 52%, transparent 70%); mask:radial-gradient(circle, transparent 23%, #000 31%, #000 52%, transparent 70%); animation:ebbhw 1.4s ease-in-out infinite; }
  .eb-bhd { inset:20%; background:conic-gradient(from 0deg, rgba(255,150,60,0), rgba(255,214,150,.85) 12%, rgba(255,120,40,.05) 32%, rgba(255,230,180,.7) 52%, rgba(200,90,255,.05) 72%, rgba(255,190,110,.8) 90%, rgba(255,150,60,0)); -webkit-mask:radial-gradient(circle, transparent 40%, #000 45%, #000 60%, transparent 71%); mask:radial-gradient(circle, transparent 40%, #000 45%, #000 60%, transparent 71%); filter:blur(1.2px); mix-blend-mode:screen; animation:ebbhspin .9s linear infinite; }
  .eb-bhc { inset:38%; background:radial-gradient(circle, #000 64%, #08040e 70%, rgba(0,0,0,0) 74%); box-shadow:0 0 0 1.5px rgba(255,222,170,.95), 0 0 12px 3px rgba(255,160,70,.65), 0 0 34px 10px rgba(150,80,255,.35), inset 0 0 10px #000; }
  .eb-bh.white .eb-bhc { background:radial-gradient(circle, #fff 35%, #e8f4ff 55%, rgba(190,225,255,.6) 68%, rgba(255,255,255,0) 74%); box-shadow:0 0 0 1.5px #fff, 0 0 18px 6px rgba(200,230,255,.9), 0 0 50px 16px rgba(120,170,255,.5); }
  .eb-bh.white .eb-bhd { background:conic-gradient(from 0deg, rgba(160,200,255,0), rgba(255,255,255,.9) 12%, rgba(140,190,255,.05) 32%, rgba(220,240,255,.75) 52%, rgba(120,160,255,.05) 72%, rgba(255,255,255,.85) 90%, rgba(160,200,255,0)); animation-direction:reverse; }
  .eb-bh.white .eb-bhl { -webkit-backdrop-filter:blur(2.4px) brightness(1.35) saturate(.6); backdrop-filter:blur(2.4px) brightness(1.35) saturate(.6); }
  @keyframes ebbhspin { to { transform:rotate(360deg); } }
  @keyframes ebbhw { 50% { transform:scale(1.05) rotate(6deg); } }
  .eb-bh.born .eb-bhc { animation:ebbhborn .7s ease-out; } @keyframes ebbhborn { 0% { box-shadow:0 0 0 2px #fff, 0 0 60px 30px rgba(220,180,255,.9); } }
  .eb-bh.die { animation:ebbhdie .6s ease-in forwards; } @keyframes ebbhdie { 0% { filter:brightness(1); } 55% { filter:brightness(3); transform-origin:center; } 100% { opacity:0; filter:brightness(4); } }
  /* Update-Ankündigung */
  .eb-updt { position:absolute; left:50%; top:132px; transform:translateX(-50%); z-index:5; display:flex; align-items:center; gap:12px; padding:10px 12px 10px 10px; border-radius:18px; max-width:calc(100% - 24px); box-sizing:border-box; animation:ebupin .5s cubic-bezier(.2,1.4,.4,1); box-shadow:0 0 0 1px rgba(178,107,255,.55), 0 10px 30px rgba(0,0,0,.4), 0 0 30px rgba(178,107,255,.25); }
  .eb-drx { position:relative; width:58px; height:58px; border-radius:16px; border:0; cursor:pointer; color:#9adfff; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1px; font:800 11px var(--font); background:conic-gradient(#3fc6ff var(--p,0%), rgba(255,255,255,.08) 0); box-shadow:inset 0 0 0 3px rgba(10,14,22,.85); }
  .eb-drx::before { content:''; position:absolute; inset:4px; border-radius:12px; background:#0e1622; z-index:0; } .eb-drx > * { position:relative; z-index:1; } .eb-drx .eb-ui { width:24px; height:24px; }
  .eb-drx.full { color:#fff; animation:ebdrx 1s infinite; } .eb-drx.full::before { background:radial-gradient(circle, #1e5c86, #0e1622 70%); }
  .eb-drx.on { color:#fff; background:conic-gradient(#ffd23a var(--p,0%), rgba(255,255,255,.08) 0); } .eb-drx.on::before { background:radial-gradient(circle, #7a4a10, #1a1206 70%); }
  @keyframes ebdrx { 50% { box-shadow:inset 0 0 0 3px rgba(10,14,22,.85), 0 0 18px #3fc6ff; } }
  .eb.mobile .eb-drx { width:50px; height:50px; }
  .eb-updt.out { animation:ebupout .35s forwards; } @keyframes ebupin { from { opacity:0; transform:translate(-50%,-14px) scale(.96); } } @keyframes ebupout { to { opacity:0; transform:translate(-50%,-10px); } }
  .eb-updt .ic { width:46px; height:46px; flex:none; border-radius:13px; background:radial-gradient(circle at 50% 50%, #2a1446, #0b0614); display:grid; place-items:center; } .eb-updt .ic .eb-bic { width:40px; height:40px; }
  .eb-updt small { display:block; font:850 11px var(--font); letter-spacing:1px; color:#c9a2ff; } .eb-updt b { display:block; font:900 16px var(--font); letter-spacing:.5px; }
  .eb-updt .eb-btn { height:44px; padding:0 14px; white-space:nowrap; } .eb-updx { flex:none; border:0; background:transparent; color:#fff; opacity:.6; width:44px; height:44px; cursor:pointer; font:700 18px var(--font); }
  .eb-upd { width:min(760px,100%); max-height:calc(100% - 24px); overflow:auto; padding:0 !important; }
  .eb-uph { position:relative; padding:22px 22px 18px; background:radial-gradient(120% 140% at 85% 0%, rgba(178,107,255,.45), transparent 55%), radial-gradient(90% 120% at 0% 100%, rgba(255,140,60,.25), transparent 60%), #120c1f; border-radius:22px 22px 0 0; overflow:hidden; }
  .eb-uph small { font:850 12px var(--font); letter-spacing:1.4px; color:#d9bfff; } .eb-uph h2 { margin:4px 0 4px; font:950 34px/1 var(--font); letter-spacing:1px; background:linear-gradient(90deg,#fff,#e2c9ff 60%,#ffb36b); -webkit-background-clip:text; background-clip:text; color:transparent; } .eb-uph p { margin:0; opacity:.8; font:600 14.5px var(--font); }
  .eb-upx { position:absolute; right:14px; top:14px; }
  .eb-uphero { display:flex; gap:18px; align-items:center; margin:14px 16px 6px; padding:16px; border-radius:18px; background:linear-gradient(135deg, rgba(178,107,255,.18), rgba(255,140,60,.1)); box-shadow:inset 0 0 0 1px rgba(178,107,255,.45); }
  .eb-upviz { position:relative; width:120px; height:120px; flex:none; border-radius:50%; background:radial-gradient(circle, #000 25%, transparent 26%), conic-gradient(from 0deg, transparent, rgba(255,214,150,.9) 12%, transparent 30%, rgba(255,180,90,.75) 55%, transparent 72%, rgba(200,120,255,.8) 90%, transparent); animation:ebbhspin 2.4s linear infinite; box-shadow:0 0 40px rgba(178,107,255,.45); }
  .eb-upviz::after { content:''; position:absolute; inset:36%; border-radius:50%; background:#000; box-shadow:0 0 0 2px rgba(255,222,170,.95), 0 0 18px 4px rgba(255,160,70,.7); }
  .eb-uphero h3 { margin:6px 0 4px; font:900 22px var(--font); } .eb-uphero p { margin:0 0 6px; opacity:.82; font:500 14px/1.45 var(--font); }
  .eb-chipx { display:inline-block; padding:3px 9px; border-radius:20px; font:850 11px var(--font); letter-spacing:.8px; background:linear-gradient(90deg,#b26bff,#ff8a3c); color:#fff; }
  .eb-upgrid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px; padding:8px 16px 4px; }
  .eb-upit { padding:12px; border-radius:16px; background:rgba(255,255,255,.05); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--c) 40%, transparent); }
  .eb-upit .eb-bic { width:46px; height:46px; } .eb-upit h4 { margin:6px 0 3px; font:850 15.5px var(--font); color:var(--c); } .eb-upit p { margin:0; font:500 13px/1.4 var(--font); opacity:.78; } .eb-upit small, .eb-uphero small.m { display:block; margin-top:6px; font:700 11.5px var(--font); opacity:.55; }
  .eb-upf { padding:10px 18px 18px; display:flex; flex-direction:column; gap:12px; } .eb-upf p { margin:0; font:500 13px/1.45 var(--font); opacity:.65; }
  .eb.mobile .eb-updt { top:176px; } .eb.mobile .eb-uphero { flex-direction:column; text-align:center; } .eb.mobile .eb-uph h2 { font-size:28px; } .eb.mobile .eb-upd { max-height:100%; border-radius:0; }
  .eb-find { position:absolute; left:50%; bottom:128px; transform:translateX(-50%); display:flex; align-items:center; gap:8px; padding:8px 14px; border-radius:14px; font:800 14px var(--font); color:#ffd2a6; box-shadow:0 0 0 1px rgba(255,159,67,.6), 0 0 20px rgba(255,159,67,.3); white-space:nowrap; }
  .eb-find .eb-ui { width:20px; height:20px; color:#ff9f43; } .eb.mobile .eb-find { bottom:150px; font-size:12.5px; padding:6px 10px; }
  .eb-slot.ready { animation:ebready .45s ease-out; } @keyframes ebready { 40% { transform:translateY(-3px) scale(1.12); } }
  /* Power-ups unten rechts */
  .eb-pw { position:absolute; right:14px; bottom:14px; display:flex; flex-direction:column; gap:8px; padding:8px; }
  .eb-pb { position:relative; width:56px; height:56px; border:0; border-radius:15px; cursor:pointer; color:#fff; display:grid; place-items:center; background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.03)); box-shadow:inset 0 0 0 1px rgba(255,255,255,.08); }
  .eb-pb .eb-ui { width:26px; height:26px; }
  .eb-pb .n { position:absolute; right:3px; bottom:3px; min-width:18px; height:18px; padding:0 4px; box-sizing:border-box; border-radius:9px; background:var(--gold); color:#2a1700; font:850 11.5px/18px var(--font); text-align:center; }
  .eb-pb .k { position:absolute; left:5px; top:3px; font:800 10px var(--font); opacity:.55; }
  .eb-pb.zero { opacity:.45; } .eb-pb .eb-cd { border-radius:15px; font-size:14px; } .eb-pb.cool .eb-ui { opacity:.5; } .eb-pb.zero .n { background:rgba(255,255,255,.25); color:#fff; }
  .eb-pb.on { background:linear-gradient(180deg,#ffe07a,#f2a51c); color:#2a1700; box-shadow:0 0 0 2px #fff, 0 0 20px rgba(255,201,61,.55); }
  /* Meldung oben */
  .eb-toast { position:absolute; top:16px; left:50%; transform:translate(-50%,-14px); display:flex; align-items:center; gap:10px; padding:11px 18px 11px 13px; font:750 15px var(--font); pointer-events:none; opacity:0; transition:opacity .25s, transform .25s; max-width:min(520px,calc(100% - 520px)); }
  .eb-toast.on { opacity:1; transform:translate(-50%,0); }
  .eb-toast .ic { width:28px; height:28px; flex:none; display:grid; place-items:center; } .eb-toast .ic .eb-ui { color:var(--gold); }
  .eb-ft { position:absolute; left:0; top:0; pointer-events:none; font:850 17px var(--font); text-shadow:0 2px 0 rgba(0,0,0,.55),0 0 10px rgba(0,0,0,.35); white-space:nowrap; will-change:transform; }
  /* Fenster */
  .eb-ov { position:absolute; inset:0; background:rgba(4,7,14,.5); -webkit-backdrop-filter:blur(3px); backdrop-filter:blur(3px); display:flex; align-items:center; justify-content:center; padding:14px; z-index:5; animation:ebfade .18s; }
  @keyframes ebfade { from { opacity:0; } }
  .eb-panel { width:min(860px,100%); max-height:100%; display:flex; flex-direction:column; overflow:hidden; border-radius:22px; background:linear-gradient(180deg,#1c2232,#121622); box-shadow:inset 0 1px 0 rgba(255,255,255,.1), 0 0 0 1px rgba(0,0,0,.4), 0 30px 80px rgba(0,0,0,.5); animation:ebin .22s cubic-bezier(.2,1.2,.4,1); }
  @keyframes ebin { from { transform:translateY(14px) scale(.97); opacity:0; } }
  .eb-ph { display:flex; align-items:center; gap:12px; padding:16px 16px 0 20px; } .eb-ph h3 { margin:0; font:850 22px var(--font); flex:1; letter-spacing:-.2px; }
  .eb-ph .eb-cash { height:42px; padding:0 14px 0 10px; border-radius:14px; } .eb-ph .eb-cash b { font-size:20px; } .eb-ph .eb-cash .eb-coin { width:22px; height:22px; }
  .eb-x { width:42px; height:42px; border:0; border-radius:13px; background:rgba(255,255,255,.08); color:#fff; font:700 18px var(--font); cursor:pointer; }
  .eb-tabs { display:flex; gap:6px; padding:14px 16px 10px; overflow-x:auto; scrollbar-width:none; } .eb-tabs::-webkit-scrollbar { display:none; }
  .eb-tab { display:flex; align-items:center; gap:7px; padding:9px 14px; border-radius:12px; border:0; background:rgba(255,255,255,.06); color:rgba(255,255,255,.85); font:750 14.5px var(--font); cursor:pointer; white-space:nowrap; } .eb-tab .eb-ui { width:18px; height:18px; }
  .eb-tab.on { background:#fff; color:#141824; }
  .eb-list { padding:6px 16px 18px; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill,minmax(236px,1fr)); gap:10px; -webkit-overflow-scrolling:touch; }
  .eb-item { background:linear-gradient(180deg,rgba(255,255,255,.065),rgba(255,255,255,.035)); border-radius:16px; padding:13px; display:flex; flex-direction:column; gap:8px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.06); }
  .eb-item.cur { box-shadow:inset 0 0 0 2px var(--gold); }
  .eb-item.dim { opacity:.6; }
  .eb-item h4 { margin:0; font:850 16px var(--font); display:flex; gap:9px; align-items:center; } .eb-item p { margin:0; font:500 13px/1.38 var(--font); opacity:.72; flex:1; }
  .eb-ih { display:flex; gap:12px; align-items:center; } .eb-ih .bi { width:54px; height:54px; flex:none; border-radius:14px; padding:6px; box-sizing:border-box; background:radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--c) 35%, transparent), rgba(255,255,255,.04) 70%); }
  .eb-ih h4 + small { display:block; font:700 12px var(--font); opacity:.65; margin-top:2px; }
  .eb-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; } .eb-stats div { background:rgba(0,0,0,.22); border-radius:9px; padding:5px 6px; text-align:center; font:800 13px var(--font); font-variant-numeric:tabular-nums; } .eb-stats small { display:block; font:650 10px var(--font); opacity:.6; text-transform:uppercase; letter-spacing:.4px; }
  .eb-lv { font:700 12.5px var(--font); opacity:.85; display:flex; justify-content:space-between; gap:6px; align-items:center; }
  .eb-lvbar { display:flex; gap:3px; } .eb-lvbar i { flex:1; height:5px; border-radius:3px; background:rgba(255,255,255,.12); } .eb-lvbar i.on { background:linear-gradient(90deg,#ffe16a,#ffb02e); }
  .eb-row { display:flex; gap:6px; } .eb-row > * { flex:1 1 0; min-width:0; padding:0 8px; font-size:14px; }
  .eb-btn { height:44px; padding:0 14px; border:0; border-radius:13px; font:800 15px var(--font); color:#fff; background:rgba(255,255,255,.1); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:7px; white-space:nowrap; }
  .eb-btn:disabled { opacity:.42; cursor:default; }
  .eb-btn.gold { background:linear-gradient(180deg,#ffdf74,#f3a81e); color:#2a1700; box-shadow:inset 0 1px 0 rgba(255,255,255,.55), 0 2px 0 #a7630a; }
  .eb-btn.green { background:linear-gradient(180deg,#62d983,#2fa653); box-shadow:inset 0 1px 0 rgba(255,255,255,.4), 0 2px 0 #1b6e37; }
  .eb-btn.danger { background:linear-gradient(180deg,#ff6170,#d92c3f); color:#fff; }
  .eb-btn.line { background:transparent; box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.25); }
  .eb-help { padding:18px 22px 22px; display:flex; flex-direction:column; gap:12px; font:500 15px/1.45 var(--font); overflow-y:auto; }
  .eb-help b { font-weight:800; } .eb-hrow { display:flex; gap:12px; align-items:flex-start; } .eb-hrow .ic { width:36px; height:36px; flex:none; border-radius:11px; background:rgba(255,255,255,.08); display:grid; place-items:center; } .eb-hrow .ic .eb-ui { color:var(--gold); }
  .eb-err { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:30px; font:600 16px var(--font); color:var(--ink,#222); }
  @media (max-width:1100px) { .eb-hot { max-width:calc(100% - 28px); } .eb-bl, .eb-pw { bottom:128px; } .eb-toast { max-width:calc(100% - 40px); top:136px; } .eb-bl { width:220px; } }
  @media (max-width:600px) { .eb:not(.mobile) .eb-tr { flex-wrap:wrap; justify-content:flex-end; max-width:calc(100% - 250px); } }   /* Handy-Modus aus auf schmalem Bildschirm: Knöpfe umbrechen statt überlappen */
  @media (max-width:600px) { .eb-slot { width:50px; height:50px; padding:5px; } .eb-bl, .eb-pw { bottom:118px; } .eb-bl { width:170px; } .eb-cash b { font-size:21px; } .eb-mc { min-width:0; } .eb-tr { gap:6px; } .eb-ib { width:44px; height:44px; } .eb-shop { padding:0 14px; } }
  /* ---- Shop & Fenster: einheitlicher Stil ---- */
  .eb-panel { width:min(960px,100%); background:linear-gradient(180deg,#1b2131 0%,#121621 100%); }
  .eb-ph { padding:16px 16px 4px 16px; gap:12px; }
  .eb-pt { flex:1; min-width:0; } .eb-pt h3 { margin:0; font:850 22px/1.1 var(--font); letter-spacing:-.3px; } .eb-pt small { display:block; font:650 12.5px var(--font); opacity:.6; margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .eb-cashs { height:44px; padding:0 15px 0 11px; border-radius:14px; background:rgba(0,0,0,.3); box-shadow:inset 0 0 0 1px rgba(255,255,255,.07); } .eb-cashs b { font-size:20px; } .eb-cashs .eb-coin { width:22px; height:22px; }
  .eb-x { display:grid; place-items:center; width:44px; height:44px; border-radius:14px; background:rgba(255,255,255,.07); }
  .eb-tabs { margin:10px 16px 0; padding:5px; gap:4px; border-radius:16px; background:rgba(0,0,0,.28); box-shadow:inset 0 0 0 1px rgba(255,255,255,.05); }
  .eb-tab { position:relative; padding:9px 14px; background:transparent; border-radius:12px; color:rgba(255,255,255,.72); transition:background .15s,color .15s; }
  .eb-tab:hover { color:#fff; background:rgba(255,255,255,.06); }
  .eb-tab.on { background:linear-gradient(180deg,#fff,#e8ecf4); color:#121621; box-shadow:0 4px 12px rgba(0,0,0,.3); }
  .eb-tbi { width:18px; height:18px; display:block; }
  .eb-tc { min-width:18px; height:18px; padding:0 5px; box-sizing:border-box; border-radius:9px; background:#ff3b4f; color:#fff; font:850 11px/18px var(--font); text-align:center; }
  .eb-cap { padding:10px 20px 2px; font:600 13px var(--font); opacity:.6; }
  .eb-list { padding:10px 16px 18px; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); grid-auto-rows:max-content; align-content:start; gap:12px; flex:1 1 auto; min-height:0; }
  .eb-item { --c:#9fb0c4; position:relative; border-radius:18px; padding:14px; gap:10px; overflow:hidden;
    background:radial-gradient(140% 90% at 0% 0%, color-mix(in srgb, var(--c) 17%, transparent), transparent 58%), linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.025));
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.07), 0 8px 20px -10px rgba(0,0,0,.6); transition:transform .15s, box-shadow .15s; }
  .eb-item > * { flex-shrink:0; } .eb-item > p { flex:1 0 auto; }
  .eb-item:hover { transform:translateY(-2px); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--c) 40%, transparent), 0 14px 26px -12px rgba(0,0,0,.7); }
  .eb-item.cur { box-shadow:inset 0 0 0 2px color-mix(in srgb, var(--c) 85%, #fff), 0 0 26px -8px var(--c); }
  .eb-ih h4 { font:850 16.5px/1.15 var(--font); letter-spacing:-.1px; } .eb-ih small { opacity:.62; }
  .eb-ih .bi, .eb-ph .bi { width:56px; height:56px; border-radius:16px; padding:7px; box-sizing:border-box; flex:none; display:grid; place-items:center;
    background:radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--c) 38%, transparent), rgba(255,255,255,.03) 72%); box-shadow:inset 0 0 0 1px rgba(255,255,255,.08); }
  .bi.s { background:linear-gradient(150deg, color-mix(in srgb, var(--c) 88%, #fff), color-mix(in srgb, var(--c) 62%, #000)) !important; color:#fff;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 0 rgba(0,0,0,.18), 0 8px 18px -6px color-mix(in srgb, var(--c) 70%, transparent) !important; }
  .bi.s .eb-ui { width:30px; height:30px; filter:drop-shadow(0 1px 1px rgba(0,0,0,.3)); }
  .eb-ph .bi { width:46px; height:46px; border-radius:14px; } .eb-ph .bi .eb-ui { width:25px; height:25px; }
  .eb-stats div { background:rgba(0,0,0,.25); border-radius:11px; padding:6px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.04); }
  .eb-delta { display:flex; align-items:center; gap:8px; font:800 15px var(--font); font-variant-numeric:tabular-nums; } .eb-delta i { font-style:normal; opacity:.45; } .eb-delta .nx { color:color-mix(in srgb, var(--c) 70%, #fff); } .eb-delta span { opacity:.6; font-weight:650; flex:1; }
  .eb-lvbar i.on { background:linear-gradient(90deg, color-mix(in srgb, var(--c) 70%, #fff), var(--c)); }
  .eb-qty { position:absolute; right:12px; top:12px; padding:3px 9px; border-radius:10px; background:rgba(0,0,0,.4); font:850 13px var(--font); box-shadow:inset 0 0 0 1px rgba(255,255,255,.1); }
  .eb-big { display:flex; align-items:center; gap:9px; } .eb-big b { font:850 24px var(--font); font-variant-numeric:tabular-nums; } .eb-big .eb-coin { width:24px; height:24px; } .eb-big small { margin-left:auto; font:650 12px var(--font); opacity:.55; }
  .eb-item .eb-bar i { background:linear-gradient(90deg, color-mix(in srgb, var(--c) 70%, #fff), var(--c)); }
  .eb-btn { height:46px; border-radius:14px; font-size:15px; transition:filter .15s, transform .1s; } .eb-btn:not(:disabled):active { transform:translateY(1px); }
  .eb-btn.need { background:rgba(255,255,255,.06); opacity:.55; } .eb-btn.need .eb-coin { filter:grayscale(.6); }
  .eb-btn .eb-ui { width:18px; height:18px; }
  .eb-mine { padding:0; gap:0; } .eb-mine > *:not(.eb-ban) { margin:10px 14px 0; } .eb-mine > .eb-btn { margin:12px 14px 14px; }
  .eb-ban { position:relative; height:84px; padding:12px 14px; box-sizing:border-box; display:flex; flex-direction:column; justify-content:flex-end; overflow:hidden; }
  .eb-ban::after { content:''; position:absolute; left:-10%; right:-10%; bottom:-30px; height:60px; background:repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 14px, rgba(0,0,0,.08) 14px 28px); transform:skewY(-6deg); }
  .eb-ban span { font:750 11px var(--font); text-transform:uppercase; letter-spacing:.8px; opacity:.85; position:relative; z-index:1; text-shadow:0 1px 3px rgba(0,0,0,.5); }
  .eb-ban b { font:850 21px var(--font); position:relative; z-index:1; text-shadow:0 2px 6px rgba(0,0,0,.45); }
  .eb-ban .lk { position:absolute; right:12px; top:12px; width:34px; height:34px; border-radius:11px; background:rgba(0,0,0,.35); display:grid; place-items:center; z-index:1; }
  .eb-mine.lockd .eb-ban { filter:saturate(.55) brightness(.8); }
  .eb-stat { padding:14px; } .eb-stat h4 { font-size:22px; font-variant-numeric:tabular-nums; }
  /* Ebenen + Zoom links */
  .eb-lvl { position:absolute; left:14px; top:50%; transform:translateY(-50%); display:flex; flex-direction:column; align-items:center; gap:6px; padding:7px; }
  .eb-lb { width:46px; height:46px; border:0; border-radius:13px; cursor:pointer; color:#fff; display:grid; place-items:center; background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.03)); box-shadow:inset 0 0 0 1px rgba(255,255,255,.08); }
  .eb-lb:active { transform:scale(.95); }
  .eb-lsep { width:28px; height:1px; background:rgba(255,255,255,.14); margin:2px 0; }
  .eb-ll { display:flex; flex-direction:column; align-items:center; gap:1px; padding:4px 0; min-width:46px; }
  .eb-ll .eb-ui { width:18px; height:18px; opacity:.7; } .eb-ll b { font:850 17px var(--font); font-variant-numeric:tabular-nums; } .eb-ll small { font:700 10px var(--font); opacity:.6; text-transform:uppercase; letter-spacing:.5px; }
  .eb-lvl.deep .eb-ll .eb-ui { color:#7fd0ff; opacity:1; } .eb-lvl.deep .eb-ll b { color:#7fd0ff; }
  /* Kunden, Abschnitte, Bestätigung */
  .eb-custb { position:relative; } .eb-cb { position:absolute; right:-3px; top:-3px; min-width:19px; height:19px; padding:0 5px; box-sizing:border-box; border-radius:10px; background:#4fb3ff; color:#06233a; font:850 11.5px/19px var(--font); text-align:center; }
  .eb-custb.ring .eb-ui { animation:ebring 1.6s infinite; transform-origin:50% 15%; } .eb-custb.ready .eb-cb { background:#5fd07a; color:#06331a; }
  @keyframes ebring { 0%,60%,100% { transform:rotate(0); } 10% { transform:rotate(16deg); } 20% { transform:rotate(-14deg); } 30% { transform:rotate(10deg); } 40% { transform:rotate(-6deg); } }
  .eb-cnew { position:absolute; right:14px; top:76px; z-index:4; display:flex; align-items:center; gap:11px; padding:10px 14px 10px 10px; cursor:pointer; max-width:340px; animation:ebcin .5s cubic-bezier(.2,1.3,.4,1); transition:opacity .5s, transform .5s; box-shadow:inset 0 0 0 1.5px #4fb3ff, 0 12px 30px rgba(0,0,0,.35); }
  .eb-cnew.out { opacity:0; transform:translateX(30px); }
  @keyframes ebcin { from { transform:translateX(120%); opacity:0; } }
  .eb-cnew small { display:block; font:800 10.5px var(--font); color:#7fd0ff; text-transform:uppercase; letter-spacing:.6px; } .eb-cnew b { font:850 15px var(--font); }
  .eb-cw { display:flex; align-items:center; gap:5px; font:700 13px var(--font); margin-top:3px; opacity:.9; }
  .eb-cgo { font:800 12.5px var(--font); padding:7px 10px; border-radius:10px; background:#4fb3ff; color:#06233a; white-space:nowrap; }
  .eb-avw { width:46px; height:46px; flex:none; } .eb-avw.big { width:72px; height:72px; } .eb-av { width:100%; height:100%; display:block; border-radius:50%; box-shadow:0 0 0 2px rgba(255,255,255,.25); }
  .eb-avb { padding:0 !important; background:none !important; box-shadow:none !important; }
  .eb-say { font-style:italic; opacity:.82 !important; }
  .eb-want { display:flex; align-items:center; gap:8px; font:750 14px var(--font); } .eb-want b { font-variant-numeric:tabular-nums; } .eb-want span { opacity:.7; }
  .eb-newc { animation:ebglow 1.8s infinite; } @keyframes ebglow { 50% { box-shadow:inset 0 0 0 2px #4fb3ff, 0 0 22px -6px #4fb3ff; } }
  .eb-ph, .eb-tabs, .eb-cap { flex-shrink:0; }
  .eb-bpick { grid-column:1/-1; display:flex; gap:8px; flex-wrap:wrap; }
  .eb-bpb { display:flex; flex-direction:column; align-items:center; gap:2px; padding:6px 8px 4px; border-radius:12px; border:1px solid rgba(255,255,255,.1); background:rgba(255,255,255,.04); color:inherit; cursor:pointer; font:700 11px var(--font); }
  .eb-bpb svg { width:34px; height:34px; }
  .eb-bpb.on { border-color:#ffc93d; background:rgba(255,201,61,.14); box-shadow:0 0 0 1px #ffc93d inset; }
  .eb-bpb small { opacity:.75; }
  .eb-sec { grid-column:1/-1; font:800 12px var(--font); text-transform:uppercase; letter-spacing:.8px; opacity:.55; padding:6px 2px 0; }
  .eb-stp .eb-say { font:600 16px/1.45 var(--font); opacity:1; margin:2px 0; }
  .eb-stn { font-style:italic; }
  .eb-stc { opacity:.45; font:700 11px var(--font); }
  .eb-stch { display:grid; gap:8px; }
  .eb-stl { background:none; border:0; color:inherit; opacity:.55; font:600 12.5px var(--font); cursor:pointer; padding:4px; }
  .eb-conf { position:absolute; inset:0; z-index:8; background:rgba(4,7,14,.6); display:grid; place-items:center; padding:16px; animation:ebfade .15s; }
  .eb-confp { width:min(420px,100%); padding:20px; gap:12px; } .eb-confp h3 { margin:0; font:850 20px var(--font); } .eb-confp p { margin:0; opacity:.75; font:500 14px/1.4 var(--font); }
  .eb-celeb { position:absolute; inset:0; z-index:7; display:grid; place-items:center; pointer-events:none; }
  .eb-celc { display:flex; flex-direction:column; align-items:center; gap:6px; padding:22px 30px; position:relative; animation:ebcel 1.9s ease forwards; box-shadow:inset 0 0 0 2px #5fd07a, 0 20px 60px rgba(0,0,0,.5); }
  .eb-celc > b { font:850 26px var(--font); } .eb-celc > span { opacity:.75; font:650 14px var(--font); }
  .eb-chk { position:absolute; left:50%; top:76px; margin-left:18px; width:30px; height:30px; border-radius:50%; background:#2fae58; display:grid; place-items:center; box-shadow:0 0 0 3px #121621; } .eb-chk .eb-ui { width:20px; height:20px; color:#fff; stroke-width:3; }
  @keyframes ebcel { 0% { transform:scale(.6); opacity:0; } 15% { transform:scale(1.06); opacity:1; } 25% { transform:scale(1); } 80% { opacity:1; transform:scale(1); } 100% { opacity:0; transform:scale(.95) translateY(-20px); } }
  .eb-cfly { position:absolute; left:50%; top:50%; width:18px; height:18px; animation:ebfly 1.1s cubic-bezier(.2,.8,.3,1) forwards; opacity:0; }
  @keyframes ebfly { 0% { transform:translate(-50%,-50%) scale(.4); opacity:0; } 15% { opacity:1; } 100% { transform:translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1); opacity:0; } }
  /* Erfolge, Skins, Autoverkauf */
  .eb-ban2 { position:absolute; left:50%; top:70px; z-index:6; transform:translateX(-50%); display:flex; align-items:center; gap:14px; padding:12px 22px 12px 12px; border-radius:20px; background:linear-gradient(180deg,#3a2c08,#1c1606); box-shadow:inset 0 0 0 2px #ffd23a, 0 18px 40px rgba(0,0,0,.45), 0 0 40px -6px rgba(255,210,58,.6); animation:ebbin .55s cubic-bezier(.2,1.4,.4,1); transition:opacity .45s, transform .45s; pointer-events:none; max-width:calc(100% - 40px); }
  .eb-ban2.out { opacity:0; transform:translate(-50%,-20px); }
  @keyframes ebbin { from { transform:translate(-50%,-30px) scale(.8); opacity:0; } }
  .eb-bani { width:52px; height:52px; border-radius:15px; flex:none; display:grid; place-items:center; background:radial-gradient(circle at 40% 35%,#fff3b0,#ffc21a 55%,#b37200); color:#2a1700; box-shadow:0 0 18px rgba(255,210,58,.7); } .eb-bani .eb-ui { width:30px; height:30px; } .eb-bani .eb-bic { width:46px; height:46px; }
  .eb-ban2 small { display:block; font:800 11px var(--font); text-transform:uppercase; letter-spacing:.8px; color:#ffd23a; } .eb-ban2 b { font:850 17px var(--font); }
  .eb-skins { grid-column:1/-1; display:flex; flex-wrap:wrap; gap:8px; }
  .eb-skin { position:relative; width:62px; height:62px; border-radius:16px; padding:6px; box-sizing:border-box; background:rgba(255,255,255,.05); box-shadow:inset 0 0 0 1px rgba(255,255,255,.07); }
  .eb-skin .eb-bic { filter:grayscale(1) brightness(.5); } .eb-skin.got { background:radial-gradient(circle at 50% 40%,rgba(255,210,58,.35),rgba(255,255,255,.04) 70%); box-shadow:inset 0 0 0 1.5px #ffd23a; } .eb-skin.got .eb-bic { filter:drop-shadow(0 2px 6px rgba(255,210,58,.6)); }
  .eb-skin i { position:absolute; inset:0; display:grid; place-items:center; } .eb-skin i .eb-ui { width:20px; height:20px; opacity:.8; }
  .eb-skinb { height:42px; justify-content:flex-start; background:rgba(255,210,58,.1); box-shadow:inset 0 0 0 1px rgba(255,210,58,.35); } .eb-skinb.on { background:linear-gradient(180deg,rgba(255,224,122,.3),rgba(242,165,28,.2)); box-shadow:inset 0 0 0 1.5px #ffd23a; }
  .eb-sw2 { width:28px; height:28px; display:block; } .eb-skinh { font:600 11.5px/1.3 var(--font); opacity:.5; }
  .eb-100 { position:absolute; right:12px; top:12px; z-index:1; padding:4px 9px; border-radius:9px; background:#ffd23a; color:#2a1700; font:850 12px var(--font); font-style:normal; }
  .eb-sellrow { display:flex; gap:8px; } .eb-sellrow .eb-sell { flex:1; }
  .eb-auto { width:64px; flex:none; border:0; border-radius:16px; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:5px; color:#fff; font:800 11px var(--font); background:rgba(12,16,26,.66); box-shadow:inset 0 0 0 1px rgba(255,255,255,.1); }
  .eb-tg { width:34px; height:18px; border-radius:9px; background:rgba(255,255,255,.18); position:relative; transition:background .2s; } .eb-tg::after { content:''; position:absolute; left:2px; top:2px; width:14px; height:14px; border-radius:50%; background:#fff; transition:left .2s; }
  .eb-auto.on .eb-tg { background:#2fae58; } .eb-auto.on .eb-tg::after { left:18px; } .eb-auto.on { color:#8ff0aa; }
  /* ---------- Android-/Handy-Modus (nur .eb.mobile) ---------- */
  .eb-hset { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:10px 12px; border-radius:14px; background:rgba(255,255,255,.05); }
  .eb-seg2 { display:flex; gap:4px; padding:4px; border-radius:12px; background:rgba(0,0,0,.3); } .eb-seg2 button { border:0; border-radius:9px; padding:8px 12px; background:transparent; color:#fff; font:750 13.5px var(--font); cursor:pointer; } .eb-seg2 button.on { background:#fff; color:#141824; }
  .eb-menub { display:none; }
  .eb-mmenu { position:absolute; right:10px; top:60px; z-index:6; display:flex; flex-direction:column; padding:6px; min-width:220px; animation:ebfade .15s; }
  .eb-mi { display:flex; align-items:center; gap:12px; height:48px; padding:0 12px; border:0; border-radius:12px; background:transparent; color:#fff; font:700 15px var(--font); text-align:left; cursor:pointer; } .eb-mi:active { background:rgba(255,255,255,.08); }
  .eb.mobile .eb-menub { display:grid; }
  .eb.mobile .eb-tr > .eb-ib:not(.eb-menub):not(.eb-custb) { display:none; }
  .eb.mobile .eb-tl { left:10px; top:10px; gap:6px; } .eb.mobile .eb-tr { right:10px; top:10px; gap:6px; }
  .eb.mobile .eb-who { display:none; }
  .eb.mobile .eb-cash { height:42px; padding:0 13px 0 9px; } .eb.mobile .eb-cash .eb-coin { width:22px; height:22px; } .eb.mobile .eb-cash b { font-size:19px; }
  .eb.mobile .eb-mc { min-width:0; width:150px; padding:7px 10px 8px; } .eb.mobile .eb-mcs { display:none; } .eb.mobile .eb-mch { font-size:12.5px; margin-bottom:5px; }
  .eb.mobile .eb-ib { width:44px; height:44px; } .eb.mobile .eb-shop { height:44px; padding:0 13px; font-size:15px; }
  .eb.mobile .eb-shop .eb-ui { width:22px; height:22px; }
  .eb.mobile .eb-lvl { left:auto; right:8px; top:46%; padding:5px; gap:4px; } .eb.mobile .eb-lvl .eb-lb { width:40px; height:40px; } .eb.mobile .eb-lvl .eb-lb:nth-child(-n+2), .eb.mobile .eb-lsep { display:none; } .eb.mobile .eb-ll { min-width:40px; padding:2px 0; } .eb.mobile .eb-ll .eb-ui { display:none; }
  .eb.mobile .eb-hot { left:6px; right:6px; bottom:8px; transform:none; max-width:none; align-items:stretch; gap:5px; }
  .eb.mobile .eb-selname { align-self:center; padding:4px 12px; font-size:12.5px; } .eb.mobile .eb-selname small { font-size:11.5px; }
  .eb.mobile .eb-slots { padding:5px; gap:5px; justify-content:flex-start; } .eb.mobile .eb-slot { width:50px; height:50px; padding:5px; border-radius:13px; }
  .eb.mobile .eb-bl { left:8px; bottom:180px; width:auto; flex-direction:row; align-items:stretch; gap:6px; }
  .eb.mobile .eb-bag { padding:7px 10px; gap:4px; min-width:112px; } .eb.mobile .eb-bagh { font-size:12.5px; } .eb.mobile .eb-bagh .eb-ui { width:16px; height:16px; } .eb.mobile .eb-bagh b { display:none; }
  .eb.mobile .eb-seg { height:5px; } .eb.mobile .eb-ores { display:none; }
  .eb.mobile .eb-sell { height:auto; min-height:44px; padding:0 12px; font-size:14px; } .eb.mobile .eb-sell > span:first-child { display:none; }
  .eb.mobile .eb-auto { width:50px; border-radius:13px; }
  .eb.mobile .eb-pw { right:8px; bottom:118px; flex-direction:row; padding:5px; gap:5px; } .eb.mobile .eb-pb { width:44px; height:44px; border-radius:12px; } .eb.mobile .eb-pb .eb-ui { width:22px; height:22px; } .eb.mobile .eb-pb .k { display:none; }
  .eb.mobile .eb-toast { top:110px; max-width:calc(100% - 24px); font-size:13.5px; padding:9px 14px 9px 10px; }
  .eb.mobile .eb-badges { top:110px; } .eb.mobile .eb-cnew { top:110px; right:8px; left:8px; max-width:none; }
  .eb.mobile .eb-ban2 { top:110px; width:calc(100% - 24px); box-sizing:border-box; } .eb.mobile .eb-ban2 b { font-size:14.5px; }
  .eb.mobile .eb-ov { padding:0; } .eb.mobile .eb-panel { width:100%; height:100%; max-height:none; border-radius:0; }
  .eb.mobile .eb-list { grid-template-columns:1fr; padding:8px 10px 24px; gap:10px; } .eb.mobile .eb-tabs { margin:8px 10px 0; } .eb.mobile .eb-tab { padding:8px 11px; font-size:13.5px; } .eb.mobile .eb-pt small { display:none; }
  .eb.mobile .eb-ph { padding:12px 10px 2px 12px; } .eb.mobile .eb-ph .bi { display:none; } .eb.mobile .eb-cashs b { font-size:17px; }
  .eb.mobile .eb-help { padding:14px; font-size:14px; }
  /* Handy-Überarbeitung 2.94: kompakte Meldungen und Erfolge, HUD in einer Zeile unten */
  .eb-achc { gap:8px; } .eb-achr { display:flex; align-items:center; gap:6px; font:850 15px var(--font); color:#ffd23a; }
  .eb.mobile .eb-ban2 { top:104px; width:auto; max-width:calc(100% - 28px); gap:9px; padding:6px 14px 6px 6px; border-radius:14px; }
  .eb.mobile .eb-bani { width:30px; height:30px; border-radius:9px; } .eb.mobile .eb-bani .eb-ui { width:17px; height:17px; } .eb.mobile .eb-bani .eb-bic { width:26px; height:26px; }
  .eb.mobile .eb-ban2 small { font-size:9.5px; letter-spacing:.5px; } .eb.mobile .eb-ban2 b { display:block; font-size:12.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .eb.mobile .eb-toast { top:150px; } .eb.mobile .eb-badges { top:150px; }
  .eb.mobile .eb-updt { top:196px; gap:8px; padding:6px 6px 6px 6px; border-radius:14px; } .eb.mobile .eb-updt .ic { width:36px; height:36px; border-radius:10px; } .eb.mobile .eb-updt .ic .eb-bic { width:30px; height:30px; }
  .eb.mobile .eb-updt small { font-size:9.5px; } .eb.mobile .eb-updt b { font-size:13px; white-space:nowrap; } .eb.mobile .eb-updt .eb-btn { padding:0 11px; font-size:13px; }
  .eb.mobile .eb-achc { flex-direction:row; align-items:center; gap:10px; padding:9px 12px; border-radius:14px; }
  .eb.mobile .eb-achc .eb-ih { flex:1; min-width:0; gap:10px; } .eb.mobile .eb-achc .eb-ih .bi { width:34px; height:34px; border-radius:10px; padding:5px; }
  .eb.mobile .eb-achc .eb-ih h4 { font-size:14px; } .eb.mobile .eb-achc .eb-ih small { font-size:11.5px; line-height:1.3; } .eb.mobile .eb-achr { flex:none; font-size:13.5px; }
  .eb.mobile .eb-skins { gap:6px; } .eb.mobile .eb-skin { width:46px; height:46px; border-radius:12px; padding:4px; }
  .eb.mobile .eb-hot { left:50%; right:auto; transform:translateX(-50%); bottom:10px; max-width:calc(100% - 200px); align-items:center; gap:4px; }
  .eb.mobile .eb-selname { flex-direction:column; gap:0; padding:3px 10px; font-size:11.5px; line-height:1.25; text-align:center; white-space:nowrap; }
  .eb.mobile .eb-slots { padding:5px; gap:5px; } .eb.mobile .eb-slot.eb-swap { min-width:50px; padding:4px 6px; }
  .eb.mobile .eb-bl { left:8px; bottom:10px; width:104px; flex-direction:column; gap:6px; }
  .eb.mobile .eb-bag { min-width:0; padding:7px 9px; } .eb.mobile .eb-sellrow { gap:5px; } .eb.mobile .eb-sell { min-height:44px; padding:0 8px; font-size:13.5px; } .eb.mobile .eb-auto { width:44px; flex:none; }
  .eb.mobile .eb-pw { right:8px; bottom:10px; flex-direction:column; }
  .eb.mobile .eb-upviz { width:84px; height:84px; } .eb.mobile .eb-uphero { margin:10px 10px 4px; padding:12px; gap:10px; } .eb.mobile .eb-upgrid { padding:6px 10px 4px; gap:8px; } .eb.mobile .eb-uph { padding:16px 16px 14px; }
  /* Handy quer: wenig Höhe → Leiste unten, Rucksack links, Power-ups rechts als Spalte */
  @media (orientation: landscape) {
    .eb.mobile .eb-hot { left:50%; right:auto; transform:translateX(-50%); max-width:calc(100% - 300px); bottom:6px; } .eb.mobile .eb-selname { display:none; }
    .eb.mobile .eb-bl { bottom:8px; flex-direction:column; } .eb.mobile .eb-pw { bottom:8px; flex-direction:column; } .eb.mobile .eb-pw .eb-pb { width:40px; height:40px; }
    .eb.mobile .eb-lvl { right:auto; left:8px; top:60px; transform:none; } .eb.mobile .eb-mc { display:none; }
    .eb.mobile .eb-toast, .eb.mobile .eb-badges, .eb.mobile .eb-cnew, .eb.mobile .eb-ban2 { top:60px; } .eb.mobile .eb-cnew { left:auto; max-width:340px; }
  }  @media (orientation: landscape) {
    .eb.mobile .eb-ban2 { top:58px; max-width:360px; } .eb.mobile .eb-toast, .eb.mobile .eb-badges { top:100px; } .eb.mobile .eb-updt { top:8px; max-width:calc(100% - 330px); }
    .eb.mobile .eb-hot { max-width:calc(100% - 300px); bottom:6px; }
    .eb.mobile .eb-bl { bottom:8px; width:112px; } .eb.mobile .eb-pw { bottom:8px; }
    .eb.mobile .eb-list { grid-template-columns:1fr 1fr; }
    .eb.mobile .eb-cap { display:none; } .eb.mobile .eb-ph { padding:6px 10px 0 12px; } .eb.mobile .eb-tabs { margin-top:4px; } .eb.mobile .eb-tab { padding:6px 10px; }
    .eb.mobile .eb-uphero { flex-direction:row; text-align:left; } .eb.mobile .eb-upviz { width:70px; height:70px; } .eb.mobile .eb-upgrid { grid-template-columns:repeat(3,1fr); }
    .eb.mobile .eb-achc .eb-ih small { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  }

  /* HUD: Spieler + farbige Power-up-Symbole */
  .eb-who { display:flex; align-items:center; gap:8px; height:34px; padding:0 13px 0 6px; border-radius:12px; font:750 13.5px var(--font); }
  .eb-who i { width:24px; height:24px; border-radius:8px; display:grid; place-items:center; font:850 12px var(--font); color:#fff; box-shadow:inset 0 1px 0 rgba(255,255,255,.35); }
  .eb-pb .eb-ui { color:var(--c,#fff); filter:drop-shadow(0 0 6px color-mix(in srgb, var(--c,#fff) 45%, transparent)); }
  .eb-pb.on .eb-ui { color:#2a1700; filter:none; }
  .eb-badge .eb-ui { color:var(--c,var(--gold)); }
  @media (max-width:600px) { .eb-list { grid-template-columns:1fr; } .eb-pt small { display:none; } }
  /* =====================================================================
     3.0 – Voxel-HUD: Pixel-Kanten (eine Stufe --u), klare Flächen, Pixel-Schrift für Überschriften, Zahlen und Knöpfe.
     Lange Texte bleiben in der normalen, gut lesbaren Schrift (--bf).
     ===================================================================== */
  @font-face { font-family:'Jersey 15'; font-weight:100 900; font-display:swap; size-adjust:112%; src:url(vendor/fonts/jersey-15-latin-400-normal.woff2) format('woff2'); }
  .eb { --u:3px; --bf:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,sans-serif; --font:'Jersey 15',var(--bf); --ol:#0a0d15; --p1:#262e44; --p2:#1b2133; --hi:#46536f; --lo:#121726; --gold:#ffd84a;
    --pix:polygon(var(--u) 0,calc(100% - var(--u)) 0,calc(100% - var(--u)) var(--u),100% var(--u),100% calc(100% - var(--u)),calc(100% - var(--u)) calc(100% - var(--u)),calc(100% - var(--u)) 100%,var(--u) 100%,var(--u) calc(100% - var(--u)),0 calc(100% - var(--u)),0 var(--u),var(--u) var(--u)); }
  .eb *:not(.eb-bh):not(.eb-bh *) { border-radius:0 !important; }
  .eb p, .eb-help, .eb-cap, .eb-say, .eb-skinh, .eb small, .eb-toast > span:last-child, .eb-delta span, .eb-want span { font-family:var(--bf) !important; }
  .eb-ui, .eb-bic, .eb-av { image-rendering:pixelated; } .eb-ui { width:24px; height:24px; } .eb-av { box-shadow:none; }
  .eb-coin { background:url(${iconURL('coin')}) center/100% 100% no-repeat; box-shadow:none; image-rendering:pixelated; width:24px; height:24px; } .eb-coin.s { width:18px; height:18px; }
  .eb-sw { width:22px; height:22px; background:center/100% 100% no-repeat; box-shadow:none; image-rendering:pixelated; }
  /* Flächen */
  :where(.eb-g) { position:relative; }
  .eb-g { background:none; -webkit-backdrop-filter:none; backdrop-filter:none; box-shadow:none; isolation:isolate; }
  .eb-g::before { content:''; position:absolute; inset:0; z-index:-1; clip-path:var(--pix); background:linear-gradient(180deg,var(--p1),var(--p2)); opacity:.94;
    box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 var(--hi), inset 0 calc(var(--u)*-2) 0 0 var(--lo); }
  .eb-btn, .eb-shop, .eb-sell, .eb-slot, .eb-pb, .eb-lb, .eb-x, .eb-auto, .eb-cgo, .eb-skinb, .eb-bpb { clip-path:var(--pix); --f:#3a4663; --fh:#5b6b90; --fl:#262f47;
    background:var(--f); color:#fff; border:0; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 var(--fh), inset 0 calc(var(--u)*-2) 0 0 var(--fl); text-shadow:none; }
  .eb-btn.gold, .eb-shop { --f:#ffc52e; --fh:#fff0a0; --fl:#c47f12; color:#2a1700; } .eb-btn.green, .eb-sell { --f:#3fc463; --fh:#9bf5ae; --fl:#1f7a3b; color:#fff; } .eb-btn.danger { --f:#e8434f; --fh:#ff9aa0; --fl:#961f2b; }
  .eb-btn.line { --f:#232b40; --fh:#3a4663; --fl:#171d2d; background:var(--f); box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 var(--fh), inset 0 calc(var(--u)*-2) 0 0 var(--fl); } .eb-btn.need { --f:#2a3246; --fh:#3b455e; --fl:#1c2232; background:var(--f); opacity:.75; }
  .eb-btn, .eb-sell, .eb-shop { font-weight:700; letter-spacing:.2px; } .eb-btn.green, .eb-sell { text-shadow:0 2px 0 rgba(0,0,0,.35); }
  .eb-btn { height:48px; font-size:17px; } .eb-btn .eb-ui { width:20px; height:20px; }
  @media (hover:hover) { .eb-btn:not(:disabled):hover, .eb-shop:hover, .eb-sell:not(:disabled):hover, .eb-pb:hover, .eb-lb:hover, .eb-slot:hover, .eb-x:hover, .eb-ib:hover { filter:brightness(1.12); } }
  .eb-btn:not(:disabled):active, .eb-sell:active, .eb-shop:active, .eb-pb:active, .eb-lb:active, .eb-slot:active, button.eb-ib:active { transform:translateY(2px); filter:brightness(.92); }
  .eb button:focus-visible { outline:3px solid #fff; outline-offset:-6px; }
  /* oben */
  .eb-tl { gap:6px; } .eb-who { height:38px; padding:0 14px 0 8px; font-size:16px; } .eb-who i { width:24px; height:24px; clip-path:var(--pix); --u:2px; font-size:14px; box-shadow:none; }
  .eb-cash { height:54px; padding:0 20px 0 12px; } .eb-cash .eb-coin { width:32px; height:32px; } .eb-cash b { font-size:30px; font-weight:700; letter-spacing:0; text-shadow:0 3px 0 rgba(0,0,0,.45); }
  .eb-plus { font-size:20px; }
  .eb-mc { padding:12px 14px 13px; min-width:226px; } .eb-mch { font-size:18px; font-weight:700; } .eb-dot { width:24px; height:24px; background:center/100% 100% no-repeat; image-rendering:pixelated; box-shadow:none; } .eb-mcs { margin:6px 0 7px; font-family:var(--bf); }
  .eb-bar { height:12px; padding:3px; box-sizing:border-box; background:var(--ol); position:relative; } .eb-bar i, .eb-item .eb-bar i { background:linear-gradient(180deg,#ffe98a 0 34%,#ffb52e 34% 70%,#d9801a 70%); }
  .eb-item .eb-bar i { background:linear-gradient(180deg,color-mix(in srgb,var(--c) 55%,#fff) 0 34%,var(--c) 34% 70%,color-mix(in srgb,var(--c) 65%,#000) 70%); }
  .eb-bar::after { content:''; position:absolute; inset:3px; background:repeating-linear-gradient(90deg,transparent 0 8px,var(--ol) 8px 10px); pointer-events:none; }
  .eb-tr { gap:6px; } .eb-ib { width:54px; height:54px; } .eb-ib .eb-ui { width:32px; height:32px; }
  .eb-shop { height:54px; padding:0 20px 0 14px; font-size:21px; } .eb-shop .eb-ui { width:32px; height:32px; } .eb-shop.new::after { right:7px; top:9px; width:10px; height:10px; box-shadow:0 0 0 2px #7a1420; }
  .eb-cb, .eb-tc, .eb-pb .n, .eb-slot .n { font-weight:700; }
  .eb-cb { background:#ff5148; color:#fff; font-size:14px; box-shadow:0 0 0 2px var(--ol); }
  .eb-badge { height:36px; padding:0 14px 0 9px; font-size:16px; } .eb-badge .eb-ui { width:22px; height:22px; } .eb-badges { top:80px; }
  /* unten links */
  .eb-bl { width:262px; gap:6px; } .eb-bag { padding:12px 13px 13px; gap:9px; } .eb-bagh { font-size:18px; font-weight:700; } .eb-bagh .eb-ui { width:26px; height:26px; opacity:1; } .eb-bagh span { font-size:16px; opacity:.9; }
  .eb-seg { height:14px; gap:2px; padding:3px; background:var(--ol); box-sizing:border-box; } .eb-seg i { background:#232b40; } .eb-seg i.on { background:linear-gradient(180deg,#c4f2ff 0 34%,#4fb3ff 34% 70%,#2470c4 70%); } .eb-bag.full .eb-seg i.on { background:linear-gradient(180deg,#ffb3a8 0 34%,#ff5148 34% 70%,#b8283a 70%); }
  .eb-bag.full { animation:none; } .eb-bag.full::before { animation:ebfull3 .9s steps(2) infinite; } @keyframes ebfull3 { 50% { box-shadow:inset 0 0 0 var(--u) #ff5148, inset 0 calc(var(--u)*2) 0 0 #ffb3a8, inset 0 calc(var(--u)*-2) 0 0 #7a1420; } }
  .eb-chip { background:var(--ol); padding:3px 9px 3px 4px; font-size:15px; font-weight:700; gap:5px; clip-path:var(--pix); --u:2px; } .eb-ores:empty::before { font-family:var(--bf); }
  .eb-sell { height:56px; font-size:21px; } .eb-sell .eb-coin { width:26px; height:26px; } .eb-sell:disabled { --f:#4a5468; --fh:#66718a; --fl:#333b4c; filter:none; opacity:.8; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 var(--fh), inset 0 calc(var(--u)*-2) 0 0 var(--fl); }
  .eb-auto { width:66px; font-size:14px; font-weight:700; } .eb-tg { background:var(--ol); height:20px; } .eb-tg::after { top:3px; left:3px; } .eb-auto.on .eb-tg::after { left:17px; }
  /* unten Mitte */
  .eb-hot { gap:5px; } .eb-selname { padding:8px 16px; font-size:18px; font-weight:700; } .eb-selname small { font-weight:650; }
  .eb-slots { padding:9px; gap:6px; overflow:visible; } .eb-slot { width:68px; height:68px; padding:10px; } .eb-slot.sel { transform:none; --f:color-mix(in srgb,var(--c) 30%,#1b2133); --fh:color-mix(in srgb,var(--c) 75%,#fff); --fl:color-mix(in srgb,var(--c) 45%,#0a0d15); background:var(--f); box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) var(--c); }
  .eb-slot .n, .eb-pb .n { right:7px; bottom:7px; min-width:18px; height:18px; padding:0 4px; font-size:15px; line-height:18px; background:var(--ol); color:#fff; } .eb-pb.zero .n { background:var(--ol); color:#8591a3; }
  .eb-slot.eb-swap { min-width:78px; } .eb-slot.eb-swap .eb-ui { width:32px; height:32px; } .eb-slot.eb-swap small { font-family:var(--font) !important; font-size:13px; opacity:1; }
  .eb-cd { inset:var(--u); background:linear-gradient(0deg,rgba(6,8,14,.78) var(--p,0%),transparent 0); font-size:22px; font-weight:700; }
  .eb-drx { width:68px; height:68px; clip-path:var(--pix); background:var(--ol); box-shadow:none; font-size:14px; font-weight:700; color:#bfe9ff; } .eb-drx::before { inset:var(--u); background:linear-gradient(0deg,#2b7fc4 var(--p,0%),#1b2133 0); } .eb-drx .eb-ui { width:32px; height:32px; } .eb-drx small { font-family:var(--font) !important; font-size:14px; text-shadow:0 2px 0 #000; }
  .eb-drx.full { animation:ebdrx3 .7s steps(2) infinite; } .eb-drx.full::before { background:#2b9be0; } @keyframes ebdrx3 { 50% { background:#fff; } } .eb-drx.on { background:#ffd84a; } .eb-drx.on::before { background:linear-gradient(0deg,#d9801a var(--p,0%),#3a2408 0); }
  .eb-slot.ready { animation:none; } .eb-slot.ready .eb-bic { animation:ebrd .4s steps(4); } @keyframes ebrd { 50% { transform:scale(1.25); } }
  .eb-tele { display:none; align-items:center; gap:10px; padding:8px 14px 8px 9px; white-space:nowrap; } .eb-tele.on { display:flex; } .eb-tele::before { opacity:1; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #ff8a3c; } .eb-tele.end::before { box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #4fd672; }
  .eb-tele .sp .eb-ui { width:36px; height:36px; animation:ebtele .16s steps(2) infinite; } .eb-tele.end .sp .eb-ui { animation:none; } @keyframes ebtele { 50% { transform:translate(1px,2px); } } .eb-tele small { display:block; font-size:11.5px; font-weight:750; color:#ffbe8a; margin-bottom:2px; } .eb-tele.end small { color:#8ff0aa; }
  .eb-tele .r { display:flex; align-items:center; gap:5px; font-size:17px; } .eb-tele .r .eb-ui { width:20px; height:20px; } .eb-tele .r b { min-width:30px; font-weight:700; margin-right:5px; }
  /* rechts und links */
  .eb-pw { padding:9px; gap:5px; } .eb-pb { width:60px; height:60px; } .eb-pb .eb-ui { width:36px; height:36px; color:inherit; filter:none; margin:-4px 0 0 -4px; } .eb-pb .k { left:8px; top:6px; font-size:13px; opacity:.9; text-shadow:0 1px 0 #000; z-index:1; }
  .eb-pb .n { background:#ffd84a; color:#2a1700; } .eb-pb.on { --f:#ffc52e; --fh:#fff0a0; --fl:#c47f12; background:var(--f); box-shadow:inset 0 0 0 var(--u) #fff, inset 0 calc(var(--u)*2) 0 0 var(--fh), inset 0 calc(var(--u)*-2) 0 0 var(--fl); } .eb-pb.on .eb-ui { filter:none; } .eb-pb.zero { opacity:1; } .eb-pb.zero .eb-ui { filter:grayscale(1) brightness(.6); } .eb-pb.cool .eb-ui { opacity:.6; } .eb-pb .eb-cd { font-size:21px; }
  .eb-lvl { padding:9px; gap:5px; } .eb-lb { width:48px; height:48px; } .eb-lb .eb-ui { width:28px; height:28px; } .eb-lsep { height:3px; background:var(--ol); } .eb-ll .eb-ui { width:26px; height:26px; opacity:1; } .eb-ll b { font-size:22px; font-weight:700; }
  .eb-toast { padding:12px 20px 12px 13px; font-size:15px; } .eb-toast .ic .eb-ui { width:30px; height:30px; } .eb-ft { font-weight:700; font-size:20px; text-shadow:2px 0 0 #0a0d15,-2px 0 0 #0a0d15,0 2px 0 #0a0d15,0 -2px 0 #0a0d15,0 4px 0 rgba(0,0,0,.4); }
  .eb-find { box-shadow:none; font-size:17px; padding:9px 16px; bottom:172px; } .eb-find .eb-ui { width:26px; height:26px; }
  /* Fenster */
  .eb-ov { background:rgba(5,8,16,.62); -webkit-backdrop-filter:none; backdrop-filter:none; } .eb-panel { --u:4px; clip-path:var(--pix); background:#1b2133; padding:8px; box-sizing:border-box; box-shadow:inset 0 0 0 4px var(--ol), inset 0 0 0 8px #3a4663; animation:ebin3 .16s steps(4); } @keyframes ebin3 { from { transform:translateY(16px); opacity:0; } }
  .eb-panel:not(.eb-upd):not(.eb-confp) { height:min(720px,100%); }
  .eb svg { position:static; } .eb-help > * { flex-shrink:0; } .eb .eb-g::before { pointer-events:none; }
  .eb-titel { position:absolute; inset:0; z-index:40; background:#05070a; display:grid; place-content:center; text-align:center; padding:24px; opacity:0; transition:opacity .7s; } .eb-titel.on { opacity:1; } .eb-titel h2 { margin:0; font:400 clamp(26px,5.4vw,58px)/1.05 var(--font); color:#ffd25a; } .eb-titel p { margin:14px 0 0; font:400 clamp(16px,2.2vw,22px)/1.3 var(--font); color:#cfe3d6; }
  .eb-bubs { position:absolute; inset:0; overflow:hidden; pointer-events:none; }
  .eb-bub { position:absolute; left:0; top:0; will-change:transform; } .eb-bub span { position:absolute; bottom:7px; transform:translateX(-50%); white-space:nowrap; padding:5px 9px 4px; font:400 17px/1.1 var(--font); color:#14181f; background:#fff; box-shadow:0 0 0 2px #14181f, 0 4px 0 1px rgba(0,0,0,.35); }
  .eb-bub span::after { content:''; position:absolute; left:50%; bottom:-7px; width:8px; height:5px; margin-left:-4px; background:#fff; box-shadow:-2px 0 0 #14181f, 2px 0 0 #14181f, 0 2px 0 #14181f; }
  .eb-bub.loud span { background:#ffd23a; } .eb-bub.loud span::after { background:#ffd23a; } .eb.mobile .eb-bub span { font-size:15px; padding:4px 7px 3px; }
  .eb-tabs { overflow-y:hidden; flex-shrink:0; } .eb-upd .eb-upgrid { grid-auto-rows:max-content; } .eb-upd .eb-upit { display:flex; flex-direction:column; align-items:flex-start; } .eb-upd .eb-upit > svg { flex:none; }
  .eb-panel.eb-upd, .eb-panel.eb-confp { display:block; max-height:100%; overflow-y:auto; -webkit-overflow-scrolling:touch; overscroll-behavior:contain; touch-action:pan-y; } .eb-panel.eb-confp { height:auto !important; padding:22px !important; } .eb-upd .eb-upgrid { padding:8px 18px 4px; } .eb-upd .eb-uphero { margin:16px 18px 6px; } .eb.mobile .eb-upd .eb-upgrid { padding:6px 12px 4px; } .eb.mobile .eb-upd .eb-uphero { margin:12px 12px 6px; } .eb-panel.eb-confp > * + * { margin-top:12px; }   /* 3.1: Update-Log und Dialoge per Finger scrollbar */
  .eb-ph { padding:14px 14px 4px; } .eb-pt h3 { font-size:29px; font-weight:700; letter-spacing:0; } .eb-confp h3 { font-size:25px; font-weight:700; }
  .eb-ph .bi, .eb-ih .bi, .bi.s { --u:3px; clip-path:var(--pix); background:color-mix(in srgb,var(--c) 26%,#10141f) !important; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) color-mix(in srgb,var(--c) 80%,#000) !important; padding:9px; } .eb-ph .bi { width:54px; height:54px; } .eb-ih .bi { width:64px; height:64px; } .bi.s .eb-ui, .eb-ph .bi .eb-ui { width:100%; height:100%; filter:none; } .bi .eb-sw { width:100%; height:100%; }
  .bi.eb-avb { clip-path:none; padding:0; } .eb-avw { width:52px; height:52px; } .eb-avw.big { width:80px; height:80px; }
  .eb-cashs { height:48px; background:var(--ol); box-shadow:none; clip-path:var(--pix); } .eb-cashs b { font-size:24px !important; } .eb-cashs .eb-coin { width:26px !important; height:26px !important; } .eb-x { --u:3px; width:48px; height:48px; } .eb-x .eb-ui { width:24px; height:24px; }
  .eb-tabs { margin:10px 14px 0; padding:0; gap:4px; background:none; box-shadow:none; flex-wrap:wrap; } .eb-tab { clip-path:var(--pix); height:46px; padding:0 13px 0 10px; font-size:17px; font-weight:700; color:#c3ccd8; background:#262e44; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 #3a4663; } .eb-tab .eb-ui, .eb-tbi { width:24px; height:24px; } .eb-tab.on { background:#fff; color:#10141f; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*-2) 0 0 #b9c3d4; } .eb-tab:hover { background:#323c58; } .eb-tab.on:hover { background:#fff; }
  .eb-tc { height:20px; min-width:20px; font-size:14px; line-height:20px; }
  .eb-cap { padding:11px 18px 2px; opacity:.75; } .eb-sec { font-size:17px; font-weight:700; opacity:.85; color:#ffd84a; text-transform:none; letter-spacing:.3px; } .eb-list { padding:11px 14px 16px; }
  .eb-item { clip-path:var(--pix); background:linear-gradient(180deg,color-mix(in srgb,var(--c) 15%,#232b40),#1f263a 60%); padding:15px; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 calc(var(--u)*2) 0 0 color-mix(in srgb,var(--c) 45%,#2c3650), inset 0 calc(var(--u)*-2) 0 0 #141a29; } .eb-item:hover { transform:none; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) color-mix(in srgb,var(--c) 60%,#2c3650); }
  .eb-item.cur, .eb-item.cur:hover { box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #ffd84a; } .eb-item.eb-spc { box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) color-mix(in srgb,var(--c) 70%,#2c3650); }
  .eb-newc { animation:ebnew3 1s steps(2) infinite; } @keyframes ebnew3 { 50% { box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #4fb3ff; } }
  .eb-ih h4 { font-size:20px; font-weight:700; letter-spacing:0; } .eb-ih small { opacity:.72; } .eb-item p { font-size:13.5px; opacity:.8; }
  .eb-stats div { background:var(--ol); box-shadow:none; font-size:17px; font-weight:700; } .eb-stats small { font-weight:700; }
  .eb-delta b { font-size:20px; font-weight:700; } .eb-lvbar { background:var(--ol); padding:3px; gap:2px; } .eb-lvbar i { height:8px; background:#2c3650; } .eb-lvbar i.on { background:linear-gradient(180deg,color-mix(in srgb,var(--c) 50%,#fff) 0 40%,var(--c) 40%); }
  .eb-qty { right:14px; top:14px; background:var(--ol); box-shadow:none; font-size:17px; font-weight:700; } .eb-big b { font-size:28px; font-weight:700; } .eb-big .eb-coin { width:30px; height:30px; } .eb-want b { font-size:18px; font-weight:700; }
  .eb-skinb { --f:#4a3a10; --fh:#8a6a1c; --fl:#2c2208; background:var(--f) !important; } .eb-skinb.on { --f:#d99a1c; --fh:#ffe98a; --fl:#8a5a08; color:#2a1700; }
  .eb-mine { padding:6px 6px 0; } .eb-ban { height:104px; background:center/cover no-repeat; image-rendering:pixelated; justify-content:flex-start; padding:9px 12px; } .eb-ban::after { display:none; } .eb-ban b { font-size:25px; font-weight:700; text-shadow:2px 0 0 #0a0d15,-2px 0 0 #0a0d15,0 2px 0 #0a0d15,0 -2px 0 #0a0d15; } .eb-ban span { font-size:14px; font-weight:700; text-transform:none; text-shadow:1px 0 0 #0a0d15,-1px 0 0 #0a0d15,0 1px 0 #0a0d15,0 -1px 0 #0a0d15; opacity:1; } .eb-ban .lk { background:var(--ol); width:42px; height:42px; } .eb-ban .lk .eb-ui { width:28px; height:28px; } .eb-100 { font-size:16px; font-weight:700; }
  .eb-skin { width:70px; height:70px; clip-path:var(--pix); background:#141a29; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #2c3650; padding:11px; } .eb-skin.got { background:#4a3a10; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #ffd84a; } .eb-skin i .eb-ui { width:26px; height:26px; opacity:1; }
  .eb-ban2 { background:#3a2c08; box-shadow:0 0 0 3px var(--ol), 0 0 0 6px #ffd84a, 0 0 0 9px var(--ol); padding:9px 20px 9px 9px; } .eb-ban2 b { font-size:20px; font-weight:700; } .eb-bani { background:#6b4a08; box-shadow:none; } .eb-bani .eb-ui { width:38px; height:38px; }
  .eb-updt { box-shadow:none; padding:12px 14px; } .eb-updt::before { box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #b98bff; opacity:1; } .eb-updt b { font-size:20px; font-weight:700; } .eb-updt .ic { background:none; } .eb-updx .eb-ui { width:20px; height:20px; }
  .eb-uph { background:linear-gradient(180deg,#4a2a78,#1b2133); } .eb-uph h2 { padding-right:54px; text-wrap:balance; } .eb-uph h2 { font-size:40px; font-weight:700; letter-spacing:0; background:none; color:#fff; -webkit-text-fill-color:#fff; text-shadow:0 4px 0 #0a0d15; } .eb-uphero { background:#2a2144; box-shadow:inset 0 0 0 3px #7a4fd0; } .eb-upit { background:#232b40; box-shadow:inset 0 0 0 3px #141a29; } .eb-upit h4, .eb-uphero h3 { font-weight:700; font-size:20px; } .eb-chipx { background:#7a4fd0; font-size:14px; font-weight:700; }
  .eb-upb { width:112px; height:112px; flex:none; padding:14px; box-sizing:border-box; background:var(--ol); box-shadow:inset 0 0 0 3px #7a4fd0; } .eb-upb svg { width:100%; height:100%; }
  .eb-upit .eb-ui { width:44px; height:44px; } .eb-cnew { box-shadow:none; padding:12px 16px 12px 12px; } .eb-cnew::before { opacity:1; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #4fb3ff; } .eb-cnew b { font-size:19px; font-weight:700; } .eb-cgo { --f:#4fb3ff; --fh:#bfe6ff; --fl:#2470c4; color:#06233a; font-size:15px; font-weight:700; padding:10px 12px; } .eb-celc { box-shadow:none; } .eb-celc::before { opacity:1; box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #4fd672; }
  .eb-hrow .ic { background:var(--ol); width:44px; height:44px; } .eb-hrow .ic .eb-ui { width:30px; height:30px; } .eb-help b { font-family:var(--bf); } .eb-seg2 { background:var(--ol); }
  .eb-head { display:flex; flex-direction:column; gap:7px; } .eb-heads { display:grid; grid-template-columns:repeat(4,1fr); gap:5px; } .eb-heads span { aspect-ratio:1; padding:6px; box-sizing:border-box; background:var(--ol); } .eb-heads span:not(.on) .eb-bic { filter:brightness(.28); } .eb-heads .on { box-shadow:inset 0 0 0 3px #ff8a3c; } .eb-head .eb-lv b { font-size:17px; }
  .eb-lv { font-size:15.5px; font-weight:700; }
  .eb-mi { font-size:17px; font-weight:700; }
  @media (min-width:861px) { .eb:not(.mobile) .eb-bl, .eb:not(.mobile) .eb-pw { bottom:14px; } }
  @media (max-width:860px) { .eb:not(.mobile) .eb-bl, .eb:not(.mobile) .eb-pw { bottom:172px; } .eb:not(.mobile) .eb-find { bottom:190px; } }
  @media (max-height:745px) { .eb:not(.mobile) .eb-lvl { padding:7px; gap:3px; top:52%; } .eb:not(.mobile) .eb-lb { width:42px; height:38px; } .eb:not(.mobile) .eb-ll .eb-ui { display:none; } .eb:not(.mobile) .eb-ores { flex-wrap:nowrap; overflow:hidden; } }
  /* Handy */
  .eb.mobile { --u:2px; } .eb.mobile .eb-ib { width:46px; height:46px; } .eb.mobile .eb-ib .eb-ui { width:26px; height:26px; } .eb.mobile .eb-shop { height:46px; font-size:18px; padding:0 13px 0 10px; } .eb.mobile .eb-shop .eb-ui { width:26px; height:26px; }
  .eb.mobile .eb-cash { height:46px; } .eb.mobile .eb-cash b { font-size:22px; } .eb.mobile .eb-cash .eb-coin { width:26px; height:26px; } .eb.mobile .eb-mc { width:158px; padding:8px 10px 10px; } .eb.mobile .eb-mch { font-size:15px; } .eb.mobile .eb-dot { width:20px; height:20px; } .eb.mobile .eb-bar { height:10px; padding:2px; } .eb.mobile .eb-bar::after { inset:2px; }
  .eb.mobile .eb-slots { padding:6px; gap:4px; } .eb.mobile .eb-slot, .eb.mobile .eb-drx { width:54px; height:54px; padding:7px; } .eb.mobile .eb-slot.eb-swap { min-width:54px; padding:4px; } .eb.mobile .eb-slot.eb-swap .eb-ui, .eb.mobile .eb-drx .eb-ui { width:24px; height:24px; } .eb.mobile .eb-slot.eb-swap small, .eb.mobile .eb-drx small { font-size:12px; } .eb.mobile .eb-slot .n { right:4px; bottom:4px; }
  .eb.mobile .eb-selname { font-size:15px; padding:4px 12px 5px; } .eb.mobile .eb-pw { padding:6px; gap:4px; } .eb.mobile .eb-pb { width:46px; height:46px; } .eb.mobile .eb-pb .eb-ui { width:28px; height:28px; } .eb.mobile .eb-pb .n { right:3px; bottom:3px; min-width:15px; height:15px; line-height:15px; font-size:13px; }
  .eb.mobile .eb-bl { width:118px; } .eb.mobile .eb-bagh { font-size:14px; } .eb.mobile .eb-bagh .eb-ui { width:20px; height:20px; } .eb.mobile .eb-bagh span { font-size:13.5px; } .eb.mobile .eb-seg { height:10px; padding:2px; gap:1px; } .eb.mobile .eb-sell { min-height:48px; font-size:17px; } .eb.mobile .eb-sell .eb-coin { width:20px; height:20px; }
  .eb.mobile .eb-lvl { padding:6px; top:38%; } .eb.mobile .eb-lvl .eb-lb { width:42px; height:42px; } .eb.mobile .eb-tele { padding:5px 9px; gap:6px; } .eb.mobile .eb-tele .sp { display:none; } .eb.mobile .eb-tele .r { font-size:14px; gap:3px; } .eb.mobile .eb-tele .r .eb-ui { width:16px; height:16px; } .eb.mobile .eb-tele .r b { min-width:22px; margin-right:3px; }
  .eb.mobile .eb-hot { max-width:none; } @media (max-width:430px) { .eb.mobile .eb-selname { margin-left:14px; padding-left:8px; padding-right:8px; } } .eb.mobile .eb-tabs { flex-wrap:nowrap; } .eb.mobile .eb-tab { height:42px; font-size:15px; padding:0 10px 0 8px; } .eb.mobile .eb-panel { height:100%; padding:4px; } .eb.mobile .eb-pt h3 { font-size:24px; } .eb.mobile .eb-ban2 { box-shadow:0 0 0 2px var(--ol), 0 0 0 4px #ffd84a; } .eb.mobile .eb-ih .bi { width:54px; height:54px; padding:8px; } .eb.mobile .eb-achc .eb-ih .bi { width:42px; height:42px; }
  @media (max-width:430px) { .eb.mobile .eb-hot:has(.eb-drx) { left:131px; transform:none; align-items:flex-start; } .eb.mobile .eb-hot:has(.eb-drx) .eb-selname { display:none; } .eb.mobile .eb-hot:has(.eb-drx) :is(.eb-slot,.eb-drx) { width:49px; min-width:49px; height:49px; } .eb.mobile .eb-hot:has(.eb-drx) .eb-swap small { display:none; } }
  @media (orientation: landscape) { .eb.mobile .eb-pw .eb-pb { width:42px; height:42px; } .eb.mobile .eb-pw { bottom:6px; gap:3px; padding:5px; } .eb.mobile .eb-lvl { top:58px; } .eb.mobile .eb-ph { padding:6px 10px 0; } }
  .eb-back { position:absolute; left:50%; top:74px; transform:translateX(-50%); z-index:5; display:flex; align-items:center; gap:14px; padding:8px 8px 8px 18px; background:#232b40; clip-path:var(--pix); --u:3px; box-shadow:inset 0 0 0 var(--u) var(--ol); white-space:nowrap; } .eb-back b { font-size:20px; font-weight:700; } .eb-back .eb-btn { height:44px; padding:0 18px; }
  .eb-stg { grid-column:1/-1; background:#232b40; clip-path:var(--pix); --u:3px; box-shadow:inset 0 0 0 var(--u) var(--ol); } .eb-stg summary { list-style:none; display:flex; align-items:center; gap:12px; min-height:58px; padding:6px 16px; cursor:pointer; } .eb-stg summary::-webkit-details-marker { display:none; }
  .eb-stg summary > .eb-ui { width:34px; height:34px; flex:none; } .eb-stg summary b { flex:1; font-size:21px; font-weight:700; line-height:1.1; } .eb-stg summary span { min-width:26px; height:26px; padding:0 6px; box-sizing:border-box; display:grid; place-items:center; background:#6b45c4; font-size:16px; font-weight:700; } .eb-stg summary > .eb-ui:last-child { width:20px; height:20px; transition:transform .15s; } .eb-stg[open] summary > .eb-ui:last-child { transform:rotate(180deg); } .eb-stg summary:focus-visible { outline:3px solid #ffd84a; outline-offset:-6px; }
  .eb-stg > div { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:8px; padding:2px 12px 14px; }
  .eb-row > .eb-btn { font-size:17px; padding:0 6px; gap:5px; } .eb-row > .eb-btn .eb-ui { width:18px; height:18px; }
  /* ---------- 5.3: Handy-HUD kleiner, Update-Hinweis nur noch ein Schildchen, kleinere Meldungen ---------- */
  .eb-updt { left:auto; right:16px; top:82px; transform:none; gap:8px; padding:7px 6px 7px 10px; cursor:pointer; animation:ebupin2 .3s ease-out; } .eb-updt::before { box-shadow:inset 0 0 0 var(--u) var(--ol); } .eb-updt .ic, .eb.mobile .eb-updt .ic { width:20px; height:20px; } .eb-updt .ic .eb-ui { width:20px; height:20px; }
  .eb-updt b, .eb.mobile .eb-updt b { font-size:15px; font-weight:600; letter-spacing:0; white-space:nowrap; } .eb-updx { width:32px; height:32px; display:grid; place-items:center; padding:0; } .eb-updx .eb-ui { width:12px; height:12px; }
  .eb-updt.out { animation:ebupout2 .35s forwards; } @keyframes ebupin2 { from { opacity:0; } } @keyframes ebupout2 { to { opacity:0; } }
  .eb-toast { padding:8px 14px 8px 9px; font-size:13.5px; gap:8px; } .eb-toast .ic, .eb-toast .ic .eb-ui { width:22px; height:22px; }
  .eb-ban2 { padding:6px 14px 6px 7px; gap:9px; } .eb-ban2 b { font-size:16px; } .eb-ban2 small { font-size:10px; } .eb-bani { width:36px; height:36px; } .eb-bani .eb-ui { width:26px; height:26px; } .eb-bani .eb-bic { width:32px; height:32px; }
  .eb.mobile .eb-toast { padding:5px 10px 5px 7px; font-size:12px; gap:6px; top:142px; max-width:min(270px,calc(100% - 130px)); } .eb.mobile .eb-toast .ic, .eb.mobile .eb-toast .ic .eb-ui { width:17px; height:17px; }
  .eb.mobile .eb-ban2 { padding:4px 10px 4px 5px; gap:7px; max-width:min(280px,calc(100% - 120px)); } .eb.mobile .eb-bani { width:25px; height:25px; } .eb.mobile .eb-bani .eb-ui { width:19px; height:19px; } .eb.mobile .eb-bani .eb-bic { width:22px; height:22px; } .eb.mobile .eb-ban2 b { font-size:13px; } .eb.mobile .eb-ban2 small { font-size:8.5px; }
  .eb.mobile .eb-updt { left:9px; right:auto; top:200px; padding:3px 2px 3px 8px; gap:6px; max-width:none; } .eb.mobile .eb-updt b { font-size:13px; } .eb.mobile .eb-updt .ic, .eb.mobile .eb-updt .ic .eb-ui { width:16px; height:16px; }
  .eb.mobile .eb-tl { left:9px; top:8px; gap:5px; } .eb.mobile .eb-tr { right:9px; top:8px; gap:6px; } .eb.mobile .eb-ib { width:40px; height:40px; } .eb.mobile .eb-ib .eb-ui { width:22px; height:22px; } .eb.mobile .eb-shop { height:40px; font-size:15.5px; padding:0 11px 0 8px; gap:6px; } .eb.mobile .eb-shop .eb-ui { width:22px; height:22px; }
  .eb.mobile .eb-cash { height:36px; padding:0 11px 0 7px; } .eb.mobile .eb-cash b { font-size:18px; } .eb.mobile .eb-cash .eb-coin { width:20px; height:20px; } .eb.mobile .eb-mc { width:128px; padding:5px 8px 7px; } .eb.mobile .eb-mch { font-size:13px; margin-bottom:4px; } .eb.mobile .eb-dot { width:16px; height:16px; } .eb.mobile .eb-bar { height:8px; }
  .eb.mobile .eb-slots { padding:5px; gap:3px; } .eb.mobile .eb-slot, .eb.mobile .eb-drx { width:46px; height:46px; padding:6px; } .eb.mobile .eb-slot.eb-swap { min-width:46px; padding:3px; } .eb.mobile .eb-slot.eb-swap .eb-ui, .eb.mobile .eb-drx .eb-ui { width:20px; height:20px; } .eb.mobile .eb-slot.eb-swap small, .eb.mobile .eb-drx small { font-size:11px; }
  .eb.mobile .eb-selname { font-size:13px; padding:3px 9px 4px; } .eb.mobile .eb-selname small { font-size:10.5px; }
  .eb.mobile .eb-pw { padding:5px; gap:3px; } .eb.mobile .eb-pw .eb-pb { width:40px; height:40px; } .eb.mobile .eb-pb .eb-ui { width:24px; height:24px; }
  .eb.mobile .eb-bl { width:102px; gap:5px; } .eb.mobile .eb-bag { padding:5px 8px 6px; } .eb.mobile .eb-bagh, .eb.mobile .eb-bagh span { font-size:12px; } .eb.mobile .eb-bagh .eb-ui { width:16px; height:16px; } .eb.mobile .eb-seg { height:8px; } .eb.mobile .eb-sell { min-height:40px; font-size:15px; } .eb.mobile .eb-sell .eb-coin { width:17px; height:17px; }
  .eb.mobile .eb-lvl { padding:5px; } .eb.mobile .eb-lvl .eb-lb { width:40px; height:38px; }
  @media (max-width:430px) { .eb.mobile .eb-hot:has(.eb-drx) { left:116px; } .eb.mobile .eb-hot:has(.eb-drx) :is(.eb-slot,.eb-drx) { width:45px; min-width:45px; height:45px; } }
  @media (orientation: landscape) { .eb.mobile .eb-pw .eb-pb { width:38px; height:38px; } .eb.mobile .eb-toast { top:84px; } .eb.mobile .eb-updt { left:auto; right:64px; top:56px; max-width:none; } }
  @media (prefers-reduced-motion: reduce) { .eb-drx.full, .eb-tele .eb-ui, .eb-bag.full::before, .eb-newc { animation:none !important; } }
  
  /* ---------- 6.18: Zielanzeige, Dialoge, Story, Prestige, Meilensteine ---------- */
  .eb-ziel { width:264px; box-sizing:border-box; padding:4px; display:flex; flex-direction:column; } .eb-ziel > div { cursor:pointer; padding:8px 10px; } .eb-zs { display:flex; gap:10px; align-items:center; } .eb-zs .eb-ui { width:24px; height:24px; flex:none; }
  .eb-zs small { display:block; font:600 12px/1.2 var(--bf); opacity:.72; } .eb-zs b { display:block; font:700 15px/1.25 var(--bf); text-wrap:balance; } .eb-zs.neu b { color:#ffd84a; } .eb-zl { display:flex; justify-content:space-between; gap:8px; font:600 12.5px/1.3 var(--bf); margin-bottom:4px; flex-wrap:wrap; } .eb-zl span { white-space:nowrap; } .eb-zn.voll .eb-zl { color:#ffd84a; } .eb-zn .eb-bar i { background:linear-gradient(180deg,#aef0ff 0 34%,#4fb3ff 34% 70%,#2563c9 70%); } .eb-zn.voll .eb-bar i { background:linear-gradient(180deg,#ffe98a 0 34%,#ffb52e 34% 70%,#d9801a 70%); }
  .eb-tit { font:600 12px var(--bf); font-style:normal; color:#ffd84a; margin-left:6px; } .eb-who.nur.leer { display:none; } .eb-who.nur { padding:8px 12px; } .eb-who.nur .eb-tit { margin:0; }
  .eb-story { place-items:end center; padding:0 12px 18px; background:linear-gradient(180deg,rgba(4,7,14,.28),rgba(4,7,14,.12) 40%,rgba(4,7,14,.78)); }
  .eb-dlg { width:min(760px,100%); box-sizing:border-box; display:flex; gap:16px; padding:18px; background:#1b2134; clip-path:var(--pix); box-shadow:inset 0 0 0 var(--u) var(--ol), inset 0 0 0 calc(var(--u)*2) #3d4a6b; cursor:pointer; animation:ebcin .3s cubic-bezier(.2,1,.4,1); }
  .eb-dlg.du { flex-direction:row-reverse; } .eb-dlg.note { background:#14181f; } .eb-dlga { flex:none; width:96px; height:96px; } .eb-dlga > svg, .eb-dlga > * { width:96px !important; height:96px !important; } .eb-dlg.note .eb-dlga { opacity:.45; } .eb-dlgb { flex:1; min-width:0; display:flex; flex-direction:column; gap:8px; }
  .eb-dlgh { display:flex; align-items:baseline; gap:10px; } .eb-dlgh b { font:700 21px/1 var(--font); color:#ffd84a; } .eb-dlgh span { font:500 13px var(--bf); opacity:.65; flex:1; min-width:0; } .eb-dlgh .eb-stl { margin:0; padding:4px 6px; }
  .eb-dlgt { margin:0; min-height:4.2em; font:500 17px/1.42 var(--bf) !important; } .eb-dlg .eb-stn { margin:0; min-height:4.2em; font:500 17px/1.42 var(--bf) !important; opacity:.85; font-style:normal; } .eb-dlgn { display:flex; align-items:center; justify-content:space-between; } .eb-dlgn small { opacity:.6; } .eb-dlg .eb-btn { min-height:44px; padding:0 22px; }
  .eb-funk { position:absolute; left:50%; bottom:150px; transform:translateX(-50%); z-index:4; display:flex; gap:12px; align-items:center; padding:10px 16px 10px 10px; max-width:min(460px,calc(100% - 24px)); box-sizing:border-box; pointer-events:none; animation:ebfade .2s; } .eb-funk small { display:block; font:700 13px var(--bf); color:#7fd0ff; } .eb-funk span { font:600 15px/1.3 var(--bf); }
  .eb-kap { position:absolute; inset:0; z-index:6; display:grid; place-content:center; text-align:center; pointer-events:none; background:radial-gradient(ellipse at center,rgba(5,8,16,.78),rgba(5,8,16,0) 70%); animation:ebfade .5s; transition:opacity .6s; } .eb-kap.out { opacity:0; } .eb-kap small { font:600 18px var(--bf); color:#ffd84a; } .eb-kap h2 { margin:4px 0 8px; font:700 clamp(34px,7vw,72px)/1 var(--font); } .eb-kap p { margin:0; font:600 17px var(--bf); }
  .eb-stempel { position:absolute; left:50%; top:42%; z-index:6; pointer-events:none; font:700 clamp(40px,9vw,96px)/1 var(--font); color:#ff4a3c; border:8px solid #ff4a3c; padding:8px 24px; animation:ebstemp 1.3s both; } @keyframes ebstemp { 0% { transform:translate(-50%,-50%) rotate(-12deg) scale(2.4); opacity:0; } 14% { transform:translate(-50%,-50%) rotate(-12deg) scale(1); opacity:.95; } 70% { opacity:.95; } 100% { transform:translate(-50%,-50%) rotate(-12deg); opacity:0; } }
  .eb-list > .eb-kheld, .eb-list > .eb-kweg, .eb-list > .eb-phero, .eb-list > .eb-pvor, .eb-list > .eb-mtit { grid-column:1 / -1; }
  .eb-kheld { display:flex; gap:20px; align-items:center; padding:22px; clip-path:var(--pix); background:linear-gradient(115deg,rgba(10,14,26,.9) 35%,rgba(10,14,26,.35)),linear-gradient(120deg,var(--a),var(--b)); } .eb-kic { flex:none; width:84px; height:84px; display:grid; place-items:center; background:rgba(0,0,0,.35); clip-path:var(--pix); } .eb-kic .eb-ui { width:56px; height:56px; }
  .eb-kheld h3 { margin:2px 0 6px; font:700 30px/1 var(--font); } .eb-kheld p { margin:0 0 10px; max-width:58ch; font-size:15px; line-height:1.45; } .eb-kz { display:flex; gap:8px; align-items:center; margin-bottom:12px; } .eb-kz .eb-ui { width:22px; height:22px; } .eb-kz b { font:700 15.5px var(--bf); color:#ffe08a; } .eb-kheld .eb-btn { padding:0 24px; } .eb-kheld .eb-kspr { color:#ffe08a; }
  .eb-kweg { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:8px; } .eb-kap1 { display:flex; gap:12px; padding:12px; background:#1e2539; clip-path:var(--pix); opacity:.6; } .eb-kap1.ok, .eb-kap1.cur { opacity:1; } .eb-kap1.cur { background:#33405f; } .eb-kap1 .nr { flex:none; width:34px; height:34px; display:grid; place-items:center; background:rgba(0,0,0,.3); font:700 19px var(--font); } .eb-kap1 .nr .eb-ui { width:22px; height:22px; } .eb-kap1 b { font:700 15px var(--bf); } .eb-kap1 small { display:block; opacity:.7; } .eb-kap1 .rel { display:block; margin-top:4px; font:500 13px/1.35 var(--bf); color:#a9e6b8; } .eb-kap1 .rel b { font-size:13px; }
  .eb-phero { display:flex; gap:26px; align-items:center; padding:24px; clip-path:var(--pix); background:linear-gradient(120deg,#33204f,#1d2340 60%); } .eb-phero.an { background:linear-gradient(120deg,#6b3b12,#3a2150 65%); }
  .eb-pring { flex:none; width:156px; height:156px; border-radius:50%; display:grid; place-items:center; background:conic-gradient(#ffc93d var(--p),rgba(255,255,255,.12) 0); } .eb-pring > div { width:124px; height:124px; border-radius:50%; background:#1a1730; display:grid; place-content:center; text-align:center; } .eb-pring small { font:600 14px var(--bf); opacity:.8; } .eb-pring b { font:700 58px/1 var(--font); color:#ffd84a; }
  .eb-pinfo > small { display:block; } .eb-pinfo { flex:1; min-width:0; } .eb-pinfo h3 { margin:0 0 4px; font:700 26px/1.05 var(--font); } .eb-pinfo p { margin:0 0 8px; } .eb-pinfo small { opacity:.75; } .eb-pzahl { display:flex; gap:28px; margin:10px 0 6px; } .eb-pzahl b { display:flex; align-items:center; gap:7px; font:700 28px/1.1 var(--font); } .eb-pzahl .eb-ui { width:26px; height:26px; } .eb-pzahl .neu { color:#7ff09a; } .eb-pinfo .eb-btn { margin-top:12px; padding:0 24px; }
  .eb-pvor { display:grid; grid-template-columns:1fr 1fr; gap:8px; } .eb-pvor > div { padding:13px 16px; background:#3a2330; clip-path:var(--pix); } .eb-pvor > .gut { background:#1d3a2f; } .eb-pvor h4 { margin:0 0 5px; font:700 18px var(--font); } .eb-pvor ul { margin:0; padding-left:17px; font:500 14px/1.5 var(--bf); }
  .eb-pfrage { width:min(560px,100%) !important; } .eb-pfrage .eb-kic { margin:0 auto; } .eb-pfrage h3 { text-align:center; } .eb-pfrage .eb-pvor { margin:14px 0; } .eb-pfrage p { text-align:center; }
  .eb-prit { position:absolute; inset:0; z-index:41; display:grid; place-content:center; justify-items:center; text-align:center; background:#fff3cf; color:#5a3208; opacity:0; transition:opacity .8s; } .eb-prit.on { opacity:1; } .eb-prit.on.out { opacity:0; } .eb-prit small { font:600 24px var(--bf); margin-top:12px; } .eb-prit b { font:700 clamp(90px,24vw,220px)/.9 var(--font); } .eb-prit p { margin:8px 0 0; font:700 22px var(--bf); }
  .eb-lprobe { display:flex; height:26px; } .eb-lprobe i { flex:1; }
  .eb-mil { display:flex; gap:13px; padding:13px; background:#1e2539; clip-path:var(--pix); } .eb-mil.ok { background:#1d3a2f; } .eb-mili { flex:none; width:42px; height:42px; display:grid; place-items:center; background:rgba(0,0,0,.3); } .eb-mili .eb-ui { width:27px; height:27px; } .eb-milb { flex:1; min-width:0; } .eb-milb b { font:700 17px/1.15 var(--bf); } .eb-milb p { margin:1px 0 7px; font-size:13.5px; opacity:.82; } .eb-mil .eb-bar i { background:var(--c); }
  .eb-milz { display:flex; flex-wrap:wrap; justify-content:space-between; gap:2px 12px; margin-top:5px; font:600 13px/1.35 var(--bf); } .eb-milz span:last-child { color:#ffe08a; } .eb-mtit { display:flex; flex-wrap:wrap; gap:10px; align-items:center; } .eb-mtit b { font:700 15px var(--bf); } .eb-mtit div { display:flex; flex-wrap:wrap; gap:6px; } .eb-mtit button { min-height:36px; padding:0 13px; border:0; background:#2a3347; color:#fff; font:600 14px var(--bf); cursor:pointer; } .eb-mtit button.on { background:#ffc93d; color:#2a1700; }
  .eb:not(.mobile) .eb-lvl { top:auto; bottom:188px; transform:none; } @media (max-height:800px) { .eb:not(.mobile) .eb-lvl { left:290px; bottom:14px; } }
  .eb.mobile .eb-ziel { width:min(210px,56vw); padding:2px; } .eb.mobile .eb-ziel > div { padding:5px 8px; } .eb.mobile .eb-zs b { font-size:13px; } .eb.mobile .eb-zs small, .eb.mobile .eb-zl { font-size:11.5px; } .eb.mobile .eb-funk { bottom:170px; width:calc(100% - 20px); }
  @media (max-width:640px) { .eb-kheld, .eb-phero { flex-direction:column; align-items:flex-start; gap:14px; padding:16px; } .eb-phero { align-items:center; } .eb-pinfo { width:100%; } .eb-pring { width:124px; height:124px; } .eb-pring > div { width:98px; height:98px; } .eb-pring b { font-size:44px; } .eb-pvor { grid-template-columns:1fr; } .eb-kic { width:60px; height:60px; } .eb-kic .eb-ui { width:40px; height:40px; } .eb-dlg { gap:11px; padding:14px; } .eb-dlga, .eb-dlga > svg, .eb-dlga > * { width:60px !important; height:60px !important; } .eb-dlgh span { display:none; } .eb-dlgh b { flex:1; } .eb-dlgt, .eb-dlg .eb-stn { font-size:15.5px !important; } }
  @media (max-height:480px) { .eb.mobile .eb-zn { display:none; } .eb-funk { bottom:90px; } }
  .eb-vers { align-self:center; border:0; background:none; color:inherit; opacity:.5; font:500 12.5px var(--bf); padding:8px 16px; }
  /* ---------- 6.19: HUD kompakt. Gleicher Stil, weniger Fläche: dünnere Rahmen, eine Zeile statt drei, Zusatzinfos nur kurz ---------- */
  .eb.eb.eb :is(.eb-cash,.eb-mc,.eb-ziel,.eb-ib,.eb-shop,.eb-bag,.eb-sell,.eb-auto,.eb-selname,.eb-slots,.eb-slot,.eb-pw,.eb-pb,.eb-lvl,.eb-lb,.eb-drx,.eb-badge,.eb-toast,.eb-updt,.eb-who) { --u:2px; }
  .eb.eb.eb :is(.eb-cash,.eb-mc,.eb-ziel,.eb-bag,.eb-slots,.eb-pw,.eb-lvl,.eb-selname)::before { opacity:.8; }
  .eb.eb.eb .eb-tl { left:12px; top:12px; gap:4px; } .eb.eb.eb .eb-tr { right:12px; top:12px; gap:4px; }
  .eb.eb.eb .eb-cash { height:38px; padding:0 12px 0 8px; gap:7px; } .eb.eb.eb .eb-cash .eb-coin { width:22px; height:22px; } .eb.eb.eb .eb-cash b { font-size:23px; text-shadow:0 2px 0 rgba(0,0,0,.45); }
  .eb.eb.eb .eb-who { height:30px; font-size:14px; padding:0 10px 0 6px; } .eb.eb.eb .eb-who i { width:18px; height:18px; font-size:11px; } .eb.eb.eb.mobile .eb-who { display:none; }
  .eb.eb.eb .eb-mc { display:block; width:178px; min-width:0; box-sizing:border-box; padding:7px 9px 8px; } .eb.eb.eb .eb-mch { font-size:15px; gap:6px; margin:0 0 5px; padding-right:44px; white-space:nowrap; } .eb.eb.eb .eb-mch b { overflow:hidden; text-overflow:ellipsis; } .eb.eb.eb .eb-dot { width:16px; height:16px; flex:none; }
  .eb.eb.eb .eb-mcs { display:block; position:absolute; right:9px; top:8px; margin:0; font-size:12.5px; opacity:.9; } .eb.eb.eb .eb-mcs span:first-child { display:none; }
  .eb.eb.eb :is(.eb-mc,.eb-ziel) .eb-bar { height:6px; padding:1px; } .eb.eb.eb :is(.eb-mc,.eb-ziel) .eb-bar::after { display:none; }
  .eb.eb.eb .eb-ziel { width:auto; max-width:236px; min-width:178px; padding:2px; } .eb.eb.eb .eb-ziel > div { padding:5px 8px 6px; } .eb.eb.eb .eb-zs { gap:7px; } .eb.eb.eb .eb-zs .eb-ui { width:18px; height:18px; } .eb.eb.eb .eb-zs small { display:none; } .eb.eb.eb .eb-zs b { font-size:13.5px; line-height:1.2; } .eb.eb.eb .eb-zs + .eb-zn { padding-top:0; } .eb.eb.eb .eb-zl { font-size:12px; margin-bottom:3px; opacity:.9; }
  .eb.eb.eb .eb-zn.voll .eb-bar { display:none; } .eb.eb.eb .eb-zn.voll .eb-zl { margin:0; }
  .eb-ziel.puls::before, .eb-bag.puls::before { animation:ebpuls 1.2s ease-out; } @keyframes ebpuls { 0% { box-shadow:inset 0 0 0 var(--u) #ffd84a, inset 0 0 0 calc(var(--u)*2) #fff3b8; } }
  .eb.eb.eb .eb-ib { width:40px; height:40px; } .eb.eb.eb .eb-ib .eb-ui { width:22px; height:22px; } .eb.eb.eb .eb-tr > .eb-ib:not(.eb-menub):not(.eb-custb) { display:none; } .eb.eb.eb .eb-menub { display:grid; }
  .eb.eb.eb .eb-shop { height:40px; padding:0 13px 0 9px; font-size:17px; gap:6px; } .eb.eb.eb .eb-shop .eb-ui { width:22px; height:22px; } .eb.eb.eb .eb-shop.new::after { right:5px; top:6px; width:7px; height:7px; animation:none; }
  .eb-menub.neu::after { content:''; position:absolute; right:7px; top:7px; width:7px; height:7px; background:#ff3b4f; box-shadow:0 0 0 2px #7a1420; }
  .eb.eb.eb .eb-mmenu { top:58px; right:12px; min-width:0; padding:5px; max-height:calc(100% - 70px); overflow-y:auto; box-sizing:border-box; } .eb.eb.eb .eb-mi { flex:none; } .eb.eb.eb .eb-mi { height:42px; font-size:15px; gap:10px; padding:0 12px 0 9px; } .eb.eb.eb .eb-mi .eb-ui { width:20px; height:20px; } .eb.eb.eb .eb-mi:hover { background:rgba(255,255,255,.08); }
  .eb.eb.eb .eb-badges { top:60px; right:12px; gap:4px; } .eb.eb.eb .eb-badge { height:30px; padding:0 11px 0 7px; font-size:14px; gap:6px; } .eb.eb.eb .eb-badge .eb-ui { width:18px; height:18px; }
  .eb.eb.eb .eb-updt { left:auto; right:12px; top:60px; padding:3px 2px 3px 8px; gap:6px; } .eb.eb.eb .eb-updt b { font-size:13px; } .eb.eb.eb .eb-updt .ic, .eb.eb.eb .eb-updt .ic .eb-ui { width:16px; height:16px; } .eb:has(.eb-badge) .eb-updt { visibility:hidden; }
  .eb.eb.eb .eb-bl { left:12px; bottom:12px; width:178px; gap:4px; flex-direction:column; } .eb.eb.eb .eb-bag { order:3; padding:7px 9px 8px; gap:6px; min-width:0; } .eb.eb.eb .eb-bagh { font-size:14px; gap:6px; margin:0; } .eb.eb.eb .eb-bagh .eb-ui { width:18px; height:18px; } .eb.eb.eb .eb-bagh b { display:none; } .eb.eb.eb .eb-bagh span { font-size:14px; margin-left:auto; opacity:1; } .eb.eb.eb .eb-seg { height:9px; padding:2px; gap:1px; }
  .eb.eb.eb .eb-ores { position:absolute; left:0; bottom:calc(100% + 50px); display:flex; flex-wrap:wrap; width:max-content; max-width:240px; gap:3px; opacity:0; transition:opacity .3s; pointer-events:none; } .eb.eb.eb .eb-bag.puls2 .eb-ores, .eb.eb.eb .eb-bag:hover .eb-ores { opacity:1; } .eb.eb.eb .eb-ores:empty::before { content:none; } .eb.eb.eb .eb-ores .eb-chip { font-size:13px; padding:2px 7px 2px 3px; } .eb.eb.eb .eb-ores .eb-chip .eb-sw { width:16px; height:16px; }
  .eb.eb.eb .eb-sellrow { order:2; gap:4px; transition:opacity .25s; } .eb.eb.eb .eb-sell { height:38px; min-height:38px; font-size:16px; gap:6px; padding:0 8px; } .eb.eb.eb .eb-sell .eb-coin { width:18px; height:18px; } .eb.eb.eb .eb-sell:disabled { opacity:0; pointer-events:none; } .eb.eb.eb .eb-auto { width:46px; font-size:12px; gap:3px; } .eb.eb.eb .eb-tg { transform:scale(.8); }
  .eb.eb.eb .eb-hot { bottom:12px; gap:4px; } .eb.eb.eb .eb-selname { padding:4px 11px; font-size:15px; gap:8px; opacity:0; transition:opacity .25s; pointer-events:none; } .eb.eb.eb .eb-selname.on, .eb.eb.eb .eb-slots:hover ~ .eb-selname, .eb.eb.eb .eb-hot:hover .eb-selname { opacity:1; } .eb.eb.eb .eb-selname small { font-size:12px; }
  .eb.eb.eb .eb-slots { padding:5px; gap:3px; } .eb.eb.eb .eb-slots :is(.eb-slot,.eb-drx) { width:54px; min-width:54px; height:54px; padding:7px; } .eb.eb.eb .eb-slots .eb-slot.eb-swap { width:40px; min-width:40px; padding:0; } .eb.eb.eb .eb-swap .eb-ui { width:22px; height:22px; } .eb.eb.eb .eb-swap small { display:none; } .eb.eb.eb .eb-drx .eb-ui { width:22px; height:22px; } .eb.eb.eb .eb-drx small { font-size:12px; }
  .eb.eb.eb .eb-slot .n { right:4px; bottom:4px; }
  .eb.eb.eb .eb-lvl { left:auto; right:12px; top:auto; bottom:12px; transform:none; padding:5px; gap:2px; } .eb.eb.eb .eb-lb { width:44px; height:34px; } .eb.eb.eb .eb-lb .eb-ui { width:18px; height:18px; } .eb.eb.eb .eb-lvl .eb-lb:nth-child(-n+2), .eb.eb.eb .eb-lsep, .eb.eb.eb .eb-ll .eb-ui { display:none; } .eb.eb.eb .eb-ll { min-width:44px; padding:1px 0; } .eb.eb.eb .eb-ll b { font-size:17px; line-height:1.1; } .eb.eb.eb .eb-ll small { font-size:11px; text-transform:none; letter-spacing:0; } .eb.eb.eb .eb-lvl:not(.deep) .eb-ll small { display:none; }
  .eb.eb.eb.mobile .eb-tl { left:8px; top:8px; } .eb.eb.eb.mobile .eb-tr { right:8px; top:8px; } .eb.eb.eb.mobile .eb-cash { height:34px; } .eb.eb.eb.mobile .eb-cash b { font-size:19px; } .eb.eb.eb.mobile .eb-mc { width:142px; padding:6px 8px 7px; } .eb.eb.eb.mobile .eb-mch { font-size:13px; padding-right:38px; } .eb.eb.eb.mobile .eb-mcs { top:6px; right:8px; font-size:12px; } .eb.eb.eb.mobile .eb-ziel { min-width:142px; max-width:min(196px,52vw); } .eb.eb.eb.mobile .eb-zs b { font-size:13px; }
  .eb.eb.eb.mobile .eb-bl { left:8px; bottom:8px; width:102px; } .eb.eb.eb.mobile .eb-sell { height:40px; min-height:40px; } .eb.eb.eb.mobile .eb-lvl { right:8px; bottom:8px; } .eb.eb.eb.mobile .eb-lvl .eb-lb { width:40px; height:38px; } .eb.eb.eb.mobile .eb-ll { min-width:40px; } .eb.eb.eb.mobile .eb-hot { bottom:8px; } .eb.eb.eb.mobile .eb-slots :is(.eb-slot,.eb-drx) { width:48px; min-width:48px; height:48px; } .eb.eb.eb.mobile .eb-slots .eb-slot.eb-swap { width:44px; min-width:44px; } .eb.eb.eb.mobile .eb-updt, .eb.eb.eb.mobile .eb-badges { right:8px; top:54px; } .eb.eb.eb.mobile .eb-mmenu { top:54px; right:8px; } .eb.eb.eb.mobile .eb-mi { height:44px; }
  @media (max-width:430px) { .eb.eb.eb.mobile .eb-hot:has(.eb-drx) { left:116px; transform:none; } .eb.eb.eb.mobile .eb-hot:has(.eb-drx) .eb-slots :is(.eb-slot,.eb-drx) { width:45px; min-width:45px; height:45px; } }
  @media (max-height:500px) { .eb.eb.eb .eb-mc { display:none; } .eb.eb.eb .eb-zn { display:none; } }
  .eb:has(> .eb-ov) > .eb-updt, .eb:has(> .eb-ov) > .eb-cnew { visibility:hidden; }   /* Hinweise nie über einem offenen Fenster */
  @media (max-width:860px) { .eb:not(.mobile) .eb-lvl { bottom:346px; } }
  @media (orientation:landscape) { .eb.mobile .eb-lvl { top:122px; left:8px; right:auto; transform:none; } }
  @media (prefers-reduced-motion:reduce) { .eb-dlg, .eb-funk, .eb-kap { animation:none; } }
`;
  document.head.append(s);
}
const sw = (c) => h('i.eb-sw', { style: { backgroundImage: `url(${oreURL(c)})` } });

// =====================================================================
export function erzbomber(fx, player) {
  css();
  const stage = fx.stage;
  // ---------- Android-/Handy-Modus ----------
  // Eigene Oberfläche für Smartphones (gerätebezogene Einstellung gErzHandy: 'auto' | 'on' | 'off').
  // Alles Handy-Spezifische hängt an MOBILE bzw. an der Klasse .eb.mobile – iPad/PC bleiben unverändert.
  // Grafik (3.2): 'ruhig' = Insel wie in der allerersten Version, ohne Stadt · 'stadt' = Standard · 'voll' = Stadt mit allen Pixel-Details
  let GFX = store.get('gErzDetail', 'stadt'); if (!['ruhig', 'stadt', 'voll'].includes(GFX)) GFX = 'stadt';
  let DETAIL = GFX === 'voll', ISLE = GFX === 'ruhig';
  const HANDY = store.get('gErzHandy', 'auto');
  const phoneLike = () => { try { return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } };
  // 5.2: Die Lern-App fragt einmal „Handy, iPad oder PC?“ (geraet.js). Die Antwort geht vor; ohne Antwort gilt die alte Automatik.
  const GER = geraet(), MOBILE = GER ? GER === 'handy' : HANDY === 'on' || (HANDY === 'auto' && phoneLike());
  const TAB = !MOBILE && (GER ? GER === 'ipad' : rateGeraet() === 'ipad');
  // Leistungsprofil: Auflösung, Sichtweite für Kleinkram, Figuren-Details, Schatten von Figuren, Scheiben; Schattenkarte in Grad Sonnenlauf
  const PRO = MOBILE ? { dpr: 1.35, min: 0.6, soll: 45, fein: 42, gel: 13, flat: 38, glas: 22, akt: 75, sonne: 1.4 } : TAB ? { dpr: 1.6, min: 0.65, soll: 45, fein: 85, gel: 34, flat: 90, glas: 50, akt: 170, sonne: 0.5 } : { dpr: 2, min: 0.65, soll: 40, fein: 150, gel: 52, flat: 150, glas: 75, akt: 400, sonne: 0.3 };
  const root = h('div.eb' + (MOBILE ? '.mobile' : ''));
  stage.replaceChildren(root);
  const cv = h('canvas');
  root.append(cv);
  const bubLayer = h('div.eb-bubs'); root.append(bubLayer);
  let TAG = store.get('gErzTag', 'an') !== 'aus';   // Tag-Nacht-Wechsel (3.9); aus = immer Tag
  let TALK = store.get('gErzTalk', 'an') !== 'aus';   // Sprechblasen der Stadtbewohner
  const gl = cv.getContext('webgl2', { antialias: !MOBILE, stencil: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) { root.append(h('div.eb-err', { text: 'Dein Browser kann leider kein WebGL2 – Erzbomber braucht 3D-Grafik.' })); return Promise.resolve(null); }

  // ---------- Spielstand ----------
  const DEF = () => ({ v: 1, money: 0, earned: 0, mine: 0, unl: [0], up: { bag: 0, price: 0, luck: 0, chain: 0, auto: 0 }, bombs: { std: 1 }, bv: 2, mast: {}, sel: 'std', bag: {}, mines: {}, run: 0, mute: false, help: false, st: { bombs: 0, blocks: 0, ores: 0 } });
  const SKEY = player && player.id && !player.guest ? 'gErzSave_' + player.id : player && player.guest ? 'gErzSave_gast' : 'gErzSave';
  let saved = store.get(SKEY, null);
  if (!saved && SKEY !== 'gErzSave' && !(player && player.guest)) {   // alten gemeinsamen Stand übernehmen (einmal)
    const old = store.get('gErzSave', null);
    if (old) { saved = old; store.set(SKEY, old); try { localStorage.removeItem('gErzSave'); } catch (e) { /* egal */ } }
  }
  const fresh0 = !saved;
  const S = Object.assign(DEF(), saved || {});
  S.up = Object.assign(DEF().up, S.up); S.st = Object.assign(DEF().st, S.st);
  let refund = 0;   // alte Verbrauchs-Bomben (vor 2.81) als Münzen erstatten – die gibt es jetzt im Arsenal
  for (const [k, c] of [['mega', 400], ['drill', 300], ['scatter', 350]]) if (S.pw && k in S.pw) { refund += (S.pw[k] || 0) * Math.round(c * Math.pow(2.2, S.mine || 0)); delete S.pw[k]; }
  S.skins = S.skins || {}; S.skinOn = S.skinOn || {}; S.st.ok = S.st.ok || {}; if (S.autoOn === undefined) S.autoOn = true;
  if (S.st.upg === undefined) S.st.upg = Object.values(S.up).reduce((a, b) => a + (b || 0), 0);
  if (S.pw && !S.pwAus) { let v = 0; for (const k in PWALT) v += (S.pw[k] || 0) * PWALT[k]; v = Math.round(v * Math.pow(2.2, S.mine || 0)); if (v) { S.pwAus = Object.assign({}, S.pw); S.money += v; S.pwGeld = v; } }   // Power-ups entfallen: Bestand einmal in Münzen auszahlen (alte Stückzahlen bleiben in pwAus)
  S.pw = {}; S.pwcd = {}; S.bombs = Object.assign({ std: 1 }, S.bombs);
  if (refund) S.money += refund;
  // Ab 2.86: jede Mine hat ihren eigenen gespeicherten Zustand in S.mines[i] = { seed, w, holes }.
  // Alte Stände (S.seed/S.holes, Karte 48×48) passen nicht zur neuen Kartengröße → diese Mine startet frisch.
  let resized = false;
  if (S.seed !== undefined) { if ((S.holes || []).length) resized = true; delete S.seed; delete S.holes; }
  S.mines = S.mines || {}; delete S.orders;
  // Upgrades je Bombe (ab 2.90): S.bup[k] = { dmg, rad } – Stufen gelten nur für diese Bombenart.
  // Alte Stände: jede schon freigeschaltete Bombe übernimmt einmalig die bisherigen gemeinsamen Stufen (nichts geht verloren).
  if (!S.bup) { S.bup = {}; S.up.dmg = S.up.dmg || 0; for (const k of Object.keys(S.bombs)) if (S.bombs[k]) S.bup[k] = { dmg: Math.max(S.up.dmg || 0, oldBase(k)), rad: S.up.rad || 0 }; }
  for (const b of BOMBS) if (S.bombs[b.k] && !S.bup[b.k]) S.bup[b.k] = { dmg: (S.uv || 0) >= 3 ? 0 : oldBase(b.k), rad: 0 };
  // Umbau 2.91: 5 statt 9 Bomben, eine ausgerüstet, Nachladen/Lager je Bombe, Meisterschaft für goldene Skins, Herausforderungen.
  // Alles Gekaufte bleibt erhalten: alte Bomben gehen in ihre Nachfolger über (oder werden erstattet), Stufen werden zu Upgrades.
  if (!fresh0 && saved.bv !== 2) {
    let back = 0; const note = [];
    if (S.pw.reload) { back += S.pw.reload * Math.round(300 * Math.pow(2.2, S.mine || 0)); }
    delete S.pw.reload; delete S.pwcd.reload;
    const old = (k) => S.bup[k] || { dmg: 0, rad: 0 };
    for (const k of Object.keys(S.bombs)) {
      if (BOMBK[k] || !OLDB[k]) continue;
      const t = OLDB[k], lv = S.bombs[k] || 0;
      if (lv) {
        if (!S.bombs[t]) { S.bombs[t] = lv; S.bup[t] = Object.assign({}, old(k)); note.push(BOMBK[t].n); }
        else { const a = S.bup[t] || (S.bup[t] = { dmg: 0, rad: 0 }), o = old(k); a.dmg = Math.max(a.dmg || 0, o.dmg || 0); a.rad = Math.max(a.rad || 0, o.rad || 0); S.bombs[t] = Math.max(S.bombs[t], lv); back += Math.round((OLDU[k] || 0) * 0.6); }
      }
      if (S.skins[k]) { const to = !S.skins[t] ? t : BOMBS.map((b) => b.k).find((q) => S.bombs[q] && !S.skins[q]); if (to) { S.skins[to] = S.skins[k]; S.skinOn[to] = true; } }
      if (S.sel === k) S.sel = t;
      delete S.bombs[k]; delete S.bup[k]; delete S.skins[k]; delete S.skinOn[k];
    }
    for (const b of BOMBS) {
      if (!S.bombs[b.k]) continue;
      const lv = Math.max(1, S.bombs[b.k] || 1), u = S.bup[b.k] = Object.assign({ dmg: oldBase(b.k), rad: 0, rel: 0, mag: 0, sp: 0 }, S.bup[b.k]);
      u.dmg = Math.min(UPK.dmg.max, (u.dmg || 0) + Math.round((lv - 1) * 0.9));   // alte Bombenstufe 1–5 → Sprengkraft + Nachladen
      u.rel = Math.min(8, (u.rel || 0) + lv - 1);
      S.bombs[b.k] = 1;
    }
    const sb = S.bup.std;   // altes gemeinsames Bombenlager / Nachladen gehört jetzt der Standardbombe
    sb.mag = Math.max(sb.mag || 0, Math.min(6, Math.round((S.up.mag || 0) * 0.6)));
    sb.rel = Math.max(sb.rel || 0, Math.min(8, Math.round((S.up.rel || 0) * 1.43)));
    delete S.up.mag; delete S.up.rel; delete S.up.dmg; delete S.up.rad;
    S.mast = {};   // Meisterschaft aus den schon gesammelten Erzen je Bombe (pro Mine gespeichert)
    for (const ms of Object.values(S.mines || {})) for (const [k0, n] of Object.entries(ms.by || {})) { const k = BOMBK[k0] ? k0 : OLDB[k0]; if (k && S.bombs[k]) S.mast[k] = (S.mast[k] || 0) + n; }
    if (back) S.money += back;
    S.bv = 2; S.mig291 = { back, note };
  }
  for (const b of BOMBS) if (S.bup[b.k]) S.bup[b.k] = Object.assign({ dmg: 0, rad: 0, rel: 0, mag: 0, sp: 0 }, S.bup[b.k]);
  if ((S.uv || 0) < 3) {   // 2.98: alte Stufen (bis 36/12/8/15) → neue 10-Stufen-Skala, Werte bleiben möglichst gleich
    const cl = (v) => Math.max(0, Math.min(10, Math.round(v)));
    for (const b of BOMBS) { const u = S.bup[b.k]; if (!u) continue;
      u.dmg = cl(((u.dmg || 0) - oldBase(b.k)) / ((DMG_TOP - oldBase(b.k)) / 10)); u.rad = cl((u.rad || 0) / 1.2); u.rel = cl((u.rel || 0) / 0.8); }
    if (S.up.bag) S.up.bag = cl(S.up.bag * 0.686);
    S.uv = 3;
  }
  if (S.uv < 4) {   // 6.18: alle Bomben haben dieselbe Grundkraft → schon gekaufte Bomben bekommen so viele Stufen, dass sie gegen hartes Gestein nicht schwächer werden
    for (const b of BOMBS) { const u = S.bup[b.k]; if (!u || !S.bombs[b.k]) continue;
      let old = oldBase(b.k) + (u.dmg || 0) * (DMG_TOP - oldBase(b.k)) / 10;
      if (b.ups) { old = oldBase(b.k) + (u.dmg || 0) * 1.1; for (const q of b.ups) old += (u[q.k] || 0) * 1.2; }
      u.dmg = Math.max(u.dmg || 0, Math.min(10, Math.ceil(old / DMG_TOP * 10 - 1e-6)));
      if (b.k === 'laser') u.cnt = Math.min(5, (u.cnt || 0) + 1);   // Zahl der Laser bleibt gleich (Grundwert jetzt 1 statt 2)
    }
    S.uv = 4;
  }
  for (const b of BOMBS) { const u = S.bup[b.k]; if (u) for (const id in u) if (u[id] > 10) u[id] = 10; }   // Limit lässt sich nicht umgehen
  for (const id in S.up) { const q = UPK[id]; if (q && S.up[id] > q.max) S.up[id] = q.max; }
  S.drillE = Math.max(0, Math.min(1, +S.drillE || 0));
  S.mast = S.mast || {};
  // 6.18: Aufgaben, Steuern, Bauamt und Erfolge entfallen. Gezahlte Gebühren und Steuern gibt es zurück, die Story beginnt als Kampagne neu.
  if (!fresh0 && (saved.run === undefined || !S.kamp)) {
    if (saved.run === undefined) S.run = S.earned || 0;
    if (S.amt && S.amt.paid > 0) S.money += Math.round(S.amt.paid);
    if (!S.st.spent) S.st.spent = Math.max(0, Math.round((S.earned || 0) - S.money));
    if (!S.st.used) { S.st.used = {}; for (const b of BOMBS) if (S.bombs[b.k] && (b.k === 'std' ? S.st.bombs : S.mast[b.k])) S.st.used[b.k] = 1; }
    S.story = { q: [], box: false }; S.sturz = STURZ0();
  }
  for (const k of ['amt', 'cust', 'custNext', 'ach']) delete S[k];
  S.kamp = Object.assign(KAMP0(), S.kamp || {}); S.kamp.fl = S.kamp.fl || {}; S.ziel = S.ziel || {}; S.titel = S.titel || ''; S.st.used = S.st.used || {};
  S.prest = Object.assign(PREST0(), S.prest || {}); S.prest.up = S.prest.up || {}; S.prest.looks = S.prest.looks || {};
  const PV = (k) => PUPK[k].val(Math.min(PUPK[k].max, S.prest.up[k] || 0));   // Wert eines Prestige-Upgrades
  const RL = (i) => S.kamp.rel > i;   // Relikt aus Kapitel i+1 schon verdient?
  const kraftF = () => (1 + PV('kraft')) * (RL(3) ? 1.1 : 1);
  const rab = (v) => { const q = PV('rabatt'); return q ? nice(v * (1 - q)) : v; };   // Mengenrabatt: gilt für Bomben und Upgrades
  const bCost = (bd) => rab(bd.unlock);
  const bOpen = (bd) => S.unl.includes(bd.mine);   // neue Bomben gibt es erst, wenn ihre Mine freigeschaltet ist
  const bagCap = () => Math.round(U('bag') * (RL(5) ? 1.2 : 1));
  const lookF = () => (S.prest.look && LOOKS_P[S.prest.look]) || null;
  if (!BOMBK[S.sel] || !S.bombs[S.sel]) S.sel = 'std';
  const U = (k) => UPK[k].val(S.up[k] || 0);
  const bKey = (t) => (BOMBK[t] ? t : t === 'shard' ? 'scatter' : 'std');
  const bLv = (k, u) => (S.bup[bKey(k)] || {})[u] || 0;
  const UB = (k, u) => (u === 'dmg' ? bDmg(bKey(k), bLv(k, 'dmg')) * kraftF() : UPK[u].val(bLv(k, u)));   // Wert eines Bomben-Upgrades für Bombe k
  const DX = (id) => DRILLX.find((q) => q.k === id).val(bLv('drill', id));
  const SP = (k) => BOMBK[k].sp.val(bLv(k, 'sp'));   // Wert des Spezial-Upgrades (Teilbomben, Bohrtiefe, …)
  const magOf = (k) => BTR.mag.val(bLv(k, 'mag'), BOMBK[k]) + PV('lager');
  const UX = (k, id) => BOMBK[k].ups.find((q) => q.k === id).val(bLv(k, id));   // Upgrade-Wert einer Spezialbombe
  const mechPow = (k) => UB(k, 'dmg') * BOMBK[k].dm * 1.15;   // Kraft gegen hartes Gestein
  const drillPow = () => UB('drill', 'dmg') * BOMBK.drill.dm * DRILL_POW * (R.drillRush > 0 ? 3 : 1);
  const drillLv = () => Object.values(S.bup.drill || {}).reduce((a, b) => a + (+b || 0), 0);
  const headOf = () => { const l = drillLv(); let t = 0; HEADS.forEach((q, i) => { if (l >= q.at) t = i; }); return (headLv = t); };
  headOf();
  const relOf = (k) => BTR.rel.val(bLv(k, 'rel'), BOMBK[k]) * (1 - U('eff')) * (RL(4) ? 0.9 : 1) * (RL(2) ? 0.95 : 1) * (k === 'drill' && R.drillRush > 0 ? 0.18 : 1);
  let mine = MINES[S.mine] || MINES[0];

  // ---------- Welt-Daten ----------
  let N = 0, T = new Uint8Array(0), HP = new Float32Array(0);
  let CUT = H;   // Ebenen-Ansicht: alles oberhalb von CUT ist ausgeblendet (H = aus)
  let ORIG = null;
  let SURF0 = new Int16Array(0);
  // Speicher für eine Mine der Größe size×size anlegen (nur wenn sich die Größe ändert) und Chunks neu aufbauen
  function alloc(size) {
    if (size === W && N) return;
    W = D = size; NCX = NCZ = size / CS; N = W * D * H;
    T = new Uint8Array(N); HP = new Float32Array(N); SURF0 = new Int16Array(W * D);
    buildChunks();
  }
  const R = { oreTotal: 1, oreLeft: 0 };
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  const getT = (x, y, z) => (inb(x, y, z) ? T[idx(x, y, z)] : 0);
  const solid = (x, y, z) => getT(x, y, z) !== 0;
  const solidC = (x, y, z) => y <= CUT && getT(x, y, z) !== 0;   // wie solid, aber ausgeblendete Ebenen zählen als Luft
  const topVis = (x, z) => { x = Math.max(0, Math.min(W - 1, x | 0)); z = Math.max(0, Math.min(D - 1, z | 0)); for (let y = Math.min(H - 1, CUT); y >= 0; y--) if (T[idx(x, y, z)]) return y; return -1; };
  const maxHP = (t) => (t === BED || t === KB.JOEL ? Infinity : BL[t].hp * mine.hp);
  const topAt = (x, z) => { x = Math.max(0, Math.min(W - 1, x | 0)); z = Math.max(0, Math.min(D - 1, z | 0)); for (let y = H - 1; y >= 0; y--) if (T[idx(x, y, z)]) return y; return -1; };

  // Eigene Geländeform je Mine: liefert Höhe, bevorzugtes Erz-Gebiet (rich 0..1) und ggf. eigenen Oberflächen-Block
  function shapeSetup(m, r, base) {
    const amp = m.amp, cx = W / 2, cz = D / 2;
    const rnd = (a, b) => a + r() * (b - a);
    const spots = (n, pad, rmin, rmax) => Array.from({ length: n }, () => ({ x: rnd(pad, W - pad), z: rnd(pad, D - pad), r: rnd(rmin, rmax), h: r() }));
    const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);
    let F;
    if (m.shape === 'dunes') {   // Dünen + Tafelberge (Abbau in den Tafelbergen)
      const mesas = spots(3, 14, 6, 10);
      F = (x, z, fb) => {
        let h = base + Math.sin(x * 0.28 + z * 0.08 + fb * 2) * 2.2 + fb * amp, rich = 0.3, top = 0;
        for (const p of mesas) { const d = dist(x, z, p); if (d < p.r) { h = base + 9 + p.h * 3; rich = 1; top = SSTONE; } else if (d < p.r + 1.6) h = Math.max(h, base + 4); }
        return { h, rich, top };
      };
    } else if (m.shape === 'peaks') {   // Drei Berge + gefrorener See
      const mts = spots(3, 14, 0, 0).map((p) => ({ ...p, hh: rnd(14, 19) })), lake = spots(1, 12, 6, 8)[0], sg = W * 0.11;
      F = (x, z, fb) => {
        let mt = 0; for (const p of mts) mt += p.hh * Math.exp(-(dist(x, z, p) ** 2) / (2 * sg * sg));
        let h = base - 3 + fb * 3 + mt, top = 0;
        if (dist(x, z, lake) < lake.r && mt < 5) { h = base - 4; top = ICE; }
        return { h, rich: Math.min(1, 0.25 + mt / 12), top };
      };
      F.noDeco = (x, z) => dist(x, z, lake) < lake.r + 1;
    } else if (m.shape === 'crater') {   // Vulkan mit Lavasee in der Mitte, Erze rund um den Kraterrand
      F = (x, z, fb) => {
        const d = Math.hypot(x - cx, z - cz), rim = 16 * Math.exp(-(((d - W * 0.24) / (W * 0.09)) ** 2));
        let h = base - 3 + fb * 2 + rim, top = 0;
        if (d < W * 0.15) { h = base - 7 + fb; top = d < W * 0.1 ? MAGMA : 0; }
        return { h, rich: Math.exp(-(((d - W * 0.22) / (W * 0.12)) ** 2)), top };
      };
      F.noDeco = (x, z) => Math.hypot(x - cx, z - cz) < W * 0.17;
    } else if (m.shape === 'spires') {   // Flaches Kristallfeld mit hohen Felsnadeln
      const sp = spots(Math.round(W * D / 380), 6, 1.6, 3.2).map((p) => ({ ...p, hh: rnd(8, 17) }));
      F = (x, z, fb) => {
        let h = base - 4 + fb * amp * 0.6, rich = 0.35;
        for (const p of sp) { const d = dist(x, z, p); if (d < p.r) h += p.hh * (1 - (d / p.r) ** 4 * 0.3); if (d < p.r + 5) rich = 1; }
        return { h, rich };
      };
    } else if (m.shape === 'terraces') {   // Stufen-Terrassen
      F = (x, z, fb) => { const v = base + fb * amp * 1.8; return { h: Math.round(v / 3) * 3 + 1, rich: 0.35 + 0.65 * Math.max(0, fb) }; };
    } else if (m.shape === 'craters') {   // Große Einschlagkrater, Erze darunter
      const cr = spots(Math.round(W * D / 1100), 12, 6, 12).map((p) => ({ ...p, dd: rnd(5, 9) }));
      F = (x, z, fb) => {
        let h = base - 1 + fb * 2, rich = 0.3;
        for (const p of cr) { const d = dist(x, z, p); if (d < p.r) { h -= p.dd * (1 - (d / p.r) ** 2); rich = 1; } else if (d < p.r + 2) h += 1.5; }
        return { h, rich };
      };
    } else if (m.shape === 'canyon') {   // Hochebene mit tiefer Schlucht und Lavafluss
      const off = rnd(-W * 0.1, W * 0.1);
      F = (x, z, fb) => {
        const u = (x - z) / Math.SQRT2 + Math.sin((x + z) * 0.07) * 6 - off, d = Math.abs(u);
        if (d < 7) return { h: base - 12 + d * 1.6, rich: 1, top: d < 2 ? MAGMA : 0 };
        return { h: base + 5 + fb * 2, rich: d < 12 ? 1 : 0.3 };
      };
      F.noDeco = (x, z) => Math.abs((x - z) / Math.SQRT2 + Math.sin((x + z) * 0.07) * 6 - off) < 9;
    } else {   // 'hills': Hügel mit Flusstal (Abbau im Tal)
      const ph = rnd(0, 6);
      F = (x, z, fb) => {
        const zr = cz + Math.sin(x * 0.09 + ph) * D * 0.2, d = Math.abs(z - zr);
        let h = base + 2 + fb * amp * 1.4; if (d < 7) h -= (7 - d) * 1.1;
        return { h, rich: d < 10 ? 1 : 0.4 };
      };
    }
    return F;
  }
  function generate(seed) {
    T.fill(0);
    const r = rng(seed), m = mine, s = seed & 0xffff, mi = MINES.indexOf(m);
    const hgt = new Int16Array(W * D);
    const base = Math.round(H * 0.62);
    const F = shapeSetup(m, r, base);
    const rich = new Float32Array(W * D);   // 0..1: wo die Erz-Adern bevorzugt liegen (eigene Abbaugebiete je Karte)
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      let n = 0, a = 1, f = 0.045, t = 0;
      for (let o = 0; o < 4; o++) { n += (noise3(x * f, 0.5, z * f, s + o * 17) - 0.5) * a; t += a; a *= 0.5; f *= 2; }
      const sh = F(x, z, (n / t) * 2);
      rich[x + z * W] = sh.rich;
      const hv = Math.max(8, Math.min(H - 8, Math.round(sh.h)));
      hgt[x + z * W] = hv; SURF0[x + z * W] = hv;
      for (let y = 0; y <= hv; y++) {
        let b;
        const dep = hv - y;
        if (y === 0 || (y === 1 && hsh(x, y, z, s) < 0.6)) b = BED;
        else if (dep === 0) b = sh.top || m.surf;
        else if (dep <= m.subD) b = m.sub;
        else if (y < H * 0.3) b = m.deep || DEEP;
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
      const i = idx(x, y, z); if (T[i] !== DEEP && T[i] !== BASALT && T[i] !== VOIDR && T[i] !== OBSID) continue;
      if (noise3(x * 0.14, y * 0.14, z * 0.14, s + 55) > 0.76) T[i] = MAGMA;
    }
    // Eis-Linsen
    if (m.ice) for (let y = 10; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const i = idx(x, y, z); if (T[i] !== STONE) continue;
      if (noise3(x * 0.12, y * 0.12, z * 0.12, s + 66) > 0.77) T[i] = ICE;
    }
    const AREA = (W * D) / (48 * 48);
    // Erz-Adern
    const host = (t) => t === m.stone || t === DEEP || t === m.sub || t === MAGMA || t === ICE || t === BASALT || t === VOIDR || t === (m.deep || DEEP);
    for (const [k, nv, t0, t1] of m.ores) {
      const o = OREK[k], len = o.v > 80 ? 3 : o.v > 20 ? 4 : 6;
      for (let v = 0; v < Math.round(nv * 1.1 * AREA); v++) {
        let x = 1 + ((r() * (W - 2)) | 0), z = 1 + ((r() * (D - 2)) | 0);
        for (let tr = 0; tr < 6 && r() > 0.3 + 0.7 * rich[x + z * W]; tr++) { x = 1 + ((r() * (W - 2)) | 0); z = 1 + ((r() * (D - 2)) | 0); }
        const hv = hgt[x + z * W], t = t0 + r() * (t1 - t0);
        let y = mi === 0 ? Math.round(hv - 2 - (1 - t) * (hv - 6) * 0.8)   // Mine 1: t=1 knapp unter der Oberfläche, t=0 tief
          : Math.round(hv - 2 - (0.08 + (1 - t) * 0.62 + (r() - 0.5) * 0.12) * (hv - 6));   // ab Mine 2 (2.98): Schwerpunkt in der Mitte, nichts direkt unter der Oberfläche
        const n = len + ((r() * len) | 0);
        for (let j = 0; j < n; j++) {
          if (inb(x, y, z)) { const i = idx(x, y, z); if (host(T[i])) T[i] = o.id; }
          const d = (r() * 6) | 0;
          if (d === 0) x++; else if (d === 1) x--; else if (d === 2) z++; else if (d === 3) z--; else if (d === 4) y++; else y--;
          x = Math.max(0, Math.min(W - 1, x)); z = Math.max(0, Math.min(D - 1, z)); y = Math.max(2, Math.min(H - 2, y));
        }
      }
    }
    // Flache Erz-Nester 1–4 Blöcke unter der Oberfläche (die zwei billigsten Erze der Mine) – schneller Erfolg am Anfang
    {
      const cheap = m.ores.slice(0, 2).map((q) => OREK[q[0]]);
      for (let v = 0; v < Math.round(75 * AREA); v++) {
        const o = cheap[v % 3 === 2 ? 1 : 0];
        let x = 2 + ((r() * (W - 4)) | 0), z = 2 + ((r() * (D - 4)) | 0);
        let y = hgt[x + z * W] - 1 - (r() < 0.6 ? 0 : 1);
        const nestOk = mi === 0 || v % 3 === 0; if (mi > 0) y -= 2 + (v % 4);   // ab Mine 2: viel weniger und tiefere Nester
        const n = 5 + ((r() * 6) | 0);
        for (let j = 0; j < n; j++) {
          if (nestOk && inb(x, y, z)) { const i = idx(x, y, z); const t = T[i]; if (t === m.sub || t === m.stone || t === DEEP) T[i] = o.id; }
          const d = (r() * 5) | 0;
          if (d === 0) x++; else if (d === 1) x--; else if (d === 2) z++; else if (d === 3) z--; else if (r() < 0.5) y--;
          x = Math.max(1, Math.min(W - 2, x)); z = Math.max(1, Math.min(D - 2, z)); y = Math.max(2, Math.min(hgt[x + z * W] - 1, y));
        }
      }
    }
    // Schatztruhen
    for (let c = 0, tries = 0; c < Math.round(m.chests * AREA) && tries < 900; tries++) {
      const x = 2 + ((r() * (W - 4)) | 0), z = 2 + ((r() * (D - 4)) | 0), hv = hgt[x + z * W];
      const y = 3 + ((r() * Math.max(1, hv - 12)) | 0);
      const i = idx(x, y, z); if (host(T[i])) { T[i] = CHEST; c++; }
    }
    // Deko oben drauf
    const nDeco = m.deco === 'tree' ? 14 : m.deco === 'pine' ? 16 : m.deco === 'cactus' ? 12 : m.deco === 'spike' ? 14 : m.deco === 'mush' ? 13 : m.deco === 'meteor' ? 9 : m.deco === 'obsid' ? 16 : 18;
    for (let c = 0; c < Math.round(nDeco * AREA); c++) {
      const x = 2 + ((r() * (W - 4)) | 0), z = 2 + ((r() * (D - 4)) | 0), y = hgt[x + z * W] + 1;
      if (y > H - 9 || T[idx(x, y - 1, z)] !== m.surf || F.noDeco && F.noDeco(x, z)) continue;
      // Bäume/Tannen nur auf ebenem Boden: am Hang steckt die Krone sonst im Nachbarhügel (Zufallsfolge bleibt gleich, gespeicherte Minen passen weiter)
      let flat = true;
      if (m.deco === 'tree' || m.deco === 'pine') for (let a = -2; a <= 2 && flat; a++) for (let cc = -2; cc <= 2; cc++) { const nx = x + a, nz = z + cc; if (nx >= 0 && nz >= 0 && nx < W && nz < D && hgt[nx + nz * W] > y) { flat = false; break; } }
      const put = (a, b, cc, t) => { if (flat && inb(a, b, cc) && !T[idx(a, b, cc)]) T[idx(a, b, cc)] = t; };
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
      } else if (m.deco === 'mush') {   // Riesenpilz
        const th = 3 + ((r() * 3) | 0), cr = 2 + ((r() * 2) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, STEM);
        for (let a = -cr; a <= cr; a++) for (let cc = -cr; cc <= cr; cc++) { const d2 = a * a + cc * cc; if (d2 <= cr * cr + 1) put(x + a, y + th, z + cc, CAP); if (d2 <= (cr - 1) * (cr - 1) + 1) put(x + a, y + th + 1, z + cc, CAP); }
      } else if (m.deco === 'meteor') {   // Krater mit glühendem Brocken
        const cr = 3 + ((r() * 2) | 0);
        for (let a = -cr; a <= cr; a++) for (let cc = -cr; cc <= cr; cc++) { const d2 = a * a + cc * cc; if (d2 > cr * cr) continue; const xx = x + a, zz = z + cc; if (!inb(xx, y - 1, zz)) continue; const dd = Math.round(1.6 * (1 - d2 / (cr * cr + 1))); for (let k = 0; k < dd; k++) T[idx(xx, y - 1 - k, zz)] = 0; }
        const by = y - 2; for (let a = 0; a < 2; a++) for (let cc = 0; cc < 2; cc++) for (let k = 0; k < 2; k++) if (inb(x + a, by + k, z + cc)) T[idx(x + a, by + k, z + cc)] = r() < 0.35 ? MAGMA : METEOR;
      } else if (m.deco === 'obsid') {
        const th = 3 + ((r() * 5) | 0);
        for (let j = 0; j < th; j++) { put(x, y + j, z, OBSID); if (j < th - 2 && r() < 0.5) put(x + (r() < 0.5 ? 1 : -1), y + j, z, OBSID); }
        if (r() < 0.6) put(x, y + th, z, MAGMA);
        if (r() < 0.5) for (let a = -2; a <= 2; a++) for (let cc = -2; cc <= 2; cc++) { const q = idx(Math.max(0, Math.min(W - 1, x + 3 + a)), y - 1, Math.max(0, Math.min(D - 1, z + cc))); if (a * a + cc * cc < 4.5 && T[q] === OBSID) T[q] = MAGMA; }
      } else {
        const th = 2 + ((r() * 4) | 0);
        for (let j = 0; j < th; j++) put(x, y + j, z, CRYSTAL);
        if (r() < 0.6) put(x + 1, y, z, CRYSTAL);
      }
    }
    if (F.post) F.post(hgt);
    ORIG = T.slice();
  }
  function countOres() { let n = 0; for (let i = 0; i < N; i++) if (BL[T[i]] && BL[T[i]].ore) n++; return n; }
  // Weggesprengte Blöcke als Läufe [Abstand zum letzten Lauf, Länge] in Basis 36 – kompakt auch bei großen Karten
  function holesEncode() {
    const out = []; let i = 0, last = 0;
    while (i < N) { if (ORIG[i] && !T[i]) { const s0 = i; while (i < N && ORIG[i] && !T[i]) i++; out.push((s0 - last).toString(36), (i - s0).toString(36)); last = i; } else i++; }
    return out.join(',');
  }
  function holesApply(str) {
    if (!str) return;
    const a = typeof str === 'string' ? str.split(',').map((q) => parseInt(q, 36)) : str;
    let pos = 0;
    for (let k = 0; k + 1 < a.length; k += 2) { const st = pos + a[k], e = st + a[k + 1]; for (let i = st; i < e && i < N; i++) T[i] = 0; pos = e; }
  }
  const mineState = (i) => {
    const m = MINES[i]; let st = S.mines[i];
    if (!st || st.w !== m.size) st = S.mines[i] = { seed: (Math.random() * 1e9) | 0, w: m.size, holes: '' };
    return st;
  };
  function saveMineState() { if (ORIG && S.mines[S.mine]) S.mines[S.mine].holes = holesEncode(); if (ORIG) kamp.merken(); }
  function loadMine(fresh) {
    if (typeof CITY !== 'undefined' && CITY.ok) setTimeout(cityBuild, 0);   // Stadt passend zur neuen Insel
    mine = MINES[S.mine] || MINES[0];
    const st = mineState(S.mine);
    alloc(mine.size);
    generate(st.seed);
    let tot = 0; for (let i = 0; i < N; i++) if (BL[ORIG[i]] && BL[ORIG[i]].ore) tot++;
    R.oreTotal = Math.max(1, tot);
    holesApply(st.holes);
    if (st.gold) for (const q of st.gold.split(',')) { const i = parseInt(q, 36); if (i < N && T[i]) { if (!(BL[ORIG[i]] && BL[ORIG[i]].ore)) tot++; T[i] = OREK.gold.id; } }
    R.oreTotal = Math.max(1, tot); kamp.laden();
    for (let i = 0; i < N; i++) HP[i] = T[i] ? maxHP(T[i]) : 0;
    R.oreLeft = countOres(); R.emptyWarn = false;
    root.style.background = `linear-gradient(180deg, ${mine.sky[0]}, ${mine.sky[1]})`;
    for (const c of chunks) c.dirty = true;
    CUT = H; R.li = 0; camT[0] = W / 2; camT[2] = D / 2; camT[1] = avgTop() - 10; CT.home = camT.slice(); CT.t = camT.slice(); CT.dist = cam.dist = defDist(); R.oreTotal0 = R.oreTotal; makeLevels(); if (ui.level) ui.level();
  }
  const avgTop = () => { let s = 0; for (let i = 0; i < W * D; i++) s += SURF0[i]; return s / (W * D) - 2; };

  // ---------- GL ----------
  const PC = prog(gl, VS_C, FS_C), PI = prog(gl, VS_I, FS_I);
  // Schattenkarte der Sonne: nur neu, wenn sich Blöcke oder die Stadt ändern (iPad-schonend)
  const SD = { size: MOBILE ? 1024 : 2048, L: null, ok: false };   // Karte für alles, was sich bewegt: jedes Bild neu, nur rund um den Blickpunkt
  const SH = { size: MOBILE ? 2048 : TAB ? 3072 : 4096, tex: null, fb: null, L: null, ok: false, dirty: true, last: 0, sun: [0, 0, 0] };
  const PSc = prog(gl, `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uL; void main(){ gl_Position=uL*vec4(aP,1.); }`, `#version 300 es
precision mediump float; void main(){}`);
  const PSm = prog(gl, `#version 300 es
layout(location=0) in vec3 aP; layout(location=3) in float aS; uniform float uDk; uniform mat4 uL; void main(){ gl_Position=aS>uDk+.5?vec4(2.,2.,2.,1.):uL*vec4(aP/64.,1.); }`, `#version 300 es
precision mediump float; void main(){}`);
  const karteNeu = (SH, unit) => { try {
    SH.tex = gl.createTexture(); gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, SH.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH.size, SH.size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    SH.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, SH.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, SH.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    SH.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
  } catch (e) { SH.ok = false; } };
  karteNeu(SH, gl.TEXTURE3); karteNeu(SD, gl.TEXTURE5);
  function shadowMatrix(cx = W / 2, cy = (typeof CITY !== 'undefined' && CITY.G) || H * 0.6, cz = D / 2, hs = Math.max(W, D) / 2 + 52, raster = 0) {   // Ortho-Projektion aus Sonnenrichtung über Grundstück + nahe Stadt
    const f = [-sun[0], -sun[1], -sun[2]], up = [0, 1, 0];
    const r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; const rl = Math.hypot(...r); r[0] /= rl; r[1] /= rl; r[2] /= rl;
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (raster) { const c = [cx, cy, cz], q = 2 * hs / raster, a = dot(r, c), b = dot(u, c), da = Math.round(a / q) * q - a, db = Math.round(b / q) * q - b; cx += r[0] * da + u[0] * db; cy += r[1] * da + u[1] * db; cz += r[2] * da + u[2] * db; }   // auf ganze Bildpunkte einrasten, sonst flimmern die Kanten
    const e = [cx - f[0] * 260, cy - f[1] * 260, cz - f[2] * 260];
    const n = 1, fa = 560, V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1];
    const P = [1 / hs, 0, 0, 0, 0, 1 / hs, 0, 0, 0, 0, -2 / (fa - n), 0, 0, 0, -(fa + n) / (fa - n), 1];
    const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + rr] * V[c * 4 + k]; o[c * 4 + rr] = s; } return o;
  }
  function shadowPass() {
    if (!ISLE && SH.sun[0] * sun[0] + SH.sun[1] * sun[1] + SH.sun[2] * sun[2] < SH.cos && DS.st > 0.005) SH.dirty = true;   // Sonne ist ein Stück weitergewandert
    if (ISLE || !SH.ok || !SH.dirty || (R.time - SH.last < 0.15 && SH.L)) return;
    SH.dirty = false; SH.last = R.time; SH.L = shadowMatrix(); SH.sun = sun.slice(); SH.n = (SH.n || 0) + 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, SH.fb); gl.viewport(0, 0, SH.size, SH.size); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 3);
    gl.useProgram(PSc.p); gl.uniformMatrix4fv(PSc.u.uL, false, SH.L);
    for (const c of chunks) if (c.n) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
    if (typeof CITY !== 'undefined' && CITY.ok && CITY.st && CITY.st.n) { gl.useProgram(PSm.p); gl.uniform1f(PSm.u.uDk, winter.stufe()); gl.uniformMatrix4fv(PSm.u.uL, false, SH.L); gl.bindVertexArray(CITY.st.vao); gl.drawArrays(gl.TRIANGLES, 0, CITY.st.ns); if (R.ich) fahndung.bruch(); gl.bindVertexArray(CITY.vao); baustelle.schatten(m4, (k, M) => { const a = CITY.idx[k]; gl.uniformMatrix4fv(PSm.u.uL, false, m4.mul(SH.L, M)); gl.drawArrays(gl.TRIANGLES, a.o, a.n); }); }
    gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function dynPass() {   // bewegliche Schatten
    SD.an = false; if (ISLE || !SD.ok || !SH.ok || DS.st < 0.02) return; const stadt = CITY.ok && CITY.st && CITY.st.n, far = sicht(PRO.flat), hs = Math.min(far, Math.ceil(Math.max(20, cam.dist * 1.25 + 8) / 6) * 6), t = cam.tg, e = cam.eye, l = Math.hypot(t[0] - e[0], t[2] - e[2]) || 1, v = Math.min(hs * 0.35, cam.dist * 0.4) * (1 - cam.dist / 200), cx = t[0] + (t[0] - e[0]) / l * v, cz = t[2] + (t[2] - e[2]) / l * v;
    SD.L = shadowMatrix(cx, t[1], cz, hs, SD.size); SD.an = true; const near = (q, r = 6) => Math.abs(q.x - cx) < hs + r && Math.abs(q.z - cz) < hs + r;
    gl.bindFramebuffer(gl.FRAMEBUFFER, SD.fb); gl.viewport(0, 0, SD.size, SD.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.useProgram(PSm.p); gl.uniform1f(PSm.u.uDk, 9);
    if (stadt) {
      gl.bindVertexArray(CITY.vao); FLAT = true;
      for (const c of [...(CITY.parked || []), ...CITY.cars, ...CITY.jagd, ...CITY.eigen]) if (!c.hid && near(c)) cityPart(c.k, c.KM || m4.mul(m4.tr(c.x, CITY.G - 0.02, c.z), m4.ry(c.yaw)));
      for (const p of CITY.peds) if (!p.hid && near(p)) { drawPerson(p, p); if (p.dog && p.hand) drawDog(p.dog); }
      for (const w of CITY.walk) if (near(w)) { w.ph = w.ph || 0; w.v = w.wait || w.stay ? 0 : w.sp; drawPerson(w, Object.assign({}, LOOKS[w.who], { box: w.box })); }
      for (const p of betrieb.acts) if (!p.hid && !p.veh && !p.room && !p.unt && near(p)) drawPerson(p, p);
      spieler.zeichne(true); raeumen.schatten(cityPart, m4, near); tiere.draw({ cityPart, m4, box: () => {} }, true); FLAT = false; }
    if (geschenk.P.length || R.bombs.length) { const q0 = R.meshQ; R.meshQ = []; geschenk.draw(); for (const b of R.bombs) drawBomb(b, true); gl.bindVertexArray(BMESH.vao); for (const q of R.meshQ) if (!q.xr) { gl.uniformMatrix4fv(PSm.u.uL, false, m4.mul(SD.L, q.M)); gl.drawArrays(gl.TRIANGLES, BMESH.idx[q.k].o, BMESH.idx[q.k].n); } R.meshQ = q0; }
    gl.bindVertexArray(null); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function shadowUniforms(P) {   // für jedes Programm, das Schatten empfängt
    gl.uniform1i(P.u.uDnM, 5); gl.uniform3f(P.u.uDn, SD.an ? 1 : 0, SD.size, 0.00035); if (SD.L) gl.uniformMatrix4fv(P.u.uDL, false, SD.L);
    gl.uniform1i(P.u.uShM, 3); gl.uniform1f(P.u.uShOn, SH.ok && SH.L && !ISLE ? 1 : 0); gl.uniform1f(P.u.uShS, SH.size); if (SH.L) gl.uniformMatrix4fv(P.u.uL, false, SH.L); if (P.u.uSun) gl.uniform3fv(P.u.uSun, sun);
    gl.uniform1f(P.u.uSt, DS.st); gl.uniform3fv(P.u.uSC, DS.S); gl.uniform3fv(P.u.uLC, DS.L);
    if (P.u.uWin) { gl.uniform3fv(P.u.uWin, DS.win); gl.uniform1f(P.u.uLamp, DS.lamp); }
    if (P.u.uLr) gl.uniform4f(P.u.uLr, LM.x, LM.z, 1 / (LM.span || 1), CITY.G);
    if (P.u.uLm) { gl.uniform1i(P.u.uLm, 2); gl.uniform1f(P.u.uNi, CITY.ok && LM.tex ? DS.lamp : 0); gl.uniform4f(P.u.uLr, LM.x, LM.z, 1 / LM.span, CITY.G); }
  }
  let chunks = [];
  function buildChunks() {
    for (const c of chunks) { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.vb); gl.deleteBuffer(c.ib); }
    chunks = [];
    for (let cy = 0; cy < NCY; cy++) for (let cz = 0; cz < NCZ; cz++) for (let cx = 0; cx < NCX; cx++) chunks.push({ cx, cy, cz, vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, dirty: true });
  }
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
    o3[u] += su; const a = solidC(o3[0], o3[1], o3[2]) ? 1 : 0;
    o3[v] += sv; const c = solidC(o3[0], o3[1], o3[2]) ? 1 : 0;
    o3[u] -= su; const b = solidC(o3[0], o3[1], o3[2]) ? 1 : 0;
    return a && b ? 0 : 3 - (a + b + c);
  }
  const AOV = [0.52, 0.68, 0.84, 1];
  function quad(d, s, u, v, u0, u1, v0, v1, col, L, glow, tex = 0, c2 = 0) {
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
      VU[b] = col[0]; VU[b + 1] = col[1]; VU[b + 2] = col[2]; VU[b + 3] = Math.max(0, Math.min(255, lt * 227)); VU[b + 4] = glow * 255; VU[b + 5] = c2 >> 8; VU[b + 6] = c2 & 255; VU[b + 7] = tex;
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
      if (y > CUT) break;
      const i = idx(x, y, z), t = T[i]; if (!t) continue;
      const B = BL[t];
      const dm = t === BED || t === KB.JOEL ? 0 : Math.max(0, Math.min(1, 1 - HP[i] / maxHP(t)));
      const jf = (0.93 + mixH(x, y, z) * 0.13) * (1 - 0.42 * dm);
      const dep = SURF0[x + z * W] - y;
      const df = dep > 1 ? Math.max(0.5, 1 - (dep - 1) * 0.013) : 1;
      for (let f = 0; f < 6; f++) {
        const [d, s] = DIRS[f], [, u, v] = AXS[d];
        p3[0] = x; p3[1] = y; p3[2] = z; p3[d] += s;
        const nx = p3[0], ny = p3[1], nz = p3[2];
        const cutF = ny > CUT && ny < H && T[idx(nx, ny, nz)] !== 0;   // Schnittfläche der Ebenen-Ansicht
        const edge = nx < 0 || nz < 0 || nx >= W || nz >= D || ny < 0 || cutF;
        if (!edge && ny < H && T[idx(nx, ny, nz)]) continue;
        p3[0] = x; p3[1] = y; p3[2] = z;
        const sh = SHADE[f] * df;
        Lq[0] = AOV[aoAt(d, s, u, v, 0, 0)] * sh; Lq[1] = AOV[aoAt(d, s, u, v, 1, 0)] * sh; Lq[2] = AOV[aoAt(d, s, u, v, 1, 1)] * sh; Lq[3] = AOV[aoAt(d, s, u, v, 0, 1)] * sh;
        if (edge) { const q = cutF ? 0.62 : 0.82; Lq[0] *= q; Lq[1] *= q; Lq[2] *= q; Lq[3] *= q; }
        if (B.ore || t === CHEST) {
          const hostT = y < H * 0.3 ? (mine.deep || DEEP) : mine.stone;
          const hc = jit(BL[hostT].c, jf, tmpC2);
          if (edge) { quad(d, s, u, v, 0, 1, 0, 1, hc, Lq, 0, TEXK[hostT] || 3); continue; }
          if (t === CHEST) {
            const wc = jit(B.c, jf, tmpC); quad(d, s, u, v, 0, 1, 0, 1, wc, Lq, 0);
            const gc = [255 * (1 - 0.3 * dm), 196 * (1 - 0.3 * dm), 58 * (1 - 0.3 * dm)];
            if (d === 1) quad(d, s, u, v, 0.42, 0.58, 0, 1, gc, Lq, 0.5);
            else { quad(d, s, u, v, 0, 1, 0.55, 0.7, gc, Lq, 0.4); quad(d, s, u, v, 0.4, 0.6, 0.35, 0.55, gc, Lq, 0.6); }
            continue;
          }
          const oc = jit(B.c, jf * (0.95 + hsh(x, y, z, 3) * 0.1), tmpC);
          quad(d, s, u, v, 0, 1, 0, 1, hc, Lq, B.ore.g, 128 + (TEXK[hostT] || 3), c565(oc));
          continue;
        }
        const c0 = jit(B.c, jf, tmpC);
        if (B.top) {
          if (f === 2) { quad(d, s, u, v, 0, 1, 0, 1, jit(B.top, jf, tmpC2), Lq, B.glow, 1); continue; }   // Deckel
          if (d !== 1) {   // Seite mit Gras-/Schnee-Rand oben
            quad(d, s, u, v, 0, 1, 0, 1, c0, Lq, B.glow, 64 + (TEXK[t] || 2), c565(jit(B.top, jf, tmpC2)));
            continue;
          }
        }
        quad(d, s, u, v, 0, 1, 0, 1, c0, Lq, B.glow, TEXK[t] || 3);
      }
    }
    gl.bindVertexArray(ch.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, ch.vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(VB, 0, nv * 20), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ch.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, IB.subarray(0, ni), gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    ch.n = ni; ch.dirty = false; SH.dirty = true;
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
  const MAXI = 6500, IS = 11;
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
  const cam = { tg: [0, 0, 0], yaw: 0.8, pitch: 0.82, dist: 80, eye: [0, 0, 0], vp: null, fov: 0.78 };
  const CT = { yaw: 0.8, pitch: 0.82, dist: 80, t: [W / 2, 40, D / 2], vy: 0, home: null };   // Ziele, zu denen die Kamera weich gleitet
  const PMIN = () => (CITY.ok ? -0.2 : 0.42), PMAX = 1.36, DMIN = 18; let DMAX = 140;
  const defDist = () => { DMAX = W * 2.7; return 22 + W * 1.25; };
  // Ebenen: 0 = Oberfläche, dann alle 4 Blöcke tiefer
  R.levels = [H]; R.li = 0;
  function makeLevels() { R.surf = Math.round(avgTop() + 10); R.levels = [H]; for (let y = Math.floor(avgTop() + 10) - 4; y >= 6; y -= 4) R.levels.push(y); }
  function setLevel(i, quiet) {
    i = Math.max(0, Math.min(R.levels.length - 1, i));
    if (i === R.li && !quiet) return; if (R.look || R.fol) lookEnd();
    const old = CUT; R.li = i; CUT = R.levels[i];
    // Nur die Chunks, die zwischen alter und neuer Schnitthöhe liegen, ändern sich → sofort neu bauen (nicht über
    // mehrere Bilder verteilt), sonst fehlen kurz bzw. bei laufenden Explosionen dauerhaft Teile der oberen Ebenen.
    const lo = Math.min(old, CUT) - 1, hi = Math.max(old, CUT) + 1;
    for (const c of chunks) if (c.cy * CS <= hi && c.cy * CS + CS - 1 >= lo) meshChunk(c);
    R.hover = null;
    if (CT.home) CT.t[1] = i === 0 ? CT.home[1] : CUT - 2;
    if (i > 0) CT.dist = Math.min(CT.dist, 72);
    if (ui.level) ui.level();
    if (!quiet) { sTone(i ? 420 - i * 12 : 620, 0.08, 'triangle', 0.07); toast(i ? `Ebene −${R.surf - CUT}: Bomben fallen direkt auf diese Ebene` : 'Zurück an der Oberfläche', 'layers'); }
  }
  function camReset() { R.lookC = null; lookEnd(); CT.yaw = 0.8; CT.pitch = 0.82; CT.dist = defDist(); CT.vy = 0; if (CT.home) CT.t = CT.home.slice(); }
  function camStep(dt) {
    if (CT.vy) { CT.yaw += CT.vy * dt; CT.vy *= Math.exp(-dt * 4.5); if (Math.abs(CT.vy) < 0.02) CT.vy = 0; }
    if (R.fol) { const p = R.fol; if (p.hid || p.dead) { if ((R.folT = (R.folT || 0) + dt) > 2.5) lookEnd(); } else { R.folT = 0; CT.t = [p.x, CITY.G + 1.35 + (p.veh || p.plat ? p.gy : 0), p.z]; CT.dist = Math.max(4, Math.min(14, CT.dist)); } }
    if (R.unten) karte.takt(dt); const k = 1 - Math.exp(-dt * (R.unten && !R.unten.zug ? 5 : 13));
    cam.yaw += (CT.yaw - cam.yaw) * k; cam.pitch += (CT.pitch - cam.pitch) * k; cam.dist += (CT.dist - cam.dist) * k;
    for (let a = 0; a < 3; a++) camT[a] += (CT.t[a] - camT[a]) * k;
  }
  // Bildrate messen; bleibt sie unter 40 Bildern/s, wird schrittweise etwas gröber gezeichnet (höchstens drei Stufen)
  const FPS = { k: Math.max(PRO.min, Math.min(1, +store.get('gErzLeist', 1) || 1)), st: Math.max(0, Math.min(2, +store.get('gErzStufe', 0) || 0)), v: 0, n: 0, t: 0, warm: MOBILE ? 2 : 3 };   // gemerkt, damit der nächste Start gleich flüssig ist
  const sicht = (d) => d * (FPS.st === 2 ? 0.55 : FPS.st ? 0.75 : 1);   // Sparstufe: Kleinkram und Figuren-Details nur noch näher dran
  function fpsStep(ms) {
    if (ms > 250 || document.hidden) { FPS.n = FPS.t = 0; return; }   // Pause oder anderer Tab
    FPS.n++; FPS.t += ms; if (FPS.t < (MOBILE ? 1500 : 2500)) return;
    const v = FPS.n * 1000 / FPS.t; FPS.v = v; FPS.n = FPS.t = 0;
    if (FPS.warm > 0) { FPS.warm--; return; }   // Laden und Aufbau nicht mitzählen
    if (v >= PRO.soll) FPS.low = 0; else if ((FPS.low = (FPS.low || 0) + 1) >= 2) { FPS.low = 0; if (FPS.st < 2 && FPS.k <= (FPS.st ? 0.75 : 0.87)) { FPS.st++; store.set('gErzStufe', FPS.st); } else if (FPS.k > PRO.min) { FPS.k = Math.max(PRO.min, FPS.k * 0.86); store.set('gErzLeist', FPS.k); resize(); } else if (FPS.st < 2) { FPS.st++; store.set('gErzStufe', FPS.st); } }
  }
  let cw = 1, chh = 1, dpr = 1;
  function resize() {
    const r = root.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, PRO.dpr) * FPS.k;
    cw = Math.max(1, r.width); chh = Math.max(1, r.height);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(chh * dpr);
  }
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  function freiBis(t, yaw, pitch, d) {   // Zuschauen: wie weit kann die Kamera zurück, ohne in einem Haus zu stecken?
    const H2 = CITY.foot ? CITY.foot.filter((f) => /^(f_h|b_|shop|tree)/.test(f.k) && !(t[0] > f.x0 && t[0] < f.x1 && t[2] > f.z0 && t[2] < f.z1) && Math.abs((f.x0 + f.x1) / 2 - t[0]) < d + 9 && Math.abs((f.z0 + f.z1) / 2 - t[2]) < d + 9) : [], cp = Math.cos(pitch);
    for (let a = 0.6; a < d; a += 0.3) { const x = t[0] + Math.sin(yaw) * cp * a, y = t[1] + Math.sin(pitch) * a, z = t[2] + Math.cos(yaw) * cp * a; for (const f of H2) if (x > f.x0 - 0.35 && x < f.x1 + 0.35 && z > f.z0 - 0.35 && z < f.z1 + 0.35 && y < f.y1) return Math.max(1.6, a - 0.3); } return d;
  }
  function freiWinkel(o) {   // beste Blickrichtung beim Antippen: möglichst nah an der jetzigen, aber mit freier Sicht
    const t = [o.x, CITY.G + 1.35 + (o.plat ? o.gy : 0), o.z]; let b = CT.yaw, m = -1e9; for (let i = 0; i < 16; i++) { const y = CT.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.3927, q = freiBis(t, y, CT.pitch, CT.dist) - Math.abs(Math.ceil(i / 2)) * 0.35; if (q > m + 0.01) { m = q; b = y; } } CT.yaw = b;
  }
  function camUpdate() {
    if (R.ich) { spieler.kamera(cam, R.dt || 0.016); cam.vp = mul(persp(cam.fov, cw / chh, 0.08, 600), lookAt(cam.eye, cam.tg, [0, 1, 0])); return; }
    let cp = Math.cos(cam.pitch);
    const sh = Math.min(1, R.shake) * 0.55, sx = Math.sin(R.time * 53) * sh, sy = Math.sin(R.time * 41 + 1) * sh * 0.6, sz = Math.sin(R.time * 47 + 2) * sh;
    // 3.9: Wer die Kamera flach zieht, schaut in den Himmel. Dafür rückt sie über die Straße heran, statt in den Häusern zu stecken
    const low = CITY.ok && !R.look && !R.fol && !R.unten ? Math.max(0, Math.min(1, (0.42 - cam.pitch) / 0.62)) : 0, sm = (a, x) => { const t = Math.min(1, x / a); return t * t * (3 - 2 * t); }, tg = cam.tg; let de = cam.dist;
    tg[0] = camT[0]; tg[1] = camT[1]; tg[2] = camT[2];
    let cph = cam.pitch; if (R.fol && CITY.ok) { let q = freiBis(camT, cam.yaw, cph, de), zp = 0; for (const e of [0.25, 0.5, 0.75]) { if (q >= Math.min(de, 4.5)) break; const w = freiBis(camT, cam.yaw, Math.min(1.25, cam.pitch + e), de); if (w > q) { q = w; zp = Math.min(1.25, cam.pitch + e) - cam.pitch; } } R.fzp = (R.fzp || 0) + (zp - (R.fzp || 0)) * Math.min(1, (R.dt || 0.016) * 5); cph += R.fzp; q = Math.max(2.6, freiBis(camT, cam.yaw, cph, de));   // zu eng? Dann steiler von oben
      R.fde = R.fde === undefined ? q : q < R.fde ? q : Math.min(q, R.fde + (R.dt || 0.016) * 5); de = R.fde; cp = Math.cos(cph); } else R.fde = undefined;
    if (low > 0) {
      tg[1] += (CITY.G + 14 - camT[1]) * sm(0.55, low); const dx = Math.sin(cam.yaw), dz = Math.cos(cam.yaw), B = 8;
      const ex = Math.min(dx > 1e-3 ? (W + B - tg[0]) / dx : dx < -1e-3 ? (-B - tg[0]) / dx : 1e9, dz > 1e-3 ? (D + B - tg[2]) / dz : dz < -1e-3 ? (-B - tg[2]) / dz : 1e9) / cp;
      de += (Math.max(12, Math.min(de, ex)) - de) * sm(0.2, low); if (cam.pitch < 0) de = Math.min(de, 9 / -Math.sin(Math.min(-1e-3, cam.pitch)));   // nie unter die Straße
    }
    cam.eye = [tg[0] + Math.sin(cam.yaw) * cp * de + sx, tg[1] + Math.sin(cph) * de + sy, tg[2] + Math.cos(cam.yaw) * cp * de + sz];
    const v = lookAt(cam.eye, [tg[0] + sx, tg[1] + sy, tg[2] + sz], [0, 1, 0]);
    cam.vp = mul(persp(cam.fov, cw / chh, 0.5, 600), v);
  }
  function rayAt(px, py) {
    const e = cam.eye, f = [cam.tg[0] - e[0], cam.tg[1] - e[1], cam.tg[2] - e[2]]; let l = Math.hypot(...f); f[0] /= l; f[1] /= l; f[2] /= l;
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
      if (c[0] >= 0 && c[2] >= 0 && c[0] < W && c[2] < D && c[1] >= 0 && c[1] < H && c[1] <= CUT && T[idx(c[0], c[1], c[2])]) return { x: c[0], y: c[1], z: c[2] };
      const a = tM[0] < tM[1] ? (tM[0] < tM[2] ? 0 : 2) : (tM[1] < tM[2] ? 1 : 2);
      c[a] += st[a]; tM[a] += tD[a];
      if (c[0] < -1 || c[2] < -1 || c[0] > W || c[2] > D || c[1] < -1 || c[1] > H + 31) return null;
    }
    return null;
  }
  function project(x, y, z) {
    const m = cam.vp; if (!m) return null; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0) return null; return [(cx / w * 0.5 + 0.5) * cw, (1 - (cy / w * 0.5 + 0.5)) * chh];
  }

  // ---------- Laufzeit ----------
  Object.assign(R, { rr: 0, bt: [], goldNext: null, burns: [], fx: [], xq: [], xTotal: 0, xDone: 0, xLoad: 0, uiDirty: false, shake: 0, ammo: {}, relT: 0, bombs: [], parts: [], fl: [], texts: [], sched: [], armed: null, radar: 0, radarList: [], radarC: null, rush: 0, hover: null, tapMark: 0, time: 0, saveT: 0, lastBoom: 0, fullWarn: 0 });

  // ---------- Ton ----------
  let AC = null, master = null, nbuf = null;
  function au() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = S.mute ? 0 : 0.55; master.connect(AC.destination); const n = AC.sampleRate * 1.5; nbuf = AC.createBuffer(1, n, AC.sampleRate); const dd = nbuf.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = Math.random() * 2 - 1; } catch (e) { AC = null; } }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function sBoom(size) {
    if (MOBILE && navigator.vibrate && R.time - (R.lastVib || 0) > 0.12) { R.lastVib = R.time; try { navigator.vibrate(Math.min(60, 12 + size * 6)); } catch (e) { /* egal */ } }   // Android: kurzes Rütteln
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
  // Teilchen: feste Obergrenze. Ist sie erreicht, wird das neue Teilchen verworfen (früher shift() = sehr teuer bei 2200 Teilchen)
  const PARTMAX = MOBILE ? 1000 : 1800;
  function part(p) { if (R.parts.length < PARTMAX) R.parts.push(p); }
  const fxScale = () => Math.max(0.2, 1 - R.parts.length / PARTMAX) / (1 + R.xLoad * 0.15);   // weniger Effekte, wenn viel los ist
  function debris(x, y, z, c) {
    const a = Math.random() * 6.283, sp = 4 + Math.random() * 9;
    part({ k: 0, x, y, z, vx: Math.cos(a) * sp, vy: 5 + Math.random() * 11, vz: Math.sin(a) * sp, s: 0.22 + Math.random() * 0.25, c: [c[0] / 255, c[1] / 255, c[2] / 255], e: 0, life: 1.6 + Math.random() * 1.6, t: 0, rot: Math.random() * 6, rs: (Math.random() - 0.5) * 14 });
  }
  function lookFunken(x, y, z, Rr) {   // Prestige-Look: farbige Funken (nur Optik)
    const L = lookF(); if (!L) return; const n = Math.round(Math.min(26, 8 + Rr * 3) * fxScale());
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), v = (4 + Math.random() * 6) * (0.6 + Rr * 0.12); part({ k: 5, x, y: y + 0.5, z, vx: Math.cos(a) * v, vy: 3 + u * 8, vz: Math.sin(a) * v, s: 0.14 + Math.random() * 0.12, c: L.f[i % L.f.length], e: 1, life: 1.1 + Math.random() * 0.9, t: 0, rot: 0, rs: 5, ph: Math.random() * 6 }); }
  }
  function fireBurst(x, y, z, Rr) {
    lookFunken(x, y, z, Rr);
    const n = Math.round(Math.min(70, 14 + Rr * 9) * fxScale());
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
  function shockwave(x, y, z, Rr) {   // flacher Staubring + mehr Brocken
    const n = Math.round(34 * fxScale());
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, sp = Rr * 3.2 + Math.random() * 3; part({ k: 2, x: x + Math.cos(a) * Rr * 0.6, y: y + 0.3, z: z + Math.sin(a) * Rr * 0.6, vx: Math.cos(a) * sp, vy: 0.4 + Math.random(), vz: Math.sin(a) * sp, s: 0.45 + Math.random() * 0.35, c: [0.72, 0.62, 0.5], e: 0, life: 0.9 + Math.random() * 0.4, t: 0, rot: Math.random() * 6, rs: 2 }); }
    R.shake = Math.min(1.2, R.shake + 0.5); sTone(70, 0.5, 'sine', 0.35, 0, 30);
  }
  function floatText(x, y, z, txt, col, big) {
    const el = h('div.eb-ft', { text: txt, style: { color: col || '#fff', fontSize: big ? '22px' : '' } });
    root.append(el); R.texts.push({ el, x, y, z, t: 0, life: big ? 2 : 1.4 });
    if (R.texts.length > 40) { const o = R.texts.shift(); o.el.remove(); }
  }

  // ---------- Bomben ----------
  // [Radius, Schaden, Höhen-Faktor] – mul = Stufen-Faktor der Mutterbombe (Splitter, Streu)
  const R0 = UPK.rad.val(0);
  function bombParams(type, mul = 1) {
    const bd = BOMBK[type], src = bKey(type === 'mini' ? mul : type), r = UB(src, 'rad'), d = UB(src, 'dmg');
    if (bd) return [R0 * bd.r + (r - R0) * (bd.rg || 1), d * bd.dm * (type === 'std' ? 1.1 : 1.15), bd.sy || 1];   // 2.95: alle Waffen etwas stärker   // Radius-Upgrades addieren sich (große Bomben profitieren nicht doppelt)
    if (type === 'shard') return [(R0 + (r - R0) * BOMBK.scatter.rg) * 0.92, d * 0.8 * mul, 1];   // Teilbombe: deutlich schwächer als eine Standardbombe
    if (type === 'mini') return [r * 0.6, d * 0.6, 1];   // Kettenreaktion: mul = auslösende Bombe
    return [r, d, 1];
  }
  // Ladungen je Bombe (nur die ausgerüstete lädt nach – Umschalten füllt nichts auf)
  const ammoOf = (k) => (R.ammo[k] === undefined ? (R.ammo[k] = magOf(k)) : R.ammo[k]);
  function equip(k) {
    if (!S.bombs[k] || S.sel === k) return;
    S.sel = k; R.armed = null; R.relT = 0; ammoOf(k);
    sTone(620, 0.06, 'triangle', 0.08); ui.hot(); save();
  }
  function ringRadius(k) {
    if (k === 'regen') return 9.5; if (k === 'moles') return 7;
    if (BOMBK[k] && BOMBK[k].mech) return k === 'quake' ? UX(k, 'range') : k === 'laser' ? UX(k, 'len') : k === 'gift' ? UX(k, 'rad') * UX(k, 'fin') : UX(k, 'rad');
    const r = bombParams(k)[0];
    return k === 'scatter' ? UB('scatter', 'rad') * 2.4 : k === 'napalm' ? r * 1.2 : r;
  }
  function spawnBomb(type, x, z, delay, sub) {
    const ty = topVis(x, z);
    const b = { type, x: x + 0.5 + (Math.random() - 0.5) * 0.3, y: (CUT < H ? CUT + 14 : H + 18) + Math.random() * 6, z: z + 0.5 + (Math.random() - 0.5) * 0.3, vx: 0, vy: -8, vz: 0, ty, cut: CUT, drill: 0, split: false, sub: !!sub, wob: Math.random() * 6 };   // cut: Ebene beim Abwurf (Wechsel danach ändert das Ziel nicht)
    if (delay) R.sched.push({ t: delay, fn: () => { R.bombs.push(b); sWhistle(1.1); } });
    else { R.bombs.push(b); sWhistle(1.1); }
    return b;
  }
  function fire(hit) {
    au();
    const k = S.sel, bd = BOMBK[k];
    if (ammoOf(k) < 1) { sDeny(); toast(`${bd.n} lädt nach … ${Math.ceil(relOf(k) - R.relT)} s`, 'reload'); ui.hotShake(); return; }
    if (!(k === 'std' && Math.random() < SP('std'))) R.ammo[k]--;   // Zündverstärker: manchmal gratis
    S.st.bombs++; if (k === 'napalm') S.st.napalm = (S.st.napalm || 0) + 1; if (k === 'mega') S.st.atom = (S.st.atom || 0) + 1;
    spawnBomb(k, hit.x, hit.z); ui.hot(); S.st.used[k] = 1;
  }
  // Truhenspürer (2.95): sucht die nächste Truhe nahe dem Kamera-Ziel und zeigt nur einen ungefähren Bereich + Entfernung/Tiefe
  let findEl = null;   // Anzeige wird beim ersten Einsatz angelegt
  function findChest() {
    const cx = CT.t[0], cz = CT.t[2]; let best = null, bd = 30;
    for (let i = 0; i < N; i++) if (T[i] === CHEST) { const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0, d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz); if (d < bd) { bd = d; best = { i, x, y, z }; } }
    return best;
  }
  function startFind(c) {
    const a = Math.random() * 6.283, off = 1 + Math.random() * 2;
    R.find = Object.assign(c, { t: 25, fx: c.x + 0.5 + Math.cos(a) * off, fz: c.z + 0.5 + Math.sin(a) * off });
    S.st.find = (S.st.find || 0) + 1; sTone(520, 0.3, 'sine', 0.1, 0, 780); toast('Truhenspürer aktiv – folge dem orangen Leuchtring.', 'find');
  }
  // ---------- Bohrrausch (2.98): Energie sammeln → Bohrer wird zur Hochleistungsmaschine ----------
  function drillCharge() {
    if (R.drillRush > 0 || S.drillE >= 1) return;
    S.drillE = Math.min(1, S.drillE + DX('dchg') / DRILL_NEED);
    if (S.drillE >= 1) { toast('Bohrrausch bereit! Tippe auf den Blitz (Taste F).', 'bolt'); sTone(660, 0.15, 'sine', 0.08, 0, 1320); }
  }
  function drillRushStart() {
    if (S.sel !== 'drill' || S.drillE < 1 || R.drillRush > 0) { if (S.sel === 'drill' && S.drillE < 1) toast(`Bohrrausch lädt noch: ${Math.floor(S.drillE * 100)} %`, 'bolt'); return; }
    S.drillE = 0; R.drillRush = DX('ddur'); R.drillBonus = 0; R.ammo.drill = magOf('drill'); R.relT = 0;
    S.st.drush = (S.st.drush || 0) + 1;
    banner('BOHRRAUSCH!', `${Math.round(R.drillRush)} s Hochleistung: doppelt so schnell, breiterer Schacht, mehr Erzadern, Bonus-Erze`, 'bolt');
    sTone(120, 0.6, 'sawtooth', 0.09, 0, 520); sTone(240, 0.6, 'square', 0.05, 0.1, 900); R.shake = Math.max(R.shake, 0.8); ui.hot(); save();
  }
  function drillTick(dt) {
    if (!(R.drillRush > 0)) return;
    R.drillRush -= dt; R.drillHum = (R.drillHum || 0) - dt;
    if (R.drillHum <= 0) { R.drillHum = 0.32; sTone(95 + Math.random() * 15, 0.28, 'sawtooth', 0.025); }
    if (R.drillRush <= 0) { R.drillRush = 0; toast(`Bohrrausch vorbei · ${R.drillBonus || 0} Bonus-Erze`, 'bolt'); R.relT = 0; }
  }
  function findTick(dt) {
    const f = R.find; if (!f) { if (findEl && findEl.style.display !== 'none') findEl.style.display = 'none'; return; }
    if (!findEl) { findEl = h('div.eb-find.eb-g', null, ic('find'), h('span')); root.append(findEl); }
    f.t -= dt;
    if (T[f.i] !== CHEST) { R.find = null; toast('Truhe gefunden!', 'find'); return; }
    if (f.t <= 0) { R.find = null; return; }
    const d = Math.round(Math.hypot(f.x + 0.5 - CT.t[0], f.z + 0.5 - CT.t[2])), dep = topVis(f.x, f.z) - f.y;
    const txt = `Truhe: ${d < 4 ? 'ganz nah' : 'ca. ' + d + ' Blöcke'} · ${dep <= 4 ? 'flach' : dep <= 14 ? 'mittel tief' : 'sehr tief'} · ${Math.ceil(f.t)} s`;
    findEl.style.display = ''; if (findEl.lastChild.textContent !== txt) findEl.lastChild.textContent = txt;
  }
  function startRadar() {   // ganze Mine, 20 s
    S.st.radar = (S.st.radar || 0) + 1;
    R.radar = 20; R.radarList = [];
    for (let i = 0; i < N; i++) { const t = T[i]; if (BL[t] && (BL[t].ore || t === CHEST)) R.radarList.push(i); }
    toast(`Radar: ${R.radarList.length} Erzblöcke in dieser Mine`, 'radar'); sTone(900, 0.4, 'sine', 0.1, 0, 1800);
  }
  function bagCount() { let n = 0; for (const k in S.bag) n += S.bag[k]; return n; }
  function collect(o, x, y, z, agg) {
    let n = 1; if (Math.random() < U('luck') + PV('beute') + (RL(6) ? 0.05 : 0)) n++; if (R.rush > 0) n *= 2;
    const cap = bagCap(), have = bagCount();
    if (have + n > cap) {
      if (S.up.auto && S.autoOn) { sell(true); }
      else { n = Math.max(0, cap - have); if (!n) { if (R.time - R.fullWarn > 2.5) { R.fullWarn = R.time; toast('Rucksack voll! Verkaufe deine Erze.', 'bag'); sDeny(); } return; } }
    }
    S.bag[o.k] = (S.bag[o.k] || 0) + n; S.st.ores += n; S.st.ok[o.k] = (S.st.ok[o.k] || 0) + n;
    agg[o.k] = (agg[o.k] || 0) + n;
    const c = BL[o.id].c;
    for (let i = 0; i < 2; i++) part({ k: 3, x: x + 0.5, y: y + 0.5, z: z + 0.5, vx: (Math.random() - 0.5) * 3, vy: 9 + Math.random() * 4, vz: (Math.random() - 0.5) * 3, s: 0.35, c: [c[0] / 255, c[1] / 255, c[2] / 255], e: 0.7, life: 0.9, t: 0, rot: Math.random() * 6, rs: 8 });
  }
  function chest(x, y, z) {
    const coins = Math.round((25 + Math.random() * 30) * Math.pow(3.9, S.mine) * (RL(0) ? 1.5 : 1));   // ≈ 2 % des nächsten Minenpreises (vor 2.90: bis 5 Mio. je Truhe)
    verdient(coins);
    let extra = '';
    if (Math.random() < 0.4) extra = ` + ${gift()} extra`;
    floatText(x + 0.5, y + 1.5, z + 0.5, `Schatz! +${fmtN(coins)}${extra}`, '#ffd451', true);
    sCoins(); setTimeout(sBuy, 200); ui.money();
  }
  // src = Bombenart, die den Block gesprengt hat (für 100 %-Minen und goldene Skins)
  const srcKey = (t) => t === 'shard' ? 'scatter' : t || 'std';
  function removeBlock(i, x, y, z, agg, deb, src) {
    const t = T[i]; if (t === KB.JOEL) { kamp.aua(); return; }   // Joel steht im Käfig und geht nicht kaputt
    T[i] = 0; HP[i] = 0; S.st.blocks++; if (src === 'drill') S.st.bDrill = (S.st.bDrill || 0) + 1; if (t >= KB.STAHL) kamp.block();
    const B = BL[t];
    if (src === 'drill') drillCharge();
    if (B.ore) { collect(B.ore, x, y, z, agg); if (src === 'drill' && R.drillRush > 0 && Math.random() < DX('dbon')) { collect(B.ore, x, y, z, agg); R.drillBonus = (R.drillBonus || 0) + 1; } R.oreLeft--; const k = srcKey(src), ms = S.mines[S.mine]; if (ms) { ms.by = ms.by || {}; ms.by[k] = (ms.by[k] || 0) + 1; } if (BOMBK[k] && !S.skins[k]) S.mast[k] = (S.mast[k] || 0) + 1; if (BOMBK[k] && isGold(k) && Math.random() < 0.08) collect(B.ore, x, y, z, agg); }   // goldener Skin: 8 % Bonus-Erz
    { const ms = S.mines[S.mine]; if (ms && (ms.minY === undefined || y < ms.minY)) ms.minY = y; }
    if (y <= 2) S.st.bottom = 1;
    else if (t === CHEST) { chest(x, y, z); S.st.chests = (S.st.chests || 0) + 1; }
    if (deb) { const c = B.ore ? B.c : (B.top && !solid(x, y + 1, z) ? B.top : B.c); debris(x + 0.5, y + 0.5, z + 0.5, c); }
    markDirty(x, y, z);
  }
  // Schaden in einer Kugel (sy < 1 = flach gedrückt). Gibt Zahl zerstörter Blöcke zurück.
  // mods: hard = Faktor gegen hartes Gestein (Dynamit). Weiches Material (Sandbrecher) und Erze (Erzbrecher) über Upgrades.
  function damageArea(cx, cy, cz, Rr, dmg, agg, sy = 1, debMax = 70, mods = null, src = null) {
    const soft = U('soft'), oreM = U('orebrk'), hard = mods && mods.hard ? mods.hard : 1, hardHP = 3.5 * mine.hp, burn = mods && mods.burn, core = (mods && mods.core) || 0;
    if (burn && (!R.burnAt || R.burnAt.length !== N)) R.burnAt = new Float32Array(N).fill(-9);
    const x0 = Math.max(0, Math.floor(cx - Rr)), x1 = Math.min(W - 1, Math.ceil(cx + Rr)), y0 = Math.max(0, Math.floor(cy - Rr * sy)), y1 = Math.min(H - 1, Math.ceil(cy + Rr * sy)), z0 = Math.max(0, Math.floor(cz - Rr)), z1 = Math.min(D - 1, Math.ceil(cz + Rr));
    const R2 = Rr * Rr; let kills = [];
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / sy, dz = z + 0.5 - cz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2) continue;
      const i = idx(x, y, z), t = T[i]; if (!t || t === BED) continue;
      if (t === KB.JOEL) { kamp.aua(); continue; }
      if (burn) { if (R.time - R.burnAt[i] < 0.27) continue; R.burnAt[i] = R.time; }   // Feuer stapelt nicht: jeder Block brennt höchstens einmal je Takt, egal wie viele Feuer dort liegen
      const q = Math.sqrt(d2) / Rr, B = BL[t], f = 1 - Math.pow(q, 1.6) * 0.72 + core * Math.max(0, 1 - q * 2);
      let m = 1;
      if (B.ore || t === CHEST) m = oreM * (hard > 1 ? hard : 1);
      else if (B.hp <= 2) m = soft;
      else if (hard > 1 && B.hp * mine.hp >= hardHP) m = hard;
      HP[i] -= dmg * f * m;
      if (HP[i] <= 0) kills.push(i, x, y, z); else markDirty(x, y, z);
    }
    const nk = kills.length / 4, pd = Math.min(1, debMax / Math.max(1, nk));
    for (let k = 0; k < kills.length; k += 4) removeBlock(kills[k], kills[k + 1], kills[k + 2], kills[k + 3], agg, Math.random() < pd, src);
    return nk;
  }
  // Explosionen laufen über eine Warteschlange: pro Bild nur so viele, wie ins Zeitbudget passen (Rest im nächsten Bild,
  // ~16 ms später – wirkt trotzdem sofort). gen = Generation: nur echte Bomben (gen 0) dürfen Folge-Explosionen auslösen,
  // Folge-Explosionen (gen 1) nie wieder welche → keine endlosen Ketten (Bug bis 2.84: Kettenreaktion löste sich selbst aus).
  const XQ_MAX = 80;
  function explode(cx, cy, cz, Rr, dmg, agg0, sy = 1, gen = 0, src = null) {
    if (R.xq.length >= XQ_MAX && gen >= 1) return;   // Sicherung: Folge-Explosionen verwerfen, wenn die Schlange voll ist
    R.xq.push({ cx, cy, cz, Rr, dmg, agg0, sy, gen, src });
    R.xTotal++;
  }
  function doExplode(q) {
    const { cx, cy, cz, Rr, agg0, sy, gen, src } = q;
    let { dmg } = q;
    const agg = agg0 || {};
    const bd = src ? BOMBK[src] : null;
    if (gen === 0 && U('crit') > 0 && Math.random() < U('crit')) { dmg *= 2; floatText(cx, cy + 3.2, cz, 'Volltreffer!', '#ffb02e', true); R.fl.push({ x: cx, y: cy, z: cz, r: Rr * 4, i: 1.8 }); }
    damageArea(cx, cy, cz, Rr, dmg, agg, sy, 70, src === 'mega' ? { hard: SP('mega'), core: gen < 1 ? 1 : 0 } : null, src);
    if (gen === 0 && Rr > 2) cityAlarm(cx, cz, Rr, src);
    { let hit = 0; for (const k in agg) hit += agg[k]; if (hit > (S.st.bestHit || 0)) S.st.bestHit = hit; }
    if (gen < 1) { R.bt.push(R.time); while (R.bt.length && R.bt[0] < R.time - 5) R.bt.shift(); if (R.bt.length > (S.st.burst || 0)) S.st.burst = R.bt.length; }
    if (gen === 0 && src && R.goldNext && R.goldNext === srcKey(src)) midasMoment(cx, cy, cz, Rr, sy);
    if (src === 'gift' && gen < 1) geschenk.effekt(cx, cy, cz, Rr, gen !== 0.5); else fireBurst(cx, cy, cz, Rr);   // die bunte Weihnachts-Explosion
    if (src === 'mega' && gen === 0) shockwave(cx, cy, cz, Rr);
    { const gk = srcKey(src); if (BOMBK[gk] && isGold(gk)) goldSparkle(cx, cy, cz, Rr, gen); }
    if (R.fl.length < 4 || gen === 0) { R.fl.push({ x: cx, y: cy, z: cz, r: Rr * 3.2, i: 1.2 }); if (R.fl.length > 4) R.fl.shift(); }
    R.shake = Math.min(1, R.shake + Rr * 0.06);
    sBoom(Rr);
    R.xLoad += 1;
    if (!agg0) showAgg(agg, cx, cy + 2, cz);
    if (gen === 0 && U('chain') > 0 && Math.random() < U('chain')) {
      for (let j = 0; j < 2; j++) { const a = Math.random() * 6.283, rr = Rr * 0.9; R.sched.push({ t: 0.22 + j * 0.15, fn: () => { const [r2, d2] = bombParams('mini', srcKey(src)); explode(cx + Math.cos(a) * rr, cy - 0.5, cz + Math.sin(a) * rr, r2, d2, undefined, 1, 1, src); } }); }
    }
    if (gen === 0 && U('echo') > 0 && Math.random() < U('echo')) R.sched.push({ t: 0.35, fn: () => explode(cx, cy - 0.4, cz, Rr * 0.85, dmg * 0.6, undefined, sy, 1, src) });   // Nachbeben, löst selbst nichts mehr aus
    R.uiDirty = true;
  }
  // Goldener Skin: dezenter Goldstaub, der glitzernd langsam herabsinkt (kein Einfluss aufs Spiel)
  function goldSparkle(cx, cy, cz, Rr, gen) {
    const n = Math.round((gen === 0 ? 22 + Rr * 4 : 6) * fxScale());   // 2.98: deutlich mehr Gold
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * Rr * 0.9; part({ k: 5, x: cx + Math.cos(a) * d, y: cy + 0.5 + Math.random() * Rr * 0.6, z: cz + Math.sin(a) * d, vx: Math.cos(a) * (1 + Math.random() * 2), vy: 2.5 + Math.random() * 3.5, vz: Math.sin(a) * (1 + Math.random() * 2), s: 0.1 + Math.random() * 0.1, c: [1, 0.84 + Math.random() * 0.1, 0.38], e: 1, life: 3.5 + Math.random() * 2, t: 0, rot: Math.random() * 6, rs: 3, ph: Math.random() * 6 }); }
    if (gen === 0) for (let i = 0; i < 2 + Rr * 0.4; i++) { const a = Math.random() * 6.283; part({ k: 3, x: cx, y: cy + 0.6, z: cz, vx: Math.cos(a) * (3 + Math.random() * 3), vy: 7 + Math.random() * 4, vz: Math.sin(a) * (3 + Math.random() * 3), s: 0.16, c: [1, 0.8, 0.3], e: 0.55, life: 0.9, t: 0, rot: Math.random() * 6, rs: 8 }); }
  }
  function runExplosions() {
    const t0 = performance.now(); let n = 0;
    while (R.xq.length && (n < 2 || (performance.now() - t0 < 7 && n < 8))) { doExplode(R.xq.shift()); n++; }
    R.xDone += n; R.xms = (R.xms || 0) + performance.now() - t0; R.xMaxF = Math.max(R.xMaxF || 0, performance.now() - t0);
  }
  function showAgg(agg, x, y, z) {
    let k = 0, best = -1;
    for (const o of ORES) if (agg[o.k]) { floatText(x, y + k * 1.4, z, `+${agg[o.k]} ${o.n}`, o.k === 'kohle' ? '#d9d2c8' : o.c); k++; best = Math.max(best, ORES.indexOf(o)); }
    if (best >= 0) sPick(best);
  }
  // Bohrkopf trifft einen Block: Schaden statt sofort weg. Liefert false, wenn der Block zu hart ist (= Hindernis).
  function drillCut(i, x, y, z, b, src, deb) {
    const t = T[i]; if (!t) return true; if (t === BED) return false; if (t === KB.JOEL) { kamp.aua(); return true; }
    HP[i] -= src === 'drill' ? drillPow() * (BL[t].ore || t === CHEST ? U('orebrk') : 1) : Infinity;   // Mini-Bohrer (Power-up) kommen überall durch
    if (HP[i] > 0) { markDirty(x, y, z); return false; }
    if (BL[t].ore) b.ores = (b.ores || 0) + 1;
    removeBlock(i, x, y, z, b.agg, deb, src); return true;
  }
  function drillStuck(b) { b.hunt = false; b.stuck = true; R.shake = Math.max(R.shake, 0.4); sTone(140, 0.25, 'square', 0.07, 0, 60); floatText(b.x, b.y + 2, b.z, 'Zu hart!', '#ff9f43'); return true; }
  // Bohrbombe (2.95): vier Seitenstollen am Ende des Schachts – Länge wächst mit der Bohrtiefe
  function drillGalleries(b, cy) {
    const L = Math.round(3 + SP('drill') / 4), cx = Math.floor(b.x), cz = Math.floor(b.z); b.agg = b.agg || {};
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let s = 2; s <= L; s++) for (let yy = cy; yy <= cy + 1; yy++) for (let w = 0; w <= 0; w++) {
      const x = cx + dx * s + (dz ? w : 0), z = cz + dz * s + (dx ? w : 0); if (!inb(x, yy, z) || yy <= 0) continue;
      if (!drillCut(idx(x, yy, z), x, yy, z, b, 'drill', Math.random() < 0.3)) break;
    }
    R.uiDirty = true; R.shake = Math.max(R.shake, 0.5);
  }
  // ---------- Erzjagd (3.0): Bohrer und Mini-Bohrer steuern selbst von Erz zu Erz ----------
  function findOre(b, rad) {   // nächstes Erz im Umkreis (nur sichtbare Ebene und tiefer)
    const cx = Math.floor(b.x), cy = Math.floor(b.y), cz = Math.floor(b.z), top = Math.min(H - 1, b.cut === undefined ? CUT : b.cut); let best = null, bd = rad * rad;
    for (let y = Math.max(1, cy - rad); y <= Math.min(top, cy + rad); y++) for (let z = Math.max(0, cz - rad); z <= Math.min(D - 1, cz + rad); z++) for (let x = Math.max(0, cx - rad); x <= Math.min(W - 1, cx + rad); x++) {
      const t = T[idx(x, y, z)]; if (!t || !BL[t].ore) continue;
      const d = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2; if (d < bd) { bd = d; best = [x, y, z]; }
    }
    return best;
  }
  function drillEat(b, src, reach) {   // Gestein rund um den Bohrkopf abtragen (Raute: |x|+|y|+|z| ≤ reach)
    const cx = Math.floor(b.x), cy = Math.floor(b.y), cz = Math.floor(b.z), top = b.cut === undefined ? CUT : b.cut; b.agg = b.agg || {};
    for (let a = -reach; a <= reach; a++) for (let q = -reach; q <= reach; q++) for (let c = -reach; c <= reach; c++) {
      if (Math.abs(a) + Math.abs(q) + Math.abs(c) > reach || Math.max(Math.abs(a), Math.abs(q), Math.abs(c)) > 2) continue;
      const x = cx + a, y = cy + q, z = cz + c; if (!inb(x, y, z) || y <= 0 || y > top) continue;
      drillCut(idx(x, y, z), x, y, z, b, src, Math.random() < 0.25);
    }
    R.uiDirty = true;
  }
  function drillMagnet(b, src, rad) {   // Erze im Umkreis herausziehen, mit leuchtendem Strahl zum Bohrer
    const cx = Math.floor(b.x), cy = Math.floor(b.y), cz = Math.floor(b.z), n = Math.ceil(rad), top = b.cut === undefined ? CUT : b.cut; b.agg = b.agg || {};
    for (let a = -n; a <= n; a++) for (let q = -n; q <= n; q++) for (let c = -n; c <= n; c++) {
      if (a * a + q * q + c * c > rad * rad) continue; const x = cx + a, y = cy + q, z = cz + c; if (!inb(x, y, z) || y <= 0 || y > top) continue;
      const i = idx(x, y, z), t = T[i]; if (!t || !BL[t].ore || HP[i] > drillPow() * U('orebrk')) continue;
      const col = BL[t].c.map((v) => v / 255);
      for (let k = 0; k < 4; k++) part({ k: 6, x: x + 0.5, y: y + 0.5, z: z + 0.5, vx: -a * (2 + k), vy: -q * (2 + k), vz: -c * (2 + k), s: 0.22, c: col, e: 1, life: 0.35, t: 0, rot: 0, rs: 6 });
      b.ores = (b.ores || 0) + 1; removeBlock(i, x, y, z, b.agg, false, src);
    }
  }
  function huntStart(b, cy) {   // Schacht fertig → Erzjagd oder (kein Erz in der Nähe) Seitenstollen
    b.drill = 0; b.y = cy + 0.5; b.hn = DX('dhunt') + (headOf() >> 1); if (R.drillRush > 0) b.hn = Math.round(b.hn * 1.25);
    b.hmax = b.hn; b.path = 0; b.tg = findOre(b, 7);
    if (!b.tg) { drillGalleries(b, cy); return true; }
    b.hunt = true; b.hn--; sTone(420, 0.12, 'square', 0.05, 0, 760); return false;
  }
  function huntStep(b, dt) {
    const mole = b.type === 'mole', rush = !mole && R.drillRush > 0, src = mole ? S.sel : 'drill'; b.dir = b.dir || [0, -1, 0];
    b.spin = (b.spin || 0) + dt * (rush ? 70 : 34); let left = (mole ? 13 : 15 * DX('dspd') * (1 + headLv * 0.08) * (rush ? 1.7 : 1)) * dt;
    for (let g = 0; left > 0 && g < 60; g++) {
      if (!b.tg || !(T[idx(...b.tg)] && BL[T[idx(...b.tg)]].ore)) {   // Ziel erledigt → nächste Ader
        if (b.hn <= 0 || b.path > (mole ? 30 : 64)) return true;
        b.tg = findOre(b, 7); if (!b.tg) return true; b.hn--; sTone(mole ? 900 : 520, 0.07, 'square', 0.03, 0, mole ? 1200 : 820);
      }
      const dx = b.tg[0] + 0.5 - b.x, dy = b.tg[1] + 0.5 - b.y, dz = b.tg[2] + 0.5 - b.z, d = Math.hypot(dx, dy, dz) || 0.01, st = Math.min(left, 0.45, d);
      b.x += dx / d * st; b.y += dy / d * st; b.z += dz / d * st; left -= st; b.path += st;
      const f = Math.min(1, st * 1.6); b.dir = [b.dir[0] + (dx / d - b.dir[0]) * f, b.dir[1] + (dy / d - b.dir[1]) * f, b.dir[2] + (dz / d - b.dir[2]) * f];
      const cell = Math.floor(b.x) + Math.floor(b.z) * W + Math.floor(b.y) * W * D;
      if (cell !== b.cell || d < 0.5) { b.cell = cell; drillEat(b, src, mole ? 1 : rush ? 3 : 2); if (d < 0.5 && T[idx(...b.tg)] && BL[T[idx(...b.tg)]].ore) return drillStuck(b); if (!mole) drillMagnet(b, src, DX('dmag')); }
    }
    if (Math.random() < 0.7 * fxScale()) { const q = b.dir; part({ k: 4, x: b.x + q[0], y: b.y + q[1], z: b.z + q[2], vx: -q[0] * 8 + (Math.random() - 0.5) * 9, vy: 4 + Math.random() * 5, vz: -q[2] * 8 + (Math.random() - 0.5) * 9, s: 0.13, c: rush ? [0.45, 0.9, 1] : [1, 0.75, 0.3], e: 1, life: 0.5, t: 0, rot: 0, rs: 0 }); }
    if (Math.random() < 0.25) sTone((mole ? 190 : 90) + Math.random() * 50, 0.06, 'square', mole ? 0.012 : 0.028);
    R.shake = Math.max(R.shake, mole ? 0.08 : 0.22);
    return false;
  }
  function bombStep(b, dt) {
    if (b.hunt) return huntStep(b, dt);
    if (b.fuse > 0) {   // Große Bombe: Lunte brennt, dann Explosion
      b.fuse -= dt; b.beep = (b.beep || 0) - dt; if (b.beep <= 0) { b.beep = Math.max(0.08, b.fuse * 0.28); sTone(980, 0.05, 'square', 0.05); }
      if (Math.random() < 0.6 * fxScale()) part({ k: 4, x: b.x, y: b.y + 1.6, z: b.z, vx: (Math.random() - 0.5) * 5, vy: 4 + Math.random() * 4, vz: (Math.random() - 0.5) * 5, s: 0.1, c: [1, 0.8, 0.35], e: 1, life: 0.4, t: 0, rot: 0, rs: 0 });
      return b.fuse <= 0;
    }
    if (b.drill > 0) {
      const rush = R.drillRush > 0, sp = 30 * DX('dspd') * (1 + headLv * 0.08) * (rush ? 2.3 : 1), step = Math.max(1, Math.ceil(sp * dt / 0.35)), hw = rush ? 2 : 1;
      if (!b.dust) { b.dust = 1; for (let a = 0; a < 18 * fxScale(); a++) { const an = a / 18 * 6.283; part({ k: 2, x: b.x + Math.cos(an) * 1.6, y: b.y + 0.4, z: b.z + Math.sin(an) * 1.6, vx: Math.cos(an) * 3, vy: 1.5, vz: Math.sin(an) * 3, s: 0.5, c: [0.5, 0.45, 0.4], e: 0, life: 1, t: 0, rot: 0, rs: 1 }); } sTone(60, 0.9, 'sawtooth', 0.08, 0, 45); }
      b.spin = (b.spin || 0) + dt * (rush ? 80 : 30);
      for (let s = 0; s < step; s++) {
        b.y -= sp * dt / step;
        const cx = Math.floor(b.x), cy = Math.floor(b.y), cz = Math.floor(b.z);
        if (cy <= 0 || getT(cx, cy, cz) === BED) return huntStart(b, cy + 1);
        let hard = false;
        for (let a = -hw; a <= hw; a++) for (let c = -hw; c <= hw; c++) {
          if (hw > 1 && Math.abs(a) === hw && Math.abs(c) === hw) continue;   // runder Schacht im Bohrrausch
          const x = cx + a, z = cz + c; if (!inb(x, cy, z)) continue;
          b.agg = b.agg || {}; if (!drillCut(idx(x, cy, z), x, cy, z, b, 'drill', Math.random() < 0.5) && !a && !c) hard = true;
        }
        if (hard) { b.y = cy + 1.2; b.drill = 0; return drillStuck(b); }   // Hindernis: hier geht es nicht weiter
        if (cy < b.lastY) { b.drill -= b.lastY - cy; b.lastY = cy; drillMagnet(b, 'drill', DX('dmag')); }
        if (Math.random() < 0.5) part({ k: 4, x: b.x, y: b.y + 0.5, z: b.z, vx: (Math.random() - 0.5) * 10, vy: 6 + Math.random() * 6, vz: (Math.random() - 0.5) * 10, s: 0.12, c: [1, 0.75, 0.3], e: 1, life: 0.5, t: 0, rot: 0, rs: 0 });
        if (b.drill <= 0) return huntStart(b, cy);
      }
      if (Math.random() < 0.3) sTone(rush ? 160 + Math.random() * 90 : 80 + Math.random() * 40, 0.06, rush ? 'sawtooth' : 'square', rush ? 0.045 : 0.03);
      if (rush && Math.random() < 0.6) part({ k: 4, x: b.x + (Math.random() - 0.5) * 3, y: b.y + 0.4, z: b.z + (Math.random() - 0.5) * 3, vx: (Math.random() - 0.5) * 12, vy: 5 + Math.random() * 7, vz: (Math.random() - 0.5) * 12, s: 0.16, c: [0.45, 0.9, 1], e: 1, life: 0.6, t: 0, rot: 0, rs: 0 });
      R.shake = Math.max(R.shake, rush ? 0.6 : 0.3);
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
        const cnt = SP('scatter'), mul = Math.pow(7 / cnt, 0.6);   // mehr Teilbomben → jede schwächer
        for (let k = 0; k < cnt; k++) { const a = k / cnt * 6.283 + Math.random() * 0.4, sp = 5 + Math.random() * 4; R.bombs.push({ type: 'shard', sub: b.sub || k > 0, mul, x: b.x, y: b.y, z: b.z, vx: Math.cos(a) * sp, vy: b.vy * 0.5 + 4, vz: Math.sin(a) * sp, ty: -1, cut: b.cut, drill: 0, split: true, wob: Math.random() * 6 }); }
        sTone(700, 0.15, 'square', 0.06);
        return 'gone';
      }
      const fx = Math.floor(b.x), fy = Math.floor(b.y), fz = Math.floor(b.z);
      if (fy <= (b.cut === undefined ? CUT : b.cut) && solid(fx, fy, fz)) {
        if (b.type === 'mole') { b.hn = 3; b.hmax = 3; b.path = 0; b.hunt = true; b.y -= 0.6; R.shake = Math.max(R.shake, 0.2); return false; }
        if (b.type === 'drill') { b.top = Math.floor(b.y); b.drill = SP('drill') * (R.drillRush > 0 ? 1.5 : 1); b.lastY = Math.floor(b.y); b.vx = b.vz = 0; return false; }
        b.x = px; b.y = py; b.z = pz;
        if (b.type === 'mega') { b.fuse = MEGA_FUSE; b.vx = b.vy = b.vz = 0; return false; }
        return true;
      }
    }
    return false;
  }
  function impact(b) {
    if (b.type === 'mole') { if (b.agg) showAgg(b.agg, b.x, Math.max(b.y + 2, topVis(b.x, b.z) + 2), b.z); explode(b.x, b.y, b.z, 1.7, bombParams('std')[1] * 0.8, undefined, 1, 0.5, S.sel); return; }
    if (b.type === 'drill') R.tele = { t: 1.8, d: Math.max(0, (b.top || b.y) - Math.floor(b.y)), o: b.ores || 0, v: b.hmax ? b.hmax - b.hn : 0, m: b.hmax || 0, end: true };
    if (BOMBK[b.type] && BOMBK[b.type].mech) { mechStart(b); return; }
    const [rr, dd, sy] = bombParams(b.type, b.mul || 1);
    if (b.type === 'napalm') {
      explode(b.x, b.y, b.z, rr * 0.7, dd * 1.6, undefined, 1, b.sub ? 0.5 : 0, 'napalm');
      if (R.burns.length >= 8) R.burns.shift();
      R.burns.push({ x: b.x, y: b.y, z: b.z, r: rr, t: SP('napalm') + (isGold('napalm') ? 1 : 0), tick: 0.25, dmg: dd, agg: {} });
      sTone(180, 1.2, 'sawtooth', 0.05, 0.05, 60);
      return;
    }
    if (b.agg) showAgg(b.agg, b.x, b.y + 3.5, b.z);   // Erze aus dem Bohr-/Suchtunnel
    // Teilbomben (Splitter, 6 von 7 Streu-Splittern) lösen keine Volltreffer/Kettenreaktion/Nachbeben aus – sonst
    // würfelte die Streubombe 7× pro Wurf und brachte auf Stufe 5 ein Vielfaches anderer Bomben (Ursache Geld-Exploit).
    explode(b.x, b.y - U('deep'), b.z, rr, dd, undefined, sy, b.sub ? 0.5 : 0, b.type);
  }
  // ---------- Spezialbomben (ab 2.93): Seismik, Laser, Recycling, Black Hole ----------
  // Keine normale Explosion: jede hat einen eigenen Ablauf in R.fx. Abgebaut wird nur auf und unter der Ebene des Einschlags
  // (yMax), Ressourcen laufen wie überall über removeBlock – jeder Block zählt genau einmal.
  function mechHit(i, x, y, z, dmg, agg, src, deb) {
    const t = T[i]; if (!t || t === BED) return 0; if (t === KB.JOEL) { kamp.aua(); return 0; }
    const B = BL[t], m = B.ore || t === CHEST ? U('orebrk') : B.hp <= 2 ? U('soft') : 1;
    HP[i] -= dmg * m;
    if (HP[i] <= 0) { removeBlock(i, x, y, z, agg, deb, src); R.uiDirty = true; return 1; }
    markDirty(x, y, z); return 0;
  }
  const blkCol = (t) => { const c = BL[t].c; return [c[0] / 255, c[1] / 255, c[2] / 255]; };
  const aggSum = (a) => { let n = 0; for (const k in a) n += a[k]; return n; };
  function mechStart(b) {
    const k = b.type, cx = Math.floor(b.x), cz = Math.floor(b.z);
    const cut = b.cut === undefined ? CUT : b.cut, lvl = cut < H;
    const yMax = lvl ? Math.min(H - 2, cut) : H - 2;   // Ebenen-Ansicht: darüber (andere Ebenen) wird nichts abgebaut
    let iy = Math.min(yMax, Math.floor(b.y)); while (iy > 1 && !solid(cx, iy, cz)) iy--;
    if (k === 'gift') { geschenk.start(b, iy + 1); S.st.mech = (S.st.mech || 0) + 1; return; }
    const f = { k, x: b.x, z: b.z, cx, cz, iy, yMax, lvl, t: 0, agg: {}, n: 0, pw: mechPow(k) };
    const white = k === 'bh' && isGold('bh');   // goldener Skin des Black Holes = White Hole: stößt alles weg
    if (isGold(k) && !white) goldSparkle(b.x, iy + 1, b.z, 3, 0);
    if (k === 'quake') {
      cityAlarm(b.x, b.z, UX(k, 'range'), k);   // die Stadt spürt das Beben (Leute und Tiere reagieren)
      Object.assign(f, { r: 0, R: UX(k, 'range'), v: UX(k, 'speed'), ly: UX(k, 'width'), cap: UX(k, 'cap') });
      sTone(55, 1.4, 'sawtooth', 0.12, 0, 30); sTone(90, 0.5, 'square', 0.06); R.shake = Math.max(R.shake, 0.5);
      R.fl.push({ x: b.x, y: iy + 1, z: b.z, r: 6, i: 0.6 }); if (R.fl.length > 4) R.fl.shift();
    } else if (k === 'laser') {
      const ax = Math.abs(cam.eye[0] - cam.tg[0]) >= Math.abs(cam.eye[2] - cam.tg[2]) ? 0 : 1;   // erster Strahl läuft in Blickrichtung
      const cnt = UX(k, 'cnt'); f.len = UX(k, 'len'); f.passes = 1 + UX(k, 'extra'); f.sp = UX(k, 'speed'); f.L = [];
      for (let i = 0; i < cnt; i++) f.L.push({ axis: (i + ax) % 2, off: i < 2 ? 0 : i < 4 ? 3 : -3, delay: 0.25 + i * 0.28, p: 0, c: 0, pass: 0, done: false });
      sTone(1400, 0.25, 'sine', 0.05, 0, 2200);
    } else if (k === 'recy') {
      const rad = UX(k, 'rad'), hard = f.pw * UX(k, 'cap'), cy = iy + 0.5, list = [];
      for (let y = Math.max(1, Math.floor(cy - rad)); y <= Math.min(yMax, Math.ceil(cy + rad)); y++) for (let z = Math.max(0, cz - Math.ceil(rad)); z <= Math.min(D - 1, cz + Math.ceil(rad)); z++) for (let x = Math.max(0, cx - Math.ceil(rad)); x <= Math.min(W - 1, cx + Math.ceil(rad)); x++) {
        const dx = x - cx, dy = (y + 0.5 - cy) * 1.15, dz = z - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > rad) continue;
        const i = idx(x, y, z), t = T[i]; if (!t || t === BED) continue;
        const B = BL[t], m = B.ore || t === CHEST ? U('orebrk') : B.hp <= 2 ? U('soft') : 1;
        if (HP[i] > hard * m) continue;   // zu hart für die Nanopartikel
        list.push({ i, x, y, z, d, ore: B.ore || t === CHEST ? 0 : 1 });
      }
      list.sort((a, c) => a.ore - c.ore || a.d - c.d);   // Erze zuerst, dann von innen nach außen
      f.list = list.slice(0, UX(k, 'cnt')).sort((a, c) => a.d - c.d); f.q = 0; f.acc = 0; f.sp = UX(k, 'speed'); f.rad = rad; f.share = UX(k, 'share'); f.mat = 0;
      sTone(660, 0.3, 'triangle', 0.06); sTone(990, 0.3, 'triangle', 0.05, 0.12);
    } else if (k === 'bh') {
      Object.assign(f, { cy: iy + 0.8, R: UX(k, 'rad'), pull: UX(k, 'pull'), dur: UX(k, 'dur') + (isGold(k) ? 0.6 : 0), max: UX(k, 'max'), fly: [], scan: 0, cur: 0, cs: 0 });
      f.hard = f.pw * f.pull;
      f.white = white;
      f.el = h('div.eb-bh.born' + (white ? '.white' : ''), null, h('i.eb-bhl'), h('i.eb-bhd'), h('i.eb-bhc')); root.append(f.el);
      sTone(70, 2.5, 'sine', 0.2, 0, 34); sTone(140, 1.2, 'sawtooth', 0.05, 0.1, 60);
    }
    R.fx.push(f); if (R.fx.length > 10) mechEnd(R.fx.shift());
    S.st.mech = (S.st.mech || 0) + 1; if (k === 'bh') S.st.bhN = (S.st.bhN || 0) + 1;
  }
  // Recycling: Materialwert eines Blocks in Münzen (ohne Glück, Erzrausch und Skin-Bonus – so kann sich nichts aufschaukeln)
  const matVal = (t) => { const B = BL[t]; return B.ore ? B.ore.v : t === CHEST || B.hp <= 2 ? 0 : OREK[mine.ores[0][0]].v * ROCK_VAL; };
  function recyPay(f) {   // genau einmal je Bombe
    if (f.k !== 'recy' || !f.mat) return 0;
    const v = Math.round(f.mat * f.share * priceF()); f.mat = 0; if (!v) return 0;
    verdient(v); S.st.recy = (S.st.recy || 0) + v; return v;
  }
  function mechEnd(f) {
    { const v = recyPay(f); if (v) { floatText(f.x, f.iy + 1.6, f.z, `Recycling +${fmtN(v)} Münzen`, '#2ee6c8', true); sCoins(); ui.money(); } }
    if (f.k === 'bh') {
      for (const v of f.fly) part({ k: 5, x: f.x, y: f.cy, z: f.z, vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.5) * 9, vz: (Math.random() - 0.5) * 9, s: 0.12, c: v.c, e: 1, life: 0.6, t: 0, rot: 0, rs: 4, ph: 0 });
      f.fly = [];
      {   // Kollaps: echte Explosion im Kern, hält sich an die Ebene und zählt über mechHit jeden Block einmal
        const r = f.R * 0.55, d0 = f.pw * 1.5;
        for (let y = Math.max(1, Math.floor(f.cy - r)); y <= Math.min(f.yMax, Math.ceil(f.cy + r)); y++) for (let z = Math.max(0, Math.floor(f.z - r)); z <= Math.min(D - 1, Math.ceil(f.z + r)); z++) for (let x = Math.max(0, Math.floor(f.x - r)); x <= Math.min(W - 1, Math.ceil(f.x + r)); x++) {
          const q = Math.hypot(x + 0.5 - f.x, y + 0.5 - f.cy, z + 0.5 - f.z) / r; if (q <= 1) mechHit(idx(x, y, z), x, y, z, d0 * (1 - q * 0.6), f.agg, 'bh', Math.random() < 0.15);
        }
        cityAlarm(f.x, f.z, f.R, 'bh');
      }
      if (f.el) { const el = f.el; el.classList.add('die'); setTimeout(() => el.remove(), 650); f.el = null; }
      R.fl.push({ x: f.x, y: f.cy, z: f.z, r: f.R * 3, i: 2.2 }); if (R.fl.length > 4) R.fl.shift();
      R.shake = Math.max(R.shake, 1.1); sBoom(7); sTone(40, 0.9, 'sine', 0.2, 0, 120);
      for (let i = 0; i < 40 * fxScale(); i++) { const a = Math.random() * 6.283, e = Math.random() * 6.283; part({ k: 5, x: f.x, y: f.cy, z: f.z, vx: Math.cos(a) * Math.cos(e) * 10, vy: Math.sin(e) * 6, vz: Math.sin(a) * Math.cos(e) * 10, s: 0.12, c: f.white ? (Math.random() < 0.5 ? [1, 1, 1] : [0.6, 0.8, 1]) : Math.random() < 0.5 ? [0.75, 0.5, 1] : [1, 0.8, 0.5], e: 1, life: 0.9, t: 0, rot: 0, rs: 4, ph: Math.random() * 6 }); }
    }
    const hit = aggSum(f.agg);
    if (hit) { showAgg(f.agg, f.x, (f.cy || f.iy) + 2.5, f.z); if (hit > (S.st.bestHit || 0)) S.st.bestHit = hit; }
    if (R.goldNext === f.k) midasMoment(f.x, f.iy, f.z, f.k === 'quake' ? 4 : f.k === 'bh' ? f.R * 0.8 : 3.5, 1);
    R.uiDirty = true;
  }
  function mechClear(pay = true) { geschenk.clear(); for (const f of R.fx) { if (f.el) f.el.remove(); if (pay) recyPay(f); } R.fx = []; }
  function bhRadius(f) {   // wächst, dehnt sich aus, zieht sich am Ende wieder zusammen
    const t = f.t, g = 0.7, end = Math.max(g + 0.2, f.dur - 0.9);
    if (t < g) return f.R * 0.35 * (t / g);
    if (t < end) return f.R * (0.35 + 0.65 * Math.min(1, (t - g) / (f.dur * 0.45)));
    return f.R * Math.max(0, (f.dur - t) / 0.9);
  }
  function mechStep(dt) {
    for (let j = R.fx.length - 1; j >= 0; j--) {
      const f = R.fx[j]; f.t += dt; let done = false;
      if (f.k === 'quake') {
        const r0 = f.r, r1 = Math.min(f.R, f.r + f.v * dt); f.r = r1;
        const x0 = Math.max(0, Math.floor(f.x - r1)), x1 = Math.min(W - 1, Math.ceil(f.x + r1)), z0 = Math.max(0, Math.floor(f.z - r1)), z1 = Math.min(D - 1, Math.ceil(f.z + r1));
        for (let z = z0; z <= z1 && f.n < f.cap; z++) for (let x = x0; x <= x1 && f.n < f.cap; x++) {
          const dx = x + 0.5 - f.x, dz = z + 0.5 - f.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d < r0 || d >= r1) continue;
          const yt = f.lvl ? f.iy : Math.max(f.iy - 6, Math.min(f.iy + 4, topAt(x, z)));   // Ebenen-Ansicht: exakt waagerecht, sonst dem Gelände folgend
          for (let y = Math.min(yt, f.yMax); y > yt - f.ly && y > 0; y--) f.n += mechHit(idx(x, y, z), x, y, z, f.pw * (1 - d / f.R * 0.35), f.agg, 'quake', Math.random() < 0.2);
          if (!f.lvl) for (let y = topAt(x, z), g = 0; g < 14 && y > yt; y--, g++) { const i = idx(x, y, z), t = T[i]; if (t && t !== CHEST && !BL[t].ore && BL[t].hp <= 1.2) f.n += mechHit(i, x, y, z, Infinity, f.agg, 'quake', Math.random() < 0.3); }   // Bäume, Kakteen und Pilze kippen um
          for (let y = Math.min(yt, f.yMax) - f.ly, g = 0; g < 3 && y > 0; y--, g++) { const i = idx(x, y, z), t = T[i]; if (t && t !== BED && t !== KB.JOEL) { const mx = maxHP(t); HP[i] = Math.min(HP[i], Math.max(mx * 0.15, HP[i] - mx * QUAKE_CRACK)); markDirty(x, y, z); } }   // Risse: Gestein darunter wird brüchig
        }
        for (let a = 0; a < 7 * fxScale(); a++) { const an = Math.random() * 6.283, x = f.x + Math.cos(an) * f.r, z = f.z + Math.sin(an) * f.r; part({ k: 0, x, y: f.iy + 1.1, z, vx: Math.cos(an) * 2, vy: 3 + Math.random() * 4, vz: Math.sin(an) * 2, s: 0.16 + Math.random() * 0.12, c: [0.62, 0.5, 0.36], e: 0, life: 0.7, t: 0, rot: Math.random() * 6, rs: 6 }); }
        R.shake = Math.max(R.shake, 0.25 * (1 - f.r / f.R));
        done = f.r >= f.R || f.n >= f.cap;
      } else if (f.k === 'laser') {
        let all = true;
        for (const l of f.L) {
          if (l.done) continue; all = false;
          if (f.t < l.delay) continue;
          l.p = Math.min(f.len, l.p + f.sp * dt);
          const yt = f.iy - l.pass * 2;
          while (l.c <= l.p) {
            for (const sg of l.c === 0 ? [1] : [1, -1]) {
              const x = f.cx + (l.axis === 0 ? l.c * sg : l.off), z = f.cz + (l.axis === 1 ? l.c * sg : l.off);
              for (const y of [yt, yt - 1]) if (y > 0 && y <= f.yMax && inb(x, y, z)) f.n += mechHit(idx(x, y, z), x, y, z, f.pw, f.agg, 'laser', Math.random() < 0.35);
            }
            l.c++;
          }
          if (Math.random() < 0.8 * fxScale()) for (const sg of [1, -1]) { const tx = f.cx + 0.5 + (l.axis === 0 ? l.p * sg : l.off), tz = f.cz + 0.5 + (l.axis === 1 ? l.p * sg : l.off); part({ k: 4, x: tx, y: yt + 0.5, z: tz, vx: (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 5, vz: (Math.random() - 0.5) * 7, s: 0.08, c: [1, 0.85, 0.5], e: 1, life: 0.35, t: 0, rot: 0, rs: 0 }); }
          if (l.p >= f.len) { if (l.pass + 1 < f.passes) { l.pass++; l.p = 0; l.c = 0; l.delay = f.t + 0.15; } else l.done = true; }
        }
        if (Math.random() < 0.3) sTone(1800 + Math.random() * 400, 0.05, 'sine', 0.015);
        done = all;
      } else if (f.k === 'recy') {
        if (f.t > 0.7) {
          f.acc += f.sp * dt;
          while (f.acc >= 1 && f.q < f.list.length) {
            f.acc--; const q = f.list[f.q++], t = T[q.i]; if (!t || t === BED) continue;
            const c = blkCol(t); f.mat += matVal(t); removeBlock(q.i, q.x, q.y, q.z, f.agg, false, 'recy'); f.n++; R.uiDirty = true;
            for (let a = 0; a < 4; a++) part({ k: 5, x: q.x + Math.random(), y: q.y + Math.random(), z: q.z + Math.random(), vx: (f.x - q.x) * 0.8, vy: 1.5 + Math.random() * 2, vz: (f.z - q.z) * 0.8, s: 0.09, c: a < 2 ? [0.3, 1, 0.9] : c, e: 1, life: 0.7, t: 0, rot: 0, rs: 4, ph: Math.random() * 6 });
            f.last = q;
          }
          if (f.q && Math.random() < 0.25) sTone(1200 + Math.random() * 600, 0.04, 'triangle', 0.02);
        }
        done = f.q >= f.list.length && f.t > 0.8;
      } else if (f.k === 'bh') {
        f.cur = bhRadius(f); f.cs = 0.4 + 1.7 * f.cur / f.R;
        if (f.t > 0.7 && f.t < f.dur - 0.9 && f.cy > 3) f.cy -= 0.9 * dt;   // sinkt langsam in den Boden und frisst sich nach unten
        f.scan -= dt;
        if (f.scan <= 0 && f.n < f.max && f.t < f.dur - 0.9 && f.cur > 0.8) {
          f.scan = 0.07;
          const r = f.cur, cands = [];
          for (let y = Math.max(1, Math.floor(f.cy - r)); y <= Math.min(f.yMax, Math.ceil(f.cy + r)); y++) for (let z = Math.max(0, Math.floor(f.z - r)); z <= Math.min(D - 1, Math.ceil(f.z + r)); z++) for (let x = Math.max(0, Math.floor(f.x - r)); x <= Math.min(W - 1, Math.ceil(f.x + r)); x++) {
            const dx = x + 0.5 - f.x, dy = y + 0.5 - f.cy, dz = z + 0.5 - f.z, d = dx * dx + dy * dy + dz * dz; if (d > r * r) continue;
            const i = idx(x, y, z), t = T[i]; if (!t || t === BED) continue;
            const B = BL[t], m = B.ore || t === CHEST ? U('orebrk') : B.hp <= 2 ? U('soft') : 1;
            if (HP[i] > f.hard * m) continue;
            cands.push([(B.ore ? -1000 : 0) + d + Math.random() * 3, i, x, y, z]);   // 3.1: Erze zuerst
          }
          cands.sort((a, c) => a[0] - c[0]);
          const take = Math.min(cands.length, f.max - f.n, Math.ceil(420 * f.pull * 0.07));
          for (let q = 0; q < take; q++) {
            const [, i, x, y, z] = cands[q], c = blkCol(T[i]);
            removeBlock(i, x, y, z, f.agg, false, 'bh'); f.n++; R.uiDirty = true;
            if (f.fly.length < 650) { const dx = x + 0.5 - f.x, dz = z + 0.5 - f.z; f.fly.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, vx: -dz * 0.6, vy: f.white ? 4 : 1.5, vz: dx * 0.6, c, s: 0.92, r: Math.random() * 6, t: 0 }); }
          }
        }
        // eingesogene Blöcke: immer schneller zum Zentrum, mit Drall, werden kleiner und verschwinden im Ereignishorizont
        const G = 26 + 34 * f.pull;
        for (let q = f.fly.length - 1; q >= 0; q--) {
          const v = f.fly[q], dx = f.x - v.x, dy = f.cy - v.y, dz = f.z - v.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
          if (f.white) {   // White Hole: nach außen schleudern, Blöcke zerfallen im Flug
            const a = G * 1.4 / (d * 0.5 + 1); v.t += dt;
            v.vx += (-dx / d * a - dz / d * a * 0.25) * dt; v.vy += (-dy / d * a + 3) * dt; v.vz += (-dz / d * a + dx / d * a * 0.25) * dt;
            v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; v.r += dt * 6; v.s = Math.max(0, 0.92 * (1 - v.t / 1.3));
            if (v.t > 1.3) { f.fly[q] = f.fly[f.fly.length - 1]; f.fly.pop(); }
            continue;
          }
          const a = G / (d * d * 0.25 + 1);
          v.vx += (dx / d * a - dz / d * a * 0.35) * dt; v.vy += dy / d * a * dt; v.vz += (dz / d * a + dx / d * a * 0.35) * dt;
          const damp = Math.pow(0.35, dt); v.vx *= damp; v.vy *= damp; v.vz *= damp;
          v.x += v.vx * dt; v.y += v.vy * dt; v.z += v.vz * dt; v.r += dt * (4 + 12 / d);
          v.s = Math.min(0.92, d * 0.42);
          if (d < f.cs * 0.9 + 0.15) { f.fly[q] = f.fly[f.fly.length - 1]; f.fly.pop(); }
        }
        if (f.t < f.dur - 0.5) R.shake = Math.max(R.shake, 0.12 + 0.18 * f.cur / f.R);
        done = f.t >= f.dur;
      }
      if (done) { R.fx.splice(j, 1); mechEnd(f); }
    }
  }
  function mechDraw() {
    const tm = R.time;
    for (const f of R.fx) {
      if (f.k === 'quake') {   // leuchtende Bruchkante am Wellenrand
        const n = Math.max(12, Math.round(f.r * 6)), y = f.iy + 1.04;
        for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = f.x + Math.cos(a) * f.r, z = f.z + Math.sin(a) * f.r; if (x < 0 || z < 0 || x >= W || z >= D) continue; const hh = 0.3 + 0.22 * Math.sin(a * 7 + tm * 20); box(x, y + hh * 0.5, z, 0.6, hh, 0.6, 1, 0.66, 0.3, 0.95, -a); box(x, y + hh + 0.18, z, 0.32, 0.32, 0.32, 0.55, 0.42, 0.3, 0, a * 3 + tm * 5); }
      } else if (f.k === 'laser') {
        box(f.cx + 0.5, f.iy + 2.6 + Math.sin(tm * 4) * 0.08, f.cz + 0.5, 0.9, 0.45, 0.9, 0.25, 0.27, 0.32, 0.1, -tm * 2);   // Laser-Kopf
        box(f.cx + 0.5, f.iy + 2.42, f.cz + 0.5, 0.2, 0.08, 0.2, 1, 0.3, 0.4, 1);
        for (const l of f.L) {
          if (l.done || f.t < l.delay) continue;
          const yt = f.iy - l.pass * 2, L = l.p * 2 + 0.2, ox = l.axis === 1 ? l.off : 0, oz = l.axis === 0 ? l.off : 0;
          const fl = 0.85 + 0.15 * Math.sin(tm * 50);
          if (l.axis === 0) box(f.cx + 0.5 + ox, yt + 0.02, f.cz + 0.5 + oz, L, 0.2 * fl, 0.2 * fl, 1, 0.16, 0.3, 1);
          else box(f.cx + 0.5 + ox, yt + 0.02, f.cz + 0.5 + oz, 0.2 * fl, 0.2 * fl, L, 1, 0.16, 0.3, 1);
          for (const sg of [1, -1]) { const tx = f.cx + 0.5 + (l.axis === 0 ? l.p * sg : l.off), tz = f.cz + 0.5 + (l.axis === 1 ? l.p * sg : l.off); box(tx, yt + 0.02, tz, 0.45, 0.45, 0.45, 1, 0.92, 0.85, 1, tm * 9); }
          if (f.t - l.delay < 0.2) box(f.cx + 0.5 + ox, (f.iy + 2.4 + yt) / 2, f.cz + 0.5 + oz, 0.06, f.iy + 2.4 - yt, 0.06, 1, 0.3, 0.4, 1);
        }
      } else if (f.k === 'recy') {   // Drohne + markierte Blöcke + Nanostrahl
        const dy = f.iy + 3 + Math.sin(tm * 3) * 0.15;
        box(f.x, dy, f.z, 0.9, 0.36, 0.9, 0.82, 0.88, 0.9, 0.05, -tm * 1.5);
        for (let a = 0; a < 4; a++) { const an = a * 1.571 + tm * 1.5; box(f.x + Math.cos(an) * 0.8, dy, f.z + Math.sin(an) * 0.8, 0.28, 0.12, 0.28, 0.18, 1, 0.85, 1); }
        const mk = Math.min(1, f.t / 0.6) * f.rad + 0.6, pul = 0.75 + 0.25 * Math.sin(tm * 8);
        for (let q = f.q; q < f.list.length; q++) { const o = f.list[q]; if (o.d > mk) continue; if (!T[o.i]) continue; box(o.x + 0.5, o.y + 1.03, o.z + 0.5, 0.5 * pul, 0.07, 0.5 * pul, 0.2, 1, 0.85, 1); }
        if (f.last && f.t > 0.7 && f.q < f.list.length) { const o = f.last; for (let s2 = 1; s2 < 8; s2++) { const u = s2 / 8; box(f.x + (o.x + 0.5 - f.x) * u, dy + (o.y + 0.5 - dy) * u, f.z + (o.z + 0.5 - f.z) * u, 0.13, 0.13, 0.13, 0.3, 1, 0.9, 1); } }
      } else if (f.k === 'bh') {
        const k2 = f.cur / f.R;
        if (f.cur > 0.05) {   // Akkretionsscheibe: innen heiß und schnell, außen rötlich und langsamer, leicht gekippt
          const N = 120, cs = f.cs, tilt = 0.38, st = Math.sin(tilt), ct = Math.cos(tilt);
          for (let i = 0; i < N; i++) {
            const band = (i % 6) / 6, rr = cs * (1.3 + band * 1.6), sp = 3.2 / (0.6 + band), a = i / N * 6.283 * 3.7 + tm * sp;
            const x = f.x + Math.cos(a) * rr, y = f.cy + Math.sin(a) * rr * st, z = f.z + Math.sin(a) * rr * ct;
            const c = f.white ? (band < 0.3 ? [1, 1, 1] : band < 0.6 ? [0.75, 0.9, 1] : [0.45, 0.65, 1]) : band < 0.3 ? [1, 0.95, 0.82] : band < 0.6 ? [1, 0.7, 0.32] : [0.95, 0.35, 0.2], s = (0.13 + 0.09 * (1 - band)) * (0.6 + k2 * 0.8);
            box(x, y, z, s * 1.8, s * 0.6, s, c[0], c[1], c[2], 1, f.white ? a : -a);
          }
        }
        for (const v of f.fly) { const d = Math.hypot(v.x - f.x, v.y - f.cy, v.z - f.z), glow = f.white ? Math.min(1, v.t * 1.2) : Math.max(0, 1 - d / (f.R * 0.8)); box(v.x, v.y, v.z, v.s, v.s, v.s, v.c[0] * (1 - glow) + glow, v.c[1] * (1 - glow) + glow * 0.6, v.c[2] * (1 - glow) + glow * 0.3, glow * 0.9, v.r); }
        // Bildschirm-Linse: runder Ereignishorizont, Lichtring, Verzerrung (backdrop-filter) – folgt der Kamera
        if (f.el) {
          const p = project(f.x, f.cy, f.z), p2 = project(f.x, f.cy + Math.max(0.05, f.cs), f.z);
          if (!p || !p2) f.el.style.display = 'none';
          else { const pr = Math.max(2, Math.abs(p2[1] - p[1])), size = pr / 0.12; f.el.style.display = ''; f.el.style.width = f.el.style.height = size + 'px'; f.el.style.transform = `translate(${p[0] - size / 2}px, ${p[1] - size / 2}px)`; }
        }
      }
    }
  }
  function burnStep(dt) {
    for (let i = R.burns.length - 1; i >= 0; i--) {
      const f = R.burns[i]; f.t -= dt; f.tick -= dt;
      for (let k = 0; k < (fxScale() > 0.5 ? 3 : 1); k++) {
        const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, ty = topVis(x, z);
        if (ty >= 0) part({ k: 1, x, y: Math.min(f.y + 2, ty + 1.2), z, vx: (Math.random() - 0.5), vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5), s: 0.4 + Math.random() * 0.5, c: [1, 0.8, 0.3], e: 1, life: 0.5 + Math.random() * 0.5, t: 0, rot: Math.random() * 6, rs: 3 });
      }
      if (f.tick <= 0) {
        f.tick = 0.3; f.y -= 0.3;
        const n = damageArea(f.x, f.y, f.z, f.r, f.dmg * 0.38, f.agg, 0.8, 8, { burn: true }, 'napalm');
        if (R.fl.length < 4 || Math.random() < 0.3) { R.fl.push({ x: f.x, y: f.y + 1, z: f.z, r: f.r * 2.5, i: 0.55 }); if (R.fl.length > 4) R.fl.shift(); }
        if (n) R.uiDirty = true;
      }
      if (f.t <= 0) { showAgg(f.agg, f.x, f.y + 3, f.z); R.burns.splice(i, 1); }
    }
  }
  const hex3 = (c) => rgb(c).map((q) => q / 255);
  const isGold = (k) => !!(S.skins[k] && S.skinOn[k]);
  // 2.98: Pixel-Bomben – Voxel-Modelle aus js/erzbomben.js, gezeichnet mit dem Stadt-Shader (Licht, Schatten, Glanz).
  R.meshQ = [];
  const BMESH = { vao: null, idx: null };
  function bombMeshInit() {
    const m = bombMeshes(); BMESH.idx = m.idx; if (!PMg) PMg = prog(gl, VS_M, FS_M);
    const vbo = gl.createBuffer(); BMESH.vao = gl.createVertexArray(); gl.bindVertexArray(BMESH.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); cityAttribs(); gl.bindVertexArray(null);
  }
  // Bohrmaschine: Motorblock + drehender Kopf, richtet sich nach der Fahrtrichtung aus und ist unter der Erde als Umriss zu sehen
  function drawDrill(b) {
    const mole = b.type === 'mole', dig = b.drill > 0 || b.hunt, goldS = !mole && isGold('drill'), rush = !mole && R.drillRush > 0, hd = HEADS[mole ? 0 : headLv];
    const q = b.hunt && b.dir ? b.dir : [0, -1, 0], l = Math.hypot(...q) || 1, Y = [-q[0] / l, -q[1] / l, -q[2] / l], ref = Math.abs(Y[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
    let Z = [ref[1] * Y[2] - ref[2] * Y[1], ref[2] * Y[0] - ref[0] * Y[2], ref[0] * Y[1] - ref[1] * Y[0]]; { const m = Math.hypot(...Z) || 1; Z = Z.map((v) => v / m); }
    const X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]], SC = mole ? 0.62 : rush ? 1.25 : 1.08, j = dig ? 0.05 : 0;
    const B = new Float32Array([...X, 0, ...Y, 0, ...Z, 0, b.x + (Math.random() - 0.5) * j, b.y + (Math.random() - 0.5) * j, b.z + (Math.random() - 0.5) * j, 1]), sc = m4.sc(SC, SC, SC);
    const T = new Float32Array(bombTint('drill', mole ? [0.35, 0.82, 1] : rush ? [0.45, 0.92, 1] : [0.95, 0.27, 0.2], goldS, hd.c).flat()); if (mole) T.set([0.3, 0.42, 0.6], 0);
    const o = { t: T, spec: goldS ? 1.6 : headLv && !mole ? 0.7 : 0.25, rim: goldS ? [1, 0.78, 0.3] : hd.c, gl: rush ? 1 : dig ? 0.55 + 0.35 * Math.sin(R.time * 14) : 0.3, xr: dig ? (mole ? 3 : 2) : 0 };
    R.meshQ.push({ k: 'drill', M: m4.mul(B, sc), ...o }, { k: 'drillh', M: m4.mul(m4.mul(B, m4.ry(dig ? b.spin || 0 : b.wob + R.time * 9)), sc), ...o });
    if (!dig) {
      for (const s2 of [-1, 1]) if (Math.random() < 0.5 * fxScale()) part({ k: 1, x: b.x + s2 * 0.6 * SC, y: b.y + 1.5 * SC, z: b.z, vx: 0, vy: 3, vz: 0, s: 0.18 * SC, c: [1, 0.8, 0.3], e: 1, life: 0.3, t: 0, rot: 0, rs: 3 });
      const ty = topVis(b.x, b.z); if (ty >= 0 && ty < b.y && b.x >= 0 && b.z >= 0 && b.x < W && b.z < D) { const w = (mole ? 0.8 : 1.6) * Math.max(0.35, 1 - (b.y - ty) / 45); box(Math.floor(b.x) + 0.5, ty + 1.02, Math.floor(b.z) + 0.5, w, 0.04, w, 0.06, 0.06, 0.08, 0); }
    }
    if (goldS && Math.random() < 0.6 * fxScale()) part({ k: 5, x: b.x + (Math.random() - 0.5) * 1.4, y: b.y + (Math.random() - 0.3) * 1.4, z: b.z + (Math.random() - 0.5) * 1.4, vx: 0, vy: 0.4, vz: 0, s: 0.12 + Math.random() * 0.1, c: [1, 0.86, 0.4], e: 1, life: 1.2 + Math.random(), t: 0, rot: Math.random() * 6, rs: 3, ph: Math.random() * 6 });
    if (!mole && dig) R.tele = { t: 0.3, d: Math.max(0, (b.top || b.y) - Math.floor(b.y)), o: b.ores || 0, v: b.hunt ? b.hmax - b.hn : 0, m: b.hunt ? b.hmax : 0 };
  }
  function drawBomb(b, nur) {
    if (nur) { const md = BMESH.idx[b.type] ? b.type : 'std'; R.meshQ.push({ k: md, M: m4.mul(m4.tr(b.x, b.y, b.z), m4.ry(b.wob + R.time * 1.6)) }); return; }
    if (b.type === 'drill' || b.type === 'mole') { drawDrill(b); return; }
    const t = b.type, bk = srcKey(t), md = BMESH.idx[t] ? t : 'std', bd = BOMBK[bk], goldS = isGold(bk), drilling = b.drill > 0;
    const spin = drilling ? (b.spin || R.time * 16) : b.wob + R.time * 1.6, rush = bk === 'drill' && R.drillRush > 0;
    const T = new Float32Array(bombTint(bk, bd ? hex3(bd.col) : t === 'rain' ? [0.3, 0.7, 1] : [0.95, 0.3, 0.2], goldS).flat()); if (!goldS && lookF()) T.set(lookF().c.flat());
    if (lookF() && Math.random() < 0.5 * fxScale()) part({ k: 5, x: b.x, y: b.y + 0.6, z: b.z, vx: (Math.random() - 0.5), vy: 1, vz: (Math.random() - 0.5), s: 0.16, c: lookF().f[(Math.random() * lookF().f.length) | 0], e: 1, life: 0.7, t: 0, rot: 0, rs: 4, ph: 0 });
    const tilt = drilling ? 0 : Math.sin(b.wob + R.time * 2.3) * 0.12, SC = drilling ? 1.05 : t === 'shard' ? 1 : 1.2;   // 3.2: kleiner (Spieler-Feedback)
    const M = m4.mul(m4.mul(m4.mul(m4.tr(b.x, b.y, b.z), m4.ry(spin)), m4.rx(tilt)), m4.sc(SC, SC, SC));
    const glow = bd && bd.mech ? 0.6 + 0.4 * Math.sin(R.time * 6) : rush ? 0.9 : bk === 'drill' && drilling ? 0.35 : 0;
    if (t === 'gift') { geschenk.bombe(M, T, { spec: goldS ? 1.6 : 0, rim: goldS ? [1, 0.78, 0.3] : [0, 0, 0], gl: 0.5 + 0.3 * Math.sin(R.time * 5) }); return; }
    R.meshQ.push({ k: md, M, t: T, spec: goldS ? 1.6 : 0, rim: goldS ? [1, 0.78, 0.3] : [0, 0, 0], gl: glow });
    const at = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
    const tip = bombTip(md), px = 0.125 * SC, big = t === 'mega' ? 1.5 : t === 'shard' ? 0.8 : 1;
    if (tip) {   // Pixel-Funke an der Lunte
      const [x, y, z] = at(...tip), f = px * big * (Math.random() < 0.5 ? 2 : 3);
      box(x, y, z, f, f, f, 1, 0.72, 0.2, 1); box(x, y, z, f * 1.4, f * 0.45, f * 0.45, 1, 0.95, 0.7, 1); box(x, y, z, f * 0.45, f * 1.4, f * 0.45, 1, 0.95, 0.7, 1);
      if (Math.random() < 0.35) part({ k: 4, x, y, z, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, s: 0.09, c: [1, 0.8, 0.35], e: 1, life: 0.35, t: 0, rot: 0, rs: 0 });
    }
    const fy = bombFlame(md);
    if (fy) {   // Pixel-Flamme am Kanister
      const [x, y, z] = at(0, fy, 0), f = 0.8 + Math.random() * 0.4;
      box(x, y, z, 0.42 * f, 0.34 * f, 0.42 * f, 1, 0.45, 0.1, 1); box(x, y + 0.28, z, 0.26 * f, 0.34 * f, 0.26 * f, 1, 0.82, 0.32, 1);
      if (Math.random() < 0.5) part({ k: 1, x, y: y + 0.3, z, vx: (Math.random() - 0.5), vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5), s: 0.25, c: [1, 0.8, 0.3], e: 1, life: 0.4, t: 0, rot: Math.random() * 6, rs: 3 });
    }
    if (goldS && Math.random() < 0.6 * fxScale()) part({ k: 5, x: b.x + (Math.random() - 0.5) * 1.2, y: b.y + (Math.random() - 0.3) * 1.2, z: b.z + (Math.random() - 0.5) * 1.2, vx: 0, vy: 0.4, vz: 0, s: 0.12 + Math.random() * 0.1, c: [1, 0.86, 0.4], e: 1, life: 1.2 + Math.random(), t: 0, rot: Math.random() * 6, rs: 3, ph: Math.random() * 6 });   // goldene Glitzerspur
    if (rush && Math.random() < 0.8 * fxScale()) { const a = Math.random() * 6.283; part({ k: 4, x: b.x + Math.cos(a) * 0.5, y: b.y - 0.3, z: b.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 6, vy: 3 + Math.random() * 5, vz: Math.sin(a) * 6, s: 0.14, c: [0.4, 0.9, 1], e: 1, life: 0.5, t: 0, rot: 0, rs: 0 }); }
    // Rauchspur beim Fallen
    if (!drilling && b.vy < -4 && Math.random() < 0.4) part({ k: 2, x: b.x + (Math.random() - 0.5) * 0.2, y: b.y + 0.6, z: b.z + (Math.random() - 0.5) * 0.2, vx: 0, vy: 0.6, vz: 0, s: 0.18 + Math.random() * 0.12, c: [0.6, 0.6, 0.62], e: 0, life: 0.6 + Math.random() * 0.3, t: 0, rot: Math.random() * 6, rs: 1 });
    if (b.y > 0 && b.x >= 0 && b.z >= 0 && b.x < W && b.z < D && !drilling) {
      const ty = topVis(b.x, b.z); if (ty >= 0 && ty < b.y) { const s = 1.0 * Math.max(0.35, 1 - (b.y - ty) / 45) * (t === 'mega' ? 1.9 : 1); box(Math.floor(b.x) + 0.5, ty + 1.02, Math.floor(b.z) + 0.5, s, 0.04, s, 0.06, 0.06, 0.08, 0); }
    }
  }
  function meshQDraw(fc, fogR) {
    if (!R.meshQ.length || !PMg) { R.meshQ.length = 0; return; }
    gl.useProgram(PMg.p);
    gl.uniformMatrix4fv(PMg.u.uVP, false, cam.vp); gl.uniform3fv(PMg.u.uSun, sun); gl.uniform1f(PMg.u.uG, -99); gl.uniform1f(PMg.u.uPx, 0); gl.uniform3fv(PMg.u.uFog, fc); gl.uniform2fv(PMg.u.uFogR, fogR);
    gl.uniform3fv(PMg.u.uEye, cam.eye); gl.uniform3fv(PMg.u.uTint, [1, 1, 1]); gl.uniform1f(PMg.u.uX, 0); gl.uniform1f(PMg.u.uTime, R.time); shadowUniforms(PMg);
    gl.bindVertexArray(BMESH.vao);
    const put = (q) => { gl.uniformMatrix4fv(PMg.u.uM, false, q.M); gl.drawArrays(gl.TRIANGLES, BMESH.idx[q.k].o, BMESH.idx[q.k].n); };
    if (R.meshQ.some((q) => q.xr)) {   // Bohrer unter der Erde: leuchtender Umriss durch das Gestein
      gl.depthRange(0, 0.02); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      for (const q of R.meshQ) if (q.xr) { gl.uniform1f(PMg.u.uX, q.xr); put(q); }
      gl.uniform1f(PMg.u.uX, 0); gl.disable(gl.BLEND); gl.depthRange(0, 1);
    }
    for (const q of R.meshQ) if (!q.xr) { gl.uniform1f(PMg.u.uSpec, q.spec); gl.uniform3fv(PMg.u.uRimC, q.rim); gl.uniform1f(PMg.u.uGl, q.gl); gl.uniformMatrix4fv(PMg.u.uM, false, q.M); gl.uniform3fv(PMg.u.uT, q.t); gl.drawArrays(gl.TRIANGLES, BMESH.idx[q.k].o, BMESH.idx[q.k].n); }
    gl.uniform1f(PMg.u.uSpec, 0); gl.uniform1f(PMg.u.uGl, 0); gl.bindVertexArray(null); R.meshQ.length = 0;
  }

  const rnd = (a) => a[(Math.random() * a.length) | 0];
  // ---------- Story: Kampagne in acht Kapiteln (js/erzkampagne.js) ----------
  // Gespräche warten in S.story.q, ihre Figur läuft sichtbar in den Laden (VIS). Was dabei passiert, entscheidet nur die Kampagne.
  S.story = Object.assign({ q: [], box: false }, S.story || {}); S.story.q = S.story.q.filter((id) => /^k\d/.test(id));
  const storyAv = (who) => svgEl(who === 'du' ? faceSvg({ skin: '#e0ac85', hair: '#6b4426', shirt: '#3f7fd0', bg: '#1d3a2c', helm: 1 }) : AMT_WHO[who] ? faceSvg(AMT_WHO[who].face) : who === 'x' ? faceSvg({ skin: '#e0c0a8', hair: '#1a1418', shirt: '#20232c', bg: '#30101a', fedora: 1, suit: 1, glasses: 1, dark: 1 }) : faceSvg({ skin: '#e0ac85', hair: '#b0472e', shirt: '#2f8a42', bg: '#1d3a2c', beard: '#c2702c', hood: '#2f8a42' }));
  const whoOf = (id) => kamp.wirt(id) || 'x';
  const whoN = (w) => (w === 'du' ? 'Du' : AMT_WHO[w] ? AMT_WHO[w].n : w === 'x' ? 'Mister X' : 'Joel'), whoS = (w) => (w === 'du' ? 'Bergbau und Krach' : AMT_WHO[w] ? AMT_WHO[w].sub : w === 'x' ? 'Ein Mann im schwarzen Anzug' : 'Zwerg und Freund');
  const storyPend = (id) => { if (!S.story.q.includes(id)) S.story.q.push(id); };
  const VIS = { cur: null, q: [] };   // Besucher im Laden, siehe cityArrive
  const visiting = (w) => !!VIS.cur && VIS.cur.who === w && VIS.cur.st === 'in';
  const storyBusy = () => !!(ov || root.querySelector('.eb-conf') || R.achBusy);
  const STIMME = { x: 150, joel: 330, fin: 210, bau: 400, du: 260 };   // Tonhöhe beim Reden
  function storyOpen() {
    if (!S.story.q.length || root.querySelector('.eb-story')) return; closeOv(); root.querySelectorAll('.eb-conf, .eb-cnew').forEach((e) => e.remove());
    if (!S.story.q.some((q) => visiting(whoOf(q)))) visHol(whoOf(S.story.q[0]));   // noch unterwegs? Dann hereinholen
    const id = S.story.q.find((q) => visiting(whoOf(q)));
    if (!id) { visCheck(); toast(`${whoN(whoOf(S.story.q[0]))} ist noch auf dem Weg zum Laden.`, 'user'); return; }
    const steps = kamp.scenes(id), host = whoOf(id); let i = 0, timer = 0, voll = null; if (!steps.length) { S.story.q = S.story.q.filter((q) => q !== id); return; }
    const box2 = h('div.eb-conf.eb-story'), ruhe = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const raus = () => { clearInterval(timer); box2.remove(); };
    const finish = (nx) => {
      raus(); S.story.q = S.story.q.filter((q) => q !== id); if (nx) { S.story.q.unshift(nx); if (whoOf(nx) !== host) cityLeave(host); save(); setTimeout(storyOpen, 260); return; }
      cityLeave(host); save(); kamp.fertigGeredet(id); ui.story();
    };
    const draw = () => {
      const s2 = steps[i], last = i === steps.length - 1, txt = h(s2.note ? 'p.eb-stn' : 'p.eb-dlgt', { 'aria-live': 'polite' }), full = s2.t; clearInterval(timer);
      const btns = s2.choices ? h('div.eb-stch', null, ...s2.choices.map(([t, a]) => h('button.eb-btn.gold', { text: t, on: { click: (e) => { e.stopPropagation(); if (e.currentTarget.disabled) return; e.currentTarget.disabled = true; finish(kamp.answer(id, a)); } } })))
        : h('div.eb-dlgn', null, h('small', { text: `${i + 1} / ${steps.length}` }), h('button.eb-btn.gold', { text: last ? 'Ende' : 'Weiter', on: { click: (e) => { e.stopPropagation(); weiter(); } } }));
      if (s2.choices) btns.style.visibility = 'hidden';
      voll = () => { clearInterval(timer); voll = null; txt.textContent = full; btns.style.visibility = ''; };
      box2.replaceChildren(h('div.eb-dlg' + (s2.note ? '.note' : s2.who === 'du' ? '.du' : ''), { on: { click: () => { if (voll) voll(); else if (!s2.choices) weiter(); } } },
        h('div.eb-dlga', null, storyAv(s2.who)),
        h('div.eb-dlgb', null, h('div.eb-dlgh', null, h('b', { text: s2.note ? KAPITEL[Math.min(7, S.kamp.ch)].n : whoN(s2.who) }), h('span', { text: s2.note ? `Kapitel ${Math.min(7, S.kamp.ch) + 1}` : whoS(s2.who) }), h('button.eb-stl', { text: 'Später', on: { click: (e) => { e.stopPropagation(); raus(); } } })), txt, btns)));
      if (ruhe || s2.note) { voll(); return; } let n = 0; timer = setInterval(() => { n += 2; txt.textContent = full.slice(0, n); if (n % 6 === 0 && /[a-zäöü]/i.test(full[n] || '')) sTone(STIMME[s2.who] * (0.92 + Math.random() * 0.18), 0.045, 'square', 0.018); if (n >= full.length && voll) voll(); }, 26);
    };
    function weiter() { if (voll) { voll(); return; } if (i === steps.length - 1) finish(); else { i++; draw(); } }
    draw(); root.append(box2);
  }
  function storyNotify(title, sub, who, cb) {   // Meldung oben rechts, Klick öffnet das Gespräch
    root.querySelectorAll('.eb-cnew').forEach((e) => e.remove());
    const el = h('div.eb-cnew.eb-g', { on: { click: () => { el.remove(); if (cb) cb(); else storyOpen(); } } },
      h('div.eb-avw', null, storyAv(who)), h('div', null, h('small', { text: title }), h('b', { text: sub })), h('span.eb-cgo', { text: 'Ansehen' }));
    root.append(el); setTimeout(() => el.classList.add('out'), 9000); setTimeout(() => el.remove(), 9600);
    sTone(330, 0.4, 'sine', 0.1); sTone(247, 0.6, 'sine', 0.1, 0.3); ui.story();
  }
  let funkEl = null, funkT = 0;
  function funk(who, t) {   // Funkspruch: kurze Einblendung, ohne das Spiel anzuhalten
    if (funkEl) funkEl.remove(); clearTimeout(funkT); funkEl = h('div.eb-funk.eb-g', null, h('div.eb-avw', null, storyAv(who)), h('div', null, h('small', { text: whoN(who) }), h('span', { text: t }))); root.append(funkEl);
    sTone(1500, 0.05, 'square', 0.03); sTone(1100, 0.05, 'square', 0.03, 0.07); funkT = setTimeout(() => { if (funkEl) funkEl.remove(); funkEl = null; }, 5600);
  }
  function gift() { const v = Math.round((150 + Math.random() * 120) * Math.pow(2.2, S.mine)); verdient(v); ui.money(); return `${fmtN(v)} Münzen`; }   // kleine Belohnung (früher ein Power-up)
  const kamp = createKampagne({ S, MINES, W: () => W, idx, inb, T: (i) => T[i], surf: (x, z) => SURF0[Math.max(0, Math.min(W - 1, x | 0)) + Math.max(0, Math.min(D - 1, z | 0)) * W], top: (x, z) => topVis(x, z), blick: () => CT.t,
    setze: (c, t) => { if (BL[T[c.i]] && BL[T[c.i]].ore) R.oreLeft--; T[c.i] = t; HP[c.i] = t ? maxHP(t) : 0; markDirty(c.x, c.y, c.z); }, neuZeichnen: () => { R.uiDirty = true; },
    pend: storyPend, arrive: (w, cb) => cityArrive(w, cb), notify: storyNotify, name: whoN, save: () => save(), ui: () => ui.story(), busy: () => storyBusy() || !!R.busy, dialog: () => !!root.querySelector('.eb-story'), toast: (...a) => toast(...a), funk, gift,
    isle: () => ISLE, stadt: () => CITY.ok && !!CITY.st, jagd: () => !!sturz.jagd, jagdStart: () => sturz.jagdStart(), macht: (n) => sturz.macht(n), geld: (v) => { S.money += v; ui.money(); }, punkte: (n) => { S.prest.pts += n; S.prest.all += n; },
    funken: (x, y, z, n = 16) => { for (let i = 0; i < n; i++) part({ k: 4, x, y, z, vx: (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 5, vz: (Math.random() - 0.5) * 7, s: 0.13, c: [1, 0.85, 0.4], e: 1, life: 0.6, t: 0, rot: 0, rs: 0 }); },
    ton: (gut) => { if (gut) [523, 659, 784].forEach((f, i) => sTone(f, 0.2, 'triangle', 0.1, i * 0.08)); else { sTone(220, 0.3, 'sawtooth', 0.07); sTone(150, 0.5, 'sawtooth', 0.07, 0.2); } },
    piep: (d) => sTone(d < 8 ? 1500 : 1050, 0.05, 'sine', 0.05), jubel: () => { [523, 659, 784, 1047].forEach((f, i) => sTone(f, 0.35, 'triangle', 0.1, i * 0.12)); R.shake = Math.max(R.shake, 0.6); },
    kamera: (x, y, z) => { closeOv(); lookEnd(); CT.t = [x, y, z]; CT.dist = Math.max(DMIN, Math.min(CT.dist, 40)); CT.pitch = Math.max(CT.pitch, 0.7); },
    stempel: () => { const k = S.sel; if (ammoOf(k) >= 1) R.ammo[k]--; R.relT = 0; ui.hot(); R.shake = Math.max(R.shake, 0.7); const el = h('div.eb-stempel', { text: 'ABGELEHNT' }); root.append(el); setTimeout(() => el.remove(), 1300); sTone(80, 0.25, 'square', 0.12, 0, 45); },
    kapitel: (n) => { const k = KAPITEL[n], el = h('div.eb-kap', null, h('small', { text: `Kapitel ${n + 1}` }), h('h2', { text: k.n }), h('p', { text: k.ziel })); root.append(el); setTimeout(() => el.classList.add('out'), 3600); setTimeout(() => el.remove(), 4300); sTone(196, 0.9, 'triangle', 0.09); sTone(294, 0.9, 'triangle', 0.08, 0.25); sTone(392, 1.4, 'triangle', 0.08, 0.5); },
    relikt: (n, k, lohn, g) => { storyNotify(`Kapitel ${n + 1} geschafft`, `Relikt: ${k.rel[0]} · +${fmtN(lohn)} Münzen · ${g}`, 'du', () => openShop('kamp')); ui.hot(); ui.bag(); save(); } });
  // Zurücksetzen einer Mine kostet Geld (abhängig von Zone und Fortschritt). Das allererste Zurücksetzen von Mine 1 ist gratis.
  function resetCost() {
    if (S.mine === 0 && !S.freeReset) return 0;
    const mined = 1 - R.oreLeft / Math.max(1, R.oreTotal), base = S.mine === 0 ? 400 : MINES[S.mine].cost * 0.35;
    return Math.round(base * (0.4 + 0.6 * mined));
  }

  // ---------- 100 %-Minen, goldene Skins, Erfolge ----------
  // Eine Mine gilt als abgeschlossen, wenn wirklich kein Erz mehr übrig ist (Bonus + Abzeichen).
  // Goldene Skins (ab 2.91): Meisterschaft – MAST Erze mit einer Bombe sammeln; Aufgaben geben Extra-Punkte. Nur kosmetisch.
  const minedPct = () => 1 - R.oreLeft / Math.max(1, R.oreTotal);
  function mineCheck() {
    const ms = S.mines[S.mine];
    if (!ms || ms.done || R.oreLeft > 0 || R.oreTotal < 1) return;
    ms.done = true; S.st.mDone = (S.st.mDone || 0) + 1;
    const bonus = Math.round(S.mine === 0 ? 600 : MINES[S.mine].cost * 0.1);
    verdient(bonus); ui.money();
    banner('Mine zu 100 % abgebaut!', `${mine.n} · +${fmtN(bonus)} Münzen`, 'gem');
    save();
  }
  function masteryCheck() {
    for (const b of BOMBS) {
      const k = b.k; if (!S.bombs[k] || S.skins[k] || (S.mast[k] || 0) < MAST) continue;
      S.skins[k] = Date.now(); S.skinOn[k] = true; if (!R.goldNext) R.goldNext = k;
      banner(`Goldene ${b.n}!`, 'Meisterschaft geschafft. Dein nächster Wurf mit ihr verwandelt die Umgebung in Gold.', 'skin', k);
      ui.hot(); save(); return;
    }
  }
  // Einmal nach dem Freischalten: alles rund um den Krater, was stehen bleibt, wird zu Golderz (bleibt gespeichert)
  const MIDAS_MAX = 70;
  function midasMoment(cx, cy, cz, Rr, sy) {
    R.goldNext = null;
    const R1 = Rr + 2.6, ms = S.mines[S.mine]; let n = 0; const list = [], cand = [];
    for (let y = Math.max(1, Math.floor(cy - R1 * sy)); y <= Math.min(H - 1, Math.ceil(cy + R1 * sy)); y++) for (let z = Math.max(0, Math.floor(cz - R1)); z <= Math.min(D - 1, Math.ceil(cz + R1)); z++) for (let x = Math.max(0, Math.floor(cx - R1)); x <= Math.min(W - 1, Math.ceil(cx + R1)); x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / sy, dz = z + 0.5 - cz, d = Math.hypot(dx, dy, dz);
      if (d > R1) continue;
      const i = idx(x, y, z), t = T[i]; if (!t || t === BED || BL[t].ore || t === CHEST || t >= KB.STAHL) continue;
      cand.push([d, i, x, y, z]);
    }
    cand.sort((a, c) => a[0] - c[0]);
    for (const [, i, x, y, z] of cand.slice(0, MIDAS_MAX)) {   // 2.95: begrenzt (vorher bis ~450 Blöcke ≈ 13–20k Gold, jetzt ≈ 3k)
      T[i] = OREK.gold.id; HP[i] = maxHP(T[i]); n++; list.push(i); markDirty(x, y, z);
      if (Math.random() < 0.25) part({ k: 4, x: x + 0.5, y: y + 1, z: z + 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, vz: (Math.random() - 0.5) * 3, s: 0.14, c: [1, 0.85, 0.3], e: 1, life: 0.9, t: 0, rot: 0, rs: 0 });
    }
    if (ms) ms.gold = (ms.gold ? ms.gold + ',' : '') + list.map((q) => q.toString(36)).join(',');
    R.oreTotal += n; R.oreLeft += n;   // Mine bleibt als abgeschlossen gezählt (kein zweiter Bonus)
    R.fl.push({ x: cx, y: cy, z: cz, r: R1 * 4, i: 2.5 }); if (R.fl.length > 4) R.fl.shift();
    floatText(cx, cy + 4, cz, `Midas! ${n} Blöcke zu Gold`, '#ffd23a', true);
    for (let i = 0; i < 6; i++) sTone(900 + i * 140, 0.2, 'triangle', 0.08, i * 0.07);
    R.uiDirty = true; save();
  }
  const ZH = { nBomben: BOMBS.length };
  const zielStand = (z) => { const [a, b] = z[4](S, ZH), q = S.probe && S.probe[z[1]]; return [q !== undefined ? b * q : a || 0, b]; };   // probe: nur im Testmodus
  function zielCheck() {   // zentrale Prüfung, jede Sekunde. Jeder Meilenstein zählt genau einmal; im Testmodus gibt es nichts.
    if (S.test) return; const neu = [];
    for (const z of ZIELE) { if (S.ziel[z[1]]) continue; const [a, b] = z[4](S, ZH); if (a < b) continue; S.ziel[z[1]] = Date.now(); neu.push(z); const w = z[5]; if (w.m) S.money += w.m; if (w.p) { S.prest.pts += w.p; S.prest.all += w.p; } if (w.look) S.prest.looks[w.look] = 1; }
    if (!neu.length) return; toast(neu.length > 1 ? `${neu.length} Meilensteine geschafft` : `Meilenstein: ${neu[0][2]}`, 'trophy'); sTone(784, 0.18, 'triangle', 0.08); sTone(1047, 0.26, 'triangle', 0.08, 0.1); ui.money(); ui.shopDot(); save();
  }
  // ---------- Prestige ----------
  const pReady = () => S.run >= pReq(S.prest.lv);
  function prestigeDo() {   // setzt nur das zurück, was in WEG steht (erzprestige.js)
    if (!pReady() || R.busy) return false; const g = pGain(S.prest.lv, S.run); S.prest.lv++; S.prest.pts += g; S.prest.all += g; neuerDurchgang(); return g;
  }
  function neuerDurchgang() {
    mechClear(false); kamp.raus();
    const vor = PV('minen'); Object.assign(S, { money: PV('start'), run: 0, mine: 0, unl: Array.from({ length: Math.max(1, vor) }, (_, i) => i), up: DEF().up, bombs: { std: 1 }, bup: { std: { dmg: 0, rad: 0, rel: 0, mag: 0, sp: 0 } }, sel: 'std', bag: {}, mines: {}, drillE: 0, freeReset: false });
    Object.assign(R, { bombs: [], parts: [], burns: [], xq: [], sched: [], radar: 0, rush: 0, goldNext: null, armed: null, ammo: {}, relT: 0, drillRush: 0 });
    lookEnd(); loadMine(true); save(); for (const f of ['money', 'bag', 'hot', 'prog', 'shopDot', 'story', 'auto']) ui[f]();
  }
  function banner(title, sub, icon, bomb) {   // große Meldung oben in der Mitte
    R.achBusy = true;
    const el = h('div.eb-ban2', null, h('div.eb-bani', null, bomb ? svgEl(bombSvg(bomb, true)) : ic(icon)), h('div', null, h('small', { text: title }), h('b', { text: sub })));
    root.append(el);
    if (AC && !S.mute) { [523, 659, 784, 1047].forEach((f, i) => sTone(f, 0.22, 'triangle', 0.1, i * 0.09)); }
    setTimeout(() => el.classList.add('out'), 2300); setTimeout(() => { el.remove(); R.achBusy = false; }, 2800);
  }

  // ---------- Verkaufen ----------
  const priceF = () => U('price') * U('midas') * (1 + PV('gold')) * (RL(1) ? 1.05 : 1) * (S.kamp.fl.ende === 'teilen' ? 1.1 : 1);
  function verdient(v) { S.money += v; S.earned += v; S.run += v; }   // jede Einnahme aus dem Bergbau läuft hier durch
  function bagValue() { let v = 0; for (const k in S.bag) v += (OREK[k] ? OREK[k].v : 0) * S.bag[k]; return Math.round(v * priceF()); }
  function sell(auto) {
    const v = bagValue(); if (!v) { if (!auto) { sDeny(); toast('Der Rucksack ist leer.', 'bag'); } return; }
    verdient(v); S.bag = {}; if (v > (S.st.sellMax || 0)) S.st.sellMax = v;
    au(); sCoins(); toast(`${auto ? 'Auto-Verkauf' : 'Verkauft'}: +${fmtN(v)} Münzen`, 'bag');
    ui.sellBtn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 260 });
    ui.money(); ui.bag(); save();
  }

  // ---------- Oberfläche (HUD) ----------
  const ui = {};
  const hexOf = (c) => '#' + c.map((q) => Math.round(q).toString(16).padStart(2, '0')).join('');
  const mineBlock = (m) => blockURL(hexOf(BL[m.surf].top || BL[m.surf].c), hexOf(BL[m.sub].c));
  const ic = (k) => svgEl(uiIcon(k));
  {
    // oben links: Geld + Mine
    const cashB = h('b', { text: '0' }), cash = h('div.eb-cash.eb-g', null, h('i.eb-coin'), cashB);
    const mDot = h('i.eb-dot'), mName = h('b'), mLeft = h('span'), mPct = h('span'), mBarI = h('i');
    const mc = h('div.eb-mc.eb-g', { title: 'Minen', style: { cursor: 'pointer' }, on: { click: () => openShop('mines') } }, h('div.eb-mch', null, mDot, mName), h('div.eb-mcs', null, mLeft, mPct), h('div.eb-bar', null, mBarI));
    // oben rechts
    const shopB = h('button.eb-shop', { on: { click: () => openShop('bombs') } }, ic('cart'), 'Shop');
    const storyB = h('button.eb-ib.eb-g.eb-custb', { title: 'Story', on: { click: () => (S.story.q.length ? storyOpen() : openShop('kamp')) } }, ic('box'));
    // Zielanzeige: oben die Story, darunter der nächste große Schritt (Mine oder Prestige)
    const zK = h('small'), zT = h('b'), zS = h('div.eb-zs', { role: 'button', on: { click: () => zielKlick() } }, ic('box'), h('div', null, zK, zT)), zNt = h('span'), zNv = h('span'), zNb = h('i'), zN = h('div.eb-zn', { role: 'button', on: { click: () => openShop(zN.dataset.t || 'mines') } }, h('div.eb-zl', null, zNt, zNv), h('div.eb-bar', null, zNb)), ziel = h('div.eb-ziel.eb-g', null, zS, zN);
    function zielKlick() { const q = kamp.info(); if (!q) return; if (q.art === 'reden') storyOpen(); else if (q.art === 'ziel' && S.kamp.ch !== 1 && S.kamp.ch !== 5) kamp.hin(); else if (q.art === 'reise') { switchMine(S.kamp.ch); } else openShop(q.art === 'mine' ? 'mines' : 'kamp'); }
    const puls = (el, k, ms) => { el.classList.remove(k); void el.offsetWidth; el.classList.add(k); clearTimeout(el['t' + k]); el['t' + k] = setTimeout(() => el.classList.remove(k), ms); };   // kurz hervorheben
    const badgesEl = h('div.eb-badges');
    // unten links: Rucksack + Verkaufen
    const bagCnt = h('span'), seg = h('div.eb-seg'), oresEl = h('div.eb-ores');
    const bag = h('div.eb-bag.eb-g', { title: 'Rucksack ansehen', on: { click: () => openShop('bag') } }, h('div.eb-bagh', null, ic('bag'), h('b', { text: 'Rucksack' }), bagCnt), seg, oresEl);
    const sellV = h('b');
    const sellBtn = h('button.eb-sell', { on: { click: () => sell(false) } }, h('span', { text: 'Verkaufen' }), h('i.eb-coin'), sellV);
    const autoB = h('button.eb-auto', { title: 'Auto-Verkauf ein/aus', on: { click: () => { S.autoOn = !S.autoOn; ui.auto(); toast(S.autoOn ? 'Auto-Verkauf an: volle Rucksäcke werden verkauft' : 'Auto-Verkauf aus: du verkaufst selbst', 'bot'); sTone(S.autoOn ? 760 : 420, 0.08, 'triangle', 0.08); save(); } } }, h('i.eb-tg'), h('span', { text: 'Auto' }));
    ui.auto = () => { autoB.style.display = S.up.auto ? '' : 'none'; autoB.classList.toggle('on', !!S.autoOn); };
    // unten Mitte: Bomben-Leiste
    const selName = h('b'), selInfo = h('small');
    const slots = h('div.eb-slots.eb-g');
    const drxT = h('small'), drxB = h('button.eb-drx', { title: 'Bohrrausch (F)', on: { click: (e) => { e.stopPropagation(); drillRushStart(); } } }, ic('bolt'), drxT);
    // Bohr-Anzeige: Live-Werte, solange ein Bohrer arbeitet
    const tlD = h('b'), tlO = h('b'), tlV = h('b'), tlT = h('small'), tele = h('div.eb-tele.eb-g', null, h('span.sp', null, ic('drill')), h('div', null, tlT, h('div.r', null, ic('depth'), tlD, ic('gem'), tlO, ic('hunt'), tlV)));
    ui.tele = (dt) => { const q = R.tele; if (!q) { if (tele.classList.contains('on')) tele.classList.remove('on'); return; } q.t -= dt; if (q.t <= 0) { R.tele = null; return; }
      const k = `${q.d}|${q.o}|${q.v}|${q.end}`; if (tele.dataset.k === k && tele.classList.contains('on')) return; tele.dataset.k = k; tele.classList.add('on'); tele.classList.toggle('end', !!q.end);
      tlT.textContent = q.end ? 'Bohrung fertig' : q.m ? 'Jagt Erzadern' : 'Bohrt Schacht'; tlD.textContent = q.d + ' m'; tlO.textContent = q.o; tlV.textContent = q.m ? `${q.v}/${q.m}` : '–'; };
    const hot = h('div.eb-hot', null, tele, h('div.eb-selname.eb-g', null, selName, selInfo), slots);
    let slotEls = {}, slotKey = '';
    const lvLab = h('b'), lvSub = h('small');
    const zoom = (f) => { CT.dist = Math.max(DMIN, Math.min(DMAX, CT.dist * f)); sTone(700, 0.04, 'triangle', 0.05); };
    const lvl = h('div.eb-lvl.eb-g', null,
      h('button.eb-lb', { title: 'Näher ran (+)', on: { click: () => zoom(0.78) } }, ic('plus')),
      h('button.eb-lb', { title: 'Weiter weg (−)', on: { click: () => zoom(1.28) } }, ic('minus')),
      h('i.eb-lsep'),
      h('button.eb-lb', { title: 'Ebene hoch (Pfeil hoch)', on: { click: () => setLevel(R.li - 1) } }, ic('up')),
      h('div.eb-ll', { title: 'Ebene' }, ic('layers'), lvLab, lvSub),
      h('button.eb-lb', { title: 'Ebene tiefer (Pfeil runter)', on: { click: () => setLevel(R.li + 1) } }, ic('down')));
    root.append(lvl);
    ui.level = () => { lvLab.textContent = R.li ? '−' + (R.surf - CUT) : '0'; lvSub.textContent = R.li ? 'Tiefe' : 'Oben'; lvl.classList.toggle('deep', R.li > 0); };
    const toastIc = h('span.ic'), toastTx = h('span'), toastEl = h('div.eb-toast.eb-g', null, toastIc, toastTx);
    const who = player ? h('div.eb-who.eb-g', { title: 'Dein Spielstand' }, h('i', { style: { background: player.color || '#4f7cff' }, text: (player.name || '?').trim().charAt(0).toUpperCase() }), player.name, h('em.eb-tit')) : h('div.eb-who.eb-g.nur', null, h('em.eb-tit'));
    ui.titel = () => { const e = who.querySelector('.eb-tit'); e.textContent = S.titel || ''; who.classList.toggle('leer', !S.titel); }; ui.titel();
    root.append(h('div.eb-tl', null, who, cash, mc, ziel), h('div.eb-tr', null, storyB, shopB, mobileMenu()), badgesEl, h('div.eb-bl', null, bag, h('div.eb-sellrow', null, sellBtn, autoB)), hot, toastEl);

    let bagN = -1, shown = -1, lastM = -1, segN = -1, segF = -1;
    const plus = (d) => { const el = h('span.eb-plus', { text: `+${fmtN(d)}` }); cash.querySelectorAll('.eb-plus').forEach((e) => e.remove()); cash.append(el); setTimeout(() => el.remove(), 1400); };
    function slotFor(bd) {
      const cd = h('div.eb-cd'), n = h('b.n');
      const el = h('button.eb-slot.sel', { title: bd.n, style: { '--c': bd.col }, on: { click: () => au() } }, svgEl(bombSvg(bd.k, isGold(bd.k))), cd, n);
      return { el, cd, n, ready: true };
    }
    const swapB = h('button.eb-slot.eb-swap', { title: 'Bombe wechseln (B)', 'aria-label': 'Bombe wechseln', on: { click: () => { au(); openShop('bombs'); } } }, ic('swap'), h('small', { text: 'Wechseln' }));
    const pips = h('div.eb-pips');
    Object.assign(ui, {
      sellBtn, toastEl,
      money: () => { if (S.money > lastM && lastM >= 0) plus(S.money - lastM); lastM = S.money; },
      tick: (dt) => {
        if (shown < 0) shown = S.money;
        if (shown !== S.money) { const d = S.money - shown; shown = Math.abs(d) < 1 ? S.money : shown + d * Math.min(1, dt * 9); cashB.textContent = fmtN(Math.round(shown)); }
        else if (cashB.textContent !== fmtN(S.money)) cashB.textContent = fmtN(S.money);
      },
      prog: () => {
        const p = Math.max(0, R.oreLeft / R.oreTotal);
        mBarI.style.width = (p * 100).toFixed(1) + '%'; mName.textContent = mine.n; mDot.style.backgroundImage = `url(${mineBlock(mine)})`;
        mLeft.textContent = `Mine ${S.mine + 1} von ${MINES.length} · Erze übrig`; mPct.textContent = R.oreLeft <= 50 ? (R.oreLeft ? `noch ${R.oreLeft}` : '100 % ✓') : Math.round(p * 100) + ' %';
      },
      bag: () => {
        const n = bagCount(), cap = bagCap(), segs = 16, f = Math.min(segs, Math.ceil(n / cap * segs - 1e-9));
        bagCnt.textContent = `${n} / ${cap}`; bag.classList.toggle('full', n >= cap);
        if (segN !== segs || segF !== f) { segN = segs; segF = f; seg.replaceChildren(...Array.from({ length: segs }, (_, i) => h('i' + (i < f ? '.on' : '')))); }
        oresEl.replaceChildren(...ORES.filter((o) => S.bag[o.k]).map((o) => h('span.eb-chip', { title: o.n }, sw(o.c), String(S.bag[o.k]))));
        if (n !== bagN) { if (n > bagN && bagN >= 0) puls(bag, 'puls2', 4000); bagN = n; }   // Erzsorten kurz zeigen, wenn etwas dazukommt
        const v = bagValue(); sellV.textContent = fmtN(v); sellBtn.disabled = !v;
      },
      hot: () => {
        const k = S.sel, bd = BOMBK[k], key = k + (isGold(k) ? 'g' : '') + (k === 'drill' ? headOf() : '');
        if (key !== slotKey) { slotKey = key; R.selT = R.time + 4; slotEls = {}; headOf(); const s2 = slotFor(bd); slotEls[k] = s2; slots.replaceChildren(...(k === 'drill' ? [s2.el, drxB, swapB] : [s2.el, swapB])); }
        if (k === 'drill') { const on = R.drillRush > 0, pc = on ? R.drillRush / DX('ddur') : S.drillE, st = on ? 'on' : S.drillE >= 1 ? 'full' : '';
          drxB.style.setProperty('--p', (pc * 100).toFixed(1) + '%'); if (drxB.dataset.st !== st) { drxB.dataset.st = st; drxB.className = 'eb-drx' + (st ? ' ' + st : ''); }
          const tx = on ? Math.ceil(R.drillRush) + ' s' : Math.floor(S.drillE * 100) + ' %'; if (drxT.textContent !== tx) drxT.textContent = tx; }
        const s2 = slotEls[k], mag = magOf(k), a = Math.floor(ammoOf(k)), rt = relOf(k);
        let p = 0, txt = '';
        if (a < 1) { p = (1 - R.relT / rt) * 100; txt = Math.ceil(rt - R.relT); }
        if (s2.n.textContent !== String(a)) s2.n.textContent = a;
        s2.cd.style.setProperty('--p', p.toFixed(1) + '%'); if (s2.cd.textContent !== String(txt)) s2.cd.textContent = txt;
        const rdy = p === 0; if (rdy && !s2.ready) { s2.el.classList.remove('ready'); void s2.el.offsetWidth; s2.el.classList.add('ready'); if (mag === 1) sTone(980, 0.08, 'sine', 0.06); } s2.ready = rdy;
        selName.textContent = bd.n; selName.style.color = bd.col;
        const info = `Ladungen ${a}/${mag}` + (a < mag ? ` · nächste ${Math.ceil(rt - R.relT)} s` : ' · bereit');
        if (selInfo.textContent !== info) selInfo.textContent = info;
        const zeig = a < 1 || R.time < (R.selT || 0); if (zeig !== selName.parentNode.classList.contains('on')) selName.parentNode.classList.toggle('on', zeig);   // Name und Ladung nur nach dem Wechsel und wenn nichts mehr geladen ist (die Zahl steht immer auf der Bombe)
      },
      story: () => {   // Story-Knopf und Zielanzeige
        storyB.classList.toggle('ring', S.story.q.length > 0); const q = kamp.info(); zS.style.display = q ? '' : 'none'; if (q) { if (zK.textContent !== q.kopf) zK.textContent = q.kopf; if (zT.textContent !== q.t) { if (zT.textContent) puls(ziel, 'puls', 1300); zT.textContent = q.t; } zS.title = q.kopf; zS.classList.toggle('neu', q.art === 'reden'); }
        const nx = MINES.findIndex((m, i) => !S.unl.includes(i)), pr = pReq(S.prest.lv), P2 = pReady() || nx < 0, a = P2 ? S.run : S.money, b = P2 ? pr : MINES[nx].cost, t = P2 ? (pReady() ? 'Prestige ist bereit!' : `Prestige ${S.prest.lv + 1}`) : `Mine: ${MINES[nx].n}`;
        zN.dataset.t = P2 ? 'pre' : 'mines'; zN.classList.toggle('voll', a >= b); if (zNt.textContent !== t) zNt.textContent = t; const v = a >= b ? '' : `${fmtN(a)} / ${fmtN(b)}`; if (zNv.textContent !== v) zNv.textContent = v; zNb.style.width = Math.min(100, a / b * 100).toFixed(1) + '%';
      },
      hotShake: () => { const el = slotEls[S.sel] && slotEls[S.sel].el; if (el) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 220 }); },
      shopDot: () => {
        const any = upBuyable() > 0 || BOMBS.some((b) => !S.bombs[b.k] && bOpen(b) && bCost(b) <= S.money) || pReady();
        shopB.classList.toggle('new', any);
      },
      badges: () => {
        const list = [];
        if (R.rush > 0) list.push(['rush', `Erzrausch ${Math.ceil(R.rush)} s`]);
        if (R.radar > 0) list.push(['radar', `Radar ${Math.ceil(R.radar)} s`]);
        const key = list.map((l) => l[1]).join('|'); if (badgesEl.dataset.k === key) return; badgesEl.dataset.k = key;
        badgesEl.replaceChildren(...list.map(([k, t]) => h('div.eb-badge.eb-g', { style: { '--c': '#ffc93d' } }, ic(k), t)));
      },
      toast: (t, k) => { toastTx.textContent = t; toastIc.replaceChildren(k === 'bomb' ? h('span', { style: { width: '28px', height: '28px', display: 'block' } }, svgEl(bombSvg(S.sel, isGold(S.sel)))) : ic(hasIcon(k) ? k : 'gem')); toastEl.classList.add('on'); },
    });
  }
  let toastT = 0;
  function toast(t, k) { ui.toast(t, k); toastT = 2.6; }

  let ov = null;
  function closeOv() { if (ov) { ov.remove(); ov = null; ui.hot(); } }
  function overlay(title, build, sub) {
    closeOv();
    const cb = h('b'), cash = h('div.eb-cash.eb-cashs', null, h('i.eb-coin'), cb);
    const body = h('div', { style: { display: 'contents' } });
    const pan = h('div.eb-panel', null,
      h('div.eb-ph', null, h('div.bi.s', { style: { '--c': '#ffc93d' } }, ic(title === 'Shop' ? 'cart' : 'help')), h('div.eb-pt', null, h('h3', { text: title }), h('small', { text: sub || '' })), cash, h('button.eb-x', { title: 'Schließen', on: { click: closeOv } }, ic('x'))),
      body);
    ov = h('div.eb-ov', { on: { pointerdown: (e) => { if (e.target === ov) closeOv(); } } }, pan);
    ov.setCash = () => { cb.textContent = fmtN(S.money); };
    root.append(ov); ov.setCash(); build(body);
  }
  function lvBar(l, m) { if (m > 16) return h('div.eb-lvbar', null, h('i.on', { style: { flex: l / m } }), h('i', { style: { flex: 1 - l / m + 0.0001 } })); return h('div.eb-lvbar', null, ...Array.from({ length: m }, (_, i) => h('i' + (i < l ? '.on' : '')))); }
  // Wie viel kann man sich je Reiter gerade leisten? (Zahl am Reiter)
  // Alle Upgrades für den Upgrade-Reiter: zuerst die der ausgerüsteten Bombe (eigener Fortschritt je Bombenart),
  // dann allgemeine und Zonen-Upgrades. Ein Eintrag: { id, n, d, ic, c, l, max, cost, cur, nxt, open, mine, buy }
  function upgradeItems() {
    const k = S.sel, bd = BOMBK[k], out = [];
    const tr = (id, o) => { const l = bLv(k, id), it = o(l); return Object.assign({ id, grp: 'b', l, open: true, buy: () => { if (bLv(k, id) >= Math.min(10, it.max)) return; S.bup[k] = S.bup[k] || {}; S.bup[k][id] = l + 1; if (id === 'mag') R.ammo[k] = Math.min(magOf(k), ammoOf(k) + 1); } }, it); };
    const rv = (l) => R0 * bd.r + (UPK.rad.val(l) - R0) * (bd.rg || 1);   // echter Kraterradius dieser Bombe
    const dm = (l) => UPK.dmg.fmt(bDmg(k, l) * kraftF() * (bd.dm || 1));
    // Die drei wichtigsten Upgrades zuerst – für jede Bombe: Sprengkraft, Explosionsradius (bzw. Reichweite), Cooldown
    out.push(tr('dmg', (l) => ({ n: 'Sprengkraft', d: bd.mech ? 'Mehr Kraft gegen hartes Gestein.' : UPK.dmg.d, ic: 'blast', c: '#ff5a3c', max: 10, cost: rab(bUpCost(k, 'dmg', l)), cur: dm(l), nxt: dm(l + 1) })));
    if (!bd.ups) out.push(tr('rad', (l) => ({ n: UPK.rad.n, d: UPK.rad.d, ic: 'ring', c: UPK.rad.c, max: 10, cost: rab(bUpCost(k, 'rad', l)), cur: UPK.rad.fmt(rv(l)), nxt: UPK.rad.fmt(rv(l + 1)) })));
    out.push(tr('rel', (l) => { const t = BTR.rel; return { n: t.n, d: t.d, ic: t.ic, c: t.c, max: 10, cost: rab(bUpCost(k, 'rel', l)), cur: t.fmt(t.val(l, bd)), nxt: t.fmt(t.val(l + 1, bd)) }; }));
    if (bd.ups) for (const u of bd.ups) out.push(tr(u.k, (l) => ({ n: u.n, d: u.d, ic: u.ic, c: bd.col, max: Math.min(10, u.max), cost: rab(bUpCost(k, 'x', l)), cur: u.fmt(u.val(l)), nxt: u.fmt(u.val(l + 1)), spc: true })));
    { const t = BTR.mag; out.push(tr('mag', (l) => ({ n: t.n, d: t.d, ic: t.ic, c: t.c, max: t.max(bd), cost: rab(bUpCost(k, 'mag', l)), cur: t.fmt(t.val(l, bd)), nxt: t.fmt(t.val(l + 1, bd)) }))); }
    const sp = bd.sp; if (sp) out.push(tr('sp', (l) => ({ n: sp.n, d: sp.d, ic: sp.ic, c: bd.col, max: sp.max, cost: rab(bUpCost(k, 'sp', l)), cur: sp.fmt(sp.val(l)), nxt: sp.fmt(sp.val(l + 1)), spc: true })));
    if (k === 'drill') for (const u of DRILLX) out.push(tr(u.k, (l) => ({ n: u.n, d: u.d, ic: u.ic, c: '#5ad1ff', max: u.max, cost: rab(bUpCost(k, 'dx', l)), cur: u.fmt(u.val(l)), nxt: u.fmt(u.val(l + 1)), spc: true })));
    const gen = (u, grp) => { const l = S.up[u.k] || 0; return { id: u.k, grp, n: u.n, d: u.d, ic: u.ic, c: u.c, l, max: u.max, cost: rab(upCost(u, l)), cur: u.fmt(u.val(l)), nxt: u.fmt(u.val(l + 1)), open: upOpen(u, S.unl), mine: u.mine, buy: () => { if ((S.up[u.k] || 0) >= u.max) return; S.up[u.k] = l + 1; if (u.k === 'auto') { S.autoOn = true; ui.auto(); } } }; };
    for (const u of UPS.filter((q) => !q.bomb && !q.mine)) out.push(gen(u, 'g'));
    for (const u of UPS.filter((q) => q.mine)) out.push(gen(u, 'z'));
    return out;
  }
  const upBuyable = (grp) => upgradeItems().filter((q) => (grp ? grp.includes(q.grp) : true) && q.open && q.l < q.max && q.cost <= S.money).length;
  const canBuy = {
    bombs: () => BOMBS.filter((b) => !S.bombs[b.k] && bOpen(b) && bCost(b) <= S.money).length,
    up: () => upBuyable('b'),
    work: () => upBuyable('gz'),
    pre: () => (pReady() ? 1 : 0) + PUPS.filter((u) => (S.prest.up[u.k] || 0) < u.max && u.cost(S.prest.up[u.k] || 0) <= S.prest.pts).length,
    kamp: () => S.story.q.length,
  };
  const TABS = [['bombs', 'Bomben', null, 'Du kannst immer nur eine Bombe ausrüsten. Jede Bombe behält ihre Upgrades, auch wenn du wechselst.'], ['up', 'Upgrades', 'blast', ''], ['work', 'Werkstatt', 'wrench', 'Verbesserungen für alle Bomben: Rucksack, Händler, Glück und die Zonen-Upgrades der Minen.'], ['bag', 'Rucksack', 'bag', 'Deine Erze und was sie gerade wert sind.'], ['mines', 'Minen', 'gem', 'Neue Inseln mit wertvolleren Erzen und härterem Gestein.'], ['kamp', 'Story', 'box', ''], ['pre', 'Prestige', 'crown', ''], ['ach', 'Meilensteine', 'trophy', 'Dauerhafte Ziele ohne Zeitlimit. Alles zählt von selbst mit und bleibt auch nach einem Prestige.'], ['stats', 'Statistik', 'chart', '']];
  function openShop(tab) {
    overlay('Shop', (body) => {
      const tabs = h('div.eb-tabs'), cap = h('div.eb-cap'), list = h('div.eb-list');
      const render = () => {
        ov.setCash();
        tabs.replaceChildren(...TABS.map(([k, n, i]) => {
          const c = canBuy[k] ? canBuy[k]() : 0;
          return h('button.eb-tab' + (k === tab ? '.on' : ''), { on: { click: () => { tab = k; render(); list.scrollTop = 0; } } }, i ? ic(i) : h('span.eb-tbi', null, svgEl(bombSvg('std'))), n, c ? h('b.eb-tc', { text: String(c) }) : null);
        }));
        let t = TABS.find((x) => x[0] === tab); if (!t) { t = TABS[0]; tab = t[0]; }   // unbekannter Reiter → erster
        cap.textContent = t[3]; cap.hidden = !t[3];
        list.replaceChildren(...build(tab, render)); { const on = tabs.querySelector('.on'); if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - 60; }
      };
      body.append(tabs, cap, list); render();
    }, `${player ? player.name + ' · ' : ''}${mine.n}`);
  }
  function build(tab, re) {
    const buyBtn = (cost, ok, fn, label, cls = 'gold') => h('button.eb-btn' + (ok ? '.' + cls : '.need'), { disabled: !ok, title: ok ? '' : `Es fehlen ${fmtN(cost - S.money)} Münzen`, on: { click: (e) => { if (S.money < cost || e.currentTarget.dataset.weg) { sDeny(); return; } e.currentTarget.dataset.weg = 1;   // ein Knopf kauft genau einmal
      S.money -= cost; S.st.spent = (S.st.spent || 0) + cost; fn(); au(); sBuy(); ui.money(); save(); re(); } } }, label ? h('span', { text: label }) : null, h('i.eb-coin.s'), h('span', { text: fmtN(cost) }));
    const head = (iconEl, col, title, sub, solid) => h('div.eb-ih', null, h('div.bi' + (solid ? '.s' : ''), { style: { '--c': col } }, iconEl), h('div', null, h('h4', { text: title }), sub ? h('small', { text: sub }) : null));
    const card = (col, kids, cls = '') => h('div.eb-item' + cls, { style: { '--c': col } }, ...kids);
    const mastBar = (k) => { const m = Math.min(MAST, Math.floor(S.mast[k] || 0)); return [h('div.eb-want', null, h('span.eb-sw2', null, svgEl(bombSvg(k, true))), h('b', { text: `${fmtN(m)} / ${fmtN(MAST)}` }), h('span', { text: 'Meisterschaft' })), h('div.eb-bar.gold', null, h('i', { style: { width: (m / MAST * 100).toFixed(1) + '%' } }))]; };
    if (tab === 'bombs') return [...BOMBS].sort((a, c) => a.mine - c.mine || a.unlock - c.unlock).map((bd) => {
      const own = !!S.bombs[bd.k], cur = S.sel === bd.k, pr = bCost(bd);
      const [rr, dd, sy] = bd.mech ? [0, 0, 1] : bombParams(bd.k), rt = relOf(bd.k), mg = magOf(bd.k);
      const sub = own ? (cur ? 'Ausgerüstet' : 'Im Besitz') + (bd.mech ? ` · ${bd.ups.reduce((a, u) => a + bLv(bd.k, u.k), 0)} Upgrade-Stufen` : (bLv(bd.k, 'dmg') || bLv(bd.k, 'rad') ? ` · Sprengkraft Stufe ${bLv(bd.k, 'dmg')} · Radius Stufe ${bLv(bd.k, 'rad')}` : ' · noch nicht verbessert')) : bd.rolle;
      const stats = bd.mech ? h('div.eb-stats', null, ...bd.ups.slice(0, 2).map((u) => h('div', null, h('small', { text: u.s }), u.fmt(u.val(bLv(bd.k, u.k))))), h('div', null, h('small', { text: 'Nachladen' }), rt.toFixed(1).replace('.', ',') + ' s'))
      : h('div.eb-stats', null,
        h('div', null, h('small', { text: 'Schaden' }), fmtN(dd * 10)),
        h('div', null, h('small', { text: 'Krater' }), (bd.k === 'scatter' ? `${SP('scatter')}× ` + (UB('scatter', 'rad') * 0.8).toFixed(1) : rr.toFixed(1)).replace('.', ',') + (sy < 1 ? ' flach' : '')),
        h('div', null, h('small', { text: 'Nachladen' }), rt.toFixed(1).replace('.', ',') + ' s' + (mg > 1 ? ` · ${mg}×` : '')));
      let act;
      if (!own && !bOpen(bd)) act = h('button.eb-btn', { disabled: true, style: { whiteSpace: 'normal', height: 'auto', lineHeight: '1.3' } }, ic('lock'), h('span', { text: `Ab ${MINES[bd.mine].n} ·` }), h('i.eb-coin.s'), h('span', { text: fmtN(pr) }));
      else if (!own) act = buyBtn(pr, S.money >= pr, () => { S.bombs[bd.k] = 1; S.bup[bd.k] = Object.assign({ dmg: 0, rad: 0, rel: 0, mag: 0, sp: 0 }, S.bup[bd.k]); R.ammo[bd.k] = magOf(bd.k); equip(bd.k); toast(`${bd.n} gekauft und ausgerüstet!`, 'bomb'); }, 'Kaufen');
      else {
        const selB = cur ? h('button.eb-btn.line', { disabled: true }, ic('ok'), h('span', { text: 'Ausgerüstet' })) : h('button.eb-btn.green', { text: 'Ausrüsten', on: { click: () => { equip(bd.k); re(); } } });
        const upB = h('button.eb-btn.line', { on: { click: () => { equip(bd.k); openShop('up'); } } }, ic('up'), h('span', { text: 'Upgrades' }));
        act = h('div.eb-row', null, selB, upB);
      }
      const skin = S.skins[bd.k]
        ? h('button.eb-btn.eb-skinb' + (S.skinOn[bd.k] ? '.on' : ''), { on: { click: () => { S.skinOn[bd.k] = !S.skinOn[bd.k]; ui.hot(); save(); re(); } } }, h('span.eb-sw2', null, svgEl(bombSvg(bd.k, true))), h('span', { text: (bd.k === 'bh' ? 'White Hole' : 'Goldener Skin') + (S.skinOn[bd.k] ? ': an' : ': aus') }))
        : own ? h('div', null, ...mastBar(bd.k), h('small.eb-skinh', { text: `${bd.k === 'bh' ? 'Goldener Skin „White Hole“ (das Gegenteil: stößt alles weg)' : 'Goldener Skin'}: sammle ${fmtN(MAST)} Erze mit dieser Bombe. ` })) : null;
      return card(bd.col, [head(svgEl(bombSvg(bd.k, isGold(bd.k))), bd.col, bd.n, sub), h('p', { text: bd.d }), stats, act, skin], (cur ? '.cur' : '') + (own ? '' : '.neu'));
    });
    const upCard = (q) => {
      const maxd = q.l >= q.max;
      return card(q.c, [head(ic(q.ic), q.c, q.n, q.open ? `Stufe ${q.l} von ${q.max}` + (q.spc ? ' · Spezial' : '') : `Ab Mine „${MINES[q.mine].n}“`, true), h('p', { text: q.d }),
        h('div.eb-delta', null, h('b', { text: q.cur }), maxd ? null : h('i', { text: '→' }), maxd ? null : h('b.nx', { text: q.nxt })), lvBar(q.l, q.max),
        !q.open ? h('button.eb-btn', { disabled: true }, ic('lock'), h('span', { text: MINES[q.mine].n }))
          : maxd ? h('button.eb-btn', { disabled: true, text: 'Maximal' }) : buyBtn(q.cost, S.money >= q.cost, () => { q.buy(); S.st.upg = (S.st.upg || 0) + 1; ui.bag(); ui.hot(); }, 'Verbessern')], (q.open ? '' : '.dim') + (q.spc ? '.eb-spc' : ''));
    };
    const headBox = () => {   // Bohrkopf-Stufe mit Fortschritt zur nächsten
      const l = drillLv(), t = headOf(), nx = HEADS[t + 1], a = HEADS[t].at;
      return h('div.eb-head', null, h('div.eb-heads', null, ...HEADS.map((q, i) => h('span' + (i <= t ? '.on' : ''), { title: q.n }, svgEl(bombIcon('drill', BOMBK.drill.col, false, q.c, 'h' + i))))),
        h('div.eb-lv', null, h('b', { text: HEADS[t].n }), h('span', { text: nx ? `${nx.n} in ${nx.at - l} Stufen` : 'Höchste Stufe' })), h('div.eb-bar', null, h('i', { style: { width: (nx ? (l - a) / (nx.at - a) * 100 : 100).toFixed(1) + '%' } })), h('small.eb-skinh', { text: 'Jeder bessere Kopf: +8 % Tempo. Ab dem Rubinkopf: +1 Erzader.' }));
    };
    if (tab === 'up') {   // nur die ausgerüstete Bombe
      const bd = BOMBK[S.sel], items = upgradeItems().filter((q) => q.grp === 'b');
      const hd = card(bd.col, [head(svgEl(bombSvg(bd.k, isGold(bd.k))), bd.col, bd.n, 'Ausgerüstet – diese Upgrades gelten nur für sie'),
        h('button.eb-btn.line', { on: { click: () => { tab = 'bombs'; openShop('bombs'); } } }, ic('swap'), h('span', { text: 'Andere Bombe ausrüsten' })), bd.k === 'drill' ? headBox() : null], '.cur.eb-uphd');
      return [hd, ...items.map(upCard)];
    }
    if (tab === 'work') {
      const items = upgradeItems();
      return [h('div.eb-sec', { text: 'Für alle Bomben' }), ...items.filter((q) => q.grp === 'g').map(upCard), h('div.eb-sec', { text: 'Zonen-Upgrades' }), ...items.filter((q) => q.grp === 'z').map(upCard)];
    }
    if (tab === 'bag') {
      const v = bagValue();
      const items = [card('#4f8cff', [head(ic('bag'), '#4f8cff', `${bagCount()} / ${bagCap()} Erze`, 'Rucksack', true), h('div.eb-big', null, h('i.eb-coin'), h('b', { text: fmtN(v) }), h('small', { text: 'Wert beim Händler' })),
        h('button.eb-btn.green', { disabled: !v, on: { click: () => { sell(false); re(); } } }, h('span', { text: v ? 'Alles verkaufen' : 'Rucksack ist leer' }))])];
      if (S.story.box) items.push(card('#8a1020', [head(ic('box'), '#8a1020', 'Die Box', 'Story-Gegenstand · verschlossen', true),
        h('p', { text: 'Ein Mann im schwarzen Anzug hat sie bei dir abgegeben. Sie ist fest verschlossen und lässt sich nicht öffnen. Was wohl drin ist?' })], '.eb-boxc'));
      for (const o of ORES.filter((q) => S.bag[q.k])) items.push(card(o.c, [head(sw(o.c), o.c, o.n, `${S.bag[o.k]} Stück · je ${fmtN(o.v * priceF())}`, true), h('div.eb-delta', null, h('span', { text: 'Wert' }), h('b.nx', { text: fmtN(o.v * S.bag[o.k] * priceF()) }))]));
      items.push(card('#ffc93d', [head(ic('tag'), '#ffc93d', 'Erz-Preise', mine.n, true), ...mine.ores.map(([k]) => h('div.eb-lv', null, h('span', { style: { display: 'flex', gap: '7px', alignItems: 'center' } }, sw(OREK[k].c), OREK[k].n), h('b', { text: fmtN(OREK[k].v * priceF()) })))]));
      return items;
    }
    if (tab === 'kamp') {
      const q = kamp.info(), n = S.kamp.ch, out = [];
      if (q) {
        const k = KAPITEL[n], m = MINES[n], akt = { reden: ['Gespräch öffnen', () => storyOpen()], reise: ['Hinreisen', () => { switchMine(n); closeOv(); }], mine: ['Minen ansehen', () => openShop('mines')], ziel: n === 1 || n === 5 ? ['Weitersuchen', () => closeOv()] : ['Ziel zeigen', () => kamp.hin()] }[q.art];
        out.push(h('div.eb-kheld', { style: { '--a': m.sky[0], '--b': m.sky[1] } }, h('div.eb-kic', null, ic(k.ic)), h('div', null, h('small', { text: `Kapitel ${n + 1} von ${KAPITEL.length} · ${m.n}` }), h('h3', { text: k.n }), h('p', { text: k.d }), h('div.eb-kz', null, ic('target'), h('b', { text: q.t })), n === 6 && S.kamp.ph === 'mission' ? h('p.eb-kspr', { text: '„Erst wächst das Gras. Dann kommt das Feuer. Dann kommt das Eis. Und Gold gibt es immer zum Schluss.“' }) : null, akt ? h('button.eb-btn.gold', { text: akt[0], on: { click: akt[1] } }) : null)));
      } else out.push(h('div.eb-kheld', { style: { '--a': '#2b6fb0', '--b': '#ffd98a' } }, h('div.eb-kic', null, ic('trophy')), h('div', null, h('small', { text: 'Operation Steuersturz' }), h('h3', { text: 'Die Stadt ist frei' }), h('p', { text: S.kamp.fl.ende === 'teilen' ? 'Du hast das Gold verteilt. Die Stadt zahlt dir dafür für immer 10 % mehr für dein Erz.' : 'Du hast das Gold behalten. Fünf Prestigepunkte waren der Finderlohn.' }))));
      out.push(h('div.eb-kweg', null, ...KAPITEL.map((k, i) => { const fertig = S.kamp.rel > i, jetzt = i === n; return h('div.eb-kap1' + (fertig ? '.ok' : jetzt ? '.cur' : ''), null, h('span.nr', null, fertig ? ic('ok') : String(i + 1)), h('div', null, h('b', { text: fertig || jetzt ? k.n : 'Noch unbekannt' }), h('small', { text: MINES[i].n }), fertig ? h('span.rel', null, h('b', { text: k.rel[0] + ': ' }), i === 7 ? (S.kamp.fl.ende === 'teilen' ? 'Erz bringt 10 % mehr.' : '5 Prestigepunkte erhalten.') : k.rel[1]) : null)); })));
      return out;
    }
    if (tab === 'pre') {
      const P = S.prest, rq = pReq(P.lv), ok = pReady(), g = pGain(P.lv, ok ? S.run : rq), pc = Math.min(100, S.run / rq * 100), out = [];
      out.push(h('div.eb-phero' + (ok ? '.an' : ''), null,
        h('div.eb-pring', { style: { '--p': pc.toFixed(1) + '%' } }, h('div', null, h('small', { text: 'Prestige' }), h('b', { text: String(P.lv) }))),
        h('div.eb-pinfo', null, h('h3', { text: ok ? 'Du bist bereit für einen Neuanfang' : `Auf dem Weg zu Prestige ${P.lv + 1}` }),
          h('p', { text: `Verdiene ${fmtN(rq)} Münzen in diesem Durchgang.` }), h('div.eb-bar', null, h('i', { style: { width: pc.toFixed(1) + '%' } })), h('small', { text: `${fmtN(S.run)} / ${fmtN(rq)}` }),
          h('div.eb-pzahl', null, h('div', null, h('small', { text: 'Du hast' }), h('b', null, ic('crown'), String(P.pts))), h('div', null, h('small', { text: ok ? 'Du bekommst' : 'Mindestens' }), h('b.neu', null, '+' + g))),
          h('small', { text: 'Je mehr du über das Ziel hinaus verdienst, desto mehr Punkte gibt es.' }),
          h('button.eb-btn.gold', { disabled: !ok, text: ok ? `Prestige ${P.lv + 1} starten …` : 'Noch nicht bereit', on: { click: () => prestigeFrage() } }))));
      out.push(h('div.eb-pvor', null, h('div', null, h('h4', { text: 'Beginnt neu' }), h('ul', null, ...WEG.map((t) => h('li', { text: t })))), h('div.gut', null, h('h4', { text: 'Bleibt für immer' }), h('ul', null, ...BLEIBT.map((t) => h('li', { text: t }))))));
      const pBtn = (c, fn) => h('button.eb-btn' + (P.pts >= c ? '.gold' : '.need'), { disabled: P.pts < c, on: { click: (e) => { if (P.pts < c || e.currentTarget.disabled) return; e.currentTarget.disabled = true; P.pts -= c; fn(); sBuy(); ui.bag(); ui.hot(); save(); re(); } } }, ic('crown'), h('span', { text: String(c) }));
      out.push(h('div.eb-sec', { text: 'Dauerhafte Upgrades' }));
      for (const u of PUPS) { const l = P.up[u.k] || 0, mx = l >= u.max; out.push(card(u.c, [head(ic(u.ic), u.c, u.n, `Stufe ${l} von ${u.max}`, true), h('p', { text: u.d }), h('div.eb-delta', null, h('b', { text: u.fmt(u.val(l)) }), mx ? null : h('i', { text: '→' }), mx ? null : h('b.nx', { text: u.fmt(u.val(l + 1)) })), lvBar(l, u.max), mx ? h('button.eb-btn', { disabled: true, text: 'Maximal' }) : pBtn(u.cost(l), () => { P.up[u.k] = l + 1; if (u.k === 'lager') R.ammo[S.sel] = magOf(S.sel); })])); }
      out.push(h('div.eb-sec', { text: 'Bomben-Looks · nur Aussehen' }));
      for (const [k, L] of Object.entries(LOOKS_P)) { const hat = P.looks[k], an = P.look === k, hx = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
        out.push(card(hx(L.c[1]), [h('div.eb-lprobe', null, ...L.c.slice(0, 3).map((c) => h('i', { style: { background: hx(c) } }))), head(ic('blast'), hx(L.c[1]), L.n, hat ? 'Freigeschaltet' : L.ms ? `Meilenstein „${L.ms}“` : 'Eigene Farben, Flugspur und Funken', true), h('p', { text: L.d }),
          hat ? h('button.eb-btn' + (an ? '.green' : '.line'), { text: an ? 'Angelegt' : 'Anlegen', on: { click: () => { P.look = an ? '' : k; save(); re(); } } }) : L.ms ? h('button.eb-btn', { disabled: true }, ic('lock')) : pBtn(L.cost, () => { P.looks[k] = 1; P.look = k; })])); }
      return out;
    }
    if (tab === 'mines') {
      const out = MINES.map((m, i) => {
        const own = S.unl.includes(i), cur = S.mine === i, kp = KAPITEL[i];
        return h('div.eb-item.eb-mine' + (cur ? '.cur' : '') + (!own ? '.lockd' : ''), { style: { '--c': m.sky[1] } },
          h('div.eb-ban', { style: { backgroundImage: `url(${mineURL(i, m.sky, hexOf(BL[m.surf].top || BL[m.surf].c), hexOf(BL[m.sub].c), hexOf(BL[m.stone].c), m.ores.map(([q]) => OREK[q].c))})` } }, h('span', { text: `Mine ${i + 1}` }), h('b', { text: m.n }), !own ? h('i.lk', null, ic('lock')) : S.mines[i] && S.mines[i].done ? h('i.eb-100', { text: '100 %' }) : null),
          h('p', { text: m.d }),
          h('div.eb-ores', null, ...m.ores.map(([k]) => h('span.eb-chip', null, sw(OREK[k].c), OREK[k].n))),
          h('div.eb-lv', null, h('span', { text: `Gestein ×${String(m.hp).replace('.', ',')}` }), S.kamp.ch <= i ? h('span', { text: `Story: ${kp.n}` }) : null),
          cur ? h('button.eb-btn.line', { disabled: true }, ic('ok'), h('span', { text: 'Du bist hier' }))
            : own ? h('button.eb-btn.green', { text: 'Hinreisen', on: { click: () => { switchMine(i); closeOv(); } } })
              : buyBtn(m.cost, S.money >= m.cost, () => { S.unl.push(i); setTimeout(() => { switchMine(i); closeOv(); }, 0); }, 'Freischalten'));
      });
      const rc = resetCost();
      out.push(card('#9fb0c4', [head(ic('reload'), '#9fb0c4', 'Mine neu befüllen', mine.n, true), h('p', { text: 'Neue Insel mit frischen Erzen. Der Preis hängt davon ab, wie viel du hier schon abgebaut hast. Rucksack und Bomben bleiben.' }),
        h('div.eb-big', null, h('i.eb-coin'), h('b', { text: rc ? fmtN(rc) : 'Gratis' }), h('small', { text: rc ? 'Kosten' : 'einmalig' })),
        h('button.eb-btn', { disabled: S.money < rc, text: S.money < rc ? `Es fehlen ${fmtN(rc - S.money)}` : 'Neu befüllen …', on: { click: () => confirmReset(re) } })]));
      return out;
    }
    if (tab === 'ach') {
      const lohn = (w) => [w.m ? `${fmtN(w.m)} Münzen` : '', w.p ? `${w.p} ${w.p === 1 ? 'Prestigepunkt' : 'Prestigepunkte'}` : '', w.look ? `Look „${LOOKS_P[w.look].n}“` : '', w.t ? `Titel „${w.t}“` : ''].filter(Boolean).join(' · ');
      const out = [], titel = ZIELE.filter((z) => z[5].t && S.ziel[z[1]]).map((z) => z[5].t);
      if (S.test) out.push(h('div.eb-sec', { text: 'Testmodus: Meilensteine geben gerade keine Belohnung' }));
      if (titel.length) out.push(h('div.eb-mtit', null, h('b', { text: 'Dein Titel' }), h('div', null, ...['', ...titel].map((t) => h('button' + (S.titel === t ? '.on' : ''), { text: t || 'Keiner', on: { click: () => { S.titel = t; ui.titel(); save(); re(); } } })))));
      for (const [g, n, i, c] of MGRP) {
        const L = ZIELE.filter((z) => z[0] === g); out.push(h('div.eb-sec', { text: `${n} · ${L.filter((z) => S.ziel[z[1]]).length} / ${L.length}` }));
        for (const z of L) { const done = !!S.ziel[z[1]], [a, b] = zielStand(z), w = Math.min(1, a / b); out.push(h('div.eb-mil' + (done ? '.ok' : ''), { style: { '--c': c } }, h('div.eb-mili', null, ic(done ? 'ok' : i)), h('div.eb-milb', null, h('b', { text: z[2] }), h('p', { text: z[3] }), h('div.eb-bar', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.floor(done ? 100 : w * 100) }, h('i', { style: { width: (done ? 100 : w * 100).toFixed(1) + '%' } })), h('div.eb-milz', null, h('span', { text: done ? 'Geschafft' : `${Math.min(a, b) >= 1e7 ? fmtN(Math.min(a, b)) : Math.floor(Math.min(a, b)).toLocaleString('de-DE')} / ${b.toLocaleString('de-DE')}` }), h('span', { text: lohn(z[5]) }))))); }
      }
      out.push(h('div.eb-sec', { text: `Goldene Skins · ${Object.keys(S.skins).length} / ${BOMBS.length}` }), h('div.eb-skins', null, ...BOMBS.map((b) => h('div.eb-skin' + (S.skins[b.k] ? '.got' : ''), { title: b.n }, svgEl(bombSvg(b.k, !!S.skins[b.k])), S.skins[b.k] ? null : h('i', null, ic('lock'))))));
      return out;
    }
    const st = S.st;
    return [['crown', '#ff8fc0', 'Prestige-Level', String(S.prest.lv)], ['trophy', '#ffd23a', 'Meilensteine', `${ZIELE.filter((z) => S.ziel[z[1]]).length} / ${ZIELE.length}`], ['gem', '#86f3ff', 'Minen zu 100 %', fmtN(st.mDone || 0)], ['coin', '#ffc93d', 'Insgesamt verdient', fmtN(S.earned)], ['blast', '#ff5a3c', 'Bomben geworfen', fmtN(st.bombs)], ['stack', '#9fb0c4', 'Blöcke gesprengt', fmtN(st.blocks)], ['gem', '#2ee68a', 'Erze gesammelt', fmtN(st.ores)], ['chain', '#a66bff', 'Bomben im Arsenal', `${BOMBS.filter((b) => S.bombs[b.k]).length} / ${BOMBS.length}`], ['pick', '#4fb3ff', 'Minen freigeschaltet', `${S.unl.length} / ${MINES.length}`]]
      .map(([i, c, a, b]) => card(c, [head(ic(i), c, b, a, true)], '.eb-stat'))
      .concat([card('#ff4d5e', [head(ic('reload'), '#ff4d5e', 'Spielstand zurücksetzen', 'Neu anfangen', true), h('p', { text: 'Löscht wirklich alles in diesem Profil: auch Prestige, Story, Meilensteine und Skins. Dein Rekord bleibt.' }),
        h('button.eb-btn.danger', { text: 'Zurücksetzen …', on: { click: confirmWipe } })], '.eb-wipe')]);
  }
  function prestigeFrage() {
    const lv = S.prest.lv + 1, g = pGain(S.prest.lv, S.run), box2 = h('div.eb-conf', null, h('div.eb-panel.eb-confp.eb-pfrage', null,
      h('div.eb-kic', null, ic('crown')), h('h3', { text: `Prestige ${lv} starten?` }), h('p', { text: `Du bekommst ${g} Prestigepunkte und fängst in „${MINES[0].n}“ neu an.` }),
      h('div.eb-pvor', null, h('div', null, h('h4', { text: 'Beginnt neu' }), h('ul', null, ...WEG.map((t) => h('li', { text: t })))), h('div.gut', null, h('h4', { text: 'Bleibt für immer' }), h('ul', null, ...BLEIBT.map((t) => h('li', { text: t }))))),
      h('div.eb-row', null, h('button.eb-btn.line', { text: 'Noch nicht', on: { click: () => box2.remove() } }), h('button.eb-btn.gold', { text: 'Neu anfangen', on: { click: (e) => { if (e.currentTarget.disabled) return; e.currentTarget.disabled = true; box2.remove(); prestigeStart(lv, g); } } }))));
    root.append(box2);
  }
  function prestigeStart(lv, g) {   // großer Moment: weiß aufblenden, neue Welt darunter bauen, Zahl zeigen
    closeOv(); const el = h('div.eb-prit', null, h('div.eb-kic', null, ic('crown')), h('small', { text: 'Prestige' }), h('b', { text: String(lv) }), h('p', { text: `+${g} Prestigepunkte` })); root.append(el);
    [262, 330, 392, 523, 659, 784].forEach((f, i) => sTone(f, 0.7, 'triangle', 0.09, i * 0.14)); sTone(65, 2, 'sine', 0.18, 0, 130); setTimeout(() => el.classList.add('on'), 30);
    setTimeout(() => { if (alive) prestigeDo(); }, 950); setTimeout(() => el.classList.add('out'), 3300); setTimeout(() => { el.remove(); if (alive) openShop('pre'); }, 4100);
  }
  function confirmReset(re) {
    const rc = resetCost();
    const box2 = h('div.eb-conf', null, h('div.eb-panel.eb-confp', null,
      h('h3', { text: `„${mine.n}“ neu befüllen?` }),
      h('p', { text: 'Alles, was du hier abgebaut hast, kommt zurück – die Insel startet komplett neu.' }),
      h('div.eb-big', null, h('i.eb-coin'), h('b', { text: rc ? fmtN(rc) : 'Gratis' }), h('small', { text: rc ? 'werden abgebucht' : 'einmalig kostenlos' })),
      h('div.eb-row', null, h('button.eb-btn.line', { text: 'Abbrechen', on: { click: () => box2.remove() } }),
        h('button.eb-btn.gold', { text: 'Ja, neu befüllen', on: { click: (e) => {
          const b = e.currentTarget; if (b.disabled) return; b.disabled = true;   // Schutz gegen Doppel-Abbuchung
          const cost = resetCost(); if (S.money < cost) { sDeny(); box2.remove(); return; }
          S.money -= cost; S.st.spent = (S.st.spent || 0) + cost; if (S.mine === 0) S.freeReset = true; ui.money();
          box2.remove(); refill(); closeOv();
        } } }))));
    root.append(box2);
  }
  // Kompletter Neustart des Profils (ab 2.90) – mit Bestätigung, Rekord gErzBest bleibt
  function confirmWipe() {
    const box2 = h('div.eb-conf', null, h('div.eb-panel.eb-confp', null,
      h('h3', { text: 'Wirklich alles zurücksetzen?' }),
      h('p', { text: 'Münzen, Bomben, Upgrades, freigeschaltete Minen, Erfolge und goldene Skins werden gelöscht. Das kann man nicht rückgängig machen.' }),
      h('div.eb-row', null, h('button.eb-btn.line', { text: 'Abbrechen', on: { click: () => box2.remove() } }),
        h('button.eb-btn.danger', { text: 'Ja, alles löschen', on: { click: (e) => { if (e.currentTarget.disabled) return; e.currentTarget.disabled = true; box2.remove(); wipe(); } } }))));
    root.append(box2);
  }
  function wipe() {
    const mute = S.mute, updSeen = S.updSeen;
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, DEF(), { mute, updSeen, help: true, skins: {}, skinOn: {}, autoOn: true, pwcd: {}, mines: {}, story: { q: [], box: false }, sturz: STURZ0(), kamp: KAMP0(), winter: { m: S.winter ? S.winter.m : 0, silv: S.winter ? S.winter.silv : 0 }, prest: PREST0(), ziel: {}, titel: '', mast: {}, uv: 4, drillE: 0, bau: { st: 0, k: 0, t: 0 }, bup: { std: { dmg: 0, rad: 0, rel: 0, mag: 0, sp: 0 } } });
    S.st.ok = {}; S.st.used = {}; S.st.upg = 0;
    mechClear(false); kamp.raus();
    Object.assign(R, { bombs: [], parts: [], burns: [], xq: [], sched: [], radar: 0, rush: 0, goldNext: null, armed: null, ammo: {}, relT: 0, drillRush: 0 });
    lookEnd(); life.clear(); CITY.walk = []; VIS.cur = null; VIS.q = [];   // 5.1: auch Besucher und Zuschauen gehören zum alten Stand
    closeOv(); loadMine(true); save();
    ui.money(); ui.bag(); ui.hot(); ui.prog(); ui.shopDot(); ui.story(); ui.auto();
    toast('Spielstand zurückgesetzt – viel Spaß beim Neustart!', 'reload');
  }
  function switchMine(i) { mechClear(); R.lookC = null; lookEnd(); saveMineState(); save(); S.mine = i; R.bombs = []; R.parts = []; R.burns = []; R.xq = []; R.sched = []; R.radar = 0; loadMine(false); toast(`Willkommen in ${mine.n}!`, 'gem'); ui.prog(); ui.bag(); ui.hot(); save(); }
  function refill() { mechClear(); S.mines[S.mine] = { seed: (Math.random() * 1e9) | 0, w: mine.size, holes: '' }; R.bombs = []; R.burns = []; R.xq = []; R.radar = 0; loadMine(true); toast('Frische Insel – neue Erze warten!', 'gem'); ui.prog(); save(); }
  function mobileMenu() {   // 6.19 überall: ein Menü-Knopf statt Kamera, U-Bahn, Neuigkeiten, Hilfe und Ton
    const b = h('button.eb-ib.eb-g.eb-menub', { title: 'Menü', on: { click: () => {
      const old = root.querySelector('.eb-mmenu'); if (old) { old.remove(); return; }
      const item = (icon, t, fn) => h('button.eb-mi', { on: { click: () => { m.remove(); fn(); } } }, ic(icon), h('span', { text: t }));
      const m = h('div.eb-mmenu.eb-g', null,
        R.ich ? item('cam', 'Zurück zur Mine', () => spieler.aus()) : item('ok', 'Selbst durch die Stadt laufen', () => spieler.start()), R.ich ? null : item('cam', 'Kamera zurücksetzen', () => camReset()), item('bahn', 'U-Bahn ansehen', () => { spieler.aus(); karte.auf('netz'); }),
        item(S.mute ? 'mute' : 'snd', S.mute ? 'Ton an' : 'Ton aus', () => { S.mute = !S.mute; if (master) master.gain.value = S.mute ? 0 : 0.55; save(); }),
        item('news', S.musikAus ? 'Musik in der Stadt an' : 'Musik in der Stadt aus', () => { S.musikAus = !S.musikAus; save(); toast(S.musikAus ? 'Musik in der Stadt ist aus.' : 'Musik in der Stadt ist an.', 'snd'); }),
        document.fullscreenEnabled ? item('plus', document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild', () => { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(() => {}); }) : null,
        item('news', 'Neuigkeiten: ' + UPDATES[0].title, () => showUpdate()),
        item('box', 'Story', () => openShop('kamp')), item('crown', 'Prestige', () => openShop('pre')), item('trophy', 'Meilensteine', () => openShop('ach')),
        item('gem', 'Joel-Modus', () => { spieler.aus(); joel(); }),
        item('help', 'Hilfe & Einstellungen', () => showHelp()));
      root.append(m);
    } } }, ic('menu'));
    return b;
  }
  // ---------- Update-Ankündigungen (wiederverwendbar: neuer Eintrag in UPDATES genügt) ----------
  function updCard(it, hero) {
    const bd = it.bomb ? BOMBK[it.bomb] : null, n = it.n || (bd && bd.n), d = it.d || (bd && bd.d);
    const where = bd && !it.n ? `Mine ${MINES[bd.mine].n} · ${fmtN(bd.unlock)} Münzen` : '';
    const icon = bd ? svgEl(bombSvg(bd.k)) : ic(it.ic || 'news');
    if (hero) return h('div.eb-uphero', null, it.bomb === 'bh' ? h('div.eb-upviz') : h('div.eb-upb', null, icon), h('div', null, h('span.eb-chipx', { text: it.tag || 'Neu' }), h('h3', { text: n }), h('p', { text: d }), where ? h('small.m', { text: where }) : null));
    return h('div.eb-upit', { style: { '--c': bd ? bd.col : '#9fb0c4' } }, icon, h('h4', { text: n }), h('p', { text: d }), where ? h('small', { text: where }) : null);
  }
  function showUpdate(u = UPDATES[0]) {
    root.querySelectorAll('.eb-updt').forEach((e) => e.remove());
    const box2 = h('div.eb-conf', { on: { pointerdown: (e) => { if (e.target === box2) box2.remove(); } } });
    const close = () => box2.remove();
    box2.append(h('div.eb-panel.eb-upd', null,
      h('div.eb-uph', null, h('small', { text: `NEU IN VERSION ${u.ver}` }), h('h2', { text: u.title }), h('p', { text: u.sub }), h('button.eb-ib.eb-g.eb-upx', { title: 'Schließen', on: { click: close } }, ic('x'))),
      u.hero ? updCard(u.hero, true) : null,
      h('div.eb-upgrid', null, ...u.items.map((it) => updCard(it)), ...(u.stages || []).map((q) => h('details.eb-stg', null, h('summary', null, ic(q.ic), h('b', { text: q.n }), h('span', { text: String(q.items.length) }), ic('down')), h('div', null, ...q.items.map((it) => updCard(it)))))),
      h('div.eb-upf', null, u.foot ? h('p', { text: u.foot }) : null, h('button.eb-btn.gold', { text: 'Weiterspielen', on: { click: close } }))));
    root.append(box2); sTone(520, 0.2, 'triangle', 0.08); sTone(780, 0.3, 'triangle', 0.08, 0.15);
  }
  const updDone = (u) => { S.updSeen = u.id; save(); };   // erst nach Öffnen oder Schließen gilt es als gesehen
  function updTeaser(u = UPDATES[0]) {   // kleines Schildchen am Rand: antippen öffnet das Update, nach 9 Sekunden geht es von selbst (danach unter „Neuigkeiten“)
    root.querySelectorAll('.eb-updt').forEach((e) => e.remove());
    const weg = () => { if (!el.isConnected || el.classList.contains('out')) return; updDone(u); el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    const el = h('div.eb-updt.eb-g', { role: 'button', on: { click: () => { el.remove(); updDone(u); showUpdate(u); } } },
      h('div.ic', null, ic('news')), h('b', { text: `Neu in ${u.ver}` }),
      h('button.eb-updx', { title: 'Schließen', 'aria-label': 'Schließen', on: { click: (e) => { e.stopPropagation(); weg(); } } }, ic('x')));
    root.append(el); setTimeout(weg, 9000);
  }
  function joel() { save(); closeOv(); if (fx.close) fx.close(); openJoel(); }   // Erzbomber ganz schließen, damit nicht zwei 3D-Spiele laufen
  function showHelp(first) {
    overlay('So geht Erzbomber', (body) => {
      const row = (icEl, ...t) => h('div.eb-hrow', null, h('span.ic', null, icEl), h('div', null, ...t));
      const bi = h('span', { style: { width: '28px', height: '28px', display: 'block' } }, svgEl(bombSvg('std')));
      body.append(h('div.eb-help', null,
        row(ic('gem'), 'Unter der Erde liegen ', h('b', { text: 'Erze' }), '. Sprenge sie frei – sie landen von allein in deinem Rucksack.'),
        row(bi, h('b', { text: 'Tippen' }), ' auf den Boden: Bombe fällt genau dort runter. Der Ring zeigt den Krater. ', h('b', { text: 'Ziehen' }), ' dreht, ', h('b', { text: 'zwei Finger' }), ' zoomen und verschieben.'),
        row(ic('lock'), 'Du hast immer ', h('b', { text: 'eine Bombe' }), ' ausgerüstet. Neue Bomben kaufst du im Shop, mit „Wechseln“ rüstest du eine andere aus. Jede Bombe hat eigene Upgrades und lädt ihre Ladungen von selbst nach.'),
        row(ic('bag'), h('b', { text: 'Verkaufen' }), ' bringt Münzen für Bomben, Upgrades und neue Minen.'),
        row(ic('box'), h('b', { text: 'Story' }), ': acht Kapitel, eins in jeder Mine. Die Anzeige oben links sagt dir immer, was als Nächstes kommt.'),
        row(ic('crown'), h('b', { text: 'Prestige' }), ': Hast du genug verdient, fängst du mit dauerhaften Vorteilen neu an. Story, Skins und Meilensteine bleiben.'),
        row(ic('layers'), h('b', { text: 'Ebenen' }), ' links: mit ▲/▼ schneidest du die Insel auf und siehst tiefere Schichten. Bomben fallen dann direkt auf diese Ebene. + und − zoomen.'),
        row(ic('find'), 'Tippe in der Stadt auf einen Laden, um durch die Scheibe zu schauen, oder auf einen Menschen, um ihm zu folgen. Zieh die Kamera ganz flach, um den Himmel zu sehen.'),
        row(ic('pick'), 'Tasten: B Bombe wechseln, F Bohrrausch, Pfeil hoch/runter Ebenen, + − Zoom, C Kamera, V verkaufen, S Shop.'),
        h('div.eb-hset', null, h('b', { text: 'Musik in der Stadt' }), h('div.eb-seg2', null, ...[[false, 'An'], [true, 'Aus']].map(([v, t]) => h('button' + (!!S.musikAus === v ? '.on' : ''), { text: t, on: { click: (e) => { S.musikAus = v; save(); for (const q of e.currentTarget.parentNode.children) q.classList.toggle('on', q === e.currentTarget); } } })))),
        h('div.eb-hset', null, h('b', { text: 'Grafik' }), h('div.eb-seg2', null, ...[['ruhig', 'Ruhig'], ['stadt', 'Stadt'], ['voll', 'Viele Details']].map(([v, t]) => h('button' + (GFX === v ? '.on' : ''), { text: t, on: { click: (e) => { setGfx(v); for (const q of e.currentTarget.parentNode.children) q.classList.toggle('on', q === e.currentTarget); } } }))), h('small', { text: 'Ruhig: nur die Insel, wie ganz am Anfang.' })),
        h('div.eb-hset', null, h('b', { text: 'Joel-Modus' }), h('div.eb-seg2', null, h('button', { text: 'Joel-Modus starten', on: { click: joel } })), h('small', { text: 'Joels eigenes Spiel „Blast Isle“ mit seiner Oberfläche und eigenem Spielstand.' })),
        h('div.eb-hset', null, h('b', { text: 'Tag und Nacht' }), h('div.eb-seg2', null, ...[[true, 'Wechselt'], [false, 'Immer Tag']].map(([v, t]) => h('button' + (TAG === v ? '.on' : ''), { text: t, on: { click: (e) => { TAG = v; store.set('gErzTag', v ? 'an' : 'aus'); for (const q of e.currentTarget.parentNode.children) q.classList.toggle('on', q === e.currentTarget); } } }))), h('small', { text: (FPS.v ? `Bildrate zuletzt: ${Math.round(FPS.v)} Bilder pro Sekunde` + (FPS.k < 1 ? ' · ' + `Auflösung ${Math.round(FPS.k * 100)} %` : '') : 'Bildrate wird noch gemessen.') })),
        h('div.eb-hset', null, h('b', { text: 'Sprechblasen in der Stadt' }), h('div.eb-seg2', null, ...[[true, 'An'], [false, 'Aus']].map(([v, t]) => h('button' + (TALK === v ? '.on' : ''), { text: t, on: { click: (e) => { TALK = v; store.set('gErzTalk', v ? 'an' : 'aus'); if (!v) life.clear(); for (const q of e.currentTarget.parentNode.children) q.classList.toggle('on', q === e.currentTarget); } } })))),
        h('div.eb-hset', null, h('b', { text: 'Worauf spielst du?' }), h('div.eb-seg2', null, ...[['handy', 'Handy'], ['ipad', 'iPad'], ['pc', 'PC']].map(([k, t]) => h('button' + ((GER || (MOBILE ? 'handy' : TAB ? 'ipad' : 'pc')) === k ? '.on' : ''), { text: t, on: { click: () => { setGeraet(k); store.set('gErzLeist', 1); store.set('gErzStufe', 0); save(); toast('Wird beim nächsten Start von Erzbomber übernommen.', 'help'); closeOv(); } } })))),
        h('button.eb-vers', { type: 'button', text: `Erzbomber ${UPDATES[0].ver}`, on: { click: () => dev.tap() } }),
        h('button.eb-btn.gold', { text: first ? "Los geht's!" : 'Weiter', style: { alignSelf: 'center', marginTop: '6px', padding: '0 34px', height: '50px', fontSize: '17px' }, on: { click: () => { S.help = true; save(); closeOv(); au(); } } })));
    });
  }

  // ---------- Cheat-Menü (js/erzdev.js) ----------
  const ECHT = SKEY + '_echt';
  function testmodus() { if (S.test) return; save(); store.set(ECHT, JSON.parse(JSON.stringify(S))); S.test = true; }   // echten Stand sichern, erst dann schummeln
  const alleUI = () => { for (const f of ['money', 'bag', 'hot', 'prog', 'shopDot', 'story', 'auto', 'titel']) ui[f](); };
  function ladeStand(q) { closeOv(); mechClear(false); kamp.raus(); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, JSON.parse(JSON.stringify(q))); Object.assign(R, { bombs: [], parts: [], burns: [], xq: [], sched: [], radar: 0, rush: 0, goldNext: null, armed: null, ammo: {}, relT: 0, drillRush: 0 }); lookEnd(); life.clear(); CITY.walk = []; VIS.cur = null; VIS.q = []; loadMine(false); alleUI(); }
  const mitte = () => { const x = Math.round(Math.max(2, Math.min(W - 3, CT.t[0]))), z = Math.round(Math.max(2, Math.min(D - 3, CT.t[2]))); return { x, z, y: topVis(x, z) }; };
  const cityNeu = () => { if (CITY.ok) cityBuild(); };
  const dev = createDev({ root, S, kapitel: KAPITEL.map((k) => k.n), bomben: BOMBS, ziele: ZIELE, testmodus: () => { if (!S.test) { testmodus(); setTimeout(() => dev.neu(), 0); } }, zu: () => closeOv(), nachher: () => { alleUI(); save(); },
    geld: (v) => { S.money = Math.max(0, Math.min(1e12, Math.round(v))); }, alleBomben: () => { for (const b of BOMBS) { S.bombs[b.k] = 1; S.bup[b.k] = Object.assign({ dmg: 0, rad: 0, rel: 0, mag: 0, sp: 0 }, S.bup[b.k]); } },
    alleUpgrades: () => { const k0 = S.sel; for (const b of BOMBS) if (S.bombs[b.k]) { S.sel = b.k; for (const q of upgradeItems()) if (q.grp === 'b') S.bup[b.k][q.id] = Math.min(10, q.max); } S.sel = k0; for (const u of UPS) if (!u.bomb) S.up[u.k] = u.max; headOf(); R.ammo = {}; }, alleMinen: () => { S.unl = MINES.map((_, i) => i); },
    punkte: (n) => { S.prest.pts += n; S.prest.all += n; }, level: (n) => { S.prest.lv = n; }, prestigeWeg: () => { S.prest = PREST0(); }, rausch: () => { S.drillE = 1; }, neueMine: () => refill(),
    story: (n) => { S.story.q = []; S.story.box = n > 0; if (VIS.cur) { CITY.walk = CITY.walk.filter((w) => !['x', 'joel', 'bau', 'fin'].includes(w.who)); VIS.cur = null; } VIS.q = []; S.kamp = Object.assign(KAMP0(), { ch: n, rel: n, t: 0 }); if (S.st.bombs < 8) S.st.bombs = 8; for (let i = 0; i <= n; i++) if (!S.unl.includes(i)) S.unl.push(i); S.sturz.dikt = n > 3 ? 2 : n > 1 ? 1 : 0; S.sturz.st = n > 3 ? 'widerstand' : n ? 'aktiv' : 'warten'; if (S.mine !== n) switchMine(n); else { kamp.raus(); cityNeu(); } }, missionFertig: () => kamp.schummeln(),
    zielFast: (id, ganz) => { S.probe = S.probe || {}; S.probe[id] = ganz ? 1 : 0.9; const z = ZIELE.find((q) => q[1] === id); toast(ganz ? `Probe: „${z[2]}“ wäre jetzt geschafft` : `Probe: „${z[2]}“ steht auf 90 %`, 'trophy'); openShop('ach'); },
    abwurf: (k) => { const q = mitte(); spawnBomb(k, q.x, q.z); }, alleTesten: () => { const q = mitte(); BOMBS.forEach((b, i) => { const a = i / 9 * 6.283; spawnBomb(b.k, Math.max(2, Math.min(W - 3, Math.round(q.x + Math.cos(a) * 14))), Math.max(2, Math.min(D - 3, Math.round(q.z + Math.sin(a) * 14))), 0.1 + i * 1.6); }); }, knall: () => { const q = mitte(); explode(q.x + 0.5, q.y, q.z + 0.5, 5, 60); },
    schnee: () => winter.schalteSchnee(), schneeMenge: (v) => winter.setze(v), weihnachten: () => winter.schalteWeihnacht(), silvester: (warten) => winter.silvester(warten), bahn: (k) => { closeOv(); karte.auf(k || 'netz'); }, demo: () => { closeOv(); if (demo.probe()) { const [x, z] = ringPos(12.5, demo.D.s0); lookEnd(); CT.t = [x, CITY.G, z]; CT.dist = 34; CT.vy = 0; toast('Demo: „' + demo.D.A.d + '“. Die Leute sammeln sich.', 'news'); } else toast('Gerade ist keine Demo möglich (Stadt aus oder schon eine da).', 'help'); }, musik: () => { au(); musik.probe(); toast('Weihnachtsmusik spielt 3 Minuten lang. Geh nah an Markt, Laden oder Café heran.', 'snd'); }, uhr: (h0) => { const p0 = ((h0 - 6) / 24 + 1) % 1, jetzt = clockP(S.st.play || 0); S.st.play = (S.st.play || 0) + ((p0 - jetzt + 1) % 1) * 600; },
    zurueck: () => { const q = store.get(ECHT, null); if (!q) { toast('Kein gesicherter Spielstand gefunden.', 'help'); return; } ladeStand(q); S.test = false; delete S.test; delete S.probe; store.set(ECHT, null); winter.zurueck(); save(); dev.neu(); dev.zeichen(); toast('Echter Spielstand geladen.', 'ok'); } });
  // ---------- Speichern ----------
  function save() {
    saveMineState();
    store.set(SKEY, S);
    if (!S.test && S.earned > store.get('gErzBest', 0)) store.set('gErzBest', Math.floor(S.earned));
  }

  // ---------- Eingabe ----------
  const ptr = new Map(); let gest = null, tapStart = null;
  const lp = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    if (R.ich) { const mm = root.querySelector('.eb-mmenu'); if (mm) mm.remove(); spieler.zeiger(e, 'down'); return; }
    const mm = root.querySelector('.eb-mmenu'); if (mm) mm.remove();
    au(); cv.setPointerCapture(e.pointerId);
    const p = lp(e); ptr.set(e.pointerId, p);
    if (ptr.size === 1) { tapStart = { p, t: performance.now(), moved: false, btn: e.button }; gest = null; }
    else { tapStart = null; const [a, b] = [...ptr.values()]; gest = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist: CT.dist }; }
    CT.vy = 0;
  });
  cv.addEventListener('pointermove', (e) => {
    if (R.ich) { spieler.zeiger(e, 'move'); return; }
    const p = lp(e);
    if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse') R.hover = pick(p[0], p[1]); return; }
    const old = ptr.get(e.pointerId); ptr.set(e.pointerId, p);
    if (ptr.size === 1 && tapStart) {
      if (!tapStart.moved && Math.hypot(p[0] - tapStart.p[0], p[1] - tapStart.p[1]) > (MOBILE ? 15 : 11)) tapStart.moved = true;
      if (tapStart.moved) {
        const dx = p[0] - old[0], dy = p[1] - old[1];
        if (tapStart.btn === 2 || e.shiftKey) pan(dx, dy);
        else if (R.look) { const y0 = CITY.rooms[R.look].yaw, d = Math.atan2(Math.sin(CT.yaw - dx * 0.004 - y0), Math.cos(CT.yaw - dx * 0.004 - y0)); CT.yaw = cam.yaw + Math.atan2(Math.sin(y0 + Math.max(-0.6, Math.min(0.6, d)) - cam.yaw), Math.cos(y0 + Math.max(-0.6, Math.min(0.6, d)) - cam.yaw)); CT.pitch = Math.max(0.04, Math.min(0.34, CT.pitch + dy * 0.003)); }
        else { CT.yaw -= dx * 0.0068; CT.pitch = Math.max(R.fol ? 0.03 : PMIN(), Math.min(R.fol ? 1.1 : PMAX, CT.pitch + dy * 0.0048)); const now = performance.now(), dtm = Math.max(8, now - (tapStart.lt || now - 16)); tapStart.lt = now; tapStart.vy = -dx * 0.0068 / (dtm / 1000); }
      }
      if (e.pointerType === 'mouse') R.hover = null;
    } else if (ptr.size >= 2 && gest) {
      const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      CT.dist = Math.max(R.look || R.fol || R.unten ? 4 : DMIN, Math.min(R.unten ? 420 : R.look || R.fol ? 16 : DMAX, gest.dist * gest.d / Math.max(20, d)));
      pan(m[0] - gest.m[0], m[1] - gest.m[1]); gest.m = m;
    }
  });
  const up = (e) => {
    if (R.ich) { spieler.zeiger(e, 'up'); return; }
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (tapStart && !tapStart.moved && ptr.size === 0 && performance.now() - tapStart.t < 600 && tapStart.btn !== 2) {
      const hit = pick(tapStart.p[0], tapStart.p[1]);
      if (R.look || R.fol || R.unten) lookTap(tapStart.p[0], tapStart.p[1]); else if (hit) { fire(hit); R.hover = hit; R.tapMark = 1.2; } else lookTap(tapStart.p[0], tapStart.p[1]);
    }
    if (tapStart && tapStart.moved && tapStart.vy && performance.now() - (tapStart.lt || 0) < 80) CT.vy = Math.max(-4, Math.min(4, tapStart.vy * 0.6));   // Schwung
    if (ptr.size === 0) { tapStart = null; gest = null; } else if (ptr.size === 1) { gest = null; tapStart = null; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (R.ich) { spieler.rad(e); return; } CT.dist = Math.max(R.look || R.fol || R.unten ? 4 : DMIN, Math.min(R.unten ? 420 : R.look || R.fol ? 16 : DMAX, CT.dist * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  // Hineinschauen (4.0): Tippen auf ein Haus mit Innenraum fährt die Kamera vor die Scheibe; Dach und Wände bleiben
  function roomHit(px, py) {
    if (!CITY.ok || !CITY.st) return null; const [o, d] = rayAt(px, py); let best = null, bt = 1e9;
    for (const k in CITY.rooms) {
      const r = CITY.rooms[k], c = Math.cos(r.yaw), s = Math.sin(r.yaw), L = (x, z) => [x * c - z * s, x * s + z * c], O = L(o[0] - r.x, o[2] - r.z), V = L(d[0], d[2]), b = r.b, mn = [b[0], 0, b[2]], mx = [b[3], b[4], 1], oo = [O[0], o[1] - r.y, O[1]], dd = [V[0], d[1], V[1]]; let t0 = 0, t1 = 1e9;
      for (let a = 0; a < 3; a++) { const q = dd[a] || 1e-9; let ta = (mn[a] - oo[a]) / q, tb = (mx[a] - oo[a]) / q; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); } if (t0 < t1 && t0 < bt) { bt = t0; best = k; }
    } return best;
  }
  function lookTap(px, py) {
    if (R.fol) { lookEnd(); return; }
    if (!R.look && CITY.ok && CITY.st) {   // jemanden angetippt? Dann folgt die Kamera ihm ganz nah
      let b = null, m = 26; for (const p of [...CITY.peds, ...betrieb.acts, ...CITY.walk]) { if (p.hid || p.room || !bahn.da(p) || (untenSicht() && !p.unt)) continue; const q = project(p.x, CITY.G + 1.1 + (p.plat ? p.gy : p.veh ? 1 : 0), p.z); if (!q) continue; const d = Math.hypot(q[0] - px, q[1] - py); if (d < m) { m = d; b = p; } }
      if (b && b.who && b.stay && S.story.q.some((q) => whoOf(q) === b.who)) { storyOpen(); return; }
      if (b) { sturz.antippen(b); R.lookC = { t: CT.t.slice(), yaw: CT.yaw, pitch: CT.pitch, dist: CT.dist }; R.fol = b; CT.vy = 0; CT.pitch = 0.2; CT.dist = 6.5; freiWinkel(b); sTone(620, 0.08, 'triangle', 0.07); root.querySelectorAll('.eb-back').forEach((e) => e.remove()); root.append(h('div.eb-back', null, h('b', { text: 'Zuschauen' }), h('button.eb-btn.gold', { text: 'Zurück', on: { click: () => lookEnd() } }))); return; }
    }
    if (R.unten) return; if (!R.look) for (const s of bahn.ein) { const q = s.schild && project(s.schild[0], CITY.G + 1.4, s.schild[1]); if (q && Math.hypot(q[0] - px, q[1] - py) < 30) { karte.auf(s.k); return; } }   // U-Bahn-Eingang angetippt
    const k = roomHit(px, py); if (R.look && k === R.look) { if (k === 'shop' && S.story.q.length) storyOpen(); return; }
    if (k === 'shop' && !R.look && S.story.q.some((q) => visiting(whoOf(q)))) { storyOpen(); return; }   // Besuch wartet im Laden: ein Tipp genügt
    if (R.look) { lookEnd(); if (!k) return; } if (!k) return;
    const r = CITY.rooms[k], w = ROOMK[k].w; R.lookC = { t: CT.t.slice(), yaw: CT.yaw, pitch: CT.pitch, dist: CT.dist }; R.look = k; const p = betrieb.world(r, (w[0] + w[1]) / 2, -2.6);
    CT.t = [p[0], CITY.G + 1.45, p[1]]; CT.yaw = cam.yaw + Math.atan2(Math.sin(r.yaw - cam.yaw), Math.cos(r.yaw - cam.yaw)); CT.vy = 0; CT.pitch = 0.13; CT.dist = (cw < chh ? 13.5 : 9.2) * (k === 'b_cafe' ? 0.55 : 1); sTone(520, 0.08, 'triangle', 0.07);
    root.querySelectorAll('.eb-back').forEach((e) => e.remove()); root.append(h('div.eb-back', null, h('b', { text: ROOMK[k].n }), h('button.eb-btn.gold', { text: 'Zurück', on: { click: () => lookEnd() } })));
  }
  function lookEnd() { root.querySelectorAll('.eb-back').forEach((e) => e.remove()); if (R.unten) { karte.zu(); return; } if (!R.look && !R.fol) return; R.look = null; R.fol = null; const q = R.lookC; if (q) { CT.t = q.t; CT.yaw = q.yaw; CT.pitch = q.pitch; CT.dist = q.dist; } R.lookC = null; }
  function pan(dx, dy) {
    if (R.look || R.fol || R.unten) return;
    const k = CT.dist * 0.0016, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    CT.t[0] = Math.max(4, Math.min(W - 4, CT.t[0] - (c * dx - s * dy * 1.2) * k));
    CT.t[2] = Math.max(4, Math.min(D - 4, CT.t[2] - (-s * dx - c * dy * 1.2) * k));
  }
  const onKey = (e) => {
    if (DEV && e.ctrlKey && e.shiftKey && (e.key || '').toUpperCase() === 'D') { e.preventDefault(); dev.toggle(); return; }
    if (R.ich && e.code === 'KeyG') { fahndung.feuer(true); return; }
    if (R.ich && spieler.key(e, true)) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = (e.key || '').toUpperCase();
    if (k === 'ESCAPE') { closeOv(); return; }
    if (k === 'F') drillRushStart();
    else if (k === 'B') openShop('bombs');
    else if (k === 'V') sell(false);
    else if (k === 'C') camReset();
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); setLevel(R.li + 1); }
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); setLevel(R.li - 1); }
    else if (e.key === '+') CT.dist = Math.max(DMIN, CT.dist * 0.8);
    else if (e.key === '-') CT.dist = Math.min(DMAX, CT.dist * 1.25);
    else if (k === 'S') { if (ov) closeOv(); else openShop('bombs'); }
  };
  const onKeyUp = (e) => { if (R.ich && e.code === 'KeyG') fahndung.feuer(false); if (R.ich) spieler.key(e, false); }; document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);

  // ---------- Schleife ----------
  let raf = 0, last = performance.now(), alive = true;
  const sky3 = (m) => [m.sky.map((q) => rgb(q).map((v) => v / 255)), rgb(m.fog).map((v) => v / 255)];
  const dayNow = () => { const d = dayNow0(), n = S.sturz && S.sturz.dikt > 1 && !ISLE ? d.night : 0; if (n > 0.01) { const g = [0.8, 0.9, 0.76], f = (c, k) => c.map((v, i) => v * (1 - n * k * (1 - g[i] * 0.85))); d.S = f(d.S, 0.85); d.L = f(d.L, 0.8); d.fog = f(d.fog, 1); d.top = f(d.top, 1); d.bot = f(d.bot, 1); } return d; };   // Diktatur: Nächte düsterer und grünlich
  const dayNow0 = () => dayState(R.tod === undefined ? clockP(S.st.play || 0) : R.tod, ...sky3(mine), ISLE || (!TAG && !winter.aktiv));   // R.tod: feste Uhrzeit nur für Tests
  const NIGHTB = { 3: [1.5, 0], 4: [0.35, 0.85], 5: [0, 0.85], 6: [0, 0.4], 7: [0.1, 0.75] };   // Nachtlicht je Mine: [heller, grauer]
  let DS = dayNow(); const sun = DS.sun.slice(); SH.cos = Math.cos(PRO.sonne * Math.PI / 180);
  const PSky = prog(gl, VS_SKY, FS_SKY), PGl = prog(gl, VS_GLOW, FS_GLOW), VAO0 = gl.createVertexArray();
  function skyDraw() {   // zuletzt nach der undurchsichtigen Welt: kostet nur dort etwas, wo man Himmel sieht
    if (ISLE) return; const e = cam.eye, th = Math.tan(cam.fov / 2), a = cw / chh, f = [0, 1, 2].map((i) => cam.tg[i] - e[i]), l = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= l;
    const rl = Math.hypot(f[0], f[2]) || 1, r = [-f[2] / rl, 0, f[0] / rl], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; cam.r = r; cam.u = u;
    gl.useProgram(PSky.p); gl.uniform3fv(PSky.u.uF, f); gl.uniform3fv(PSky.u.uR, r.map((v) => v * th * a)); gl.uniform3fv(PSky.u.uU, u.map((v) => v * th));
    gl.uniform3fv(PSky.u.uTop, DS.top); gl.uniform3fv(PSky.u.uBot, DS.bot); gl.uniform3fv(PSky.u.uFogC, DS.fog); gl.uniform3fv(PSky.u.uDisc, DS.disc); gl.uniform3fv(PSky.u.uMoon, DS.moon); gl.uniform1f(PSky.u.uNight, DS.night); gl.uniform1f(PSky.u.uWarm, DS.warm); gl.uniform1f(PSky.u.uTime, R.time);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(VAO0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.depthFunc(gl.LESS);
  }
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    fpsStep(now - last); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    tick(dt);
    // Chunks neu bauen: reihum (Start wandert weiter), damit keine Chunks „verhungern“, wenn Explosionen ständig
    // andere Chunks neu markieren (Bug bis 2.89: obere Ebenen blieben nach Ebenenwechsel teilweise unsichtbar)
    let rebuilt = 0; const nc = chunks.length;
    for (let j = 0; j < nc && rebuilt < 12; j++) { const c = chunks[(R.rr + j) % nc]; if (c.dirty) { meshChunk(c); rebuilt++; } }
    R.rr = (R.rr + 7) % Math.max(1, nc);
    render();
  }
  function tick(dt) {
    R.time += dt; R.dt = dt; drillTick(dt);
    // Nachladen
    { const k = S.sel, mag = magOf(k); if (ammoOf(k) < mag) { R.relT += dt; if (R.relT >= relOf(k)) { R.relT = 0; R.ammo[k] = Math.min(mag, R.ammo[k] + 1); } } else R.relT = 0; }
    ui.hot(); ui.tick(dt); ui.tele(dt);
    // Zeitpläne
    for (let i = R.sched.length - 1; i >= 0; i--) { const s = R.sched[i]; s.t -= dt; if (s.t <= 0) { R.sched.splice(i, 1); s.fn(); } }
    // Bomben
    for (let i = R.bombs.length - 1; i >= 0; i--) {
      const b = R.bombs[i], r = bombStep(b, dt);
      if (r === 'gone') { R.bombs.splice(i, 1); continue; }
      if (r === true) { R.bombs.splice(i, 1); impact(b); }
    }
    runExplosions();
    R.xLoad *= Math.pow(0.05, dt);
    if (R.uiDirty) { R.uiDirty = false; ui.bag(); ui.prog(); }
    burnStep(dt); mechStep(dt); geschenk.sim(dt);
    // Teilchen
    const P = R.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      p.rot += p.rs * dt;
      if (p.k === 0 || p.k === 4) {
        p.vy -= 30 * dt;
        const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
        if (solidC(Math.floor(nx), Math.floor(ny), Math.floor(nz))) { if (p.k === 4) { p.t = p.life; continue; } p.vy *= -0.25; p.vx *= 0.55; p.vz *= 0.55; p.rs *= 0.5; if (Math.abs(p.vy) < 1) p.vy = 0; }
        else { p.x = nx; p.y = ny; p.z = nz; }
      } else if (p.k === 1) { p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; p.vy = p.vy * (1 - 2.5 * dt) + 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 6) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 2) { p.vx *= 1 - dt; p.vz *= 1 - dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 3) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      else if (p.k === 5) { p.vx *= 1 - 2.2 * dt; p.vz *= 1 - 2.2 * dt; p.vy = p.vy * (1 - 2.4 * dt) - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    }
    // Zeiten
    findTick(dt); citySim(dt);
    if (R.radar > 0) R.radar -= dt; if (R.rush > 0) R.rush -= dt; if (R.tapMark > 0) R.tapMark -= dt;
    for (const f of R.fl) f.i *= Math.pow(0.02, dt);
    R.shake *= Math.pow(0.002, dt);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toastEl.classList.remove('on'); }
    S.st.play = (S.st.play || 0) + dt;
    ui.badges(); R.dotT = (R.dotT || 0) + dt; if (R.dotT > 1) { R.dotT = 0; ui.shopDot(); kamp.tick(); visCheck(); mineCheck(); masteryCheck(); zielCheck(); ui.story(); }
    kamp.sim(dt); foerdern(dt);
    R.saveT += dt; if (R.saveT > 12) { R.saveT = 0; save(); }
    if (R.oreLeft / R.oreTotal < 0.06 && !R.emptyWarn) { R.emptyWarn = true; toast('Diese Mine ist fast leer – im Shop unter „Minen“ neu befüllen.', 'gem'); }
  }
  function foerdern(dt) {   // Prestige „Förderroboter“: holt ab und zu Erz, solange Platz ist
    const n = PV('foerd'); if (!n || (R.foerT = (R.foerT || 0) + dt) < 8) return; R.foerT = 0; let frei = bagCap() - bagCount();
    for (let i = 0; i < n && frei > 0; i++, frei--) { const o = mine.ores[Math.random() < 0.7 ? 0 : 1][0]; S.bag[o] = (S.bag[o] || 0) + 1; } R.uiDirty = true;
  }
  function render() {
    camStep(R.dt || 0.016); camUpdate();
    DS = dayNow(); for (let i = 0; i < 3; i++) sun[i] = DS.sun[i];
    shadowPass(); if (!untenSicht()) dynPass(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, SD.tex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, SH.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, LM.tex); gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    if (untenSicht()) { icount = 0; untenDraw(); return; }
    const fc = DS.fog, fogR = [cam.dist + 15, cam.dist + 150];
    // Welt
    gl.useProgram(PC.p);
    gl.uniformMatrix4fv(PC.u.uVP, false, cam.vp); gl.uniform3fv(PC.u.uFog, fc); gl.uniform2fv(PC.u.uFogR, fogR); gl.uniform3fv(PC.u.uEye, cam.eye);
    gl.uniform3fv(PC.u.uTint, mine.tint); gl.uniform1f(PC.u.uTime, R.time); gl.uniform1f(PC.u.uDet, DETAIL ? 1 : 0.38); gl.uniform1f(PC.u.uOld, ISLE ? 1 : 0); gl.uniform1f(PC.u.uFein, ISLE ? 1 : 0);   // Joels feine Blöcke nur im Ruhig-Modus
    shadowUniforms(PC); winter.uniforms(PC.u);
    if (DS.night > 0.01 && NIGHTB[S.mine]) { const [b, g] = NIGHTB[S.mine], q = 1 + b * DS.night, k = g * DS.night, f = (c) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map((v) => (v + (l - v) * k) * q); }; gl.uniform3fv(PC.u.uSC, f(DS.S)); gl.uniform3fv(PC.u.uLC, f(DS.L)); }   // dunkles Gestein bleibt nachts erkennbar, blaues wird nicht knallblau
    const fl = new Float32Array(16), fi = new Float32Array(4);
    R.fl.forEach((f, i) => { fl[i * 4] = f.x; fl[i * 4 + 1] = f.y; fl[i * 4 + 2] = f.z; fl[i * 4 + 3] = f.r; fi[i] = f.i; });
    for (let i = R.fl.length; i < 4; i++) fl[i * 4 + 3] = 1;
    gl.uniform4fv(PC.u.uFl, fl); gl.uniform1fv(PC.u.uFlI, fi);
    for (const c of chunks) if (c.n) { gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
    icount = 0; cityDraw(fc, fogR);   // Staub und Sternchen der Stadt landen in derselben Würfel-Liste
    // Instanzen
    for (const b of R.bombs) drawBomb(b);
    mechDraw(); geschenk.draw(); kamp.draw(box, R.time);
    if (CITY.ok && CITY.st) for (const c of [...CITY.cars, ...CITY.jagd, ...CITY.eigen]) {   // Bremslichter und Blaulicht
      if (c.hid || c.leer) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (x, y, z, w, r, g, b) => box(c.x + x * k + z * s, CITY.G + y, c.z - x * s + z * k, w, w * 0.8, w, r, g, b, 1);
      const l = CITY.idx[c.k].b[2]; 
      if (c.v < (c.pv || 0) - 0.01 || c.v < 0.3) for (const x of [-0.7, 0.7]) at(x * (c.k === 'bus' ? 1.15 : 1), c.k === 'bus' ? 0.9 : 0.7, l + 0.02, 0.26, 1, 0.12, 0.08); c.pv = c.v;
      if (c.k === 'car_police') { const f = Math.floor(R.time * 5) % 2; at(f ? 0.31 : -0.31, 1.66, 0.12, 0.44, 0.15, 0.42, 1); }
      if ((c.k === 'car_fin' || c.k === 'car_swat') && c.amt) { const f = Math.floor(R.time * 4) % 2, w = c.k === 'car_swat'; at((f ? 1 : -1) * (w ? 0.375 : 0.25), w ? 2.6 : 1.63, w ? c.hl - 1.5 : 0.16, 0.42, 1, 0.66, 0.12); }
    }
    if (CITY.ok && CITY.st) for (const p of CITY.peds) if (p.dog && !p.hid && Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) < 90) drawLeash(p);
    if (CITY.ok && CITY.st && CITY.fgl) for (const l of CITY.fgl) { if (Math.hypot(l.x - cam.eye[0], l.z - cam.eye[2]) > sicht(MOBILE ? 45 : 110)) continue; const q = l.q, c = CITY.net.phase(q.n, q.ax === 'x' ? 'z' : 'x'), own = CITY.net.phase(q.n, q.ax), g = !CITY.net.alarm && own.c === 'r' && c.c === 'g' && c.left >= 5; box(l.x, CITY.G + 0.1 + (g ? 1.94 : 2.25), l.z, l.w, 0.22, l.d, g ? 0.2 : 1, g ? 1 : 0.2, g ? 0.4 : 0.15, 1); }
    if (CITY.ok && CITY.st && CITY.lamps) for (const l of CITY.lamps) { const ph = CITY.net.phase(l.n, l.ax), c = ph.c, y = CITY.G + 0.1; if (c === 'r' && ph.left < 1.2) box(l.x, y + 3, l.z, l.w, 0.24, l.d, 1, 0.8, 0.15, 1);   /* Rot-Gelb vor Grün */ if (c === 'g') box(l.x, y + 2.625, l.z, l.w, 0.24, l.d, 0.2, 1, 0.4, 1); else if (c === 'y') box(l.x, y + 3, l.z, l.w, 0.24, l.d, 1, 0.8, 0.15, 1); else box(l.x, y + 3.375, l.z, l.w, 0.24, l.d, 1, 0.2, 0.15, 1); }
    for (const p of R.parts) {
      const a = p.t / p.life; let s = p.s, c = p.c, e = p.e;
      if (p.k === 0) { if (a > 0.75) s *= (1 - a) / 0.25; }
      else if (p.k === 1) { s *= 1 + a * 1.6; const q = a; c = q < 0.3 ? [1, 0.9 - q, 0.35 - q] : q < 0.6 ? [1, 0.5 - (q - 0.3), 0.08] : [0.55 - (q - 0.6), 0.2, 0.12]; e = Math.max(0, 1 - a * 1.3); if (a > 0.7) s *= (1 - a) / 0.3; }
      else if (p.k === 2) { s *= 0.7 + a * 1.1; if (a > 0.5) s *= (1 - a) / 0.5; const g = 0.42 + a * 0.3; c = p.hell ? p.c : [g, g, g + 0.02]; }
      else if (p.k === 3) { if (a > 0.7) s *= (1 - a) / 0.3; }
      else if (p.k === 4) { s *= 1 - a; }
      else if (p.k === 5) { const tw = 0.5 + 0.5 * Math.sin(p.t * 15 + p.ph); s *= (0.45 + 0.55 * tw) * (a > 0.6 ? (1 - a) / 0.4 : 1); e = 0.55 + 0.45 * tw; }
      box(p.x, p.y, p.z, s, s, s, c[0], c[1], c[2], e, p.rot);
    }
    // Zielring
    const hv = R.hover && (R.tapMark > 0 || !('ontouchstart' in window) || R.armed) ? R.hover : null;
    if (hv) {
      const rk = R.armed || S.sel, rr = ringRadius(rk);
      const col = R.armed ? [1, 0.82, 0.3] : hex3(BOMBK[S.sel].col).map((q) => 0.55 + q * 0.45), ty = topVis(hv.x, hv.z) + 1.05, n = Math.max(16, Math.round(rr * 7)), pul = 0.8 + Math.sin(R.time * 6) * 0.2;
      for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R.time * 0.5; const px = hv.x + 0.5 + Math.cos(a) * rr, pz = hv.z + 0.5 + Math.sin(a) * rr; box(px, Math.max(ty, topVis(px, pz) + 1.05), pz, 0.22 * pul, 0.08, 0.22 * pul, col[0], col[1], col[2], 1); }
      box(hv.x + 0.5, ty + 0.02, hv.z + 0.5, 0.5, 0.06, 0.5, col[0], col[1], col[2], 1);
    }
    // Radar: leuchtende Platten fest auf der Oberfläche über jedem Erz (bestes Erz je Spalte, heller = weniger tief)
    if (R.radar > 0) {
      const best = new Map();
      for (const i of R.radarList) {
        const t = T[i]; if (!t) continue;
        const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0, c = x + z * W;
        const v = BL[t].ore ? BL[t].ore.v : 400, o = best.get(c);
        if (!o || v > o.v || (v === o.v && y > o.y)) best.set(c, { v, y, t, x, z });
      }
      const fade = Math.min(1, R.radar / 1.5), pul = 0.75 + 0.25 * Math.sin(R.time * 4);
      for (const o of best.values()) {
        const ty = topVis(o.x, o.z), dep = ty - o.y, br = Math.max(0.4, 1 - dep / 28);
        const c = o.t === 20 ? [0.62, 0.6, 0.58] : hex3('#' + BL[o.t].c.map((q) => q.toString(16).padStart(2, '0')).join(''));
        box(o.x + 0.5, ty + 1.04, o.z + 0.5, 0.82 * fade, 0.08, 0.82 * fade, c[0] * br, c[1] * br, c[2] * br, pul * br);
        if (dep <= 4) box(o.x + 0.5, ty + 1.16, o.z + 0.5, 0.36 * fade, 0.1, 0.36 * fade, 1, 1, 1, 1);   // Erz direkt unter der Oberfläche
      }
    }
    if (R.find) {   // Truhenspürer: pulsierender Ring um den ungefähren Bereich + Lichtsäule
      const f = R.find, pul = 0.75 + 0.25 * Math.sin(R.time * 5), rr = 3.5;
      for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283 - R.time * 0.8, px = f.fx + Math.cos(a) * rr, pz = f.fz + Math.sin(a) * rr; if (px < 0 || pz < 0 || px >= W || pz >= D) continue; box(px, topVis(Math.floor(px), Math.floor(pz)) + 1.08, pz, 0.3 * pul, 0.1, 0.3 * pul, 1, 0.62, 0.2, 1); }
      const ty = topVis(Math.floor(f.fx), Math.floor(f.fz)) + 1;
      for (let k = 0; k < 8; k++) box(f.fx, ty + 0.6 + k * 0.9 + (R.time * 2 % 0.9), f.fz, 0.14, 0.5, 0.14, 1, 0.7, 0.3, 1);
    }
    const xr = [];   // X-Ray (Radar): wird nach allem anderen ohne Tiefentest gezeichnet → durch Blöcke sichtbar
    if (R.radar > 0) {
      const cx = CT.t[0], cz = CT.t[2], fade = Math.min(1, R.radar / 1.5);
      for (const i of R.radarList) { if (T[i] !== CHEST) continue; const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0; if (Math.hypot(x - cx, z - cz) > 30) continue; const pu = 0.85 + 0.15 * Math.sin(R.time * 5); xr.push([x + 0.5, y + 0.5, z + 0.5, 1.5 * fade * pu, 1, 0.72, 0.12, R.time * 1.6], [x + 0.5, y + 0.5, z + 0.5, 1.0 * fade, 1, 0.93, 0.55, -R.time * 2.4]); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + R.time; xr.push([x + 0.5 + Math.cos(a) * 1.6, y + 0.5, z + 0.5 + Math.sin(a) * 1.6, 0.22 * fade, 1, 0.85, 0.3, 0]); } }
    }
    if (icount) {
      gl.useProgram(PI.p);
      gl.uniformMatrix4fv(PI.u.uVP, false, cam.vp); gl.uniform3fv(PI.u.uSun, sun); gl.uniform3fv(PI.u.uFog, fc); gl.uniform2fv(PI.u.uFogR, fogR); gl.uniform3fv(PI.u.uEye, cam.eye); gl.uniform3fv(PI.u.uTint, mine.tint); gl.uniform1f(PI.u.uX, 0); gl.uniform1f(PI.u.uTime, R.time); shadowUniforms(PI);
      gl.bindVertexArray(INST.vao); gl.bindBuffer(gl.ARRAY_BUFFER, INST.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, IDATA.subarray(0, icount * IS));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, icount);
    }
    meshQDraw(fc, fogR);
    tafelDraw(fc, fogR); ledDraw(fc, fogR); skyDraw(); glasDraw(); glowDraw(fogR); if (!R.ich || !spieler.innen()) winter.flocken(cam);
    R.xrN = xr.length;
    if (xr.length) {
      icount = 0; for (const q of xr) box(q[0], q[1], q[2], q[3], q[3], q[3], q[4], q[5], q[6], 1, q[7]);
      gl.useProgram(PI.p); gl.uniformMatrix4fv(PI.u.uVP, false, cam.vp); gl.uniform1f(PI.u.uX, 2); gl.uniform1f(PI.u.uTime, R.time);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(INST.vao); gl.bindBuffer(gl.ARRAY_BUFFER, INST.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, IDATA.subarray(0, icount * IS));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, icount);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    }
    cityXrayDraw();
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

  // ---------- Stadt (2.95): rein optische Umgebung um das Grundstück ----------
  // Modelle sind Voxel-Bauten (img/erz/stadt.bin.gz, Skript tools/city_voxel.py): Vertexfarben-Dreiecke, int16-Positionen (/64),
  // int8-Normalen, RGBA (A: 255 normal, 254 leuchtend, 1–4 = Färbung im Spiel). Statische Stadt = ein Puffer je Mine,
  // Autos/Menschen = Einzelteile mit eigener Matrix (Gliedmaßen schwingen beim Laufen).
  // Gameplay bleibt unverändert: Würfe treffen nur das Grundstück, nichts in der Stadt ist abbaubar.
  const VS_M = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in float aS; uniform float uDk;
uniform mat4 uVP; uniform mat4 uM; uniform vec3 uSun; uniform vec3 uT[4]; uniform float uG; uniform float uGl; uniform float uSt; uniform float uSn;
out vec3 vC; out vec3 vW; out float vE; out vec3 vN; out vec3 vP;${GLSL_WIN}
void main(){ vec4 w=uM*vec4(aP/64.,1.); vP=aP/64.-aN*.03; vec3 n=normalize(mat3(uM)*aN); vN=n; float a=aC.a*255.; vec3 b=aC.rgb; vE=0.;
 if(abs(a-254.)<.5) vE=1.; else if(a<4.5){ int k=int(a+.5)-1; b*=uT[k]; if(k==1) vE=uGl; } else if(abs(a-253.)<.5) w.y+=uSn>.03?uSn*.24:-.06; else if(abs(a-252.)<.5) w.xyz+=n*(uSn>.22?.02:-.08); else if(abs(a-251.)<.5) vE=uLamp; else if(a<250.){ float id=floor(a-9.5); vE=winOn(id); if(vE>0.) b=mix(b,winCol(id,b.g)/1.15,vE); }
 float ao=mix(clamp(.62+.38*(w.y-uG)/2.2,.62,1.),1.,clamp(n.y,0.,1.)); float l=.74+.34*mix(.45,max(dot(n,uSun),0.),uSt)+.06*max(n.y,0.)-.08*max(-n.y,0.);
 vC=mix(b*l*ao,b*1.15,vE); vW=w.xyz; gl_Position=aS>uDk+.5?vec4(2.,2.,2.,1.):uVP*w; }`;
  const FS_M = `#version 300 es
precision highp float; in vec3 vC; in vec3 vW; in float vE; in vec3 vN; in vec3 vP; uniform float uPx; uniform float uDet; uniform float uUnt;
float H(vec3 p){ p=fract(p*vec3(.1031,.1137,.0973)); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
${GLSL_SH}
${GLSL_WINTER}
uniform vec3 uSun; uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform vec3 uTint; uniform float uX; uniform float uTime; uniform float uSpec; uniform float uGla; uniform vec3 uRimC; uniform sampler2D uLm; uniform vec4 uLr; uniform float uNi; out vec4 o;
void main(){ if(uX>1.5){ float nl=.55+.45*max(dot(normalize(vN),uSun),0.); o=vec4(mix(vC,uX>2.5?vec3(.35,.85,1.):vec3(1.,.6,.15),.3)*(.7+nl*.7),.9); return; } if(uX>0.){ o=vec4(.25,1.,.45,.55+.2*sin(uTime*6.)); return; }
 vec3 c=mix(vC,vC*uTint,.35); vec3 n0=normalize(vN); float sn=uX<-.5||uGla>0.?0.:(uSnA>.5?schneeAuto(vP,n0):schnee(vW,n0,uLr))*(1.-vE); if(sn>0.&&uSnA<.5&&vW.y<uLr.w+9.3){ float ia=texture(uLm,(vW.xz-uLr.xy)*uLr.z).a; sn*=1.-step(vW.y<uLr.w+3.4?.4:.85,ia); } vec2 tr=uX<-.5||uGla>0.||uSnA>.5?vec2(0.):tritt(vW,uLr)*(1.-vE); if(sn>0.&&uSnA<.5&&vW.y<uLr.w+.16&&vW.y>uLr.w-.2) n0=normalize(mix(n0,vec3(0.,1.,0.),sn*(vW.y<uLr.w+.06?1.:.72)));   // Bordstein, Rillen und Markierungen verschwinden unter der Schneedecke, statt als Kanten durchzuscheinen
 if(sn>0.) c=mix(c,vec3(.86,.9,.97)*(.96+.06*H(floor((uSnA>.5?vP:vW)*8.)))*(.78+.26*mix(.45,max(dot(n0,uSun),0.),uSt))*(1.-tr.x*vec3(.27,.23,.16)),sn);
 if(sn<.5&&tr.x+tr.y>0.) c*=1.-.1*tr.x; if(tr.y>0.) c=mix(c*.86,vec3(.93,.95,.98),step(.86,H(floor(vW*20.)))*.75*tr.y*(1.-sn));   // nasser Boden mit Salzkörnern
 if(uPx>0.){ vec3 q=floor(vP*uPx+.01), fw=fwidth(vP)*uPx; float d=1.-smoothstep(.5,1.7,max(fw.x,max(fw.y,fw.z))); c*=1.+((floor(H(q)*4.)/3.-.5)*.11*uDet+(uPx<5.?(H(floor(vP+.01))-.5)*.05:0.))*d*(1.-vE); } if(uUnt>.5){ vec3 q=floor(vP*4.+.01); c*=1.+(floor(H(q)*4.)/3.-.5)*.05*(1.-vE); float dU=distance(vW,uEye);   // unter der Erde: Fliesen mit Fugen, Lichtinseln der Lampen, weiche Schatten an Kanten
  if(vE<.5&&uUnt>1.5){ vec2 g=abs(n0.y)>.6?vW.xz/1.:vec2(abs(n0.x)>.5?vW.z:vW.x,vW.y)/vec2(.5,.35); vec2 fg=fwidth(g), e=smoothstep(vec2(0.),fg*1.4+.03,abs(fract(g)-.0)); vec2 e2=smoothstep(vec2(0.),fg*1.4+.03,1.-fract(g)); float fu=min(min(e.x,e.y),min(e2.x,e2.y)); c*=mix(1.,.8+.2*fu,1.-smoothstep(.15,.5,max(fg.x,fg.y))); c*=1.+(H(vec3(floor(g),3.))-.5)*.045;
   if(n0.y>.6){ vec2 l=vec2(cos(vW.x*.785),cos(vW.z*.785)); c*=1.+.05*l.x*l.y; vec3 V=normalize(uEye-vW); float sp=pow(1.-max(V.y,0.),3.); c+=vec3(1.,.95,.85)*sp*.1*(.6+.4*sin(vW.x*1.57)*sin(vW.z*1.57)); } }
  vec3 L=vec3(1.1,1.05,.97)*(.9+.13*n0.y+.05*abs(n0.x)); float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(mix(c*L,vC,vE),vec3(.05,.065,.1),f*f*.8),1.); return; }
 float nd=dot(n0,uSun), sh=nd>.02&&uSt>.01?shadowAt(vW+n0*.06):0.;
 vec4 lm=texture(uLm,(vW.xz-uLr.xy)*uLr.z); float inn=uX<-.5?0.:step(vW.y<uLr.w+3.4?.4:.85,lm.a)*step(vW.y,uLr.w+9.3); vec3 lp=uNi>0.?lm.rgb*2.*uNi*(1.-inn)*exp(-max(vW.y-uLr.w-3.,0.)*.4)*(.7+.3*max(normalize(vN).y,0.)):vec3(0.);   // Laternenlicht aus der Lichtkarte
 c=mix(mix(grade(c,lightOf(nd,sh,.55)),c*vec3(1.,.94,.82)*(.8+.16*max(normalize(vN).y,0.)),inn)+c*lp,c,vE);
 if(sn>.5) c+=vec3(.9,.95,1.)*step(.988,H(floor(vW*14.)+floor(uEye*.6)))*(.12+.45*sh*uSt)*uLC;   // Schnee glitzert
 c+=vC*feuerlicht(vW,n0)*(1.-vE);
 if(uSpec>0.){ vec3 N=normalize(vN), V=normalize(uEye-vW), Hh=normalize(V+uSun); float sp=pow(max(dot(N,Hh),0.),48.)*uSpec*(.25+.75*sh)*uLC.r, rim=pow(1.-max(dot(N,V),0.),2.5);   // Metall/Gold: Glanzpunkt + Randreflex
  c+=vec3(1.,.96,.86)*sp*1.6+uRimC*rim*uSpec*.55+uRimC*pow(max(dot(reflect(-V,N),vec3(0.,1.,0.)),0.),3.)*uSpec*.25; }
 float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); c=mix(c,uFog,f*f*.92*(1.-vE*.5)); if(uGla>0.){ float g=1.-abs(dot(normalize(vN),normalize(uEye-vW))); o=vec4(c+vec3(.12),(.16+.5*g*g*g)*uGla*(1.-f)); return; } o=vec4(c,1.); }`;
  const VS_TAF = `#version 300 es
uniform mat4 uVP; uniform mat4 uM; out vec2 vT; out vec3 vW;
void main(){ vT=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec4 w=uM*vec4(-1.4375+float(gl_InstanceID)*2.+vT.x*1.625,2.1875+vT.y*1.,-7.97,1.); vW=w.xyz; gl_Position=uVP*w; }`;
  const FS_TAF = `#version 300 es
precision highp float; in vec2 vT; in vec3 vW; uniform sampler2D uT; uniform vec3 uEye; uniform vec3 uFog; uniform vec2 uFogR; out vec4 o;
void main(){ float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(texture(uT,vT).rgb*1.08,uFog,f*f*.6),1.); }`;
  const VAO0W = gl.createVertexArray();
  const LM = { tex: null, x: 0, z: 0, span: 1 };   // Lichtkarte der Laternen (Texturplatz 2)
  const CITY = { ok: false, idx: null, raw: null, vbo: null, vao: null, st: null, cars: [], peds: [], walk: [], shopT: null, G: 0, door: null, jagd: [], eigen: [], teile: [], sucher: [], plakate: [] };
  let PMg = null; const GRAS = { p: null, vao: null, n: 0 };
  const m4 = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul: (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    tr: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    ry: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rz: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    rx: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
    sc: (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
  };
  // Geschenkbombe: eigene Figuren (js/erzgeschenk.js). Explosionen laufen über die normale Warteschlange. gen 0,5 = Wichtel (ohne Volltreffer und Ketten), Finale zählt als echte Bombe.
  const geschenk = createGeschenk({ R, m4, MOBILE, cam: { get tg() { return cam.tg; }, get r() { return cam.r; }, get dist() { return cam.dist; } }, welt: () => ({ W, D }), solid: solidC, oben: topVis, spur: (x, z) => winter.abdruck(x, z, 0.09), AC: () => AC, aus: () => master, stumm: () => S.mute, ton: sTone, part, fx: () => fxScale(), text: (...a) => floatText(...a),
    ziel: () => (R.hover && !R.look && !R.unten ? { x: R.hover.x + 0.5, z: R.hover.z + 0.5 } : null), anzahl: () => UX('gift', 'anz'), radius: () => UX('gift', 'rad'), finale: () => UX('gift', 'fin'), kraft: () => mechPow('gift'), sieht: (x, y, z) => !cam.vp || seen(x, y, z),
    knall: (x, y, z, r, d, gross, sub) => explode(x, y - 0.7, z, r, d, undefined, 1, gross ? (sub ? 0.6 : 0) : 0.5, 'gift'),
    farbe: () => new Float32Array(bombTint('gift', [1, 0.3, 0.35], isGold('gift')).flat()), glanz: () => (isGold('gift') ? { spec: 1.6, rim: [1, 0.78, 0.3], gl: 0 } : { spec: 0, rim: [0, 0, 0], gl: 0 }), teil: (k, M, t, o) => R.meshQ.push({ k, M, t, spec: o.spec, rim: o.rim, gl: o.gl }) });
  async function cityLoad() {
    CITY.wait = true;   // solange die Stadt lädt, startet kein Besucher
    try {
      if (typeof DecompressionStream === 'undefined') return;
      const res = await fetch('img/erz/stadt.bin.gz'); if (!res.ok) return;
      const ab = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const dv = new DataView(ab); if (dv.getUint32(0, true) !== 0x4d5a5245) return;   // 'ERZM'
      const jl = dv.getUint32(4, true); CITY.idx = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, jl)));
      CITY.raw = await winter.modelle(CITY.idx, new Uint8Array(ab, 8 + jl)); CITY.raw = await winter.modelle(CITY.idx, CITY.raw, 'bahn'); if (!alive) return;
      if (!PMg) PMg = prog(gl, VS_M, FS_M);
      CITY.vbo = gl.createBuffer(); CITY.vao = gl.createVertexArray(); gl.bindVertexArray(CITY.vao); gl.bindBuffer(gl.ARRAY_BUFFER, CITY.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, CITY.raw, gl.STATIC_DRAW); cityAttribs(); gl.bindVertexArray(null);
      CITY.ok = !ISLE; if (CITY.ok) cityBuild();
    } catch (e) { CITY.ok = false; console.warn('Stadt nicht geladen', e); }
    CITY.wait = false; visPump();
  }
  function cityAttribs() {
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, false, 16, 11);   // Aufbaustufe der Weihnachtsdeko, 0 = immer da
  }
  // Rundweg um das Grundstück: Rechteck mit Abstand o zum Rand, Ecken mit Radius r. s = Weg in Blöcken.
  // o = Abstand zum Grundstück · ab 1000: Gehweg rund um einen Häuserblock (0–3 Ecken, 4–7 Seiten)
  function ringBox(o) {
    if (o < 1000) return [-o, -o, W + o, D + o, o > 11 && o < 14 ? 0.8 : Math.min(4, o * 0.6 + 0.5)];
    const X = [[-47.7, -12.5], [-1.5, W + 1.5], [W + 12.5, W + 47.7]], Y = [[-47.7, -12.5], [-1.5, D + 1.5], [D + 12.5, D + 47.7]], [i, j] = [[0, 0], [2, 0], [0, 2], [2, 2], [1, 0], [1, 2], [0, 1], [2, 1]][o - 1000];
    return [X[i][0], Y[j][0], X[i][1], Y[j][1], 0.8];
  }
  function ringLen(o) { const [a, b, c, d, r] = ringBox(o); return 2 * (c - a - 2 * r) + 2 * (d - b - 2 * r) + 2 * Math.PI * r; }
  function ringPos(o, s) {
    const [bx0, bz0, bx1, bz1, r] = ringBox(o), a = bx1 - bx0 - 2 * r, b = bz1 - bz0 - 2 * r, q = Math.PI / 2 * r, L = 2 * a + 2 * b + 4 * q;
    s = ((s % L) + L) % L; const x0 = bx0 + r, z0 = bz0 + r, x1 = bx1 - r, z1 = bz1 - r;
    const arc = (cx, cz, a0, t) => { const an = a0 + t / r; return [cx + Math.cos(an) * r, cz + Math.sin(an) * r, -Math.sin(an), Math.cos(an)]; };
    if (s < a) return [x0 + s, bz0, 1, 0]; s -= a;
    if (s < q) return arc(x1, z0, -Math.PI / 2, s); s -= q;
    if (s < b) return [bx1, z0 + s, 0, 1]; s -= b;
    if (s < q) return arc(x1, z1, 0, s); s -= q;
    if (s < a) return [x1 - s, bz1, -1, 0]; s -= a;
    if (s < q) return arc(x0, z1, Math.PI / 2, s); s -= q;
    if (s < b) return [bx0, z1 - s, 0, -1]; s -= b;
    return arc(x0, z0, Math.PI, s);
  }
  function ringS(o, x, z) {   // Umkehrung von ringPos: nächste Stelle auf dem Rundweg (grob, dann fein)
    const L = ringLen(o); let b = 0, m = 1e9; for (let s = 0; s < L; s += 4) { const p = ringPos(o, s), d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; b = s; } }
    for (let q = 2; q > 0.01; q /= 2) for (const s of [b - q, b + q]) { const p = ringPos(o, s), d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; b = s; } }
    return (b + L) % L;
  }
  const hsh = (n) => { const x = Math.sin(n * 127.1 + S.mine * 311.7) * 43758.5453; return x - Math.floor(x); };
  // Statische Stadt für die aktuelle Mine bauen (Boden, Straßen, Gebäude, Stadtmöbel)
  const EINB = { f_h09: 1, f_h10: 1, f_h13: 1, b_hosp: 1 };   // Häuser mit eingerichtetem Schaufenster oder Büro hinter Glas
  const ROOMK = { shop: { n: 'Erzhandel', dx: -4, dw: 1.75, t: 'tuer_shop', w: [-2, 5.5] }, b_post: { n: 'Post', dx: -3.5, dw: 1.75, t: 'tuer_post', w: [-1.5, 5.25] }, b_wohn: { n: 'Wohnhaus', dx: -3, dw: 1.5, t: 'tuer_wohn', w: [-0.75, 3.75] },
    b_burger: { n: 'Burger-Laden', dx: -3.5, dw: 1.75, t: 'tuer_burger', w: [-1.5, 4.5] }, b_fries: { n: 'Döner-Laden', dx: -3.5, dw: 1.75, t: 'tuer_fries', w: [-1.5, 4.5] }, b_drug: { n: 'Apotheke', dx: -3.5, dw: 1.75, t: 'tuer_drug', w: [-1.5, 4.5] }, b_cafe: { n: 'Café', dx: 3.75, dw: 1.5, t: 'tuer_cafe', w: [-4.75, 2.25] },
    b_bau: { n: 'Bauamt', dx: 0, dw: 1.75, t: 'tuer_bau', w: [-6, -3], gl: [[3.25, 6, 0.75, 2], ...[4, 7].flatMap((y) => [-5, -2.5, 0, 2.5, 5].map((x) => [x - 0.625, x + 0.625, y, 1.5]))], etagen: [0.25, 3.25, 6.25], namen: ['Erdgeschoss: Empfang', '1. Etage: Büros und Zeichensaal', '2. Etage: Besprechung und Amtsleitung'], lift: [2.5, -7.875],
      sitze: [...[-7, -6, -5, -4, -3].map((z) => [-5.75, 0.25, z, 1]), ...[-4.75, -2.4].map((x) => [x, 3.25, -6.35, 2]), [3, 3.25, -2.15, 2], [5.1, 3.25, -2.15, 2], [-4.4, 6.25, -2.5, 0], ...[-4.75, -3.75, -2.75].flatMap((x) => [[x, 6.25, -7.7, 0], [x, 6.25, -6.05, 2]])],
      tafeln: [[-2.45, 0.25, -1.7, 'Infotafel lesen', 'Bauamt Erzstadt', ['Erdgeschoss: Empfang und Wartebereich', '1. Etage: Büros und Zeichensaal', '2. Etage: Besprechung, Amtsleitung und Modellarchiv', 'Mit der Treppe oder dem Aufzug hinten rechts kommst du nach oben.']], [4.5, 0.25, -1.35, 'Stadtmodell ansehen', 'Stadtmodell', ['So soll Erzstadt einmal aussehen. Die Mine fehlt auf dem Modell. Angeblich aus Platzgründen.']], [-3.75, 6.25, -5.6, 'Plan ansehen', 'Neubau am Minenrand', ['Stand der Planung: genehmigt.', 'Bedenken der Statik: Der Bauplatz ist seit gestern drei Meter tiefer.']]] } };
  ROOMK.b_fin = { ...ROOMK.b_bau, n: 'Finanzamt', t: 'tuer_fin', namen: ['Erdgeschoss: Schalterhalle', '1. Etage: Büros und Besprechung', '2. Etage: Archiv und Amtsleitung'],
    sitze: [...[-3.75, -2.95, -2.15].map((z) => [-5.75, 0.25, z, 1]), ...[-4.6, -3.8, -3, -2.2].map((x) => [x, 0.25, -0.85, 2]), ...[-4.9, -2.3].flatMap((x) => [[x, 3.25, -7.65, 0], [x, 3.25, -6.05, 2]]), ...[-4.75, -3.75, -2.75].flatMap((x) => [[x, 3.25, -2.95, 0], [x, 3.25, -1.3, 2]]), [3.4, 3.25, -2.15, 2], [5.2, 3.25, -2.15, 2], [-0.55, 3.25, -0.85, 2], [0.15, 3.25, -0.85, 2], [-4.95, 6.25, -1.05, 2], [-2.35, 6.25, -1.05, 2], [0.15, 6.25, -0.85, 2], ...[3.25, 4, 4.75].flatMap((x) => [[x, 6.25, -2.95, 0], [x, 6.25, -1.15, 2]])],
    tafeln: [[1.5, 0.25, -1.35, 'Nummer ziehen', 'Ihre Nummer: 147', ['Zurzeit an der Reihe: 12.', 'Bitte nehmen Sie Platz und halten Sie Ihre Unterlagen in dreifacher Ausfertigung bereit.']], [5.2, 0.25, -2.6, 'Formulare ansehen', 'Formularregal', ['Anlage B: Bomben, gewerblich genutzt.', 'Anlage K: Krater, selbst ausgehoben.', 'Anlage G: Gutscheine für Gold. Vergriffen.']], [-1.7, 3.25, -1.9, 'Diagramm ansehen', 'Einnahmen aus der Mine', ['Alle vier Balken steigen. Der rote ist die Erzsteuer.']], [-4.2, 6.25, -1.3, 'Tresor ansehen', 'Tresor der Amtsleitung', ['Verschlossen. Auf einem Zettel steht: „Nicht anfassen. Pf.“']]] };
  const SHOPL = { shop: [1, 0.8, 0.45], b_cafe: [1, 0.78, 0.45], b_burger: [1, 0.62, 0.34], b_fries: [1, 0.66, 0.34], b_drug: [0.45, 1, 0.66], b_hosp: [0.75, 0.9, 1] };
  function cityBuild() {
    if (!CITY.ok) return;
    const out = [], cast = []; let nv = 0, ns = 0; CITY.spots = []; CITY.lampH = [];   // cast = alles, was nah genug steht, um Schatten in die Schattenkarte zu werfen
    let G = 0; { const hs = []; for (let i = 0; i < W; i += 2) { hs.push(topAt(i, 0), topAt(i, D - 1)); } for (let i = 0; i < D; i += 2) { hs.push(topAt(0, i), topAt(W - 1, i)); } hs.sort((a, b) => a - b); G = hs[Math.floor(hs.length * 0.2)] + 1; }
    CITY.G = G;
    const bytesFor = (k) => { const a = CITY.idx[k]; return a ? CITY.raw.subarray(a.o * 16, (a.o + a.n) * 16) : null; };
    // Zonen (Abstand zum Grundstücksrand): Mauer 0–0,45 · Gehweg innen bis 3 · Straße 3–11 · Gehweg außen 11–15,5 (Laufspur 11,35–13,65, Möbelstreifen dahinter)
    // · Vorgarten bis 18,5 · Häuserreihe ab 18,5 · Hinterhof · zweite Reihe ab 34,5 · Gehweg/Straße/Gehweg 47–56 · Wald ab 58
    const Z = { walk: 15.5, front: 18.5, row2: 34.5, w2: 47, r2a: 48.5, r2b: 54.5, w2b: 56 };
    CITY.rooms = {}; CITY.innen = []; CITY.einb = []; CITY.bins = []; CITY.gast = []; CITY.stops = []; CITY.drops = []; CITY.busch = []; CITY.pfosten = []; CITY.tueren = []; CITY.nr = 0; CITY.halt = []; CITY.markt = []; CITY.stN = (CITY.stN || 0) + 1; CITY.ledAmt = []; let kanalN = 0; CITY.post = null; CITY.corner = [];
    const shade = []; let nsh = 0;   // Dächer und Vorderwände der Innenraum-Häuser: nur für die Schattenkarte, gezeichnet werden sie einzeln
    const footOf = (k, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => {
      const b = CITY.idx[k].b, c0 = Math.cos(yaw), s0 = Math.sin(yaw); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const [px, pz] of [[b[0], b[2]], [b[3], b[2]], [b[0], b[5]], [b[3], b[5]]]) { const wx = px * sx * c0 + pz * sz * s0 + x, wz = -px * sx * s0 + pz * sz * c0 + z; x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz); }
      return { k, x0, z0, x1, z1, y0: y + b[1] * sy, y1: y + b[4] * sy };
    };
    const isPlant = (k) => /^(tree|bush|flower)/.test(k);
    const hits = (a, b, m = -0.15) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > m && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > m && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
    const zoneOk = (f) => {   // liegt die Grundfläche auf einer Fahrbahn oder Laufspur?
      const nx = Math.max(1, Math.ceil((f.x1 - f.x0) / 0.8)), nz = Math.max(1, Math.ceil((f.z1 - f.z0) / 0.8));
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = f.x0 + (f.x1 - f.x0) * i / nx, z = f.z0 + (f.z1 - f.z0) * j / nz, k = surf(W, D, x, z); if (k === 'grass') continue; if (k !== 'walk') return false;
        if (f.k === 'lamp') continue;   // Laternen dürfen an die Bordsteinkante (nicht auf die Fahrbahn)
        const a = Math.max(-x, x - W), b = Math.max(-z, z - D), m = Math.max(a, b); if (!(m > 13.6 && m < 15.6 && Math.min(a, b) < 0)) return false;   // nur der Möbelstreifen vor den Häusern
      }
      return true;
    };
    const postOf = (x, y, z) => ({ k: 'lamp', x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, y0: y, y1: y + 6 });
    const lampeFrei = (x, z) => !CITY.net.zebras.some((q) => Math.hypot(q.x - x, q.z - z) < 6) && !CITY.halt.some((q) => Math.hypot(q.x - x, q.z - z) < 7);
    // 5.4: Bäume im Umland stehen nie in Häusern, Windrädern, im Tunnelberg oder ineinander
    const wald = (k, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => { const f = footOf(k, x, y, z, yaw, sx, sy, sz), e = Math.min(f.x1 - f.x0, f.z1 - f.z0) * 0.16; if (CITY.foot.some((g) => /^(tree|bush|fern_|turbine|tunnel|site|b_|f_|huegel|weide)/.test(g.k) && f.x0 + e < g.x1 && f.x1 - e > g.x0 && f.z0 + e < g.z1 && f.z1 - e > g.z0)) return false; place(k, x, y, z, yaw, sx, sy, sz); return true; };
    const placeFree = (k, x, y, z, yaw, sx = 1, sy = 1, sz = 1, plantsMayTouch = false) => {   // Deko nur, wenn nichts im Weg ist
      if (!CITY.idx[k]) return false; x = Math.round(x * 4) / 4; z = Math.round(z * 4) / 4;
      if (isPlant(k)) { yaw = Math.round(yaw / 1.5708) * 1.5708; sx = sy = sz = 1; }   // Pflanzen: nur Vierteldrehungen, Größe über eigene Modelle
      const f = footOf(k, x, y, z, yaw, sx, sy, sz);
      if (!zoneOk(k === 'lamp' ? postOf(x, y, z) : f)) return false;   // Laterne: nur der Mast steht im Weg, der Ausleger hängt hoch über dem Gehweg
      for (const g of CITY.foot) if (hits(f, g) && !(plantsMayTouch && isPlant(g.k) && isPlant(k))) return false;
      place(k, x, y, z, yaw, sx, sy, sz); return true;
    };
    const PUTZ = [[1, 0.93, 0.78], [0.97, 0.76, 0.66], [0.74, 0.85, 0.92], [0.8, 0.9, 0.76], [1, 0.84, 0.55], [0.93, 0.92, 0.9], [0.9, 0.72, 0.74], [0.72, 0.82, 0.78], [0.95, 0.68, 0.5], [0.82, 0.78, 0.92], [0.98, 0.88, 0.66], [0.66, 0.76, 0.88]]; let putzN = 0;   // Wandfarben, der Reihe nach vergeben
    const place = (k, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => {
      const fein = /^(nr|x)_/.test(k); if (!fein) { x = Math.round(x * 4) / 4; z = Math.round(z * 4) / 4; }   // alles sitzt im Würfelraster, nur Hausnummern nicht
      const src = bytesFor(k); if (!src) return; const n = src.length / 16, dst = new Uint8Array(src.length); dst.set(src);
      const ft = footOf(k, x, y, z, yaw, sx, sy, sz); CITY.teile.push(dst.T = { k, x, y, z, yaw, sx, sy, sz, f: ft }); const winN = Math.floor(hsh(x * 1.7 + z * 3.1) * 240); if (!fein) CITY.foot.push(k === 'lamp' ? postOf(x, y, z) : ft); if (/^(f_h|b_|shop)/.test(k) && !/_[dfx]$/.test(k)) CITY.bau.push({ k, x, z, yaw });
      const putzI = /^f_h/.test(k) ? (putzN++ * 5) % PUTZ.length : 0; let lampA = 0;   // Laternen: tagsüber aus; etwa jede sechste bleibt auch nachts dunkel
      if (k === 'lamp' || k === 'lamp2') { const o = k === 'lamp' ? 1.2 : 0, lx = x + Math.sin(yaw) * o, lz = z + Math.cos(yaw) * o, q = Math.sin(x * 12.99 + z * 78.23) * 43758.5, on = k === 'lamp2' || q - Math.floor(q) > 0.17; lampA = on ? 251 : 255;
        if (on) { CITY.lampH.push([lx, y + (k === 'lamp' ? 5.62 : 3.25), lz]); CITY.spots.push(k === 'lamp' ? { x: lx, z: lz, r: 9.5, i: 0.62, c: [1, 0.76, 0.46] } : { x, z, r: 6, i: 0.55, c: [1, 0.72, 0.4] }); } }
      else if (SHOPL[k]) for (const u of [-3, 3]) CITY.spots.push({ x: x + u * Math.cos(yaw) + 1.6 * Math.sin(yaw), z: z - u * Math.sin(yaw) + 1.6 * Math.cos(yaw), r: 5, i: 0.38, c: SHOPL[k] });   // Schaufenster leuchten auf den Gehweg { const ch = CHIM[k]; if (ch) CITY.chim.push([x + ch[0] * Math.cos(yaw) + ch[2] * Math.sin(yaw), y + ch[1], z - ch[0] * Math.sin(yaw) + ch[2] * Math.cos(yaw)]); }
      const i16 = new Int16Array(dst.buffer), i8 = new Int8Array(dst.buffer), c = Math.cos(yaw), s = Math.sin(yaw), stf = CITY.stufe || 0;
      if (/^(tree_|bush|hecke|huegel)/.test(k) && !/^tree_p$/.test(k) && winter.saison() && winter.menge() > 0.1) for (let v = 0; v < n; v++) {   // im Winter sind Laub und Blüten bereift
        const o = v * 16 + 12, r = dst[o], g = dst[o + 1], b = dst[o + 2]; if (r > g * 1.12 && r < 150 && b < 95) continue; const h = 0.3 * r + 0.55 * g + 0.15 * b, q = 0.8; dst[o] = r + (150 + h * 0.36 - r) * q; dst[o + 1] = g + (162 + h * 0.36 - g) * q; dst[o + 2] = b + (180 + h * 0.34 - b) * q;
      }
      if (k === 'fountain' && winter.saison() && winter.menge() > 0.1) for (let o = 12; o < dst.length; o += 16) if (dst[o + 2] > 225 && dst[o] < 215 && dst[o + 2] > dst[o] + 25) { const h = dst[o] * 0.2; dst[o] = 172 + h; dst[o + 1] = 202 + h * 0.8; dst[o + 2] = 222 + h * 0.6; dst[o + 3] = 255; }   // zugefroren
      for (let v = 0; v < n; v++) {
        if (stf) dst[v * 16 + 11] = stf;
        const p = v * 8, px = i16[p] / 64 * sx, py = i16[p + 1] / 64 * sy, pz = i16[p + 2] / 64 * sz;
        i16[p] = Math.round((px * c + pz * s + x) * 64); i16[p + 1] = Math.round((py + y) * 64); i16[p + 2] = Math.round((-px * s + pz * c + z) * 64);
        const b = v * 16 + 8, nx = i8[b], nz = i8[b + 2]; i8[b] = Math.round(nx * c + nz * s); i8[b + 2] = Math.round(-nx * s + nz * c);
        const al = dst[v * 16 + 15]; if (al > 9 && al < 250) dst[v * 16 + 15] = 10 + (al - 10 + winN) % 240; else if (al === 252) { const c = PUTZ[putzI]; for (let q = 0; q < 3; q++) dst[v * 16 + 12 + q] = Math.round(dst[v * 16 + 12 + q] * c[q]); dst[v * 16 + 15] = 255; } else if (al === 254 && lampA) dst[v * 16 + 15] = lampA;   // jedes Haus hat andere erleuchtete Fenster
      }
      if (ROOMK[k]) { const T = CITY.rooms[k] = { k, x, y, z, yaw, dx: ROOMK[k].dx, b: CITY.idx[k + '_d'].b }; void T; for (const e of ['_d', '_f']) if (CITY.idx[k + e]) place(k + e, x, y, z, yaw); CITY.spots.push({ x: x - 1 * Math.cos(yaw) - 4.5 * Math.sin(yaw), z: z + 1 * Math.sin(yaw) - 4.5 * Math.cos(yaw), r: 9, i: 0.7, c: [1, 0.82, 0.56] }); }
      if (/^(shop|b_post|b_wohn|b_burger|b_fries|b_drug|b_cafe|b_bau|b_fin)_[df]$/.test(k)) { shade.push([dst, ft]); nsh += n; if (k !== 'b_cafe_f') CITY.foot.pop(); nv += n; return; }
      if (ROOMK[k] || EINB[k]) { const b = CITY.idx[k].b, T = ROOMK[k] ? -b[2] - 0.3 : 3.7, q = ROOMK[k] ? (ROOMK[k].etagen ? 0.2 : 0.45) : 0.7, c0 = Math.cos(yaw), s0 = Math.sin(yaw), p = [[b[0] + q, -T], [b[3] - q, ROOMK[k] && ROOMK[k].etagen ? -0.2 : -0.35]].map(([a, e]) => [a * c0 + e * s0 + x, -a * s0 + e * c0 + z]); CITY.innen.push([Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1]), !!(ROOMK[k] && ROOMK[k].etagen)]); if (EINB[k]) CITY.einb.push({ x, z, yaw, k }); }
      if (k === 'bin') CITY.bins.push({ x, z });
      if (ft.x1 > -56 && ft.x0 < W + 56 && ft.z1 > -56 && ft.z0 < D + 56) { cast.push([dst, ft]); ns += n; } else out.push([dst, ft]); nv += n;
    };
    const quad = (x0, y, z0, x1, z1, col, h = 0.02, flach = false) => {   // flache Box (Boden, Linien); flach = nur die Oberseite (2 Dreiecke)
      const N = flach ? 6 : 36, a = new Uint8Array(N * 16), i16 = new Int16Array(a.buffer), i8 = new Int8Array(a.buffer); let v = 0;
      const P = (x, yy, z, nx, ny, nz) => { const p = v * 8; i16[p] = Math.round(x * 64); i16[p + 1] = Math.round(yy * 64); i16[p + 2] = Math.round(z * 64); const b = v * 16; i8[b + 8] = nx; i8[b + 9] = ny; i8[b + 10] = nz; a[b + 12] = col[0]; a[b + 13] = col[1]; a[b + 14] = col[2]; a[b + 15] = 255; v++; };
      const y1 = y + h, F = (pts, n) => { for (const t of [0, 1, 2, 0, 2, 3]) P(...pts[t], ...n); };
      F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 127, 0]); if (!flach) {
      F([[x0, y, z0], [x1, y, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -127]); F([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 127]);
      F([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], [-127, 0, 0]); F([[x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0]], [127, 0, 0]);
      F([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, -127, 0]); }
      const bx = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y, y1 }; out.push([a, bx]); CITY.teile.push({ f: bx }); nv += N;
    };
    const haustuer = (k, x, z, yaw) => {   // 5.2: jedes Haus hat eine eigene Nummer und eine Tür, die aufgeht
      if (!/^f_h/.test(k)) return; x = Math.round(x * 4) / 4; z = Math.round(z * 4) / 4; const I = CITY.idx[k], c = Math.cos(yaw), s = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], n = String(++CITY.nr), lx = I.d + I.tw / 2 + 0.78, [px, pz] = at(lx, 0.02); place('nr_platte', px, gy + 1.75, pz, yaw);
      const B = [...n].map((q) => (q === '1' ? 0.2 : 0.22)), W0 = B.reduce((a, b) => a + b, 0); let u = -W0 / 2; for (let i = 0; i < n.length; i++) { const [qx, qz] = at(lx + u + B[i] / 2, 0.022); place('nr_' + n[i], qx, gy + 1.75, qz, yaw); u += B[i]; }
      const [tx, tz] = at(I.d, 0); CITY.tueren.push({ x: tx, z: tz, yaw, w: I.tw, k, t: new Float32Array([...I.tc, 1, 1, 1, 1, 1, 1, 1, 1, 1]), a: 0 });
    };
    const ring = (o0, o1, y, col, h) => { quad(-o1, y, -o1, W + o1, -o0, col, h); quad(-o1, y, D + o0, W + o1, D + o1, col, h); quad(-o1, y, -o0, -o0, D + o0, col, h); quad(W + o0, y, -o0, W + o1, D + o0, col, h); };
    const gy = G, ASPH = [58, 61, 67], WALK = [196, 192, 184], CURB = [168, 165, 158], GRASS = [116, 188, 76], LINE = [236, 236, 228], OUT = [104, 170, 68];
    ring(0.45, 300, gy - 0.6, OUT, 0.5);      // Umland (nur außerhalb des Grundstücks, sonst schaut die Platte durch tiefe Mulden)
    CITY.parked = []; CITY.chim = []; CITY.rotors = []; CITY.foot = []; CITY.teile = []; CITY.bau = []; CITY.yard = []; CITY.off = {}; CITY.poi = { home: [], work: [], food: [], bench: [], site: [], shop: null }; const doorsU = [[], [], [], []], dOf = (k) => (CITY.idx[k] && CITY.idx[k].d) || 0; CITY.W = W; CITY.D = D;
    // 3.2: Boden aus einem Raster – jede Zelle hat genau eine Art (surf), nichts liegt doppelt
    {
      const cuts = (N) => { const o = [0, RD.wi, RD.ri, RD.sw, RD.front, RD.o0, RD.o1, RD.o2, RD.o3, RD.end]; return [...o.map((v) => -v), ...o.map((v) => N + v)].sort((a, b) => a - b); };
      const X = cuts(W), Y = cuts(D), ty = (i, j) => (i < 0 || j < 0 || i >= X.length - 1 || j >= Y.length - 1 ? 'out' : surf(W, D, (X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2));
      const nz = (x, z, l) => CITY.net.zebras.some((q) => Math.hypot(q.x + q.dz * 4 - x, q.z + q.dx * 4 - z) < l || Math.hypot(q.x - q.dz * 4 - x, q.z - q.dx * 4 - z) < l);   // Bordstein am Zebrastreifen abgesenkt
      CITY.net = buildRoads(W, D); let sd0 = 77 + S.mine * 131; const zf = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; }, zw = (a, b) => a + zf() * (b - a), ton = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))), stein = () => ton(CURB, zw(0.88, 1.06));
      const fl = (x0, z0, x1, z1, y, c) => quad(Math.min(x0, x1), y, Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), c, 0, true);
      for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
        const t = ty(i, j); if (t === 'plot') continue; let e = i; while (e + 1 < X.length - 1 && ty(e + 1, j) === t) e++;
        const c = t === 'road' ? ASPH : t === 'walk' ? WALK : GRASS, top = t === 'road' ? 0 : t === 'walk' ? 0.1 : -0.02;
        quad(X[i], gy - 0.3, Y[j], X[e + 1], Y[j + 1], c, 0.3 + top);
        if (t === 'walk') {   // Gehwegplatten: Fugen, einzelne hellere oder dunklere Platten, Kaugummi
          const x0 = X[i], x1 = X[e + 1], z0 = Y[j], z1 = Y[j + 1], y = gy + 0.126, g = 1.5, F0 = ton(WALK, 0.87); for (let a = Math.ceil(x0 / g) * g; a < x1; a += g) fl(a - 0.03, z0, a + 0.03, z1, y, F0); for (let a = Math.ceil(z0 / g) * g; a < z1; a += g) fl(x0, a - 0.03, x1, a + 0.03, y, F0);
          for (let k = 0, m = (x1 - x0) * (z1 - z0) / (MOBILE ? 34 : 15); k < m; k++) { const a = Math.floor(zw(x0, x1) / g) * g, b = Math.floor(zw(z0, z1) / g) * g; if (a >= x0 && b >= z0 && a + g <= x1 && b + g <= z1) fl(a + 0.03, b + 0.03, a + g - 0.03, b + g - 0.03, gy + 0.11, ton(WALK, zw(0, 1) < 0.6 ? zw(0.9, 0.96) : 1.04)); if (!MOBILE || k % 2) { const q = zw(x0 + 0.2, x1 - 0.2), w = zw(z0 + 0.2, z1 - 0.2); fl(q, w, q + 0.13, w + 0.13, gy + 0.142, ton(WALK, 0.74)); } }
        } i = e;
      }
      const curb = (x0, z0, x1, z1, sd) => {   // sd = Seite der Fahrbahn
        { const h = x1 - x0 > z1 - z0, a = 0.11, b = 0.46, [p, q] = sd > 0 ? [a, b] : [-b, -a]; if (h) quad(x0, gy, z0 + p, x1, z0 + q, [74, 76, 81], 0.016, true); else quad(x0 + p, gy, z0, x0 + q, z1, [74, 76, 81], 0.016, true); }   // gepflasterte Rinne
        const L = Math.max(x1 - x0, z1 - z0), h = x1 - x0 > z1 - z0; for (let a = 0; a < L; a += 1) { const b = Math.min(L, a + 1), m = (a + b) / 2, cx = h ? x0 + m : x0, cz = h ? z0 : z0 + m; if (nz(cx, cz, 1.9)) continue; if (h) quad(x0 + a + 0.02, gy, z0 - 0.13, x0 + b - 0.02, z0 + 0.13, stein(), 0.17); else quad(x0 - 0.13, gy, z0 + a + 0.02, x0 + 0.13, z0 + b - 0.02, stein(), 0.17); } };
      for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length; i++) { const a = ty(i - 1, j), b = ty(i, j); if ((a === 'road') !== (b === 'road')) curb(X[i], Y[j], X[i], Y[j + 1], b === 'road' ? 1 : -1); }
      for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length; j++) { const a = ty(i, j - 1), b = ty(i, j); if ((a === 'road') !== (b === 'road')) curb(X[i], Y[j], X[i + 1], Y[j], b === 'road' ? 1 : -1); }
      // Fahrbahn: Kanaldeckel, Straßenabläufe am Bordstein, Flickstellen, Risse, Ölflecken und Bremsspuren
      for (const e of CITY.net.edges) {
        const hw = e.outer ? 3 : 4, P = (d, o) => [e.a.x + e.dx * d + e.rx * o, e.a.z + e.dz * d + e.rz * o], H = (n) => gy + (n + 0.05) / 64, belegt = [], platz = (d, o, l, w) => { if (belegt.some((q) => Math.abs(q[0] - d) < (q[2] + l) / 2 + 0.12 && Math.abs(q[1] - o) < (q[3] + w) / 2 + 0.12)) return false; belegt.push([d, o, l, w]); return true; }, ok = (d, l) => d > e.s0 + l && d < e.s0 + e.L - l && !(e.zeb && Math.abs(d - e.s0 - e.zeb.d) < 2.2 + l), re = (d, o, l, w, y, c) => { const a = P(d - l / 2, o - w / 2), b = P(d + l / 2, o + w / 2); fl(a[0], a[1], b[0], b[1], y, c); };
        if (kanalN < 3 && e.a.id < e.b.id && !e.outer && e.L > 20 && (e.id * 7) % 5 < 2) for (const d of [e.s0 + e.L * zw(0.36, 0.62)]) if (ok(d, 1.2)) { const q = P(d, e.off * 0.55); kanalN++; platz(d, e.off * 0.55, 0.96, 0.96); re(d, e.off * 0.55, 0.96, 0.96, H(1), ton(ASPH, 0.88)); place('kanal', q[0], gy + 0.02, q[1], 0); }
        for (let d = e.s0 + zw(2, 6); d < e.s0 + e.L; d += zw(26, 34)) if (ok(d, 0.8)) { const o = hw - 0.31; platz(d, o, 0.62, 0.36); re(d, o, 0.62, 0.36, H(2), [96, 99, 105]); re(d, o, 0.52, 0.26, H(3), [28, 30, 34]); for (let k = -2; k <= 2; k++) re(d + k * 0.105, o, 0.035, 0.26, H(4), [112, 115, 121]); }
        for (let k = 0, m = e.L / (MOBILE ? 26 : 13); k < m; k++) { const d = zw(e.s0, e.s0 + e.L), l = zw(1.4, 3.6), w = zw(0.8, 1.8), o = zw(0.8 + w / 2, hw - 0.6 - w / 2); if (!ok(d, l / 2 + 0.3) || !platz(d, o, l + 0.14, w + 0.14)) continue; re(d, o, l + 0.14, w + 0.14, H(1), ton(ASPH, 0.72)); re(d, o, l, w, H(2), ton(ASPH, zf() < 0.5 ? 0.88 : 1.12)); }   // Flickstelle mit Teerkante
        for (let k = 0, m = e.L / (MOBILE ? 40 : 18); k < m; k++) { let d = zw(e.s0 + 2, e.s0 + e.L - 4), o = zw(0.6, hw - 0.8); for (let q = 0; q < 7; q++) { const l = zw(0.25, 0.6); if (ok(d, 0.5) && o > 0.3 && o < hw - 0.5) re(d + l / 2, o, l, 0.06, H(3), ton(ASPH, 0.66)); const n = o + zw(-0.22, 0.22); re(d + l, (o + n) / 2, 0.06, Math.abs(n - o) + 0.06, H(3), ton(ASPH, 0.66)); d += l; o = n; } }   // Riss
        if (e.b.lit) { const d1 = e.s0 + e.L - 2.6; for (let k = 0; k < 3; k++) { const d = d1 - zw(0, 3), o = e.off + zw(-0.35, 0.35), g = zw(0.3, 0.6); if (ok(d, 0.7)) { re(d, o, g * 1.5, g, H(3), ton(ASPH, 0.7)); re(d + zw(-0.2, 0.2), o + 0.1, g * 0.8, g * 1.4, H(4), ton(ASPH, 0.62)); } } if (zf() < 0.7) for (const w of [-0.62, 0.62]) re(d1 - 2.4, e.off + w, zw(3.4, 5), 0.2, H(3), ton(ASPH, 0.76)); }
      }
      // Markierungen: Mittellinie, Haltelinien, Zebrastreifen
      const bar = (cx, cz, dx, dz, len, wid, col, h = 0.079) => quad(cx - Math.abs(dx) * len / 2 - Math.abs(dz) * wid / 2, gy, cz - Math.abs(dz) * len / 2 - Math.abs(dx) * wid / 2, cx + Math.abs(dx) * len / 2 + Math.abs(dz) * wid / 2, cz + Math.abs(dz) * len / 2 + Math.abs(dx) * wid / 2, col, h);
      for (const e of CITY.net.edges) {
        const hw = e.outer ? 3 : 4;
        if (e.a.id < e.b.id) { const n = Math.max(1, Math.floor((e.L - 1) / 3)), g = e.L / n; for (let k = 0; k < n; k++) { const d = e.s0 + g * (k + 0.5), x = e.a.x + e.dx * d, z = e.a.z + e.dz * d; if (e.zeb && Math.hypot(x - e.zeb.z.x, z - e.zeb.z.z) < 3.4) continue; bar(x, z, e.dx, e.dz, 1.5, 0.16, LINE); } }
        if (e.b.lit || !e.outer) { const d = e.s0 + e.L - 0.2; bar(e.a.x + e.dx * d + e.rx * hw / 2, e.a.z + e.dz * d + e.rz * hw / 2, e.dz, e.dx, hw - 0.5, 0.35, LINE); }   // Haltelinie nur auf der eigenen Fahrspur
        if (e.zeb) { const d = e.s0 + e.zeb.d - 2.6; bar(e.a.x + e.dx * d + e.rx * hw / 2, e.a.z + e.dz * d + e.rz * hw / 2, e.dz, e.dx, hw - 0.5, 0.35, LINE); }
      }
      // 5.7: an Ampeln gibt es in Deutschland keine Zebrastreifen, sondern eine Furt aus zwei gestrichelten Linien; Zebra nur ohne Ampel (vor dem Laden)
      for (const q of CITY.net.zebras) if (q.n) for (const s of [-1.55, 1.55]) for (let k = 0; k < 9; k++) { const o = -3.4 + k * 0.85; bar(q.x + q.dx * s + Math.abs(q.dz) * o, q.z + q.dz * s + Math.abs(q.dx) * o, q.dz, q.dx, 0.5, 0.16, LINE, 0.079); }
      for (const q of CITY.net.zebras) if (!q.n) for (let k = 0; k < 7; k++) { const o = -3.3 + k * 1.1; bar(q.x + Math.abs(q.dz) * o, q.z + Math.abs(q.dx) * o, q.dx, q.dz, 3, 0.55, LINE, 0.079); }
    }
    // Erdreich unter der Stadt: wer an den Rand oder tief sprengt, sieht Erde und Fels statt ins Leere
    ring(0, 300, -2, [104, 100, 96], Math.max(1, gy - 6 + 2)); ring(0, 300, gy - 6, [128, 92, 62], 5.4);
    CITY.lamps = []; CITY.fgl = []; CITY.berg = []; CITY.brunnen = []; baustelle.weg(); basis.bau({ place, quad, gy }); tiere.bau({ place, quad, gy });
    ring(0, 0.45, gy - 0.1, [150, 142, 128], 0.62); ring(0.02, 0.43, gy + 0.5, [176, 168, 152], 0.08);   // Natursteinmauer ums Grundstück
    const PAINT = [[0.85, 0.2, 0.18], [0.2, 0.45, 0.85], [0.95, 0.78, 0.2], [0.25, 0.65, 0.35], [0.92, 0.92, 0.9], [0.2, 0.2, 0.24]];
    {   // Bahnstrecke am Stadtrand: Damm, Schwellen, Gleise, Bahnsteig und zwei Tunnel (4.0)
      const x0 = W / 2, h = 1.2; bahn.neu(); bahn.stationen(); bahn.netz(); bahn.vorplatz(); CITY.foot.push({ k: 'weg', x0: x0 - 24, x1: x0 + 24, z0: D + 60, z1: D + 69, y0: gy - 1, y1: gy + 9 });   // 6.19: Gleise, Rampen und Tunnel baut js/erzbahn.js
      const P0 = x0 - 23, P1 = x0 + 23, a = D + 61, b = D + 64; quad(P0, gy - 0.1, a, P1, b, [176, 172, 162], h + 0.1); quad(P0, gy + h - 0.02, a, P1, b, [198, 194, 184], 0.03); quad(P0, gy + h, b - 0.5, P1, b - 0.36, [240, 240, 236], 0.025); quad(P0, gy + h, b - 0.12, P1, b, [150, 146, 138], 0.03);   // Bahnsteig mit weißer Linie
      for (const [q0, q1] of [[P0, x0 - 22.2], [x0 - 19, P1]]) quad(q0, gy + h, a - 0.05, q1, a + 0.05, [58, 65, 73], 1.0); for (let x = x0 - 9; x <= x0 + 9; x += 6) place('dach_stuetze', x, gy + h, a + 0.9, Math.PI / 2);
      quad(x0 - 11, gy + h + 3.5, a - 0.1, x0 + 11, a + 2.4, [92, 104, 116], 0.18); quad(x0 - 11, gy + h + 3.45, a + 2.3, x0 + 11, a + 2.45, [47, 111, 176], 0.3);
      for (const x of [-15, 15]) place('schild_bhf', x0 + x - (x > 0 ? 4 : 0), gy + h + 2.1, a + 0.35, 0); for (const x of [-15, 11]) { quad(x0 + x - 1.5, gy + h, a + 0.3, x0 + x - 1.4, a + 0.4, [58, 65, 73], 2.8); quad(x0 + x + 1.5, gy + h, a + 0.3, x0 + x + 1.6, a + 0.4, [58, 65, 73], 2.8); }
      for (const x of [-6, 0, 6]) place('bench', x0 + x, gy + h, a + 0.75, 0); for (const x of [-16.5, -12.4, 13, 22]) place('lamp2', x0 + x, gy + h, a + 0.6, 0); place('bin', x0 - 4.3, gy + h, a + 0.7, 0);
    }
    CITY.corn = [[-30, -38], [W + 30, -38], [-30, D + 38], [W + 30, D + 38]].map((c) => [...c, 8.4]);   // Mitte und halbe Tiefe
    const parkWay = (x0, z0, x1, z1, w = 1.1) => {   // Weg mit Kantensteinen; hält seinen Platz frei, damit später kein Baum darauf wächst
      const h = z0 === z1, a = Math.min(h ? x0 : z0, h ? x1 : z1), b = Math.max(h ? x0 : z0, h ? x1 : z1), m = h ? z0 : x0, q = (o0, o1, c, t) => (h ? quad(a, gy - 0.05, m + o0, b, m + o1, c, t) : quad(m + o0, gy - 0.05, a, m + o1, b, c, t));
      q(-w - 0.18, -w, [172, 162, 140], 0.13); q(-w, w, [214, 204, 178], 0.1); q(w, w + 0.18, [172, 162, 140], 0.13);
      CITY.foot.push(h ? { k: 'weg', x0: a, x1: b, z0: m - w, z1: m + w, y0: gy, y1: gy + 1 } : { k: 'weg', x0: m - w, x1: m + w, z0: a, z1: b, y0: gy, y1: gy + 1 });
    };
    CITY.corn.forEach(([cx, cz], ci) => {   // Ecken: Parks, Sportplatz, Parkplatz
      if (ci === 1) {   // Basketballplatz
        quad(cx - 9, gy - 0.05, cz - 8.4, cx + 9, cz + 8.4, [190, 190, 186], 0.06); quad(cx - 7, gy, cz - 4.5, cx + 7, cz + 4.5, [210, 122, 60], 0.04);
        for (const [a, b, c, d] of [[-7, -4.5, 7, -4.3], [-7, 4.3, 7, 4.5], [-7, -4.5, -6.8, 4.5], [6.8, -4.5, 7, 4.5], [-0.1, -4.5, 0.1, 4.5], [-6.8, -1.6, -3.4, -1.4], [-6.8, 1.4, -3.4, 1.6], [-3.4, -1.6, -3.2, 1.6], [3.4, -1.6, 6.8, -1.4], [3.4, 1.4, 6.8, 1.6], [3.2, -1.6, 3.4, 1.6]]) quad(cx + a, gy + 0.03, cz + b, cx + c, cz + d, LINE, 0.05);
        parkWay(cx - 9, cz, W + RD.sw, cz); parkWay(cx + 9, cz, W + RD.o0, cz);   // Zugang von beiden Gehwegen
        place('hoop', cx - 7.6, gy, cz, Math.PI / 2); place('hoop', cx + 7.6, gy, cz, -Math.PI / 2);
        for (let k = 0; k < 4; k++) place('bench', cx - 4.5 + k * 3, gy, cz + 6.5, Math.PI);
        for (let k = 0; k < 5; k++) placeFree(k % 2 ? 'tree_s' : 'tree_s2', cx - 8 + k * 4, gy, cz - 7.8, k, 0.8, 0.8, 0.8);
      } else if (ci === 2) {   // Parkplatz mit geparkten Autos
        quad(cx - 9, gy - 0.05, cz - 8.4, cx + 9, cz + 8.4, [74, 77, 84], 0.06);
        for (let k = 0; k < 7; k++) { quad(cx - 8 + k * 2.6, gy + 0.01, cz - 8.3, cx - 7.85 + k * 2.6, cz - 3.5, LINE, 0.03); quad(cx - 8 + k * 2.6, gy + 0.01, cz + 3.5, cx - 7.85 + k * 2.6, cz + 8.3, LINE, 0.03); }
        quad(cx + 9, gy - 0.05, cz - 2, -RD.ri, cz + 2, [74, 77, 84], 0.165); CITY.drive = { x: -RD.sw, z: cz };   // Ausfahrt zur Straße
        for (let k = 0; k < 6; k++) for (const sgn of [-1, 1]) if (hsh(k * 3.3 + sgn) < 0.7) CITY.parked.push({ k: ['car_hatch', 'car_sedan', 'car_kombi', 'car_suv', 'car_sport'][Math.floor(hsh(k + sgn * 7) * 5)], x: cx - 6.7 + k * 2.6, z: cz + sgn * 5.85, yaw: sgn > 0 ? 0 : Math.PI, col: PAINT[Math.floor(hsh(k * 5 + sgn) * PAINT.length)] });
      } else {   // Park mit Brunnen: Wege führen ohne Lücke bis zu den Gehwegen (Seitenstraße und zwei Seiten der Ringstraße)
        const sx = cx < 0 ? 1 : -1, sz = cz < 0 ? 1 : -1, ex = cx < 0 ? 0 : W, ez = cz < 0 ? 0 : D, G2 = [214, 204, 178], ED = [172, 162, 140];   // sx/sz zeigen zur Stadtmitte; dort (sz) stehen Häuser
        parkWay(cx + sx * 5.2, cz, ex - sx * RD.sw, cz); parkWay(cx - sx * 5.2, cz, ex - sx * RD.o0, cz); parkWay(cx, cz - sz * 5.2, cx, ez - sz * RD.o0);
        quad(cx - 5.2, gy - 0.05, cz - 5.2, cx + 5.2, cz + 5.2, ED, 0.1); quad(cx - 5, gy - 0.05, cz - 5, cx + 5, cz + 5, G2, 0.115); place('fountain', cx, gy + 0.05, cz, 0); CITY.brunnen.push([Math.round(cx * 4) / 4, Math.round(cz * 4) / 4]);
        for (const o of [-2, 2]) place('bench', cx + o, gy + 0.06, cz + sz * 4.4, sz > 0 ? Math.PI : 0);   // Bänke am Rand, Blick zum Brunnen – vorher standen sie mitten auf dem Weg
        for (const [a, b] of [[4.5, 4.5], [-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5]]) place('lamp2', cx + a, gy + 0.05, cz + b, 0);
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.4, r = 6.3 + hsh(cx + k) * 1.5; placeFree(['tree_b', 'tree_k', 'bush', 'tree_o2'][k % 4], cx + Math.cos(a) * r, gy, cz + Math.sin(a) * r, a, 1, 1 + hsh(k + cz) * 0.3, 1); }
      }
    });
    // 3.1: Umland als Flickenteppich im festen Raster (nichts überlappt mehr): Äcker, Wiesen, Wäldchen, Heuballen, dahinter Stufen-Berge
    let doerfer = 0; const DORF = [   // h = Häuser [Modell, x, z, Drehung], w = Wege (oder Wasser), t = Bäume
      { b: [128, 190, 88], w: [[-13, -1, 13, 1], [-1, -1, 1, 10]], h: [['fern_kirche', -3, -7], ['fern_fachwerk', 8, -6], ['fern_fachwerk', -9.5, 6.5, 2], ['fern_haus', 8, 6.5, 2]], t: [['tree_r', -11, -7], ['tree_a', 3.5, 8]] },
      { b: [150, 200, 96], w: [[-13, 2, 13, 3.8]], h: [['fern_muehle', 8.5, -4], ['fern_hof', -7, -4], ['fern_scheune', -7, 8.5, 2], ['fern_glas', 5, 8]], t: [['tree_g', 0, -8], ['tree_o', 12, 8]] },
      { b: [138, 184, 92], w: [[-1, -11, 1, 11], [1, 3, 13, 4.6]], h: [['fern_silo', 9.5, -7], ['fern_scheune', 8, -1], ['fern_hof', -7, -6, 1], ['fern_haus', -7, 6, 1], ['fern_laden', 8, 8.4, 2]], t: [['tree_a', -12, 0]] },
      { b: [120, 180, 92], w: [[-12, -8, -3, 0, 1], [-13, 3, 13, 4.8]], h: [['fern_wasser', 11.4, -8], ['fern_laden', 3, -4], ['fern_fachwerk', -8, 8.8, 2], ['fern_fachwerk', -0.6, 8.8, 2], ['fern_hof', 10.4, 8.8, 2]], t: [['tree_r', -13, -9], ['tree_r', -2, -9]] },
      { b: [134, 178, 104], w: [[-1.2, 6, 1.2, 11]], h: [['fern_burg', 0, -1]], t: [['tree_p', -11, -6], ['tree_p', -10, 6], ['tree_p', 11, -5], ['tree_p', 10, 7], ['tree_g', -12, 0]] },
      { b: [144, 192, 100], w: [[-9, -9, 9, 7]], h: [['fern_haus', -10.5, -5, 1], ['fern_fachwerk', -10.5, 5, 1], ['fern_haus', 10.5, -5, 3], ['fern_laden', 10.5, 5, 3], ['fern_kirche', 0, -8]], t: [['tree_g', 0, 2]] }];
    const FX = 30, FZ = 24, FC = [[142, 196, 86], [214, 192, 104], [160, 206, 98], [184, 148, 96], [122, 182, 80], [226, 206, 128]], far = [];
    for (let gx = -9; gx <= 9; gx++) for (let gz = -11; gz <= 11; gz++) {
      const x0 = W / 2 + gx * FX - FX / 2 + 1, z0 = D / 2 + gz * FZ - FZ / 2 + 1, x1 = x0 + FX - 2, z1 = z0 + FZ - 2;
      const near = Math.max(-x1, x0 - W, -z1, z0 - D), id = gx * 31 + gz * 7.7 + 400, q = hsh(id);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, rund = Math.hypot(mx - W / 2, mz - D / 2) - Math.max(W, D) / 2, imBerg = (m) => CITY.berg.some((b) => Math.hypot(Math.max(x0 - b[0], b[0] - x1, 0), Math.max(z0 - b[1], b[1] - z1, 0)) < b[2] + m), gleis = z0 < D + 70 && z1 > D + 60;
      if (near < 93 || rund > 196 || imBerg(-6) || CITY.foot.some((f) => f.k === 'basis' && x0 < f.x1 + 2 && x1 > f.x0 - 2 && z0 < f.z1 + 2 && z1 > f.z0 - 2)) continue;
      if (q < 0.2) { if (near < 170) for (let k = 0; k < (MOBILE ? 3 : 7); k++) far.push([x0 + 3 + hsh(id + k * 1.3) * (FX - 8), z0 + 3 + hsh(id + k * 2.9) * (FZ - 8), k]); continue; }   // Wäldchen
      if (doerfer < (MOBILE ? 3 : 6) && q > 0.8 && near < 150 && rund < 128 && !imBerg(4) && !gleis && !CITY.foot.some((f) => f.k === 'dorf' && Math.hypot((f.x0 + f.x1) / 2 - mx, (f.z0 + f.z1) / 2 - mz) < 70)) {   // Dörfer: jedes hat einen eigenen Plan, eigene Häuser und ein Wahrzeichen; keins steht im Berg
        const V = DORF[(doerfer++ + S.mine) % DORF.length], cx = Math.round(mx), cz = Math.round(mz), qu = hsh(id + 3) < 0.5, L = (a, b) => (qu ? [cx + a, cz + b] : [cx + b * 0.92, cz + a * 0.78]), st = (a, b, c, d, col, h) => { const [p0, r0] = L(a, b), [p1, r1] = L(c, d); quad(Math.min(p0, p1), gy - 0.05, Math.min(r0, r1), Math.max(p0, p1), Math.max(r0, r1), col, h); };
        quad(x0, gy - 0.12, z0, x1, z1, V.b, 0.12); CITY.foot.push({ k: 'dorf', x0, x1, z0, z1, y0: gy, y1: gy + 1 }); for (const w of V.w) st(...w, w[4] ? [96, 158, 196] : [176, 166, 148], w[4] ? 0.07 : 0.09); for (const [k, a, b, t = 0] of V.h) { const [px, pz] = L(a, b); place(k, px, gy - 0.1, pz, (qu ? 0 : Math.PI / 2) + t * Math.PI / 2); } if (near < 140) for (const [k, a, b] of V.t) { const [px, pz] = L(a, b); wald(k, px, gy - 0.1, pz, a, 1, 1.1, 1); }
        continue; }
      const c = FC[Math.floor(hsh(id + 5) * FC.length)], c2 = c.map((v) => v * 0.9);
      quad(x0, gy - 0.12, z0, x1, z1, c, 0.12);
      if (near < 150 && q < 0.75) { if (q < 0.48) for (let z = z0 + 1.5; z < z1 - 1; z += 3) quad(x0 + 1, gy, z, x1 - 1, z + 1.25, c2, 0.06); else for (let x = x0 + 1.5; x < x1 - 1; x += 3) quad(x, gy, z0 + 1, x + 1.25, z1 - 1, c2, 0.06); }   // Ackerfurchen
      if (near < 140 && q > 0.3 && q < 0.7 && !gleis) for (let z = z0 + 2; z < z1 - 2; z += 4) place('hecke', x0 - 0.9, gy - 0.1, z, 0);   // Hecke am Feldrand
      if (near < 150 && q >= 0.75 && q < 0.86 && !gleis) for (let k = 0; k < 4; k++) { const hx = Math.round(x0 + 4 + hsh(id + k) * 20), hz = Math.round(z0 + 4 + hsh(id + k * 3.1) * 14); quad(hx, gy, hz, hx + 2, hz + 1.5, [226, 190, 92], 1.5); }   // Heuballen
    }
    CITY.far = far;
    { const g = gebirge({ W, D, G: gy, cell: MOBILE ? 10 : 6, hsh, hell: 1 }); if (winter.saison() && winter.menge() > 0.1) for (let o = 12; o < g.a.length; o += 16) { const r = g.a[o], q = g.a[o + 1], b = g.a[o + 2]; if (q > r * 1.05 && q > b) { const l = 0.3 * r + 0.55 * q + 0.15 * b; g.a[o] = r * 0.35 + (118 + l * 0.42) * 0.65; g.a[o + 1] = q * 0.35 + (130 + l * 0.42) * 0.65; g.a[o + 2] = b * 0.35 + (146 + l * 0.42) * 0.65; } } out.push([g.a, g.b]);   // bereifte Hänge im Winter
      nv += g.n; for (const [x, y, z, q] of g.baum) if (!MOBILE || q > 0.5) wald('tree_p', x, y, z, 0, 1.5 + q, 1.6 + q, 1.5 + q); }   // 5.2: Gebirge aus Stufen mit Graten, Fels und Schnee
    for (let i = 0; i < 4; i++) {   // Windräder am Horizont (Rotor dreht sich, siehe cityDraw)
      const o = 105 + i * 9, L = ringLen(o); let x = 0, z = 0; for (let v = 0; v < 8; v++) { [x, z] = ringPos(o, L * (0.12 + i * 0.25 + v * 0.03)); if (!CITY.foot.some((f) => /^(dorf|fern_|tunnel)/.test(f.k) && x > f.x0 - 5 && x < f.x1 + 5 && z > f.z0 - 5 && z < f.z1 + 5)) break; } const yaw = Math.atan2(W / 2 - x, D / 2 - z) + [-0.75, 0.5, 0.95, -0.35][i], q = [1, 0.82, 1.14, 0.92][i];   // jedes steht anders und ist anders gebaut
      if (CITY.foot.some((f) => f.k === 'basis' && x > f.x0 - 12 && x < f.x1 + 12 && z > f.z0 - 12 && z < f.z1 + 12)) continue;
      place(i % 2 ? 'turbine2' : 'turbine', x, gy - 0.1, z, yaw, q, q, q); CITY.rotors.push({ x: Math.round(x * 4) / 4 + Math.sin(yaw) * 1.7 * q, y: gy - 0.1 + 28.25 * q, z: Math.round(z * 4) / 4 + Math.cos(yaw) * 1.7 * q, yaw, q, sp: [0.9, 1.25, 0.7, 1.05][i], ph: i * 1.3 });
    }
    for (const [x, z, k] of CITY.far) placeFree(['tree_g', 'tree_r', 'tree_p'][k % 3], x, gy - 0.1, z, k, 1, 1, 1, true);
    for (let i = 0, n = MOBILE ? 8 : 26; i < n; i++) { const o = 64 + hsh(i * 7.3) * 26, L = ringLen(o), [x, z] = ringPos(o, (i + hsh(i * 3.1) * 0.7) / n * L); placeFree(['huegel_a', 'huegel_b', 'huegel_c'][i % 3], x, gy - 0.1, z, Math.floor(hsh(i) * 4) * 1.5708, 1, 1, 1, true); }   // sanfte Hügel im Umland
    const NT = MOBILE ? 110 : 320, TK = ['tree_r', 'tree_o', 'tree_p', 'tree_g', 'tree_p', 'tree_r', 'tree_a', 'bush'];   // Waldgürtel rund um die Stadt
    for (let i = 0; i < NT; i++) { const o = 58 + hsh(i * 1.37) * 34, L = ringLen(o), [x, z] = ringPos(o, hsh(i * 2.71) * L); const sc = 0.9 + hsh(i * 4.1) * 0.8; placeFree(TK[i % 8], x, gy - 0.1, z, hsh(i) * 6, sc, sc * (0.9 + hsh(i * 5.3) * 0.4), sc, true); }

    // Gebäude: eine Reihe an jeder Seite (Front zum Grundstück), dahinter eine zweite Reihe für die Silhouette
    const HS = Array.from({ length: 16 }, (_, i) => 'f_h' + String(i + 1).padStart(2, '0')), BLD = [...HS, 'b_cafe', 'b_wohn'], BACK = [...HS.filter((k) => !EINB[k]), 'b_tower'], used = {};
    const nextHouse = (row) => { const L = row ? BACK : BLD, h0 = Math.floor(hsh(++hi) * 97); let b = null, m = 1e9; for (let q = 0; q < L.length; q++) { const k = L[(h0 + q * 7) % L.length], u = (used[k] || 0) * 10 + (EINB[k] && used[k] ? 1e6 : 0) + (k === 'b_cafe' || k === 'b_wohn' ? (used[k] ? 1e6 : k === 'b_wohn' ? -1 : 0) : k === 'b_tower' ? 3 + (used[k] ? 9 : 0) : 0); if (u < m) { m = u; b = k; } } return b; };   // immer das am seltensten benutzte Haus
    const sides = [{ yaw: 0, len: W, pos: (u, d) => [u, -d] }, { yaw: Math.PI, len: W, pos: (u, d) => [W - u, D + d] }, { yaw: Math.PI / 2, len: D, pos: (u, d) => [-d, D - u] }, { yaw: -Math.PI / 2, len: D, pos: (u, d) => [W + d, u] }];
    const wOf = (k) => { const b = CITY.idx[k].b; return b[3] - b[0]; };
    // Sondergebäude der vorderen Reihe: Seite 1 = Laden (Story) + Pommes, 0 = Klinik, 2 = Burger + Apotheke, 3 = Baustelle
    const SPEC = [[['b_fin', 0.16], ['b_hosp', 0.5], ['b_bau', 0.84]], [['shop', 0.5], ['b_fries', 0.82]], [['b_burger', 0.3], ['b_drug', 0.72]], [['site', 0.5]]];
    let hi = 0, last = '';
    sides.forEach((sd, si) => {
      for (const row of MOBILE ? [0] : [0, 1]) {   // Handy: nur die vordere Häuserreihe (Leistung)
        const d0 = row ? 44.2 : Z.front, dreh = row ? Math.PI : 0;   // 5.1: die hintere Reihe schaut zur äußeren Straße
        for (const [u0, u1] of [[1.5, sd.len - 1.5], ...(si < 2 && !row && (!MOBILE || si === 1) ? [[-45.5, -16], [sd.len + 16, sd.len + 45.5]].slice(MOBILE ? 1 : 0) : [])]) {
        let u = u0; const corner = u0 !== 1.5;
        const spec = corner && si === 1 && u0 > 0 ? [{ k: 'b_post', c: sd.len + 24.5, w: wOf('b_post') }] : row || corner ? [] : SPEC[si].map(([k, f]) => ({ k, c: sd.len * f, w: k === 'site' ? 19.6 : wOf(k) }));
        while (u < u1) {
          const LS = row ? BACK : BLD; let k = nextHouse(row);
          const nx = spec.filter((q) => !q.done).sort((a, b) => a.c - b.c)[0], lim = nx ? nx.c - nx.w / 2 - 0.8 : u1;   // nächster fester Platz
          for (let q = 0, a = LS.indexOf(k); q < LS.length && (u + wOf(k) > lim || k === last || ((ROOMK[k] || EINB[k]) && used[k])); q++) k = LS[(a + q * 5 + 1) % LS.length];
          if (!nx && u + wOf(k) > lim) break; last = k; if (!(nx && u + wOf(k) > lim)) used[k] = (used[k] || 0) + 1;
          const w = wOf(k);
          const sp = nx && u + w > lim ? nx : null;
          if (sp) {
            sp.done = true; const [sx, sz] = sd.pos(sp.c, d0);
            if (sp.k === 'shop') { place('shop', sx, gy, sz, sd.yaw); CITY.shopT = { x: sx, z: sz, yaw: sd.yaw }; CITY.door = sd.pos(sp.c - 4, 12.5); CITY.doorLat = Z.front - 12.5 + 0.45;   // bis durch die Tür
              const [q0x, q0z] = sd.pos(sp.c - 4.9, Z.walk), [q1x, q1z] = sd.pos(sp.c - 3.1, Z.front); quad(Math.min(q0x, q1x), gy, Math.min(q0z, q1z), Math.max(q0x, q1x), Math.max(q0z, q1z), [214, 204, 178], 0.03); }
            else if (sp.k === 'site') { doorsU[si].push([sp.c, 'site']);   // Baustelle: Erdboden, Rohbau, Kran, Bauzaun
              const [ax, az] = sd.pos(sp.c - 8, Z.walk + 0.2), [bx, bz] = sd.pos(sp.c + 8, Z.front + 11);
              quad(Math.min(ax, bx), gy - 0.04, Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), [156, 118, 82], 0.08);
              baustelle.bau({ place }, { sd, c: sp.c, Z, gy });
            } else {
              place(sp.k, sx, gy, sz, sd.yaw);
              const du = sp.c + dOf(sp.k), [q0x, q0z] = sd.pos(du - 0.9, Z.walk), [q1x, q1z] = sd.pos(du + 0.9, Z.front); quad(Math.min(q0x, q1x), gy, Math.min(q0z, q1z), Math.max(q0x, q1x), Math.max(q0z, q1z), [214, 204, 178], 0.03);
              if (!corner) doorsU[si].push([du, sp.k]); else CITY.postU = du;
            }
            u = sp.c + sp.w / 2 + 1.5; continue;
          }
          const [x, z] = sd.pos(u + w / 2, d0); place(k, x, gy, z, sd.yaw + dreh); haustuer(k, x, z, sd.yaw + dreh);
          if (row) { const du = u + w / 2 - dOf(k), a = sd.pos(du - 0.9, 44.2), b = sd.pos(du + 0.9, 47); quad(Math.min(a[0], b[0]), gy, Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [214, 204, 178], 0.03); for (const o of [-2.2, 2.2]) { const [bx, bz] = sd.pos(du + o, 45.4); CITY.busch.push([bx, bz, u + o]); } }
          if (!row) {   // Vorgarten: Weg zur Tür und Büsche
            const du = u + w / 2 + dOf(k), [p0x, p0z] = sd.pos(du - 0.9, Z.walk), [p1x, p1z] = sd.pos(du + 0.9, Z.front); if (!corner) doorsU[si].push([du, k]); else if (si === 1 && u0 > 0) CITY.corner.push(du);
            quad(Math.min(p0x, p1x), gy, Math.min(p0z, p1z), Math.max(p0x, p1x), Math.max(p0z, p1z), [214, 204, 178], 0.03);
            CITY.yard.push([sd, si, u, w, hi]);
          }
          u += w + 1.2 + hsh(hi + 3) * 1.5;
        } }
      }
    });
    for (const [bx, bz, q] of CITY.busch) placeFree('bush', bx, gy, bz, hsh(q) * 6, 0.75, 0.8, 0.75);
    CITY.homesOf = (si) => { const sd = sides[si]; return doorsU[si].filter(([, k]) => !/^(shop|site|b_bau|b_fin)/.test(k)).map(([u]) => { const [x, z] = sd.pos(u, 12.5); return { s: ringS(12.5, x, z), pts: [sd.pos(u, 14.2), sd.pos(u, Z.front + 0.35)] }; }); };
    sides.forEach((sd, si) => { for (const [du, k] of doorsU[si]) if (k === 'b_burger' || k === 'b_fries' || k === 'b_cafe' || k === 'b_drug') { const [x, z] = sd.pos(du, 12.5); CITY.gast.push({ k, si, s: ringS(12.5, x, z), way: [sd.pos(du, 14.2), sd.pos(du, Z.front - 0.7)], homes: CITY.homesOf(si).filter((q) => Math.hypot(q.pts[1][0] - sd.pos(du, Z.front - 0.1)[0], q.pts[1][1] - sd.pos(du, Z.front - 0.1)[1]) > 1) }); } });
    if (CITY.rooms.b_post && CITY.postU) {   // Post: Kunden kommen aus den Häusern desselben Blocks
      const sd = sides[1], c = sd.len + 24.5, F = Z.front, o = 1002, du = CITY.postU, L = (x, z) => sd.pos(c + x, F - z), rs = (u) => { const [x, z] = sd.pos(u, 12.5); return ringS(o, x, z); };
      CITY.post = { o, s: rs(du), way: [sd.pos(du, 14.2), sd.pos(du, F - 0.6), sd.pos(du, F + 1)], homes: CITY.corner.map((u) => ({ s: rs(u), pts: [sd.pos(u, 14.2), sd.pos(u, F - 0.1)] })), spots: [[[-2.9, -3.4], [-2.0, -4.5]], [[-2.9, -3.4], [0.5, -3.4], [0.5, -4.5]], [[-2.9, -3.4], [3.3, -3.4], [3.3, -4.5]]].map((p) => ({ pts: p.map(([x, z]) => L(x, z)), by: null })) };
    }
    for (const e of CITY.net.edges) if (e.linie) sides.forEach((sd, si) => { for (const h of CITY.homesOf(si)) { const p = h.pts[1], d = (p[0] - e.a.x) * e.dx + (p[1] - e.a.z) * e.dz - e.s0, lat = (p[0] - e.a.x) * e.rx + (p[1] - e.a.z) * e.rz; if (d < 9 || d > e.L - 9 || lat < 8 || lat > 13 || (e.zeb && Math.abs(d - e.zeb.d) < 10)) continue; CITY.drops.push({ e, d, r: [e.rx, e.rz], pts: h.pts }); } });   // Haustüren für die Post
    sides.forEach((sd, si) => {   // U-Bahn-Eingänge zuerst: sie brauchen den meisten Platz
      const T = doorsU[si].map(([q]) => sd.pos(q, 16)), st = bahn.eingang(si, sd, (x0, z0, x1, z1) => !T.some(([x, z]) => x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2) && !CITY.foot.some((f) => f.y0 < gy + 3 && x1 > f.x0 && x0 < f.x1 && z1 > f.z0 && z0 < f.z1) && !CITY.net.road(x0, z0) && !CITY.net.road(x1, z1) && !CITY.net.road(x0, z1) && !CITY.net.road(x1, z0) && !CITY.net.zebras.some((q) => q.x > x0 - 3 && q.x < x1 + 3 && q.z > z0 - 8 && q.z < z1 + 8));
      if (st) { const s = bahn.ein[bahn.ein.length - 1], a = bahn.lok(s.i, s.ue - s.r * 0.6, 14.3), b = bahn.lok(s.i, s.ue + s.r * 7.3, 17.4); CITY.foot.push({ k: 'eingang', x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), y0: gy, y1: gy + 3 });
        const c = bahn.lok(s.i, s.ue - s.r * 1.4, 15.6), d = bahn.lok(s.i, s.ue + s.r * 7.3, 18.4); CITY.foot.push({ k: 'pflaster', x0: Math.min(c[0], d[0]), x1: Math.max(c[0], d[0]), z0: Math.min(c[1], d[1]), z1: Math.max(c[1], d[1]), y0: gy - 0.5, y1: gy + 0.25 }); }   // auf dem Steinpflaster wächst nichts
    });
    sides.forEach((sd, si) => {   // Deko erst, wenn alle Häuser stehen – dann kann nichts mehr hineinragen
      for (const [, , u, w, h] of CITY.yard.filter((q) => q[1] === si)) {   // Vorgarten-Büsche neben dem Weg
        for (const dx of [1.3, w - 1.3]) if (hsh(h + dx) < 0.7 && !doorsU[si].some(([q]) => Math.abs(q - u - dx) < 1.6)) { const [bx, bz] = sd.pos(u + dx, Z.front - 1.0); placeFree('bush', bx, gy, bz, hsh(h + dx * 3) * 6, 0.7, 0.8, 0.7); }
      }
      { const zuNah = (u, m) => doorsU[si].some(([q, k]) => Math.abs(q - u) < m || (ROOMK[k] && Math.abs(u - q - 3) < 6)); for (const [, , u, w, h] of CITY.yard.filter((q) => q[1] === si)) { const v = Math.floor(hsh(h * 2.3) * 4); if (v < 2) for (let q = u + 1.4; q < u + w - 1.2; q += 2.75) if (!zuNah(q, 2.5)) { const [a, b] = sd.pos(q, 16.15); placeFree('hecke52', a, gy, b, sd.yaw); } if (v > 0) for (const f of [0.18, 0.82]) if (!zuNah(u + w * f, 1.8)) { const [a, b] = sd.pos(u + w * f, 17.2); placeFree('strauch_' + 'abc'[(h + (f > 0.5 ? 1 : 0)) % 3], a, gy, b, hsh(h + f) * 6, 0.9, 0.9, 0.9); } } }
      const door = CITY.door && si === 1 ? sd.len / 2 - 4 : -99, blk = (u, m) => doorsU[si].some(([q, k]) => Math.abs(q - u) < m + (k === 'b_bau' || k === 'b_fin' ? 3 : k === 'site' ? 1 : 0));   // Wege zu den Türen bleiben frei
      for (const [du, k] of doorsU[si]) if (/^b_(burger|fries|cafe)$/.test(k)) for (const o of [3.4, -3.4, 5, -5, 7, -7, 9]) { const [bx, bz] = sd.pos(du + o, 14.7); if (!blk(du + o, 1) && placeFree('bin', bx, gy + 0.1, bz, sd.yaw)) break; }   // vor jedem Imbiss steht ein Mülleimer
      {   // Bushaltestelle: freie Stelle am Gehweg, nicht vor Türen und nicht am Zebrastreifen
        const e = CITY.net.edges.find((q) => q.linie && Math.sign(q.rx * 1.01 + q.rz) === Math.sign(sd.pos(0, 20)[0] - sd.pos(0, 0)[0] + sd.pos(0, 20)[1] - sd.pos(0, 0)[1]) && (Math.abs(q.rx) > 0.5) === (Math.abs(sd.yaw) > 1 && Math.abs(sd.yaw) < 2)), homes = CITY.homesOf(si);
        if (e && (si !== 0 || !MOBILE)) for (const f of [0.34, 0.4, 0.28, 0.62, 0.68, 0.74, 0.22]) {
          const d = e.L * f, [lx, lz] = e.pos(d), sx = lx + e.rx * 5.9, sz = lz + e.rz * 5.9, u = si === 0 ? sx : si === 1 ? W - sx : si === 2 ? D - sz : sz; if (blk(u, 3) || (e.zeb && Math.abs(d - e.zeb.d) < 9)) continue;
          if (!placeFree('halte', sx, gy + 0.1, sz, Math.atan2(-e.rx, -e.rz))) continue; placeFree('halt_schild', lx + e.rx * 4.9 + e.dx * 3.6, gy + 0.1, lz + e.rz * 4.9 + e.dz * 3.6, Math.atan2(-e.dx, -e.dz));
          CITY.halt.push({ x: Math.round(sx * 4) / 4, z: Math.round(sz * 4) / 4, yaw: Math.atan2(-e.rx, -e.rz) }); CITY.stops.push({ e, d, s: ringS(12.5, sx, sz), yaw: Math.atan2(-e.rx, -e.rz), homes, wait: [-1.7, -0.6, 0.5, 1.6, -2.6].map((o) => ({ x: lx + e.rx * 4.85 + e.dx * o, z: lz + e.rz * 4.85 + e.dz * o, by: null })) }); break;
        }
      }
      const glas = (u) => doorsU[si].some(([q, k]) => ROOMK[k] && Math.abs(u - (q - ROOMK[k].dx + (ROOMK[k].w[0] + ROOMK[k].w[1]) / 2)) < 4.4);   // freie Sicht durch die Schaufenster
      for (let u = 4; u < sd.len; u += 11) {   // Möbelstreifen: Laternen, Bänke, Mülleimer, Hydranten, Straßenbäume
        if (Math.abs(u - door) < 3) continue;
        const free = !blk(u, 1.2), free5 = !blk(u + 5, 1.7), free8 = !blk(u + 8, 1.7);
        for (const o of [0, -3, 3]) { const [mx, mz] = sd.pos(u + o, 11.5); if (lampeFrei(mx, mz) && placeFree('lamp', mx, gy + 0.1, mz, sd.yaw + Math.PI)) { CITY.pfosten.push({ x: mx, z: mz }); break; } }   // Laternen stehen am Bordstein, mit Abstand zu Zebrastreifen und Haltestellen
        const r = hsh(u * 3 + si);
        if (Math.abs(u + 5 - door) > 2.5 && free5) { const [bx, bz] = sd.pos(u + 5, 14.8), bk = r < 0.45 ? 'bench' : r < 0.6 ? 'bin' : r < 0.7 ? 'hydrant' : 'planter'; if (placeFree(bk, bx, gy + 0.1, bz, sd.yaw) && bk === 'bench') { const A = [-0.48, 0.48].map((o) => ({ s: ringS(12.5, ...sd.pos(u + 5 + o, 14.8)), pts: [sd.pos(u + 5 + o, 14.75)], yaw: sd.yaw })); A[0].mate = A[1]; A[1].mate = A[0]; for (const [k, v] of [[0, 1], [1, 0]]) { const dx = A[v].pts[0][0] - A[k].pts[0][0], dz = A[v].pts[0][1] - A[k].pts[0][1]; A[k].side = Math.sign(dx * Math.cos(sd.yaw) - dz * Math.sin(sd.yaw)) || 1; } CITY.poi.bench.push(...A); } }   // Bänke schauen zur Mine
        if (Math.abs(u + 8 - door) > 2.5 && free8 && !glas(u + 8)) { const [tx, tz] = sd.pos(u + 8, 15); if (placeFree(['tree_s', 'tree_s2', 'tree_k'][Math.floor(hsh(u + si) * 3)], tx, gy + 0.1, tz, hsh(u) * 6, 0.68, 0.8, 0.68)) place('baumscheibe', tx, gy + 0.09, tz, 0); }
      }
      const [gx, gz] = sd.pos(-6, 14.0); placeFree(['sign_30', 'sign_halt', 'sign_p', 'sign_acht'][si], gx, gy + 0.1, gz, sd.yaw + Math.PI); { const [hx, hz] = sd.pos(sd.len + 5, 14.0); placeFree(['sign_weg', 'sign_vor', 'sign_fuss', 'sign_ein'][si], hx, gy + 0.1, hz, sd.yaw + Math.PI); }
      for (let u = -6; u < sd.len + 6; u += 4.5) {   // Hinterhöfe zwischen den Häuserreihen
        if (hsh(u * 1.7 + si * 13) < 0.6) { const [hx, hz] = sd.pos(u, Z.front + 13.5 + hsh(u + si) * 1.4); placeFree(['tree_b', 'tree_s2', 'bush', 'tree_p', 'tree_k'][Math.floor(hsh(u * 3.1) * 5)], hx, gy, hz, hsh(u) * 6, 0.8, 0.9 + hsh(u + 6) * 0.4, 0.8); }
      }
    });
    // 3.0: Ampeln an den Ecken, Gullys, Baustellen-Hütchen, Lore am Laden, Imbiss, Bushaltestelle, Werbetafel, Kisten
    sides.forEach((sd, si) => {
      const L = sd.len, at = (k, u, d, y = 0.1, turn = Math.PI) => { const [x, z] = sd.pos(u, d); return placeFree(k, x, gy + y, z, sd.yaw + turn); };

      const pick = (list, f, d) => { for (let q = 0; q < 14; q++) if (at(list, L * f + q * 1.1, d)) return; };
      if (si === 0) pick('briefkasten', 0.7, 14.6);
      if (si === 1) { pick('lore', 0.6, 16.9); for (let q = 0; q < 14; q++) { const u = L * 0.66 + q * 1.1; if (doorsU[si].some(([d, k]) => /^b_(burger|fries|cafe)$/.test(k) && Math.abs(d - u - 0.6) < 5.5)) continue; if (at('kiste', u, 16.6)) { at('kiste', u + 1.25, 16.6); break; } } }   // Kisten stehen als Paar statt einzeln verstreut
      if (si === 3) for (let q = 0; q < 5; q++) at('huetchen', L / 2 - 7 + q * 3.4, 15.1);
    });
    // 3.1: Orte für die Tagesabläufe der Bewohner (s = Stelle am Gehweg, pts = Weg vom Gehweg zum Ziel)
    sides.forEach((sd, si) => {
      const P = CITY.poi, way = (u, d) => sd.pos(u, d), at = (u) => { const [x, z] = way(u, 12.5); return ringS(12.5, x, z); };
      for (const [u, k] of doorsU[si]) {
        if (k === 'site') { for (const o of [-4.2, -1.6, 1.6, 4.2]) P.site.push({ s: at(u), pts: [way(u + o * 0.15, 14.4), way(u + o * 0.2, 16.7), way(u + o, 17.1)], yaw: sd.yaw + Math.PI }); continue; }   // durch die Lücke im Bauzaun
        const e = { k, s: at(u), pts: [way(u, 14.2), way(u, Z.front + (/^b_(bau|fin|hosp)/.test(k) ? -0.1 : 0.35))], yaw: sd.yaw + Math.PI };
        if (k === 'b_bau' || k === 'b_fin') { CITY.off[k.slice(2)] = e; P.work.push(e); }
        else if (k === 'b_burger' || k === 'b_fries' || k === 'b_cafe') { P.work.push(e); for (const o of k === 'b_cafe' ? [-1.7] : [-2.6, 2.4]) P.food.push({ s: at(u + o), pts: [way(u + o, 16.2)], yaw: sd.yaw + (o < 0 ? 0.5 : -0.5) }); }
        else if (k === 'b_hosp' || k === 'b_drug' || /brick|tower/.test(k)) P.work.push(e); else P.home.push(e);
      }
      if (si === 1 && CITY.door) { const u = sd.len * 0.5 - 4; const c = sd.len / 2, F = Z.front, w0 = [way(u, 14.2), way(u, F - 0.6), way(u, F + 1.1)];
        P.shop = [{ s: at(u), pts: [...w0, way(c + 0.2, F + 1.05)], yaw: sd.yaw + Math.PI }, { s: at(u), pts: [...w0, way(c + 2, F + 1.05)], yaw: sd.yaw + Math.PI }, { s: at(u), pts: [...w0, way(c - 4.6, F + 4.8)], yaw: sd.yaw - Math.PI / 2 }]; }   // Kunden stöbern sichtbar im Laden }
    });
    for (const k of ['food', 'site', 'work', 'home']) CITY.poi[k] = CITY.poi[k].filter((q) => { let a = ringPos(12.5, q.s); for (const e of q.pts.map((v) => (k === 'work' || k === 'home' ? [v[0], v[1]] : v))) { for (let t = 0; t <= 1; t += 0.1) { const x = a[0] + (e[0] - a[0]) * t, z = a[1] + (e[1] - a[1]) * t; if (CITY.foot.some((f) => !/^(b_|f_|shop|site|kran|bau|crane|cloud|pflaster)/.test(f.k) && x > f.x0 - 0.2 && x < f.x1 + 0.2 && z > f.z0 - 0.2 && z < f.z1 + 0.2 && f.y0 < gy + 1.5)) return false; } a = e; } return true; });   // nur Wege, auf denen nichts steht
    for (const e of CITY.net.edges) {   // Ampeln: rechts an jeder Haltelinie, Blick zum Verkehr
      if (!e.b.lit) continue; const d = e.s0 + e.L + 0.2, x = e.a.x + e.dx * d + e.rx * 4.6, z = e.a.z + e.dz * d + e.rz * 4.6, yaw = Math.atan2(-e.dx, -e.dz);
      place('ampel', x, gy + 0.1, z, yaw); CITY.lamps.push({ n: e.b, ax: e.dx ? 'x' : 'z', x: Math.round(x * 4) / 4 - e.dx * 0.26, z: Math.round(z * 4) / 4 - e.dz * 0.26, w: e.dx ? 0.05 : 0.22, d: e.dx ? 0.22 : 0.05 });
    }
    {   // 5.7: Fußgängerampeln an beiden Enden jeder Furt (rechts am Mast der Autoampel, links mit eigenem Mast), Blick über die Straße; Schilder am Zebrastreifen
      const r4 = (v) => Math.round(v * 4) / 4;
      for (const q of CITY.net.zebras) for (const sg of [-1, 1]) { const px = -q.dz * sg, pz = q.dx * sg;   // zur anderen Straßenseite zeigt (-px, -pz)
        if (!q.n) { place('schild_fgu', q.x + px * 4.6 + q.dx * 2 * sg, gy + 0.1, q.z + pz * 4.6 + q.dz * 2 * sg, Math.atan2(q.dx, q.dz)); continue; }
        const amp = CITY.net.edges.find((e) => e.b === q.n && e.dx === -q.dx && e.dz === -q.dz && e.rx * px + e.rz * pz > 0.5), al = amp ? 8 : 7.5, x = q.n.x + q.dx * al + px * 4.6, z = q.n.z + q.dz * al + pz * 4.6, X = r4(x), Z = r4(z);
        place(amp ? 'fg_kopf' : 'fg_ampel', x, gy + 0.1, z, Math.atan2(-px, -pz)); CITY.fgl.push({ q, x: X - px * 0.31, z: Z - pz * 0.31, w: px ? 0.05 : 0.22, d: px ? 0.22 : 0.05 }); }
    }
    for (const e of CITY.net.edges) if (e.a.lit && !e.b.lit) for (let d = 9; d < e.L; d += 9) for (const sg of [-1, 1]) {   // Seitenstraßen: Bäume und Laternen am Rasenrand
      const x = e.a.x + e.dx * (e.s0 + d) + e.rx * sg * 8.1, z = e.a.z + e.dz * (e.s0 + d) + e.rz * sg * 8.1, lx = x - e.rx * sg * 3.6, lz = z - e.rz * sg * 3.6; if (d % 18 === 9) { if (lampeFrei(lx, lz)) placeFree('lamp', lx, gy + 0.1, lz, Math.atan2(-e.rx * sg, -e.rz * sg)); } else placeFree(['tree_s', 'tree_s2'][sg > 0 ? 1 : 0], x, gy, z, 0);
    }
    bahn.bau(); winter.bau({ place, placeFree, sides, gy }); sturz.bau({ place, placeFree, sides, doorsU, gy, Z });   // Operation Steuersturz: Verstecke, Propaganda, Kontrollpunkte
    CITY.birds = Array.from({ length: MOBILE ? 1 : 3 }, (_, i) => ({ a: hsh(i * 3.7) * 6.283, off: (hsh(i * 1.9) - 0.5) * 70, y: 24 + hsh(i * 7.7) * 10, sp: 11 + hsh(i * 2.3) * 4, per: 85 + i * 23, t0: 20 + i * 31, ph: i * 1.7 }));   // jeder kommt alle 1,5–2 Minuten einmal vorbei
    for (let i = 0, n = !DETAIL ? 26 : MOBILE ? 40 : 130; i < n; i++) {   // Blumen in Vorgärten, Höfen und Parks
      const o = 15.7 + hsh(i * 6.7) * (i % 3 ? 2.4 : 18), [x, z] = ringPos(o, hsh(i * 8.3) * ringLen(o)); if (!(winter.saison() && winter.menge() > 0.1)) placeFree('flower', x, gy, z, i);
    }
    CITY.clouds = []; for (let i = 0; i < 14; i++) CITY.clouds.push({ yaw: (i % 4) * 1.5708, sy: 0.8 + hsh(i * 9.1) * 0.7, sz: 0.8 + hsh(i * 6.3) * 0.6, v: 0.0028 + hsh(i * 4.7) * 0.0016, k: 'cloud' + (1 + i % 3), a: i / 14 * 6.283 + hsh(i) * 0.3, r: Math.max(W, D) / 2 + 95 + hsh(i * 2.2) * 70, y: 26 + hsh(i * 5.1) * 26, s: 1 + hsh(i * 3.9) * 0.9 });
    for (const q of winter.dachschnee([...cast, ...shade.filter((e) => /_d$/.test(e[1].k))], gy)) { out.push(q); nv += q[0].length / 16; }
    const all = new Uint8Array(nv * 16); let off = 0;
    // Nach Feldern (40 × 40 Blöcke) sortiert ablegen: cityStatic zeichnet nur Felder, die im Bild sind. Schattenwerfer liegen vorn.
    const cellOf = (b) => (b.x1 - b.x0 > 60 || b.z1 - b.z0 > 60 ? 'groß' : Math.floor((b.x0 + b.x1) / 80) + ',' + Math.floor((b.z0 + b.z1) / 80)), cells = [];
    const merk = (a) => { if (a.T) { a.T.o = off / 16; a.T.n = a.length / 16; } };   // 7.1: jedes Teil merkt sich seinen Platz im Puffer (für Schäden)
    for (const [a] of shade) { merk(a); all.set(a, off); off += a.length; }
    const klein = (b) => b.x1 - b.x0 < 2.6 && b.z1 - b.z0 < 2.6 && b.y1 - b.y0 < 3.2;   // Kleinkram liegt in eigenen Feldern und wird nur in der Nähe gezeichnet
    for (const [L, fein] of [[cast.filter((q) => !klein(q[1])), 0], [cast.filter((q) => klein(q[1])), 1], [out.filter((q) => !klein(q[1])), 0], [out.filter((q) => klein(q[1])), 1]]) {
      const M = new Map(); for (const q of L) { const k = cellOf(q[1]); if (!M.has(k)) M.set(k, []); M.get(k).push(q); }
      for (const l of M.values()) { const c = { fein, o: off / 16, n: 0, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; for (const [a, b] of l) { merk(a); all.set(a, off); off += a.length; c.b = [Math.min(c.b[0], b.x0), Math.min(c.b[1], b.y0), Math.min(c.b[2], b.z0), Math.max(c.b[3], b.x1), Math.max(c.b[4], b.y1), Math.max(c.b[5], b.z1)]; } c.n = off / 16 - c.o; cells.push(c); }
    }
    if (!CITY.st) { CITY.st = { vbo: gl.createBuffer(), vao: gl.createVertexArray(), n: 0 }; }
    gl.bindVertexArray(CITY.st.vao); gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW); cityAttribs(); gl.bindVertexArray(null);
    CITY.st.n = nv; CITY.st.ns = ns + nsh; CITY.st.sh = nsh; CITY.st.cells = cells; SH.dirty = true;
    { const m = MOBILE ? 68 : 98, n = MOBILE ? 512 : 640; LM.x = LM.z = -m; LM.span = Math.max(W, D) + 2 * m; LM.n = n; if (!LM.tex) LM.tex = gl.createTexture(); lichtKarte(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, LM.tex);
      for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.activeTexture(gl.TEXTURE0); }
    if (!GRAS.p) GRAS.p = grasProg(gl, prog, GLSL_SH); grasBau(gl, GRAS, { n: MOBILE ? 1300 : DETAIL ? 7600 : 4600, W, D, G: gy, surf, foot: CITY.foot, corn: CITY.corn, rnd: hsh });
    citySpawn();
  }
  function lichtKarte() { if (!LM.tex || !LM.n) return; const s = winter.stufe(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, LM.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LM.n, LM.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, lightMap(LM.n, LM.x, LM.z, LM.span, CITY.spots.filter((q) => !(q.st > s)), CITY.innen)); gl.activeTexture(gl.TEXTURE0); }
  // ---------- Autos und Passanten ----------
  const CARC = [[0.78, 0.12, 0.14], [0.13, 0.32, 0.62], [0.92, 0.92, 0.9], [0.12, 0.12, 0.14], [0.95, 0.7, 0.15], [0.2, 0.52, 0.3], [0.55, 0.58, 0.62]];
  const SKINS3 = [[0.96, 0.82, 0.7], [0.86, 0.66, 0.5], [0.66, 0.46, 0.32], [0.42, 0.28, 0.2], [0.98, 0.86, 0.76]];
  const CHAIRS = [[0.12, 0.09, 0.07], [0.35, 0.22, 0.12], [0.72, 0.55, 0.3], [0.85, 0.82, 0.78], [0.55, 0.18, 0.1]];
  const TOPS = [[0.85, 0.25, 0.25], [0.2, 0.45, 0.8], [0.95, 0.85, 0.3], [0.25, 0.6, 0.4], [0.9, 0.9, 0.88], [0.4, 0.3, 0.6], [0.95, 0.55, 0.2], [0.3, 0.32, 0.36]];
  const BOTS = [[0.15, 0.2, 0.35], [0.25, 0.25, 0.28], [0.45, 0.35, 0.25], [0.12, 0.12, 0.14], [0.55, 0.55, 0.6]];
  const cpick = (a) => a[Math.floor(Math.random() * a.length)];
  function newLook() {
    const body = Math.random(), bt = body < 0.45 ? 'p_torso_slim' : body < 0.8 ? 'p_torso_broad' : 'p_torso_dress';
    const hair = bt === 'p_torso_dress' ? cpick(['p_hair_long', 'p_hair_bun']) : cpick(['p_hair_short', 'p_hair_short', 'p_hair_long', 'p_hair_bun', 'p_cap']);
    const kalt = CITY.idx && CITY.idx.x_schippe && winter.menge() > 0.1, warm = () => cpick(['a', 'b', 'c']);
    const acc = []; if (kalt && Math.random() < 0.55) acc.push('x_schal_' + warm()); if (Math.random() < 0.2) acc.push('p_backpack'); if (Math.random() < 0.15) acc.push('p_glasses');
    return { body: bt, hair, ...(kalt && Math.random() < 0.45 ? { hair: null, hat: 'x_bommel_' + warm() } : {}), acc, bag: Math.random() < 0.18, h: 0.9 + Math.random() * 0.14, w: bt === 'p_torso_broad' ? 1.08 : 0.96, tint: [cpick(TOPS), cpick(BOTS), cpick(SKINS3), cpick(CHAIRS)] };
  }
  const tag = { spaet: () => 0, bisMorgen: () => 60, essenZu: () => false, zu: () => false };   // wird unten vom Alltag gefüllt
  let letzterKnall = null;
  const verhalten = createVerhalten({ R, CITY, kalt: () => winter.menge(), schneit: () => winter.fall, dunkel: () => DS.lamp > 0.4, spaet: () => tag.spaet() > 1, wesen: (p) => klatsch.person(p).wesen, knall: () => letzterKnall,
    musik: (x, z) => { const m = raeumen.musiker; if (!m || Math.hypot(m.x - x, m.z - z) > 9) return null; return m.spielt ? 'an' : R.time - m.aus < 5 ? 'aus' : null; } });
  const abbau = () => (R.oreTotal ? 1 - R.oreLeft / R.oreTotal : 0);
  const klatsch = createKlatsch({ CITY, R, S, kalt: () => winter.menge(), wetter: () => Math.max(0, winter.fall * 1.5 - 0.55), advent: () => winter.deko(), uhr: () => clockP(S.st.play || 0), lage: () => {   // was gerade gilt, nicht was einmal passiert ist
    const L = [{ k: 'geld' }, ...(bahn.ein.length ? [{ k: 'bahn' }] : [])], d = new Date(), m = d.getMonth(), t = d.getDate(); if (winter.menge() > 0.12) L.push({ k: 'schnee' }); if (winter.deko() && (m === 11 && t <= 27 || winter.erzwungen())) L.push({ k: 'advent' }); if (m === 11 && t > 26 || winter.wartet()) L.push({ k: 'silvester' });
    if (CITY.poi.site.length) L.push({ k: 'baustelle' }); if (S.sturz.dikt) L.push({ k: 'steuer' }); if (abbau() > 0.06) L.push({ k: 'mine' }); return L; } });
  const life = createLife({ V: () => verhalten, unten: () => untenSicht(), klatsch: () => klatsch, spaet: () => tag.spaet(), bisMorgen: () => tag.bisMorgen(), trupps: () => sturz.trupps.map((g) => g.m[0]).filter((c) => !c.hid), essenZu: () => tag.essenZu(), mood: () => [DS.lamp > 0.5 ? 'nacht' : null, S.sturz.dikt ? 'fin' : null, S.sturz.dikt ? 'bau' : null, DS.p > 0.6 && DS.p < 0.76 ? 'abend' : null].filter(Boolean), CITY, R, MOBILE, h, ringLen, ringPos, ringS, newLook, project, size: () => [W, D], view: () => [cw, chh], eye: () => cam.eye, layer: bubLayer, talk: () => TALK && !ov });
  const betrieb = createBetrieb({ V: () => verhalten, bahnSitz: (p) => bahn.platzNehmen(p), zu: (k) => tag.zu(k), spaet: () => tag.spaet(), CITY, R, MOBILE, newLook, ringLen, ringPos, ringS, say: (...a) => life.say(...a), size: () => [W, D], saveMuell: (l) => { (S.muell = S.muell || {})[S.mine] = l; }, loadMuell: () => (S.muell || {})[S.mine] || [], shopTalk: () => (VIS.cur && VIS.cur.st === 'in') || CITY.poi.shop.some((q) => q.by && q.by.act === 'browse') });
  const MRXK = { suit: true, hair: 'p_hair_short', hat: 'p_fedora', h: 1.04, w: 1, tint: [[0.1, 0.1, 0.12], [0.1, 0.1, 0.12], [0.88, 0.74, 0.64], [0.1, 0.08, 0.07]] };
  function titel(t, sub, cb) {   // kurze Einblendung: schwarz, Text, wieder auf
    const el = h('div.eb-titel', null, h('h2', { text: t }), h('p', { text: sub })); root.append(el); setTimeout(() => el.classList.add('on'), 40); sTone(110, 1.6, 'sawtooth', 0.05, 0.2, 55); sTone(82, 1.8, 'square', 0.03, 0.9);
    setTimeout(() => { cb(); }, 900); setTimeout(() => el.classList.remove('on'), 4200); setTimeout(() => el.remove(), 5000);
  }
  const follow = (o, d = 7) => { if (!R.look && !R.fol) R.lookC = { t: CT.t.slice(), yaw: CT.yaw, pitch: CT.pitch, dist: CT.dist }; R.look = null; R.fol = o; CT.vy = 0; CT.pitch = o.k ? 0.5 : 0.25; CT.dist = d; freiWinkel(o); root.querySelectorAll('.eb-back').forEach((e) => e.remove()); root.append(h('div.eb-back', null, h('b', { text: 'Zuschauen' }), h('button.eb-btn.gold', { text: 'Zurück', on: { click: () => lookEnd() } }))); };
  const sturz = createSturz({ CITY, R, S, MOBILE, betrieb, life, ringLen, ringPos, ringS, whoOf, MRXK: { ...MRXK, bag: false, acc: [] }, say: (...a) => life.say(...a), size: () => [W, D], DS: () => DS, eye: () => cam.eye, isle: () => ISLE, busy: () => storyBusy() || !!R.busy,
    pend: storyPend, save: () => save(), arrive: (w, cb) => cityArrive(w, cb), notify: storyNotify, nachJagd: () => kamp.nachJagd(), besuch: () => (VIS.cur ? VIS.cur.who : VIS.q.length ? VIS.q[0].who : null), gift, toast: (...a) => toast(...a), setGfx: (v) => setGfx(v), titel, rebuild: () => { if (CITY.ok) cityBuild(); }, follow, folgt: (o) => R.fol === o, lookEnd: () => lookEnd(), sTone, part });
  const baustelle = createBaustelle({ V: () => verhalten, CITY, R, S, MOBILE, betrieb, say: (...a) => life.say(...a), DS: () => DS, eye: () => cam.eye, seen: (...a) => seen(...a) });
  const basis = createBasis({ CITY, R, S, MOBILE, betrieb, say: (...a) => life.say(...a), size: () => [W, D], DS: () => DS, eye: () => cam.eye, seen: (...a) => seen(...a), part, ton: (...a) => sTone(...a) });
  const tiere = createTiere({ V: () => verhalten, CITY, R, MOBILE, betrieb, life, ringLen, ringPos, say: (...a) => life.say(...a), size: () => [W, D], DS: () => DS, eye: () => cam.eye, seen: (...a) => seen(...a), part, sicht: (d) => sicht(d), heli: () => basis.heli });
  const alltag = createAlltag({ stufe: () => winter.stufe(), V: () => verhalten, schnee: () => winter.menge(), CITY, R, S, MOBILE, betrieb, life, ringLen, ringPos, ringS, say: (...a) => life.say(...a), size: () => [W, D], DS: () => DS, eye: () => cam.eye, seen: (...a) => seen(...a), hsh, GRAS, surf: (x, z) => surf(W, D, x, z), ton: (f, d, w = 0) => { if (w < 70) sTone(f, d, 'triangle', 0.022 * (1 - w / 80)); } });
  Object.assign(tag, { spaet: alltag.spaet, bisMorgen: alltag.bisMorgen, essenZu: alltag.essenZu, zu: alltag.zu });
  function knall(v, d) {   // Feuerwerk: dumpfer Schlag, je nach Entfernung leiser und später
    if (!AC || S.mute) return; const t = AC.currentTime + d, src = AC.createBufferSource(), lp = AC.createBiquadFilter(), g = AC.createGain(); src.buffer = nbuf; lp.type = 'lowpass'; lp.frequency.setValueAtTime(500 + 2200 * v, t); lp.frequency.exponentialRampToValueAtTime(110, t + 0.7); env(g, t, 0.004, 0.34 * v, 0.75); src.connect(lp); lp.connect(g); g.connect(master); src.start(t); src.stop(t + 1); sTone(95, 0.4, 'sine', 0.22 * v, d, 36);
  }
  const winter = createWinter({ V: () => verhalten, CITY, R, S, MOBILE, gl, prog, hsh, betrieb, life, newLook, ringLen, ringPos, say: (...a) => life.say(...a), size: () => [W, D], DS: () => DS, eye: () => cam.eye, isle: () => ISLE, seen: (...a) => seen(...a), sTone, knall, vao0: VAO0W, karte: () => LM, fenster: Object.fromEntries(Object.entries(ROOMK).map(([k, q]) => [k, q.w])),
    uhr: () => clockP(S.st.play || 0), stelle: (p) => { S.st.play = (S.st.play || 0) + ((p - clockP(S.st.play || 0) + 1) % 1) * 600; }, save: () => save(), toast: (...a) => toast(...a), rebuild: () => { if (CITY.ok) cityBuild(); }, neujahr: () => klatsch.merke('neujahr'), schattenNeu: () => { SH.dirty = true; }, lichtNeu: () => { if (CITY.st) lichtKarte(); },
    titel: (t, sub) => { const el = h('div.eb-kap', null, h('h2', { text: t }), h('p', { text: sub })); root.append(el); setTimeout(() => el.classList.add('out'), 4600); setTimeout(() => el.remove(), 5300); },
    ansehen: () => storyNotify('Silvester in der Stadt', 'Schau dir das Feuerwerk an.', 'joel', () => { closeOv(); lookEnd(); CT.t = CT.home.slice(); CT.pitch = -0.02; CT.dist = Math.min(DMAX, W * 1.15); CT.vy = 0; }) });
  const raeumen = createRaeumen({ V: () => verhalten, eingaenge: () => bahn.ein.map((s) => s.schild), CITY, R, S, MOBILE, betrieb, winter, life, ringLen, ringPos, ringS, say: (...a) => life.say(...a), seen: (...a) => seen(...a), eye: () => cam.eye, part, spaet: () => tag.spaet() });
  const musik = createMusik({ CITY, S, MOBILE, ac: () => AC, master: () => master, aktiv: () => !ISLE && CITY.ok && winter.deko() && winter.deko2() > 0.3, silvester: () => !ISLE && winter.aktiv, ohr: () => [cam.eye[0] * 0.55 + cam.tg[0] * 0.45, cam.eye[1] * 0.55 + cam.tg[1] * 0.45, cam.eye[2] * 0.55 + cam.tg[2] * 0.45], rechts: () => cam.r, innen: () => (CITY.rooms && CITY.rooms[R.look] ? R.look : null),
    orte: () => { const O = [], y = CITY.G + 2, RM = (k, liste) => { const r = CITY.rooms[k]; if (r) O.push({ n: k, x: r.x - Math.sin(r.yaw) * 4, y, z: r.z - Math.cos(r.yaw) * 4, raum: k, art: 0, liste, zu: () => tag.zu(k) }); };
      RM('shop', ['laterne', 'wish', 'flocken', 'jingle']); RM('b_cafe', ['flocken', 'stille', 'laterne', 'tanne']); RM('b_post', ['tanne', 'joy', 'wish']);
      const M = CITY.markt.filter((q, i, a) => a.findIndex((e) => e[2] === q[2]) === i); M.forEach((q, i) => O.push({ n: 'markt' + i, x: q[0], y, z: q[1], art: 1, laut: 1.05, liste: i % 2 ? ['joy', 'deck', 'laterne', 'tanne'] : ['jingle', 'deck', 'stille', 'wish', 'joy'], zu: () => tag.spaet() > 1 })); const m = raeumen.musiker; if (m) O.push({ n: 'musikant', x: m.x, y, z: m.z, art: 2, laut: 1.1, liste: ['tanne', 'laterne', 'stille', 'deck', 'flocken'], zu: () => !m.spielt });
      (CITY.brunnen || []).slice(0, 2).forEach((q, i) => O.push({ n: 'silvester' + i, x: q[0], y, z: q[1], art: 3, modus: 'silv', laut: 1, liste: ['neujahr'] })); return O; } });
  const demo = createDemo({ CITY, R, S, MOBILE, betrieb, life, klatsch, ringLen, ringPos, ringS, say: (...a) => life.say(...a), eye: () => cam.eye, uhr: () => clockP(S.st.play || 0), spaet: () => tag.spaet(), wetter: () => Math.max(0, winter.fall * 1.5 - 0.55), gesperrt: () => CITY.net.alarm || sturz.jagd || winter.aktiv || VIS.cur || (S.kamp && S.sturz.dikt > 1), ton: (f, d, v, w) => sTone(f, d, 'triangle', v, w, f * 0.6) });
  const BOMBTXT = { std: ['den Knall', 'dem Knall'], mega: ['die Megabombe', 'der Megabombe'], bh: ['das schwarze Loch', 'dem schwarzen Loch'], quake: ['das Erdbeben', 'dem Erdbeben'], napalm: ['das Feuer', 'dem Feuer'], drill: ['den Bohrer', 'dem Bohrer'], laser: ['den Laser', 'dem Laser'], gift: ['die Wichtel', 'den Wichteln'] };
  let lageT = 0, lageA = null, lageV = 0;
  function lageSim(dt) {   // Ereignisse erkennen: Stau, Polizeikontrolle, Bauarbeiten; daraus wächst auch der Unmut
    if ((lageT += dt) < 3) return; const d = lageT; lageT = 0; const st = CITY.cars.filter((c) => !c.hid && !c.geparkt && c.v < 0.25); let voll = null; for (const c of st) if (st.filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < 16).length >= 4) voll = c;
    lageV = voll ? lageV + 1 : 0; if (lageV > 2) { klatsch.merke('stau', { x: voll.x, z: voll.z }); demo.mehr('verkehr', d / 160); } if (lageA !== null && alltag.stat.gestoppt > lageA) klatsch.merke('raser'); lageA = alltag.stat.gestoppt; if (CITY.poi.site.length && DS.lamp < 0.2) demo.mehr('bau', d / 1500); if (S.sturz.dikt) demo.mehr('papier', d / 1100); if (abbau() > 0.35) demo.mehr('natur', d / 1400);
  }
  const untenSicht = () => bahn.bereit() && CITY.ok && !ISLE && ((!!R.ich && (!!R.ich.u || !!R.ich.zug) && R.ich.y - CITY.G < -1.7) || (!!R.unten && !R.unten.oben) || (!!R.fol && !!R.fol.unt && R.fol.gy < -2.6));
  const bahn = createBahn({ V: () => verhalten, CITY, R, S, MOBILE, gl, m4, betrieb, ringS, ringPos, say: (...a) => life.say(...a), size: () => [W, D], spaet: () => tag.spaet(), homes: (si) => CITY.homesOf(si), attribs: () => cityAttribs(), sTone, ac: () => AC, nbuf: () => nbuf, master: () => master, eye: () => cam.eye, seen: (...a) => seen(...a), unten: () => untenSicht(), ansage: (a, b) => karte.ansage(a, b) });
  const karte = createBahnkarte({ root, bahn, R, CT, CITY, size: () => [W, D], sTone, au, toast: (...a) => toast(...a), offen: () => !ISLE && CITY.ok, schmal: () => MOBILE || cw < 760, quer: () => cw > chh });
  function untenDraw() {   // Blick unter die Erde: nur Stationen, Tunnel, Züge und Fahrgäste
    const u = PMg.u, eins = new Float32Array(12).fill(1), treppe = !!(R.ich && R.ich.u && R.ich.u.q.mund && R.ich.u.y > -5), himmel = treppe ? DS.fog : [0.05, 0.065, 0.1]; gl.clearColor(himmel[0], himmel[1], himmel[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(PMg.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uSun, [0.35, 0.8, 0.48]); gl.uniform3fv(u.uFog, [0.05, 0.065, 0.1]); gl.uniform2fv(u.uFogR, [cam.dist + 60, cam.dist + 260]); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uTint, [1, 1, 1]); gl.uniform1f(u.uX, 0); gl.uniform1f(u.uTime, R.time); gl.uniform3fv(u.uT, eins); shadowUniforms(PMg); gl.uniform1f(u.uSt, 0); gl.uniform1f(u.uSpec, 0); gl.uniform1f(u.uGla, 0); gl.uniform1f(u.uGl, 0); winter.uniforms(u); gl.uniform1f(u.uDk, 120); gl.uniform1f(u.uDet, 0.45); gl.uniform1f(u.uPx, 0); gl.uniformMatrix4fv(u.uM, false, m4.id());
    bahn.unterwelt(u, { cityPart, person: (p) => drawPerson(p, p) }); if (R.ich) spieler.zeichne(false); gl.uniform1f(u.uUnt, 0); gl.bindVertexArray(null); LED.draw(bahn.anzeigen(), { vp: cam.vp, eye: cam.eye, fog: [0.05, 0.065, 0.1], fogR: [cam.dist + 60, cam.dist + 260], zeit: R.time, p: DS.p, zu: tag.zu('b_drug'), bahn: bahn.texte() });
  }
  const CHIM = { b_small1: [2.5, 7, -4.5], b_small2: [2.5, 7, -4.5], b_town1: [2.5, 14.5, -5.4], b_town2: [2.5, 14.5, -5.4], b_cafe: [-3, 10.5, -5.5], b_burger: [3, 5.2, -6] };   // Schornsteine: hier steigt Rauch auf
  const KINDS = ['car_hatch', 'car_sedan', 'car_kombi', 'car_suv', 'car_van', 'car_pickup', 'car_sport'], hlOf = (k) => CITY.idx[k].b[5] - 0.06;
  const carKind = (i) => { const dk = S.sturz.dikt && { 0: 'car_police', 3: 'car_fin', 5: 'car_swat', 7: 'car_police', 8: 'car_fin' }[i], q = dk ? { k: dk, col: [1, 1, 1] } : i === 1 ? { k: 'car_taxi', col: [0.94, 0.88, 0.72] } : i === 4 ? { k: 'car_police', col: [0.16, 0.24, 0.46] } : i === 2 ? { k: 'car_post', col: [1, 1, 1] } : i === 9 ? { k: 'car_post2', col: [1, 1, 1] } : { k: i === 6 ? 'car_truck' : KINDS[(i * 3 + 1) % KINDS.length], col: cpick(CARC) }; q.hl = Math.max(2.1, hlOf(q.k)); return q; };
  function citySpawn() {
    const mob = typeof MOBILE !== 'undefined' && MOBILE;
    CITY.cars = []; CITY.peds = [];
    CITY.cars = spawnCars(CITY.net, mob ? 7 : 13, carKind);
    if (CITY.stops.length > 1) for (let i = 0; i < (mob ? 1 : 2); i++) addBus(CITY.net, CITY.cars, i, { k: 'bus', col: [1, 1, 1] });

    life.spawn(); betrieb.build(); sturz.start(); basis.start(); baustelle.start(); alltag.start(); tiere.start(); bahn.start(); winter.start(); raeumen.start(); klatsch.vergiss('demoplan');
    const old = CITY.walk; CITY.walk = []; for (const w of old) { if (!w.done && w.onEnd) w.onEnd(); w.done = true; }   // Story-Meldungen nie verlieren
  }
  function setGfx(v) {   // Grafik umschalten: ohne Stadt wird nichts von ihr gerechnet, gezeichnet oder geladen
    GFX = v; DETAIL = v === 'voll'; ISLE = v === 'ruhig'; lookEnd(); store.set('gErzDetail', v); SH.dirty = true;
    if (ISLE) { life.clear(); CITY.ok = false; const old = CITY.walk; CITY.walk = []; for (const w of old) { if (!w.done && w.onEnd) w.onEnd(); w.done = true; } } else if (CITY.raw) { CITY.ok = true; cityBuild(); } else cityLoad();
  }
  function citySim(dt) {
    if (!CITY.ok || !CITY.st) return;
    life.sim(dt, betrieb.acts); betrieb.sim(dt); sturz.sim(dt); basis.sim(dt); baustelle.sim(dt); alltag.sim(dt); tiere.sim(dt); winter.sim(dt); raeumen.sim(dt); bahn.sim(dt); musik.takt(dt); demo.sim(dt); lageSim(dt); spieler.sim(dt); fahndung.sim(dt); if (CITY.ok && CITY.st) spieler.ausweichen(); alltag.trennen(dt); life.redeSim(dt);
    for (const w of CITY.walk) {   // Story-Figuren (eigene Steuerung, unabhängig vom Passanten-System)
      if (w.done) continue; w.t += dt; if (w.stay) { w.v = 0; w.yaw += Math.atan2(Math.sin(CITY.rooms.shop.yaw + Math.PI - w.yaw), Math.cos(CITY.rooms.shop.yaw + Math.PI - w.yaw)) * Math.min(1, dt * 6); w.look = Math.sin(w.t * 0.6) * 0.4; continue; } if (w.t > 240) { w.done = true; if (w.onEnd) w.onEnd(); continue; }   // Sicherung: niemand bleibt ewig hängen
      let st = w.sp * dt;
      while (st > 0 && !w.done) {
        const tgt = w.path[w.i]; if (!tgt) { w.done = true; if (w.onEnd) w.onEnd(); break; }
        const dx = tgt[0] - w.x, dz = tgt[1] - w.z, d = Math.hypot(dx, dz), ax = w.x + dx / (d || 1) * 0.5, az = w.z + dz / (d || 1) * 0.5;
        if (!CITY.net.road(w.x, w.z) && CITY.net.road(ax, az) && !CITY.net.mayWalk(ax, az)) { w.wait = true; break; } w.wait = false;   // an der Ampel warten
        if (d > 1e-4) w.yaw = Math.atan2(dx, dz);
        if (d <= st) { w.x = tgt[0]; w.z = tgt[1]; w.i++; st -= d; } else { w.x += dx / d * st; w.z += dz / d * st; st = 0; }
      }
    }
    CITY.walk = CITY.walk.filter((w) => !w.done); alltag.bewegung(dt);
  }
  // ---------- Selbst durch die Stadt laufen (js/erzspieler.js) ----------
  const klang = createKlang({ ac: () => AC, ziel: () => master, stumm: () => S.mute, ohr: () => [cam.eye[0], cam.eye[2], R.ich ? R.ich.gier : cam.yaw + Math.PI] });   // echte Aufnahmen statt Piepstöne
  const motor = (v, gas = 0) => klang.dauer('ich', 'motor', v ? 0.16 + gas * 0.12 + v * 0.05 : 0, 0.7 + (v || 0) * 0.75 + gas * 0.08);
  const schrittTon = (v, schnee) => klang.eins(schnee ? 'schnee' : 'schritt', 4, { v: (schnee ? 0.3 : 0.24) * Math.min(1.5, 0.6 + v * 0.16) });
  const spieler = createSpieler({ f: () => fahndung, CITY, R, S, h, root, cv, cam, au, save, bahn: () => bahn, station: (k) => STATIONEN[k].n, isle: () => ISLE, touch: () => MOBILE || TAB || 'ontouchstart' in window, modell: (k) => { const a = CITY.idx[k]; return a ? CITY.raw.subarray(a.o * 16, (a.o + a.n) * 16) : null; }, solid, welt: () => ({ W, D }), welt2: (r, a, b) => betrieb.world(r, a, b), raum: (k) => ROOMK[k], lokal: (r, x, z) => { const s = Math.sin(r.yaw), k = Math.cos(r.yaw), a = x - r.x, b = z - r.z; return [a * k - b * s, a * s + b * k]; },
    toast: (...a) => toast(...a), ton: sTone, klang, motor, schrittTon, schnee: () => winter.menge(), salz: (x, z) => winter.am(x, z) >= 244, abdruck: (x, z) => winter.abdruck(x, z, 0.09), leute: () => betrieb.acts, schreck: (p, c) => life.react(p, 'run', 1.1, { x: c.x, z: c.z }), figur: (p) => drawPerson(p, p), offen: () => !!ov || !!root.querySelector('.eb-story, .eb-mmenu'), shop: () => openShop('bombs'), shopNah: (p) => { const r = CITY.rooms.shop; if (!r) return false; const q = betrieb.world(r, 0.4, -4.4); return Math.hypot(q[0] - p.x, q[1] - p.z) < 2.6; },
    start: () => { const r = CITY.rooms.shop, q = r ? betrieb.world(r, r.dx, 2.6) : [W / 2, D + 12.5]; return q; }, blick: () => { const r = CITY.rooms.shop; if (!r) return Math.PI; const a = betrieb.world(r, 0, 0), b = betrieb.world(r, 10, 1.5); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, zurueck: () => { CT.pitch = cam.pitch = 0.82; cam.dist = CT.dist = 80; CT.yaw = cam.yaw = 0.8; camReset(); },
    aussehen: () => ( { body: 'p_torso_slim', hair: 'x_haar_kurz', hat: 'x_bommel_a', acc: ['x_schal_a', 'p_backpack'], bag: false, h: 0.98, w: 1, tint: [[0.16, 0.38, 0.62], [0.2, 0.22, 0.3], [0.96, 0.82, 0.7], [0.36, 0.22, 0.12]] }) });
  // ---------- Fahndung, Rohbomben, Reparatur – nur beim Herumlaufen (js/erzfahndung.js) ----------
  const fahndung = createFahndung({ CITY, R, gl, m4, root, attribs: () => cityAttribs(), akteure: () => [...CITY.peds, ...betrieb.acts, ...CITY.walk], boden: (...a) => spieler.boden(...a), strahl: (...a) => spieler.strahl(...a), schiebe: (...a) => spieler.schiebe(...a), heim: () => spieler.heim(), toast: (...a) => toast(...a), klang, dunkel: () => DS.lamp, bereit: (...a) => spieler.bereit(...a), mine: (...a) => spieler.inMine(...a), part,
    say: (...a) => life.say(...a), schreck: (p, at) => life.react(p, 'run', 2.5 + Math.random() * 2, at), alarm: (...a) => cityAlarm(...a), newLook, figur: (p) => drawPerson(p, p), bahn: () => bahn, welt2: (r, a, b) => betrieb.world(r, a, b), raum: (k) => ROOMK[k], ringPos, ringS, ringLen, schatten: () => { SH.dirty = true; } });
  function cityAlarm(cx, cz, r, src) { if (r > 3) letzterKnall = { t: R.time, x: cx, z: cz }; if (CITY.ok && CITY.st) { if (r > 6 || BOMBTXT[src] && src !== 'std') { const b = BOMBTXT[src] || BOMBTXT.std; klatsch.merke('knall', { b: b[0], m: b[1], x: cx, z: cz }); } demo.mehr('laerm', r / 420 * (DS.lamp > 0.5 ? 2 : 1)); life.alarm(cx, cz, r, src); tiere.schreck(cx, cz, r); } }
  // Story-Figuren: Mister X / Joel laufen auf dem äußeren Gehweg zum Laden, gehen hinein (verschwinden) – dann erst die Meldung
  function storyPath(fromCorner, who) {
    const L = ringLen(12.5), dz = CITY.door, path = [], sd = ringS(12.5, dz[0], dz[1]), of = CITY.off && CITY.off[who];
    let s0 = sd + (fromCorner ? -1 : 1) * Math.min(L / 2 - 2, W * 0.42 + 8);
    if (of) { s0 = of.s; if (s0 - sd > L / 2) s0 -= L; if (sd - s0 > L / 2) s0 += L; for (const q of of.pts.slice().reverse()) path.push(q); }   // aus der eigenen Amtstür
    const n = Math.ceil(Math.abs(sd - s0)), dir = Math.sign(sd - s0) || 1;
    for (let i = 0; i <= n; i++) { const [x, z, tx, tz] = ringPos(12.5, s0 + dir * Math.min(i, Math.abs(sd - s0))); path.push([x + tz * 0.45 * dir, z - tx * 0.45 * dir]); }
    const [ix, iz, itx, itz] = ringPos(12.5, sd), dl = CITY.doorLat || 1.6; for (let k = 1; k <= 4; k++) path.push([ix + itz * dl * k / 4, iz - itx * dl * k / 4]);   // über den Vorgartenweg bis zur Tür
    { const r = CITY.rooms.shop; if (r) for (const [a, b] of [[-4, -1.2], [-3.9, -3.5], [0.4, -3.85]]) path.push(betrieb.world(r, a, b)); }   // hinein, am Tisch vorbei bis an die Theke
    return path;
  }
  // Besucher-System (3.9): Es ist immer höchstens EINE Story-Figur unterwegs oder im Laden, weitere warten in VIS.q.
  // way = kommt gerade · in = steht im Laden (nur dann gibt es ein Gespräch) · out = geht. cbs laufen genau einmal, bei der Ankunft.
  function cityArrive(who, cb) {
    const c = VIS.cur; if (c && c.who === who && c.st !== 'out') { if (c.st === 'in') cb(); else c.cbs.push(cb); return; }
    const w = VIS.q.find((e) => e.who === who); if (w) w.cbs.push(cb); else VIS.q.push({ who, st: 'way', cbs: [cb] });
    visPump();
  }
  function visPump() {
    if (VIS.cur || CITY.wait || !VIS.q.length) return; const v = VIS.cur = VIS.q.shift(), who = v.who;
    const here = () => { if (VIS.cur !== v || v.st !== 'way') return; v.st = 'in'; if (v.w) { v.w.stay = true; v.w.done = false; } const l = v.cbs; v.cbs = []; for (const f of l) f(); ui.story(); };
    if (!CITY.ok || !CITY.st || !CITY.door) { here(); return; }   // Ruhig-Modus: ohne Stadt sofort da
    const path = storyPath(true, who), [x, z] = path[0];
    CITY.walk.push(v.w = { who, path, i: 1, x, z, yaw: 0, t: 0, sp: who === 'x' ? 1.4 : AMT_WHO[who] ? 2.6 : 1.6, box: who === 'x' && S.kamp.ch === 0 && !S.story.box, onEnd: here });
  }
  function cityLeave(who) {
    const v = VIS.cur; if (!v || v.who !== who || v.st !== 'in') return; v.st = 'out';
    const gone = () => { if (VIS.cur === v) { VIS.cur = null; visPump(); } };
    if (!CITY.ok || !CITY.st || !CITY.door) { gone(); return; }
    CITY.walk = CITY.walk.filter((w) => w !== v.w); const p = storyPath(false, who).reverse(), [x, z] = p[0];
    CITY.walk.push({ who, path: p, i: 1, x, z, yaw: 0, t: 0, sp: who === 'x' ? 1.4 : AMT_WHO[who] ? 2.6 : 1.6, box: false, onEnd: gone });
  }
  function visHol(who) {   // 5.4: Wer reden will, steht sofort an der Theke – egal, ob er noch läuft, gerade geht oder hinter jemandem wartet
    let v = VIS.cur; if (v && v.who !== who) { CITY.walk = CITY.walk.filter((w) => !['x', 'joel', 'bau', 'fin'].includes(w.who)); if (v.st !== 'out' && S.story.q.some((id) => whoOf(id) === v.who)) { v.st = 'way'; v.w = null; VIS.q.push(v); } VIS.cur = v = null; }
    if (!v || v.st === 'out') { CITY.walk = CITY.walk.filter((w) => w.who !== who); const i = VIS.q.findIndex((e) => e.who === who); v = i >= 0 ? VIS.q.splice(i, 1)[0] : { who, cbs: [] }; v.st = 'way'; VIS.cur = v; }
    if (v.st === 'way') { v.st = 'in'; v.cbs = []; if (CITY.ok && CITY.st && CITY.door) { const p = storyPath(true, who), e = p[p.length - 1]; if (!v.w || !CITY.walk.includes(v.w)) CITY.walk.push(v.w = { who, t: 0, sp: 1.6, yaw: 0, onEnd: () => {} }); Object.assign(v.w, { x: e[0], z: e[1], path: p, i: p.length, stay: true, done: false, wait: false, mx: undefined }); } }
    ui.story();
  }
  const storyHail = (id) => { const w = whoOf(id); cityArrive(w, () => storyNotify('Story', `${whoN(w)} möchte mit dir reden`, w)); };
  function visCheck() {   // jede Sekunde: Gespräch und Figur gehören immer zusammen
    const v = VIS.cur, open = root.querySelector('.eb-story');
    if (v && v.st === 'in' && !open && !S.story.q.some((id) => whoOf(id) === v.who)) cityLeave(v.who);   // nichts mehr zu sagen → geht
    for (const id of S.story.q) { const w = whoOf(id); if (!(v && v.who === w && v.st !== 'out') && !VIS.q.some((e) => e.who === w)) storyHail(id); }   // offenes Gespräch ohne Figur → kommt
  }
  // ---------- Zeichnen ----------
  let FLAT = false;   // true: Modelle in die bewegliche Schattenkarte zeichnen (dynPass)
  function cityPart(k, M, tint) {
    const a = CITY.idx[k]; if (!a) return;
    if (FLAT) { gl.uniformMatrix4fv(PSm.u.uL, false, m4.mul(SD.L, M)); gl.drawArrays(gl.TRIANGLES, a.o, a.n); return; }
    gl.uniformMatrix4fv(PMg.u.uM, false, M); if (tint) gl.uniform3fv(PMg.u.uT, tint);
    gl.drawArrays(gl.TRIANGLES, a.o, a.n);
  }
  const TINT0 = new Float32Array([1, 1, 1, 1, 1, 1, 0.9, 0.75, 0.65, 0.2, 0.15, 0.1]);
  const roomAt = (x, z) => { for (const k in CITY.rooms) { const r = CITY.rooms[k], c = Math.cos(r.yaw), s = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z, lx = dx * c - dz * s, lz = dx * s + dz * c, b = CITY.idx[k].b; if (lx > b[0] && lx < b[3] && lz > b[2] && lz < 0) return k; } return null; };
  const seen = (x, y, z, r = 1.5) => { const m = cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < -r) return false; const X = Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]), Y = Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]), q = Math.abs(w) + r * 3; return X < q && Y < q; };   // liegt der Punkt im Bild?
  const standY = (p) => { if (p.stx === undefined || Math.hypot(p.stx - p.x, p.stz - p.z) > 0.15) { p.stx = p.x; p.stz = p.z; p.sty = Math.max(0.1, Math.min(0.55, spieler.boden(p.x, p.z, CITY.G + 0.1, 0.05) - CITY.G)); } return p.sty; };   // Verkäufer stehen auf dem Boden ihres Ladens, nicht darin
  function drawPerson(p, k) {
    if (R.ich && p !== R.ich && !FLAT && Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) < 0.62) return;   // die Kamera steckt nie in jemandem
    if (!FLAT && (!seen(p.x, CITY.G + 1 + (p.plat ? p.gy : 0), p.z, p.dog ? 3 : undefined) || Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) > sicht(PRO.akt))) { p.an = null; p.hand = null; return; }   // k: { body, hair, acc, bag, h, w, tint, suit, dwarf, box }
    if (!FLAT && !p.veh && !p.plat) { const gt = roomAt(p.x, p.z) ? 0.25 + (p.seatY || 0) : CITY.net && CITY.net.road(p.x, p.z) ? 0 : p.role === 'verkauf' ? standY(p) : 0.1; p.gy = p.gy === undefined ? gt : p.gy + (gt - p.gy) * Math.min(1, (R.dt || 0.016) * 12); }   // auf der Straße steht die Figur tiefer als auf dem Gehweg
    const vv = Math.abs(p.vm === undefined ? p.v || 0 : p.vm), ph = p.phv === undefined ? p.ph || 0 : p.phv, gier = p.yv === undefined ? p.yaw : p.yv;   // 5.4: aus der wirklich sichtbaren Bewegung (alltag.bewegung)
    const po = p.re ? p.re.k : p.pose, sb = p.re ? null : p.sub, ga = p.gait || 1, t = p.re ? p.re.t : p.t || 0, lauf = Math.max(0, Math.min(1, (vv - 1.7) / 1.4)), sw = Math.sin(ph) * Math.min(1, vv * 1.1) * (0.43 + lauf * 0.27) * ga, S1 = Math.sin;
    let dy = Math.abs(Math.cos(ph)) * Math.min(1, vv) * (vv > 2.4 ? 0.09 : 0.04), l1 = sw, l2 = -sw, a1 = -sw, a2 = sw, tilt = p.tilt || 0, lean = 0, hold = null, look2 = 0;   // Haltung: Beine, Arme (links/rechts), Kopf
    if (k.box) a1 = a2 = -1.2;
    if (po === 'run') { if (p.lat > 0.45) { a1 = -2.7 + S1(ph * 2) * 0.35; a2 = -2.7 - S1(ph * 2) * 0.35; } lean = 0.1; }
    else if (po === 'duck') { dy = -0.42; l1 = l2 = -1.25; a1 = a2 = -2.7; lean = 0.35; tilt = 0.4; }
    else if (po === 'cheer') { dy = Math.abs(S1(t * 9)) * 0.22; a1 = -2.75 + S1(t * 18) * 0.25; a2 = -2.75 - S1(t * 18) * 0.25; }
    else if (po === 'jump') { dy = S1(Math.min(1, t / 0.45) * Math.PI) * 0.4; a1 = a2 = -0.9; }
    else if (po === 'point') a2 = -2.15 + S1(t * 7) * 0.06;
    else if (po === 'film') { a1 = a2 = -1.95; hold = 'p_handy'; }
    else if (po === 'fist') a2 = -2.5 + S1(t * 16) * 0.45;
    else if (po === 'sit') { dy = -0.27; l1 = -1.5; l2 = -1.42; a1 = a2 = -0.55; }
    else if (po === 'hammer') { const q = (t * 1.35) % 1, u = q < 0.62 ? q / 0.62 : 0, e = u * u * (3 - 2 * u), h = q < 0.62 ? 0 : Math.min(1, (q - 0.62) / 0.13); a2 = q < 0.62 ? -0.75 - e * 1.75 : -2.5 + h * h * 1.75; a1 = -0.7; hold = 'p_hammer'; lean = 0.2 - (q < 0.62 ? e * 0.16 : (1 - h) * 0.16); tilt = 0.28; }   // langsam ausholen, schnell zuschlagen
    else if (po === 'talk') { a2 = -0.8 + S1(t * 3.1) * 0.45; a1 = -0.35 + S1(t * 2.3 + 1) * 0.3; }
    else if (po === 'griff') { a2 = -1.45; lean = 0.1; }
    else if (po === 'griff2') { a1 = a2 = -1.5; lean = 0.2; tilt = 0.2; }
    else if (po === 'werf') { a2 = -0.9 + S1(t * 12) * 0.5; a1 = 0.2; }
    else if (po === 'uhr') { a1 = -1.35; tilt = 0.45; }
    else if (po === 'stare') tilt = Math.min(tilt, -0.3);
    else if (po === 'hammer0') { a1 = -1.1 + S1(t * 5) * 0.2; a2 = -1.1 - S1(t * 5) * 0.2; tilt = 0.35; }
    else if (po === 'eat0') { a1 = a2 = -1.7 + S1(t * 1.6) * 0.35; }
    else if (po === 'dribbel') { a2 = -0.75 - (p.drib || 0) * 0.5; a1 = 0.35; lean = 0.22; }
    else if (po === 'zielen') { a1 = a2 = -2.35; dy = -0.12; }
    else if (po === 'wurf') { a1 = a2 = -2.95; dy = 0.32; }
    else if (po === 'pass') { a1 = a2 = -1.55; lean = 0.15; }
    else if (po === 'abwehr') { a1 = -2.5 + S1(t * 6) * 0.25; a2 = -2.5 - S1(t * 6) * 0.25; dy = -0.06; }
    else if (po === 'mega') { a2 = -1.85; lean = -0.05; tilt = -0.1; }
    else if (po === 'salut') a2 = -2.45;
    else if (po === 'knueppel') { const q = (t * 1.25) % 1, u = Math.min(1, q / 0.5), e = u * u * (3 - 2 * u), h = q < 0.5 ? 0 : Math.min(1, (q - 0.5) / 0.14); a2 = q < 0.5 ? -0.5 - e * 2.35 : -2.85 + h * h * 2.35; a1 = -0.6 - h * 0.3; lean = 0.24 - (q < 0.5 ? e * 0.3 : (1 - h) * 0.3); tilt = 0.25; l1 = -0.4; l2 = 0.3; }
    else if (po === 'humpelt') { l1 *= 0.4; lean = 0.22; a1 = -0.5; a2 = -0.75; tilt = 0.25; }
    else if (po === 'streck') { const q = 0.5 + 0.5 * S1(t * 2.2); a1 = -2.75 - q * 0.3; a2 = -2.85 - q * 0.25; lean = -0.07 - q * 0.08; tilt = -0.2 - q * 0.15; }
    else if (po === 'kratz') { a2 = -2.45; tilt = 0.14; look2 = -0.12; }
    else if (po === 'schuh') { l1 = -1.4; l2 = 0.42; lean = 0.82; a1 = -0.75 + S1(t * 9) * 0.07; a2 = -0.8 - S1(t * 8) * 0.07; tilt = 0.4; }
    else if (po === 'gaehn') { a2 = -2.05; lean = -0.06; tilt = -0.26; }
    else if (po === 'wippt') { tilt = 0.05 + S1(t * 7) * 0.05; a1 = 0.1; a2 = 0.12; lean = S1(t * 3.5) * 0.03; }
    else if (po === 'rutscht') { const u = Math.sin(Math.min(1, t / 1.2) * Math.PI); a1 = -1.9 * u + S1(t * 19) * 0.5 * u; a2 = -1.9 * u - S1(t * 19) * 0.5 * u; l1 = -0.55 * u; l2 = 0.4 * u; lean = -0.3 * u + S1(t * 13) * 0.1 * u; dy = -0.05 * u; }   // rudert mit den Armen und fängt sich
    else if (po === 'faellt') { const u = Math.min(1, t / 0.4), h = t < 2.1 ? 0 : Math.min(1, (t - 2.1) / 0.9), f = u * u * (1 - h * h * (3 - 2 * h)); dy = -0.66 * f; l1 = -1.45 * f; l2 = -1.3 * f; lean = -0.32 * f + (h > 0 && h < 1 ? 0.5 * Math.sin(h * Math.PI) : 0); a1 = t < 0.5 ? -2.4 * u : 0.55 * f; a2 = t < 0.5 ? -2.1 * u : 0.6 * f; tilt = t > 0.6 && t < 1.9 ? 0.3 * S1(t * 3) : 0; if (h >= 1) { a2 = -0.35 + S1(t * 11) * 0.3; a1 = 0.1; tilt = 0.3; } }   // landet auf dem Hosenboden, steht auf, klopft sich ab
    else if (po === 'bauch') { a1 = a2 = t < 1.7 ? -2.5 : -0.5; tilt = t < 1.7 ? -0.5 : 0.2; if (t > 2.7) { a2 = -0.35 + S1(t * 11) * 0.3; a1 = -0.3 - S1(t * 11) * 0.3; } }
    else if (po === 'klettert') { const q = Math.sin(R.time * 9); a1 = -2.5 + q * 0.4; a2 = -2.5 - q * 0.4; l1 = -0.55 - q * 0.4; l2 = -0.55 + q * 0.4; }
    else if (po === 'luft') { l1 = -0.75; l2 = 0.35; a1 = -0.9; a2 = -0.5; lean = 0.08; }
    else if (po === 'rollt') { a1 = a2 = -1.25; lean = 0.55; tilt = -0.2; }
    else if (po === 'liegestuetz') { const u = 0.5 + 0.5 * S1(t * 3.6); dy = 0.1 + u * 0.2; a1 = a2 = -1.42 - (1 - u) * 0.25; tilt = -0.55; }
    else if (po === 'kniebeuge') { const u = 0.5 - 0.5 * Math.cos(t * 3.2); l1 = l2 = -1.35 * u; a1 = a2 = -0.3 - 1.25 * u; lean = 0.42 * u; tilt = -0.2 * u; }
    else if (po === 'schaufel') { const q = (t * 0.55) % 1, u = q < 0.45 ? q / 0.45 : q < 0.7 ? 1 - (q - 0.45) / 0.25 : 0, e = u * u * (3 - 2 * u); lean = 0.28 + e * 0.38; a1 = -0.95 - e * 0.15; a2 = -0.6 + e * 0.1; tilt = 0.25; l1 = -0.35; l2 = 0.28; look2 = q > 0.55 && q < 0.85 ? 0.25 : 0; }
    else if (po === 'putzt') { a2 = -1.2 + S1(t * 4) * 0.28; lean = 0.12; tilt = 0.12; }
    else if (po === 'lockt') { a2 = -1.4 + S1(t * 2.4) * 0.07; lean = 0.14; }
    else if (po === 'hockt') { l1 = -1.75; l2 = -1.5; a2 = -0.95 + S1(t * 4.4) * 0.2; a1 = -0.55; lean = 0.42; tilt = 0.2; }
    else if (po === 'giesst') { a1 = -1.15; a2 = -0.95; lean = 0.25; tilt = 0.25; }
    else if (po === 'talkfrag') { a1 = -0.72 + S1(t * 2.1) * 0.12; a2 = -0.78 + S1(t * 2.6 + 1) * 0.14; tilt = -0.06; }
    else if (po === 'talkruf') { a2 = -1.75 + S1(t * 7.5) * 0.28; a1 = -0.5 + S1(t * 3.2) * 0.25; lean = 0.09; tilt = -0.08; }
    else if (po === 'hoert') { tilt = 0.05 + Math.pow(Math.max(0, S1(t * 1.9 + p.lat * 7)), 6) * 0.3; if (p.lat > 0.42) a1 = a2 = -0.8; else { a1 = 0.06; a2 = -0.05; } }
    else if (po === 'lacht') { const q = S1(t * 17); a1 = -0.95; a2 = -0.85; lean = 0.16 + q * 0.035; tilt = -0.3 + q * 0.07; }
    else if (po === 'winkt') { a2 = -2.55; a1 = 0.05; tilt = -0.05; }
    else if (po === 'haende') { a1 = -2.85 + S1(t * 5.3) * 0.07; a2 = -2.85 + S1(t * 6.1) * 0.07; lean = -0.06; }
    else if (po === 'kopf') { tilt = 0.55; lean = 0.12; a1 = a2 = -0.3; }
    else if (po === 'wache') { a1 = 0.1; a2 = -0.1; }
    else if (po === 'schleich') { lean = 0.62; l1 = 0.42 + sw * 0.7; l2 = 0.42 - sw * 0.7 - 0.5; a1 = -0.75 + sw * 0.4; a2 = -0.75 - sw * 0.4; tilt = -0.4; dy = -0.1; }
    else if (po === 'wand') { a1 = 0.32; a2 = 0.32; lean = -0.07; }
    else if (po === 'spaeh') { dy = -0.13; l1 = -0.55; l2 = 0.45; lean = 0.28; tilt = -0.2; }
    else if (po === 'klettern') { const q = S1(t * 7); a1 = -2.7 + q * 0.45; a2 = -2.7 - q * 0.45; l1 = -0.4 - q * 0.35; l2 = -0.4 + q * 0.35; tilt = -0.4; }
    else if (po === 'liegt') { l1 = 0.12; l2 = -0.05; tilt = -1.25; a1 = a2 = -2.5; }
    else if (po === 'waffe') { a1 = -1.08; a2 = -0.78; }
    else if (po === 'marsch') { l1 = S1(ph) * 0.62; l2 = -l1; a1 = -0.95; a2 = -0.72; dy = Math.abs(S1(ph)) * 0.03; }
    else if (po === 'anlegen') { a1 = -1.5; a2 = -1.32; tilt = 0.1; lean = 0.07 - (p.rueck || 0) * 0.12; l1 = -0.2; l2 = 0.24; }
    else if (po === 'praesent') { a1 = -1.12; a2 = -1.02; }
    else if (po === 'spaehen') { a1 = 0.1; a2 = -0.1; }
    else if (po === 'rechen') { const q = S1(t * 3.4); a1 = -1.05 + q * 0.22; a2 = -0.8 + q * 0.3; lean = 0.22 + q * 0.06; tilt = 0.3; l1 = -0.22; l2 = 0.2; }
    else if (po === 'haltzeig') { a2 = -1.55; }
    else if (po === 'friert') { tilt = 0.18; lean = 0.05 + S1(t * 26) * 0.008; }
    else if (po === 'haucht') { tilt = 0.2; lean = 0.06; }
    else if (po === 'stampft') { const q = S1(t * 7.5), u = Math.max(0, q), v = Math.max(0, -q); l1 = -0.55 * u; l2 = -0.55 * v; a1 = -0.3; a2 = -0.3; tilt = 0.06; }
    else if (po === 'abklopfen') { look2 = 0.45; tilt = 0.16; }
    else if (po === 'armeZu') { tilt = -0.03; lean = -0.03; }
    else if (po === 'spaeht') { tilt = Math.min(tilt, -0.05); lean = 0.05; }
    else if (po === 'zeigt') { a2 = -1.62 + S1(t * 6) * 0.05; }
    else if (po === 'klatscht') { tilt = -0.06; }
    else if (po === 'schwitzt') { tilt = 0.12; lean = 0.08; }
    else if (po === 'nickt') { tilt = 0.06 + Math.max(0, S1(t * 5.2)) * 0.22; a1 = 0.05; a2 = -0.04; }
    else if (po === 'schuettelt') { look2 = S1(t * 7.5) * 0.36; tilt = 0.05; a1 = 0.05; a2 = -0.04; }
    else if (po === 'staunt') { tilt = Math.min(tilt, -0.2); lean = -0.05; }
    else if (po === 'zuckt') { const q = Math.max(0, S1(Math.min(1, (t % 2.6) / 1.1) * Math.PI)); a1 = -0.4 - q * 0.35; a2 = -0.4 - q * 0.35; dy = q * 0.03; tilt = 0.08; look2 = 0.14; }
    else if (po === 'fluestert') { lean = 0.26; tilt = 0.04; look2 = 0.2; }
    else if (po === 'streut') { tilt = 0.14; lean = 0.07; }
    else if (po === 'schimpft') { a2 = -1.45 + S1(t * 9) * 0.22; a1 = 0.3; lean = 0.17; tilt = 0.08; }
    if (p.maeh || p.schieb || p.streuw) { a1 = a2 = -1.12; lean = 0.1; tilt = 0.18; } if (p.rechen && po !== 'rechen') a2 = -0.5;
    const isst = !p.hid && (sb === 'essen' || po === 'eat'); let biss = 0, mundauf = 0, kau = 0, essen = null, essen0 = null, hub = 0; const su = Math.max(0, Math.min(1, (S1(t * 1.3) - 0.1) / 0.45)), schluck = su * su * (3 - 2 * su);   // 5.1: Bissen für Bissen – heben, abbeißen, kauen, absetzen
    if (isst) {
      const c = (t + p.lat * 3) % 3.6, hebt = c < 0.6 ? c / 0.6 : c < 1.15 ? 1 : c < 1.7 ? 1 - (c - 1.15) / 0.55 : 0, r = hebt * hebt * (3 - 2 * hebt), rest = p.rest !== undefined ? p.rest : po === 'eat' ? Math.max(0, 1 - t / 13) : 0.8, f = p.imbiss ? 'p_pommes_stk' : p.speise || (po === 'eat' ? (p.lat < 0.45 ? 'p_doener' : 'p_burger') : 'p_burger'), zwei = /doener|burger/.test(f);
      biss = c > 0.6 && c < 1.15 ? Math.sin((c - 0.6) / 0.55 * Math.PI) : 0; mundauf = c > 0.45 && c < 0.85 ? 1 : 0; kau = c > 1.0 && c < 3.2 ? 1 : 0; a2 = -1.02 - 0.98 * r; a1 = zwei ? a2 : p.imbiss ? -1.05 : po === 'eat' ? -0.15 : -0.65; tilt = 0.2 - 0.22 * r + biss * 0.16 + kau * S1(t * 9) * 0.02; lean = 0.05 + biss * 0.06;
      if (f === 'p_becher') { tilt = 0.12 - 0.5 * r * (c > 0.6 ? 1 : 0.4); mundauf = 0; kau = 0; } essen = zwei ? f + (rest > 0.66 ? '' : rest > 0.33 ? '_b' : '_c') : f === 'p_pommes_stk' && c > 0.95 && c < 2.9 ? null : f; hold = null; hub = r; essen0 = f === 'p_pommes_stk' ? null : essen;
    }
    if (p.fern) { a1 = a2 = po === 'liegt' ? -2.75 : -2.15; } if (p.lampe && po !== 'mega') a2 = -1.1; if (p.schild) a1 = -1.15;
    if (p.greif) { a2 = -0.75 - p.greif * 0.5; lean = 0.12 + p.greif * 0.22; tilt = 0.45; } else if (p.putz) a2 = -0.35;
    if (sb === 'tel') { a2 = -2.55; look2 = 0.12; hold = 'p_handy'; } else if (sb === 'tel2') { a2 = -1.35; tilt = 0.4; hold = 'p_handy'; } else if (sb === 'lesen') { a1 = a2 = -1.25; tilt = 0.25; hold = 'p_zeitung'; } else if (sb === 'trinken') { tilt = 0.08 - 0.42 * schluck; hold = 'p_becher'; } else if (sb === 'talk') a2 = -0.85 + S1(t * 3.3) * 0.45; else if (sb === 'lenk') a1 = a2 = -1.3 + S1(t * 0.9) * 0.05;
    if (p.carry && !po) a1 = a2 = -1.2;
    else if (po === 'taumel') { a1 = -1.6 + S1(t * 13) * 0.7; a2 = -1.2 - S1(t * 11) * 0.7; lean = -0.32; tilt = -0.3; l1 = 0.35; l2 = -0.45; }
    else if (po === 'gepackt') { a1 = a2 = 0.62; lean = 0.42; tilt = 0.4; }
    else if (po === 'packt') { a1 = -1.15; a2 = -1.3; lean = 0.14; tilt = 0.12; }
    else if (po === 'stoss') { const q = Math.min(1, t * 5); a1 = a2 = -1.0 - q * 0.6; lean = 0.1 + q * 0.18; l1 = -0.35; l2 = 0.3; }
    else if (po === 'droht') { a2 = -2.0 + S1(t * 9) * 0.16; a1 = 0.25; lean = 0.2; tilt = 0.15; }
    else if (po === 'kauert') { l1 = -1.75; l2 = -1.55; a1 = -2.5 + S1(t * 17) * 0.05; a2 = -2.6 - S1(t * 19) * 0.05; lean = 0.62; tilt = 0.35; }
    // 5.2: Knie und Ellbogen. Beim Gehen beugt sich das Bein, das nach vorn schwingt; im Sitzen hängen die Unterschenkel bei allen gleich nach unten.
    const amp = Math.min(1, vv * 0.7) * ga, C1 = Math.cos(ph), geht = (l1 === sw || po === 'run' || po === 'marsch' || po === 'waffe' || po === 'dribbel') && vv > 0.15, vollA = !!(hold || essen || p.fern || p.lampe || p.schild || p.greif || p.putz || p.maeh || p.schieb || p.streuw || p.akk || p.plakat || p.rechen || p.schaufel || p.carry || p.waffe || p.imbiss || k.box || k.bag);
    if (geht && lauf) { const v = lauf * 0.2; l1 -= v; l2 -= v; if (!vollA && a1 === -sw) { a1 = -sw * (1 + lauf * 0.5) - lauf * 0.15; a2 = sw * (1 + lauf * 0.5) - lauf * 0.15; } }
    if (geht && po !== 'marsch') { dy = Math.abs(C1) * amp * (vv > 2.4 ? 0.07 : 0.035); if (!po) { lean += amp * (0.03 + lauf * 0.13); tilt -= amp * 0.02 * S1(p.ph * 2); } }
    let k1 = geht ? Math.max(0, -C1) * amp * (0.95 + lauf * 0.75) + 0.05 : l1 < -0.5 ? -l1 : 0, k2 = geht ? Math.max(0, C1) * amp * (0.95 + lauf * 0.75) + 0.05 : l2 < -0.5 ? -l2 : 0;
    if (po === 'sit' || (p.veh && po !== null && po === 'sit')) { dy = -0.24; l1 = -1.5; l2 = -1.46; k1 = 1.5 + S1(t * 0.9 + p.lat * 9) * 0.05; k2 = 1.42 + (p.lat > 0.45 ? S1(t * 5) * 0.06 : 0); } else if (po === 'faellt') { const q = Math.max(0, -dy / 0.66); k1 = 0.25 * q; k2 = 0.6 * q; if (t > 2.1 && t < 3) { k1 = 0.9 * Math.sin((t - 2.1) / 0.9 * Math.PI) + 0.25 * q; k2 = k1; } } else if (po === 'duck') { k1 = k2 = 2.0; } else if (po === 'kauert') { k1 = 2.25; k2 = 2.15; } else if (po === 'knueppel' || po === 'schaufel') { k1 = 0.45; k2 = 0.15; } else if (po === 'schuh') { k1 = 1.5; k2 = 1.35; } else if (po === 'hockt') { k1 = 2.25; k2 = 2.1; } else if (po === 'kniebeuge') { k1 = k2 = -l1 * 1.72; } else if (po === 'liegestuetz') k1 = k2 = 0.05;
    if (geht || ['duck', 'kauert', 'spaeh', 'schleich', 'taumel', 'stoss', 'anlegen', 'zielen', 'rechen', 'knueppel', 'humpelt', 'schuh', 'hockt', 'kniebeuge', 'schaufel', 'stampft'].includes(po)) { const f = (l, k) => 0.4375 * (Math.cos(l) + Math.cos(l + k)); dy = Math.max(f(l1, k1), f(l2, k2)) - 0.875 + (geht ? Math.abs(C1) * lauf * 0.09 : 0); }   // das Standbein bleibt immer auf dem Boden
    const dreh = geht && !p.veh ? -sw * 0.32 : !po && !p.veh && !p.carry ? S1(t * 0.55 + p.lat * 9) * 0.07 : 0;   // Oberkörper dreht gegen die Beine, im Stehen verlagert sich das Gewicht
    let e1 = vollA ? 0 : po === 'liegestuetz' ? -(0.5 - 0.5 * S1(t * 3.6)) * 1.3 : po === 'schuh' ? -0.5 : po === 'talkfrag' || po === 'zuckt' ? -0.95 : po === 'talkruf' ? -0.5 : po === 'hoert' ? (p.lat > 0.42 ? -1.35 : -0.1) : po === 'lacht' ? -1.1 : po === 'winkt' ? -0.1 : po === 'talk' || sb === 'talk' ? -0.75 + S1(t * 2.7) * 0.25 : (po === 'run' && p.lat <= 0.45) || (po !== 'run' && vv > 2.4) ? -1.45 : po === 'sit' ? -0.55 : po === 'kauert' ? -1.1 : po === 'cheer' ? -0.08 + S1(t * 9) * 0.08 : po === 'abwehr' ? -0.5 : geht ? -0.18 - Math.max(0, S1(ph)) * 0.32 * amp : -0.12, e2 = vollA ? 0 : po === 'liegestuetz' ? -(0.5 - 0.5 * S1(t * 3.6)) * 1.3 : po === 'schuh' ? -0.45 : po === 'kratz' ? -1.45 + S1(t * 15) * 0.16 : po === 'gaehn' ? -1.75 : po === 'talkfrag' ? -1.0 : po === 'talkruf' ? -0.55 : po === 'hoert' ? (p.lat > 0.42 ? -1.25 : -0.1) : po === 'lacht' ? -1.0 : po === 'winkt' ? -0.35 + S1(t * 11) * 0.45 : po === 'talk' || sb === 'talk' ? -0.9 + S1(t * 3.1) * 0.3 : (po === 'run' && p.lat <= 0.45) || (po !== 'run' && vv > 2.4) ? -1.45 : po === 'sit' ? -0.55 : po === 'kauert' ? -1.0 : po === 'cheer' ? -0.08 - S1(t * 9) * 0.08 : po === 'abwehr' ? -0.5 : geht ? -0.18 - Math.max(0, -S1(ph)) * 0.32 * amp : -0.12; if (po === 'mega') { a2 = -1.42; e2 = -0.75; } if (po === 'droht' || po === 'fist') e2 = -0.4;
    if (!po && !sb && vv < 0.1) dy += S1(t * 1.7 + p.lat * 5) * 0.006;   // atmen
    // 5.4: Hände greifen wirklich zu. g1/g2 = Griffpunkt im Oberkörper; daraus folgen Schulter, Ellbogen und Drehung des Arms.
    const hw = k.body === 'p_torso_broad' ? 0.3125 : 0.25, sl = hw + 0.125, sr = hw + 0.0625, an = (M, x, y, z) => { const q = m4.mul(M, m4.tr(x, y, z)); return [q[12], q[13], q[14]]; };
    let g1 = null, g2 = null, ding = null, waffeM = null; const speise = isst && essen0, hd = !po || po.startsWith('talk') || po === 'hoert' || po === 'uhr';
    if (speise && /doener|burger/.test(speise)) { const w = speise.endsWith('_c') ? 0.09 : speise.endsWith('_b') ? 0.13 : 0.17, y = 1.2 + (speise[2] === 'd' ? 0.36 : 0.46) * hub, z = 0.37 + 0.05 * hub; g1 = [-w - 0.03, y, z]; g2 = [w + 0.03, y, z]; ding = [0, y, z]; }
    else if (speise === 'p_becher' || hold === 'p_becher') { const u = speise ? hub : schluck; g2 = [0.22 - 0.2 * u, 1.18 + 0.44 * u, 0.32 - 0.02 * u]; }
    else if (isst && p.imbiss) g2 = [0.06 - 0.03 * hub, 1.3 + 0.36 * hub, 0.34];
    if (p.imbiss) g1 = [-0.14, 1.14, 0.34];
    if (hold === 'p_handy') { if (po === 'film') { g1 = [-0.16, 1.6, 0.4]; g2 = [0.16, 1.6, 0.4]; } else if (sb === 'tel') g2 = [0.42, 1.72, 0.07]; else if (sb === 'tel2') g2 = [0.12, 1.24, 0.36]; }
    else if (hold === 'p_zeitung') { g1 = [-0.4, 1.2, 0.36]; g2 = [0.4, 1.2, 0.36]; }
    if (HAENDE[po] && !vollA) { const q = HAENDE[po](t, S1); if (q[0]) g1 = q[0]; if (q[1]) g2 = q[1]; }
    if (p.schild) g1 = [-0.24, 1.08, 0.42]; if (p.plakat) g2 = p.plakatRunter ? [0.4, 1.0, 0.25] : [0.3, 1.34 + (vv > 0.2 ? 0.03 * S1(ph) : 0.02 * S1(t * 2.2 + p.lat * 9)), 0.36];
    if ((p.carry || k.box) && !po) { const b = p.carry && p.carry.startsWith('p_tablett') ? 0.33 : 0.29; g1 = [-b, 1.13, 0.34]; g2 = [b, 1.13, 0.34]; }
    if (p.megafon && po === 'mega') g2 = [0.03, 1.55, 0.47];
    if (p.fern && po !== 'liegt') { g1 = [-0.2, 1.8, 0.42]; g2 = [0.2, 1.8, 0.42]; }
    if (p.maeh || p.schieb || p.streuw) { g1 = [-0.26, 1.24, 0.38]; g2 = [0.26, 1.24, 0.38]; }
    if (p.akk) { const q = 0.05 * S1(t * 2.6); g1 = [-0.4 - q, 1.2, 0.42]; g2 = [0.4 + q, 1.2, 0.42]; ding = m4.mul(m4.tr(0, 1.0, 0.32), m4.sc(1 + q * 2.4, 1, 1)); }
    if (p.schaufel && po !== 'schaufel') { ding = m4.mul(m4.tr(0.37, 1.3, 0.26), m4.rx(2.2 + S1(ph * 2) * 0.03 * Math.min(1, vv))); g2 = an(ding, -0.03, -0.12, 0.03); }   // unterwegs liegt sie auf der Schulter
    else if (p.schaufel) { const q = (t * 0.55) % 1, u = q < 0.45 ? q / 0.45 : q < 0.7 ? 1 - (q - 0.45) / 0.25 : 0, e = u * u * (3 - 2 * u); ding = m4.mul(m4.mul(m4.tr(0.06, 1.33 + e * 0.13, 0.2 + e * 0.05), m4.ry(q > 0.55 && q < 0.9 ? 0.5 * Math.sin((q - 0.55) / 0.35 * Math.PI) : 0)), m4.rx(-0.55 - (1 - e) * 0.65)); g2 = an(ding, -0.03, 0.06, 0.03); g1 = an(ding, -0.03, -0.36, 0.03); }
    else if (p.rechen) { if (po === 'rechen') { ding = m4.mul(m4.tr(0.02, 1.66, 0.08 + S1(t * 3.4) * 0.12), m4.rx(-0.62)); g2 = an(ding, 0.03, -0.3, 0.03); g1 = an(ding, 0.03, -0.62, 0.03); } else { ding = m4.mul(m4.tr(sr + 0.02, 1.92, 0.16), m4.rx(0.06)); g2 = an(ding, 0.03, -0.8, 0.03); } }
    if (p.waffe && p.waffe !== 'w_ruecken' && ['anlegen', 'praesent', 'waffe', 'marsch'].includes(po)) {
      const gross = p.waffe === 'w_werfer', rk = p.rueck || 0; waffeM = gross ? (po === 'anlegen' ? m4.mul(m4.tr(0.5, 1.46, 0.12 - rk * 0.09), m4.rx(-rk * 0.08)) : m4.mul(m4.tr(0.5, 1.46, 0), m4.rx(-0.35))) : po === 'anlegen' ? m4.mul(m4.tr(0.16, 1.42, 0.36 - rk * 0.07), m4.rx(-rk * 0.08)) : po === 'praesent' ? m4.mul(m4.tr(0, 1.02, 0.42), m4.rx(-1.5708)) : m4.mul(m4.mul(m4.tr(0.13, 1.06, 0.36), m4.ry(-1.15)), m4.rx(-0.55));
      g2 = gross ? an(waffeM, 0, -0.1, 0.2) : an(waffeM, 0, -0.15, -0.07); g1 = gross ? (po === 'anlegen' ? an(waffeM, -0.1, 0, 0.5) : [-0.36, 1.06, 0.06]) : an(waffeM, 0, -0.1, 0.34);
    }
    const klemm = (k.acc || []).includes('p_klemm'), koffer = (k.acc || []).includes('p_koffer'); if (klemm && hd && !g1) g1 = [-0.22, 1.13, 0.36];
    if ((koffer || k.bag) && !g1 && (hd || po === 'uhr') && vv < 2.4) { a1 = a1 * 0.35; e1 = -0.06; }   // schwere Tasche: der Arm hängt ruhig
    let n1 = 0, n2 = 0, r1 = 0, r2 = 0; { const zi = po === 'talkfrag' || po === 'zuckt' ? -0.55 : po === 'hoert' && p.lat > 0.42 ? 0.95 : po === 'lacht' ? 0.6 : p.veh ? 0.16 : 0; n1 = zi; n2 = -zi;
      const greif = (g, sx) => { const dx = g[0] - sx, dy2 = g[1] - 1.5, h = Math.hypot(dx, g[2] + 0.02), d = Math.hypot(h, dy2), L = Math.max(0.12, Math.min(0.468, d)), f = Math.PI - Math.acos(Math.max(-1, Math.min(1, (0.25 * 0.25 + 0.22 * 0.22 - L * L) / (2 * 0.25 * 0.22)))), th = Math.atan2(h, -dy2), v = Math.atan2(0.22 * Math.sin(f), 0.25 + 0.22 * Math.cos(f)); return [-(th - v), -f, Math.atan2(dx, g[2] + 0.02), Math.min(0.13, Math.max(0, d - 0.468))]; };   // zwei gleich lange Glieder: Kosinussatz
      if (g1) [a1, e1, n1, r1] = greif(g1, -sl + 0.031); if (g2) [a2, e2, n2, r2] = greif(g2, sr + 0.031); }
    let dr = 0; {   // Übergänge (3.9): jede neue Haltung wird aus der alten übergeblendet, Hinsetzen und Aufstehen langsamer
      const key = (po || 'geh') + (sb || '') + (p.carry ? 'c' : ''), V = [dy, l1, l2, a1, a2, tilt, lean, k1, k2, e1, e2, dreh, n1, n2, r1, r2]; let A = p.an; if (!A) A = p.an = { k: key, t: 9, d: 1, from: V, cur: V };
      if (!FLAT) {
        if (A.k !== key) { A.sitz = key.startsWith('sit') && !A.k.startsWith('sit') ? 1 : !key.startsWith('sit') && A.k.startsWith('sit') ? -1 : 0; A.d = A.sitz ? 1.15 : po === 'wurf' || po === 'pass' ? 0.12 : 0.34; A.k = key; A.t = 0; A.from = A.cur; }
        A.t += R.dt || 0.016; const q = Math.min(1, A.t / A.d), e = q * q * (3 - 2 * q); A.cur = V.map((v, i) => A.from[i] + (v - A.from[i]) * e); if (A.sitz && q < 1) {   // erst vorbeugen, dann das Gewicht über die Füße, dann strecken (hinsetzen genau umgekehrt)
          const auf = A.sitz < 0, w = auf ? Math.max(0, Math.min(1, (q - 0.28) / 0.72)) : Math.min(1, q / 0.78), ww = w * w * (3 - 2 * w); for (const i of [0, 1, 2, 7, 8]) A.cur[i] = A.from[i] + (V[i] - A.from[i]) * ww;
          const beug = Math.sin(Math.PI * Math.min(1, auf ? q * 1.18 : q)) * 0.62; A.cur[6] += beug; A.cur[5] -= beug * 0.45; A.cur[3] -= beug * 0.8; A.cur[4] -= beug * 0.8;
          const c = A.cur, fz = 0.4375 * (Math.sin(-c[1]) - Math.sin(c[1] + c[7])); p.sz = (0.436 - Math.max(0, fz)) * (auf ? 1 : Math.min(1, q * 5)); } else if (p.sz) { p.sz *= Math.exp(-(R.dt || 0.016) * (vv > 0.2 || key.startsWith('sit') ? 7 : 1.2)); if (p.sz < 0.01) p.sz = 0; } if (q < 0.6) hold = essen = null; A.hold = hold;
      }
      [dy, l1, l2, a1, a2, tilt, lean, k1, k2, e1, e2, dr, n1, n2, r1, r2] = A.cur; hold = A.hold;
    }
    const liegt = po === 'liegt' || po === 'liegestuetz' || (po === 'bauch' && t < 1.6), lg = liegt || p.lg ? (p.lg = Math.max(0, Math.min(1, (p.lg || 0) + (liegt ? po === 'bauch' ? 1.6 : 1 : -1) * (FLAT ? 0 : R.dt || 0.016) * 1.8))) : 0;
    const root = m4.mul(m4.mul(m4.tr(p.x + (p.ox || 0), CITY.G + (p.gy === undefined ? 0.1 : p.gy) + dy + lg * 0.22, p.z + (p.oz || 0)), lg ? m4.mul(m4.ry(gier), m4.rx(lg * 1.5708)) : p.sz ? m4.mul(m4.ry(gier), m4.tr(0, 0, p.sz)) : m4.ry(gier)), m4.sc(k.w * k.h * (p.veh ? 0.84 : 1), k.h * (p.veh ? 0.96 : 1), k.w * k.h * (p.veh ? 0.84 : 1))), top0 = lean ? m4.mul(root, m4.mul(m4.mul(m4.tr(0, 0.86, 0), m4.rx(lean)), m4.tr(0, -0.86, 0))) : root, top = dr ? m4.mul(top0, m4.ry(dr)) : top0;
    const T4 = new Float32Array(k.tint.flat());
    const leg = k.suit ? 'p_leg_suit' : k.uni ? 'p_leg_trupp' : 'p_leg', arm = k.suit ? 'p_arm_suit' : k.uni && k.uni !== 'pol' ? 'p_arm_trupp' : 'p_arm';
    const kleid = k.body === 'p_torso_dress' && !k.suit, bein = kleid ? 'p_leg_haut' : leg, sitzt = k1 > 1.1 && k2 > 1.1, gel = sitzt || (!FLAT && Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) < sicht(PRO.gel));   // weit weg genügt ein Bein aus einem Stück
    for (const [sx, l, kn] of [[-0.125, l1, k1], [0.125, l2, k2]]) { if (p.ab && p.ab.bein === (sx < 0 ? 0 : 1)) continue; const B = m4.mul(root, m4.mul(m4.mul(m4.tr(sx, 0.872, 0), m4.rx(l)), m4.sc(0.96, 1, 0.95))); if (!gel) cityPart(kleid ? 'p_leg' : leg, B, T4); else { cityPart(bein + '_o', B, T4); cityPart(bein + '_u', m4.mul(B, m4.mul(m4.mul(m4.tr(0, -0.4375, 0), m4.rx(kn)), m4.sc(0.98, sitzt ? 1.2 : 1, 0.98)))); } }   // etwas schmaler als der Oberkörper: nichts flackert mehr an der Hüfte
    cityPart(k.suit ? 'p_suit' : k.body, m4.mul(top, m4.tr(0, 0.875, 0)));
    if (kleid) {   // 5.4: die Bahnen folgen dem vorderen und dem hinteren Bein, heben sofort und fallen weich zurück
      const lv = Math.min(l1, l2), lh = Math.max(l1, l2), sz = Math.max(0, Math.min(1, (-lh - 0.45) / 0.7)), zv = Math.max(-1.46, Math.min(0, lv + 0.12 - sz * 0.1)), zh = Math.max(0, Math.min(1.1, lh - 0.12)), df = FLAT ? 0 : (R.dt || 0.016) * 2.6;
      if (!FLAT) { p.rv = Math.min(0, zv, (p.rv === undefined ? zv : p.rv) + df); if (p.rv < zv - 0.7) p.rv = zv - 0.7; p.rh = Math.max(zh, (p.rh === undefined ? zh : p.rh) - df); } const rv = p.rv === undefined ? zv : p.rv, rh = p.rh === undefined ? zh : p.rh, B = m4.mul(top, m4.tr(0, 0.9, 0)), hy = 1 - 0.86 * sz;
      cityPart('p_rock', m4.mul(B, m4.mul(m4.rx((rv * (1 - sz) + rh) * 0.5 - lean), m4.sc((gel ? 1 : 1.07) * (1 - 0.35 * sz), hy, (1 + (rh - rv * (1 - sz)) * 0.55) * (1 - 0.6 * sz)))));
      if (gel) { cityPart('p_rock_v', m4.mul(B, m4.rx(rv - lean))); cityPart('p_rock_h', m4.mul(B, m4.mul(m4.rx(rh - lean), m4.sc(0.985 - 0.3 * sz, hy, 1 - 0.6 * sz)))); }
    }
    const armM = (x, a, e, n, r) => { const th = -(a + e * 0.47); return m4.mul(top, m4.mul(Math.abs(n) > 0.01 ? m4.mul(m4.tr(x, 1.5, 0), m4.ry(n)) : m4.tr(x, 1.5, 0), r > 0.002 ? m4.mul(m4.tr(0, -Math.cos(th) * r, Math.sin(th) * r), m4.rx(a)) : m4.rx(a))); }, unten = (A, e) => m4.mul(A, m4.mul(m4.tr(0, -0.25, 0), m4.rx(e)));
    const A1 = armM(-sl, a1, e1, n1, r1), A2 = armM(sr, a2, e2, n2, r2), U1 = unten(A1, e1), U2 = unten(A2, e2), H1 = m4.mul(U1, m4.tr(0.031, -0.22, -0.031)), H2 = m4.mul(U2, m4.tr(0.031, -0.22, -0.031)), HA2 = m4.mul(U2, m4.tr(0, 0.25, 0));   // H = Mitte der Faust, HA2 = Armkoordinaten ab der Hand
    const auf = (s, nick = 0) => { const a = s === 1 ? a1 + e1 : a2 + e2, n = s === 1 ? n1 : n2; return m4.mul(s === 1 ? H1 : H2, m4.mul(m4.mul(m4.rx(-a), m4.ry(-n)), m4.rx(nick))); };   // aufrecht in der Hand, egal wie der Arm steht
    for (const [A, U, e] of [[A1, U1, e1], [A2, U2, e2]]) if (p.ab && p.ab.arm === (A === A1 ? 0 : 1)) continue; else if (gel && Math.abs(e) > 0.04) { cityPart(arm + '_o', A); cityPart(arm + '_u', m4.mul(U, m4.sc(0.97, 1, 0.97))); } else cityPart(arm, A);
    const head = m4.mul(top, m4.mul(m4.mul(m4.tr(0, 1.625, 0), m4.ry((p.look || 0) + look2 - dr)), m4.rx(tilt)));
    cityPart('p_head', head);
    if (!FLAT && Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) < 30) {   // Nahansicht: Mund beim Kauen und Reden, Blinzeln
      const chew = isst ? mundauf || (kau && S1(t * 12) > 0.1) : (po && (po.startsWith('talk') || po === 'schimpft' || po === 'fluestert' || (po === 'zuckt' && p.rd))) || sb === 'talk' ? S1(t * 13) + S1(t * 7.3) > 0.4 : po === 'cheer' || po === 'run' || po === 'lacht' || po === 'gaehn';
      if (chew) cityPart('p_mund', m4.mul(head, m4.mul(m4.tr(0, 0.01, 0.012), m4.sc(po === 'run' || mundauf ? 1.6 : 1.15, isst && !mundauf ? 0.6 : 1, 1)))); if ((t * 0.27 + p.lat * 3 + 0) % 1 < 0.035) cityPart('p_lid', m4.mul(head, m4.tr(0, 0, 0.01)));
    }
    if (k.hair) cityPart(k.hair, head); else if (k.hat && k.hat.startsWith('x_bommel')) cityPart(k.body === 'p_torso_dress' ? 'x_haar_lang' : 'x_haar_kurz', head); else if (!k.hat && !k.suit && !k.dwarf) cityPart(k.body === 'p_torso_dress' ? 'p_hair_long' : 'p_hair_short', head);   // Mütze ab: darunter sind Haare
    if (k.hat) cityPart(k.hat, head); if (k.beard) cityPart('p_beard', head);
    for (const a of k.acc || []) cityPart(a, a === 'p_glasses' || a === 'p_sonne' || a[2] === 's' && a.startsWith('x_schal') ? head : a === 'p_schuerze' ? m4.mul(top, m4.mul(m4.tr(0, 0.872, 0), m4.sc(1.05, 1, 1.07))) : a === 'p_klemm' ? m4.mul(top, m4.mul(m4.tr(0, 1.05, 0.42), m4.rx(-0.5))) : a === 'p_koffer' ? m4.mul(auf(1, a1 * 0.3 - lean), m4.tr(0, 0.55, 0)) : m4.mul(top, m4.mul(m4.tr(0, 0.872, 0), m4.sc(1.05, 1.004, 1.07))));   // Westen und Gürtel sitzen über dem Stoff, nicht darin
    if (hold === 'p_zeitung') cityPart(hold, m4.mul(top, m4.mul(m4.tr(0, 1.08, 0.5), m4.rx(-0.3)))); else if (hold === 'p_handy') cityPart(hold, po === 'film' ? m4.mul(top, m4.mul(m4.mul(m4.tr(0, 1.64, 0.46), m4.mul(m4.ry(Math.PI), m4.rz(1.5708))), m4.tr(-0.03, 0.66, 0))) : sb === 'tel' ? m4.mul(auf(2), m4.mul(m4.mul(m4.tr(-0.08, 0.03, 0.03), m4.ry(-1.5708)), m4.tr(-0.03, 0.66, 0))) : m4.mul(auf(2, 0.5), m4.mul(m4.mul(m4.tr(0, 0.1, 0.02), m4.ry(Math.PI)), m4.tr(-0.03, 0.66, 0)))); else if (hold && hold !== 'p_becher') cityPart(hold, HA2);
    if (hold === 'p_becher' || essen === 'p_becher') cityPart('p_becher', m4.mul(auf(2, -(essen ? hub : schluck) * 0.95), m4.tr(-0.03, 0.69, 0.02)));
    else if (essen && /doener|burger/.test(essen)) { const b = essen[2] === 'b', w = essen.endsWith('_c') ? 3 : essen.endsWith('_b') ? 5 : 7; if (ding) cityPart(essen, m4.mul(top, m4.mul(m4.mul(m4.tr(0, ding[1], ding[2] + 0.02), m4.rx(b ? -0.12 : -0.22)), m4.tr(b ? (3 - w / 2) / 22 : 0, b ? 0.36 : essen.endsWith('_c') ? 0.5 : 0.34, b ? -0.09 : -0.06)))); } else if (essen) cityPart(essen, HA2);
    if (p.waffe && !(k.megafon && po === 'mega')) {   // Stempel-Blaster: quer vor der Brust, angelegt, präsentiert oder auf dem Rücken
      const wf = p.waffe === 'w_ruecken' ? 'w_stempel' : p.waffe, w2 = waffeM ? waffeM : m4.mul(m4.mul(m4.tr(0.12, 1.12, -0.5), m4.rz(0.62)), m4.rx(-1.5708)); cityPart(wf, m4.mul(top, w2)); if (!FLAT && (p.rueck || 0) > 0.45 && po === 'anlegen') cityPart('w_blitz', m4.mul(top, m4.mul(w2, m4.mul(m4.tr(0, 0.06, 0.98), m4.rz(t * 20)))));
    }
    if (p.plakat) cityPart(p.plakat, m4.mul(auf(2, p.plakatRunter ? 1.3 : 0.05 * S1(t * 1.9 + p.lat * 7)), m4.tr(0, 0.05, 0)));
    if (p.akk && ding) cityPart('x_akkordeon', m4.mul(top, ding));
    if (p.schaufel) cityPart(p.schaufel === true ? 'p_schaufel' : p.schaufel, m4.mul(top, ding)); if (p.rechen && !p.schaufel) cityPart('p_rechen', m4.mul(top, ding));
    if (p.imbiss) cityPart(p.rest < 0.35 ? 'p_pommes2' : 'p_pommes', m4.mul(auf(1, 0.12), m4.tr(-0.03, 0.7, 0)));   // Tüte in der linken Hand, wird leerer
    if (p.putz) { cityPart('p_zange', HA2); cityPart('p_sack', m4.mul(auf(1, a1 * 0.3 - lean), m4.tr(-0.03, 0.56, 0))); }
    if (p.fern) cityPart('p_fernglas', head); if (p.megafon) { if (po === 'mega') { const M = m4.mul(head, m4.mul(m4.tr(0, 0.1, 0.29), m4.sc(0.8, 0.8, 0.8))); cityPart('p_megafon', M); if (!FLAT) for (let q = 0; q < 3; q++) { const u = (t * 1.6 + q / 3) % 1; cityPart('p_schall', m4.mul(M, m4.mul(m4.tr(0, 0, 0.95 + u * 1.5), m4.sc(0.35 + u * 0.75, 0.35 + u * 0.75, Math.max(0.05, 1 - u))))); } } else cityPart('p_megafon', m4.mul(auf(2, a2 * 0.3 - lean), m4.mul(m4.mul(m4.rx(1.15), m4.sc(0.68, 0.68, 0.68)), m4.tr(0, 0.2, -0.22)))); } if (p.lampe && !p.megafon) cityPart('p_lampe', HA2); if (p.schild) cityPart('p_schild', m4.mul(top, m4.tr(-0.22, 1.05, 0.52)));
    if (p.knueppel) cityPart('p_knueppel', m4.mul(gel && Math.abs(e2) > 0.04 ? m4.mul(A2, m4.mul(m4.tr(0, -0.25, 0), m4.rx(e2))) : A2, m4.mul(m4.tr(0.03, gel && Math.abs(e2) > 0.04 ? -0.27 : -0.52, 0.02), m4.rx(po === 'knueppel' ? -1.0 : -0.5))));
    if (p.carry) cityPart(p.carry, m4.mul(top, m4.tr(0, p.carry.startsWith('p_tablett') ? 1.13 : 1.04, 0.46)));
    if (p.eimer) cityPart('p_eimer', m4.mul(auf(1, po === 'giesst' ? 1.1 + S1(t * 3) * 0.1 : a1 * 0.3 - lean), m4.tr(0, 0.02, 0))); if (p.buerste) cityPart('p_buerste', HA2);
    if (p.dog) p.hand = [H2[12], H2[13] - 0.04, H2[14]];
    if (k.bag) { const hoch = Math.min(1, Math.max(0, (Math.abs(a1 + e1) - 0.75) * 2.5)); cityPart('p_bag', m4.mul(hoch > 0.5 ? m4.mul(U1, m4.mul(m4.tr(0.031, -0.06, -0.031), m4.mul(m4.rx(-(a1 + e1)), m4.ry(-n1)))) : auf(1, a1 * 0.3 - lean), m4.tr(0, 0.6, 0))); }   // hängt in der Hand; braucht man die Hand, rutscht die Tasche in die Armbeuge
    if (k.box) cityPart('p_box', m4.mul(top, m4.tr(0, 1.04, 0.47)));
  }
  // Haltungen, bei denen die Hände an einer bestimmten Stelle sein müssen: [linke Hand, rechte Hand] im Oberkörper
  const HAENDE = { streut: (t, S) => [null, [0.34 + S(t * 3.2) * 0.3, 1.06 + Math.abs(S(t * 3.2)) * 0.08, 0.44]], friert: (t, S) => [[0.22, 1.3 + S(t * 9) * 0.07, 0.3], [-0.22, 1.34 - S(t * 9) * 0.07, 0.36]], haucht: (t, S) => [[-0.07, 1.6 + S(t * 3) * 0.012, 0.42], [0.07, 1.6 + S(t * 3) * 0.012, 0.42]], abklopfen: (t, S) => [null, [-0.3, 1.46 + Math.abs(S(t * 11)) * 0.08, 0.24]], armeZu: () => [[0.17, 1.2, 0.34], [-0.17, 1.27, 0.38]], spaeht: () => [null, [0.17, 1.86, 0.4]], klatscht: (t, S) => { const q = 0.035 + Math.abs(S(t * 8.5)) * 0.14; return [[-q, 1.32, 0.46], [q, 1.32, 0.46]]; }, schwitzt: (t, S) => [null, [0.04 + S(t * 4.5) * 0.12, 1.84, 0.36]], staunt: () => [null, [0.13, 1.56, 0.38]], fluestert: () => [null, [0.13, 1.6, 0.42]] };
  const JOELK = { body: 'p_torso_broad', hat: 'p_hood', beard: true, h: 0.74, w: 1.22, tint: [[0.18, 0.5, 0.24], [0.35, 0.25, 0.15], [0.86, 0.66, 0.5], [0.55, 0.3, 0.12]] };
  const CARH = { car_hatch: 24, car_sedan: 23, car_kombi: 24, car_suv: 28, car_sport: 19, car_van: 34, car_pickup: 27, car_truck: 33, car_taxi: 23, car_police: 24, car_post: 32, car_post2: 38, car_x: 19, car_fin: 24, car_swat: 36 };   // Dachhöhe in Pixeln (siehe autos())
  const LOOKS = { x: MRXK, joel: JOELK,   // Story-Figuren und Beamte
    bau: { body: 'p_torso_broad', hair: 'p_hair_bun', hat: 'p_helm', acc: ['p_weste', 'p_klemm'], h: 0.98, w: 1.04, tint: [[0.9, 0.88, 0.8], [0.22, 0.26, 0.36], [0.86, 0.66, 0.5], [0.42, 0.27, 0.15]] },
    fin: { body: 'p_torso_slim', hair: 'p_hair_short', acc: ['p_glasses', 'p_koffer'], h: 1.06, w: 0.92, tint: [[0.3, 0.36, 0.48], [0.22, 0.26, 0.36], [0.95, 0.82, 0.7], [0.62, 0.64, 0.68]] } };
  function drawDog(g) {
    // 5.4: Beine laufen über Kreuz, die Rute wedelt, der Kopf schaut sich um und schnüffelt; wartet der Mensch, setzt sich der Hund
    const q = g.sc || 0.95, sn = g.sn || 0, si = g.si || 0, v = Math.min(1, (g.v || 0) * 0.8), S1 = Math.sin, t = R.time + q * 7, T = new Float32Array(g.tint.flat()), hop = Math.abs(S1(g.hop * 9)) * 0.3 * g.hop, renn = Math.max(0, Math.min(1, ((g.v || 0) - 1.6) / 1.6));
    const M = m4.mul(m4.mul(m4.tr(g.x, CITY.G + 0.1 + hop + Math.abs(S1(g.ph)) * v * 0.025 - si * 0.045 * q, g.z), m4.ry(g.yaw)), m4.sc(q * (g.w || 1), q, q * (g.l || 1))), K = m4.mul(M, m4.mul(m4.mul(m4.tr(0, 0.32, -0.2), m4.rx(-si * 0.62 + sn * 0.12 + S1(g.ph * 2) * renn * 0.08)), m4.tr(0, -0.32, 0.2)));
    cityPart('hund_k', K, T);
    cityPart('hund_kopf', m4.mul(K, m4.mul(m4.mul(m4.tr(0.03, 0.47, 0.27), m4.ry(sn > 0.3 ? S1(t * 3.1) * 0.35 : v < 0.1 ? S1(t * 0.7) * 0.5 : 0)), m4.rx(si * 0.62 + sn * 0.95 + (sn > 0.3 ? S1(t * 9) * 0.06 : 0) - g.hop * 0.25))));
    cityPart('hund_rute', m4.mul(K, m4.mul(m4.mul(m4.tr(0.03, 0.42, -0.3), m4.ry(S1(t * (g.hop > 0 || v < 0.1 ? 13 : 8)) * (0.45 + si * 0.25))), m4.rx(-0.15 + renn * 0.5))));
    for (const [x, z, a] of [[-0.06, 0.22, 1], [0.125, 0.22, -1], [-0.06, -0.24, -1], [0.125, -0.24, 1]]) { const hi = z < 0; cityPart('hund_bein', m4.mul(hi ? M : K, m4.mul(m4.tr(x, hi ? 0.25 - si * 0.09 : 0.25, z + (hi ? si * 0.16 : 0)), m4.rx(hi ? S1(g.ph) * a * (0.55 + renn * 0.35) * v - si * 1.35 : S1(g.ph) * a * (0.55 + renn * 0.35) * v + si * 0.6))), T); }
  }
  function drawLeash(p) {   // Leine von der Hand zum Halsband, hängt umso mehr durch, je näher der Hund ist
    const g = p.dog, q = g.sc || 0.95; if (!p.hand) return; const [hx, hy, hz] = p.hand, n = 9;
    const f = 0.27 * q * (g.l || 1), kx = g.x + Math.sin(g.yaw) * f, kz = g.z + Math.cos(g.yaw) * f, ky = CITY.G + 0.1 + (0.5 - 0.16 * (g.sn || 0)) * q, L = Math.hypot(kx - hx, ky - hy, kz - hz), sag = Math.max(0.03, Math.min(0.4, (1.7 - L) * 0.38));
    for (let i = 0; i <= n; i++) { const t = i / n; box(hx + (kx - hx) * t, Math.max(CITY.G + 0.14, hy + (ky - hy) * t - sag * 4 * t * (1 - t)), hz + (kz - hz) * t, 0.045, 0.045, 0.045, 0.62, 0.12, 0.12, 0); if (i < n) { const u = t + 0.5 / n; box(hx + (kx - hx) * u, Math.max(CITY.G + 0.14, hy + (ky - hy) * u - sag * 4 * u * (1 - u)), hz + (kz - hz) * u, 0.035 + Math.abs(kx - hx) / n, 0.035, 0.035 + Math.abs(kz - hz) / n, 0.62, 0.12, 0.12, 0); } }
  }
  // Schatten von Menschen, Hunden und Autos (3.9): gleiche Haltung wie die Figur, Richtung und Länge von Sonne oder Mond.
  // Stencil: überlappende Körperteile dunkeln nur einmal ab.
  // Weicher Kontaktschatten unter Fahrzeugen: ein sanft auslaufender Fleck statt der früheren schwarzen Platte
  const PKo = prog(gl, `#version 300 es
uniform mat4 uVP; uniform vec4 uP; uniform vec2 uH; out vec2 vQ; void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=q*(uH+.55); float s=sin(uP.w),c=cos(uP.w); gl_Position=uVP*vec4(uP.x+vQ.x*c+vQ.y*s,uP.y,uP.z-vQ.x*s+vQ.y*c,1.); }`, `#version 300 es
precision highp float; in vec2 vQ; uniform vec2 uH; out vec4 o; void main(){ vec2 d=abs(vQ)-uH+.35; float l=length(max(d,0.))+min(max(d.x,d.y),0.); o=vec4(0.,0.,.02,.5*(1.-smoothstep(-.35,.75,l))); }`);
  function kontakt() {
    const u = PKo.u; gl.useProgram(PKo.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.bindVertexArray(VAO0); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    for (const c of [...(CITY.parked || []), ...CITY.cars, ...CITY.jagd, ...CITY.eigen]) { if (c.hid || !seen(c.x, CITY.G, c.z, 5) || Math.hypot(c.x - cam.eye[0], c.z - cam.eye[2]) > 160) continue; const b = CITY.idx[c.k].b; gl.uniform4f(u.uP, c.x, CITY.G + 0.035 + (c.hy || 0), c.z, c.yaw); gl.uniform2f(u.uH, Math.min(b[3], c.k === 'bus' ? 1.25 : 1.05), b[5] - 0.1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); gl.useProgram(PMg.p);
  }
  // Nachts: Schein der Laternen, Scheinwerfer mit Lichtkegel, Rücklichter – alles in einem Zeichenaufruf
  const GLW = { n: 0, max: MOBILE ? 900 : 2400, d: new Float32Array((MOBILE ? 900 : 2400) * GSTRIDE), vao: gl.createVertexArray(), vb: gl.createBuffer() };
  gl.bindVertexArray(GLW.vao); gl.bindBuffer(gl.ARRAY_BUFFER, GLW.vb); gl.bufferData(gl.ARRAY_BUFFER, GLW.d.byteLength, gl.DYNAMIC_DRAW);
  [[0, 3, 0], [1, 4, 3], [2, 4, 7]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, GSTRIDE * 4, o * 4); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
  const glow = (x, y, z, sx, sz, yaw, kind, c, i) => { if (GLW.n < GLW.max) GLW.d.set([x, y, z, sx, sz, yaw, kind, c[0], c[1], c[2], i], GLW.n++ * GSTRIDE); };
  // Leuchttafeln im Burger-Laden: echtes Bild auf drei Flächen über der Theke
  const TAF = { p: null, tex: null, ok: false, vao: gl.createVertexArray() };
  function tafelLoad() {
    TAF.tex = gl.createTexture(); const im = new Image(); im.onload = () => {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TAF.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.bindTexture(gl.TEXTURE_2D, null); TAF.ok = true;
    }; im.src = 'img/erz/burgertafel.webp';
  }
  function tafelDraw(fc, fogR) {
    const r = CITY.ok && CITY.st && !ISLE && CITY.rooms.b_burger; if (!r || !seen(r.x, CITY.G + 3, r.z, 14)) return;
    if (!TAF.tex) { TAF.p = prog(gl, VS_TAF, FS_TAF); tafelLoad(); } if (!TAF.ok) return;
    const u = TAF.p.u; gl.useProgram(TAF.p.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniformMatrix4fv(u.uM, false, m4.mul(m4.tr(r.x, r.y, r.z), m4.ry(r.yaw))); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uFog, fc); gl.uniform2fv(u.uFogR, [fogR[0] + 30, fogR[1] + 120]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TAF.tex); gl.uniform1i(u.uT, 0); gl.bindVertexArray(TAF.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null);
  }
  const LED = createLed(gl, prog, { m4 });
  function ledDraw(fc, fogR) {   // Leuchtschriften: Bus, Kino, Apotheke, Haltestelle, Basis
    if (!CITY.ok || !CITY.st || ISLE) return; const L = [], hs = (o, y = CITY.G) => m4.mul(m4.tr(o.x, y, o.z), m4.ry(o.yaw)), nah = (o, d) => Math.hypot(o.x - cam.eye[0], o.z - cam.eye[2]) < d && seen(o.x, CITY.G + 2, o.z, 8);
    for (const c of CITY.cars) if (c.k === 'bus' && nah(c, 90)) { const M = hs(c, CITY.G - 0.02); L.push([m4.mul(M, m4.tr(0, 2.78, 4.9)), 1.95, 0.29, 'bus']); L.push([m4.mul(M, m4.mul(m4.tr(-1.262, 2.8, 0.6), m4.ry(-Math.PI / 2))), 2.6, 0.3, 'bus']); L.push([m4.mul(M, m4.mul(m4.tr(1.262, 2.8, 0.6), m4.ry(Math.PI / 2))), 2.6, 0.3, 'bus']); }
    for (const b of CITY.einb) if (b.k === 'f_h13' && nah(b, 140)) L.push([m4.mul(hs(b), m4.tr(0, 3.97, 1.93)), 7.4, 0.62, 'kino']);
    { const q = CITY.rooms.b_drug; if (q && nah(q, 120)) L.push([m4.mul(hs(q, q.y), m4.tr(-3.45, 3.72, 0.16)), 2.6, 0.42, 'apo']); }
    for (const q of CITY.halt || []) if (nah(q, 70)) L.push([m4.mul(hs(q, CITY.G + 0.1), m4.tr(0, 2.58, 0.68)), 2.4, 0.26, 'halt']);
    if (CITY.basis) { const [x, z] = basis.P(0, 0.64), o = { x, z, yaw: -Math.PI / 2 }; if (nah(o, 170)) L.push([m4.mul(hs(o), m4.tr(0, 7.32, -0.32)), 1.9, 0.6, 'amt']); }
    if (S.sturz.dikt) for (const q of CITY.ledAmt || []) if (nah(q, 90)) L.push([m4.mul(hs(q), m4.tr(0, 2.5, 0.2)), 2.2, 0.5, 'amt']);
    LED.draw(L, { vp: cam.vp, eye: cam.eye, fog: fc, fogR: [fogR[0] + 30, fogR[1] + 120], zeit: R.time, p: DS.p, zu: tag.zu('b_drug') });
  }
  const FENSTER = { f_h09: [-4.25, 4.25], f_h10: [-4, 4], f_h13: [-4.5, 4.5] };
  function glasDraw() {   // echte Scheiben: nach dem Himmel, durchsichtig, spiegeln am Rand stärker
    if (!CITY.ok || !CITY.st || ISLE) return; const u = PMg.u, wT = new Float32Array(12).fill(1), d = (o, n) => Math.hypot(o.x - cam.eye[0], o.z - cam.eye[2]) < n;
    gl.useProgram(PMg.p); gl.bindVertexArray(CITY.vao); gl.uniform1f(u.uGla, 1); gl.uniform1f(u.uSpec, 0.8); gl.uniform1f(u.uPx, 0); gl.uniform1f(u.uX, 0); gl.uniform3fv(u.uRimC, [0.75, 0.88, 1]); gl.uniform3fv(u.uT, wT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    for (const c of [...CITY.cars, ...CITY.jagd, ...CITY.eigen, ...(CITY.parked || [])]) if (!c.hid && CITY.idx[c.k + '_g'] && d(c, sicht(PRO.glas)) && seen(c.x, CITY.G + 1, c.z, 4)) cityPart(c.k + '_g', c.KM || m4.mul(m4.tr(c.x, CITY.G - 0.02, c.z), m4.ry(c.yaw)));
    const sch = (o, y, a, b, z) => cityPart('glas', m4.mul(m4.mul(m4.tr(o.x, y, o.z), m4.ry(o.yaw)), m4.mul(m4.tr((a + b) / 2, 0.75, z), m4.sc(b - a, 2.1, 0.4))));
    for (const k in CITY.rooms) { const o = CITY.rooms[k]; if (d(o, 60) && seen(o.x, CITY.G + 2, o.z, 7)) sch(o, o.y, ROOMK[k].w[0], ROOMK[k].w[1], -0.16); if (ROOMK[k].gl && d(o, 60)) for (const [a, b, y, hh] of ROOMK[k].gl) cityPart('glas', m4.mul(m4.mul(m4.tr(o.x, o.y, o.z), m4.ry(o.yaw)), m4.mul(m4.tr((a + b) / 2, y, -0.16), m4.sc(b - a, hh, 0.4)))); } for (const b of CITY.einb) if (FENSTER[b.k] && d(b, 60) && seen(b.x, CITY.G + 2, b.z, 7)) sch(b, CITY.G, ...FENSTER[b.k], -0.2);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.uGla, 0); gl.uniform1f(u.uSpec, 0); gl.bindVertexArray(null);
  }
  function glowDraw(fogR) {
    if (!CITY.ok || !CITY.st || ISLE || (DS.lamp < 0.01 && !winter.aktiv)) return; const I = DS.lamp; GLW.n = 0;
    for (const l of CITY.lampH) glow(l[0], l[1], l[2], 1.3, 0, 0, 0, [1, 0.74, 0.4], 0.7 * I);
    for (const c of [...CITY.cars, ...CITY.jagd, ...CITY.eigen]) {
      if (c.hid || c.leer || !seen(c.x, CITY.G, c.z, 10)) continue; const b = CITY.idx[c.k].b, s = Math.sin(c.yaw), k = Math.cos(c.yaw), at = (x, z) => [c.x + x * k + z * s, c.z - x * s + z * k], zf = b[5] - 0.05, zb = b[2] + 0.05, [fx0, fz0] = at(0, zf);
      glow(fx0, CITY.G + 0.19, fz0, 2.5, 8.5, c.yaw, 1, [1, 0.9, 0.66], 0.55 * I);
      for (const x of [-0.72, 0.72]) { const [hx, hz] = at(x, zf), [rx, rz] = at(x, zb); glow(hx, CITY.G + 0.6, hz, 0.75, 0, 0, 0, [1, 0.94, 0.75], 0.9 * I); glow(rx, CITY.G + 0.6, rz, 0.55, 0, 0, 0, [1, 0.14, 0.08], 0.8 * I); }
    }
    for (const p of betrieb.acts) if (p.lampe && !p.hid && seen(p.x, CITY.G, p.z, 6)) { const s = Math.sin(p.yaw + (p.look || 0) * 0.6), k = Math.cos(p.yaw + (p.look || 0) * 0.6); glow(p.x + s * 0.9, CITY.G + 0.2, p.z + k * 0.9, 1.25, 5.5, p.yaw + (p.look || 0) * 0.6, 1, [1, 0.95, 0.75], 0.5 * I); glow(p.x + s * 0.8 + k * 0.3, CITY.G + 1.15, p.z + k * 0.8 - s * 0.3, 0.4, 0, 0, 0, [1, 0.95, 0.8], 0.8 * I); }   // Taschenlampen
    basis.licht(glow, I); alltag.licht(glow, I); baustelle.licht(glow, I); winter.licht(glow, I); raeumen.licht(glow); fahndung.licht(glow);
    for (const q of CITY.sucher) if (seen(q.x, CITY.G, q.z, 14)) { const y = q.yaw + Math.sin(R.time * 0.35 + q.ph) * 0.9; glow(q.x + Math.sin(y) * 0.6, CITY.G + 0.24, q.z + Math.cos(y) * 0.6, 3.2, 17, y, 1, [0.92, 1, 0.8], 0.42 * I); glow(q.x + Math.sin(q.yaw) * 0.5, CITY.G + 2, q.z + Math.cos(q.yaw) * 0.5, 1, 0, 0, 0, [1, 1, 0.85], 0.9 * I); }   // Suchscheinwerfer
    if (bahn.bereit()) for (const k in bahn.NETZ) for (const z of bahn.NETZ[k].zuege) { const c = z.wagen[0]; if (c.y < -4) continue; const x = c.x + Math.sin(c.yaw) * 7.7, q = c.z + Math.cos(c.yaw) * 7.7; for (const o of [-0.9, 0.9]) glow(x + Math.cos(c.yaw) * o, CITY.G + c.y + 1.45, q - Math.sin(c.yaw) * o, 1.1, 0, 0, 0, [1, 0.95, 0.8], I); glow(x, CITY.G + c.y + 0.3, q, 2.6, 13, c.yaw, 1, [1, 0.92, 0.7], 0.45 * I); }
    gl.useProgram(PGl.p); gl.uniformMatrix4fv(PGl.u.uVP, false, cam.vp); gl.uniform3fv(PGl.u.uCR, cam.r); gl.uniform3fv(PGl.u.uCU, cam.u); gl.uniform3fv(PGl.u.uEye, cam.eye); gl.uniform2fv(PGl.u.uFogR, [fogR[0] + 30, fogR[1] + 120]);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(GLW.vao); gl.bindBuffer(gl.ARRAY_BUFFER, GLW.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, GLW.d.subarray(0, GLW.n * GSTRIDE));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, GLW.n); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function inView(b) {   // liegt der Kasten ganz außerhalb einer Bildkante?
    const m = cam.vp; let l = 0, r = 0, u = 0, d = 0, n = 0;
    for (let i = 0; i < 8; i++) { const x = b[i & 1 ? 3 : 0], y = b[i & 2 ? 4 : 1], z = b[i & 4 ? 5 : 2], X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (X < -w) l++; if (X > w) r++; if (Y < -w) d++; if (Y > w) u++; if (w < 0) n++; }
    return l < 8 && r < 8 && u < 8 && d < 8 && n < 8;
  }
  function cityStatic() {   // sichtbare Felder; nebeneinander liegende in einem Aufruf
    let o = -1, e = 0, t = 0, berg = null; const go = () => { if (o >= 0) { gl.drawArrays(gl.TRIANGLES, o, e - o); t += e - o; } };
    const e0 = cam.eye, fw = sicht(PRO.fein); for (const c of CITY.st.cells) { if (c.fein && Math.hypot(Math.max(c.b[0] - e0[0], 0, e0[0] - c.b[3]), Math.max(c.b[1] - e0[1], 0, e0[1] - c.b[4]), Math.max(c.b[2] - e0[2], 0, e0[2] - c.b[5])) > fw) continue; if (!inView(c.b)) continue; if (c.b[3] - c.b[0] > 500) { berg = c; continue; } if (c.o !== e || o < 0) { go(); o = c.o; } e = c.o + c.n; } go(); if (berg) { const f = R.fogC; gl.uniform2f(PMg.u.uFogR, f[0] + 90 - 60 * DS.night, f[1] + 330 - 190 * DS.night); o = berg.o; e = o + berg.n; go(); gl.uniform2f(PMg.u.uFogR, f[0] + 30, f[1] + 120); } CITY.drawn = t / 3;
  }
  function cityDraw(fc, fogR) {
    if (!CITY.ok || !CITY.st || !CITY.st.n) return;
    R.fogC = fogR; gl.useProgram(PMg.p);
    gl.uniformMatrix4fv(PMg.u.uVP, false, cam.vp); gl.uniform3fv(PMg.u.uSun, sun); gl.uniform1f(PMg.u.uG, CITY.G); gl.uniform3fv(PMg.u.uFog, fc); gl.uniform2fv(PMg.u.uFogR, [fogR[0] + 30, fogR[1] + 120]);
    gl.uniform3fv(PMg.u.uEye, cam.eye); gl.uniform3fv(PMg.u.uTint, mine.tint); gl.uniform1f(PMg.u.uX, 0); gl.uniform1f(PMg.u.uTime, R.time); gl.uniform3fv(PMg.u.uT, TINT0); shadowUniforms(PMg); gl.uniform1f(PMg.u.uSpec, 0); gl.uniform1f(PMg.u.uGl, 0); winter.uniforms(PMg.u); gl.uniform1f(PMg.u.uDk, winter.stufe());
    gl.uniform1f(PMg.u.uDet, DETAIL ? 1 : 0.45); gl.uniform1f(PMg.u.uPx, 4); gl.uniformMatrix4fv(PMg.u.uM, false, m4.id()); gl.bindVertexArray(CITY.st.vao); cityStatic(); if (R.ich) fahndung.bruch(); bahn.oberwelt(PMg.u);
    if (GRAS.n) {   // Grasbüschel: wiegen sich im Wind und weichen Menschen und Hunden aus
      const u = GRAS.p.u, L = []; for (const p of [...CITY.peds, ...betrieb.acts, ...CITY.walk]) { if (p.hid || p.veh || p.room) continue; const d = Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]); if (d < 60) L.push([d, p.x, p.z]); if (p.dog && d < 60) L.push([d, p.dog.x, p.dog.z]); } L.sort((a, b) => a[0] - b[0]); const A = new Float32Array(24).fill(1e4); L.slice(0, 12).forEach((q, i) => { A[i * 2] = q[1]; A[i * 2 + 1] = q[2]; });
      gl.useProgram(GRAS.p.p); shadowUniforms(GRAS.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform1f(u.uTime, R.time); alltag.grasTex(gl, u); gl.uniform2fv(u.uP, A); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uFog, fc); gl.uniform2fv(u.uFogR, [fogR[0] + 30, fogR[1] + 120]);
      gl.bindVertexArray(GRAS.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 15, GRAS.n); gl.useProgram(PMg.p);
    }
    kontakt(); gl.bindVertexArray(CITY.vao); gl.uniform1f(PMg.u.uPx, 0); gl.uniform1f(PMg.u.uSnK, 0);   // Wolken, Vögel und Leute tragen keinen Schnee
    const lum = Math.min(1, (fc[0] + fc[1] + fc[2]) / 3 * 1.15), cw = fc.map((q) => (q * (1 - lum) + lum) * 1.35), cloudT = new Float32Array([...cw, 1, 1, 1, 1, 1, 1, 1, 1, 1]);   // Wolken in der Stimmung der Mine
    for (const c of CITY.clouds || []) {
      const a = c.a + R.time * c.v, x = W / 2 + Math.cos(a) * c.r, y = CITY.G + c.y, z = D / 2 + Math.sin(a) * c.r, d = Math.hypot(x - cam.eye[0], y - cam.eye[1], z - cam.eye[2]), q = Math.max(0, Math.min(1, (d - 34) / 34)), k = c.s * q * q * (3 - 2 * q); if (k < 0.02) continue;
      cityPart(c.k, m4.mul(m4.mul(m4.tr(x, y, z), m4.ry(c.yaw)), m4.sc(k, k * c.sy, k * c.sz)), cloudT);
    }
    gl.uniform1f(PMg.u.uPx, 8);
    if (DETAIL) for (const c of CITY.birds || []) {
      const t = R.time + c.t0, n = Math.floor(t / c.per), l = (t % c.per) * c.sp - 170; if (l > 170) continue;
      const a = c.a + n * 2.4, bow = Math.sin(l * 0.02 + c.ph) * 9, dx = Math.sin(a), dz = Math.cos(a), o = c.off + bow, tn = Math.cos(l * 0.02 + c.ph) * 0.18, glide = Math.sin(R.time * 0.8 + c.ph) > 0.1;
      cityPart(!glide && Math.sin(R.time * 11 + c.ph) > 0 ? 'vogel1' : 'vogel2', m4.mul(m4.mul(m4.tr(W / 2 + dx * l + dz * o, CITY.G + c.y + Math.sin(R.time * 0.6 + c.ph) * 1.8, D / 2 + dz * l - dx * o), m4.ry(a + tn)), m4.rz(-tn * 1.5)));
    }
    if (CITY.chim && CITY.chim.length && R.parts.length < 300 && Math.random() < (R.dt || 0.016) * 7) { const q = CITY.chim[(Math.random() * CITY.chim.length) | 0]; part({ k: 2, x: q[0], y: q[1] + 0.3, z: q[2], vx: 0.5, vy: 1.3, vz: 0.2, s: 0.55, c: [0.7, 0.7, 0.72], e: 0, life: 4.5, t: 0, rot: 0, rs: 0.3 }); }
    const carBox = (c) => CITY.idx[c.k].b;
    const wheels = (c, y0 = 0) => {   // vier Räder: rollen mit dem Tempo, vorn lenken sie ein
      if (Math.hypot(c.x - cam.eye[0], c.z - cam.eye[2]) > (MOBILE ? 75 : 115)) return; const b = carBox(c), bus = c.k === 'bus', wz = b[5] - 0.875, wx = bus ? 1.08 : b[3] - 0.24, q = bus ? 1.12 : c.k === 'car_suv' || c.k === 'car_truck' || c.k === 'car_post2' || c.k === 'car_swat' ? 1.08 : 1, fein = Math.hypot(c.x - cam.eye[0], c.y || 0, c.z - cam.eye[2]) < (MOBILE ? 9 : 17) && Math.abs(cam.eye[1] - CITY.G) < 12 ? '_f' : '', k = bus ? 'rad_gross' : c.k === 'car_sport' || c.k === 'car_x' ? 'rad_sport' : 'rad', M = m4.mul(m4.tr(c.x, CITY.G + y0, c.z), m4.ry(c.yaw)), ro = m4.rx(c.roll || 0);
      for (const z of bus ? [2, -3.375] : [wz, -wz]) for (const x of [wx, -wx]) { let T = m4.mul(M, m4.tr(x, (bus ? 0.5 : 0.39) * (bus ? 1 : q), z)); if (z > 0) T = m4.mul(T, m4.ry(c.steer || 0)); T = m4.mul(T, ro); cityPart(k + fein, q === 1 ? T : m4.mul(T, m4.sc(1, q, q))); }
    };
    for (const c of CITY.parked || []) { if (!seen(c.x, CITY.G + 1, c.z, 4)) continue; winter.auto(PMg.u, c, true); cityPart(c.k, m4.mul(m4.tr(c.x, CITY.G - 0.02, c.z), m4.ry(c.yaw)), new Float32Array([...c.col, 1, 1, 1, 1, 1, 1, 1, 1, 1])); gl.uniform1f(PMg.u.uSnK, 0); gl.uniform1f(PMg.u.uSnA, 0); wheels(c); }
    for (const r of CITY.rotors || []) cityPart('rotor', m4.mul(m4.mul(m4.tr(r.x, r.y, r.z), m4.ry(r.yaw)), m4.mul(m4.rz(R.time * r.sp + r.ph), m4.sc(r.q, r.q, r.q))));
    const dt0 = Math.max(1e-3, R.dt || 0.016), T0 = new Float32Array(12).fill(1);
    for (const c of [...CITY.cars, ...CITY.jagd, ...CITY.eigen]) {
      if (c.hid || c.panzer) continue; const ds = c.v * dt0, dy = Math.atan2(Math.sin(c.yaw - (c.py === undefined ? c.yaw : c.py)), Math.cos(c.yaw - (c.py === undefined ? c.yaw : c.py))); c.py = c.yaw; c.roll = (c.roll || 0) + ds / 0.38; if (ds > 0.004) c.steer = c.lenk !== undefined ? c.lenk : (c.steer || 0) + (Math.max(-0.6, Math.min(0.6, dy / ds * c.hl * 1.5)) - (c.steer || 0)) * Math.min(1, dt0 * 8);
      if (!seen(c.x, CITY.G + 1, c.z, 6)) continue; const wk = c.k === 'bus' ? 0.35 : 1, ac = Math.max(-7, Math.min(5, (c.v - (c.vv === undefined ? c.v : c.vv)) / dt0)); c.vv = c.v; c.fk = (c.fk || 0) + (-ac * 0.005 * wk - (c.fk || 0)) * Math.min(1, dt0 * 5); c.fr = (c.fr || 0) + (Math.max(-0.06, Math.min(0.06, dy / dt0 * c.v * 0.012)) * wk - (c.fr || 0)) * Math.min(1, dt0 * 5);   // Federung: nickt beim Bremsen, neigt sich in der Kurve
      const M = c.KM = m4.mul(m4.mul(m4.tr(c.x, CITY.G - 0.02 + (c.hy || 0) + Math.sin(R.time * 9 + c.hl * 7) * 0.004 * Math.min(1, c.v), c.z), m4.ry(c.yaw)), m4.mul(m4.mul(m4.tr(0, 0.3, 0), m4.rx(c.fk)), m4.mul(m4.rz(c.fr), m4.tr(0, -0.3, 0)))); winter.auto(PMg.u, c, false); cityPart(c.k, M, new Float32Array([...c.col, 1, 1, 1, 1, 1, 1, 1, 1, 1])); gl.uniform1f(PMg.u.uSnK, 0); gl.uniform1f(PMg.u.uSnA, 0); wheels(c, c.hy || 0);
      if (c.post) {   // Fahrertür und Hecktüren mit eigenen Angeln
        const b = carBox(c), hw = b[3] - 0.125, L = b[5] - 0.125, a = c.post.tv || 0, e = (c.post.th || 0) * 2.1; cityPart(c.k + '_t', m4.mul(M, m4.mul(m4.tr(hw, 0, L - 0.625), m4.ry(-1.15 * a)))); cityPart(c.k + '_h', m4.mul(M, m4.mul(m4.tr(-hw, 0, -L), m4.ry(e)))); cityPart(c.k + '_h', m4.mul(M, m4.mul(m4.mul(m4.tr(hw, 0, -L), m4.ry(-e)), m4.sc(-1, 1, 1))));
      }
      if (c.k === 'bus') { const d = c.bus ? c.bus.door : 0; for (const z of [-2.75, 3.25]) for (const q of [0, 1]) cityPart('bus_tuer', m4.mul(M, m4.tr(-1.2 - d * 0.1, 0.5, z + q * 0.625 + (q ? 1 : -1) * d * 0.58))); }
      else if (!(c.post && c.post.out) && !c.leer && !(R.ich && R.ich.auto === c && !c.mit && R.ich.fp) && Math.hypot(c.x - cam.eye[0], c.z - cam.eye[2]) < 48) {   // Fahrer hinter dem Lenkrad
        if (R.ich && R.ich.auto === c && !c.mit) { c.dr0 = c.dr0 || c.dr; c.dr = { t: new Float32Array(R.ich.tint.flat()), h: R.ich.hat || R.ich.hair }; } else if (!c.dr) c.dr = c.k === 'car_x' ? { t: new Float32Array(MRXK.tint.flat()), h: 'p_fedora' } : /police|fin|swat/.test(c.k) ? { t: new Float32Array([0.3, 0.3, 0.3, 1, 1, 1, ...cpick(SKINS3), ...cpick(CHAIRS)]), h: { car_police: 'p_muetze_pol', car_fin: 'p_muetze_fin', car_swat: 'p_helm_swat' }[c.k] } : { t: new Float32Array([...cpick(TOPS), 1, 1, 1, ...cpick(SKINS3), ...cpick(CHAIRS)]), h: cpick(['p_hair_short', 'p_hair_long', 'p_hair_bun', 'p_cap']) }; const b = carBox(c), zz = c.k === 'car_truck' ? b[5] - 0.72 : /post/.test(c.k) ? b[5] - 1.08 : /van|swat/.test(c.k) ? b[5] - 1.32 : c.k === 'car_sport' || c.k === 'car_x' ? 0.17 : 0.36;
          const dach = ((CARH[c.k] || 24) - 2) / 16, q = c.k === 'car_sport' || c.k === 'car_x' ? 0.52 : 0.62, oben = Math.max(CITY.idx.p_head.b[4], c.dr.h ? CITY.idx[c.dr.h].b[4] : 0) * q, hy = Math.min(dach - 0.04 - oben, /van|post|truck|suv|swat/.test(c.k) ? 1.24 : 0.98), sl = m4.mul(M, m4.tr(R.ich && R.ich.auto === c && !c.mit && R.ich.sitz ? -0.4 : 0.4, 0, zz));   // Kopf samt Hut bleibt unter dem Dach, Schultern unter dem Fenster
          const D2 = m4.mul(sl, m4.mul(m4.tr(0, hy, 0), m4.sc(q, q, q))); cityPart('p_head', D2, c.dr.t); if (c.dr.h) cityPart(c.dr.h, D2);
          const D3 = m4.mul(sl, m4.mul(m4.tr(0, hy - 0.76 * q, 0), m4.sc(q * 0.92, q, q * 0.8))); cityPart(c.k === 'car_x' ? 'p_suit' : 'p_torso_slim', D3, c.dr.t); for (const sx of [-1, 1]) cityPart(c.k === 'car_x' ? 'p_arm_suit' : 'p_arm', m4.mul(D3, m4.mul(m4.tr(sx * 0.33, 0.62, 0.02), m4.mul(m4.ry(-sx * 0.25), m4.rx(-1.25 + (c.steer || 0) * sx * 0.3)))), c.dr.t);
      }
    }
    gl.uniform3fv(PMg.u.uT, T0);
    for (const k in CITY.rooms) {   // Häuser mit Innenraum: Dach und Vorderwand verschwinden beim Hineinschauen, die Tür schwingt auf
      const r = CITY.rooms[k], M = m4.mul(m4.tr(r.x, r.y, r.z), m4.ry(r.yaw)), e = ROOMK[k]; if (!seen(r.x, CITY.G + 3, r.z, 14)) continue;
      gl.uniform1f(PMg.u.uSnK, 1); cityPart(k + '_d', M); gl.uniform1f(PMg.u.uSnK, 0); cityPart(k + '_f', M); cityPart(e.t, m4.mul(M, m4.mul(m4.tr(e.dx - e.dw / 2, 0.25, -0.12), m4.ry((r.open || 0) * 1.75))));
      if (e.lift && Math.hypot(r.x - cam.eye[0], r.z - cam.eye[2]) < 40) { const L = spieler.lift(k); cityPart('aufz_kab', m4.mul(M, m4.tr(e.lift[0], L.y, e.lift[1]))); for (const y of e.etagen) { const o = Math.abs(L.y - y) < 0.05 ? L.auf : 0, q = 1 - o * 0.9; cityPart('aufz_tuer', m4.mul(M, m4.mul(m4.tr(e.lift[0] - 0.5, y, e.lift[1] + 0.82), m4.sc(q * 1.1, 1, 1)))); cityPart('aufz_tuer', m4.mul(M, m4.mul(m4.tr(e.lift[0] + 0.625, y, e.lift[1] + 0.82), m4.mul(m4.ry(Math.PI), m4.sc(q * 1.0, 1, 1))))); } }
    }
    if (bahn.bereit()) bahn.zuege({ cityPart }, false);
    { const Q = { cityPart, m4, box, eye: cam.eye, weit: (f) => { gl.uniform2fv(PMg.u.uFogR, [fogR[0] + 90, fogR[1] + 330]); f(); gl.uniform2fv(PMg.u.uFogR, [fogR[0] + 30, fogR[1] + 120]); } }; for (const f of CITY.brunnen || []) if (winter.menge() < 0.3 && Math.hypot(f[0] - cam.eye[0], f[1] - cam.eye[2]) < sicht(MOBILE ? 45 : 90) && seen(f[0], CITY.G + 2, f[1], 4)) for (let i = 0, n = MOBILE ? 14 : 30; i < n; i++) { const u = (R.time * 0.75 + i * 0.137) % 1, a = i * 2.399, r = 0.15 + u * (1.35 + (i % 3) * 0.3), y = 3.45 + u * 2.1 - u * u * (4.9 + (i % 3) * 0.25), g = 0.17 - u * 0.06; if (y > 0.5) box(f[0] + Math.cos(a) * r, CITY.G + y, f[1] + Math.sin(a) * r, g, g * 1.5, g, 0.72, 0.92, 1, 0.25, a); }   // Wasserbögen
      alltag.draw(Q); basis.draw(Q); tiere.draw(Q); baustelle.draw(Q); sturz.draw(Q); winter.draw(Q); raeumen.draw(Q); fahndung.draw(Q); }
    spieler.zeichne(false);
    for (const p of betrieb.acts) if (!p.hid && bahn.da(p) && (!p.room || R.look === p.room || Math.hypot(p.x - cam.eye[0], p.z - cam.eye[2]) < 45)) drawPerson(p, p);
    for (const m of betrieb.muell) if (Math.hypot(m.x - cam.eye[0], m.z - cam.eye[2]) < 80 && seen(m.x, CITY.G, m.z)) cityPart(m.k, m4.mul(m4.tr(m.x, CITY.G + (m.y === undefined ? 0.1 : m.y), m.z), m4.ry(m.r)));   // Müll bleibt liegen, bis ihn jemand aufhebt
    for (const q of betrieb.tabletts) if (Math.hypot(q.x - cam.eye[0], q.z - cam.eye[2]) < 45) cityPart(q.leer ? 'p_tablett2' : q.k || 'p_tablett', m4.mul(m4.tr(q.x, CITY.G + q.y, q.z), m4.ry(q.r)));
    if (betrieb.ball && !betrieb.ball.weg && CITY.corn) { const b = betrieb.ball; b.r = (b.r || 0) + dt0 * 5; cityPart('ball', m4.mul(m4.tr(b.x, CITY.G + b.y, b.z), m4.rx(b.r))); }
    for (const p of CITY.peds) { if (p.hid) continue; drawPerson(p, p); if (p.dog && p.hand) drawDog(p.dog); }
    for (const w of CITY.walk) { w.v = w.wait || w.stay ? 0 : w.sp; w.ph = (w.ph || 0) + w.v * 4.2 * (R.dt || 0.016); drawPerson(w, Object.assign({}, LOOKS[w.who], { box: w.box })); }
    if (S.story.box && CITY.shopT) {   // die Box steht sichtbar im Schaufenster des Ladens
      const s = CITY.shopT; cityPart('p_box', m4.mul(m4.mul(m4.tr(s.x, CITY.G + 0.02, s.z), m4.ry(s.yaw)), m4.mul(m4.mul(m4.tr(3.0, 1.5, -5.1), m4.ry(0.35)), m4.sc(1.6, 1.6, 1.6))), TINT0);
    }
    gl.bindVertexArray(null);
  }
  function cityXrayDraw() {   // X-Ray-Radar: Passanten im Umkreis als grüne Silhouette durch alles hindurch
    if (!CITY.ok || !(R.radar > 0)) return;
    gl.useProgram(PMg.p); gl.uniform1f(PMg.u.uX, 1); gl.uniform1f(PMg.u.uTime, R.time);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(CITY.vao);
    const cx = CT.t[0], cz = CT.t[2];
    for (const p of [...CITY.peds, ...CITY.walk, ...betrieb.acts]) { if (p.hid || Math.hypot(p.x - cx, p.z - cz) > 45) continue; drawPerson(p, p.who ? LOOKS[p.who] : Object.assign({}, p, { w: p.w * 1.06, h: p.h * 1.04 })); }
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.uniform1f(PMg.u.uX, 0);
  }

  // ---------- Start ----------
  loadMine(fresh0);
  bombMeshInit();
  if (!ISLE) cityLoad();
  ui.money(); ui.bag(); ui.hot(); ui.prog(); ui.shopDot(); ui.story(); ui.auto();
  if (resized) setTimeout(() => toast('Die Minen sind jetzt größer – deine Insel wurde neu erschaffen. Ab jetzt bleibt jede Mine dauerhaft gespeichert.', 'gem'), 600);
  if (refund) setTimeout(() => toast(`Alte Spezial-Bomben erstattet: +${fmtN(refund)} Münzen – neue gibt es im Arsenal!`, 'bag'), 400);
  for (const c of chunks) meshChunk(c);
  raf = requestAnimationFrame(frame);
  { const u = UPDATES[0]; if (fresh0) S.updSeen = u.id; else if (S.updSeen !== u.id) { setTimeout(() => updTeaser(u), 2400); } }
  // offene Gespräche nach dem Laden: visCheck schickt die Figur wieder zum Laden
  if (!S.help) showHelp(true);
  dev.zeichen();
  // Test-Zugriff
  window.__eb = { klang, fahndung, spieler, geschenk, verhalten, bahn, karte, klatsch, demo, raeumen, musik, au, baustelle, tiere, sturz, basis, alltag, citySim, ringLen, ringPos, storyOpen, get DS() { return DS; }, betrieb, GRAS, lookTap, lookEnd, project, VIS, visCheck, storyPend, FPS, LM, frame, get net() { return CITY.net; }, setGfx, life, ringS, bUpCost, upCost, mineHP: () => HP, maxHP, matVal, drillPow, recyPay, damageArea, fire2: fire, UPS, headOf, HEADS, SH, CITY, cityArrive, cityLeave, citySpawn, cityBuild, midasMoment, CHEST, OREK, findChest, showUpdate, updTeaser, UPDATES, mechPow, UX, get FX() { return R.fx; }, equip, SP, magOf, relOf, ammoOf, masteryCheck, MAST, BTR, closeOv, wipe, refill, tick, upgradeItems, bombParams, chunks: () => chunks, cut: () => CUT, MOBILE, ZIELE, mineCheck, zielCheck, kamp, prestigeDo, neuerDurchgang, pReq, pGain, PV, bCost, bagCap, get dev() { return dev; }, winter, killOres: (src, frac = 1) => { let n = 0; for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = idx(x, y, z); if (BL[T[i]] && BL[T[i]].ore && Math.random() < frac) { removeBlock(i, x, y, z, {}, false, src); n++; } } R.uiDirty = true; return n; }, resetCost, U, W: () => W, S, R, get T() { return T; }, impact, BOMBS, CT, setLevel, bombSvg, MINES_N: MINES.length, fire: (x, z) => fire({ x, y: topAt(x, z), z }), explode, topAt, pick, cam, camT, save, sell, openShop, switchMine, MINES, idx };

  return new Promise((resolve) => {
    const end = () => {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); ro.disconnect(); spieler.aus(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp);
      try { save(); } catch (e) { /* egal */ }
      try { if (AC) AC.close(); } catch (e) { /* egal */ }
      const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      delete window.__eb;
      resolve({ score: Math.floor(S.test ? (store.get(ECHT, null) || S).earned || 0 : S.earned) });
    };
    fx.signal.addEventListener('abort', end, { once: true });
  });
}
