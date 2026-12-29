
// ===== Ab hier: kleine Nachbildung von Unity für das Spiele-Studio (js/dev/studio.js) =====
// Befehle heißen wie in Unity 6, damit eigene Skripte später dort weiterlaufen. Bilder gehen als Text an die Seite.
public struct Vector2
{
    public float x, y;
    public Vector2(float x, float y) { this.x = x; this.y = y; }
    public static Vector2 zero => new(0, 0); public static Vector2 one => new(1, 1);
    public static Vector2 up => new(0, 1); public static Vector2 down => new(0, -1); public static Vector2 left => new(-1, 0); public static Vector2 right => new(1, 0);
    public float magnitude => MathF.Sqrt(x * x + y * y); public float sqrMagnitude => x * x + y * y;
    public Vector2 normalized { get { float m = magnitude; return m > 1e-5f ? new(x / m, y / m) : zero; } }
    public void Normalize() { this = normalized; }
    public static float Distance(Vector2 a, Vector2 b) => (a - b).magnitude;
    public static float Dot(Vector2 a, Vector2 b) => a.x * b.x + a.y * b.y;
    public static Vector2 Lerp(Vector2 a, Vector2 b, float t) { t = Mathf.Clamp01(t); return a + (b - a) * t; }
    public static Vector2 MoveTowards(Vector2 a, Vector2 b, float s) { var d = b - a; float m = d.magnitude; return m <= s || m < 1e-6f ? b : a + d / m * s; }
    public static Vector2 operator +(Vector2 a, Vector2 b) => new(a.x + b.x, a.y + b.y); public static Vector2 operator -(Vector2 a, Vector2 b) => new(a.x - b.x, a.y - b.y);
    public static Vector2 operator -(Vector2 a) => new(-a.x, -a.y); public static Vector2 operator *(Vector2 a, float f) => new(a.x * f, a.y * f);
    public static Vector2 operator *(float f, Vector2 a) => a * f; public static Vector2 operator /(Vector2 a, float f) => new(a.x / f, a.y / f);
    public static bool operator ==(Vector2 a, Vector2 b) => (a - b).sqrMagnitude < 1e-10f; public static bool operator !=(Vector2 a, Vector2 b) => !(a == b);
    public override bool Equals(object o) => o is Vector2 v && this == v; public override int GetHashCode() => HashCode.Combine(x, y);
    public static implicit operator Vector3(Vector2 v) => new(v.x, v.y, 0);
    public override string ToString() => $"({x:0.00}; {y:0.00})";
}
public struct Vector3
{
    public float x, y, z;
    public Vector3(float x, float y, float z = 0) { this.x = x; this.y = y; this.z = z; }
    public static Vector3 zero => new(0, 0, 0); public static Vector3 one => new(1, 1, 1); public static Vector3 forward => new(0, 0, 1); public static Vector3 back => new(0, 0, -1);
    public static Vector3 up => new(0, 1, 0); public static Vector3 down => new(0, -1, 0); public static Vector3 left => new(-1, 0, 0); public static Vector3 right => new(1, 0, 0);
    public float magnitude => MathF.Sqrt(x * x + y * y + z * z);
    public Vector3 normalized { get { float m = magnitude; return m > 1e-5f ? new(x / m, y / m, z / m) : zero; } }
    public static float Distance(Vector3 a, Vector3 b) => (a - b).magnitude;
    public static Vector3 Lerp(Vector3 a, Vector3 b, float t) { t = Mathf.Clamp01(t); return a + (b - a) * t; }
    public static Vector3 MoveTowards(Vector3 a, Vector3 b, float s) { var d = b - a; float m = d.magnitude; return m <= s || m < 1e-6f ? b : a + d / m * s; }
    public static Vector3 operator +(Vector3 a, Vector3 b) => new(a.x + b.x, a.y + b.y, a.z + b.z); public static Vector3 operator -(Vector3 a, Vector3 b) => new(a.x - b.x, a.y - b.y, a.z - b.z);
    public static Vector3 operator -(Vector3 a) => new(-a.x, -a.y, -a.z); public static Vector3 operator *(Vector3 a, float f) => new(a.x * f, a.y * f, a.z * f);
    public static Vector3 operator *(float f, Vector3 a) => a * f; public static Vector3 operator /(Vector3 a, float f) => new(a.x / f, a.y / f, a.z / f);
    public static bool operator ==(Vector3 a, Vector3 b) => (a - b).magnitude < 1e-5f; public static bool operator !=(Vector3 a, Vector3 b) => !(a == b);
    public override bool Equals(object o) => o is Vector3 v && this == v; public override int GetHashCode() => HashCode.Combine(x, y, z);
    public static implicit operator Vector2(Vector3 v) => new(v.x, v.y);
    public override string ToString() => $"({x:0.00}; {y:0.00}; {z:0.00})";
}
public struct Quaternion { public Vector3 eulerAngles; public static Quaternion identity => new(); public static Quaternion Euler(float x, float y, float z) => new() { eulerAngles = new(x, y, z) }; }
public struct Color
{
    public float r, g, b, a;
    public Color(float r, float g, float b, float a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
    public static Color white => new(1, 1, 1); public static Color black => new(0, 0, 0); public static Color red => new(1, 0.2f, 0.2f); public static Color green => new(0.2f, 0.85f, 0.3f); public static Color blue => new(0.25f, 0.45f, 1);
    public static Color yellow => new(1, 0.85f, 0.2f); public static Color cyan => new(0.2f, 0.9f, 0.95f); public static Color magenta => new(1, 0.3f, 0.9f); public static Color gray => new(0.5f, 0.5f, 0.5f); public static Color clear => new(0, 0, 0, 0);
    public static Color Lerp(Color a, Color b, float t) { t = Mathf.Clamp01(t); return new(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, a.a + (b.a - a.a) * t); }
    internal string Hex() { static int F(float f) => (int)(Mathf.Clamp01(f) * 255 + 0.5f); return $"{F(r):x2}{F(g):x2}{F(b):x2}{F(a):x2}"; }
}
public static class Mathf
{
    public const float PI = MathF.PI, Deg2Rad = MathF.PI / 180, Rad2Deg = 180 / MathF.PI, Infinity = float.PositiveInfinity;
    public static float Abs(float f) => MathF.Abs(f); public static int Abs(int i) => Math.Abs(i); public static float Sign(float f) => f >= 0 ? 1 : -1; public static float Sqrt(float f) => MathF.Sqrt(f); public static float Pow(float a, float b) => MathF.Pow(a, b);
    public static float Sin(float f) => MathF.Sin(f); public static float Cos(float f) => MathF.Cos(f); public static float Atan2(float y, float x) => MathF.Atan2(y, x);
    public static float Min(float a, float b) => MathF.Min(a, b); public static int Min(int a, int b) => Math.Min(a, b); public static float Max(float a, float b) => MathF.Max(a, b); public static int Max(int a, int b) => Math.Max(a, b);
    public static float Floor(float f) => MathF.Floor(f); public static int FloorToInt(float f) => (int)MathF.Floor(f); public static int CeilToInt(float f) => (int)MathF.Ceiling(f); public static float Round(float f) => MathF.Round(f); public static int RoundToInt(float f) => (int)MathF.Round(f);
    public static float Clamp(float f, float a, float b) => f < a ? a : f > b ? b : f; public static int Clamp(int f, int a, int b) => f < a ? a : f > b ? b : f; public static float Clamp01(float f) => Clamp(f, 0f, 1f);
    public static float Lerp(float a, float b, float t) => a + (b - a) * Clamp01(t); public static float MoveTowards(float a, float b, float s) => Abs(b - a) <= s ? b : a + Sign(b - a) * s;
    public static float PingPong(float t, float l) { t %= l * 2; if (t < 0) t += l * 2; return l - Abs(t - l); }
}
public static class Random
{
    static readonly System.Random r = new();
    /// int: ohne die obere Zahl. float: mit beiden Grenzen. Genau wie in Unity.
    public static int Range(int von, int bis) => bis > von ? r.Next(von, bis) : von; public static float Range(float von, float bis) => von + (float)r.NextDouble() * (bis - von);
    public static float value => (float)r.NextDouble(); public static Vector2 insideUnitCircle { get { float w = value * 6.2832f, m = MathF.Sqrt(value); return new(MathF.Cos(w) * m, MathF.Sin(w) * m); } }
}
public static class Time { public static float deltaTime, time, timeScale = 1, unscaledDeltaTime; public static float fixedDeltaTime => deltaTime; public static int frameCount; }
public static class Debug
{
    public static void Log(object o) => Engine.Zeile(o?.ToString() ?? "null", 7); public static void LogWarning(object o) => Engine.Zeile("Warnung: " + o, 14); public static void LogError(object o) => Engine.Zeile("Fehler: " + o, 12);
}
public enum KeyCode { None = 0, Backspace = 8, Return = 13, Escape = 27, Space = 32, Alpha0 = 48, Alpha1, Alpha2, Alpha3, Alpha4, Alpha5, Alpha6, Alpha7, Alpha8, Alpha9, A = 97, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z, UpArrow = 273, DownArrow, RightArrow, LeftArrow, LeftShift = 304 }
public static class Input
{
    internal static readonly HashSet<int> halt = new(), runter = new(), hoch = new(); internal static Vector2 zeiger; internal static bool mh, mr, mo; static float gx, gy;
    public static bool GetKey(KeyCode k) => halt.Contains((int)k); public static bool GetKeyDown(KeyCode k) => runter.Contains((int)k); public static bool GetKeyUp(KeyCode k) => hoch.Contains((int)k); public static bool anyKeyDown => runter.Count > 0 || mr;
    public static bool GetMouseButton(int n) => n == 0 && mh; public static bool GetMouseButtonDown(int n) => n == 0 && mr; public static bool GetMouseButtonUp(int n) => n == 0 && mo;
    /// Hier schon in Bildschirm-Einheiten; Camera.main.ScreenToWorldPoint macht daraus die Stelle in der Welt.
    public static Vector3 mousePosition => zeiger;
    static float Roh(string a) => a switch { "Horizontal" => (GetKey(KeyCode.RightArrow) || GetKey(KeyCode.D) ? 1 : 0) - (GetKey(KeyCode.LeftArrow) || GetKey(KeyCode.A) ? 1 : 0), "Vertical" => (GetKey(KeyCode.UpArrow) || GetKey(KeyCode.W) ? 1 : 0) - (GetKey(KeyCode.DownArrow) || GetKey(KeyCode.S) ? 1 : 0), _ => throw new ArgumentException($"Die Achse \"{a}\" gibt es nicht. Es gibt \"Horizontal\" und \"Vertical\".") };
    public static float GetAxisRaw(string a) => Roh(a); public static float GetAxis(string a) { Roh(a); return a == "Horizontal" ? gx : gy; }
    public static bool GetButtonDown(string n) => n switch { "Jump" => GetKeyDown(KeyCode.Space), "Fire1" => mr, _ => throw new ArgumentException($"Den Knopf \"{n}\" gibt es nicht. Es gibt \"Jump\" und \"Fire1\".") };
    internal static void Lies(string s, float dt)
    {
        halt.Clear(); runter.Clear(); hoch.Clear(); mr = mo = false; int st = s.IndexOf('|'); var t = s[..st].Split(';'); // Tasten;x;y;gedrückt|Ereignisse
        foreach (var k in t[0].Split(',')) if (k.Length > 0) halt.Add(int.Parse(k));
        if (t.Length > 3) { zeiger = new(int.Parse(t[1]) / 100f, int.Parse(t[2]) / 100f); mh = t[3] == "1"; } if (t.Length > 4 && Camera.main is not null) Camera.main.aspect = int.Parse(t[4]) / 100f;
        foreach (var e in s[(st + 1)..].Split(';')) if (e.Length > 0) { if (e[0] == 'k') { int n = int.Parse(e[1..]); runter.Add(n); } else if (e[0] == 'K') hoch.Add(int.Parse(e[1..])); else if (e[0] == 'm') mr = true; else if (e[0] == 'M') mo = true; else if (e[0] == '!') Engine.stopp = true; }
        gx = Mathf.MoveTowards(gx, Roh("Horizontal"), dt * 8); gy = Mathf.MoveTowards(gy, Roh("Vertical"), dt * 8);
    }
}
public class Component
{
    public GameObject gameObject { get; internal set; }
    public Transform transform => gameObject.transform; public string tag { get => gameObject.tag; set => gameObject.tag = value; } public string name { get => gameObject.name; set => gameObject.name = value; }
    public T GetComponent<T>() where T : class => gameObject.GetComponent<T>(); public bool TryGetComponent<T>(out T t) where T : class => (t = GetComponent<T>()) != null; public bool CompareTag(string t) => gameObject.CompareTag(t);
    // Zerstörte Dinge gelten als null, wie in Unity
    public static bool operator ==(Component a, Component b) => ReferenceEquals(a, b) || (a is null ? b.weg : b is null && a.weg); public static bool operator !=(Component a, Component b) => !(a == b); public static implicit operator bool(Component c) => c != null;
    internal bool aus; bool weg => aus || (gameObject is not null && gameObject.weg); public override bool Equals(object o) => ReferenceEquals(this, o); public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);
}
public class Transform : Component
{
    internal float px, py, pz, w; public Vector3 localScale = Vector3.one;
    public Vector3 position { get => new(px, py, pz); set { px = value.x; py = value.y; pz = value.z; } }
    public Quaternion rotation { get => Quaternion.Euler(0, 0, w); set => w = value.eulerAngles.z; } public Vector3 eulerAngles { get => new(0, 0, w); set => w = value.z; }
    public Vector3 right => new(Mathf.Cos(w * Mathf.Deg2Rad), Mathf.Sin(w * Mathf.Deg2Rad), 0); public Vector3 up => new(-Mathf.Sin(w * Mathf.Deg2Rad), Mathf.Cos(w * Mathf.Deg2Rad), 0);
    public void Translate(Vector3 v) { var a = right * v.x + up * v.y; px += a.x; py += a.y; } public void Translate(float x, float y, float z = 0) => Translate(new Vector3(x, y, z)); public void Rotate(float x, float y, float z) => w += z; public void Rotate(Vector3 v) => w += v.z;
}
public class Sprite { internal int nr; public string name { get; internal set; } internal int bilder = 1; internal float w = 1, h = 1, ox, oy; }
public class SpriteRenderer : Component { public Sprite sprite; public Color color = Color.white; public bool flipX, flipY, enabled = true; public int sortingOrder; }
public class Animator : Component { public bool enabled = true; public float speed = 1; internal float t; }
public class TMP_Text : Component { public string text = ""; public Color color = Color.white; public float fontSize = 1; internal bool fest; public void SetText(string s) => text = s; }
public class TextMeshPro : TMP_Text { } public class TextMeshProUGUI : TMP_Text { }
public class Collider2D : Component
{
    public bool isTrigger, enabled = true; internal bool kachel; internal float bx = 1, by = 1, ox, oy;
    internal float Bx => bx * Mathf.Abs(transform.localScale.x) / 2; internal float By => by * Mathf.Abs(transform.localScale.y) / 2; internal float X => transform.px + ox * transform.localScale.x; internal float Y => transform.py + oy * transform.localScale.y;
    internal bool Trifft(Collider2D o, float r = 0) => Mathf.Abs(X - o.X) < Bx + o.Bx + r && Mathf.Abs(Y - o.Y) < By + o.By + r; public bool OverlapPoint(Vector2 p) => Mathf.Abs(p.x - X) <= Bx && Mathf.Abs(p.y - Y) <= By;
}
public class BoxCollider2D : Collider2D { public Vector2 size { get => new(bx, by); set { bx = value.x; by = value.y; } } public Vector2 offset { get => new(ox, oy); set { ox = value.x; oy = value.y; } } }
public struct ContactPoint2D { public Vector2 normal, point; }
public class Collision2D { public GameObject gameObject => collider.gameObject; public Transform transform => gameObject.transform; public Collider2D collider { get; internal set; } public ContactPoint2D[] contacts { get; internal set; } public ContactPoint2D GetContact(int n) => contacts[n]; public Vector2 relativeVelocity { get; internal set; } }
public enum ForceMode2D { Force, Impulse } public enum RigidbodyType2D { Dynamic, Kinematic, Static }
public class Rigidbody2D : Component
{
    public Vector2 linearVelocity; public Vector2 velocity { get => linearVelocity; set => linearVelocity = value; } public float gravityScale = 1, mass = 1, linearDamping, angularVelocity; public RigidbodyType2D bodyType; internal float sprung;
    public Vector2 position { get => transform.position; set => transform.position = value; } public void MovePosition(Vector2 p) => transform.position = p;
    public void AddForce(Vector2 f, ForceMode2D m = ForceMode2D.Force) => linearVelocity += f / mass * (m == ForceMode2D.Impulse ? 1 : Time.deltaTime);
}
public class Camera : Component { public static Camera main { get; internal set; } public float orthographicSize = 5, aspect = 1.6f; public Color backgroundColor; public Vector3 ScreenToWorldPoint(Vector3 p) => new(transform.px + p.x * orthographicSize / 5, transform.py + p.y * orthographicSize / 5); }
public struct RaycastHit2D { public Collider2D collider; public Vector2 point, normal; public float distance; public Transform transform => collider?.transform; public static implicit operator bool(RaycastHit2D h) => h.collider != null; }
public static class Physics2D
{
    public static Vector2 gravity = new(0, -9.81f);
    public static Collider2D OverlapPoint(Vector2 p) => Engine.Bei(p.x, p.y, 0.01f, 0.01f).FirstOrDefault(c => c.OverlapPoint(p)); public static Collider2D OverlapCircle(Vector2 p, float r) => Engine.Bei(p.x, p.y, r, r).FirstOrDefault(c => Mathf.Abs(p.x - c.X) < c.Bx + r && Mathf.Abs(p.y - c.Y) < c.By + r);
    public static RaycastHit2D Raycast(Vector2 von, Vector2 richtung, float weite = 100)
    {
        var d = richtung.normalized; for (float s = 0; s <= weite; s += 0.05f) { var p = von + d * s; foreach (var c in Engine.Bei(p.x, p.y, 0.01f, 0.01f)) if (c.OverlapPoint(p) && !c.OverlapPoint(von)) return new() { collider = c, point = p, distance = s, normal = -d }; } return default;
    }
}
public sealed class GameObject
{
    public string name = "", tag = "Untagged"; public bool activeSelf { get; private set; } = true; public Transform transform { get; } internal readonly List<Component> teile = new(); internal int id; internal bool weg, kachel; internal Action<GameObject> bauplan; internal Collider2D col; internal Rigidbody2D rb; internal SpriteRenderer sr; internal TMP_Text txt; internal Animator an;
    public GameObject(string n = "GameObject") : this(n, true) { } internal GameObject(string n, bool dabei) { name = n; transform = new Transform { gameObject = this }; teile.Add(transform); if (dabei) Engine.Dazu(this); }
    public T AddComponent<T>() where T : Component, new() { var c = new T { gameObject = this }; teile.Add(c); if (c is Collider2D k) { col = k; k.kachel = kachel; if (id > 0 && !kachel) Engine.frei.Add(k); } if (c is Rigidbody2D r) rb = r; if (c is SpriteRenderer s) sr = s; if (c is TMP_Text t) txt = t; if (c is Animator a) an = a; if (c is MonoBehaviour m) { m.Vorbereiten(); if (id > 0) Engine.neu.Add(m); } return c; }
    public T GetComponent<T>() where T : class { foreach (var t in teile) if (t is T x && !t.aus) return x; return null; } public bool TryGetComponent<T>(out T t) where T : class => (t = GetComponent<T>()) != null;
    public bool CompareTag(string t) => tag == t; public void SetActive(bool an) => activeSelf = an;
    public static GameObject Find(string n) => Engine.alle.FirstOrDefault(o => !o.weg && o.activeSelf && o.name == n); public static GameObject FindWithTag(string t) => Engine.alle.FirstOrDefault(o => !o.weg && o.activeSelf && o.tag == t); public static GameObject FindGameObjectWithTag(string t) => FindWithTag(t); public static GameObject[] FindGameObjectsWithTag(string t) => Engine.alle.Where(o => !o.weg && o.activeSelf && o.tag == t).ToArray();
    public static bool operator ==(GameObject a, GameObject b) => ReferenceEquals(a, b) || (a is null ? b.weg : b is null && a.weg); public static bool operator !=(GameObject a, GameObject b) => !(a == b); public static implicit operator bool(GameObject o) => o != null; public override bool Equals(object o) => ReferenceEquals(this, o); public override int GetHashCode() => id;
}
public class WaitForSeconds { internal float s; public WaitForSeconds(float s) { this.s = s; } }
public class Coroutine { internal System.Collections.IEnumerator i; internal float bis; internal MonoBehaviour von; internal Coroutine auf; internal bool fertig; }
public abstract class MonoBehaviour : Component
{
    public bool enabled = true; internal Action start, update, late, fix, maus; internal Action<Collision2D> ce, cs, cx; internal Action<Collider2D> te, ts, tx; internal Func<System.Collections.IEnumerator> startCo;
    internal void Vorbereiten()
    {
        const System.Reflection.BindingFlags F = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic; var typ = GetType();
        T M<T>(string n, int arg) where T : Delegate { for (var t = typ; t != typeof(MonoBehaviour) && t != null; t = t.BaseType) { var m = t.GetMethod(n, F); if (m != null && m.GetParameters().Length == arg) { try { return (T)m.CreateDelegate(typeof(T), this); } catch (ArgumentException) { return null; } } } return null; }
        start = M<Action>("Start", 0); if (start == null) startCo = M<Func<System.Collections.IEnumerator>>("Start", 0); update = M<Action>("Update", 0); late = M<Action>("LateUpdate", 0); fix = M<Action>("FixedUpdate", 0); maus = M<Action>("OnMouseDown", 0);
        ce = M<Action<Collision2D>>("OnCollisionEnter2D", 1); cs = M<Action<Collision2D>>("OnCollisionStay2D", 1); cx = M<Action<Collision2D>>("OnCollisionExit2D", 1); te = M<Action<Collider2D>>("OnTriggerEnter2D", 1); ts = M<Action<Collider2D>>("OnTriggerStay2D", 1); tx = M<Action<Collider2D>>("OnTriggerExit2D", 1); awake = M<Action>("Awake", 0);
    }
    internal Action awake; internal bool wach; internal bool lebt => enabled && !aus && !gameObject.weg && gameObject.activeSelf;
    public static void print(object o) => Debug.Log(o);
    public static void Destroy(GameObject o, float nach = 0) { if (o is null) return; if (nach > 0) Engine.spaeter.Add((Time.time + nach, () => Destroy(o))); else Engine.Weg(o); } public static void Destroy(Component c) { if (c is not null) { c.aus = true; if (c is Collider2D k) k.enabled = false; if (c is SpriteRenderer s) s.enabled = false; } }
    public static GameObject Instantiate(GameObject v) => Instantiate(v, v.transform.position, v.transform.rotation);
    public static GameObject Instantiate(GameObject v, Vector3 p, Quaternion q) { if (v is null) throw new NullReferenceException("Instantiate braucht eine Vorlage. Wähle sie rechts bei der Funktion aus."); var o = Engine.Kopie(v); o.transform.position = p; o.transform.rotation = q; return o; }
    public static T FindFirstObjectByType<T>() where T : class { foreach (var o in Engine.alle) if (!o.weg && o.GetComponent<T>() is T t) return t; return null; } public static T FindObjectOfType<T>() where T : class => FindFirstObjectByType<T>();
    public Coroutine StartCoroutine(System.Collections.IEnumerator i) { var c = new Coroutine { i = i, von = this }; Engine.Schritt(c); if (!c.fertig) Engine.routinen.Add(c); return c; } public void StopAllCoroutines() { foreach (var c in Engine.routinen) if (ReferenceEquals(c.von, this)) c.fertig = true; }
    Action Ruf(string n) { var m = GetType().GetMethod(n, System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic) ?? throw new MissingMethodException($"Die Methode \"{n}\" gibt es in {GetType().Name} nicht."); var a = m.CreateDelegate<Action>(this); return () => { if (!aus && !gameObject.weg) a(); }; }
    public void Invoke(string n, float nach) => Engine.spaeter.Add((Time.time + nach, Ruf(n))); public void InvokeRepeating(string n, float nach, float alle) { var a = Ruf(n); void R() { if (aus || gameObject.weg) return; a(); Engine.spaeter.Add((Time.time + Mathf.Max(0.02f, alle), R)); } Engine.spaeter.Add((Time.time + nach, R)); }
}
public class Scene { public int buildIndex => 0; public string name => "Szene"; }
public static class SceneManager { public static void LoadScene(int n) => Engine.neustart = true; public static void LoadScene(string n) => Engine.neustart = true; public static Scene GetActiveScene() => new(); }
public static class PlayerPrefs { internal static readonly Dictionary<string, string> d = new(); static void S(string k, string w) { d[k] = w; Engine.Sende("p " + k.Replace(' ', '_') + " " + w); } public static void SetInt(string k, int w) => S(k, w.ToString()); public static int GetInt(string k, int sonst = 0) => d.TryGetValue(k.Replace(' ', '_'), out var w) && int.TryParse(w, out int i) ? i : sonst; public static void Save() { } }
/// Nur im Studio, nicht in Unity: Töne ("muenze", "sprung", "treffer", "bumm", "sieg", "klick") und eine große Nachricht
public static class Ton { public static void Spiele(string n) => Engine.Sende("s " + n); }
public static class Nachricht { public static void Zeige(string t) => Engine.Sende("n " + t.Replace('\n', ' ')); }

public static class Engine
{
    static readonly System.Reflection.BindingFlags PS = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static;
    static readonly Action<string, int> schreib = typeof(LernApp.Konsole).GetMethod("JsSchreiben", PS).CreateDelegate<Action<string, int>>(); static readonly Func<string> lesen = typeof(LernApp.Konsole).GetMethod("JsLesen", PS).CreateDelegate<Func<string>>();
    internal static readonly List<GameObject> alle = new(); internal static readonly List<MonoBehaviour> neu = new(), skripte = new(); internal static readonly List<Coroutine> routinen = new(); internal static readonly List<(float t, Action a)> spaeter = new();
    internal static bool stopp, neustart; static int nr, zeilen; static readonly Dictionary<(int, int), List<Collider2D>> gitter = new(); internal static readonly List<Collider2D> frei = new(); static Dictionary<(Collider2D, Collider2D), (Vector2 n, bool trig)> kontakt = new(), vorher = new(); static readonly StringBuilder2 sb = new();
    sealed class StringBuilder2 { readonly System.Text.StringBuilder s = new(4096); public StringBuilder2 A(string t) { s.Append(t); return this; } public StringBuilder2 Z(float f) { s.Append((int)MathF.Round(f * 100)).Append(' '); return this; } public StringBuilder2 I(int i) { s.Append(i).Append(' '); return this; } public string Raus() { var t = s.ToString(); s.Clear(); return t; } }
    internal static void Sende(string s) => schreib(s, 99); internal static void Zeile(string s, int f) { if (++zeilen <= 500) schreib(s + "\n", f); else if (zeilen == 501) schreib("… ab hier wird nicht mehr alles gezeigt.\n", 7); }
    internal static void Dazu(GameObject o) { o.id = ++nr; alle.Add(o); }
    internal static GameObject Kopie(GameObject v) { var o = new GameObject(v.name, true); if (v.bauplan == null) throw new InvalidOperationException($"\"{v.name}\" kann nicht kopiert werden."); o.bauplan = v.bauplan; v.bauplan(o); foreach (var t in o.teile.ToArray()) if (t is MonoBehaviour m) Wach(m); return o; }
    static void Wach(MonoBehaviour m) { if (m.wach) return; m.wach = true; m.awake?.Invoke(); }
    internal static void Weg(GameObject o) { if (o.weg) return; o.weg = true; if (o.kachel) { if (o.col is { } c && gitter.TryGetValue(Zelle(c.X, c.Y), out var l)) l.Remove(c); Sende("x " + o.id); } }
    static (int, int) Zelle(float x, float y) => ((int)MathF.Floor(x + 0.5f), (int)MathF.Floor(y + 0.5f));

    // ---------- Szene bauen (aufgerufen aus dem erzeugten Code) ----------
    public static readonly List<Sprite> bilder = new();
    public static void Bild(string name, int n, float w, float h, float ox, float oy) => bilder.Add(new Sprite { nr = bilder.Count, name = name, bilder = n, w = w, h = h, ox = ox, oy = oy });
    /// koerper: 0 keiner, 1 fest, 2 beweglich (Physik), 3 Auslöser
    public static GameObject Objekt(GameObject o, string tag, int bild, float x, float y, float gr, int koerper, float schwer, int schicht)
    {
        o.tag = tag; o.transform.position = new Vector3(x, y); o.transform.localScale = new Vector3(gr, gr, 1); Sprite b = bild >= 0 ? bilder[bild] : null;
        if (b != null) { var s = o.AddComponent<SpriteRenderer>(); s.sprite = b; s.sortingOrder = schicht; if (b.bilder > 1) o.AddComponent<Animator>(); }
        if (koerper > 0) { var c = o.AddComponent<BoxCollider2D>(); c.isTrigger = koerper == 3; if (b != null) { c.bx = b.w; c.by = b.h; c.ox = b.ox; c.oy = b.oy; } }
        if (koerper == 2) o.AddComponent<Rigidbody2D>().gravityScale = schwer;
        return o;
    }
    public static GameObject Setze(string name, Action<GameObject> plan, float x, float y) { var o = new GameObject(name, true) { bauplan = plan }; plan(o); o.transform.position = new Vector3(x, y); return o; }
    public static GameObject Vorlage(string name, Action<GameObject> plan) { var o = new GameObject(name, false) { bauplan = plan }; plan(o); return o; }
    // Boden, Wände und Deko ohne Funktionen: werden nur einmal gezeichnet und liegen in einem Gitter, damit auch große Level flüssig laufen
    public static void Kacheln(string name, string tag, int bild, float gr, int koerper, int schicht, int[] xy)
    {
        for (int i = 0; i < xy.Length; i += 2)
        {
            var o = new GameObject(name, true) { kachel = true }; Objekt(o, tag, bild, xy[i] / 100f, xy[i + 1] / 100f, gr, koerper, 0, schicht); sb.A("k ").I(o.id).I(bild).Z(xy[i] / 100f).Z(xy[i + 1] / 100f).Z(gr).I(schicht).A("\n");
            if (o.col is { } c) { var z = Zelle(c.X, c.Y); if (!gitter.TryGetValue(z, out var l)) gitter[z] = l = new(); l.Add(c); }
        }
    }
    static float groesste = 1; public static void Reichweite(float r) => groesste = MathF.Max(1, r);
    // Alle Körper in der Nähe
    internal static List<Collider2D> Bei(float x, float y, float bx, float by)
    {
        var l = new List<Collider2D>(); int r = (int)MathF.Ceiling(groesste / 2);
        if (gitter.Count > 0) for (int i = (int)MathF.Floor(x - bx + 0.5f) - r; i <= (int)MathF.Floor(x + bx + 0.5f) + r; i++) for (int j = (int)MathF.Floor(y - by + 0.5f) - r; j <= (int)MathF.Floor(y + by + 0.5f) + r; j++) if (gitter.TryGetValue((i, j), out var g)) foreach (var c in g) if (c.enabled) l.Add(c);
        foreach (var c in frei) if (c.enabled && !c.gameObject.weg && c.gameObject.activeSelf && MathF.Abs(c.X - x) < c.Bx + bx + 0.01f && MathF.Abs(c.Y - y) < c.By + by + 0.01f) l.Add(c);
        return l;
    }

    // ---------- Physik: Rechtecke, erst waagerecht, dann senkrecht ----------
    static void Merke(Collider2D a, Collider2D b, Vector2 n, bool trig) { if (kontakt.ContainsKey((b, a))) return; kontakt[(a, b)] = (n, trig); }
    static void Physik(float dt)
    {
        for (int i = 0; i < alle.Count; i++)
        {
            var o = alle[i]; if (o.rb is not { } rb || o.weg || !o.activeSelf || rb.aus || rb.bodyType == RigidbodyType2D.Static) continue;
            if (rb.bodyType == RigidbodyType2D.Dynamic) rb.linearVelocity += Physics2D.gravity * (rb.gravityScale * dt); if (rb.linearDamping > 0) rb.linearVelocity *= MathF.Max(0, 1 - rb.linearDamping * dt); o.transform.w += rb.angularVelocity * dt;
            var v = rb.linearVelocity; var t = o.transform; var c = o.col; if (c == null || !c.enabled || c.isTrigger || rb.bodyType == RigidbodyType2D.Kinematic) { t.px += v.x * dt; t.py += v.y * dt; continue; }
            float wx = v.x * dt, wy = v.y * dt; int n = Math.Clamp((int)MathF.Ceiling(MathF.Max(MathF.Abs(wx) / c.Bx, MathF.Abs(wy) / c.By)), 1, 12); var nah = Bei(c.X, c.Y, c.Bx + MathF.Abs(wx) + 0.05f, c.By + MathF.Abs(wy) + 0.05f); nah.RemoveAll(x => ReferenceEquals(x, c) || x.isTrigger);
            foreach (var x in nah) if (c.Trifft(x, -0.02f)) { float dx = c.Bx + x.Bx - MathF.Abs(c.X - x.X), dy = c.By + x.By - MathF.Abs(c.Y - x.Y); if (dx < dy) { float s = MathF.Sign(c.X - x.X); if (s == 0) s = 1; t.px += dx * s; Merke(c, x, new(s, 0), false); } else { float s = c.Y >= x.Y ? 1 : -1; t.py += dy * s; if (rb.linearVelocity.y * s < 0) rb.linearVelocity.y = 0; Merke(c, x, new(0, s), false); } }
            for (int k = 0; k < n; k++)
            {
                if (wx != 0) { t.px += wx / n; foreach (var x in nah) if (c.Trifft(x, -0.001f)) { float s = wx > 0 ? -1 : 1; t.px += x.X + s * (x.Bx + c.Bx) - c.X; if (rb.linearVelocity.x * s < 0) rb.linearVelocity.x = 0; wx = 0; Merke(c, x, new(s, 0), false); break; } }
                if (wy != 0) { t.py += wy / n; Collider2D treff = null; foreach (var x in nah) if (c.Trifft(x, -0.001f) && (treff is null || MathF.Abs(x.X - c.X) < MathF.Abs(treff.X - c.X))) treff = x; if (treff is not null) { float s = wy > 0 ? -1 : 1; t.py += treff.Y + s * (treff.By + c.By) - c.Y; if (rb.linearVelocity.y * s < 0) rb.linearVelocity.y = 0; wy = 0; Merke(c, treff, new(0, s), false); } }
            }
        }
        foreach (var a in frei.ToArray()) if (a.enabled && !a.gameObject.weg && a.gameObject.activeSelf) foreach (var b in Bei(a.X, a.Y, a.Bx, a.By)) if (!ReferenceEquals(a, b) && (a.isTrigger || b.isTrigger) && a.Trifft(b)) Merke(a, b, Vector2.zero, true);
        // Ereignisse: neu, noch da, vorbei
        foreach (var ((a, b), (n, trig)) in kontakt.ToArray()) { bool da = vorher.ContainsKey((a, b)) || vorher.ContainsKey((b, a)); Melde(a, b, n, trig, da ? 1 : 0); Melde(b, a, -n, trig, da ? 1 : 0); }
        foreach (var ((a, b), (n, trig)) in vorher) if (!kontakt.ContainsKey((a, b)) && !kontakt.ContainsKey((b, a))) { Melde(a, b, n, trig, 2); Melde(b, a, -n, trig, 2); }
        (vorher, kontakt) = (kontakt, vorher); kontakt.Clear();
    }
    static void Melde(Collider2D an, Collider2D von, Vector2 n, bool trig, int art)
    {
        if (an.gameObject.weg || (art < 2 && von.gameObject.weg)) return;
        foreach (var t in an.gameObject.teile.ToArray()) if (t is MonoBehaviour { lebt: true } m)
            { if (trig) (art == 0 ? m.te : art == 1 ? m.ts : m.tx)?.Invoke(von); else if ((art == 0 ? m.ce : art == 1 ? m.cs : m.cx) is { } f) f(new Collision2D { collider = von, contacts = [new ContactPoint2D { normal = n, point = new(an.X - n.x * an.Bx, an.Y - n.y * an.By) }] }); }
    }
    internal static void Schritt(Coroutine c)
    {
        if (c.fertig || c.von.aus || c.von.gameObject.weg) { c.fertig = true; return; } if (c.auf is { fertig: false } || Time.time < c.bis) return;
        if (!c.i.MoveNext()) { c.fertig = true; return; } c.auf = null; c.bis = 0; if (c.i.Current is WaitForSeconds w) c.bis = Time.time + w.s; else if (c.i.Current is Coroutine k) c.auf = k; else if (c.i.Current is System.Collections.IEnumerator j) c.auf = c.von.StartCoroutine(j);
    }
    static void Starts() { for (int i = 0; i < neu.Count; i++) { var m = neu[i]; if (!m.gameObject.weg) Wach(m); } var l = neu.ToArray(); neu.Clear(); foreach (var m in l) if (!m.gameObject.weg) { skripte.Add(m); m.start?.Invoke(); if (m.startCo != null) m.StartCoroutine(m.startCo()); } }

    static void Bild(float dt)
    {
        var k = Camera.main; sb.A("b ").Z(k.transform.px).Z(k.transform.py).Z(k.orthographicSize).A(k.backgroundColor.Hex()).A("\n");
        foreach (var o in alle)
        {
            if (o.weg || !o.activeSelf || o.kachel || (o.sr is null && o.txt is null)) continue; var t = o.transform;
            if (o.sr is { enabled: true, sprite: { } b } s) { int n = 0; if (o.an is { } a && b.bilder > 1) { if (a.enabled && !a.aus) a.t += dt * a.speed * 6; else a.t = 0; n = (int)a.t % b.bilder; } sb.A("o ").I(b.nr).I(n).Z(t.px).Z(t.py).Z(t.localScale.x).Z(t.localScale.y).I((int)t.w).I((s.flipX ? 1 : 0) + (s.flipY ? 2 : 0)).I(s.sortingOrder).A(s.color.Hex()).A("\n"); }
            if (o.txt is { aus: false } x && x.text.Length > 0) sb.A("t ").Z(t.px).Z(t.py).Z(x.fontSize * t.localScale.y).I(x.fest ? 1 : 0).A(x.color.Hex()).A(" ").A(x.text.Replace("\n", "⏎")).A("\n");
        }
        Sende(sb.Raus());
    }
    static async Task Main()
    {
        while (!stopp)
        {
            alle.Clear(); neu.Clear(); skripte.Clear(); routinen.Clear(); spaeter.Clear(); gitter.Clear(); frei.Clear(); kontakt.Clear(); vorher.Clear(); bilder.Clear(); neustart = false; Time.time = 0; Time.timeScale = 1;
            var k = new GameObject("Main Camera") { tag = "MainCamera" }; Camera.main = k.AddComponent<Camera>(); Sende("a"); Szene.Bauen();
            var uhr = System.Diagnostics.Stopwatch.StartNew(); double alt = 0;
            while (!stopp && !neustart)
            {
                double jetzt = uhr.Elapsed.TotalSeconds; float roh = (float)Math.Min(jetzt - alt, 0.05); alt = jetzt; Time.unscaledDeltaTime = roh; float dt = Time.deltaTime = roh * Time.timeScale; Time.time += dt; Time.frameCount++; Input.Lies(lesen(), roh); if (stopp) break;
                Starts();
                if (Input.mr) { var p = Camera.main.ScreenToWorldPoint(Input.zeiger); foreach (var c in Bei(p.x, p.y, 0.05f, 0.05f)) if (c.OverlapPoint(p)) foreach (var t in c.gameObject.teile.ToArray()) if (t is MonoBehaviour { lebt: true } m) m.maus?.Invoke(); }
                if (dt > 0) for (int i = 0; i < skripte.Count; i++) if (skripte[i].lebt) skripte[i].fix?.Invoke();
                if (dt > 0) Physik(dt);
                for (int i = 0; i < skripte.Count; i++) if (skripte[i].lebt) skripte[i].update?.Invoke();
                for (int i = 0; i < routinen.Count; i++) Schritt(routinen[i]); routinen.RemoveAll(c => c.fertig);
                for (int i = spaeter.Count - 1; i >= 0; i--) if (spaeter[i].t <= Time.time) { var a = spaeter[i].a; spaeter.RemoveAt(i); a(); }
                for (int i = 0; i < skripte.Count; i++) if (skripte[i].lebt) skripte[i].late?.Invoke();
                alle.RemoveAll(o => o.weg); frei.RemoveAll(c => c.gameObject.weg); skripte.RemoveAll(m => m.gameObject.weg || m.aus);
                Bild(dt);
                await Task.Delay(Math.Max(1, 16 - (int)((uhr.Elapsed.TotalSeconds - jetzt) * 1000)));
            }
        }
    }
}
