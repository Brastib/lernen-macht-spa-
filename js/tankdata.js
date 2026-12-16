// Papierpanzer: Daten für Waffen, Karten, Wetter, Modi, Optionen, Upgrades und Speicher.
// Alles eigene Namen und eigener Papier-Look.
import { store } from './sketch.js';
import { findProfile, profileData, setProfileData } from './profiles.js';

// ---------- Waffen ----------
// k = Verhalten im Spiel, r = Explosionsradius, dmg = Schaden in der Mitte, n = Munition pro Spiel (Infinity = immer),
// g = kleines Bild (Glyphe), c = Farbe der Glyphe, d = Beschreibung.
export const WEAPONS = [
  { id: 'ball', name: 'Kugel', k: 'std', r: 40, dmg: 40, n: Infinity, g: 'ball', c: '#5b6475', d: 'Die Standard-Kugel. Geht nie aus.' },
  { id: 'three', name: 'Dreier', k: 'std', split: 3, pows: [0.9, 1, 1.1], spread: 0, r: 28, dmg: 22, n: 3, g: 'multi3', c: '#4f7cff', d: 'Drei Kugeln mit weniger, gleicher und mehr Kraft. Trifft auch, wenn die Kraft nicht ganz stimmt.' },
  { id: 'five', name: 'Schrot', k: 'shot', split: 5, spread: 0.1, r: 20, dmg: 15, n: 3, g: 'multi5', c: '#2f6fd6', d: 'Fünf schnelle Kugeln fast ohne Bogen und Wind. Aus der Nähe stark, auf Entfernung schwach.' },
  { id: 'big', name: 'Riesenknall', k: 'std', r: 75, dmg: 45, n: 2, g: 'big', c: '#e0483e', d: 'Großer Krater: reißt Deckung weg und lässt Panzer abstürzen.' },
  { id: 'nuke', name: 'Tintenfass', op: true, k: 'std', r: 165, dmg: 70, n: 0, g: 'nuke', c: '#3d3dbd', d: 'Der größte Krater im Spiel. Trifft alle in einem riesigen Kreis.' },
  { id: 'roll', name: 'Rollbombe', k: 'roll', r: 44, dmg: 40, n: 2, g: 'roll', c: '#e08a1e', d: 'Rollt oben am Boden entlang, bergab immer schneller, und knallt, wenn sie an einen Panzer stößt.' },
  { id: 'hop', name: 'Sprungfeder', k: 'bounce', hops: 1, spring: 620, r: 70, dmg: 18, n: 2, g: 'bounce', c: '#2fbf71', d: 'Landet mit einem Federsprung und schleudert alle Panzer in der Nähe hoch und zur Seite. Gut gegen Gegner an Abgrund, Wasser oder Lava.' },
  { id: 'rubber', name: 'Gummiball', k: 'bounce', hops: 5, every: true, r: 22, dmg: 12, n: 2, g: 'bounce2', c: '#ff7ac8', d: 'Knallt bei jedem Aufprall ein bisschen, fünfmal.' },
  { id: 'cluster', name: 'Dominoknall', k: 'cluster', steps: 3, gap: 36, r: 30, dmg: 16, n: 2, g: 'cluster', c: '#a46bff', d: 'Der Knall läuft wie Dominosteine nach links und rechts über den Boden und gräbt einen Graben. Trifft Panzer, die nebeneinander stehen.' },
  { id: 'mirv', name: 'Sternregen', k: 'apex', sub: 5, r: 30, dmg: 22, n: 2, g: 'star', c: '#f2b632', d: 'Teilt sich am höchsten Punkt in fünf Sterne.' },
  { id: 'confetti', name: 'Konfetti', k: 'std', split: 10, spread: 0.16, r: 30, dmg: 5, n: 2, g: 'confetti', c: '#ff6b5a', d: 'Zehn Krümel, die viele Löcher reißen. Zerlegt Hügel, Mauern und Deckung.' },
  { id: 'volley', name: 'Salve', k: 'volley', shots: 5, deep: true, r: 26, dmg: 9, n: 2, g: 'volley', c: '#21b8c9', d: 'Fünf Schüsse genau auf dieselbe Stelle. Gräbt ein tiefes Loch, der Gegner stürzt hinein.' },
  { id: 'mole', name: 'Wühler', k: 'mole', len: 300, r: 40, dmg: 36, n: 2, g: 'mole', c: '#8a6a3a', d: 'Gräbt einen Tunnel unter der Erde, taucht unter dem ersten Panzer auf und schleudert ihn hoch.' },
  { id: 'erase', name: 'Radierer', k: 'erase', r: 80, rows: 4, bw: 15, dmg: 0, dmgHit: 8, dmgMax: 32, n: 2, g: 'erase', c: '#ff9fb0', d: 'Ein Radiergummi radiert im Zickzack Linie für Linie weg. Wen er erwischt, der verliert Leben (höchstens 32), und Panzer können abstürzen.' },
  { id: 'dirt', name: 'Erdhügel', k: 'dirt', r: 62, dmg: 0, n: 2, g: 'dirt', c: '#9a6b2f', d: 'Schüttet einen Hügel auf. Gut zum Einbuddeln.' },
  { id: 'wall', name: 'Erdmauer', k: 'wall', r: 18, dmg: 0, n: 2, g: 'wall', c: '#7a5a35', d: 'Baut eine hohe Mauer als Deckung.' },
  { id: 'fire', name: 'Tintenfeuer', k: 'flamer', r: 24, dmg: 45, burnCap: 12, n: 2, g: 'fire', c: '#ff7a1a', d: 'Flammenwerfer für den Nahkampf: speit 1,5 Sekunden lang Feuer in Zielrichtung. Die Kraft bestimmt die Reichweite (bis etwa 320). Aus der Nähe sehr stark (bis 45), die Flammen bleiben am Boden liegen und kriechen den Hang hinunter.' },
  { id: 'laser', name: 'Lineal-Laser', k: 'beam', r: 18, dmg: 36, n: 2, g: 'laser', c: '#e0483e', d: 'Schnurgerade, ohne Wind und Schwerkraft, und geht durch jedes Gelände. Trifft jeden Panzer auf der Linie.' },
  { id: 'seek', name: 'Spürnase', k: 'seek', r: 36, dmg: 34, n: 2, g: 'seek', c: '#2fbf71', d: 'Bleibt oben kurz stehen, peilt den nächsten Gegner an und stürzt sich im geraden Sturzflug auf ihn. Mauern halten sie auf.' },
  { id: 'air', name: 'Luftpost', k: 'air', sub: 6, r: 32, dmg: 22, n: 1, g: 'air', c: '#4f7cff', d: 'Markiert eine Stelle, dann fallen sechs Bomben vom Himmel.' },
  { id: 'quake', name: 'Beben', k: 'quake', r: 380, dmg: 18, n: 1, g: 'quake', c: '#8a6a3a', d: 'Ebnet Hügel und Mauern ein und trifft alle in der Nähe ein bisschen.' },
  { id: 'heal', name: 'Heilpflaster', k: 'heal', r: 80, dmg: -35, n: 2, g: 'heal', c: '#2fbf71', d: 'Heilt alle Panzer im Umkreis um 35, auch Gegner.' },
  { id: 'mine', name: 'Mine', k: 'mine', r: 50, dmg: 45, n: 2, g: 'mine', c: '#5b6475', d: 'Bleibt liegen. Wer darüber fährt, fliegt in die Luft.' },
  { id: 'keg', name: 'Knallfass', k: 'keg', r: 62, dmg: 24, n: 2, g: 'keg', c: '#e0483e', d: 'Wirft ein rotes Fass, das liegen bleibt. Knallt es daneben, fliegt es mit Kettenreaktion in die Luft.' },
  { id: 'timer', name: 'Zeitzünder', k: 'timer', fuse: 3, r: 62, dmg: 44, n: 2, g: 'timer', c: '#e0a106', d: 'Hüpft herum und knallt nach 3 Sekunden. Rollt in Löcher und hinter Deckung.' },
  { id: 'leech', name: 'Saugnapf', k: 'std', leech: 0.6, r: 38, dmg: 34, n: 2, g: 'leech', c: '#c2185b', d: 'Was du an Schaden machst, bekommst du zum Teil als Leben.' },
  { id: 'tele', name: 'Teleporter', k: 'tele', r: 0, dmg: 0, n: 2, g: 'tele', c: '#a46bff', d: 'Dein Panzer springt dorthin, wo die Kugel landet.' },
  { id: 'bolt', name: 'Blitz', k: 'bolt', r: 44, dmg: 40, n: 2, g: 'bolt', c: '#f2b632', d: 'Kommt von oben, trifft auch unter Überhängen. Schlägt er ins Wasser, trifft er alle im Wasser.' },
  { id: 'rain', name: 'Wolkenbruch', k: 'rain', sub: 14, flood: 30, r: 12, dmg: 4, n: 2, g: 'rain', c: '#21b8c9', d: 'Schüttet viel Wasser aus. Füllt Mulden, wer untergeht, ist raus.' },
  { id: 'wbomb', name: 'Wasserbombe', k: 'std', r: 24, dmg: 16, flood: 150, n: 2, g: 'wbomb', c: '#2f8fe0', d: 'Kleiner Knall, dann ein Schwall Wasser: macht eine Pfütze. Trifft sie Lava, wird die Lava zu Stein – so baust du eine Brücke über den Lavasee.' },
  { id: 'lavab', name: 'Lavabrocken', k: 'std', r: 22, dmg: 18, lava: 120, n: 2, g: 'lavab', c: '#ff5a1a', d: 'Kleiner Einschlag, dann fließt langsam Lava aus. Wer darin steht, verbrennt: 4 Schaden pro Sekunde. Erkaltet nach ein paar Sekunden zu Stein.' },
  { id: 'saw', name: 'Kreissäge', k: 'saw', len: 320, r: 30, dmg: 24, n: 2, g: 'saw', c: '#8a8f98', d: 'Sägt weit am Boden entlang und trifft jeden Panzer auf dem Weg, nicht nur den ersten.' },
  { id: 'push', name: 'Druckwelle', k: 'push', r: 120, dmg: 12, n: 2, g: 'push', c: '#4f7cff', d: 'Wenig Schaden, schiebt aber alle weit weg.' },
  { id: 'snipe', name: 'Scharfschuss', k: 'snipe', r: 18, dmg: 30, bonus: 35, n: 2, g: 'snipe', c: '#26262b', d: 'Sehr schnell. Direkter Treffer macht extra Schaden.' },
  { id: 'ghost', name: 'Geisterkugel', k: 'ghost', r: 40, dmg: 36, n: 2, g: 'ghost', c: '#8fa3c7', d: 'Fliegt im Bogen durch Berge hindurch, trifft nur Panzer. Gegen Eingebuddelte.' },
  { id: 'ring', name: 'Ringknall', k: 'ring', r: 125, inner: 55, dmg: 42, n: 2, g: 'ring', c: '#ff6b5a', d: 'Trifft im Ring außen herum. Die Mitte bleibt sicher.' },
  { id: 'ink', name: 'Kleckser', k: 'std', poison: 3, r: 36, dmg: 16, n: 2, g: 'ink', c: '#3d3dbd', d: 'Tintenklecks: danach 3 Züge lang je 8 Schaden.' },
  { id: 'raupen', name: 'Wurminfanterie', k: 'raupen', r: 20, dmg: 0, n: 1, g: 'raupen', c: '#6fbf3a', d: 'Ein Transportflieger wirft 5 Raupen mit viel zu großen Waffen ab: eine Spezialeinheit mit Captain. Sie sprechen sich ab, kriechen über die Map und greifen dauernd Gegner an – sind aber zerbrechlich.' },
  { id: 'vulkan', name: 'Mini-Vulkan', k: 'vulkan', r: 16, dmg: 10, n: 1, g: 'vulkan', c: '#ff6a1a', d: 'Lässt beim Einschlag einen kleinen Vulkan aus dem Boden wachsen. Er spuckt ein paar Lavabrocken, und aus dem Krater läuft eine Weile Lava den Hang hinunter.' },
  { id: 'buster', name: 'Bunkersprenger', k: 'buster', len: 230, r: 50, dmg: 42, n: 2, g: 'buster', c: '#5d6b7a', d: 'Bohrt sich durch Erde, Stein und Stahl, bis er einen Hohlraum oder Panzer findet – dann knallt es. Knackt Bunker, Dächer und Mauern.' },
  { id: 'drill', name: 'Bohrer', k: 'drill', len: 120, r: 46, dmg: 44, n: 2, g: 'drill', c: '#5b6475', d: 'Bohrt sich nach unten und sprengt von unten.' },
  { id: 'magnet', name: 'Magnetkugel', k: 'magnet', r: 34, dmg: 26, n: 2, g: 'magnet', c: '#e0483e', d: 'Bleibt liegen, zieht eine Sekunde lang alle Panzer in der Nähe zu sich, zum Beispiel in ein Loch, und knallt dann.' },
  { id: 'gerase', name: 'Riesen-Radierer', op: true, k: 'gerase', r: 0, dmg: 10, n: 1, g: 'gerase', c: '#ff9fb0', d: 'Radiert auf der ganzen Karte alles weg, was höher liegt als die Einschlagstelle: das Gelände wird dort glatt. Alle Panzer auf dieser Höhe bekommen 10 Schaden.' },
  { id: 'sandstorm', name: 'Sandsturm', k: 'sandstorm', r: 34, dmg: 18, n: 2, g: 'sandstorm', c: '#d9a441', d: 'Kleiner Knall, dann weht ein Sandsturm über die Stelle: schüttet jede Menge echten Sand auf, begräbt Löcher und schleift alle in großem Umkreis ab (höchstens 26 extra).' },
  // ---- Klassen-Waffen: nur für Panzer mit der passenden Klasse (cls) ----
  { id: 'pflaster', cls: 1, name: 'Heilpfeil', k: 'heal', team: true, r: 90, dmg: -22, n: Infinity, g: 'cross', c: '#2fbf71', d: 'Heilt dein Team im Umkreis um 22. Gegner bekommen nichts.' },
  { id: 'mheal', cls: 1, name: 'Sanitäter-Welle', heal: true, k: 'healall', dmg: -18, r: 0, n: 2, g: 'healrain', c: '#2fbf71', d: 'Dein ganzes Team bekommt +18 Leben und einen kleinen Schild, egal wo es steht.' },
  { id: 'shieldw', cls: 1, name: 'Schildwolke', k: 'shieldz', r: 110, dmg: 0, n: 3, g: 'shieldg', c: '#4f7cff', d: 'Gibt deinem Team im Umkreis einen Schild, der 45 Schaden abfängt.' },
  { id: 'stab', cls: 1, name: 'Klinge', k: 'stab', r: 14, dmg: 20, reach: 140, n: Infinity, g: 'blade', c: '#8a8f98', d: 'Nahkampf: trifft den nächsten Gegner in Zielrichtung bis etwa 140 weit und stößt ihn weg.' },
  { id: 'dash', cls: 1, name: 'Sprint', k: 'tele', spd: 1.7, dash: true, r: 0, dmg: 0, n: Infinity, g: 'dash', c: '#a46bff', d: 'Einmal pro Zug: Du springst blitzschnell dorthin, wo der Schuss landet, quer über die Karte.' },
  { id: 'rocket', cls: 1, name: 'Rakete', k: 'std', r: 56, dmg: 44, boom: true, n: Infinity, g: 'rocket', c: '#e0483e', d: 'Die Standard-Rakete des Raketenwerfers: großer Knall, großer Krater.' },
  { id: 'mega', cls: 1, name: 'Fette Rakete', k: 'std', mega: true, boom: true, r: 120, dmg: 60, n: 0, g: 'mega', c: '#ff5a3c', d: 'Jede zweite Runde eine: riesige Explosion und riesiger Krater, fliegt aber nicht genau dorthin, wo du zielst.' },
  { id: 'rail', cls: 1, name: 'Präzisionsgewehr', k: 'snipe', nowind: true, nograv: true, spd: 2.2, far: true, pierce: 100, r: 24, dmg: 32, bonus: 22, n: Infinity, g: 'rail', c: '#26262b', d: 'Schnurgerader Schuss ohne Bogen und Wind. Schlägt durch kleine Buckel und dünne Erdwände, echte Berge halten ihn auf: gut hinstellen! Direkter Treffer macht extra Schaden, je weiter weg, desto mehr.' },
  { id: 'grenade', cls: 1, name: 'Granate', k: 'timer', fuse: 2, r: 46, dmg: 30, n: Infinity, g: 'timer', c: '#5b7a3a', d: 'Hüpft und knallt nach 2 Sekunden. Für die Runden zwischen den Fetten Raketen.' },
  { id: 'mortar', cls: 1, name: 'Mörser bauen', k: 'turret', r: 0, dmg: 0, n: 3, g: 'mortar', c: '#5b6475', d: 'Stellt dort, wo der Schuss landet, einen Mörser auf. Er schießt am Ende jedes deiner Züge von selbst auf den nächsten Gegner. Höchstens 3, Explosionen machen ihn kaputt.' },
  { id: 'smooth', cls: 1, name: 'Glätten', k: 'smooth', r: 230, dmg: 0, n: Infinity, g: 'smooth', c: '#8a6a3a', d: 'Die Zwerge ebnen das Gelände rund um die Einschlagstelle: Hügel weg, Löcher zu.' },
  { id: 'fortify', cls: 1, name: 'Festigen', k: 'fortify', r: 130, dmg: 0, n: Infinity, g: 'fortify', c: '#8a8f98', d: 'Macht den Boden rund um die Einschlagstelle zu Stein. Stein hält Explosionen viel besser aus.' },
  { id: 'longheal', cls: 1, name: 'Weitheiler', k: 'heal', team: true, spd: 1.45, r: 110, dmg: -40, n: 2, g: 'healfar', c: '#21c47a', d: 'Fliegt viel weiter als der Heilpfeil und heilt im großen Umkreis um 40. Nur zweimal pro Spiel (Kisten füllen auf).' },
  { id: 'mpass', cls: 1, name: 'Heil-Granate zuspielen', k: 'pass', r: 60, dmg: -12, n: 3, g: 'medpass', c: '#2fbf71', d: 'Wirf sie zum Engineer: Er bekommt dann die Fähigkeit „Medic-Mörser“. Landet sie nicht beim Engineer, heilt sie dort ein wenig.' },
  { id: 'mshot', cls: 1, nocrate: true, name: 'Medic-Mörser', k: 'mshot', r: 0, dmg: 0, n: 0, g: 'medmortar', c: '#2fbf71', d: 'Nur nach einer zugespielten Heil-Granate: Dein Panzer schießt sie in deinen Mörser, und der feuert 3 Medic-Packs zum am weitesten entfernten Mitspieler (je +25).' },
  { id: 'shuri', cls: 1, name: 'Shuriken-Hagel', k: 'volley', shots: 14, gap: 0.07, jit: 0.05, lowg: true, nowind: true, spd: 1.35, r: 7, dmg: 4, n: 3, g: 'shuri', c: '#c8ccd6', d: 'Wie ein Ninja: 14 Wurfsterne schnell hintereinander, fast ohne Bogen. Jeder macht wenig Schaden, zusammen richtig viel.' },
  { id: 'cloak', cls: 1, name: 'Tarnung', k: 'cloak', r: 0, dmg: 0, n: 2, g: 'cloak', c: '#6b6f8a', d: 'Du wirst fast unsichtbar: Der Riesenpanzer und die Computer zielen bis zu deinem nächsten Zug nicht auf dich.' },
  { id: 'regen', cls: 1, name: 'Heilfeld', k: 'regen', r: 120, dmg: 0, n: 2, g: 'healrain', c: '#2fbf71', d: 'Legt ein leuchtendes Heilfeld auf den Boden: Wer aus deinem Team darin steht, bekommt 3 Runden lang zu Rundenbeginn +12 Leben.' },
  { id: 'adren', cls: 1, name: 'Adrenalin', k: 'adren', r: 0, dmg: 0, n: 2, g: 'bolt', c: '#e0483e', d: 'Sofort eine Extra-Aktion in diesem Zug, und alle deine Treffer machen bis Zugende 25 % mehr Schaden.' },
  { id: 'shadow', cls: 1, name: 'Schattenstoß', k: 'shadow', r: 14, dmg: 30, reach: 1200, n: 2, g: 'blade', c: '#6b4fd6', d: 'Du verschwindest und tauchst direkt hinter dem nächsten Gegner (bis 1200 weit) wieder auf und stichst sofort zu.' },
  { id: 'homing', cls: 1, name: 'Lenkrakete', k: 'std', home: true, r: 50, dmg: 36, n: 4, g: 'rocket', c: '#ff7a1a', d: 'Biegt nach dem höchsten Punkt selbst Richtung nächstem Gegner ab. Oder du lenkst sie: Finger aufs Spielfeld legen, die Rakete fliegt zum Finger.' },
  { id: 'mark', cls: 1, name: 'Zielmarkierung', k: 'mark', nowind: true, nograv: true, spd: 2.2, r: 0, dmg: 0, n: 2, g: 'snipe', c: '#e0483e', d: 'Schnurgerader Markierschuss: Der getroffene Gegner nimmt 2 Runden lang von allen 50 % mehr Schaden. Teamplay!' },
  { id: 'turbo', cls: 1, name: 'Mörser-Turbo', k: 'turbo', r: 0, dmg: 0, n: 2, g: 'mortar', c: '#5b6475', d: 'Am Ende dieses Zuges feuert jeder deiner Mörser zweimal und wird dabei repariert.' },
  { id: 'bswarm', cls: 1, nocrate: 1, name: 'Schwarm-Angriff', k: 'bswarm', r: 0, dmg: 0, n: 2, g: 'swarm', c: '#ff5a3c', d: 'Nur für den Riesenpanzer: 20 Raketen steigen auf und regnen auf alle Gegner. Beendet den Zug.' },
  { id: 'bcannon', cls: 1, nocrate: 1, name: 'Riesenkanone', k: 'bcannon', r: 0, dmg: 0, n: 3, g: 'big', c: '#3a3a44', d: 'Nur für den Riesenpanzer: lädt kurz auf und feuert ein riesiges Geschoss auf die dichteste Gruppe. Beendet den Zug.' },
  { id: 'hook', cls: 1, name: 'Enterhaken', k: 'tele', nowind: true, nograv: true, spd: 2.2, r: 0, dmg: 0, n: 3, g: 'tele', c: '#3a3f4a', d: 'Schnurgerader Haken: Wo er einschlägt, schwingst du dich hin. Auf Berge, hinter Deckung, quer über die Karte.' },
  { id: 'boomshot', cls: 1, name: 'Explosivgeschoss', k: 'snipe', nowind: true, nograv: true, spd: 2.2, far: true, boom: true, r: 70, dmg: 30, bonus: 10, n: 2, g: 'big', c: '#ff5a3c', d: 'Schnurgerade wie das Präzisionsgewehr, aber mit riesiger, fetter Explosion und großem Krater.' },
  { id: 'burst', cls: 1, name: 'Feuerstoß', k: 'volley', shots: 3, gap: 0.12, jit: 0.025, nowind: true, nograv: true, spd: 2.2, r: 16, dmg: 13, n: 3, g: 'volley', c: '#26262b', d: 'Drei schnurgerade Schüsse kurz hintereinander, leicht gestreut.' },
  { id: 'bcloud', cls: 1, nocrate: 1, name: 'Riesen-Regenwolke', k: 'bcloud', r: 0, dmg: 0, n: 2, g: 'rain', c: '#21b8c9', d: 'Nur für den Riesenpanzer: eine riesige Gewitterwolke zieht über die Gegner und schüttet übelst viel Wasser aus. Beendet den Zug.' },
  { id: 'bdash', cls: 1, nocrate: 1, name: 'Rammstoß', k: 'bdash', r: 0, dmg: 0, n: 3, g: 'dash', c: '#e0483e', d: 'Nur für den Riesenpanzer: rast in Zielrichtung auf den nächsten Gegner, schiebt ihn weg und macht Schaden.' },
  { id: 'airstrike', cls: 1, nocrate: 1, name: 'Luftangriff', k: 'airstrike', r: 30, dmg: 0, n: 2, g: 'air', c: '#e0483e', d: 'Markiert eine Stelle: Ein Papierflieger mit Zwerg am Steuer wirft einen Bombenteppich über eine große Fläche (bis 160 Schaden pro Panzer, dicke Krater), lässt eine Fahne fallen und düst davon.' },
  { id: 'angel', cls: 1, name: 'Schutzengel', k: 'angel', r: 0, dmg: 0, n: 2, g: 'shieldg', c: '#f5d76e', d: 'Segnet den Freund, bei dem der Schuss landet: Wird er das nächste Mal zerstört, überlebt er stattdessen mit 1 Leben.' },
  { id: 'cry', cls: 1, name: 'Kriegsschrei', k: 'cry', r: 0, dmg: 0, n: 2, g: 'bolt', c: '#e0483e', d: 'Brüllt das ganze Team an: Alle Freunde bis 600 weit machen diese und nächste Runde 20 % mehr Schaden.' },
  { id: 'smoke', cls: 1, name: 'Rauchbombe', k: 'smoke', r: 0, dmg: 0, n: 2, g: 'cloak', c: '#9aa0c8', d: 'Hüllt alle Freunde bis 260 weit in Rauch: Der Boss und Computer-Gegner sehen sie bis zur nächsten Runde nicht.' },
  { id: 'rrain', cls: 1, name: 'Raketenregen', k: 'apex', sub: 6, r: 56, dmg: 28, fat: true, n: 2, g: 'swarm', c: '#ff5a3c', d: 'Teilt sich am höchsten Punkt in sechs Raketen, die breit verteilt mit fetten Explosionen einschlagen.' },
  { id: 'xray', cls: 1, name: 'Durchschuss', k: 'snipe', nowind: true, nograv: true, spd: 2.4, far: true, pierce: 900, r: 20, dmg: 34, bonus: 20, n: 2, g: 'rail', c: '#6b4fd6', d: 'Panzerbrechende Kugel: fliegt schnurgerade durch Hügel, Mauern und eigene Leute bis zum Gegner.' },
  { id: 'repair', cls: 1, name: 'Reparatur-Drohne', k: 'repair', r: 0, dmg: 0, n: 2, g: 'medpass', c: '#2f9e5b', d: 'Drohnen reparieren alle Freunde bis 600 weit (+20 Leben) und deine Mörser. So geht es auch ohne Medic.' },
  { id: 'fort', cls: 1, name: 'Festungsbau', k: 'fort', r: 0, dmg: 0, n: 2, g: 'fortify', c: '#8a8f98', d: 'Die Zwerge dürfen in diesem Zug noch einmal bauen, und alles wird aus Stein (Bunker, Mauer, Wege).' },
  { id: 'bulwark', cls: 1, name: 'Bollwerk', k: 'bulwark', r: 40, dmg: 0, n: 2, g: 'fortify', c: '#8a8f98', d: 'Die Zwerge mauern dort, wo der Schuss landet, eine feste Steinmauer hoch (hält Explosionen sehr gut aus).' },
  { id: 'revive', cls: 1, name: 'Hochholen', k: 'revive', r: 0, dmg: 0, n: 2, g: 'cross', c: '#e0483e', d: 'Holt einen ausgeschiedenen Mitspieler mit 50 Leben zurück, neben dir. Zweimal pro Spiel.' },
  // ---- OP-Waffen: nur aus goldenen Kisten. Höchstens 70 Schaden pro Panzer und Schuss ----
  { id: 'comet', name: 'Kometenschauer', op: true, k: 'air', sub: 9, wide: 440, r: 46, dmg: 28, n: 0, g: 'comet', c: '#ff7a1a', d: 'Neun Kometen schlagen in einem breiten Streifen ein.' },
  { id: 'hole', name: 'Schwarzes Loch', op: true, k: 'hole', r: 105, dmg: 65, n: 0, g: 'hole', c: '#3a2a6b', d: 'Saugt alle Panzer in der Nähe zur Mitte und reißt einen tiefen Krater.' },
  { id: 'chain', name: 'Kettenblitz', op: true, k: 'chain', r: 40, dmg: 50, n: 0, g: 'chain', c: '#f2b632', d: 'Ein Blitz, der zu jedem Gegner weiterspringt.' },
  { id: 'dragon', name: 'Drachenatem', op: true, k: 'dragon', r: 40, dmg: 42, n: 0, g: 'dragon', c: '#e0483e', d: 'Feuersäulen auf jedem Gegner, die danach weiterbrennen.' },
  { id: 'rift', name: 'Erdspalte', op: true, k: 'rift', r: 240, dmg: 48, n: 0, g: 'rift', c: '#7a5a35', d: 'Reißt eine tiefe Spalte auf. Wer darauf steht, stürzt hinein.' },
  { id: 'swarm', name: 'Raketenschwarm', op: true, k: 'swarm', r: 36, dmg: 55, n: 0, g: 'swarm', c: '#2fbf71', d: 'Auf jeden Gegner stürzt eine Suchrakete vom Himmel.' },
  { id: 'orbital', name: 'Himmelsstrahl', op: true, k: 'orbital', r: 80, dmg: 70, n: 0, g: 'orbital', c: '#21b8c9', d: 'Ein riesiger Strahl von oben, durch alles hindurch.' },
  { id: 'healrain', name: 'Heilregen', op: true, heal: true, k: 'healall', dmg: -50, r: 0, n: 0, g: 'healrain', c: '#2fbf71', d: 'Dein ganzes Team bekommt +50 Leben und einen Schild.' },
  { id: 'tornado', name: 'Sandtornado', op: true, k: 'tornado', r: 46, dmg: 26, n: 0, g: 'tornado', c: '#f0b44a', d: 'Ein Wirbelsturm aus Sand jagt den nächsten Gegner, saugt Sand und Panzer hoch, gräbt sich in den Boden und wirft überall Sand aus.' },
  { id: 'tree', name: 'Lebensbaum', op: true, heal: true, k: 'tree', dmg: -20, r: 200, n: 0, g: 'tree', c: '#3f9a4b', d: 'Pflanzt einen Baum: +20 Leben jetzt, dann 3 Züge lang +10 für dein Team in der Nähe.' },
];
export const W = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
export const OP_IDS = WEAPONS.filter((w) => w.op).map((w) => w.id);
export const NORMAL_IDS = WEAPONS.filter((w) => !w.op && !w.cls).map((w) => w.id);
// Epische Kisten: zwei davon (keine OP-Waffen)
export const STRONG_IDS = ['big', 'cluster', 'mirv', 'timer', 'drill', 'ring', 'bolt', 'air', 'seek', 'fire', 'leech', 'saw', 'magnet', 'rain'];
export const OP_MAX = 70;
export const SHOT_MAX = 60;   // mehr Schaden macht kein normaler Schuss an einem Panzer
export const CLASSIC = ['ball', 'three', 'big', 'roll', 'dirt', 'hop', 'cluster', 'erase'];

// ---------- Klassen (nur im Modus Riesenpanzer) ----------
// shots = Aktionen pro Zug, ars = eigene Waffen, base = Waffe, die nie ausgeht, gold = legendäre Waffen aus goldenen Kisten
export const CLASSES = [
  { id: '', name: 'Ohne Klasse', short: '', d: 'Alle Waffen, ein Schuss pro Zug.' },
  { id: 'medic', name: 'Medic', short: 'Medic', shots: 3, base: 'pflaster', ars: ['pflaster', 'longheal', 'mheal', 'shieldw', 'mpass', 'regen', 'angel', 'revive', 'dirt', 'wall'], gold: ['healrain', 'tree'], d: '3 Aktionen pro Zug, nur Heilen und Schützen fürs Team. Kann zweimal jemanden hochholen, hat einen Weitheiler und kann dem Engineer eine Heil-Granate zuspielen (Combo: Medic-Mörser). Einzigartig: Heilfeld, das 3 Runden lang heilt. Bau-Zwerge haben größere Reichweite. Zweite Spezialfähigkeit: Schutzengel (Freund überlebt einmal mit 1 Leben).' },
  { id: 'assault', name: 'Assault', short: 'Assault', shots: 2, base: 'ball', ars: ['ball', 'three', 'five', 'volley', 'adren', 'cry', 'mirv', 'cluster', 'confetti', 'leech', 'roll'], gold: ['comet', 'swarm', 'chain'], d: '2 Schüsse pro Zug mit normalen Waffen: Salven, Dreier, Schrot und mehr. Einzigartig: Adrenalin (Extra-Aktion, +25 % Schaden). Zweite Spezialfähigkeit: Kriegsschrei (ganzes Team +20 % Schaden).' },
  { id: 'assassin', name: 'Assassine', short: 'Assassine', shots: 4, hp: 1.3, shield: 30, shReg: 10, base: 'stab', ars: ['stab', 'dash', 'shadow', 'shuri', 'cloak', 'smoke', 'fire', 'saw', 'push'], gold: ['dragon', 'chain'], d: '4 Aktionen pro Zug, Ninja-Stil: Klinge, Schattenstoß (taucht hinter dem Gegner auf), Shuriken-Hagel und Tarnung vor dem Riesenpanzer. Einmal pro Zug Sprint quer über die Karte. 30 % mehr Leben und ein Schild, der sich jeden Zug etwas auflädt. Zweite Spezialfähigkeit: Rauchbombe (tarnt Freunde in der Nähe).' },
  { id: 'rocket', name: 'Raketenwerfer', short: 'Raketen', shots: 1, base: 'rocket', ars: ['rocket', 'mega', 'homing', 'rrain', 'airstrike', 'grenade', 'mine', 'big'], gold: ['nuke', 'comet', 'swarm'], d: 'Fette Explosionen. Jede zweite Runde eine Fette Rakete mit riesigem Schaden, aber ungenau. Dazwischen Minen und Granaten. Einzigartig: Lenkrakete, die selbst zum Gegner abbiegt. Zweite Spezialfähigkeit: Raketenregen (4 Raketen auf einmal). Dritte: Luftangriff mit Bombenteppich.' },
  { id: 'sniper', name: 'Sniper', short: 'Sniper', shots: 2, base: 'rail', ars: ['rail', 'boomshot', 'burst', 'hook', 'snipe', 'mark', 'xray', 'ball', 'dirt'], gold: ['orbital', 'chain'], d: '2 Aktionen pro Zug, schnurgerade Schüsse ohne Bogen und Wind. Berge halten ihn auf, also gut hinstellen. Je weiter weg, desto mehr Schaden. Einzigartig: Zielmarkierung (+50 % Schaden für alle auf das Ziel). Zweite Spezialfähigkeit: Durchschuss (fliegt durch Hügel und Mauern). Dazu: Explosivgeschoss, Feuerstoß (3 Schüsse) und Enterhaken (schwingt dich hin, wo er trifft).' },
  { id: 'engineer', name: 'Engineer', short: 'Engineer', shots: 2, base: 'ball', ars: ['ball', 'mortar', 'mshot', 'turbo', 'repair', 'big', 'wall', 'dirt'], gold: ['comet', 'swarm'], d: '2 Aktionen pro Zug. Baut Mörser, die jeden Zug von selbst schießen. Mit einer Heil-Granate vom Medic feuert ein Mörser 3 Medic-Packs. Einzigartig: Mörser-Turbo (alle Mörser feuern doppelt). Baut aus Stein: Bunkerdach, Schutzwall und Wege halten viel mehr aus, Wege bis doppelt so lang. Bau-Zwerge bauen mehr als beim Medic, wahlweise aus Stein oder Stahl (weniger, hält aber viel mehr aus). Zweite Spezialfähigkeit: Reparatur-Drohne (+20 Leben fürs Team, auch ohne Medic).' },
  { id: 'dwarf', name: 'Zwerg', short: 'Zwerg', shots: 2, base: 'ball', ars: ['ball', 'smooth', 'fortify', 'bulwark', 'fort', 'dirt', 'wall'], gold: ['quake', 'tree'], d: '2 Aktionen pro Zug, Bau-Zwerge bei jeder Aktion. Kann Gelände glätten, Boden zu Stein festigen und einen festen Steinweg zum Boss bauen. Einzigartig: Bollwerk, eine Steinmauer genau dort, wo der Schuss landet. Zweite Spezialfähigkeit: Festungsbau (nochmal bauen, alles aus Stein).' },
];
export const CLS = Object.fromEntries(CLASSES.map((c) => [c.id, c]));

// ---------- Extras (ein Extra pro Zug) ----------
export const EXTRAS = [
  { id: 'heal', name: 'Reparieren', ic: 'heart', d: '+30 Leben' },
  { id: 'shield', name: 'Schild', ic: 'shield', d: 'Fängt 45 Schaden ab' },
  { id: 'fuel', name: 'Volltanken', ic: 'bolt', d: 'Tank wieder voll' },
  { id: 'chute', name: 'Fallschirm', ic: 'feather', d: 'Kein Sturzschaden bis zum nächsten Zug' },
  { id: 'scope', name: 'Zielhilfe', ic: 'target', d: 'Zeigt diesen Zug die ganze Flugbahn' },
];

// ---------- Karten ----------
// gen(R, TW, TH) → Höhe pro x. sky: Himmel hell/dunkel, top: Oberflächen-Farbe, soil: Erde, grav/wind: Faktoren.
const S = Math.sin;
export const MAPS = [
  { id: 'meadow', name: 'Wiesenhügel', d: 'Sanfte Hügel, der Klassiker', sky: ['#cfe8ff', '#fdf6e3'], skyD: ['#1c2740', '#2a2f3e'], top: '#3f9a4b', soil: ['#e8d3a8', '#c9a46a'], hill: '#a8cf9a', weather: 'clear',
    gen: (R, TW, TH) => { const p = [R() * 6, R() * 6, R() * 6], a = [60 + R() * 50, 26 + R() * 20, 10]; return (i) => TH * 0.62 - a[0] * S(i / TW * Math.PI * 1.4 + p[0]) - a[1] * S(i / 95 + p[1]) - a[2] * S(i / 31 + p[2]); } },
  { id: 'peaks', name: 'Hochgebirge', d: 'Steile Gipfel, schwer zu treffen', sky: ['#b9d4f0', '#eef3f8'], skyD: ['#141c2e', '#283246'], top: '#f4f6fb', soil: ['#b8b2a6', '#8a8478'], hill: '#9aa6b8', weather: 'snow',
    gen: (R, TW, TH) => { const pk = Array.from({ length: 4 }, (_, k) => ({ x: TW * (0.15 + k * 0.23 + (R() - 0.5) * 0.08), h: 180 + R() * 200, w: 90 + R() * 70 })); return (i) => TH * 0.8 - Math.max(...pk.map((q) => q.h * Math.max(0, 1 - Math.abs(i - q.x) / (q.w * 1.6)) ** 1.4)) - 14 * S(i / 23); } },
  { id: 'twin', name: 'Doppelgipfel', d: 'Zwei Berge, tiefes Tal in der Mitte', sky: ['#ffe2c4', '#fff6ea'], skyD: ['#2a1f2e', '#3a2d33'], top: '#6aa84f', soil: ['#e3c9a0', '#b9905e'], hill: '#d9b48f', weather: 'clear',
    gen: (R, TW, TH) => { const hh = 220 + R() * 80; return (i) => { const u = i / TW; return TH * 0.78 - hh * (Math.exp(-((u - 0.33) ** 2) / 0.012) + Math.exp(-((u - 0.67) ** 2) / 0.012)) - 18 * S(i / 60 + 1); }; } },
  { id: 'canyon', name: 'Schlucht', d: 'Hohe Kanten, tiefer Graben', sky: ['#ffd9a8', '#fff1dc'], skyD: ['#2b1d18', '#3d2a22'], top: '#c9772e', soil: ['#e8a86a', '#b8673a'], hill: '#e0a77a', weather: 'clear',
    gen: (R, TW, TH) => { const c = TW * (0.45 + R() * 0.1), w = 120 + R() * 60; return (i) => { const d = Math.abs(i - c); return TH * 0.42 + (d < w ? (TH * 0.42) * (1 - (d / w) ** 3) : 0) - 10 * S(i / 40) + (d >= w ? 6 * S(i / 13) : 0); }; } },
  { id: 'islands', name: 'Inselkette', d: 'Inseln im Wasser. Im Wasser verliert man Leben, wer untergeht, ist raus', sky: ['#bfe6ff', '#effaff'], skyD: ['#13263a', '#1f3346'], top: '#e9d08a', soil: ['#f0dfb0', '#d1b56f'], hill: '#9fd3c7', weather: 'rain', water: 0.74,
    gen: (R, TW, TH) => { const n = Math.round((4 + ((R() * 2) | 0)) * TW / 1200), is = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 50, h: 190 + R() * 70, w: TW / n * (0.4 + R() * 0.08) })); const f = (i) => TH * 0.92 - Math.max(0, ...is.map((q) => q.h * Math.max(0, 1 - ((i - q.x) / q.w) ** 4))) - 6 * S(i / 27); f.sand = () => 34; return f; } },
  { id: 'skyisles', name: 'Himmelsinseln', d: 'Inseln schweben frei über dem Meer. Sand rutscht ab, das Wasser steigt jede Runde', sky: ['#cfe9ff', '#f4fbff'], skyD: ['#132238', '#1f3550'], top: '#5fae4a', soil: ['#d9c49a', '#a88a5c'], hill: '#b9dcef', weather: 'clear', water: 0.93, rise: 0.045, float: true,
    gen: (R, TW, TH) => {
      const n = Math.max(5, Math.round(5 * TW / 1200)), sea = TH * 0.965;
      const is = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 40, y: TH * (0.36 + R() * 0.26), hw: 78 + R() * 34, th: 80 + R() * 40, p: R() * 6, sd: k % 2 ? 0 : 26 + R() * 26 }));
      const at = (i) => is.find((q) => Math.abs(i - q.x) < q.hw);
      // 9999 = kein Boden: die Inseln hängen an nichts, darunter ist nur Wasser
      const f = (i) => { const q = at(i); if (!q) return 9999; const u = (i - q.x) / q.hw; return q.y - 16 * (1 - u * u) + 5 * S(i / 17 + q.p); };
      f.cave = (i) => { const q = at(i); if (!q) return null; const u = (i - q.x) / q.hw; return [q.y + q.th * Math.pow(1 - u * u, 0.7) + 6 * S(i / 11 + q.p), 9999]; };
      f.sand = (i) => { const q = at(i); if (!q || !q.sd) return 0; const u = Math.abs(i - q.x) / q.hw; return q.sd * Math.min(1, Math.max(0, (0.9 - u) * 4)); };
      return f;
    } },
  { id: 'moon', name: 'Mondkrater', d: 'Wenig Schwerkraft, kein Wind, viele Krater', sky: ['#20243a', '#3b4064'], skyD: ['#0b0d18', '#1a1d2e'], top: '#c9ccd6', soil: ['#a7abb8', '#7c8090'], hill: '#4a4f6a', weather: 'clear', grav: 0.55, wind: 0, night: true,
    gen: (R, TW, TH) => { const cr = Array.from({ length: 7 }, () => ({ x: R() * TW, r: 40 + R() * 90, d: 20 + R() * 50 })); return (i) => { let y = TH * 0.64 - 40 * S(i / TW * 5 + 1); for (const c of cr) { const u = (i - c.x) / c.r; if (Math.abs(u) < 1) y += c.d * (1 - u * u); else if (Math.abs(u) < 1.35) y -= c.d * 0.35 * (1.35 - Math.abs(u)) / 0.35; } return y; }; } },
  { id: 'steps', name: 'Treppenland', d: 'Stufen und Plateaus', sky: ['#d6e7ff', '#f6f8ff'], skyD: ['#1a2236', '#283048'], top: '#5c9e3f', soil: ['#d8c39a', '#a98a5b'], hill: '#b5c9a0', weather: 'clear',
    gen: (R, TW, TH) => { const k = 7 + ((R() * 3) | 0), lv = Array.from({ length: k }, () => TH * (0.38 + R() * 0.34)); return (i) => { const f = i / TW * k, a = Math.floor(f), t = f - a, b = Math.min(k - 1, a + 1), s = t < 0.82 ? 0 : (t - 0.82) / 0.18; return lv[a] + (lv[b] - lv[a]) * s * s * (3 - 2 * s); }; } },
  { id: 'dunes', name: 'Dünenmeer', d: 'Alles Sand: Krater rutschen zu, viel Wind', sky: ['#ffe7b0', '#fff8e1'], skyD: ['#2e2615', '#3d331f'], top: '#e9c46a', soil: ['#f1d79a', '#d4a957'], hill: '#f0cf8a', weather: 'storm', wind: 1.6,
    gen: (R, TW, TH) => { const p = R() * 6, f = (i) => TH * 0.66 - 70 * Math.abs(S(i / 170 + p)) - 30 * S(i / 61 + p * 2) - 20 * S(i / TW * 3); f.sand = () => 90; return f; } },
  { id: 'volcano', name: 'Vulkan', d: 'Ein Vulkan in der Mitte, unten tödliche Lava', sky: ['#ffcfb3', '#ffeede'], skyD: ['#2a1414', '#3a1d1a'], top: '#4a3b36', soil: ['#7a5a50', '#4f3a33'], hill: '#c98a7a', weather: 'clear', lava: 0.9,
    gen: (R, TW, TH) => { const c = TW * (0.45 + R() * 0.1); return (i) => { const u = (i - c) / (TW * 0.2); const cone = 300 * Math.max(0, 1 - Math.abs(u)) ** 1.2 - (Math.abs(u) < 0.18 ? 90 * (1 - Math.abs(u) / 0.18) : 0); return TH * 0.86 - cone - 60 * Math.max(0, S(i / TW * Math.PI * 2 + 0.3)) - 12 * S(i / 37); }; } },
  { id: 'glacier', name: 'Gletscher', d: 'Eis und Schnee, Fahren kostet mehr Sprit', sky: ['#dff1ff', '#ffffff'], skyD: ['#16202e', '#24303f'], top: '#ffffff', soil: ['#cfe6f5', '#9cc3dd'], hill: '#c4dff0', weather: 'snow', fuelCost: 1.5,
    gen: (R, TW, TH) => { const p = R() * 6; return (i) => TH * 0.6 - 120 * S(i / TW * Math.PI + p) * 0.6 - 40 * Math.abs(S(i / 80 + p)) + 18 * S(i / 19); } },
  { id: 'mesa', name: 'Tafelberge', d: 'Flache Berge mit steilen Wänden', sky: ['#ffd6c0', '#fff0e6'], skyD: ['#2a1c1c', '#3b2828'], top: '#b5562e', soil: ['#e3926a', '#b65f3c'], hill: '#e8b49a', weather: 'clear',
    gen: (R, TW, TH) => { const ms = Array.from({ length: 3 }, (_, k) => ({ x: TW * (0.2 + k * 0.3 + (R() - 0.5) * 0.06), w: 70 + R() * 60, h: 160 + R() * 120 })); return (i) => TH * 0.8 - Math.max(0, ...ms.map((q) => { const d = Math.abs(i - q.x); return d < q.w ? q.h : d < q.w + 40 ? q.h * (1 - (d - q.w) / 40) ** 0.6 : 0; })) - 8 * S(i / 29); } },
  { id: 'city', name: 'Stifte-Stadt', d: 'Bücher- und Stiftetürme als Hochhäuser', sky: ['#d9e4f5', '#f7f9fc'], skyD: ['#151a26', '#232a3a'], top: '#8a8f98', soil: ['#d0d4dc', '#a0a6b2'], hill: '#b8c0cf', weather: 'rain',
    gen: (R, TW, TH) => { const bs = []; for (let x = 80; x < TW - 80; x += 70 + R() * 90) bs.push({ x, w: 40 + R() * 40, h: 60 + R() * 200 }); return (i) => TH * 0.78 - Math.max(0, ...bs.map((b) => (i > b.x && i < b.x + b.w ? b.h : 0))); } },
  { id: 'arches', name: 'Felsbrücken', d: 'Steinbrücken über tiefen Tälern: oben drüber oder unten durch', sky: ['#ffe0c2', '#fff5ea'], skyD: ['#281c1c', '#3a2a28'], top: '#c0703a', soil: ['#e7a06e', '#b5683f'], hill: '#e8b896', weather: 'clear',
    gen: (R, TW, TH) => {
      const n = Math.max(3, Math.round(3 * TW / 1200)), vs = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 40, w: 95 + R() * 30, dp: TH * (0.2 + R() * 0.08), th: 16 + R() * 8, br: k % 2 === 0 || R() < 0.5 }));
      const top0 = TH * 0.5;
      const land = (i) => { let y = top0 - 14 * S(i / 90 + 1) - 6 * S(i / 29); for (const v of vs) { const u = (i - v.x) / v.w; if (Math.abs(u) < 1) y += v.dp * (1 - u * u) ** 1.5; } return y; };
      const br = (i) => vs.find((v) => v.br && Math.abs(i - v.x) < v.w * 0.97);
      // echter Felsbogen: Unterseite wölbt sich zu den Enden hin in den Hang (kein schwebendes Brett), leicht zerklüftet
      const f = (i) => { const v = br(i); if (!v) return land(i); const u = (i - v.x) / v.w, b = top0 - 6 + 10 * u * u - 2 * S(i / 7); return land(i) > b + 4 ? b : land(i); };
      f.cave = (i) => { const v = br(i); if (!v) return null; const u = (i - v.x) / v.w, b = top0 - 6 + 10 * u * u - 2 * S(i / 7), g = land(i); if (g <= b + v.th + 6) return null;
        const ub = b + v.th + 3 * S(i / 11) + (g - b - v.th) * Math.abs(u) ** 2.4; return g - ub > 8 ? [ub, g - 1, 'air'] : null; };
      return f;
    } },
  { id: 'lake', name: 'Bergsee', d: 'Zwei Ufer und ein tiefer See in der Mitte. Wer ins Wasser fällt, verliert Leben', sky: ['#c9e6ff', '#f3faff'], skyD: ['#13233a', '#1e3049'], top: '#4e9a45', soil: ['#d9c79e', '#a68c5e'], hill: '#a9cfe0', weather: 'clear', water: 0.68,
    gen: (R, TW, TH) => { const c = TW * (0.45 + R() * 0.1), w = TW * (0.17 + R() * 0.05), p = R() * 6; return (i) => { const d = Math.abs(i - c) / w; const shore = TH * 0.6 - 40 * S(i / 140 + p) - 12 * S(i / 41); return d < 1 ? shore + (TH * 0.34) * Math.pow(1 - d * d, 0.8) : shore; }; } },
  { id: 'bowl', name: 'Riesenkrater', d: 'Ein riesiger Krater: oben am Rand oder unten im Kessel?', sky: ['#e4dcff', '#f8f5ff'], skyD: ['#1b1730', '#2a2442'], top: '#7c6aa8', soil: ['#c9bde6', '#9686bd'], hill: '#cbc1ea', weather: 'clear',
    gen: (R, TW, TH) => { const c = TW * (0.47 + R() * 0.06), w = TW * 0.36, p = R() * 6; return (i) => { const u = (i - c) / w; const rim = Math.abs(u) < 1 ? -TH * 0.26 * (1 - u * u) * (1 - u * u) + 40 * Math.exp(-((Math.abs(u) - 1) ** 2) / 0.02) : 40 * Math.exp(-((Math.abs(u) - 1) ** 2) / 0.02); return TH * 0.55 - rim + 10 * S(i / 33 + p) + 30 * (Math.abs(u) > 1.3 ? 1 : 0) * S(i / 90); }; } },
  { id: 'cliffs', name: 'Klippenküste', d: 'Steile Klippen, hoch und tief im Wechsel, viel Wind', sky: ['#cde7f5', '#f4fbff'], skyD: ['#142430', '#20323f'], top: '#6aa457', soil: ['#cfc4ad', '#9e917a'], hill: '#a9c9d6', weather: 'storm',
    gen: (R, TW, TH) => {
      const k = 5 + ((R() * 3) | 0), lv = Array.from({ length: k }, (_, j) => TH * (0.4 + (j % 2 ? 0.22 : 0) + R() * 0.1));
      const seg = (i) => Math.min(k - 1, Math.floor(i / TW * k));
      const f = (i) => { const j = seg(i), t = i / TW * k - j; return lv[j] - 6 * S(i / 23) + (t > 0.93 && j < k - 1 ? (lv[j + 1] - lv[j]) * (t - 0.93) / 0.07 : 0); };
      return f;
    } },
  { id: 'lavafalls', name: 'Lavafälle', theme: 'volcano', d: 'Aus den Felsen quillt endlos Lava und stürzt ins Tal', sky: ['#ffc7a8', '#ffe9da'], skyD: ['#2a1210', '#3a1a16'], top: '#4a3b36', soil: ['#7a5a50', '#4f3a33'], hill: '#c98a7a', weather: 'clear',
    gen: (R, TW, TH) => {
      const L = TW * (0.2 + R() * 0.05), Rr = TW * (0.75 + R() * 0.05), hp = TH * 0.36, lo = TH * 0.8;
      const f = (i) => { const pl = i < L ? hp : i > Rr ? hp + 10 : null; if (pl != null) return pl - 8 * S(i / 30); const u = (i - L) / (Rr - L); return lo - 60 * Math.sin(u * Math.PI) * 0.6 - 14 * S(i / 45) - (u < 0.06 ? (1 - u / 0.06) * (lo - hp) : 0) - (u > 0.94 ? ((u - 0.94) / 0.06) * (lo - hp - 10) : 0); };
      f.src = [{ x: L - 14, y: hp - 20, k: 'lava', r: 20 }, { x: Rr + 14, y: hp - 10, k: 'lava', r: 20 }];
      return f;
    } },
  { id: 'lavariver', name: 'Lavastrom', theme: 'volcano', d: 'Oben am Hang sprudelt Lava und fließt quer über die Karte bergab', sky: ['#ffd2b5', '#fff0e4'], skyD: ['#2b1413', '#3a1c19'], top: '#5a463e', soil: ['#86645a', '#57413a'], hill: '#d29a86', weather: 'clear',
    gen: (R, TW, TH) => { const p = R() * 6, f = (i) => TH * (0.3 + 0.5 * (i / TW)) - 26 * S(i / 70 + p) - 10 * S(i / 23) + 30 * Math.exp(-(((i / TW) - 0.55) ** 2) / 0.004); f.src = [{ x: 60, y: TH * 0.3 - 60, k: 'lava', r: 24 }]; return f; } },
  { id: 'magma', name: 'Magmakammer', theme: 'volcano', d: 'Unter der Erde eine Höhle, von deren Decke Lava tropft', sky: ['#ffd8c0', '#fff1e6'], skyD: ['#2a1614', '#3a201c'], top: '#5c4a40', soil: ['#8a6a5c', '#5a4339'], hill: '#cf9c88', weather: 'clear',
    gen: (R, TW, TH) => {
      const c = TW * (0.5 + (R() - 0.5) * 0.1), w = TW * 0.28, p = R() * 6, top = (i) => TH * 0.42 - 30 * S(i / 110 + p) - 10 * S(i / 31);
      const f = (i) => top(i);
      f.cave = (i) => { const u = (i - c) / w; if (Math.abs(u) >= 1) return null; const hh = Math.sqrt(1 - u * u); return [TH * 0.62 - 70 * hh, TH * 0.62 + 60 * hh]; };
      f.src = [{ x: c - w * 0.35, y: TH * 0.62 - 70 * 0.93 + 4, k: 'lava', r: 8 }, { x: c + w * 0.3, y: TH * 0.62 - 70 * 0.95 + 4, k: 'lava', r: 8 }];
      f.pools = Array.from({ length: 9 }, (_, k) => ({ x: c + (k - 4) * w * 0.2, y: TH * 0.62 + 40, r: 34, k: 'lava' }));   // Kammer steht schon halb voll
      return f;
    } },
  { id: 'drip', name: 'Tropfsteinhöhlen', theme: 'canyon', d: 'Höhlen unter der Oberfläche, in denen Wasser von der Decke tropft', sky: ['#e2e6f0', '#f8f9fc'], skyD: ['#171b24', '#252a36'], top: '#7d8a6a', soil: ['#c9c2b2', '#9a9280'], hill: '#c8cfd9', weather: 'rain',
    gen: (R, TW, TH) => {
      const n = Math.max(3, Math.round(3 * TW / 1200)), cs = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 60, w: 90 + R() * 50, y: TH * (0.6 + R() * 0.08), h: 60 + R() * 30 })), p = R() * 6;
      const f = (i) => TH * 0.4 - 36 * S(i / 140 + p) - 12 * S(i / 37);
      f.cave = (i) => { const q = cs.find((c) => Math.abs(i - c.x) < c.w); if (!q) return null; const u = (i - q.x) / q.w, hh = Math.sqrt(1 - u * u); return [q.y - q.h * hh + 6 * S(i / 9), q.y + 20 * hh]; };
      f.src = cs.map((q) => ({ x: q.x + (R() - 0.5) * q.w * 0.6, y: q.y - q.h * 0.85 + 4, k: 'water', r: 5 }));
      return f;
    } },
  { id: 'waterfall', name: 'Wasserfall', theme: 'meadow', d: 'Von einer hohen Klippe stürzt ein Wasserfall in einen See', sky: ['#cbe8ff', '#f4fbff'], skyD: ['#13233a', '#1f3049'], top: '#4e9a45', soil: ['#d9c79e', '#a68c5e'], hill: '#a9d3e8', weather: 'clear',
    gen: (R, TW, TH) => { const cl = TW * (0.28 + R() * 0.06), p = R() * 6; const f = (i) => i < cl ? TH * 0.3 - 14 * S(i / 50 + p) : TH * 0.66 + 70 * Math.exp(-(((i - cl) / TW - 0.15) ** 2) / 0.006) * 1 - 40 * S(i / 160 + p) - 10 * S(i / 29) - 70 * Math.exp(-(((i - cl) / TW - 0.15) ** 2) / 0.006) * 0; f.src = [{ x: cl - 10, y: TH * 0.3 - 8, k: 'water', r: 30 }]; return f; } },
  { id: 'swamp', name: 'Sumpfland', theme: 'twin', d: 'Flaches Land voller Tümpel. Im Wasser verliert man Leben', sky: ['#d6e8d0', '#f3f8ef'], skyD: ['#142019', '#1f2d24'], top: '#5d8a3a', soil: ['#a89a6c', '#7a6d48'], hill: '#a8c49a', weather: 'rain', water: 0.735,
    gen: (R, TW, TH) => { const p = [R() * 6, R() * 6]; return (i) => TH * 0.71 - 16 * S(i / 47 + p[0]) - 12 * S(i / 19 + p[1]) - 24 * S(i / 170 + p[1]); } },
  { id: 'pyramids', name: 'Pyramiden', theme: 'dunes', d: 'Stufenpyramiden im Wüstensand', sky: ['#ffe9b8', '#fff8e6'], skyD: ['#2c2414', '#3b311f'], top: '#d8b25a', soil: ['#ecd08e', '#c9a254'], hill: '#f1d69c', weather: 'clear',
    gen: (R, TW, TH) => {
      const n = Math.max(2, Math.round(2.5 * TW / 1200)), ps = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 80, w: 150 + R() * 60, h: 170 + R() * 90, st: 5 + ((R() * 3) | 0) }));
      const f = (i) => { let y = TH * 0.76 - 10 * S(i / 80); for (const q of ps) { const u = 1 - Math.abs(i - q.x) / q.w; if (u > 0) y = Math.min(y, TH * 0.76 - Math.ceil(u * q.st) / q.st * q.h); } return y; };
      f.sand = (i) => 8 + 6 * S(i / 30); return f;
    } },
  { id: 'spikes', name: 'Felsnadeln', theme: 'peaks', d: 'Spitze Felsnadeln: schwer zu treffen, schwer zu stehen', sky: ['#d4dcec', '#f4f6fb'], skyD: ['#161b28', '#232a3a'], top: '#e9edf5', soil: ['#a8a39a', '#7d786e'], hill: '#a6b0c2', weather: 'snow',
    gen: (R, TW, TH) => { const n = Math.round(9 * TW / 1200), sp = Array.from({ length: n }, (_, k) => ({ x: TW * ((k + 0.5) / n) + (R() - 0.5) * 40, h: 90 + R() * 200, w: 26 + R() * 26 })); return (i) => TH * 0.8 - 16 * S(i / 60) - Math.max(0, ...sp.map((q) => q.h * Math.max(0, 1 - Math.abs(i - q.x) / q.w) ** 1.3)); } },
  { id: 'plateau', name: 'Hochebene', theme: 'steps', d: 'Eine flache Hochebene in der Mitte, steile Abbrüche zu den Seiten', sky: ['#d9ebff', '#f7fbff'], skyD: ['#16203a', '#24304a'], top: '#69a24a', soil: ['#d6c29a', '#a88c5c'], hill: '#b8d0a6', weather: 'clear',
    gen: (R, TW, TH) => { const a = TW * (0.28 + R() * 0.05), b = TW * (0.72 - R() * 0.05), p = R() * 6; return (i) => { const inP = i > a && i < b; const e = Math.min(Math.abs(i - a), Math.abs(i - b)); return inP ? TH * 0.38 - 8 * S(i / 40 + p) : TH * 0.78 - 30 * S(i / 70 + p) - (e < 24 ? (1 - e / 24) * TH * 0.3 : 0); }; } },
  { id: 'tunnel', name: 'Tunnelberg', theme: 'peaks', d: 'Ein Tunnel führt quer durch den großen Berg', sky: ['#c9dcf2', '#eef4fb'], skyD: ['#141c2e', '#262f44'], top: '#f2f4f8', soil: ['#b4ad9f', '#878073'], hill: '#9caabe', weather: 'snow',
    gen: (R, TW, TH) => {
      const c = TW * (0.5 + (R() - 0.5) * 0.08), mw = TW * 0.32, tf = TH * 0.72, tt = tf - 46;
      const m = (i) => { const u = (i - c) / mw; return TH * 0.78 - (Math.abs(u) < 1 ? 330 * (1 - u * u) ** 1.4 : 0) - 10 * S(i / 37); };
      const f = (i) => { const y = m(i); return y < tt - 18 ? y : Math.max(y, Math.min(tf, TH * 0.78)); };
      f.cave = (i) => (m(i) < tt - 18 ? [tt, tf, 'dark'] : null);   // Tunnel: dunkler Fels dahinter (kein Himmel)
      return f;
    } },
  { id: 'tower', name: 'Himmelsturm', theme: 'peaks', tall: 3, d: 'Ein riesiger Felsturm, drei Bildschirme hoch: die Kamera fährt mit nach oben', sky: ['#9cc4f0', '#eef4fb'], skyD: ['#0f1628', '#263046'], top: '#f2f4f8', soil: ['#b4ad9f', '#7e776a'], hill: '#9caabe', weather: 'clear',
    gen: (R, TW, TH) => { const c = TW * (0.5 + (R() - 0.5) * 0.06), p = R() * 6, lv = 6; return (i) => { const u = Math.abs(i - c) / (TW * 0.3); if (u >= 1) return TH * 0.92 - 18 * S(i / 50 + p); const st = Math.floor((1 - u) * lv) / lv; return TH * 0.92 - TH * 0.78 * (st + (1 - u - st) * 0.25) - 8 * S(i / 23 + p); }; } },
  { id: 'abyss', name: 'Abgrund', theme: 'canyon', tall: 3, d: 'Oben die Hochebene, in der Mitte ein Schacht weit in die Tiefe', sky: ['#ffd9a8', '#fff1dc'], skyD: ['#2b1d18', '#3d2a22'], top: '#c9772e', soil: ['#e8a86a', '#8a4a2a'], hill: '#e0a77a', weather: 'clear',
    gen: (R, TW, TH) => {
      const c = TW * (0.5 + (R() - 0.5) * 0.1), w = 110 + R() * 40, p = R() * 6, top = TH * 0.24;
      const f = (i) => { const d0 = Math.abs(i - c); if (d0 < w) return TH * 0.95 - 30 * (1 - d0 / w) - 20 * S(i / 30); return top - 12 * S(i / 60 + p) + (d0 < w + 30 ? (1 - (d0 - w) / 30) * 40 : 0); };
      f.cave = (i) => { const d0 = Math.abs(i - c); if (d0 < w + 10 || d0 > w + 260) return null; const k = (d0 - w - 10) / 250, yy = TH * (0.55 + 0.05 * Math.sin(k * 2 + p)) + 8 * Math.sin(k * 9); return [yy - 40 * Math.min(1, (1 - k) * 4), yy + 24, 'dark']; };   // flache Seitenstollen, laufen nach außen spitz zu
      return f;
    } },
  { id: 'cavern', name: 'Riesenhöhle', theme: 'drip', tall: 2, spawnCave: true, d: 'Unter der Oberfläche eine riesige Höhle mit Schächten nach unten', sky: ['#e2e6f0', '#f8f9fc'], skyD: ['#171b24', '#252a36'], top: '#7d8a6a', soil: ['#c9c2b2', '#6a6252'], hill: '#c8cfd9', weather: 'clear',
    gen: (R, TW, TH) => {
      const p = R() * 6, sh = [TW * (0.18 + R() * 0.05), TW * (0.5 + (R() - 0.5) * 0.08), TW * (0.8 + R() * 0.05)];
      const f = (i) => { const s0 = sh.find((x0) => Math.abs(i - x0) < 34); const top = TH * 0.3 - 20 * S(i / 80 + p); if (s0 != null) return TH * 0.86 - 30 * S(i / 40); return top; };
      f.cave = (i) => { if (sh.some((x0) => Math.abs(i - x0) < 34)) return null; const a = TH * 0.42 + 30 * S(i / 70 + p) + 18 * S(i / 23), b = TH * 0.86 - 30 * S(i / 40) - 24 * S(i / 110 + p); return b > a + 40 ? [a, b, 'dark'] : null; };   // 'dark': Höhlenwand als Hintergrund statt Himmel
      f.src = [{ x: sh[0] + 60, y: TH * 0.42 + 2, k: 'water', r: 5 }];
      return f;
    } },
  { id: 'climb', name: 'Steilwand', theme: 'cliffs', tall: 2.5, d: 'Eine riesige Felstreppe von unten links bis ganz nach oben rechts', sky: ['#cde7f5', '#f4fbff'], skyD: ['#142430', '#20323f'], top: '#6aa457', soil: ['#cfc4ad', '#8e816a'], hill: '#a9c9d6', weather: 'clear',
    gen: (R, TW, TH) => { const n = 8 + ((R() * 3) | 0), lv = Array.from({ length: n }, (_, k) => TH * (0.92 - 0.8 * (k / (n - 1))) + (R() - 0.5) * 30); return (i) => { const f2 = i / TW * n, a = Math.min(n - 1, Math.floor(f2)), t = f2 - a, b = Math.min(n - 1, a + 1), s2 = t < 0.8 ? 0 : (t - 0.8) / 0.2; return lv[a] + (lv[b] - lv[a]) * s2 * s2 * (3 - 2 * s2) - 6 * S(i / 19); }; } },
];
export const MAP = Object.fromEntries(MAPS.map((m) => [m.id, m]));

// ---------- Wetter ----------
export const WEATHER = [
  { id: 'clear', name: 'Klar', d: 'Normaler Wind' },
  { id: 'rain', name: 'Regen', d: 'Wasser sammelt sich in Mulden. Wer untergeht, ist raus' },
  { id: 'snow', name: 'Schnee', d: 'Schnee bleibt liegen, Fahren im Schnee kostet mehr Sprit' },
  { id: 'storm', name: 'Sturm', d: 'Sehr starker Wind' },
  { id: 'fog', name: 'Nebel', d: 'Weit weg sieht man schlecht, keine Zielhilfe' },
  { id: 'thunder', name: 'Gewitter', d: 'Regen und ab und zu ein echter Blitz' },
  { id: 'map', name: 'Wie die Karte', d: 'Jede Karte hat ihr eigenes Wetter' },
  { id: 'mixed', name: 'Wechselhaft', d: 'Alle paar Züge anderes Wetter' },
];

// ---------- Modi ----------
// kind: 'surv' = wer übrig bleibt, 'score' = Punkte nach Runden (mit Wiedereinstieg)
export const MODES = [
  { id: 'ffa', name: 'Jeder gegen jeden', ic: 'tank', kind: 'surv', d: 'Wer als Letzter noch fährt, gewinnt.' },
  { id: 'teams', name: 'Teams', ic: 'pairs', kind: 'surv', teams: true, d: 'Zwei bis vier Teams. Das letzte Team gewinnt.' },
  { id: 'points', name: 'Punktejagd', ic: 'star', kind: 'score', d: 'Jeder Schaden gibt Punkte, Abschuss +50. Wer zerstört wird, steigt wieder ein.' },
  { id: 'teampoints', name: 'Team-Punkte', ic: 'pairs', kind: 'score', teams: true, d: 'Punktejagd im Team. Die Punkte vom Team zählen zusammen.' },
  { id: 'hill', name: 'Hügelkönig', ic: 'castle', kind: 'score', own: true, d: 'Wer seinen Zug im Feld beendet, bekommt 40 Punkte. Das Feld wandert.' },
  { id: 'ink', name: 'Steigende Tinte', ic: 'drop', kind: 'surv', own: true, d: 'Jede Runde steigt die Tinte. Bleib oben!' },
  { id: 'lotto', name: 'Waffen-Lotto', ic: 'dice', kind: 'surv', own: true, d: 'Jeder Zug eine zufällige Waffe. Glück und Können.' },
  { id: 'bounty', name: 'Kopfgeld', ic: 'trophy', kind: 'score', own: true, d: 'Auf den Führenden gibt es doppelte Punkte.' },
  { id: 'crates', name: 'Kisten-Rausch', ic: 'boxes', kind: 'score', own: true, d: 'Viele Kisten. Jede Kiste gibt 30 Punkte und Beute.' },
  { id: 'glass', name: 'Glaskanone', ic: 'bolt', kind: 'surv', own: true, d: 'Alle haben nur 40 Leben, Waffen machen doppelt Schaden.' },
  { id: 'boss', name: 'Riesenpanzer', ic: 'shield', kind: 'surv', own: true, coop: true, d: 'Alle zusammen gegen einen riesigen Computer-Panzer.' },
  { id: 'waves', name: 'Wellen-Überleben', ic: 'stack', kind: 'surv', own: true, coop: true, waves: true, d: 'Alle zusammen gegen 5 Wellen Computer-Panzer, jede Welle stärker. Dazwischen: bauen und heilen. In Welle 5 kommt der Riesenpanzer.' },
  { id: 'castle', name: 'Burg erobern', ic: 'castle', kind: 'surv', own: true, teams: true, castle: true, d: 'Blau verteidigt eine Burg mit Steinmauern, Rot greift an. Fällt die Burg, gewinnt Rot. Hält sie 10 Runden, gewinnt Blau. Zerstörte Panzer kommen zurück.' },
  { id: 'fort', name: 'Festungskrieg', ic: 'castle', kind: 'surv', own: true, teams: true, fort: true, d: 'Jedes Team baut eine Festung, ein Spieler sucht den Platz aus. Treffer, Abschüsse und jede gehaltene Runde bringen Münzen, damit kauft ihr Mörser. Nach 5 Runden gewinnt die stärkere Festung. Fällt eine vorher, ist Schluss.' },
  { id: 'ctf', name: 'Flaggen-Klau', ic: 'golfflag', kind: 'surv', own: true, teams: true, ctf: true, d: 'Capture the Flag: Fahr zur Flagge der anderen, schnapp sie dir und bring sie zu deiner Basis. 3 Flaggen gewinnen. Wer die Flagge trägt, ist Ziel Nummer 1.' },
  { id: 'rush', name: 'Boss-Rush', ic: 'trophy', kind: 'surv', own: true, coop: true, waves: true, rush: true, d: 'Mit Klassen gegen drei Riesen hintereinander: Sandkönig, Sturmkönig und Lavakönig, jeder mit eigenen Spezialangriffen. Dazwischen Bau-Pause.' },
  { id: 'legend', name: 'Nur Legendär', ic: 'star', kind: 'surv', own: true, d: 'Alle haben nur die Kugel und die legendären Waffen, je zwei Stück. Großes Chaos!' },
  { id: 'targets', name: 'Zielscheiben', ic: 'target', kind: 'solo', own: true, d: 'Allein: Triff alle Zielscheiben mit möglichst wenig Schüssen.' },
];
export const MODE = Object.fromEntries(MODES.map((m) => [m.id, m]));

// ---------- Optionen ----------
export const OPTS = [
  { id: 'size', name: 'Kartengröße', vals: [[1, 'Normal'], [1.8, 'Groß'], [2.6, 'Riesig']], def: 1 },
  { id: 'hp', name: 'Leben', vals: [[60, '60'], [100, '100'], [150, '150'], [200, '200']], def: 100 },
  { id: 'rounds', name: 'Runden (Punkte-Modi)', vals: [[5, '5'], [8, '8'], [12, '12'], [16, '16']], def: 8 },
  { id: 'wind', name: 'Wind', vals: [[0, 'Aus'], [1, 'Normal'], [2, 'Stark'], [3, 'Wild']], def: 1 },
  { id: 'crates', name: 'Kisten', vals: [[0, 'Aus'], [1, 'Normal'], [2, 'Viele']], def: 1 },
  { id: 'fuel', name: 'Sprit', vals: [[0.5, 'Wenig'], [1, 'Normal'], [2, 'Viel'], [99, 'Unendlich']], def: 1 },
  { id: 'timer', name: 'Zeit pro Zug', vals: [[0, 'Aus'], [30, '30 s'], [45, '45 s'], [60, '60 s']], def: 0 },
  { id: 'arsenal', name: 'Waffen', vals: [['all', 'Alle'], ['deck', '10 zufällige'], ['classic', 'Klassisch'], ['few', 'Nur Kugel']], def: 'all' },
  { id: 'ammo', name: 'Munition', vals: [[1, 'Normal'], [2, 'Doppelt'], [99, 'Unendlich']], def: 1 },
  { id: 'ff', name: 'Team-Schaden', vals: [[0, 'Aus'], [1, 'An']], def: 0 },
  { id: 'aim', name: 'Zielhilfe', vals: [[0, 'Nur Richtung'], [1, 'Kurz'], [2, 'Lang']], def: 1 },
  { id: 'grav', name: 'Schwerkraft', vals: [[0, 'Wie Karte'], [0.6, 'Leicht'], [1, 'Normal'], [1.4, 'Schwer']], def: 0 },
  { id: 'fall', name: 'Sturzschaden', vals: [[0, 'Aus'], [1, 'An']], def: 1 },
  { id: 'cpu', name: 'Computer-Stärke', vals: [[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer'], [4, 'Profi']], def: 2 },
  { id: 'ups', name: 'Garage-Upgrades', vals: [[1, 'An'], [0, 'Aus (fair)']], def: 1 },
];

// ---------- Garage: Upgrades und Aussehen ----------
// Jede Stufe kostet Schrauben (1, 2, 3).
export const UPGRADES = [
  { id: 'armor', name: 'Panzerung', ic: 'shield', d: ['+10 Leben', '+20 Leben', '+30 Leben'] },
  { id: 'engine', name: 'Motor', ic: 'bolt', d: ['+25 % Sprit', '+50 % Sprit', '+80 % Sprit'] },
  { id: 'barrel', name: 'Rohr', ic: 'target', d: ['+6 % Schaden', '+12 % Schaden', '+18 % Schaden'] },
  { id: 'shield', name: 'Startschild', ic: 'shield', d: ['Start mit 12 Schild', 'Start mit 22 Schild', 'Start mit 32 Schild'] },
  { id: 'scope', name: 'Zielfernrohr', ic: 'eye', d: ['Längere Zielhilfe', 'Noch länger', 'Fast die ganze Bahn'] },
  { id: 'tools', name: 'Werkzeugkiste', ic: 'heart', d: ['+1 Reparieren', 'Reparieren heilt 40', '+1 Reparieren'] },
  { id: 'magnet', name: 'Kisten-Greifer', ic: 'magnet', d: ['Kisten von weiter weg', 'Noch weiter', 'Kisten geben doppelt'] },
  { id: 'ammo', name: 'Munitionslager', ic: 'stack', d: ['+1 Riesenknall', '+1 Dominoknall', '+1 Tintenfass'] },
];
export const UPCOST = [1, 2, 3];
export const BODIES = [
  { id: 'classic', name: 'Klassik', cost: 0 },
  { id: 'heavy', name: 'Schwer', cost: 1 },
  { id: 'racer', name: 'Flitzer', cost: 1 },
  { id: 'dome', name: 'Kuppel', cost: 2 },
  { id: 'twin', name: 'Doppelrohr', cost: 2 },
  { id: 'crown', name: 'Königspanzer', cost: 4 },
];
export const PATTERNS = [
  { id: 'hatch', name: 'Schraffur', cost: 0 },
  { id: 'stripes', name: 'Streifen', cost: 1 },
  { id: 'dots', name: 'Punkte', cost: 1 },
  { id: 'camo', name: 'Tarnung', cost: 2 },
  { id: 'stars', name: 'Sterne', cost: 2 },
  { id: 'gold', name: 'Gold', cost: 5 },
];
export const COIN_PER_BOLT = 40;   // Lern-Coins pro Schraube

const gkey = (n) => (n || '').trim().toLowerCase();
// Garage pro Spielerprofil (profiles.js, Bereich 'tanks'); Namen ohne Profil (Gäste) in tkGarage
function rawGarage(name) {
  const pr = findProfile(name);
  if (pr) { const d = profileData(pr.id, 'tanks', null); if (d) return d; }
  return store.get('tkGarage', {})[gkey(name)] || {};
}
export function garage(name) {
  const g = rawGarage(name);
  return { bolts: g.bolts || 0, up: g.up || {}, body: g.body || 'classic', pat: g.pat || 'hatch', own: g.own || ['classic', 'hatch'], cups: g.cups || 0 };
}
export function saveGarage(name, g) {
  const pr = findProfile(name);
  if (pr) { setProfileData(pr.id, 'tanks', g); return; }
  const all = store.get('tkGarage', {}); all[gkey(name)] = g; store.set('tkGarage', all);
}
export function addBolts(name, n) { const g = garage(name); g.bolts += n; saveGarage(name, g); return g.bolts; }

// ---------- Gesamt-Rangliste (Wertung) ----------
// rating startet bei 1000, nach jedem Spiel +/- je nach Platz. hist = letzte Ränge in der Rangliste.
export function ladder() { return store.get('tkLadder', {}); }
export function recordLadder(result) {
  const L = ladder(), n = result.length;
  if (n < 2) return;
  const before = rankOrder(L);
  result.forEach((r) => {
    const k = gkey(r.name); const e = L[k] || { name: r.name, color: r.color, rating: 1000, games: 0, wins: 0, kills: 0, dmg: 0, hist: [] };
    const exp = (n - 1) / 2, got = n - r.place;   // wie viele man hinter sich gelassen hat
    e.rating = Math.max(100, Math.round(e.rating + (got - exp) * (24 / Math.max(1, n - 1)) * 2));
    e.games++; if (r.place === 1) e.wins++; e.kills += r.kills || 0; e.dmg += Math.round(r.dmg || 0); e.name = r.name; e.color = r.color; e.cpu = !!r.cpu;
    L[k] = e;
  });
  const after = rankOrder(L);
  for (const [k, e] of Object.entries(L)) { e.prev = before[k] || null; e.hist = [...(e.hist || []), after[k]].slice(-12); }
  store.set('tkLadder', L);
}
function rankOrder(L) { const o = {}; Object.entries(L).sort((a, b) => b[1].rating - a[1].rating).forEach(([k], i) => { o[k] = i + 1; }); return o; }
export function clearLadder() { store.set('tkLadder', {}); }

// ---------- Liga ----------
export const LIGA_PTS = [12, 9, 7, 5, 4, 3, 2, 1];
export const liga = () => store.get('tkLiga', null);
export const saveLiga = (l) => store.set('tkLiga', l);
export const BOT_NAMES = ['Kiesel', 'Radiergummi', 'Spitzer', 'Tintenklecks', 'Lineal', 'Zirkel', 'Büroklammer', 'Textmarker', 'Heftzwecke', 'Klebestreifen'];
export const COLORS = ['#4f7cff', '#ff6b5a', '#2fbf71', '#f2b632', '#a46bff', '#ff7ac8', '#21b8c9', '#8a8f98'];
export { store };

// ---------- Eigene Karten (selbst gemalt) ----------
// Gespeichert in tkMyMaps: [{ id, name, theme, liquid: 'none'|'low'|'high'|'lava', weather, h: [301 Höhen im 1200×696-Raum, alle 4 px] }]
export const MAP_THEMES = [
  { id: 'meadow', name: 'Wiese' }, { id: 'glacier', name: 'Schnee' }, { id: 'dunes', name: 'Wüste' }, { id: 'canyon', name: 'Schlucht' },
  { id: 'volcano', name: 'Vulkan' }, { id: 'moon', name: 'Mond' }, { id: 'city', name: 'Stadt' }, { id: 'twin', name: 'Abend' },
  { id: 'peaks', name: 'Gebirge' }, { id: 'mesa', name: 'Tafelberge' }, { id: 'islands', name: 'Strand' }, { id: 'steps', name: 'Grünland' },
  { id: 'arches', name: 'Felsen' }, { id: 'lake', name: 'Bergsee' }, { id: 'bowl', name: 'Lila Krater' }, { id: 'swamp', name: 'Sumpf' },
  { id: 'pyramids', name: 'Pyramiden' }, { id: 'drip', name: 'Höhle' }, { id: 'magma', name: 'Magma' }, { id: 'cliffs', name: 'Küste' },
];
// Gemalte Erde (Stift) und Radierer aus dem Editor auf die Höhenlinie anwenden. Ergebnis je Spalte: Boden + höchstens ein Hohlraum.
// W Spalten im 1200×696-Raum; strokes: [{ op: 'add' | 'cut', x, y, r }]
// ---------- Pixel-Raster eigener Karten: jede 3×3-Zelle ist Luft (0), Erde (1), Wasser (2) oder Lava (3) ----------
export const EGC = 3, EGH = Math.ceil(696 / EGC);
// Spaltenweise Lauflängen: Wert (0–3) + Länge (2 Zeichen base36)
export function gridEncode(g, W) { let o = ''; for (let c = 0; c < W; c++) { let y = 0; while (y < EGH) { const v = g[y * W + c]; let n = 1; while (y + n < EGH && g[(y + n) * W + c] === v && n < 1295) n++; o += v + n.toString(36).padStart(2, '0'); y += n; } } return o; }
export function gridDecode(str, W) { const g = new Uint8Array(W * EGH); let c = 0, y = 0; for (let k = 0; k + 2 < str.length + 0 && c < W; k += 3) { const v = +str[k], n = parseInt(str.slice(k + 1, k + 3), 36); for (let q = 0; q < n && y < EGH; q++, y++) g[y * W + c] = v; if (y >= EGH) { y = 0; c++; } } return g; }
// alte Karten (Höhenlinie + Pinselstriche + Kleckse) in das Raster umrechnen
export function gridFromOld(d) {
  const hs = d.h.map(Number), HN = hs.length, wide = (HN - 1) / (MYMAP_N - 1), EW = Math.round(1200 * wide), W = Math.ceil(EW / EGC);
  const hAt = (ex) => { const f = Math.max(0, Math.min(1, ex / EW)) * (HN - 1), a = Math.floor(f), b = Math.min(HN - 1, a + 1), t = f - a; return hs[a] * (1 - t) + hs[b] * t; };
  const sh = shapeTerrain(hAt, EW, d.strokes || []), g = new Uint8Array(W * EGH);
  for (let c = 0; c < W; c++) { const k = Math.min(EW - 1, c * EGC + 1), cv = sh.cb[k] > sh.ct[k] + 1; for (let y = 0; y < EGH; y++) { const py = y * EGC + 1.5; if (py >= sh.g[k] && !(cv && py > sh.ct[k] && py < sh.cb[k])) g[y * W + c] = 1; } }
  for (const q of d.pools || []) { const v = q.k === 'lava' ? 3 : 2, r = q.r / EGC, cx = q.x / EGC, cy = q.y / EGC;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(EGH - 1, Math.ceil(cy + r)); y++) for (let c = Math.max(0, Math.floor(cx - r)); c <= Math.min(W - 1, Math.ceil(cx + r)); c++) if ((c - cx) ** 2 + (y - cy) ** 2 <= r * r && g[y * W + c] !== 1) g[y * W + c] = v; }
  return { g, W };
}
// Luft, die vom Himmel aus erreichbar ist (sonst: Höhle, dunkel)
export function gridSky(g, W) {
  const s = new Uint8Array(W * EGH), st = [];
  for (let c = 0; c < W; c++) if (g[c] !== 1) { s[c] = 1; st.push(c); }
  while (st.length) { const o = st.pop(), c = o % W, y = (o / W) | 0;
    for (const [dc, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cc = c + dc, yy = y + dy; if (cc < 0 || cc >= W || yy < 0 || yy >= EGH) continue; const q = yy * W + cc; if (s[q] || g[q] === 1) continue; s[q] = 1; st.push(q); } }
  return s;
}
// Menge einer Editor-Quelle in Zellen (0 = endlos)
export const SRC_AMT = { inf: 0, s: 400, m: 1200, l: 3000 };
export function shapeTerrain(hAt, W, strokes) {
  const g = new Float32Array(W), ct = new Float32Array(W), cb = new Float32Array(W), af = new Uint8Array(W);   // af: Hohlraum unter schwebender Erde (Himmel dahinter)
  for (let i = 0; i < W; i++) g[i] = hAt(i);
  for (const s of strokes || []) {
    for (let i = Math.max(0, Math.floor(s.x - s.r)); i <= Math.min(W - 1, Math.ceil(s.x + s.r)); i++) {
      const dy = s.sq ? s.r : Math.sqrt(Math.max(0, s.r * s.r - (i - s.x) ** 2)); if (dy < 0.5) continue;
      const top = s.y - dy, bot = s.y + dy, cave = cb[i] > ct[i] + 1;
      if (s.op === 'cut') {
        if (top <= g[i] + 1) { if (bot > g[i]) { g[i] = bot; if (cave && ct[i] < g[i] + 8) { if (cb[i] > g[i] + 8) ct[i] = g[i] + 8; else { ct[i] = cb[i] = 0; } } } }   // von oben weg
        else if (!cave) { ct[i] = top; cb[i] = bot; af[i] = 0; }                          // unter der Oberfläche: Höhle
        else { ct[i] = Math.min(ct[i], top); cb[i] = Math.max(cb[i], bot); if (ct[i] < g[i] + 8) ct[i] = g[i] + 8; }
      } else {
        if (cave && bot >= ct[i] - 1 && top <= cb[i] + 1) { if (top <= ct[i] + 1 && bot >= cb[i] - 1) { ct[i] = cb[i] = 0; } else if (top <= ct[i] + 1) ct[i] = Math.max(ct[i], bot); else cb[i] = Math.min(cb[i], top); continue; }   // Höhle zumalen
        if (bot >= g[i] - 1) { g[i] = Math.min(g[i], top); continue; }                     // auf den Boden malen: höher
        if (!cave) { ct[i] = bot; cb[i] = g[i]; g[i] = top; af[i] = 1; }                              // schwebend: Luft darunter bleibt als Hohlraum
        else g[i] = Math.min(g[i], top);
      }
    }
  }
  return { g, ct, cb, af };
}
export const LIQUIDS = [{ id: 'none', name: 'Kein Wasser' }, { id: 'low', name: 'Wenig Wasser', water: 0.88 }, { id: 'high', name: 'Viel Wasser', water: 0.76 }, { id: 'lava', name: 'Lava', lava: 0.88 }];
export const MYMAP_N = 301;
export const flatHeights = () => Array.from({ length: MYMAP_N }, (_, k) => 470 - 40 * Math.sin(k / 300 * Math.PI * 2));
export const loadMyMaps = () => { const a = store.get('tkMyMaps', []); return Array.isArray(a) ? a.filter((m) => m && Array.isArray(m.h) && m.h.length >= MYMAP_N && (m.h.length - 1) % (MYMAP_N - 1) === 0) : []; };
export const MAP_WIDE = [1, 2, 3, 4, 6, 8];   // Kartenbreite im Editor (× normale Breite)
export const saveMyMaps = (a) => store.set('tkMyMaps', a);
export function myMapObj(d) {
  const base = MAP[d.theme] || MAP.meadow, liq = LIQUIDS.find((l) => l.id === d.liquid) || LIQUIDS[0];
  const hs = d.h.map(Number), wide = (hs.length - 1) / (MYMAP_N - 1), HN = hs.length;
  return {
    id: d.id, name: d.name || 'Eigene Karte', d: (d.boss ? 'Bosskarte' : 'Selbst gemalt') + (wide > 1 ? ` · ${wide}× breit` : ''), own: true, theme: base.id,
    sky: base.sky, skyD: base.skyD, top: base.top, soil: base.soil, hill: base.hill, night: base.night, grav: base.grav, wind: base.wind, fuelCost: base.fuelCost,
    weather: d.weather || base.weather || 'clear', water: liq.water, lava: liq.lava, spawns: Array.isArray(d.spawns) && d.spawns.length ? d.spawns.map((v) => v / wide) : null, wide, bossMap: !!d.boss, bossX: d.boss && d.bossX != null ? d.bossX / wide : null,
    gen: (R, TW, TH) => { const hAt = (ex) => { const f = Math.max(0, Math.min(1, ex / (1200 * wide))) * (HN - 1), a = Math.floor(f), b = Math.min(HN - 1, a + 1), t = f - a; return hs[a] * (1 - t) + hs[b] * t; };
      const EW = Math.round(1200 * wide), sh = d.grid ? null : shapeTerrain(hAt, EW, d.strokes), toE = (i) => Math.max(0, Math.min(EW - 1, Math.round(i / TW * EW)));
      const sx = TW / (1200 * wide), sy = TH / 696;   // Editor-Koordinaten → Kartenraum
      if (d.grid) {   // Pixel-Raster: unterste Erde + eine Höhle als Fels, alles andere als Erd-Zellen; Wasser/Lava als Füllung
        const W = d.gw, g = gridDecode(d.grid, W), sky = gridSky(g, W), col = (i) => Math.max(0, Math.min(W - 1, Math.floor(toE(i) / EGC)));
        const rep = new Array(W);   // je Spalte: [ground, caveTop, caveBot, air] in Zellen; Erde außerhalb davon wird Erd-Zelle
        for (let c = 0; c < W; c++) {
          const runs = []; let y = 0; while (y < EGH) { if (g[y * W + c] === 1) { const a = y; while (y < EGH && g[y * W + c] === 1) y++; runs.push([a, y]); } else y++; }
          const L = runs[runs.length - 1];
          if (!L) { rep[c] = [EGH + 400, 0, 0, 0, runs]; continue; }
          const U = runs[0];   // Fels: oberste Schicht (Oberfläche, da stehen die Panzer) + unterste; alles dazwischen sind Erd-Zellen
          if (L[1] < EGH) { rep[c] = [U[0], U[1], 9999, 1, runs.slice(1)]; continue; }   // unten offen
          if (U === L) { rep[c] = [L[0], 0, 0, 0, []]; continue; }
          let air = 0; for (let y = U[1]; y < L[0]; y++) if (sky[y * W + c]) { air = 1; break; }
          rep[c] = [U[0], U[1], L[0], air, runs.slice(1, -1)];
        }
        const f = (i) => { const r = rep[col(i)]; return r[0] * EGC * TH / 696; };
        f.cave = (i) => { const r = rep[col(i)]; if (!r[2]) return null; return [r[1] * EGC * TH / 696, r[2] > 5000 ? 9999 : r[2] * EGC * TH / 696, r[3] ? 'air' : 'dark']; };
        // Abfrage im Kartenraum: Erd-Zelle (oberhalb der Fels-Darstellung) oder Wasser/Lava
        const cell = (mx, my) => { const c = Math.floor(mx / sx / EGC), y = Math.floor(my / sy / EGC); return c < 0 || c >= W || y < 0 || y >= EGH ? -1 : y * W + c; };
        f.dirt = (mx, my) => { const o = cell(mx, my); if (o < 0 || g[o] !== 1) return false; const c = o % W, y = (o / W) | 0; return rep[c][4].some((r) => y >= r[0] && y < r[1]); };
        f.liq = (mx, my) => { const o = cell(mx, my); return o < 0 ? 0 : g[o] === 2 ? 1 : g[o] === 3 ? 2 : 0; };
        if (Array.isArray(d.src) && d.src.length) f.src = d.src.map((q) => ({ x: q.x * sx, y: q.y * sy, k: q.k, r: (q.k === 'lava' ? 16 : 26) * (q.pw || 100) / 100, n: SRC_AMT[q.amt] || 0 }));
        return f;
      }
      const f = (i) => sh.g[toE(i)] * TH / 696;
      f.cave = (i) => { const k = toE(i); return sh.cb[k] > sh.ct[k] + 1 ? [sh.ct[k] * TH / 696, sh.cb[k] * TH / 696, sh.af[k] ? 'air' : ''] : null; };
      if (Array.isArray(d.src) && d.src.length) f.src = d.src.map((q) => ({ x: q.x * sx, y: q.y * sy, k: q.k, r: (q.k === 'lava' ? 16 : 26) * (q.pw || 100) / 100, n: SRC_AMT[q.amt] || 0 }));
      if (Array.isArray(d.pools) && d.pools.length) f.pools = d.pools.map((q) => ({ x: q.x * sx, y: q.y * sy, r: q.r * sy, k: q.k }));
      return f; },
  };
}
// Karte nach id finden (feste oder eigene)
export function findMap(id) { if (MAP[id]) return MAP[id]; const d = loadMyMaps().find((m) => m.id === id); return d ? myMapObj(d) : null; }
