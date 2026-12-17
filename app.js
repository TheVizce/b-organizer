/* Babe Organizer – läuft komplett im Browser, Daten liegen im localStorage. */
(() => {
  'use strict';

  // ---------- Reiter: Personen (Babepedia) oder fiktive Charaktere (?k=chars) ----------
  // Beide Reiter teilen sich den Code, die Daten sind getrennt (eigene Schlüssel in der IndexedDB, eigener Sync-Ordner).
  const IS_CHARS = /[?&]k=chars\b/.test(location.search);
  if (IS_CHARS) document.documentElement.classList.add('mode-chars');
  // ---------- Handy: Seiten-Zoom per Zwei-Finger-Geste sperren ----------
  // iOS ignoriert maximum-scale bei Gesten; die Bildansicht zoomt selbst (Doppeltipp), braucht den Browser-Zoom also nicht.
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, (ev) => ev.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (ev) => { if (ev.touches.length > 1 || (typeof ev.scale === 'number' && ev.scale !== 1)) ev.preventDefault(); }, { passive: false });
  // ---------- Schema (identisch zum Userscript) ----------
  // Charaktere: Geschlecht, Größe, Cup und die Bild-URL-Felder sind entfallen (Nov. 2026). Vorhandene Werte bleiben in den Daten,
  // alte Bild-URLs werden beim Laden zu den Bild-Links verschoben (migrateCharImgs).
  // „Adult“ (Volljährig laut Kanon) entfällt seit Nov. 2026 – Charaktere werden nur nach Design und Persönlichkeit bewertet; alte Werte bleiben in den Daten
  const CHAR_FIELDS = ['Name', 'Full Name', 'AKA', 'Universe', 'Origin', 'Medium', 'Style', 'Species', 'Role', 'First Appearance',
    'Hair color', 'Eye color', 'Body type', 'Voice Actor', 'Actress', 'Wiki URL', 'Reference Links'];
  const FIELDS = IS_CHARS ? CHAR_FIELDS : [
    'Name', 'AKA', 'Profile URL', 'Archive URL', 'Babe ID', 'Main Image URL',
    'Image 2 URL', 'Image 3 URL', 'Image 4 URL', 'User Upload Image URLs', 'Gallery Links', 'Scraped At',
    'Global Rating', 'Votes', 'User Rating', 'Rank', 'Highest Rank', 'Peakdays',
    'Born', 'Exact Birthdate', 'Died', 'Years active', 'Active', 'Active till', 'Birthplace',
    'Nationality', 'Ethnicity', 'Professions', 'Profession Category', 'Sexuality', 'Hair color',
    'Eye color', 'Height', 'Weight', 'Body type', 'Measurements', 'Bra/Cup',
    'Boobs', 'Tattoos', 'Piercings',
    'Website', 'Instagram', 'X / Twitter', 'TikTok', 'YouTube', 'Twitch', 'Reddit',
    'IMDb', 'OnlyFans 1', 'OnlyFans 2', 'Fansly', 'Thronly', 'Boobpedia Link'
  ];
  // Eigene Felder (werden vom Import nie überschrieben, außer der Import bringt selbst Werte mit)
  const OWN_FIELDS = ['Favorite', 'In Ranker', 'My Rating', 'Tags', 'Notes', 'Own Images', 'Own Image URLs', 'Cover',
    'Face Score', 'Body Score', 'Hot Score', 'Cute Score', 'Sympathy Score', 'Design Score', 'Score', 'My Rating (old)', 'Profile Deleted', 'Deleted Since', 'Cover Checked', 'Official Images', 'Scene Images', 'Fan Art', 'Primary Category', 'Image Folder', 'Cover Online', 'Cover Crop', 'Known', 'Estimates'];
  const NO_CSV = new Set(['Own Images', 'Cover', 'Cover Online', 'Cover Crop', 'Estimates']); // lokale Bilder gibt es nur im Browser
  const ALL_FIELDS = [...FIELDS, ...OWN_FIELDS];

  const GROUPS = IS_CHARS ? [
    { title: 'Allgemein', fields: ['Name', 'Full Name', 'AKA', 'Universe', 'Origin', 'Medium', 'Style', 'Species', 'Role', 'First Appearance'] },
    { title: 'Aussehen', fields: ['Hair color', 'Eye color', 'Body type'] },
    { title: 'Eigene Angaben', fields: ['Favorite', 'Design Score', 'Known', 'Sympathy Score', 'Score', 'Tags', 'Notes', 'Cover Checked'] },
    { title: 'Darstellung', fields: ['Voice Actor', 'Actress'] },
    { title: 'Bilder', fields: ['Own Images', 'Own Image URLs', 'Image Folder'] },
    { title: 'Links', fields: ['Wiki URL', 'Reference Links'] }
  ] : [
    { title: 'Allgemein', fields: ['Name', 'AKA', 'Born', 'Exact Birthdate', 'Died', 'Birthplace', 'Nationality', 'Ethnicity', 'Professions', 'Profession Category', 'Sexuality', 'Years active', 'Active', 'Active till'] },
    { title: 'Aussehen', fields: ['Hair color', 'Eye color', 'Height', 'Weight', 'Body type', 'Measurements', 'Bra/Cup', 'Boobs', 'Tattoos', 'Piercings'] },
    { title: 'Eigene Angaben', fields: ['Favorite', 'Face Score', 'Body Score', 'Hot Score', 'Cute Score', 'Known', 'Sympathy Score', 'Score', 'My Rating (old)', 'Tags', 'Notes', 'Cover Checked'] },   // "In Ranker" bleibt in den Daten, wird aber nicht mehr angezeigt
    { title: 'Babepedia', fields: ['Profile URL', 'Profile Deleted', 'Deleted Since', 'Archive URL', 'Babe ID', 'Global Rating', 'Votes', 'User Rating', 'Rank', 'Highest Rank', 'Peakdays', 'Scraped At'] },
    { title: 'Bilder', fields: ['Own Images', 'Own Image URLs', 'Image Folder', 'Main Image URL', 'Image 2 URL', 'Image 3 URL', 'Image 4 URL', 'User Upload Image URLs', 'Gallery Links'] },
    { title: 'Links', fields: ['Website', 'Instagram', 'X / Twitter', 'TikTok', 'YouTube', 'Twitch', 'Reddit', 'IMDb', 'OnlyFans 1', 'OnlyFans 2', 'Fansly', 'Thronly', 'Boobpedia Link'] }
  ];
  const LINK_FIELDS = GROUPS[5].fields;

  const TYPES = {
    'Born': 'date', 'Died': 'date', 'Scraped At': 'date',
    'Exact Birthdate': 'bool', 'Active': 'bool', 'Favorite': 'bool', 'In Ranker': 'bool', 'Profile Deleted': 'bool', 'Deleted Since': 'date', 'Cover Checked': 'bool',
    'Tattoos': ['n/a', 'Ja', 'Nein'], 'Piercings': ['n/a', 'Ja', 'Nein'],
    'Boobs': ['', 'Real/Natural', 'Fake/Enhanced', 'Real (Removed implants)', 'Unknown'],
    'Height': 'num', 'Weight': 'num', 'Global Rating': 'num', 'Votes': 'num', 'User Rating': 'num',
    'Rank': 'num', 'Highest Rank': 'num', 'Peakdays': 'num', 'Years active': 'num', 'Active till': 'num',
    'My Rating': 'num', 'My Rating (old)': 'num', 'Score': 'num',
    'Face Score': 'score', 'Body Score': 'score', 'Hot Score': 'score', 'Cute Score': 'score', 'Sympathy Score': 'score', 'Design Score': 'score',
    'User Upload Image URLs': 'area', 'Own Image URLs': 'area', 'Gallery Links': 'area', 'Notes': 'area', 'Reference Links': 'area',
    // Charaktere
    'Medium': ['', 'Spiel', 'Anime', 'Manga', 'Comic', 'Cartoon', 'Serie', 'Film', 'Buch', 'Sonstiges'],
    'Style': ['', '2D Anime/Manga', '2D Cartoon/Comic', '2D Pixel', '3D Spiel/CGI', 'Realfilm', 'Sonstiges'],
    'Role': ['', 'Hauptfigur', 'Nebenfigur', 'Antagonistin', 'spielbare Figur', 'Begleiterin'],
    'Adult': ['', 'ja', 'nein', 'unklar'],
    'Known': ['', 'ja', 'nein'],
    'First Appearance': 'num'
  };
  // Charaktere: Werte auf Deutsch (wie im Ranker-Reiter „Charaktere“) und als feste Auswahl, damit nichts zerfasert
  if (IS_CHARS) Object.assign(TYPES, {
    'Hair color': ['', 'Schwarz', 'Braun', 'Blond', 'Rot', 'Kupfer', 'Orange', 'Rosa', 'Lila', 'Blau', 'Hellblau', 'Grün', 'Weiß', 'Silber', 'Grau', 'Mehrfarbig', 'Sonstiges'],
    'Eye color': ['', 'Braun', 'Blau', 'Grün', 'Grau', 'Haselnuss', 'Rot', 'Gelb/Gold', 'Lila', 'Rosa', 'Orange', 'Weiß', 'Schwarz', 'Mehrfarbig', 'Sonstiges'],
    'Body type': ['', 'Zierlich', 'Schlank', 'Durchschnittlich', 'Athletisch', 'Muskulös', 'Kurvig', 'Mollig'],
    'Height': 'num'
  });
  // Einmalige Umstellung englischer Werte (Notion-Import) auf Deutsch
  const CHAR_DE = {
    'Species': { 'human': 'Mensch', 'humanoid': 'Humanoid' },
    'Hair color': { 'black': 'Schwarz', 'brown': 'Braun', 'blonde': 'Blond', 'blond': 'Blond', 'red': 'Rot', 'copper': 'Kupfer', 'orange': 'Orange', 'pink': 'Rosa', 'purple': 'Lila',
      'blue': 'Blau', 'light blue': 'Hellblau', 'green': 'Grün', 'white': 'Weiß', 'silver': 'Silber', 'grey': 'Grau', 'gray': 'Grau' },
    'Eye color': { 'brown': 'Braun', 'blue': 'Blau', 'green': 'Grün', 'grey': 'Grau', 'gray': 'Grau', 'hazel': 'Haselnuss', 'red': 'Rot', 'purple': 'Lila', 'black': 'Schwarz' },
    'Medium': { 'game': 'Spiel', 'videospiel': 'Spiel', 'videogame': 'Spiel', 'video game': 'Spiel', 'series': 'Serie', 'book': 'Buch', 'movie': 'Film' },
    'Style': { '3d game/cgi': '3D Spiel/CGI' }
  };
  // Doppelte Schreibweisen eines Universums zusammenführen (auf Wunsch des Nutzers)
  const UNIVERSE_ALIAS = { 'cyberpunk2077': ['Cyberpunk 2077'], 'nier: automata': ['NieR', 'NieR:Automata'], 'nier:automata': ['NieR', 'NieR:Automata'] };
  function germanizeChar(e) {
    const ua = UNIVERSE_ALIAS[v(e, 'Universe').toLowerCase()];
    if (ua) { e.Universe = ua[0]; if (ua[1] && !v(e, 'Origin')) e.Origin = ua[1]; e._updated = Date.now(); deriveChanged = true; }
    for (const [f, map] of Object.entries(CHAR_DE)) {
      const cur = v(e, f), de = cur && map[cur.toLowerCase()];
      if (de && de !== cur) { e[f] = de; deriveChanged = true; }
    }
  }
  const HINTS = {
    'Reference Links': 'ein Link pro Zeile – z. B. Fandom, Wikipedia, MyAnimeList, Booru; erscheinen in der Detailansicht mit dem Namen der Seite', 'Wiki URL': 'Hauptquelle, z. B. die Fandom-Seite',
    'Height': 'in cm', 'Weight': 'in kg', 'Measurements': 'Brust-Taille-Hüfte, z. B. 86-61-89', 'Bra/Cup': 'nur Cup, z. B. D',
    'Tags': 'kommagetrennt', 'My Rating': '1–10, wird aus den Kategorien berechnet, sobald Gesicht, Body und Hot/Cute bewertet sind', 'Score': 'berechnet (1–10 mit Nachkomma)', 'My Rating (old)': 'Bewertung vor dem Kategorie-System', 'Face Score': '1–5, inkl. Haare', 'Body Score': '1–5', 'Hot Score': '1–5', 'Cute Score': '1–5', 'Sympathy Score': 'erlebt: 1–5 · nur Eindruck: 2 / 2,5 / 3', 'Known': 'erlebt = als Person erlebt (Interviews, Videos, Posts; Figuren: Serie/Spiel) · nur Eindruck = Gesicht/Name, Ausstrahlung. Steuert die Sympathie-Skala', 'User Rating': 'deine Bewertung auf Babepedia', 'Years active': 'Startjahr', 'Active till': 'Endjahr, falls inaktiv',
    'User Upload Image URLs': 'kommagetrennt', 'Own Image URLs': 'Bild-Adressen, die du selbst einträgst – Babepedia-Updates ändern sie nie. ✕ entfernt einen Link, ★ macht ihn zum Kachelbild.', 'Gallery Links': 'kommagetrennt',
    'Exact Birthdate': 'aus = nur Jahr bekannt', 'Professions': 'kommagetrennt, wie auf Babepedia',
    'Universe': 'Franchise/Werk, z. B. Overwatch, Fire Emblem (im Ranker: Herkunft)', 'Origin': 'konkreter Teil, z. B. Fire Emblem Fates', 'Species': 'z. B. Human, Humanoid, Elfe, Android',
    'Adult': 'Bewerten (Kategorien) ist nur bei „ja“ möglich', 'First Appearance': 'Jahr des ersten Auftritts', 'Voice Actor': 'Sprecherin (Original)', 'Actress': 'Darstellerin (Realfilm, Motion Capture)',
    'Full Name': 'vollständiger Name, falls anders'
  };
  if (IS_CHARS) HINTS['Own Image URLs'] = 'Neue Links bekommen die Art aus der Auswahl daneben (Standard: unklar). Der Knopf unten links am Bild wechselt Offiziell → Szene → Fan → Unklar, ✕ entfernt, ★ macht zum Kachelbild (geht bei jeder Art).';
  const IMAGE_FIELDS = ['Main Image URL', 'Image 2 URL', 'Image 3 URL', 'Image 4 URL', 'User Upload Image URLs'];
  const previewHTML = (val) => splitList(val).filter(u => /^https?:\/\//i.test(u))
    .map(u => `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-full="${esc(u)}" data-fallback="✕">`).join('');
  const UNITS = { 'Height': ' cm', 'Weight': ' kg', 'Measurements': ' cm' };

  // Alle Nationality-Werte von Babepedia (Advanced Search) + übliche Schreibvarianten -> Ländercode
  const NATIONALITY_CODES = {
      'afghan': 'AF', 'albanian': 'AL', 'algerian': 'DZ', 'american': 'US', 'american samoan': 'AS',
      'andorran': 'AD', 'angolan': 'AO', 'anguillian': 'AI', 'antarctic': 'AQ', 'antiguan': 'AG', 'argentine': 'AR',
      'argentinian': 'AR', 'armenian': 'AM', 'aruban': 'AW', 'australian': 'AU', 'austrian': 'AT',
      'azerbaijani': 'AZ', 'azeri': 'AZ', 'bahamian': 'BS', 'bahraini': 'BH', 'bajan': 'BB', 'bangladeshi': 'BD',
      'barbadian': 'BB', 'belarusian': 'BY', 'belgian': 'BE', 'belizean': 'BZ', 'beninese': 'BJ', 'bermudian': 'BM',
      'bhutanese': 'BT', 'bolivian': 'BO', 'bosnian': 'BA', 'botswanan': 'BW', 'bouvet islander': 'BV',
      'brazilian': 'BR', 'british': 'GB', 'british virgin islander': 'VG', 'bruneian': 'BN', 'bulgarian': 'BG',
      'burkinabe': 'BF', 'burmese': 'MM', 'burundian': 'BI', 'cambodian': 'KH', 'cameroonian': 'CM',
      'canadian': 'CA', 'cape verdean': 'CV', 'caymanian': 'KY', 'central african': 'CF', 'chadian': 'TD',
      'chilean': 'CL', 'chinese': 'CN', 'christmas islander': 'CX', 'cocos islander': 'CC', 'colombian': 'CO',
      'comorian': 'KM', 'congolese': 'CD', 'cook islander': 'CK', 'costa rican': 'CR', 'croatian': 'HR',
      'cuban': 'CU', 'curacaoan': 'CW', 'cypriot': 'CY', 'czech': 'CZ', 'czechoslovak': 'CZ', 'danish': 'DK',
      'djiboutian': 'DJ', 'dominican': 'DO', 'dominican dominica': 'DM', 'dutch': 'NL', 'dutch antillean': 'CW',
      'east timorese': 'TL', 'ecuadorian': 'EC', 'egyptian': 'EG', 'emirati': 'AE', 'english': 'GB-ENG',
      'equatorial guinean': 'GQ', 'eritrean': 'ER', 'estonian': 'EE', 'ethiopian': 'ET', 'falkland islander': 'FK',
      'faroese': 'FO', 'fijian': 'FJ', 'filipina': 'PH', 'filipino': 'PH', 'finnish': 'FI', 'french': 'FR',
      'french guianese': 'GF', 'french polynesian': 'PF', 'gabonese': 'GA', 'gambian': 'GM', 'georgian': 'GE',
      'german': 'DE', 'ghanaian': 'GH', 'gibraltarian': 'GI', 'greek': 'GR', 'greenlandic': 'GL', 'grenadian': 'GD',
      'guadeloupean': 'GP', 'guamanian': 'GU', 'guatemalan': 'GT', 'guernsey': 'GG', 'guinea-bissauan': 'GW',
      'guinean': 'GN', 'guyanese': 'GY', 'haitian': 'HT', 'heard islander': 'HM', 'honduran': 'HN',
      'hong konger': 'HK', 'hongkonger': 'HK', 'hungarian': 'HU', 'i-kiribati': 'KI', 'icelandic': 'IS',
      'indian': 'IN', 'indonesian': 'ID', 'iranian': 'IR', 'iraqi': 'IQ', 'irish': 'IE', 'israeli': 'IL',
      'italian': 'IT', 'ivorian': 'CI', 'ivory coast': 'CI', 'jamaican': 'JM', 'japanese': 'JP', 'jersey': 'JE',
      'jordanian': 'JO', 'kazakh': 'KZ', 'kazakhstani': 'KZ', 'kenyan': 'KE', 'kittitian': 'KN', 'kiwi': 'NZ',
      'korean': 'KR', 'kosovar': 'XK', 'kuwaiti': 'KW', 'kyrgyz': 'KG', 'kyrgyzstani': 'KG', 'lao': 'LA',
      'laotian': 'LA', 'latvian': 'LV', 'lebanese': 'LB', 'liberian': 'LR', 'libyan': 'LY', 'liechtensteiner': 'LI',
      'lithuanian': 'LT', 'luxembourger': 'LU', 'luxembourgish': 'LU', 'macanese': 'MO', 'macedonian': 'MK',
      'mahoran': 'YT', 'malagasy': 'MG', 'malawian': 'MW', 'malaysian': 'MY', 'maldivian': 'MV', 'malian': 'ML',
      'maltese': 'MT', 'manx': 'IM', 'marshallese': 'MH', 'martiniquais': 'MQ', 'mauritanian': 'MR',
      'mauritian': 'MU', 'mexican': 'MX', 'micronesian': 'FM', 'moldovan': 'MD', 'monacan': 'MC',
      'monegasque': 'MC', 'mongolian': 'MN', 'montenegrin': 'ME', 'montserratian': 'MS', 'moroccan': 'MA',
      'mosotho': 'LS', 'motswana': 'BW', 'mozambican': 'MZ', 'namibian': 'NA', 'nauruan': 'NR', 'nepalese': 'NP',
      'nepali': 'NP', 'new caledonian': 'NC', 'new zealand': 'NZ', 'new zealander': 'NZ', 'ni-vanuatu': 'VU',
      'nicaraguan': 'NI', 'nigerian': 'NG', 'nigerien': 'NE', 'niuean': 'NU', 'norfolk islander': 'NF',
      'north korean': 'KP', 'north macedonian': 'MK', 'northern irish': 'GB', 'northern mariana islander': 'MP',
      'norwegian': 'NO', 'omani': 'OM', 'pakistani': 'PK', 'palauan': 'PW', 'palestinian': 'PS', 'panamanian': 'PA',
      'papua new guinean': 'PG', 'paraguayan': 'PY', 'persian': 'IR', 'peruvian': 'PE', 'pitcairn islander': 'PN',
      'polish': 'PL', 'portuguese': 'PT', 'puerto rican': 'PR', 'qatari': 'QA', 'reunionese': 'RE',
      'romanian': 'RO', 'russian': 'RU', 'rwandan': 'RW', 'sahrawi': 'EH', 'saint helenian': 'SH',
      'saint lucian': 'LC', 'saint vincentian': 'VC', 'saint-pierrais': 'PM', 'salvadoran': 'SV',
      'salvadorian': 'SV', 'sammarinese': 'SM', 'samoan': 'WS', 'sao tomean': 'ST', 'saudi': 'SA',
      'saudi arabian': 'SA', 'scottish': 'GB-SCT', 'senegalese': 'SN', 'serbian': 'RS', 'seychellois': 'SC',
      'sierra leonean': 'SL', 'singaporean': 'SG', 'slovak': 'SK', 'slovakian': 'SK', 'slovene': 'SI',
      'slovenian': 'SI', 'solomon islander': 'SB', 'somali': 'SO', 'south african': 'ZA', 'south georgian': 'GS',
      'south korean': 'KR', 'south sudanese': 'SS', 'soviet': 'RU', 'spanish': 'ES', 'sri lankan': 'LK',
      'sudanese': 'SD', 'surinamese': 'SR', 'surinamer': 'SR', 'svalbard': 'SJ', 'swazi': 'SZ', 'swedish': 'SE', 'swiss': 'CH',
      'syrian': 'SY', 'taiwanese': 'TW', 'tajik': 'TJ', 'tajikistani': 'TJ', 'tanzanian': 'TZ', 'thai': 'TH',
      'tobagonian': 'TT', 'togolese': 'TG', 'tokelauan': 'TK', 'tongan': 'TO', 'trinidadian': 'TT',
      'tunisian': 'TN', 'turkish': 'TR', 'turkmen': 'TM', 'turks and caicos islander': 'TC', 'tuvaluan': 'TV',
      'u.s. virgin islander': 'VI', 'ugandan': 'UG', 'ukrainian': 'UA', 'uruguayan': 'UY', 'uzbek': 'UZ',
      'uzbekistani': 'UZ', 'vatican': 'VA', 'venezuelan': 'VE', 'vietnamese': 'VN', 'wallisian': 'WF',
      'welsh': 'GB-WLS', 'yemeni': 'YE', 'yugoslav': 'RS', 'zambian': 'ZM', 'zimbabwean': 'ZW'
  };

  // ---------- Deutsche Anzeige für Babepedia-Werte (gespeichert bleibt alles englisch: Import, Babepedia-Updates und Ranker brauchen die Originalwerte) ----------
  const DE_VAL = IS_CHARS ? {} : {
    'Hair color': { Brown: 'Braun', Black: 'Schwarz', Blonde: 'Blond', Red: 'Rot', Auburn: 'Kastanienrot', Brunette: 'Brünett', Grey: 'Grau', Gray: 'Grau', White: 'Weiß', Pink: 'Pink', Blue: 'Blau', Purple: 'Lila', Green: 'Grün', Other: 'Andere' },
    'Eye color': { Brown: 'Braun', Blue: 'Blau', Green: 'Grün', Hazel: 'Haselnuss', Grey: 'Grau', Gray: 'Grau', Black: 'Schwarz', Other: 'Andere' },
    'Body type': { Slim: 'Schlank', Average: 'Durchschnittlich', Athletic: 'Sportlich', Chubby: 'Mollig', BBW: 'BBW (kurvig)', Muscular: 'Muskulös', Curvy: 'Kurvig', Petite: 'Zierlich' },
    'Ethnicity': { Caucasian: 'Europäisch', Asian: 'Asiatisch', Latin: 'Lateinamerikanisch', Black: 'Schwarz', 'Middle Eastern': 'Nahöstlich', 'Native American': 'Indigen-amerikanisch', 'Mixed-race': 'Gemischt', Other: 'Andere' },
    'Known': { ja: 'erlebt', nein: 'nur Eindruck' },
    'Sexuality': { Straight: 'Hetero', Bisexual: 'Bisexuell', Lesbian: 'Lesbisch', Pansexual: 'Pansexuell', Asexual: 'Asexuell', Unknown: 'Unbekannt' },
    'Boobs': { 'Real/Natural': 'Natürlich', 'Fake/Enhanced': 'Vergrößert', 'Unknown': 'Unbekannt', 'Real (Removed implants)': 'Natürlich (Implantate entfernt)' },
    'Tattoos': { 'n/a': 'keine Angabe' }, 'Piercings': { 'n/a': 'keine Angabe' },
    'Profession Category': { 'Adult Industry': 'Erotikbranche', 'Music': 'Musik', 'Athletics & Sports': 'Sport', 'Acting & Performing': 'Schauspiel & Bühne', 'TV & Media': 'TV & Medien',
      'Business / Law / Politics': 'Wirtschaft, Recht & Politik', 'Science / Health / Education': 'Wissenschaft, Gesundheit & Bildung', 'Creative & Design': 'Kreativ & Design', 'Modeling': 'Modeln',
      'Digital Content': 'Digitale Inhalte', 'Service & Hospitality': 'Service & Gastronomie', 'Sonstige': 'Sonstige' },
    'Professions': { 'Adult Model': 'Erotikmodel', 'Influencer': 'Influencerin', 'Glamour Model': 'Glamour-Model', 'Model': 'Model', 'Porn Star': 'Pornodarstellerin', 'TikTok Star': 'TikTok-Star',
      'Actress': 'Schauspielerin', 'YouTuber': 'YouTuberin', 'Camgirl': 'Camgirl', 'Cosplayer': 'Cosplayerin', 'Playboy Model': 'Playboy-Model', 'Escort': 'Escort', 'Gamer': 'Gamerin',
      'Musician': 'Musikerin', 'Beauty pageant contestant': 'Schönheitswettbewerb', 'Producer': 'Produzentin', 'MILF Porn Star': 'MILF-Pornodarstellerin', 'Fitness Model': 'Fitness-Model',
      'AV Idol': 'AV-Idol', 'Business Woman': 'Unternehmerin', 'Exotic Dancer': 'Tänzerin (Exotic)', 'Digital Creator': 'Digital Creator', 'Supermodel': 'Supermodel', 'Plus Size Model': 'Plus-Size-Model',
      'TV Host': 'TV-Moderatorin', 'Fetish Model': 'Fetisch-Model', 'Centerfold': 'Centerfold', 'Reality TV Star': 'Reality-TV-Star', 'Gravure Idol': 'Gravure-Idol', 'Activist': 'Aktivistin',
      'Blogger': 'Bloggerin', 'Fitness Trainer': 'Fitnesstrainerin', 'ASMR Star': 'ASMR-Star', 'Director': 'Regisseurin', 'Writer': 'Autorin', 'Artist': 'Künstlerin',
      'Content Creator (Non-Adult)': 'Content Creator (nicht erotisch)', 'Podcaster': 'Podcasterin', 'Voice Actress': 'Synchronsprecherin', 'Comedian': 'Comedian', 'Author': 'Autorin',
      'Stripper': 'Stripperin', 'Photographer': 'Fotografin', 'Presenter': 'Moderatorin', 'Dominatrix': 'Domina', 'Fashion Designer': 'Modedesignerin', 'Hooters Girl': 'Hooters Girl',
      'Hotwife': 'Hotwife', 'Student': 'Studentin', 'Journalist': 'Journalistin', 'Realtor': 'Maklerin', 'Cheerleader': 'Cheerleaderin', 'Dancer': 'Tänzerin', 'Singer': 'Sängerin',
      'Nurse': 'Krankenschwester', 'Teacher': 'Lehrerin', 'Lawyer': 'Anwältin', 'Politician': 'Politikerin', 'Doctor': 'Ärztin', 'Chef': 'Köchin', 'Flight Attendant': 'Flugbegleiterin',
      'Makeup Artist': 'Visagistin', 'Stylist': 'Stylistin', 'Entrepreneur': 'Unternehmerin', 'Bartender': 'Barkeeperin', 'Waitress': 'Kellnerin', 'Streamer': 'Streamerin', 'Twitch Streamer': 'Twitch-Streamerin',
      'Instagram Model': 'Instagram-Model', 'Lingerie Model': 'Dessous-Model', 'Swimsuit Model': 'Bademoden-Model', 'Runway Model': 'Laufsteg-Model', 'Pin-up Model': 'Pin-up-Model', 'Nude Model': 'Aktmodel',
      'OnlyFans Model': 'OnlyFans-Model', 'Webcam Model': 'Webcam-Model', 'Burlesque Dancer': 'Burlesque-Tänzerin', 'Pole Dancer': 'Poledancerin', 'Ring Girl': 'Ringgirl', 'Grid Girl': 'Gridgirl',
      'Weather Presenter': 'Wetteransagerin', 'News Anchor': 'Nachrichtensprecherin', 'Radio Host': 'Radiomoderatorin', 'Sports Presenter': 'Sportmoderatorin', 'Scientist': 'Wissenschaftlerin', 'Engineer': 'Ingenieurin' }
  };
  const DE_PREFIX = { 'Musician': 'Musikerin', 'Sportswoman': 'Sportlerin' };
  const DE_SUB = { 'Singer': 'Sängerin', 'DJ': 'DJ', 'Rapper': 'Rapperin', 'Football Player': 'Fußballerin', 'Wrestler': 'Wrestlerin', 'Race Car Driver': 'Rennfahrerin', 'Runner': 'Läuferin',
    'Tennis Player': 'Tennisspielerin', 'Volleyball Player': 'Volleyballerin', 'Swimmer': 'Schwimmerin', 'Gymnast': 'Turnerin', 'Golfer': 'Golferin', 'Boxer': 'Boxerin', 'Cyclist': 'Radfahrerin',
    'Skier': 'Skifahrerin', 'Surfer': 'Surferin', 'Basketball Player': 'Basketballerin', 'Handball Player': 'Handballerin', 'Ice Hockey Player': 'Eishockeyspielerin', 'Pianist': 'Pianistin', 'Violinist': 'Geigerin', 'Guitarist': 'Gitarristin', 'Drummer': 'Schlagzeugerin' };
  function deVal(f, x) {
    const s0 = String(x == null ? '' : x).trim(), m = DE_VAL[f]; if (!m || !s0) return s0;
    if (m[s0]) return m[s0];
    if (f === 'Ethnicity') { const mm = s0.match(/^Mixed-race \(primarily (.+)\)$/); if (mm) return `Gemischt (überw. ${(m[mm[1]] || mm[1]).replace(/isch$/, 'isch')})`; }
    if (f === 'Professions') { const mm = s0.match(/^(Musician|Sportswoman):\s*(.+)$/); if (mm) return `${DE_PREFIX[mm[1]]}: ${DE_SUB[mm[2]] || mm[2]}`; }
    return s0;
  }
  const deList = (f, val) => DE_VAL[f] ? String(val).split(',').map(x => deVal(f, x)).filter(Boolean).join(', ') : val;
  function flagFor(name) {
      const code = NATIONALITY_CODES[String(name || '').toLowerCase().trim()];
      if (!code) return '';
      if (code.startsWith('GB-')) {
          const sub = { 'GB-ENG': 'eng', 'GB-SCT': 'sct', 'GB-WLS': 'wls' }[code];
          return '\u{1F3F4}' + [...('gb' + sub)].map(c => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('') + '\u{E007F}';
      }
      return [...code].map(c => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)).join('');
  }

  // Nationalität: Flaggen/Klammern entfernen und in einzelne Namen zerlegen
  // Namen, die selbst „and“ enthalten, vor dem Zerlegen schützen
  const NAT_KEEP = [[/turks\s*(?:and|&)\s*caicos\s*islanders?/gi, 'Turks and Caicos Islander']];
  const natNames = (e) => NAT_KEEP.reduce((t, [re, name]) => t.replace(re, name.replace(/ and /g, '\u0001')), String(e.Nationality || ''))
    .split(/[,/&]+|\s+and\s+/i)
    .map(x => x.replace(/\u0001/g, ' and '))
    .map(x => x.replace(/[()]/g, '').replace(/^[^A-Za-zÀ-ž]+/, '').trim())
    .filter(Boolean);
  // Nationalität deutsch anzeigen: „Australian“ → „Australien“ (über den Ländercode; gespeichert bleibt der englische Wert)
  let regionDE = null; try { regionDE = new Intl.DisplayNames(['de'], { type: 'region' }); } catch {}
  const natFlagDE = new Map();   // deutscher Ländername → Flagge (für Statistik/Filter, die nach dem deutschen Namen zusammenfassen)
  function deNat(n) {
    if (IS_CHARS) return n;
    const code = NATIONALITY_CODES[String(n || '').toLowerCase().trim()];
    if (!code) return n;
    let d = n;
    if (code.startsWith('GB-')) d = { 'GB-ENG': 'England', 'GB-SCT': 'Schottland', 'GB-WLS': 'Wales' }[code] || n;
    else if ({ GB: 1, US: 1 }[code]) d = { GB: 'Großbritannien', US: 'USA' }[code];   // kürzer als „Vereinigtes Königreich“/„Vereinigte Staaten“
    else { try { d = (regionDE && regionDE.of(code)) || n; } catch { d = n; } }
    if (!natFlagDE.has(d)) natFlagDE.set(d, flagFor(n));
    return d;
  }
  const withFlag = (n) => { const f = flagFor(n); return f ? `${f} ${deNat(n)}` : deNat(n); };
  const withFlagEN = (n) => { const f = flagFor(n); return f ? `${f} ${n}` : n; };   // Originalwert (Ranker, Export)
  const natDisplay = (e) => [...new Set(natNames(e).map(withFlag))].join(', ');

  // ---- Profession Category: fasst die Professions zu Bereichen zusammen ----
  // Reihenfolge = Sortierung der Bereiche. Eine Person kann in mehreren Bereichen landen.
  const PROFESSION_CATEGORIES = [
      ['Modeling', ['Beauty pageant contestant', 'Fitness Model', 'Glamour Model', 'Gravure Idol', 'Model', 'Plus Size Model', 'Race Queen', 'Ring Girl', 'Supermodel']],
      ['Acting & Performing', ['Actress', 'Ballet Dancer', 'Burlesque Dancer', 'Comedian', 'Cultural / Specialty Dancer', 'Music Video / Commercial Dancer', 'Showgirl', 'Stuntwoman', 'Voice Actress']],
      ['Digital Content', ['ASMR Star', 'Blogger', 'Content Creator (Non-Adult)', 'Cosplayer', 'Digital Creator', 'Gamer', 'Influencer', 'Internet Personality', 'Podcaster', 'TikTok Star', 'Virtual Influencer', 'YouTuber']],
      ['Adult Industry', ['Adult Model', 'Fetish Model', 'AV Idol', 'Camgirl', 'Centerfold', 'Playboy Model', 'Dominatrix', 'Escort', 'Exotic Dancer', 'Hotwife', 'MILF Porn Star', 'Porn Star', 'Stripper']],
      ['TV & Media', ['Celebrity', 'Director', 'Journalist', 'Presenter', 'Producer', 'Radio Host', 'Reality TV Star', 'Sports reporter', 'TV Host', 'Weather Girl']],
      ['Music', ['Musician', 'Musician: Country Singer', 'Musician: DJ', 'Musician: J-pop Idol', 'Musician: K-pop Idol', 'Musician: Rapper', 'Musician: Singer']],
      ['Athletics & Sports', ['Bodybuilder', 'Cheerleader', 'Fitness Trainer', 'Golf Instructor', 'Horseriding Instructor', 'Sportswoman']],
      ['Science / Health / Education', ['Cybersecurity expert', 'Dentist', 'Doctor - Physician', 'First Responder', 'Nurse', 'Professor', 'Programmer', 'Science Communicator', 'Sex Therapist', 'Teacher', 'Veterinarian']],
      ['Business / Law / Politics', ['Activist', 'Barrister', 'Business Woman', 'Lawyer', 'Political Commentator', 'Politician', 'Realtor', 'Royalty']],
      ['Creative & Design', ['Artist', 'Author', 'Fashion Designer', 'Graphic Designer', 'Photographer', 'Writer']],
      ['Service & Hospitality', ['Barista', 'Bartender', 'Beautician', 'Flight Attendant', 'Hairdresser', 'Hooters Girl', 'Nail Designer']],
      ['Sonstige', ['Housewife', 'Military Personnel', 'Paranormal Investigator', 'Student', 'Trucker']]
  ];
  // Für Werte, die (noch) nicht in der Liste stehen: Regeln nach Wortbestandteilen
  const PROFESSION_RULES = [
      [/sportswoman|athlete|player|boxer|fighter|skater|racer|gymnast|swimmer|surfer|skier|wrestler|cyclist|runner/i, 'Athletics & Sports'],
      [/musician|musican|singer|rapper|\bdj\b|pop idol|band/i, 'Music'],
      [/scientist|engineer|doctor|physician|biologist|researcher|veterinar|pharmacist|psycholog|paramedic|midwife/i, 'Science / Health / Education'],
      [/porn|adult (film|actress|model|content)|onlyfans|fetish|nude model|erotic|cam ?girl|cam ?model|webcam|playboy|centerfold|playmate/i, 'Adult Industry'],
      [/hairdresser|hair ?stylist|barber|waitress|stewardess/i, 'Service & Hospitality'],
      [/model/i, 'Modeling'],
      [/dancer|actress|performer/i, 'Acting & Performing'],
      [/host|reporter|presenter|anchor/i, 'TV & Media'],
      [/creator|streamer|youtuber|instagram|tiktok/i, 'Digital Content'],
      [/designer|artist|painter/i, 'Creative & Design']
  ];
  const PROFESSION_INDEX = new Map();
  PROFESSION_CATEGORIES.forEach(([cat, list]) => list.forEach(p => PROFESSION_INDEX.set(normProfession(p), cat)));

  function normProfession(p) {
      return String(p || '').toLowerCase().replace(/\(former\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function professionCategory(p) {
      const n = normProfession(p);
      if (!n) return '';
      if (PROFESSION_INDEX.has(n)) return PROFESSION_INDEX.get(n);
      if (/^sportswoman/.test(n)) return 'Athletics & Sports';
      if (/^musician/.test(n)) return 'Music';
      if (/^scientist/.test(n)) return 'Science / Health / Education';
      for (const [re, cat] of PROFESSION_RULES) if (re.test(p)) return cat;
      return 'Sonstige';
  }
  // "Actress, Model, Sportswoman: Surfer" -> "Modeling, Acting & Performing, Athletics & Sports"
  function professionCategories(professions) {
      const parts = String(professions || '').split(/,(?![^(]*\))/).map(s => s.trim()).filter(Boolean);
      const cats = new Set(parts.map(professionCategory).filter(Boolean));
      const order = PROFESSION_CATEGORIES.map(c => c[0]);
      return [...cats].sort((a, b) => order.indexOf(a) - order.indexOf(b)).join(', ');
  }

  const catList = (e) => String(e[IS_CHARS ? 'Medium' : 'Profession Category'] || '').split(',').map(x => x.trim()).filter(Boolean);
  // ---- Hauptbereich (Personen): von Hand gesetzt ('Primary Category') oder automatisch über eine Rangfolge ----
  // Die Rangfolge (primaryOrder) wird in der IndexedDB gespeichert und mitsynchronisiert; automatische Werte werden nie gespeichert.
  const PRIMARY_DEFAULT = ['Adult Industry', 'Music', 'Athletics & Sports', 'Acting & Performing', 'TV & Media', 'Business / Law / Politics',
    'Science / Health / Education', 'Creative & Design', 'Modeling', 'Digital Content', 'Service & Hospitality', 'Sonstige'];
  const PRIMARY_SHORT = { 'Adult Industry': ['🔞', 'Erotik'], 'Music': ['🎤', 'Musik'], 'Athletics & Sports': ['🏅', 'Sport'], 'Acting & Performing': ['🎬', 'Schauspiel'],
    'TV & Media': ['📺', 'TV & Medien'], 'Business / Law / Politics': ['💼', 'Wirtschaft & Politik'], 'Science / Health / Education': ['🔬', 'Wissenschaft & Bildung'],
    'Creative & Design': ['🎨', 'Kreativ'], 'Modeling': ['📸', 'Modeln'], 'Digital Content': ['📱', 'Digitale Inhalte'], 'Service & Hospitality': ['🍸', 'Service'], 'Sonstige': ['•', 'Sonstige'] };
  if (!IS_CHARS) DE_VAL['Profession Category'] = Object.fromEntries(Object.entries(PRIMARY_SHORT).map(([k, [, l]]) => [k, l]));   // überall dieselben deutschen Namen
  const normPrimaryOrder = (o) => { const ok = Array.isArray(o) ? o.filter(c => PRIMARY_DEFAULT.includes(c)) : []; return [...new Set([...ok, ...PRIMARY_DEFAULT])]; };
  let primaryOrder = PRIMARY_DEFAULT.slice();
  // { cat, manual } oder null
  function primaryCat(e) {
    if (IS_CHARS || !e) return null;
    const cats = catList(e); if (!cats.length) return null;
    const m = String(e['Primary Category'] || '').trim();
    if (m && cats.includes(m)) return { cat: m, manual: true };
    const cat = primaryOrder.find(c => cats.includes(c)) || cats[0];
    return { cat, manual: false };
  }
  const primaryLabel = (c) => (PRIMARY_SHORT[c] || ['', c])[1];
  const primaryIcon = (c) => (PRIMARY_SHORT[c] || [''])[0];
  function setPrimary(e, cat) {
    const cur = primaryCat(e);
    if (cur && cur.manual && cur.cat === cat) delete e['Primary Category'];   // erneut antippen = zurück auf automatisch
    else e['Primary Category'] = cat;
    e._updated = Date.now(); saveQuiet(); refreshItem(e._id);
  }
  // ---- Measurements: werden immer in cm gespeichert (Format Brust-Taille-Hüfte) ----
  const INCH = 2.54;
  function parseMeas(str) {
    const m = String(str || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*[-–—\/x]\s*(\d+(?:\.\d+)?)\s*[-–—\/x]\s*(\d+(?:\.\d+)?)/i);
    return m ? [m[1], m[2], m[3]].map(Number) : null;
  }
  // Wandelt eine Eingabe in "xx-xx-xx" (cm, gerundet) um; unit = 'cm' | 'in'
  function measToCm(str, unit) {
    const p = parseMeas(str);
    if (!p) return String(str || '').trim();
    const f = unit === 'in' ? INCH : 1;
    return p.map(x => Math.round(x * f)).join('-');
  }
  const measInches = (cmStr) => { const p = parseMeas(cmStr); return p ? p.map(x => Math.round(x / INCH)).join('-') : ''; };
  // Alte Werte in Inch erkennen: eine Brustweite unter 60 gibt es in cm praktisch nicht
  const looksLikeInches = (str) => { const p = parseMeas(str); return !!p && p[0] < 60 && p[2] < 70; };

  // Abgeleitete Felder immer aus den Rohdaten neu berechnen
  // Nationalitäten zusammenlegen (gilt für vorhandene Einträge beim Laden und für alles, was neu reinkommt)
  // Babepedia nutzt British teils synonym zu den Landesteilen → alles als British (Irish bleibt Irish)
  const NAT_MERGE = { english: ['🇬🇧', 'British'], scottish: ['🇬🇧', 'British'], welsh: ['🇬🇧', 'British'], 'northern irish': ['🇬🇧', 'British'] };
  let deriveChanged = false;
  function mergeNationality(e) {
    const raw = String(e.Nationality || '');
    if (!raw || !Object.keys(NAT_MERGE).some(k => raw.toLowerCase().includes(k))) return;
    const seen = new Set(), out = [];
    for (const part of raw.split(/\s*,\s*/)) {
      const name = part.replace(/^[^A-Za-z]+/, '').trim();
      const m = NAT_MERGE[name.toLowerCase().replace(/^british\s+/, '')];   // auch „British Welsh“
      const hasFlag = part.trim() !== name;
      const tok = m ? (hasFlag ? `${m[0]} ${m[1]}` : m[1]) : part.trim();
      const key = (m ? m[1] : name).toLowerCase();
      if (!tok || seen.has(key)) continue;
      seen.add(key); out.push(tok);
    }
    const next = out.join(', ');
    if (next !== raw) { e.Nationality = next; deriveChanged = true; }
  }
  // Babepedia-Zusätze entfernen: „?–68.6–81.3 cm (B–W–H) · WHR 0.84“ → „?-69-81“, „F (32F US / 70H JP)“ → „F“
  function cleanMeasurements(x) {
    const t = String(x || '').trim();
    const m = t.replace(/,/g, '.').match(/^(\d+(?:\.\d+)?|\?)\s*[-–—]\s*(\d+(?:\.\d+)?|\?)\s*[-–—]\s*(\d+(?:\.\d+)?|\?)\s*(cm|in(?:ch(?:es)?)?|["″])?/i);
    if (!m || ![1, 2, 3].some(i => m[i] === '?')) return t;   // ohne „?“ kümmert sich measToCm/Zoll-Umrechnung
    const inch = /^(in|inch|inches|"|″)$/i.test(m[4] || '');
    if ([1, 2, 3].every(i => m[i] === '?')) return '';   // gar keine Angabe
    return [m[1], m[2], m[3]].map(v => v === '?' ? '?' : String(Math.round(parseFloat(v) * (inch ? INCH : 1)))).join('-');
  }
  function cleanCup(x) {
    const t = String(x || '').trim();
    const m = t.match(/^([A-Z]{1,3})\s*\(/);          // „F (32F US / 70H JP)“, „D (old cup size: B)“
    return m ? m[1] : t;
  }
  // Datum einer Archiv-Kopie (web.archive.org/web/YYYYMMDD…/) als DDMMYYYY
  const archiveDate = (u) => { const m = String(u || '').match(/web\.archive\.org\/web\/(\d{4})(\d{2})(\d{2})/i); return m ? m[3] + m[2] + m[1] : ''; };
  function cleanValues(e) {
    // „Rank 0“ ist ein Fehler auf Babepedia – lieber leer als 0
    for (const f of ['Rank', 'Highest Rank']) if (String(e[f] || '').trim() === '0') { e[f] = ''; deriveChanged = true; }
    for (const [f, fn] of [['Measurements', cleanMeasurements], ['Bra/Cup', cleanCup]]) {
      if (!e[f]) continue;
      const nx = fn(e[f]);
      if (nx !== e[f]) { e[f] = nx; deriveChanged = true; }
    }
  }
  // ---------- Bewertung nach Kategorien ----------
  // Gesamt = (2·Gesicht + 2·Body + max(Hot, Cute) + 0,1·min(Hot, Cute) + 1,5·Sympathie) / 6,5   (je 1–5)
  // 10er-Wert über scoreToTen (3 = typisch = 7 wie bisher auf Babepedia, ab 4,5 = 10, 1 = 1)
  // Charaktere: nur Design (künstlerische Gestaltung) und Persönlichkeit (Feld „Sympathy Score“, mit erlebt / nur Eindruck).
  // Kein Aussehen/Attraktivität – deshalb ohne Volljährig-Abfrage für alle Figuren bewertbar.
  const SCORE_CATS = IS_CHARS ? [
    { f: 'Design Score', label: 'Design', short: 'DES', hint: 'künstlerische Gestaltung: Outfit, Farben, Silhouette, Wiedererkennbarkeit', half: true, key: 'D' },
    { f: 'Sympathy Score', label: 'Persönlichkeit', short: 'PER', vals: [1, 2, 2.5, 3, 4, 5], key: 'S' }
  ] : [
    { f: 'Face Score', label: 'Gesicht', short: 'GES', hint: 'inkl. Haare', half: true, key: 'G' },
    { f: 'Body Score', label: 'Body', short: 'BOD', half: true, key: 'B' },
    { f: 'Hot Score', label: 'Hot', short: 'HOT', half: true, key: 'H' },
    { f: 'Cute Score', label: 'Cute', short: 'CUT', half: true, key: 'C' },
    { f: 'Sympathy Score', label: 'Sympathie', short: 'SYM', vals: [1, 2, 2.5, 3, 4, 5], key: 'S' }
  ];
  const SCORE_W = { face: 2, body: 2, hotcute: 1, minor: 0.1, sym: 1.5, div: 6.5, symDefault: 2.5 };
  // Leitfaden (nur Beschriftung): Bekannte nutzen 1–5, bei Unbekannten bewegt der Eindruck nur zwischen 2 und 3
  const SYMPATHY_LABELS = { 5: 'Bekannt: sehr sympathisch', 4: 'Bekannt: eher sympathisch', 3: 'Bekannt: durchschnittlich sympathisch · Unbekannt: wirkt eher sympathisch',
    2.5: 'Unbekannt: wirkt durchschnittlich sympathisch', 2: 'Bekannt: eher unsympathisch · Unbekannt: wirkt eher unsympathisch', 1: 'Bekannt: sehr unsympathisch' };
  // Bekanntheit: 'ja' | 'nein' | '' (offen). Unbekannte bekommen nur einen Eindruck (2 / 2,5 / 3).
  const knownOf = (e) => { const k = String((e && e.Known) || '').toLowerCase(); return k === 'ja' ? 'ja' : k === 'nein' ? 'nein' : ''; };
  const SYM_KNOWN = [1, 2, 3, 4, 5], SYM_UNKNOWN = [2, 2.5, 3];
  const SYM_UNK_LABELS = { 2: 'wirkt eher unsympathisch', 2.5: 'wirkt durchschnittlich', 3: 'wirkt eher sympathisch' };
  const SYM_KNOWN_LABELS = { 1: 'sehr unsympathisch', 2: 'eher unsympathisch', 3: 'durchschnittlich', 4: 'eher sympathisch', 5: 'sehr sympathisch' };
  // einmalige Vorbelegung aus vorhandenen Sympathie-Werten (1/4/5 gibt es nur bei Bekannten, 2,5 nur bei Unbekannten)
  function migrateKnown(e) {
    if (e._kn) return false;
    e._kn = 1;   // nur einmal je Eintrag
    if (knownOf(e)) return true;
    const x = num(e['Sympathy Score']);
    e.Known = x == null ? '' : x === 2.5 ? 'nein' : [2, 3].includes(x) ? '' : 'ja';
    return true;
  }
  const SCORE_ANCHORS = '1 = schwach für meine Liste · 3 = typisch · 5 = gehört zu den Besten';
  // Gesamt (1–5) → 10er-Skala. Oberhalb von 3 (= typisch = 7) zählt jeder Punkt doppelt, darunter dreifach,
  // damit die Enden erreichbar sind: 4,5 → 10 · 4 → 9 · 3,5 → 8 · 3 → 7 · 2,5 → 5,5 · 2 → 4 · 1,5 → 2,5 · 1 → 1
  const scoreToTen = (t) => Math.max(1, Math.min(10, t >= 3 ? 7 + (t - 3) * 2 : 7 - (3 - t) * 3));
  function scoreOf(e) {
    const g = (f) => { const n = num(e[f]); return n == null || n < 1 || n > 5 ? null : n; };
    if (IS_CHARS) {   // Charaktere: Design und Persönlichkeit zu gleichen Teilen (Persönlichkeit leer = 2,5)
      const D = g('Design Score'); if (D == null) return null;
      const P = g('Sympathy Score') ?? SCORE_W.symDefault;
      const total = (D + P) / 2;
      return { total, ten: scoreToTen(total), symAssumed: g('Sympathy Score') == null };
    }
    const F = g('Face Score'), B = g('Body Score'); let H = g('Hot Score'), C = g('Cute Score');
    if (F == null || B == null || (H == null && C == null)) return null;
    if (H == null) H = C; if (C == null) C = H;
    const S = g('Sympathy Score') ?? SCORE_W.symDefault;
    const total = (SCORE_W.face * F + SCORE_W.body * B + SCORE_W.hotcute * Math.max(H, C) + SCORE_W.minor * Math.min(H, C) + SCORE_W.sym * S) / SCORE_W.div;
    return { total, ten: scoreToTen(total), symAssumed: g('Sympathy Score') == null };
  }
  function applyScore(e) {
    const s = scoreOf(e);
    if (!s) {
      if (e.Score) e.Score = '';
      // direkte Bewertung gibt es nicht mehr: alten Wert aufheben
      if (v(e, 'My Rating')) { if (!v(e, 'My Rating (old)')) e['My Rating (old)'] = v(e, 'My Rating'); e['My Rating'] = ''; deriveChanged = true; }
      return;
    }
    const ten = (Math.round(s.ten * 10) / 10).toFixed(1);
    const first = !v(e, 'Score');
    e.Score = ten;
    const r = String(Math.round(s.ten));
    if (v(e, 'My Rating') !== r) {
      // alte Bewertung beim ersten Berechnen aufheben
      if (first && v(e, 'My Rating') && !v(e, 'My Rating (old)')) e['My Rating (old)'] = v(e, 'My Rating');
      e['My Rating'] = r;
    }
  }
  const hasScore = (e) => !!v(e, 'Score');
  // Profil-Status: ok · gone-archive (gelöscht, Archiv vorhanden) · gone (gelöscht, kein Archiv)
  // Ein Eintrag aus dem Internet Archive heißt immer: das Babepedia-Profil gab es und es ist gelöscht.
  function profileStatus(e) {
    // von Hand angelegt, nie auf Babepedia (z. B. Personen, die Babepedia nicht aufnimmt)
    if (!/babepedia\.com\/babe\//i.test(v(e, 'Profile URL')) && !v(e, 'Archive URL') && !isTrue(e['Profile Deleted'])) return 'none';
    if (!isTrue(e['Profile Deleted'])) return 'ok';
    return v(e, 'Archive URL') ? 'gone-archive' : 'gone';
  }
  const STATUS_LABEL = { none: 'kein Babepedia-Profil', ok: 'Profil vorhanden', 'gone-archive': 'auf Babepedia gelöscht – Archiv vorhanden', gone: 'auf Babepedia gelöscht – kein Archiv' };
  // Links, die nicht von Babepedia (oder dem Internet Archive) stammen, hat der Nutzer selbst eingetragen →
  // in „Eigene Bild-Links“, damit Babepedia-Updates sie nicht überschreiben
  function moveForeignUploads(e) {
    const ups = splitList(e['User Upload Image URLs']);
    const foreign = ups.filter(u => /^https?:/i.test(u) && !/babepedia\.com|web\.archive\.org/i.test(u));
    if (!foreign.length) return;
    e['User Upload Image URLs'] = ups.filter(u => !foreign.includes(u)).join(', ');
    e['Own Image URLs'] = [...new Set([...splitList(e['Own Image URLs']), ...foreign])].join(', ');
    deriveChanged = true;
  }
  // Ältere Archiv-Einträge hatten die Archiv-Adresse als Profil-Adresse → Original-Adresse herausziehen, Status setzen
  function normalizeArchiveEntry(e) {
    const u = v(e, 'Profile URL');
    const m = u.match(/^https?:\/\/web\.archive\.org\/web\/[^/]+\/(https?:\/\/(?:www\.)?babepedia\.com\/babe\/.+)$/i);
    if (!m) return;
    if (!v(e, 'Archive URL')) e['Archive URL'] = u;
    e['Profile URL'] = m[1].replace(/^http:/, 'https:');
    e['Profile Deleted'] = 'true';
    deriveChanged = true;
  }
  const fmtScoreVal = (x) => x == null || x === '' ? '–' : String(x).replace('.5', '½').replace('.', ',');

  function derive(e) {
    if (!e._id) e._id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    applyScore(e);
    if (migrateKnown(e)) kindsMigrated++;
    if (IS_CHARS) { germanizeChar(e); if (migrateCharImgs(e)) { e._updated = Math.max(Date.now(), e._updated || 0); kindsMigrated++; } if (dropCharGender(e)) kindsMigrated++; if (migrateKinds(e)) { e._updated = Math.max(Date.now(), e._updated || 0); kindsMigrated++; } return e; }   // Babepedia-Bereinigungen gelten nur für Personen
    // Standings verlinken seit Nov. 2026 auf /battles/babe/<Name> – Profil-Link ist /babe/<Name>
    if (/\/battles\/babe\//i.test(e['Profile URL'] || '')) { e['Profile URL'] = e['Profile URL'].replace(/\/battles\/babe\//i, '/babe/'); deriveChanged = true; }
    mergeNationality(e);
    cleanValues(e);
    normalizeArchiveEntry(e);
    moveForeignUploads(e);
    e['Profession Category'] = professionCategories(e.Professions);
    if (looksLikeInches(e.Measurements)) e.Measurements = measToCm(e.Measurements, 'in');
    return e;
  }

  // Bewertungsvergleich: My Rating (Tool) vs. User Rating (Babepedia)
  // Bei gelöschten Profilen ist die alte Babepedia-Note bedeutungslos (nicht mehr änderbar, oft nur Platzhalter) → ignorieren
  const siteRating = (e) => isTrue(e['Profile Deleted']) ? null : num(e['User Rating']);
  // Charaktere: Bewerten nur bei Figuren, die laut Kanon volljährig sind
  const rateable = (e) => true;   // Charaktere: seit Design/Persönlichkeit ohne Volljährig-Abfrage
  function adultAskHTML(e) {
    const a = v(e, 'Adult');
    return `<div class="adult-ask"><p><b>Volljährig laut Kanon?</b> <span class="muted">Die Kategorien-Bewertung (Gesicht, Body, Hot/Cute …) gibt es nur für erwachsene Figuren.</span></p>
      <div class="adult-btns">${['ja', 'nein', 'unklar'].map(x => `<button class="btn small ${a === x ? 'on' : ''}" data-adult="${x}" data-id="${esc(e._id)}">${x}</button>`).join('')}</div>
      ${a === 'nein' || a === 'unklar' ? `<p class="muted">${a === 'nein' ? 'Minderjährig – wird nicht bewertet.' : 'Unklar – erst bewerten, wenn geklärt.'}</p>` : ''}</div>`;
  }
  function setAdult(id, val) {
    const e = byId(id); if (!e) return;
    e.Adult = val; e._updated = Date.now();
    saveQuiet(); refreshItem(id);
  }
  function ratingDiff(e) {
    if (IS_CHARS) { const mine = num(e['My Rating']); return mine === null ? { state: 'none' } : { state: 'mine-only', mine }; }
    if (isTrue(e['Profile Deleted'])) return { state: 'gone' };
    const mine = num(e['My Rating']), site = num(e['User Rating']);
    if (mine === null && site === null) return { state: 'none' };
    if (mine === null) return { state: 'site-only', site };
    if (site === null) return { state: 'mine-only', mine };
    const d = Math.round((mine - site) * 10) / 10;
    return { state: d === 0 ? 'same' : 'diff', mine, site, d };
  }
  const fmtDiff = (d) => (d > 0 ? '+' : '') + String(d).replace('.', ',');

  const STORE_KEY = 'bp-organizer-v1';
  const UI_KEY = IS_CHARS ? 'bp-organizer-ui-chars' : 'bp-organizer-ui';
  // Charaktere: eigene Schlüssel in derselben IndexedDB (Bilder „img:“ gemeinsam, IDs sind eindeutig)
  const K = (k) => IS_CHARS && !String(k).startsWith('img:') ? 'chars:' + k : k;

  // ---------- Zustand ----------
  // Daten liegen in IndexedDB (viel mehr Platz als localStorage, das sich alle *.github.io-Seiten
  // eines Kontos teilen). Der localStorage wird nur noch für kleine UI-Einstellungen genutzt.
  let entries = [];
  let pairsResetAt = {};   // Kategorie-Abgleich: { 'Face Score': ts } – ab da dürfen verglichene Paare wieder vorkommen (synchronisiert)
  let duels = [];   // Kategorie-Abgleich: { id, cat, a, b, va, vb, r: 'a'|'b'|'=', ts } – eigene Liste, wird mit synchronisiert
  let ready = false;
  let SYNC = null;   // GitHub-Sync, siehe initSync()
  const ui = Object.assign({ view: 'grid', sort: 'name' }, safeJSON(localStorage.getItem(UI_KEY), {}));

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  function safeJSON(s, fallback) { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } }
  // ---------- IndexedDB ----------
  const DB_NAME = 'bp-organizer', DB_STORE = 'kv';
  let dbPromise = null;
  function db() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function idbGet(key) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const r = d.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(K(key));
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    });
  }
  async function idbSet(key, value) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(value, K(key));
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('Speichern abgebrochen'));
    });
  }

  // Ohne Reiter-Präfix lesen (z. B. um einen Deep-Link in den richtigen Reiter umzuleiten)
  async function idbGetRaw(key) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const r = d.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(key);
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    });
  }
  async function idbDel(key) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(K(key));
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
    });
  }

  // ---------- Eigene Bilder (lokal in IndexedDB, Schlüssel "img:<id>", Verweis im Eintrag "local:<id>") ----------
  const localUrls = new Map(); // id -> Object-URL
  const LOCAL = 'local:';
  const isLocal = (u) => String(u || '').startsWith(LOCAL);
  const localId = (u) => String(u).slice(LOCAL.length);
  // Liefert eine anzeigbare Adresse ('' wenn ein lokales Bild fehlt)
  const R = (u) => isLocal(u) ? (localUrls.get(localId(u)) || '') : isDir(u) ? dirUrl(u) : u;
  // ---------- Bilder-Ordner auf dem PC (nur lesen, nur für diese Sitzung) ----------
  // Hauptordner wählen (<input webkitdirectory>, geht auch in Firefox) → Unterordner = Personen/Charaktere, darunter beliebig tief (z. B. Shoots).
  // Nichts wird kopiert oder gespeichert; am Eintrag steht nur der Ordnername ('Image Folder'). Verweise „dir:<Pfad>“ gelten nur, solange der Ordner gewählt ist.
  const IMG_EXT = /\.(jpe?g|jfif|png|webp|gif|avif|bmp)$/i;
  let folderIdx = null;            // { root, files: Map(path → File), persons: Map(norm → { name, items: [{ ref, sub, name }] }), total }
  const dirUrls = new Map();
  function isDir(u) { return typeof u === 'string' && u.startsWith('dir:'); }
  const normFolder = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function dirUrl(u) {
    let x = dirUrls.get(u);
    if (!x) { const f = folderIdx && folderIdx.files.get(u.slice(4)); if (!f) return ''; x = URL.createObjectURL(f); dirUrls.set(u, x); }
    return x;
  }
  // Fortschrittsanzeige beim Einlesen (Firefox liest den Ordner, bevor das Tool die Dateien bekommt – das kann dauern)
  let fdProg = null;
  function fdProgress(text, done, total) {
    if (!fdProg) {
      fdProg = document.createElement('div'); fdProg.className = 'fd-progress';
      fdProg.innerHTML = `<div class="fd-pr-t"><span class="fd-spin"></span><b></b><small></small></div><div class="fd-pr-bar"><i></i></div>`;
      document.body.appendChild(fdProg); fdProg.t0 = Date.now();
      fdProg.timer = setInterval(() => { const sec = Math.round((Date.now() - fdProg.t0) / 1000); $('small', fdProg).textContent = sec >= 2 ? `${sec} s` : ''; }, 1000);
    }
    $('b', fdProg).textContent = text;
    const bar = $('.fd-pr-bar', fdProg); bar.classList.toggle('indet', !total);
    $('i', bar).style.width = total ? Math.round(done / total * 100) + '%' : '';
  }
  function fdProgressDone() { if (fdProg) { clearInterval(fdProg.timer); fdProg.remove(); fdProg = null; } }
  async function buildFolderIdx(fileList) {
    const files = new Map(), persons = new Map(); let root = '', total = 0, i = 0;
    const coll = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
    const n = fileList.length;
    for (const f of fileList) {
      if (++i % 2000 === 0) { fdProgress(`Bilder werden zugeordnet: ${i.toLocaleString('de-DE')} von ${n.toLocaleString('de-DE')} Dateien`, i, n); await new Promise(r => setTimeout(r, 0)); }
      const rel = f.webkitRelativePath || f.name; const parts = rel.split('/');
      if (parts.length < 3 || !IMG_EXT.test(f.name) || parts.some(p => p.startsWith('.'))) continue;
      root = parts[0];
      const person = parts[1], key = normFolder(person);
      if (!persons.has(key)) persons.set(key, { name: person, items: [] });
      files.set(rel, f); total++;
      persons.get(key).items.push({ ref: 'dir:' + rel, sub: parts.slice(2, -1).join(' / '), name: f.name, path: rel });
    }
    for (const p of persons.values()) p.items.sort((a, b) => coll.compare(a.sub, b.sub) || coll.compare(a.name, b.name));
    return { root, files, persons, total };
  }
  const folderOf = (e) => { const n = v(e, 'Image Folder'); return n && folderIdx ? folderIdx.persons.get(normFolder(n)) || null : null; };
  const folderImgs = (e) => { const p = folderOf(e); return p ? p.items : []; };
  function pickFolder() {
    const inp = $('#folder-input'); inp.value = '';
    // Sobald das Auswahlfenster zu ist, liest Firefox den Ordner ein, bevor das Tool etwas bekommt → Hinweis anzeigen
    let waiting = true;
    const onFocus = () => { setTimeout(() => { if (waiting) fdProgress('Ordner wird vom Browser eingelesen … (bei vielen Bildern kann das dauern; Firefox fragt evtl. noch „Hochladen?“ – es verlässt nichts den Rechner)'); }, 300); };
    const stop = () => { waiting = false; window.removeEventListener('focus', onFocus); };
    window.addEventListener('focus', onFocus, { once: true });
    inp.addEventListener('cancel', () => { stop(); fdProgressDone(); }, { once: true });
    inp.addEventListener('change', stop, { once: true });
    inp.click();
  }
  async function onFolderPicked(fileList) {
    if (!fileList || !fileList.length) { fdProgressDone(); return; }
    dirUrls.forEach(u => URL.revokeObjectURL(u)); dirUrls.clear();
    fdProgress(`Bilder werden zugeordnet: 0 von ${fileList.length.toLocaleString('de-DE')} Dateien`, 0, fileList.length);
    await new Promise(r => setTimeout(r, 0));
    const idx = await buildFolderIdx(fileList);
    fdProgressDone();
    if (!idx.total) { toast('In diesem Ordner wurden keine Bilder in Unterordnern gefunden. Erwartet: Hauptordner → Ordner je Person → Bilder (auch in weiteren Unterordnern).', 'err'); return; }
    folderIdx = idx; ui.folderRoot = idx.root; saveUI();
    const linked = entries.filter(e => folderOf(e)).length;
    toast(`📁 „${idx.root}“: ${idx.total} Bilder in ${idx.persons.size} Ordnern · ${linked} Einträge verknüpft.`, 'ok');
    folderBtnUI(); render();
    const open = [...idx.persons.keys()].filter(k => !entries.some(e => normFolder(v(e, 'Image Folder')) === k)).length;
    if (open) showFolderMatch();
    const dt = !overlay.hidden && $('.detail', modal); if (dt) showDetail(dt.dataset.detail);
  }
  function folderBtnUI() {
    const b = $('#btn-folder'); if (!b) return;
    b.textContent = folderIdx ? '📁 ✓' : '📁';
    b.title = folderIdx ? `Bilder-Ordner „${folderIdx.root}“ geladen (${folderIdx.total} Bilder) – klicken: zuordnen / neu wählen` : `Bilder-Ordner auf dem PC wählen (nur lesen, für diese Sitzung)${ui.folderRoot ? ` – zuletzt „${ui.folderRoot}“` : ''}`;
    b.classList.toggle('on', !!folderIdx);
  }
  // Zuordnung Ordner → Eintrag: gleicher Name (oder AKA) wird nur vorgeschlagen, gespeichert wird erst nach Bestätigung
  function showFolderMatch() {
    if (!folderIdx) { pickFolder(); return; }
    const label = (e) => `${v(e, 'Name')}${IS_CHARS && v(e, 'Universe') ? ' (' + v(e, 'Universe') + ')' : ''}`;
    const byLabel = new Map(entries.map(e => [label(e), e]));
    const linkedKeys = new Set(entries.map(e => normFolder(v(e, 'Image Folder'))).filter(Boolean));
    const free = entries.filter(e => !v(e, 'Image Folder'));
    const open = [...folderIdx.persons.entries()].filter(([k]) => !linkedKeys.has(k)).sort((a, b) => a[1].name.localeCompare(b[1].name, 'de'));
    const missing = entries.filter(e => v(e, 'Image Folder') && !folderOf(e));
    const rows = open.map(([k, p]) => {
      const cand = free.filter(e => normFolder(v(e, 'Name')) === k || splitList(v(e, 'AKA')).some(a => normFolder(a) === k));
      const sug = cand.length === 1 ? cand[0] : null;
      const th = p.items[0] ? dirUrl(p.items[0].ref) : '';
      return `<div class="lk-row" data-fold="${esc(p.name)}"><label class="chk"><input type="checkbox" data-fd-on ${sug ? 'checked' : ''}></label>
        <span class="lk-img">${th ? `<img src="${esc(th)}" alt="" loading="lazy">` : ''}</span>
        <span class="lk-name"><b>${esc(p.name)}</b><small class="muted">${p.items.length} Bilder${cand.length > 1 ? ` · ${cand.length} mögliche Einträge` : ''}</small></span>
        <input type="text" list="fd-list" data-fd-to value="${esc(sug ? label(sug) : '')}" placeholder="${IS_CHARS ? 'Charakter' : 'Person'} wählen"></div>`;
    }).join('');
    openModal(`
      <div class="modal-head"><h2>📁 Ordner zuordnen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help lk">
        <p>Hauptordner <b>„${esc(folderIdx.root)}“</b>: ${folderIdx.total} Bilder in ${folderIdx.persons.size} Ordnern · ${folderIdx.persons.size - open.length} schon verknüpft.
        Gleiche Namen sind vorausgewählt – bitte kurz prüfen. Gespeichert wird nur der Ordnername am Eintrag; die Bilder bleiben auf dem PC.</p>
        ${missing.length ? `<p class="muted">⚠︎ ${missing.length} Einträge sind mit einem Ordner verknüpft, der hier fehlt: ${missing.slice(0, 8).map(e => esc(v(e, 'Name') + ' → ' + v(e, 'Image Folder'))).join(', ')}${missing.length > 8 ? ' …' : ''}</p>` : ''}
        <div id="fd-body" class="lk-body">${rows || '<p class="muted">Alle Ordner sind schon verknüpft.</p>'}</div>
        <datalist id="fd-list">${free.map(e => `<option value="${esc(label(e))}">`).join('')}</datalist>
        <div class="form-foot"><button class="btn" data-fd-pick>Anderen Ordner wählen…</button><span style="flex:1"></span><button class="btn" data-action="close">Abbrechen</button>${rows ? `<button class="btn primary" data-fd-save>Ausgewählte verknüpfen</button>` : ''}</div>
      </div>`);
    const body = $('#fd-body');
    body.addEventListener('input', (ev) => { const r = ev.target.closest('.lk-row'); if (r && ev.target.matches('[data-fd-to]')) $('[data-fd-on]', r).checked = byLabel.has(ev.target.value); });
    modal.querySelector('[data-fd-pick]').addEventListener('click', () => { closeModal(true); pickFolder(); });
    const sv = modal.querySelector('[data-fd-save]');
    if (sv) sv.addEventListener('click', () => {
      let n = 0, bad = 0; const used = new Set();
      for (const r of $$('.lk-row', body)) {
        if (!$('[data-fd-on]', r).checked) continue;
        const e = byLabel.get($('[data-fd-to]', r).value);
        if (!e || used.has(e._id)) { bad++; continue; }
        used.add(e._id); e['Image Folder'] = r.dataset.fold; e._updated = Date.now(); n++;
      }
      if (n) save();
      closeModal(true); render();
      toast(`${n} Ordner verknüpft${bad ? ` · ${bad} ohne passenden Eintrag übersprungen` : ''}.`, n ? 'ok' : '');
    });
  }
  // Eigener kleiner Betrachter für Ordner-Bilder (Pfeile, Esc; Bild als Kachelbild/eigenes Bild übernehmen)
  let fview = null;
  function openFolderViewer(e, i) {
    const items = folderImgs(e); if (!items.length) return;
    const el = document.createElement('div'); el.className = 'fv';
    el.innerHTML = `<div class="fv-top"><b class="fv-name"></b><span class="fv-sub muted"></span><span class="fv-count muted"></span>
      <button class="btn small" data-fv="own" title="Kopie dieses Bildes in die eigenen Bilder übernehmen (wird dann im Browser gespeichert)">＋ zu eigenen Bildern</button>
      <button class="btn small primary" data-fv="cover" title="Als Kachelbild übernehmen (Kopie in die eigenen Bilder)">★ als Kachelbild</button>
      <button class="vw-x" data-fv="close" aria-label="Schließen">×</button></div>
      <div class="fv-stage"><button class="vw-arrow prev" data-fv="prev" aria-label="zurück">‹</button><img alt="" draggable="false"><button class="vw-arrow next" data-fv="next" aria-label="weiter">›</button></div>`;
    document.body.appendChild(el);
    fview = { el, id: e._id, items, i };
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-fv]'); if (!b) return;
      const a = b.dataset.fv;
      if (a === 'close') return closeFolderViewer();
      if (a === 'prev') return fvStep(-1);
      if (a === 'next') return fvStep(1);
      if (a === 'own' || a === 'cover') return fvAdopt(a === 'cover');
    });
    let x0 = null;
    el.addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', (ev) => { if (x0 == null) return; const dx = ev.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) fvStep(dx < 0 ? 1 : -1); });
    fvShow();
  }
  function fvShow() {
    const f = fview, it = f.items[f.i], e = byId(f.id);
    $('img', f.el).src = dirUrl(it.ref);
    $('.fv-name', f.el).textContent = e ? v(e, 'Name') : '';
    $('.fv-sub', f.el).textContent = it.sub ? '📂 ' + it.sub : '';
    $('.fv-count', f.el).textContent = `${f.i + 1} / ${f.items.length}`;
    [f.items[f.i + 1], f.items[f.i - 1]].filter(Boolean).forEach(x => { const p = new Image(); p.src = dirUrl(x.ref); });
  }
  function fvStep(d) { const f = fview; f.i = (f.i + d + f.items.length) % f.items.length; fvShow(); }
  function closeFolderViewer() { if (!fview) return; fview.el.remove(); fview = null; }
  async function fvAdopt(asCover) {
    const f = fview, e = byId(f.id), it = f.items[f.i], file = folderIdx && folderIdx.files.get(it.path);
    if (!e || !file) return;
    try {
      const ref = await storeLocalImage(file);
      e['Own Images'] = [...splitList(e['Own Images']), ref].join(', ');
      if (asCover) { keepOnlineAsAlt(e, ref); e.Cover = ref; }
      e._updated = Date.now(); save(); refreshItem(e._id);
      toast(asCover ? 'Als Kachelbild übernommen.' : 'Zu den eigenen Bildern hinzugefügt.', 'ok');
      const dt = !overlay.hidden && $('.detail', modal); if (dt && dt.dataset.detail === e._id) showDetail(e._id);
    } catch (err) { toast('Übernehmen fehlgeschlagen: ' + (err && err.message || err), 'err'); }
  }
  function fviewKey(ev) {
    const k = ev.key;
    if (k === 'Escape') { ev.preventDefault(); closeFolderViewer(); }
    else if (k === 'ArrowRight' || k === ' ') { ev.preventDefault(); fvStep(1); }
    else if (k === 'ArrowLeft') { ev.preventDefault(); fvStep(-1); }
    else if (k === 'k' || k === 'K') { ev.preventDefault(); fvAdopt(true); }
  }
  // Detailansicht: aufklappbare Galerie „Weitere Bilder“, gruppiert nach Unterordner
  const FD_PAGE = 48;
  function folderSecHTML(e) {
    const name = v(e, 'Image Folder');
    if (!name) return '';
    if (!folderIdx) return `<div class="sec fd-off">📁 Bilder-Ordner „${esc(name)}“ verknüpft – <button class="linklike" data-fd-choose>Hauptordner wählen</button>, um die Bilder hier zu sehen (nur am PC).</div>`;
    const p = folderOf(e);
    if (!p) return `<div class="sec fd-off">📁 Ordner „${esc(name)}“ ist im gewählten Hauptordner „${esc(folderIdx.root)}“ nicht vorhanden.</div>`;
    const groups = new Map(); p.items.forEach((it, i) => { if (!groups.has(it.sub)) groups.set(it.sub, []); groups.get(it.sub).push([it, i]); });
    const more = (fdMore.get(e._id) || new Set());
    const grp = [...groups.entries()].map(([sub, list]) => {
      const show = more.has(sub) ? list : list.slice(0, FD_PAGE);
      return `<div class="fd-grp">${groups.size > 1 || sub ? `<h4>📂 ${esc(sub || 'ohne Unterordner')} <span class="muted">(${list.length})</span></h4>` : ''}
        <div class="fd-grid">${show.map(([it, i]) => `<button class="fd-th" data-fd-i="${i}" data-id="${esc(e._id)}" title="${esc(it.name)}"><img src="${esc(dirUrl(it.ref))}" alt="" loading="lazy" decoding="async"></button>`).join('')}
        ${list.length > show.length ? `<button class="fd-more" data-fd-more="${esc(sub)}" data-id="${esc(e._id)}">alle ${list.length} zeigen</button>` : ''}</div></div>`;
    }).join('');
    return `<details class="sec fd-sec" ${ui.fdOpen ? 'open' : ''}><summary><h3>📁 Weitere Bilder (${p.items.length}) <span class="muted">Ordner „${esc(p.name)}“${groups.size > 1 ? ` · ${groups.size} Unterordner` : ''}</span></h3></summary>${grp}</details>`;
  }
  const fdMore = new Map();

  document.addEventListener('toggle', (ev) => {
    const t = ev.target; if (!t.classList) return;
    if (t.classList.contains('fd-sec')) { ui.fdOpen = t.open; saveUI(); }
    if (t.classList.contains('dsec') && !t.dataset.noSave) { ui.dOpen = Object.assign({}, ui.dOpen, { [t.dataset.dsec]: t.open }); saveUI(); }
  }, true);

  async function loadLocalImages() {
    const d = await db();
    const range = IDBKeyRange.bound('img:', 'img:\uffff');
    const [keys, vals] = await Promise.all(['getAllKeys', 'getAll'].map(m => new Promise((res, rej) => {
      const r = d.transaction(DB_STORE, 'readonly').objectStore(DB_STORE)[m](range);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    })));
    keys.forEach((k, i) => {
      const id = String(k).slice(4);
      if (!localUrls.has(id) && vals[i] instanceof Blob) localUrls.set(id, URL.createObjectURL(vals[i]));
    });
  }
  // Verkleinert ein Bild auf max. 1600 px und speichert es als JPEG
  async function processImage(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error(`„${file.name}“: Bildformat wird nicht unterstützt`); }
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Umwandlung fehlgeschlagen')), 'image/jpeg', 0.85));
  }
  async function storeLocalImage(file) {
    const blob = await processImage(file);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await idbSet('img:' + id, blob);
    localUrls.set(id, URL.createObjectURL(blob));
    return LOCAL + id;
  }
  async function deleteLocalImages(refs) {
    for (const r of refs) {
      if (!isLocal(r)) continue;
      const id = localId(r);
      try { await idbDel('img:' + id); } catch {}
      const u = localUrls.get(id); if (u) URL.revokeObjectURL(u);
      localUrls.delete(id);
    }
  }
  const blobToDataUrl = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });

  async function load() {
    let d = await idbGet('entries');
    if (IS_CHARS) {
      kindsMigrated = 0;
      const arr = (Array.isArray(d) ? d : []).map(derive);
      if (kindsMigrated) {
        try { await idbSet('entries', arr); }
        catch (err) { toast('Speichern der Bildarten-Umstellung fehlgeschlagen: ' + (err && err.message || err), 'err'); }
      }
      return arr;
    }
    if (!Array.isArray(d)) {
      // Umzug aus dem alten localStorage (Version bis 13.6)
      const old = safeJSON(localStorage.getItem(STORE_KEY), null);
      d = Array.isArray(old) ? old : [];
      if (d.length) {
        await idbSet('entries', d);
        toast(`${d.length} Einträge in den neuen Speicher übernommen.`, 'ok');
      }
    }
    // Alten localStorage-Eintrag entfernen -> Platz für die anderen GitHub-Pages-Tools
    if (localStorage.getItem(STORE_KEY) !== null && Array.isArray(await idbGet('entries'))) {
      try { localStorage.removeItem(STORE_KEY); } catch {}
    }
    return d.map(derive);
  }

  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(IS_CHARS ? 'bp-organizer-chars' : 'bp-organizer') : null;
  // Speichert; wirft bei Fehler, damit z. B. die Übernahme vom Userscript nicht bestätigt wird
  // ---------- Feld-Zeitstempel für den Abgleich ----------
  // Der Sync vergleicht ganze Einträge: die jüngste Fassung gewinnt komplett. Ändert ein Gerät mit altem Stand
  // einen Eintrag (auch automatisch, z. B. Ranker-Stand), würde es neuere Änderungen anderer Geräte überschreiben.
  // Deshalb merkt sich jeder Eintrag in _fu, wann welches Feld zuletzt geändert wurde, und mergeEntry führt
  // zwei Fassungen Feld für Feld zusammen.
  const FU_SKIP = new Set(['_id', '_fu', '_updated', '_created']);
  let fuSnap = new Map();   // id -> { k: Schlüssel, v: Werte (Objekte als JSON) } – Stand beim letzten Speichern/Übernehmen
  const fuCell = (x) => x !== null && typeof x === 'object' ? '\u0001' + JSON.stringify(x) : x;
  function fuCopy(e) { const k = Object.keys(e); return { k, v: k.map(x => fuCell(e[x])) }; }
  function fuSnapshot() { fuSnap = new Map(); for (const e of entries) if (e && e._id) fuSnap.set(e._id, fuCopy(e)); }
  // Geänderte Felder seit dem letzten Stand mit „jetzt“ stempeln. Liefert die Zahl gestempelter Felder.
  function stampFields() {
    const now = Date.now(); let n = 0;
    for (const e of entries) {
      if (!e || !e._id) continue;
      const old = fuSnap.get(e._id);
      if (!old) { fuSnap.set(e._id, fuCopy(e)); continue; }
      const ks = Object.keys(e), ok = old.k, ov = old.v;
      let same = ks.length === ok.length;
      for (let i = 0; same && i < ks.length; i++) {
        const k = ks[i], x = e[k];
        if (k !== ok[i]) { same = false; break; }
        if (k === '_fu' || k === '_updated') continue;
        if ((x !== ov[i] && !(x !== null && typeof x === 'object' && fuCell(x) === ov[i]))) same = false;
      }
      if (same) continue;
      // Unterschied: Feld für Feld vergleichen
      const before = new Map(ok.map((k, i) => [k, ov[i]])), changed = [];
      for (const k of ks) if (!FU_SKIP.has(k) && (e[k] === undefined ? before.get(k) !== undefined : before.get(k) !== fuCell(e[k]))) changed.push(k);
      for (const k of ok) if (!FU_SKIP.has(k) && !(k in e) && before.get(k) !== undefined) changed.push(k);
      if (changed.length) {
        const fu = e._fu && typeof e._fu === 'object' ? e._fu : (e._fu = {});
        for (const k of changed) fu[k] = now;
        n += changed.length;
      }
      fuSnap.set(e._id, fuCopy(e));
    }
    return n;
  }
  // Zwei Fassungen eines Eintrags zusammenführen: pro Feld gewinnt die jüngere Änderung (_fu),
  // bei Gleichstand die Fassung, die der Sync ohnehin genommen hätte.
  function mergeEntry(coll, a, b, info) {
    if (coll !== 'entries' || !a || !b) return null;
    const fa = a._fu && typeof a._fu === 'object' ? a._fu : {}, fb = b._fu && typeof b._fu === 'object' ? b._fu : {};
    const rw = info && info.remoteWins;
    const win = rw ? b : a, lose = rw ? a : b, fw = rw ? fb : fa, fl = rw ? fa : fb;
    const out = Object.assign({}, win);
    let took = 0;
    for (const k of new Set([...Object.keys(lose), ...Object.keys(win), ...Object.keys(fl)])) {
      if (FU_SKIP.has(k)) continue;
      if ((fl[k] || 0) > (fw[k] || 0) && JSON.stringify(lose[k]) !== JSON.stringify(win[k])) {
        if (lose[k] === undefined) delete out[k]; else out[k] = lose[k];
        took++;
      }
    }
    if (!took) return null;
    const fu = {};
    for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) fu[k] = Math.max(fa[k] || 0, fb[k] || 0);
    out._fu = fu; out._updated = Math.max(a._updated || 0, b._updated || 0);
    syncMerged++;
    return out;
  }
  let syncMerged = 0;

  async function save() {
    try {
      stampFields();
      fineCache = null;
      await idbSet('entries', entries);
      if (channel) channel.postMessage('changed');
      if (SYNC) SYNC.changed();
    } catch (e) {
      toast('Speichern fehlgeschlagen: ' + (e && e.message || e) + ' – bitte Backup exportieren!', 'err');
      throw e;
    }
  }
  // Für Klick-Aktionen: bündelt schnelle Änderungen zu einem Schreibvorgang; Fehler wird per Toast gemeldet
  let saveTimer = null, savePending = null;
  function saveQuiet() {
    clearTimeout(saveTimer);
    if (!savePending) savePending = new Promise(res => { saveQuiet._res = res; });
    saveTimer = setTimeout(() => { const r = saveQuiet._res; savePending = null; save().catch(() => {}).finally(r); }, 250);
    return savePending;
  }
  // Ausstehendes Speichern sofort ausführen, bevor die Seite verlassen wird
  addEventListener('pagehide', () => { if (savePending) { clearTimeout(saveTimer); save().catch(() => {}); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && savePending) { clearTimeout(saveTimer); const r = saveQuiet._res; savePending = null; save().catch(() => {}).finally(r); } });
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {} }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const v = (e, f) => (e[f] ?? '').toString().trim();
  const isTrue = (x) => String(x).toLowerCase() === 'true';
  const num = (x) => { const n = parseFloat(String(x).replace(',', '.')); return isNaN(n) ? null : n; };
  const splitList = (s) => String(s || '').split(/[,\n]+/).map(t => t.trim()).filter(Boolean);

  // Datum: gespeichert als TTMMJJJJ (wie im Userscript)
  function ddToIso(s) { s = String(s || ''); return /^\d{8}$/.test(s) ? `${s.slice(4)}-${s.slice(2, 4)}-${s.slice(0, 2)}` : ''; }
  function isoToDd(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + m[2] + m[1] : ''; }
  function fmtDate(s, exact = true) {
    s = String(s || '');
    if (!/^\d{8}$/.test(s)) return s;
    return exact ? `${s.slice(0, 2)}.${s.slice(2, 4)}.${s.slice(4)}` : s.slice(4);
  }
  function age(e) {
    const iso = ddToIso(v(e, 'Born'));
    if (!iso) return null;
    const b = new Date(iso);
    const end = ddToIso(v(e, 'Died')) ? new Date(ddToIso(v(e, 'Died'))) : new Date();
    let a = end.getFullYear() - b.getFullYear();
    if (isTrue(e['Exact Birthdate'])) {
      const m = end.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && end.getDate() < b.getDate())) a--;
    }
    return a;
  }
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('act-year')) { ev.preventDefault(); const b = ev.target.parentElement.querySelector('[data-act]'); if (b) b.click(); } });
  // Lange inaktiv: Alter läuft weiter, das Bild im Kopf stammt aber aus der aktiven Zeit
  const LONG_INACTIVE = 5;
  function inactiveInfo(e) {
    if (IS_CHARS || v(e, 'Died') || !v(e, 'Active') || isTrue(v(e, 'Active'))) return null;
    const m = String(v(e, 'Active till') || '').match(/(1[89]\d\d|20\d\d)/);
    if (!m) return null;
    const till = +m[1], b = String(v(e, 'Born')).match(/(\d{4})$/);
    return { till, yrs: new Date().getFullYear() - till, then: b ? till - +b[1] : null };
  }
  const longInactive = (e) => { const i = inactiveInfo(e); return i && i.yrs >= LONG_INACTIVE ? i : null; };
  const inactiveTip = (i) => `seit ${i.yrs} Jahren inaktiv (zuletzt ${i.till}${i.then != null ? `, damals ca. ${i.then}` : ''})`;
  const ageShort = (e) => { const a = age(e); if (a == null) return ''; const i = longInactive(e); return i ? `${a} J. (inaktiv seit ${i.till})` : `${a} J.`; };
  // Babepedia-Platzhalter (kein echtes Foto) erkennen: Babepedia-Bilder liegen sonst unter /pics/ bzw. /user-uploads/
  function isPlaceholder(u) {
    u = String(u || '').trim();
    if (isLocal(u)) return !R(u);
    if (!/^https?:\/\//i.test(u)) return true;
    if (/no[_-]?(pic|image|photo)|placeholder|silhouette|default[_-]?(pic|image)/i.test(u)) return true;
    if (/babepedia\.com/i.test(u) && !/\/(pics|user-uploads|user-uploads-thumbs|galleries|galleries-thumbs)\//i.test(u)) return true;
    return false;
  }
  // Reihenfolge: Hauptbild, Bild 2–4, dann User Uploads. Das erste ladbare Bild wird zum Cover.
  function images(e) {
    const list = ['Main Image URL', 'Image 2 URL', 'Image 3 URL', 'Image 4 URL'].map(f => v(e, f)).filter(Boolean);
    splitList(e['User Upload Image URLs']).forEach(u => list.push(u));
    splitList(e['Own Image URLs']).forEach(u => list.push(u));
    splitList(e['Own Images']).forEach(u => list.push(u));
    const cover = v(e, 'Cover');
    if (IS_CHARS) { const ord = new Map(list.map(u => [u, KIND_IDX[imgKind(e, u)]])); list.sort((a, b) => ord.get(a) - ord.get(b)); }
    if (cover && list.includes(cover)) list.unshift(cover);
    // Kachelbild ist ein eigenes Bild, das hier fehlt → gewählten Online-Ersatz zeigen
    const alt = v(e, 'Cover Online');
    if (alt && isLocal(cover) && !R(cover) && !isLocal(alt) && list.includes(alt)) list.unshift(alt);
    return [...new Set(list)].filter(u => !isPlaceholder(u));
  }
  // Online-Ersatz fürs Kachelbild: nur gültig, wenn das Kachelbild ein eigenes Bild ist und der Ersatz noch zu den Bildern gehört
  function coverAlt(e) {
    const c = v(e, 'Cover'), a = v(e, 'Cover Online');
    if (!a || !isLocal(c) || isLocal(a)) return '';
    return images(e).includes(a) ? a : '';
  }
  // Wird ein eigenes Bild zum Kachelbild und war das bisherige ein Online-Bild, wird das bisherige zum Online-Ersatz
  function keepOnlineAsAlt(e, newCover) {
    const old = images(e)[0];
    if (isLocal(newCover)) { if (old && !isLocal(old) && !coverAlt(e)) e['Cover Online'] = old; }
    else delete e['Cover Online'];
  }
  // Charaktere: Bild ist Fan-Art (sonst offizielles Artwork)
  // Charaktere: Bildart. 'unk' (Unklar) ist Standard ohne eigenes Feld.
  const IMG_KINDS = [
    { k: 'off', field: 'Official Images', title: 'Offizielle Artworks', short: 'Offiziell', tiny: 'Off.', one: 'offiziell' },
    { k: 'scene', field: 'Scene Images', title: 'Szenenbilder', short: 'Szene', tiny: 'Szene', one: 'Szenenbild' },
    { k: 'fan', field: 'Fan Art', title: 'Fan-Artworks', short: 'Fan', tiny: 'Fan', one: 'Fan-Art' },
    { k: 'unk', field: '', title: 'Unklar / Andere', short: 'Unklar', tiny: '?', one: 'unklar' }];
  const KIND_IDX = Object.fromEntries(IMG_KINDS.map((x, i) => [x.k, i]));
  const KIND_OF = Object.fromEntries(IMG_KINDS.map(x => [x.k, x]));
  const kindFromGet = (get, u) => { for (const x of IMG_KINDS) if (x.field && splitList(get(x.field)).includes(u)) return x.k; return 'unk'; };
  const imgKind = (e, u) => IS_CHARS && e ? kindFromGet(f => e[f], u) : 'unk';
  // Einmalige Umstellung (Nov. 2026): bis dahin galt alles ohne Eintrag als offiziell.
  // Alte Bild-Links -> 'Official Images', hochgeladene Bilder bleiben unklar, 'Cosplay Images' entfällt.
  // _imgKinds merkt sich die Umstellung (wird mitsynchronisiert), damit kein Gerät sie später wiederholt.
  let kindsMigrated = 0;
  // Charaktere: Hauptbild-URL / Bild 2–4 gibt es nicht mehr als eigene Felder -> in die Bild-Links (Hauptbild vorne, bleibt Kachelbild)
  const OLD_CHAR_IMG = ['Main Image URL', 'Image 2 URL', 'Image 3 URL', 'Image 4 URL'];
  function migrateCharImgs(e) {
    const urls = OLD_CHAR_IMG.map(f => v(e, f)).filter(Boolean);
    if (!urls.length && !OLD_CHAR_IMG.some(f => f in e)) return false;
    if (urls.length) {
      if (!v(e, 'Cover')) e.Cover = urls[0];
      e['Own Image URLs'] = [...new Set([...urls, ...splitList(e['Own Image URLs'])])].join(', ');
    }
    OLD_CHAR_IMG.forEach(f => delete e[f]);
    return !!urls.length;
  }
  // Charaktere: Geschlecht entfällt komplett (Daten nicht mehr relevant)
  function dropCharGender(e) {
    if (!('Gender' in e)) return false;
    delete e.Gender; if (e._fu) delete e._fu.Gender;
    return true;
  }
  function migrateKinds(e) {
    if (e._imgKinds) return false;
    const marked = new Set([...splitList(e['Scene Images']), ...splitList(e['Fan Art']), ...splitList(e['Cosplay Images'])]);   // Cosplay -> unklar
    const off = splitList(e['Official Images']);
    for (const u of images(e)) if (!isLocal(u) && !marked.has(u) && !off.includes(u)) off.push(u);
    if (off.length) e['Official Images'] = off.join(', ');
    delete e['Cosplay Images'];
    e._imgKinds = 1;
    return true;
  }
  const nextKind = (k) => IMG_KINDS[(KIND_IDX[k] + 1) % IMG_KINDS.length].k;
  function setKindOn(get, set, u, k) {
    for (const x of IMG_KINDS) if (x.field) {
      const l = splitList(get(x.field)).filter(y => y !== u);
      if (x.k === k) l.push(u);
      set(x.field, l.join(', '));
    }
  }
  function cycleKind(e, u) {
    setKindOn(f => e[f], (f, val) => { if (val) e[f] = val; else delete e[f]; }, u, nextKind(imgKind(e, u)));
    e._updated = Date.now(); saveQuiet(); refreshItem(e._id);
  }
  const initials = (n) => (n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  // Babepedia liefert zu jedem Bild ein kleines Vorschaubild – für Karten, Tabelle und Raster reicht das
  function thumbUrl(u) {
    if (!/babepedia\.com/i.test(u)) return u;
    if (/\/pics\//i.test(u) && !/_thumb\d*\.(jpe?g)$/i.test(u)) return u.replace(/\.(jpe?g)$/i, '_thumb3.$1');
    if (/\/user-uploads\//i.test(u)) return u.replace('/user-uploads/', '/user-uploads-thumbs/').replace(/\.(jpe?g)$/i, '_thumb.$1');
    return u;
  }
  // Cover: nimmt das erste Bild (als Vorschaubild); lädt es nicht (oder ist es winzig),
  // wird erst das große Bild und dann das nächste probiert
  function coverTries(e) {
    const tries = [];
    images(e).slice(0, 6).forEach(u => { const full = R(u); if (!full) return; const th = thumbUrl(full); tries.push(th); if (th !== full) tries.push(full); });
    return tries;
  }
  // Vorschau- und großes Bild des Kachelbilds selbst (ohne Ersatzbilder)
  const coverOwnTries = (e) => { const u = images(e)[0], full = u ? R(u) : ''; if (!full) return []; const th = thumbUrl(full); return th !== full ? [th, full] : [th]; };
  const coverTag = (e, cls = '') => {
    const tries = coverTries(e);
    const alt = v(e, 'Name');
    if (!tries.length) return `<div class="placeholder">${esc(initials(alt))}</div>`;
    return `<img src="${esc(tries[0])}" alt="${esc(alt)}" class="${cls}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-eid="${esc(e._id)}"${isTrue(e['Cover Checked']) ? ` data-cov="${esc(coverOwnTries(e).join('\n'))}"` : ''} data-fallback="${esc(initials(alt))}" data-alts="${esc(tries.slice(1).join('\n'))}">`;
  };

  // ---------- Bildprüfung: lädt bei einem Eintrag überhaupt ein Bild? ----------
  // Ergebnis bleibt lokal in der eigenen IndexedDB (Schlüssel 'imgcheck'); ändern sich die Bilder, wird neu geprüft.
  const imgCheck = new Map(); // _id -> { s: 'ok' | 'none', sig, at }
  const hashStr = (str) => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return h.toString(36); };
  const imgSig = (e) => hashStr(coverTries(e).join('|'));
  function imgState(e) {
    if (!coverTries(e).length) return 'none';
    const c = imgCheck.get(e._id);
    return c && c.sig === imgSig(e) ? c.s : 'unknown';
  }
  let imgSaveTimer = null;
  function saveImgCheck(now) {
    clearTimeout(imgSaveTimer);
    const run = () => idbSet('imgcheck', Object.fromEntries(imgCheck)).catch(() => {});
    if (now) return run();
    imgSaveTimer = setTimeout(run, 2000);
  }
  function recordImg(id, s) {
    const e = entries.find(x => x._id === id); if (!e) return;
    const prev = imgCheck.get(id), sig = imgSig(e);
    if (prev && prev.s === s && prev.sig === sig) return;
    imgCheck.set(id, { s, sig, at: Date.now() });
    saveImgCheck();
  }
  async function loadImgCheck() {
    const d = await idbGet('imgcheck').catch(() => null);
    if (d && typeof d === 'object') for (const [k, x] of Object.entries(d)) imgCheck.set(k, x);
  }
  const imgTag = (src, alt, cls = '') => src
    ? `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}" loading="lazy" referrerpolicy="no-referrer" data-fallback="${esc(initials(alt))}">`
    : `<div class="placeholder">${esc(initials(alt))}</div>`;

  // Kaputte Bilder: nächstes Ersatzbild probieren, sonst Initialen
  function nextAlt(img) {
    const alts = (img.dataset.alts || '').split('\n').filter(Boolean);
    if (!alts.length) return false;
    img.dataset.alts = alts.slice(1).join('\n');
    img.src = alts[0];
    return true;
  }
  // Sehr kleine Bilder (Platzhalter-Grafiken) wie Fehler behandeln
  document.addEventListener('load', (ev) => {
    const img = ev.target;
    if (img.tagName === 'IMG' && img.dataset.alts !== undefined && img.naturalWidth > 0 && img.naturalWidth < 40) {
      if (!nextAlt(img)) img.dispatchEvent(new Event('error'));
      return;
    }
    if (img.tagName === 'IMG' && img.dataset.eid && img.naturalWidth >= 40) recordImg(img.dataset.eid, 'ok');
    if (img.tagName === 'IMG' && img.dataset.cov) coverLoaded(img);
  }, true);
  // Geprüftes Kachelbild: Maße beim ersten Laden merken; später andere Maße oder Ersatzbild → „Bild prüfen“
  function coverLoaded(img) {
    const e = byId(img.dataset.eid); if (!e || !isTrue(e['Cover Checked']) || coverGone(e) || coverMissingHere(e)) return;
    const own = img.dataset.cov.split('\n'), src = img.getAttribute('src');
    const size = `${img.naturalWidth}x${img.naturalHeight}`;
    let doubt = false;
    if (!own.includes(src)) doubt = true;                       // Kachelbild lädt nicht – es wird ein Ersatzbild gezeigt
    else if (src === own[0]) {                                  // Maße nur am Vorschaubild vergleichen (immer dieselbe Variante)
      if (!e._coverSize) { e._coverSize = size; e._updated = Date.now(); saveQuiet(); }
      else if (e._coverSize !== size) doubt = true;
    }
    if (doubt && !coverDoubt.has(e._id) && coverState(e) === 'ok') { coverDoubt.add(e._id); setCoverRibbon(e._id); }
  }
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (img.tagName === 'IMG' && nextAlt(img)) return;
    if (img.tagName === 'IMG' && img.dataset.eid && !img.dataset.failed) recordImg(img.dataset.eid, 'none');
    if (img.tagName === 'IMG' && img.dataset.fallback !== undefined && !img.dataset.failed) {
      img.dataset.failed = '1';
      const ph = document.createElement('div');
      ph.className = 'placeholder';
      ph.textContent = img.dataset.fallback;
      img.replaceWith(ph);
    }
  }, true);

  // ---------- Import / Zusammenführen ----------
  const normUrl = (u) => { try { u = decodeURIComponent(String(u || '')); } catch {} return u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '').replace(/[\s_]+/g, '_'); };

  function keyOf(e) {
    if (IS_CHARS) return 'name:' + v(e, 'Name').toLowerCase() + '|' + v(e, 'Universe').toLowerCase();
    const url = v(e, 'Profile URL').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
    return url ? 'url:' + url : 'name:' + v(e, 'Name').toLowerCase();
  }
  // ---- Umbenannte Babepedia-Profile erkennen ----
  // Babepedia vergibt eine feste Babe ID; beim Umbenennen ändert sich nur die URL, der alte Name landet im AKA.
  const plain = (x) => String(x || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const slugOf = (u) => { const m = normUrl(u).match(/\/babe\/([^/]+)/); return m ? plain(m[1]) : ''; };
  // Grundform einer Profiladresse: Klammerzusatz weg ("Ariadna_Majewska_(Ari_Maj)" -> "ariadnamajewska")
  const baseSlugOf = (u) => { const m = normUrl(u).match(/\/babe\/([^/]+)/); return m ? plain(m[1].replace(/\([^)]*\)/g, '')) : ''; };
  // Tippfehler-Abstand (Vertauschen zweier Buchstaben zählt als 1): "bhattaria" ~ "bhattarai"
  function typoDist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        let d = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, p2[j - 2] + 1);
        cur.push(d); if (d < best) best = d;
      }
      if (best > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[b.length];
  }
  const typoMax = (n) => n >= 10 ? 2 : n >= 6 ? 1 : 0;
  function buildRenameIndex() {
    const bySlug = new Map(), byBabeId = new Map(), byPrefix = new Map();
    const add = (k, e) => { if (k) { const l = bySlug.get(k) || bySlug.set(k, []).get(k); if (!l.includes(e)) l.push(e); } };
    for (const e of entries) {
      add(slugOf(e['Profile URL']), e);
      add(baseSlugOf(e['Profile URL']), e);
      const b = baseSlugOf(e['Profile URL']);
      if (b.length >= 6) { const k = b.slice(0, 3); (byPrefix.get(k) || byPrefix.set(k, []).get(k)).push([b, e]); }
      const id = v(e, 'Babe ID'); if (id) (byBabeId.get(id) || byBabeId.set(id, []).get(id)).push(e);
    }
    return { bySlug, byBabeId, byPrefix };
  }
  function renameCandidates(item, exclude, ix) {
    const id = v(item, 'Babe ID');
    const ownUrl = normUrl(item['Profile URL']);
    const found = new Set(id ? (ix.byBabeId.get(id) || []) : []);
    // alter Name kann im AKA stehen oder sich nur in der Schreibweise unterscheiden (Buttercupcosplays -> Buttercup_Cosplays)
    const names = new Set([slugOf(item['Profile URL']), baseSlugOf(item['Profile URL']), v(item, 'Name'), ...String(item.AKA || '').split(/\s+-\s+|,/)].map(plain).filter(x => x.length >= 4));
    for (const n of names) {
      for (const e of ix.bySlug.get(n) || []) {
        if (normUrl(e['Profile URL']) === ownUrl) continue; // dieselbe Adresse = normaler Treffer
        // verschiedene Babe IDs schließen nichts aus: Babepedia legt Profile auch zusammen (alte Adresse leitet dann um)
        found.add(e);
      }
    }
    // Tippfehler in der alten Adresse (Grace_Bhattaria -> Grace_Bhattarai): ähnliche Schreibweise mit gleichem Anfang
    const base = baseSlugOf(item['Profile URL']), mx = typoMax(base.length);
    if (mx) for (const [b, e] of ix.byPrefix.get(base.slice(0, 3)) || []) {
      if (found.has(e) || b === base || normUrl(e['Profile URL']) === ownUrl) continue;
      const bi = v(item, 'Born'), be = v(e, 'Born');
      if (bi && be && bi !== be) continue;   // anderes Geburtsdatum = andere Person, nicht erst bei Babepedia fragen
      if (typoDist(base, b, mx) <= mx) found.add(e);
    }
    found.delete(exclude);
    return [...found].slice(0, 6);   // jeder Kandidat wird bei Babepedia geprüft – nicht zu viele
  }
  // Übernimmt eigene Angaben aus dem Duplikat, wo der behaltene Eintrag noch nichts hat
  function mergeOwn(keep, dup) {
    for (const f of OWN_FIELDS) {
      const a = v(keep, f), b = v(dup, f);
      if (!b || b === 'false') continue;
      if (['Own Images', 'Own Image URLs', 'Official Images', 'Scene Images', 'Fan Art'].includes(f)) keep[f] = [...new Set([...splitList(a), ...splitList(b)])].join(', ');
      else if (f === 'Notes' && a && a !== b) keep[f] = a + '\n\n' + b;
      else if (!a || a === 'false') keep[f] = b;
    }
  }

  // Fragt das Tampermonkey-Skript, wohin eine Babepedia-Adresse heute führt (Weiterleitung + Babe ID).
  // Liefert null, wenn das Skript nicht da ist oder nicht antwortet.
  let resolverOk = null;
  function scriptPing() {
    if (resolverOk !== null) return Promise.resolve(resolverOk);
    return new Promise(res => {
      const t = setTimeout(() => { window.removeEventListener('message', on); resolverOk = false; res(false); }, 1500);
      function on(ev) { if (ev.origin === location.origin && ev.data && ev.data.type === 'BP_RESOLVE_ACK') { clearTimeout(t); window.removeEventListener('message', on); resolverOk = true; res(true); } }
      window.addEventListener('message', on);
      window.postMessage({ type: 'BP_RESOLVE_PING' }, location.origin);
    });
  }
  // Babepedia schonen: jede Adresse nur einmal pro Sitzung abrufen, mind. 2,5 s Abstand,
  // und bei einer Sperre (429 / Cloudflare 1015, 403) 30 Minuten gar nicht mehr fragen.
  const resolveCache = new Map();
  let resolveNext = 0, resolveBlockedUntil = 0;
  const resolveBlocked = () => Date.now() < resolveBlockedUntil;
  async function resolveProfile(url) {
    const key = normUrl(url);
    if (resolveCache.has(key)) return resolveCache.get(key);
    if (resolveBlocked()) return null;
    const wait = resolveNext - Date.now();
    resolveNext = Math.max(Date.now(), resolveNext) + 2500;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (resolveBlocked()) return null;
    const r = await resolveRaw(url);
    if (r && (r.status === 429 || r.status === 403 || r.status === 503)) {
      resolveBlockedUntil = Date.now() + 30 * 60e3;
      toast('Babepedia blockt gerade Anfragen (zu viele Zugriffe). Prüfungen pausieren 30 Minuten.', 'err');
      return null;
    }
    if (r && r.ok) resolveCache.set(key, r);
    return r;
  }
  async function resolveRaw(url) {
    if (!(await scriptPing())) return null;
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return new Promise(res => {
      const t = setTimeout(() => { window.removeEventListener('message', on); res(null); }, 20000);
      function on(ev) { if (ev.origin === location.origin && ev.data && ev.data.type === 'BP_RESOLVE_RESULT' && ev.data.id === id) { clearTimeout(t); window.removeEventListener('message', on); res(ev.data); } }
      window.addEventListener('message', on);
      window.postMessage({ type: 'BP_RESOLVE', id, url }, location.origin);
    });
  }
  // Ist „old“ wirklich dasselbe Babepedia-Profil wie „item“? Nur mit Beleg: gleiche Babe ID
  // oder die alte Adresse leitet heute auf die neue weiter.
  async function sameProfile(old, item) {
    const a = v(old, 'Babe ID'), b = v(item, 'Babe ID');
    if (a && b && a === b) return true;
    const r = await resolveProfile(old['Profile URL']);
    if (!r || !r.ok) return false;
    if (normUrl(r.finalUrl) === normUrl(item['Profile URL'])) return true;   // alte Adresse leitet hierher
    return !!(b && r.babeId && r.babeId === b);
  }

  // ---- Vorhandene Doppel-Einträge finden (umbenannte Profile, die zweimal im Tool stehen) ----
  async function findDuplicates() {
    if (!(await scriptPing())) { toast('Dafür muss das Tampermonkey-Skript aktiv sein (es prüft die Weiterleitungen bei Babepedia).', 'err'); return; }
    const ix = buildRenameIndex();
    const pairs = [], seen = new Set();
    for (const e of entries) {
      if (!/\/babe\//.test(normUrl(e['Profile URL']))) continue;
      for (const c of renameCandidates(e, e, ix)) {
        const key = [e._id, c._id].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key); pairs.push([e, c]);
      }
    }
    if (!pairs.length) { toast('Keine verdächtigen Doppel-Einträge gefunden.', 'ok'); return; }
    openModal(`<div class="modal-head"><h2>Doppel-Einträge suchen</h2><div class="actions"><button class="x" data-action="close">×</button></div></div>
      <div class="help"><p id="dup-status">Prüfe ${pairs.length} verdächtige Paare bei Babepedia…</p><div id="dup-list"></div></div>`);
    const list = $('#dup-list'), found = [];
    for (let i = 0; i < pairs.length; i++) {
      const [a, b] = pairs[i];
      const st = $('#dup-status'); if (!st) return;   // Fenster geschlossen
      st.textContent = `Prüfe bei Babepedia… ${i + 1} / ${pairs.length}`;
      const ia = v(a, 'Babe ID'), ib = v(b, 'Babe ID');
      let ra = null, rb = null, same = false;
      if (ia && ib && ia === ib) same = true;   // gleiche ID: kein Abruf nötig
      else {
        // erst eine Adresse abrufen – leitet sie auf die andere weiter, reicht das
        ra = await resolveProfile(a['Profile URL']);
        if (ra && ra.ok && normUrl(ra.finalUrl) === normUrl(b['Profile URL'])) same = true;
        else if (ra && ra.ok && ra.babeId && ib) same = ra.babeId === ib;
        else if (ra && ra.ok) {
          rb = await resolveProfile(b['Profile URL']);
          same = !!(rb && rb.ok) && (normUrl(ra.finalUrl) === normUrl(rb.finalUrl) || (!!ra.babeId && ra.babeId === rb.babeId));
        }
      }
      if (resolveBlocked()) { st.textContent = `Babepedia blockt gerade Anfragen – abgebrochen bei ${i + 1} / ${pairs.length}. Später erneut versuchen (bereits geprüfte Adressen werden nicht noch einmal abgerufen, solange das Tool offen bleibt).`; break; }
      if (!same) continue;
      // ohne Abruf (beide IDs bekannt): der zuletzt aktualisierte Eintrag hat die aktuelle Adresse
      ra = ra || { finalUrl: ((b._updated || 0) > (a._updated || 0) ? b : a)['Profile URL'], babeId: ia }; rb = rb || { babeId: ib };
      // Behalten: der Eintrag mit Ranker-Verknüpfung, sonst der ältere. Daten kommen vom Eintrag mit der aktuellen Adresse.
      const cur = normUrl(a['Profile URL']) === normUrl(ra.finalUrl) ? a : b;
      const keep = (a._ranker && !b._ranker) ? a : (b._ranker && !a._ranker) ? b : ((a._created || 0) <= (b._created || 0) ? a : b);
      const drop = keep === a ? b : a;
      found.push({ keep, drop, cur, babeId: ra.babeId || rb.babeId || '' });
      const idx = found.length - 1;
      list.insertAdjacentHTML('beforeend', `<div class="dup-row" data-dup="${idx}">
        <div><b>${esc(keep.Name)}</b> <span class="muted">${esc(keep['Profile URL'].split('/babe/')[1] || '')}</span><br>
        <b>${esc(drop.Name)}</b> <span class="muted">${esc(drop['Profile URL'].split('/babe/')[1] || '')}</span>
        ${a._ranker && b._ranker ? '<br><span class="warn">Beide sind im Image Ranker verknüpft – bitte dort prüfen.</span>' : ''}</div>
        <button class="btn small" data-dup-merge="${idx}">Zusammenführen</button></div>`);
    }
    const st = $('#dup-status'); if (!st) return;
    if (!resolveBlocked()) st.innerHTML = found.length
      ? `${found.length} Doppel-Eintr${found.length === 1 ? 'ag' : 'äge'} von Babepedia bestätigt. Beim Zusammenführen bleibt der obere Eintrag (ID, Notizen, Bewertungen, Ranker-Verknüpfung) und bekommt die aktuellen Babepedia-Daten; der untere wird entfernt.`
      : 'Keine bestätigten Doppel-Einträge (die verdächtigen Paare sind laut Babepedia verschiedene Profile).';
    list.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('[data-dup-merge]'); if (!btn) return;
      const f = found[+btn.dataset.dupMerge]; if (!f || f.done) return;
      const { keep, drop, cur } = f;
      if (cur !== keep) for (const k of FIELDS) if (v(cur, k)) keep[k] = cur[k];   // aktuelle Babepedia-Daten übernehmen
      if (f.babeId && !v(keep, 'Babe ID')) keep['Babe ID'] = f.babeId;
      mergeOwn(keep, drop);
      keep._updated = Date.now(); derive(keep);
      entries = entries.filter(x => x !== drop);
      f.done = true;
      btn.closest('.dup-row').classList.add('done'); btn.replaceWith(Object.assign(document.createElement('span'), { className: 'ok', textContent: '✓ zusammengeführt' }));
      refreshFilters(); render(); await save().catch(() => {});
    });
  }

  // ---- Von Hand zusammenführen (für Fälle, die Babepedia nicht belegt oder die Suche nicht findet) ----
  function showMerge(id) {
    const a = byId(id); if (!a) return;
    openModal(`
      <div class="modal-head"><h2>Zusammenführen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help merge">
        <p>Mit welchem Eintrag ist <b>${esc(v(a, 'Name'))}</b> dasselbe Profil?</p>
        <input type="search" id="mg-q" placeholder="Name, AKA oder Teil der Babepedia-Adresse …" autocomplete="off">
        <div id="mg-list" class="mg-list"></div>
        <div id="mg-pick"></div>
      </div>`);
    const q = $('#mg-q'), list = $('#mg-list');
    const show = () => {
      const t = plain(q.value);
      const hits = t.length < 2 ? [] : entries.filter(x => x !== a && [v(x, 'Name'), v(x, 'AKA'), v(x, 'Profile URL')].some(s => plain(s).includes(t))).slice(0, 30);
      list.innerHTML = hits.map(x => `<button class="mg-item" data-mg="${esc(x._id)}">${coverTag(x)}<span><b>${esc(v(x, 'Name'))}</b><br><span class="muted">${esc((v(x, 'Profile URL').split('/babe/')[1] || v(x, 'Profile URL')))}${v(x, 'Babe ID') ? ' · ID ' + esc(v(x, 'Babe ID')) : ''}${x._ranker ? ' · 🏆 im Ranker' : ''}${hasScore(x) ? ' · ♥ ' + esc(v(x, 'Score')) : ''}</span></span></button>`).join('') || (t.length >= 2 ? '<p class="muted">Kein Treffer.</p>' : '');
    };
    q.addEventListener('input', show); q.focus();
    list.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-mg]'); if (!b) return;
      const other = byId(b.dataset.mg); if (!other) return;
      list.innerHTML = ''; q.hidden = true;
      const pair = [a, other];
      const defKeep = (other._ranker && !a._ranker) ? other : (a._ranker && !other._ranker) ? a : ((a._created || 0) <= (other._created || 0) ? a : other);
      const defData = ((num(v(a, 'Babe ID')) || 0) >= (num(v(other, 'Babe ID')) || 0)) ? a : other;   // höhere Babe ID = neueres Profil
      const opt = (name, x, def, extra) => `<label class="chk mg-opt"><input type="radio" name="${name}" value="${esc(x._id)}" ${x === def ? 'checked' : ''}> <span><b>${esc(v(x, 'Name'))}</b> <span class="muted">${esc(extra(x))}</span></span></label>`;
      $('#mg-pick').innerHTML = `
        <h3>Welcher Eintrag bleibt?</h3>
        <p class="muted">Er behält seine ID (und damit die Image-Ranker-Verknüpfung), Favorit, Kategorien und Notizen. Fehlende eigene Angaben kommen vom anderen, Notizen werden zusammengefügt. Der andere Eintrag wird gelöscht.</p>
        ${pair.map(x => opt('keep', x, defKeep, (y) => [y._ranker ? '🏆 im Ranker' : '', hasScore(y) ? '♥ ' + v(y, 'Score') : '', 'angelegt ' + new Date(y._created || 0).toLocaleDateString('de-DE')].filter(Boolean).join(' · '))).join('')}
        <h3>Babepedia-Adresse und -Daten von</h3>
        <p class="muted">Meist die aktuelle Adresse, auf die die alte weiterleitet.</p>
        ${pair.map(x => opt('data', x, defData, (y) => (v(y, 'Profile URL').split('/babe/')[1] || v(y, 'Profile URL')) + (v(y, 'Babe ID') ? ' · ID ' + v(y, 'Babe ID') : ''))).join('')}
        <p class="warn mg-warn" ${a._ranker && other._ranker ? '' : 'hidden'}>Beide sind im Image Ranker verknüpft – die Verknüpfung des gelöschten Eintrags geht verloren. Im Ranker danach prüfen.</p>
        <div class="form-foot"><button class="btn" data-action="close">Abbrechen</button><button class="btn primary" id="mg-go">Zusammenführen</button></div>`;
      $('#mg-go').addEventListener('click', async () => {
        const keep = byId($('#mg-pick input[name="keep"]:checked').value);
        const src = byId($('#mg-pick input[name="data"]:checked').value);
        const drop = keep === a ? other : a;
        if (drop._ranker && !keep._ranker && !confirm('Der Eintrag, der gelöscht wird, ist im Image Ranker verknüpft – diese Verknüpfung geht verloren. Trotzdem?')) return;
        if (src !== keep) for (const k of FIELDS) keep[k] = src[k] ?? '';   // Babepedia-Daten komplett vom gewählten Eintrag
        mergeOwn(keep, drop);
        keep['Profile Deleted'] = isTrue(src['Profile Deleted']) ? 'true' : ''; keep['Deleted Since'] = src['Deleted Since'] || '';
        keep._updated = Date.now(); derive(keep);
        entries = entries.filter(x => x !== drop);
        refreshFilters(); render();
        try { await save(); } catch (err) { toast('Speichern fehlgeschlagen: ' + (err && err.message || err), 'err'); return; }
        closeModal(true); showDetail(keep._id);
        toast(`Zusammengeführt – „${v(drop, 'Name')}“ ist jetzt Teil von „${v(keep, 'Name')}“.`, 'ok');
      });
    });
  }

  // ---------- Aktualisierungen prüfen ----------
  // Bei frisch geholten Babepedia-Profilen (ohne _id, also nicht aus einem Backup) werden Änderungen an
  // bekannten Einträgen nicht direkt geschrieben, sondern als „offen“ gemerkt (IndexedDB-Schlüssel
  // 'pending-updates' in bp-organizer, nur auf diesem Gerät) und können einzeln übernommen oder abgelehnt werden.
  const VOLATILE = ['Rank', 'Highest Rank', 'Votes', 'Global Rating', 'Peakdays', 'Scraped At'];
  // Diese Felder werden ohne Nachfrage gefüllt, wenn sie bisher leer waren (Kennung, keine inhaltliche Änderung)
  const FILL_IF_EMPTY = ['Babe ID'];
  const autoField = (e, f, val) => (ui.autoVolatile && VOLATILE.includes(f)) || (FILL_IF_EMPTY.includes(f) && !normVal(e[f]) && normVal(val));   // ändern sich ständig – auf Wunsch automatisch
  if (ui.reviewUpdates === undefined) ui.reviewUpdates = true;
  if (ui.autoVolatile === undefined) ui.autoVolatile = true;
  let pendingUpdates = [];   // [{ id, at, item: { Feld: neuer Wert } }]
  // Abgelehnte Werte merken ('rejected-updates': { id: { Feld: Wert } }), damit sie beim nächsten Holen nicht wieder auftauchen
  let rejectedUpdates = {};
  const updImgSig = (o) => IMAGE_FIELDS.map(f => normVal(o[f])).join('\n');
  async function loadPending() {
    try { pendingUpdates = (await idbGet('pending-updates')) || []; } catch { pendingUpdates = []; }
    try { rejectedUpdates = (await idbGet('rejected-updates')) || {}; } catch { rejectedUpdates = {}; }
    // Schon offene Änderungen: automatisch zu übernehmende Felder (z. B. Scraped At) jetzt eintragen
    if (pendingUpdates.length) {
      let changed = false, touched = false;
      for (const p of pendingUpdates) {
        const e = byId(p.id);
        for (const f of Object.keys(p.item)) if (e && autoField(e, f, p.item[f])) {
          if (e && normVal(e[f]) !== normVal(p.item[f])) { e[f] = p.item[f]; e._updated = Date.now(); touched = true; }
          delete p.item[f]; changed = true;
        }
      }
      if (changed) {
        pendingUpdates = pendingUpdates.filter(p => byId(p.id) && pendingDiff(p).length);
        try { await idbSet('pending-updates', pendingUpdates); if (touched) setTimeout(() => save().catch(() => {}), 1500); } catch {}
      }
    }
    updatePendingBtn();
  }
  async function savePendingUpdates() {
    try { await idbSet('pending-updates', pendingUpdates); await idbSet('rejected-updates', rejectedUpdates); }
    catch (err) { toast('Offene Aktualisierungen konnten nicht gespeichert werden: ' + (err && err.message || err), 'err'); throw err; }
    updatePendingBtn();
  }
  function updatePendingBtn() {
    const b = $('#btn-pending'); if (!b) return;
    if (IS_CHARS) b.title = 'Vorschläge zum Ergänzen prüfen';
    const n = pendingUpdates.filter(p => byId(p.id) && pendingDiff(p).length).length;
    b.hidden = !n; b.style.display = n ? '' : 'none'; b.querySelector('.n').textContent = n;
  }
  const normVal = (x) => String(x ?? '').trim();
  // Unterschiede zwischen gespeichertem Eintrag und offenem Stand; Bildfelder als eine Gruppe
  function pendingDiff(p) {
    const e = byId(p.id); if (!e) return [];
    const out = [];
    let imgChanged = false;
    for (const [f, val] of Object.entries(p.item)) {
      if (normVal(val) === normVal(e[f])) continue;
      if (IMAGE_FIELDS.includes(f)) { imgChanged = true; continue; }
      out.push({ f, old: normVal(e[f]), neu: normVal(val) });
    }
    if (imgChanged) {
      const after = Object.assign({}, e); for (const f of IMAGE_FIELDS) if (p.item[f] !== undefined) after[f] = p.item[f];
      const a = images(e), b = images(after);
      const added = b.filter(u => !a.includes(u)), removed = a.filter(u => !b.includes(u));
      if (added.length || removed.length || v(after, 'Main Image URL') !== v(e, 'Main Image URL'))
        out.push({ f: '__images', added, removed, old: v(e, 'Main Image URL'), neu: v(after, 'Main Image URL') });
    }
    return out;
  }
  function applyPending(p, fields) {
    const e = byId(p.id); if (!e) return false;
    let n = 0;
    for (const f of fields) {
      const list = f === '__images' ? IMAGE_FIELDS : [f];
      for (const g of list) if (p.item[g] !== undefined && normVal(p.item[g]) !== normVal(e[g])) { e[g] = p.item[g]; n++; }
    }
    if (n) { e._updated = Date.now(); derive(e); }
    return n > 0;
  }
  function addPending(e, item) {
    // Neuen Stand so berechnen, wie er nach dem Übernehmen gespeichert würde (Zoll → cm usw.)
    const after = Object.assign({}, e);
    for (const f of ALL_FIELDS) if (item[f]) after[f] = item[f];
    derive(after);
    const vals = {};
    for (const f of ALL_FIELDS) if (item[f] || (after[f] !== e[f] && f === 'Profession Category')) vals[f] = after[f];
    // ständig wechselnde Werte gleich übernehmen
    for (const f of Object.keys(vals)) if (autoField(e, f, vals[f])) { if (normVal(e[f]) !== normVal(vals[f])) { e[f] = vals[f]; e._updated = Date.now(); } delete vals[f]; }
    const rej = rejectedUpdates[e._id];
    if (rej) {
      for (const f of Object.keys(vals)) if (!IMAGE_FIELDS.includes(f) && rej[f] !== undefined && normVal(rej[f]) === normVal(vals[f])) delete vals[f];
      if (rej.__images !== undefined && IMAGE_FIELDS.some(f => vals[f] !== undefined) && rej.__images === updImgSig(Object.assign({}, e, vals))) IMAGE_FIELDS.forEach(f => delete vals[f]);
    }
    const p = { id: e._id, at: Date.now(), name: v(e, 'Name'), item: vals };
    if (!pendingDiff(p).length) return false;
    const old = pendingUpdates.find(x => x.id === e._id);
    if (old) { Object.assign(old.item, vals); old.at = p.at; } else pendingUpdates.push(p);
    return true;
  }

  function showPending() {
    const list = pendingUpdates.filter(p => byId(p.id)).map(p => ({ p, d: pendingDiff(p) })).filter(x => x.d.length);
    if (!list.length) { pendingUpdates = []; savePendingUpdates().catch(() => {}); toast('Keine offenen Aktualisierungen.'); return; }
    const LBL = { '__images': 'Bilder' };
    const fl = (f) => LBL[f] || (IS_CHARS ? lab(f) : f);
    const short = (x) => x.length > 80 ? esc(x.slice(0, 80)) + '…' : esc(x);
    const thumbs = (urls, cls) => urls.slice(0, 8).map(u => `<img class="${cls}" src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" referrerpolicy="no-referrer">`).join('') + (urls.length > 8 ? ` +${urls.length - 8}` : '');
    // entfernte Bilder: jedes einzeln als eigenen Bild-Link behalten
    const remThumbs = (urls, id) => urls.map(u => `<span class="pu-keepwrap"><img class="rem" src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" referrerpolicy="no-referrer" title="${esc(u)}"><button type="button" class="pu-keep" data-pu-keep="${esc(u)}" data-id="${esc(id)}" title="Diesen Link unter „Eigene Bild-Links“ behalten – Babepedia-Updates ändern ihn dann nicht mehr">behalten</button></span>`).join('');
    const row = (c, i, id) => c.f === '__images'
      ? `<label class="pu-row"><input type="checkbox" data-f="__images" checked><span class="pu-f">Bilder</span>
          <span class="pu-img">${c.added.length ? `<span class="pu-new">+${c.added.length}</span> ${thumbs(c.added, 'add')}` : ''}${c.removed.length ? ` <span class="pu-old">−${c.removed.length}</span> ${remThumbs(c.removed, id)}` : ''}${!c.added.length && !c.removed.length ? 'anderes Titelbild' : ''}</span></label>`
      : `<label class="pu-row"><input type="checkbox" data-f="${esc(c.f)}" checked><span class="pu-f">${esc(fl(c.f))}</span>
          <span class="pu-v">${c.old ? `<s class="pu-old">${short(c.old)}</s> → ` : '<span class="muted">(leer)</span> → '}<span class="pu-new">${short(c.neu)}</span></span></label>`;
    openModal(`
      <div class="modal-head"><h2>${IS_CHARS ? 'Vorschläge prüfen' : 'Aktualisierungen prüfen'}</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help pu">
        ${IS_CHARS ? '<p class="muted">Vorschläge aus einer Ergänzungs-Datei – nur für bisher leere Felder. Häkchen = Feld übernehmen. Abgelehnte Werte werden gemerkt und nicht wieder angeboten. Was du nicht entscheidest, bleibt hier offen (Knopf „⟳ Änderungen“ oben).</p>' : ''}
        <p class="muted${IS_CHARS ? ' bp-hide' : ''}">Diese Änderungen kamen beim Holen bekannter Profile von Babepedia. Häkchen = Feld übernehmen. Abgelehnte Werte werden gemerkt und beim nächsten Holen nicht wieder angeboten (erst wenn Babepedia etwas anderes liefert). Was du nicht entscheidest, bleibt hier offen.</p>
        <div class="pu-bar">
          <span id="pu-count"></span>
          <button class="btn primary small" id="pu-all">Alle übernehmen</button>
          <button class="btn small" id="pu-none">Alle ablehnen</button>
        </div>
        <label class="chk${IS_CHARS ? ' bp-hide' : ''}"><input type="checkbox" id="pu-auto" ${ui.autoVolatile ? 'checked' : ''}> Rank, Votes, Global Rating, Peakdays und Scraped At automatisch übernehmen</label>
        <label class="chk${IS_CHARS ? ' bp-hide' : ''}"><input type="checkbox" id="pu-off" ${ui.reviewUpdates ? '' : 'checked'}> Künftig nicht mehr fragen – alle Änderungen direkt übernehmen</label>
        <div class="pu-list">${list.map(({ p, d }) => { const e = byId(p.id); return `
          <section class="pu-card" data-pu="${esc(p.id)}">
            <div class="pu-head">
              <div class="pu-thumb">${coverTag(e)}</div>
              <div class="pu-title"><button class="linklike" data-pu-open="${esc(p.id)}">${esc(v(e, 'Name'))}</button><span class="muted">${d.length} Änderung${d.length === 1 ? '' : 'en'} · ${new Date(p.at).toLocaleDateString('de-DE')}</span></div>
              <div class="pu-acts"><button class="btn small primary" data-pu-ok>Übernehmen</button><button class="btn small" data-pu-no>Ablehnen</button></div>
            </div>
            ${d.map((c, i) => row(c, i, p.id)).join('')}
          </section>`; }).join('')}</div>
      </div>`);
    const box = $('.pu', modal);
    const count = () => { const n = $$('.pu-card', box).length; $('#pu-count').textContent = `${n} Eintr${n === 1 ? 'ag' : 'äge'}`; if (!n) { closeModal(true); toast('Alle Aktualisierungen erledigt.', 'ok'); } };
    count();
    let dirty = false;
    const finish = async () => {
      updatePendingBtn();
      try { await savePendingUpdates(); if (dirty) { refreshFilters(); render(); await save(); dirty = false; } } catch {}
    };
    const decide = (card, accept) => {
      const id = card.dataset.pu, p = pendingUpdates.find(x => x.id === id);
      if (p) {
        const all = $$('input[data-f]', card).map(i => i.dataset.f);
        const fields = accept ? $$('input[data-f]:checked', card).map(i => i.dataset.f) : [];
        // nicht übernommene Werte als abgelehnt merken
        const rej = rejectedUpdates[id] || {};
        for (const f of all) if (!fields.includes(f)) {
          if (f === '__images') rej.__images = updImgSig(Object.assign({}, byId(id), p.item));
          else rej[f] = p.item[f];
        }
        if (Object.keys(rej).length) rejectedUpdates[id] = rej;
        if (accept && applyPending(p, fields)) { dirty = true; refreshItem(id); }
      }
      pendingUpdates = pendingUpdates.filter(x => x.id !== id);
      card.remove();
    };
    box.addEventListener('click', async (ev) => {
      const t = ev.target;
      const card = t.closest('.pu-card');
      const keep = t.closest('[data-pu-keep]');
      if (keep) {
        ev.preventDefault();
        const e = byId(keep.dataset.id), u = keep.dataset.puKeep;
        if (e && !splitList(e['Own Image URLs']).includes(u)) {
          e['Own Image URLs'] = [...splitList(e['Own Image URLs']), u].join(', '); e._updated = Date.now();
          try { await save(); } catch { return; }
          refreshItem(e._id);
        }
        keep.textContent = '✓ behalten'; keep.disabled = true; keep.closest('.pu-keepwrap').classList.add('kept');
        return;
      }
      if (t.closest('[data-pu-ok]')) { decide(card, true); await finish(); count(); }
      else if (t.closest('[data-pu-no]')) { decide(card, false); await finish(); count(); }
      else if (t.closest('[data-pu-open]')) { const id = t.closest('[data-pu-open]').dataset.puOpen; showDetail(id); }
    });
    $('#pu-all').addEventListener('click', async () => { if (!confirm('Alle angezeigten Änderungen (mit Häkchen) übernehmen?')) return; $$('.pu-card', box).forEach(c => decide(c, true)); await finish(); count(); });
    $('#pu-none').addEventListener('click', async () => { if (!confirm('Alle offenen Änderungen ablehnen? Die Einträge bleiben, wie sie sind.')) return; $$('.pu-card', box).forEach(c => decide(c, false)); await finish(); count(); });
    $('#pu-auto').addEventListener('change', (ev) => { ui.autoVolatile = ev.target.checked; saveUI(); });
    $('#pu-off').addEventListener('change', (ev) => { ui.reviewUpdates = !ev.target.checked; saveUI(); });
  }

  // Nur ein Tab übernimmt gleichzeitig (mehrere Tool-Tabs bekommen denselben Batch vom Skript)
  let entriesGen = 0;   // wird hochgezählt, wenn „entries“ von außen ersetzt wird (Cloud-Sync, anderer Tab)
  function withImportLock(fn) {
    return navigator.locks && navigator.locks.request ? navigator.locks.request('bp-organizer-import', fn) : fn();
  }
  async function importItems(items) {
    // Wird „entries“ während der Übernahme ersetzt (Sync aus der Cloud, anderer Tab hat gespeichert),
    // dürfen die Ergebnisse nicht verloren gehen: am Ende in den aktuellen Stand einarbeiten.
    const gen0 = entriesGen, touched = new Set(), dropped = new Set();
    let added = 0, updated = 0, skipped = 0, merged = 0, renamed = 0, pending = 0, gone = 0;
    const pendingBefore = JSON.stringify(pendingUpdates);
    if (items.length > 100) toast(`Übernehme ${items.length} ${IS_CHARS ? "Einträge" : "Profile"} … bitte das Tool geöffnet lassen, bis die Bestätigung kommt.`);
    const index = new Map(entries.map(e => [keyOf(e), e]));
    const byId = new Map(entries.map(e => [e._id, e]));
    let ix = null;
    const now = Date.now();
    for (let raw of items) {
      if (!raw || typeof raw !== 'object') { skipped++; continue; }
      if (raw.__gone) {
        // Meldung vom Skript: Profil gibt es auf Babepedia nicht mehr
        const ex = index.get(keyOf(raw));
        if (ex) { touched.add(ex); if (!isTrue(ex['Profile Deleted'])) { ex['Profile Deleted'] = 'true'; ex['Deleted Since'] = v(raw, 'Scraped At'); ex._updated = Date.now(); gone++; } ex['Scraped At'] = v(raw, 'Scraped At') || ex['Scraped At']; }
        else skipped++;
        continue;
      }
      const item = {};
      for (const f of ALL_FIELDS) if (raw[f] !== undefined && raw[f] !== null) item[f] = String(raw[f]).trim();
      if (IS_CHARS) {   // ältere Charakter-Backups: Bild-URL-Felder -> Bild-Links
        const old = OLD_CHAR_IMG.map(f => String(raw[f] || '').trim()).filter(Boolean);
        if (old.length) { if (!item.Cover) item.Cover = old[0]; item['Own Image URLs'] = [...new Set([...old, ...splitList(item['Own Image URLs'])])].join(', '); }
      }
      if (!item.Name) { skipped++; continue; }
      const k = keyOf(item);
      let existing = (raw._id && byId.get(raw._id)) || index.get(k);
      // Umbenanntes Profil? Nur für frisch geholte Babepedia-Profile (Backups bringen ihre _id mit).
      // Kandidaten (alter Name im AKA, andere Schreibweise, gleiche Babe ID) werden nur übernommen,
      // wenn Babepedia es belegt: gleiche Babe ID oder Weiterleitung der alten Adresse auf die neue.
      if (!raw._id && /\/babe\//.test(normUrl(item['Profile URL']))) {
        let old = null;
        // Das Skript hat beim Holen eine Weiterleitung gesehen (alte Adresse → diese) – das ist Beleg genug
        if (raw.__fromUrl) { const o = index.get(keyOf({ 'Profile URL': raw.__fromUrl })); if (o && o !== existing) old = o; }
        // Namens-Kandidaten nur für NEUE Profile prüfen. Bei bekannten Adressen würde das für jedes Profil
        // Abrufe bei Babepedia auslösen (2,5 s Abstand) und große Übernahmen stundenlang aufhalten –
        // dafür gibt es „Doppel-Einträge suchen“ und die Weiterleitungs-Meldung des Skripts.
        if (!old && !existing) {
          if (!ix) ix = buildRenameIndex();
          const cands = renameCandidates(item, existing, ix);
          for (const c of cands) { if (await sameProfile(c, item)) { old = c; break; } }
        }
        if (old) {
          const msg = `„${old.Name}“ und „${existing && existing.Name}“ sind dasselbe Babepedia-Profil (umbenannt, von Babepedia bestätigt).\n\nZusammenführen? Der ältere Eintrag „${old.Name}“ bleibt erhalten (mit Notizen, Bewertungen, Ranker-Verknüpfung) und bekommt die neuen Daten; „${existing && existing.Name}“ wird entfernt.`;
          if (!existing || confirm(msg)) {
            if (!existing) renamed++;
            if (existing && existing !== old) {
              mergeOwn(old, existing);
              entries = entries.filter(x => x !== existing); dropped.add(existing._id);
              index.delete(keyOf(existing)); byId.delete(existing._id);
              merged++;
            }
            index.delete(keyOf(old));
            existing = old;
            ix = null; // Index neu aufbauen, falls im selben Import noch mehr kommt
            raw = Object.assign({}, raw, { __direct: true });   // bestätigte Umbenennung: direkt übernehmen
          }
        }
      }
      if (existing) touched.add(existing);
      // aus dem Internet Archive geholt (Skript-Markierung oder Archiv-Adresse bei Babepedia-Übernahme)
      const fromArchive = !raw._id && (!!raw.__archive || !!v(raw, 'Archive URL'));
      if (fromArchive) {
        // aus dem Internet Archive geholt: Original-Profil ist gelöscht – direkt übernehmen, nicht zur Prüfung
        raw = Object.assign({}, raw, { __direct: true });
        const ad = archiveDate(v(raw, 'Archive URL'));
        if (ad) item['Scraped At'] = ad;   // Stand = Datum der Archiv-Kopie
        if (existing && !isTrue(existing['Profile Deleted'])) { existing['Profile Deleted'] = 'true'; existing._updated = now; }
      }
      if (existing && !raw._id && !fromArchive && isTrue(existing['Profile Deleted'])) { existing['Profile Deleted'] = ''; existing['Deleted Since'] = ''; existing._updated = Date.now(); }
      if (existing && !raw._id && !raw.__direct && ui.reviewUpdates) {
        // bekanntes Profil von Babepedia: Änderungen zur Prüfung vormerken
        if (addPending(existing, item)) pending++;
        index.set(keyOf(existing), existing);
        updated++;
      } else if (existing) {
        // Ergänzungs-Datei: nur leere Felder füllen, nie etwas überschreiben
        for (const f of ALL_FIELDS) if (item[f] && !(raw.__fill && v(existing, f))) existing[f] = item[f];
        existing._updated = now;
        derive(existing);
        index.set(keyOf(existing), existing);
        updated++;
      } else if (raw.__fill) {
        skipped++;   // Ergänzungen legen keine Einträge an
      } else {
        const e = { _id: raw._id || uid(), _created: raw._created || now, _updated: now };
        for (const f of ALL_FIELDS) e[f] = item[f] || '';
        if (!e.Favorite) e.Favorite = 'false';
        if (fromArchive) e['Profile Deleted'] = 'true';
        derive(e);
        entries.push(e); touched.add(e);
        index.set(k, e); byId.set(e._id, e);
        added++;
      }
    }
    if (entriesGen !== gen0) {
      // Stand wurde zwischendurch ausgetauscht → Babepedia-Felder der bearbeiteten Einträge übertragen
      const cur = new Map(entries.map(x => [x._id, x]));
      const KEEP = [...ALL_FIELDS, 'Profile Deleted', 'Deleted Since', 'Scraped At'];
      for (const t of touched) {
        const c = cur.get(t._id);
        if (!c) { if (!dropped.has(t._id)) entries.push(t); continue; }
        if (c === t) continue;
        for (const f of KEEP) if (t[f] !== undefined && !OWN_FIELDS.includes(f)) c[f] = t[f];
        for (const f of OWN_FIELDS) if (v(t, f) && !v(c, f)) c[f] = t[f];
        for (const f of ['Own Images', 'Own Image URLs']) if (v(t, f) && v(c, f)) c[f] = [...new Set([...splitList(c[f]), ...splitList(t[f])])].join(', ');
        c._updated = Math.max(c._updated || 0, t._updated || 0); derive(c);
      }
      if (dropped.size) entries = entries.filter(x => !dropped.has(x._id));
    }
    // offene Änderungen zuerst sichern – erst danach bestätigt das Tool dem Userscript den Empfang
    if (JSON.stringify(pendingUpdates) !== pendingBefore) await savePendingUpdates();
    refreshFilters();
    render();
    await save();
    if (pending) setTimeout(() => { if (overlay.hidden) showPending(); else toast(`${pending} Einträge mit Änderungen – oben „Änderungen prüfen“.`); }, 300);
    return { added, updated, skipped, merged, renamed, pending, gone };
  }

  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map(h => h.trim());
    return rows.filter(r => r.some(c => c.trim() !== '')).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
  }
  function toCSV(list) {
    const q = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
    const cols = ALL_FIELDS.filter(f => !NO_CSV.has(f));
    return [cols.map(q).join(','), ...list.map(e => cols.map(f => q(e[f])).join(','))].join('\n');
  }
  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function stamp() { const d = new Date(); return d.toISOString().slice(0, 10); }

  async function handleFile(file) {
    const text = await file.text();
    let items;
    try {
      if (/\.json$/i.test(file.name) || /^\s*[\[{]/.test(text)) {
        const data = JSON.parse(text);
        items = Array.isArray(data) ? data : (data.entries || []);
        // Falscher Reiter? Charaktere nie in die Personen und umgekehrt
        const isCharFile = data && data.kind === 'chars', looksBp = items.some(x => x && /babepedia\.com/i.test(String(x['Profile URL'] || '')));
        if (isCharFile && !IS_CHARS) { toast('Das ist eine Charakter-Datei – bitte im Reiter „Charaktere“ importieren.', 'err'); return; }
        if (IS_CHARS && !isCharFile && looksBp) { toast('Das ist ein Personen-Backup (Babepedia) – bitte im Reiter „Personen“ importieren.', 'err'); return; }
        if (data && data.fillEmpty && IS_CHARS) {
          // Ergänzungen als Vorschläge zur Prüfung (wie die Babepedia-Aktualisierungen): nur leere Felder
          let n = 0;
          for (const it of items) {
            const e = it && byId(it._id); if (!e) continue;
            const vals = {};
            for (const [f, val] of Object.entries(it)) if (ALL_FIELDS.includes(f) && f !== 'Name' && val && !v(e, f)) vals[f] = String(val);
            const rej = rejectedUpdates[e._id];
            if (rej) for (const f of Object.keys(vals)) if (rej[f] !== undefined && normVal(rej[f]) === normVal(vals[f])) delete vals[f];
            if (!Object.keys(vals).length) continue;
            const old = pendingUpdates.find(x => x.id === e._id);
            if (old) Object.assign(old.item, vals); else pendingUpdates.push({ id: e._id, at: Date.now(), name: v(e, 'Name'), item: vals });
            n++;
          }
          if (!n) { toast('Nichts zu ergänzen – die Felder sind schon ausgefüllt.'); return; }
          try { await savePendingUpdates(); } catch { return; }
          toast(`${n} Einträge mit Vorschlägen – bitte prüfen.`, 'ok');
          showPending();
          return;
        }
        if (data && data.fillEmpty) {
          // Ergänzungen: nur leere Felder bestehender Einträge füllen
          const cnt = {}; let n = 0;
          for (const it of items) { const e = it && byId(it._id); if (!e) continue; let any = false; for (const [f, val] of Object.entries(it)) if (!f.startsWith('_') && f !== 'Name' && val && !v(e, f)) { cnt[f] = (cnt[f] || 0) + 1; any = true; } if (any) n++; }
          if (!n) { toast('Nichts zu ergänzen – die Felder sind schon ausgefüllt.'); return; }
          if (!confirm(`Ergänzungen für ${n} Einträge (nur leere Felder, nichts wird überschrieben):\n` + Object.entries(cnt).map(([f, c]) => `• ${lab(f)}: ${c}`).join('\n') + '\n\nÜbernehmen?')) return;
          items = items.map(it => Object.assign({}, it, { __fill: true }));
        }
        if (data && Array.isArray(data.duels) && data.duels.length) {
          const have = new Set(duels.map(x => x.id)); let n = 0;
          for (const x of data.duels) if (x && x.id && !have.has(x.id)) { duels.push(x); n++; }
          if (n) { await saveDuels(); toast(`${n} Abgleich-Ergebnisse aus dem Backup übernommen.`, 'ok'); }
        }
        if (data && data.images && typeof data.images === 'object') {
          let n = 0;
          for (const [id, dataUrl] of Object.entries(data.images)) {
            try {
              const blob = await (await fetch(dataUrl)).blob();
              await idbSet('img:' + id, blob);
              if (!localUrls.has(id)) localUrls.set(id, URL.createObjectURL(blob));
              n++;
            } catch {}
          }
          if (n) toast(`${n} eigene Bilder aus dem Backup übernommen.`, 'ok');
        }
      } else {
        items = parseCSV(text);
      }
    } catch (err) {
      toast('Datei konnte nicht gelesen werden: ' + err.message, 'err');
      return;
    }
    if (!items.length) { toast('Keine Einträge in der Datei gefunden.', 'err'); return; }
    let r;
    try { r = await importItems(items); } catch { return; }
    toast(`Import: ${r.added} neu, ${r.updated} bekannt${r.pending ? ` (${r.pending} mit Änderungen zum Prüfen)` : ''}${r.renamed ? `, ${r.renamed} umbenannt` : ''}${r.merged ? `, ${r.merged} zusammengeführt` : ''}${r.skipped ? `, ${r.skipped} übersprungen` : ''}.`, 'ok');
  }

  // ---------- Brücke zum Userscript ----------
  // Scraped At (Skript schreibt TTMMJJJJ) → Zeitstempel; ohne Datum = 0 (zuerst aktualisieren)
  function scrapedTs(e) {
    const x = v(e, 'Scraped At'); let m;
    if ((m = x.match(/^(\d{2})\.?(\d{2})\.?(\d{4})$/))) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
    if ((m = x.match(/^(\d{4})-(\d{2})-(\d{2})/))) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return 0;
  }
  // Dem Skript mitteilen, welche Profile schon im Tool sind (Ausgrauen auf Babepedia) und wann sie
  // zuletzt geholt wurden (für „🔁 Update – älteste zuerst“)
  // ---------- Update-Plan: rechtzeitig und in verträglichen Portionen aktualisieren ----------
  // Ziel: jedes aktive Babepedia-Profil spätestens alle `updInterval` Tage neu holen, pro Lauf höchstens `updMax`.
  // Empfohlen wird pro Woche mindestens die „Wochenmenge“ (aktive Profile · 7 / Rhythmus) der ältesten – auch wenn sie noch
  // nicht fällig sind. So zieht sich ein großer Block gleich alter Profile (z. B. nach einem Komplett-Update) von selbst auseinander.
  // Erinnert wird, wenn etwas überfällig ist oder in den letzten 7 Tagen weniger als die Wochenmenge geholt wurde –
  // höchstens einmal pro Tag (nach einem Lauf erst am nächsten Tag wieder), damit es nicht zu viel auf einmal wird.
  if (!ui.updInterval) ui.updInterval = 90;
  if (!ui.updMax) ui.updMax = 150;
  const isActiveLink = (e) => /^https?:\/\/(www\.)?babepedia\.com\/babe\//i.test(v(e, 'Profile URL')) && !isTrue(e['Profile Deleted']);
  function updatePlan() {
    const DAY = 864e5, now = Date.now(), iv = ui.updInterval * DAY;
    let active = 0, overdue = 0, soon = 0, oldest = Infinity, newest = 0, week = 0;
    for (const e of entries) {
      if (!isActiveLink(e)) continue;
      active++;
      const ts = scrapedTs(e);
      oldest = Math.min(oldest, ts); newest = Math.max(newest, ts);
      if (ts >= now - 7 * DAY) week++;
      if (ts < now - iv) overdue++;
      else if (ts < now - iv + 7 * DAY) soon++;
    }
    const perWeek = Math.ceil(active * 7 / ui.updInterval);
    const want = Math.min(active, Math.max(overdue + soon, perWeek - week));
    const sinceLast = newest ? Math.floor((now - newest) / DAY) : 999;
    const due = active > 0 && (overdue > 0 || (want >= Math.max(10, perWeek * 0.2) && sinceLast >= 1));
    const recommended = due ? Math.min(ui.updMax, want) : 0;
    return { active, overdue, soon, perWeek, week, want, sinceLast, recommended, oldest: oldest === Infinity ? 0 : oldest, interval: ui.updInterval, max: ui.updMax, runs: due ? Math.ceil(want / ui.updMax) : 0 };
  }
  // Vorschau: an welchem Tag wird das nächste Update empfohlen, und wie viele Profile werden pro Tag fällig?
  function updateForecast(days = 28) {
    const DAY = 864e5, iv = ui.updInterval * DAY, t0 = new Date(); t0.setHours(12, 0, 0, 0);
    const ts = entries.filter(isActiveLink).map(scrapedTs);
    const active = ts.length, perWeek = Math.ceil(active * 7 / ui.updInterval), newest = ts.length ? Math.max(...ts) : 0;
    const perDay = new Array(days).fill(0);
    for (const x of ts) { const k = Math.floor((x + iv - t0.getTime()) / DAY) + 1; if (k >= 0 && k < days) perDay[k]++; else if (k < 0) perDay[0]++; }
    let next = null;
    for (let k = 0; k < 60 && active; k++) {
      const now = t0.getTime() + k * DAY;
      let overdue = 0, soon = 0, week = 0;
      for (const x of ts) { if (x >= now - 7 * DAY) week++; if (x < now - iv) overdue++; else if (x < now - iv + 7 * DAY) soon++; }
      const want = Math.min(active, Math.max(overdue + soon, perWeek - week)), sinceLast = Math.floor((now - newest) / DAY);
      if (overdue > 0 || (want >= Math.max(10, perWeek * 0.2) && sinceLast >= 1)) { next = { day: new Date(now), n: Math.min(ui.updMax, want), overdue }; break; }
    }
    return { perDay, next, start: t0 };
  }
  const fmtDay = (d) => { const t = new Date(); t.setHours(0, 0, 0, 0); const k = Math.round((new Date(d).setHours(0, 0, 0, 0) - t) / 864e5); return k === 0 ? 'heute' : k === 1 ? 'morgen' : new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); };
  function renderUpdateBanner() {
    const box = $('#upd-banner'); if (!box) return;
    if (IS_CHARS) { box.hidden = true; return; }
    const pl = updatePlan();
    let hide = false; try { hide = localStorage.getItem('bp-organizer-upd-hide') === new Date().toDateString(); } catch {}
    if (hide || !pl.active) { box.hidden = true; return; }
    if (!pl.recommended) {
      // Nichts fällig: ruhige Zeile mit dem nächsten geplanten Lauf
      const fc = updateForecast(), nx = fc.next;
      box.hidden = false; box.classList.add('calm');
      box.innerHTML = `<span>🔁 Babepedia-Update: in den letzten 7 Tagen ${pl.week} geholt (Soll ${pl.perWeek}/Woche) · nächster Lauf ${nx ? `<b>${esc(fmtDay(nx.day))}</b> (~${nx.n} Profile)` : 'in mehr als 60 Tagen'}</span>
        <span class="upd-acts"><button class="btn small ghost" id="upd-cfg">Plan…</button><button class="btn small ghost" id="upd-hide" title="Heute ausblenden">×</button></span>`;
      $('#upd-hide').onclick = () => { try { localStorage.setItem('bp-organizer-upd-hide', new Date().toDateString()); } catch {} box.hidden = true; };
      $('#upd-cfg').onclick = showUpdateSettings;
      return;
    }
    box.hidden = false; box.classList.remove('calm');
    const head = pl.overdue ? `${pl.overdue} Profile sind überfällig${pl.soon ? ` (+${pl.soon} diese Woche)` : ''}` : `Update fällig – in den letzten 7 Tagen ${pl.week} von ${pl.perWeek} Profilen der Wochenmenge geholt`;
    box.innerHTML = `<span>🔁 <b>${head}</b> – empfohlen: <b>${pl.recommended}</b> holen${pl.runs > 1 ? ` (noch ${pl.want} diese Woche, also ${pl.runs} Läufe à höchstens ${pl.max} an verschiedenen Tagen)` : ''}. Auf Babepedia: „🔁 Update“.</span>
      <span class="upd-acts"><button class="btn small" id="upd-cfg">Rhythmus…</button><button class="btn small ghost" id="upd-hide">Heute ausblenden</button></span>`;
    $('#upd-hide').onclick = () => { try { localStorage.setItem('bp-organizer-upd-hide', new Date().toDateString()); } catch {} box.hidden = true; };
    $('#upd-cfg').onclick = showUpdateSettings;
  }
  function showUpdateSettings() {
    const pl = updatePlan();
    openModal(`
      <div class="modal-head"><h2>Update-Rhythmus</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help">
        <p>${pl.active} Einträge haben ein aktives Babepedia-Profil. Das Tool erinnert, wenn Profile fällig werden, und empfiehlt dem Skript eine verträgliche Menge pro Lauf.</p>
        <div class="field"><label>Jedes Profil spätestens alle … Tage aktualisieren</label><input type="number" id="upd-iv" min="7" max="365" step="1" value="${ui.updInterval}"></div>
        <div class="field"><label>Höchstens … Profile pro Lauf</label><input type="number" id="upd-max" min="10" max="1000" step="10" value="${ui.updMax}"></div>
        <p class="muted" id="upd-info"></p>
        <h3 style="margin-top:18px">Vorschau (nächste 4 Wochen)</h3>
        <div id="upd-fc"></div>
      </div>
      <div class="form-foot"><button class="btn" data-action="close">Abbrechen</button><button class="btn primary" id="upd-save">Übernehmen</button></div>`);
    const info = () => {
      const iv = Math.max(7, +$('#upd-iv').value || 90), mx = Math.max(10, +$('#upd-max').value || 150);
      const pw = Math.ceil(pl.active * 7 / iv), runs = Math.ceil(pw / mx);
      $('#upd-info').textContent = `Das sind etwa ${pw} Profile pro Woche – also ${runs <= 1 ? 'ein Lauf' : runs + ' Läufe'} pro Woche (bei ca. 15 Profilen pro Minute rund ${Math.round(pw / 15)} Minuten insgesamt).`;
      // Vorschau mit den eingegebenen Werten (ohne zu speichern)
      const keep = [ui.updInterval, ui.updMax]; ui.updInterval = iv; ui.updMax = mx;
      const fc = updateForecast(28); [ui.updInterval, ui.updMax] = keep;
      const mxv = Math.max(1, ...fc.perDay);
      $('#upd-fc').innerHTML = `<p>${fc.next ? `Nächster empfohlener Lauf: <b>${esc(fmtDay(fc.next.day))}</b> mit ca. <b>${fc.next.n}</b> Profilen${fc.next.overdue ? ` (${fc.next.overdue} überfällig)` : ''}.` : 'In den nächsten 60 Tagen wird kein Lauf nötig.'} ${pl.week} Profile wurden in den letzten 7 Tagen geholt.</p>
        <div class="upd-bars" title="Profile, die an diesem Tag fällig werden">${fc.perDay.map((n, k) => { const d = new Date(fc.start.getTime() + k * 864e5), isNext = fc.next && d.toDateString() === fc.next.day.toDateString(); return `<div class="upd-bar${isNext ? ' next' : ''}${[0, 6].includes(d.getDay()) ? ' we' : ''}" title="${esc(d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }))}: ${n} fällig${isNext ? ' · empfohlener Lauf' : ''}"><i style="height:${Math.round(n / mxv * 100)}%"></i><span>${d.getDate()}.</span></div>`; }).join('')}</div>
        <p class="muted">Balken = Profile, die an dem Tag ihr Intervall erreichen (heute inkl. bereits überfälliger). Pink = empfohlener nächster Lauf.</p>`;
    };
    $('#upd-iv').addEventListener('input', info); $('#upd-max').addEventListener('input', info); info();
    $('#upd-save').addEventListener('click', () => {
      ui.updInterval = Math.max(7, Math.min(365, Math.round(+$('#upd-iv').value || 90)));
      ui.updMax = Math.max(10, Math.min(1000, Math.round(+$('#upd-max').value || 150)));
      saveUI(); closeModal(true); renderUpdateBanner(); sendKnown();
      toast('Update-Rhythmus gespeichert.', 'ok');
    });
  }

  function sendKnown(reqId) {
    const slugs = [], ids = [], stale = [];
    for (const e of entries) {
      const s = slugOf(e['Profile URL']); if (s) slugs.push(s);
      const id = v(e, 'Babe ID'); if (id) ids.push(String(id));
      const url = v(e, 'Profile URL');
      if (/^https?:\/\/(www\.)?babepedia\.com\/babe\//i.test(url) && !isTrue(e['Profile Deleted'])) stale.push([url, scrapedTs(e)]);
    }
    stale.sort((a, b) => a[1] - b[1]);
    window.postMessage({ type: 'BP_KNOWN', id: reqId || null, slugs, ids, count: entries.length, stale, plan: updatePlan() }, location.origin);
  }
  let bridgeQueue = Promise.resolve();
  window.addEventListener('message', (ev) => {
    if (IS_CHARS) return;   // Charaktere: keine Verbindung zum Babepedia-Skript
    if (ev.origin !== location.origin) return;
    const d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'BP_PING' && ready) window.postMessage({ type: 'BP_TOOL_READY' }, location.origin);
    if (d.type === 'BP_KNOWN_REQ' && ready) sendKnown(d.id);
    if (d.type === 'BP_VOTE_PROG' && ready) bridgeQueue = bridgeQueue.then(() => onVoteProg(d)).catch(() => {});
    if (d.type === 'BP_SYNC' && Array.isArray(d.items) && ready) {
      // Bestätigung (ACK) erst nach erfolgreichem Speichern – sonst bleibt der Batch im Userscript erhalten
      bridgeQueue = bridgeQueue.then(() => withImportLock(async () => { entries = await load(); fuSnapshot(); return importItems(d.items); })).then(r => {
        window.postMessage({ type: 'BP_SYNC_ACK', id: d.id, ...r }, location.origin);
        sendKnown();   // neuer Stand (z. B. Scraped At) gleich ans Skript
        toast(`Von Babepedia übernommen: ${r.added} neu, ${r.updated} bekannt${r.pending ? ` (${r.pending} mit Änderungen zum Prüfen)` : ''}${r.gone ? `, ${r.gone} auf Babepedia gelöscht` : ''}${r.renamed ? `, ${r.renamed} umbenannt` : ''}${r.merged ? `, ${r.merged} zusammengeführt` : ''}.`, 'ok');
      }).catch(() => toast('Übernahme fehlgeschlagen – die Profile bleiben im Userscript gespeichert.', 'err'));
    }
  });

  // ---------- Filter & Sortierung ----------
  const FILTERS = IS_CHARS ? { 'f-nationality': 'Universe', 'f-hair': 'Hair color', 'f-eyes': 'Species', 'f-body': 'Style' }
    : { 'f-nationality': 'Nationality', 'f-hair': 'Hair color', 'f-eyes': 'Eye color', 'f-body': 'Body type' };

  // Figur von schmal nach voll (Muskulös/Sportlich als „trainiert“ zwischen schlank und durchschnittlich)
  const BODY_ORDER = ['Petite', 'Zierlich', 'Slim', 'Schlank', 'Athletic', 'Athletisch', 'Sportlich', 'Muscular', 'Muskulös', 'Average', 'Durchschnittlich', 'Curvy', 'Kurvig', 'Chubby', 'Mollig', 'BBW'];
  const MAIN_ORDER = { 'Body type': BODY_ORDER };
  const rangeTest = (want, val, ord) => {   // want: __ge:/__le:/__rg:lo|hi
    const i = ord.indexOf(val); if (i < 0) return false;
    if (want.startsWith('__rg:')) { const [lo, hi] = want.slice(5).split('|').map(k => ord.indexOf(k)); return i >= Math.min(lo, hi) && i <= Math.max(lo, hi); }
    const at = ord.indexOf(want.slice(5)); return want[2] === 'g' ? i >= at : i <= at;
  };
  function refreshFilters() {
    refreshCatFilter();
    renderExtraFilters();
    for (const [id, field] of Object.entries(FILTERS)) {
      const sel = $('#' + id);
      const cur = sel.value;
      const vals = new Set();
      entries.forEach(e => {
        const raw = v(e, field);
        if (!raw) return;
        (field === 'Nationality' ? natNames(e).map(deNat) : [raw]).forEach(x => x.trim() && vals.add(x.trim()));   // Nationalität: nach deutschem Ländernamen zusammengefasst (New Zealand/New Zealander → Neuseeland)
      });
      const first = sel.options[0].outerHTML;
      const shownTxt = (x) => field === 'Nationality' ? `${natFlagDE.get(x) || ''} ${x}`.trim() : deList(field, x);
      const sortTxt = (x) => field === 'Nationality' ? x : shownTxt(x);
      const ord = MAIN_ORDER[field];
      if (ord) {
        // geordnete Werte: Bereich / mindestens / höchstens / genau
        const keys = [...vals].sort((a, b) => (ord.indexOf(a) + 1 || 99) - (ord.indexOf(b) + 1 || 99) || a.localeCompare(b));
        const cnt = (pred) => entries.filter(e => { const x = v(e, field); return x && pred(x); }).length;
        const o = (val, txt) => `<option value="${esc(val)}">${esc(txt)}</option>`;
        let rg = '';
        if (cur.startsWith('__rg:')) { const [lo, hi] = cur.slice(5).split('|'); rg = o(cur, `${deList(field, lo)} bis ${deList(field, hi)} (${cnt(x => rangeTest(cur, x, ord))})`); }
        sel.innerHTML = first
          + `<optgroup label="Bereich">${rg}<option value="__rgpick">zwischen …</option></optgroup>`
          + `<optgroup label="mindestens">${keys.slice(1).map(k => o('__ge:' + k, `≥ ${deList(field, k)} (${cnt(x => rangeTest('__ge:' + k, x, ord))})`)).join('')}</optgroup>`
          + `<optgroup label="höchstens">${keys.slice(0, -1).map(k => o('__le:' + k, `≤ ${deList(field, k)} (${cnt(x => rangeTest('__le:' + k, x, ord))})`)).join('')}</optgroup>`
          + `<optgroup label="genau">${keys.map(k => o(k, `${deList(field, k)} (${cnt(x => x === k)})`)).join('')}</optgroup>`;
        sel.value = (vals.has(cur) || /^__(ge|le|rg):/.test(cur)) ? cur : '';
        if (sel.value !== cur && /^__(ge|le|rg):/.test(cur)) sel.value = '';
        continue;
      }
      sel.innerHTML = first + [...vals].sort((a, b) => sortTxt(a).localeCompare(sortTxt(b), 'de'))
        .map(x => `<option value="${esc(x)}">${esc(shownTxt(x))}</option>`).join('');
      sel.value = vals.has(cur) ? cur : '';
    }
  }

  function refreshCatFilter() {
    const sel = $('#f-cat'), cur = sel.value;
    const present = new Set(entries.flatMap(catList));
    if (IS_CHARS) {
      const order = TYPES['Medium'].filter(Boolean), list = [...present].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || a.localeCompare(b, 'de'));
      sel.innerHTML = sel.options[0].outerHTML + list.map(c => `<option>${esc(c)}</option>`).join('');
      sel.value = present.has(cur) ? cur : '';
      return;
    }
    const cats = PROFESSION_CATEGORIES.map(c => c[0]).filter(c => present.has(c));
    const prim = primaryOrder.filter(c => present.has(c));
    sel.innerHTML = sel.options[0].outerHTML + `<optgroup label="Bereich (einer davon)">${cats.map(c => `<option value="${esc(c)}">${esc(deVal('Profession Category', c))}</option>`).join('')}</optgroup>`
      + `<optgroup label="Hauptbereich">${prim.map(c => `<option value="P:${esc(c)}">★ ${esc(deVal('Profession Category', c))}</option>`).join('')}</optgroup>`;
    sel.value = present.has(cur.replace(/^P:/, '')) ? cur : '';
  }

  const collator = new Intl.Collator('de');
  // Felder, die auch der Image Ranker nutzt – Filter „Fehlende Werte“
  const CORE_FIELDS = IS_CHARS ? [['Universe', 'Universum'], ['Medium', 'Medium'], ['Style', 'Stil'], ['Species', 'Spezies'], ['Hair color', 'Haarfarbe'], ['__img', 'Bild']]
    : [['Professions', 'Profession'], ['Nationality', 'Nationality'], ['Hair color', 'Hair Color'], ['Ethnicity', 'Ethnicity'], ['Born', 'Born'], ['Bra/Cup', 'Bra/Cup'], ['__img', 'Bild']];
  const isMissing = (e, f) => {
    if (f === '__img') return imgState(e) === 'none';
    const x = v(e, f).toLowerCase(); return !x || x === 'n/a' || x === '-' || x === 'unknown';
  };
  const filterNeedsImages = (mf) => mf && (mf === 'any' || mf === 'none' || /__img$/.test(mf));
  const missingCore = (e) => CORE_FIELDS.filter(([f]) => isMissing(e, f)).map(([, label]) => label);
  // ---- „Zu erledigen“: Aufgaben-Filter, mehrere Punkte = oder ----
  const TODOS = [
    { k: 'upimg', label: 'Kachelbild hochgeladen, ohne Online-Ersatz', hint: 'eigenes Bild liegt nur auf einem Gerät – in „Alle Bilder“ mit ☁ einen Online-Ersatz für andere Geräte wählen', test: e => { const c = v(e, 'Cover'); return isLocal(c) ? !coverAlt(e) : (() => { const i = images(e)[0]; return !!i && isLocal(i); })(); } },
    { k: 'cover', label: 'Kachelbild nicht bestätigt', hint: 'ohne ✓ oder mit Zweifel', test: e => images(e).length > 0 && !coverChecked(e) },
    { k: 'score', label: 'Tool-Note nicht vergeben', test: e => rateable(e) && !hasScore(e) },
    { k: 'primary', label: 'Hauptbereich nicht bestätigt', hint: 'mehrere Bereiche, Hauptbereich automatisch', bp: true, test: e => catList(e).length > 1 && !(primaryCat(e) || {}).manual },
    { k: 'missing', label: 'Werte fehlen', hint: () => CORE_FIELDS.filter(([f]) => f !== '__img').map(([, l]) => l).join(', '), test: e => CORE_FIELDS.some(([f]) => f !== '__img' && isMissing(e, f)) },
    { k: 'estcup', label: 'Cup fehlt (weder Wert noch Schätzung)', hint: 'in der Detailansicht unter „fehlt“ grob schätzen', bp: true, test: e => !cupGroup(e) && !estOf(e, 'Cup-Gruppe') },
    { k: 'activity', label: 'Aktivität unbekannt (ab 30)', hint: 'noch aktiv oder seit wann nicht mehr – in der Detailansicht unter dem Steckbrief nachtragen', bp: true, test: e => activityUnknown(e) },
    { k: 'known', label: 'Sympathie-Basis offen', hint: 'bewertet, aber „erlebt / nur Eindruck“ fehlt', test: e => rateable(e) && !knownOf(e) && SCORE_CATS.some(c => num(v(e, c.f)) != null) },
    { k: 'unkimp', label: 'Nur Eindruck, noch nicht eingeschätzt', hint: 'Sympathie nach Eindruck: wirkt eher sympathisch / durchschnittlich / eher unsympathisch', test: e => rateable(e) && knownOf(e) === 'nein' && num(v(e, 'Sympathy Score')) == null },
    { k: 'quick', label: 'Schnell angelegt – noch ausfüllen', hint: 'bis du den Eintrag einmal über „Bearbeiten“ speicherst', chars: true, test: e => !!e._quick },
    { k: 'kind', label: 'Bilder mit unklarer Bildart', chars: true, test: e => images(e).some(u => imgKind(e, u) === 'unk') },
    { k: 'pending', label: 'Babepedia-Update offen', bp: true, test: e => pendingUpdates.some(p => p.id === e._id) },
    { k: 'bpvote', label: 'Babepedia-Note nicht angeglichen', hint: 'weicht von der Tool-Note ab oder fehlt (Profil vorhanden)', bp: true, test: e => { const st = ratingDiff(e).state; return st === 'diff' || (st === 'mine-only' && profileStatus(e) === 'ok'); } },
    { k: 'calib', label: 'Abgleich-Vorschlag offen', hint: 'aus den gesammelten Duellen, ab „möglich“', test: e => (todoOpenIds || (todoOpenIds = openDuelIds())).has(e._id) },
    { k: 'ranker', label: 'Im Ranker veraltet', test: e => rankerStale.has(e._id) },
    { k: 'noimg', label: 'Kein Bild', test: e => !images(e).length }
  ].filter(t => IS_CHARS ? !t.bp : !t.chars);
  let todoOpenIds = null;   // pro Filterdurchlauf einmal berechnet
  const openDuelIds = () => { cbSugDirty(); return new Set(cbSugs().map(x => x.e._id)); };
  const todoSel = () => ui.hiddenFilters && ui.hiddenFilters['f-todo'] ? [] : (Array.isArray(ui.todo) ? ui.todo : []).filter(k => TODOS.some(t => t.k === k));
  function todoTest(e) {
    const sel = todoSel(); if (!sel.length) return true;
    return TODOS.some(t => sel.includes(t.k) && t.test(e));
  }
  function todoButtonLabel() {
    const sel = todoSel(), b = $('#f-todo .todo-btn'); if (!b) return;
    b.textContent = sel.length ? `📝 Zu erledigen (${sel.length})` : '📝 Zu erledigen';
    b.classList.toggle('on', sel.length > 0);
  }
  function todoPopRender() {
    const pop = $('#f-todo .todo-pop'), sel = todoSel(); todoOpenIds = null;
    const cnt = (t) => { let n = 0; for (const e of entries) if (t.test(e)) n++; return n; };
    pop.innerHTML = `<div class="todo-h">Zeigt Einträge, auf die <b>mindestens einer</b> der Punkte zutrifft.</div>`
      + TODOS.map(t => { const h = typeof t.hint === 'function' ? t.hint() : t.hint; return `<label class="todo-row"><input type="checkbox" value="${t.k}" ${sel.includes(t.k) ? 'checked' : ''}><span>${esc(t.label)}${h ? `<small>${esc(h)}</small>` : ''}</span><em>${cnt(t)}</em></label>`; }).join('')
      + `<div class="todo-f"><button type="button" class="btn small" data-todo-clear>Keine</button><button type="button" class="btn small primary" data-todo-close>Fertig</button></div>`;
  }

  let scanning = null;
  async function scanImages(all = false) {
    if (scanning) return;
    const todo = entries.filter(e => coverTries(e).length && (all || imgState(e) === 'unknown'));
    if (!todo.length) { if (all) toast('Keine Einträge mit Bildern.'); return; }
    const bar = document.createElement('div');
    bar.className = 'scanbar';
    bar.innerHTML = `<span class="scan-txt"></span><button class="btn small">Abbrechen</button>`;
    document.body.appendChild(bar);
    const txt = $('.scan-txt', bar);
    scanning = { cancel: false };
    $('button', bar).addEventListener('click', () => { scanning.cancel = true; });
    let done = 0, bad = 0, idx = 0;
    const upd = () => { txt.textContent = `Bilder prüfen: ${done} / ${todo.length}${bad ? ` · ${bad} ohne ladbares Bild` : ''}`; };
    upd();
    const tryLoad = (u) => new Promise(res => {
      const im = new Image(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async';
      const t = setTimeout(() => { im.src = ''; res(false); }, 12000);
      im.onload = () => { clearTimeout(t); res(im.naturalWidth >= 40); };
      im.onerror = () => { clearTimeout(t); res(false); };
      im.src = u;
    });
    async function check(e) {
      for (const u of coverTries(e)) {
        if (scanning.cancel) return;
        if (await tryLoad(u)) { recordImg(e._id, 'ok'); return; }
      }
      recordImg(e._id, 'none'); bad++;
    }
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (!scanning.cancel && idx < todo.length) { await check(todo[idx++]); done++; upd(); }
    }));
    const cancelled = scanning.cancel;
    scanning = null; bar.remove();
    await saveImgCheck(true);
    render();
    toast(cancelled ? `Bildprüfung abgebrochen (${done} geprüft).` : `Bildprüfung fertig: ${bad} von ${todo.length} ohne ladbares Bild.`, cancelled ? '' : 'ok');
  }

  function filtered() {
    const pred = filterPred();
    let list = entries.filter(pred);
    return sortList(list);
  }
  // Prüffunktion für die aktuellen Filter (auch einzeln nutzbar: passt ein geänderter Eintrag noch?)
  function filterPred() {
    const q = $('#q').value.trim().toLowerCase();
    const { terms, conds } = parseSearch(q);
    const fv = Object.fromEntries(Object.entries(FILTERS).map(([id, f]) => [f, $('#' + id).value]));
    const act = $('#f-active').value;
    const fav = $('#f-fav').checked;
    const rf = $('#f-rating').value;
    const cf = $('#f-cat').value;
    const rk = $('#f-ranker').value;
    const mf = $('#f-missing').value;
    const sf = $('#f-status').value;

    const xf = Object.entries(xfVals).filter(([, x]) => x);
    todoOpenIds = null;
    return (e) => {
      if (statFilter && !statFilter.test(e)) return false;
      if (fav && !isTrue(e.Favorite)) return false;
      for (const [f, want] of xf) {
        const vals = xfValues(e, f);
        if (want.startsWith('__rg:')) {
          const ord = xfOrder[f] || [], [lo, hi] = want.slice(5).split('|').map(k => ord.indexOf(k)), i = vals.length ? Math.max(...vals.map(x => ord.indexOf(x))) : -1;
          if (i < 0 || lo < 0 || hi < 0 || i < Math.min(lo, hi) || i > Math.max(lo, hi)) return false;
          continue;
        }
        if (want.startsWith('__ge:') || want.startsWith('__le:')) {
          const ord = xfOrder[f] || [], at = ord.indexOf(want.slice(5)), i = vals.length ? Math.max(...vals.map(x => ord.indexOf(x))) : -1;
          if (i < 0 || at < 0 || (want[2] === 'g' ? i < at : i > at)) return false;
          continue;
        }
        if (want === '__empty' ? vals.length : !vals.includes(want)) return false;
      }
      if (cf && (cf.startsWith('P:') ? (primaryCat(e) || {}).cat !== cf.slice(2) : !catList(e).includes(cf))) return false;
      if (sf) { const st = profileStatus(e); if (sf === 'gone-any' ? !st.startsWith('gone') : st !== sf) return false; }
      if (!todoTest(e)) return false;
      if (mf) {
        const miss = CORE_FIELDS.filter(([f]) => isMissing(e, f)).map(([f]) => f);
        if (mf === 'any') { if (!miss.length) return false; }
        else if (mf === 'none') { if (miss.length) return false; }
        else if (mf.startsWith('only:')) { if (miss.length !== 1 || miss[0] !== mf.slice(5)) return false; }
        else if (!miss.includes(mf)) return false;
      }
      // Ranker-Filter nur über die Verknüpfung mit dem Image Ranker (alte Werte tool/notool aus gespeicherten Filtern weiter verstehen)
      if (rk === 'stale') { if (!rankerStale.has(e._id)) return false; }
      else if (rk) { const want = rk === 'true' || rk === 'tool'; if (!!e._ranker !== want) return false; }
      if (rf) {
        const st = ratingDiff(e).state;
        if (rf === 'diff' && st !== 'diff') return false;
        if (rf === 'same' && st !== 'same') return false;
        if (rf === 'missing' && !(st === 'site-only' || (st === 'mine-only' && profileStatus(e) === 'ok'))) return false;   // ohne Babepedia-Profil gibt es dort nichts nachzutragen
        if (rf === 'site-only' && st !== 'site-only') return false;
        if (rf === 'mine-only' && st !== 'mine-only') return false;
        if (rf === 'none' && st !== 'none') return false;
        if (rf === 'bp7' && !(!isTrue(e['Profile Deleted']) && num(e['User Rating']) === 7 && num(e['My Rating']) !== 7)) return false;
        if (rf === 'scored' && !hasScore(e)) return false;
        if (rf === 'unscored' && hasScore(e)) return false;
        if (rf === 'sc-diff' && !(hasScore(e) && siteRating(e) != null && Number(v(e, 'My Rating')) !== siteRating(e))) return false;
      }
      if (act === 'long5' || act === 'long10') { const i = inactiveInfo(e); if (!i || i.yrs < (act === 'long5' ? 5 : 10)) return false; }
      else if (act === 'recent') { if (!v(e, 'Active') || longInactive(e) || (!isTrue(v(e, 'Active')) && !inactiveInfo(e))) return false; }
      else if (act && String(v(e, 'Active') || 'false') !== act) return false;
      for (const [f, val] of Object.entries(fv)) {
        if (!val) continue;
        const ev = v(e, f) || (EST_DEFS[f] && useEst() ? estOf(e, f) : '');
        if (MAIN_ORDER[f] && /^__(ge|le|rg):/.test(val)) { if (!rangeTest(val, ev, MAIN_ORDER[f])) return false; continue; }
        if (f === 'Nationality' ? !natNames(e).some(n => deNat(n) === val) : ev !== val) return false;
      }
      for (const c of conds) if (searchCond(e, c) === c.neg) return false;
      if (terms.length) {
        const hay = (IS_CHARS ? [e.Name, e.AKA, e['Full Name'], e.Universe, e.Origin, e.Tags, e.Notes, e['Voice Actor'], e.Actress]
          : [e.Name, e.AKA, e.Tags, e.Notes, e.Birthplace, e.Professions, e['Profession Category'], e.Nationality]).join(' ').toLowerCase();
        if (!terms.every(t => t.neg ? !hay.includes(t.t) : hay.includes(t.t))) return false;
      }
      return true;
    };
  }
  function sortList(list) {

    // Sortierschlüssel einmal pro Eintrag berechnen (statt bei jedem Vergleich)
    const key = {
      name: () => 0,
      created: (e) => -(e._created || 0),
      updated: (e) => -(e._updated || 0),
      global: (e) => -(num(e['Global Rating']) ?? -1),
      mine: (e) => -(num(e['My Rating']) ?? -1),
      score: (e) => { const x = num(e.Score); if (x == null) return 1; const f = fineScoreOf(e); return -x - (f ? f.ten : x) / 1000; },   // Gleichstände nach feiner Tool-Note
      scorefine: (e) => { const f = fineScoreOf(e); return f ? -f.ten : 1; },
      rank: (e) => num(e.Rank) ?? 1e9,
      young: (e) => age(e) ?? 999,
      old: (e) => -(age(e) ?? -1),
      height: (e) => -(num(e.Height) ?? -1),
      ranker: (e) => e._ranker ? -(e._ranker.score + 1) : 1,
      site: (e) => -(num(e['User Rating']) ?? -1),
      diff: (e) => { const d = ratingDiff(e).d; return d === undefined ? 1 : -Math.abs(d); },
      random: (e) => shuffleKey(e._id),
      primary: (e) => { const pc = primaryCat(e); return pc ? primaryOrder.indexOf(pc.cat) : 99; },
      scraped: (e) => /babepedia\.com\/babe\//i.test(v(e, 'Profile URL')) && !isTrue(e['Profile Deleted']) ? scrapedTs(e) : 9e15   // wie „🔁 Update (älteste)“
    }[ui.sort] || (() => 0);
    return list.map(e => ({ e, k: key(e), n: v(e, 'Name') }))
      .sort((a, b) => (a.k - b.k) || collator.compare(a.n, b.n))
      .map(x => x.e);
  }

  // ---------- Darstellung ----------
  // ---------- Ansicht anpassen: Kachel-Inhalte und Filter ----------
  // Einstellungen liegen in ui (localStorage 'bp-organizer-ui', klein, pro Gerät)
  const DERIVED = ['Alter', 'Geburtsjahr', 'Cup-Gruppe'];
  // Cup grob eingeteilt (abgeleitet aus „Bra/Cup“, US-Größen wie bei Babepedia; wird nicht gespeichert)
  const CUP_GROUPS = ['Klein (AA–B)', 'Mittel (C–D)', 'Groß (DD–F)', 'Sehr groß (G–I)', 'Extrem (J+)'];
  function cupGroup(e) {
    const m = String(v(e, 'Bra/Cup') || '').toUpperCase().match(/[A-Z]+/);
    if (!m) return '';
    const c = m[0];
    if (['AA', 'AAA', 'A', 'B'].includes(c)) return CUP_GROUPS[0];
    if (['C', 'D'].includes(c)) return CUP_GROUPS[1];
    if (['DD', 'DDD', 'E', 'F'].includes(c)) return CUP_GROUPS[2];
    if (['FF', 'G', 'GG', 'H', 'HH', 'I'].includes(c)) return CUP_GROUPS[3];
    if (/^[J-Z]/.test(c)) return CUP_GROUPS[4];
    return '';
  }
  const cupGroupShort = (g) => g ? g.replace(/ \(.*\)$/, '') : '';
  // Grobe Gruppen für Filter mit sehr vielen, sehr genauen Werten. Werden nur berechnet, nie gespeichert.
  // src = Feld, das im Filter dadurch ersetzt wird; order = Reihenfolge der Gruppen
  const band = (x, bands) => { if (x == null || isNaN(x)) return ''; const b = bands.find(([max]) => x < max); return b ? b[1] : ''; };
  const yearOf = (s) => { const m = String(s || '').match(/(1[89]\d\d|20\d\d)/); return m ? +m[1] : null; };
  const GROUPED = IS_CHARS ? {
    'Erster Auftritt (Jahrzehnt)': { src: 'First Appearance', of: e => { const y = yearOf(v(e, 'First Appearance')); return y ? `${Math.floor(y / 10) * 10}er` : ''; } },
  } : {
    'Cup-Gruppe': { src: 'Bra/Cup', order: CUP_GROUPS, of: e => cupGroup(e) },
    'Größenklasse': { src: 'Height', order: ['unter 158 cm', '158–164 cm', '165–171 cm', '172–177 cm', 'ab 178 cm'],
      of: e => band(num(v(e, 'Height')), [[158, 'unter 158 cm'], [165, '158–164 cm'], [172, '165–171 cm'], [178, '172–177 cm'], [Infinity, 'ab 178 cm']]) },
    'Gewichtsklasse': { src: 'Weight', order: ['unter 48 kg', '48–52 kg', '53–57 kg', '58–64 kg', 'ab 65 kg'],
      of: e => band(num(v(e, 'Weight')), [[48, 'unter 48 kg'], [53, '48–52 kg'], [58, '53–57 kg'], [65, '58–64 kg'], [Infinity, 'ab 65 kg']]) },
    'Geburtsjahrzehnt': { src: 'Geburtsjahr', of: e => { const m = String(v(e, 'Born')).match(/(\d{4})$/); return m ? `${Math.floor(+m[1] / 10) * 10}er` : ''; } },
    'Altersgruppe': { src: 'Alter', order: ['unter 18', '18–24', '25–29', '30–34', '35–39', '40–49', 'ab 50'],
      of: e => { const a = age(e); return a == null ? '' : band(a, [[18, 'unter 18'], [25, '18–24'], [30, '25–29'], [35, '30–34'], [40, '35–39'], [50, '40–49'], [Infinity, 'ab 50']]); } },
    'Karrierestart': { src: 'Years active', order: ['vor 2000', '2000–2009', '2010–2014', '2015–2019', 'ab 2020'],
      of: e => band(yearOf(v(e, 'Years active')), [[2000, 'vor 2000'], [2010, '2000–2009'], [2015, '2010–2014'], [2020, '2015–2019'], [Infinity, 'ab 2020']]) },
    'Alter (zuletzt aktiv)': { src: 'Active till', order: ['unter 25', '25–29', '30–34', '35–39', '40–49', 'ab 50'],
      of: e => { const i = longInactive(e), a = i ? i.then : age(e); return a == null ? '' : band(a, [[25, 'unter 25'], [30, '25–29'], [35, '30–34'], [40, '35–39'], [50, '40–49'], [Infinity, 'ab 50']]); } },
    'Babepedia-Ø (grob)': { src: 'Global Rating', order: ['unter 8,0', '8,0–8,49', '8,5–8,69', '8,7–8,79', '8,8–8,89', 'ab 8,9'],
      of: e => band(num(v(e, 'Global Rating')), [[8, 'unter 8,0'], [8.5, '8,0–8,49'], [8.7, '8,5–8,69'], [8.8, '8,7–8,79'], [8.9, '8,8–8,89'], [Infinity, 'ab 8,9']]) },
    'Geburtsland': { src: 'Birthplace', of: e => { const bp = v(e, 'Birthplace'); if (!bp || bp.toLowerCase() === 'n/a') return ''; const last = bp.split(',').pop().trim(); return last ? (COUNTRY_ALIAS[last.toLowerCase()] || last) : ''; } },
  };
  const GROUP_FOR_SRC = Object.fromEntries(Object.entries(GROUPED).map(([k, g]) => [g.src, k]));

  // ---------- Schätzungen (nur Personen): grobe Werte, wo echte fehlen – immer als „≈ geschätzt“ gekennzeichnet ----------
  // Gespeichert im Feld „Estimates“: „Cup-Gruppe: Groß (DD–F); Hair color: Blonde“. Echte Werte haben immer Vorrang.
  const EST_DEFS = IS_CHARS ? {} : {
    'Cup-Gruppe': { label: 'Cup', real: e => cupGroup(e), opts: () => CUP_GROUPS },
    'Altersgruppe': { label: 'Alter', real: e => GROUPED['Altersgruppe'].of(e), opts: () => GROUPED['Altersgruppe'].order.filter(x => x !== 'unter 18') },
    'Body type': { label: 'Figur', real: e => v(e, 'Body type'), opts: () => BODY_ORDER.filter(x => entries.some(y => v(y, 'Body type') === x)) },
    'Boobs': { label: 'Natürlich/operiert', real: e => v(e, 'Boobs'), opts: () => [...new Set(entries.map(y => v(y, 'Boobs')).filter(Boolean))].sort() },
    'Hair color': { label: 'Haarfarbe', real: e => v(e, 'Hair color'), opts: () => { const c = new Map(); entries.forEach(y => { const h = v(y, 'Hair color'); if (h) c.set(h, (c.get(h) || 0) + 1); }); return [...c].sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]); } },
  };
  function estMap(e) {
    const m = {}; for (const part of String((e && e.Estimates) || '').split(';')) { const i = part.indexOf(':'); if (i > 0) { const k = part.slice(0, i).trim(), x = part.slice(i + 1).trim(); if (k && x && EST_DEFS[k]) m[k] = x; } }
    return m;
  }
  function setEst(e, k, val) {
    const m = estMap(e), before = e.Estimates || '';
    if (val) m[k] = val; else delete m[k];
    e.Estimates = Object.entries(m).map(([a, b]) => `${a}: ${b}`).join('; ');
    if (before !== e.Estimates) { pushUndo(e._id, 'Estimates', before, e.Estimates); e._updated = Date.now(); }
  }
  // Schätzung nur, wenn es keinen echten Wert gibt
  const estOf = (e, k) => EST_DEFS[k] && !EST_DEFS[k].real(e) ? (estMap(e)[k] || '') : '';
  const useEst = () => !IS_CHARS && ui.useEst !== false;
  let estOpen = null;   // Detailansicht: welche Eigenschaft gerade geschätzt wird
  // Anzeige-Namen (die Feldnamen in den Daten bleiben englisch)
  const FIELD_LABELS = {
    'Image Folder': 'Bilder-Ordner (PC)',
    // Personen: deutsche Anzeige-Namen (Feldnamen in den Daten bleiben englisch)
    'Name': 'Name', 'AKA': 'Auch bekannt als', 'Born': 'Geboren', 'Exact Birthdate': 'Geburtsdatum genau', 'Died': 'Gestorben', 'Birthplace': 'Geburtsort', 'Nationality': 'Nationalität',
    'Ethnicity': 'Herkunft', 'Professions': 'Berufe', 'Profession Category': 'Bereiche', 'Sexuality': 'Sexualität', 'Years active': 'Aktiv seit', 'Active': 'Aktiv', 'Active till': 'Aktiv bis',
    'Hair color': 'Haarfarbe', 'Eye color': 'Augenfarbe', 'Height': 'Größe', 'Weight': 'Gewicht', 'Body type': 'Figur', 'Measurements': 'Maße', 'Bra/Cup': 'Cup', 'Boobs': 'Brüste',
    'Tattoos': 'Tattoos', 'Piercings': 'Piercings', 'Favorite': 'Favorit', 'Tags': 'Tags', 'Notes': 'Notizen', 'Cover Checked': 'Kachelbild geprüft', 'Profile URL': 'Babepedia-Profil',
    'Archive URL': 'Archiv-Link', 'Babe ID': 'Babepedia-ID', 'Votes': 'Stimmen', 'Rank': 'Rang', 'Highest Rank': 'Bester Rang', 'Peakdays': 'Tage auf dem besten Rang',
    'Own Images': 'Eigene Bilder', 'Own Image URLs': 'Eigene Bild-Links', 'Main Image URL': 'Hauptbild', 'Image 2 URL': 'Bild 2', 'Image 3 URL': 'Bild 3', 'Image 4 URL': 'Bild 4',
    'User Upload Image URLs': 'Nutzer-Bilder (Babepedia)', 'Gallery Links': 'Galerien', 'Primary Category': 'Hauptbereich',
    'Global Rating': 'Babepedia Ø', 'User Rating': 'Meine Babepedia-Note', 'Score': 'Tool-Note', 'My Rating': 'Tool-Note (gerundet)',
    'My Rating (old)': 'Alte eigene Note', 'Face Score': 'Gesicht', 'Body Score': 'Body', 'Hot Score': 'Hot', 'Cute Score': 'Cute', 'Sympathy Score': IS_CHARS ? 'Persönlichkeit' : 'Sympathie', 'Design Score': 'Design', 'Known': IS_CHARS ? 'Persönlichkeit-Basis' : 'Sympathie-Basis',
    '__cats': 'Kategorien kompakt (G B H C S)', 'Profile Deleted': 'Babepedia-Profil gelöscht', 'Scraped At': 'Zuletzt von Babepedia geholt', 'Deleted Since': 'Gelöscht festgestellt am', '__status': 'Profil-Status', 'Cover Checked': 'Kachelbild geprüft', 'Cover Online': 'Online-Ersatz fürs Kachelbild', 'Estimates': 'Schätzungen', 'Cover Crop': 'Bildausschnitt fürs Kachelbild', 'Own Image URLs': 'Eigene Bild-Links',
    'Full Name': 'Voller Name', 'Universe': 'Universum', 'Origin': 'Ursprünglich (Titel)', 'Medium': 'Medium', 'Style': 'Stil', 'Species': 'Spezies',
    'Role': 'Rolle', 'First Appearance': 'Erstauftritt', 'Official Images': 'Offizielle Artworks', 'Scene Images': 'Szenenbilder', 'Fan Art': 'Fan-Artworks', 'Adult': 'Volljährig (Kanon)', 'Voice Actor': 'Sprecherin', 'Actress': 'Darstellerin', 'Wiki URL': 'Wiki-Link', 'Reference Links': 'Referenz-Links'
  };
  if (IS_CHARS) Object.assign(FIELD_LABELS, { 'Hair color': 'Haarfarbe', 'Eye color': 'Augenfarbe', 'Body type': 'Figur', 'Bra/Cup': 'Cup', 'Height': 'Größe', 'Notes': 'Notizen', 'Favorite': 'Favorit', 'Main Image URL': 'Hauptbild-URL' });
  const lab = (f) => FIELD_LABELS[f] || f;
  const CARD_FIELD_CHOICES = IS_CHARS ? ['Universe', 'Origin', 'Medium', 'Style', 'Species', 'Role', 'First Appearance', 'Hair color', 'Eye color', 'Body type',
    'Voice Actor', 'Actress', 'AKA', 'Tags', 'Cover Checked', 'Score', '__cats', 'Design Score', 'Sympathy Score'] : ['Cover Checked', 'Nationality', 'Alter', 'Geburtsjahr', 'Height', 'Weight', 'Measurements', 'Bra/Cup', 'Cup-Gruppe', 'Boobs', 'Hair color', 'Eye color', 'Body type',
    'Ethnicity', 'Professions', 'Profession Category', 'Birthplace', 'Born', 'Years active', 'Tattoos', 'Piercings', 'Sexuality', 'AKA', 'Tags',
    'Score', '__cats', 'Face Score', 'Body Score', 'Hot Score', 'Cute Score', 'Sympathy Score', 'User Rating', 'Global Rating', 'Votes', 'Rank', 'Highest Rank', 'Babe ID', 'Scraped At'];
  const CARD_BADGES = IS_CHARS ? [['rating', '♥ Tool-Note'], ['ranker', '🏆 Ranker-Tier'], ['fut', '🃏 Kategorien als Karte (Tool-Note + Werte)'], ['cover', '✓ Ecke „Kachelbild geprüft“']]
    : [['global', 'Ø Babepedia Ø'], ['rank', '# Rank'], ['rating', '♥ Tool-Note (mit Babepedia-Note)'], ['ranker', '🏆 Ranker-Tier'],
    ['fut', '🃏 Kategorien als Karte (Tool-Note + Werte)'], ['cover', '✓ Ecke „Kachelbild geprüft“'], ['primary', '★ Hauptbereich']];
  const BUILTIN_FILTERS = IS_CHARS ? [['f-nationality', 'Universum'], ['f-cat', 'Medium'], ['f-hair', 'Haarfarbe'], ['f-eyes', 'Spezies'], ['f-body', 'Stil'],
    ['f-rating', 'Noten'], ['f-ranker', 'Ranker'], ['f-missing', 'Fehlende Werte'], ['f-todo', 'Zu erledigen'], ['f-fav', 'nur Favoriten']]
    : [['f-nationality', 'Nationalität'], ['f-cat', 'Bereich'], ['f-hair', 'Haarfarbe'], ['f-eyes', 'Augenfarbe'], ['f-body', 'Figur'],
    ['f-active', 'Aktiv'], ['f-rating', 'Noten'], ['f-ranker', 'Ranker'], ['f-missing', 'Fehlende Werte'], ['f-status', 'Profil-Status'], ['f-todo', 'Zu erledigen'], ['f-fav', 'nur Favoriten']];
  const EXTRA_FILTER_CHOICES = IS_CHARS ? ['Known', 'Cover Checked', 'Origin', 'Role', 'Eye color', 'Body type', 'Erster Auftritt (Jahrzehnt)', 'Voice Actor', 'Actress', 'Tags', 'Favorite',
    'Score', 'Design Score', 'Sympathy Score'] : ['Cover Checked', 'Ethnicity', 'Sexuality', 'Professions', 'Geburtsland', 'Geburtsjahrzehnt', 'Altersgruppe', 'Alter (zuletzt aktiv)', 'Größenklasse', 'Gewichtsklasse', 'Cup-Gruppe', 'Boobs', 'Tattoos', 'Piercings',
    'Karrierestart', 'Tags', 'Score', 'User Rating', 'Babepedia-Ø (grob)', 'Known', 'Exact Birthdate', 'Favorite',
    'Face Score', 'Body Score', 'Hot Score', 'Cute Score', 'Sympathy Score'];
  const MULTI_FIELDS = new Set(['Professions', 'Tags', 'AKA']);
  const DEF_CARD_FIELDS = IS_CHARS ? ['Universe', 'Medium'] : ['Nationality', 'Alter', 'Height'];
  if (!Array.isArray(ui.cardFields)) ui.cardFields = DEF_CARD_FIELDS.slice();
  if (!Array.isArray(ui.cardBadges)) ui.cardBadges = CARD_BADGES.map(b => b[0]);
  if (!ui.cardBadgesV2) { for (const k of ['fut', 'cover']) if (!ui.cardBadges.includes(k)) ui.cardBadges.push(k); ui.cardBadgesV2 = true; }
  if (!ui.cardBadgesV3) { if (!IS_CHARS && !ui.cardBadges.includes('primary')) ui.cardBadges.push('primary'); ui.cardBadgesV3 = true; }
  if (!ui.hiddenFilters || typeof ui.hiddenFilters !== 'object') ui.hiddenFilters = {};
  if (!Array.isArray(ui.extraFilters)) ui.extraFilters = [];
  // genaue Felder in den Zusatzfiltern durch ihre grobe Gruppe ersetzen
  ui.extraFilters = [...new Set(ui.extraFilters.filter(f => f !== 'Measurements').map(f => GROUP_FOR_SRC[f] || f))];
  const xfVals = {};   // aktuelle Auswahl der Zusatzfilter (nicht gespeichert)
  const xfOrder = {};  // Feld -> Werte in Reihenfolge (für „mindestens“/„höchstens“)

  function fieldValues(e, f) {
    if (f === '__inactive') { const i = inactiveInfo(e); return i ? [String(i.yrs)] : []; }
    if (f === 'Alter') { const a = age(e); return a == null ? [] : [String(a)]; }
    if (f === 'Geburtsjahr') { const m = String(v(e, 'Born')).match(/(\d{4})$/); return m ? [m[1]] : []; }
    if (GROUPED[f]) { const g = GROUPED[f].of(e); return g ? [g] : []; }
    if (f === 'Nationality') return natNames(e);
    const raw = v(e, f);
    if (!raw || raw.toLowerCase() === 'n/a') return [];
    if (MULTI_FIELDS.has(f)) return splitList(raw);
    if (f === 'Profession Category') return catList(e);
    if (TYPES[f] === 'bool') return [isTrue(raw) ? 'Ja' : 'Nein'];
    return [raw];
  }
  function cardValue(e, f) {
    if (f === 'Alter') { const a = age(e); if (a == null) return ''; const i = longInactive(e); return i ? `${a} J. · ⏸ seit ${i.till}` : `${a} J.`; }
    if (f === 'Geburtsjahr') return fieldValues(e, f)[0] || '';
    if (f === 'Cup-Gruppe') { const g = cupGroup(e) || estOf(e, 'Cup-Gruppe'); return g ? `${cupGroup(e) ? '' : '≈ '}Oberweite ${cupGroupShort(g).toLowerCase()}` : ''; }
    if (EST_DEFS[f] && !v(e, f) && estOf(e, f)) return `≈ ${deVal(f, estOf(e, f))}`;
    if (f === 'Born') return fmtDate(v(e, 'Born'), isTrue(e['Exact Birthdate']));
    if (f === 'Scraped At') return v(e, f) ? '🔁 ' + fmtDate(v(e, f), true) : '';
    if (f === 'Nationality') return natDisplay(e);
    if (f === 'Global Rating') return v(e, f) ? `BP Ø ${v(e, f).replace('.', ',')}` : '';
    if (f === 'User Rating') return v(e, f) && !isTrue(e['Profile Deleted']) ? `Meine BP ${v(e, f)}` : '';
    if (f === 'My Rating' || f === 'Score') return v(e, 'Score') ? `♥ ${v(e, 'Score').replace('.', ',')}` : '';
    if (f === '__cats') { const t = SCORE_CATS.map(c => v(e, c.f) ? c.key + fmtScoreVal(v(e, c.f)) : '').filter(Boolean).join(' '); return t; }
    if (/ Score$/.test(f)) return v(e, f) ? `${lab(f)} ${fmtScoreVal(v(e, f))}` : '';
    if (f === 'Rank' || f === 'Highest Rank') return v(e, f) ? `${f === 'Rank' ? '#' : 'max #'}${v(e, f)}` : '';
    if (f === 'Tattoos' || f === 'Piercings') { const x = v(e, f); return x && x !== 'n/a' ? `${lab(f)}: ${x}` : ''; }
    const val = v(e, f);
    if (!val || val === 'n/a') return '';
    if (TYPES[f] === 'bool') return isTrue(val) ? f : '';
    if (f === 'Bra/Cup') return 'Cup ' + val;
    if (f === 'Babe ID') return 'ID ' + val;
    return deList(f, val) + (UNITS[f] || '');
  }
  function metaLine(e) {
    return ui.cardFields.map(f => cardValue(e, f)).filter(Boolean).join(' · ');
  }

  function applyFilterVisibility() {
    for (const [id] of BUILTIN_FILTERS) {
      const el = $('#' + id); if (!el) continue;
      const box = id === 'f-fav' ? el.closest('label') : el;
      const hide = !!ui.hiddenFilters[id];
      box.hidden = hide;
      if (hide) { if (el.type === 'checkbox') el.checked = false; else el.value = ''; }
    }
  }
  // Zusatzfilter: Kommazahlen-Noten in ganze Stufen zusammenfassen (9,0–9,9 statt jeder Einzelwert)
  const XF_BUCKET = { 'Score': 1, 'Global Rating': 2 };
  function xfValues(e, f) {
    if (f === 'Cover Checked') { const st = coverState(e); return [st === 'ok' ? 'ja' : st === 'alt' ? 'ja – eigenes Bild auf anderem Gerät, hier Online-Ersatz' : st === 'elsewhere' ? 'ja – eigenes Bild auf anderem Gerät' : st === 'doubt' ? 'neu prüfen – Bild weg oder geändert' : 'nein']; }
    let vals = fieldValues(e, f);
    if (!vals.length && EST_DEFS[f] && useEst()) { const x = estOf(e, f); if (x) vals = [x]; }
    if (!(f in XF_BUCKET) || !vals.length) return vals;
    const x = num(vals[0]); if (x == null) return vals;
    const n = Math.floor(x + 1e-9), d = XF_BUCKET[f];
    return [n >= 10 ? '10' : `${n},${'0'.repeat(d)}–${n},${'9'.repeat(d)}`];
  }
  function renderExtraFilters() {
    const box = $('#xf'); if (!box) return;
    for (const k of Object.keys(xfVals)) if (!ui.extraFilters.includes(k)) delete xfVals[k];
    box.innerHTML = ui.extraFilters.map(f => {
      const counts = new Map(); let empty = 0;
      const estN = new Map();
      for (const e of entries) { const vals = xfValues(e, f); if (!vals.length) empty++; vals.forEach(x => counts.set(x, (counts.get(x) || 0) + 1)); if (EST_DEFS[f] && useEst() && !fieldValues(e, f).length && vals.length) estN.set(vals[0], (estN.get(vals[0]) || 0) + 1); }
      const isNum = ['Alter', 'Geburtsjahr', 'Height', 'Weight', 'My Rating', 'User Rating', 'Score', 'Global Rating'].includes(f) || / Score$/.test(f);
      const ord = (GROUPED[f] && GROUPED[f].order) || MAIN_ORDER[f];
      const keys = [...counts.keys()].sort((a, b) => ord ? ord.indexOf(a) - ord.indexOf(b) : isNum ? (num(a) - num(b)) : a.localeCompare(b, 'de'));
      const cur = xfVals[f] || '';
      // geordnete Werte (Zahlen, Noten, Gruppen): zusätzlich „mindestens …“ / „höchstens …“
      const ordered = (isNum || !!ord) && keys.length > 2;
      xfOrder[f] = ordered ? keys : null;
      let range = '';
      if (ordered) {
        let acc = 0; const ge = keys.map(k => counts.get(k)).reverse().map(n => (acc += n)).reverse(); acc = 0; const le = keys.map(k => (acc += counts.get(k)));
        // „≥ 4,0–4,9“ → „≥ 4,0“, „≤ 158–164 cm“ → „≤ 164 cm“, „ab 178 cm“ → „≥ 178 cm“
        const bound = (k, ge) => {
          const t = deVal(f, k).replace(/(\d)\.(\d)/g, '$1,$2'), m = t.match(/^(\d[\d,]*)\s*–\s*(\d[\d,]*)(.*)$/);
          if (m) return (ge ? '≥ ' + m[1] : '≤ ' + m[2]) + m[3];
          const ab = t.match(/^ab (.*)$/), un = t.match(/^unter (.*)$/);
          if (ab) return (ge ? '≥ ' : '≤ ') + ab[1] + (ge ? '' : ' +');
          if (un) return (ge ? '≥ ' : '< ') + un[1];
          return (ge ? '≥ ' : '≤ ') + t;
        };
        const o = (pre, k, n, sym) => `<option value="${pre}${esc(k)}" ${cur === pre + k ? 'selected' : ''}>${esc(bound(k, sym === '≥'))} (${n})</option>`;
        let rgOpt = '';
        if (cur.startsWith('__rg:')) { const [lo, hi] = cur.slice(5).split('|'); rgOpt = `<option value="${esc(cur)}" selected>${esc(bound(lo, true).replace(/^≥ /, ''))} – ${esc(bound(hi, false).replace(/^[≤<] /, ''))}</option>`; }
        range = `<optgroup label="Bereich">${rgOpt}<option value="__rgpick">zwischen …</option></optgroup><optgroup label="mindestens">${keys.slice(1).map((k, i) => o('__ge:', k, ge[i + 1], '≥')).join('')}</optgroup>`
          + `<optgroup label="höchstens">${keys.slice(0, -1).map((k, i) => o('__le:', k, le[i], '≤')).join('')}</optgroup>`;
      }
      return `<select data-xf="${esc(f)}" title="${esc(lab(f))}"><option value="">${esc(lab(f))}: alle</option>${empty ? `<option value="__empty" ${cur === '__empty' ? 'selected' : ''}>${esc(lab(f))}: (leer) – ${empty}</option>` : ''}${range}${ordered ? '<optgroup label="genau">' : ''}${keys.map(k => `<option value="${esc(k)}" ${cur === k ? 'selected' : ''}>${esc(deVal(f, k))} (${estN.get(k) ? `${counts.get(k) - estN.get(k)} · ≈${estN.get(k)}` : counts.get(k)})</option>`).join('')}${ordered ? '</optgroup>' : ''}</select>`;
    }).join('') + (!IS_CHARS && ui.extraFilters.some(f => EST_DEFS[f]) || Object.keys(FILTERS).some(id => EST_DEFS[FILTERS[id]]) && !IS_CHARS ? `<label class="chk xf-est" title="Geschätzte Werte (≈) in Filtern mitzählen"><input type="checkbox" id="xf-est" ${useEst() ? 'checked' : ''}> ≈ Schätzungen einbeziehen</label>` : '');
  }

  function applyCardLook() {
    const b = document.body;
    b.classList.toggle('cards-s', ui.cardSize === 's'); b.classList.toggle('cards-l', ui.cardSize === 'l');
    b.classList.toggle('cards-top', !!ui.cardImgTop); b.classList.toggle('cards-noname', !!ui.cardNoName);
  }
  // ---------- Ansicht anpassen: Reiter + Live-Vorschau einer echten Kachel ----------
  let viewCfgSnap = null;   // Zustand vor dem Öffnen; „Abbrechen“/Schließen stellt ihn wieder her
  function showViewSettings() {
    const keys = ['cardFields', 'cardBadges', 'cardSize', 'cardImgTop', 'cardNoName', 'hiddenFilters', 'extraFilters'];
    viewCfgSnap = Object.fromEntries(keys.map(k => [k, ui[k] === undefined ? null : JSON.parse(JSON.stringify(ui[k]))]));   // null = war nicht gesetzt
    const st = { tab: ui.viewCfgTab || 'card', fields: ui.cardFields.slice(), badges: ui.cardBadges.slice(), size: ui.cardSize || 'm', top: !!ui.cardImgTop, noname: !!ui.cardNoName,
      hidden: Object.assign({}, ui.hiddenFilters), extra: ui.extraFilters.slice(), pOrder: primaryOrder.slice() };
    const sample = filtered().find(e => hasScore(e) && images(e).length) || filtered()[0] || entries[0];
    const tabs = [['card', '🃏 Kachel'], ['badges', '🏷 Abzeichen'], ['filters', '🔎 Filter'], ...(IS_CHARS ? [] : [['primary', '★ Hauptbereich']])];
    openModal(`
      <div class="modal-head"><h2>Ansicht anpassen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="vc">
        <nav class="vc-tabs">${tabs.map(([k, l]) => `<button type="button" data-vct="${k}">${l}</button>`).join('')}</nav>
        <div class="vc-main" id="vc-main"></div>
        <aside class="vc-prev"><div class="vc-prev-h">Vorschau${sample ? ` <span class="muted">· ${esc(v(sample, 'Name'))}</span>` : ''}</div><div class="vc-prev-card" id="vc-prev"></div>
          <p class="muted vc-note">Gilt für dieses Gerät. Änderungen siehst du sofort – auch im Raster dahinter.</p></aside>
      </div>
      <div class="form-foot">
        <button class="btn ghost" id="cfg-default">Standard</button>
        <span style="flex:1"></span>
        <button class="btn" data-action="close">Abbrechen</button>
        <button class="btn primary" id="cfg-save">Übernehmen</button>
      </div>`);
    const main = $('#vc-main');
    const live = () => {   // vorläufig anwenden (Vorschau + Raster), endgültig erst bei „Übernehmen“
      Object.assign(ui, { cardFields: st.fields, cardBadges: st.badges, cardSize: st.size, cardImgTop: st.top, cardNoName: st.noname });
      applyCardLook();
      const pv = $('#vc-prev'); if (pv && sample) pv.innerHTML = `<div class="grid">${cardHTML(sample)}</div>`;
      pv && pv.setAttribute('data-size', st.size);
    };
    const chip = (f, on, i, n) => on
      ? `<span class="vc-chip on" data-f="${esc(f)}"><span class="vc-num">${i + 1}</span>${esc(lab(f))}<button type="button" data-vmove="-1" ${i ? '' : 'disabled'} aria-label="nach vorne">‹</button><button type="button" data-vmove="1" ${i < n - 1 ? '' : 'disabled'} aria-label="nach hinten">›</button><button type="button" data-vdel aria-label="entfernen">×</button></span>`
      : `<button type="button" class="vc-chip" data-vadd="${esc(f)}">＋ ${esc(lab(f))}</button>`;
    const sw = (name, on, label, sub) => `<label class="vc-sw"><input type="checkbox" data-vsw="${name}" ${on ? 'checked' : ''}><span class="vc-tg"></span><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`;
    const draw = () => {
      $$('.vc-tabs button', modal).forEach(b => b.classList.toggle('on', b.dataset.vct === st.tab));
      if (st.tab === 'card') {
        const avail = CARD_FIELD_CHOICES.filter(f => !st.fields.includes(f));
        main.innerHTML = `<h3>Größe</h3>
          <div class="seg vc-size">${[['s', 'klein'], ['m', 'mittel'], ['l', 'groß']].map(([k, l]) => `<button type="button" data-vsize="${k}" class="${st.size === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="vc-sws">${sw('top', st.top, 'Bildausschnitt oben', 'zeigt eher das Gesicht')}${sw('noname', st.noname, 'Nur Bilder', 'ohne Name und Angaben')}</div>
          <h3>Angaben unter dem Namen <span class="muted">(${st.fields.length})</span></h3>
          <div class="vc-chips">${st.fields.length ? st.fields.map((f, i) => chip(f, true, i, st.fields.length)).join('') : '<span class="muted">keine – unten hinzufügen</span>'}</div>
          <h4 class="muted">Hinzufügen</h4>
          <div class="vc-chips">${avail.map(f => chip(f, false)).join('')}</div>`;
      } else if (st.tab === 'badges') {
        main.innerHTML = `<h3>Abzeichen auf dem Bild</h3><div class="vc-sws col">${CARD_BADGES.map(([k, l]) => sw('badge:' + k, st.badges.includes(k), l)).join('')}</div>`;
      } else if (st.tab === 'filters') {
        main.innerHTML = `<h3>Filter in der Leiste</h3><div class="vc-sws grid2">${BUILTIN_FILTERS.map(([id, l]) => sw('filter:' + id, !st.hidden[id], l)).join('')}</div>
          <h3>Zusätzliche Filter</h3><p class="muted">Auswahlfeld mit allen vorkommenden Werten (und „leer“).</p>
          <div class="vc-sws grid2">${EXTRA_FILTER_CHOICES.map(f => sw('extra:' + f, st.extra.includes(f), lab(f))).join('')}</div>`;
      } else if (st.tab === 'primary') {
        main.innerHTML = `<h3>Rangfolge für die Automatik</h3>
          <p class="muted">Hat jemand mehrere Bereiche, gilt automatisch der oberste. Von dir bestätigte Hauptbereiche bleiben unberührt. Wird mit der Cloud abgeglichen.</p>
          <ol class="vc-order">${st.pOrder.map((c, i) => `<li><span class="vc-num">${i + 1}</span><span class="vc-oname">${primaryIcon(c)} ${esc(c)}</span><button type="button" data-pmove="${i}" data-dir="-1" ${i ? '' : 'disabled'} aria-label="nach oben">↑</button><button type="button" data-pmove="${i}" data-dir="1" ${i < st.pOrder.length - 1 ? '' : 'disabled'} aria-label="nach unten">↓</button></li>`).join('')}</ol>`;
      }
    };
    $('.vc', modal).addEventListener('click', (ev) => {
      const t = ev.target;
      const tb = t.closest('[data-vct]'); if (tb) { st.tab = tb.dataset.vct; ui.viewCfgTab = st.tab; return draw(); }
      const sz = t.closest('[data-vsize]'); if (sz) { st.size = sz.dataset.vsize; draw(); return live(); }
      const ad = t.closest('[data-vadd]'); if (ad) { st.fields.push(ad.dataset.vadd); draw(); return live(); }
      const ch = t.closest('.vc-chip.on');
      if (ch && t.closest('[data-vdel]')) { st.fields = st.fields.filter(f => f !== ch.dataset.f); draw(); return live(); }
      const mv = t.closest('[data-vmove]');
      if (ch && mv) { const i = st.fields.indexOf(ch.dataset.f), j = i + Number(mv.dataset.vmove); if (j >= 0 && j < st.fields.length) { [st.fields[i], st.fields[j]] = [st.fields[j], st.fields[i]]; draw(); live(); } return; }
      const pm = t.closest('[data-pmove]'); if (pm) { const i = +pm.dataset.pmove, j = i + +pm.dataset.dir; if (j >= 0 && j < st.pOrder.length) { [st.pOrder[i], st.pOrder[j]] = [st.pOrder[j], st.pOrder[i]]; draw(); } return; }
    });
    $('.vc', modal).addEventListener('change', (ev) => {
      const k = ev.target.dataset.vsw; if (!k) return;
      const on = ev.target.checked, [kind, id] = k.split(':');
      if (k === 'top') st.top = on; else if (k === 'noname') st.noname = on;
      else if (kind === 'badge') st.badges = on ? [...new Set([...st.badges, id])] : st.badges.filter(x => x !== id);
      else if (kind === 'filter') { if (on) delete st.hidden[id]; else st.hidden[id] = true; }
      else if (kind === 'extra') st.extra = on ? [...new Set([...st.extra, id])] : st.extra.filter(x => x !== id);
      live();
    });
    $('#cfg-default').addEventListener('click', () => {
      Object.assign(st, { fields: DEF_CARD_FIELDS.slice(), badges: CARD_BADGES.map(b => b[0]), size: 'm', top: false, noname: false, hidden: {}, extra: [], pOrder: PRIMARY_DEFAULT.slice() });
      draw(); live(); toast('Standard eingesetzt – mit „Übernehmen“ speichern.');
    });
    $('#cfg-save').addEventListener('click', () => {
      Object.assign(ui, { cardFields: st.fields, cardBadges: st.badges, cardSize: st.size, cardImgTop: st.top, cardNoName: st.noname, hiddenFilters: st.hidden, extraFilters: st.extra });
      applyCardLook();
      if (!IS_CHARS && st.pOrder.join() !== primaryOrder.join()) savePrimaryOrder(st.pOrder);
      viewCfgSnap = null;
      saveUI(); closeModal(true); applyFilterVisibility(); renderExtraFilters(); render();
      toast('Ansicht gespeichert (gilt für dieses Gerät).', 'ok');
    });
    draw(); live(); render();
  }
  function restoreViewCfg() {   // Ansicht-Dialog ohne Übernehmen geschlossen
    if (!viewCfgSnap) return;
    for (const [k, x] of Object.entries(viewCfgSnap)) { if (x === null) delete ui[k]; else ui[k] = x; }
    viewCfgSnap = null; applyCardLook(); render();
  }

  async function savePrimaryOrder(o) {
    primaryOrder = normPrimaryOrder(o);
    try { await idbSet('primaryOrder', primaryOrder); if (SYNC) SYNC.changed(); }
    catch (err) { toast('Speichern der Rangfolge fehlgeschlagen: ' + (err && err.message || err), 'err'); }
    refreshCatFilter(); render();
  }
  function ratingBadge(e) {
    const r = ratingDiff(e);
    const tn = v(e, 'Score').replace('.', ',');
    if (r.state === 'same') return `<span class="badge mine" title="Tool-Note ${tn} – gerundet gleich meiner Babepedia-Note">♥ ${tn} ✓</span>`;
    if (r.state === 'diff') return `<span class="badge diff" title="Tool-Note ${tn} (gerundet ${r.mine}) – meine Babepedia-Note ${r.site}">♥ ${tn} · BP ${r.site}</span>`;
    if (r.state === 'mine-only') return `<span class="badge mine" title="${IS_CHARS ? 'Tool-Note' : 'Tool-Note – auf Babepedia noch nicht bewertet'}">♥ ${tn}</span>`;
    if (r.state === 'gone') return hasScore(e) ? `<span class="badge mine" title="Tool-Note – Babepedia-Profil gelöscht, kein Abgleich">♥ ${tn}</span>` : '';
    if (r.state === 'site-only') return `<span class="badge site" title="Nur meine Babepedia-Note, noch keine Tool-Note">BP ${r.site}</span>`;
    return '';
  }

  function diffCell(e) {
    const r = ratingDiff(e);
    if (r.state === 'same') return '<span class="ok">=</span>';
    if (r.state === 'diff') return `<span class="warn">${fmtDiff(r.d)}</span>`;
    return '';
  }

  // ---------- Rangliste (Seitenleiste rechts, nur am PC ab 1440 px) ----------
  // Einstellungen pro Gerät in ui.lb = { open, by, scope: 'all'|'shown', n }
  const LB_DESK = window.matchMedia('(min-width: 1440px)');
  const lbCfg = () => Object.assign({ open: true, by: 'score', scope: 'all', n: 50 }, ui.lb || {});
  const fmt1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
  const LB_BY = () => [
    ['score', 'Tool-Note', e => { const s = fineScoreOf(e); return s ? s.ten : null; }, x => fmt2(x), -1],
    ...SCORE_CATS.map(c => [c.f, c.label, e => { const x = num(v(e, c.f)); if (x == null || symUnknown(c, x)) return null; const fv = fineVal(e, c.f); return fv ? fv.x : x; }, x => fmt2(x), -1]),
    ...(IS_CHARS ? [] : [
      ['global', 'Babepedia Ø', e => num(e['Global Rating']), x => x.toFixed(2).replace('.', ','), -1],
      ['bprank', 'Babepedia-Rang', e => { const x = num(e.Rank); return x > 0 ? x : null; }, x => '#' + x, 1],
      ['bpmine', 'meine Babepedia-Note', e => num(e['User Rating']), x => String(x), -1]]),
    ['ranker', 'Ranker', e => e._ranker ? e._ranker.score : null, (x, e) => `<span style="color:${rkColor(e._ranker.tier)}">${esc(e._ranker.tier)}</span> <small>${x}</small>`, -1]
  ];
  let lbPrev = new Map(), lbActive = null, lbTimer = null;
  const lbTouched = new Map();   // id → Zeitpunkt der Änderung (für ▲/▼)
  const lbDelta = new Map();     // id → { d, t }
  function lbSoon() { clearTimeout(lbTimer); lbTimer = setTimeout(lbRender, 120); }
  function lbSetActive(id) { if (lbActive === id) return; lbActive = id; lbSoon(); }
  function lbRender() {
    const el = $('#lb'); if (!el) return;
    const cfg = lbCfg(), desk = LB_DESK.matches;
    el.hidden = !desk;
    document.body.classList.toggle('has-lb', desk && cfg.open);
    document.body.classList.toggle('has-lb-closed', desk && !cfg.open);
    if (!desk) return;
    if (!cfg.open) { el.className = 'lb closed'; el.innerHTML = `<button class="lb-rail" data-lb-toggle title="Rangliste einblenden">🏆</button>`; return; }
    el.className = 'lb';
    const defs = LB_BY(), def = defs.find(d => d[0] === cfg.by) || defs[0];
    const [, , val, fmt, dir] = def;
    const pool = (cfg.scope === 'shown' ? filtered() : entries).filter(e => !IS_CHARS || rateable(e));
    const rows = [];
    for (const e of pool) { const x = val(e); if (x != null && !isNaN(x)) rows.push({ e, x, t: def[0] === 'score' ? 0 : (scoreOf(e) || { ten: 0 }).ten }); }
    rows.sort((a, b) => dir * (a.x - b.x) || b.t - a.t || collator.compare(v(a.e, 'Name'), v(b.e, 'Name')));
    // gleicher Wert = gleicher Platz (1, 2, 2, 4 …)
    const rank = new Map(); let last = null, lastR = 0;
    rows.forEach((r, i) => { const key = fmt(r.x, r.e); if (key !== last) { lastR = i + 1; last = key; } r.r = lastR; rank.set(r.e._id, lastR); });
    const now = Date.now();
    for (const [id, t] of lbTouched) {
      const a = lbPrev.get(id), b = rank.get(id);
      if (a && b && a !== b) lbDelta.set(id, { d: a - b, t: now });
      else if (!a && b) lbDelta.set(id, { d: 0, t: now, neu: true });
      lbTouched.delete(id);
    }
    for (const [id, x] of lbDelta) if (now - x.t > 9000) lbDelta.delete(id);
    lbPrev = rank;
    const rowHTML = (r) => {
      const e = r.e, img = images(e)[0], src = img ? R(img) : '', dl = lbDelta.get(e._id);
      const mv = dl ? (dl.neu ? '<span class="lb-mv new">neu</span>' : `<span class="lb-mv ${dl.d > 0 ? 'up' : 'down'}">${dl.d > 0 ? '▲' : '▼'} ${Math.abs(dl.d)}</span>`) : '';
      const sub = IS_CHARS ? v(e, 'Universe') : natNames(e).map(n => flagFor(n)).filter(Boolean).join(' ');   // natNames entfernt mitgespeicherte Flaggen aus Babepedia
      return `<button class="lb-row${e._id === lbActive ? ' on' : ''}${r.r <= 3 ? ' top' + r.r : ''}" data-lb-open="${esc(e._id)}" title="${esc(v(e, 'Name'))}">
        <span class="lb-r">${r.r}</span><span class="lb-img">${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<i>${esc(initials(v(e, 'Name')))}</i></span>
        <span class="lb-n">${esc(v(e, 'Name'))}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${mv}<span class="lb-v">${fmt(r.x, e)}</span></button>`;
    };
    const top = rows.slice(0, cfg.n);
    const act = lbActive && rows.find(r => r.e._id === lbActive);
    const pin = act && act.r > cfg.n ? `<div class="lb-gap">…</div>${rowHTML(act)}` : '';
    el.innerHTML = `<div class="lb-head"><b>🏆 Rangliste</b><button class="lb-x" data-lb-toggle title="Rangliste ausblenden">›</button></div>
      <div class="lb-cfg"><select data-lb="by">${defs.map(d => `<option value="${d[0]}" ${d[0] === def[0] ? 'selected' : ''}>${esc(d[1])}</option>`).join('')}</select>
        <span class="seg"><button data-lb-scope="shown" class="${cfg.scope === 'shown' ? 'on' : ''}" title="nur die Einträge, die gerade angezeigt werden (Filter/Suche)">Auswahl</button><button data-lb-scope="all" class="${cfg.scope === 'all' ? 'on' : ''}">Alle</button></span>
        <select data-lb="n" title="Länge">${[25, 50, 100, 250].map(n => `<option ${n === cfg.n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="lb-meta muted">${rows.length} mit Wert${cfg.scope === 'shown' ? ' in der Auswahl' : ''}</div>
      <div class="lb-list">${top.length ? top.map(rowHTML).join('') : '<p class="muted lb-empty">Noch niemand mit diesem Wert.</p>'}${pin}${rows.length > cfg.n ? `<button class="lb-more" data-lb-more>mehr zeigen (${rows.length - cfg.n} weitere)</button>` : ''}</div>`;
    const on = $('.lb-row.on', el); if (on && on.offsetTop) { const L = $('.lb-list', el); if (on.offsetTop < L.scrollTop || on.offsetTop > L.scrollTop + L.clientHeight - 40) L.scrollTop = on.offsetTop - L.clientHeight / 2; }
  }
  function lbSet(k, x) { ui.lb = Object.assign(lbCfg(), { [k]: x }); saveUI(); lbPrev = new Map(); lbDelta.clear(); lbRender(); }
  function initLeaderboard() {
    const el = $('#lb'); if (!el) return;
    el.addEventListener('click', (ev) => {
      const t = ev.target;
      if (t.closest('[data-lb-toggle]')) return lbSet('open', !lbCfg().open);
      const sc = t.closest('[data-lb-scope]'); if (sc) return lbSet('scope', sc.dataset.lbScope);
      if (t.closest('[data-lb-more]')) return lbSet('n', lbCfg().n + 100);
      const o = t.closest('[data-lb-open]'); if (o) { lbActive = o.dataset.lbOpen; showDetail(o.dataset.lbOpen); lbRender(); }
    });
    el.addEventListener('change', (ev) => { const k = ev.target.dataset.lb; if (k) lbSet(k, k === 'n' ? Number(ev.target.value) : ev.target.value); });
    LB_DESK.addEventListener('change', lbRender);
    // Höhe der Kopfzeile für die klebende Leiste
    const tb = $('.topbar');
    if (tb && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', tb.offsetHeight + 'px')).observe(tb);
  }
  // ===================== Filter: merken, Leiste, Ansichten, Suche, Auswahl, zuletzt angesehen =====================
  let views = [];   // gespeicherte Ansichten (synchronisiert): { id, name, st, at }
  const SIMPLE_F = () => [...Object.keys(FILTERS), 'f-active', 'f-rating', 'f-cat', 'f-ranker', 'f-missing', 'f-status'];
  function getFilterState() {
    const sel = {}; for (const id of SIMPLE_F()) { const x = $('#' + id).value; if (x) sel[id] = x; }
    const xf = {}; for (const [k, x] of Object.entries(xfVals)) if (x) xf[k] = x;
    return { q: $('#q').value.trim(), sel, fav: $('#f-fav').checked, xf, todo: (ui.todo || []).slice(), sort: ui.sort };
  }
  function setFilterState(st, withSort = true) {
    if (!st) return;
    $('#q').value = st.q || '';
    let needRefresh = false;
    for (const id of SIMPLE_F()) {
      const el = $('#' + id), val = (st.sel || {})[id] || '';
      if (/^__(ge|le|rg):/.test(val) && ![...el.options].some(o => o.value === val)) { const o = document.createElement('option'); o.value = val; el.appendChild(o); needRefresh = true; }
      el.value = val;
    }
    if (needRefresh) refreshFilters();
    $('#f-fav').checked = !!st.fav;
    for (const k of Object.keys(xfVals)) delete xfVals[k];
    for (const [k, x] of Object.entries(st.xf || {})) { if (!ui.extraFilters.includes(k)) ui.extraFilters.push(k); xfVals[k] = x; }
    ui.todo = Array.isArray(st.todo) ? st.todo.slice() : [];
    if (withSort && st.sort) ui.sort = st.sort;
    statFilter = null;
    renderExtraFilters(); if (typeof todoButtonLabel === 'function') todoButtonLabel(); saveUI();
  }
  const sameState = (a, b) => { const n = (x) => JSON.stringify({ q: x.q || '', sel: x.sel || {}, fav: !!x.fav, xf: x.xf || {}, todo: (x.todo || []).slice().sort(), sort: x.sort || '' }); return n(a) === n(b); };
  let persistT = null;
  function persistFiltersSoon() { clearTimeout(persistT); persistT = setTimeout(() => { ui.flt = getFilterState(); saveUI(); }, 400); }

  // Leiste über der Liste: gespeicherte Ansichten + aktive Filter einzeln entfernbar
  function filterChips() {
    const out = [], st = getFilterState();
    const optText = (el) => { const o = el.options[el.selectedIndex]; return o ? o.textContent.replace(/\s*\(\d+\)\s*$/, '').replace(/\s*–\s*\d+$/, '').trim() : el.value; };
    if (st.q) out.push(['q', `Suche „${st.q}“`]);
    for (const id of Object.keys(st.sel)) {
      const el = $('#' + id), head = (el.options[0] ? el.options[0].textContent : '').split(':')[0].trim(), t = optText(el);
      out.push(['sel:' + id, t.includes(':') || !head ? t : `${head}: ${t}`]);
    }
    if (st.fav) out.push(['fav', 'nur Favoriten']);
    for (const f of Object.keys(st.xf)) { const el = $(`[data-xf="${CSS.escape(f)}"]`); const t = el ? optText(el) : st.xf[f]; out.push(['xf:' + f, t.includes(':') ? t : `${lab(f)}: ${t}`]); }
    for (const k of st.todo) { const t = TODOS.find(x => x.k === k); if (t) out.push(['todo:' + k, '📝 ' + t.label]); }
    if (statFilter) out.push(['stat', '📊 ' + statFilter.label]);
    return out;
  }
  function renderFilterBar() {
    const bar = $('#fbar'); if (!bar) return;
    const chips = filterChips(), st = getFilterState();
    const vw = views.map(x => `<span class="fb-view${sameState(x.st, st) ? ' on' : ''}"><button data-view-apply="${esc(x.id)}" title="Ansicht „${esc(x.name)}“ anwenden">${esc(x.name)}</button><button class="fb-x" data-view-del="${esc(x.id)}" title="Ansicht löschen" aria-label="Ansicht löschen">×</button></span>`).join('');
    const canSave = chips.length || st.sort !== 'name';
    bar.hidden = !views.length && !chips.length;
    bar.innerHTML = `${views.length || canSave ? `<div class="fb-views"><span class="fb-h">Ansichten</span>${vw}${canSave ? '<button class="fb-save" data-view-save title="Aktuelle Filter und Sortierung als Ansicht speichern">＋ speichern</button>' : ''}</div>` : ''}
      ${chips.length ? `<div class="fb-chips">${chips.map(([k, t]) => `<span class="fb-chip"><span>${esc(t)}</span><button class="fb-x" data-chip="${esc(k)}" title="Filter entfernen" aria-label="Filter entfernen">×</button></span>`).join('')}${chips.length > 1 ? '<button class="fb-clear" data-chip="__all">alle entfernen</button>' : ''}</div>` : ''}`;
  }
  function removeChip(k) {
    if (k === '__all') { $('#btn-reset').click(); return; }
    if (k === 'q') $('#q').value = '';
    else if (k === 'fav') $('#f-fav').checked = false;
    else if (k === 'stat') statFilter = null;
    else if (k.startsWith('sel:')) $('#' + k.slice(4)).value = '';
    else if (k.startsWith('xf:')) { delete xfVals[k.slice(3)]; renderExtraFilters(); }
    else if (k.startsWith('todo:')) { ui.todo = (ui.todo || []).filter(x => x !== k.slice(5)); saveUI(); if (typeof todoButtonLabel === 'function') todoButtonLabel(); }
    render();
  }
  async function saveViews() {
    try { await idbSet('views', views); if (SYNC) SYNC.changed(); } catch (err) { toast('Ansichten konnten nicht gespeichert werden: ' + (err && err.message || err), 'err'); }
  }
  function saveViewDialog() {
    const st = getFilterState(), cur = views.find(x => sameState(x.st, st));
    openModal(`<div class="modal-head"><h2>Ansicht speichern</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <form class="qa" id="vw-form" autocomplete="off">
        <p class="qa-help">Speichert die aktuellen Filter, Zusatzfilter, „Zu erledigen“ und die Sortierung. Gleicher Name = vorhandene Ansicht überschreiben. Wird zwischen deinen Geräten abgeglichen.</p>
        <div class="qa-row" style="grid-template-columns:1fr auto"><label class="qa-f"><span>Name</span><input name="n" required maxlength="40" value="${esc(cur ? cur.name : '')}" list="vw-names"></label><button class="btn primary" type="submit">Speichern</button></div>
        <datalist id="vw-names">${views.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
        <div class="vw-sum">${filterChips().map(([, t]) => `<span class="fb-chip"><span>${esc(t)}</span></span>`).join('')}<span class="fb-chip"><span>Sortierung: ${esc(($('#sort').selectedOptions[0] || {}).textContent || ui.sort)}</span></span></div>
      </form>`);
    const form = $('#vw-form', modal), inp = form.elements.n;
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = inp.value.trim(); if (!name) return;
      const old = views.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (old) Object.assign(old, { name, st, at: Date.now() }); else views.push({ id: uid(), name, st, at: Date.now() });
      saveViews(); closeModal(true); render(); toast(`Ansicht „${name}“ gespeichert.`, 'ok');
    });
  }

  // „zwischen …“ für geordnete Zusatzfilter
  function pickRange(f, main) {
    // main: { ord, cur, set } für Hauptfilter (z. B. Figur); sonst Zusatzfilter
    const ord = main ? main.ord : (xfOrder[f] || []); if (ord.length < 2) return;
    const curV = main ? main.cur : (xfVals[f] || '');
    const cur = curV.startsWith('__rg:') ? curV.slice(5).split('|') : [ord[0], ord[ord.length - 1]];
    const opts = (sel) => ord.map(k => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(deVal(f, k).replace(/(\d)\.(\d)/g, '$1,$2'))}</option>`).join('');
    openModal(`<div class="modal-head"><h2>${esc(lab(f))}: Bereich</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <form class="qa" id="rg-form"><div class="qa-row"><label class="qa-f"><span>von</span><select name="lo">${opts(cur[0])}</select></label><label class="qa-f"><span>bis (einschließlich)</span><select name="hi">${opts(cur[1])}</select></label><button class="btn primary" type="submit">Übernehmen</button></div></form>`);
    $('#rg-form', modal).addEventListener('submit', (ev) => {
      ev.preventDefault();
      let lo = ev.target.elements.lo.value, hi = ev.target.elements.hi.value;
      if (ord.indexOf(lo) > ord.indexOf(hi)) [lo, hi] = [hi, lo];
      if (main) { closeModal(true); main.set(`__rg:${lo}|${hi}`); return; }
      xfVals[f] = `__rg:${lo}|${hi}`; closeModal(true); renderExtraFilters(); render();
    });
  }

  // Suche mit Feldangaben: nat:schweiz  cup>=d  note>=7  -tag:blond  (Rest: freie Wörter, „-wort“ = ohne)
  const SEARCH_KEYS = IS_CHARS
    ? { name: 'Name', uni: 'Universe', universum: 'Universe', medium: 'Medium', stil: 'Style', spezies: 'Species', rolle: 'Role', herkunft: 'Origin', haar: 'Hair color', augen: 'Eye color', figur: 'Body type',
        tag: 'Tags', tags: 'Tags', notiz: 'Notes', sprecherin: 'Voice Actor', bekannt: 'Known', basis: 'Known', note: 'Score', design: 'Design Score', persönlichkeit: 'Sympathy Score', per: 'Sympathy Score', sym: 'Sympathy Score', jahr: 'First Appearance' }
    : { name: 'Name', nat: 'Nationality', land: 'Nationality', haar: 'Hair color', augen: 'Eye color', figur: 'Body type', cup: 'Bra/Cup', größe: 'Height', groesse: 'Height', gr: 'Height', gewicht: 'Weight',
        alter: 'Alter', jahr: 'Geburtsjahr', inaktiv: '__inactive', note: 'Score', gesicht: 'Face Score', body: 'Body Score', hot: 'Hot Score', cute: 'Cute Score', sym: 'Sympathy Score', bp: 'Global Rating', rang: 'Rank',
        tag: 'Tags', tags: 'Tags', beruf: 'Professions', bereich: 'Profession Category', notiz: 'Notes', ethnie: 'Ethnicity', ort: 'Birthplace', tattoo: 'Tattoos', piercing: 'Piercings', bekannt: 'Known', basis: 'Known' };
  const CUP_RANK = ['AAA', 'AA', 'A', 'B', 'C', 'D', 'DD', 'DDD', 'E', 'F', 'FF', 'G', 'GG', 'H', 'HH', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  const cupRank = (x) => { const m = String(x || '').toUpperCase().match(/[A-Z]+/); if (!m) return null; const i = CUP_RANK.indexOf(m[0]); return i < 0 ? (m[0].startsWith('Z') ? 40 : null) : i; };
  function parseSearch(q) {
    const terms = [], conds = [];
    for (const raw of q ? q.split(/\s+/) : []) {
      const neg = raw.length > 1 && raw[0] === '-', t = neg ? raw.slice(1) : raw;
      const m = t.match(/^([a-zäöüß]+)(:>=|:<=|:>|:<|:=|>=|<=|>|<|=|:)(.+)$/i);
      if (m && SEARCH_KEYS[m[1].toLowerCase()]) { conds.push({ f: SEARCH_KEYS[m[1].toLowerCase()], op: m[2].replace(':', '') || ':', val: m[3], neg }); continue; }
      terms.push({ t, neg });
    }
    return { terms, conds };
  }
  function searchCond(e, c) {
    const vals = c.f === 'Score' ? [v(e, 'Score')].filter(Boolean) : fieldValues(e, c.f);
    if (!vals.length) return false;
    if (c.op === ':' || c.op === '=') {
      const w = c.val.toLowerCase().replace(/_/g, ' ');
      return vals.some(x => { const a = String(x).toLowerCase(), b = String(c.f === 'Nationality' ? deNat(x) : deVal(c.f, x)).toLowerCase(); return c.op === '=' ? a === w || b === w : a.includes(w) || b.includes(w); });
    }
    const cmp = (a, b) => c.op === '>=' ? a >= b : c.op === '<=' ? a <= b : c.op === '>' ? a > b : a < b;
    if (c.f === 'Bra/Cup') { const b = cupRank(c.val); return b != null && vals.some(x => { const a = cupRank(x); return a != null && cmp(a, b); }); }
    const b = num(c.val.replace(',', '.')); if (b == null) return false;
    return vals.some(x => { const a = num(String(x).replace(',', '.')); return a != null && cmp(a, b); });
  }

  // Mehrfachauswahl: Strg/⌘-Klick (Umschalt = Bereich) oder „☑ Auswählen“ (dann reicht Antippen)
  const selIds = new Set(); let selMode = false, selLast = null;
  function selClick(id, range) {
    if (range && selLast && shown.length) {
      const a = shown.findIndex(x => x._id === selLast), b = shown.findIndex(x => x._id === id);
      if (a >= 0 && b >= 0) for (let i = Math.min(a, b); i <= Math.max(a, b); i++) selIds.add(shown[i]._id);
    } else if (selIds.has(id)) selIds.delete(id); else selIds.add(id);
    selLast = id; markSel(); renderSelBar();
  }
  function markSel() { $$('#main [data-id].card, #main tr[data-id]').forEach(el => el.classList.toggle('sel', selIds.has(el.dataset.id))); }
  function setSelMode(on) { selMode = on; document.body.classList.toggle('sel-mode', on); if (!on) selIds.clear(); markSel(); renderSelBar(); }
  function renderSelBar() {
    const bar = $('#selbar'); if (!bar) return;
    for (const id of [...selIds]) if (!byId(id)) selIds.delete(id);
    const n = selIds.size, show = selMode || n > 0;
    bar.hidden = !show; document.body.classList.toggle('has-selbar', show);
    const b = $('#btn-select'); if (b) b.classList.toggle('on', selMode);
    if (!show) return;
    bar.innerHTML = `<span class="sb-n"><b>${n}</b> ausgewählt</span>
      <button class="btn small ghost" data-sb="all" title="Alle angezeigten Einträge auswählen">Alle angezeigten</button>
      <span class="sb-sp"></span>
      <button class="btn small" data-sb="tag" ${n ? '' : 'disabled'}>🏷 Tag hinzufügen</button>
      <button class="btn small" data-sb="field" ${n ? '' : 'disabled'}>✎ Feld setzen…</button>
      <button class="btn small" data-sb="cover" ${n ? '' : 'disabled'} title="Kachelbild bei allen ausgewählten als geprüft markieren">✓ Kachelbild geprüft</button>
      <button class="btn small" data-sb="ranker" ${n ? '' : 'disabled'}>🏆 An Ranker</button>
      <button class="btn small danger" data-sb="del" ${n ? '' : 'disabled'}>🗑 Löschen</button>
      <button class="btn small ghost" data-sb="off" title="Auswahl beenden (Esc)">✕</button>`;
  }
  const selList = () => [...selIds].map(byId).filter(Boolean);
  function bulkDone(msg) { saveQuiet(); refreshFilters(); render(); toast(msg, 'ok'); }
  function bulkField() {
    const list = selList(), skip = new Set(['Name', 'Own Images', 'Cover', 'Cover Online', 'Cover Crop', 'Image Folder']);
    const fields = ALL_FIELDS.filter(f => !skip.has(f) && TYPES[f] !== 'area' || f === 'Tags');
    openModal(`<div class="modal-head"><h2>Feld setzen · ${list.length} Einträge</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <form class="qa" id="bf-form" autocomplete="off">
        <div class="qa-row" style="grid-template-columns:1fr 1.3fr"><label class="qa-f"><span>Feld</span><select name="f">${fields.map(f => `<option value="${esc(f)}">${esc(lab(f))}</option>`).join('')}${Object.keys(EST_DEFS).length ? `<optgroup label="Schätzungen (≈)">${Object.keys(EST_DEFS).map(k => `<option value="__est:${esc(k)}">≈ ${esc(EST_DEFS[k].label)} schätzen</option>`).join('')}</optgroup>` : ''}</select></label>
          <label class="qa-f"><span>Wert (leer = Feld leeren)</span><input name="v" list="bf-vals"></label></div>
        <datalist id="bf-vals"></datalist>
        <label class="chk"><input type="checkbox" name="empty" checked> nur wo noch leer</label>
        <div><button class="btn primary" type="submit">Übernehmen</button></div>
      </form>`);
    const form = $('#bf-form', modal);
    const fillVals = () => { const f = form.elements.f.value; const vals = f.startsWith('__est:') ? EST_DEFS[f.slice(6)].opts() : [...new Set(entries.map(e => v(e, f)).filter(Boolean))].slice(0, 200); $('#bf-vals', modal).innerHTML = vals.map(x => `<option value="${esc(x)}">`).join(''); };
    form.elements.f.addEventListener('change', fillVals); fillVals();
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const f = form.elements.f.value, val = form.elements.v.value.trim(), onlyEmpty = form.elements.empty.checked;
      let n = 0;
      if (f.startsWith('__est:')) {
        const k = f.slice(6), opts = EST_DEFS[k].opts();
        if (val && !opts.includes(val)) { toast(`„${val}“ ist keine der Gruppen: ${opts.join(', ')}`, 'err'); return; }
        for (const e of list) { if (EST_DEFS[k].real(e)) continue; if (onlyEmpty && estOf(e, k)) continue; if (estOf(e, k) === val) continue; setEst(e, k, val); n++; }
        closeModal(true); bulkDone(`≈ ${EST_DEFS[k].label} bei ${n} Eintr${n === 1 ? 'ag' : 'ägen'} geschätzt (Einträge mit echtem Wert ausgelassen).`); return;
      }
      for (const e of list) { if (onlyEmpty && v(e, f)) continue; if (v(e, f) === val) continue; e[f] = val; e._updated = Date.now(); derive(e); n++; }
      closeModal(true); bulkDone(`${lab(f)} bei ${n} Eintr${n === 1 ? 'ag' : 'ägen'} gesetzt.`);
    });
  }
  function bulkAction(k) {
    const list = selList();
    if (k === 'all') { shown.forEach(e => selIds.add(e._id)); markSel(); renderSelBar(); return; }
    if (k === 'off') { setSelMode(false); return; }
    if (!list.length) return;
    if (k === 'tag') {
      const t = (prompt(`Tag für ${list.length} Einträge hinzufügen:`) || '').trim(); if (!t) return;
      let n = 0; for (const e of list) { const tags = splitList(e.Tags); if (!tags.some(x => x.toLowerCase() === t.toLowerCase())) { e.Tags = [...tags, t].join(', '); e._updated = Date.now(); n++; } }
      bulkDone(`Tag „${t}“ bei ${n} Eintr${n === 1 ? 'ag' : 'ägen'} hinzugefügt.`);
    } else if (k === 'field') bulkField();
    else if (k === 'cover') {
      let n = 0; for (const e of list) { const im = images(e)[0]; if (!im || coverChecked(e) || coverMissingHere(e)) continue; e.Cover = im; e['Cover Checked'] = 'true'; e._coverSize = ''; coverDoubt.delete(e._id); e._updated = Date.now(); n++; }
      bulkDone(`Kachelbild bei ${n} Eintr${n === 1 ? 'ag' : 'ägen'} als geprüft markiert.`);
    } else if (k === 'ranker') openRankerSend(list);
    else if (k === 'del') {
      if (!confirm(`${list.length} Einträge wirklich löschen?\n\n${list.slice(0, 8).map(e => '• ' + v(e, 'Name')).join('\n')}${list.length > 8 ? '\n…' : ''}`)) return;
      const ids = new Set(list.map(e => e._id));
      for (const e of list) deleteLocalImages(splitList(e['Own Images']));
      entries = entries.filter(e => !ids.has(e._id)); selIds.clear();
      bulkDone(`${ids.size} Einträge gelöscht.`);
    }
  }

  // Zuletzt angesehen
  function showRecent() {
    const list = (ui.recent || []).map(byId).filter(Boolean);
    openModal(`<div class="modal-head"><h2>🕘 Zuletzt angesehen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="rc-list">${list.length ? list.map(e => `<button class="rc-item" data-rc="${esc(e._id)}">${coverTag(e)}<span><b>${esc(v(e, 'Name'))}</b><small class="muted">${esc(IS_CHARS ? v(e, 'Universe') : natDisplay(e))}</small></span>${hasScore(e) ? `<em>${esc(v(e, 'Score').replace('.', ','))}</em>` : ''}</button>`).join('') : '<p class="muted">Noch nichts angesehen.</p>'}</div>`);
    $('.rc-list', modal).addEventListener('click', (ev) => { ev.stopPropagation(); const b = ev.target.closest('[data-rc]'); if (b) showDetail(b.dataset.rc); });
  }

  function render() {
    outOfFilter.clear(); calibBadgeSoon(); lbSoon();
    persistFiltersSoon(); renderFilterBar(); renderSelBar();
    renderUpdateBanner();
    if (rankerTags.size) { rankerStale = new Map(); for (const e of entries) { const d = computeStale(e); if (d.length) rankerStale.set(e._id, d); } }
    const list = filtered();
    $('#count').textContent = list.length === entries.length ? `${entries.length} Einträge` : `${list.length} von ${entries.length}`;
    $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
    $('#sort').value = ui.sort;
    const main = $('#main');

    if (!entries.length) {
      main.innerHTML = `<div class="empty"><h2>Noch keine Einträge</h2>
        <p>Füge Profile über das Babepedia-Skript hinzu, importiere eine CSV-Datei deines alten Skripts<br>oder lege selbst einen Eintrag an.</p>
        <button class="btn primary" data-action="new">＋ Neuer Eintrag</button>
        <button class="btn" data-action="import-file">Datei importieren</button>
        <button class="btn ghost" data-action="help">Anleitung</button></div>`;
      return;
    }
    renderStatChip();
    if (!list.length) { main.innerHTML = `<div class="empty"><h2>Keine Treffer</h2><p>Passe Suche oder Filter an.</p></div>`; return; }
    if (ui.view === 'stats') { main.innerHTML = statsHTML(list); drawWorldMap(list); return; }

    shown = list; shownCount = 0;
    if (ui.view === 'table') {
      main.innerHTML = `<div class="table-wrap"><table><thead><tr>
        <th></th><th>Name</th><th>Nationality</th><th>Profession Category</th><th>Alter</th><th>Height</th><th>Hair color</th><th>Measurements</th><th>BP Ø</th><th>Rank</th><th>Meine BP</th><th>Tool-Note</th><th>Δ</th><th>🏆</th><th>★</th>
        </tr></thead><tbody></tbody></table></div><div class="more" id="more"></div>`;
    } else {
      main.innerHTML = `<div class="grid"></div><div class="more" id="more"></div>`;
    }
    renderMore();
    moreObserver.observe($('#more'));
  }

  function rowHTML(e) {
    return `<tr data-id="${esc(e._id)}"${selIds.has(e._id) ? ' class="sel"' : ''}>
          <td class="thumb">${coverTag(e)}</td>
          <td><strong>${esc(v(e, 'Name'))}</strong></td>
          <td>${esc(natDisplay(e))}</td>
          <td>${esc(v(e, 'Profession Category'))}</td>
          <td class="num"${longInactive(e) ? ` title="${esc(inactiveTip(longInactive(e)))}"` : ''}>${age(e) ?? ''}${longInactive(e) ? ' ⏸' : ''}</td>
          <td class="num">${esc(v(e, 'Height'))}</td>
          <td>${esc(v(e, 'Hair color'))}</td>
          <td>${esc(v(e, 'Measurements'))}</td>
          <td class="num">${esc(v(e, 'Global Rating'))}</td>
          <td class="num">${esc(v(e, 'Rank'))}</td>
          <td class="num">${esc(v(e, 'User Rating'))}</td>
          <td class="num">${esc(v(e, 'Score').replace('.', ','))}</td>
          <td class="num">${diffCell(e)}</td>
          <td>${e._ranker ? '🏆' : ''}</td>
          <td>${isTrue(e.Favorite) ? '<span style="color:var(--accent)">♥</span>' : ''}</td>
        </tr>`;
  }
  // Karten-Stil wie eine Sammelkarte: große Tool-Note + Flagge links, Kategorien rechts
  const futV = (x) => x == null ? '–' : (x % 1 ? Math.floor(x) + '½' : String(x));
  function futHTML(e, hl) {   // hl = { f, dir: 'up'|'down' } hebt einen Wert hervor (Abgleich-Vorschläge)
    const s = scoreOf(e);   // auch ohne Bewertung anzeigen (Flagge, Hauptbereich, Babepedia-Note); Hauptwert dann „–“
    const st = SCORE_CATS.map(c => {
      const x = num(v(e, c.f)), unset = x == null;
      const sg = !hl && sugFor(e._id, c.f, 0.75);
      if (c.f === 'Sympathy Score' && knownOf(e) === 'nein') return `<span class="fut-s unk${unset ? ' unset' : ''}" title="Sympathie – nur Eindruck, ${unset ? 'noch nicht eingeschätzt (zählt als 2,5)' : 'Eindruck: ' + (SYM_UNK_LABELS[x] || x)}"><b>${unset ? '?' : '~' + futV(x)}</b><i>${esc(c.short)}</i></span>`;
      return `<span class="fut-s${unset ? ' unset' : ''}${hl && hl.f === c.f ? ' chg ' + hl.dir : ''}${sg ? ' sug ' + (sg.to > sg.from ? 'up' : 'down') : ''}" title="${esc(c.label)}${unset && c.f === 'Sympathy Score' ? ' – nicht gesetzt, zählt als 2,5' : ''}${sg ? ` · Abgleich: eher ${fmtV(sg.to)} (${sg.level})` : ''}"><b>${futV(x)}${sg ? `<sup>${sg.to > sg.from ? '▲' : '▼'}</sup>` : ''}</b><i>${esc(c.short)}</i></span>`;
    }).join('');
    const r = ratingDiff(e), site = num(e['User Rating']);
    const bp = !s && !IS_CHARS && site != null && !isTrue(e['Profile Deleted']) ? `<span class="fut-s" title="meine Babepedia-Note (Tool-Note fehlt noch)"><b>${site}</b><i>BP</i></span>` : IS_CHARS ? (e._ranker ? `<span class="fut-s" title="Image Ranker: ${esc(e._ranker.tab)} · Platz ${e._ranker.rank}/${e._ranker.total}"><b style="color:${rkColor(e._ranker.tier)}">${esc(e._ranker.tier)}</b><i>RNK</i></span>` : `<span class="fut-s unset" title="nicht im Ranker"><b>–</b><i>RNK</i></span>`)
      : r.state === 'same' ? `<span class="fut-s ok" title="gleich meiner Babepedia-Note"><b>✓</b><i>BP</i></span>`
      : r.state === 'diff' ? `<span class="fut-s ${r.site > r.mine ? 'up' : 'down'}" title="meine Babepedia-Note ${r.site} – ${r.site > r.mine ? 'höher' : 'niedriger'} als die Tool-Note (gerundet ${r.mine})"><b>${r.site > r.mine ? '▲' : '▼'}${r.site}</b><i>BP</i></span>`
      : `<span class="fut-s unset" title="${r.state === 'gone' ? 'Babepedia-Profil gelöscht' : 'auf Babepedia noch nicht bewertet'}"><b>–</b><i>BP</i></span>`;
    const nat = IS_CHARS ? '' : fieldValues(e, 'Nationality')[0];
    return `<div class="fut${hl ? ' fut-' + hl.dir : ''}${s ? '' : ' fut-none'}" title="${s ? `Tool-Note ${esc(v(e, 'Score'))}` : 'noch nicht bewertet'}">
      <div class="fut-main"><b>${s ? s.ten.toFixed(1).replace('.', ',') : '–'}</b><span>${nat ? (flagFor(nat) || '') : ''}${(() => { const pc = ui.cardBadges.includes('primary') && primaryCat(e); return pc ? `<i class="fut-pos${pc.manual ? '' : ' auto'}" title="Hauptbereich: ${esc(pc.cat)}${pc.manual ? '' : ' (automatisch)'}">${primaryIcon(pc.cat)}</i>` : ''; })()}</span></div>
      <div class="fut-grid">${st}${bp}</div></div>`;
  }
  function cardHTML(e) {
    const fut = ui.cardBadges.includes('fut') ? futHTML(e) : '';
    const ribbon = coverRibbonHTML(e);
    return `
      <article class="card${selIds.has(e._id) ? ' sel' : ''}" data-id="${esc(e._id)}">
        <button class="fav-btn ${isTrue(e.Favorite) ? 'on' : ''}" data-fav="${esc(e._id)}" title="Favorit">${isTrue(e.Favorite) ? '♥' : '♡'}</button>
        <div class="img${fut ? ' has-fut' : ''}">${coverTag(e)}${ribbon}${fut}
          <div class="badges">
            ${ui.cardBadges.includes('global') && v(e, 'Global Rating') ? `<span class="badge rating" title="Babepedia Ø (alle Nutzer)">Ø ${esc(v(e, 'Global Rating'))}</span>` : ''}
            ${ui.cardBadges.includes('rank') && v(e, 'Rank') ? `<span class="badge">#${esc(v(e, 'Rank'))}</span>` : ''}
            ${ui.cardBadges.includes('rating') && !fut ? ratingBadge(e) : ''}
            ${ui.cardBadges.includes('ranker') && e._ranker ? rankerBadge(e) : ''}${!fut && ui.cardBadges.includes('primary') && primaryCat(e) ? (pc => `<span class="badge primary${pc.manual ? '' : ' auto'}" title="Hauptbereich: ${esc(pc.cat)}${pc.manual ? '' : ' (automatisch)'}">${primaryIcon(pc.cat)} ${esc(primaryLabel(pc.cat))}</span>`)(primaryCat(e)) : ''}${profileStatus(e).startsWith('gone') ? `<span class="badge gone" title="${esc(STATUS_LABEL[profileStatus(e)])}">${profileStatus(e) === 'gone' ? '⚠︎ gelöscht' : '🏛️ gelöscht'}</span>` : ''}${rankerStale.has(e._id) ? `<span class="badge rk-stale" title="${esc(staleTitle(rankerStale.get(e._id)))}">⟳ Ranker</span>` : ''}
          </div>
        </div>
        <div class="body">
          <div class="name">${esc(v(e, 'Name'))}</div>
          <div class="meta">${esc(metaLine(e)) || '&nbsp;'}</div>
        </div>
      </article>`;
  }
  // Nur so viele Karten erzeugen, wie sichtbar sind; weitere beim Scrollen nachladen
  let shown = [], shownCount = 0;
  // ---------- Statistik ----------
  // Zeigt, wie oft Eigenschaften vorkommen – immer für die aktuell gefilterte Liste.
  // Ein Klick auf einen Balken filtert die Liste danach (Chip in der Leiste, ✕ entfernt ihn).
  let statFilter = null;          // { label, test(e) } – nicht gespeichert
  let statRefs = [];              // Klickziele der aktuellen Statistik
  const STAT_CATS = IS_CHARS ? [
    ['Universe', 'Universum'], ['Origin', 'Ursprünglich (Titel)'], ['Medium', 'Medium'], ['Style', 'Stil'], ['Species', 'Spezies'], ['Role', 'Rolle'],
    ['Hair color', 'Haarfarbe'], ['Eye color', 'Augenfarbe'], ['Body type', 'Figur'], ['Voice Actor', 'Sprecherin'],
    ['Favorite', 'Favorit'], ['Tags', 'Tags']] : [
    ['Nationality', 'Nationalität'], ['__primary', 'Hauptbereich'], ['Profession Category', 'Bereich'], ['Professions', 'Professions'], ['Hair color', 'Haarfarbe'], ['Eye color', 'Augenfarbe'],
    ['Body type', 'Figur'], ['Ethnicity', 'Ethnicity'], ['Bra/Cup', 'Cup'], ['Cup-Gruppe', 'Cup-Gruppe'], ['Boobs', 'Boobs'], ['Sexuality', 'Sexuality'], ['Tattoos', 'Tattoos'],
    ['Piercings', 'Piercings'], ['Active', 'Aktiv'], ['__status', 'Profil-Status'], ['Favorite', 'Favorit'], ['Tags', 'Tags'], ['Geburtsland', 'Geburtsland'], ['Birthplace', 'Geburtsort']];
  const COUNTRY_ALIAS = { 'usa': 'United States', 'us': 'United States', 'u.s.': 'United States', 'uk': 'United Kingdom', 'england': 'United Kingdom', 'russian federation': 'Russia' };
  function statValues(e, f) {
    if (f === '__status') return [STATUS_LABEL[profileStatus(e)]];
    if (f === '__primary') { const pc = primaryCat(e); return pc ? [pc.cat] : []; }
    if (f === 'Nationality') return natNames(e).map(deNat);
    if (f !== 'Geburtsland') return fieldValues(e, f);
    const bp = v(e, 'Birthplace'); if (!bp || bp.toLowerCase() === 'n/a') return [];
    const last = bp.split(',').pop().trim(); return last ? [COUNTRY_ALIAS[last.toLowerCase()] || last] : [];
  }
  const CUP_ORDER = 'AA A B C D DD DDD E F FF G GG H HH I J K L M N'.split(' ');
  function statSection(title, rows, total, empty, opts = {}) {
    if (!rows.length) return '';
    const max = Math.max(...rows.map(r => r.n), opts.emptyRow ? opts.emptyRow.n : 0);
    const limit = opts.limit || 15;
    const bar = (r) => {
      const i = statRefs.push(r) - 1;
      const pct = total ? (r.n / total * 100) : 0;
      return `<button class="st-row" data-sf="${i}" title="${esc(r.label)} – Klick filtert die Liste"><span class="st-lbl">${r.html || esc(r.label)}</span><span class="st-bar"><i style="width:${(r.n / max * 100).toFixed(1)}%"></i></span><span class="st-n">${r.n}</span><span class="st-p">${pct < 1 && pct > 0 ? '<1' : Math.round(pct)} %</span></button>`;
    };
    const head = rows.slice(0, limit), rest = rows.slice(limit);
    return `<section class="st-card${opts.wide ? ' wide' : ''}${opts.span ? ' span2' : ''}">
      <h3>${esc(title)} <span class="muted">${rows.length} Wert${rows.length === 1 ? '' : 'e'}${empty ? ` · ${empty} ohne Angabe` : ''}</span></h3>
      ${head.map(bar).join('')}
      ${rest.length ? `<details><summary>alle ${rows.length} zeigen</summary>${rest.map(bar).join('')}</details>` : ''}
      ${opts.emptyRow ? `<div class="st-empty">${bar(opts.emptyRow)}</div>` : ''}
    </section>`;
  }
  // Säulendiagramm für geordnete Werte (Alter, Größe, Cup, Noten …); Prozent bezogen auf Einträge mit Wert
  function histSection(title, rows, base, empty, opts = {}) {
    if (!rows.length) return '';
    const max = Math.max(...rows.map(r => r.n));
    const p = (n) => { const x = base ? n / base * 100 : 0; return x > 0 && x < 1 ? '<1' : Math.round(x); };
    const cols = rows.map(r => {
      const i = statRefs.push(r) - 1;
      return `<button class="st-col" data-sf="${i}" title="${esc(r.label)}: ${r.n} (${p(r.n)} %) – Klick filtert die Liste"><span class="st-cn">${r.n}</span><span class="st-cb"><i style="height:${Math.max(r.n / max * 100, 1.5).toFixed(1)}%"></i></span><span class="st-cl">${esc(r.short != null ? r.short : r.label)}</span></button>`;
    }).join('');
    return `<section class="st-card st-hist${opts.span ? ' span2' : ''}">
      <h3>${esc(title)} <span class="muted">${base} ${opts.unit || 'mit Wert'}${empty && !opts.unit ? ` · ${empty} ohne` : ''}${opts.note ? ' · ' + opts.note : ''}</span></h3>
      <div class="st-cols${rows.length > 18 ? ' dense' : ''}">${cols}</div>
    </section>`;
  }
  // Kategorien-Bewertungen als Tabelle: Zeile = Kategorie, Spalte = Wert
  function scoreMatrixHTML(list) {
    const steps = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
    const fmt = (x) => String(x).replace('.', ',');
    let rowsHTML = '', any = false;
    for (const c of SCORE_CATS) {
      const f = c.f, vals = list.map(e => num(v(e, f))).filter(x => x != null);
      if (!vals.length) continue;
      any = true;
      const cnt = new Map(); vals.forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1));
      const mx = Math.max(...cnt.values());
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const cells = steps.map(x => {
        const n = cnt.get(x) || 0;
        if (!n) return `<td class="st-mx0">·</td>`;
        const i = statRefs.push({ label: `${c.label} ${fmt(x)}`, flabel: `${c.label}: ${fmt(x)}`, test: e => num(v(e, f)) === x }) - 1;
        return `<td><button data-sf="${i}" style="--a:${(0.15 + 0.85 * n / mx).toFixed(2)}" title="${esc(c.label)} ${fmt(x)}: ${n} – Klick filtert">${n}</button></td>`;
      }).join('');
      rowsHTML += `<tr><th>${esc(c.label)}</th>${cells}<td class="st-mxavg">${avg.toFixed(2).replace('.', ',')}</td><td class="st-mxn">${vals.length}</td></tr>`;
    }
    if (!any) return '';
    return `<section class="st-card span2 st-mx">
      <h3>Kategorien <span class="muted">Anzahl je Wert · Ø · bewertet</span></h3>
      <div class="st-mx-wrap"><table><thead><tr><th></th>${steps.map(x => `<th>${fmt(x)}</th>`).join('')}<th>Ø</th><th>n</th></tr></thead><tbody>${rowsHTML}</tbody></table></div>
      <p class="muted st-mx-note">Sympathie leer zählt in der Tool-Note als 2,5 und steht hier nicht mit drin.</p>
    </section>`;
  }
  // ---------- Weltkarte (Statistik) ----------
  // Kartendaten: world.json im Repo (Natural Earth 1:50m, gemeinfrei; Equal-Earth-Projektion, vorab vereinfacht).
  const COUNTRY_ALIASES = {
    'usa': 'US', 'us': 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'america': 'US', 'uk': 'GB', 'great britain': 'GB', 'britain': 'GB',
    'england': 'GB', 'scotland': 'GB', 'wales': 'GB', 'northern ireland': 'GB', 'russian federation': 'RU', 'russia': 'RU', 'ussr': 'RU', 'soviet union': 'RU',
    'czech republic': 'CZ', 'czechoslovakia': 'CZ', 'korea, republic of': 'KR', 'republic of korea': 'KR', 'korea': 'KR', 'south korea': 'KR',
    "korea, democratic people's republic of": 'KP', 'north korea': 'KP', 'iran, islamic republic of': 'IR', 'moldova, republic of': 'MD',
    'macedonia, the former yugoslav republic of': 'MK', 'macedonia': 'MK', 'tanzania, united republic of': 'TZ', 'congo, the democratic republic of the': 'CD',
    'syrian arab republic': 'SY', 'syria': 'SY', 'bosnia and herzegowina': 'BA', 'bosnia': 'BA', 'viet nam': 'VN', "lao people's democratic republic": 'LA',
    'libyan arab jamahiriya': 'LY', 'brunei darussalam': 'BN', 'holland': 'NL', 'the netherlands': 'NL', 'ivory coast': 'CI', "cote d'ivoire": 'CI',
    'swaziland': 'SZ', 'burma': 'MM', 'yugoslavia': 'RS', 'serbia and montenegro': 'RS', 'east germany': 'DE', 'west germany': 'DE',
    'taiwan, province of china': 'TW', 'hong kong sar': 'HK', 'macau': 'MO', 'macao': 'MO', 'cape verde': 'CV', 'east timor': 'TL',
    'united states minor outlying islands': 'US', 'virgin islands (u.s.)': 'VI', 'virgin islands (british)': 'VG', 'turkiye': 'TR', 'türkiye': 'TR',
    'gibraltar': 'GB', 'reunion': 'FR', 'réunion': 'FR', 'guadeloupe': 'FR', 'martinique': 'FR', 'french guiana': 'FR', 'mayotte': 'FR',
    "lao, people's democratic republic": 'LA', 'laos': 'LA', 'congo, the republic of the': 'CG', 'republic of the congo': 'CG'
  };
  // US-Bundesstaaten und kanadische Provinzen, falls das Land fehlt
  const REGION_COUNTRY = Object.assign(
    Object.fromEntries('alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming'.split(' ').map(s => [s, 'US'])),
    { 'new hampshire': 'US', 'new jersey': 'US', 'new mexico': 'US', 'new york': 'US', 'north carolina': 'US', 'north dakota': 'US', 'rhode island': 'US', 'south carolina': 'US', 'south dakota': 'US', 'west virginia': 'US',
      'ontario': 'CA', 'quebec': 'CA', 'québec': 'CA', 'british columbia': 'CA', 'alberta': 'CA', 'manitoba': 'CA', 'saskatchewan': 'CA', 'nova scotia': 'CA', 'new brunswick': 'CA' });
  let countryIndex = null;
  function countryIso(name, world) {
    if (!countryIndex) {
      countryIndex = new Map();
      for (const c of world.c) for (const n of c.names) countryIndex.set(n, c.iso);
    }
    const n = String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!n) return '';
    const plain = n.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return COUNTRY_ALIASES[n] || countryIndex.get(n) || COUNTRY_ALIASES[plain] || countryIndex.get(plain) || REGION_COUNTRY[plain] || '';
  }
  // Geburtsland aus „Stadt, Region, Land“ (Babepedia schreibt z. B. „Seoul, Korea, Republic of“)
  function birthIso(e, world) {
    const parts = String(v(e, 'Birthplace')).split(',').map(s => s.trim()).filter(Boolean);
    if (!parts.length || /^n\/?a$/i.test(parts[0])) return '';
    for (let k = Math.min(3, parts.length); k >= 1; k--) {
      const iso = countryIso(parts.slice(-k).join(', '), world);
      if (iso) return iso;
    }
    return '';
  }
  // Gebiete ohne eigene Fläche auf der Karte dem Mutterland zuordnen
  const MAP_PARENT = { GF: 'FR', GP: 'FR', MQ: 'FR', RE: 'FR', YT: 'FR', GI: 'GB', SJ: 'NO', BV: 'NO', CX: 'AU', CC: 'AU', TK: 'NZ' };
  function natIsos(e) {
    return [...new Set(natNames(e).map(n => { let c = NATIONALITY_CODES[n.toLowerCase()] || ''; if (c.startsWith('GB-')) c = 'GB'; return MAP_PARENT[c] || c; }).filter(Boolean))];
  }

  let worldData = null;
  const loadWorld = () => worldData ? Promise.resolve(worldData) : fetch('world.json').then(r => { if (!r.ok) throw new Error('world.json ' + r.status); return r.json(); }).then(d => (worldData = d));
  const MAP_VIEWS = { world: null, eu: '436 17 178 103', na: '29 12 382 213', sa: '240 188 195 249', af: '444 107 208 267', as: '552 42 360 246' };
  if (!ui.mapMode) ui.mapMode = 'nat';
  if (!ui.mapView) ui.mapView = 'world';
  function mapSectionHTML() {
    const b = (k, v, l) => `<button class="${ui[k] === v ? 'on' : ''}" data-map-${k === 'mapMode' ? 'mode' : 'view'}="${v}">${l}</button>`;
    return `<section class="st-card wide st-map">
      <div class="st-map-head">
        <h3>Weltkarte</h3>
        <div class="seg small">${b('mapMode', 'nat', 'Nationalität')}${b('mapMode', 'birth', 'Geburtsland')}</div>
        <div class="seg small">${b('mapView', 'world', 'Welt')}${b('mapView', 'eu', 'Europa')}${b('mapView', 'na', 'N-Amerika')}${b('mapView', 'sa', 'S-Amerika')}${b('mapView', 'af', 'Afrika')}${b('mapView', 'as', 'Asien')}</div>
      </div>
      <div class="map-box" id="map-box"><p class="muted">Karte wird geladen…</p></div>
      <div class="map-info" id="map-info"><span class="muted">Land antippen für Details.</span></div>
    </section>`;
  }
  async function drawWorldMap(list) {
    const box = $('#map-box'); if (!box) return;
    let world;
    try { world = await loadWorld(); } catch (err) { box.innerHTML = `<p class="muted">Karte konnte nicht geladen werden (${esc(err.message || err)}).</p>`; return; }
    if (!document.body.contains(box)) return;
    const isosOf = ui.mapMode === 'birth' ? (e => { const i = birthIso(e, world); return i ? [MAP_PARENT[i] || i] : []; }) : natIsos;
    const counts = new Map(); let none = 0;
    for (const e of list) { const is = isosOf(e); if (!is.length) none++; is.forEach(i => counts.set(i, (counts.get(i) || 0) + 1)); }
    const max = Math.max(1, ...counts.values());
    const lmax = Math.log(max + 1);
    const pct = (n) => Math.round(18 + 82 * Math.log(n + 1) / lmax);
    const vb = MAP_VIEWS[ui.mapView] || `0 0 ${world.w} ${world.h}`;
    const dotR = (Number(vb.split(' ')[2]) / 400).toFixed(2);   // Punkte für kleine Länder passend zum Ausschnitt
    const shapes = world.c.map(c => {
      const n = counts.get(c.iso) || 0;
      const fill = n ? `color-mix(in srgb, var(--accent) ${pct(n)}%, var(--surface-3))` : '';
      const label = `${flagFor(c.n) || isoFlag(c.iso)} ${c.de}: ${n}`;
      return `<path d="${c.p}" data-iso="${c.iso}" class="${n ? 'has' : ''}" ${fill ? `style="fill:${fill}"` : ''}><title>${esc(label)}</title></path>` +
        (c.small && n ? `<circle cx="${c.c[0]}" cy="${c.c[1]}" r="${dotR}" data-iso="${c.iso}" class="has dot" style="fill:${fill}"><title>${esc(label)}</title></circle>` : '');
    }).join('');
    const known = new Set(world.c.map(c => c.iso));
    const offMap = [...counts.keys()].filter(i => !known.has(i)).reduce((a, i) => a + counts.get(i), 0);
    box.innerHTML = `<svg viewBox="${vb}" class="world" role="img" aria-label="Weltkarte">${shapes}</svg>
      <div class="map-legend"><span>1</span><i></i><span>${max}</span><span class="muted">${ui.mapMode === 'birth' ? 'nach Geburtsland' : 'nach Nationalität (Mehrfache zählen je Land)'} · ${counts.size} Länder${none ? ` · ${none} ohne Zuordnung` : ''}${offMap ? ` · ${offMap} ohne Fläche auf der Karte` : ''}</span></div>`;
    box.dataset.mode = ui.mapMode;
    mapCounts = { counts, world, isosOf };
  }
  let mapCounts = null;
  const isoFlag = (iso) => /^[A-Z]{2}$/.test(iso) ? [...iso].map(c => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)).join('') : '';
  function mapPick(iso) {
    if (!mapCounts) return;
    const c = mapCounts.world.c.find(x => x.iso === iso); if (!c) return;
    const n = mapCounts.counts.get(iso) || 0;
    $$('#map-box [data-iso].sel').forEach(x => x.classList.remove('sel'));
    $$(`#map-box [data-iso="${iso}"]`).forEach(x => x.classList.add('sel'));
    const i = statRefs.push({ label: `${ui.mapMode === 'birth' ? 'Geburtsland' : 'Nationalität'}: ${c.de}`, test: (e) => mapCounts.isosOf(e).includes(iso) }) - 1;
    $('#map-info').innerHTML = `<b>${isoFlag(iso)} ${esc(c.de)}</b> · ${n} Eintr${n === 1 ? 'ag' : 'äge'}` + (n ? ` <button class="btn small" data-sf="${i}">Liste zeigen</button>` : '');
  }

  // ---------- Eigenschaft ↔ Tool-Note (nach dem Vorbild der Tag-Statistik im Image Ranker) ----------
  const PT_PROPS = IS_CHARS
    ? ['Universe', 'Medium', 'Style', 'Origin', 'Species', 'Role', 'Hair color', 'Eye color', 'Body type', 'Erster Auftritt (Jahrzehnt)', 'Voice Actor', 'Known', 'Tags', 'Favorite']
    : ['__primary', 'Profession Category', 'Nationality', 'Geburtsland', 'Ethnicity', 'Hair color', 'Eye color', 'Body type', 'Boobs', 'Cup-Gruppe', 'Größenklasse', 'Gewichtsklasse',
       'Altersgruppe', 'Alter (zuletzt aktiv)', 'Geburtsjahrzehnt', 'Karrierestart', 'Sexuality', 'Tattoos', 'Piercings', 'Babepedia-Ø (grob)', 'Active', 'Known', 'Tags', 'Favorite'];
  const ptLabel = (f) => f === '__primary' ? 'Hauptbereich' : f === 'Profession Category' ? 'Berufskategorie' : lab(f);
  function propStatsHTML(list) {
    const f = PT_PROPS.includes(ui.ptProp) ? ui.ptProp : PT_PROPS[0];
    const minN = [1, 2, 3, 5, 10].includes(ui.ptMin) ? ui.ptMin : 3;
    const sort = ui.ptSort || { k: 'avg', d: -1 };
    const sc = (e) => num(v(e, 'Score'));
    const rated = list.filter(e => sc(e) != null);
    const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    const overall = mean(rated.map(sc));
    const catAll = Object.fromEntries(SCORE_CATS.map(c => [c.f, mean(rated.map(e => num(v(e, c.f))).filter(x => x != null))]));
    const fmt = (x, d = 1) => x == null ? '–' : x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
    const ord = GROUPED[f] && GROUPED[f].order;
    const groups = new Map();
    for (const e of list) {
      const vals = [...new Set(statValues(e, f).map(x => TYPES[f] === 'bool' || f === 'Favorite' ? (isTrue(x) || x === 'Ja' ? 'Ja' : 'Nein') : x))];
      for (const x of vals.length ? vals : ['__none__']) { if (!groups.has(x)) groups.set(x, []); groups.get(x).push(e); }
    }
    let rows = [...groups].map(([key, items]) => {
      const r = items.filter(e => sc(e) != null), xs = r.map(sc).sort((a, b) => a - b);
      const fsc = (e) => { const f = fineScoreOf(e); return f ? f.ten : sc(e); };
      const best = r.slice().sort((a, b) => sc(b) - sc(a) || fsc(b) - fsc(a) || v(a, 'Name').localeCompare(v(b, 'Name'), 'de'))[0];
      // Kategorie, in der dieser Wert am deutlichsten über dem Schnitt liegt
      let strong = null;
      for (const c of SCORE_CATS) {
        const m = mean(r.map(e => num(v(e, c.f))).filter(x => x != null)); if (m == null || catAll[c.f] == null) continue;
        const d = m - catAll[c.f]; if (!strong || Math.abs(d) > Math.abs(strong.d)) strong = { c, d };
      }
      const label = key === '__none__' ? '(ohne Angabe)' : f === 'Nationality' ? key : deVal(f === '__primary' ? 'Profession Category' : f, key);
      return { key, label, none: key === '__none__', n: items.length, rated: r.length, avg: mean(xs), med: xs.length ? (xs.length % 2 ? xs[xs.length >> 1] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2) : null,
        top: xs.length ? xs[xs.length - 1] : null, best, strong, fav: items.filter(e => isTrue(e.Favorite)).length,
        test: key === '__none__' ? (e => !statValues(e, f).length) : (e => statValues(e, f).map(x => f === 'Favorite' ? (isTrue(x) || x === 'Ja' ? 'Ja' : 'Nein') : x).includes(key)) };
    });
    const hidden = rows.filter(r => !r.none && r.rated < minN).length;
    rows = rows.filter(r => r.none || r.rated >= minN);
    const ordIdx = (r) => ord ? ord.indexOf(r.key) : -1;
    rows.sort((a, b) => {
      if (a.none !== b.none) return a.none ? 1 : -1;
      if (sort.k === 'label') return ord ? sort.d * (ordIdx(a) - ordIdx(b)) : sort.d * a.label.localeCompare(b.label, 'de');
      const x = a[sort.k], y = b[sort.k];
      return sort.d * ((x == null ? -1 : x) - (y == null ? -1 : y)) || b.rated - a.rated;
    });
    const th = (k, t, cls = '') => `<th class="${cls}"><button data-pt-sort="${k}">${t}${sort.k === k ? (sort.d < 0 ? ' ▼' : ' ▲') : ''}</button></th>`;
    const tr = rows.map(r => {
      const ref = statRefs.push({ label: r.label, flabel: `${ptLabel(f)}: ${r.label}`, test: r.test }) - 1;
      const d = r.avg != null && overall != null ? r.avg - overall : null;
      const img = r.best && images(r.best)[0];
      return `<tr class="${r.none ? 'none' : ''}">
        <td class="pt-v"><button class="pt-flt" data-sf="${ref}" title="Liste nach diesem Wert filtern">${f === 'Nationality' && !r.none ? `${natFlagDE.get(r.key) || ''} ` : ''}${esc(r.label)}</button></td>
        <td class="num">${r.n}</td>
        <td class="num">${r.rated}</td>
        <td class="num"><b>${fmt(r.avg)}</b>${d != null && r.rated ? ` <span class="pt-d ${d > 0.05 ? 'up' : d < -0.05 ? 'down' : ''}">${d > 0 ? '+' : ''}${fmt(d)}</span>` : ''}</td>
        <td class="num">${fmt(r.med)}</td>
        <td class="pt-s">${r.strong && Math.abs(r.strong.d) >= 0.15 ? `<span class="${r.strong.d > 0 ? 'up' : 'down'}" title="Kategorie mit der größten Abweichung vom Schnitt">${r.strong.c.short} ${r.strong.d > 0 ? '+' : ''}${fmt(r.strong.d)}</span>` : '<span class="muted">–</span>'}</td>
        <td class="pt-b">${r.best ? `<button data-pt-open="${esc(r.best._id)}" title="Detailansicht öffnen">${img ? `<img src="${esc(thumbUrl(img))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ''}<span>${esc(v(r.best, 'Name'))}</span><b>${fmt(sc(r.best))}</b></button>` : '<span class="muted">–</span>'}</td>
      </tr>`;
    }).join('');
    return `<section class="st-card wide pt">
      <div class="pt-head">
        <label>Eigenschaft <select id="pt-prop">${PT_PROPS.map(p => `<option value="${esc(p)}" ${p === f ? 'selected' : ''}>${esc(ptLabel(p))}</option>`).join('')}</select></label>
        <label>mind. <select id="pt-min">${[1, 2, 3, 5, 10].map(n => `<option value="${n}" ${n === minN ? 'selected' : ''}>${n}</option>`).join('')}</select> bewertet</label>
        <span class="muted">Ø Tool-Note aller bewerteten: <b>${fmt(overall)}</b> (${rated.length})${hidden ? ` · ${hidden} Wert${hidden === 1 ? '' : 'e'} mit weniger Bewertungen ausgeblendet` : ''}</span>
      </div>
      ${rows.length ? `<div class="pt-wrap"><table class="pt-t"><thead><tr>${th('label', 'Wert', 'l')}${th('n', 'Einträge')}${th('rated', 'bewertet')}${th('avg', 'Ø Note')}${th('med', 'Median')}<th class="l" title="Bewertungskategorie mit der größten Abweichung vom Schnitt">auffällig</th>${th('top', 'Bester Eintrag', 'l')}</tr></thead><tbody>${tr}</tbody></table></div>`
        : '<p class="muted">Noch keine Werte mit genug Bewertungen.</p>'}
      <p class="muted pt-hint">Einträge mit mehreren Werten zählen in jeder ihrer Gruppen. Klick auf einen Wert filtert die Liste, auf den Namen öffnet den Eintrag.</p>
    </section>`;
  }

  function statsHTML(list) {
    statRefs = [];
    const total = list.length;
    const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    const median = (xs) => { if (!xs.length) return null; const a = xs.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
    const f1 = (x, d = 1) => x == null ? '–' : x.toLocaleString('de-DE', { maximumFractionDigits: d });
    const pct = (n) => total ? Math.round(n / total * 100) + ' %' : '–';
    const ages = list.map(age).filter(x => x != null), hs = list.map(e => num(v(e, 'Height'))).filter(x => x > 100 && x < 230);
    const gr = list.map(e => num(v(e, 'Global Rating'))).filter(x => x != null), mr = list.map(e => num(v(e, 'Score'))).filter(x => x != null);
    const fav = list.filter(e => isTrue(e.Favorite)).length, rk = list.filter(e => e._ranker).length, act = list.filter(e => isTrue(e.Active)).length;
    const tile = (big, small, test, label) => {
      const i = test ? statRefs.push({ label, test }) - 1 : -1;
      return `<${test ? `button data-sf="${i}"` : 'div'} class="st-tile"><b>${big}</b><span>${small}</span></${test ? 'button' : 'div'}>`;
    };
    const tiles = IS_CHARS ? [
      tile(total.toLocaleString('de-DE'), total === entries.length ? 'Charaktere' : `von ${entries.length} Charakteren (gefiltert)`),
      tile(`${fav} <small>${pct(fav)}</small>`, 'Favoriten', e => isTrue(e.Favorite), 'Favorit'),
      tile(`${rk} <small>${pct(rk)}</small>`, 'im Image Ranker', e => !!e._ranker, 'im Ranker'),
      tile(String(new Set(list.map(e => v(e, 'Universe')).filter(Boolean)).size), 'Universen'),
      tile(f1(mean(mr), 1), `Tool-Note im Mittel · ${mr.length} bewertet`, e => hasScore(e), 'Tool-Note vorhanden'),
    ].join('') : [
      tile(total.toLocaleString('de-DE'), total === entries.length ? 'Einträge' : `von ${entries.length} Einträgen (gefiltert)`),
      tile(`${fav} <small>${pct(fav)}</small>`, 'Favoriten', e => isTrue(e.Favorite), 'Favorit'),
      tile(`${rk} <small>${pct(rk)}</small>`, 'im Image Ranker', e => !!e._ranker, 'im Ranker'),
      tile(`${act} <small>${pct(act)}</small>`, 'aktiv', e => isTrue(e.Active), 'aktiv'),
      tile(f1(mean(ages)), `Ø Alter · Median ${f1(median(ages), 0)}`),
      tile(f1(mean(hs), 0) + ' cm', `Ø Größe · ${hs.length ? Math.min(...hs) + '–' + Math.max(...hs) : '–'}`),
      tile(f1(mean(gr), 2), `Babepedia Ø im Mittel · ${gr.length} mit Wert`),
      tile(f1(mean(mr), 1), `Tool-Note im Mittel · ${mr.length} bewertet`, e => hasScore(e), 'Tool-Note vorhanden'),
    ].join('');

    // Kategorien: Werte zählen (Mehrfachfelder einzeln)
    const cats = STAT_CATS.map(([f, title]) => {
      const counts = new Map(); let empty = 0;
      for (const e of list) { const vals = [...new Set(statValues(e, f))]; if (!vals.length) empty++; vals.forEach(x => counts.set(x, (counts.get(x) || 0) + 1)); }
      let rows = [...counts].map(([label, n]) => ({ label, n, test: e => statValues(e, f).includes(label), flabel: `${title}: ${label}` }));
      if (f === 'Cup-Gruppe') rows.sort((a, b) => CUP_GROUPS.indexOf(a.label) - CUP_GROUPS.indexOf(b.label));
      else if (f === 'Bra/Cup') rows.sort((a, b) => { const ia = CUP_ORDER.indexOf(a.label.toUpperCase()), ib = CUP_ORDER.indexOf(b.label.toUpperCase()); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.label.localeCompare(b.label); });
      else rows.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'de'));
      if (f === 'Nationality') rows.forEach(r => { r.html = `${natFlagDE.get(r.label) || flagFor(r.label) || ''} ${esc(r.label)}`; });
      else if (DE_VAL[f === '__primary' ? 'Profession Category' : f]) rows.forEach(r => { const d = deVal(f === '__primary' ? 'Profession Category' : f, r.label); if (d !== r.label) { r.html = esc(d); r.flabel = `${title}: ${d}`; } });
      if (f === 'Bra/Cup') return histSection('Cup', rows, total - empty, empty, { span: true });
      if (f === 'Cup-Gruppe') return histSection('Cup-Gruppe', rows, total - empty, empty);
      return statSection(title, rows, total, empty, { limit: f === 'Bra/Cup' ? 30 : 15,
        emptyRow: empty ? { label: '(ohne Angabe)', n: empty, test: e => !statValues(e, f).length, flabel: `${title}: ohne Angabe` } : null });
    });

    // Zahlen: in Stufen einteilen → Säulendiagramm
    const NUMDEF = {
      'Alter': ['Alter', 5, ' J.'], 'Geburtsjahr': ['Geburtsjahrzehnt', 10, 'er'], 'Height': ['Größe', 5, ' cm'], 'Weight': ['Gewicht', 5, ' kg'],
      'Global Rating': ['Babepedia Ø (alle Nutzer)', 0.1, ''], 'User Rating': ['Meine Babepedia-Note', 1, ''], 'Score': ['Tool-Note (aus Kategorien)', 0.5, '']
    };
    const numVal = (e, f) => f === 'Alter' ? age(e) : num(fieldValues(e, f)[0]);
    const numOk = (f, x) => x != null && !(f === 'Height' && (x < 100 || x > 230)) && !(f === 'Weight' && (x < 25 || x > 200)) && !(f === 'User Rating' && false);
    const binOf = (x, step) => Math.round(Math.floor(x / step + 1e-9) * step * 100) / 100;
    const hist = (f, opts = {}) => {
      const [title, step, unit] = NUMDEF[f];
      const counts = new Map(); let empty = 0, base = 0;
      const val = (e) => f === 'User Rating' ? siteRating(e) : numVal(e, f);
      for (const e of list) { const x = val(e); if (!numOk(f, x)) { empty++; continue; } base++; const b = binOf(x, step); counts.set(b, (counts.get(b) || 0) + 1); }
      const keys = [...counts.keys()].sort((a, b) => a - b);
      if (!keys.length) return '';
      // Lücken auffüllen, damit die Achse gleichmäßig bleibt
      const all = [];
      for (let b = keys[0]; b <= keys[keys.length - 1] + 1e-9; b = Math.round((b + step) * 100) / 100) all.push(b);
      const nf = (b) => f === 'Geburtsjahr' ? String(b) : f1(b, step < 1 ? 2 : 0);
      const lbl = (b) => step === 1 || f === 'Geburtsjahr' ? `${nf(b)}${unit}` : step === 0.1 ? `${nf(b)}–${f1(b + 0.09, 2)}` : `${nf(b)}–${f1(b + step - (step < 1 ? 0.1 : 1), 1)}${unit}`;
      const rows = all.map(b => ({ label: lbl(b), short: f === 'Geburtsjahr' ? `'${String(b).slice(2)}` : nf(b), n: counts.get(b) || 0, flabel: `${title}: ${lbl(b)}`,
        test: e => { const x = val(e); return numOk(f, x) && binOf(x, step) === b; } }));
      return histSection(title, rows, base, empty, opts);
    };

    // Image Ranker: Tiers
    const tiers = new Map();
    list.forEach(e => { if (e._ranker && e._ranker.tier) tiers.set(e._ranker.tier, (tiers.get(e._ranker.tier) || 0) + 1); });
    // Kategorien-Note gegen Babepedia-Bewertung
    const dTest = (lo, hi) => (e) => { if (!hasScore(e) || siteRating(e) == null) return false; const d = Math.round(num(e.Score)) - siteRating(e); return d >= lo && d <= hi; };
    const cmpDefs = [['≤ −2 (niedriger)', -99, -2], ['−1', -1, -1], ['= gleich', 0, 0], ['+1', 1, 1], ['≥ +2 (höher)', 2, 99]];
    const cmpRows = cmpDefs.map(([label, lo, hi]) => ({ label, n: list.filter(dTest(lo, hi)).length, flabel: `Tool-Note vs. Babepedia-Note: ${label}`, test: dTest(lo, hi) })).filter(r => r.n);
    const cmpN = list.filter(e => hasScore(e) && siteRating(e) != null).length;
    const tierRows = RK_TIERS.map(([, t]) => t).filter(t => tiers.has(t)).map(t => ({ label: t, n: tiers.get(t), flabel: `Ranker-Tier: ${t}`,
      html: `<span class="badge rk-tier" style="--rk:${rkColor(t)}">${esc(t)}</span>`, test: e => e._ranker && e._ranker.tier === t }));

    // Vollständigkeit
    const COMPLETE = IS_CHARS ? ['Main Image URL', 'Universe', 'Medium', 'Style', 'Species', 'Hair color', 'Eye color', 'My Rating'] : ['Main Image URL', 'Born', 'Nationality', 'Professions', 'Hair color', 'Eye color', 'Height', 'Weight', 'Measurements', 'Bra/Cup', 'Body type', 'Ethnicity', 'Babe ID', 'My Rating'];
    const compRows = COMPLETE.map(f => {
      const n = list.filter(e => f === 'Main Image URL' ? imgState(e) !== 'none' : fieldValues(e, f).length).length;
      const L = f === 'Main Image URL' ? 'Bild' : f === 'My Rating' ? 'Tool-Note' : lab(f);
      return { label: L, n, flabel: `${L}: fehlt`, test: e => f === 'Main Image URL' ? imgState(e) === 'none' : !fieldValues(e, f).length, title: 'Klick: Einträge, bei denen es fehlt' };
    });

    const catBy = {}; STAT_CATS.forEach(([f], k) => { catBy[f] = cats[k]; });
    const group = (id, title, html) => {
      const body = html.filter(Boolean).join('');
      if (!body) return '';
      const closed = (ui.statsClosed || []).includes(id);
      return `<details class="st-group" data-stg="${id}"${closed ? '' : ' open'}><summary><h2>${esc(title)}</h2></summary><div class="st-grid">${body}</div></details>`;
    };
    return `<div class="stats">
      <div class="st-tiles">${tiles}</div>
      <p class="muted st-hint">Gilt für die aktuell gefilterte Liste. Klick auf eine Zeile oder Säule filtert die Liste danach.</p>
      ${IS_CHARS ? `${group('rating', 'Bewertungen', [scoreMatrixHTML(list), hist('Score', { span: true, unit: 'bewertet' }), statSection('Image Ranker – Tiers', tierRows, rk, 0, { limit: 20 })])}
      ${group('props', 'Eigenschaft ↔ Tool-Note', [propStatsHTML(list)])}
      ${group('origin', 'Herkunft', [catBy['Universe'], catBy['Medium'], catBy['Style'], catBy['Origin'], catBy['Species'], catBy['Role'], catBy['Voice Actor']])}
      ${group('look', 'Aussehen', [catBy['Hair color'], catBy['Eye color'], catBy['Body type']])}
      ${group('data', 'Sammlung & Daten', [catBy['Favorite'], catBy['Tags'], statSection('Ausgefüllt (Klick = wo es fehlt)', compRows, total, 0, { limit: 20 })])}` : `
      ${group('rating', 'Bewertungen', [
        scoreMatrixHTML(list),
        hist('Score', { span: true, unit: 'bewertet' }),
        statSection(`Tool-Note vs. meine Babepedia-Note (${cmpN})`, cmpRows, cmpN, 0, { limit: 10 }),
        statSection('Image Ranker – Tiers', tierRows, rk, 0, { limit: 20 }),
        hist('Global Rating', { span: true }),
        hist('User Rating', { note: 'ohne gelöschte Profile' })])}
      ${group('props', 'Eigenschaft ↔ Tool-Note', [propStatsHTML(list)])}
      ${group('origin', 'Herkunft', [mapSectionHTML(), catBy['Nationality'], catBy['Geburtsland'], catBy['Birthplace'], catBy['Ethnicity']])}
      ${group('person', 'Person & Beruf', [hist('Alter', { span: true }), hist('Geburtsjahr'), catBy['__primary'], catBy['Profession Category'], catBy['Professions'], catBy['Sexuality'], catBy['Active']])}
      ${group('look', 'Aussehen', [catBy['Hair color'], catBy['Eye color'], catBy['Body type'], catBy['Boobs'], hist('Height', { span: true }), hist('Weight', { span: true }),
        catBy['Bra/Cup'], catBy['Cup-Gruppe'], catBy['Tattoos'], catBy['Piercings']])}
      ${group('data', 'Sammlung & Daten', [catBy['__status'], catBy['Favorite'], catBy['Tags'], statSection('Ausgefüllt (Klick = wo es fehlt)', compRows, total, 0, { limit: 20 })])}`}
    </div>`;
  }
  function renderStatChip() {
    const box = $('#sf'); if (!box) return;
    box.innerHTML = statFilter ? `<button class="chip st-chip" id="sf-clear" title="Diesen Filter entfernen">${esc(statFilter.label)} ✕</button>` : '';
  }

  const STEP = 60;
  function renderMore() {
    const box = ui.view === 'table' ? $('#main tbody') : $('#main .grid');
    if (!box || shownCount >= shown.length) return;
    const next = shown.slice(shownCount, shownCount + STEP);
    box.insertAdjacentHTML('beforeend', next.map(ui.view === 'table' ? rowHTML : cardHTML).join(''));
    shownCount += next.length;
    const more = $('#more');
    if (more) more.textContent = shownCount < shown.length ? `${shownCount} von ${shown.length} angezeigt – weiter scrollen` : '';
  }
  const moreObserver = new IntersectionObserver((items) => {
    if (items.some(i => i.isIntersecting)) {
      renderMore();
      // Falls der Bildschirm noch nicht voll ist: direkt weiter auffüllen
      const more = $('#more');
      if (more && shownCount < shown.length && more.getBoundingClientRect().top < innerHeight + 1500) requestAnimationFrame(renderMore);
    }
  }, { rootMargin: '1500px 0px' });

  // Einzelnen Eintrag in der Liste aktualisieren, ohne alles neu aufzubauen (Scrollposition bleibt)
  function refreshItem(id) {
    refreshStale(id);
    const e = byId(id); if (!e) return;
    const el = $(`#main [data-id="${CSS.escape(id)}"]`);
    if (!el) return;
    el.outerHTML = ui.view === 'table' ? rowHTML(e) : cardHTML(e);
    // Passt der Eintrag nicht mehr zu den Filtern (z. B. „Zu erledigen“ erledigt): erst nur abblenden, damit nichts unter der Hand
    // verspringt – ausgeblendet wird beim Schließen von Detailansicht/Bewertungsmodus/Abgleich bzw. beim nächsten Neuzeichnen
    if (!filterPred()(e)) {
      outOfFilter.add(id);
      const n = $(`#main [data-id="${CSS.escape(id)}"]`);
      if (n) { n.classList.add('out-filter'); n.dataset.out = todoSel().length ? '✓ erledigt' : 'passt nicht mehr zum Filter'; n.title = 'Passt nicht mehr zu den Filtern – verschwindet beim nächsten Aktualisieren'; }
    } else outOfFilter.delete(id);
  }
  const outOfFilter = new Set();

  // ---------- Modal ----------
  const overlay = $('#overlay'), modal = $('#modal');
  let dirty = false;
  function openModal(html) {
    discardFormUploads(); modal.innerHTML = html; overlay.hidden = false; document.body.style.overflow = 'hidden'; overlay.scrollTop = 0; dirty = false; }
  function closeModal(force) {
    if (!force && dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
    discardFormUploads();
    overlay.hidden = true; modal.innerHTML = ''; document.body.style.overflow = ''; dirty = false;
    if (viewCfgSnap) restoreViewCfg();
    if (outOfFilter.size && !rater && !calib) setTimeout(() => { if (overlay.hidden && outOfFilter.size) render(); }, 0);
  }
  const byId = (id) => entries.find(e => e._id === id); // bei ~4000 Einträgen schnell genug

  function fmtValue(e, f) {
    const val = v(e, f);
    if (!val) return '';
    if (f === 'Born') { const i = longInactive(e); return fmtDate(val, isTrue(e['Exact Birthdate'])) + (age(e) !== null && !v(e, 'Died') ? ` (${age(e)} Jahre${i ? ` · ⏸ inaktiv seit ${i.till}${i.then != null ? `, damals ca. ${i.then}` : ''}` : ''})` : ''); }
    if (f === 'Died') return fmtDate(val, true) + (age(e) !== null ? ` (mit ${age(e)})` : '');
    if (f === 'Nationality') return natDisplay(e);
    if (TYPES[f] === 'date') return fmtDate(val, true);
    if (TYPES[f] === 'bool') return isTrue(val) ? 'Ja' : 'Nein';
    return deList(f, val) + (UNITS[f] || '');
  }

  // Charaktere: Referenz-Links mit Namen der Seite
  const REF_SITES = [[/fandom\.com/, '📚', 'Fandom'], [/wikipedia\.org/, '🌐', 'Wikipedia'], [/myanimelist\.net/, '🎌', 'MyAnimeList'], [/anilist\.co/, '🎌', 'AniList'],
    [/anidb\.net/, '🎌', 'AniDB'], [/vndb\.org/, '🎮', 'VNDB'], [/danbooru|gelbooru|safebooru|yande\.re|konachan|rule34/, '🖼', 'Booru'], [/pixiv\.net/, '🎨', 'Pixiv'],
    [/deviantart\.com/, '🎨', 'DeviantArt'], [/artstation\.com/, '🎨', 'ArtStation'], [/reddit\.com/, '👽', 'Reddit'], [/(x|twitter)\.com/, '𝕏', 'X'],
    [/youtube\.com|youtu\.be/, '▶', 'YouTube'], [/imdb\.com/, '🎬', 'IMDb'], [/tvtropes\.org/, '📖', 'TV Tropes'], [/igdb\.com|mobygames/, '🎮', 'Spiele-DB']];
  function refLinkHTML(u) {
    let host = ''; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch {}
    const m = REF_SITES.find(([re]) => re.test(host));
    let label = m ? m[2] : host;
    if (m && m[2] === 'Fandom') { const sub = host.split('.')[0]; if (sub && sub !== 'fandom') label = sub.charAt(0).toUpperCase() + sub.slice(1) + ' Wiki'; }
    return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(u)}"><span>${m ? m[1] : '🔗'}</span>${esc(label || 'Link')}</a>`;
  }
  function linkLabel(f, url) {
    if (f === 'Profile URL') return 'Babepedia';
    if (f === 'Archive URL') return '🏛️ Internet Archive';
    if (f === 'Boobpedia Link') return 'Boobpedia';
    return f.replace(/ URL$/, '');
  }

  function symRow(e, c, idx, active) {
    const cur = num(e[c.f]), kn = knownOf(e), id = esc(e._id);
    const tgl = `<span class="kn-tgl" title="Worauf beruht die Sympathie? Erlebt = als Person erlebt (Interviews, Videos, Posts; bei Figuren: Serie/Spiel) · nur Eindruck = Gesicht/Name, Ausstrahlung (U schaltet um)"><button class="kn-b ${kn === 'ja' ? 'on' : ''}" data-known="ja" data-id="${id}">erlebt</button><button class="kn-b ${kn === 'nein' ? 'on' : ''}" data-known="nein" data-id="${id}">nur Eindruck</button></span>`;
    let btns = '', note = '';
    if (kn === 'nein') {
      btns = SYM_UNKNOWN.map((n, i) => `<button class="sc-btn unk ${cur === n ? 'on' : ''}" data-score="${c.f}" data-val="${n}" data-id="${id}" title="${esc(SYM_UNK_LABELS[n])} (Taste ${i + 1})">${n === 2.5 ? '2½' : n}</button>`).join('');
      note = cur != null ? `Eindruck: ${SYM_UNK_LABELS[cur] || String(cur).replace('.', ',')}` : 'noch nicht eingeschätzt – zählt als 2,5';
    } else {
      btns = SYM_KNOWN.map(n => `<button class="sc-btn ${cur === n ? 'on' : ''}${kn ? '' : ' dim'}" data-score="${c.f}" data-val="${n}" data-id="${id}" title="${esc(SYM_KNOWN_LABELS[n])}">${n}</button>`).join('');
      note = kn === 'ja' ? (cur != null ? SYM_KNOWN_LABELS[cur] || String(cur).replace('.', ',') : 'nicht gesetzt – zählt als 2,5')
        : `<b class="kn-ask">Persönlich erlebt oder nur Eindruck?</b> ${cur != null ? `· aktuell ${String(cur).replace('.', ',')}` : ''}`;
    }
    const fv = cur != null && !symUnknown(c, cur) ? fineVal(e, c.f) : null;
    const fineTag = fv ? `<small class="sc-fine ${fv.x - cur > 0.04 ? 'up' : fv.x - cur < -0.04 ? 'down' : ''}" title="Feinwert aus ${fv.n} Duell${fv.n === 1 ? '' : 'en'}">${fmt2(fv.x)}</small>` : '';
    return `<div class="sc-row sym-row kn-${kn || 'open'} ${active ? 'active' : ''}" data-sc-idx="${idx}"><span class="sc-lbl">${esc(c.label)}${fineTag}</span><span class="sc-btns">${tgl}${btns}${cur != null ? `<button class="sc-clear" data-score="${c.f}" data-val="" data-id="${id}" title="entfernen">✕</button>` : ''}</span><span class="sc-note">${note}</span></div>`;
  }
  function scoreRow(e, c, idx, active) {
    if (c.f === 'Sympathy Score') return symRow(e, c, idx, active);
    const cur = num(e[c.f]);
    const vals = c.vals || (c.half ? [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] : [1, 2, 3, 4, 5]);
    const btns = vals.map(n => `<button class="sc-btn ${cur === n ? 'on' : ''} ${n % 1 ? 'half' : ''}" data-score="${c.f}" data-val="${n}" data-id="${esc(e._id)}" title="${esc(c.f === 'Sympathy Score' ? SYMPATHY_LABELS[n] : String(n).replace('.', ','))}">${n % 1 ? (cur === n ? Math.floor(n) + '½' : '½') : n}</button>`).join('');
    const extra = c.f === 'Sympathy Score' ? `<span class="sc-note">${cur ? esc(SYMPATHY_LABELS[cur]) : `nicht gesetzt – zählt als ${String(SCORE_W.symDefault).replace('.', ',')} (wirkt durchschnittlich)`}</span>` : (c.hint ? `<span class="sc-note">${esc(c.hint)}</span>` : '');
    const fv = cur != null && !symUnknown(c, cur) ? fineVal(e, c.f) : null;
    const fineTag = fv ? `<small class="sc-fine ${fv.x - cur > 0.04 ? 'up' : fv.x - cur < -0.04 ? 'down' : ''}" title="Feinwert aus ${fv.n} Duell${fv.n === 1 ? '' : 'en'}: innerhalb deiner Stufe ${fv.x - cur > 0.04 ? 'eher oben' : fv.x - cur < -0.04 ? 'eher unten' : 'mittig'}">${fmt2(fv.x)}</small>` : '';
    return `<div class="sc-row ${active ? 'active' : ''}" data-sc-idx="${idx}"><span class="sc-lbl">${esc(c.label)}${fineTag}</span><span class="sc-btns">${btns}${cur != null ? `<button class="sc-clear" data-score="${c.f}" data-val="" data-id="${esc(e._id)}" title="entfernen">✕</button>` : ''}</span>${extra}</div>`;
  }
  function scoreSummary(e) {
    const s = scoreOf(e);
    if (!s) return `<div class="sc-sum muted">${IS_CHARS ? 'Design bewerten (Persönlichkeit optional, leer zählt als 2,5)' : 'Gesicht, Body und Hot oder Cute bewerten'} – dann wird die Tool-Note berechnet.</div>`;
    const site = num(e['User Rating']), old = num(e['My Rating (old)']);
    const r = Math.round(s.ten);
    if (IS_CHARS) return `<div class="sc-sum"><span class="muted">Tool-Note</span> <b class="sc-ten">${s.ten.toFixed(1).replace('.', ',')}</b> <span class="muted">/ 10 · Kategorien-Schnitt ${s.total.toFixed(2).replace('.', ',')} / 5${s.symAssumed ? ' · Sympathie nicht gesetzt (2,5)' : ''} · gerundet ${r}</span></div>`;
    if (isTrue(e['Profile Deleted'])) return `<div class="sc-sum"><span class="muted">Tool-Note</span> <b class="sc-ten">${s.ten.toFixed(1).replace('.', ',')}</b> <span class="muted">/ 10 · Kategorien-Schnitt ${s.total.toFixed(2).replace('.', ',')} / 5${s.symAssumed ? ' · Sympathie nicht gesetzt (2,5)' : ''} · Babepedia-Profil gelöscht – kein Abgleich mehr</span>${old != null ? `<span class="sc-cmp muted">alte eigene Note ${old}</span>` : ''}</div>`;
    const bp = site == null ? 'auf Babepedia noch nicht bewertet' : site === r ? 'stimmt mit meiner Babepedia-Note überein ✓' : `meine Babepedia-Note ist ${site} – ändern`;
    return `<div class="sc-sum"><span class="muted">Tool-Note</span> <b class="sc-ten">${s.ten.toFixed(1).replace('.', ',')}</b> <span class="muted">/ 10 · Kategorien-Schnitt ${s.total.toFixed(2).replace('.', ',')} / 5${s.symAssumed ? ' · Sympathie nicht gesetzt (2,5)' : ''}</span>
      <span class="sc-bp ${site != null && site !== r ? 'diff' : ''}" title="Gerundete Tool-Note zum Eintragen auf Babepedia">Auf Babepedia eintragen: <b>${r}</b> <span class="muted">(${bp})</span></span>${old != null ? `<span class="sc-cmp muted">alte eigene Note ${old}</span>` : ''}</div>`;
  }
  function scoreBox(e) {
    if (!rateable(e)) return `<div class="sec score-box"><h3>Bewertung</h3>${adultAskHTML(e)}</div>`;
    return `<div class="sec score-box"><h3>Bewertung <span class="muted sc-anchor">${SCORE_ANCHORS}</span><span class="sc-actions"><button class="btn small" data-rate-mode="${esc(e._id)}" title="Im Bewertungsmodus öffnen und von hier aus durch die Liste blättern (R)">⭐ Bewertungsmodus</button>${hasScore(e) ? `<button class="btn small" data-place="${esc(e._id)}" title="Ein paar kurze Duelle nur mit diesem Eintrag gegen Gleichbewertete">⚖️ Einordnen</button>` : ''}${undoBtnHTML()}</span></h3>
      ${SCORE_CATS.map((c, i) => scoreRow(e, c, i)).join('')}
      ${primaryRowHTML(e)}
      ${scoreSummary(e)}${entrySugHTML(e)}</div>`;
  }
  // Hauptbereich im Bewertungsbereich bestätigen/ändern (nur Personen mit mehreren Bereichen)
  function primaryRowHTML(e) {
    if (IS_CHARS) return '';
    const cats = catList(e); if (!cats.length) return '';
    const pc = primaryCat(e);
    return `<div class="sc-row pr-row"><span class="sc-lbl">Hauptbereich<small class="muted">${pc && pc.manual ? '✓ bestätigt' : 'automatisch – antippen zum Bestätigen'}</small></span>
      <span class="pr-chips">${cats.map(c => { const on = pc && pc.cat === c; return `<button type="button" class="pr-chip${on ? ' on' : ''}${on && !pc.manual ? ' auto' : ''}" data-primary="${esc(c)}" data-id="${esc(e._id)}" title="${on ? (pc.manual ? 'Hauptbereich (bestätigt) – antippen = wieder automatisch' : 'Automatisch gewählt – antippen = bestätigen') : 'Als Hauptbereich festlegen'}">${primaryIcon(c)} ${esc(primaryLabel(c))}${on && pc.manual ? ' ✓' : ''}</button>`; }).join('')}</span></div>`;
  }
  // Abgleich-Vorschläge für einen Eintrag (Detailansicht, Bewertungsmodus)
  function entrySugHTML(e) {
    const list = sugsOf(e._id); if (!list.length) return '';
    return `<div class="es">${list.map(x => {
      const dir = x.to > x.from ? 'up' : 'down', eff = noteEffect(e, x.c.f, x.to);
      return `<div class="es-row ${dir} ${x.cls}"><span class="es-ico">⚖️</span><span class="es-txt"><b>${esc(x.c.label)}</b> ${fmtV(x.from)} <span class="sg-arr ${dir}">→</span> <b class="sg-new ${dir}">${fmtV(x.to)}</b>
        <span class="cb-conf ${x.cls}">${x.level} · ${Math.round(x.conf * 100)} %</span><small class="muted">${x.n} Duelle${eff ? ' · ' + esc(eff) : ''}</small></span>
        <span class="es-btns"><button class="btn small primary" data-sug-apply="${esc(e._id)}" data-cat="${esc(x.c.f)}" data-val="${x.to}">übernehmen</button><button class="btn small" data-sug-keep="${esc(e._id)}" data-cat="${esc(x.c.f)}">so lassen</button></span></div>`;
    }).join('')}</div>`;
  }
  // gemeinsame Aktionen (Detailansicht, Bewertungsmodus)
  function sugApply(id, f, val) {
    const e = byId(id), c = SCORE_CATS.find(x => x.f === f); if (!e || !c) return;
    setScore(id, f, val);
    if (e._calibKeep && e._calibKeep[f]) delete e._calibKeep[f];
    toast(`${v(e, 'Name')}: ${c.label} → ${fmtV(val)}`, 'ok', { label: 'Rückgängig', fn: undoLast });
  }
  function keepSuggestion(id, f) {
    const e = byId(id); if (!e) return;
    const n = latestDuels().filter(d => d.cat === f && (d.a === id || d.b === id)).length;
    e._calibKeep = Object.assign({}, e._calibKeep, { [f]: { v: num(v(e, f)), n } });
    e._updated = Date.now(); saveQuiet(); cbSugDirty(); refreshItem(id);
  }
  function setKnown(id, k) {
    const e = byId(id); if (!e) return;
    const prev = knownOf(e), next = prev === k ? '' : k;
    e.Known = next;
    // Wert passt nicht mehr zur Skala → Sympathie leeren (alter Wert per ↶ zurück)
    const x = num(e['Sympathy Score']);
    if (x != null && ((next === 'nein' && !SYM_UNKNOWN.includes(x)) || (next === 'ja' && x === 2.5))) { pushUndo(id, 'Sympathy Score', String(x), ''); e['Sympathy Score'] = ''; derive(e); toast('Sympathie passte nicht zur Skala und wurde geleert (↶ holt sie zurück).'); }
    e._updated = Date.now(); saveQuiet(); refreshItem(id);
    if (typeof cbSugDirty === 'function') cbSugDirty();
  }
  function setScore(id, f, val, noUndo) {
    const e = byId(id); if (!e) return;
    if (!rateable(e) && val !== '') { toast('Erst „Volljährig (Kanon)“ auf „ja“ setzen – Minderjährige werden nicht bewertet.'); return; }
    const prev = e[f] == null ? '' : String(e[f]);
    e[f] = val === '' ? '' : String(val);
    // Sympathie bei offener Bekanntheit: eindeutige Werte legen sie fest (1/4/5 → bekannt, 2,5 → unbekannt)
    if (f === 'Sympathy Score' && val !== '' && !knownOf(e)) { const x = Number(val); if (x === 2.5) e.Known = 'nein'; else if (![2, 3].includes(x)) e.Known = 'ja'; }
    e._updated = Date.now();
    derive(e);
    saveQuiet(); refreshItem(id);
    if (typeof cbSugDirty === 'function') cbSugDirty();
    if (!noUndo) pushUndo(id, f, prev, e[f]);
    lbTouched.set(id, Date.now()); lbSoon();
  }
  // ---- Rückgängig für Bewertungen (nur diese Sitzung; schnelle Änderungen am selben Wert werden zusammengefasst) ----
  const undoStack = [];
  function pushUndo(id, f, prev, next) {
    if (prev === next) return;
    const top = undoStack[undoStack.length - 1], now = Date.now();
    if (top && top.id === id && top.f === f && now - top.t < 2000) { top.next = next; top.t = now; if (top.prev === top.next) undoStack.pop(); }
    else undoStack.push({ id, f, prev, next, t: now });
    if (undoStack.length > 60) undoStack.shift();
    undoUI();
  }
  const catLabelOf = (f) => (SCORE_CATS.find(c => c.f === f) || { label: f }).label;
  const fmtScoreV = (x) => x === '' ? 'leer' : String(x).replace('.', ',');
  function undoText(u) { const e = byId(u.id); return `${e ? v(e, 'Name') : '?'} · ${catLabelOf(u.f)} ${fmtScoreV(u.next)} → ${fmtScoreV(u.prev)}`; }
  function undoUI() {
    const u = undoStack[undoStack.length - 1];
    $$('.undo-btn').forEach(b => { b.hidden = !u; if (u) b.title = 'Rückgängig: ' + undoText(u) + ' (Strg+Z)'; });
  }
  function undoLast() {
    const u = undoStack.pop(); if (!u) { toast('Nichts zum Rückgängigmachen.'); return; }
    const e = byId(u.id); if (!e) { undoUI(); return; }
    setScore(u.id, u.f, u.prev, true);
    toast('Rückgängig: ' + undoText(u), 'ok');
    undoUI();
    if (rater) { const cur = raterEntry(); if (cur && cur._id === u.id) raterCats(); }
    if (calib && calib.list) { calib.mode === 'sug' ? calibSugList() : calib.mode === 'done' ? calibFocusDone() : null; }
    else if (calib) calibCount();
    const dt = !overlay.hidden && $('.detail', modal);
    if (dt && dt.dataset.detail === u.id) showDetail(u.id);
  }
  const undoBtnHTML = (cls = '') => { const u = undoStack[undoStack.length - 1]; return `<button type="button" class="btn small undo-btn ${cls}" ${u ? `title="${esc('Rückgängig: ' + undoText(u) + ' (Strg+Z)')}"` : 'hidden'}>↶ Rückgängig</button>`; };



  // Zufällige Reihenfolge: fest pro „Mischen“, damit Blättern/Nachladen stabil bleibt
  let shuffleSeed = Math.floor(Math.random() * 2 ** 31);
  function shuffleKey(id) {
    let h = shuffleSeed ^ 0x9e3779b9;
    for (let i = 0; i < id.length; i++) { h = Math.imul(h ^ id.charCodeAt(i), 0x5bd1e995); h ^= h >>> 13; }
    return (h >>> 0) / 4294967296;
  }
  // 🎲 Zufälliger Eintrag aus der aktuellen (gefilterten) Liste
  let lastRandom = null;
  function randomEntry() {
    const list = shown.length ? shown : [];
    if (!list.length) { toast('Keine Einträge – Filter lockern.'); return; }
    let e = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && e._id === lastRandom) e = list[(list.indexOf(e) + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length];
    lastRandom = e._id;
    showDetail(e._id);
  }
  function showShortcuts() {
    openModal(`
      <div class="modal-head"><h2>Tastenkürzel &amp; Gesten</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help keys">
        <h3>Liste</h3>
        <dl class="kv">
          <div><dt><kbd>/</kbd></dt><dd>Suche</dd></div>
          <div><dt><kbd>Z</kbd></dt><dd>🎲 zufälliger Eintrag (aus der gefilterten Liste)</dd></div>
          <div><dt><kbd>B</kbd></dt><dd>🖼 Bilder der Liste durchblättern</dd></div>
          <div><dt><kbd>N</kbd></dt><dd>neuer Eintrag</dd></div>
          <div><dt><kbd>R</kbd></dt><dd>⭐ Bewertungsmodus (Kategorien)</dd></div>
          <div><dt><kbd>?</kbd></dt><dd>diese Übersicht</dd></div>
          <div><dt><kbd>U</kbd> (Bewertungsmodus)</dt><dd>Sympathie: erlebt / nur Eindruck umschalten; nur Eindruck: <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> = wirkt eher unsympathisch / durchschnittlich / eher sympathisch</dd></div>
          <div><dt><kbd>Strg</kbd>/<kbd>⌘</kbd>-Klick</dt><dd>Kachel auswählen (Mehrfachauswahl); <kbd>Umschalt</kbd>-Klick: Bereich; <kbd>Esc</kbd> beendet</dd></div>
        </dl>
        <h3>Suche mit Feldangaben</h3>
        <dl class="kv">
          <div><dt><code>nat:schweiz</code></dt><dd>Feld enthält (auch deutsche Namen)</dd></div>
          <div><dt><code>cup&gt;=d</code> <code>note&gt;7</code> <code>gesicht&gt;=4</code></dt><dd>vergleichen: <code>&gt;= &lt;= &gt; &lt;</code>, <code>=</code> genau</dd></div>
          <div><dt><code>-tag:x</code> <code>-blond</code></dt><dd>Minus = ohne</dd></div>
          <div><dt>Felder</dt><dd>${esc(Object.keys(SEARCH_KEYS).join(', '))}</dd></div>
        </dl>
        <h3>Detailansicht</h3>
        <dl class="kv">
          <div><dt><kbd>←</kbd> <kbd>→</kbd> / wischen</dt><dd>vorheriger / nächster Eintrag</dd></div>
          <div><dt><kbd>Z</kbd></dt><dd>noch ein zufälliger Eintrag</dd></div>
          <div><dt><kbd>Leertaste</kbd> / <kbd>B</kbd></dt><dd>Bilder groß ansehen</dd></div>
          <div><dt><kbd>F</kbd></dt><dd>Favorit an/aus</dd></div>
          <div><dt><kbd>R</kbd></dt><dd>diesen Eintrag im Bewertungsmodus bewerten</dd></div>
          <div><dt><kbd>E</kbd></dt><dd>bearbeiten</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>schließen</dd></div>
        </dl>
        <h3>Bild-Betrachter</h3>
        <dl class="kv">
          <div><dt><kbd>←</kbd> <kbd>→</kbd> / seitlich wischen</dt><dd>Bild zurück / weiter (am Ende: nächster Eintrag)</dd></div>
          <div><dt><kbd>↑</kbd> <kbd>↓</kbd> / nach oben wischen</dt><dd>Eintrag zurück / weiter</dd></div>
          <div><dt><kbd>Z</kbd></dt><dd>zufälliger Eintrag</dd></div>
          <div><dt><kbd>F</kbd></dt><dd>Favorit an/aus</dd></div>
          <div><dt><kbd>K</kbd></dt><dd>aktuelles Bild als Kachelbild</dd></div>
          <div><dt>Doppelklick / Doppeltipp</dt><dd>Zoom</dd></div>
          <div><dt><kbd>Esc</kbd> / nach unten wischen</dt><dd>schließen</dd></div>
        </dl>
      </div>`);
  }



  // Bild für den Image Ranker austauschen: der Ranker öffnet den Eintrag mit #e=<id>&pick=<Ranker-Bild>&tab=<Reiter>
  let rankerPick = null;   // { id: Ranker-Bild, tab, boId }
  function decoratePick(e) {
    const m = $('#modal .detail') || document.querySelector('.detail'); if (!m) return;
    const bar = document.createElement('div');
    bar.className = 'rk-pickbar';
    bar.innerHTML = `🖼️ <b>Anderes Bild für den Image Ranker wählen:</b> unten bei „Alle Bilder“ auf „✔ Dieses Bild nehmen“ tippen. Elo, Duelle und Eigenschaften bleiben erhalten. <span data-rk-pick-msg></span>`;
    m.parentNode.insertBefore(bar, m);
    // „Alle Bilder“ ist bei Personen standardmäßig zugeklappt – für die Auswahl aufklappen (ohne die Einstellung zu ändern) und hinscrollen
    const sec = document.querySelector('.dx-imgs');
    if (sec && !sec.open) { sec.dataset.noSave = '1'; sec.open = true; setTimeout(() => { delete sec.dataset.noSave; }, 100); }
    if (sec) {
      const hint = document.createElement('p'); hint.className = 'rk-pickhint'; hint.textContent = '🖼️ Bild für den Image Ranker: „✔ Dieses Bild nehmen“ unter dem gewünschten Bild antippen.';
      const grid = sec.querySelector('.img-grid'); if (grid) grid.parentNode.insertBefore(hint, grid);
      setTimeout(() => sec.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);
    }
    document.querySelectorAll('.img-grid .img-cell').forEach(cell => {
      const im = cell.querySelector('img[data-full]'); if (!im) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn small rk-pick-btn'; b.textContent = '✔ Dieses Bild nehmen'; b.dataset.rkPick = im.dataset.full;
      cell.appendChild(b);
    });
  }
  async function sendReplacement(ref, btn) {
    if (!rankerPick) return;
    const msg = document.querySelector('[data-rk-pick-msg]'), setMsg = (t) => { if (msg) msg.textContent = t; };
    btn.disabled = true; setMsg('Hole das Bild…');
    try {
      const canFetch = await userscriptCanFetch();
      const img = await imageForTransfer(ref, canFetch);
      if (!img || (!img.blob && !img.url)) { btn.disabled = false; setMsg('Dieses Bild lässt sich nicht laden – bitte ein anderes wählen.'); return; }
      const e = byId(rankerPick.boId);
      const d = await transferDb();
      await new Promise((res, rej) => { const tx = d.transaction('jobs', 'readwrite'); tx.objectStore('jobs').put({ id: 'bo-img-' + Date.now(), from: 'b-organizer', createdAt: Date.now(), tab: rankerPick.tab, items: [{ boId: rankerPick.boId, name: e ? v(e, 'Name') : '', props: [], linkTo: rankerPick.id, create: false, replaceImage: true, blob: img.blob || null, url: img.url || '' }] }); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
      d.close();
      if (transferChannel) transferChannel.postMessage({ type: 'job' });
      toast('Neues Bild an den Image Ranker übergeben' + (img.blob ? '.' : ' (nur als Link – Userscript nicht aktiv).'), 'ok');
      setMsg('✓ Gesendet. Du kannst zum Ranker zurückwechseln.');
      document.querySelectorAll('.rk-pick-btn').forEach(x => { x.disabled = true; });
      rankerPick = null;
    } catch (err) { btn.disabled = false; setMsg('Übergabe fehlgeschlagen: ' + (err && err.message || err)); }
  }
  // ---------- Detailansicht: linke Spalte unter dem Bild ----------
  const FACT_FIELDS = IS_CHARS ? ['Universe', 'Origin', 'Medium', 'Style', 'Species', 'Role', 'Hair color', 'Eye color', 'Body type', 'Voice Actor', 'Actress']
    : ['Born', 'Nationality', 'Height', 'Weight', 'Measurements', 'Bra/Cup', 'Hair color', 'Eye color', 'Body type', 'Ethnicity'];
  const LINK_ICONS = { 'Profile URL': '🅱', 'Archive URL': '🏛️', 'Website': '🌐', 'Instagram': '📸', 'X / Twitter': '𝕏', 'TikTok': '♪', 'YouTube': '▶', 'Twitch': '🎮', 'Reddit': '👽', 'IMDb': '🎬', 'OnlyFans 1': '🔒', 'OnlyFans 2': '🔒', 'Fansly': '💙', 'Thronly': '👑', 'Boobpedia Link': '📖', 'Wiki URL': '📚' };
  // Bilderbereich in der Detailansicht einklappbar (links gibt es schon die Vorschaubilder); Personen standardmäßig zu, Charaktere offen (Bildarten)
  function dxImgs(e, n, inner) {
    const st = ui.dOpen && ui.dOpen.Bilder, open = st === undefined ? IS_CHARS : st;
    return `<details class="sec dsec dx-imgs" data-dsec="Bilder" ${open ? 'open' : ''}><summary><h3>Alle Bilder <span class="muted">${n} · Kachelbild${IS_CHARS ? ', Bildarten' : ''}, Vollbild</span></h3></summary>${inner}</details>`;
  }
  const FACT_LABELS = { 'Born': 'Geboren', 'Nationality': 'Nationalität', 'Height': 'Größe', 'Weight': 'Gewicht', 'Measurements': 'Maße', 'Bra/Cup': 'Cup', 'Hair color': 'Haare', 'Eye color': 'Augen', 'Body type': 'Figur', 'Ethnicity': 'Herkunft' };
  // Kennzahlen oben in der Detailansicht als Kacheln (statt einer Chip-Reihe)
  function dxStatsHTML(e) {
    const t = [], sc = scoreOf(e);
    const fs = sc && fineScoreOf(e);
    if (sc) t.push(`<div class="dx-stat main"${fs && fs.fine ? ` title="Feine Tool-Note: aus deinen Werten und den Abgleich-Duellen berechnet (Feinwerte je Kategorie)"` : ''}><span>Tool-Note</span><b>${sc.ten.toFixed(1).replace('.', ',')}</b><small>${fs && fs.fine ? `fein ${fmt2(fs.ten)}` : '/ 10'}</small></div>`);
    if (v(e, 'Global Rating')) t.push(`<div class="dx-stat" title="Durchschnitt aller Nutzer auf Babepedia"><span>Babepedia Ø</span><b>${esc(v(e, 'Global Rating').replace('.', ','))}</b>${v(e, 'Votes') ? `<small>${esc(v(e, 'Votes'))} Stimmen</small>` : ''}</div>`);
    if (v(e, 'Rank')) t.push(`<div class="dx-stat"><span>Babepedia-Rang</span><b>#${esc(v(e, 'Rank'))}</b>${v(e, 'Highest Rank') ? `<small>bester #${esc(v(e, 'Highest Rank'))}</small>` : ''}</div>`);
    if (e._ranker) t.push(`<a class="dx-stat link" href="/Image-Ranker/#bo=${encodeURIComponent(e._id)}" target="_blank" rel="noopener" title="Im Image Ranker öffnen (${esc(e._ranker.tab)})"><span>Ranker ↗</span><b style="color:${rkColor(e._ranker.tier)}">${esc(e._ranker.tier)}</b><small>Platz ${e._ranker.rank}/${e._ranker.total} · Score ${e._ranker.score}</small></a>`);
    return t.length ? `<div class="dx-stats">${t.join('')}</div>` : '';
  }
  function detailSideHTML(e, imgs, links, galleries) {
    const TH = 9;
    // Vorschaubilder: Klick = Vollbild an dieser Stelle, ★ = direkt zum Kachelbild machen (das erste ist das aktuelle Kachelbild)
    const thumbs = imgs.length > 1 ? `<div class="dx-thumbs">${imgs.slice(0, TH).map((u, i) => `<div class="dx-th${i === 0 ? ' on' : ''}" data-vw="${i}" title="${i === 0 ? 'Aktuelles Kachelbild' : 'Bild ' + (i + 1) + ' – Klick: groß ansehen'}"><img src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-alt="${esc(R(u))}" onerror="if(this.dataset.alt&&this.src!==this.dataset.alt){this.src=this.dataset.alt}else{this.remove()}"><button class="dx-star${i === 0 ? ' on' : ''}" data-set-cover="${esc(u)}" data-id="${esc(e._id)}" title="${i === 0 ? 'Ist das Kachelbild' : 'Als Kachelbild verwenden'}">★</button></div>`).join('')}${imgs.length > TH ? `<button class="dx-th more" data-vw="${TH}" title="alle Bilder ansehen">+${imgs.length - TH}</button>` : ''}</div>` : '';
    const alt = coverAlt(e), here = isLocal(v(e, 'Cover')) && !coverMissingHere(e);
    const altLine = isLocal(v(e, 'Cover')) ? `<div class="dx-alt ${alt ? 'ok' : 'miss'}" title="Eigene Bilder liegen nur auf dem Gerät, auf dem sie hochgeladen wurden">${alt
      ? `${here ? `<img src="${esc(thumbUrl(alt))}" alt="" referrerpolicy="no-referrer">` : ''}<span>☁ ${here ? 'Online-Ersatz für andere Geräte gesetzt' : 'Kachelbild liegt auf einem anderen Gerät – hier wird der Online-Ersatz gezeigt'}</span>`
      : `<span>☁ ${here ? 'Eigenes Kachelbild – noch kein Online-Ersatz für andere Geräte.' : 'Kachelbild liegt auf einem anderen Gerät.'} In „Alle Bilder“ mit ☁ wählen.</span>`}</div>` : '';
    const cropBtn = imgs.length ? `<button class="dx-crop" data-crop="${esc(e._id)}" title="Bildausschnitt fürs Kachelbild einstellen (zoomen und verschieben)">✂ Ausschnitt${coverCrop(e) ? ' ✓' : ''}</button>` : '';
    const cover = imgs.length ? `${cropBtn}<button class="dx-cover cover-chk ${coverChecked(e) ? 'on' : ''}" data-cover-chk="${esc(e._id)}" title="Kachelbild als geprüft markieren (K)">${coverChecked(e) ? '✓ Kachelbild geprüft' : coverElsewhere(e) ? '📁 auf anderem Gerät geprüft' : '☐ Kachelbild prüfen'}</button>${altLine}` : altLine;
    const facts = FACT_FIELDS.map(f => [f, f === 'Nationality' ? natDisplay(e) : f === 'Bra/Cup' && cupGroup(e) ? `${fmtValue(e, f)} · ${cupGroupShort(cupGroup(e)).toLowerCase()}` : fmtValue(e, f)]).filter(([, x]) => x !== '');
    const card = facts.length || Object.keys(EST_DEFS).length ? `<div class="dx-card"><h3>Steckbrief</h3><dl class="dx-facts">${facts.map(([f, x]) => `<div><dt>${esc(FACT_LABELS[f] || lab(f))}</dt><dd>${esc(x)}${estCheckHTML(e, f)}</dd></div>`).join('')}</dl>${estBlockHTML(e)}${actBlockHTML(e)}</div>` : '';
    const lk = links.length || galleries.length ? `<div class="dx-card"><h3>Links</h3><div class="dx-links">${links.map(f => `<a href="${esc(v(e, f))}" target="_blank" rel="noopener noreferrer" title="${esc(v(e, f))}"><span>${LINK_ICONS[f] || '🔗'}</span>${esc(linkLabel(f).replace(/^🏛️ /, ''))}</a>`).join('')}${galleries.map((u, i) => IS_CHARS ? refLinkHTML(u) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span>🖼</span>Galerie ${i + 1}</a>`).join('')}</div></div>` : '';
    return thumbs + cover + card + lk;
  }
  // Steckbrief: geschätzte Werte (≈) und fehlende Angaben mit „≈ schätzen“
  const EST_FACT = { 'Bra/Cup': 'Cup-Gruppe', 'Height': 'Größenklasse', 'Weight': 'Gewichtsklasse', 'Born': 'Altersgruppe', 'Body type': 'Body type', 'Hair color': 'Hair color' };
  function estCheckHTML(e, f) {   // echter Wert da, aber es gab eine Schätzung: lag sie richtig?
    const k = EST_FACT[f]; if (!k) return '';
    const est = estMap(e)[k]; if (!est) return '';
    const real = EST_DEFS[k].real(e), ok = real === est;
    return ` <span class="est-chk ${ok ? 'ok' : 'no'}" title="Deine Schätzung war „${esc(deVal(k, est))}“${ok ? ' – richtig' : ` – tatsächlich „${esc(deVal(k, real))}“`}">≈ ${ok ? '✓' : '✗ ' + esc(deVal(k, est))}<button data-est-del="${esc(k)}" data-id="${esc(e._id)}" title="Schätzung entfernen">×</button></span>`;
  }
  // Aktivität unbekannt (ab 30): schnell nachtragen, damit „macht noch Content“ und „hat früher Content gemacht“ unterscheidbar werden
  const activityUnknown = (e) => !IS_CHARS && !v(e, 'Died') && (age(e) ?? 0) >= 30 && (!v(e, 'Active') || (!isTrue(v(e, 'Active')) && !inactiveInfo(e)));
  function actBlockHTML(e) {
    if (!activityUnknown(e)) return '';
    const id = esc(e._id), y = new Date().getFullYear();
    return `<div class="act-miss"><span class="muted">${v(e, 'Active') ? 'Inaktiv seit wann?' : 'Aktivität unbekannt:'}</span>
      ${v(e, 'Active') ? '' : `<button class="est-add" data-act="true" data-id="${id}" title="macht weiterhin Content">noch aktiv</button>`}
      <span class="act-end">aufgehört <input type="number" class="act-year" min="1950" max="${y}" placeholder="Jahr" inputmode="numeric"><button class="est-add" data-act="false" data-id="${id}" title="Jahr ungefähr reicht">✓</button></span></div>`;
  }
  function estBlockHTML(e) {
    const keys = Object.keys(EST_DEFS); if (!keys.length) return '';
    const set = keys.filter(k => estOf(e, k)), miss = keys.filter(k => !EST_DEFS[k].real(e) && !estOf(e, k));
    if (!set.length && !miss.length) return '';
    const row = (k) => `<div class="est-row"><dt>${esc(EST_DEFS[k].label)}</dt><dd><button class="est-val" data-est-open="${esc(k)}" data-id="${esc(e._id)}" title="geschätzt – antippen zum Ändern">≈ ${esc(deVal(k, estOf(e, k)))} <small>geschätzt</small></button></dd></div>`;
    const pick = estOpen && estOpen.id === e._id && EST_DEFS[estOpen.k] ? `<div class="est-pick"><b>${esc(EST_DEFS[estOpen.k].label)} schätzen:</b> ${EST_DEFS[estOpen.k].opts().map(o => `<button class="est-o ${estOf(e, estOpen.k) === o ? 'on' : ''}" data-est-set="${esc(o)}" data-k="${esc(estOpen.k)}" data-id="${esc(e._id)}">${esc(deVal(estOpen.k, o))}</button>`).join('')}${estOf(e, estOpen.k) ? `<button class="est-o del" data-est-set="" data-k="${esc(estOpen.k)}" data-id="${esc(e._id)}">entfernen</button>` : ''}<button class="est-o x" data-est-open="" data-id="${esc(e._id)}">abbrechen</button></div>` : '';
    return `${set.length ? `<dl class="dx-facts est">${set.map(row).join('')}</dl>` : ''}
      ${miss.length ? `<div class="est-miss"><span class="muted">fehlt:</span> ${miss.map(k => `<button class="est-add" data-est-open="${esc(k)}" data-id="${esc(e._id)}" title="grob schätzen">${esc(EST_DEFS[k].label)} <i>≈ schätzen</i></button>`).join('')}</div>` : ''}${pick}`;
  }
  function showDetail(id) {
    const e = byId(id); if (!e) return;
    if (!Array.isArray(ui.recent)) ui.recent = [];
    if (ui.recent[0] !== id) { ui.recent = [id, ...ui.recent.filter(x => x !== id)].slice(0, 20); saveUI(); }
    lbSetActive(id);
    const imgs = images(e);
    const skip = new Set(['Name', 'AKA', 'Exact Birthdate', 'Favorite', 'Tags', 'Notes', 'Profile URL', 'Archive URL', ...FACT_FIELDS, ...SCORE_CATS.map(c => c.f), 'Score', 'My Rating', 'Primary Category', 'Profession Category', 'Medium', 'Global Rating', 'Votes', 'Rank', 'Highest Rank']);   // stehen oben als Kennzahlen   // Bereiche/Medium stehen als Chips oben
    const sec = (title, fields) => {   // einklappbar, Zustand pro Abschnitt gemerkt (ui.dOpen); Steckbrief-Felder stehen schon links
      const rows = fields.filter(f => !skip.has(f)).map(f => [f, fmtValue(e, f)]).filter(([, x]) => x !== '');
      if (!rows.length) return '';
      return `<div class="sec dsec"><h3>${esc(title)}</h3><dl class="kv">${rows.map(([f, x]) => `<div><dt>${esc(lab(f))}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl></div>`;
    };
    const links = ['Profile URL', 'Archive URL', ...LINK_FIELDS].filter(f => f !== 'Reference Links' && /^https?:\/\//i.test(v(e, f)));
    const galleries = splitList(e[IS_CHARS ? 'Reference Links' : 'Gallery Links']).filter(u => /^https?:\/\//i.test(u));
    const tags = splitList(e.Tags);

    const pos = shown.findIndex(x => x._id === e._id);
    const nav = pos >= 0 && shown.length > 1 ? `<div class="d-nav">
          <button class="btn small" data-dnav="-1" ${pos === 0 ? 'disabled' : ''} title="Vorheriger Eintrag (←)" aria-label="Vorheriger Eintrag">‹</button>
          <span class="muted">${pos + 1} / ${shown.length}</span>
          <button class="btn small" data-dnav="1" ${pos === shown.length - 1 ? 'disabled' : ''} title="Nächster Eintrag (→)" aria-label="Nächster Eintrag">›</button>
          <button class="btn small" data-action="random" title="Noch ein zufälliger Eintrag (Z)" aria-label="Zufälliger Eintrag">🎲</button></div>` : '';
    openModal(`
      <div class="modal-head">
        <h2>${esc(v(e, 'Name'))}</h2>
        ${nav}
        <div class="actions">
          <button class="btn small" data-action="to-ranker" data-id="${esc(e._id)}" title="An Image Ranker senden">🏆<span class="lbl"> An Ranker</span></button>
          <button class="btn small" data-action="edit" data-id="${esc(e._id)}" title="Bearbeiten">✎<span class="lbl"> Bearbeiten</span></button>
          <button class="btn small" data-action="merge" data-id="${esc(e._id)}" title="Mit einem anderen Eintrag zusammenführen (doppelt angelegt, umbenannt …)">⇄<span class="lbl"> Zusammenführen</span></button>
          <button class="btn small danger" data-action="delete" data-id="${esc(e._id)}" title="Löschen">🗑<span class="lbl"> Löschen</span></button>
          <button class="x" data-action="close" aria-label="Schließen">×</button>
        </div>
      </div>
      <div class="detail dx" data-detail="${esc(e._id)}">
        <aside class="dx-side">
          <div class="gallery">
            <div class="main" data-vw="0" title="Bilder ansehen">${coverTag(e)}${imgs.length > 1 ? `<span class="vw-hint">🖼 ${imgs.length}</span>` : ''}</div>
          </div>
          ${detailSideHTML(e, imgs, links, galleries)}
        </aside>
        <div class="dx-main">
          <div class="dx-title"><h1 class="d-title">${esc(v(e, 'Name'))}</h1><button class="dx-fav${isTrue(e.Favorite) ? ' on' : ''}" data-fav="${esc(e._id)}" title="${isTrue(e.Favorite) ? 'Favorit – antippen zum Entfernen' : 'Als Favorit markieren'}" aria-label="Favorit">${isTrue(e.Favorite) ? '♥' : '♡'}</button></div>
          ${v(e, 'AKA') ? `<div class="d-aka">auch: ${esc(v(e, 'AKA'))}</div>` : ''}
          ${dxStatsHTML(e)}
          <div class="chips">
            ${rankerStale.has(e._id) ? `<button class="chip rk-stale" data-action="to-ranker" data-id="${esc(e._id)}" title="${esc(staleTitle(rankerStale.get(e._id)))}">⟳ Im Ranker veraltet: ${esc([...new Set(rankerStale.get(e._id).map(x => x.name))].join(', '))} – nochmal senden</button>` : ''}

            ${missingCore(e).length ? `<span class="chip missing" title="Diese Werte fehlen (werden auch vom Image Ranker genutzt)">⚠ fehlt: ${esc(missingCore(e).join(', '))}</span>` : ''}
            ${v(e, 'Archive URL') ? `<a class="chip" href="${esc(v(e, 'Archive URL'))}" target="_blank" rel="noopener noreferrer" title="Aus dem Internet Archive übernommen">🏛️ aus dem Archiv</a>` : ''}
            ${IS_CHARS ? '' : ''}${(IS_CHARS ? catList(e) : []).map(c => { const pc = primaryCat(e), on = pc && pc.cat === c; return `<button class="chip cat${on ? ' primary' + (pc.manual ? '' : ' auto') : ''}" data-cat="${esc(c)}" title="${on ? (pc.manual ? 'Hauptbereich (bestätigt)' : 'Hauptbereich (automatisch – in der Bewertung bestätigen)') + ' · ' : ''}Alle aus diesem Bereich anzeigen">${on ? '★ ' : ''}${esc(deVal('Profession Category', c))}</button>`; }).join('')}
            ${tags.map(t => `<button class="chip tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}
          </div>
          ${profileStatus(e).startsWith('gone') ? `<div class="sec gone-box">⚠︎ <b>${esc(STATUS_LABEL[profileStatus(e)])}</b>${v(e, 'Deleted Since') ? ` <span class="muted">(festgestellt ${esc(fmtDate(v(e, 'Deleted Since')))})</span>` : ''}<br><span class="muted">Daten und Bilder bleiben erhalten; das rollierende Update fragt dieses Profil nicht mehr ab.${profileStatus(e) === 'gone' ? ' Bilder von Babepedia können nach und nach nicht mehr laden – eigene Bilder hochladen sichert sie.' : ''} Taucht das Profil wieder auf, wird der Status beim nächsten Holen automatisch zurückgesetzt.</span></div>` : ''}
          <div class="dx-cols">
            <div class="dx-col">
              ${scoreBox(e)}
              ${v(e, 'Notes') ? `<div class="sec"><h3>Notizen</h3><div class="notes">${esc(v(e, 'Notes'))}</div></div>` : ''}
            </div>
            <div class="dx-col">
              ${sec(GROUPS[0].title, GROUPS[0].fields)}
              ${sec(GROUPS[1].title, GROUPS[1].fields)}
              ${sec(GROUPS[3].title, GROUPS[3].fields)}
            </div>
          </div>
          ${imgs.length ? dxImgs(e, imgs.length, (() => {
            const cell = (u, i) => `<div class="img-cell" data-vw="${i}"><img src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-full="${esc(u)}" data-fallback="✕"${thumbUrl(R(u)) !== R(u) ? ` data-alts="${esc(R(u))}"` : ''}>${isLocal(u) ? '<span class="img-own" title="Eigenes Bild">📁</span>' : ''}${splitList(e['Own Image URLs']).includes(u) ? `<span class="img-own" title="Eigener Bild-Link">🔗</span><button class="img-del-btn" data-ownurl-rm="${esc(u)}" data-id="${esc(e._id)}" title="Eigenen Link entfernen">✕</button>` : ''}${IS_CHARS ? `<button class="img-kind-btn k-${imgKind(e, u)}" data-fan-toggle="${esc(u)}" data-id="${esc(e._id)}" title="Bildart wechseln (weiter zu: ${KIND_OF[nextKind(imgKind(e, u))].one})">${KIND_OF[imgKind(e, u)].short} ⇄</button>` : ''}<button class="img-cover-btn ${i === 0 ? 'on' : ''}" data-set-cover="${esc(u)}" data-id="${esc(e._id)}" title="${i === 0 ? 'Aktuelles Cover' : 'Als Cover verwenden'}">★</button>${isLocal(v(e, 'Cover')) && !isLocal(u) ? `<button class="img-alt-btn ${v(e, 'Cover Online') === u ? 'on' : ''}" data-cover-alt="${esc(u)}" data-id="${esc(e._id)}" title="${v(e, 'Cover Online') === u ? 'Ist der Online-Ersatz fürs Kachelbild – antippen zum Entfernen' : 'Als Online-Ersatz fürs Kachelbild (wird auf Geräten gezeigt, auf denen das eigene Kachelbild fehlt)'}">☁</button>` : ''}</div>`;
            const all = imgs.map((u, i) => [u, i]);
            if (!IS_CHARS) return `<div class="sec"><h3>Bilder (${imgs.length}) <button class="cover-chk ${coverChecked(e) ? 'on' : ''}" data-cover-chk="${esc(e._id)}" title="${coverElsewhere(e) ? 'Das geprüfte Kachelbild ist ein eigenes Bild, das nur auf einem anderen Gerät liegt' : 'Kachelbild als geprüft markieren / Markierung entfernen'}">${coverChecked(e) ? '✓ Kachelbild geprüft' : coverElsewhere(e) ? '📁 Kachelbild auf anderem Gerät geprüft' : coverState(e) === 'doubt' ? '⚠ Kachelbild neu prüfen' : '☐ Kachelbild geprüft'}</button></h3><div class="img-grid">${all.map(([u, i]) => cell(u, i)).join('')}</div></div>`;

            return `<div class="sec"><h3>Bilder (${imgs.length}) <button class="cover-chk ${coverChecked(e) ? 'on' : ''}" data-cover-chk="${esc(e._id)}" title="${coverElsewhere(e) ? 'Das geprüfte Kachelbild ist ein eigenes Bild, das nur auf einem anderen Gerät liegt' : 'Kachelbild als geprüft markieren / Markierung entfernen'}">${coverChecked(e) ? '✓ Kachelbild geprüft' : coverElsewhere(e) ? '📁 Kachelbild auf anderem Gerät geprüft' : coverState(e) === 'doubt' ? '⚠ Kachelbild neu prüfen' : '☐ Kachelbild geprüft'}</button></h3></div>`
              + IMG_KINDS.map(x => { const g = all.filter(([u]) => imgKind(e, u) === x.k); return g.length ? `<div class="sec img-sec"><h4>${x.title} (${g.length})</h4><div class="img-grid">${g.map(([u, i]) => cell(u, i)).join('')}</div></div>` : ''; }).join('');
          })()) : ''}
          ${folderSecHTML(e)}
        </div>
      </div>`);
    if (rankerPick && rankerPick.boId === e._id) decoratePick(e);
  }

  // kinds: Funktion Bild → Art (aus Eintrag oder Formular)
  const kindBtn = (r, kinds) => IS_CHARS && kinds ? `<button type="button" class="own-btn kind k-${kinds(r)}" data-own-kind title="Bildart wechseln (Offiziell → Szene → Fan → Unklar)">${KIND_OF[kinds(r)].tiny}</button>` : '';
  const kindCls = (r, kinds) => IS_CHARS && kinds && kinds(r) === 'unk' ? 'is-alt' : '';
  const formGet = (form) => (f) => { const h = form && form.elements.namedItem(f); return h ? h.value : ''; };
  const formKinds = (form) => IS_CHARS ? (u) => kindFromGet(formGet(form), u) : null;
  const entryKinds = (e) => IS_CHARS ? (u) => imgKind(e, u) : null;
  function setFormKind(form, r, k) {
    setKindOn(formGet(form), (f, val) => { const h = form.elements.namedItem(f); if (h) h.value = val; }, r, k); dirty = true;
  }
  const kindHiddenHTML = (e) => IS_CHARS ? IMG_KINDS.filter(x => x.field).map(x => `<input type="hidden" name="${x.field}" value="${esc(splitList(v(e, x.field)).join(', '))}">`).join('') : '';
  function primaryOptions(catStr, manual) {
    const cats = String(catStr || '').split(',').map(x => x.trim()).filter(Boolean);
    const auto = primaryOrder.find(c => cats.includes(c)) || cats[0] || '';
    const list = cats.slice(); if (manual && !list.includes(manual)) list.push(manual);
    return `<option value="">automatisch${auto ? ` (${esc(auto)})` : ''}</option>` + list.map(c => `<option value="${esc(c)}" ${c === manual ? 'selected' : ''}>${esc(c)}${cats.includes(c) ? '' : ' (passt nicht mehr zu Professions)'}</option>`).join('');
  }
  function ownItemsHTML(refs, cover, kinds) {
    return refs.map(r => `<div class="own-item ${r === cover ? 'is-cover' : ''} ${kindCls(r, kinds)}" data-ref="${esc(r)}">
      <img src="${esc(R(r))}" alt="" data-full="${esc(r)}">${kindBtn(r, kinds)}
      <button type="button" class="own-btn" data-own-cover title="${r === cover ? 'Ist Cover' : 'Als Cover'}">★</button>
      <button type="button" class="own-btn del" data-own-del title="Entfernen">✕</button></div>`).join('');
  }

  function ownUrlItemsHTML(urls, cover, kinds) {
    return urls.map(u => `<div class="own-item ${u === cover ? 'is-cover' : ''} ${kindCls(u, kinds)}" data-ref="${esc(u)}">
      <img src="${esc(thumbUrl(u))}" alt="" referrerpolicy="no-referrer" data-full="${esc(u)}" data-fallback="✕" title="${esc(u)}">${kindBtn(u, kinds)}
      <button type="button" class="own-btn" data-own-cover title="${u === cover ? 'Ist Cover' : 'Als Cover'}">★</button>
      <button type="button" class="own-btn del" data-own-del title="Link entfernen">✕</button></div>`).join('');
  }
  function fieldInput(f, e) {
    if (f === 'Cover') return '';
    if (f === 'Image Folder') {
      const names = folderIdx ? [...folderIdx.persons.values()].map(p => p.name).sort((a, b) => a.localeCompare(b, 'de')) : [];
      return `<div class="field"><label>Bilder-Ordner (PC)</label><input type="text" name="Image Folder" value="${esc(v(e, f))}" list="fd-names" autocomplete="off" placeholder="${folderIdx ? 'Ordner wählen' : 'Name des Unterordners'}">
        ${names.length ? `<datalist id="fd-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}
        <span class="hint">Unterordner im Hauptordner ${folderIdx ? `„${esc(folderIdx.root)}“` : '(oben 📁 wählen)'} – die Bilder bleiben auf dem PC</span></div>`;
    }
    if (f === 'Own Image URLs') {
      const urls = splitList(v(e, f));
      return `<div class="field wide own-field"><label>${IS_CHARS ? 'Bild-Links' : 'Eigene Bild-Links'}</label>
        <div class="unit-row"><input type="text" data-ownurl-in placeholder="Bild-Adresse einfügen (https://…) – mehrere mit Leerzeichen oder Komma" autocomplete="off" inputmode="url">${IS_CHARS ? `<select data-ownurl-kind title="Neue Links einordnen als">${IMG_KINDS.map(x => `<option value="${x.k}" ${x.k === 'unk' ? 'selected' : ''}>${x.one}</option>`).join('')}</select>` : ''}<button type="button" class="btn small" data-ownurl-add>Hinzufügen</button></div>
        <input type="hidden" name="Own Image URLs" value="${esc(urls.join(', '))}">
        ${kindHiddenHTML(e)}
        <div class="own-list" data-ownurl-list>${ownUrlItemsHTML(urls, v(e, 'Cover'), entryKinds(e))}</div>
        <span class="hint">${esc(HINTS[f])}</span></div>`;
    }
    if (f === 'Own Images') {
      const refs = splitList(v(e, 'Own Images'));
      return `<div class="field wide own-field"><label>${IS_CHARS ? 'Hochgeladene Bilder' : 'Eigene Bilder'}</label>
        <div class="own-drop" data-own-drop>Bilder hierher ziehen oder <button type="button" class="btn small" data-own-pick>Dateien auswählen…</button></div>
        <input type="file" accept="image/*" multiple hidden data-own-file>
        <input type="hidden" name="Own Images" value="${esc(refs.join(', '))}">
        <input type="hidden" name="Cover" value="${esc(v(e, 'Cover'))}">
        <div class="own-list" data-own-list>${ownItemsHTML(refs, v(e, 'Cover'), entryKinds(e))}</div>
        <span class="hint">Werden verkleinert nur in diesem Browser gespeichert (nicht im Repo). Im JSON-Backup sind sie enthalten.</span></div>`;
    }
    if (f === 'Profession Category') {
      return `<div class="field"><label>${esc(f)}</label><input type="text" value="${esc(v(e, f))}" readonly tabindex="-1" class="ro" data-derived="cat"><span class="hint">wird automatisch aus Professions gebildet</span></div>
        <div class="field"><label for="fld-primary">Hauptbereich</label><select name="Primary Category" id="fld-primary" data-primary-sel>${primaryOptions(v(e, 'Profession Category'), v(e, 'Primary Category'))}</select><span class="hint">automatisch nach deiner Rangfolge (Ansicht anpassen), außer du wählst selbst</span></div>`;
    }
    if (f === 'Measurements') {
      const id = 'fld-' + ALL_FIELDS.indexOf(f), val = v(e, f), inch = measInches(val);
      return `<div class="field"><label for="${id}">Measurements</label>
        <div class="unit-row"><input type="text" name="Measurements" id="${id}" value="${esc(val)}" placeholder="xx-xx-xx" inputmode="decimal" autocomplete="off">
        <select name="Measurements-unit" aria-label="Einheit"><option value="cm">cm</option><option value="in">inch</option></select></div>
        <span class="hint" data-meas-hint>${esc(HINTS[f])}${inch ? ` · ≈ ${inch} in` : ''}</span></div>`;
    }
    const t = TYPES[f];
    const id = 'fld-' + ALL_FIELDS.indexOf(f);
    const val = v(e, f);
    const name = `name="${esc(f)}" id="${id}"`;
    const hint = HINTS[f] ? `<span class="hint">${esc(HINTS[f])}</span>` : '';
    if (t === 'bool') {
      return `<div class="field check"><input type="checkbox" ${name} ${isTrue(val) ? 'checked' : ''}><label for="${id}">${esc(lab(f))}</label>${hint}</div>`;
    }
    let input;
    if (Array.isArray(t)) {
      const opts = t.includes(val) ? t : [...t, val];
      input = `<select ${name}>${opts.map(o => `<option value="${esc(o)}" ${o === val ? 'selected' : ''}>${esc(o ? deVal(f, o) : '–')}</option>`).join('')}</select>`;
    } else if (t === 'date') {
      input = `<input type="date" ${name} value="${esc(ddToIso(val))}">`;
    } else if (t === 'num') {
      input = `<input type="number" ${f === 'My Rating' ? 'min="1" max="10" step="1"' : 'step="any"'} ${name} value="${esc(val)}" ${f === 'Score' ? 'readonly' : ''}>`;
    } else if (t === 'score') {
      input = `<input type="number" min="1" max="5" step="${f === 'Sympathy Score' ? 1 : 0.5}" ${name} value="${esc(val)}">`;
    } else if (t === 'area') {
      input = `<textarea ${name}>${esc(val)}</textarea>`;
    } else {
      const type = /URL|Link|Website|Instagram|Twitter|TikTok|YouTube|Twitch|Reddit|IMDb|OnlyFans|Fansly|Thronly/.test(f) ? 'url' : 'text';
      const sug = IS_CHARS && ['Universe', 'Origin', 'Species', 'Voice Actor', 'Actress'].includes(f)
        ? [...new Set(entries.map(x => v(x, f)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')) : null;
      input = `<input type="${type}" ${name} value="${esc(val)}" ${f === 'Name' ? 'required' : ''}${sug ? ` list="dl-${id}" autocomplete="off"` : ''}>${sug ? `<datalist id="dl-${id}">${sug.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
    }
    const wide = t === 'area' || f === 'Notes' || (IS_CHARS && f === 'Wiki URL') ? ' wide' : '';
    if (IMAGE_FIELDS.includes(f)) {
      return `<div class="field${wide}"><label for="${id}">${esc(f)}</label>${input}${hint}<div class="img-prev" data-prev-for="${esc(f)}">${previewHTML(val)}</div></div>`;
    }
    return `<div class="field${wide}"><label for="${id}">${esc(lab(f))}${f === 'Name' ? ' *' : ''}</label>${input}${hint}</div>`;
  }

  function showForm(id) {
    const isNew = !id;
    const e = isNew ? { Tattoos: 'n/a', Piercings: 'n/a', 'Exact Birthdate': 'true', Favorite: 'false' } : byId(id);
    if (!e) return;
    const order = [GROUPS[2], GROUPS[0], GROUPS[1], GROUPS[4], GROUPS[5], GROUPS[3]];
    openModal(`
      <div class="modal-head">
        <h2>${isNew ? 'Neuer Eintrag' : esc(v(e, 'Name')) + ' bearbeiten'}</h2>
        <div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div>
      </div>
      <form class="form" id="entry-form" data-id="${esc(id || '')}" novalidate>
        ${order.map(g => `<fieldset><legend>${g.title}</legend><div class="fields">${g.fields.map(f => fieldInput(f, e)).join('')}</div></fieldset>`).join('')}
      </form>
      <div class="form-foot">
        <button class="btn" data-action="${isNew ? 'close' : 'cancel-edit'}" data-id="${esc(id || '')}">Abbrechen</button>
        <button class="btn primary" data-action="save">${isNew ? 'Anlegen' : 'Speichern'}</button>
      </div>`);
    const form = $('#entry-form');
    form.addEventListener('change', (ev) => { if (ev.target.name === 'Measurements-unit') form.dispatchEvent(new Event('input', { bubbles: true })); });
    form.addEventListener('input', (ev) => {
      dirty = true;
      if (ev.target === form || ev.target.name === 'Measurements') {
        const inp = form.elements.namedItem('Measurements'), unit = form.elements.namedItem('Measurements-unit').value;
        const hintEl = $('[data-meas-hint]', form), p = parseMeas(inp.value);
        if (!inp.value.trim()) hintEl.textContent = HINTS.Measurements;
        else if (!p) hintEl.textContent = 'Format: xx-xx-xx';
        else if (unit === 'in') hintEl.textContent = `wird gespeichert als ${measToCm(inp.value, 'in')} cm`;
        else hintEl.textContent = `≈ ${measInches(measToCm(inp.value, 'cm'))} in`;
      }
      if (ev.target.name === 'Professions') { const ro = $('[data-derived="cat"]', form); if (ro) ro.value = professionCategories(ev.target.value); const ps = $('[data-primary-sel]', form); if (ps) { const cur = ps.value; ps.innerHTML = primaryOptions(ro ? ro.value : '', cur); } }
      const box = $(`[data-prev-for="${CSS.escape(ev.target.name || '')}"]`, form);
      if (box) box.innerHTML = previewHTML(ev.target.value);
    });
    form.addEventListener('submit', (ev) => { ev.preventDefault(); saveForm(); });
    bindOwnImages(form);
    bindOwnUrls(form);
    $('[name="Name"]', form).focus();
  }

  // Im Formular neu hochgeladene Bilder; werden verworfen, wenn nicht gespeichert wird
  let formUploads = new Set();
  function discardFormUploads() {
    if (!formUploads.size) return;
    const refs = [...formUploads]; formUploads = new Set();
    deleteLocalImages(refs);
  }
  function bindOwnUrls(form) {
    const list = $('[data-ownurl-list]', form), hidden = form.elements.namedItem('Own Image URLs'), inp = $('[data-ownurl-in]', form);
    if (!list || !hidden) return;
    const coverIn = () => form.elements.namedItem('Cover');
    const urls = () => splitList(hidden.value);
    const redraw = (arr) => { hidden.value = arr.join(', '); list.innerHTML = ownUrlItemsHTML(arr, coverIn() ? coverIn().value : '', formKinds(form)); dirty = true; };
    const add = () => {
      const neu = inp.value.split(/[\s,]+/).map(x => x.trim()).filter(x => /^https?:\/\//i.test(x));
      if (!neu.length) { if (inp.value.trim()) toast('Bitte eine Adresse mit http(s):// einfügen.', 'err'); return; }
      const ks = $('[data-ownurl-kind]', form);
      if (ks) neu.forEach(u => setFormKind(form, u, ks.value));
      redraw([...new Set([...urls(), ...neu])]); inp.value = '';
    };
    $('[data-ownurl-add]', form).addEventListener('click', add);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } });
    inp.addEventListener('paste', () => setTimeout(add, 0));
    list.addEventListener('click', (ev) => {
      const item = ev.target.closest('.own-item'); if (!item) return;
      const u = item.dataset.ref, cv = coverIn();
      if (ev.target.closest('[data-own-del]')) { if (cv && cv.value === u) cv.value = ''; if (IS_CHARS) setFormKind(form, u, 'unk'); redraw(urls().filter(x => x !== u)); }
      else if (ev.target.closest('[data-own-cover]') && cv) { cv.value = cv.value === u ? '' : u; redraw(urls()); }
      else if (ev.target.closest('[data-own-kind]')) { setFormKind(form, u, nextKind(formKinds(form)(u))); redraw(urls()); }
    });
  }
  function bindOwnImages(form) {
    const list = $('[data-own-list]', form), hidden = form.elements.namedItem('Own Images'), coverIn = form.elements.namedItem('Cover');
    const fileIn = $('[data-own-file]', form), drop = $('[data-own-drop]', form);
    const refs = () => splitList(hidden.value);
    const redraw = (arr) => { hidden.value = arr.join(', '); list.innerHTML = ownItemsHTML(arr, coverIn.value, formKinds(form)); dirty = true; };
    async function add(files) {
      const imgsIn = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
      if (!imgsIn.length) { toast('Keine Bilddateien gefunden.', 'err'); return; }
      drop.classList.add('busy'); drop.dataset.label = `Speichere ${imgsIn.length} Bild(er)…`;
      const arr = refs();
      for (const f of imgsIn) {
        try { const r = await storeLocalImage(f); formUploads.add(r); arr.push(r); redraw(arr); }
        catch (err) { toast(err.message || String(err), 'err'); }
      }
      drop.classList.remove('busy');
    }
    $('[data-own-pick]', form).addEventListener('click', () => fileIn.click());
    fileIn.addEventListener('change', () => { add(fileIn.files); fileIn.value = ''; });
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, (ev) => { ev.preventDefault(); ev.stopPropagation(); drop.classList.add('over'); }));
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (ev) => { ev.preventDefault(); ev.stopPropagation(); drop.classList.remove('over'); add(ev.dataTransfer.files); });
    list.addEventListener('click', (ev) => {
      const item = ev.target.closest('.own-item'); if (!item) return;
      const r = item.dataset.ref;
      if (ev.target.closest('[data-own-del]')) {
        if (coverIn.value === r) coverIn.value = '';
        if (IS_CHARS) setFormKind(form, r, 'unk');
        redraw(refs().filter(x => x !== r));
      } else if (ev.target.closest('[data-own-kind]')) {
        setFormKind(form, r, nextKind(formKinds(form)(r))); redraw(refs());
      } else if (ev.target.closest('[data-own-cover]')) {
        coverIn.value = coverIn.value === r ? '' : r;
        redraw(refs());
      }
    });
  }

  function saveForm() {
    const form = $('#entry-form');
    const id = form.dataset.id;
    const data = {};
    for (const f of ALL_FIELDS) {
      const el = form.elements.namedItem(f);
      if (!el) continue;
      if (TYPES[f] === 'bool') data[f] = el.checked ? 'true' : 'false';
      else if (TYPES[f] === 'date') data[f] = isoToDd(el.value);
      else data[f] = el.value.trim();
    }
    if (IS_CHARS) data._imgKinds = 1;   // Bildarten im Formular gesetzt -> keine Umstellung mehr
    if (data.Measurements) data.Measurements = measToCm(data.Measurements, form.elements.namedItem('Measurements-unit').value);
    data['Profession Category'] = professionCategories(data.Professions);
    if (!data.Name) { toast('Bitte einen Namen eingeben.', 'err'); $('[name="Name"]', form).focus(); return; }

    const dupe = entries.find(x => x._id !== id && keyOf(x) === keyOf(data));
    if (dupe && !confirm(`Es gibt bereits einen Eintrag „${dupe.Name}“ mit derselben Profil-URL bzw. demselben Namen. Trotzdem speichern?`)) return;

    const now = Date.now();
    const kept = new Set(splitList(data['Own Images']));
    const before = id ? splitList(v(byId(id), 'Own Images')) : [];
    const removed = [...before, ...formUploads].filter(r => !kept.has(r));
    formUploads = new Set();
    if (removed.length) deleteLocalImages(removed);
    if (id) {
      const e = byId(id);
      Object.assign(e, data, { _updated: now });
      delete e._quick;
    } else {
      entries.push({ _id: uid(), _created: now, _updated: now, ...data });
    }
    saveQuiet(); refreshFilters(); render();
    dirty = false;
    const target = id || entries[entries.length - 1]._id;
    showDetail(target);
    toast(id ? 'Gespeichert.' : 'Eintrag angelegt.', 'ok');
  }

  // ---------- Charaktere: schnell hintereinander anlegen (nur Name + Universum, Rest später) ----------
  function showQuickAdd() {
    const unis = [...new Set(entries.map(x => v(x, 'Universe')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
    openModal(`
      <div class="modal-head"><h2>Schnell anlegen</h2><div class="actions">
        <button class="btn small" data-action="new-full" title="Neuer Eintrag mit allen Feldern">Ausführliches Formular</button>
        <button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <form class="qa" id="qa-form" autocomplete="off" novalidate>
        <p class="qa-help">Name und Universum eintragen, <kbd>Enter</kbd> – der Eintrag ist gespeichert und es geht direkt mit dem nächsten weiter. Das Universum bleibt stehen. Später ausfüllen: <b>📝 Zu erledigen → Schnell angelegt</b>.</p>
        <div class="qa-row">
          <label class="qa-f"><span>Name *</span><input name="Name" required></label>
          <label class="qa-f"><span>Universum</span><input name="Universe" list="qa-unis"></label>
          <button class="btn primary" type="submit">＋ Anlegen</button>
        </div>
        <datalist id="qa-unis">${unis.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
        <div class="qa-msg" aria-live="polite"></div>
        <ul class="qa-list"></ul>
      </form>`);
    const form = $('#qa-form', modal), nameIn = form.elements.Name, uniIn = form.elements.Universe, msg = $('.qa-msg', form), list = $('.qa-list', form);
    const made = [];
    let dupeOk = '';
    // Felder, bei denen alle Einträge desselben Universums übereinstimmen, gleich mit übernehmen
    const COPY = ['Medium', 'Style', 'Origin'];
    const inherit = (uni) => {
      const same = entries.filter(x => v(x, 'Universe').toLowerCase() === uni.toLowerCase());
      const out = {};
      if (!uni || !same.length) return out;
      for (const f of COPY) { const vals = [...new Set(same.map(x => v(x, f)))]; if (vals.length === 1 && vals[0]) out[f] = vals[0]; }
      return out;
    };
    const drawList = () => {
      list.innerHTML = made.map(id => { const e = byId(id); if (!e) return '';
        return `<li><span class="qa-n">${esc(v(e, 'Name'))}</span><span class="qa-u">${esc(v(e, 'Universe') || '–')}</span>${COPY.filter(f => v(e, f)).length ? `<span class="qa-x" title="aus anderen Einträgen dieses Universums übernommen">${esc(COPY.map(f => v(e, f)).filter(Boolean).join(' · '))}</span>` : ''}
          <button type="button" class="btn small" data-qa-edit="${esc(id)}" title="Jetzt ausführlich bearbeiten">Bearbeiten</button>
          <button type="button" class="btn small ghost" data-qa-undo="${esc(id)}" title="Wieder entfernen">✕</button></li>`; }).join('');
      $('h2', modal).textContent = made.length ? `Schnell anlegen · ${made.length} neu` : 'Schnell anlegen';
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = nameIn.value.trim(), uni = uniIn.value.trim();
      if (!name) { nameIn.focus(); return; }
      const data = { Name: name, Universe: uni };
      const dupe = entries.find(x => keyOf(x) === keyOf(data));
      if (dupe && dupeOk !== keyOf(data)) {
        dupeOk = keyOf(data);
        msg.className = 'qa-msg warn'; msg.textContent = `„${dupe.Name}“${uni ? ` (${uni})` : ''} gibt es schon – nochmal Enter legt trotzdem einen weiteren an.`;
        nameIn.focus(); return;
      }
      dupeOk = '';
      const now = Date.now();
      const e = { _id: uid(), _created: now, _updated: now, Favorite: 'false', _imgKinds: 1, _quick: 1, ...inherit(uni), ...data };
      if (!uni) delete e.Universe;
      entries.push(e); made.unshift(e._id);
      saveQuiet(); refreshFilters(); render();
      msg.className = 'qa-msg ok'; msg.textContent = `„${name}“ angelegt.`;
      nameIn.value = ''; nameIn.focus(); drawList();
    });
    form.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const ed = ev.target.closest('[data-qa-edit]'), un = ev.target.closest('[data-qa-undo]');
      if (ed) { showForm(ed.dataset.qaEdit); return; }
      if (un) {
        const id = un.dataset.qaUndo, e = byId(id);
        entries = entries.filter(x => x._id !== id); made.splice(made.indexOf(id), 1);
        saveQuiet(); refreshFilters(); render(); drawList();
        msg.className = 'qa-msg'; msg.textContent = e ? `„${v(e, 'Name')}“ wieder entfernt.` : '';
        nameIn.focus();
      }
    });
    setTimeout(() => nameIn.focus(), 30);
  }

  function showHelp() {
    openModal(`
      <div class="modal-head"><h2>Anleitung</h2><div class="actions"><button class="x" data-action="close">×</button></div></div>
      <div class="help">
        <h3>Profile von Babepedia übernehmen</h3>
        <ol>
          <li>Installiere das Userscript <code>babepedia-organizer.user.js</code> in Tampermonkey.</li>
          <li>Auf einer Profilseite auf <strong>➕ Add</strong> klicken, auf einer Listenseite auf <strong>🚀 Auto Fetch All</strong>.</li>
          <li>Dieses Tool öffnen (Button <strong>🗂️ Tool öffnen</strong>) – gesammelte Profile werden automatisch übernommen.</li>
        </ol>
        <p>Bereits vorhandene Einträge werden anhand der Profil-URL erkannt und aktualisiert. Deine eigenen Felder (Favorit, Kategorien-Bewertung, Tags, Notizen) bleiben dabei erhalten.</p>
        <h3>Ohne Userscript</h3>
        <p>Über <em>Daten → Importieren</em> kannst du die CSV-Datei deines alten Skripts oder ein JSON-Backup einlesen.</p>
        <h3>Wo liegen die Daten?</h3>
        <p>Nur in diesem Browser (IndexedDB). Mach regelmäßig ein Backup über <em>Daten → Backup exportieren</em> – damit kannst du auch auf ein anderes Gerät umziehen.</p>
        <p id="storage-info" class="muted"></p>
        <h3>Bilder</h3>
        <p>Bilder werden nur verlinkt, nicht gespeichert. Wenn ein Bild nicht lädt, erscheinen die Initialen. Du kannst jederzeit eigene Bild-URLs eintragen.</p>
      </div>`);
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(({ usage, quota }) => {
        const mb = (x) => (x / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB';
        const el = $('#storage-info');
        if (el) el.textContent = `Belegt: ${mb(usage || 0)} von ${mb(quota || 0)} verfügbarem Speicher (${entries.length} Einträge).`;
      }).catch(() => {});
    }
  }

  // ---------- Blättern ----------
  // Detail: ‹ › / Pfeiltasten / Wischen wechseln zum vorherigen/nächsten Eintrag der aktuellen Liste.
  function detailStep(dir) {
    const det = $('[data-detail]', modal); if (!det) return;
    const i = shown.findIndex(x => x._id === det.dataset.detail);
    const n = shown[i + dir]; if (i < 0 || !n) return;
    showDetail(n._id);
    modal.classList.remove('slide-l', 'slide-r'); void modal.offsetWidth; modal.classList.add(dir > 0 ? 'slide-l' : 'slide-r');
  }

  // Bild-Betrachter: alle Bilder eines Eintrags; am Ende geht es mit dem nächsten Eintrag der Liste weiter.
  // Bedienung: ‹ › / Pfeiltasten / seitlich wischen = Bilder, ↑ ↓ / Knöpfe / nach oben wischen = Eintrag,
  // nach unten wischen / Esc = schließen, Doppeltipp = Zoom.
  let viewer = null;
  function openViewer(id, idx = 0) {
    let ids = shown.map(x => x._id);
    if (!ids.includes(id)) ids = [id];
    const el = document.createElement('div');
    el.className = 'viewer';
    el.innerHTML = `
      <div class="vw-top">
        <button class="vw-name" title="Details anzeigen"></button>
        <span class="vw-count"></span>
        <button class="vw-cover" title="Dieses Bild als Kachelbild (Cover) verwenden (K)">★ Als Kachelbild</button>
        <button class="vw-x" aria-label="Schließen">×</button>
      </div>
      <div class="vw-stage"><img alt="" referrerpolicy="no-referrer" draggable="false"><div class="vw-err" hidden>Bild lässt sich nicht laden</div></div>
      <button class="vw-arrow prev" aria-label="Vorheriges Bild">‹</button>
      <button class="vw-arrow next" aria-label="Nächstes Bild">›</button>
      <div class="vw-bottom">
        <button class="btn small" data-vwe="-1" title="Vorheriger Eintrag (↑)">⏮<span class="lbl"> Eintrag</span></button>
        <div class="vw-dots"></div>
        <button class="btn small" data-vwe="1" title="Nächster Eintrag (↓)"><span class="lbl">Eintrag </span>⏭</button>
      </div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    viewer = { el, ids, ei: ids.indexOf(id), ii: idx, imgs: [] };
    viewerLoad(true);

    el.addEventListener('click', (ev) => {
      const t = ev.target;
      if (t.closest('.vw-x')) return closeViewer();
      if (t.closest('.vw-cover')) return viewerSetCover();
      if (t.closest('.vw-arrow.prev')) return viewerStep(-1);
      if (t.closest('.vw-arrow.next')) return viewerStep(1);
      const eb = t.closest('[data-vwe]'); if (eb) return viewerEntry(Number(eb.dataset.vwe));
      const dot = t.closest('[data-dot]'); if (dot) { viewer.ii = Number(dot.dataset.dot); return viewerShow(); }
      if (t.closest('.vw-name')) { const id = viewer.ids[viewer.ei]; closeViewer(); showDetail(id); return; }
      if (t === el || t.classList.contains('vw-stage')) closeViewer();
    });
    el.addEventListener('dblclick', (ev) => { if (ev.target.tagName === 'IMG') toggleZoom(ev); });

    // Wischen
    let sx = 0, sy = 0, st = 0, multi = false, lastTap = 0;
    const img = $('.vw-stage img', el);
    el.addEventListener('touchstart', (ev) => {
      multi = ev.touches.length > 1; if (multi) return;
      sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; st = Date.now();
    }, { passive: true });
    el.addEventListener('touchmove', (ev) => {
      if (multi || ev.touches.length > 1 || el.classList.contains('zoom')) { multi = multi || ev.touches.length > 1; return; }
      const dx = ev.touches[0].clientX - sx, dy = ev.touches[0].clientY - sy;
      img.style.transition = 'none';
      img.style.transform = Math.abs(dx) > Math.abs(dy) ? `translateX(${dx}px)` : `translateY(${dy}px)`;
      img.style.opacity = Math.abs(dy) > Math.abs(dx) ? String(Math.max(0.3, 1 - Math.abs(dy) / 500)) : '1';
    }, { passive: true });
    el.addEventListener('touchend', (ev) => {
      img.style.transition = ''; img.style.transform = ''; img.style.opacity = '';
      if (multi || el.classList.contains('zoom')) { if (ev.touches.length === 0) multi = false; return; }
      const tch = ev.changedTouches[0], dx = tch.clientX - sx, dy = tch.clientY - sy, fast = Date.now() - st < 300;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax < 10 && ay < 10) {        // Tipp: Doppeltipp = Zoom
        if (ev.target.tagName === 'IMG' && Date.now() - lastTap < 300) { toggleZoom({ clientX: tch.clientX, clientY: tch.clientY }); lastTap = 0; ev.preventDefault(); }
        else lastTap = Date.now();
        return;
      }
      if (ax > ay && (ax > 60 || (fast && ax > 30))) viewerStep(dx < 0 ? 1 : -1);
      else if (ay > ax && (ay > 90 || (fast && ay > 40))) { if (dy > 0) closeViewer(); else viewerEntry(1); }
    });
  }
  function toggleZoom(ev) {
    const el = viewer && viewer.el; if (!el) return;
    const stage = $('.vw-stage', el), img = $('img', stage);
    const on = el.classList.toggle('zoom');
    if (on) {
      const r = img.getBoundingClientRect();
      const fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
      requestAnimationFrame(() => { stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2; stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2; });
    }
  }
  function viewerLoad(keepIdx, atEnd) {
    // aktuellen Eintrag laden; Einträge ohne Bilder in Blätterrichtung überspringen
    const v0 = viewer, dir = v0.dir || 1, start = v0.ei;
    for (;;) {
      const e = byId(v0.ids[v0.ei]);
      v0.imgs = e ? images(e) : [];
      if (v0.imgs.length) break;
      const nx = v0.ei + dir;
      if (nx < 0 || nx >= v0.ids.length) { if (start !== v0.ei) { v0.ei = start; v0.imgs = images(byId(v0.ids[start])) || []; } break; }
      v0.ei = nx;
    }
    if (!keepIdx) v0.ii = atEnd ? v0.imgs.length - 1 : 0;
    v0.ii = Math.max(0, Math.min(v0.ii, v0.imgs.length - 1));
    viewerShow();
  }
  function viewerShow() {
    const { el, ids, ei, ii, imgs } = viewer;
    const e = byId(ids[ei]);
    $('.vw-name', el).textContent = e ? (isTrue(e.Favorite) ? '♥ ' : '') + v(e, 'Name') : '';
    $('.vw-count', el).textContent = (imgs.length ? `Bild ${ii + 1} / ${imgs.length}${IS_CHARS ? ' · ' + KIND_OF[imgKind(byId(ids[ei]), imgs[ii])].one : ''}` : 'keine Bilder') + (ids.length > 1 ? ` · Eintrag ${ei + 1} / ${ids.length}` : '');
    const img = $('.vw-stage img', el), err = $('.vw-err', el);
    el.classList.remove('zoom');
    err.hidden = true; img.hidden = !imgs.length;
    if (imgs.length) {
      const full = R(imgs[ii]), alts = [full, thumbUrl(full)].filter((x, i, a) => x && a.indexOf(x) === i);
      let k = 0;
      img.onerror = () => { if (++k < alts.length) img.src = alts[k]; else { img.hidden = true; err.hidden = false; } };
      img.onload = () => { img.hidden = false; };
      img.src = alts[0];
      // Nachbarn vorladen
      [imgs[ii + 1], imgs[ii - 1]].filter(Boolean).forEach(u => { const p = new Image(); p.referrerPolicy = 'no-referrer'; p.src = R(u); });
    }
    const cb = $('.vw-cover', el), isCover = imgs.length && imgs[ii] === imgs[0];
    cb.hidden = !imgs.length;
    const ve = byId(viewer.ids[viewer.ei]);
    cb.classList.toggle('on', !!isCover);
    cb.classList.toggle('checked', !!isCover && coverChecked(ve));
    cb.textContent = coverBtnText(ve, isCover);
    cb.title = isCover ? 'Kachelbild als geprüft markieren / Markierung entfernen (K)' : 'Dieses Bild als Kachelbild verwenden (K)';
    $('.vw-dots', el).innerHTML = imgs.length > 1 && imgs.length <= 30 ? imgs.map((_, i) => `<button data-dot="${i}" class="${i === ii ? 'on' : ''}" aria-label="Bild ${i + 1}"></button>`).join('') : '';
    const last = ids.length === 1 && ii === imgs.length - 1, first = ids.length === 1 && ii === 0;
    $('.vw-arrow.prev', el).disabled = first; $('.vw-arrow.next', el).disabled = last;
    $$('[data-vwe]', el).forEach(b => { b.hidden = ids.length < 2; b.disabled = (b.dataset.vwe === '-1' ? ei === 0 : ei === ids.length - 1); });
  }
  // Eigene Bilder liegen nur auf dem Gerät, auf dem sie hochgeladen wurden. Ist das Kachelbild so ein Bild und fehlt hier,
  // gilt „geprüft“ auf diesem Gerät nicht für das Ersatzbild.
  const coverMissingHere = (e) => { const c = v(e, 'Cover'); return !!c && isLocal(c) && !localUrls.has(localId(c)); };
  // Geprüftes Kachelbild weggefallen (Adresse nicht mehr unter den Bildern, z. B. nach einem Babepedia-Update)
  const coverGone = (e) => { const c = v(e, 'Cover'); if (!c || isLocal(c)) return false; const imgs = images(e); return !imgs.includes(c); };
  // In dieser Sitzung beobachtet: Kachelbild lädt nicht mehr oder hat andere Maße als beim Prüfen
  const coverDoubt = new Set();
  function coverState(e) {
    if (!isTrue(e && e['Cover Checked'])) return 'none';
    if (coverMissingHere(e)) return coverAlt(e) ? 'alt' : 'elsewhere';
    if (coverGone(e) || coverDoubt.has(e._id)) return 'doubt';
    return 'ok';
  }
  const coverChecked = (e) => { const st = coverState(e); return st === 'ok' || st === 'alt'; };
  const coverElsewhere = (e) => coverState(e) === 'elsewhere';
  function setCoverRibbon(id) {
    const card = document.querySelector(`#main .card[data-id="${CSS.escape(id)}"] .img`), e = byId(id);
    if (!card || !e) return;
    const old = card.querySelector('.cover-ok'); if (old) old.remove();
    card.insertAdjacentHTML('afterbegin', coverRibbonHTML(e));
  }
  function coverRibbonHTML(e) {
    if (!ui.cardBadges.includes('cover')) return '';
    const st = coverState(e);
    if (st === 'ok') return '<div class="cover-ok" title="Kachelbild geprüft"><span>✓ Bild</span></div>';
    if (st === 'alt') return '<div class="cover-ok alt" title="Geprüftes Kachelbild ist ein eigenes Bild auf einem anderen Gerät – hier wird der gewählte Online-Ersatz gezeigt"><span>✓ Ersatz</span></div>';
    if (st === 'elsewhere') return '<div class="cover-ok far" title="Geprüftes Kachelbild ist ein eigenes Bild auf einem anderen Gerät – hier wird ein Ersatzbild gezeigt"><span>📁 anderes Gerät</span></div>';
    if (st === 'doubt') return `<div class="cover-ok doubt" title="${coverGone(e) ? 'Das geprüfte Kachelbild gibt es nicht mehr – jetzt wird ein anderes Bild gezeigt' : 'Das geprüfte Kachelbild lädt nicht mehr oder hat sich verändert'} – bitte neu prüfen (K)"><span>⚠ Bild prüfen</span></div>`;
    return '';
  }
  // Kachelbild: anderes Bild → als Kachelbild setzen und als geprüft markieren; aktuelles Kachelbild → „geprüft“ umschalten
  // Detailansicht (auch hinter dem Vollbild-Betrachter) neu zeichnen, wenn sie diesen Eintrag zeigt
  function refreshDetailOf(id) {
    const det = !overlay.hidden && $('[data-detail]', modal);
    if (det && det.dataset.detail === id && !dirty) { const sy = modal.scrollTop; showDetail(id); modal.scrollTop = sy; }
  }
  function coverAction(e, u) {
    if (!e) return false;
    const imgs = images(e);
    if (coverMissingHere(e)) {
      if (!u || u === imgs[0]) { toast('Das Kachelbild ist ein eigenes Bild, das nur auf einem anderen Gerät liegt – dort prüfen oder hier ein anderes Bild wählen.'); return false; }
      if (!confirm('Das Kachelbild ist ein eigenes Bild von einem anderen Gerät (hier nicht vorhanden).\nStattdessen dieses Bild als Kachelbild setzen? Das gilt dann auf allen Geräten.')) return false;
    }
    if (u && imgs.length && u !== imgs[0]) {
      keepOnlineAsAlt(e, u);
      e.Cover = u; e['Cover Checked'] = 'true'; e._coverSize = ''; e._updated = Date.now(); coverDoubt.delete(e._id);
      saveQuiet(); refreshItem(e._id); refreshDetailOf(e._id); toast('Kachelbild gesetzt und als geprüft markiert.', 'ok');
      return true;
    }
    const on = coverState(e) === 'doubt' || !isTrue(e['Cover Checked']);
    e['Cover Checked'] = on ? 'true' : 'false'; e._updated = Date.now();
    if (on) { if (imgs[0]) e.Cover = imgs[0]; e._coverSize = ''; coverDoubt.delete(e._id); }   // genau dieses Bild festhalten
    saveQuiet(); refreshItem(e._id); refreshDetailOf(e._id); toast(on ? 'Kachelbild als geprüft markiert.' : 'Markierung „Kachelbild geprüft“ entfernt.', 'ok');
    return false;
  }
  const coverBtnText = (e, isCover) => !isCover ? '☆ Als Kachelbild' : coverAlt(e) && coverMissingHere(e) ? '☁ Online-Ersatz (Kachelbild auf anderem Gerät)' : coverMissingHere(e) ? '📁 Kachelbild nur auf anderem Gerät' : coverChecked(e) ? '✓ Kachelbild geprüft' : coverState(e) === 'doubt' ? '⚠ Kachelbild geändert – passt?' : '★ Kachelbild – passt?';
  function viewerSetCover() {
    if (!viewer) return;
    const e = byId(viewer.ids[viewer.ei]), u = viewer.imgs[viewer.ii];
    if (!e || !u) return;
    if (coverAction(e, u)) { viewer.imgs = images(e); viewer.ii = Math.max(0, viewer.imgs.indexOf(u)); }   // Cover steht jetzt vorne
    viewerShow();
  }
  function viewerStep(dir) {
    if (!viewer) return;
    const nx = viewer.ii + dir;
    if (nx >= 0 && nx < viewer.imgs.length) { viewer.ii = nx; return viewerShow(); }
    viewerEntry(dir, true);
  }
  function viewerEntry(dir, edge) {
    if (!viewer || viewer.ids.length < 2) return;
    const ne = viewer.ei + dir;
    if (ne < 0 || ne >= viewer.ids.length) { toast(dir > 0 ? 'Ende der Liste' : 'Anfang der Liste'); return; }
    viewer.ei = ne; viewer.dir = dir;
    viewerLoad(false, edge && dir < 0);
  }
  function closeViewer() {
    if (!viewer) return;
    const id = viewer.ids[viewer.ei];
    viewer.el.remove(); viewer = null;
    // Detail im Hintergrund auf den zuletzt angesehenen Eintrag bringen
    const det = !overlay.hidden && $('[data-detail]', modal);
    if (det) { const sy = modal.scrollTop; showDetail(id); if (det.dataset.detail === id) modal.scrollTop = sy; }   // immer neu zeichnen: Kachelbild/Prüfung kann sich geändert haben
    if (overlay.hidden) document.body.style.overflow = '';
  }
  function browseImages() {
    if (!shown.length) { toast('Keine Einträge in der Liste.'); return; }
    openViewer(shown[0]._id, 0);
  }

  // ---------- ▶ Diashow ----------
  // Spielt die Bilder der aktuellen Liste automatisch ab. Einstellungen werden pro Gerät gemerkt (ui.slide).
  const SLIDE_DEF = { sec: 5, per: 'all', perN: 3, order: 'list', mixImgs: false, trans: 'fade', fade: 0.8, kb: true, fit: 'contain', blurBg: true,
    info: true, infoNote: true, bar: true, loop: true, fullscreen: true, coverFirst: true, onlyChecked: false };
  let slide = null;
  // Bildarten für die Diashow (alte Einstellung 'kind': all/off/fan wird übernommen)
  const slideKinds = (c) => Array.isArray(c.kinds) ? c.kinds.map(k => k === 'cos' ? 'unk' : k).filter((k, i, a) => KIND_OF[k] && a.indexOf(k) === i) : c.kind === 'off' ? ['off'] : c.kind === 'fan' ? ['fan'] : IMG_KINDS.map(x => x.k);
  function showSlideSettings() {
    if (!shown.length) { toast('Keine Einträge in der Liste.'); return; }
    const c = Object.assign({}, SLIDE_DEF, ui.slide || {});
    const opt = (name, val, label, cur) => `<label class="chk"><input type="radio" name="${name}" value="${val}" ${String(cur) === String(val) ? 'checked' : ''}> ${label}</label>`;
    const chk = (name, label, on) => `<label class="chk"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;
    openModal(`
      <div class="modal-head"><h2>▶ Diashow</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <form class="help sl-cfg view-cfg" id="sl-cfg">
        <p class="muted">Spielt die Bilder der aktuellen Liste ab (${shown.length} Einträge – Filter und Sortierung zählen).</p>
        <div class="row2">
          <div class="field"><label>Sekunden pro Bild</label><input type="number" name="sec" min="1" max="120" step="0.5" value="${c.sec}"></div>
          <div class="field"><label>Überblenddauer (Sekunden)</label><input type="number" name="fade" min="0" max="5" step="0.1" value="${c.fade}"></div>
        </div>
        <h3>Welche Bilder</h3>
        <div class="cfg-grid">
          ${opt('per', 'all', 'alle Bilder je Eintrag', c.per)}${opt('per', 'cover', 'nur das Kachelbild', c.per)}${opt('per', 'n', 'die ersten …', c.per)}
          <label class="chk">… <input type="number" name="perN" min="1" max="50" value="${c.perN}" style="width:64px"> Bilder je Eintrag</label>
          ${IS_CHARS ? `<span class="muted sl-kinds">Bildarten:</span>` + IMG_KINDS.map(x => chk('kind_' + x.k, x.title, slideKinds(c).includes(x.k))).join('') : ''}
          ${chk('coverFirst', 'mit dem Kachelbild beginnen', c.coverFirst)}${chk('onlyChecked', 'nur Einträge mit geprüftem Kachelbild', c.onlyChecked)}
          <span class="muted sl-kinds">Bilder-Ordner ${folderIdx ? `(„${esc(folderIdx.root)}“ geladen)` : '(nicht gewählt – gilt erst, wenn du oben 📁 einen Ordner wählst)'}:</span>
          ${opt('src', 'sel', 'nur ausgewählte Bilder', c.src || 'sel')}${opt('src', 'both', 'ausgewählte + Ordner', c.src || 'sel')}${opt('src', 'folder', 'nur Ordner-Bilder', c.src || 'sel')}
          <label class="chk">aus dem Ordner höchstens <input type="number" name="folderN" min="1" max="500" value="${c.folderN || 20}" style="width:64px"> je Eintrag (zufällig)</label>
        </div>
        <h3>Reihenfolge</h3>
        <div class="cfg-grid">
          ${opt('order', 'list', 'wie in der Liste', c.order)}${opt('order', 'random', 'Einträge zufällig', c.order)}
          ${chk('mixImgs', 'alle Bilder bunt mischen (nicht Eintrag für Eintrag)', c.mixImgs)}${chk('loop', 'am Ende von vorn beginnen', c.loop)}
        </div>
        <h3>Darstellung</h3>
        <div class="cfg-grid">
          ${opt('trans', 'none', 'kein Übergang', c.trans)}${opt('trans', 'fade', 'Überblenden', c.trans)}${opt('trans', 'slide', 'Schieben', c.trans)}
          ${chk('kb', 'langsamer Zoom (Ken-Burns)', c.kb)}
          ${opt('fit', 'contain', 'ganzes Bild zeigen', c.fit)}${opt('fit', 'cover', 'Bildschirm füllen (schneidet zu)', c.fit)}
          ${chk('blurBg', 'unscharfer Hintergrund statt Schwarz', c.blurBg)}
          ${chk('info', 'Name einblenden', c.info)}${chk('infoNote', 'Tool-Note und Angaben einblenden', c.infoNote)}
          ${chk('bar', 'Fortschrittsbalken', c.bar)}${chk('fullscreen', 'im Vollbild starten', c.fullscreen)}
        </div>
        <p class="muted">Während der Show: <kbd>Leertaste</kbd> Pause · <kbd>←</kbd><kbd>→</kbd> Bild zurück/vor · <kbd>↑</kbd><kbd>↓</kbd> Eintrag zurück/vor · <kbd>+</kbd><kbd>−</kbd> schneller/langsamer · <kbd>I</kbd> Infos · <kbd>F</kbd> Vollbild · <kbd>D</kbd> Details · <kbd>Esc</kbd> beenden. Am Handy: wischen, tippen = Pause.</p>
      </form>
      <div class="form-foot"><button class="btn ghost" id="sl-def">Standard</button><button class="btn" data-action="close">Abbrechen</button><button class="btn primary" id="sl-go">▶ Starten</button></div>`);
    const form = $('#sl-cfg');
    $('#sl-def').addEventListener('click', () => { ui.slide = {}; saveUI(); closeModal(true); showSlideSettings(); });
    $('#sl-go').addEventListener('click', () => {
      const g = (n) => form.elements.namedItem(n), r = (n) => (form.querySelector(`input[name="${n}"]:checked`) || {}).value;
      const cfg = {
        sec: Math.min(120, Math.max(1, Number(g('sec').value) || 5)), fade: Math.min(5, Math.max(0, Number(g('fade').value) || 0)),
        src: r('src') || 'sel', folderN: Math.max(1, parseInt(g('folderN').value, 10) || 20),
        kinds: IS_CHARS ? IMG_KINDS.map(x => x.k).filter(k => g('kind_' + k).checked) : undefined, per: r('per') || 'all', perN: Math.max(1, parseInt(g('perN').value, 10) || 3), order: r('order') || 'list', trans: r('trans') || 'fade', fit: r('fit') || 'contain'
      };
      for (const k of ['mixImgs', 'loop', 'kb', 'blurBg', 'info', 'infoNote', 'bar', 'fullscreen', 'coverFirst', 'onlyChecked']) cfg[k] = g(k).checked;
      ui.slide = cfg; saveUI(); closeModal(true);
      startSlide(cfg);
    });
  }
  function slidePlaylist(cfg) {
    let list = shown.slice();
    if (cfg.onlyChecked) list = list.filter(e => coverChecked(e));
    if (cfg.order === 'random') list = list.map(e => [Math.random(), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const items = [];
    for (const e of list) {
      let imgs = images(e).filter(u => R(u));
      if (!cfg.coverFirst && imgs.length > 1) imgs = imgs.slice(1).concat(imgs[0]);
      if (IS_CHARS) { const ks = slideKinds(cfg); imgs = imgs.filter(u => ks.includes(imgKind(e, u))); }
      if (cfg.per === 'cover') imgs = imgs.slice(0, 1);
      else if (cfg.per === 'n') imgs = imgs.slice(0, cfg.perN);
      // Bilder-Ordner (nur wenn in dieser Sitzung gewählt): zusätzlich oder statt der ausgewählten Bilder, höchstens folderN je Eintrag (zufällige Auswahl)
      if (folderIdx && cfg.src && cfg.src !== 'sel') {
        let f = folderImgs(e).map(x => x.ref);
        if (f.length > cfg.folderN) f = f.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, cfg.folderN).map(x => x[1]);
        imgs = cfg.src === 'folder' ? f : imgs.concat(f);
      }
      imgs.forEach((u, k) => items.push({ id: e._id, u, k, n: imgs.length }));
    }
    if (cfg.mixImgs) for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    return items;
  }
  function startSlide(cfg) {
    const items = slidePlaylist(cfg);
    if (!items.length) { toast('Keine Bilder für die Diashow gefunden.'); return; }
    const el = document.createElement('div');
    el.className = 'slide';
    el.innerHTML = `<div class="sl-layer"><img alt="" referrerpolicy="no-referrer" draggable="false"></div><div class="sl-layer"><img alt="" referrerpolicy="no-referrer" draggable="false"></div>
      <div class="sl-bar"></div>
      <div class="sl-info"><button class="sl-name"></button><div class="sl-meta"></div></div>
      <div class="sl-paused" hidden>❚❚</div>
      <div class="sl-top"><span class="sl-count"></span>
        <button class="btn small" data-sl="slower" title="langsamer (−)">−</button><span class="sl-speed"></span><button class="btn small" data-sl="faster" title="schneller (+)">+</button>
        <button class="btn small" data-sl="play" title="Pause / weiter (Leertaste)">❚❚</button>
        <button class="btn small" data-sl="info" title="Infos ein/aus (I)">ℹ︎</button>
        <button class="btn small" data-sl="fs" title="Vollbild (F)">⛶</button>
        <button class="vw-x" data-sl="close" aria-label="Beenden">×</button></div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    slide = { el, cfg, items, i: -1, front: 0, timer: null, paused: false, t0: 0, raf: 0, hideT: 0, wake: null };
    el.classList.toggle('tr-fade', cfg.trans === 'fade'); el.classList.toggle('tr-slide', cfg.trans === 'slide');
    el.classList.toggle('kb', cfg.kb); el.classList.toggle('fit-cover', cfg.fit === 'cover'); el.classList.toggle('blurbg', cfg.blurBg && cfg.fit !== 'cover');
    el.classList.toggle('no-info', !cfg.info); el.classList.toggle('no-bar', !cfg.bar);
    el.style.setProperty('--sl-fade', (cfg.trans === 'none' ? 0 : cfg.fade) + 's');
    if (cfg.fullscreen && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { if (slide) slide.wake = w; else w.release(); }).catch(() => {}); } catch {}
    // Bedienelemente nach kurzer Zeit ausblenden
    const poke = () => { el.classList.remove('hide-ui'); clearTimeout(slide.hideT); slide.hideT = setTimeout(() => slide && el.classList.add('hide-ui'), 2500); };
    el.addEventListener('mousemove', poke); poke();
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-sl]');
      if (b) {
        const a = b.dataset.sl;
        if (a === 'close') return stopSlide();
        if (a === 'play') return slideToggle();
        if (a === 'faster') return slideSpeed(-1);
        if (a === 'slower') return slideSpeed(1);
        if (a === 'info') return el.classList.toggle('no-info');
        if (a === 'fs') return slideFs();
        return;
      }
      if (ev.target.closest('.sl-name')) { const id = slide.items[slide.i].id; stopSlide(); showDetail(id); return; }
      poke();
      if (matchMedia('(hover: none)').matches) slideToggle();
    });
    // Wischen
    let sx = null, sy = null;
    el.addEventListener('touchstart', (ev) => { const t = ev.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    el.addEventListener('touchend', (ev) => {
      if (sx == null) return; const t = ev.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { ev.preventDefault(); slideGo(dx < 0 ? 1 : -1); }
      else if (Math.abs(dy) > 60) { ev.preventDefault(); slideEntry(dy < 0 ? 1 : -1); }
    });
    slideGo(1);
  }
  function slideSpeedText() { $('.sl-speed', slide.el).textContent = `${String(slide.cfg.sec).replace('.', ',')} s`; }
  function slideSpeed(d) {
    const steps = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 45, 60, 90, 120];
    let i = steps.findIndex(x => x >= slide.cfg.sec); if (i < 0) i = steps.length - 1;
    slide.cfg.sec = steps[Math.max(0, Math.min(steps.length - 1, i + d))];
    ui.slide = Object.assign({}, ui.slide || {}, { sec: slide.cfg.sec }); saveUI();
    slideSpeedText(); slideSchedule();
    toast(`${String(slide.cfg.sec).replace('.', ',')} Sekunden pro Bild`);
  }
  function slideFs() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
  function slideToggle() {
    slide.paused = !slide.paused;
    $('.sl-paused', slide.el).hidden = !slide.paused;
    $('[data-sl="play"]', slide.el).textContent = slide.paused ? '▶' : '❚❚';
    $$('.sl-layer img', slide.el).forEach(im => { im.style.animationPlayState = slide.paused ? 'paused' : 'running'; });
    if (slide.paused) { clearTimeout(slide.timer); slide.left = Math.max(0, slide.cfg.sec * 1000 - (performance.now() - slide.t0)); }
    else slideSchedule(slide.left);
  }
  function slideSchedule(ms) {
    clearTimeout(slide.timer); cancelAnimationFrame(slide.raf);
    if (slide.paused) return;
    const dur = ms != null ? ms : slide.cfg.sec * 1000, total = slide.cfg.sec * 1000;
    slide.t0 = performance.now() - (total - dur);
    slide.timer = setTimeout(() => slideGo(1), dur);
    const bar = $('.sl-bar', slide.el);
    const tick = () => { if (!slide || slide.paused) return; bar.style.width = Math.min(100, (performance.now() - slide.t0) / total * 100) + '%'; slide.raf = requestAnimationFrame(tick); };
    tick();
  }
  function slideEntry(d) {
    // zum ersten Bild des nächsten/vorigen Eintrags springen
    const it = slide.items, cur = it[slide.i]; let j = slide.i;
    if (d > 0) { while (j < it.length && it[j].id === cur.id) j++; if (j >= it.length) j = 0; }
    else { while (j > 0 && it[j - 1].id === cur.id) j--; j = Math.max(0, j - 1); const id = it[j].id; while (j > 0 && it[j - 1].id === id) j--; }
    slideShow(j);
  }
  function slideGo(d, tries = 0) {
    const n = slide.items.length;
    let j = slide.i + d;
    if (j >= n) { if (!slide.cfg.loop) { slideToggle(); toast('Diashow zu Ende.'); return; } j = 0; }
    if (j < 0) j = n - 1;
    slideShow(j, d, tries);
  }
  function slideShow(j, d = 1, tries = 0) {
    const s = slide; if (!s) return;
    s.i = j;
    const it = s.items[j], e = byId(it.id);
    const layers = $$('.sl-layer', s.el), back = layers[1 - s.front], img = back.querySelector('img');
    const src = R(it.u);
    img.onload = () => {
      clearTimeout(s.loadT);
      if (!slide || slide.i !== j) return;
      // sehr schmale Bilder (Ganzkörper): auf Breite ziehen (max. doppelte Größe) und langsam von oben nach unten abfahren
      const W = back.clientWidth, H = back.clientHeight, ir = img.naturalWidth / (img.naturalHeight || 1);
      const pw = Math.min(W, H * ir * 2), ph = pw / ir, pan = ph - H > H * 0.15 && ir < 0.6 && ir < (W / H) * 0.72;
      back.classList.toggle('pan', pan);
      if (pan) {
        Object.assign(img.style, { inset: 'auto', top: '0', left: Math.round((W - pw) / 2) + 'px', width: Math.round(pw) + 'px', height: Math.round(ph) + 'px' });
        img.style.setProperty('--pan', -Math.round(ph - H) + 'px');
        s.el.style.setProperty('--sl-dur', (s.cfg.sec + s.cfg.fade) + 's');
        img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
      } else ['inset', 'top', 'left', 'width', 'height'].forEach(k => img.style.removeProperty(k));
      if (s.cfg.kb && !pan) { img.style.setProperty('--kx', (Math.random() * 6 - 3).toFixed(1) + '%'); img.style.setProperty('--ky', (Math.random() * 6 - 3).toFixed(1) + '%'); s.el.style.setProperty('--sl-dur', (s.cfg.sec + s.cfg.fade) + 's'); img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
      back.style.setProperty('--sl-bg', `url("${src.replace(/"/g, '%22')}")`);
      back.classList.add('on'); layers[s.front].classList.remove('on'); s.front = 1 - s.front;
      // Infos
      const nameB = $('.sl-name', s.el); nameB.textContent = v(e, 'Name'); nameB.title = 'Details öffnen (D)';
      const sc = scoreOf(e);
      $('.sl-meta', s.el).textContent = s.cfg.infoNote ? [natDisplay(e), ageShort(e), sc ? `Tool-Note ${sc.ten.toFixed(1).replace('.', ',')}` : '', it.n > 1 ? `Bild ${it.k + 1}/${it.n}` : ''].filter(Boolean).join(' · ') : '';
      const entriesTotal = new Set(s.items.map(x => x.id)).size;
      $('.sl-count', s.el).innerHTML = `${j + 1} / ${s.items.length}<span class="sl-long"> Bilder · ${entriesTotal} Einträge</span>`;
      slideSpeedText();
      slideSchedule();
      // nächstes Bild vorladen
      const nx = s.items[(j + 1) % s.items.length]; if (nx) { const p = new Image(); p.referrerPolicy = 'no-referrer'; p.src = R(nx.u); }
    };
    img.onerror = () => { clearTimeout(s.loadT); if (!slide || slide.i !== j) return; if (tries < 20) slideGo(d >= 0 ? 1 : -1, tries + 1); };
    // Hängt ein Bild, nach 10 s überspringen
    clearTimeout(s.loadT); s.loadT = setTimeout(() => { if (slide && slide.i === j && !img.complete) img.onerror(); }, 10000);
    img.src = src;
  }
  // Bilder, die gar nicht ins Kachel-Format passen (v. a. schmale Ganzkörperbilder): ganz zeigen, Rest mit unscharfer Kopie füllen
  const FIT_SEL = '.card .img img, .gallery .main img, .lb-img img, .sg-img img, .rt-cmp-img img';
  // Eigener Bildausschnitt fürs Kachelbild: „x y zoom bild“ (x/y in %, gilt nur, solange dieses Bild das Kachelbild ist)
  function coverCrop(e) {
    const raw = e && v(e, 'Cover Crop'); if (!raw) return null;
    const [x, y, z, ...rest] = raw.split(' '), u = rest.join(' ');
    const c = { x: +x, y: +y, z: +z, u };
    if (![c.x, c.y, c.z].every(isFinite) || !u) return null;
    return images(e)[0] === u ? c : null;
  }
  // x/y = Bildpunkt (in % des Bilds), der in die Mitte des Rahmens soll; z = Zoom gegenüber „füllt den Rahmen“.
  // Ergebnis in % der Rahmengröße – hängt nur von den Seitenverhältnissen ab, passt also bei jeder Kachelgröße.
  const clampN = (x, a, b) => Math.min(b, Math.max(a, x));
  function cropGeom(c, ia, ba) {
    const W = c.z * Math.max(1, ia / ba) * 100, H = c.z * Math.max(1, ba / ia) * 100;
    const fx = clampN(c.x, 5000 / W, 100 - 5000 / W), fy = clampN(c.y, 5000 / H, 100 - 5000 / H);
    return { W, H, fx, fy, left: 50 - fx * W / 100, top: 50 - fy * H / 100 };
  }
  const CROP_PROPS = ['position', 'left', 'top', 'width', 'height', 'max-width', 'max-height', 'object-fit', 'object-position', 'transform', 'inset'];
  function applyCrop(img, c) {
    const st = img.style, box = img.parentElement;
    const w = img.naturalWidth, h = img.naturalHeight, bw = box && box.clientWidth, bh = box && box.clientHeight;
    if (!c || !w || !h || !bw || !bh) { if (img.classList.contains('has-crop')) { CROP_PROPS.forEach(k => st.removeProperty(k)); img.classList.remove('has-crop'); box && box.classList.remove('crop-box'); } return; }
    const g = cropGeom(c, w / h, bw / bh);
    const set = (k, val) => st.setProperty(k, val, 'important');
    set('position', 'absolute'); set('inset', 'auto'); set('left', g.left + '%'); set('top', g.top + '%'); set('width', g.W + '%'); set('height', g.H + '%');
    set('max-width', 'none'); set('max-height', 'none'); set('object-fit', 'fill'); set('object-position', '50% 50%'); set('transform', 'none');
    img.classList.add('has-crop'); box.classList.add('crop-box');
  }
  function fitCheck(img) {
    const box = img.parentElement; if (!box) return;
    const eid = img.dataset.eid || (img.closest('[data-lb-open]') || {}).dataset?.lbOpen || (img.closest('[data-eid]') || {}).dataset?.eid;
    const crop = eid ? coverCrop(byId(eid)) : null;
    applyCrop(img, crop);
    if (crop) { box.classList.remove('fit-blur'); const bg = box.querySelector(':scope > img.fit-bg'); if (bg) bg.remove(); return; }
    const w = img.naturalWidth, h = img.naturalHeight, bw = box.clientWidth, bh = box.clientHeight;
    if (!w || !h || !bw || !bh) return;
    // nur schmale Bilder (Ganzkörper) – breite Bilder bleiben wie bisher zugeschnitten (Ausschnitt per ✂ einstellbar)
    const r = (w / h) / (bw / bh), odd = r < 0.72;
    box.classList.toggle('fit-blur', odd);
    let bg = box.querySelector(':scope > img.fit-bg');
    if (odd) {
      if (!bg) { bg = document.createElement('img'); bg.className = 'fit-bg'; bg.alt = ''; bg.setAttribute('aria-hidden', 'true'); bg.referrerPolicy = 'no-referrer'; bg.decoding = 'async'; box.appendChild(bg); }
      const src = img.currentSrc || img.src; if (bg.getAttribute('src') !== src) bg.src = src;
    } else if (bg) bg.remove();
  }
  document.addEventListener('load', (ev) => { const t = ev.target; if (t.tagName === 'IMG' && !t.classList.contains('fit-bg') && t.matches(FIT_SEL)) fitCheck(t); }, true);

  // ---------- Bildausschnitt-Editor ----------
  function openCropEditor(e) {
    const u = images(e)[0]; if (!u) return;
    const cur = coverCrop(e) || { x: 50, y: document.body.classList.contains('cards-top') ? 15 : 50, z: 1 };
    let c = { ...cur };
    const ov = document.createElement('div');
    ov.className = 'crop-ed';
    ov.innerHTML = `<div class="ce-box" role="dialog" aria-label="Bildausschnitt">
        <div class="ce-head"><b>Bildausschnitt</b><span class="muted">${esc(v(e, 'Name'))}</span><button class="x" data-ce="cancel" aria-label="Schließen">×</button></div>
        <div class="ce-body">
          <div class="ce-frame"><img src="${esc(R(u))}" alt="" referrerpolicy="no-referrer" draggable="false"><div class="ce-grid"></div></div>
          <div class="ce-side">
            <p class="muted">Bild ziehen zum Verschieben, Mausrad oder Regler zum Zoomen. So erscheint das Kachelbild in Kacheln, Detailansicht und Listen.</p>
            <label class="ce-zoom">Zoom <input type="range" min="1" max="4" step="0.01" value="${c.z}"><span></span></label>
            <div class="ce-prev"><div class="ce-mini"><img src="${esc(R(u))}" alt="" referrerpolicy="no-referrer"></div><div class="ce-mini sm"><img src="${esc(R(u))}" alt="" referrerpolicy="no-referrer"></div></div>
            <div class="ce-btns">
              <button class="btn primary" data-ce="save">Übernehmen</button>
              <button class="btn" data-ce="reset" title="Eigenen Ausschnitt entfernen – wieder automatisch">Automatisch</button>
              <button class="btn ghost" data-ce="cancel">Abbrechen</button>
            </div>
          </div>
        </div></div>`;
    document.body.appendChild(ov);
    const frame = $('.ce-frame', ov), main = $('.ce-frame img', ov), range = $('.ce-zoom input', ov), zl = $('.ce-zoom span', ov);
    const draw = () => {
      [main, ...$$('.ce-mini img', ov)].forEach(im => applyCrop(im, c));
      range.value = c.z; zl.textContent = c.z.toFixed(1).replace('.', ',') + '×';
    };
    const clamp = clampN;
    // Mittelpunkt auf das erreichbare Maß begrenzen (sonst „klebt“ das Bild beim Zurückziehen)
    const norm = () => { const g = cropGeom(c, (main.naturalWidth || 1) / (main.naturalHeight || 1), frame.clientWidth / (frame.clientHeight || 1)); c.x = g.fx; c.y = g.fy; return g; };
    let drag = null;
    frame.addEventListener('pointerdown', (ev) => { drag = { px: ev.clientX, py: ev.clientY, x: c.x, y: c.y }; frame.setPointerCapture(ev.pointerId); frame.classList.add('drag'); });
    frame.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const g = cropGeom(c, (main.naturalWidth || 1) / (main.naturalHeight || 1), frame.clientWidth / (frame.clientHeight || 1));
      c.x = drag.x - (ev.clientX - drag.px) / (frame.clientWidth * g.W / 100) * 100;
      c.y = drag.y - (ev.clientY - drag.py) / (frame.clientHeight * g.H / 100) * 100;
      norm(); draw();
    });
    const end = () => { drag = null; frame.classList.remove('drag'); };
    frame.addEventListener('pointerup', end); frame.addEventListener('pointercancel', end);
    frame.addEventListener('wheel', (ev) => { ev.preventDefault(); c.z = clamp(+(c.z * (ev.deltaY < 0 ? 1.08 : 1 / 1.08)).toFixed(3), 1, 4); norm(); draw(); }, { passive: false });
    range.addEventListener('input', () => { c.z = +range.value; norm(); draw(); });
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); close(); } else if (ev.key === 'Enter') { ev.preventDefault(); save(); } };
    document.addEventListener('keydown', onKey, true);
    const save = (reset) => {
      const same = Math.abs(c.x - 50) < 0.5 && Math.abs(c.y - 50) < 0.5 && Math.abs(c.z - 1) < 0.01;
      if (reset || same) delete e['Cover Crop'];
      else e['Cover Crop'] = `${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.z.toFixed(2)} ${u}`;
      e._updated = Date.now(); saveQuiet(); refreshItem(e._id); refreshDetailOf(e._id);
      toast(reset || same ? 'Bildausschnitt wieder automatisch.' : 'Bildausschnitt gespeichert.', 'ok');
      close();
    };
    ov.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const b = ev.target.closest('[data-ce]'); if (!b) { if (ev.target === ov) close(); return; }
      if (b.dataset.ce === 'cancel') close(); else if (b.dataset.ce === 'save') save(); else if (b.dataset.ce === 'reset') save(true);
    });
    $$('img', ov).forEach(im => im.addEventListener('load', () => { if (im === main) norm(); draw(); }));
    if (main.complete) { norm(); draw(); }
  }

  function stopSlide() {
    if (!slide) return;
    clearTimeout(slide.timer); cancelAnimationFrame(slide.raf); clearTimeout(slide.hideT); clearTimeout(slide.loadT);
    try { if (slide.wake) slide.wake.release(); } catch {}
    slide.el.remove(); slide = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (overlay.hidden) document.body.style.overflow = '';
  }
  function slideKey(ev) {
    const k = ev.key;
    const map = { 'Escape': () => stopSlide(), ' ': () => slideToggle(), 'ArrowRight': () => slideGo(1), 'ArrowLeft': () => slideGo(-1),
      'ArrowDown': () => slideEntry(1), 'ArrowUp': () => slideEntry(-1), '+': () => slideSpeed(-1), '-': () => slideSpeed(1),
      'i': () => slide.el.classList.toggle('no-info'), 'I': () => slide.el.classList.toggle('no-info'), 'f': () => slideFs(), 'F': () => slideFs(),
      'd': () => { const id = slide.items[slide.i].id; stopSlide(); showDetail(id); }, 'D': () => { const id = slide.items[slide.i].id; stopSlide(); showDetail(id); } };
    if (map[k]) { ev.preventDefault(); map[k](); if (slide) { slide.el.classList.remove('hide-ui'); clearTimeout(slide.hideT); slide.hideT = setTimeout(() => slide && slide.el.classList.add('hide-ui'), 2500); } }
  }

  // ---------- ⭐ Bewertungsmodus ----------
  // Eintrag für Eintrag: Bild groß, Kategorien per Ziffer. Tasten: 1–5 = Wert für die markierte Kategorie
  // (springt weiter), . oder , = +½ auf den zuletzt gesetzten Wert, ↑/↓ bzw. G B H C S = Kategorie wählen,
  // ←/→ = Bild, Enter = nächster Eintrag, Rücktaste = vorheriger, Esc = beenden.
  let rater = null;
  function openRater() {
    const onlyOpen = ui.raterOnlyOpen !== false;
    const ids = shown.filter(e => !onlyOpen || !hasScore(e)).map(e => e._id);
    if (!ids.length) { toast(onlyOpen ? 'In der aktuellen Liste ist schon alles nach Kategorien bewertet.' : 'Keine Einträge in der Liste.'); return; }
    const el = document.createElement('div');
    el.className = 'rater' + (ui.raterBig ? ' rt-big' : '');
    el.innerHTML = `
      <div class="rt-top">
        <button class="rt-name" title="Details öffnen"></button>
        <span class="rt-count"></span>
        <label class="chk rt-adv" title="Nach einer Ziffer automatisch zur nächsten Kategorie springen"><input type="checkbox" ${ui.raterAdvance ? 'checked' : ''}> Ziffer springt weiter</label>
        <label class="chk rt-only"><input type="checkbox" ${onlyOpen ? 'checked' : ''}> nur unbewertete</label>
        <label class="chk rt-place" title="Nach dem Bewerten ein paar kurze Duelle gegen Gleichbewertete, solange der Eindruck frisch ist"><input type="checkbox" ${ui.raterPlace ? 'checked' : ''}> danach einordnen</label>
        <button class="btn small rt-sugs" data-rt-sugs hidden title="Abgleich-Vorschläge (sicher/wahrscheinlich) ansehen"></button>
        ${undoBtnHTML('rt-undo')}
        <button class="vw-x" aria-label="Beenden">×</button>
      </div>
      <div class="rt-body">
        <div class="rt-stage"><img alt="" referrerpolicy="no-referrer" draggable="false"><div class="vw-err" hidden>Bild lässt sich nicht laden</div>
          <button class="vw-arrow prev" aria-label="Vorheriges Bild">‹</button><button class="vw-arrow next" aria-label="Nächstes Bild">›</button><span class="rt-imgc"></span><button class="vw-cover rt-cover"></button></div>
        <div class="rt-panel">
          <div class="rt-meta"></div>
          <div class="rt-cats"></div>
          <div class="rt-sum"></div>
          <div class="rt-ref"></div>
          <label class="rt-notes"><span>Notizen <span class="muted">(Feld „Notes“, wird automatisch gespeichert)</span></span><textarea rows="3" placeholder="Eindruck, Begründung, Auffälligkeiten …"></textarea></label>
          <div class="rt-nav"><button class="btn" data-rt="-1">← Zurück</button><button class="btn rt-placebtn" data-rt-place hidden title="Ein paar Duelle nur mit diesem Eintrag">⚖️ Einordnen</button><button class="btn primary" data-rt="1">Weiter →</button></div>
          <p class="muted rt-help">1–5 setzt die markierte Kategorie (bleibt stehen) · <kbd>.</kbd> +½ · <kbd>↑</kbd><kbd>↓</kbd> Kategorie · <kbd>←</kbd><kbd>→</kbd> Bild · <kbd>+</kbd><kbd>−</kbd> eine Stufe höher/tiefer · <kbd>Enter</kbd> weiter · <kbd>N</kbd> Notizen · <kbd>K</kbd> Kachelbild setzen/geprüft · <kbd>E</kbd> einordnen · <kbd>Strg</kbd>+<kbd>Z</kbd> rückgängig · <kbd>Esc</kbd> beenden<br>${SCORE_ANCHORS}</p>
        </div>
      </div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    rater = { el, ids, i: 0, img: 0, cat: 0, last: null, done: 0 };
    raterShow();
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();   // sonst greift zusätzlich der seitenweite Klick-Handler (doppelt umgeschaltet/rückgängig gemacht)
      const t = ev.target;
      if (t.closest('.vw-x')) return closeRater();
      if (t.closest('.vw-arrow.prev')) return raterImg(-1);
      if (t.closest('.vw-arrow.next')) return raterImg(1);
      if (t.closest('.rt-cover')) return raterCover();
      const nav = t.closest('[data-rt]'); if (nav) return raterStep(Number(nav.dataset.rt));
      if (t.closest('.undo-btn')) return undoLast();
      if (t.closest('[data-rt-place]')) return raterPlace(false);
      if (t.closest('[data-rt-sugs]')) { if (rater.saveNote) rater.saveNote(); openCalib({ onClose: () => { if (rater) raterCats(); } }); calibSugList(); return; }
      const rpr = t.closest('[data-primary]'); if (rpr) { const pe = byId(rpr.dataset.id); if (pe) setPrimary(pe, rpr.dataset.primary); return raterCats(); }
      const rsa = t.closest('[data-sug-apply]'); if (rsa) { sugApply(rsa.dataset.sugApply, rsa.dataset.cat, Number(rsa.dataset.val)); return raterCats(); }
      const rsk = t.closest('[data-sug-keep]'); if (rsk) { keepSuggestion(rsk.dataset.sugKeep, rsk.dataset.cat); return raterCats(); }
      if (rater.cmp && t.closest('.rt-cmp')) { rater.cmp.remove(); rater.cmp = null; return; }
      const ad = t.closest('[data-adult]'); if (ad) { setAdult(ad.dataset.id, ad.dataset.adult); raterCats(); return; }
      const kb = t.closest('[data-known]'); if (kb) { setKnown(kb.dataset.id, kb.dataset.known); raterCats(); return; }
      const cm = t.closest('[data-cmp-mode]'); if (cm) { ui.raterCmp = cm.dataset.cmpMode; saveUI(); raterRef(); return; }
      const sc = t.closest('[data-score]');
      if (sc) { raterSet(SCORE_CATS.findIndex(c => c.f === sc.dataset.score), sc.dataset.val === '' ? '' : Number(sc.dataset.val), false); return; }
      const rs = t.closest('[data-ref-set]'); if (rs) { rater.preview = null; raterSet(rater.cat, Number(rs.dataset.refSet), false); return; }
      const rmo = t.closest('[data-ref-more]'); if (rmo) { rater.refOpen = Object.assign({}, rater.refOpen, { [rmo.dataset.refMore]: true }); raterRef(); return; }
      const ro = t.closest('[data-ref-open]');
      if (ro && TOUCH()) { raterCompare(ro.dataset.refOpen); return; }
      if (ro) { const x = byId(ro.dataset.refOpen); if (x) { const u = images(x)[0]; const im = $('.rt-stage img', rater.el); if (u) { rater.peek = x._id; im.src = R(u); $('.rt-imgc', rater.el).textContent = 'Vergleich: ' + v(x, 'Name') + ' – Bild antippen für zurück'; } } return; }
      if (t.closest('.rt-stage img') && rater.peek) { rater.peek = null; raterImgShow(); return; }
      // Handy: Bild antippen = groß (zum Aussuchen des Kachelbilds, wischen bleibt im Eintrag), nochmal = zurück
      if (t.closest('.rt-stage img') && window.matchMedia('(max-width: 800px)').matches) { rater.el.classList.toggle('rt-big'); ui.raterBig = rater.el.classList.contains('rt-big'); saveUI(); return; }
      const row = t.closest('[data-sc-idx]'); if (row) { rater.cat = Number(row.dataset.scIdx); raterCats(); return; }
      if (t.closest('.rt-name')) { const id = rater.ids[rater.i]; closeRater(); showDetail(id); }
    });
    const ta = $('.rt-notes textarea', el);
    let noteTimer = null;
    const saveNote = () => {
      clearTimeout(noteTimer); noteTimer = null;
      const e = raterEntry(); if (!e || ta.dataset.eid !== e._id) return;
      if ((e.Notes || '') === ta.value) return;
      e.Notes = ta.value; e._updated = Date.now(); saveQuiet(); refreshItem(e._id);
    };
    ta.addEventListener('input', () => { clearTimeout(noteTimer); noteTimer = setTimeout(saveNote, 600); });
    ta.addEventListener('blur', saveNote);
    rater.saveNote = saveNote;
    el.addEventListener('mouseover', (ev) => {
      // Nur mit echter Maus: auf dem Handy löst ein Antippen auch „mouseover“ aus – iOS verschluckt dann den Tipp, wenn sich dabei die Seite ändert
      if (TOUCH()) return;
      const b = ev.target.closest('.rt-cats [data-score]');
      if (!b || b.dataset.val === '') return;
      const ci = SCORE_CATS.findIndex(c => c.f === b.dataset.score);
      const val = Number(b.dataset.val);
      if (rater.preview && rater.preview.cat === ci && rater.preview.val === val) return;
      rater.preview = { cat: ci, val }; raterRef();
    });
    el.addEventListener('mouseout', (ev) => {
      if (TOUCH()) return;
      if (!rater.preview || !ev.target.closest('.rt-cats [data-score]')) return;
      if (ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.rt-cats [data-score]')) return;
      rater.preview = null; raterRef();
    });
    $('.rt-adv input', el).addEventListener('change', (ev) => { ui.raterAdvance = ev.target.checked; saveUI(); });
    $('.rt-place input', el).addEventListener('change', (ev) => { ui.raterPlace = ev.target.checked; saveUI(); });
    undoUI();
    $('.rt-only input', el).addEventListener('change', (ev) => { ui.raterOnlyOpen = ev.target.checked; saveUI(); toast('Gilt beim nächsten Start des Bewertungsmodus.'); });
    // Wischen auf dem Bild: Bilder wechseln
    let sx = 0, sy = 0;
    const stage = $('.rt-stage', el);
    stage.addEventListener('touchstart', (ev) => { if (ev.touches.length === 1) { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; } }, { passive: true });
    stage.addEventListener('touchend', (ev) => { const t = ev.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) raterImg(dx < 0 ? 1 : -1); });
  }
  // Alle Kategorie-Bewertungen entfernen (Notizen, alte eigene Note und Babepedia-Werte bleiben)
  async function clearScores() {
    const hit = entries.filter(e => SCORE_CATS.some(c => v(e, c.f)) || v(e, 'Score') || v(e, 'My Rating'));
    if (!hit.length) { toast('Es gibt keine Kategorie-Bewertungen.'); return; }
    if (!confirm(`⚠︎ Kategorien-Bewertungen zurücksetzen?\n\nBei ${hit.length} Einträgen werden Gesicht, Body, Hot, Cute und Sympathie gelöscht – und damit auch die Tool-Note.\n\nNotizen, die alte eigene Note und deine Babepedia-Werte bleiben erhalten.\nDas lässt sich nicht rückgängig machen (außer über ein Backup).\n\nTipp: vorher unter „Daten → Backup exportieren“ sichern.`)) return;
    if (!confirm(`Wirklich bei allen ${hit.length} Einträgen die Kategorien löschen?`)) return;
    const now = Date.now();
    for (const e of hit) {
      for (const c of SCORE_CATS) e[c.f] = '';
      e.Score = ''; e['My Rating'] = ''; e._updated = now;
    }
    refreshFilters(); render();
    try { await save(); toast(`Kategorien-Bewertungen bei ${hit.length} Einträgen zurückgesetzt.`, 'ok'); }
    catch (err) { toast('Speichern fehlgeschlagen: ' + (err && err.message || err), 'err'); }
  }
  // ---------- Babepedia-Note an die Tool-Note angleichen (über das Skript) ----------
  // Ziel = gerundete Tool-Note (1–10). Nur Einträge mit Tool-Note, Babe ID und aktivem Profil.
  function voteTarget(e) {
    if (!hasScore(e) || isTrue(e['Profile Deleted'])) return null;
    if (!/^\d+$/.test(v(e, 'Babe ID'))) return null;
    const t = Math.round(num(v(e, 'My Rating')));
    if (!(t >= 1 && t <= 10)) return null;
    const cur = num(v(e, 'User Rating'));
    return cur != null && Math.round(cur) === t ? null : t;
  }
  function votePing() {
    return new Promise(res => {
      const t = setTimeout(() => { window.removeEventListener('message', on); res(false); }, 1500);
      function on(ev) { if (ev.origin === location.origin && ev.data && ev.data.type === 'BP_VOTE_ACK') { clearTimeout(t); window.removeEventListener('message', on); res((ev.data.v || 1) >= 3); } }
      window.addEventListener('message', on);
      window.postMessage({ type: 'BP_VOTE_PING' }, location.origin);
    });
  }
  let voteRun = null;
  async function showVoteSync() {
    if (voteRun) { toast('Das Angleichen läuft schon.'); return; }
    const shown = filtered();
    const cand = shown.map(e => ({ e, t: voteTarget(e) })).filter(c => c.t != null);
    const noId = shown.filter(e => hasScore(e) && !isTrue(e['Profile Deleted']) && !/^\d+$/.test(v(e, 'Babe ID'))).length;
    if (!cand.length) { toast(`Keine Abweichungen: bei den angezeigten Einträgen stimmt die Babepedia-Note schon mit der Tool-Note überein${noId ? ` (${noId} ohne Babe ID übersprungen)` : ''}.`); return; }
    const max = ui.voteMax || 30;
    const row = (c) => `<tr><td>${esc(v(c.e, 'Name'))}</td><td class="num">${esc(v(c.e, 'User Rating') || '–')}</td><td class="num">→ <b>${c.t}</b></td><td class="num muted">${esc(v(c.e, 'Score'))}</td></tr>`;
    openModal(`
      <div class="modal-head"><h2>Babepedia-Noten angleichen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help vote-dlg">
        <p>Bei <b>${cand.length}</b> der angezeigten Einträge weicht „Meine Babepedia-Note“ von der gerundeten Tool-Note ab. Das Skript trägt die Tool-Note auf Babepedia ein – dafür öffnet sich ein Babepedia-Tab (du musst dort eingeloggt sein), der die Liste abarbeitet (ein Profil alle 3 s) und sich danach schließt. Die ersten drei und dann jedes zehnte werden auf Babepedia nachgeprüft. Den Fortschritt siehst du dort und hier.${noId ? ` <span class="muted">${noId === 1 ? "1 Eintrag" : noId + " Einträge"} ohne Babe ID ${noId === 1 ? "wird" : "werden"} übersprungen.</span>` : ''}</p>
        <p class="muted">Es zählt die aktuelle Auswahl und Sortierung – mit Filtern kannst du eingrenzen, was dran kommt.</p>
        <label class="rk-limit">Höchstens <input type="number" id="vote-max" min="1" step="1" inputmode="numeric" value="${max}"> pro Lauf</label>
        <div class="vote-list"><table class="vote-tbl"><thead><tr><th>Name</th><th class="num">jetzt</th><th class="num">neu</th><th class="num">Tool-Note</th></tr></thead><tbody>${cand.slice(0, 300).map(row).join('')}</tbody></table>${cand.length > 300 ? `<p class="muted">… und ${cand.length - 300} weitere</p>` : ''}</div>
        <p id="vote-status" class="muted"></p>
        <div class="vote-acts"><button class="btn primary" id="vote-go">Auf Babepedia eintragen</button> <button class="btn" id="vote-stop" hidden>Anhalten</button></div>
        <pre id="vote-log" class="vote-log" hidden></pre>
      </div>`);
    $('#vote-go').addEventListener('click', async () => {
      const n = Math.max(1, parseInt($('#vote-max').value, 10) || max);
      ui.voteMax = n; saveUI();
      if (!(await votePing())) { $('#vote-status').textContent = '⚠︎ Das Skript antwortet nicht. Ist es in Tampermonkey aktiv und auf Version 14.26 oder neuer?'; return; }
      runVotes(cand.slice(0, n));
    });
  }
  function runVotes(list) {
    const id = 'vj' + Date.now().toString(36);
    voteRun = { id, seen: 0, total: list.length };
    const items = list.map(({ e, t }, i) => ({ _id: e._id, k: v(e, 'Babe ID'), x: t, name: v(e, 'Name'), url: v(e, 'Profile URL'), verify: i < 3 || i % 10 === 0 }));
    const go = $('#vote-go'), stop = $('#vote-stop');
    if (go) go.disabled = true;
    if (stop) { stop.hidden = false; stop.onclick = () => { window.postMessage({ type: 'BP_VOTE_STOP', id }, location.origin); stop.disabled = true; }; }
    if ($('#vote-status')) $('#vote-status').textContent = 'Babepedia-Tab wird geöffnet …';
    window.postMessage({ type: 'BP_VOTE_JOB', id, items }, location.origin);
  }
  // Fortschritt vom Skript (auch nachgereicht, wenn das Tool zwischendurch zu war)
  let voteDirty = false;
  async function onVoteProg(d) {
    const live = voteRun && voteRun.id === d.id;
    const results = Array.isArray(d.results) ? d.results : [];
    const from = live ? voteRun.seen : 0;
    const logEl = $('#vote-log');
    let changed = 0;
    for (const r of results.slice(from)) {
      if (live && logEl) { logEl.hidden = false; logEl.textContent += `${r.ok ? '✓' : '✗'} ${r.name}: ${r.x}${r.verified && r.ok ? ' (auf Babepedia geprüft)' : ''}${r.reason ? ' – ' + r.reason : (!r.ok && r.status != null ? ' – Status ' + r.status : '')}\n`; logEl.scrollTop = logEl.scrollHeight; }
    }
    for (const r of results) {
      if (!r.ok) continue;
      const e = byId(r._id);
      if (e && v(e, 'User Rating') !== String(r.x)) { e['User Rating'] = String(r.x); e._updated = Date.now(); changed++; }
    }
    if (live) voteRun.seen = results.length;
    if (live && $('#vote-status') && !d.finished) $('#vote-status').textContent = d.current ? `Läuft: ${d.current}` : `${results.length} / ${d.total} erledigt`;
    if (changed) voteDirty = true;
    if (voteDirty && (d.finished || results.length % 10 === 0)) {
      try { await save(); voteDirty = false; } catch (err) { toast('Speichern fehlgeschlagen: ' + (err && err.message || err), 'err'); }
    }
    if (!d.finished) return;
    const ok = results.filter(r => r.ok).length, fail = results.length - ok;
    const msg = `Babepedia-Noten: ${ok} eingetragen${fail ? `, ${fail} fehlgeschlagen` : ''}${d.reason ? ' – ' + d.reason : ''}.`;
    if (live) { if ($('#vote-status')) $('#vote-status').textContent = msg; const s2 = $('#vote-stop'); if (s2) s2.hidden = true; voteRun = null; }
    if (live || changed) { refreshFilters(); render(); toast(msg, fail ? 'err' : 'ok'); }
    window.postMessage({ type: 'BP_VOTE_DONE_ACK', id: d.id }, location.origin);
  }

  // ===================== KATEGORIE-ABGLEICH =====================
  // Zwei Einträge mit gleichem oder benachbartem Wert in einer Kategorie gegeneinander: hält die Bewertung stand?
  let calib = null;
  async function saveDuels() {
    try { await idbSet('duels', duels); if (SYNC) SYNC.changed(); }
    catch (err) { toast('Abgleich konnte nicht gespeichert werden: ' + (err && err.message || err), 'err'); }
  }
  const catSteps = (c) => c.vals || [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  const stepFrom = (c, x, d) => { const st = catSteps(c), i = st.indexOf(x); if (i < 0) return x; return st[Math.max(0, Math.min(st.length - 1, i + d))]; };
  const fmtV = (x) => String(x).replace('.', ',');
  // Kandidaten: aktuelle Liste, Wert in der Kategorie gesetzt (Sympathie 2,5 = „unbekannt“ zählt nicht)
  function calibPool(c) {
    return shown.filter(e => { const x = num(v(e, c.f)); return rateable(e) && x != null && !(c.f === 'Sympathy Score' && x === 2.5); });
  }
  // Einordnen: wie viele Duelle, höchstens 2 je Kategorie (Sympathie nur, wenn gesetzt)
  const PLACE_N = 6, PLACE_PER_CAT = 2;
  function calibPickFocus() {
    const F = byId(calib.focus.id), fz = calib.focus;
    if (!F || calib.n >= fz.max) return null;
    const cats = SCORE_CATS.map((c, i) => ({ c, i, x: num(v(F, c.f)) })).filter(o => o.x != null && !symUnknown(o.c, o.x));
    const doneIn = (c) => duels.filter(d => d.cat === c.f && (d.a === F._id || d.b === F._id)).length;
    // Kategorien mit den wenigsten Duellen dieser Person zuerst, je Runde höchstens PLACE_PER_CAT
    cats.sort((a, b) => (fz.perCat[a.c.f] || 0) - (fz.perCat[b.c.f] || 0) || doneIn(a.c) - doneIn(b.c) || a.i - b.i);
    for (const o of cats) {
      if ((fz.perCat[o.c.f] || 0) >= PLACE_PER_CAT && calib.n < cats.length * PLACE_PER_CAT) continue;
      const seen = new Set(latestDuels().filter(d => d.cat === o.c.f && (d.a === F._id || d.b === F._id) && pairFresh(d, o.c)).map(d => d.a === F._id ? d.b : d.a));
      const cnt = new Map(); for (const d of duels) if (d.cat === o.c.f) { cnt.set(d.a, (cnt.get(d.a) || 0) + 1); cnt.set(d.b, (cnt.get(d.b) || 0) + 1); }
      const pool = entries.filter(b => b !== F && rateable(b) && !seen.has(b._id) && (o.c.f !== 'Sympathy Score' || knownOf(b) === knownOf(F)) && !calib.skip.has([F._id, b._id].sort().join('|')) && (() => { const y = num(v(b, o.c.f)); return y != null && !symUnknown(o.c, y) && Math.abs(y - o.x) <= (o.c.vals ? 1 : 0.5); })());
      if (!pool.length) continue;
      // gleicher Wert bevorzugt; gut belegte Gegner (viele Duelle) sind verlässlichere Maßstäbe
      pool.sort((p, q) => Math.abs(num(v(p, o.c.f)) - o.x) - Math.abs(num(v(q, o.c.f)) - o.x) || (cnt.get(q._id) || 0) - (cnt.get(p._id) || 0) || Math.random() - .5);
      const B = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
      calib.cat = o.i;
      fz.perCat[o.c.f] = (fz.perCat[o.c.f] || 0) + 1;
      return Math.random() < .5 ? [F, B] : [B, F];
    }
    return null;
  }
  // Je Paar und Kategorie nur den neuesten Vote (ein erneuter Vote ersetzt den alten, statt ihn doppelt zu zählen)
  let latestCache = null, latestKey = '';
  function latestDuels() {
    const key = duels.length + '|' + (duels.length ? duels[duels.length - 1].id : '');
    if (latestCache && latestKey === key) return latestCache;
    const m = new Map();
    for (const d of duels) { const k = d.cat + '|' + [d.a, d.b].sort().join('|'); const o = m.get(k); if (!o || (d.ts || 0) >= (o.ts || 0)) m.set(k, d); }
    latestCache = [...m.values()]; latestKey = key; return latestCache;
  }
  // Schon verglichenes Paar zählt als „gesehen“, solange der Vote frisch ist: nach „↺ Paare“, älter als 90 Tage
  // oder wenn sich seitdem einer der beiden Werte geändert hat, darf es wieder vorkommen
  const PAIR_MAX_AGE = 90 * 864e5;
  function pairFresh(d, c) {
    if ((d.ts || 0) <= pairsSince(c.f) || Date.now() - (d.ts || 0) > PAIR_MAX_AGE) return false;
    const A = byId(d.a), B = byId(d.b); if (!A || !B) return false;
    return num(v(A, c.f)) === d.va && num(v(B, c.f)) === d.vb;
  }
  // Pro Eintrag (eine Kategorie): Wohin zeigen seine bisherigen Duelle? → { n, up, down } (Wahrscheinlichkeitsmasse über/unter dem heutigen Wert)
  function catLean(c) {
    const by = new Map();
    for (const d of latestDuels()) {
      if (d.cat !== c.f) continue;
      const A = byId(d.a), B = byId(d.b); if (!A || !B) continue;
      const va = num(v(A, c.f)), vb = num(v(B, c.f));
      if (va == null || vb == null || symUnknown(c, va) || symUnknown(c, vb)) continue;
      const sa = d.r === 'a' ? 1 : d.r === 'b' ? 0 : 0.5;
      (by.get(A._id) || by.set(A._id, []).get(A._id)).push({ opp: vb, s: sa });
      (by.get(B._id) || by.set(B._id, []).get(B._id)).push({ opp: va, s: 1 - sa });
    }
    const grid = catSteps(c).filter(g => !symUnknown(c, g)), out = new Map();
    for (const [id, list] of by) {
      const x0 = num(v(byId(id), c.f));
      const lp = grid.map(g => { let l = -((g - x0) ** 2) / (2 * CB_PRIOR_SD ** 2); for (const o of list) { const q = 1 / (1 + Math.exp(-CB_K * (g - o.opp))); l += o.s * Math.log(q) + (1 - o.s) * Math.log(1 - q); } return l; });
      const mx = Math.max(...lp), w = lp.map(l => Math.exp(l - mx)), sum = w.reduce((p, q) => p + q, 0);
      let up = 0, down = 0; grid.forEach((g, i) => { if (g > x0) up += w[i] / sum; else if (g < x0) down += w[i] / sum; });
      out.set(id, { n: list.length, up, down });
    }
    return out;
  }
  // Paarwahl nach Nutzen statt Zufall:
  //  A = wer am meisten Klarheit gewinnt: wenig Duelle und/oder ein Vorschlag knapp vor der nächsten Sicherheitsstufe (45–90 %).
  //  B = zeigt A nach oben → Gegner mit höherem Wert (prüft die Grenze), nach unten → niedriger, sonst gleicher Wert;
  //      gut belegte Gegner (viele Duelle) sind verlässlichere Maßstäbe. Etwas Zufall, damit es abwechslungsreich bleibt.
  function calibPick() {
    if (calib.focus) return calibPickFocus();
    const c = SCORE_CATS[calib.cat], pool = calibPool(c);
    if (pool.length < 2) return null;
    const seen = new Set();
    for (const d of latestDuels()) if (d.cat === c.f && pairFresh(d, c)) seen.add([d.a, d.b].sort().join('|'));
    const lean = catLean(c), skip = calib.skip, val = (e) => num(v(e, c.f)), rnd = Math.random;
    const L = (e) => lean.get(e._id) || { n: 0, up: 0, down: 0 };
    const near = (u) => u >= 0.45 && u < 0.9 ? 1 - Math.abs(u - 0.72) / 0.3 : 0;   // am wertvollsten knapp vor „wahrscheinlich“/„sicher“
    const scoreA = (e) => { const l = L(e); return 1.2 / (1 + l.n) + 1.1 * near(Math.max(l.up, l.down)) + 0.35 * rnd(); };
    const order = pool.map(e => [scoreA(e), e]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
    const maxGap = c.vals ? 1 : 0.5;
    for (const a of order.slice(0, 60)) {
      const va = val(a), la = L(a);
      const dir = Math.max(la.up, la.down) >= 0.45 ? (la.up > la.down ? 1 : -1) : 0;
      const opts = pool.filter(b => b !== a && Math.abs(val(b) - va) <= maxGap && (c.f !== 'Sympathy Score' || knownOf(a) === knownOf(b)) && !seen.has([a._id, b._id].sort().join('|')) && !skip.has([a._id, b._id].sort().join('|')));
      if (!opts.length) continue;
      const scoreB = (b) => {
        const d = val(b) - va, lb = L(b);
        const fit = dir ? (Math.sign(d) === dir ? 1 : d === 0 ? 0.45 : 0) : (d === 0 ? 1 : 0.55);
        // gleiche Stufe und Feinwerte nah beieinander: Reihenfolge noch offen → für die Feinwerte am aufschlussreichsten
        let tie = 0;
        if (d === 0) { const fa = fineVal(a, c.f), fb = fineVal(b, c.f); tie = 0.5 * (1 - Math.min(1, Math.abs((fa ? fa.x : va) - (fb ? fb.x : va)) / 0.25)); }
        return 1.3 * fit + tie + 0.5 * Math.min(lb.n, 6) / 6 + 0.45 * rnd();
      };
      const b = opts.map(x => [scoreB(x), x]).sort((x, y) => y[0] - x[0])[0][1];
      return rnd() < .5 ? [a, b] : [b, a];
    }
    return null;
  }
  function openCalib(opts = {}) {
    if (calib) return;
    const el = document.createElement('div');
    el.className = 'calib';
    el.innerHTML = `
      <div class="cb-top">
        <b class="cb-title">${opts.focus ? `⚖️ Einordnen: ${esc(v(byId(opts.focus) || {}, 'Name'))}` : '⚖️ Abgleich'}</b>
        <div class="cb-modes">
          <button class="cb-mode cb-duel" data-cbmode="duel" title="Paare vergleichen (V wechselt)">⚔️ Vergleichen</button>
          <button class="cb-mode cb-open" data-cbmode="sug" title="Vorschläge aus allen Duellen (V wechselt)">💡 Vorschläge <span class="cb-n"></span></button>
        </div>
        <span class="cb-sp"></span>
        ${undoBtnHTML('cb-undo')}
        <button class="btn small cb-reset" title="Bereits verglichene Paare wieder freigeben (Werte und Duelle bleiben)">↺ Paare</button>
        <button class="vw-x" aria-label="Beenden">×</button>
      </div>
      <div class="cb-sub"><div class="cb-cats"></div><span class="cb-count muted"></span></div>
      <div class="cb-q"></div>
      <div class="cb-body"></div>
      <div class="cb-foot"></div>`;
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    calib = { el, cat: Math.max(0, Math.min(SCORE_CATS.length - 1, ui.calibCat || 0)), pair: null, img: [0, 0], answer: null, skip: new Set(), n: 0 };
    if (opts.focus) { calib.focus = { id: opts.focus, max: PLACE_N, perCat: {} }; el.classList.add('focus'); }
    calib.onClose = opts.onClose || null;
    cbSugDirty(); undoUI();
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();   // sonst greift zusätzlich der seitenweite Klick-Handler (doppelt umgeschaltet/rückgängig gemacht)
      const t = ev.target;
      if (t.closest('.vw-x')) return closeCalib();
      if (t.closest('.undo-btn')) return undoLast();
      if (t.closest('[data-plclose]')) return closeCalib();
      if (t.closest('[data-cbmore]')) { calib.focus.max += 3; return calibNext(); }
      const md = t.closest('[data-cbmode]'); if (md) return md.dataset.cbmode === 'sug' ? calibSugList() : calibNext();
      const cc = t.closest('[data-cbcat]'); if (cc) { if (cc.dataset.cbcat === 'all') { calib.sugAll = true; return calibSugList(); } calib.sugAll = false; return calibSetCat(Number(cc.dataset.cbcat)); }
      const nm = t.closest('[data-cbopen]'); if (nm) { const id = nm.dataset.cbopen; closeCalib(); showDetail(id); return; }
      const an = t.closest('[data-cbans]'); if (an) return calibAnswer(an.dataset.cbans);
      const im = t.closest('[data-cbimg]'); if (im) return calibImg(Number(im.dataset.cbimg), ev.shiftKey ? -1 : 1);
      const ap = t.closest('[data-cbapply]'); if (ap) return calibApply(ap.dataset.cbapply, ap.dataset.cat, Number(ap.dataset.val));
      const ks = t.closest('[data-cbkeepsug]'); if (ks) return calibKeepSug(ks.dataset.cbkeepsug, ks.dataset.cat);
      if (t.closest('.cb-reset')) return calibResetView();
      const rs = t.closest('[data-cbreset]'); if (rs) return calibReset(rs.dataset.cbreset);
      if (t.closest('[data-cbback]')) return calibNext();
      if (t.closest('[data-cbnext]')) return calibNext();
      if (t.closest('[data-cbskip]')) { calib.skip.add(calib.pair.map(e => e._id).sort().join('|')); return calibNext(); }

    });
    calibNext();
  }
  function closeCalib() {
    if (!calib) return;
    const after = calib.onClose;
    calib.el.remove(); calib = null;
    if (overlay.hidden && !rater) document.body.style.overflow = '';
    render();
    if (after) after();
  }
  function calibSetCat(i) { if (calib.focus) return; const inList = calib.list && calib.mode === 'sug'; calib.sugAll = false; calib.cat = i; ui.calibCat = i; saveUI(); inList ? calibSugList() : calibNext(); }
  // Hinweis „später entscheiden“: die Entscheidung bleibt in „Offen“, das Paar kommt nicht nochmal
  function calibNext() {
    calib.pair = calibPick(); calib.img = [0, 0]; calib.answer = null;
    calibRender();
  }
  function calibImg(side, d) {
    const e = calib.pair && calib.pair[side]; if (!e) return;
    const n = images(e).length; if (n < 2) return;
    calib.img[side] = (calib.img[side] + d + n) % n;
    calibRender();
  }
  function calibPaneHTML(e, side, reveal) {
    const c = SCORE_CATS[calib.cat], imgs = images(e), k = calib.img[side];
    const src = imgs.length ? R(imgs[k]) : '';
    const x = num(v(e, c.f));
    const win = calib.answer && ((calib.answer === 'a' && side === 0) || (calib.answer === 'b' && side === 1));
    const mark = win ? ' win' : calib.answer === '=' ? ' tie' : calib.answer ? ' lose' : '';
    const dots = imgs.length > 1 ? `<span class="cb-dots">${imgs.slice(0, 12).map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}${imgs.length > 12 ? `<small>${k + 1}/${imgs.length}</small>` : ''}</span>` : '';
    return `<div class="cb-pane${mark}">
      <button class="cb-img" data-cbimg="${side}" title="Antippen: nächstes Bild (Shift: vorheriges)">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" draggable="false" onerror="this.onerror=null;this.src='${esc(thumbUrl(src) || '')}'">` : `<span class="cb-ini">${esc(initials(v(e, 'Name')))}</span>`}
        ${dots}
        <span class="cb-key">${side ? '→' : '←'}</span>
        ${reveal ? `<span class="cb-reveal${win ? ' win' : ''}"><small>${esc(c.label)}</small>${x == null ? '–' : fmtV(x)}</span>` : ''}
        <span class="cb-cap"><span class="cb-nm" data-cbopen="${esc(e._id)}" title="Details öffnen">${esc(v(e, 'Name'))}</span></span>
      </button>
    </div>`;
  }
  // Bewertet ein einzelnes Duell mit den AKTUELLEN Werten (nur als Rückmeldung direkt nach dem Vote)
  function duelEval(d) {
    const c = SCORE_CATS.find(x => x.f === d.cat), A = byId(d.a), B = byId(d.b);
    if (!c || !A || !B) return null;
    const va = num(v(A, c.f)), vb = num(v(B, c.f));
    if (va == null || vb == null) return null;
    if (d.r === '=') return { ok: va === vb, msg: va === vb ? 'Gleich eingeschätzt und gleich bewertet – passt.' : `Gleich eingeschätzt, bewertet ${fmtV(Math.max(va, vb))} gegen ${fmtV(Math.min(va, vb))}.` };
    const win = d.r === 'a' ? A : B, vw = num(v(win, c.f)), vl = d.r === 'a' ? vb : va;
    if (vw > vl) return { ok: true, msg: `${v(win, 'Name')} vorne und auch höher bewertet – passt.` };
    if (vw === vl) return { ok: false, msg: `${v(win, 'Name')} vorne, aber beide ${fmtV(vw)}.` };
    return { ok: false, msg: `Widerspruch: ${v(win, 'Name')} vorne, aber niedriger bewertet (${fmtV(vw)} gegen ${fmtV(vl)}).` };
  }
  // Auswirkung einer Änderung auf die Tool-Note (10er-Skala), z. B. „8,6 → 8,3“
  function noteEffect(e, f, val) {
    const fmt1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
    const a = scoreOf(e), b = scoreOf(Object.assign({}, e, { [f]: String(val) }));
    if (!a || !b) return '';
    const r1 = (x) => Math.round(x * 10) / 10, d = Math.round((r1(b.ten) - r1(a.ten)) * 10) / 10;   // Differenz der angezeigten Werte
    const cap = !d && a.total !== b.total ? (a.ten >= 10 ? ' (bleibt am Maximum)' : a.ten <= 1 ? ' (bleibt am Minimum)' : ' (kaum Änderung)') : '';
    return `Note ${fmt1(a.ten)} → ${fmt1(b.ten)}${d ? ` (${d > 0 ? '+' : '−'}${fmt1(Math.abs(d))})` : cap || ' (gleich)'}`;
  }

  // ---- Vorschläge aus allen gesammelten Duellen ----
  // Pro Eintrag und Kategorie: Welcher Wert erklärt seine Duell-Ergebnisse (gegen die AKTUELLEN Werte der Gegner) am besten?
  // Modell: P(X schlägt Y) = 1 / (1 + e^(−K·(x − y))); „gleich“ zählt halb. Vorwissen: der heutige Wert (Normalverteilung, SD PRIOR_SD),
  // damit einzelne Votes nichts umwerfen. Sicherheit = Anteil der Wahrscheinlichkeit, die auf der vorgeschlagenen Seite liegt.
  const CB_K = 2.2, CB_PRIOR_SD = 0.6, CB_MIN_DUELS = 2;
  const CB_LEVELS = [[0.9, 'sicher', 'hi'], [0.75, 'wahrscheinlich', 'mid'], [0.6, 'möglich', 'lo']];
  const symUnknown = (c, x) => c.f === 'Sympathy Score' && x === 2.5;
  function calibSuggestions() {
    const out = [];
    const by = new Map();   // "id|cat" -> [{ opp, s }]
    for (const d of latestDuels()) {   // je Paar zählt nur der neueste Vote
      const c = SCORE_CATS.find(x => x.f === d.cat); if (!c) continue;
      const A = byId(d.a), B = byId(d.b); if (!A || !B || !rateable(A) || !rateable(B)) continue;
      const va = num(v(A, c.f)), vb = num(v(B, c.f));
      if (va == null || vb == null || symUnknown(c, va) || symUnknown(c, vb)) continue;
      const sa = d.r === 'a' ? 1 : d.r === 'b' ? 0 : 0.5;
      const push = (id, opp, sc) => { const k = id + '|' + c.f; if (!by.has(k)) by.set(k, []); by.get(k).push({ opp, s: sc }); };
      push(A._id, vb, sa); push(B._id, va, 1 - sa);
    }
    for (const [k, list] of by) {
      if (list.length < CB_MIN_DUELS) continue;
      const [id, f] = k.split('|'), e = byId(id), c = SCORE_CATS.find(x => x.f === f);
      const x0 = num(v(e, c.f));
      const grid = catSteps(c).filter(g => !symUnknown(c, g));
      const lp = grid.map(g => {
        let l = -((g - x0) ** 2) / (2 * CB_PRIOR_SD ** 2);
        for (const o of list) { const p = 1 / (1 + Math.exp(-CB_K * (g - o.opp))); l += o.s * Math.log(p) + (1 - o.s) * Math.log(1 - p); }
        return l;
      });
      const mx = Math.max(...lp), w = lp.map(l => Math.exp(l - mx)), sum = w.reduce((a, b) => a + b, 0), post = w.map(x => x / sum);
      const best = grid[post.indexOf(Math.max(...post))];
      if (best === x0) continue;
      const up = best > x0;
      const conf = grid.reduce((a, g, i) => a + ((up ? g > x0 : g < x0) ? post[i] : 0), 0);
      const lvl = CB_LEVELS.find(([t]) => conf >= t); if (!lvl) continue;
      // „so lassen“ gilt, bis der Wert sich ändert oder 2 neue Duelle dazukommen
      const keep = e._calibKeep && e._calibKeep[c.f];
      if (keep && keep.v === x0 && list.length < keep.n + 2) continue;
      // Ergebnis-Übersicht je Gegner-Wert: gewonnen–gleich–verloren
      const tab = new Map();
      for (const o of list) { const t = tab.get(o.opp) || [0, 0, 0]; t[o.s === 1 ? 0 : o.s === 0 ? 2 : 1]++; tab.set(o.opp, t); }
      out.push({ e, c, from: x0, to: best, conf, level: lvl[1], cls: lvl[2], n: list.length, tab: [...tab.entries()].sort((a, b) => a[0] - b[0]) });
    }
    // Sympathie bei Unbekannten: nur Vorschläge innerhalb 2–3 (Eindruck), sonst müsste erst die Bekanntheit geändert werden
    return out.filter(x => !(x.c.f === 'Sympathy Score' && knownOf(x.e) === 'nein' && !SYM_UNKNOWN.includes(x.to))).sort((a, b) => b.conf - a.conf || b.n - a.n);
  }
  // ---------- Feinwerte: genauere Kategorie-Werte aus eigenem Wert + Abgleich-Duellen ----------
  // Gleiches Modell wie die Vorschläge (logistisch, Prior = eigener Wert), aber stetig und auf ±0,5 um den eigenen
  // Wert begrenzt: der eigene Wert bleibt die grobe Stufe, der Feinwert ordnet innerhalb der Stufe.
  // Gegner zählen mit ihrem Feinwert (gemeinsam in mehreren Durchgängen). Nur berechnet, nie gespeichert.
  const FINE_SPAN = 0.5, FINE_STEP = 0.02, FINE_ROUNDS = 4;
  var fineCache = null;
  function fineModel() {
    if (fineCache) return fineCache;
    const own = new Map();   // "id|cat" -> eigener Wert
    const games = new Map(); // "id|cat" -> [{ opp: "id|cat", s }]
    for (const d of latestDuels()) {
      const c = SCORE_CATS.find(x => x.f === d.cat); if (!c) continue;
      const A = byId(d.a), B = byId(d.b); if (!A || !B || !rateable(A) || !rateable(B)) continue;
      const va = num(v(A, c.f)), vb = num(v(B, c.f));
      if (va == null || vb == null || symUnknown(c, va) || symUnknown(c, vb)) continue;
      const ka = A._id + '|' + c.f, kb = B._id + '|' + c.f, sa = d.r === 'a' ? 1 : d.r === 'b' ? 0 : 0.5;
      own.set(ka, va); own.set(kb, vb);
      if (!games.has(ka)) games.set(ka, []); if (!games.has(kb)) games.set(kb, []);
      games.get(ka).push({ opp: kb, s: sa }); games.get(kb).push({ opp: ka, s: 1 - sa });
    }
    let fine = new Map(own);
    for (let r = 0; r < FINE_ROUNDS; r++) {
      const next = new Map();
      for (const [k, list] of games) {
        const x0 = own.get(k), c = SCORE_CATS.find(x => x.f === k.slice(k.indexOf('|') + 1)), steps = catSteps(c);
        const lo = Math.max(steps[0], x0 - FINE_SPAN), hi = Math.min(steps[steps.length - 1], x0 + FINE_SPAN);
        let best = x0, mx = -Infinity; const lp = [];
        for (let g = lo; g <= hi + 1e-9; g += FINE_STEP) {
          let l = -((g - x0) ** 2) / (2 * CB_PRIOR_SD ** 2);
          for (const o of list) { const p = 1 / (1 + Math.exp(-CB_K * (g - fine.get(o.opp)))); l += o.s * Math.log(p) + (1 - o.s) * Math.log(1 - p); }
          lp.push([g, l]); if (l > mx) mx = l;
        }
        // wahrscheinlichster Wert (der Mittelwert würde an den Skalenenden künstlich nach innen gezogen, z. B. jede 5 unter 5)
        for (const [g, l] of lp) if (l === mx) { best = g; break; }
        next.set(k, best);
      }
      fine = new Map([...own, ...next]);
    }
    const n = new Map(); for (const [k, list] of games) n.set(k, list.length);
    return (fineCache = { fine, n });
  }
  // Feinwert einer Kategorie (oder null, wenn es keine Duelle gibt → dann gilt der eigene Wert)
  function fineVal(e, f) { const m = fineModel(), k = e._id + '|' + f; return m.fine.has(k) && m.n.get(k) ? { x: m.fine.get(k), n: m.n.get(k) } : null; }
  // Feine Tool-Note: dieselbe Formel wie scoreOf, mit Feinwerten wo vorhanden
  function fineScoreOf(e) {
    const sc = scoreOf(e); if (!sc) return null;
    let any = false;
    const pseudo = Object.create(e);
    for (const c of SCORE_CATS) { const fv = fineVal(e, c.f); if (fv) { pseudo[c.f] = String(fv.x); any = true; } }
    if (!any) return { ten: sc.ten, fine: false };
    const s2 = scoreOf(pseudo);
    return s2 ? { ten: s2.ten, fine: true } : { ten: sc.ten, fine: false };
  }
  const fmt2 = (x) => x.toFixed(2).replace('.', ',');

  let cbSugCache = null, cbSugIdx = null;
  const cbSugs = () => cbSugCache || (cbSugCache = calibSuggestions());
  const cbSugDirty = () => { cbSugCache = null; cbSugIdx = null; fineCache = null; calibBadgeSoon(); };
  function sugIndex() {
    if (!cbSugIdx) { cbSugIdx = new Map(); for (const x of cbSugs()) { const k = x.e._id; if (!cbSugIdx.has(k)) cbSugIdx.set(k, []); cbSugIdx.get(k).push(x); } }
    return cbSugIdx;
  }
  const sugsOf = (id) => sugIndex().get(id) || [];
  const sugFor = (id, f, minConf = 0) => sugsOf(id).find(x => x.c.f === f && x.conf >= minConf) || null;
  // Zähler am Abgleich-Knopf: sichere + wahrscheinliche Vorschläge (Farbe nach der höchsten Stufe)
  let calibBadgeT = null;
  function calibBadgeSoon() { clearTimeout(calibBadgeT); calibBadgeT = setTimeout(calibBadgeUI, 250); }
  function calibBadgeUI() {
    const list = cbSugs(), hi = list.filter(x => x.cls === 'hi').length, mid = list.filter(x => x.cls === 'mid').length, n = hi + mid;
    const tip = n ? `Abgleich: ${hi} sichere und ${mid} wahrscheinliche Vorschläge (${list.length - n} mögliche)` : '';
    $$('[data-proxy="calib"], [data-action="calib"], #btn-menu').forEach(b => {
      let bd = $('.cb-badge', b);
      if (!n) { if (bd) bd.remove(); b.removeAttribute('data-sug-tip'); return; }
      if (!bd) { bd = document.createElement('span'); bd.className = 'cb-badge'; b.appendChild(bd); }
      bd.textContent = b.id === 'btn-menu' ? '' : String(n);
      bd.className = 'cb-badge ' + (hi ? 'hi' : 'mid') + (b.id === 'btn-menu' ? ' dot' : '');
      b.title = b.dataset.proxy === 'calib' || b.dataset.action === 'calib' ? tip : b.title;
    });
  }
  function calibVerdict() {
    const d = calib.duel, r = duelEval(d);
    if (!r) return '';
    // neue oder geänderte Vorschläge für die beiden gerade verglichenen Einträge
    const ids = [d.a, d.b], hits = cbSugs().filter(x => ids.includes(x.e._id) && x.c.f === d.cat);
    const hint = hits.length ? `<span class="cb-hint">💡 ${hits.map(x => `${esc(v(x.e, 'Name'))} eher ${fmtV(x.to)} (${x.level})`).join(' · ')}</span>` : '';
    return `<div class="cb-verdict ${r.ok ? 'ok' : 'warn'}"><span>${r.ok ? '✓ ' : '⚠︎ '}${esc(r.msg)}</span>${hint}
      <span class="cb-fixes"><button class="btn small primary" data-cbnext>weiter <kbd>Enter</kbd></button></span></div>`;
  }
  // Liste der Vorschläge (aktuelle Kategorie oder alle)
  // Mini-Kachel mit Sammelkarten-Overlay (vorher / nachher)
  function sugCardHTML(e, label, hl) {
    const img = images(e)[0], src = img ? R(img) : '';
    return `<figure class="sg-card${hl ? ' after ' + hl.dir : ''}"><div class="sg-img"><span class="sg-ini">${esc(initials(v(e, 'Name')))}</span>${src ? `<img data-eid="${esc(e._id)}" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-alt="${esc(thumbUrl(src) || '')}" onerror="if(this.dataset.alt&&this.src!==this.dataset.alt){this.src=this.dataset.alt}else{this.remove()}">` : ''}${futHTML(e, hl)}</div><figcaption>${label}</figcaption></figure>`;
  }
  function sugDots(tab) {
    return tab.map(([o, t]) => `<span class="sg-vs"><i>gegen ${fmtV(o)}</i>${'<b class="w" title="gewonnen"></b>'.repeat(t[0])}${'<b class="t" title="gleich"></b>'.repeat(t[1])}${'<b class="l" title="verloren"></b>'.repeat(t[2])}</span>`).join('');
  }
  // Ein Vorschlag als Karte mit Vorher/Nachher-Kacheln (Vorschlagsliste, Einordnen-Ergebnis)
  function sugArticleHTML(x, tag) {
      const dir = x.to > x.from ? 'up' : 'down', pct = Math.round(x.conf * 100);
      const after = Object.assign({}, x.e, { [x.c.f]: String(x.to) });
      const sa = scoreOf(after); if (sa) { after.Score = (Math.round(sa.ten * 10) / 10).toFixed(1); after['My Rating'] = String(Math.round(sa.ten)); }
      const sb = scoreOf(x.e), r1 = (t) => Math.round(t * 10) / 10, f1 = (t) => r1(t).toFixed(1).replace('.', ',');
      const dn = sa && sb ? Math.round((r1(sa.ten) - r1(sb.ten)) * 10) / 10 : null;
      const note = sa && sb ? `<span class="sg-note ${dn > 0 ? 'up' : dn < 0 ? 'down' : ''}">Tool-Note ${f1(sb.ten)} → <b>${f1(sa.ten)}</b>${dn ? ` (${dn > 0 ? '+' : '−'}${f1(Math.abs(dn))})` : ` (${sb.ten >= 10 ? 'bleibt am Maximum' : 'gleich'})`}</span>` : '<span class="sg-note muted">Tool-Note noch nicht vollständig</span>';
      return `<article class="sg ${dir} ${x.cls}">
        <div class="sg-cards">${sugCardHTML(x.e, 'heute')}<span class="sg-to ${dir}">${dir === 'up' ? '▲' : '▼'}</span>${sugCardHTML(after, 'nachher', { f: x.c.f, dir })}</div>
        <div class="sg-info">
          <div class="sg-top"><span class="cb-conf ${x.cls}">${x.level}</span><span class="sg-meter" title="${pct} % Wahrscheinlichkeit, dass der Wert eher ${dir === 'up' ? 'höher' : 'niedriger'} liegt"><i style="width:${pct}%"></i></span><span class="sg-pct">${pct} %</span></div>
          <button class="sg-name linklike" data-cbopen="${esc(x.e._id)}">${esc(v(x.e, 'Name'))}</button>${tag ? `<span class="pl-tag">${esc(tag)}</span>` : ''}
          <div class="sg-change"><span class="sg-cat">${esc(x.c.label)}</span><span class="sg-from">${fmtV(x.from)}</span><span class="sg-arr ${dir}">→</span><span class="sg-new ${dir}">${fmtV(x.to)}</span></div>
          ${note}
          <div class="sg-ev"><span class="muted">${x.n} Duelle</span>${sugDots(x.tab)}</div>
          <div class="sg-btns"><button class="btn small primary" data-cbapply="${esc(x.e._id)}" data-cat="${esc(x.c.f)}" data-val="${x.to}">${esc(x.c.label)} auf ${fmtV(x.to)} setzen</button><button class="btn small" data-cbkeepsug="${esc(x.e._id)}" data-cat="${esc(x.c.f)}">so lassen</button></div>
        </div></article>`;
  }
  function calibSugList() {
    const { el } = calib, all = !!calib.sugAll, c = SCORE_CATS[calib.cat];
    calib.list = true; calib.mode = 'sug';
    const list = cbSugs().filter(x => all || x.c.f === c.f);
    const cnt = (k) => list.filter(x => x.cls === k).length, ups = list.filter(x => x.to > x.from).length;
    $('.cb-q', el).innerHTML = `<span class="cb-qlabel">💡 Vorschläge</span><span class="cb-qcat">${all ? 'alle Kategorien' : esc(c.label)}</span>`;
    const head = list.length ? `<div class="sg-sum"><span class="cb-conf hi">${cnt('hi')} sicher</span><span class="cb-conf mid">${cnt('mid')} wahrscheinlich</span><span class="cb-conf lo">${cnt('lo')} möglich</span><span class="sg-sep"></span><span class="sg-dir up">▲ ${ups} höher</span><span class="sg-dir down">▼ ${list.length - ups} niedriger</span></div>` : '';
    $('.cb-body', el).innerHTML = `<div class="cb-list sg-list">${head}${list.length ? list.map(x => sugArticleHTML(x)).join('') : `<div class="sg-empty"><div class="sg-empty-ico">⚖️</div><p>Keine Vorschläge${all ? '' : ` in ${esc(c.label)}`}.</p><p class="muted">Vorschläge entstehen, sobald ein Eintrag mindestens ${CB_MIN_DUELS} Duelle hat und die Ergebnisse klar in eine Richtung zeigen.</p></div>`}
      <p class="muted cb-help">Punkte: <b class="sg-dot w"></b> gewonnen · <b class="sg-dot t"></b> gleich · <b class="sg-dot l"></b> verloren, jeweils gegen Gegner mit diesem Wert. Sicherheit: <span class="cb-conf hi">sicher</span> ab 90 % · <span class="cb-conf mid">wahrscheinlich</span> ab 75 % · <span class="cb-conf lo">möglich</span> ab 60 %. Gerechnet wird mit den heutigen Werten der Gegner – änderst du einen Wert, ordnen sich die Vorschläge neu. „So lassen“ gilt, bis zwei neue Duelle dazukommen.</p></div>`;
    $('.cb-foot', el).innerHTML = `<div class="cb-ans"><button class="btn primary" data-cbback>⚔️ weiter vergleichen <kbd>V</kbd></button></div>`;
    calibCount();
  }
  function calibFocusDone() {
    const { el } = calib, F = byId(calib.focus.id);
    calib.list = true; calib.mode = 'done';
    const mine = cbSugs().filter(x => x.e._id === calib.focus.id);
    $('.cb-q', el).innerHTML = `<b>${calib.n ? `${calib.n} Duell${calib.n === 1 ? '' : 'e'} für ${esc(v(F, 'Name'))}` : `Keine passenden Gegner für ${esc(v(F, 'Name'))}`}</b>`;
    const res = mine.length ? `<p>Das deutet auf eine Anpassung hin:</p><div class="sg-list pl-own">${mine.map(x => sugArticleHTML(x)).join('')}</div>`
      : (calib.n ? `<p class="pl-ok">✓ Passt soweit – keine klare Abweichung.</p><p class="muted">Mit mehr Duellen wird das Bild genauer; Vorschläge erscheinen auch später im Abgleich.</p>` : `<p class="muted">Es gibt gerade niemanden mit gleichem oder benachbartem Wert, gegen den noch nicht verglichen wurde.</p>`);
    // aktuelle Werte mit Hinweis auf Vorschläge, damit man sieht, wo die Person steht
    const sc = scoreOf(F);
    const vals = `<div class="pl-vals">${sc ? `<div class="pl-v main"><span>Tool-Note</span><b>${sc.ten.toFixed(1).replace('.', ',')}</b></div>` : ''}${SCORE_CATS.map(c => {
      const x = num(v(F, c.f)), sg = mine.find(y => y.c.f === c.f && y.cls !== 'lo');
      return `<div class="pl-v${sg ? ' ' + (sg.to > sg.from ? 'up' : 'down') : ''}"><span>${esc(c.label)}</span><b>${x == null || symUnknown(c, x) ? '–' : fmtV(x)}${sg ? ` <em>→ ${fmtV(sg.to)}</em>` : ''}</b></div>`;
    }).join('')}</div>`;
    // auch Vorschläge bei anderen (zuerst die Gegner aus dieser Runde) – sicher/wahrscheinlich
    const opp = calib.opps || new Set();
    const others = cbSugs().filter(x => x.e._id !== F._id && x.cls !== 'lo').sort((a, b) => (opp.has(b.e._id) - opp.has(a.e._id)) || b.conf - a.conf);
    const oth = others.length ? `<div class="pl-others"><h4>Weitere Vorschläge <span class="muted">${others.length} sicher/wahrscheinlich${others.some(x => opp.has(x.e._id)) ? ' · Gegner aus dieser Runde zuerst' : ''}</span></h4>
      <div class="sg-list">${others.slice(0, 8).map(x => sugArticleHTML(x, opp.has(x.e._id) ? 'Gegner aus dieser Runde' : '')).join('')}</div>
      ${others.length > 8 ? `<p class="muted">… und ${others.length - 8} weitere im Abgleich unter „💡 Vorschläge“.</p>` : ''}</div>` : '';
    $('.cb-body', el).innerHTML = `<div class="cb-list pl-done">${vals}${res}${oth}</div>`;
    $('.cb-foot', el).innerHTML = `<div class="cb-ans">${calib.n ? `<button class="btn" data-cbmore>3 weitere Duelle</button>` : ''}<button class="btn primary" data-plclose>${rater ? '← zurück zur Bewertung' : 'fertig'}</button></div>`;
    calibCount();
  }
  function calibCount() {
    if (calib.focus) {
      const n = calib.n, mx = calib.focus.max;
      $('.cb-count', calib.el).textContent = calib.pair && !calib.answer ? `Duell ${n + 1} von ${mx}` : `${n} von ${mx}`;
      return;
    }
    const c = SCORE_CATS[calib.cat], since = pairsSince(c.f), el = calib.el;
    const done = duels.filter(d => d.cat === c.f).length, fresh = duels.filter(d => d.cat === c.f && d.ts > since).length, pool = calibPool(c).length;
    const sug = cbSugs(), strong = sug.filter(x => x.cls !== 'lo');
    const sugMode = calib.list && calib.mode === 'sug', duelMode = !calib.list;
    // Kategorie-Chips: Duelle + Vorschläge je Kategorie; im Vorschlags-Modus zusätzlich „Alle“
    $('.cb-cats', el).innerHTML = (sugMode ? `<button class="cb-chip${calib.sugAll ? ' on' : ''}" data-cbcat="all"><span>Alle</span>${sug.length ? `<em class="${strong.some(x => x.cls === 'hi') ? 'hi' : strong.length ? 'mid' : 'lo'}">${sug.length}</em>` : ''}</button>` : '')
      + SCORE_CATS.map((x, i) => {
        const ns = sug.filter(y => y.c.f === x.f), hi = ns.some(y => y.cls === 'hi'), mid = ns.some(y => y.cls === 'mid');
        const on = i === calib.cat && !(sugMode && calib.sugAll);
        return `<button class="cb-chip${on ? ' on' : ''}" data-cbcat="${i}" title="${esc(x.label)} · Taste ${x.key}${ns.length ? ` · ${ns.length} Vorschläge` : ''}"><span>${esc(x.label)}</span>${ns.length ? `<em class="${hi ? 'hi' : mid ? 'mid' : 'lo'}">${ns.length}</em>` : ''}<kbd>${x.key}</kbd></button>`;
      }).join('');
    const st = calib.stats || { ok: 0, warn: 0 };
    $('.cb-count', el).innerHTML = duelMode
      ? `<b>${done}</b> Duelle in ${esc(c.label)}${since ? ` <span title="seit dem letzten Zurücksetzen">(${fresh} neu)</span>` : ''} · ${pool} bewertet${calib.n ? ` · Runde: <b>${calib.n}</b> <span class="ok">✓ ${st.ok}</span> <span class="warn">⚠︎ ${st.warn}</span>` : ''}`
      : sugMode ? `<b>${sug.length}</b> Vorschläge aus ${duels.length} Duellen` : '';
    const ob = $('.cb-open', el), n = $('.cb-n', ob);
    n.textContent = strong.length ? strong.length : sug.length ? sug.length : '';
    n.className = 'cb-n ' + (strong.some(x => x.cls === 'hi') ? 'hi' : strong.length ? 'mid' : 'lo');
    ob.title = `${strong.length} sichere/wahrscheinliche, ${sug.length} insgesamt (V wechselt)`;
    ob.classList.toggle('on', sugMode); $('.cb-duel', el).classList.toggle('on', duelMode);
  }
  function calibRender() {
    const { el } = calib, c = SCORE_CATS[calib.cat];
    calib.list = false; calib.mode = 'duel';
    const pool = calibPool(c).length;
    calibCount();
    if (!calib.pair && calib.focus) return calibFocusDone();
    if (!calib.pair) {
      $('.cb-q', el).innerHTML = '';
      $('.cb-body', el).innerHTML = `<div class="cb-empty"><p>${pool < 2 ? `In der aktuellen Liste sind in „${esc(c.label)}“ weniger als zwei Einträge bewertet.` : `Für „${esc(c.label)}“ gibt es gerade keine neuen Paare mit gleichem oder benachbartem Wert.`}</p>${pool >= 2 ? `<p><button class="btn primary" data-cbreset="cat">↺ Paare in ${esc(c.label)} wieder freigeben</button></p><p class="muted">Deine Duelle bleiben erhalten; ein erneuter Vote zu einem Paar ersetzt den alten. Oder andere Kategorie wählen.</p>` : '<p class="muted">Andere Kategorie wählen oder die Vorschläge ansehen.</p>'}</div>`;
      $('.cb-foot', el).innerHTML = '';
      return;
    }
    const [A, B] = calib.pair, rev = !!calib.answer, r0 = calib.answer;
    $('.cb-q', el).innerHTML = `<span class="cb-qlabel">Wer ist stärker in</span><span class="cb-qcat">${esc(c.label)}</span>${c.hint ? `<span class="cb-qhint">${esc(c.hint)}</span>` : ''}`;
    const vsTxt = !rev ? 'VS' : r0 === '=' ? '=' : r0 === 'a' ? '◀' : '▶';
    $('.cb-body', el).innerHTML = calibPaneHTML(A, 0, rev) + `<div class="cb-vs${rev ? ' done' : ''}"><span>${vsTxt}</span></div>` + calibPaneHTML(B, 1, rev);
    $('.cb-foot', el).innerHTML = rev ? calibVerdict()
      : `<div class="cb-ans"><button class="cb-a left" data-cbans="a"><kbd>←</kbd> links</button><button class="cb-a tie" data-cbans="="><kbd>↓</kbd> gleich</button><button class="cb-a right" data-cbans="b">rechts <kbd>→</kbd></button></div>
         <p class="muted cb-help">Werte sind verdeckt, bis du entschieden hast · Bild antippen bzw. <kbd>Q</kbd>/<kbd>P</kbd> = nächstes Bild · <kbd>Leertaste</kbd> überspringen · <kbd>V</kbd> Vorschläge · <kbd>Esc</kbd> beenden</p>`;
  }
  function calibAnswer(r) {
    if (!calib.pair || calib.answer) return;
    const c = SCORE_CATS[calib.cat], [A, B] = calib.pair;
    calib.answer = r; calib.n++;
    calib.duel = { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cat: c.f, a: A._id, b: B._id, va: num(v(A, c.f)), vb: num(v(B, c.f)), r, ts: Date.now() };
    duels.push(calib.duel); cbSugDirty();
    const ev0 = duelEval(calib.duel); calib.stats = calib.stats || { ok: 0, warn: 0 }; if (ev0) calib.stats[ev0.ok ? 'ok' : 'warn']++;
    calib.opps = calib.opps || new Set(); calib.opps.add(A._id); calib.opps.add(B._id);
    saveDuels();
    calibRender();
  }
  function calibApply(id, f, val) {
    const c = SCORE_CATS.find(x => x.f === f), e = byId(id); if (!c || !e) return;
    setScore(id, f, val);
    if (e._calibKeep && e._calibKeep[f]) { delete e._calibKeep[f]; }
    cbSugDirty();
    const old = undoStack[undoStack.length - 1];
    toast(`${v(e, 'Name')}: ${c.label} → ${fmtV(val)}`, 'ok', old && old.id === id && old.f === f ? { label: 'Rückgängig', fn: undoLast } : null);
    calib.focus ? calibFocusDone() : calibSugList();
  }
  function calibKeepSug(id, f) {
    keepSuggestion(id, f);
    calib.focus ? calibFocusDone() : calibSugList();
  }
  // „↺ Paare“: Duelle bleiben als Grundlage für die Vorschläge erhalten; es wird nur ein Zeitpunkt gemerkt,
  // ab dem schon verglichene Paare wieder vorkommen dürfen (pairsResetAt, wird mitsynchronisiert)
  const pairsSince = (f) => num(pairsResetAt[f]) || 0;
  async function savePairsReset() {
    try { await idbSet('pairsResetAt', pairsResetAt); if (SYNC) SYNC.changed(); }
    catch (err) { toast('Speichern fehlgeschlagen: ' + (err && err.message || err), 'err'); }
  }
  function calibResetView() {
    const c = SCORE_CATS[calib.cat], { el } = calib;
    calib.list = true; calib.mode = 'reset';
    $('.cb-q', el).innerHTML = `<b>Verglichene Paare wieder freigeben</b>`;
    $('.cb-body', el).innerHTML = `<div class="cb-list"><p>Danach können schon verglichene Paare wieder vorkommen. <b>Deine Werte und alle bisherigen Duelle bleiben erhalten</b> – sie zählen weiter für die Vorschläge. Ein erneuter Vote zum selben Paar wirkt als Bestätigung oder Widerspruch.</p>
      <div class="cb-fixes" style="margin-top:12px"><button class="btn" data-cbreset="cat">nur ${esc(c.label)}</button><button class="btn" data-cbreset="all">alle Kategorien</button></div></div>`;
    $('.cb-foot', el).innerHTML = `<div class="cb-ans"><button class="btn primary" data-cbback>⚔️ weiter vergleichen <kbd>V</kbd></button></div>`;
    calibCount();
  }
  function calibReset(scope) {
    const c = SCORE_CATS[calib.cat], now = Date.now();
    for (const x of SCORE_CATS) if (scope === 'all' || x.f === c.f) pairsResetAt[x.f] = now;
    savePairsReset(); calib.skip = new Set();
    toast(scope === 'all' ? 'Paare in allen Kategorien wieder freigegeben – Duelle bleiben für die Vorschläge.' : `Paare in ${c.label} wieder freigegeben – Duelle bleiben für die Vorschläge.`, 'ok');
    calibNext();
  }
  function calibKey(ev) {
    if (ev.target.closest && ev.target.closest('input, textarea, select')) return;
    const k = ev.key;
    if (k === 'Escape') { ev.preventDefault(); return closeCalib(); }
    const ci = SCORE_CATS.findIndex(c => c.key === k.toUpperCase());
    if (ci >= 0 && !ev.ctrlKey && !ev.metaKey && !calib.focus) { ev.preventDefault(); return calibSetCat(ci); }
    if ((k === 'z' || k === 'Z') && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); return undoLast(); }
    if ((k === 'v' || k === 'V') && !calib.focus && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); return calib.list && calib.mode === 'sug' ? calibNext() : calibSugList(); }
    if (calib.list) { if (k === 'Enter') { ev.preventDefault(); calib.focus && !calib.pair ? closeCalib() : calibNext(); } return; }
    if (!calib.pair) return;
    if (!calib.answer) {
      if (k === 'ArrowLeft') { ev.preventDefault(); return calibAnswer('a'); }
      if (k === 'ArrowRight') { ev.preventDefault(); return calibAnswer('b'); }
      if (k === 'ArrowDown' || k === '=' || k === '0') { ev.preventDefault(); return calibAnswer('='); }
      if (k === ' ') { ev.preventDefault(); calib.skip.add(calib.pair.map(e => e._id).sort().join('|')); return calibNext(); }
    } else if (k === 'Enter' || k === ' ') { ev.preventDefault(); return calibNext(); }
    if (k === 'q' || k === 'Q') { ev.preventDefault(); return calibImg(0, 1); }
    if (k === 'p' || k === 'P') { ev.preventDefault(); return calibImg(1, 1); }
  }

  function openRaterFor(id) {
    const keep = ui.raterOnlyOpen; ui.raterOnlyOpen = false;
    closeModal(true);
    openRater();
    ui.raterOnlyOpen = keep;
    if (rater) { rater.fromDetail = true; const i = rater.ids.indexOf(id); if (i >= 0) { rater.i = i; raterShow(); } else { rater.ids.unshift(id); rater.i = 0; raterShow(); } }
  }
  function raterEntry() { return rater && byId(rater.ids[rater.i]); }
  function raterShow() {
    if (rater && rater.ids[rater.i]) lbSetActive(rater.ids[rater.i]);
    const e = raterEntry(); if (!e) return;
    const { el } = rater;
    $('.rt-name', el).textContent = (isTrue(e.Favorite) ? '♥ ' : '') + v(e, 'Name');
    $('.rt-count', el).textContent = `${rater.i + 1} / ${rater.ids.length}` + (rater.done ? ` · ${rater.done} bewertet` : '');
    $('.rt-meta', el).innerHTML = [natDisplay(e), ageShort(e), v(e, 'Professions'), siteRating(e) != null ? `meine Babepedia-Note ${v(e, 'User Rating')}` : '', v(e, 'Global Rating') ? `Babepedia Ø ${v(e, 'Global Rating')}` : '', e._ranker ? `Ranker ${e._ranker.tier} · ${e._ranker.score}` : '', v(e, 'My Rating (old)') ? `alte eigene Note ${v(e, 'My Rating (old)')}` : ''].filter(Boolean).map(esc).join(' · ');
    rater.img = 0; rater.refOpen = {}; rater.preview = null; rater.startScored = hasScore(e);
    if (rater.cmp) { rater.cmp.remove(); rater.cmp = null; }
    const ta = $('.rt-notes textarea', el); ta.value = e.Notes || ''; ta.dataset.eid = e._id;
    raterImgShow(); raterCats();
    const nx = byId(rater.ids[rater.i + 1]); if (nx) { const u = images(nx)[0]; if (u) { const p = new Image(); p.referrerPolicy = 'no-referrer'; p.src = R(u); } }
  }
  function raterImgShow() {
    const e = raterEntry(), imgs = images(e), { el } = rater;
    rater.peek = null;
    const img = $('.rt-stage img', el), err = $('.rt-stage .vw-err', el);
    err.hidden = true; img.hidden = !imgs.length;
    $('.rt-imgc', el).textContent = imgs.length > 1 ? `${rater.img + 1} / ${imgs.length}` : '';
    const cb = $('.rt-cover', el), isCover = imgs.length && rater.img === 0;
    cb.hidden = !imgs.length;
    cb.classList.toggle('on', !!isCover); cb.classList.toggle('checked', !!isCover && coverChecked(e));
    cb.textContent = coverBtnText(e, isCover) + ' (K)';
    if (!imgs.length) { err.hidden = false; err.textContent = 'Keine Bilder'; return; }
    const full = R(imgs[rater.img]), alts = [full, thumbUrl(full)].filter((x, i, a) => x && a.indexOf(x) === i);
    let k = 0;
    img.onerror = () => { if (++k < alts.length) img.src = alts[k]; else { img.hidden = true; err.hidden = false; err.textContent = 'Bild lässt sich nicht laden'; } };
    img.src = alts[0];
  }
  function raterImg(d) { const n = images(raterEntry()).length; if (n < 2) return; rater.img = (rater.img + d + n) % n; raterImgShow(); }
  function raterCats() {
    const e = raterEntry(), { el } = rater;
    if (!rateable(e)) { const rf = rater.refEl || (rater.refEl = $('.rt-ref', el)); if (rf.parentElement !== $('.rt-panel', el)) $('.rt-sum', el).after(rf); $('.rt-cats', el).innerHTML = adultAskHTML(e); $('.rt-sum', el).innerHTML = ''; rf.innerHTML = ''; return; }
    const ref = rater.refEl || (rater.refEl = $('.rt-ref', el));
    if (ref.parentElement !== $('.rt-panel', el)) $('.rt-sum', el).after(ref);   // vor dem Neuzeichnen der Kategorien in Sicherheit bringen
    $('.rt-cats', el).innerHTML = SCORE_CATS.map((c, i) => scoreRow(e, c, i, i === rater.cat)).join('') + primaryRowHTML(e);
    $('.rt-sum', el).innerHTML = scoreSummary(e) + entrySugHTML(e);
    // Handy: Vergleich direkt unter die markierte Kategorie, damit er ohne Scrollen sichtbar ist
    const narrow = window.matchMedia('(max-width: 760px)').matches;
    if (narrow) { const row = $$('.rt-cats .sc-row', el)[rater.cat]; if (row) row.after(ref); }
    ref.classList.toggle('inline', narrow);
    const pb = $('[data-rt-place]', el); if (pb) pb.hidden = !hasScore(e);
    // Zähler: sichere/wahrscheinliche Vorschläge insgesamt
    const sb = $('[data-rt-sugs]', el);
    if (sb) { const all = cbSugs(), n = all.filter(x => x.cls !== 'lo').length; sb.hidden = !n; sb.innerHTML = `💡 ${n} Vorschlag${n === 1 ? '' : 'e'}`; sb.classList.toggle('hi', all.some(x => x.cls === 'hi')); }
    raterRef();
  }
  // Vergleich: wer liegt in der markierten Kategorie gleich, eine Stufe darüber und darunter?
  // Zeigt den gesetzten Wert – oder (Maus) den Wert, über dem der Zeiger gerade steht.
  function raterRef() {
    const e = raterEntry(), { el } = rater;
    const ci = rater.preview ? rater.preview.cat : rater.cat, c = SCORE_CATS[ci];
    const cur = num(e[c.f]);
    const center = rater.preview ? rater.preview.val : cur;
    const box = $('.rt-ref', el);
    const byVal = new Map();
    for (const x of entries) { const n = num(x[c.f]); if (n != null && x._id !== e._id) (byVal.get(n) || byVal.set(n, []).get(n)).push(x); }
    if (!byVal.size) { box.innerHTML = `<div class="muted rt-ref-empty">Vergleich: Sobald andere Einträge in „${esc(c.label)}“ bewertet sind, siehst du hier, wer gleich, darüber und darunter liegt.</div>`; return; }
    const lbl = (n) => String(n).replace('.5', '½');
    if (center == null) {
      box.innerHTML = `<div class="rt-ref-head"><b>${esc(c.label)}</b> <span class="muted">– ${TOUCH() ? 'Wert antippen' : 'Wert wählen (oder mit der Maus über eine Zahl fahren)'}, dann siehst du, wer gleich, darüber und darunter liegt.</span></div>
        <div class="rt-ref-dist">${[...byVal.keys()].sort((a, b) => b - a).map(n => `<span>${lbl(n)}: ${byVal.get(n).length}</span>`).join('')}</div>`;
      return;
    }
    const vals = [...byVal.keys()].sort((a, b) => a - b);
    const above = vals.find(n => n > center), below = [...vals].reverse().find(n => n < center);
    const sortPeers = (list) => list.slice().sort((a, b) => (imgState(a) === 'none') - (imgState(b) === 'none') || (num(b.Score) ?? 0) - (num(a.Score) ?? 0));
    const open = rater.refOpen || {};
    const steps = catSteps(c), top = Math.max(...steps), bottom = Math.min(...steps);
    const row = (n, kind) => {
      if (kind === 'up' && center >= top) return '';       // über dem Höchstwert gibt es nichts
      if (kind === 'down' && center <= bottom) return '';
      if (n == null) return `<div class="rt-ref-row empty"><span class="rt-ref-lbl">${kind === 'up' ? '▲ darüber' : '▼ darunter'}</span><span class="muted">– noch niemand</span></div>`;
      const peers = sortPeers(byVal.get(n) || []);
      const lim = open[n] ? 24 : 6;
      return `<div class="rt-ref-row ${kind}">
        <button class="rt-ref-lbl" data-ref-set="${n}" title="Diesen Wert setzen">${kind === 'up' ? '▲' : kind === 'down' ? '▼' : '='} <b>${lbl(n)}</b> <span class="muted">${peers.length}</span></button>
        <div class="rt-ref-strip">${peers.slice(0, lim).map(x => `<button class="rt-ref-item" data-ref-open="${esc(x._id)}" title="${esc(v(x, 'Name'))}${x.Score ? ' · ♥ ' + esc(String(x.Score).replace('.', ',')) : ''}">${coverTag(x)}<span>${esc(v(x, 'Name'))}</span></button>`).join('')}
          ${peers.length > lim ? `<button class="rt-ref-more" data-ref-more="${n}">+${peers.length - lim}</button>` : ''}${!peers.length ? '<span class="muted">– noch niemand</span>' : ''}</div>
      </div>`;
    };
    // Handy: kompakte Leiste (eine Zeile, waagerecht wischen) – „mehr“ klappt die ausführliche Ansicht auf, ✕ blendet aus
    const narrow = window.matchMedia('(max-width: 760px)').matches, mode = ui.raterCmp || 'compact';
    box.classList.toggle('compact', narrow && mode === 'compact');
    box.classList.toggle('off', narrow && mode === 'off');
    if (narrow && mode === 'off') { box.innerHTML = `<button class="rt-cmp-on" data-cmp-mode="compact">⇄ Vergleich mit anderen zeigen</button>`; return; }
    if (narrow && mode === 'compact') {
      const grp = (n, kind) => {
        if (n == null || (kind === 'up' && center >= top) || (kind === 'down' && center <= bottom)) return '';
        const peers = sortPeers(byVal.get(n) || []); if (!peers.length && kind !== 'same') return '';
        return `<span class="cm-g ${kind}"><button class="cm-l" data-ref-set="${n}" title="${lbl(n)} setzen">${kind === 'up' ? '▲' : kind === 'down' ? '▼' : '='}<b>${lbl(n)}</b><i>${peers.length}</i></button>${peers.slice(0, kind === 'same' ? 6 : 4).map(x => `<button class="cm-i" data-ref-open="${esc(x._id)}" title="${esc(v(x, 'Name'))}">${coverTag(x)}</button>`).join('')}${peers.length > (kind === 'same' ? 6 : 4) ? `<span class="cm-more">+${peers.length - (kind === 'same' ? 6 : 4)}</span>` : ''}</span>`;
      };
      box.innerHTML = `<div class="cm-bar"><div class="cm-strip">${grp(above, 'up')}${grp(center, 'same')}${grp(below, 'down')}</div>
        <span class="cm-btns"><button data-cmp-mode="full" title="Ausführlicher Vergleich mit Namen">⤢</button><button data-cmp-mode="off" title="Vergleich ausblenden">✕</button></span></div>`;
      return;
    }
    box.innerHTML = `<div class="rt-ref-head"><b>${esc(c.label)}</b> <span class="muted">${rater.preview ? 'Vorschau für ' + lbl(center) : 'Vergleich zu ' + lbl(center)} – ${TOUCH() ? 'Bild antippen = Gegenüberstellung' : 'Klick auf ein Bild zeigt es groß'}, auf den Wert setzt ihn</span>${narrow ? '<button class="rt-cmp-less" data-cmp-mode="compact" title="Kompakt">⤡ kompakt</button>' : ''}</div>
      ${row(above, 'up')}${row(center, 'same')}${row(below, 'down')}`;
  }
  function raterSet(ci, val, advance) {
    const e = raterEntry(); if (!e || ci < 0) return;
    rater.preview = null;
    const c = SCORE_CATS[ci];
    const before = hasScore(e);
    setScore(e._id, c.f, val);
    if (!before && hasScore(e)) rater.done++;
    rater.last = ci;
    if (advance) rater.cat = Math.min(SCORE_CATS.length - 1, ci + 1);
    else rater.cat = ci;
    raterCats();
    $('.rt-count', rater.el).textContent = `${rater.i + 1} / ${rater.ids.length}` + (rater.done ? ` · ${rater.done} bewertet` : '');
  }
  // Gegenüberstellung (vor allem Handy): aktuelles Bild links, Vergleichsperson rechts, Antippen schließt
  const TOUCH = () => window.matchMedia('(hover: none)').matches;
  function raterCompare(id) {
    const e = raterEntry(), x = byId(id); if (!e || !x) return;
    const c = SCORE_CATS[rater.preview ? rater.preview.cat : rater.cat];
    const side = (y, img) => { const u = img || images(y)[0]; const src = u ? R(u) : ''; const val = num(v(y, c.f));
      return `<div class="rt-cmp-side"><div class="rt-cmp-img">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${esc(thumbUrl(src) || '')}'">` : `<span>${esc(initials(v(y, 'Name')))}</span>`}</div>
        <div class="rt-cmp-n"><b>${esc(v(y, 'Name'))}</b><span>${esc(c.label)}: ${val == null ? '–' : fmtV(val)}</span></div></div>`; };
    if (rater.cmp) rater.cmp.remove();
    const box = document.createElement('div'); box.className = 'rt-cmp';
    box.innerHTML = `<div class="rt-cmp-in">${side(e, images(e)[rater.img])}${side(x)}</div><p class="muted">antippen zum Schließen</p>`;
    rater.el.appendChild(box); rater.cmp = box;
  }
  // Einordnen: kurze Duelle nur mit dem aktuellen Eintrag; danach zurück in den Bewertungsmodus
  function raterPlace(thenNext) {
    const e = raterEntry(); if (!e || !hasScore(e)) return;
    if (rater.saveNote) rater.saveNote();
    rater.placed = rater.placed || new Set(); rater.placed.add(e._id);
    // Nach dem Einordnen zurück zum selben Eintrag: Bewertung (evtl. angepasst) und Vorschläge sehen; „Weiter“ geht dann ohne erneutes Einordnen zum nächsten
    openCalib({ focus: e._id, onClose: () => { if (!rater) return; raterCats(); const n = sugsOf(e._id).filter(x => x.cls !== 'lo').length; if (n) toast(`${n} Vorschlag${n === 1 ? '' : 'e'} für ${v(e, 'Name')} – unter der Tool-Note.`, 'ok'); } });
  }
  function raterStep(d, noPlace) {
    if (rater.saveNote) rater.saveNote();
    const cur = raterEntry();
    if (d > 0 && !noPlace && ui.raterPlace && cur && hasScore(cur) && !rater.startScored && !(rater.placed && rater.placed.has(cur._id))) { raterPlace(true); return; }
    const n = rater.i + d;
    if (n < 0) return;
    if (n >= rater.ids.length) { toast(`Fertig – ${rater.done} Einträge bewertet.`, 'ok'); closeRater(); return; }
    rater.i = n; rater.cat = 0; rater.last = null; raterShow();
  }
  function raterCover() {
    const e = raterEntry(); if (!e || rater.peek) return;
    const u = images(e)[rater.img];
    if (coverAction(e, u)) rater.img = Math.max(0, images(e).indexOf(u));
    raterImgShow();
  }
  function raterKey(ev) {
    const k = ev.key;
    // Beim Tippen in den Notizen keine Tastenkürzel; Esc verlässt das Feld
    if (ev.target && ev.target.closest && ev.target.closest('.rt-notes')) { if (k === 'Escape') { ev.preventDefault(); rater.saveNote(); ev.target.blur(); } return; }
    if (k === 'Escape') { closeRater(); return; }
    if (k === 'n' || k === 'N') { ev.preventDefault(); $('.rt-notes textarea', rater.el).focus(); return; }
    if (k === 'k' || k === 'K') { ev.preventDefault(); raterCover(); return; }
    if (/^[1-5]$/.test(k) && !rateable(raterEntry())) return;
    if (k === 'u' || k === 'U') { ev.preventDefault(); const e = raterEntry(); setKnown(e._id, knownOf(e) === 'ja' ? 'nein' : 'ja'); rater.cat = SCORE_CATS.findIndex(c => c.f === 'Sympathy Score'); raterCats(); return; }
    if (/^[1-5]$/.test(k) && SCORE_CATS[rater.cat].f === 'Sympathy Score' && knownOf(raterEntry()) === 'nein') {
      if (+k > 3) return; rater.preview = null; raterSet(rater.cat, SYM_UNKNOWN[+k - 1], !!ui.raterAdvance); return;
    }
    if (/^[1-5]$/.test(k)) { rater.preview = null; raterSet(rater.cat, Number(k), !!ui.raterAdvance); return; }
    if ((k === '.' || k === ',') && rater.last != null) {
      const c = SCORE_CATS[rater.last], cur = num(raterEntry()[c.f]);
      if (cur != null && cur % 1 === 0 && (c.vals ? c.vals.includes(cur + 0.5) : c.half && cur < 5)) raterSet(rater.last, cur + 0.5, false);
      if (ui.raterAdvance) { rater.cat = Math.min(SCORE_CATS.length - 1, rater.last + 1); raterCats(); }
      return;
    }
    // + / − : Wert der markierten Kategorie um eine (halbe) Stufe ändern – der Vergleich geht mit
    if (k === '+' || k === '-' || k === '*' || k === '_') {
      const c = SCORE_CATS[rater.cat], vals = c.vals || (c.half ? [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] : [1, 2, 3, 4, 5]);
      const cur = num(raterEntry()[c.f]);
      const i = cur == null ? vals.indexOf(3) : vals.indexOf(cur);
      const ni = Math.max(0, Math.min(vals.length - 1, i + ((k === '+' || k === '*') ? 1 : -1)));
      rater.preview = null; raterSet(rater.cat, vals[ni], false);
      return;
    }
    if (k === 'ArrowDown' || k === 'Tab' || k === 'ArrowUp') rater.preview = null;
    if (k === 'ArrowDown' || k === 'Tab') { ev.preventDefault(); rater.cat = (rater.cat + (ev.shiftKey && k === 'Tab' ? SCORE_CATS.length - 1 : 1)) % SCORE_CATS.length; raterCats(); return; }
    if (k === 'ArrowUp') { ev.preventDefault(); rater.cat = (rater.cat + SCORE_CATS.length - 1) % SCORE_CATS.length; raterCats(); return; }
    const ck = SCORE_CATS.findIndex(c => c.key === k.toUpperCase());
    if (ck >= 0 && k.length === 1) { rater.cat = ck; raterCats(); return; }
    if (k === 'ArrowRight') { ev.preventDefault(); raterImg(1); return; }
    if (k === 'ArrowLeft') { ev.preventDefault(); raterImg(-1); return; }
    if (k === 'Enter' || k === ' ') { ev.preventDefault(); raterStep(1); return; }
    if (k === 'Backspace') { ev.preventDefault(); raterStep(-1); return; }
    if (k === 'Delete') { raterSet(rater.cat, '', false); return; }
    if ((k === 'z' || k === 'Z') && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); undoLast(); return; }
    if (k === 'e' || k === 'E') { ev.preventDefault(); raterPlace(false); return; }
  }
  function closeRater() {
    if (!rater) return;
    if (rater.cmp) rater.cmp.remove();
    if (rater.saveNote) rater.saveNote();
    const backTo = rater.fromDetail ? rater.ids[rater.i] : null;
    rater.el.remove(); rater = null;
    if (overlay.hidden) document.body.style.overflow = '';
    render();
    if (backTo) showDetail(backTo);   // aus der Detailansicht gestartet: dorthin zurück (zum zuletzt bewerteten Eintrag)
  }

  function lightbox(src) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }

  function toast(msg, kind = '', action) {   // action = { label, fn } → Knopf im Hinweis (z. B. „Rückgängig“)
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = msg;
    if (action) {
      const b = document.createElement('button'); b.className = 'toast-act'; b.textContent = action.label;
      b.addEventListener('click', () => { t.remove(); action.fn(); });
      t.appendChild(b);
    }
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), action ? 7000 : 4200);
  }

  function toggleFav(id) {
    const e = byId(id); if (!e) return;
    e.Favorite = isTrue(e.Favorite) ? 'false' : 'true';
    e._updated = Date.now();
    saveQuiet();
    if ($('#f-fav').checked) render(); else refreshItem(id);
    if (!overlay.hidden && $('.detail', modal)) showDetail(id);
  }

  // ---------- Aktionen ----------
  function action(name, el) {
    switch (name) {
      case 'new': IS_CHARS ? showQuickAdd() : showForm(); break;
      case 'new-full': showForm(); break;
      case 'edit': showForm(el.dataset.id); break;
      case 'to-ranker': openRankerSend([byId(el.dataset.id)]); break;
      case 'merge': showMerge(el.dataset.id); break;
      case 'cancel-edit': if (!dirty || confirm('Ungespeicherte Änderungen verwerfen?')) { dirty = false; showDetail(el.dataset.id); } break;
      case 'save': saveForm(); break;
      case 'close': closeModal(); break;
      case 'delete': {
        const e = byId(el.dataset.id);
        if (e && confirm(`„${e.Name}“ wirklich löschen?`)) {
          entries = entries.filter(x => x._id !== e._id);
          deleteLocalImages(splitList(e['Own Images']));
          saveQuiet(); refreshFilters(); closeModal(true); render();
          toast('Eintrag gelöscht.');
        }
        break;
      }
      case 'import-file': $('#file-input').click(); break;
      case 'folder': pickFolder(); break;
      case 'bookmarklet': window.open('bookmarklet.html', '_blank'); break;
      case 'review-toggle':
        ui.reviewUpdates = !ui.reviewUpdates; saveUI();
        toast(ui.reviewUpdates ? 'Änderungen aus Updates werden wieder zum Prüfen angezeigt.' : 'Änderungen aus Updates werden direkt übernommen.', 'ok');
        break;
      case 'folder-match': showFolderMatch(); break;
      case 'export-json':
        (async () => {
          const images = {};
          for (const r of entries.flatMap(e => splitList(e['Own Images']))) {
            const id = localId(r);
            const blob = await idbGet('img:' + id).catch(() => null);
            if (blob instanceof Blob) images[id] = await blobToDataUrl(blob);
          }
          download(`${IS_CHARS ? 'organizer-charaktere' : 'babe-organizer'}-backup-${stamp()}.json`, JSON.stringify({ app: 'bp-organizer', kind: IS_CHARS ? 'chars' : 'babes', version: 2, exported: new Date().toISOString(), entries, duels, images }, null, 1), 'application/json');
          const n = Object.keys(images).length;
          if (n) toast(`Backup mit ${n} eigenen Bildern erstellt.`, 'ok');
        })().catch(err => toast('Backup fehlgeschlagen: ' + (err.message || err), 'err'));
        break;
      case 'scan-images': scanImages(true); break;
      case 'find-dups': findDuplicates(); break;
      case 'random': randomEntry(); break;
      case 'shortcuts': showShortcuts(); break;
      case 'export-csv':
        if (!entries.length) { toast('Keine Einträge zum Exportieren.', 'err'); break; }
        download(`babe-organizer-${entries.length}-profile.csv`, '﻿' + toCSV(entries), 'text/csv;charset=utf-8');
        break;
      case 'help': showHelp(); break;
      case 'clear-scores': clearScores(); break;
      case 'vote-sync': showVoteSync(); break;
      case 'calib': openCalib(); break;
      case 'rk-link': showRankerLink(); break;
      case 'upd-cfg': showUpdateSettings(); break;
      case 'clear-all':
        if (entries.length && confirm(`Alle ${entries.length} Einträge löschen? Mach vorher am besten ein Backup.`) && confirm('Wirklich sicher? Das lässt sich nicht rückgängig machen.')) {
          entries = []; saveQuiet(); refreshFilters(); render(); toast('Alle Einträge gelöscht.');
        }
        break;
    }
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target;
    const menu = $('#menu');
    if (t.closest('#btn-menu')) {
      menu.hidden = !menu.hidden;
      const rv = $('[data-action="review-toggle"]', menu);
      if (rv) rv.textContent = ui.reviewUpdates ? '✓ Änderungen bei Updates vorher prüfen' : '☐ Änderungen bei Updates vorher prüfen (aus – wird direkt übernommen)';
      return;
    }
    if (!t.closest('#menu')) menu.hidden = true;

    if (t.closest('.undo-btn')) { undoLast(); return; }
    const pl = t.closest('[data-place]'); if (pl) { const id = pl.dataset.place; closeModal(true); openCalib({ focus: id, onClose: () => showDetail(id) }); return; }
    const rm = t.closest('[data-rate-mode]');
    if (rm && !t.closest('.rater')) { openRaterFor(rm.dataset.rateMode); return; }
    const ad = t.closest('[data-adult]');
    if (ad && !t.closest('.rater')) {
      setAdult(ad.dataset.id, ad.dataset.adult);
      const box = t.closest('.score-box'); if (box) box.outerHTML = scoreBox(byId(ad.dataset.id));
      return;
    }
    const kb = t.closest('[data-known]');
    if (kb && !t.closest('.rater')) { setKnown(kb.dataset.id, kb.dataset.known); const box = t.closest('.score-box'); if (box) box.outerHTML = scoreBox(byId(kb.dataset.id)); return; }
    const sc = t.closest('[data-score]');
    if (sc && !t.closest('.rater')) {
      setScore(sc.dataset.id, sc.dataset.score, sc.dataset.val);
      const box = t.closest('.score-box');
      if (box) { const e = byId(sc.dataset.id); box.outerHTML = scoreBox(e); }
      return;
    }
    const fav = t.closest('[data-fav]');
    if (fav) { ev.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    const act = t.closest('[data-action]');
    if (act) { menu.hidden = true; action(act.dataset.action, act); return; }
    const thumb = t.closest('[data-thumb]');
    if (thumb) {
      const main = $('.gallery .main', modal);
      main.innerHTML = `<img src="${esc(thumb.dataset.thumb)}" alt="" referrerpolicy="no-referrer">`;
      $$('.gallery .thumbs img', modal).forEach(i => i.classList.toggle('on', i === thumb));
      return;
    }
    const dnav = t.closest('[data-dnav]');
    if (dnav) { detailStep(Number(dnav.dataset.dnav)); return; }
    const vw = t.closest('.detail [data-vw]');
    if (vw && (t.tagName === 'IMG' || vw.classList.contains('main') || vw.classList.contains('more'))) {
      const det = t.closest('[data-detail]');
      if (det) { openViewer(det.dataset.detail, Number(vw.dataset.vw)); return; }
    }
    const rkPick = t.closest('[data-rk-pick]');
    if (rkPick) { sendReplacement(rkPick.dataset.rkPick, rkPick); return; }
    const ft = t.closest('[data-fan-toggle]');
    if (ft) { const e = byId(ft.dataset.id); if (e) { cycleKind(e, ft.dataset.fanToggle); showDetail(e._id); } return; }
    const ourm = t.closest('[data-ownurl-rm]');
    if (ourm) {
      const e = byId(ourm.dataset.id), u = ourm.dataset.ownurlRm;
      if (e) {
        e['Own Image URLs'] = splitList(e['Own Image URLs']).filter(x => x !== u).join(', ');
        if (v(e, 'Cover') === u) e.Cover = '';
        e._updated = Date.now(); saveQuiet(); render(); showDetail(e._id);
        toast('Eigenen Bild-Link entfernt.', 'ok');
      }
      return;
    }
    const cchk = t.closest('[data-cover-chk]');
    if (cchk) { const e = byId(cchk.dataset.coverChk); if (e) { coverAction(e, null); render(); showDetail(e._id); } return; }
    const eo = t.closest('[data-est-open]');
    if (eo) { const k = eo.dataset.estOpen; estOpen = k && !(estOpen && estOpen.k === k && estOpen.id === eo.dataset.id) ? { id: eo.dataset.id, k } : null; refreshDetailOf(eo.dataset.id); return; }
    const ab = t.closest('[data-act]');
    if (ab) {
      const e = byId(ab.dataset.id); if (!e) return;
      if (ab.dataset.act === 'true') { e.Active = 'true'; e['Active till'] = ''; }
      else {
        const inp = ab.parentElement.querySelector('.act-year'), yr = Math.round(+inp.value);
        if (!(yr >= 1950 && yr <= new Date().getFullYear())) { inp.focus(); toast('Bitte ein Jahr eintragen (ungefähr reicht).'); return; }
        e.Active = 'false'; e['Active till'] = String(yr);
      }
      e._updated = Date.now(); save(); refreshItem(e._id); refreshDetailOf(e._id); refreshFilters(); return;
    }
    const es = t.closest('[data-est-set]');
    if (es) { const e = byId(es.dataset.id); if (e) { setEst(e, es.dataset.k, es.dataset.estSet); estOpen = null; saveQuiet(); refreshItem(e._id); refreshDetailOf(e._id); refreshFilters(); } return; }
    const ed = t.closest('[data-est-del]');
    if (ed) { const e = byId(ed.dataset.id); if (e) { setEst(e, ed.dataset.estDel, ''); saveQuiet(); refreshDetailOf(e._id); } return; }
    const cropB = t.closest('[data-crop]');
    if (cropB) { const e = byId(cropB.dataset.crop); if (e) openCropEditor(e); return; }
    const altBtn = t.closest('[data-cover-alt]');
    if (altBtn) {
      const e = byId(altBtn.dataset.id), u = altBtn.dataset.coverAlt;
      if (e) {
        const off = v(e, 'Cover Online') === u;
        if (off) delete e['Cover Online']; else e['Cover Online'] = u;
        e._updated = Date.now(); saveQuiet(); refreshItem(e._id); refreshDetailOf(e._id);
        toast(off ? 'Online-Ersatz entfernt.' : 'Online-Ersatz gesetzt – Geräte ohne das eigene Kachelbild zeigen jetzt dieses Bild.', 'ok');
      }
      return;
    }
    const setCover = t.closest('[data-set-cover]');
    if (setCover) {
      const e = byId(setCover.dataset.id);
      if (e) { coverAction(e, setCover.dataset.setCover); render(); showDetail(e._id); }
      return;
    }
    const full = t.closest('img[data-full]');
    if (full && !t.closest('.own-list')) { lightbox(R(full.dataset.full) || full.src); return; }
    if (full) { lightbox(full.src); return; }
    const fdt = t.closest('[data-fd-i]'); if (fdt) { const e = byId(fdt.dataset.id); if (e) openFolderViewer(e, Number(fdt.dataset.fdI)); return; }
    const fdm = t.closest('[data-fd-more]'); if (fdm) { const id = fdm.dataset.id; if (!fdMore.has(id)) fdMore.set(id, new Set()); fdMore.get(id).add(fdm.dataset.fdMore); showDetail(id); return; }
    if (t.closest('[data-fd-choose]')) { pickFolder(); return; }
    const sa = t.closest('[data-sug-apply]'); if (sa) { sugApply(sa.dataset.sugApply, sa.dataset.cat, Number(sa.dataset.val)); showDetail(sa.dataset.sugApply); return; }
    const sk = t.closest('[data-sug-keep]'); if (sk) { keepSuggestion(sk.dataset.sugKeep, sk.dataset.cat); showDetail(sk.dataset.sugKeep); return; }
    const pBtn = t.closest('[data-primary]');
    if (pBtn) { const e = byId(pBtn.dataset.id); if (e) { setPrimary(e, pBtn.dataset.primary); showDetail(e._id); } return; }
    const catBtn = t.closest('[data-cat]');
    if (catBtn) { closeModal(true); $('#f-cat').value = catBtn.dataset.cat; render(); return; }
    const tag = t.closest('[data-tag]');
    if (tag) { closeModal(true); $('#q').value = tag.dataset.tag; render(); return; }
    const card = t.closest('[data-id].card, tr[data-id]');
    if (card && (selMode || ev.ctrlKey || ev.metaKey || (ev.shiftKey && selIds.size))) { selClick(card.dataset.id, ev.shiftKey); return; }
    if (card) { showDetail(card.dataset.id); return; }
    if (t === overlay) closeModal();
  });

  document.addEventListener('keydown', (ev) => {
    if (fview) { fviewKey(ev); return; }
    if (slide) { slideKey(ev); return; }
    if (calib) { calibKey(ev); return; }
    if (rater) { raterKey(ev); return; }
    if ((ev.key === 'z' || ev.key === 'Z') && (ev.ctrlKey || ev.metaKey) && !(ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]')) && undoStack.length) { ev.preventDefault(); undoLast(); return; }
    if (viewer) {
      const k = ev.key;
      if (k === 'Escape') { closeViewer(); return; }
      if (k === 'ArrowRight' || k === ' ') { ev.preventDefault(); viewerStep(1); return; }
      if (k === 'ArrowLeft') { ev.preventDefault(); viewerStep(-1); return; }
      if (k === 'ArrowDown' || k === 'PageDown') { ev.preventDefault(); viewerEntry(1); return; }
      if (k === 'ArrowUp' || k === 'PageUp') { ev.preventDefault(); viewerEntry(-1); return; }
      if ((k === 'z' || k === 'Z') && viewer.ids.length > 1) { viewer.ei = Math.floor(Math.random() * viewer.ids.length); viewer.dir = 1; viewerLoad(false); return; }
      if (k === 'f' || k === 'F') { toggleFav(viewer.ids[viewer.ei]); viewerShow(); return; }
      if (k === 'k' || k === 'K') { viewerSetCover(); return; }
      return;
    }
    const tag = ((document.activeElement || {}).tagName || '');
    const typing = /INPUT|TEXTAREA|SELECT/.test(tag) || (document.activeElement && document.activeElement.isContentEditable);
    if (!typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const det = !overlay.hidden && $('[data-detail]', modal);
      const k = ev.key;
      if (det) {
        const id = det.dataset.detail;
        if (k === 'z' || k === 'Z') { randomEntry(); return; }
        if (k === ' ' || k === 'b' || k === 'B') { ev.preventDefault(); openViewer(id, 0); return; }
        if (k === 'f' || k === 'F') { toggleFav(id); return; }
        if (k === 'e' || k === 'E') { ev.preventDefault(); showForm(id); return; }
        if (k === 'r' || k === 'R') { ev.preventDefault(); openRaterFor(id); return; }
      } else if (overlay.hidden) {
        if (k === '/') { ev.preventDefault(); $('#q').focus(); return; }
        if (k === 'z' || k === 'Z') { randomEntry(); return; }
        if (k === 'b' || k === 'B') { browseImages(); return; }
        if (k === 'n' || k === 'N') { ev.preventDefault(); showForm(); return; }
        if (k === 'r' || k === 'R') { ev.preventDefault(); openRater(); return; }
        if (k === '?') { showShortcuts(); return; }
      }
    }
    if (!overlay.hidden && $('[data-detail]', modal) && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); detailStep(1); return; }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); detailStep(-1); return; }
    }
    if (ev.key === 'Escape') {
      const lb = $('.lightbox'); if (lb) { lb.remove(); return; }
      if (!overlay.hidden) closeModal();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 's' && $('#entry-form')) { ev.preventDefault(); saveForm(); }
  });

  $('#btn-new').addEventListener('click', () => IS_CHARS ? showQuickAdd() : showForm());
  $('#btn-browse').addEventListener('click', browseImages);
  $('#btn-pending').addEventListener('click', showPending);
  $('#btn-random').addEventListener('click', randomEntry);
  $('#btn-rate').addEventListener('click', openRater);
  $('#btn-slide').addEventListener('click', showSlideSettings);
  // Desktop: Werkzeug-Knöpfe in der Kopfzeile (lösen dieselben Aktionen aus wie die in der Leiste)
  document.querySelector('.top-tools').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-proxy]'); if (!b) return;
    if (b.dataset.proxy === 'calib') return openCalib();
    const t = $(b.dataset.proxy); if (t) t.click();
  });
  // „Zufällig“ in der Sortierung: bei jeder erneuten Wahl neu mischen

  {
    // Detail: seitlich wischen = vorheriger/nächster Eintrag
    let sx = 0, sy = 0, st = 0, ok = false;
    overlay.addEventListener('touchstart', (ev) => {
      ok = ev.touches.length === 1 && !!$('[data-detail]', modal) && !ev.target.closest('input, textarea, select, .rating, .rk-pick');
      if (!ok) return;
      sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; st = Date.now();
    }, { passive: true });
    overlay.addEventListener('touchend', (ev) => {
      if (!ok || viewer) return; ok = false;
      const t = ev.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - st < 700) detailStep(dx < 0 ? 1 : -1);
    });
  }
  $('#file-input').addEventListener('change', (ev) => {
    const f = ev.target.files[0];
    if (f) handleFile(f);
    ev.target.value = '';
  });
  let searchTimer = null;
  $('#q').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(render, 180); });
  // Hauptfilter mit Reihenfolge (Figur): „zwischen …“ öffnet die Bereichsauswahl
  let mainPrev = {};
  Object.entries(FILTERS).forEach(([id, field]) => {
    const sel = $('#' + id); if (!MAIN_ORDER[field]) return;
    sel.addEventListener('focus', () => { mainPrev[id] = sel.value; });
    sel.addEventListener('input', (ev) => {
      if (sel.value !== '__rgpick') { mainPrev[id] = sel.value; return; }
      ev.stopImmediatePropagation();
      const before = mainPrev[id] || ''; sel.value = before;
      const keys = [...sel.querySelectorAll('optgroup[label="genau"] option')].map(o => o.value);
      pickRange(field, { ord: keys, cur: before, set: (val) => { refreshFilters(); const o = document.createElement('option'); o.value = val; sel.appendChild(o); sel.value = val; refreshFilters(); sel.value = val; mainPrev[id] = val; render(); } });
    });
  });
  ['#f-nationality', '#f-hair', '#f-eyes', '#f-body', '#f-active', '#f-fav', '#f-rating', '#f-cat', '#f-ranker', '#f-missing', '#f-status'].forEach(s => $(s).addEventListener('input', render));
  // Bild-Filter: ungeprüfte Einträge im Hintergrund prüfen, Liste danach aktualisieren
  $('#f-missing').addEventListener('input', (ev) => { if (filterNeedsImages(ev.target.value)) scanImages(false); });
  $('#sort').addEventListener('change', (ev) => {
    ui.sort = ev.target.value;
    if (ui.sort === 'random') shuffleSeed = Math.floor(Math.random() * 2 ** 31);   // erneut wählen = neu mischen
    saveUI(); render();
  });
  $$('.seg button').forEach(b => b.addEventListener('click', () => { ui.view = b.dataset.view; if (ui.view !== 'stats') ui.lastListView = ui.view; saveUI(); render(); }));
  $('#btn-to-ranker').addEventListener('click', () => openRankerSend(filtered()));
  // Statistik: auf-/zugeklappte Gruppen merken
  document.addEventListener('toggle', (ev) => {
    const d = ev.target; if (!d.matches || !d.matches('details.st-group')) return;
    const id = d.dataset.stg, set = new Set(ui.statsClosed || []);
    d.open ? set.delete(id) : set.add(id);
    ui.statsClosed = [...set]; saveUI();
  }, true);
  $('#main').addEventListener('click', (ev) => {
    if (ui.view === 'stats') {
      const mm = ev.target.closest('[data-map-mode]'), mv = ev.target.closest('[data-map-view]'), cty = ev.target.closest('#map-box [data-iso]');
      if (mm || mv) {
        if (mm) ui.mapMode = mm.dataset.mapMode; else ui.mapView = mv.dataset.mapView;
        saveUI();
        $$('[data-map-mode]').forEach(x => x.classList.toggle('on', x.dataset.mapMode === ui.mapMode));
        $$('[data-map-view]').forEach(x => x.classList.toggle('on', x.dataset.mapView === ui.mapView));
        $('#map-info').innerHTML = '<span class="muted">Land antippen für Details.</span>';
        drawWorldMap(filtered());
        return;
      }
      if (cty) { mapPick(cty.dataset.iso); return; }
    }
    const ptOpen = ev.target.closest('[data-pt-open]'); if (ptOpen) { showDetail(ptOpen.dataset.ptOpen); return; }
    const ptSort = ev.target.closest('[data-pt-sort]');
    if (ptSort) { const k = ptSort.dataset.ptSort, cur = ui.ptSort || { k: 'avg', d: -1 }; ui.ptSort = { k, d: cur.k === k ? -cur.d : (k === 'label' ? 1 : -1) }; saveUI(); render(); return; }
    const b = ev.target.closest('[data-sf]'); if (!b || ui.view !== 'stats') return;
    if (b.closest('summary')) return;
    const r = statRefs[Number(b.dataset.sf)]; if (!r || !r.test) return;
    statFilter = { label: r.flabel || r.label, test: r.test };
    ui.view = ui.lastListView || 'grid'; saveUI(); render(); window.scrollTo(0, 0);
  });
  $('#main').addEventListener('change', (ev) => {
    if (ev.target.id === 'pt-prop') { ui.ptProp = ev.target.value; saveUI(); render(); }
    else if (ev.target.id === 'pt-min') { ui.ptMin = Number(ev.target.value); saveUI(); render(); }
  });
  $('#sf').addEventListener('click', (ev) => { if (ev.target.closest('#sf-clear')) { statFilter = null; render(); } });
  $('#xf').addEventListener('input', (ev) => {
    if (ev.target.id === 'xf-est') { ui.useEst = ev.target.checked; saveUI(); renderExtraFilters(); refreshFilters(); render(); return; }
    const sel = ev.target.closest('[data-xf]'); if (!sel) return;
    if (sel.value === '__rgpick') { sel.value = xfVals[sel.dataset.xf] || ''; pickRange(sel.dataset.xf); return; }
    xfVals[sel.dataset.xf] = sel.value; render();
  });
  $('#btn-view-cfg').addEventListener('click', showViewSettings);
  initLeaderboard();
  $('#folder-input').addEventListener('change', (ev) => onFolderPicked(ev.target.files));
  $('#btn-folder').addEventListener('click', () => folderIdx ? showFolderMatch() : pickFolder());
  folderBtnUI();
  // „Zu erledigen“-Auswahl
  {
    const dd = $('#f-todo'), btn = $('.todo-btn', dd), pop = $('.todo-pop', dd);
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => { if (pop.hidden) { todoPopRender(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); } else close(); });
    pop.addEventListener('change', (ev) => {
      const cb = ev.target.closest('input[type=checkbox]'); if (!cb) return;
      const cur = new Set(todoSel()); cb.checked ? cur.add(cb.value) : cur.delete(cb.value);
      ui.todo = TODOS.map(t => t.k).filter(k => cur.has(k)); saveUI(); todoButtonLabel(); render();
    });
    pop.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-todo-clear]')) { ui.todo = []; saveUI(); todoButtonLabel(); todoPopRender(); render(); }
      if (ev.target.closest('[data-todo-close]')) close();
    });
    document.addEventListener('click', (ev) => { if (!pop.hidden && !ev.target.closest('#f-todo')) close(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !pop.hidden) close(); });
    todoButtonLabel();
  }
  applyFilterVisibility();
  applyCardLook();
  if (ui.sort === 'mine') ui.sort = 'score';
  if (['young', 'old', 'height'].includes(ui.sort)) ui.sort = 'name';   // Sortierung nach Alter/Größe entfernt   // „Meine Bewertung“ ist jetzt die Tool-Note
  $('#fbar').addEventListener('click', (ev) => {
    const t = ev.target;
    const ap = t.closest('[data-view-apply]'); if (ap) { const x = views.find(y => y.id === ap.dataset.viewApply); if (x) { setFilterState(x.st); render(); } return; }
    const dl = t.closest('[data-view-del]'); if (dl) { const x = views.find(y => y.id === dl.dataset.viewDel); if (x && confirm(`Ansicht „${x.name}“ löschen?`)) { views = views.filter(y => y !== x); saveViews(); render(); } return; }
    if (t.closest('[data-view-save]')) { saveViewDialog(); return; }
    const ch = t.closest('[data-chip]'); if (ch) removeChip(ch.dataset.chip);
  });
  $('#selbar').addEventListener('click', (ev) => { const b = ev.target.closest('[data-sb]'); if (b) bulkAction(b.dataset.sb); });
  $('#btn-select').addEventListener('click', () => setSelMode(!selMode));
  $('#btn-recent').addEventListener('click', showRecent);
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || (!selMode && !selIds.size) || !$('#overlay').hidden) return;
    if (document.querySelector('.calib, .slide, .viewer, .rater, .crop-ed')) return;
    setSelMode(false);
  });
  $('#btn-reset').addEventListener('click', () => {
    $('#q').value = ''; Object.keys(FILTERS).forEach(id => $('#' + id).value = '');
    $('#f-active').value = ''; $('#f-rating').value = ''; $('#f-cat').value = ''; $('#f-ranker').value = ''; $('#f-missing').value = ''; $('#f-status').value = ''; $('#f-fav').checked = false;
    for (const k of Object.keys(xfVals)) delete xfVals[k];
    statFilter = null; ui.todo = []; saveUI(); todoButtonLabel();
    renderExtraFilters(); render();
  });

  // Daten per Drag & Drop importieren
  document.addEventListener('dragover', (ev) => ev.preventDefault());
  document.addEventListener('drop', (ev) => {
    ev.preventDefault();
    const f = ev.dataTransfer.files[0];
    if (f && /^image\//.test(f.type)) { toast('Bilder bitte im Bearbeiten-Formular bei „Eigene Bilder“ ablegen.'); return; }
    if (f) handleFile(f);
  });

  // GitHub-Sync: gleicht mit tool-daten/b-organizer/ ab (32 Teildateien), sobald auf der Startseite eingerichtet.
  // Eigene hochgeladene Bilder bleiben lokal, nur die Einträge werden abgeglichen.
  function initSync() {
    if (!window.ToolSync) return;
    SYNC = ToolSync.create({
      tool: IS_CHARS ? 'b-organizer-chars' : 'b-organizer',   // Charaktere: eigener Ordner tool-daten/b-organizer-chars/
      collections: { entries: { type: 'array', id: '_id' }, duels: { type: 'array', id: 'id' } },
      fields: ['primaryOrder', 'pairsResetAt', 'views'],
      shards: IS_CHARS ? 8 : 32,
      stampDelay: 1500,
      // vor dem Abgleich noch nicht gespeicherte Feldänderungen stempeln (sonst fehlt _fu in der Cloud-Fassung)
      get: async () => { if (stampFields()) { try { await idbSet('entries', entries); } catch {} } return { entries, duels, primaryOrder, pairsResetAt, views }; },
      mergeItem: mergeEntry,
      apply: async (d) => {
        entries = (d.entries || []).filter(e => e && typeof e === 'object').map(derive); entriesGen++;
        fuSnapshot();
        if (syncMerged) { toast(`Abgleich: ${syncMerged} Eintr${syncMerged === 1 ? 'ag' : 'äge'} Feld für Feld zusammengeführt – Änderungen beider Geräte bleiben erhalten.`, 'ok'); syncMerged = 0; }
        if (Array.isArray(d.duels)) { duels = d.duels.filter(x => x && x.id); fineCache = null; if (typeof cbSugDirty === "function") cbSugDirty(); }
        if (d.pairsResetAt && typeof d.pairsResetAt === 'object') { pairsResetAt = d.pairsResetAt; try { await idbSet('pairsResetAt', pairsResetAt); } catch {} }
        if (Array.isArray(d.primaryOrder)) { primaryOrder = normPrimaryOrder(d.primaryOrder); try { await idbSet('primaryOrder', primaryOrder); } catch {} }
        if (Array.isArray(d.views)) { views = d.views.filter(x => x && x.id && x.name); try { await idbSet('views', views); } catch {} }
        try { await save(); await idbSet('duels', duels); } catch { return false; }
        refreshFilters(); render();
        return true;
      }
    });
    SYNC.start();
  }

  // ===================== IMAGE RANKER: Einträge senden + Ranker-Stand anzeigen =====================
  // Übergabe über die gemeinsame IndexedDB "tool-transfer" (Store "jobs"): der Babe Organizer legt einen Auftrag ab,
  // der Image Ranker arbeitet ihn mit seiner eigenen Logik ab (ranker-inbox.js). Kein Tool schreibt in die Datenbank des anderen.
  // Rückweg: der Babe Organizer liest den Ranker read-only und merkt sich Tier/Score im eigenen Feld "_ranker" (wird mit synchronisiert).
  const RK_UI_KEY = IS_CHARS ? 'bp-organizer-ranker-chars' : 'bp-organizer-ranker';            // gemerkte Auswahl pro Ranker-Reiter (klein)
  const RK_TIERS = [[97, 'S+'], [93, 'S'], [90, 'S-'], [87, 'A+'], [83, 'A'], [80, 'A-'], [75, 'B+'], [70, 'B'], [65, 'B-'], [55, 'C+'], [45, 'C'], [35, 'C-'], [25, 'D+'], [15, 'D'], [5, 'D-'], [0, 'F']];
  const RK_COLORS = { S: '#ff4d4d', A: '#ffa500', B: '#e6c800', C: '#00cc00', D: '#3399ff', F: '#9933ff' };
  const transferChannel = 'BroadcastChannel' in window ? new BroadcastChannel('tool-transfer') : null;
  const isMobileDevice = () => /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

  // Einträge, die schon in einem noch nicht abgeholten Auftrag stecken (Ranker noch nicht geöffnet) – nicht doppelt senden
  async function pendingTransferIds(tab) {
    try {
      const d = await transferDb();
      const jobs = await new Promise(res => { const r = d.transaction('jobs').objectStore('jobs').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); });
      d.close();
      return new Set(jobs.filter(j => j.from === 'b-organizer' && j.tab === tab).flatMap(j => (j.items || []).map(i => i.boId)));
    } catch { return new Set(); }
  }
  function transferDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('tool-transfer', 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('jobs')) r.result.createObjectStore('jobs', { keyPath: 'id' }); };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res(d); };
      r.onerror = () => rej(r.error || new Error('Übergabe-Speicher nicht verfügbar'));
    });
  }
  function rkPrefs() { try { return JSON.parse(localStorage.getItem(RK_UI_KEY) || '{}') || {}; } catch { return {}; } }
  function rkSavePrefs(p) { try { localStorage.setItem(RK_UI_KEY, JSON.stringify(p)); } catch (e) { toast('Auswahl konnte nicht gemerkt werden (Speicher voll?)', 'err'); } }
  function rankerTabs() {
    let t = null; try { t = JSON.parse(localStorage.getItem('ranker.tabs') || 'null'); } catch {}
    return Array.isArray(t) && t.length ? t : ['Standard'];
  }
  const rkTier = (score) => (RK_TIERS.find(([m]) => score >= m) || RK_TIERS[RK_TIERS.length - 1])[1];
  const rkColor = (tier) => RK_COLORS[tier[0]] || '#888';
  const rankerBadge = (e, cls = 'badge') => e._ranker ? `<span class="${cls} rk-tier" style="--rk:${rkColor(e._ranker.tier)}" title="Image Ranker: ${esc(e._ranker.tab)} · Platz ${e._ranker.rank} von ${e._ranker.total} · Score ${e._ranker.score}">${esc(e._ranker.tier)} · ${e._ranker.score}</span>` : '';

  // Felder, die als Ranker-Eigenschaften in Frage kommen, mit vorgeschlagenem Typ
  const RK_MULTI = new Set(['Professions', 'Profession Category', 'Tags', 'AKA']);
  const RK_FIELDS = [...GROUPS[0].fields, ...GROUPS[1].fields, 'My Rating', 'Score', ...SCORE_CATS.map(c => c.f), 'Favorite', 'Tags', ...(IS_CHARS ? [] : ['Global Rating', 'User Rating', 'Alter'])]
    .filter((f, i, a) => a.indexOf(f) === i && !['Name', 'Exact Birthdate'].includes(f))
    .flatMap(f => f === 'Born' ? ['Born', 'Geburtsjahr'] : f === 'Bra/Cup' && !IS_CHARS ? ['Bra/Cup', 'Cup-Gruppe'] : [f]);      // „Geburtsjahr“ = nur die Jahreszahl aus Born
  const RK_NUMBERS = new Set(['Alter', 'Geburtsjahr']);
  // Charaktere: Namen der Eigenschaften, wie sie im Ranker-Reiter „Charaktere“ schon heißen
  const RK_DEFAULT_NAMES = IS_CHARS ? { 'Universe': 'Herkunft', 'Species': 'Spezies', 'Hair color': 'Haarfarbe', 'Medium': 'Medium', 'Style': 'Stil' } : {};
  const rkType = (f) => RK_MULTI.has(f) ? 'multi' : (RK_NUMBERS.has(f) || TYPES[f] === 'num' || TYPES[f] === 'score') ? 'number' : 'exact';
  function rkValues(e, f, type) {
    if (f === 'Alter') { const a = age(e); return a == null ? [] : [String(a)]; }
    if (f === 'Geburtsjahr') { const m = String(v(e, 'Born')).match(/(\d{4})$/); return m ? [m[1]] : []; }
    if (f === 'Cup-Gruppe') { const g = cupGroupShort(cupGroup(e)); return g ? [g] : []; }
    // Nationalität immer einheitlich mit Flagge senden – auch bei von Hand eingetragenen Werten ohne Flagge
    if (f === 'Nationality') { const n = natNames(e).map(withFlagEN); return !n.length ? [] : type === 'multi' ? n : [n.join(', ')]; }   // Ranker hat englische Tags
    const raw = v(e, f);
    if (!raw) return [];
    if (type === 'multi') return splitList(raw);
    if (type === 'number') { const n = num(raw); return n == null ? [] : [String(n)]; }
    if (TYPES[f] === 'bool') return [isTrue(raw) ? 'Ja' : 'Nein'];
    return [raw];
  }

  // Babepedia-Bilder über das Userscript holen (der Browser selbst darf sie nicht herunterladen)
  let fetchReady = null;
  function userscriptCanFetch() {
    if (fetchReady) return fetchReady;
    fetchReady = new Promise(res => {
      const t = setTimeout(() => { window.removeEventListener('message', on); res(false); }, 1500);
      function on(ev) { if (ev.origin === location.origin && ev.data && ev.data.type === 'BP_FETCH_ACK') { clearTimeout(t); window.removeEventListener('message', on); res(true); } }
      window.addEventListener('message', on);
      window.postMessage({ type: 'BP_FETCH_PING' }, location.origin);
    }).then(ok => { if (!ok) fetchReady = null; return ok; });
    return fetchReady;
  }
  let fetchSeq = 0;
  function fetchViaUserscript(url) {
    return new Promise(res => {
      const id = 'f' + (++fetchSeq) + '-' + Date.now();
      const t = setTimeout(() => { window.removeEventListener('message', on); res(null); }, 30000);
      function on(ev) {
        const d = ev.data;
        if (ev.origin !== location.origin || !d || d.type !== 'BP_FETCH_RESULT' || d.id !== id) return;
        clearTimeout(t); window.removeEventListener('message', on);
        res(d.buf && d.buf.byteLength > 500 ? new Blob([d.buf], { type: d.mime || 'image/jpeg' }) : null);
      }
      window.addEventListener('message', on);
      window.postMessage({ type: 'BP_FETCH_IMAGE', id, url }, location.origin);
    });
  }
  async function imageForTransfer(ref, canFetch) {
    if (isLocal(ref)) { const b = await idbGet('img:' + localId(ref)).catch(() => null); return b instanceof Blob ? { blob: b } : null; }
    if (!/^https?:\/\//i.test(ref)) return null;
    if (canFetch && /babepedia\.com|archive\.org/i.test(ref)) { const b = await fetchViaUserscript(ref); if (b) return { blob: b, url: ref }; }
    try { const r = await fetch(ref, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok) { const b = await r.blob(); if (/^image\//.test(b.type)) return { blob: b, url: ref }; } } catch {}
    return { url: ref };   // als Link anlegen
  }

  // Holt für den Ranker ein Bild, das wirklich lädt: zuerst das gewählte, dann die übrigen Bilder des Eintrags
  // (jeweils groß), zuletzt die Vorschaubilder. Ohne Userscript bleibt nur ein Link auf das gewählte Bild.
  async function bestImageForTransfer(e, startIdx, canFetch) {
    const list = images(e);
    if (!list.length) return null;
    const order = [startIdx, ...list.keys()].filter((x, i, a) => x != null && x < list.length && a.indexOf(x) === i);
    let first = null;
    for (const i of order) {
      const img = await imageForTransfer(list[i], canFetch);
      if (img && img.blob) { recordImg(e._id, 'ok'); return img; }
      if (!first) first = img;
    }
    if (canFetch) {
      for (const i of order) {
        const full = R(list[i]), th = thumbUrl(full);
        if (th === full) continue;
        const img = await imageForTransfer(th, canFetch);
        if (img && img.blob) { recordImg(e._id, 'ok'); return img; }
      }
      recordImg(e._id, 'none');
      return { url: (first && first.url) || '', dead: true };   // nichts lädt
    }
    return first;   // Userscript nicht aktiv: nur als Link
  }

  // ---------- Dialog „An Image Ranker senden“ (Schritt 1: Auswahl, Schritt 2: Abgleich prüfen) ----------
  const rkNormUrl = (u) => { let s = String(u || '').trim(); try { s = decodeURIComponent(s); } catch {} return s.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/[\s_]+/g, '_'); };
  const rkNormName = (n) => String(n || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // Bilder eines Ranker-Reiters lesen (nur lesend; ohne Bilddateien)
  function rankerOpenRO() {
    return new Promise(async res => {
      if (typeof indexedDB.databases === 'function') { const l = await indexedDB.databases().catch(() => []); if (!l.some(x => x.name === 'ImageRankerDB')) return res(null); }
      const r = indexedDB.open('ImageRankerDB');
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} };
      r.onerror = r.onblocked = () => res(null);
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res(d.objectStoreNames.contains('images') ? d : (d.close(), null)); };
    });
  }
  async function rankerTabImages(tab) {
    const d = await rankerOpenRO(); if (!d) return [];
    return new Promise(res => {
      const out = [], c = d.transaction('images').objectStore('images').openCursor();
      c.onsuccess = () => { const k = c.result; if (!k) { d.close(); return res(out); } const i = k.value; if (i.tab === tab) out.push({ id: i.id, name: i.name || '', boId: i.boId || null, links: (i.links || []).map(l => l && l.url).filter(Boolean), elo: i.elo }); k.continue(); };
      c.onerror = () => { d.close(); res(out); };
    });
  }
  const thumbCache = new Map();
  async function rankerThumbs(ids) {
    const need = ids.filter(id => !thumbCache.has(id));
    if (need.length) {
      const d = await rankerOpenRO();
      if (d && d.objectStoreNames.contains('thumbs')) await new Promise(res => {
        const t = d.transaction('thumbs'), s = t.objectStore('thumbs');
        need.forEach(id => { const g = s.get(id); g.onsuccess = () => { const b = g.result && g.result.blob; thumbCache.set(id, b instanceof Blob ? URL.createObjectURL(b) : ''); }; });
        t.oncomplete = t.onerror = () => res();
      });
      if (d) d.close();
      need.forEach(id => { if (!thumbCache.has(id)) thumbCache.set(id, ''); });
    }
    return ids.map(id => thumbCache.get(id));
  }

  // Abgleich: pro Eintrag ein Vorschlag
  function matchEntries(list, rImgs) {
    const byLink = new Map(), byName = new Map(), byBo = new Map();
    for (const i of rImgs) {
      if (i.boId) byBo.set(i.boId, i);
      for (const l of i.links) { const k = rkNormUrl(l); if (!/babepedia\.com\/babe\//.test(k)) continue; if (!byLink.has(k)) byLink.set(k, []); byLink.get(k).push(i); }
      const n = rkNormName(i.name); if (n) { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(i); }
    }
    const free = (arr, e) => (arr || []).filter(i => !i.boId || i.boId === e._id);
    return list.map(e => {
      const linked = byBo.get(e._id);
      if (linked) return { e, kind: 'linked', target: linked.id, cands: [linked] };
      const l = free(byLink.get(rkNormUrl(v(e, 'Profile URL'))), e);
      if (l.length === 1) return { e, kind: 'auto', target: l[0].id, cands: l };
      const names = [v(e, 'Name'), ...splitList(v(e, 'AKA'))].map(rkNormName).filter(Boolean);
      const n = [...new Set(names.flatMap(x => free(byName.get(x), e)))];
      const cands = l.length > 1 ? l : n;
      if (cands.length) return { e, kind: 'check', target: null, cands,   // unklar: nie ohne Klick verknüpfen
        why: l.length > 1 ? `${l.length} Bilder mit diesem Profil-Link` : 'gleicher Name' };
      return { e, kind: 'none', target: null, cands: [] };
    });
  }

  function openRankerSend(list) {
    list = list.filter(Boolean);
    if (!list.length) { toast('Keine Einträge ausgewählt.'); return; }
    const tabs = rankerTabs(), prefs = rkPrefs();
    let tab = prefs._lastTab && tabs.includes(prefs._lastTab) ? prefs._lastTab : (IS_CHARS && tabs.find(t => /charakter/i.test(t))) || tabs[0];
    const pick = new Map(list.map(e => [e._id, 0]));   // gewähltes Bild je Eintrag (Index in images(e))
    const single = list.length === 1;
    const fieldsHTML = (t) => {
      const sel = (prefs[t] && prefs[t].fields) || {};
      return RK_FIELDS.map(f => {
        const s = sel[f], type = (s && s.type) || rkType(f);
        return `<div class="rk-f"><label class="chk"><input type="checkbox" data-rk-f="${esc(f)}" ${s ? 'checked' : ''}> ${esc(lab(f))}</label>
          <input type="text" data-rk-name="${esc(f)}" value="${esc((s && s.name) || RK_DEFAULT_NAMES[f] || f)}" title="Name der Eigenschaft im Ranker">
          <select data-rk-type="${esc(f)}">${['exact', 'multi', 'number'].map(x => `<option value="${x}" ${x === type ? 'selected' : ''}>${{ exact: 'exakt', multi: 'mehrfach', number: 'Zahl' }[x]}</option>`).join('')}</select></div>`;
      }).join('');
    };
    const imgsHTML = () => single
      ? `<div class="rk-imgs">${images(list[0]).map((u, i) => `<button type="button" class="rk-img ${pick.get(list[0]._id) === i ? 'on' : ''}" data-rk-pick="${i}"><img src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('') || '<p class="muted">Dieser Eintrag hat keine Bilder.</p>'}</div>`
      : `<p class="muted">Pro Eintrag wird das Titelbild gesendet (nur bei neu angelegten Bildern). Antippen wechselt zum nächsten Bild.</p><div class="rk-list">${list.slice(0, 300).map(e => {
          const im = images(e), i = pick.get(e._id), u = im[i];
          return `<button type="button" class="rk-row" data-rk-cycle="${esc(e._id)}" title="${im.length > 1 ? 'Nächstes Bild' : ''}">${u ? `<img src="${esc(thumbUrl(R(u)))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="placeholder">–</span>'}<span>${esc(v(e, 'Name'))}${im.length > 1 ? ` <small class="muted">${i + 1}/${im.length}</small>` : ''}</span></button>`; }).join('')}${list.length > 300 ? `<p class="muted">… und ${list.length - 300} weitere</p>` : ''}</div>`;

    openModal(`
      <div class="modal-head"><h2>🏆 An Image Ranker senden</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="rk-dialog" id="rk-step1">
        <p class="muted">${single ? esc(v(list[0], 'Name')) : `${list.length} Einträge`} · Im nächsten Schritt siehst du, welche Einträge schon im Ranker sind, bevor etwas passiert.</p>
        <h3>Reiter im Ranker</h3>
        <div class="rk-tabrow"><select id="rk-tab">${tabs.map(t => `<option ${t === tab ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="__new">＋ Neuer Reiter…</option></select>
          <input type="text" id="rk-newtab" placeholder="Name des neuen Reiters" hidden></div>
        <label class="chk rk-linkonly"><input type="checkbox" id="rk-linkonly" ${prefs._linkOnly ? 'checked' : ''}> <b>Nur verknüpfen</b> – keine neuen Bilder anlegen</label>
        ${single ? '' : `<label class="rk-limit">Höchstens <input type="number" id="rk-limit" min="1" step="1" inputmode="numeric" placeholder="alle" value="${prefs._limit || ''}"> Einträge, die noch nicht im Ranker sind <span class="muted">(in der aktuellen Sortierung; schon verknüpfte zählen nicht – beim nächsten Mal kommen die nächsten dran)</span></label>`}
        <h3>Bild <span class="muted" style="text-transform:none;letter-spacing:0">(für neu angelegte Bilder)</span></h3>
        <div id="rk-imgbox">${imgsHTML()}</div>
        <h3>Eigenschaften übernehmen</h3>
        <p class="muted">Werden im Ranker als Eigenschaften dieses Reiters angelegt bzw. aktualisiert. Die Auswahl wird pro Reiter gemerkt.</p>
        <div class="rk-fields" id="rk-fields">${fieldsHTML(tab)}</div>
        <div class="rk-foot"><span class="muted" id="rk-msg"></span><button class="btn primary" id="rk-next">Weiter: Abgleich prüfen</button></div>
      </div>
      <div class="rk-dialog" id="rk-step2" hidden></div>`);

    const readFields = () => {
      const out = {};
      $$('#rk-fields [data-rk-f]').forEach(c => { if (c.checked) { const f = c.dataset.rkF; out[f] = { name: ($(`[data-rk-name="${CSS.escape(f)}"]`).value || f).trim(), type: $(`[data-rk-type="${CSS.escape(f)}"]`).value }; } });
      return out;
    };
    const curTab = () => $('#rk-tab').value === '__new' ? $('#rk-newtab').value.trim() : $('#rk-tab').value;
    $('#rk-tab').addEventListener('change', () => {
      const nw = $('#rk-tab').value === '__new';
      $('#rk-newtab').hidden = !nw; if (nw) $('#rk-newtab').focus();
      prefs[tab] = Object.assign({}, prefs[tab], { fields: readFields() });
      tab = nw ? '' : $('#rk-tab').value;
      if (!nw) $('#rk-fields').innerHTML = fieldsHTML(tab);
    });
    $('#rk-imgbox').addEventListener('click', (ev) => {
      const p = ev.target.closest('[data-rk-pick]'), c = ev.target.closest('[data-rk-cycle]');
      if (p) pick.set(list[0]._id, Number(p.dataset.rkPick));
      else if (c) { const e = byId(c.dataset.rkCycle), n = images(e).length; if (n > 1) pick.set(e._id, (pick.get(e._id) + 1) % n); }
      else return;
      $('#rk-imgbox').innerHTML = imgsHTML();
    });

    $('#rk-next').addEventListener('click', async () => {
      const t = curTab();
      if (!t) { $('#rk-msg').textContent = 'Bitte einen Reiter wählen oder benennen.'; return; }
      const fields = readFields(), linkOnly = $('#rk-linkonly').checked;
      const limit = single ? 0 : Math.max(0, Math.floor(Number($('#rk-limit').value) || 0));
      prefs[t] = Object.assign({}, prefs[t], { fields }); prefs._lastTab = t; prefs._linkOnly = linkOnly;
      if (!single) { if (limit) prefs._limit = limit; else delete prefs._limit; }
      rkSavePrefs(prefs);
      $('#rk-next').disabled = true; $('#rk-msg').textContent = 'Lese den Ranker…';
      const rImgs = await rankerTabImages(t);
      const rows = matchEntries(list, rImgs);
      // Entscheidung je Eintrag: 'link' (target), 'new', 'skip'
      const pending = await pendingTransferIds(t);
      rows.forEach(r => { if (pending.has(r.e._id) && (r.kind === 'none' || r.kind === 'check')) { r.kind = 'pending'; r.target = null; } });
      rows.forEach(r => { r.dec = r.target ? 'link' : (r.kind === 'none' && !linkOnly ? 'new' : 'skip'); });
      // Limit: nur die ersten N Einträge, die noch nicht im Ranker sind (kein Treffer / bitte prüfen); der Rest kommt beim nächsten Mal
      if (limit) {
        let n = 0;
        rows.forEach(r => { if (r.kind === 'none' || r.kind === 'check') { if (++n > limit) { r.kind = 'later'; r.dec = 'skip'; r.target = null; } } });
      }
      $('#rk-step1').hidden = true;
      renderStep2(t, fields, linkOnly, rows, rImgs);
    });

    async function renderStep2(t, fields, linkOnly, rows, rImgs) {
      const box = $('#rk-step2'); box.hidden = false;
      const g = (k) => rows.filter(r => r.kind === k);
      const thumbsFor = async (ids) => { const urls = await rankerThumbs(ids); return new Map(ids.map((id, i) => [id, urls[i]])); };
      const candIds = [...new Set(rows.flatMap(r => r.cands.map(c => c.id)))];
      const th = await thumbsFor(candIds);
      const imgOf = (id) => th.get(id) ? `<img src="${th.get(id)}" alt="">` : '<span class="placeholder">?</span>';
      const nameOf = (id) => (rImgs.find(i => i.id === id) || {}).name || ('#' + id);
      const entryCell = (e) => { const u = images(e)[pick.get(e._id)]; return `<div class="rk-ent">${u ? `<img src="${esc(thumbUrl(R(u)))}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '<span class="placeholder">–</span>'}<span>${esc(v(e, 'Name'))}</span></div>`; };
      const rowHTML = (r) => {
        const opts = r.cands.map(c => `<button type="button" class="rk-cand ${r.dec === 'link' && r.target === c.id ? 'on' : ''}" data-rk-row="${esc(r.e._id)}" data-rk-target="${c.id}" title="${esc(c.name)}">${imgOf(c.id)}<span>${esc(c.name)}</span></button>`).join('');
        return `<div class="rk-rev" data-rk-rowbox="${esc(r.e._id)}">${entryCell(r.e)}<span class="rk-arrow">→</span>
          <div class="rk-cands">${opts}
            ${r.dec === 'link' && !r.cands.some(c => c.id === r.target) ? `<button type="button" class="rk-cand on" data-rk-row="${esc(r.e._id)}" data-rk-target="${r.target}">${imgOf(r.target)}<span>${esc(nameOf(r.target))}</span></button>` : ''}
            <button type="button" class="btn small" data-rk-search="${esc(r.e._id)}">🔍 Bild suchen…</button>
            ${linkOnly ? '' : `<button type="button" class="btn small ${r.dec === 'new' ? 'on' : ''}" data-rk-new="${esc(r.e._id)}">＋ Neu anlegen</button>`}
            <button type="button" class="btn small ${r.dec === 'skip' ? 'on' : ''}" data-rk-skip="${esc(r.e._id)}">Überspringen</button>
            ${r.why ? `<span class="muted small">${esc(r.why)}</span>` : ''}
          </div></div>`;
      };
      const sec = (title, arr, open, desc) => arr.length ? `<details class="rk-sec" ${open ? 'open' : ''}><summary><b>${title}</b> (${arr.length})</summary>${desc ? `<p class="muted">${desc}</p>` : ''}${arr.map(rowHTML).join('')}</details>` : '';
      const counts = () => { const c = { link: 0, new: 0, skip: 0 }; rows.forEach(r => c[r.dec]++); return c; };
      const draw = () => {
        const c = counts();
        box.innerHTML = `
          <p class="muted">Reiter „${esc(t)}“ · ${rImgs.length} Bilder im Ranker${linkOnly ? ' · <b>Nur verknüpfen</b>' : ''}. Verknüpfte Einträge behalten Bild, Elo und Duelle im Ranker; nur Eigenschaften und Link werden aktualisiert.</p>
          ${sec('⚠ Bitte prüfen', g('check'), true, 'Nur der Name passt oder mehrere Bilder haben denselben Profil-Link. Ohne Klick werden sie übersprungen – richtiges Bild antippen, um zu verknüpfen.')}
          ${sec('Kein Treffer', g('none'), true, linkOnly ? 'Kein passendes Bild gefunden. Von Hand suchen oder überspringen.' : 'Kein passendes Bild gefunden. Werden neu angelegt, außer du wählst ein Bild oder überspringst.')}
          ${sec('✓ Automatisch über den Profil-Link', g('auto'), false)}
          ${sec('⏳ Schon gesendet, wartet auf den Ranker', g('pending'), false, 'Diese Einträge stecken in einem Auftrag, den der Image Ranker noch nicht abgeholt hat (er übernimmt ihn beim nächsten Öffnen). Sie werden nicht noch einmal gesendet.')}
          ${sec('⏸ Später (über dem Limit)', g('later'), false, 'Werden diesmal übersprungen und beim nächsten Senden angeboten. Einzelne kannst du trotzdem jetzt verknüpfen oder neu anlegen.')}
          ${sec('✓ Bereits verknüpft', g('linked'), false)}
          <div class="rk-foot"><button class="btn ghost" id="rk-back">← Zurück</button><span class="muted" id="rk-msg2">${c.link} verknüpfen · ${c.new} neu · ${c.skip} überspringen</span>
            <button class="btn primary" id="rk-send" ${c.link + c.new ? '' : 'disabled'}>Ausführen</button></div>`;
      };
      draw();
      box.onclick = async (ev) => {
        const el = ev.target.closest('[data-rk-target],[data-rk-new],[data-rk-skip],[data-rk-search],#rk-back,#rk-send,[data-rk-hit]');
        if (!el) return;
        const rowOf = (id) => rows.find(r => r.e._id === id);
        if (el.id === 'rk-back') { box.hidden = true; $('#rk-step1').hidden = false; $('#rk-next').disabled = false; $('#rk-msg').textContent = ''; return; }
        if (el.id === 'rk-send') return execute(t, fields, linkOnly, rows);
        if (el.dataset.rkTarget) { const r = rowOf(el.dataset.rkRow); r.dec = 'link'; r.target = Number(el.dataset.rkTarget); }
        else if (el.dataset.rkNew) { const r = rowOf(el.dataset.rkNew); r.dec = 'new'; r.target = null; }
        else if (el.dataset.rkSkip) { const r = rowOf(el.dataset.rkSkip); r.dec = 'skip'; r.target = null; }
        else if (el.dataset.rkSearch) { return openSearch(rowOf(el.dataset.rkSearch)); }
        const open = [...box.querySelectorAll('details')].map(d => d.open);
        draw(); [...box.querySelectorAll('details')].forEach((d, i) => { if (open[i] !== undefined) d.open = open[i]; });
      };
      // Von Hand ein Ranker-Bild suchen (nach Name), mit Vorschaubildern
      async function openSearch(r) {
        const used = new Set(rows.filter(x => x !== r && x.dec === 'link').map(x => x.target));
        const pool = rImgs.filter(i => (!i.boId || i.boId === r.e._id) && !used.has(i.id));
        const holder = box.querySelector(`[data-rk-rowbox="${CSS.escape(r.e._id)}"]`);
        let q = v(r.e, 'Name').split(/\s+/)[0] || '';
        const paint = async () => {
          const nq = rkNormName(q);
          const hits = pool.filter(i => !nq || rkNormName(i.name).includes(nq)).slice(0, 24);
          const tm = await thumbsFor(hits.map(i => i.id));
          const res = holder.querySelector('.rk-hits');
          if (res) res.innerHTML = hits.map(i => `<button type="button" class="rk-cand" data-rk-row="${esc(r.e._id)}" data-rk-target="${i.id}">${tm.get(i.id) ? `<img src="${tm.get(i.id)}" alt="">` : '<span class="placeholder">?</span>'}<span>${esc(i.name)}</span></button>`).join('') || '<span class="muted">Nichts gefunden.</span>';
        };
        holder.insertAdjacentHTML('beforeend', `<div class="rk-search"><input type="search" placeholder="Name im Ranker suchen…" value="${esc(q)}"><div class="rk-hits"></div></div>`);
        const inp = holder.querySelector('.rk-search input');
        inp.addEventListener('input', () => { q = inp.value; paint(); });
        inp.focus(); paint();
      }
    }

    async function execute(t, fields, linkOnly, rows) {
      const send = rows.filter(r => r.dec === 'link' || (r.dec === 'new' && !linkOnly));
      const dupTargets = send.filter(r => r.dec === 'link').map(r => r.target).filter((x, i, a) => a.indexOf(x) !== i);
      if (dupTargets.length) { $('#rk-msg2').textContent = 'Ein Ranker-Bild ist mehreren Einträgen zugeordnet – bitte korrigieren.'; return; }
      const nNew = send.filter(r => r.dec === 'new').length;
      if (nNew > 200 && !confirm(`${nNew} neue Bilder anlegen? Die Bilder werden einzeln geholt, das kann einige Minuten dauern.`)) return;
      $('#rk-send').disabled = true;
      const canFetch = nNew ? await userscriptCanFetch() : false;
      const items = []; let links = 0, noImg = 0; const dead = [];
      for (let k = 0; k < send.length; k++) {
        const r = send[k], e = r.e;
        $('#rk-msg2').textContent = `Bereite vor… ${k + 1} / ${send.length}`;
        const props = Object.entries(fields).map(([f, s]) => ({ name: s.name || f, type: s.type, values: rkValues(e, f, s.type) }));
        const base = { boId: e._id, name: v(e, 'Name'), profileUrl: v(e, 'Profile URL'), props };
        if (r.dec === 'link') { items.push(Object.assign(base, { linkTo: r.target, create: false })); continue; }
        const img = await bestImageForTransfer(e, pick.get(e._id), canFetch);
        if (!img || img.dead) { noImg++; dead.push(items.length); } else if (!img.blob) links++;
        items.push(Object.assign(base, { create: true, blob: img && img.blob || null, url: img && !img.dead && img.url || '' }));
      }
      // Einträge, bei denen kein einziges Bild lädt: nachfragen statt stillschweigend ohne Bild anlegen
      if (dead.length) {
        const names = dead.map(i => items[i].name);
        const keep = confirm(`${dead.length} Eintr${dead.length === 1 ? 'ag hat' : 'äge haben'} kein Bild, das lädt:\n\n${names.slice(0, 15).join('\n')}${names.length > 15 ? `\n… und ${names.length - 15} weitere` : ''}\n\n[OK] = trotzdem ohne Bild im Ranker anlegen\n[Abbrechen] = diese weglassen (der Rest wird gesendet)`);
        if (!keep) {
          const drop = new Set(dead);
          for (let i = items.length - 1; i >= 0; i--) if (drop.has(i)) items.splice(i, 1);
          noImg = 0;
          if (!items.length) { $('#rk-send').disabled = false; $('#rk-msg2').textContent = 'Nichts mehr zu senden. Hinterlege zuerst ein Bild (z. B. „Eigene Bilder“ im Bearbeiten-Formular).'; return; }
        }
      }
      try {
        const d = await transferDb();
        await new Promise((res, rej) => { const tx = d.transaction('jobs', 'readwrite'); tx.objectStore('jobs').put({ id: 'bo-' + Date.now(), from: 'b-organizer', createdAt: Date.now(), tab: t, items }); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
        d.close();
      } catch (err) { $('#rk-send').disabled = false; $('#rk-msg2').textContent = 'Übergabe fehlgeschlagen: ' + (err && err.message || err); return; }
      if (transferChannel) transferChannel.postMessage({ type: 'job' });
      closeModal(true);
      const sentNew = items.filter(x => x.create).length, nl = items.length - sentNew;
      const hints = [links ? `${links} nur als Link${canFetch ? '' : ' (Userscript nicht aktiv)'}` : '', noImg ? `${noImg} ohne Bild` : ''].filter(Boolean).join(', ');
      toast(`An „${t}“ übergeben: ${nl} verknüpfen, ${sentNew} neu${hints ? ' – ' + hints : ''}. Der Image Ranker übernimmt sie beim nächsten Öffnen.`, 'ok');
      rkOfferOpen();
    }
  }
  function rkOfferOpen() {
    const box = document.createElement('div');
    box.className = 'toast ok rk-open';
    box.innerHTML = '🏆 <a href="/Image-Ranker/" target="_blank" rel="noopener">Image Ranker öffnen</a>';
    $('#toasts').appendChild(box);
    setTimeout(() => box.remove(), 9000);
  }

  // ---------- Ranker-Stand lesen (read-only) und im Eintrag merken ----------
  async function readRankerStatus() {
    // Nur auf Geräten, auf denen der Image Ranker synchronisiert wird (nicht am Handy) – sonst würde ein
    // veralteter Ranker-Stand die Angaben aller Geräte überschreiben.
    let mobOk = false; try { mobOk = localStorage.getItem('ranker.syncOnMobile') === '1'; } catch {}
    if (isMobileDevice() && !mobOk) return;
    if (typeof indexedDB.databases !== 'function') return;
    const list = await indexedDB.databases().catch(() => []);
    if (!list.some(x => x.name === 'ImageRankerDB')) return;
    const imgs = await new Promise(res => {
      const r = indexedDB.open('ImageRankerDB');
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} };
      r.onerror = r.onblocked = () => res(null);
      r.onsuccess = () => {
        const d = r.result; d.onversionchange = () => d.close();
        if (!d.objectStoreNames.contains('images')) { d.close(); return res(null); }
        const out = [];
        const c = d.transaction('images').objectStore('images').openCursor();
        c.onsuccess = () => { const k = c.result; if (!k) { d.close(); return res(out); } const im = k.value; out.push({ id: im.id, tab: im.tab, elo: im.elo, boId: im.boId, tags: im.boId ? im.tags : null }); k.continue(); };
        c.onerror = () => { d.close(); res(null); };
      };
    });
    if (!imgs || !imgs.length) return;
    // Eigenschaften im Ranker merken (nur lesen), um veraltete Werte zu erkennen
    rankerTags = new Map();
    imgs.forEach(i => { if (i.boId) { if (!rankerTags.has(i.boId)) rankerTags.set(i.boId, []); rankerTags.get(i.boId).push({ tab: i.tab, tags: i.tags || {} }); } });
    rankerStale = new Map();
    for (const e of entries) { const d = computeStale(e); if (d.length) rankerStale.set(e._id, d); }
    const byTab = new Map();
    imgs.forEach(i => { if (!byTab.has(i.tab)) byTab.set(i.tab, []); byTab.get(i.tab).push(i); });
    const status = new Map();
    for (const [t, arr] of byTab) {
      arr.sort((a, b) => b.elo - a.elo);
      const max = arr[0].elo, min = arr[arr.length - 1].elo;
      arr.forEach((i, k) => {
        if (!i.boId) return;
        const score = max === min ? 100 : Math.max(0, Math.min(100, Math.round((i.elo - min) / (max - min) * 100)));
        const s = { tab: t, imageId: i.id, rank: k + 1, total: arr.length, score, tier: max === min ? 'S' : rkTier(score) };
        const prev = status.get(i.boId);
        if (!prev || s.score > prev.score) status.set(i.boId, s);   // in mehreren Reitern: den besten zeigen
      });
    }
    let changed = 0;
    for (const e of entries) {
      const s = status.get(e._id) || null;
      const old = e._ranker || null;
      const same = (!s && !old) || (s && old && s.tab === old.tab && s.tier === old.tier && s.score === old.score && s.imageId === old.imageId);
      if (same) continue;
      if (s) e._ranker = s; else delete e._ranker;
      changed++;
    }
    if (changed) { saveQuiet(); refreshFilters(); render(); }
    else if (staleSig() !== lastStaleSig) render();
    lastStaleSig = staleSig();
  }
  // ---------- Ranker veraltet ----------
  // Vergleicht die Werte, die beim Senden als Eigenschaften gewählt wurden (Auswahl pro Reiter in
  // 'bp-organizer-ranker'), mit dem, was im Image Ranker steht. Unterschiede = nochmal senden.
  let rankerTags = new Map(), rankerStale = new Map(), lastStaleSig = '';
  const staleSig = () => [...rankerStale.keys()].sort().join(',');
  const rkNorm = (x) => { const t = String(x ?? '').trim().toLowerCase(); return t !== '' && !isNaN(Number(t)) ? String(Number(t)) : t; };
  function computeStale(e) {
    const list = rankerTags.get(e._id); if (!list) return [];
    const prefs = rkPrefs(), out = [];
    for (const { tab, tags } of list) {
      const fields = prefs[tab] && prefs[tab].fields; if (!fields) continue;   // für diesen Reiter nie gesendet
      for (const [f, spec] of Object.entries(fields)) {
        const name = spec.name || f, type = spec.type;
        const want = rkValues(e, f, type).map(rkNorm).filter(Boolean);
        const t = tags[name];
        const have = (t ? (type === 'multi' && Array.isArray(t.values) ? t.values : [t.value]) : []).map(rkNorm).filter(Boolean);
        const same = type === 'multi' ? want.length === have.length && want.every(x => have.includes(x)) : (want[0] || '') === (have[0] || '');
        if (!same) out.push({ tab, f, name, have: t ? (t.values ? t.values.join(', ') : t.value) : '', want: rkValues(e, f, type).join(', ') });
      }
    }
    return out;
  }
  function refreshStale(id) {
    if (!rankerTags.size) return;
    const e = byId(id); if (!e) return;
    const d = computeStale(e);
    if (d.length) rankerStale.set(id, d); else rankerStale.delete(id);
  }
  const staleTitle = (d) => 'Im Ranker veraltet – nochmal senden:\n' + d.map(x => `${x.name}: ${x.have || '(leer)'} → ${x.want || '(leer)'}`).join('\n');
  if (transferChannel) transferChannel.onmessage = (ev) => { if (ev.data && ev.data.type === 'done' && ready) readRankerStatus().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ready) readRankerStatus().catch(() => {}); });

  // Direktlink /b-organizer/#e=<id> (z. B. aus dem Image Ranker) öffnet den Eintrag
  function openFromHash() {
    if (location.hash.startsWith('#bpimport=')) { importFromHash(); return; }
    if (location.hash === '#bparchive') { importArchiveFromOpener(); return; }
    if (location.hash.startsWith('#bparc=')) { importArchiveFromHash(); return; }
    if (location.hash.startsWith('#bpknown=')) { sendKnownToBookmarklet(); return; }
    const m = location.hash.match(/^#e=([^&]+)(?:&pick=(\d+)&tab=(.*))?$/);
    if (!m || !ready) return;
    const id = decodeURIComponent(m[1]);
    rankerPick = m[2] ? { id: Number(m[2]), tab: decodeURIComponent(m[3] || '') || 'Standard', boId: id } : null;
    history.replaceState(null, '', location.pathname + location.search);
    if (byId(id)) { showDetail(id); return; }
    // Eintrag gehört zum anderen Reiter (z. B. Link aus dem Image Ranker zu einem Charakter) → dorthin wechseln
    idbGetRaw(IS_CHARS ? 'entries' : 'chars:entries').then(list => {
      if (Array.isArray(list) && list.some(x => x && x._id === id)) location.href = location.pathname + (IS_CHARS ? '' : '?k=chars') + '#e=' + encodeURIComponent(id) + (m[2] ? '&pick=' + m[2] + '&tab=' + encodeURIComponent(m[3] || '') : '');
      else toast('Dieser Eintrag ist im Organizer nicht (mehr) vorhanden.', 'err');
    }).catch(() => toast('Dieser Eintrag ist im Organizer nicht (mehr) vorhanden.', 'err'));
  }
  window.addEventListener('hashchange', openFromHash);
  // Lesezeichen auf web.archive.org: Die Archiv-Seite lässt keine fremden Skripte zu. Das Lesezeichen öffnet deshalb
  // den Organizer mit #bparchive und schickt das Seiten-HTML per postMessage; ausgelesen wird hier mit dem Babepedia-Skript
  // im Nur-Lesen-Modus (window.__BP_BM_PARSE). Angenommen werden nur Nachrichten von https://web.archive.org.
  let archiveWaiting = false;
  function importArchiveFromOpener() {
    if (!ready || archiveWaiting) return;
    if (IS_CHARS) { location.href = location.pathname + '#bparchive'; return; }
    history.replaceState(null, '', location.pathname + location.search);
    archiveWaiting = true;
    toast('Warte auf das Profil von der Archiv-Seite …');
    const timer = setTimeout(() => { if (archiveWaiting) { archiveWaiting = false; window.removeEventListener('message', onMsg); toast('Von der Archiv-Seite kam nichts an – dort nochmal „Im Organizer übernehmen“ antippen.', 'err'); } }, 20000);
    async function onMsg(ev) {
      // Das Archiv (wombat.js) verpackt Nachrichten teils als { message: … }
      const d = ev.data && ev.data.message && ev.data.message.type ? ev.data.message : ev.data;
      if (ev.origin !== 'https://web.archive.org' || !d || d.type !== 'BP_BM_HTML' || typeof d.html !== 'string') return;
      try { ev.source && ev.source.postMessage({ type: 'BP_BM_HTML_ACK' }, ev.origin); } catch {}
      window.removeEventListener('message', onMsg); clearTimeout(timer); archiveWaiting = false;
      try {
        const parse = await loadParser(String(d.url || ''));
        const item = await parse(d.html);
        if (!item || !item.Name) throw new Error('auf der Archiv-Seite wurde kein Profil gefunden (evtl. älteres Seitenlayout)');
        const r = await withImportLock(() => importItems([item]));
        toast(`Aus dem Archiv übernommen: ${r.added ? 'neu angelegt' : r.updated ? 'bekannter Eintrag aktualisiert' : 'übernommen'}${r.pending ? ' (Änderungen zum Prüfen)' : ''}.`, 'ok');
        const hit = entries.find(e => v(e, 'Profile URL') === item['Profile URL']) || entries.find(e => v(e, 'Name') === item.Name);
        if (hit) showDetail(hit._id);
      } catch (err) { toast('Archiv-Übernahme fehlgeschlagen: ' + (err && err.message || err), 'err'); }
    }
    window.addEventListener('message', onMsg);
  }
  // Archiv per Lesezeichen (aktueller Weg): #bparc=<base64url(deflate-raw(JSON {u, h}))> – verkleinertes Seiten-HTML
  // Handy-Lesezeichen „Bekannte ausgrauen“: Babepedia kann den Speicher des Organizers nicht lesen. Das Lesezeichen
  // schickt deshalb hierher (#bpknown=<Rücksprung>), der Organizer hängt die bekannten Profile gepackt an die
  // Babepedia-Adresse und springt zurück. Dort merkt sich das Lesezeichen die Liste (localStorage von babepedia.com).
  async function sendKnownToBookmarklet() {
    if (!ready) return;
    let ret = ''; try { ret = decodeURIComponent(location.hash.slice('#bpknown='.length)); } catch {}
    if (IS_CHARS) { location.href = location.pathname + location.hash; return; }
    history.replaceState(null, '', location.pathname + location.search);
    if (!/^https:\/\/(www\.)?babepedia\.com\//i.test(ret)) { toast('Rücksprung-Adresse fehlt oder ist keine Babepedia-Seite.', 'err'); return; }
    try {
      if (typeof CompressionStream === 'undefined') throw new Error('dieser Browser kann nicht packen – bitte aktualisieren');
      const s = [], i = [];
      for (const e of entries) { const x = slugOf(e['Profile URL']); if (x) s.push(x); const id = v(e, 'Babe ID'); if (id) i.push(String(id)); }
      const json = JSON.stringify({ v: 1, s, i, n: entries.length, at: new Date().toISOString() });
      const buf = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      let bin = ''; for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000));
      const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      toast(`${s.length} bekannte Profile → zurück zu Babepedia …`, 'ok');
      setTimeout(() => location.replace(ret.split('#')[0] + '#bpknown=' + b64), 400);
    } catch (err) { toast('Liste konnte nicht erstellt werden: ' + (err && err.message || err), 'err'); }
  }
  async function importArchiveFromHash() {
    if (!ready) return;
    const raw = location.hash.slice('#bparc='.length);
    if (IS_CHARS) { location.href = location.pathname + '#bparc=' + raw; return; }
    history.replaceState(null, '', location.pathname + location.search);
    try {
      if (typeof DecompressionStream === 'undefined') throw new Error('dieser Browser kann nicht entpacken – bitte aktualisieren');
      const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64 + '==='.slice((b64.length + 3) % 4)), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const txt = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      const d = JSON.parse(txt);
      if (!/^https:\/\/web\.archive\.org\/web\//.test(String(d.u || ''))) throw new Error('keine Archiv-Adresse');
      const parse = await loadParser(String(d.u));
      const item = await parse(String(d.h || ''));
      if (!item || !item.Name) throw new Error('auf der Archiv-Seite wurde kein Profil gefunden (evtl. älteres Seitenlayout)');
      const r = await withImportLock(() => importItems([item]));
      toast(`Aus dem Archiv übernommen: ${r.added ? 'neu angelegt' : r.updated ? 'bekannter Eintrag aktualisiert' : 'übernommen'}${r.pending ? ' (Änderungen zum Prüfen)' : ''}.`, 'ok');
      const hit = entries.find(e => v(e, 'Profile URL') === item['Profile URL']) || entries.find(e => v(e, 'Name') === item.Name);
      if (hit) showDetail(hit._id);
    } catch (err) { toast('Archiv-Übernahme fehlgeschlagen: ' + (err && err.message || err), 'err'); }
  }
  function loadParser(url) {
    return new Promise((resolve, reject) => {
      window.__BP_BM_PARSE = { url, ready: (err) => err ? reject(new Error(err)) : resolve(window.__BP_PARSE) };
      const sc = document.createElement('script');
      sc.charset = 'utf-8'; sc.src = 'babepedia-organizer.user.js?t=' + Date.now();
      sc.onerror = () => reject(new Error('Babepedia-Skript nicht ladbar'));
      document.head.appendChild(sc);
    });
  }
  // Lesezeichen am Handy: Profil kommt als #bpimport=<base64url(JSON)> – Daten bleiben im Browser (Teil nach # wird nicht gesendet)
  function importFromHash() {
    if (!ready) return;
    const raw = location.hash.slice('#bpimport='.length);
    if (IS_CHARS) { location.href = location.pathname + '#bpimport=' + raw; return; }   // gehört in den Personen-Reiter
    history.replaceState(null, '', location.pathname + location.search);
    let items;
    try {
      const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const d = JSON.parse(decodeURIComponent(escape(atob(b64 + '==='.slice((b64.length + 3) % 4)))));
      items = Array.isArray(d.items) ? d.items.filter(x => x && x.Name && x['Profile URL']) : [];
    } catch (err) { toast('Lesezeichen-Übernahme: Daten unlesbar – Profil nochmal öffnen und das Lesezeichen erneut tippen.', 'err'); return; }
    if (!items.length) { toast('Lesezeichen-Übernahme: kein Profil in den Daten.', 'err'); return; }
    withImportLock(() => importItems(items)).then(r => {
      toast(`Vom Lesezeichen übernommen: ${r.added ? 'neu angelegt' : r.updated ? 'bekannter Eintrag aktualisiert' : 'übernommen'}${r.pending ? ' (Änderungen zum Prüfen)' : ''}.`, 'ok');
      const url = items[0]['Profile URL'], hit = entries.find(e => v(e, 'Profile URL') === url) || entries.find(e => v(e, 'Name') === items[0].Name);
      if (hit) showDetail(hit._id);
    }).catch(err => toast('Lesezeichen-Übernahme fehlgeschlagen: ' + (err && err.message || err), 'err'));
  }

  // Änderungen aus anderen Tabs übernehmen
  if (channel) channel.onmessage = async () => { const fresh = await load(); entries = fresh; entriesGen++; fuSnapshot(); await loadLocalImages().catch(() => {}); refreshFilters(); render(); };

  // ---------- Charaktere: vorhandene Ranker-Bilder verknüpfen ----------
  // Liest den Image Ranker nur (ImageRankerDB) und schickt für bestätigte Paare einen Auftrag mit linkTo/create:false
  // über „tool-transfer“ – der Ranker verknüpft dann nur, legt nichts neu an. Vorschläge nur bei eindeutig gleichem Namen,
  // übernommen wird nichts ohne Bestätigung.
  function readRankerImages() {
    return new Promise(res => {
      if (typeof indexedDB.databases !== 'function') return res(null);
      indexedDB.databases().then(list => {
        if (!list.some(x => x.name === 'ImageRankerDB')) return res(null);
        const r = indexedDB.open('ImageRankerDB');
        r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} };
        r.onerror = r.onblocked = () => res(null);
        r.onsuccess = () => {
          const d = r.result; d.onversionchange = () => d.close();
          if (!d.objectStoreNames.contains('images')) { d.close(); return res(null); }
          const out = [], c = d.transaction('images').objectStore('images').openCursor();
          c.onsuccess = () => { const k = c.result; if (!k) { d.close(); return res(out); } const im = k.value; out.push({ id: im.id, tab: im.tab, name: im.name || '', boId: im.boId || '', blob: im.blob, tags: im.tags || {} }); k.continue(); };
          c.onerror = () => { d.close(); res(null); };
        };
      }).catch(() => res(null));
    });
  }
  const normName = (x) => String(x || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '');
  const rkTagVal = (im, name) => { const t = im.tags && im.tags[name]; return t ? (Array.isArray(t.values) ? t.values : String(t.value || '').split(',').map(x => x.trim()).filter(Boolean)) : []; };
  async function showRankerLink() {
    const all = await readRankerImages();
    if (!all) { toast('Der Image Ranker ist auf diesem Gerät nicht vorhanden (oder der Browser erlaubt das Lesen nicht).', 'err'); return; }
    const tabs = [...new Set(all.map(i => i.tab || 'Standard'))];
    const prefs = rkPrefs();
    let tab = prefs._linkTab && tabs.includes(prefs._linkTab) ? prefs._linkTab : (tabs.find(t => /charakter/i.test(t)) || tabs[0]);
    const label = (e) => `${v(e, 'Name')}${v(e, 'Universe') ? ' (' + v(e, 'Universe') + ')' : ''}`;
    const byLabel = new Map(entries.map(e => [label(e), e]));
    const linkedIds = new Set(all.filter(i => i.boId).map(i => i.boId));
    const urls = [];
    const renderRows = () => {
      urls.forEach(u => URL.revokeObjectURL(u)); urls.length = 0;
      const imgs = all.filter(i => (i.tab || 'Standard') === tab && !i.boId);
      const free = entries.filter(e => !linkedIds.has(e._id));
      const rows = imgs.map(im => {
        const n = normName(im.name), uni = normName(rkTagVal(im, 'Herkunft')[0]);
        let cand = free.filter(e => normName(v(e, 'Name')) === n || normName(v(e, 'AKA')).split(/,/).includes(n));
        if (cand.length > 1 && uni) cand = cand.filter(e => normName(v(e, 'Universe')) === uni);
        const sug = cand.length === 1 ? cand[0] : null;
        let src = ''; if (im.blob instanceof Blob) { src = URL.createObjectURL(im.blob); urls.push(src); } else if (typeof im.blob === 'string') src = im.blob;
        return `<div class="lk-row" data-rk="${im.id}"><label class="chk"><input type="checkbox" data-lk-on ${sug ? 'checked' : ''}></label>
          <span class="lk-img">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : ''}</span>
          <span class="lk-name"><b>${esc(im.name || 'ohne Namen')}</b><small class="muted">${esc(rkTagVal(im, 'Herkunft').join(', '))}</small></span>
          <input type="text" list="lk-list" data-lk-to value="${esc(sug ? label(sug) : '')}" placeholder="Charakter wählen – leer = neu anlegen"></div>`;
      }).join('');
      $('#lk-body').innerHTML = imgs.length ? rows : '<p class="muted">In diesem Reiter sind alle Ranker-Bilder schon verknüpft.</p>';
      $('#lk-count').textContent = `${imgs.length} unverknüpfte Bilder im Reiter „${tab}“ · ${imgs.filter((_, k) => $$('#lk-body [data-lk-on]')[k] && $$('#lk-body [data-lk-on]')[k].checked).length} mit eindeutigem Vorschlag (vorausgewählt)`;
    };
    openModal(`
      <div class="modal-head"><h2>🔗 Mit Image Ranker verknüpfen</h2><div class="actions"><button class="x" data-action="close" aria-label="Schließen">×</button></div></div>
      <div class="help lk">
        <p class="muted">Ranker-Bilder ohne Verknüpfung. Vorausgewählt ist nur, wo genau ein Charakter mit gleichem Namen existiert – bitte prüfen. Ohne Auswahl legt „verknüpfen“ einen neuen Charakter mit dem Ranker-Namen an (Universum, Spezies, Haarfarbe aus den Ranker-Eigenschaften). Der Ranker ändert dabei nur die Verknüpfung, Elo und Duelle bleiben.</p>
        <div class="lk-bar"><label>Ranker-Reiter <select id="lk-tab">${tabs.map(t => `<option ${t === tab ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
          <label class="chk"><input type="checkbox" id="lk-img" checked> Ranker-Bild als eigenes Bild übernehmen (nur auf diesem Gerät)</label>
          <span id="lk-count" class="muted"></span></div>
        <datalist id="lk-list">${entries.filter(e => !linkedIds.has(e._id)).map(e => `<option value="${esc(label(e))}">`).join('')}</datalist>
        <div id="lk-body" class="lk-body"></div>
      </div>
      <div class="form-foot"><button class="btn" data-action="close">Abbrechen</button><button class="btn primary" id="lk-go">Ausgewählte verknüpfen</button></div>`);
    renderRows();
    $('#lk-tab').addEventListener('change', (ev) => { tab = ev.target.value; prefs._linkTab = tab; rkSavePrefs(prefs); renderRows(); });
    $('#lk-body').addEventListener('input', (ev) => { const row = ev.target.closest('.lk-row'); if (row && ev.target.matches('[data-lk-to]')) row.querySelector('[data-lk-on]').checked = true; });
    $('#lk-go').addEventListener('click', async () => {
      const rows = $$('#lk-body .lk-row').filter(r => r.querySelector('[data-lk-on]').checked);
      if (!rows.length) { toast('Nichts ausgewählt.'); return; }
      const takeImg = $('#lk-img').checked, items = [], used = new Set();
      let created = 0, bad = 0, imgs = 0;
      for (const row of rows) {
        const im = all.find(i => String(i.id) === row.dataset.rk); if (!im) continue;
        const txt = row.querySelector('[data-lk-to]').value.trim();
        let e = txt ? byLabel.get(txt) : null;
        if (txt && !e) { bad++; continue; }
        if (e && (used.has(e._id) || linkedIds.has(e._id))) { bad++; continue; }
        if (!e) {
          const now = Date.now();
          e = { _id: uid(), _created: now, _updated: now, Favorite: 'false' };
          for (const f of ALL_FIELDS) if (e[f] === undefined) e[f] = '';
          e.Name = im.name || 'Ohne Namen';
          e.Universe = rkTagVal(im, 'Herkunft').join(', '); e.Species = rkTagVal(im, 'Spezies').join(', '); e['Hair color'] = rkTagVal(im, 'Haarfarbe').join(', ');
          const grp = rkTagVal(im, '👥 Gruppen').map(g => CHAR_DE.Medium[g.toLowerCase()] || g).find(g => TYPES['Medium'].includes(g)); if (grp) e.Medium = grp;
          entries.push(derive(e)); created++;
        }
        used.add(e._id);
        if (takeImg && im.blob instanceof Blob) {
          try { const ref = await storeLocalImage(im.blob); e['Own Images'] = [...splitList(e['Own Images']), ref].join(', '); if (!images(e).length || images(e)[0] === ref) e.Cover = ref; imgs++; } catch {}
        } else if (takeImg && typeof im.blob === 'string' && /^https?:/i.test(im.blob) && !splitList(e['Own Image URLs']).includes(im.blob)) {
          e['Own Image URLs'] = [...splitList(e['Own Image URLs']), im.blob].join(', ');
        }
        e._updated = Date.now();
        items.push({ boId: e._id, name: v(e, 'Name'), props: [], linkTo: im.id, create: false });
      }
      if (!items.length) { toast(`Nichts verknüpft${bad ? ` – ${bad} Auswahl(en) passen nicht (Name aus der Liste wählen, jeder Charakter nur einmal)` : ''}.`, 'err'); return; }
      try {
        await save();
        const d = await transferDb();
        await new Promise((res, rej) => { const tx = d.transaction('jobs', 'readwrite'); tx.objectStore('jobs').put({ id: 'bo-link-' + Date.now(), from: 'b-organizer', createdAt: Date.now(), tab, items }); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
        d.close();
        if (transferChannel) transferChannel.postMessage({ type: 'job' });
      } catch (err) { toast('Auftrag konnte nicht abgelegt werden: ' + (err && err.message || err), 'err'); return; }
      urls.forEach(u => URL.revokeObjectURL(u));
      closeModal(true); refreshFilters(); render();
      toast(`${items.length} Verknüpfung(en) an den Ranker übergeben${created ? `, ${created} Charakter(e) neu angelegt` : ''}${imgs ? `, ${imgs} Bild(er) übernommen` : ''}${bad ? `, ${bad} übersprungen` : ''}. Der Ranker übernimmt sie beim nächsten Öffnen.`, 'ok');
    });
  }

  // Reiter-Kopf und Babepedia-spezifische Bedienelemente
  function initKind() {
    $$('.kind-tabs a').forEach(a => a.classList.toggle('on', a.dataset.kind === (IS_CHARS ? 'chars' : 'babes')));
    document.title = IS_CHARS ? 'Organizer · Charaktere' : 'Organizer · Personen';
    if (!IS_CHARS) { $$('.chars-only').forEach(el => el.remove()); return; }
    $$('.bp-only').forEach(el => { if (el.tagName === 'OPTION') el.remove(); else { el.hidden = true; el.style.display = 'none'; } });
    const first = { 'f-nationality': 'Universum: alle', 'f-cat': 'Medium: alle', 'f-eyes': 'Spezies: alle', 'f-body': 'Stil: alle' };
    for (const [id, t] of Object.entries(first)) { const o = $('#' + id + ' option'); if (o) o.textContent = t; }
    const mf = $('#f-missing');
    if (mf) mf.innerHTML = `<option value="">Fehlende Werte: egal</option><option value="any">⚠ irgendeiner fehlt</option><option value="none">✓ alle vorhanden</option>
      <optgroup label="fehlt (evtl. auch andere)">${CORE_FIELDS.map(([f, l]) => `<option value="${esc(f)}">fehlt: ${esc(l)}</option>`).join('')}</optgroup>
      <optgroup label="nur dieser fehlt">${CORE_FIELDS.map(([f, l]) => `<option value="only:${esc(f)}">nur ${esc(l)} fehlt</option>`).join('')}</optgroup>`;
    $('#q').placeholder = 'Suchen: Name, Universum, Tags, Notizen…';
    const pl = $('#btn-pending .lbl'); if (pl) pl.textContent = ' Vorschläge';
    if (['global', 'site', 'diff', 'rank', 'scraped', 'primary'].includes(ui.sort)) ui.sort = 'name';
    ui.reviewUpdates = false;   // keine Babepedia-Aktualisierungen: Importe direkt übernehmen
  }
  initKind();

  (async () => {
    $('#main').innerHTML = '<div class="empty"><p>Lade Daten…</p></div>';
    try {
      entries = await load();
      fuSnapshot();
      await loadLocalImages().catch(() => {});
      await loadImgCheck();
      await loadPending();
      try { duels = (await idbGet('duels')) || []; } catch { duels = []; }
      try { pairsResetAt = (await idbGet('pairsResetAt')) || {}; } catch { pairsResetAt = {}; }
      try { primaryOrder = normPrimaryOrder(await idbGet('primaryOrder')); } catch {}
      try { const vw = await idbGet('views'); views = Array.isArray(vw) ? vw : []; } catch { views = []; }
      // Einmalig: Einträge mit Archiv-Kopie gelten als auf Babepedia gelöscht (Archiv-Übernahme = Original weg)
      if (!IS_CHARS) try {
        if (!localStorage.getItem('bp-organizer-archmig1')) {
          for (const e of entries) if (v(e, 'Archive URL') && !isTrue(e['Profile Deleted'])) { e['Profile Deleted'] = 'true'; e._updated = Date.now(); deriveChanged = true; }
          localStorage.setItem('bp-organizer-archmig1', '1');
        }
        // Einmalig: bei Archiv-Einträgen ist „Zuletzt geholt“ das Datum der Archiv-Kopie
        if (!localStorage.getItem('bp-organizer-archmig2')) {
          for (const e of entries) {
            const ad = isTrue(e['Profile Deleted']) && archiveDate(v(e, 'Archive URL'));
            if (ad && v(e, 'Scraped At') !== ad) { e['Scraped At'] = ad; e._updated = Date.now(); deriveChanged = true; }
          }
          localStorage.setItem('bp-organizer-archmig2', '1');
        }
        // Einmalig: Reddit-Links aus den Notizen (eigene Zeile, evtl. mit „Reddit:“ davor) bzw. aus „Website“ ins neue Feld „Reddit“
        if (!localStorage.getItem('bp-organizer-redditmig1')) {
          const RX = /(https?:\/\/(?:www\.|old\.|new\.)?reddit\.com\/(?:user|u|r)\/[^\s<>"')]+)/i;
          for (const e of entries) {
            if (v(e, 'Reddit')) continue;
            const notes = String(e.Notes || '');
            const m = notes.match(RX);
            if (m) {
              e.Reddit = m[1];
              // steht der Link allein in seiner Zeile, wandert er ganz ins Feld; sonst bleibt die Notiz unverändert
              const lines = notes.split('\n'), i = lines.findIndex(l => l.includes(m[1]));
              if (i >= 0 && /^\s*(reddit\s*:?)?\s*$/i.test(lines[i].replace(m[1], ''))) {
                lines.splice(i, 1);
                e.Notes = lines.join('\n').replace(/^\s*\n+/, '').replace(/\n{3,}/g, '\n\n').trim();
              }
            } else if (RX.test(v(e, 'Website'))) e.Reddit = v(e, 'Website');   // Website bleibt (kommt von Babepedia)
            else continue;
            e._updated = Date.now(); deriveChanged = true;
          }
          localStorage.setItem('bp-organizer-redditmig1', '1');
        }
      } catch (_) {}
      // Einmalige Umstellung (z. B. English → British) dauerhaft speichern, sobald der Sync bereit ist
      if (deriveChanged) setTimeout(() => { deriveChanged = false; save().then(() => toast('Gespeicherte Werte vereinheitlicht und gespeichert.', 'ok')).catch(() => {}); }, 2500);
    } catch (e) {
      $('#main').innerHTML = `<div class="empty"><h2>Speicher nicht verfügbar</h2><p>${esc(e && e.message || e)}</p></div>`;
      return;
    }
    // Browser bitten, die Daten nicht automatisch zu löschen
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
    ready = true;
    refreshFilters();
    if (ui.flt) setFilterState(ui.flt);   // Filter vom letzten Mal
    render();
    initSync();
    readRankerStatus().catch(() => {});
    openFromHash();
    // Userscript informieren, dass das Tool bereit ist (nur Personen-Reiter)
    if (!IS_CHARS) window.postMessage({ type: 'BP_TOOL_READY' }, location.origin);
  })();
})();
