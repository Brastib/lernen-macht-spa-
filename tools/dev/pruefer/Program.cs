// Prüfer der Dev-Schule: lässt jedes Beispiel wirklich laufen. Liest Aufträge als JSON-Zeilen, schreibt Ergebnisse als JSON-Zeilen.
// Auftrag: { id, code, ein: [..], spur: true }  Ergebnis: { id, ok, aus, fehler: [[zeile, id, text]], absturz, zeile, spur }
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
CSharpCompilation Komp(SyntaxTree t) => CSharpCompilation.Create("P" + ++nr, [usings, t], refs, new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Debug, nullableContextOptions: NullableContextOptions.Annotations));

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
    Spur.Aus = sw; Console.SetOut(sw); Console.SetIn(new StringReader(string.Join("\n", ein) + (ein.Length > 0 ? "\n" : "")));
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
            Spur.Schritte.Clear();
            var r2 = Lauf(c2, ein);
            if (r2.ok && r2.aus == r.aus && Spur.Schritte.Count > 1) spur = Spur.Schritte.ToArray();
            else spurFehler = r2.fehler.Length > 0 ? $"{r2.fehler[0][1]} {r2.fehler[0][2]}" : r2.absturz ?? (r2.aus == r.aus ? null : "andere Ausgabe");
        }
        catch (Exception x) { spurFehler = x.Message; Console.SetOut(raus); }
    }
    raus.WriteLine(JsonSerializer.Serialize(new { id = j.GetProperty("id").GetString(), r.ok, r.aus, r.fehler, r.absturz, r.zeile, spur, spurFehler }, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping }));
    raus.Flush();
}

// Setzt vor jeden Befehl einen Merkpunkt mit der Zeile und allen Variablen, die dort schon einen Wert haben.
class Einbau(SemanticModel m) : CSharpSyntaxRewriter
{
    StatementSyntax Punkt(StatementSyntax s, bool danach = false)
    {
        var df = m.AnalyzeDataFlow(s);
        var gut = danach ? df.DefinitelyAssignedOnExit : df.DefinitelyAssignedOnEntry;
        int pos = danach ? s.Span.End : s.SpanStart;
        var wo = m.GetEnclosingSymbol(s.SpanStart);
        var da = m.LookupSymbols(pos).Where(x => x is ILocalSymbol or IParameterSymbol && SymbolEqualityComparer.Default.Equals(x.ContainingSymbol, wo) && x.Name != "args" && x.Name != "value" && x.Name != "").ToList();
        da = da.Where(x => SymbolEqualityComparer.Default.Equals(x.ContainingSymbol, wo) && (x is ILocalSymbol { IsConst: true } ? x.Locations[0].SourceSpan.End <= pos : gut.Contains(x, SymbolEqualityComparer.Default)) && !((x as ILocalSymbol)?.Type ?? (x as IParameterSymbol).Type).IsRefLikeType)
            .OrderBy(x => x.Locations[0].SourceSpan.Start).ToList();
        var teile = da.Select(x => $"(\"{x.Name}\", (object){x.Name})").ToList();
        if (wo is IMethodSymbol { IsStatic: false, ContainingType: { TypeKind: TypeKind.Class, IsRecord: false } ct } ms && ms.MethodKind != MethodKind.LocalFunction && !ct.IsImplicitlyDeclared && ct.Name != "Program") teile.Insert(0, "(\"this\", (object)this)");
        int z = danach ? 0 : s.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
        return ParseStatement($"global::Spur.Z({z}{string.Concat(teile.Select(t => ", " + t))});\n");
    }
    static bool Egal(StatementSyntax s) => s is LocalFunctionStatementSyntax or BlockSyntax or EmptyStatementSyntax;
    SyntaxList<StatementSyntax> Liste(SyntaxList<StatementSyntax> l) => List(l.SelectMany(s => Egal(s) ? new[] { (StatementSyntax)Visit(s) } : new[] { Punkt(s), (StatementSyntax)Visit(s) }));
    public override SyntaxNode VisitBlock(BlockSyntax n) => n.WithStatements(Liste(n.Statements));
    public override SyntaxNode VisitSwitchSection(SwitchSectionSyntax n) => n.WithStatements(Liste(n.Statements));
    public override SyntaxNode VisitCompilationUnit(CompilationUnitSyntax n)
    {
        var g = n.Members.OfType<GlobalStatementSyntax>().ToList();
        var letzte = g.LastOrDefault(x => !Egal(x.Statement));
        return n.WithMembers(List(n.Members.SelectMany(x =>
        {
            if (x is not GlobalStatementSyntax gs || Egal(gs.Statement)) return new[] { (MemberDeclarationSyntax)Visit(x) };
            var o = new List<MemberDeclarationSyntax> { GlobalStatement(Punkt(gs.Statement)), GlobalStatement((StatementSyntax)Visit(gs.Statement)) };
            if (gs == letzte) o.Add(GlobalStatement(Punkt(gs.Statement, true)));
            return o.ToArray();
        })));
    }
    StatementSyntax Klammer(StatementSyntax s) => s is BlockSyntax ? (StatementSyntax)Visit(s) : Block(Punkt(s), (StatementSyntax)Visit(s)).WithTrailingTrivia(LineFeed);
    public override SyntaxNode VisitIfStatement(IfStatementSyntax n) => n.WithStatement(Klammer(n.Statement)).WithElse(n.Else?.WithStatement(Klammer(n.Else.Statement).WithLeadingTrivia(Space)));
    public override SyntaxNode VisitForStatement(ForStatementSyntax n) => n.WithStatement(Klammer(n.Statement));
    public override SyntaxNode VisitWhileStatement(WhileStatementSyntax n) => n.WithStatement(Klammer(n.Statement));
    public override SyntaxNode VisitForEachStatement(ForEachStatementSyntax n) => n.WithStatement(Klammer(n.Statement));
    public override SyntaxNode VisitForEachVariableStatement(ForEachVariableStatementSyntax n) => n.WithStatement(Klammer(n.Statement));
    public override SyntaxNode VisitDoStatement(DoStatementSyntax n) => n.WithStatement(Klammer(n.Statement));
}

public static class Spur
{
    public static readonly List<object[]> Schritte = new();
    public static StringWriter Aus;
    // Schritt: [zeile, [[name, wert]…], Länge der Ausgabe bis hier]
    public static void Z(int zeile, params (string n, object w)[] v)
    {
        if (Schritte.Count >= 70) return;
        Schritte.Add([zeile, v.Select(x => new[] { x.n, Zeig(x.w, 0) }).ToArray(), Aus?.GetStringBuilder().Length ?? 0]);
    }
    static string Zeig(object o, int tief)
    {
        switch (o)
        {
            case null: return "null";
            case string s: return "\"" + s.Replace("\n", "\\n") + "\"";
            case char c: return "'" + c + "'";
            case bool b: return b ? "true" : "false";
            case double or float or decimal: return Convert.ToString(o, CultureInfo.InvariantCulture);
            case Delegate: return "Methode";
            case Task: return "Task (kommt später)";
            case Array { Rank: 2 } a: return $"Feld {a.GetLength(0)}×{a.GetLength(1)}";
        }
        var t = o.GetType();
        if (t.IsPrimitive || t.IsEnum || o is ValueType && t.Namespace == "System") return o.ToString();
        if (o is IEnumerable en and (Array or ICollection or IEnumerable) && (t.IsArray || t.Namespace == "System.Collections.Generic" && !t.IsNestedPrivate && t.GetProperty("Count") != null))
        {
            var l = en.Cast<object>().ToList();
            if (tief > 1) return "[…]";
            return "[" + string.Join(", ", l.Take(9).Select(x => Zeig(x, tief + 1))) + (l.Count > 9 ? ", …" : "") + "]";
        }
        if (t.Assembly.GetName().Name is not { } an || !an.StartsWith("P") || an.Length > 6) return t.Name.Split('`')[0];
        if (tief > 1) return t.Name;
        var f = t.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic).Take(6)
            .Select(x => { var n = x.Name; if (n[0] == '<') n = n[1..n.IndexOf('>')]; return n + ": " + Zeig(x.GetValue(o), tief + 1); });
        return t.Name.Split('`')[0] + " { " + string.Join(", ", f) + " }";
    }
}
