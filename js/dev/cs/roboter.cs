
// ===== Ab hier: der Roboter für die Roboter-Mine (js/dev/roboter.js). Jeder Schritt geht als Text an die Seite. =====
#pragma warning disable
public static class robo
{
    static readonly Action<string, int> schreib = typeof(LernApp.Konsole).GetMethod("JsSchreiben", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static).CreateDelegate<Action<string, int>>();
    static readonly string[] k; static readonly char[][] f; static int x, y, r, akku, blicke; static readonly List<string> tasche = new();
    static readonly int[] DX = { 1, 0, -1, 0 }, DY = { 0, 1, 0, -1 };   // 0 = rechts, 1 = unten, 2 = links, 3 = oben
    static robo()
    {
        akku = Mine.Akku; f = Mine.Karte.Split('/').Select(z => z.ToCharArray()).ToArray();
        for (int j = 0; j < f.Length; j++) for (int i = 0; i < f[j].Length; i++) { int p = ">v<^".IndexOf(f[j][i]); if (p >= 0) { x = i; y = j; r = p; f[j][i] = '.'; } }
    }
    static void Melde(string art, int zeile, string mehr = "") { Console.Out.Flush(); schreib($"{art} {zeile} {x} {y} {r} {akku} {mehr}", 99); }
    static void Kraft(int zeile) { if (akku <= 0) { Melde("leer", zeile); throw new RoboterStopp("Der Akku ist leer."); } akku--; }
    static char Vorne => f[y + DY[r]][x + DX[r]];
    static string Name(char c) => c switch { '#' => "Wand", 's' => "Stein", 'e' => "Erz", 'g' => "Gold", 'd' => "Diamant", 'L' => "Lava", 'Z' => "Ziel", 'V' => "Lager", _ => "Frei" };
    static void Eins(int n, int zeile) { if (n == 1) return; Melde("halt", zeile); throw new RoboterStopp("robo.Vor() geht immer genau ein Feld. Für mehrere Felder nimm eine Schleife."); }

    /// Ein Feld nach vorn
    public static void Vor(int felder = 1, [System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0)
    {
        Eins(felder, zeile); Kraft(zeile); char c = Vorne;
        if (c == 'L') { x += DX[r]; y += DY[r]; Melde("lava", zeile); throw new RoboterStopp("Der Roboter ist in die Lava gefahren."); }
        if (c is '#' or 's' or 'e' or 'g' or 'd') { Melde("bumm", zeile); throw new RoboterStopp($"Der Roboter ist gegen {(c == '#' ? "die Wand" : c == 's' ? "einen Stein" : "ein Stück " + Name(c))} gefahren."); }
        x += DX[r]; y += DY[r]; Melde("vor", zeile);
    }
    public static void Links([System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0) { Kraft(zeile); r = (r + 3) % 4; Melde("dreh", zeile); }
    public static void Rechts([System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0) { Kraft(zeile); r = (r + 1) % 4; Melde("dreh", zeile); }
    /// Baut ab, was direkt vor ihm ist. Gibt zurück, was es war.
    public static string Abbauen([System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0)
    {
        Kraft(zeile); char c = Vorne; string n = Name(c); if (c == '#') { Melde("bumm", zeile); throw new RoboterStopp("Die Wand ist zu hart zum Abbauen."); }
        if (c is 's' or 'e' or 'g' or 'd') { f[y + DY[r]][x + DX[r]] = '.'; if (c != 's') tasche.Add(n); Melde("ab", zeile, n); return n; }
        Melde("luft", zeile); return "Frei";
    }
    /// Was ist direkt vor ihm? "Frei", "Stein", "Erz", "Gold", "Diamant", "Wand", "Lava", "Ziel" oder "Lager"
    public static string Schau() { if (++blicke > 50000) throw new RoboterStopp("Der Roboter schaut nur und bewegt sich nicht. Steckt er in einer Endlosschleife?"); return Name(Vorne); }
    public static bool IstFrei() => Schau() is "Frei" or "Ziel" or "Lager";
    public static bool AmZiel() { if (++blicke > 50000) throw new RoboterStopp("Der Roboter prüft nur und bewegt sich nicht. Steckt er in einer Endlosschleife?"); return f[y][x] == 'Z'; }
    public static bool AmLager() { if (++blicke > 50000) throw new RoboterStopp("Der Roboter prüft nur und bewegt sich nicht. Steckt er in einer Endlosschleife?"); return f[y][x] == 'V'; }
    public static List<string> Tasche => tasche; public static int Akku => akku;
    public static void Sage(object was, [System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0) => Melde("sag", zeile, (was?.ToString() ?? "null").Replace("\n", " "));
    /// Am Lager: verkauft alles. Erz bringt 1, Gold 3, Diamant 8.
    public static int Verkaufen([System.Runtime.CompilerServices.CallerLineNumber] int zeile = 0) { if (f[y][x] != 'V') Melde("halt", zeile); if (f[y][x] != 'V') throw new RoboterStopp("Verkaufen geht nur auf dem Lager."); int g = tasche.Sum(t => t == "Diamant" ? 8 : t == "Gold" ? 3 : 1); tasche.Clear(); Melde("geld", zeile, g.ToString()); return g; }
}
public class RoboterStopp : Exception { public RoboterStopp(string s) : base(s) { } }
