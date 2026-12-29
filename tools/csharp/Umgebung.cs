// Übersetzt und startet C#-Programme direkt auf dem Gerät (Roslyn + .NET über WebAssembly).
using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using System.Reflection.Metadata;
using System.Runtime.ExceptionServices;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;

namespace LernApp;

public static partial class Umgebung
{
    public static void Main() { }

    const string DATEI = "Programm.cs";
    // wie in einem neuen Projekt in Visual Studio, dazu unsere Konsole
    const string USINGS = """
        global using System;
        global using System.Collections.Generic;
        global using System.IO;
        global using System.Linq;
        global using System.Threading;
        global using System.Threading.Tasks;
        global using Console = LernApp.Konsole;
        global using Environment = LernApp.Umwelt;
        """;
    static readonly CSharpParseOptions PARSE = new(LanguageVersion.Latest);
    static List<MetadataReference> refs;
    static SyntaxTree usings;
    static int nr;
    static readonly System.Globalization.CultureInfo DE = System.Globalization.CultureInfo.GetCultureInfo("de-DE");

    static void Vorbereiten()
    {
        if (refs != null) return;
        var l = new List<MetadataReference>();
        using var s = typeof(Umgebung).Assembly.GetManifestResourceStream("refs.zip");
        using var z = new ZipArchive(s);
        foreach (var e in z.Entries)
        {
            using var es = e.Open(); var m = new MemoryStream(); es.CopyTo(m);
            l.Add(MetadataReference.CreateFromImage(m.ToArray()));
        }
        unsafe   // unsere Konsole als Referenz für den Compiler
        {
            if (!typeof(Konsole).Assembly.TryGetRawMetadata(out byte* b, out int n)) throw new InvalidOperationException("Konsole nicht lesbar");
            l.Add(AssemblyMetadata.Create(ModuleMetadata.CreateFromMetadata((IntPtr)b, n)).GetReference());
        }
        usings = CSharpSyntaxTree.ParseText(USINGS, PARSE, "usings.cs", Encoding.UTF8);
        refs = l;
    }

    // Der Compiler selbst als Bibliothek (Thema Roslyn): kommt nur dazu, wenn das Programm ihn benutzt
    static List<MetadataReference> mitRoslyn;
    static unsafe List<MetadataReference> Verweise(string code)
    {
        if (!code.Contains("Microsoft.CodeAnalysis")) return refs;
        if (mitRoslyn != null) return mitRoslyn;
        var l = new List<MetadataReference>(refs);
        foreach (var a in new[] { typeof(SyntaxNode).Assembly, typeof(CSharpSyntaxTree).Assembly })
            if (a.TryGetRawMetadata(out byte* b, out int n)) l.Add(AssemblyMetadata.Create(ModuleMetadata.CreateFromMetadata((IntPtr)b, n)).GetReference());
        return mitRoslyn = l;
    }

    static string Json(string art, IEnumerable<object> meldungen, long ms) => JsonSerializer.Serialize(new { art, meldungen, ms });

    /// art: "ok" | "schreibfehler" | "absturz"
    [JSExport]
    public static async Task<string> Starten(string code)
    {
        // Im Aufgaben-Pool starten: Ohne zweiten Thread können wartende Aufgaben nur dort direkt mit erledigt werden.
        // Sonst meldet der Compiler beim ersten Mal "Cannot wait on monitors".
        return await Task.Run(() => Lauf(code));
    }
    static async Task<string> Lauf(string code)
    {
        Vorbereiten();
        var baum = CSharpSyntaxTree.ParseText(code, PARSE, DATEI, Encoding.UTF8);
        var opt = new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Debug,
            nullableContextOptions: NullableContextOptions.Annotations, concurrentBuild: false, allowUnsafe: true);
        var c = CSharpCompilation.Create("Programm" + ++nr, [usings, baum], Verweise(code), opt);
        using var dll = new MemoryStream(); using var pdb = new MemoryStream();
        var erg = c.Emit(dll, pdb, options: new EmitOptions(debugInformationFormat: DebugInformationFormat.PortablePdb));
        var meld = erg.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error || (d.Severity == DiagnosticSeverity.Warning && d.Location.IsInSource && d.Location.SourceTree == baum))
            .OrderByDescending(d => d.Severity).ThenBy(d => d.Location.SourceSpan.Start).Take(20)
            .Select(d =>
            {
                var p = d.Location.GetLineSpan().StartLinePosition; bool da = d.Location.SourceTree == baum;
                return (object)new { fehler = d.Severity == DiagnosticSeverity.Error, id = d.Id, text = d.GetMessage(DE), zeile = da ? p.Line + 1 : 0, spalte = da ? p.Character + 1 : 0 };
            }).ToList();
        if (!erg.Success) return Json("schreibfehler", meld, 0);

        Konsole.Neu(); System.Console.SetOut(Konsole.Schreiber);
        var kontext = SynchronizationContext.Current;   // Programme dürfen ihn ändern (Lektion synccontext), danach gilt wieder unserer
        var uhr = Stopwatch.StartNew();
        Assembly asm = null;
        try
        {
            asm = Assembly.Load(dll.ToArray());
            var ep = Echt(asm.EntryPoint);
            object r;
            try { r = ep.Invoke(null, ep.GetParameters().Length == 1 ? [Array.Empty<string>()] : null); }
            catch (TargetInvocationException e) { ExceptionDispatchInfo.Capture(e.InnerException).Throw(); throw; }
            if (r is Task t) await t;
            return Fertig("ok");
        }
        catch (Exception e)
        {
            meld.Insert(0, new { fehler = true, id = e.GetType().Name, text = e.Message, zeile = asm == null ? 0 : Zeile(e, pdb.ToArray(), asm), spalte = 1 });
            return Fertig("absturz");
        }
        string Fertig(string art) { SynchronizationContext.SetSynchronizationContext(kontext); Konsole.Raus(); return Json(art, meld, uhr.ElapsedMilliseconds); }
    }

    /// wirft auf der JavaScript-Seite einen Fehler, wenn .NET schon beendet ist (Environment.Exit, Absturz)
    [JSExport] public static int Lebt() => 1;

    // Bei "async Main" baut der Compiler eine Hülle, die blockierend wartet. Das geht im Browser nicht, also die echte Methode nehmen.
    static MethodInfo Echt(MethodInfo ep)
    {
        if (ep.Name != "<Main>") return ep;
        const BindingFlags alle = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
        return ep.DeclaringType.GetMethods(alle).FirstOrDefault(m => m.Name is "<Main>$" or "Main" && typeof(Task).IsAssignableFrom(m.ReturnType)) ?? ep;
    }

    // Zeile des Fehlers: Stelle im übersetzten Code (IL) nehmen und in der mitgebauten PDB nachschlagen
    static int Zeile(Exception e, byte[] pdb, Assembly asm)
    {
        using var p = MetadataReaderProvider.FromPortablePdbImage(System.Collections.Immutable.ImmutableArray.Create(pdb));
        var r = p.GetMetadataReader();
        for (var x = e; x != null; x = x.InnerException)
            foreach (var f in new StackTrace(x, false).GetFrames())
            {
                var m = f.GetMethod();
                if (m == null || m.Module.Assembly != asm) continue;
                var h = System.Reflection.Metadata.Ecma335.MetadataTokens.MethodDefinitionHandle(m.MetadataToken & 0xFFFFFF);
                int z = 0, il = f.GetILOffset();
                foreach (var sp in r.GetMethodDebugInformation(h.ToDebugInformationHandle()).GetSequencePoints())
                {
                    if (sp.IsHidden) continue;
                    if (z != 0 && sp.Offset > il) break;
                    z = sp.StartLine;
                }
                if (z > 0) return z;
            }
        return 0;
    }
}
