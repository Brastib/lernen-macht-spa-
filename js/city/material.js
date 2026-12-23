// Voxel City – Materialien der Voxel: Farbe, Verhalten im Licht, Brennbarkeit.
// Art: 0 normal · 1 Fenster (leuchtet nachts) · 2 Fahrbahn (Markierung im Shader) · 3 Wasser · 4 leuchtet immer · 5 Gehwegplatten · 6 Gras
// 7 Ziegelmauer · 8 Dachziegel · 9 Holz · 10 Laub (Jahreszeit, Wind) · 11 Beton und Putz · 12 Metall · 13 Nadelbaum · 14 Solarzellen
export const MAT = [null], M = {};
const m = (k, hex, art = 0, brand = 0) => { M[k] = MAT.length; MAT.push({ k, c: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), art, brand }); };
m('gras', '#5fae3f', 6); m('erde', '#7a5434'); m('stein', '#8a8d93'); m('sand', '#dcc58a'); m('wasser', '#3f8fd0', 3); m('schnee', '#f1f5fb');
m('asphalt', '#41454e', 2); m('gehweg', '#b4b2ac', 5); m('beton', '#a9abad', 11); m('betonD', '#82858a', 11); m('stahl', '#6d7683', 12, 0.1); m('stahlR', '#c2462f', 12, 0.1);
m('ziegel', '#b5533c', 7); m('ziegelD', '#8c3d2e', 7); m('ziegelG', '#c9a06a', 7); m('putzW', '#efe9dc', 11); m('putzB', '#8fb4d6', 11); m('putzG', '#e8c25a', 11); m('putzR', '#d98472', 11); m('putzM', '#8fc2a4', 11); m('putzA', '#c9cfd8', 11);
m('glas', '#7fb7d9', 1); m('glasD', '#4b7fa8', 1); m('fenster', '#a8d2ea', 1);
m('holz', '#a8743f', 9, 1); m('holzD', '#74492a', 9, 1); m('dachR', '#a63d30', 8, 0.3); m('dachB', '#46617f', 8, 0.3); m('dachG', '#4d5560', 8, 0.3); m('dachM', '#3f7a63', 8, 0.3);
m('laub', '#3f9a3a', 10, 0.8); m('laubD', '#2f7d38', 10, 0.8); m('tanne', '#2b6b45', 13, 0.8); m('stamm', '#6f4a2a', 9, 1); m('herbst', '#d08a2e', 10, 0.8);
m('zaun', '#f0a020', 9, 1); m('zaunW', '#f4f1e8', 9, 1); m('geruest', '#c8a35c', 9, 1); m('grube', '#5d412a');
m('boden', '#c79a63', 9, 1); m('teppich', '#7c5a94', 0, 1); m('fliese', '#dfe3e6'); m('moebel', '#8d5a34', 9, 1); m('moebelB', '#3f6fb0', 0, 1); m('regal', '#d9dde3', 0, 0.1); m('ware', '#f0793a', 0, 1.5); m('wareB', '#38a3d8', 0, 1.5);
m('rot', '#d8362f', 0, 0.1); m('blau', '#2f62c4', 0, 0.1); m('gruen', '#2f9a55', 0, 0.1); m('gelb', '#f3c02f', 0, 0.1); m('weiss', '#f7f8fa', 0, 0.1); m('schwarz', '#23262d', 0, 0.1); m('lila', '#8a55c9', 0, 0.1); m('orange', '#ef7d2a', 0, 0.1);
m('licht', '#ffe6a0', 4); m('neonR', '#ff5a5a', 4); m('neonB', '#5ab4ff', 4); m('neonG', '#66f08c', 4); m('asche', '#2c2928'); m('magenta', '#ff00ff'); m('blumeR', '#e5486b', 0, 0.8); m('blumeG', '#f7d23e', 0, 0.8); m('plastik', '#e8e3f2', 0, 1.5);
// Neue Materialien immer hinten anhängen: Eigenbau-Voxel in Spielständen merken sich die Nummer.
m('solar', '#1d2f5c', 14); m('klima', '#c4c9cf', 12, 0.1); m('kies', '#9a9488', 11);
m('fachwerk', '#5b3d28', 9, 1); m('birke', '#e6e2d6', 9, 1); m('bluete', '#f0a3c2', 10, 0.8); m('laubH', '#74b843', 10, 0.8); m('blech', '#9fb0bd', 12); m('sandstein', '#d8c39c', 11); m('putzO', '#e39a5e', 11); m('granit', '#59606b', 11); m('kupfer', '#5d9c88', 8);
export const FARBEN = ['ziegel', 'putzW', 'beton', 'holz', 'glas', 'rot', 'blau', 'gruen', 'gelb', 'schwarz', 'lila', 'orange', 'laub', 'licht', 'stahl', 'neonB'];
// ERR-CORE-02: unbekannte Kennung → auffälliges Magenta statt Absturz
export function aufloesen(k, warn) { if (M[k]) return M[k]; if (warn) warn('ERR-CORE-02', 'Medium', `Material „${k}“ fehlt, Platzhalter benutzt`); return M.magenta; }
