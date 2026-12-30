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

- Lettore interattivo con tasti di scelta etichettati.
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
