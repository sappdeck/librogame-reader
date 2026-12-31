"use strict";
/* Librogame Reader — importa un ePub di librogame posseduto dall'utente,
   estrae paragrafi e scelte dai collegamenti interni e li presenta come
   lettore interattivo con sintesi vocale. Nessun contenuto è incluso. */

const $ = id => document.getElementById(id);
const state = {
  bookKey: null,
  title: "",
  paragraphs: new Map(), // numero -> {num, html, text, choices:[{to,label}]}
  pages: new Map(), // nome file -> {title, html} pagine speciali del libro (tabelle, regole)
  current: null,
  history: [],
  bookmarks: [],
};

function save() {
  if (!state.bookKey) return;
  localStorage.setItem("lgr:" + state.bookKey, JSON.stringify({
    current: state.current, history: state.history, bookmarks: state.bookmarks,
    notes: $("notes").value,
    counters: [...document.querySelectorAll(".counter")].map(c => ({
      name: c.querySelector("input").value,
      value: Number(c.querySelector(".val").textContent),
    })),
  }));
}
function load() {
  try { return JSON.parse(localStorage.getItem("lgr:" + state.bookKey)) || {}; }
  catch { return {}; }
}

/* ---------- Archivio locale del libro (IndexedDB) ---------- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("librogame-reader", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("books");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbSet(key, value) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("books", "readwrite");
    tx.objectStore("books").put(value, key);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(key) {
  const db = await idb();
  return new Promise((res, rej) => {
    const rq = db.transaction("books").objectStore("books").get(key);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function idbDel(key) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("books", "readwrite");
    tx.objectStore("books").delete(key);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}

/* ---------- Parsing ePub ---------- */

function sectionNumber(path) {
  const m = path.match(/(\d+)\.x?html?$/i);
  return m ? Number(m[1]) : null;
}

async function parseEpub(file) {
  const zip = await JSZip.loadAsync(file);
  const paths = Object.keys(zip.files).filter(p => /\.x?html?$/i.test(p));

  // Titolo dal file OPF, se presente.
  let title = file.name.replace(/\.epub$/i, "");
  const opfPath = Object.keys(zip.files).find(p => p.endsWith(".opf"));
  if (opfPath) {
    const opf = await zip.files[opfPath].async("string");
    const m = opf.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/i);
    if (m) title = m[1].trim();
  }

  const paragraphs = new Map();
  const pages = new Map();
  for (const path of paths) {
    const num = sectionNumber(path);
    if (num === null || num === 0) {
      const raw = await zip.files[path].async("string");
      const doc = new DOMParser().parseFromString(raw, "text/html");
      const name = decodeURIComponent(path.split("/").pop());
      const title = (doc.querySelector("h1,h2,title")?.textContent || name).trim();
      pages.set(name.toLowerCase(), { title, html: doc.body.innerHTML });
      continue;
    }
    const raw = await zip.files[path].async("string");
    const doc = new DOMParser().parseFromString(raw, "text/html");
    const choices = [];
    for (const a of doc.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href");
      const to = sectionNumber(href.split("#")[0]);
      if (to === null || to === num) continue;
      const label = a.textContent.trim().replace(/\s+/g, " ");
      if (!choices.some(c => c.to === to && c.label === label)) choices.push({ to, label });
      a.replaceWith(document.createTextNode(a.textContent));
    }
    const text = doc.body.textContent.trim().replace(/\n{3,}/g, "\n\n");
    if (text.length < 2) continue;
    paragraphs.set(num, { num, html: doc.body.innerHTML, text, choices });
  }
  return { title, paragraphs, pages };
}

function validateGraph(paragraphs) {
  const nums = [...paragraphs.keys()].sort((a, b) => a - b);
  const start = nums.includes(1) ? 1 : nums[0];
  const reachable = new Set([start]);
  const stack = [start];
  let edges = 0, broken = 0;
  for (const p of paragraphs.values()) {
    edges += p.choices.length;
    for (const c of p.choices) if (!paragraphs.has(c.to)) broken++;
  }
  while (stack.length) {
    const cur = paragraphs.get(stack.pop());
    if (!cur) continue;
    for (const c of cur.choices) {
      if (!reachable.has(c.to)) { reachable.add(c.to); stack.push(c.to); }
    }
  }
  const endings = nums.filter(n => paragraphs.get(n).choices.length === 0);
  const unreachable = nums.filter(n => !reachable.has(n));
  return { start, count: nums.length, edges, broken, endings, unreachable };
}

/* ---------- Lettore ---------- */

function speak(text) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "it-IT";
  u.rate = Number($("rate").value);
  speechSynthesis.speak(u);
}

function show(num, pushHistory = true) {
  const p = state.paragraphs.get(num);
  if (!p) { alert("Paragrafo " + num + " non trovato."); return; }
  if (pushHistory && state.current !== null && state.current !== num) state.history.push(state.current);
  state.current = num;
  speechSynthesis.cancel();
  $("para-label").textContent = "Paragrafo " + num;
  $("para-text").innerHTML = p.html;
  $("para-text").querySelectorAll("a[href]").forEach(a => {
    const href = a.getAttribute("href");
    a.removeAttribute("href");
    a.style.cursor = "pointer";
    a.style.textDecoration = "underline";
    a.onclick = () => {
      const to = sectionNumber(href.split("#")[0]);
      if (to !== null && state.paragraphs.has(to)) { show(to); return; }
      const name = decodeURIComponent(href.split("#")[0].split("/").pop()).toLowerCase();
      const page = state.pages.get(name);
      if (page) showPage(page, num);
    };
  });
  const box = $("choices");
  box.innerHTML = "";
  if (p.choices.length === 0) {
    box.innerHTML = "<p><strong>Fine del percorso.</strong> Puoi tornare indietro o ricominciare dal paragrafo 1.</p>";
    const b = document.createElement("button");
    b.textContent = "Ricomincia dal paragrafo " + validateGraph(state.paragraphs).start;
    b.onclick = () => show(validateGraph(state.paragraphs).start);
    box.appendChild(b);
  }
  for (const c of p.choices) {
    const b = document.createElement("button");
    b.className = "choice";
    b.innerHTML = "";
    b.textContent = c.label || ("Vai al paragrafo " + c.to);
    const small = document.createElement("small");
    small.textContent = "→ paragrafo " + c.to;
    b.appendChild(small);
    b.onclick = () => show(c.to);
    box.appendChild(b);
  }
  $("path").textContent = "Percorso: " + [...state.history, num].join(" → ");
  save();
  requestAnimationFrame(() => {
    const el = $("para-label");
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: "instant" });
  });
}

function showPage(page, backTo) {
  speechSynthesis.cancel();
  $("para-label").textContent = page.title;
  $("para-text").innerHTML = page.html;
  const box = $("choices");
  box.innerHTML = "";
  const b = document.createElement("button");
  b.textContent = "← Torna al paragrafo " + backTo;
  b.onclick = () => show(backTo, false);
  box.appendChild(b);
  requestAnimationFrame(() => {
    const el = $("para-label");
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: "instant" });
  });
}

/* ---------- Scheda personaggio generica ---------- */

function addCounter(name = "Valore", value = 0) {
  const row = document.createElement("div");
  row.className = "counter";
  row.innerHTML = `<input type="text" value="${name.replace(/"/g, "&quot;")}" aria-label="Nome contatore">
    <button type="button" data-d="-1">−</button><span class="val">${value}</span><button type="button" data-d="1">+</button>`;
  row.querySelectorAll("button").forEach(b => b.onclick = () => {
    const v = row.querySelector(".val");
    v.textContent = Number(v.textContent) + Number(b.dataset.d);
    save();
  });
  row.querySelector("input").onchange = save;
  $("counters").appendChild(row);
}

/* ---------- Import ---------- */

$("file").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  $("import-msg").textContent = "Lettura dell'ePub in corso…";
  try {
    const { title, paragraphs, pages } = await parseEpub(file);
    if (paragraphs.size === 0) throw new Error("nessun paragrafo numerato trovato");
    state.title = title;
    state.paragraphs = paragraphs;
    state.pages = pages;
    state.bookKey = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await idbSet("epub:" + state.bookKey, file);
    localStorage.setItem("lgr:last-book", JSON.stringify({ key: state.bookKey, title }));
    const lib = JSON.parse(localStorage.getItem("lgr:library") || "[]").filter((b) => b.key !== state.bookKey);
    lib.unshift({ key: state.bookKey, title });
    localStorage.setItem("lgr:library", JSON.stringify(lib));
    const g = validateGraph(paragraphs);
    $("book-title").textContent = title;
    $("book-sub").textContent = "Paragrafi e scelte estratti dai collegamenti interni dell'ePub.";
    $("graph-report").innerHTML = `<table>
      <tr><td>Paragrafi</td><td>${g.count}</td></tr>
      <tr><td>Scelte totali</td><td>${g.edges}</td></tr>
      <tr><td>Collegamenti rotti</td><td>${g.broken}</td></tr>
      <tr><td>Finali senza uscita</td><td>${g.endings.length}</td></tr>
      <tr><td>Non raggiungibili dai link</td><td>${g.unreachable.length}</td></tr></table>
      ${g.unreachable.length ? "<p>Alcuni paragrafi si raggiungono solo con regole speciali o numeri casuali: usa «Vai al n.».</p>" : ""}`;
    $("import-msg").textContent = "Importato.";
    $("reader-title").textContent = title;
    document.querySelector("header").hidden = true;
    $("import-box").hidden = true;
    $("reader").hidden = false;
    const saved = load();
    state.history = saved.history || [];
    state.bookmarks = saved.bookmarks || [];
    $("notes").value = saved.notes || "";
    $("counters").innerHTML = "";
    (saved.counters?.length ? saved.counters : [{ name: "Resistenza", value: 0 }, { name: "Abilità", value: 0 }])
      .forEach(c => addCounter(c.name, c.value));
    show(saved.current && paragraphs.has(saved.current) ? saved.current : g.start, false);
  } catch (err) {
    $("import-msg").textContent = "Importazione fallita: " + err.message;
  }
});

$("back").onclick = () => {
  const prev = state.history.pop();
  if (prev !== undefined) show(prev, false);
};
$("bookmark").onclick = () => {
  if (state.current !== null && !state.bookmarks.includes(state.current)) {
    state.bookmarks.push(state.current); save();
    alert("Segnalibro al paragrafo " + state.current + ". Segnalibri: " + state.bookmarks.join(", "));
  }
};
$("goto").onclick = () => {
  const n = Number(prompt("Numero del paragrafo:"));
  if (n > 0) show(n);
};
$("sheet-toggle").onclick = () => { $("sheet").hidden = !$("sheet").hidden; };
$("dice").onclick = () => alert("Dado: " + (1 + Math.floor(Math.random() * 6)) + " · 0–9: " + Math.floor(Math.random() * 10));
$("play").onclick = () => {
  const p = state.paragraphs.get(state.current);
  if (p) speak(p.text);
};
$("stop").onclick = () => speechSynthesis.cancel();
$("add-counter").onclick = () => { addCounter(); save(); };
$("notes").addEventListener("change", save);

/* ---------- Installazione e salvataggio persistente ---------- */

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

let installPrompt = null;
const installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (installed) {
  $("install").hidden = false;
  $("install").textContent = "✓ App installata";
  $("install").disabled = true;
}
window.addEventListener("appinstalled", () => {
  $("install").hidden = false;
  $("install").textContent = "✓ App installata";
  $("install").disabled = true;
});
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installPrompt = e;
  $("install").hidden = false;
});
$("install").onclick = async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("install").hidden = true;
};

$("export-save").onclick = () => {
  if (!state.bookKey) return;
  save();
  const data = localStorage.getItem("lgr:" + state.bookKey);
  const blob = new Blob([JSON.stringify({ app: "librogame-reader", book: state.bookKey, title: state.title, save: JSON.parse(data) }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "salvataggio-" + state.bookKey + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
};

$("import-save").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file || !state.bookKey) return;
  try {
    const parsed = JSON.parse(await file.text());
    const data = parsed.save || parsed;
    localStorage.setItem("lgr:" + state.bookKey, JSON.stringify(data));
    state.history = data.history || [];
    state.bookmarks = data.bookmarks || [];
    $("notes").value = data.notes || "";
    $("counters").innerHTML = "";
    (data.counters || []).forEach(c => addCounter(c.name, c.value));
    if (data.current && state.paragraphs.has(data.current)) show(data.current, false);
    alert("Salvataggio importato.");
  } catch {
    alert("File di salvataggio non valido.");
  }
});

/* ---------- Lingua interfaccia IT/EN ---------- */
const STR = {
  it: { title: "Il tuo librogame, a voce e a scelte",
    sub: "Importa un ePub che possiedi: l'app estrae paragrafi e scelte dai collegamenti interni. Nessun libro è incluso.",
    import: "Importa ePub", install: "Installa l'app sul dispositivo",
    installNote: "Installandola, posizione, percorso e scheda restano salvati sul dispositivo e puoi continuare dopo, anche senza connessione.",
    back: "← Indietro", bookmark: "Segnalibro", goto: "Vai al n.", sheet: "Scheda", dice: "Dado",
    exportSave: "Esporta salvataggio", importSave: "Importa salvataggio",
    play: "▶ Ascolta", stop: "■ Ferma", rate: "Velocità" },
  en: { title: "Your gamebook, by voice and by choice",
    sub: "Import an ePub you own: the app extracts paragraphs and choices from its internal links. No book is included.",
    import: "Import ePub", install: "Install the app on your device",
    installNote: "Once installed, your position, path and character sheet stay saved on the device and you can continue later, even offline.",
    back: "← Back", bookmark: "Bookmark", goto: "Go to no.", sheet: "Sheet", dice: "Dice",
    exportSave: "Export save", importSave: "Import save",
    play: "▶ Listen", stop: "■ Stop", rate: "Speed" },
};
function setLang(lang) {
  localStorage.setItem("lgr:lang", lang);
  document.documentElement.lang = lang;
  const t = STR[lang];
  $("book-title").textContent = t.title;
  $("book-sub").textContent = t.sub;
  document.querySelector(".import-label").firstChild.textContent = t.import + "\n      ";
  $("install").textContent = t.install;
  document.querySelector("#import-box .kicker").textContent = t.installNote;
  $("back").textContent = t.back;
  $("bookmark").textContent = t.bookmark;
  $("goto").textContent = t.goto;
  $("sheet-toggle").textContent = t.sheet;
  $("dice").textContent = t.dice;
  $("export-save").textContent = t.exportSave;
  document.querySelector(".toolbar-label").firstChild.textContent = t.importSave;
  $("play").textContent = t.play;
  $("stop").textContent = t.stop;
  document.querySelector(".audio-row label").firstChild.textContent = t.rate + " ";
}
$("lang-it").onclick = () => setLang("it");
$("lang-en").onclick = () => setLang("en");
setLang(localStorage.getItem("lgr:lang") || (navigator.language.startsWith("it") ? "it" : "en"));

$("restart").onclick = () => {
  if (!confirm("Ricominciare da capo? Percorso e segnalibri vengono cancellati.")) return;
  state.history = []; state.bookmarks = [];
  show(validateGraph(state.paragraphs).start, false);
};
$("clear-path").onclick = () => {
  if (!confirm("Cancellare il percorso fatto finora? Resti al paragrafo corrente.")) return;
  state.history = [];
  show(state.current, false);
};

/* ---------- Libreria ---------- */
async function openStoredBook(entry) {
  const file = await idbGet("epub:" + entry.key);
  if (!file) return;
  const dt = new DataTransfer();
  dt.items.add(new File([file], entry.title + ".epub", { type: "application/epub+zip" }));
  $("file").files = dt.files;
  $("file").dispatchEvent(new Event("change"));
}
async function renderLibrary() {
  const lib = JSON.parse(localStorage.getItem("lgr:library") || "[]");
  const last = JSON.parse(localStorage.getItem("lgr:last-book") || "null");
  if (!lib.length && last) lib.push(last);
  const rows = [];
  for (const entry of lib) {
    const file = await idbGet("epub:" + entry.key).catch(() => null);
    if (!file) continue;
    const saved = JSON.parse(localStorage.getItem("lgr:" + entry.key) || "{}");
    rows.push({ entry, saved });
  }
  $("library-box").hidden = !rows.length;
  $("library").innerHTML = "";
  for (const { entry, saved } of rows) {
    const div = document.createElement("div");
    div.className = "library-book";
    const info = saved.current
      ? "Paragrafo " + saved.current + " · percorso di " + ((saved.history || []).length + 1) + " paragrafi"
      : "Lettura da iniziare";
    div.innerHTML = "<strong></strong><br><small></small> ";
    div.querySelector("strong").textContent = entry.title;
    div.querySelector("small").textContent = info;
    const open = document.createElement("button");
    open.textContent = saved.current ? "Continua" : "Inizia";
    open.onclick = () => openStoredBook(entry);
    const del = document.createElement("button");
    del.textContent = "Elimina";
    del.onclick = async () => {
      if (!confirm("Eliminare «" + entry.title + "» e il suo salvataggio?")) return;
      await idbDel("epub:" + entry.key);
      localStorage.removeItem("lgr:" + entry.key);
      const lib2 = JSON.parse(localStorage.getItem("lgr:library") || "[]").filter((b) => b.key !== entry.key);
      localStorage.setItem("lgr:library", JSON.stringify(lib2));
      renderLibrary();
    };
    div.append(open, del);
    $("library").appendChild(div);
  }
}
renderLibrary();

/* ---------- Import da catalogo OPDS ---------- */
$("opds-url").value = localStorage.getItem("lgr:opds-url") || "";
$("opds-load").onclick = async () => {
  const url = $("opds-url").value.trim();
  if (!url) return;
  localStorage.setItem("lgr:opds-url", url);
  const headers = {};
  if ($("opds-user").value) headers.Authorization = "Basic " + btoa($("opds-user").value + ":" + $("opds-pass").value);
  $("opds-list").textContent = "Carico il catalogo…";
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const xml = new DOMParser().parseFromString(await res.text(), "application/xml");
    const entries = [...xml.querySelectorAll("entry")];
    $("opds-list").innerHTML = "";
    let found = 0;
    for (const e of entries) {
      const title = e.querySelector("title")?.textContent || "Senza titolo";
      const link = [...e.querySelectorAll("link")].find((l) =>
        (l.getAttribute("type") || "").includes("epub") || (l.getAttribute("href") || "").endsWith(".epub"));
      const nav = [...e.querySelectorAll("link")].find((l) =>
        (l.getAttribute("type") || "").includes("atom+xml"));
      const div = document.createElement("div");
      div.className = "library-book";
      div.innerHTML = "<strong></strong> ";
      div.querySelector("strong").textContent = title;
      if (link) {
        found++;
        const b = document.createElement("button");
        b.textContent = "Importa";
        b.onclick = async () => {
          b.disabled = true; b.textContent = "Scarico…";
          try {
            const r = await fetch(new URL(link.getAttribute("href"), url), { headers });
            if (!r.ok) throw new Error("HTTP " + r.status);
            const blob = await r.blob();
            const dt = new DataTransfer();
            dt.items.add(new File([blob], title + ".epub", { type: "application/epub+zip" }));
            $("file").files = dt.files;
            $("file").dispatchEvent(new Event("change"));
          } catch (err) { b.textContent = "Errore: " + err.message; b.disabled = false; }
        };
        div.appendChild(b);
      } else if (nav) {
        const b = document.createElement("button");
        b.textContent = "Apri sezione";
        b.onclick = () => { $("opds-url").value = new URL(nav.getAttribute("href"), url).href; $("opds-load").click(); };
        div.appendChild(b);
      }
      $("opds-list").appendChild(div);
    }
    if (!entries.length) $("opds-list").textContent = "Catalogo vuoto o formato non riconosciuto.";
  } catch (err) {
    $("opds-list").textContent = "Catalogo non raggiungibile da qui (" + err.message + "). Se è il BookOrbit di casa su rete privata, serve la versione domestica dell'app sulla stessa rete.";
  }
};

$("fontsize").value = localStorage.getItem("lgr:fontsize") || 19;
$("para-text").style.fontSize = $("fontsize").value + "px";
$("fontsize").oninput = () => {
  $("para-text").style.fontSize = $("fontsize").value + "px";
  localStorage.setItem("lgr:fontsize", $("fontsize").value);
};
