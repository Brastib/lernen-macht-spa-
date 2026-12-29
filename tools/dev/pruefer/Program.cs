// Prüfer der Dev-Schule: lässt jedes Beispiel wirklich laufen. Liest Aufträge als JSON-Zeilen, schreibt Ergebnisse als JSON-Zeilen.
// Auftrag: { id, code, ein: [..], spur: true, bild: true (mit Speicherbild) }  Ergebnis: { id, ok, aus, fehler: [[zeile, id, text]], absturz, zeile, spur }
using System.Collections;
using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Emit;
using static Microsoft.CodeAnalysis.CSharp.SyntaxFactory;

CultureInfo.DefaultThreadCurrentCulture = CultureInfo.DefaultThreadCurrentUICulture = CultureInfo.CurrentCulture = CultureInfo.CurrentUICulture = new CultureInfo("de-DE");
Directory.SetCurrentDirectory(Directory.CreateTempSubdirectory().FullName);
var raus = Console.Out; var rein = Console.In;
var refs = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")).Split(Path.PathSeparator).Where(p => !p.Contains("CodeAnalysis")).Select(p => (MetadataReference)MetadataReference.CreateFromFile(p)).ToList();
var po = new CSharpParseOptions(LanguageVersion.Latest);
var usings = CSharpSyntaxTree.ParseText("global using System; global using System.Collections.Generic; global using System.IO; global using System.Linq; global using System.Threading; global using System.Threading.Tasks;", po, "u.cs", Encoding.UTF8);
int nr = 0;
var roslyn = new[] { typeof(SyntaxNode).Assembly, typeof(CSharpSyntaxTree).Assembly }.Select(a => (MetadataReference)MetadataReference.CreateFromFile(a.Location)).ToList();
CSharpCompilation Komp(SyntaxTree t) => CSharpCompilation.Create("P" + ++nr, [usings, t], t.ToString().Contains("Microsoft.CodeAnalysis") ? [.. refs, .. roslyn] : refs, new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Debug, nullableContextOptions: NullableContextOptions.Annotations, allowUnsafe: true));

(bool ok, string aus, object[][] fehler, string absturz, int zeile) Lauf(CSharpCompilation c, string[] ein)
{
    var dll = new MemoryStream(); var pdb = new MemoryStream();
    var r = c.Emit(dll, pdb, options: new EmitOptions(debugInformationFormat: DebugInformationFormat.PortablePdb));
    if (!r.Success) return (false, "", r.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error).OrderBy(d => d.Location.SourceSpan.Start).Select(d => new object[] { d.Location.GetLineSpan().StartLinePosition.Line + 1, d.Id, d.GetMessage() }).ToArray(), null, 0);
    var sw = new StringWriter { NewLine = "\n" };
    string absturz = null; int zeile = 0;
    var th = new Thread(() =>
    {
        try
        {
            var ep = Assembly.Load(dll.ToArray(), pdb.ToArray()).EntryPoint;
            ep.Invoke(null, ep.GetParameters().Length == 1 ? [Array.Empty<string>()] : null);
        }
        catch (Exception e)
        {
            var x = e is TargetInvocationException ? e.InnerException : e;
            absturz = x.GetType().Name;
            zeile = new StackTrace(x, true).GetFrames().FirstOrDefault(f => f.GetFileName() == "Programm.cs")?.GetFileLineNumber() ?? 0;
        }
    });
    Spur.Laenge = () => sw.GetStringBuilder().Length; Console.SetOut(sw); Console.SetIn(new StringReader(string.Join("\n", ein) + (ein.Length > 0 ? "\n" : "")));
    th.IsBackground = true; th.Start();
    if (!th.Join(5000)) { Console.SetOut(raus); return (false, "", [], "ZEITLIMIT", 0); }
    Console.SetOut(raus);
    return (absturz == null, sw.ToString(), [], absturz, zeile);
}

while (rein.ReadLine() is { } l)
{
    var j = JsonDocument.Parse(l).RootElement;
    string code = j.GetProperty("code").GetString();
    var ein = j.TryGetProperty("ein", out var e) ? e.EnumerateArray().Select(x => x.GetString()).ToArray() : [];
    var baum = CSharpSyntaxTree.ParseText(code, po, "Programm.cs", Encoding.UTF8);
    var c = Komp(baum);
    var r = Lauf(c, ein);
    object spur = null; string spurFehler = null;
    if (r.ok && j.TryGetProperty("spur", out var s) && s.GetBoolean())
    {
        try
        {
            var neu = new Einbau(c.GetSemanticModel(baum)).Visit(baum.GetRoot());
            var t2 = CSharpSyntaxTree.ParseText(neu.ToFullString(), po, "Spur.cs", Encoding.UTF8);
            var c2 = Komp(t2).AddReferences(MetadataReference.CreateFromFile(typeof(Spur).Assembly.Location));
            Spur.Neu(); Spur.Bild = j.TryGetProperty("bild", out var sb) && sb.GetBoolean();
            var r2 = Lauf(c2, ein);
            if (r2.ok && r2.aus == r.aus && Spur.Schritte.Count > 1) spur = Spur.Schritte.ToArray();
            else spurFehler = r2.fehler.Length > 0 ? $"{r2.fehler[0][1]} {r2.fehler[0][2]}" : r2.absturz ?? (r2.aus == r.aus ? null : "andere Ausgabe");
        }
        catch (Exception x) { spurFehler = x.Message; Console.SetOut(raus); }
    }
    raus.WriteLine(JsonSerializer.Serialize(new { id = j.GetProperty("id").GetString(), r.ok, r.aus, r.fehler, r.absturz, r.zeile, spur, spurFehler }, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping }));
    raus.Flush();
}
