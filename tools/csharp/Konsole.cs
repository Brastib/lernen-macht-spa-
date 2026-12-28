// Ersatz für System.Console: im Browser gibt es kein echtes Terminal.
// Eigene Programme schreiben ganz normal Console.WriteLine(...), siehe "global using" in Umgebung.cs.
using System.Globalization;
using System.Runtime.InteropServices.JavaScript;
using System.Text;

namespace LernApp;

public static partial class Konsole
{
    [JSImport("schreiben", "app")] internal static partial void JsSchreiben(string text, int farbe);
    [JSImport("lesen", "app")] internal static partial string JsLesen();
    [JSImport("leeren", "app")] internal static partial void JsLeeren();

    public const int Grenze = 100_000;   // so viele Zeichen Ausgabe pro Lauf
    static readonly StringBuilder puffer = new();
    static long zuletzt; static int gesamt, spalte;
    static ConsoleColor farbe = ConsoleColor.Gray;
    static readonly Queue<char> tasten = new();
    static string rest;
    internal static readonly TextWriter Schreiber = new Aus();

    internal static void Neu() { puffer.Clear(); tasten.Clear(); rest = null; gesamt = 0; spalte = 0; zuletzt = 0; farbe = ConsoleColor.Gray; Out = Schreiber; }

    internal static void Raus()
    {
        if (puffer.Length > 0) { JsSchreiben(puffer.ToString(), (int)farbe); puffer.Clear(); }
        zuletzt = Environment.TickCount64;
    }
    static void Text(string s)
    {
        if (string.IsNullOrEmpty(s)) return;
        gesamt += s.Length;
        if (gesamt > Grenze) { Raus(); throw new ZuVielAusgabe(); }
        puffer.Append(s);
        int nl = s.LastIndexOf('\n'); spalte = nl < 0 ? spalte + s.Length : s.Length - nl - 1;
        if (puffer.Length > 4000 || Environment.TickCount64 - zuletzt > 40) Raus();
    }

    sealed class Aus : TextWriter
    {
        public override Encoding Encoding => Encoding.UTF8;
        public Aus() { CoreNewLine = ['\n']; }
        public override void Write(char c) => Text(c.ToString());
        public override void Write(string s) => Text(s);
        public override void Write(char[] b, int i, int n) => Text(new string(b, i, n));
        public override void WriteLine(string s) => Text(s + "\n");
        public override void Flush() => Raus();
    }
    sealed class Ein : TextReader
    {
        public override string ReadLine() => Konsole.ReadLine();
        public override int Read() => Konsole.Read();
    }

    public static TextWriter Out { get; private set; } = Schreiber;
    public static TextWriter Error => Schreiber;
    public static TextReader In { get; } = new Ein();
    public static void SetOut(TextWriter w) => Out = w ?? throw new ArgumentNullException(nameof(w));

    public static void Write(string s) => Out.Write(s);
    public static void Write(object o) => Out.Write(o);
    public static void Write(char c) => Out.Write(c);
    public static void Write(char[] c) => Out.Write(c);
    public static void Write(bool b) => Out.Write(b);
    public static void Write(int n) => Out.Write(n);
    public static void Write(uint n) => Out.Write(n);
    public static void Write(long n) => Out.Write(n);
    public static void Write(ulong n) => Out.Write(n);
    public static void Write(float n) => Out.Write(n);
    public static void Write(double n) => Out.Write(n);
    public static void Write(decimal n) => Out.Write(n);
    public static void Write(string f, params object[] a) => Out.Write(f, a);

    public static void WriteLine() => Out.WriteLine();
    public static void WriteLine(string s) => Out.WriteLine(s);
    public static void WriteLine(object o) => Out.WriteLine(o);
    public static void WriteLine(char c) => Out.WriteLine(c);
    public static void WriteLine(char[] c) => Out.WriteLine(c);
    public static void WriteLine(bool b) => Out.WriteLine(b);
    public static void WriteLine(int n) => Out.WriteLine(n);
    public static void WriteLine(uint n) => Out.WriteLine(n);
    public static void WriteLine(long n) => Out.WriteLine(n);
    public static void WriteLine(ulong n) => Out.WriteLine(n);
    public static void WriteLine(float n) => Out.WriteLine(n);
    public static void WriteLine(double n) => Out.WriteLine(n);
    public static void WriteLine(decimal n) => Out.WriteLine(n);
    public static void WriteLine(string f, params object[] a) => Out.WriteLine(f, a);

    public static string ReadLine()
    {
        if (rest != null) { var r = rest; rest = null; return r.TrimEnd('\n'); }
        Raus(); spalte = 0;
        return JsLesen();
    }
    public static int Read()
    {
        if (string.IsNullOrEmpty(rest)) rest = ReadLine() + "\n";
        int c = rest[0]; rest = rest.Length > 1 ? rest[1..] : null;
        return c;
    }
    // Eine einzelne Taste gibt es hier nicht: gelesen wird eine Eingabe, das erste Zeichen zählt.
    public static ConsoleKeyInfo ReadKey(bool verdeckt = false)
    {
        Raus();
        string s = JsLesen() ?? "";
        char c = s.Length > 0 ? s[0] : '\r';
        ConsoleKey k = c is >= 'a' and <= 'z' ? (ConsoleKey)char.ToUpperInvariant(c)
            : c is >= 'A' and <= 'Z' or >= '0' and <= '9' ? (ConsoleKey)c
            : c == ' ' ? ConsoleKey.Spacebar : c == '\r' ? ConsoleKey.Enter : ConsoleKey.None;
        return new ConsoleKeyInfo(c, k, c is >= 'A' and <= 'Z', false, false);
    }
    public static bool KeyAvailable => false;

    public static ConsoleColor ForegroundColor { get => farbe; set { if (value != farbe) { Raus(); farbe = value; } } }
    public static ConsoleColor BackgroundColor { get; set; } = ConsoleColor.Black;   // wird nicht angezeigt
    public static void ResetColor() => ForegroundColor = ConsoleColor.Gray;
    public static void Clear() { puffer.Clear(); spalte = 0; JsLeeren(); }
    public static string Title { get; set; } = "";
    public static bool CursorVisible { get; set; } = true;
    public static int CursorLeft => spalte;
    public static int WindowWidth => 80;
    public static int WindowHeight => 25;
    public static int BufferWidth => 80;
    public static Encoding OutputEncoding { get; set; } = Encoding.UTF8;
    public static Encoding InputEncoding { get; set; } = Encoding.UTF8;
    public static void Beep() { }
    public static void SetCursorPosition(int links, int oben) => throw new NotSupportedException("Console.SetCursorPosition geht in der App nicht. Nimm Console.Clear() und schreib alles neu.");
}

public sealed class ZuVielAusgabe : Exception
{
    public ZuVielAusgabe() : base("Zu viel Ausgabe, das Programm wurde gestoppt (Endlosschleife?).") { }
}

// Ersatz für System.Environment: Exit beendet hier das Programm statt der ganzen C#-Umgebung.
public static partial class Umwelt
{
    [JSImport("beenden", "app")] internal static partial void JsBeenden();
    // Die Seite schaltet den Worker ab; bis dahin darf keine Zeile mehr laufen.
    [System.Diagnostics.CodeAnalysis.DoesNotReturn]
    public static void Exit(int code) { Konsole.Raus(); JsBeenden(); while (true) { } }
    public static int ExitCode { get; set; }
    public static string NewLine => "\n";
    public static int TickCount => Environment.TickCount;
    public static long TickCount64 => Environment.TickCount64;
    public static int ProcessorCount => Environment.ProcessorCount;
    public static Version Version => Environment.Version;
    public static OperatingSystem OSVersion => Environment.OSVersion;
    public static string MachineName => "Lern-App";
    public static string UserName => "Lern-App";
    public static string CurrentDirectory { get => Environment.CurrentDirectory; set => Environment.CurrentDirectory = value; }
    public static string StackTrace => Environment.StackTrace;
    public static string[] GetCommandLineArgs() => ["Programm"];
    public static string GetEnvironmentVariable(string name) => Environment.GetEnvironmentVariable(name);
}
