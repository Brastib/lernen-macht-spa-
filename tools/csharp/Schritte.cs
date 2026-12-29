// Schritt-Ansicht: baut Merkpunkte in ein Programm ein. Gemeinsam für tools/dev/pruefer (beim Bauen) und die App (Labor.cs).
using System.Collections;
using System.Globalization;
using System.Reflection;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using static Microsoft.CodeAnalysis.CSharp.SyntaxFactory;

// Setzt vor jeden Befehl einen Merkpunkt mit der Zeile und allen Variablen, die dort schon einen Wert haben.
public class Einbau(SemanticModel m) : CSharpSyntaxRewriter
{
    StatementSyntax Punkt(StatementSyntax s, bool danach = false)
    {
        var df = m.AnalyzeDataFlow(s);
        var gut = danach ? df.DefinitelyAssignedOnExit : df.DefinitelyAssignedOnEntry;
        int pos = danach ? s.Span.End : s.SpanStart;
        var wo = m.GetEnclosingSymbol(s.SpanStart);
        var da = m.LookupSymbols(pos).Where(x => x is ILocalSymbol or IParameterSymbol && SymbolEqualityComparer.Default.Equals(x.ContainingSymbol, wo) && x.Name != "args" && x.Name != "value" && x.Name != "").ToList();
        da = da.Where(x => SymbolEqualityComparer.Default.Equals(x.ContainingSymbol, wo) && (x is ILocalSymbol { IsConst: true } ? x.Locations[0].SourceSpan.End <= pos : gut.Contains(x, SymbolEqualityComparer.Default)) && !((x as ILocalSymbol)?.Type ?? (x as IParameterSymbol).Type).IsRefLikeType && ((x as ILocalSymbol)?.Type ?? (x as IParameterSymbol).Type) is not IPointerTypeSymbol)
            .OrderBy(x => x.Locations[0].SourceSpan.Start).ToList();
        var teile = da.Select(x => $"(\"{(x is IParameterSymbol { RefKind: RefKind.Ref or RefKind.Out } ? "ref " : "")}{x.Name}\", (object){x.Name})").ToList();
        string name = wo is IMethodSymbol me ? me.Name.StartsWith('<') || me.Name == "Main" ? "Programm" : me.MethodKind switch { MethodKind.Constructor => "new " + me.ContainingType.Name, MethodKind.AnonymousFunction => "Lambda", MethodKind.PropertyGet or MethodKind.PropertySet => me.AssociatedSymbol?.Name ?? me.Name, _ => me.Name } : "Programm";
        if (wo is IMethodSymbol { IsStatic: false, ContainingType: { TypeKind: TypeKind.Class, IsRecord: false } ct } ms && ms.MethodKind != MethodKind.LocalFunction && !ct.IsImplicitlyDeclared && ct.Name != "Program") teile.Insert(0, "(\"this\", (object)this)");
        int z = danach ? 0 : s.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
        return ParseStatement($"global::Spur.Z({z}, \"{name}\"{string.Concat(teile.Select(t => ", " + t))});\n");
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
    public static Func<int> Laenge;
    public static int Grenze = 70;
    public static bool Bild;   // auch das Speicherbild mitschreiben (Stack, Heap, Verweise)
    // Schritt: [zeile, [[name, wert]…], Länge der Ausgabe bis hier, Speicherbild?]
    public static void Z(int zeile, string methode, params (string n, object w)[] v)
    {
        if (Schritte.Count >= Grenze) return;
        var s = new List<object> { zeile, v.Select(x => new[] { x.n.Replace("ref ", ""), Zeig(x.w, 0) }).ToArray(), Laenge?.Invoke() ?? 0 };
        if (Bild) s.Add(Speicher(new System.Diagnostics.StackTrace(false).FrameCount, methode, v));
        Schritte.Add(s.ToArray());
    }

    // ---------- Speicherbild: [Stapel, Heap] ----------
    //   Stapel: [[Methode, [[Name, Wert]…]]…], die laufende zuletzt · Heap: [[Nummer, Typ, [[Feld, Wert]…], mehr?]…] · Wert: Text oder Zahl = Nummer eines Objekts
    static readonly List<(int tief, string name, (string n, object w)[] v)> stapel = new();
    static readonly Dictionary<object, int> nummern = new(ReferenceEqualityComparer.Instance);
    public static void Neu() { Schritte.Clear(); stapel.Clear(); nummern.Clear(); }
    static object[] Speicher(int tief, string methode, (string n, object w)[] v)
    {
        while (stapel.Count > 0 && (stapel[^1].tief > tief || stapel[^1].tief == tief && stapel[^1].name != methode)) stapel.RemoveAt(stapel.Count - 1);
        if (stapel.Count > 0 && stapel[^1].tief == tief) stapel[^1] = (tief, methode, v); else stapel.Add((tief, methode, v));
        var offen = new Queue<object>(); var da = new HashSet<object>(ReferenceEqualityComparer.Instance);
        object W(object o)
        {
            if (!Objekt(o)) return Zeig(o, 0);
            if (!nummern.TryGetValue(o, out int n)) nummern[o] = n = nummern.Count + 1;
            if (da.Add(o)) offen.Enqueue(o);
            return n;
        }
        var st = stapel.Select(r => new object[] { r.name, r.v.Select(x => new[] { x.n, W(x.w) }).ToArray() }).ToArray();
        var heap = new List<object[]>();
        while (offen.Count > 0 && heap.Count < 16)
        {
            var o = offen.Dequeue(); var t = o.GetType(); List<object[]> f; int mehr = 0;
            if (o is IDictionary d) { f = new(); foreach (DictionaryEntry e in d) { if (f.Count < 6) f.Add([Zeig(e.Key, 1), W(e.Value)]); else mehr++; } }
            else if (o is IEnumerable en && !Eigen(t)) { f = new(); int i = 0; foreach (var x in en) { if (i < 6) f.Add([i.ToString(), W(x)]); else mehr++; i++; } }
            else f = Felder(t).Take(8).Select(x => new object[] { Kurz(x.Name), W(x.GetValue(o)) }).ToList();
            heap.Add(mehr > 0 ? [nummern[o], Typ(t), f, mehr] : [nummern[o], Typ(t), f]);
        }
        return [st, heap.OrderBy(x => (int)x[0]).ToArray()];
    }
    static bool Eigen(Type t) => t.Assembly.GetName().Name is { } an && System.Text.RegularExpressions.Regex.IsMatch(an, @"^P(rogramm)?\d+$");
    // Eigene Klassen, Arrays und Sammlungen liegen als Kasten auf dem Heap. Texte sind auch Objekte, stehen aber zur Übersicht direkt da, weil man sie nicht ändern kann.
    static bool Objekt(object o)
    {
        if (o is null or string or Delegate or ValueType or Task) return false; var t = o.GetType();
        return o is Array { Rank: 1 } || (Eigen(t) ? !t.Name.StartsWith('<') : o is IEnumerable && t.Namespace == "System.Collections.Generic" && !t.IsNested && t.GetProperty("Count") != null);
    }
    static IEnumerable<FieldInfo> Felder(Type t)
    {
        var l = new List<FieldInfo>(); for (var x = t; x != null && x != typeof(object); x = x.BaseType) l.InsertRange(0, x.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly)); return l;
    }
    static string Kurz(string n) => n[0] == '<' ? n[1..n.IndexOf('>')] : n;
    static readonly Dictionary<Type, string> namen = new() { [typeof(int)] = "int", [typeof(string)] = "string", [typeof(double)] = "double", [typeof(bool)] = "bool", [typeof(char)] = "char", [typeof(long)] = "long", [typeof(float)] = "float", [typeof(decimal)] = "decimal", [typeof(byte)] = "byte", [typeof(object)] = "object" };
    static string Typ(Type t) => namen.TryGetValue(t, out var n) ? n : t.IsArray ? Typ(t.GetElementType()) + "[]" : t.IsGenericType ? t.Name.Split('`')[0] + "<" + string.Join(", ", t.GetGenericArguments().Select(Typ)) + ">" : t.Name;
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
        if (t.Assembly.GetName().Name is not { } an || !System.Text.RegularExpressions.Regex.IsMatch(an, @"^P(rogramm)?\d+$")) return t.Name.Split('`')[0];
        if (tief > 1) return t.Name;
        var f = t.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic).Take(6)
            .Select(x => { var n = x.Name; if (n[0] == '<') n = n[1..n.IndexOf('>')]; return n + ": " + Zeig(x.GetValue(o), tief + 1); });
        return t.Name.Split('`')[0] + " { " + string.Join(", ", f) + " }";
    }
}
