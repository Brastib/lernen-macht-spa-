// Labor der Dev-Schule: Schritt-Ansicht für eigenen Code, Compiler-Labor (Wörter, Baum, Zwischencode) und Code-Reviewer mit festen Regeln.
using System.Reflection;
using System.Reflection.Emit;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Reflection.PortableExecutable;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace LernApp;

public static partial class Umgebung
{
    static (SyntaxTree baum, CSharpCompilation c) Bauen(string code, OptimizationLevel wie = OptimizationLevel.Debug)
    {
        Vorbereiten();
        var baum = CSharpSyntaxTree.ParseText(code, PARSE, DATEI, Encoding.UTF8);
        return (baum, CSharpCompilation.Create("Programm" + ++nr, [usings, baum], Verweise(code),
            new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: wie, nullableContextOptions: NullableContextOptions.Annotations, concurrentBuild: false, allowUnsafe: true)));
    }

    /// Eigenes Programm mit Merkpunkten laufen lassen: { art, schritte, aus } oder { art: "geht nicht", text }
    [JSExport]
    public static async Task<string> Schritte(string code) => await Task.Run(async () =>
    {
        try
        {
            var (baum, c) = Bauen(code);
            var f = c.GetDiagnostics().FirstOrDefault(d => d.Severity == DiagnosticSeverity.Error);
            if (f != null) return JsonSerializer.Serialize(new { art = "geht nicht", text = f.GetMessage(DE), zeile = f.Location.GetLineSpan().StartLinePosition.Line + 1 });
            var neu = new Einbau(c.GetSemanticModel(baum)).Visit(baum.GetRoot());
            var c2 = c.ReplaceSyntaxTree(baum, CSharpSyntaxTree.ParseText(neu.ToFullString(), PARSE, "Spur.cs", Encoding.UTF8));
            using var dll = new MemoryStream();
            if (!c2.Emit(dll).Success) return JsonSerializer.Serialize(new { art = "geht nicht", text = "Für dieses Programm gibt es keine Schritt-Ansicht." });
            var sw = new StringWriter { NewLine = "\n" }; string absturz = null;
            Spur.Neu(); Spur.Bild = true; Spur.Grenze = 400; Spur.Laenge = () => sw.GetStringBuilder().Length;
            Konsole.Neu(); Konsole.SetOut(sw);
            try
            {
                var ep = Echt(Assembly.Load(dll.ToArray()).EntryPoint);
                if (ep.Invoke(null, ep.GetParameters().Length == 1 ? [Array.Empty<string>()] : null) is Task t) await t;
            }
            catch (Exception e) { absturz = (e is TargetInvocationException ? e.InnerException : e).GetType().Name; }
            return JsonSerializer.Serialize(new { art = "ok", schritte = Spur.Schritte, aus = sw.ToString(), absturz, voll = Spur.Schritte.Count >= Spur.Grenze });
        }
        catch (Exception e) { return JsonSerializer.Serialize(new { art = "geht nicht", text = e.Message }); }
    });

    /// Compiler-Labor: { woerter: [[art, text]], baum: [tiefe, art, text], il: [[methode, [[stelle, befehl, wert]]]], fehler }
    [JSExport]
    public static string Zerlegen(string code)
    {
        var (baum, c) = Bauen(code, OptimizationLevel.Release);
        var woerter = baum.GetRoot().DescendantTokens().Where(t => t.Text != "").Take(400).Select(t => new[] { WortArt(t), t.Text }).ToArray();
        var knoten = new List<object[]>();
        void Rein(SyntaxNode n, int tief)
        {
            if (knoten.Count >= 300) return;
            string name = n.Kind().ToString(), txt = n.ToString().Replace("\n", " ");
            knoten.Add([tief, name, txt.Length > 60 ? txt[..57] + "…" : txt]);
            foreach (var k in n.ChildNodes()) Rein(k, tief + 1);
        }
        Rein(baum.GetRoot(), 0);
        using var dll = new MemoryStream(); var r = c.Emit(dll);
        var f = r.Diagnostics.FirstOrDefault(d => d.Severity == DiagnosticSeverity.Error);
        return JsonSerializer.Serialize(new { woerter, baum = knoten, il = f == null ? Il(dll.ToArray()) : null, fehler = f == null ? null : $"Zeile {f.Location.GetLineSpan().StartLinePosition.Line + 1}: {f.GetMessage(DE)}" });
    }
    static string WortArt(SyntaxToken t) => t.IsKeyword() ? "Schlüsselwort" : t.Kind() switch
    {
        SyntaxKind.IdentifierToken => "Name", SyntaxKind.NumericLiteralToken => "Zahl",
        SyntaxKind.StringLiteralToken or SyntaxKind.InterpolatedStringTextToken or SyntaxKind.CharacterLiteralToken or SyntaxKind.InterpolatedStringStartToken or SyntaxKind.InterpolatedStringEndToken => "Text",
        _ => char.IsPunctuation(t.Text[0]) && "(){}[];,.:".Contains(t.Text) ? "Satzzeichen" : "Operator",
    };

    static readonly Dictionary<short, OpCode> OPS = typeof(OpCodes).GetFields(BindingFlags.Public | BindingFlags.Static).Select(f => (OpCode)f.GetValue(null)).ToDictionary(o => o.Value);
    static object[] Il(byte[] dll)
    {
        using var pe = new PEReader(new MemoryStream(dll)); var m = pe.GetMetadataReader(); var aus = new List<object>();
        string Typ(EntityHandle h) => h.Kind switch { HandleKind.TypeReference => m.GetString(m.GetTypeReference((TypeReferenceHandle)h).Name), HandleKind.TypeDefinition => m.GetString(m.GetTypeDefinition((TypeDefinitionHandle)h).Name), _ => "" };
        string Name(int tok)
        {
            var h = MetadataTokens.EntityHandle(tok);
            switch (h.Kind)
            {
                case HandleKind.MethodDefinition: var d = m.GetMethodDefinition((MethodDefinitionHandle)h); return Typ(d.GetDeclaringType()) + "." + m.GetString(d.Name);
                case HandleKind.MemberReference: var e = m.GetMemberReference((MemberReferenceHandle)h); var t = Typ(e.Parent); return (t == "" ? "" : t + ".") + m.GetString(e.Name);
                case HandleKind.MethodSpecification: return Name(MetadataTokens.GetToken(m.GetMethodSpecification((MethodSpecificationHandle)h).Method));
                case HandleKind.FieldDefinition: var f = m.GetFieldDefinition((FieldDefinitionHandle)h); return m.GetString(f.Name);
                case HandleKind.TypeReference or HandleKind.TypeDefinition: return Typ(h);
                default: return "";
            }
        }
        foreach (var mh in m.MethodDefinitions)
        {
            var d = m.GetMethodDefinition(mh); if (d.RelativeVirtualAddress == 0 || aus.Count >= 30) continue;
            var b = pe.GetMethodBody(d.RelativeVirtualAddress).GetILBytes(); var z = new List<string[]>();
            for (int i = 0; i < b.Length;)
            {
                int start = i; short v = b[i++]; if (v == 0xFE) v = (short)(0xFE00 | b[i++]);
                if (!OPS.TryGetValue(v, out var op)) break;
                string wert = "";
                switch (op.OperandType)
                {
                    case OperandType.InlineNone: break;
                    case OperandType.ShortInlineBrTarget: wert = "→ " + (i + 1 + (sbyte)b[i]).ToString("X3"); i++; break;
                    case OperandType.InlineBrTarget: wert = "→ " + (i + 4 + BitConverter.ToInt32(b, i)).ToString("X3"); i += 4; break;
                    case OperandType.ShortInlineI: wert = ((sbyte)b[i]).ToString(); i++; break;
                    case OperandType.ShortInlineVar: wert = b[i].ToString(); i++; break;
                    case OperandType.InlineVar: wert = BitConverter.ToInt16(b, i).ToString(); i += 2; break;
                    case OperandType.InlineI: wert = BitConverter.ToInt32(b, i).ToString(); i += 4; break;
                    case OperandType.ShortInlineR: wert = BitConverter.ToSingle(b, i).ToString(DE); i += 4; break;
                    case OperandType.InlineR: wert = BitConverter.ToDouble(b, i).ToString(DE); i += 8; break;
                    case OperandType.InlineI8: wert = BitConverter.ToInt64(b, i).ToString(); i += 8; break;
                    case OperandType.InlineString: wert = "\"" + m.GetUserString(MetadataTokens.UserStringHandle(BitConverter.ToInt32(b, i) & 0xFFFFFF)) + "\""; i += 4; break;
                    case OperandType.InlineSwitch: int n = BitConverter.ToInt32(b, i); wert = n + " Ziele"; i += 4 + 4 * n; break;
                    default: wert = Name(BitConverter.ToInt32(b, i)); i += 4; break;
                }
                z.Add([start.ToString("X3"), op.Name, wert]);
            }
            var name = m.GetString(d.Name); if (name == ".ctor" && z.Count <= 4) continue;
            aus.Add(new object[] { Typ(d.GetDeclaringType()) + "." + name, z });
        }
        return aus.ToArray();
    }

    /// Code-Reviewer: feste Regeln auf dem Syntaxbaum. Ergebnis: [[zeile, bereich, hinweis, gewicht]], gewicht 1 Kleinigkeit bis 3 wichtig
    [JSExport]
    public static string Durchsehen(string code)
    {
        var (baum, c) = Bauen(code); var w = baum.GetRoot(); var aus = new List<object[]>(); var mod = c.GetSemanticModel(baum);
        int Z(SyntaxNode n) => n.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
        int Zeilen(SyntaxNode n) { var s = n.GetLocation().GetLineSpan(); return s.EndLinePosition.Line - s.StartLinePosition.Line + 1; }
        void Sag(SyntaxNode n, string wo, string t, int g) => aus.Add([Z(n), wo, t, g]);
        foreach (var d in c.GetDiagnostics().Where(d => d.Location.SourceTree == baum))
            if (d.Id is "CS0168" or "CS0219" or "CS0169" or "CS0414") aus.Add([d.Location.GetLineSpan().StartLinePosition.Line + 1, "Aufräumen", "Wird nie benutzt: " + d.Location.SourceTree.GetText().ToString(d.Location.SourceSpan), 1]);
        foreach (var n in w.DescendantNodes())
            switch (n)
            {
                case CatchClauseSyntax { Block.Statements.Count: 0 }: Sag(n, "Fehler", "Leeres catch: Der Fehler verschwindet spurlos. Melde ihn wenigstens.", 3); break;
                case MethodDeclarationSyntax m:
                    Methode(m, m.Identifier.Text, m.ParameterList.Parameters.Count, true);
                    if (m.Modifiers.Any(SyntaxKind.AsyncKeyword) && m.ReturnType.ToString() == "void") Sag(m, "Fehler", $"async void bei {m.Identifier.Text}: Niemand kann darauf warten oder Fehler fangen. Nimm Task.", 3);
                    break;
                case LocalFunctionStatementSyntax m: Methode(m, m.Identifier.Text, m.ParameterList.Parameters.Count, true); break;
                case TypeDeclarationSyntax t:
                    if (char.IsLower(t.Identifier.Text.FirstOrDefault())) Sag(t, "Namen", $"Typen fangen groß an: {t.Identifier.Text}", 1);
                    if (t is ClassDeclarationSyntax)
                    {
                        foreach (var f in t.Members.OfType<FieldDeclarationSyntax>().Where(f => f.Modifiers.Any(SyntaxKind.PublicKeyword) && !f.Modifiers.Any(SyntaxKind.ConstKeyword) && !f.Modifiers.Any(SyntaxKind.ReadOnlyKeyword) && t.BaseList?.ToString().Contains("MonoBehaviour") != true))
                            Sag(f, "Aufbau", $"Öffentliches Feld {f.Declaration.Variables[0].Identifier.Text}: Mit einer Eigenschaft bestimmst du, wer es ändern darf.", 2);
                        if (t.Members.OfType<MethodDeclarationSyntax>().Count() > 12) Sag(t, "Aufbau", $"{t.Identifier.Text} hat sehr viele Methoden. Macht die Klasse mehr als eine Sache?", 2);
                    }
                    break;
                case IfStatementSyntax i when Bool(i.Statement) is { } a && Bool(i.Else?.Statement) is { } b && a != b: Sag(n, "Einfacher", $"Kürzer: return {(a == "false" ? "!(" + i.Condition + ")" : i.Condition)};", 1); break;
                case BinaryExpressionSyntax { RawKind: (int)SyntaxKind.EqualsExpression or (int)SyntaxKind.NotEqualsExpression } v:
                    if (v.Right.IsKind(SyntaxKind.TrueLiteralExpression) || v.Right.IsKind(SyntaxKind.FalseLiteralExpression)) Sag(n, "Einfacher", $"„{v}“ geht ohne den Vergleich.", 1);
                    else if (mod.GetTypeInfo(v.Left).Type?.SpecialType is SpecialType.System_Double or SpecialType.System_Single && v.Right.ToString() is not ("0" or "0f")) Sag(n, "Fehler", $"Kommazahlen nicht mit {v.OperatorToken} vergleichen: Nimm Math.Abs(a - b) < 0.0001.", 2);
                    break;
                case AssignmentExpressionSyntax { RawKind: (int)SyntaxKind.AddAssignmentExpression } z when mod.GetTypeInfo(z.Left).Type?.SpecialType == SpecialType.System_String && Schleife(z): Sag(n, "Tempo", $"Text mit += in einer Schleife kopiert jedes Mal alles. Nimm einen StringBuilder für {z.Left}.", 2); break;
                case VariableDeclaratorSyntax { Parent.Parent: LocalDeclarationStatementSyntax } v when v.Identifier.Text.Length == 1 && !"xyzijnabrst".Contains(v.Identifier.Text): Sag(n, "Namen", $"Was ist {v.Identifier.Text}? Ein Name wie „punkte“ erklärt sich selbst.", 1); break;
                case InvocationExpressionSyntax { Expression: MemberAccessExpressionSyntax { Name.Identifier.Text: "Sleep" } } s: Sag(s, "Tempo", "Thread.Sleep hält alles an. In asynchronem Code nimm await Task.Delay.", 2); break;
                case BinaryExpressionSyntax { RawKind: (int)SyntaxKind.AddExpression, Parent: not BinaryExpressionSyntax } v when Sql(v.ToString()) && v.DescendantNodes().Any(x => x is IdentifierNameSyntax or InvocationExpressionSyntax):
                case InterpolatedStringExpressionSyntax { Parent: not BinaryExpressionSyntax } i2 when Sql(i2.ToString()) && i2.Contents.OfType<InterpolationSyntax>().Any():
                    Sag(n, "Sicherheit", "Hier landet eine Eingabe direkt im SQL-Befehl (SQL-Injection). Nimm Parameter wie @name.", 3); break;
                case IdentifierNameSyntax { Identifier.Text: "MD5" or "SHA1" } h: Sag(n, "Sicherheit", $"{h.Identifier.Text} gilt als geknackt. Für Passwörter Rfc2898DeriveBytes.Pbkdf2, sonst SHA256.", 3); break;
                case BlockSyntax b when Tief(b) == 4: Sag(n, "Aufbau", "Sehr tief verschachtelt. Früh mit return aussteigen oder eine Methode auslagern.", 2); break;
            }
        foreach (var g in w.DescendantNodes().OfType<LiteralExpressionSyntax>().Where(l => l.IsKind(SyntaxKind.NumericLiteralExpression) && l.Token.Text.Length > 1 && l.Token.ValueText is not ("10" or "100" or "1000" or "0.5") && l.FirstAncestorOrSelf<FieldDeclarationSyntax>() == null).GroupBy(l => l.Token.Text).Where(g => g.Count() >= 3))
            Sag(g.First(), "Namen", $"Die Zahl {g.Key} steht {g.Count()}-mal im Code. Als const mit Namen musst du sie nur einmal ändern.", 2);
        foreach (var g in w.DescendantNodes().OfType<BlockSyntax>().Where(b => b.Statements.Count >= 3).GroupBy(b => b.NormalizeWhitespace().ToString()).Where(g => g.Count() > 1))
            Sag(g.Last(), "Aufbau", $"Dieser Block steht {g.Count()}-mal fast gleich im Code. Mach eine Methode daraus.", 3);
        return JsonSerializer.Serialize(aus.OrderByDescending(a => (int)a[3]).ThenBy(a => (int)a[0]).Take(20));

        void Methode(SyntaxNode n, string name, int parameter, bool gross)
        {
            if (char.IsLower(name[0])) Sag(n, "Namen", $"Methoden fangen in C# groß an: {name}", 1);
            if (Zeilen(n) > 30) Sag(n, "Aufbau", $"{name} ist {Zeilen(n)} Zeilen lang. Was davon könnte eine eigene Methode sein?", 2);
            if (parameter > 4) Sag(n, "Aufbau", $"{name} hat {parameter} Parameter. Gehören einige davon zusammen in eine Klasse?", 2);
        }
        static string Bool(StatementSyntax s) { if (s is BlockSyntax { Statements.Count: 1 } b) s = b.Statements[0]; return s is ReturnStatementSyntax { Expression: LiteralExpressionSyntax l } && l.Token.ValueText is "true" or "false" ? ((s as ReturnStatementSyntax).Expression as LiteralExpressionSyntax).Token.ValueText : null; }
        static bool Sql(string t) => System.Text.RegularExpressions.Regex.IsMatch(t, "\"\\s*(SELECT|INSERT|UPDATE|DELETE)\\s", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        static bool Schleife(SyntaxNode n) => n.Ancestors().TakeWhile(a => a is not (MethodDeclarationSyntax or LocalFunctionStatementSyntax)).Any(a => a is ForStatementSyntax or WhileStatementSyntax or ForEachStatementSyntax or DoStatementSyntax);
        static int Tief(SyntaxNode n) => n.AncestorsAndSelf().TakeWhile(a => a is not (MethodDeclarationSyntax or LocalFunctionStatementSyntax or AnonymousFunctionExpressionSyntax)).Count(a => a is BlockSyntax { Parent: IfStatementSyntax or ForStatementSyntax or WhileStatementSyntax or ForEachStatementSyntax or ElseClauseSyntax });
    }
}
