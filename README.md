# Babe Organizer

Eigenes Verwaltungs-Tool für Profile von babepedia.com – läuft komplett im Browser auf GitHub Pages.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html`, `style.css`, `app.js` | Das Tool (kommt ins GitHub-Repo) |
| `babepedia-organizer.user.js` | Tampermonkey-Skript (Version 13, basiert auf deinem Skript 12.2) |

## Einrichten

### 1. Repo und GitHub Pages
1. Auf github.com ein neues Repository anlegen, z. B. `babe-organizer` (öffentlich – GitHub Pages ist bei kostenlosen Konten nur für öffentliche Repos verfügbar).
2. `index.html`, `style.css` und `app.js` hochladen (*Add file → Upload files*). Das Userscript und diese README können mit rein, müssen aber nicht.
3. *Settings → Pages → Branch: `main` / Ordner `/ (root)` → Save*.
4. Nach ca. einer Minute ist das Tool erreichbar unter `https://DEIN-NAME.github.io/babe-organizer/`.

> Hinweis: Die Seite ist öffentlich aufrufbar, deine **Daten aber nicht** – die liegen nur im localStorage deines Browsers. Die Seite ist per `noindex` von Suchmaschinen ausgeschlossen.

### 2. Userscript
**Installieren / aktualisieren:** [babepedia-organizer.user.js](https://raw.githubusercontent.com/TheVizce/b-organizer/main/babepedia-organizer.user.js) öffnen – Tampermonkey bietet die Installation an. Danach prüft Tampermonkey selbst auf neue Versionen.

Manuell:
1. In Tampermonkey das alte Skript (12.2) deaktivieren.
2. `babepedia-organizer.user.js` als neues Skript einfügen.
3. `TOOL_URL` ist bereits auf `https://thevizce.github.io/b-organizer/` gesetzt.
4. Beim ersten Öffnen des Tools fragt Tampermonkey evtl. nach Erlaubnis – zulassen.

Ein alter Batch aus Version 12.2 wird automatisch übernommen.

## Benutzung

- **➕ Add** auf einer Profilseite oder **🚀 Auto Fetch All** auf einer Listenseite sammelt Profile wie bisher (inkl. Listen verschieben).
- **🗂️ Tool öffnen** öffnet das Tool – alle gesammelten Profile werden automatisch übernommen und der Batch geleert.
- Vorhandene Einträge werden über die Profil-URL erkannt und aktualisiert; die eigenen Felder **Favorite, My Rating, Tags, Notes** bleiben erhalten.
- Im Tool: **＋ Neuer Eintrag** legt eigene Einträge an, ein Klick auf eine Karte öffnet die Details mit *Bearbeiten* / *Löschen*.
- **Meine Bewertung**: in der Detailansicht direkt per Klick (1–10) vergeben. Sie wird mit deinem **User Rating** auf Babepedia verglichen (✓ gleich / Abweichung). Filter „Bewertung“ und Sortierung „Größte Abweichung“ helfen beim Abgleich.
- **Daten → Importieren** liest CSV-Dateien des alten Skripts oder JSON-Backups (auch per Drag & Drop).
- **Daten → Backup exportieren** sichert alles als JSON – regelmäßig machen, und für den Umzug auf ein anderes Gerät nutzen.
- **Daten → Als CSV exportieren** erzeugt eine CSV im bisherigen Notion-Format (plus eigene Felder).

## An Image Ranker senden
- **🏆 An Ranker** in der Detailansicht (ein Eintrag) oder in der Werkzeugleiste (alle gerade angezeigten Einträge).
- Im Dialog: **Reiter** im Ranker wählen (oder neu anlegen), **Bild** wählen (bei mehreren Einträgen: Titelbild, Antippen wechselt zum nächsten), **Eigenschaften** ankreuzen, die im Ranker angelegt werden (exakt / mehrfach / Zahl, Name änderbar). Reiter und Auswahl werden gemerkt.
- **Abgleich prüfen (Schritt 2):** Vor dem Senden vergleicht der Babe Organizer die Einträge mit den Bildern des Reiters (nur lesend):
  - *Automatisch* – genau ein Ranker-Bild hat denselben Babepedia-Profil-Link → wird verknüpft.
  - *Bitte prüfen* – nur der Name passt oder mehrere Bilder haben denselben Link → **keine Vorauswahl**, du tippst das richtige Bild an (sonst übersprungen).
  - *Kein Treffer* – von Hand suchen (Name, mit Vorschaubildern), überspringen oder neu anlegen.
  - *Bereits verknüpft* – wird nur aktualisiert.
- **Geburtsjahr:** eigene Eigenschaft, die nur die Jahreszahl aus „Born“ übernimmt (als Zahl).
- **Direktlink:** `/b-organizer/#e=<id>` öffnet einen Eintrag; der Image Ranker setzt diesen Link (Symbol „BO“) an jedes verknüpfte Bild.
- **Anderes Bild für den Ranker wählen:** Im Image Ranker in der Detailansicht „🖼️ Anderes Bild wählen“ → der Eintrag öffnet sich hier mit einer Hinweisleiste und dem Knopf „✔ Dieses Bild nehmen“ unter jedem Bild. Der Ranker tauscht nur das Bild, Elo, Duelle und Eigenschaften bleiben. (Babepedia-Bilder brauchen dafür das Userscript, sonst kommt nur ein Link an.)
- **Nur verknüpfen:** Häkchen in Schritt 1 – es werden keine neuen Bilder angelegt.
- Zusätzliche Sicherung im Ranker: Ein Bild mit demselben Profil-Link wird nie doppelt angelegt; ist der Link dort mehrdeutig, wird der Eintrag übersprungen.
- Übergabe über die gemeinsame IndexedDB `tool-transfer`; der Image Ranker übernimmt die Einträge beim nächsten Öffnen (oder sofort, wenn er offen ist). Ist ein Eintrag im Reiter schon vorhanden (Verknüpfung, gleiches Bild oder gleicher Link), werden nur Eigenschaften und Link aktualisiert – Bild, Elo und Duelle bleiben.
- Babepedia-Bilder holt das **Userscript (ab 14.2)** als Datei; ohne Userscript werden sie als Link angelegt. Eigene Bilder werden direkt übernommen.
- **Rückweg:** Auf PC/Laptop liest der Babe Organizer den Ranker (nur lesend) und zeigt **Tier · Score** auf der Karte und **Platz** in der Detailansicht (Klick öffnet das Bild im Ranker). Filter „im Image Ranker (Tool)“ und Sortierung „Image-Ranker-Score“. Der Stand wird im Eintrag (`_ranker`) gemerkt und synchronisiert, so ist er auch am Handy sichtbar.

## Änderungen in 14.2 (Userscript)
- Holt auf Anfrage des Tools Bilder von Babepedia bzw. dem Internet Archive für „An Image Ranker senden“.

## Änderungen am Userscript gegenüber 12.2
- Batch liegt jetzt im Tampermonkey-Speicher statt im localStorage von babepedia (nötig, damit das Tool ihn lesen kann).
- Neuer Button **🗂️ Tool öffnen** und automatische Übertragung auf der Tool-Seite.
- Listen-Logik richtet sich nach der Seite, auf der du bist (Anzeige über den Buttons):
  - **NEU-Liste** (ID 204346): geholte Profile werden nach GELISTET verschoben.
  - **GELISTET-Liste** (ID 157076): Profile werden nur geholt, die Listen bleiben unverändert.
  - **Profilseite** (➕ Add): Profil wird in GELISTET aufgenommen und aus NEU entfernt.
  - **Andere Seite**: Das Skript fragt nach.
- `LIST_AUCH_GELISTET` entfernt (war nicht definiert und ließ **🔄 Move Lists Only** abbrechen).

## Änderungen in 13.2
- User-Upload-Bilder werden jetzt erfasst (sie werden auf Babepedia erst beim Scrollen geladen und fehlten deshalb).
- Mehrseitige Listen: Seitenzahl kommt direkt aus der Paginierung, auch Seite 1 wird geholt, wenn du auf einer späteren Seite startest. Fehlgeschlagene Seiten werden ein zweites Mal versucht, und am Ende gibt es einen Abgleich mit „Total number of babes in this list“.
- Mehr Pausen und Wiederholungen bei „zu vielen Anfragen“ (HTTP 429/503).
- Flaggen für alle 241 Nationality-Werte von Babepedia (aus der erweiterten Suche) plus gängige Schreibvarianten.
- Doppelte Profile werden über die Profil-URL statt über den Namen erkannt.

## Änderungen in 13.4
- Neues Feld **Profession Category**: fasst die Professions zu 12 Bereichen zusammen (mehrere pro Person möglich). Das Tool berechnet es automatisch, auch für bereits importierte und selbst angelegte Einträge. Das Skript schreibt es zusätzlich in den CSV-Export.
- Unbekannte Professions werden über Wortregeln zugeordnet (z. B. alles mit „Sportswoman“ → Athletics & Sports, „… Model“ → Modeling), sonst „Sonstige“.
- Die Zuordnung steht im Code ganz oben in `PROFESSION_CATEGORIES` (in `app.js` und im Userscript) und lässt sich dort leicht anpassen.

## Änderungen in 13.5
- Profile, die beim Auto Fetch nicht geholt werden konnten, werden gespeichert. Der Button **↻ Fehlgeschlagene (n)** holt sie erneut (Shift+Klick zeigt die Liste in der Konsole bzw. leert sie).
- Seiten ohne Profil (z. B. Bot-Schutz oder abgelaufener Login) zählen jetzt als Fehler statt stillschweigend zu fehlen.

## Änderungen in 13.6
- Verschieben NEU → GELISTET ist jetzt abgesichert: Das Skript wertet die Antwort von Babepedia aus (`success: true`). Nur wenn das Hinzufügen zu GELISTET bestätigt ist, wird aus NEU entfernt. „Schon in GELISTET“ gilt als Erfolg.
- Schlägt das Verschieben fehl (z. B. ausgeloggt), bleibt das Profil in NEU und landet bei **↻ Fehlgeschlagene**. Bei **➕ Add** erscheint eine Meldung.

## Änderungen in 13.7 (Tool)
- Daten liegen jetzt in **IndexedDB** statt im localStorage. Der localStorage hat nur ca. 5 MB und wird von allen Seiten unter `deinname.github.io` gemeinsam genutzt – bei ~3700 Profilen war er voll („The quota has been exceeded“), auch für die anderen Tools.
- Alte Daten werden beim ersten Öffnen automatisch übernommen und danach aus dem localStorage entfernt.
- Die Übernahme vom Userscript wird erst bestätigt, wenn wirklich gespeichert wurde. Schlägt das Speichern fehl, bleiben die Profile im Userscript.
- Änderungen erscheinen sofort auch in anderen offenen Tabs des Tools.
- Unter *Daten → Anleitung* steht, wie viel Speicher belegt ist.

## Änderungen in 13.7 (Skript) / Tool
- Neues Attribut **In Ranker** (Image-Ranker = Babepedia-Liste „Ranker“, ID 172740).
- Abgleich: Ranker-Liste öffnen (nach Name sortiert) → **🏆 Ranker-Abgleich** → **🗂️ Tool öffnen**. Das Tool setzt „In Ranker“ für alle Einträge (ja/nein) und zeigt, welche Ranker-Profile im Tool fehlen.
- Filter „Ranker“, 🏆-Abzeichen auf der Karte, Chip in der Detailansicht, Spalte in der Tabelle.
- Den Abgleich einfach wiederholen, wenn sich die Ranker-Liste geändert hat.

## Änderungen in 13.8 (Skript)
- Skript liegt jetzt im Repo; Tampermonkey aktualisiert es automatisch über `@updateURL`.
- `TOOL_URL` fest auf `https://thevizce.github.io/b-organizer/` gesetzt, Skript läuft auf github.io nur noch auf dieser Seite.

## Änderungen in 13.9
- Fehlt das Hauptbild, wird automatisch ein anderes Bild (Bild 2–4 oder das erste User-Upload-Bild) als Cover genutzt. Lädt ein Bild nicht oder ist es nur eine Platzhalter-Grafik, probiert das Tool das nächste.
- Skript: Bei Profilen ohne Foto speichert Babepedia statt Bildern „Foto hochladen“-Links (`/uploadphotos/…`). Diese werden nicht mehr als Image 2–4 übernommen. Bereits gespeicherte Einträge mit solchen Links zeigt das Tool trotzdem korrekt an.

## Änderungen in 14.0
- **Measurements** werden immer in **cm** gespeichert und angezeigt (Format Brust-Taille-Hüfte, `xx-xx-xx`).
- Im Bearbeiten-Formular gibt es neben dem Feld eine Auswahl **cm / inch**. Bei „inch“ wird beim Speichern in cm umgerechnet und gerundet; der Hinweis darunter zeigt das Ergebnis schon beim Tippen.
- Bereits gespeicherte Werte in Inch (Brustweite unter 60) rechnet das Tool beim Laden automatisch in cm um.
- Skript: erkennt die Einheit auf Babepedia (in/cm) und speichert immer cm.

## Änderungen in 14.1 (Tool)
- **Eigene Bilder**: Im Bearbeiten-Formular unter „Bilder“ lassen sich Bilddateien hochladen (Auswahl oder Drag & Drop), z. B. für gelöschte Profile. Sie werden auf max. 1600 px verkleinert und nur in diesem Browser (IndexedDB) gespeichert – nicht im Repo.
- Mit ★ ein Bild als **Cover** festlegen – im Formular für eigene Bilder, in der Detailansicht für jedes Bild. Ohne Festlegung gilt das erste verfügbare Bild.
- Das JSON-Backup enthält die eigenen Bilder (Version 2) und stellt sie beim Import wieder her. Der CSV-Export enthält sie nicht.
- Ungespeicherte Uploads werden beim Abbrechen verworfen, entfernte Bilder und Bilder gelöschter Einträge werden mitgelöscht.

## Änderungen in 14.2 (Tool) – Performance
- Karten/Tabellenzeilen werden in Etappen erzeugt (60 Stück) und beim Scrollen nachgeladen, statt alle ~3700 auf einmal.
- Karten, Tabelle und Bilder-Raster laden Babepedias kleine Vorschaubilder (`_thumb3` bzw. `user-uploads-thumbs`) statt der großen Originale; groß nur in der Detail-Ansicht/Lightbox. Fehlt ein Vorschaubild, wird automatisch das große genommen.
- Sortierung berechnet die Schlüssel nur einmal pro Eintrag; Suche wartet kurz, bis man zu tippen aufhört.
- Favorit/Bewertung aktualisieren nur die betroffene Karte (Scrollposition bleibt), schnelle Änderungen werden zu einem Speichervorgang gebündelt.

## Änderungen in 14.3 – Internet Archive
- Archivierte Babepedia-Profile (`https://web.archive.org/web/<Zeitstempel>/https://www.babepedia.com/babe/<Name>`) lassen sich übernehmen: Seite öffnen → **➕ Aus Archiv übernehmen** → **🗂️ Tool öffnen**.
- Bilder werden als Archiv-Adressen gespeichert (bei gelöschten Profilen gibt es die Originale nicht mehr); Profil-URL bleibt die Babepedia-Adresse, damit vorhandene Einträge erkannt werden.
- Neues Feld **Archive URL**; im Tool als Link „🏛️ Internet Archive“ und Chip „aus dem Archiv“.
- Im Archiv-Modus werden keine Babepedia-Listen verändert; „User Rating“ wird nicht übernommen.
- Sehr alte Archiv-Kopien mit anderem Seitenaufbau werden evtl. nicht erkannt – dann erscheint eine Meldung.

## Änderungen in 14.4 (Tool) / 14.3 (Skript)
- Neues Feld **Thronly** (Link) bei den Links; im Formular als URL-Feld. Das Skript übernimmt Thronly-Links, falls Babepedia sie im Profil anzeigt.
- Filter **Fehlende Werte**: Einträge, denen Profession, Nationality, Hair Color, Born oder Bra/Cup fehlt (einzeln oder „irgendeiner“) – die Felder, die auch der Image Ranker nutzt. In der Detailansicht zeigt ein Chip „⚠ fehlt: …“, was fehlt.

## Änderungen in 14.5 (Tool) / 14.4 (Skript) – umbenannte Profile
- Neues Feld **Babe ID** (feste Babepedia-Nummer, ändert sich beim Umbenennen nicht). Das Skript speichert sie mit; das Tool ordnet zuerst darüber zu.
- Bei Einträgen ohne Babe ID erkennt das Tool umbenannte Profile über den alten Namen im AKA bzw. eine andere Schreibweise der URL und **fragt nach**, ob der vorhandene Eintrag aktualisiert werden soll.
- Gibt es schon beide Einträge, bietet es an, sie **zusammenzuführen**: Der ältere Eintrag bleibt (ID, Notizen, Bewertungen, Ranker-Verknüpfung), bekommt die neuen Daten; das Duplikat wird entfernt.
- Beim Einlesen von Backups gibt es keine Rückfragen (Einträge werden über ihre ID zugeordnet).

## Änderungen in 14.6 (Tool) / 14.5 (Skript) – Umbenennungen nur noch mit Beleg
- Umbenannte Profile werden nicht mehr über die weiteren Namen (AKA) geraten. Das Tool lässt das Skript prüfen, wohin die alte Babepedia-Adresse heute führt: nur bei Weiterleitung auf die neue Adresse oder gleicher Babe ID gilt es als dasselbe Profil.
- Bestätigte Umbenennung: vorhandener Eintrag wird ohne Rückfrage aktualisiert. Gibt es schon ein Duplikat, wird vor dem Zusammenführen gefragt.
- Ohne Skript (z. B. Datei-Import) wird nichts zusammengeführt.

## Änderungen in 14.7 (Tool) – Bild im Filter „Fehlende Werte“
- Neuer Wert **Bild**: fehlt, wenn ein Eintrag kein Bild hat oder keines davon lädt. Das Tool merkt sich das lokal (IndexedDB `bp-organizer`, Schlüssel `imgcheck`, nicht im Sync) – beim Anschauen nebenbei und über einen Prüflauf, der beim Wählen eines Bild-Filters automatisch für ungeprüfte Einträge startet (Fortschritt unten, abbrechbar). Ändern sich die Bilder eines Eintrags, wird neu geprüft. *Daten → Alle Bilder neu prüfen* prüft alles erneut.
- Filter erweitert: **„fehlt: X“** (X fehlt, andere evtl. auch) und **„nur X fehlt“** (alle anderen Werte vorhanden).
- **An Ranker senden**: Für neu angelegte Ranker-Bilder wird ein Bild gesucht, das wirklich lädt – zuerst das gewählte, dann die übrigen Bilder des Eintrags, zuletzt die Vorschaubilder. Lädt bei einem Eintrag gar nichts, fragt das Tool vor dem Senden, ob diese Einträge weggelassen oder ohne Bild angelegt werden sollen (vorher wurde still ein toter Link angelegt).

## Änderungen in 14.8 (Tool) – Doppel-Einträge und eigene Ansicht
- Umbenennungen werden auch erkannt, wenn der alte Name einen Zusatz in Klammern hatte (z. B. `Ariadna_Majewska_(Ari_Maj)` → `Ariadna_Majewska`). Bestätigt wird weiterhin nur über Babepedia (Weiterleitung oder gleiche Babe ID).
- **Daten → Doppel-Einträge suchen**: prüft bereits vorhandene Paare über das Skript und bietet pro bestätigtem Paar „Zusammenführen“ an. Es bleibt der ältere bzw. im Ranker verknüpfte Eintrag (ID, eigene Felder, Ranker-Verknüpfung); die Babepedia-Daten kommen von der aktuellen Profiladresse.
- **⚙︎ Ansicht**: Angaben unter dem Namen auf den Kacheln (Reihenfolge = Klick-Reihenfolge), Abzeichen auf dem Bild, sichtbare Filter und zusätzliche Filter (z. B. Ethnicity, Geburtsjahr, Tattoos – mit allen vorkommenden Werten und „leer“) selbst wählen. Gespeichert pro Gerät im localStorage (`bp-organizer-ui`), nicht im Sync.

## Änderungen in 14.9 (Tool) – Tippfehler-Umbenennungen, Babepedia schonen
- Umbenennungen mit korrigiertem Tippfehler werden erkannt (z. B. `Grace_Bhattaria` → `Grace_Bhattarai`: vertauschte, fehlende oder falsche Buchstaben). Kandidaten mit unterschiedlichem Geburtsdatum werden gar nicht erst geprüft; bestätigt wird weiter nur über Babepedia.
- Prüfungen bei Babepedia: höchstens ein Abruf alle 2,5 s, jede Adresse nur einmal pro Sitzung, bei bekannten Babe IDs gar kein Abruf. Meldet Babepedia eine Sperre (429 / Cloudflare 1015, 403, 503), pausieren alle Prüfungen 30 Minuten und die Doppel-Suche bricht mit Hinweis ab.

## Änderungen in 14.10 (Tool) – Limit beim Senden an den Ranker
- **🏆 An Ranker** hat ein einstellbares Limit („Höchstens N Einträge, die noch nicht im Ranker sind“). Es gilt in der aktuellen Sortierung; schon verknüpfte Einträge zählen nicht mit. Der Rest steht unter „⏸ Später“ und kommt beim nächsten Senden dran. Das Limit wird gemerkt (leer = alle).
- Einträge aus einem Auftrag, den der Image Ranker noch nicht abgeholt hat, werden nicht noch einmal gesendet („⏳ Schon gesendet, wartet auf den Ranker“). So entstehen keine Doppelten, wenn du mehrmals hintereinander sendest, ohne den Ranker zu öffnen.

## Änderungen in 14.11 (Tool) – Ranker nur über die Verknüpfung
- Filter „Ranker“ und 🏆-Anzeige (Kachel, Tabelle) richten sich nur noch nach der Verknüpfung mit dem Image Ranker. Die Optionen zur Babepedia-Liste sind weg.
- Das Feld „In Ranker“ wird nicht mehr angezeigt oder bearbeitet. Die Werte bleiben in den Daten (Backup, Sync, CSV) erhalten.

## Änderungen in 14.12 (Tool) – Statistik
- Neue Ansicht **📊 Statistik** (neben Karten/Tabelle): Kennzahlen (Favoriten, im Ranker, aktiv, Ø Alter/Größe/Ratings), Häufigkeit aller Eigenschaften (Nationalität, Bereich, Professions, Haare, Augen, Figur, Ethnicity, Cup, Boobs, Sexuality, Tattoos, Piercings, Tags, Geburtsland/-ort …), Verteilungen (Alter, Geburtsjahrzehnt, Größe, Gewicht, Ratings), Ranker-Tiers und wie vollständig die Felder ausgefüllt sind.
- Gilt immer für die aktuell gefilterte Liste. Ein Klick auf eine Zeile filtert die Liste danach (Chip in der Leiste, ✕ entfernt ihn).

## Änderungen in 14.13 (Tool) – Blättern und Wischen
- **Detailansicht:** ‹ › oben (mit „3 / 120“), Pfeiltasten ← → oder seitlich wischen wechseln zum vorherigen/nächsten Eintrag der aktuellen Liste (Filter und Sortierung gelten).
- **Bild-Betrachter:** Klick aufs Titelbild oder ein Bild im Raster öffnet alle Bilder groß. ← → / seitlich wischen = nächstes Bild; nach dem letzten Bild geht es mit dem nächsten Eintrag weiter (Einträge ohne Bilder werden übersprungen). ↑ ↓ / „⏮ Eintrag“ „Eintrag ⏭“ / nach oben wischen = Eintrag wechseln, nach unten wischen oder Esc = schließen, Doppelklick/Doppeltipp = Zoom. Der Name oben öffnet die Details.
- **🖼 Blättern** in der Leiste startet den Betrachter mit der ganzen aktuellen Liste.

## Änderungen in 14.14 (Tool) – Zufall und Tastenkürzel
- **🎲 Zufall** in der Leiste (oder Taste `Z`): öffnet einen zufälligen Eintrag aus der aktuell gefilterten Liste. In der Detailansicht holt 🎲 bzw. `Z` den nächsten zufälligen, im Bild-Betrachter springt `Z` zu einem zufälligen Eintrag.
- Sortierung **🎲 Zufällige Reihenfolge**: mischt die Liste (erneut wählen = neu mischen); Blättern und Bild-Betrachter folgen dieser Reihenfolge.
- Tastenkürzel (Übersicht mit `?` oder *Daten → Tastenkürzel & Gesten*): `/` Suche, `B` Bilder blättern, `N` neuer Eintrag; im Detail `F` Favorit, `1`–`9`/`0` Bewertung, `Entf` Bewertung löschen, `E` bearbeiten, Leertaste Bilder.

## Änderungen in 14.15 (Tool) – Aktualisierungen prüfen
- Holt das Skript Profile, die schon im Tool sind, werden Änderungen nicht mehr direkt geschrieben. Das Fenster **Aktualisierungen prüfen** zeigt pro Eintrag alt → neu (Bilder als Vorschau +/−). Felder per Häkchen wählen, dann **Übernehmen** oder **Ablehnen** – einzeln oder alle auf einmal.
- Nicht Entschiedenes bleibt offen (Knopf **⟳ Änderungen (n)** oben). Abgelehnte Werte werden gemerkt und erst wieder angeboten, wenn Babepedia etwas anderes liefert.
- Rank, Highest Rank, Votes, Global Rating, Peakdays und Scraped At werden standardmäßig direkt übernommen (abschaltbar), eine bisher leere Babe ID immer; schon offene Änderungen an diesen Feldern werden beim Öffnen des Tools nachgetragen. Mit „Künftig nicht mehr fragen“ geht alles wieder direkt rein. Neue Einträge, Backups (JSON mit `_id`) und bestätigte Umbenennungen werden weiterhin direkt übernommen.
- Speicher: zwei neue Schlüssel in der eigenen IndexedDB `bp-organizer` (`pending-updates`, `rejected-updates`), nur auf diesem Gerät, nicht im Sync.

## Änderungen in 14.16 (Tool) – Ranker veraltet
- Das Tool vergleicht bei verknüpften Einträgen die Eigenschaften, die du beim Senden pro Ranker-Reiter gewählt hast, mit den Werten im Image Ranker (nur lesend). Weichen sie ab, erscheint **⟳ Ranker** auf der Kachel und in der Detailansicht „Im Ranker veraltet: … – nochmal senden“ (Klick öffnet das Senden).
- Filter **Ranker → ⟳ im Ranker veraltet** zeigt alle betroffenen; danach **🏆 An Ranker** für die ganze Liste. Nach dem Übernehmen im Ranker verschwindet die Markierung von selbst.
- Funktioniert auf dem Gerät, auf dem der Image Ranker läuft und von dem aus gesendet wurde (dort liegt die Feldauswahl). Kein neuer Speicher.

## Änderungen in 14.10 (Skript) / Tool – Ranker-Liste auf Babepedia entfällt
- Der Knopf **🏆 Ranker-Abgleich** und die Übergabe der Babepedia-Liste „Ranker“ (ID 172740) ans Tool sind entfernt. Ob ein Eintrag im Image Ranker ist, kommt nur noch aus der Verknüpfung im Tool.
- Die Liste selbst wird vom Skript weiter erkannt und beim Holen nicht verändert. Das alte Feld „In Ranker“ bleibt in den Daten, wird aber nirgends mehr gesetzt oder angezeigt.

## Änderungen in 14.11 (Skript) – aufgeräumt
- Entfernt: **🗑️ Clear Batch**, **📥 Download CSV**, **📋 Copy Babe Links** und **🔄 Move Lists Only**. Die Profile gehen direkt ins Tool (CSV-Export gibt es dort unter *Daten*), Auto Fetch verschiebt NEU → GELISTET selbst.
- Notfall statt Clear Batch: **Shift+Klick auf „🗂️ Tool öffnen“** verwirft die gesammelten Profile (mit Rückfrage).
- **📋 Alle Links kopieren** erscheint jetzt auf allen Kachel-Seiten (Top 100, Suche …) neben „🆕 Neue Links kopieren“.

## Änderungen in 14.13 (Skript) / Tool – rollierendes Update
- Neuer Knopf **🔁 Update (älteste)**: holt nur die N Profile neu, die im Tool am längsten nicht aktualisiert wurden (nach *Scraped At*; Anzahl wählbar, Standard 300, wird gemerkt). Listen werden dabei nicht verändert. So ist nach einigen Läufen alles einmal aktuell, ohne stundenlangen Komplett-Fetch.
- Den Stand bekommt das Skript vom Tool (beim Öffnen und nach jeder Übernahme). Was das Skript selbst geholt hat, merkt es sich zusätzlich, damit zwei Läufe hintereinander nicht dieselben Profile holen – auch wenn das Tool dazwischen nicht geöffnet war. Profile, die nur im Internet Archive liegen, sind ausgenommen.
- Auto Fetch und Update versuchen Fehlschläge am Ende nach einer Minute Pause einmal erneut und fragen dann „Jetzt ins Tool übernehmen?“ (öffnet das Tool direkt).

## Änderungen in 14.17 (Tool) – UK-Landesteile → British
- Nationalitäten „English“, „Scottish“, „Welsh“ und „Northern Irish“ werden zu „British“ zusammengelegt (Babepedia nutzt British teils synonym; „Irish“ bleibt): vorhandene Einträge beim ersten Öffnen (wird gespeichert und synchronisiert), neue und aktualisierte Profile beim Übernehmen. Doppelte („British, English“) werden zu einem Wert. Die Zuordnung steht in `NAT_MERGE` in `app.js`.
- Das Skript bleibt unverändert: alles, was ins Tool kommt, läuft durch dieselbe Umstellung, und „Aktualisierungen prüfen“ zeigt dadurch kein English → British als Änderung.

## Änderungen in 14.18 (Tool) – Nationalität mit Flagge an den Ranker
- Beim Senden an den Image Ranker wird die Nationalität immer als „Flagge Name“ geschickt (z. B. „🇬🇧 British“), auch wenn sie im Tool von Hand ohne Flagge eingetragen wurde. Vorher landete „British“ im Ranker als eigener Auswahlwert neben „🇬🇧 British“.

## Änderungen in 14.15 (Skript) / Tool – Measurements und Bra/Cup sauber
- Measurements mit unbekannten Teilen („?–68.6–81.3 cm (B–W–H) · WHR 0.84“) werden als „?-69-81“ gespeichert; nur „?“ ergibt ein leeres Feld.
- Bra/Cup mit Zusatz in Klammern („F (32F US / 70H JP)“, „D (old cup size: B)“) wird auf den Cup gekürzt.
- Vorhandene Einträge stellt das Tool beim nächsten Öffnen um und speichert sie.

## Änderungen in 14.19 (Tool) – Weltkarte
- In der **📊 Statistik** oben eine Weltkarte: Länder nach Häufigkeit eingefärbt, umschaltbar **Nationalität / Geburtsland** (Land aus „Stadt, Region, Land“ der Birthplace) und Ausschnitte Welt, Europa, Nord-/Südamerika, Afrika, Asien. Kleine Länder als Punkt. Land antippen → Anzahl und „Liste zeigen“ (filtert die Liste). Gilt wie die übrige Statistik für die gefilterte Liste.
- Kartendaten: `world.json` (Natural Earth 1:50m, gemeinfrei, vorab vereinfacht, ~180 KB, wird erst beim Öffnen der Statistik geladen). Keine externen Bibliotheken.

## Änderungen in 14.20 (Tool) – Bewertung nach Kategorien
- Neue eigene Felder (werden synchronisiert, nie von Babepedia überschrieben): **Face Score** (inkl. Haare), **Body Score**, **Hot Score**, **Cute Score** (je 1–5, halbe Schritte) und **Sympathy Score** (Leitfaden – Bekannt: 5 sehr · 4 eher sympathisch · 3 durchschnittlich · 2 eher · 1 sehr unsympathisch; Unbekannt: 3 wirkt eher sympathisch · 2,5 wirkt durchschnittlich · 2 wirkt eher unsympathisch; leer zählt als 2,5).
- Gesamt = (2·Gesicht + 2·Body + max(Hot, Cute) + 0,1·min(Hot, Cute) + 1,5·Sympathie) / 6,5. **Score** (1–10 mit Nachkomma): Gesamt 3 = 7, darüber +2 je Punkt (ab 4,5 = 10), darunter −3 je Punkt (1 = 1); **My Rating** = gerundeter Score, sobald Gesicht, Body und Hot oder Cute bewertet sind. Die bisherige My Rating wird beim ersten Berechnen als **My Rating (old)** aufgehoben.
- Detailansicht: Knopfreihen pro Kategorie mit Ergebnis und Vergleich zu Babepedia. **⭐ Bewerten** (Taste `R`): Eintrag für Eintrag mit großem Bild; `1`–`5` setzt die markierte Kategorie und springt weiter, `.` = +½, `↑`/`↓` oder `G B H C S` = Kategorie, `←`/`→` = Bild, `Enter` = nächster Eintrag.
- Filter „Bewertung“: nach Kategorien bewertet / noch nicht / Note ≠ Babepedia. Sortierung „★ Score“. Statistik: Verteilungen je Kategorie und Vergleich mit Babepedia. Die Kategorien lassen sich auch als Kachel-Angabe, Zusatzfilter und Ranker-Eigenschaft wählen.
- Bewertungsmodus mit **Vergleich**: Unter den Kategorien stehen die Einträge, die in der markierten Kategorie denselben Wert haben (Knöpfe für die anderen vergebenen Werte, bis zu 12 Vorschaubilder). Antippen zeigt deren Bild groß; erneutes Antippen des Bildes zurück.

## Änderungen in 14.21 (Tool) – Noten klar benannt, Kacheln
- Vier Noten mit festen Namen: **Babepedia Ø** (Durchschnitt aller Nutzer, Feld `Global Rating`), **Meine Babepedia-Note** (`User Rating`), **🏆 Ranker-Score** (aus dem Image Ranker) und **♥ Tool-Note** (aus den Kategorien, Feld `Score`; gerundet in `My Rating`). Die Feldnamen in den Daten bleiben englisch.
- Die direkte Bewertung 1–10 ohne Kategorien ist entfernt. Vorhandene direkte Werte wurden als „Alte eigene Note“ (`My Rating (old)`) aufgehoben. In der Detailansicht öffnet `R` den Bewertungsmodus für den Eintrag.
- ⚙︎ Ansicht: Kategorien einzeln oder kompakt („G4½ B4 H4 C3 S2½“) als Kachel-Angabe, Kachelgröße klein/mittel/groß, Bildausschnitt oben, „nur Bilder“.

## Änderungen in 14.16 (Skript) / Tool – gelöschte Babepedia-Profile
- Antwortet Babepedia mit 404/410 oder leitet ein Profil auf eine Nicht-Profilseite um, meldet das Skript das Profil als gelöscht (kein Fehlschlag, keine 5 Wiederholungen). Das Tool setzt **Babepedia-Profil gelöscht** (`Profile Deleted`) und **Gelöscht festgestellt am** (`Deleted Since`).
- Status je Eintrag: Profil vorhanden · nur im Internet Archive · gelöscht – Archiv vorhanden · gelöscht – kein Archiv. Filter **Profil-Status**, Abzeichen ⚠︎/🏛️ auf der Kachel, Hinweis in der Detailansicht, Statistik.
- Gelöschte Profile bietet das rollierende Update nicht mehr an. Taucht ein Profil wieder auf (erfolgreich geholt), wird der Status automatisch zurückgesetzt. Von Hand: Bearbeiten → Babepedia → „Babepedia-Profil gelöscht“.
- Bewertungsmodus: **Notizen** (Feld „Notes“) direkt bearbeiten, speichert automatisch; Taste `N` springt ins Feld, `Esc` wieder heraus. In der Detailansicht startet **⭐ Bewertungsmodus** (oder `R`) beim aktuellen Eintrag und blättert durch die ganze aktuelle Liste; beim Beenden geht es zur Detailansicht des zuletzt bewerteten Eintrags zurück.
- **Daten → Kategorien-Bewertungen zurücksetzen…** löscht nach zweifacher Rückfrage Gesicht, Body, Hot, Cute, Sympathie und die Tool-Note bei allen Einträgen. Notizen, alte eigene Note und Babepedia-Werte bleiben.
- Bewertungsmodus, Vergleich überarbeitet: Ziffern setzen den Wert und **bleiben in der Kategorie** (Weiterspringen per Häkchen „Ziffer springt weiter“). `+`/`−` ändern den Wert um eine Stufe. Der Vergleich zeigt drei Reihen – **▲ darüber · = gleich · ▼ darunter** – jeweils mit den nächstliegenden vergebenen Werten; Maus über einer Zahl zeigt die Vorschau für diesen Wert, Klick auf ▲/▼ setzt ihn.
- Bild-Betrachter: Die Eintrag-Knöpfe sitzen rechts, der Bereich unten links bleibt für das ☁︎/⌂-Feld des Syncs frei (auch im Bewertungsmodus am Handy). Neu: **☆ Als Kachelbild** (oder Taste `K`) setzt das gerade gezeigte Bild als Cover.

## Änderungen in 14.17 (Skript) / Tool – Weiterleitungen und Zusammenführen von Hand
- Leitet eine Profiladresse beim Holen auf ein anderes Profil weiter (umbenannt oder von Babepedia zusammengelegt, auch mit anderer Babe ID), speichert das Skript die neue Adresse und schickt die alte mit. Das Tool führt den alten Eintrag dann mit dem neuen zusammen (Rückfrage, wenn beide existieren) bzw. stellt ihn auf die neue Adresse um. Das rollierende Update findet so nach und nach alle solchen Fälle.
- Verschiedene Babe IDs schließen eine Weiterleitung nicht mehr aus (Erkennung beim Import und „Doppel-Einträge suchen“).
- Detailansicht: **⇄ Zusammenführen** – anderen Eintrag suchen, wählen, welcher bleibt (ID, Ranker-Verknüpfung, eigene Angaben) und von welchem die Babepedia-Adresse/-Daten kommen.
- Fix: Beim Übernehmen bekannter Profile prüfte das Tool für jedes Profil mögliche Umbenennungen bei Babepedia (ein Abruf alle 2,5 s) – große Übernahmen dauerten dadurch Stunden und wurden oft vorher abgebrochen. Jetzt nur noch für neue Profile; ~4200 bekannte Profile sind in wenigen Sekunden übernommen.
- 14.18 (Skript): Die Abfrage bei **🔁 Update (älteste)** nennt zurückgestellte Profile mit Grund – im Tool älter, aber zuletzt fehlgeschlagen (→ ↻ Fehlgeschlagene), schon geholt und wartend (→ Tool öffnen) oder geholt, aber im Tool noch nicht aktualisiert. „Als Nächstes dran“ zeigt den Stand des ersten Profils, das jetzt geholt wird.
- Tool: Übernahmen vom Skript laufen tabübergreifend nacheinander (Web Locks) und starten mit dem frischen Stand aus der Datenbank. Wird der Stand während einer Übernahme ersetzt (Cloud-Sync, Speichern in einem anderen Tab), werden die Ergebnisse in den neuen Stand eingearbeitet statt verloren zu gehen.
- 14.19 (Skript): Profile, die geholt wurden, deren Übernahme im Tool aber verloren ging (Tool meldet danach weiter den alten Stand), reiht das rollierende Update automatisch wieder ein.

## Änderungen in 14.20 (Skript) / Tool – Update-Rhythmus und Erinnerung
- **Daten → Update-Rhythmus…**: „jedes Profil spätestens alle N Tage“ (Standard 90) und „höchstens M pro Lauf“ (Standard 150). Daraus ergibt sich die Wochenmenge (aktive Profile · 7 / N).
- Das Tool erinnert mit einem Hinweis oben, wenn Profile überfällig sind oder in den letzten 7 Tagen weniger als die Wochenmenge geholt wurde – höchstens einmal pro Tag („Heute ausblenden“ möglich). Es wird immer mindestens die Wochenmenge der ältesten empfohlen, auch wenn sie noch nicht fällig sind; so verteilt sich ein großer gleich alter Block von selbst über die Wochen.
- Das Skript bekommt den Plan vom Tool: Der Knopf zeigt „🔁 Update · N fällig“ (hervorgehoben), die Abfrage schlägt genau diese Zahl vor und nennt Rhythmus und Stand.

## Änderungen in 14.21 (Skript) / Tool – Archiv-Einträge = gelöschtes Profil
- Ein Profil aus dem Internet Archive bedeutet immer: Es gab ein Babepedia-Profil, und es ist gelöscht. Das Tool setzt beim Übernehmen deshalb automatisch „Auf Babepedia gelöscht“; Profil-Adresse ist die Original-Adresse auf Babepedia, die Archiv-Kopie steht unter „Archiv-Adresse“.
- Der Status „nur im Internet Archive“ entfällt. Ältere Einträge mit Archiv-Adresse als Profil-Adresse werden einmalig umgestellt; Einträge mit Archiv-Adresse werden einmalig als gelöscht markiert (Status „gelöscht – Archiv vorhanden“).
- Gelöschte Profile bleiben aus dem rollierenden Update draußen. Holt man so ein Profil doch wieder erfolgreich live von Babepedia, wird der Gelöscht-Haken wie bisher zurückgenommen.

## Änderungen in 14.22 (Skript) / Tool – Archiv-Datum, Rank 0, Filter
- Archiv-Einträge: „Zuletzt von Babepedia geholt“ ist das Datum der Archiv-Kopie (aus der Archiv-Adresse, z. B. `/web/20260706…` → 06.07.2026). Bestehende gelöschte Einträge mit Archiv-Adresse werden einmalig umgestellt.
- „Rank 0“ ist ein Fehler auf Babepedia: Das Skript holt in dem Fall den aktuellen Rank aus der Ranking-Grafik (`/rankinggraph/<ID>`), sonst bleibt er leer. Das Tool entfernt gespeicherte Rank-/Highest-Rank-Werte „0“.
- 14.23: Rank-Erkennung an den Aufbau der Ranking-Grafik angepasst („Current rank: #…“, „Highest rank: #…“); fehlt auf der Profilseite der Link dorthin, wird die Grafik bei „Rank 0“ über die Babe ID geholt.
- Zusatzfilter Tool-Note und Babepedia Ø fassen die Werte in ganze Stufen zusammen (z. B. 8,0–8,9).
- Sortierung nach Alter und Größe entfernt.

## Änderungen in 14.24 (Skript) / Tool – Babepedia-Noten angleichen
- **Daten → Babepedia-Noten angleichen…**: Für die angezeigten Einträge (Filter und Sortierung zählen), bei denen „Meine Babepedia-Note“ von der gerundeten Tool-Note abweicht, trägt das Skript die Tool-Note auf Babepedia ein (`ajax-vote-profile.php`, mit deinem Login, ein Profil alle 3 s, Limit pro Lauf). Vorher Vorschau „jetzt → neu“, währenddessen Protokoll und „Anhalten“. Nur Einträge mit Tool-Note, Babe ID und vorhandenem Profil.
- Bei Sperre durch Babepedia (429/403/503) oder drei Fehlschlägen am Anfang wird abgebrochen. Erfolgreiche Noten übernimmt das Tool sofort als „Meine Babepedia-Note“.
- 14.25: Von der Tool-Seite aus nahm Babepedia die Stimme nicht an (Antwort 200, Note unverändert). Jetzt öffnet das Skript einen Babepedia-Tab im Hintergrund (`?bpvote=1`), der wie die Seite selbst abstimmt und sich danach schließt. Die ersten drei und dann jedes zehnte Profil werden auf Babepedia nachgelesen; stimmt die Note nicht, gilt es als fehlgeschlagen.
- 14.26: Neuer Ablauf: Das Tool übergibt die ganze Liste als Auftrag, das Skript öffnet einen sichtbaren Babepedia-Tab, der sie mit Fortschrittsfenster (inkl. „Anhalten“) abarbeitet und sich danach schließt. Der Fortschritt erscheint live im Tool; war das Tool zwischendurch zu, werden die Ergebnisse beim nächsten Öffnen übernommen.
- 14.27: Der Babepedia-Tab startet auch, wenn Babepedia die Adresse `?bpvote=1` wegleitet (Start-Markierung im Skript-Speicher, 90 s gültig). Offene Aufträge lassen sich auf jeder Babepedia-Seite über „⭐ Noten-Auftrag fortsetzen“ weiterführen; Fehler werden als Meldung angezeigt.
- 14.28: Reddit-Links aus den Social-Icons werden ins neue Feld „Reddit“ übernommen.

## Tool – Kachelbild geprüft
- Neues eigenes Feld **„Kachelbild geprüft“** (`Cover Checked`, ja/nein). Wird ein anderes Bild als Kachelbild gesetzt, gilt es automatisch als geprüft. Passt das vorhandene Bild, markiert man es mit **K** (Bewerten, Durchblättern) bzw. dem Knopf „☐ Kachelbild geprüft“ an der Bilder-Überschrift in der Detailansicht; nochmal K/Klick nimmt die Markierung zurück.
- Filter über Ansicht → Zusatzfilter „Kachelbild geprüft“ (ja/nein); als Kachel-Feld wählbar.

## Tool – Babepedia-Note bei gelöschten Profilen
- Bei gelöschten Babepedia-Profilen wird „Meine Babepedia-Note“ ignoriert: keine Vergleichsfilter (≠, =, nur eine/keine Note), kein Vergleich in der Statistik, keine Anzeige auf Kachel und im Bewertungsmodus, kein Angleichen. Der Wert bleibt in den Daten erhalten; Babepedia Ø, Votes usw. bleiben sichtbar.

## Tool – Statistik neu geordnet
- Gruppen (einklappbar, Zustand wird gemerkt): Bewertungen · Herkunft · Person & Beruf · Aussehen · Sammlung & Daten.
- Geordnete Werte (Alter, Geburtsjahrzehnt, Größe, Gewicht, Cup, Tool-Note, Babepedia Ø in 0,1-Schritten, meine Babepedia-Note) als Säulendiagramme mit mehr Platz; Prozent bezogen auf Einträge mit Wert. Klick auf eine Säule filtert.
- Kategorien-Bewertungen (Gesicht, Body, Hot, Cute, Sympathie) als eine Tabelle: Anzahl je Wert, Ø und Anzahl bewertet.
- Volle Bezeichnung als Tooltip bei abgeschnittenen Zeilen; Geburtsjahrzehnt ohne Tausenderpunkt.
- Profil-Status „kein Babepedia-Profil“: Einträge ohne Babepedia- und Archiv-Adresse (von Hand angelegt) – eigener Punkt im Filter „Profil-Status“ und in der Statistik statt „Profil vorhanden“.

## Tool – Kategorie-Abgleich
- **Daten → ⚖️ Kategorie-Abgleich…**: zwei Einträge aus der aktuellen Liste mit gleichem oder benachbartem Wert in einer Kategorie (Gesicht, Body, Hot, Cute, Sympathie) nebeneinander. Werte sind verdeckt, bis du entschieden hast (← links · ↓ gleich · → rechts, Leertaste überspringen, G/B/H/C/S Kategorie, Q/P bzw. Klick aufs Bild = nächstes Bild).
- Danach zeigt das Tool, ob die Bewertung standhält; bei Widerspruch oder Gleichstand mit klarem Sieger schlägt es vor, einen der beiden Werte anzupassen (nur auf Klick, Tool-Note rechnet sich neu).
- Paare: zuerst selten verglichene Einträge, nie dasselbe Paar zweimal in einer Kategorie; Sympathie 2,5 („unbekannt“) nimmt nicht teil.
- Ergebnisse liegen in IndexedDB (`duels`), werden synchronisiert (`collections.duels`, ID `id`) und sind im JSON-Backup enthalten.

## Tool – Kopfzeile, Kachel-Karte, Ecke „Bild geprüft“
- Desktop (ab 1100 px): Bewerten, ⚖️ Abgleich, Blättern, Zufall und An Ranker sitzen in der Kopfzeile; die Leiste darunter enthält nur noch Filter, Sortierung und Ansicht. Am Handy bleibt alles wie bisher (Abgleich über Daten).
- Kachel-Abzeichen „🃏 Kategorien als Karte“: unten im Bild große Tool-Note mit Flagge, daneben GES/BOD/HOT/CUT/SYM und BP (✓ = gleich, Zahl = abweichende Babepedia-Note). Ersetzt dann das ♥-Abzeichen.
- Kachel-Abzeichen „✓ Ecke Kachelbild geprüft“: grünes Band oben links.
- Beide in Ansicht → Abzeichen ein-/ausschaltbar, standardmäßig an.
- Abgleich: Jede Antwort wird sofort gespeichert, das Paar kommt nicht wieder. Passt die Wahl nicht zu den Werten, kann man „später entscheiden“ – das Duell landet unter **Offen (N)** (oben im Abgleich) mit denselben Vorschlägen, „so lassen“ und „neu vergleichen“ (löscht das Duell, Paar kommt wieder dran). Offen wird immer mit den aktuellen Werten berechnet – wer inzwischen anders bewertet, erledigt sich von selbst.
- „Kachelbild geprüft“ bei eigenen Bildern: Eigene Bilder bleiben auf dem Gerät, auf dem sie hochgeladen wurden. Fehlt das geprüfte eigene Kachelbild auf einem Gerät, zeigt die Kachel dort „📁 anderes Gerät“ (grau) statt „✓ Bild“, der Filter hat dafür einen eigenen Wert, und K markiert nicht versehentlich das Ersatzbild. Ein anderes Bild als Kachelbild zu wählen fragt vorher nach.
- Geprüftes Kachelbild absichern: Beim Prüfen wird genau dieses Bild als Kachelbild festgehalten und beim ersten Laden seine Größe gemerkt (`_coverSize`). Fällt das Bild weg (Adresse nicht mehr unter den Bildern), lädt es nicht mehr (Ersatzbild) oder hat es andere Maße, zeigt die Kachel „⚠ Bild prüfen“ (gelb); K bzw. der Knopf in der Detailansicht bestätigt das jetzige Bild neu. Filter „Kachelbild geprüft“ hat dafür den Wert „neu prüfen“.

## Tool – Eigene Bild-Links
- Neues eigenes Feld **„Eigene Bild-Links“** (`Own Image URLs`, kommagetrennt): Bild-Adressen, die du selbst einträgst. Zählen bei den Bildern normal mit (nach den Babepedia-Uploads), werden von Babepedia-Updates nie verändert.
- Einmalig beim Start: Links in „User Upload Image URLs“, die nicht von babepedia.com oder web.archive.org stammen, wandern automatisch dorthin.
- „Aktualisierungen prüfen“: Jedes als entfernt angezeigte Bild hat „behalten“ – verschiebt den Link in „Eigene Bild-Links“, danach kann die Bild-Änderung gefahrlos übernommen werden.
- Eigene Bild-Links bearbeiten: Im Bearbeiten-Formular als Bildkacheln mit ✕ (entfernen) und ★ (Kachelbild); neue Adressen einfügen (Einfügen, Enter oder „Hinzufügen“, mehrere mit Leerzeichen/Komma). In der Detailansicht haben eigene Links 🔗 und ein ✕ oben links zum direkten Entfernen.

## Tool – Diashow
- **▶ Diashow** (Kopfzeile am Desktop, sonst in der Leiste): spielt die Bilder der aktuellen Liste ab (Filter und Sortierung zählen).
- Einstellungen (pro Gerät gemerkt): Sekunden pro Bild, Überblenddauer; alle Bilder / nur Kachelbild / die ersten N je Eintrag; mit Kachelbild beginnen; nur Einträge mit geprüftem Kachelbild; Reihenfolge wie Liste oder zufällig, alle Bilder mischen, Endlosschleife; Übergang keiner/Überblenden/Schieben, Ken-Burns-Zoom, ganzes Bild oder Bildschirm füllen, unscharfer Hintergrund, Name und Angaben, Fortschrittsbalken, Vollbild.
- Bedienung: Leertaste Pause, ←/→ Bild, ↑/↓ Eintrag, +/− Tempo, I Infos, F Vollbild, D Details, Esc beenden; am Handy wischen (seitlich Bild, hoch/runter Eintrag), tippen = Pause. Bedienleiste blendet sich nach 2,5 s aus; Bildschirm bleibt an (Wake Lock, wo verfügbar). Bilder, die nicht laden, werden übersprungen.

## Organizer – Reiter „Charaktere“
- Oben „Personen | Charaktere“; der Charakter-Reiter ist `…/b-organizer/?k=chars`. Gleiche Funktionen (Kacheln, Filter, Statistik, Bewerten, Abgleich, Diashow, Kachelbild, eigene Bilder/Links, Ranker), aber eigene Daten: IndexedDB-Schlüssel `chars:…`, Sync-Ordner `b-organizer-chars/`, eigene Ansicht-Einstellungen. Babepedia-Funktionen (Skript, Updates, BP-Noten, Profil-Status) gibt es dort nicht.
- Felder: Name, Voller Name, AKA, Universum, Ursprünglich (Titel), Medium, Stil, Spezies, Geschlecht, Rolle, Erstauftritt, Volljährig (Kanon), Haar-/Augenfarbe, Figur, Cup, Größe, Sprecherin, Darstellerin, Wiki-Link, Bilder.
- Bewerten (Kategorien) nur bei „Volljährig (Kanon) = ja“ – Detailansicht und Bewertungsmodus fragen das vorher ab.
- Daten → „🔗 Mit Image Ranker verknüpfen…“: unverknüpfte Ranker-Bilder eines Reiters; eindeutige Namensgleichheit wird vorgeschlagen, verknüpft wird nur, was bestätigt ist. Ohne Auswahl wird ein neuer Charakter angelegt (Universum/Spezies/Haarfarbe aus Herkunft/Spezies/Haarfarbe, Medium aus der Ranker-Gruppe). Ranker-Bild optional als eigenes Bild.
- Import/Backup: Charakter-Dateien (`kind: 'chars'`) lassen sich nur im Charakter-Reiter importieren, Personen-Backups nur bei den Personen.
- Charaktere: Werte auf Deutsch (wie im Ranker). Haarfarbe, Augenfarbe, Figur, Geschlecht, Rolle, Medium und Stil sind feste Auswahllisten; Universum, Ursprünglich, Spezies, Sprecherin und Darstellerin schlagen beim Tippen vorhandene Werte vor. Englische Werte (Notion-Import: Human, Black, Blonde, Game …) werden beim Laden/Import einmalig umgestellt (Mensch, Schwarz, Blond, Spiel …).
- Ergänzungs-Dateien (`kind: 'chars'`, `fillEmpty: true`): im Charakter-Reiter landen die Vorschläge (nur bisher leere Felder) im Fenster „Vorschläge prüfen“ (wie die Babepedia-Aktualisierungen: je Feld Häkchen, Übernehmen/Ablehnen, „Alle übernehmen“; Abgelehntes wird gemerkt; offen bleibt es unter „⟳ Vorschläge“ oben).
- Charaktere: jedes Bild hat eine Art – Offiziell (Artworks, Renders, Promo), Szenenbild (Screenshot, Screencap, Panel, Film-/Serien-Standbild), Fan-Art oder Unklar/Andere (Standard). Gespeichert in den Feldern `Official Images`, `Scene Images`, `Fan Art` (Listen der Bild-Adressen/-Verweise); was in keiner Liste steht, ist unklar. Einmalige Umstellung beim ersten Start (Feld `_imgKinds` merkt sie sich, wird mitsynchronisiert): bisherige Bild-Links → offiziell, hochgeladene Bilder und das kurzzeitige `Cosplay Images` → unklar. Die Detailansicht zeigt je Art einen eigenen Abschnitt; der Knopf am Bild wechselt Offiziell → Szene → Fan → Unklar; ★ (Kachelbild) geht bei jeder Art. Im Formular: Art-Auswahl vor dem Hinzufügen neuer Links (Standard unklar), Art-Knopf an jedem Bild. Diashow: Bildarten einzeln an-/abwählbar; im Vollbild steht die Art neben der Bildnummer.
- Diashow am PC: Bilder wurden bei „ganzes Bild zeigen“ oben/unten abgeschnitten (Bildhöhe wuchs im Grid mit dem Seitenverhältnis) – behoben. Der langsame Zoom zoomt in diesem Modus von 90 % auf 100 %, damit nichts abgeschnitten wird.
- Hauptbereich (Personen): je Person ein Bereich aus ihren Profession Categories. Automatisch nach einer Rangfolge (Standard: Adult Industry, Music, Athletics & Sports, Acting & Performing, TV & Media, Business, Wissenschaft, Kreativ, Modeling, Digital Content, Service, Sonstige; änderbar unter ⚙ Ansicht, wird mit der Cloud abgeglichen) oder von Hand gesetzt (Feld `Primary Category`, nur dann gespeichert). Von Hand gesetzt = durchgezogener goldener Rahmen, automatisch = gestrichelt/blass. Setzen/Bestätigen: ☆/★ vor dem Bereich in der Detailansicht (★ auf einem selbst gesetzten Bereich = zurück auf automatisch) oder Auswahl „Hauptbereich“ im Formular. Anzeige als Abzeichen auf der Kachel bzw. Symbol neben der Flagge auf der FUT-Karte; Filter „★ …“ im Bereich-Filter, Sortierung „★ Hauptbereich“, Statistik „Hauptbereich“. Zusätzlich im Bewertungsbereich (Detailansicht und Bewertungsmodus) eine Zeile „Hauptbereich“ mit allen Bereichen als Knöpfe – automatisch = gestrichelt, antippen = bestätigen bzw. anderen wählen, erneut antippen = wieder automatisch (nur bei mehreren Bereichen).
- Neues Link-Feld „Reddit“ (Bereich Links). Einmalige Übernahme beim Start (Merker `bp-organizer-redditmig1` im localStorage): Reddit-Link aus den Notizen – steht er allein in seiner Zeile (auch „Reddit: …“), wird die Zeile aus der Notiz entfernt – oder ein Reddit-Link im Feld „Website“ (bleibt dort stehen, weil Babepedia ihn so liefert). Das Skript (ab 14.28) übernimmt Reddit-Links aus den Social-Icons.
- Filter „📝 Zu erledigen“: Mehrfachauswahl, oder-verknüpft (zeigt Einträge, auf die mindestens ein Punkt zutrifft), mit Anzahl je Punkt. Personen: Kachelbild ist hochgeladenes Bild, Kachelbild nicht bestätigt, Tool-Note fehlt, Sympathie fehlt, Hauptbereich nicht bestätigt, Werte fehlen, Babepedia-Update offen, Babepedia-Note nicht angeglichen, offene Abgleich-Entscheidung, im Ranker veraltet, kein Bild. Charaktere zusätzlich: Volljährig ungeklärt, Bilder mit unklarer Bildart. Auswahl wird pro Gerät gemerkt (`ui.todo`); mit den anderen Filtern und-verknüpft. Passt ein Eintrag nach einer Änderung nicht mehr zu den Filtern (z. B. Aufgabe erledigt), wird er sofort abgeblendet („✓ erledigt“) und beim Schließen der Detailansicht bzw. des Bewertungsmodus/Abgleichs ausgeblendet – so verspringt nichts, während man noch blättert.
- Abgleich mit Vorschlägen aus allen gesammelten Duellen (statt Änderungsvorschlag nach jedem Vote): Nach dem Vote nur ✓/⚠︎ und weiter. „Vorschläge (n)“ wertet pro Eintrag und Kategorie alle Duelle gegen die heutigen Werte der Gegner aus (P(X schlägt Y) = 1/(1+e^(−2,2·(x−y))), „gleich“ = halb, Vorwissen = heutiger Wert mit SD 0,6) und schlägt den wahrscheinlichsten Wert vor – ab 2 Duellen, mit Sicherheit „möglich“ (≥ 60 %), „wahrscheinlich“ (≥ 75 %), „sicher“ (≥ 90 %). Je Vorschlag: Bilanz gewonnen–gleich–verloren je Gegner-Wert und Auswirkung auf die Tool-Note; „auf X setzen“ oder „so lassen“ (Merker `_calibKeep` am Eintrag, gilt bis zwei neue Duelle dazukommen oder der Wert sich ändert). „↺ Paare“ löscht keine Duelle mehr, sondern merkt sich je Kategorie einen Zeitpunkt (`pairsResetAt`, synchronisiert), ab dem verglichene Paare wieder vorkommen dürfen. Filter „Zu erledigen“: „Abgleich-Vorschlag offen“.
- Vorschläge als Karten: zwei Mini-Kacheln „heute“ und „nachher“ mit Sammelkarten-Overlay (geänderter Wert und neue Tool-Note grün = höher, rot = niedriger), Sicherheitsbalken, große Änderung „4 → 3,5“, Tool-Note vorher → nachher, Duell-Bilanz als Punkte (grün gewonnen, grau gleich, rot verloren) je Gegner-Wert; Übersicht oben (Anzahl je Sicherheitsstufe, höher/niedriger).
- Vorschläge sichtbarer: Zähler am Abgleich-Knopf (sichere + wahrscheinliche; grün, sobald ein sicherer dabei ist, sonst gelb), Punkt am „Daten ▾“-Menü; auf der Sammelkarte ▲/▼ am betroffenen Wert (ab „wahrscheinlich“); in der Detailansicht und im Bewertungsmodus unter der Tool-Note je Vorschlag eine Zeile mit „übernehmen“ (mit Rückgängig) und „so lassen“.
- Abgleich überarbeitet: oben zwei Reiter „⚔️ Vergleichen“ / „💡 Vorschläge“ (Taste V wechselt, Zähler am Reiter), darunter Kategorie-Chips mit Vorschlagszahl je Kategorie (im Vorschlags-Reiter zusätzlich „Alle“) und Runden-Statistik (✓ passt / ⚠︎ Widerspruch). Duell: große Kategorie-Überschrift, Bilder mit Namen im Bild, Bildpunkte, „VS“ in der Mitte (nach dem Vote ◀/=/▶), aufgedeckter Wert springt als Plakette ins Bild, Gewinner leuchtet, Verlierer abgeblendet; große Antwort-Knöpfe.
- Abgleich: Paarwahl nach Nutzen statt Zufall – zuerst Einträge mit wenigen Duellen oder einem Vorschlag knapp vor der nächsten Sicherheitsstufe; zeigen die Duelle eines Eintrags nach oben, kommt ein höher bewerteter Gegner (prüft die Grenze), nach unten ein niedriger, sonst ein gleich bewerteter; gut belegte Gegner bevorzugt; etwas Zufall bleibt.
- Abgleich: Schon verglichene Paare kommen automatisch wieder, wenn sich seitdem einer der beiden Werte geändert hat oder der Vote älter als 90 Tage ist (außerdem nach „↺ Paare“). Je Paar und Kategorie zählt für Vorschläge nur der neueste Vote (ein erneuter Vote ersetzt den alten). Gibt es keine Paare mehr, bietet der Abgleich direkt „↺ Paare in … wieder freigeben“ an.
- Update-Plan immer sichtbar: Ist gerade nichts fällig, zeigt eine ruhige Zeile oben den nächsten empfohlenen Lauf (Tag + ungefähre Menge) und wie viel in den letzten 7 Tagen geholt wurde; „Plan…“ öffnet den Rhythmus mit einer 4-Wochen-Vorschau (Balken: Profile, die pro Tag fällig werden, pink = empfohlener Lauf; rechnet live mit den eingegebenen Werten).
- „Ansicht anpassen“ neu: Reiter (Kachel, Abzeichen, Filter, Hauptbereich), Live-Vorschau einer echten Kachel (am PC), Größe als Umschalter, Angaben als Chips mit Reihenfolge ‹ › und ×, Schalter statt Häkchen; Änderungen wirken sofort, „Abbrechen“/Schließen stellt den vorigen Zustand wieder her.
- Detailansicht neu aufgeteilt: breiter (bis 1640 px); links unter dem Bild Vorschaubilder (Maus darüber = groß anzeigen, Klick = Vollbild, „+N“ = alle), „Kachelbild prüfen“, Steckbrief (Alter, Nationalität, Größe, Maße, Haare … bzw. bei Charakteren Universum, Spezies …) und Links als Knöpfe; rechts zweispaltig Bewertung + Notizen neben den Angaben (einklappbar, Zustand gemerkt, ohne die schon im Steckbrief/den Chips stehenden Felder); „Alle Bilder“ einklappbar (Personen zu, Charaktere offen). Hauptbereich nur noch in der Bewertung wählbar – oben bei den Bereichs-Chips nur markiert (★, gestrichelt = automatisch). Am Handy: Kopfzeilen-Knöpfe nur als Symbole (liefen vorher über den Rand), Reihenfolge Bild → Name/Bewertung → Steckbrief/Links.
- Personen auf Deutsch angezeigt: Feldnamen (Geburtsort, Berufe, Haarfarbe …), Werte (Blond, Schlank, Europäisch, Hetero, Natürlich/Vergrößert, Berufe wie „Schauspielerin“, „Musikerin: Sängerin“, Bereiche wie „Erotikbranche“, „Schauspiel & Bühne“) und Nationalitäten als Ländername (🇦🇺 Australien). Nur Anzeige: gespeichert bleiben die englischen Originalwerte, damit Import, Babepedia-Updates, Filter und der Image Ranker (englische Tags, Veraltet-Erkennung) unverändert funktionieren. Unbekannte Werte erscheinen weiter im Original.
- Korrekturen: Ranker-Abgleich nutzt wieder die englischen Nationalitäten (alle Einträge galten nach der Eindeutschung als „im Ranker veraltet“). Nationalitäten werden nach dem deutschen Ländernamen zusammengefasst (New Zealand/New Zealander → Neuseeland, Korean/South Korean → Südkorea …) in Filter, Statistik und Anzeige. Bereiche überall mit denselben deutschen Namen (Erotik, Modeln, Digitale Inhalte …); bei Personen stehen sie nur noch in der Zeile „Hauptbereich“ der Bewertung (bei nur einem Bereich als „Bereich“), nicht mehr zusätzlich oben. Angaben-Abschnitte nicht mehr einklappbar. Vorschaubilder ohne Maus-Wechsel des großen Bilds; Klick = Vollbild, ★ = direkt zum Kachelbild.
- Sammelkarte auf der Kachel auch ohne Bewertung (Tool-Note „–“, Werte „–“, Flagge, Hauptbereich, eigene Babepedia-Note). „Sympathie fehlt“ aus „Zu erledigen“ entfernt. Großbritannien/USA statt der langen amtlichen Namen.
- Detailansicht oben: Favorit als Herz neben dem Namen; Tool-Note, Babepedia Ø (mit Stimmen), Babepedia-Rang (mit bestem Rang) und Ranker (Tier, Platz, Link) als Kennzahl-Kacheln statt Chips; „aktiv“ steht nur noch unter Allgemein; Ø/Stimmen/Rang nicht mehr doppelt im Abschnitt Babepedia.
- Bereiche: „Adult Model“ und „Fetish Model“ gehören jetzt zu Erotik (vorher Modeln); Playboy/Centerfold/Glamour bleiben bei Modeln. Neu berechnet beim Laden.
- Rangliste als Seitenleiste rechts (nur ab 1440 px Breite, ein-/ausklappbar, Einstellungen pro Gerät in `ui.lb`): nach Tool-Note (Standard), einer Einzelnote, Babepedia Ø, Babepedia-Rang, meiner Babepedia-Note oder Ranker; bezogen auf die aktuelle Auswahl oder alle; Top 25/50/100/250 und „mehr zeigen“. Gleicher Wert = gleicher Platz. Der gerade geöffnete Eintrag (Detail/Bewertungsmodus) ist markiert und wird – falls außerhalb der Liste – unten angeheftet. Nach einer Wertänderung zeigt die Zeile kurz ▲/▼ mit der Zahl der Plätze.
- Bewertungsmodus am Handy: Der Vergleich (wer liegt gleich, darüber, darunter) steht direkt unter der markierten Kategorie, Leisten waagerecht wischbar; Antippen eines Vergleichsbilds öffnet eine Gegenüberstellung (aktuelles Bild links, Vergleichsperson rechts, Antippen schließt). Am PC wie bisher (Maus über Zahl = Vorschau, Klick = großes Bild). Fix: Am Handy keine Maus-Vorschau mehr (iOS hat dadurch den ersten Tipp auf eine Zahl verschluckt und der Vergleich zeigte eine andere Kategorie als die, unter der er stand); bei 5 kein „darüber“, beim kleinsten Wert kein „darunter“.
- Einordnen: kurze Duelle nur mit einer Person (6, höchstens 2 je Kategorie, Kategorien mit den wenigsten Duellen zuerst, gut belegte Gegner mit gleichem Wert bevorzugt), danach Ergebnis mit Vorschlägen nur für diese Person oder „✓ passt soweit“, „3 weitere Duelle“ möglich. Start: im Bewertungsmodus „⚖︎ Einordnen“ (Taste E) oder automatisch mit Häkchen „danach einordnen“ beim Weiter nach einer frisch vervollständigten Bewertung; in der Detailansicht „⚖︎ Einordnen“. Ergebnis zeigt die aktuellen Werte (mit → bei Vorschlag ab „wahrscheinlich“); danach geht es zurück zum selben Eintrag im Bewertungsmodus (Bewertung und Vorschläge sichtbar), „Weiter“ wechselt dann ohne erneutes Einordnen zum nächsten. Das Ergebnis zeigt zusätzlich „Weitere Vorschläge“ (sicher/wahrscheinlich) bei anderen Einträgen, Gegner aus dieser Runde zuerst, mit „übernehmen“/„so lassen“. Im Bewertungsmodus oben „💡 n Vorschläge“ (sicher/wahrscheinlich insgesamt) – öffnet die Vorschlagsliste, Schließen führt zurück zur Bewertung.
- Rückgängig für Bewertungen: Knopf „↶ Rückgängig“ im Bewertungsmodus, im Abgleich und in der Detailansicht sowie Strg+Z (schnelle Änderungen am selben Wert werden zusammengefasst, letzte 60 Änderungen dieser Sitzung); beim Übernehmen eines Abgleich-Vorschlags zusätzlich im Hinweis.
- Bilder-Ordner (PC, beide Reiter): „📁“ oben bzw. Daten → „📁 Bilder-Ordner wählen…“ liest einen Hauptordner (Ordner je Person/Charakter, darin beliebig tiefe Unterordner, z. B. Shoots) – nur lesen, nur für diese Sitzung, funktioniert auch in Firefox (Firefox fragt „hochladen?“, es verlässt aber nichts den Rechner). Am Eintrag wird nur der Ordnername gespeichert (Feld `Image Folder`, synchronisiert). „📁 Ordner zuordnen…“ schlägt gleiche Namen/AKA vor, gespeichert wird erst nach Bestätigung. Detailansicht: aufklappbare Galerie „Weitere Bilder (n)“ nach Unterordnern, eigener Betrachter (Pfeile/Wischen, K = als Kachelbild übernehmen; „＋ zu eigenen Bildern“ kopiert nur dieses Bild). Diashow: „nur ausgewählte / ausgewählte + Ordner / nur Ordner-Bilder“, aus dem Ordner höchstens N je Eintrag (zufällig). Ohne gewählten Ordner (z. B. am Handy) steht nur ein Hinweis. Werkzeugleiste oben erst ab 1440 px Breite (darunter überlappte sie den Titel). Fortschritt: Nach dem Auswählen zeigt ein Hinweis unten „Ordner wird vom Browser eingelesen …“ mit Sekundenzähler (diesen Teil macht Firefox selbst, eine genaue Zahl gibt es dafür nicht), danach einen Balken „Bilder werden zugeordnet: x von y Dateien“.
- Sync-Fix (verlorene Änderungen): Bisher gewann beim Abgleich immer die zuletzt gestempelte Fassung eines *ganzen* Eintrags. Änderte ein Gerät mit altem Stand einen Eintrag (auch automatisch, z. B. Ranker-Stand oder Kachelbild-Maße), überschrieb es neuere Änderungen anderer Geräte – so gingen z. B. Bild-Links und Reddit-Links verloren. Jetzt merkt sich jeder Eintrag in `_fu`, wann welches Feld geändert wurde, und der Sync führt zwei Fassungen Feld für Feld zusammen (neuer optionaler Hook `mergeItem` in `startseite/sync-v1.js`); Hinweis „n Einträge Feld für Feld zusammengeführt“. Doppelte zusammenlegen vereinigt jetzt auch eigene Bild-Links und Bildarten statt sie zu verwerfen.
- Online-Ersatz fürs Kachelbild: Ist das Kachelbild ein eigenes (hochgeladenes) Bild, kann in „Alle Bilder“ mit ☁ ein Online-Bild als Ersatz gewählt werden (Feld `Cover Online`, synchronisiert). Geräte ohne das eigene Bild zeigen dann diesen Ersatz (Ecke „✓ Ersatz“ statt „📁 anderes Gerät“, zählt als geprüft). Wird ein eigenes Bild zum Kachelbild, wird das bisherige Online-Kachelbild automatisch zum Ersatz; ein Online-Bild als Kachelbild entfernt den Ersatz. Detailansicht unter dem Hauptbild: Hinweis, ob ein Ersatz gesetzt ist. Zu-erledigen-Filter jetzt „Kachelbild hochgeladen, ohne Online-Ersatz“.
- Charaktere: Geschlecht, Größe, Cup und die Felder Hauptbild-URL / Bild 2–4 entfallen (vorhandene Werte bleiben in den Daten; alte Bild-URLs werden beim Laden und beim Import älterer Backups zu den Bild-Links verschoben, das Hauptbild bleibt Kachelbild). Links: Wiki-Link als breites Feld, neu „Referenz-Links“ (ein Link pro Zeile), in der Detailansicht mit Namen der Seite (z. B. „Zelda Wiki“, Wikipedia, MyAnimeList, Booru). „＋ Neuer Eintrag“ öffnet „Schnell anlegen“: Name + Universum, Enter speichert und es geht direkt mit dem nächsten weiter (Universum bleibt stehen; Medium/Stil/Herkunft werden übernommen, wenn alle Einträge dieses Universums darin übereinstimmen; Warnung bei Doppelten; Liste der neuen Einträge mit „Bearbeiten“/✕). Zu-erledigen-Filter „Schnell angelegt – noch ausfüllen“ (bis zum ersten Speichern über „Bearbeiten“). „Ausführliches Formular“ oben im Dialog.
- Personen: neue abgeleitete Eigenschaft „Cup-Gruppe“ (aus Cup, wird nicht gespeichert): Klein (AA–B), Mittel (C–D), Groß (DD–F), Sehr groß (G–I), Extrem (J+). Wählbar als Zusatzfilter und Kachel-Info, in der Statistik (Aussehen) und als Ranker-Eigenschaft; im Steckbrief „Cup D · mittel“. Charaktere: Geschlecht komplett entfernt (auch aus den gespeicherten Daten).
- Zusatzfilter mit groben Gruppen statt sehr genauer Werte (nur berechnet, nicht gespeichert): Größenklasse, Gewichtsklasse, Geburtsjahrzehnt, Altersgruppe, Karrierestart (aus „Years active“), Babepedia-Ø (grob), Geburtsland (statt vollem Geburtsort), Cup-Gruppe; Charaktere: Erster Auftritt (Jahrzehnt). Die genauen Felder (Größe, Gewicht, Geburtsjahr, Alter, Geburtsort, Babepedia-Ø, Years active, Cup, Maße) sind aus der Filterauswahl raus; schon gewählte Filter werden automatisch auf die Gruppe umgestellt. Statistik und Kachel-Infos zeigen weiter die genauen Werte.
- Statistik: neuer Bereich „Eigenschaft ↔ Tool-Note“ (nach dem Vorbild der Tag-Statistik im Image Ranker). Eigenschaft wählen (Hauptbereich, Nationalität, Haarfarbe, Cup-Gruppe, Größenklasse, Altersgruppe … bzw. bei Charakteren Universum, Medium, Stil …): pro Wert Einträge, davon bewertet, Ø Tool-Note mit Abweichung vom Schnitt, Median, „auffällig“ (Bewertungskategorie mit der größten Abweichung, z. B. „BOD +1,2“) und bester Eintrag (Klick öffnet ihn). Spalten sortierbar, „mind. n bewertet“ blendet Werte mit zu wenig Bewertungen aus; Klick auf einen Wert filtert die Liste. Gilt für die aktuell gefilterte Liste.
- Bilder mit unpassendem Seitenverhältnis (v. a. schmale Ganzkörper-Artworks): Kacheln, Hauptbild der Detailansicht, Abgleich-/Vorschlagskarten und Rangliste zeigen sie jetzt ganz statt zugeschnitten; der freie Platz wird mit einer unscharfen Kopie des Bilds gefüllt (reine Anzeige, automatisch, beide Reiter). Diashow: sehr schmale Bilder werden auf Breite gezogen (höchstens doppelt so groß) und langsam von oben nach unten abgefahren.
- Breite Bilder werden wieder wie früher zugeschnitten (der unscharfe Hintergrund gilt nur noch für schmale Bilder). Neu: „✂ Ausschnitt“ unter dem Hauptbild der Detailansicht – Kachelbild zoomen (Mausrad/Regler, bis 4×) und verschieben (ziehen), mit Vorschau in zwei Kachelgrößen; „Automatisch“ entfernt den eigenen Ausschnitt. Gespeichert im Feld `Cover Crop` (Mittelpunkt in % des Bilds + Zoom + Bild, synchronisiert); gilt in Kacheln, Detailansicht, Rangliste und Abgleich, solange dieses Bild das Kachelbild ist.
- Feinwerte: Aus deinem Wert und den Abgleich-Duellen wird je Kategorie ein genauerer Wert berechnet (gleiches Modell wie die Vorschläge, wahrscheinlichster Wert, höchstens ±0,5 um deinen Wert; Gegner zählen mit ihrem Feinwert, mehrere Durchgänge). Daraus die feine Tool-Note (zwei Nachkommastellen). Nur berechnet, nicht gespeichert. Anzeige: Bewertungszeilen („Body 4,23“, grün/rot = innerhalb der Stufe eher oben/unten), Detail-Kachel „Tool-Note … fein 7,43“, Rangliste/Seitenleiste mit Feinwerten, neue Sortierung „Tool-Note fein“, bei „Tool-Note“ entscheiden Feinwerte Gleichstände, ebenso beim besten Eintrag in der Eigenschafts-Statistik. Abgleich stellt zusätzlich gern Einträge gleicher Stufe mit nahen Feinwerten gegeneinander.
- Daten-Menü: Schalter „Änderungen bei Updates vorher prüfen“ (bisher ließ sich „Künftig nicht mehr fragen“ im Prüf-Dialog nicht mehr rückgängig machen, weil der Dialog danach nicht mehr erschien).
- Skript 14.29: Die Battle-Standings verlinken seit Nov. 2026 auf `/battles/babe/<Name>` statt auf die Profilseite; das Skript macht daraus wieder `/babe/<Name>`. Profil-Links in dieser Form werden im Organizer beim Laden korrigiert.
- Zusatzfilter mit geordneten Werten (Kategorie-Noten, Tool-Note, Babepedia-Ø, Größen-/Gewichtsklasse, Altersgruppe, Geburtsjahrzehnt, Cup-Gruppe …): neben den genauen Werten jetzt auch „mindestens“ (≥ 4, ≥ 165 cm …) und „höchstens“ (≤ 3,5, ≤ 171 cm …), jeweils mit Anzahl.
- Komfort: Filter (Suche, Filter, Zusatzfilter, Zu erledigen, Sortierung) bleiben nach dem Neuladen erhalten (pro Gerät). Leiste über der Liste mit den aktiven Filtern, jeweils mit ✕ (und „alle entfernen“). Gespeicherte Ansichten (Name für eine Filter- und Sortier-Kombination, als Knöpfe über der Liste, synchronisiert über das Sync-Feld `views`). Zusatzfilter „zwischen …“ (von–bis). Suche mit Feldangaben: `nat:schweiz`, `cup>=d`, `note>=7`, `gesicht>=4`, `größe<170`, `-tag:x`, `-wort` (Liste unter Tastenkürzel). Mehrfachauswahl: Strg/⌘-Klick, Umschalt-Klick für Bereiche oder „☑ Auswählen“; Leiste unten: Alle angezeigten, Tag hinzufügen, Feld setzen (wahlweise nur wo leer), Kachelbild geprüft, An Ranker, Löschen. „🕘 Zuletzt“: die 20 zuletzt geöffneten Einträge.
- Berufe → Bereiche: Camgirl zu Erotik (statt Digitale Inhalte), Internet Personality und Virtual Influencer zu Digitale Inhalte (statt Sonstige), First Responder zu Wissenschaft & Bildung (Gesundheit), Tippfehler „Musican: DJ“ zu Musik; Regel erkennt Cam-/Webcam-Berufe als Erotik.
- Berufe → Bereiche: Playboy Model und Centerfold zu Erotik (Glamour Model bleibt Modeln), Military Personnel zu Sonstige.
- Noten-Filter: „Babepedia-Note 7, Tool-Note ≠ 7 / fehlt“ – findet pauschal vergebene 7er auf Babepedia, die die Tool-Note (noch) nicht bestätigt.
- Noten-Filter: „nur Tool-Note (auf Babepedia noch offen)“ entfernt (dafür gibt es „Babepedia-Noten angleichen“ bzw. Zu erledigen → „Babepedia-Note nicht angeglichen“); „nur eine der beiden Noten vorhanden“ zählt Einträge ohne Babepedia-Profil nicht mehr mit.
- Sympathie: neues Feld **Sympathie-Basis** (`Known`: ja = erlebt / nein = nur Eindruck / offen, synchronisiert; Umschalter „erlebt / nur Eindruck“). Die Sympathie-Zeile hat vorne „kenne ich / kenne ich nicht“: bekannt = Skala 1–5, unbekannt = Eindruck 2 / 2½ / 3 („wirkt eher unsympathisch / durchschnittlich / eher sympathisch“, blau abgesetzt), offen = „Kennst du sie?“. Taste **U** im Bewertungsmodus schaltet um, unbekannt: 1/2/3 = 2/2½/3. Eindeutige Werte legen die Bekanntheit beim Setzen fest (1/4/5 → bekannt, 2½ → unbekannt); passt ein Wert nach dem Umschalten nicht mehr zur Skala, wird er geleert (↶ holt ihn zurück). Kachel: Sympathie Unbekannter grau-blau kursiv „~3“, ohne Eindruck „?“. Zu erledigen: „Bekanntheit offen“, „Unbekannt, noch kein Eindruck“. Zusatzfilter, Suche `bekannt:ja|nein` und Eigenschafts-Statistik „Bekannt“. Abgleich vergleicht Sympathie nur innerhalb bekannt bzw. unbekannt; Vorschläge für Unbekannte bleiben in 2–3. Einmalige Vorbelegung (Markierung `_kn`): Sympathie 1/4/5 → bekannt, 2½ → unbekannt, 2/3/leer → offen.
- Figur-Filter mit Reihenfolge (zierlich → schlank → sportlich → muskulös → durchschnittlich → kurvig → mollig → BBW): „zwischen …“, „mindestens“, „höchstens“ und „genau“, jeweils mit Anzahl; bei Charakteren auch im Zusatzfilter „Figur“.
- Diashow am Handy: Die Steuerleiste oben läuft nicht mehr über den Rand hinaus (der Zähler „12 / 340 Bilder · 41 Einträge“ brach um und schob Vollbild und × aus dem Bild). Zähler wird gekürzt („12 / 340“), Knöpfe bleiben immer sichtbar; seitliche Ränder im Querformat (Notch) berücksichtigt.
- Bewertungsmodus am Handy: Der Knopf „⚖️ Einordnen“ zwischen Zurück/Weiter ist ausgeblendet (brach das Layout); Einordnen läuft dort über den Haken „danach einordnen“. Am PC bleibt der Knopf (und Taste E).
- Bewertungsmodus am Handy: Der Vergleich unter der markierten Kategorie ist jetzt eine kompakte Leiste (eine Zeile: ▲ darüber · = gleich · ▼ darunter mit kleinen Bildern, waagerecht wischen; Bild antippen = Gegenüberstellung, Wert antippen = setzen). ⤢ klappt die ausführliche Ansicht mit Namen auf (⤡ zurück), ✕ blendet den Vergleich aus („⇄ Vergleich zeigen“ holt ihn zurück). Wahl wird gemerkt (`ui.raterCmp`). Dadurch passen alle Kategorien ohne Scrollen auf den Bildschirm.
- Bewertungsmodus am Handy: Bild etwas kleiner (30 % statt 34 % der Höhe), damit alle Kategorien und der Hauptbereich ohne Scrollen passen. Bild antippen = groß (70 %) zum Aussuchen des Kachelbilds – wischen blättert nur durch die Bilder dieses Eintrags, ★ setzt das Kachelbild; nochmal antippen = zurück (wird gemerkt). Unten mehr Abstand, damit nichts hinter Zurück/Weiter verschwindet.
- Charaktere: Bewertung nur noch nach **Design** (künstlerische Gestaltung: Outfit, Farben, Silhouette, Wiedererkennbarkeit; neues Feld `Design Score`, 1–5 mit halben Stufen) und **Persönlichkeit** (bisheriges Feld „Sympathy Score“, mit „erlebt / nur Eindruck“). Tool-Note = Design und Persönlichkeit zu gleichen Teilen (Persönlichkeit leer = 2,5). Gesicht, Body, Hot, Cute und die Volljährig-Abfrage („Adult“) entfallen im Charaktere-Reiter; alte Werte bleiben unsichtbar in den Daten. Tasten im Bewertungsmodus: D = Design, S = Persönlichkeit. Suche: `design>=4`, `per:…`.
- Schätzungen (Personen): Fehlende Angaben lassen sich grob schätzen – Cup-Gruppe, Größenklasse, Gewichtsklasse, Altersgruppe, Figur, Natürlich/operiert, Haarfarbe. Detailansicht → Steckbrief: „fehlt: … ≈ schätzen“ öffnet die Gruppen als Knöpfe; geschätzte Werte stehen gestrichelt/kursiv mit „≈ … geschätzt“ (antippen = ändern/entfernen). Auch per Mehrfachauswahl → „Feld setzen“ → „≈ … schätzen“ (Einträge mit echtem Wert werden ausgelassen). Filter zählen Schätzungen mit (Anzahl getrennt: „Groß (81 · ≈1)“), Schalter „≈ Schätzungen einbeziehen“ bei den Zusatzfiltern; Kachel-Infos mit „≈“. Statistik zeigt nur echte Werte. Echte Werte haben Vorrang; kommt einer per Update dazu, zeigt der Steckbrief „≈ ✓“ bzw. „≈ ✗ Schätzung“. Zu erledigen: „Cup fehlt (weder Wert noch Schätzung)“. Gespeichert im synchronisierten Feld `Estimates`.
- Schätzungen: Größe und Gewicht nicht mehr schätzbar (bleiben: Cup-Gruppe, Altersgruppe, Figur, Natürlich/operiert, Haarfarbe).
- Lesezeichen fürs Handy (ohne Tampermonkey): Daten → „📱 Lesezeichen fürs Handy…“ öffnet `bookmarklet.html` mit Code und Anleitung (iPhone/Android). Das Lesezeichen lädt `babepedia-organizer.user.js` im Lesezeichen-Modus (`window.__BP_BM`, Ersatz für GM_-Funktionen), liest das Profil (Babepedia oder web.archive.org-Archiv), verschiebt es wie „➕ Add“ von NEU nach GELISTET und zeigt „➕ Im Organizer übernehmen“. Übergabe über `#bpimport=<base64url(JSON)>` (Teil nach # wird nicht an Server gesendet); der Organizer übernimmt wie beim Skript (Änderungen zum Prüfen) und öffnet den Eintrag. Skript 14.30.
- Lesezeichen auf web.archive.org: Die Archiv-Seite lässt keine fremden Skripte zu. Das Lesezeichen zeigt dort „➕ Im Organizer übernehmen“, öffnet den Organizer mit `#bparchive` und schickt das Seiten-HTML per postMessage (nur von https://web.archive.org angenommen); der Organizer liest es mit dem Babepedia-Skript im Nur-Lesen-Modus (`window.__BP_BM_PARSE`) aus. Archiv-Bildadressen der Form `/web/<Zeit>im_/…` werden jetzt richtig aufgelöst. Lesezeichen einmal neu kopieren. Skript 14.31.
- Lesezeichen im Archiv (neuer Weg): Das Archiv schreibt auch window.open, Adressen und postMessage um (wombat.js). Das Lesezeichen verkleinert die Seite (ohne Skripte/Styles/Archiv-Leiste), komprimiert sie (deflate-raw) und öffnet über eine blob:-Zwischenseite (wird nicht umgeschrieben) den Organizer mit `#bparc=<base64url>`; der Organizer entpackt und liest mit dem Babepedia-Skript im Nur-Lesen-Modus aus. Getestet mit dem echten wombat.js. Lesezeichen neu kopieren.
- Skript 14.32: Älteres Babepedia-Seitenlayout (Archiv-Kopien, `#biolist li` mit `.label`) wird für die Steckbrief-Angaben ausgelesen – vorher kamen aus solchen Archiv-Seiten nur Name, Bilder und Links.
- Bild für den Image Ranker austauschen (Ranker → „Bild aus dem Organizer“): „Alle Bilder“ ist bei Personen seit dem Umbau der Detailansicht zugeklappt, dadurch waren die Knöpfe „✔ Dieses Bild nehmen“ (vor allem am Handy) nicht zu finden. Im Auswahl-Modus klappt der Bereich jetzt automatisch auf (ohne die gespeicherte Einstellung zu ändern), zeigt einen Hinweis und scrollt hin.
- Lange inaktiv (Aktiv = nein, „Aktiv bis“ mindestens 5 Jahre her): Alter mit „⏸ seit <Jahr>“ auf der Kachel, im Steckbrief „inaktiv seit …, damals ca. <Alter>“, in Diashow/Bewertungsmodus/Tabelle markiert. Filter „Aktiv“ um „inaktiv seit 5+ / 10+ Jahren“ und „aktiv oder erst kurz inaktiv“ erweitert. Neuer Zusatzfilter (und Statistik) „Alter (zuletzt aktiv)“: bei lange Inaktiven das Alter beim Karriereende. Suche `inaktiv>=10`.
- Aktivität nachtragen: Bei Einträgen ab 30 ohne Angabe zur Aktivität (oder „inaktiv“ ohne Jahr) stehen unter dem Steckbrief „noch aktiv“ und „aufgehört [Jahr] ✓“ (setzt Aktiv / Aktiv bis; Babepedia-Updates überschreiben das nur mit echten Werten). Neues To-do „Aktivität unbekannt (ab 30)“.
- Handy-Lesezeichen „Bekannte ausgrauen“ (Skript 14.33): Auf Babepedia-Listen/Standings graut das Lesezeichen Profile aus, die schon im Organizer sind. Die Liste kommt über einen Rücksprung (`#bpknown=<Rücksprung>` → Organizer packt Slugs + Babe-IDs mit deflate-raw → `…babepedia.com/…#bpknown=<Daten>`) und bleibt im localStorage von babepedia.com (`bporg_known`). Auf Profilseiten zeigt es „✓ schon im Organizer“; übernommene Profile werden der Liste hinzugefügt.
