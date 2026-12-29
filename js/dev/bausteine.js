// Spiele-Studio: fertige Funktionen. Jede ist ein echtes C#-Skript, das man ansehen und umbauen kann.
// „public“-Felder werden im Studio zu Reglern, so wie im Unity-Inspector.
// [Name, Titel, Erklärung, Symbol, C#-Code]; #… = Farbe/Text für die Liste
const T = (s) => s.replace(/^\n/, '');
export const BAUSTEINE = [
  ['Laufen', 'Laufen', 'Mit den Pfeiltasten oder A und D bewegen', T(`
public class Laufen : MonoBehaviour
{
    public float tempo = 5;
    public bool auchHoch = false;   // auch hoch und runter (für Spiele von oben)
    Rigidbody2D rb;

    void Start()
    {
        rb = GetComponent<Rigidbody2D>();
    }

    void Update()
    {
        float x = Input.GetAxisRaw("Horizontal");
        float y = Input.GetAxisRaw("Vertical");

        if (rb == null)   // ohne Physik: Position selbst verschieben
        {
            transform.position += new Vector3(x, auchHoch ? y : 0, 0) * tempo * Time.deltaTime;
        }
        else
        {
            rb.linearVelocity = new Vector2(x * tempo, auchHoch ? y * tempo : rb.linearVelocity.y);
        }

        // In die richtige Richtung schauen, nur beim Laufen bewegen
        if (x != 0) GetComponent<SpriteRenderer>().flipX = x < 0;
        Animator anim = GetComponent<Animator>();
        if (anim != null) anim.enabled = x != 0 || y != 0;
    }
}`)],
  ['Springen', 'Springen', 'Mit der Leertaste, nur vom Boden aus', T(`
public class Springen : MonoBehaviour
{
    public float kraft = 9;
    public int spruenge = 1;   // 2 = Doppelsprung
    Rigidbody2D rb;
    int uebrig;

    void Start()
    {
        rb = GetComponent<Rigidbody2D>();
    }

    void Update()
    {
        bool taste = Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.UpArrow);
        if (taste && uebrig > 0)
        {
            uebrig--;
            rb.linearVelocity = new Vector2(rb.linearVelocity.x, kraft);
            Ton.Spiele("sprung");
        }
    }

    void OnCollisionStay2D(Collision2D c)
    {
        // Zeigt die Fläche nach oben, stehen wir darauf
        if (c.GetContact(0).normal.y > 0.5f && rb.linearVelocity.y <= 0.1f) uebrig = spruenge;
    }
}`)],
  ['KameraFolgt', 'Kamera folgt', 'Die Kamera läuft diesem Ding hinterher', T(`
public class KameraFolgt : MonoBehaviour
{
    public float weich = 5;
    public bool auchHoch = false;

    void LateUpdate()
    {
        Vector3 ziel = transform.position;
        Vector3 kamera = Camera.main.transform.position;
        if (!auchHoch) ziel.y = kamera.y;
        Camera.main.transform.position = Vector3.Lerp(kamera, ziel, weich * Time.deltaTime);
    }
}`)],
  ['ImBild', 'Im Bild bleiben', 'Kann den Bildschirm nicht verlassen', T(`
public class ImBild : MonoBehaviour
{
    void LateUpdate()
    {
        Camera kamera = Camera.main;
        Vector3 k = kamera.transform.position;
        float hoch = kamera.orthographicSize - 0.5f;
        float breit = kamera.orthographicSize * kamera.aspect - 0.5f;
        Vector3 p = transform.position;
        p.x = Mathf.Clamp(p.x, k.x - breit, k.x + breit);
        p.y = Mathf.Clamp(p.y, k.y - hoch, k.y + hoch);
        transform.position = p;
    }
}`)],
  ['Einsammeln', 'Einsammeln', 'Der Spieler sammelt es ein und bekommt Punkte', T(`
public class Einsammeln : MonoBehaviour
{
    public int punkte = 1;

    void OnTriggerEnter2D(Collider2D anderer)
    {
        if (anderer.CompareTag("Player"))
        {
            Punkte.stand += punkte;
            Ton.Spiele("muenze");
            Destroy(gameObject);
        }
    }
}`), 'Punkte'],
  ['Punkte', 'Punkte anzeigen', 'Schreibt den Punktestand in einen Text', T(`
public class Punkte : MonoBehaviour
{
    public static int stand;   // static: gibt es nur einmal, jedes Skript kann es benutzen
    public string davor = "Punkte: ";

    void Start()
    {
        stand = 0;
    }

    void Update()
    {
        GetComponent<TMP_Text>().text = davor + stand;
    }
}`)],
  ['Leben', 'Leben', 'Kann getroffen werden. Bei 0 ist Schluss', T(`
public class Leben : MonoBehaviour
{
    public int leben = 3;
    public float schutz = 1;   // Sekunden ohne Schaden nach einem Treffer
    float sicherBis;

    public void Treffer(int schaden)
    {
        if (Time.time < sicherBis) return;
        sicherBis = Time.time + schutz;
        leben -= schaden;
        Debug.Log(name + " hat noch " + leben + " Leben");
        Ton.Spiele("treffer");
        if (leben <= 0)
        {
            Nachricht.Zeige("Nochmal!");
            SceneManager.LoadScene(0);
        }
    }

    void Update()
    {
        // Nach einem Treffer blinken
        bool blinkt = Time.time < sicherBis && Time.frameCount % 10 < 5;
        GetComponent<SpriteRenderer>().color = blinkt ? Color.clear : Color.white;

        if (transform.position.y < -12) SceneManager.LoadScene(0);   // heruntergefallen
    }
}`)],
  ['Gefaehrlich', 'Gefährlich', 'Berühren kostet den Spieler Leben', T(`
public class Gefaehrlich : MonoBehaviour
{
    public int schaden = 1;

    void OnCollisionStay2D(Collision2D c)
    {
        Triff(c.gameObject);
    }

    void OnTriggerStay2D(Collider2D c)
    {
        Triff(c.gameObject);
    }

    void Triff(GameObject wer)
    {
        Leben l = wer.GetComponent<Leben>();
        if (l != null) l.Treffer(schaden);
    }
}`), 'Leben'],
  ['Patrouille', 'Hin und her laufen', 'Läuft eine Strecke und dreht dann um', T(`
public class Patrouille : MonoBehaviour
{
    public float tempo = 2;
    public float strecke = 3;
    public bool senkrecht = false;
    Vector3 start;

    void Start()
    {
        start = transform.position;
    }

    void Update()
    {
        float weg = Mathf.PingPong(Time.time * tempo, strecke * 2) - strecke;
        float vorher = transform.position.x;
        if (senkrecht) transform.position = start + new Vector3(0, weg, 0);
        else transform.position = new Vector3(start.x + weg, transform.position.y, 0);
        if (!senkrecht) GetComponent<SpriteRenderer>().flipX = transform.position.x < vorher;
    }
}`)],
  ['Verfolgen', 'Verfolgen', 'Läuft zum Spieler, wenn er nah genug ist', T(`
public class Verfolgen : MonoBehaviour
{
    public float tempo = 2;
    public float reichweite = 6;

    void Update()
    {
        GameObject spieler = GameObject.FindWithTag("Player");
        if (spieler == null) return;
        float abstand = Vector2.Distance(transform.position, spieler.transform.position);
        if (abstand < reichweite)
        {
            transform.position = Vector2.MoveTowards(transform.position, spieler.transform.position, tempo * Time.deltaTime);
        }
    }
}`)],
  ['Schiessen', 'Schießen', 'Die Leertaste schickt ein anderes Ding los', T(`
public class Schiessen : MonoBehaviour
{
    public GameObject vorlage;   // was fliegt los?
    public float tempo = 10;
    public float pause = 0.25f;
    public bool nachOben = true;
    float bereitAb;

    void Update()
    {
        if (Input.GetKey(KeyCode.Space) && Time.time >= bereitAb)
        {
            bereitAb = Time.time + pause;
            Vector2 richtung = nachOben ? Vector2.up : GetComponent<SpriteRenderer>().flipX ? Vector2.left : Vector2.right;
            GameObject schuss = Instantiate(vorlage, transform.position + (Vector3)richtung * 0.8f, Quaternion.identity);
            schuss.tag = "Schuss";
            schuss.GetComponent<Rigidbody2D>().gravityScale = 0;
            schuss.GetComponent<Rigidbody2D>().linearVelocity = richtung * tempo;
            Destroy(schuss, 2);
            Ton.Spiele("klick");
        }
    }
}`)],
  ['Zerstoerbar', 'Zerstörbar', 'Geht nach Treffern kaputt und gibt Punkte', T(`
public class Zerstoerbar : MonoBehaviour
{
    public int treffer = 1;
    public int punkte = 10;

    void OnTriggerEnter2D(Collider2D c)
    {
        Pruefe(c.gameObject);
    }

    void OnCollisionEnter2D(Collision2D c)
    {
        Pruefe(c.gameObject);
    }

    void Pruefe(GameObject was)
    {
        if (!was.CompareTag("Schuss")) return;
        Destroy(was);
        treffer--;
        if (treffer <= 0)
        {
            Punkte.stand += punkte;
            Ton.Spiele("bumm");
            Destroy(gameObject);
        }
    }
}`), 'Punkte'],
  ['Erzeuger', 'Immer neue machen', 'Setzt alle paar Sekunden ein neues Ding ins Spiel', T(`
public class Erzeuger : MonoBehaviour
{
    public GameObject vorlage;   // was soll entstehen?
    public float pause = 1.5f;
    public float breite = 7;     // zufällig links oder rechts davon

    void Start()
    {
        InvokeRepeating("Neu", pause, pause);
    }

    void Neu()
    {
        Vector3 ort = transform.position + new Vector3(Random.Range(-breite, breite), 0, 0);
        Instantiate(vorlage, ort, Quaternion.identity);
    }
}`)],
  ['Fliegen', 'Fliegen', 'Bewegt sich immer in eine Richtung', T(`
public class Fliegen : MonoBehaviour
{
    public float nachRechts = 0;
    public float nachOben = -3;
    public float lebenszeit = 10;

    void Start()
    {
        Destroy(gameObject, lebenszeit);
    }

    void Update()
    {
        transform.position += new Vector3(nachRechts, nachOben, 0) * Time.deltaTime;
    }
}`)],
  ['Drehen', 'Drehen', 'Dreht sich immer weiter', T(`
public class Drehen : MonoBehaviour
{
    public float grad = 90;   // pro Sekunde

    void Update()
    {
        transform.Rotate(0, 0, grad * Time.deltaTime);
    }
}`)],
  ['Schweben', 'Schweben', 'Geht sanft auf und ab', T(`
public class Schweben : MonoBehaviour
{
    public float hoehe = 0.2f;
    public float tempo = 3;
    Vector3 start;

    void Start()
    {
        start = transform.position;
    }

    void Update()
    {
        transform.position = start + Vector3.up * Mathf.Sin(Time.time * tempo + start.x) * hoehe;
    }
}`)],
  ['Antippen', 'Antippen', 'Verschwindet beim Antippen und gibt Punkte', T(`
public class Antippen : MonoBehaviour
{
    public int punkte = 1;

    void OnMouseDown()
    {
        Punkte.stand += punkte;
        Ton.Spiele("muenze");
        Destroy(gameObject);
    }
}`), 'Punkte'],
  ['Ziel', 'Ziel', 'Kommt der Spieler hier an, ist das Spiel gewonnen', T(`
public class Ziel : MonoBehaviour
{
    public string text = "Geschafft!";

    void OnTriggerEnter2D(Collider2D c)
    {
        if (c.CompareTag("Player"))
        {
            Nachricht.Zeige(text);
            Ton.Spiele("sieg");
            Time.timeScale = 0;   // Zeit anhalten
        }
    }
}`)],
].map(([name, titel, info, code, braucht]) => ({ name, titel, info, code, braucht }));
export const baustein = (n) => BAUSTEINE.find((b) => b.name === n);

// „public float tempo = 5;“ → Regler. Wie in Unity zählen nur einfache Typen.
export function felder(code) {
  const out = [], rein = code.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of rein.matchAll(/^[ \t]*(?:\[SerializeField\][ \t]*)?public[ \t]+(float|int|bool|string|GameObject|Sprite)[ \t]+(\w+)[ \t]*(?:=[ \t]*([^;\n]+))?;/gm)) {
    const [, typ, name, roh] = m; let w = (roh || '').trim();
    if (typ === 'float' || typ === 'int') w = Number(w.replace(/f$/i, '')) || 0; else if (typ === 'bool') w = w === 'true'; else if (typ === 'string') w = (w.match(/^"(.*)"$/) || [])[1] || ''; else w = null;
    out.push({ typ, name, w });
  }
  return out;
}
const UMLAUT = { spruenge: 'sprünge', hoehe: 'höhe', groesse: 'größe', staerke: 'stärke', schuesse: 'schüsse', muenzen: 'münzen', gefaehrlich: 'gefährlich' };
export const lesbar = (n) => { const s = n.replace(/([a-zäöü])([A-Z])/g, '$1 $2').toLowerCase().replace(/\w+/g, (w) => UMLAUT[w] || w); return s[0].toUpperCase() + s.slice(1); };
export const NEUES_SKRIPT = (n) => `using UnityEngine;

public class ${n} : MonoBehaviour
{
    public float tempo = 3;

    // Start läuft einmal, wenn das Spiel beginnt
    void Start()
    {

    }

    // Update läuft bei jedem Bild, etwa 60-mal pro Sekunde
    void Update()
    {

    }
}
`;
