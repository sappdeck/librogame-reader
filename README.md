# Librogame Reader

![Librogame Reader](cover.jpg)

Importa un librogame in formato ePub che possiedi e leggilo o ascoltalo
paragrafo per paragrafo, scegliendo a schermo come proseguire.

L'app non include nessun libro, nessun testo e nessun riferimento a serie
esistenti: è uno strumento neutro, come un lettore eBook. Il contenuto lo
porta l'utente, dal proprio file, e resta sul suo dispositivo.

## Come funziona

1. Apri `index.html` in un browser (o servi la cartella con un qualsiasi
   server statico).
2. Importa il tuo ePub.
3. L'app estrae le sezioni numerate (i paragrafi) e i collegamenti interni
   in uscita da ciascuna (le scelte), valida il grafo — paragrafi,
   scelte totali, collegamenti rotti, finali senza uscita, paragrafi non
   raggiungibili dai link — e apre il lettore.
4. Tocca una scelta per proseguire, oppure ascolta il paragrafo con la
   sintesi vocale del browser.

## Funzioni

- Lettore interattivo con tasti di scelta etichettati fissi in fondo, palette medievale da libro antico con cornici in stile amanuense, interfaccia in italiano e inglese.
- Pagine speciali del libro (tabelle, regole) apribili dentro il lettore, con ritorno al paragrafo.
- Sintesi vocale del paragrafo corrente, con velocità regolabile.
- Percorso, pulsante indietro, segnalibri, salto manuale a un paragrafo
  (per i rimandi che nel libro avvengono tramite regole speciali o numeri
  casuali e non sono collegamenti).
- Scheda personaggio generica: contatori rinominabili, inventario e note.
  Nessuna regola di un gioco specifico.
- Dado generico.
- Salvataggio automatico locale per libro (posizione, percorso, scheda).
- Installabile come app (PWA): una volta installata funziona senza
  connessione e il salvataggio resta sul dispositivo, così puoi chiudere
  e continuare dopo, come con un segnalibro in un libro.
- Esportazione e importazione del salvataggio in JSON, per spostarlo su
  un altro dispositivo o conservarne una copia.

## Requisiti del file

Un ePub in cui i paragrafi sono sezioni numerate e le scelte sono
collegamenti interni tra sezioni, come avviene nella maggior parte dei
librogame digitali.

## Sviluppo

HTML, CSS e JavaScript senza build. Unica dipendenza: JSZip da CDN per
aprire l'archivio ePub.

## Licenza

MIT. Vedi `LICENSE`.

---

# Librogame Reader (English)

Import a gamebook in ePub format that you own and read or listen to it
paragraph by paragraph, choosing on screen how to continue.

The app includes no book, no text and no reference to existing series: it
is a neutral tool, like an eBook reader. The content comes from the user's
own file and stays on their device.

## How it works

1. Open the app: https://sappdeck.github.io/librogame-reader/
2. Import your ePub.
3. The app extracts the numbered sections (paragraphs) and the internal
   links leaving each one (the choices), validates the graph — paragraphs,
   total choices, broken links, endings with no exit, paragraphs not
   reachable through links — and opens the reader.
4. Tap a choice to continue, or listen to the paragraph with your
   browser's text-to-speech.

## Features

- Interactive reader with labelled choice buttons fixed at the bottom, medieval ancient-book palette with amanuensis-style frames, Italian and English interface.
- Special book pages (tables, rules) open inside the reader, with a way back to the paragraph.
- Text-to-speech for the current paragraph, adjustable speed.
- Path history, back button, bookmarks, manual jump to a paragraph (for
  references that happen through special rules or random numbers rather
  than links).
- Generic character sheet: renameable counters, inventory and notes. No
  rules from any specific game.
- Generic dice roller.
- Automatic local save per book (position, path, sheet).
- Installable as an app (PWA): once installed it works offline and the
  save stays on the device, so you can close it and continue later, like
  a bookmark in a book.
- Save export and import as JSON, to move your game to another device or
  keep a backup copy.

## File requirements

An ePub where paragraphs are numbered sections and choices are internal
links between sections, as in most digital gamebooks.

## License

MIT. See `LICENSE`.
