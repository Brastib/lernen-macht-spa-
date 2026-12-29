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
    public static Func<int> Laenge;
    public static int Grenze = 70;
    // Schritt: [zeile, [[name, wert]…], Länge der Ausgabe bis hier]
    public static void Z(int zeile, params (string n, object w)[] v)
    {
        if (Schritte.Count >= Grenze) return;
        Schritte.Add([zeile, v.Select(x => new[] { x.n, Zeig(x.w, 0) }).ToArray(), Laenge?.Invoke() ?? 0]);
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
        if (t.Assembly.GetName().Name is not { } an || !System.Text.RegularExpressions.Regex.IsMatch(an, @"^P(rogramm)?\d+$")) return t.Name.Split('`')[0];
        if (tief > 1) return t.Name;
        var f = t.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic).Take(6)
            .Select(x => { var n = x.Name; if (n[0] == '<') n = n[1..n.IndexOf('>')]; return n + ": " + Zeig(x.GetValue(o), tief + 1); });
        return t.Name.Split('`')[0] + " { " + string.Join(", ", f) + " }";
    }
}
