# Script Pro

Pagina unica, senza dipendenze e senza server (funziona offline) che prepara presentazioni
ProPresenter 7:

- **Versetti:** trasforma il messaggio del pastore in slide, con l'aspetto del template "Messaggio Modena".
- **Canzoni:** da un testo italiano e uno inglese fa le slide come nel modello "Breakthrough's Coming - ITA + ENG"
  (italiano in maiuscolo sulla slide, inglese nelle note, un gruppo per ogni sezione).
  I testi si incollano oppure si caricano da file `.txt`, `.pdf` o Word `.docx` (anche trascinandoli).
  Comanda sempre l'inglese: le sezioni e l'ordine sono quelli inglesi; una sezione italiana con un nome diverso
  viene abbinata (con un avviso), una sezione senza italiano ha l'inglese sulle slide (con un avviso),
  una sezione italiana che nell'inglese non c'è viene segnalata.
  Quando un testo arriva incollato o da file e una sezione ha meno righe dell'altra, le righe lunghe vengono
  divise da sole nei punti naturali (parentesi, barre, maiuscole a metà riga, virgole): ogni divisione è
  scritta sulla sezione con «Annulla». Le lettere che un PDF non fa leggere vengono completate da sole con la
  proposta (scritto sulla sezione, con «Annulla»); se non c'è una proposta si confermano dentro la sezione.
  Tutto quello che l'app cambia da sola è nel riquadro «Sistemato in automatico» di ogni sezione.
  La prima slide è sempre e solo il video di sfondo, la seconda ha già le parole: le slide vuote prima delle
  parole (per esempio un'Intro vuota) non vengono messe. Scegliendo il file video se ne vede un fotogramma.
  Ogni slide di una canzone ha un solo rigo: una riga che andrebbe a capo diventa più slide, divisa in un
  punto naturale (mai dopo «la», «di», «il»…). Nelle impostazioni si può togliere la punteggiatura a fine riga.
  I testi copiati da internet vanno bene così: «Rit.», «RIT:», «[Ritornello]», «Pre-Rit», «Str. 2» vengono letti
  come sezioni, «(x2)» / «(2 volte)» / «(bis)» ripetono la riga o la sezione, e le righe che non si cantano
  («Testo e musica di…», «Autori:», «Tonalità:», siti, copyright) vengono tolte; tutto è scritto in «Sistemato in
  automatico» e nelle note.
  Con «Guarda a schermo intero» (o toccando una slide dell'anteprima) si sfoglia la canzone nell'ordine vero:
  lo sfondo, poi le slide con l'inglese sotto l'italiano, comprese le slide vuote.
  Se un testo è nel riquadro della lingua sbagliata (o i due sono invertiti) appare «Scambia i testi».
- Accenti scritti con l'apostrofo («E'», «perche'», «puo'») corretti da soli nelle canzoni e nei versetti,
  senza toccare «po'», «l'amore» o le citazioni tra apici; ogni correzione è scritta sulla scheda.
  Ogni sezione è un gruppo di ProPresenter (nome e colore); con «+ Slide vuota» si aggiunge una slide vuota
  (un gruppo grigio «Slide vuota») tra un gruppo e l'altro.
  Le sezioni si spostano trascinandole dalla maniglia a sinistra del nome (o con le frecce).
- Se nel messaggio manca il numero di un versetto, il passo mostra il testo: si tocca la parola dove comincia
  quel versetto e il numero viene scritto nel messaggio.
- Sfondi, immagini tra i passi, caratteri e video di sfondo delle canzoni salvati: ogni file caricato resta nella raccolta del suo riquadro;
  «Scegli»/«Cambia» apre una fila che scorre di lato, con il «+» per primo e poi i salvati dal più usato di recente.
  Dei video si salvano solo nome, durata, dimensioni e un fotogramma: il file resta in ProPresenter.
- Il messaggio dei versetti si può caricare anche da una chat esportata da WhatsApp (`.zip` o `.txt`, formati computer, iPhone e Android).
- Tutto il testo delle slide (versetti, riferimenti, canzoni in italiano e in inglese) è in maiuscolo.
- Si può caricare un carattere (`.ttf`, `.otf`, `.woff`): l'anteprima lo usa, e il suo nome viene scritto nella presentazione. Per vederlo in ProPresenter il carattere va installato anche su quel computer.
- Il lavoro in corso si salva da solo nel browser e si riprende alla prossima apertura.

**Come è fatta la pagina:** sul computer il testo sta a sinistra (1 Messaggio, 3 Scarica) e le slide a destra (2 Slide);
sul telefono tutto è in colonna con il pulsante Scarica sempre in basso. L'icona ⚙︎ in alto a destra apre il pannello
delle impostazioni: immagini, carattere, divisione dei versetti, video e colori delle canzoni, tema chiaro o scuro.

**Versione di emergenza:** la 2.4.1, con l'interfaccia di prima, resta sempre online in
https://micheleee16.github.io/Script-ProPresenter/emergenza/ (copia nella cartella `emergenza/`, da non modificare).

**Per usarla:** apri la pagina pubblicata su GitHub Pages (https://micheleee16.github.io/Script-ProPresenter/), oppure genera il file con `node build.mjs` e aprilo (`dist/Script-Pro.html`). Una volta aperta funziona anche offline.

## Struttura

```
src/index.html        struttura della pagina (con due segnaposto: stile e script)
src/ui/stile.css      aspetto in stile Apple: due colonne sul computer, una sul telefono, pannello impostazioni laterale,
                      superfici raggruppate, vetro traslucido, controlli segmentati, chiaro e scuro, animazioni a molla
src/ui/*.js           interfaccia: base (strumenti), anteprima, controllo (riepilogo, schede e barra Scarica),
                      scarica, immagini (si ricordano per la volta dopo), ingrandimento, avvio
src/engine/*.js       engine (carattere.js: lettura e applicazione di un carattere caricato; layout.js: misure del modello e righe di testo; canzoni.js e canzone.js per le canzoni, pdf.js e office.js per i file): formato Protocol Buffers, RTF, libri, lettura del messaggio,
                      raggruppamento in slide (anche con correzioni a mano), costruzione della presentazione,
                      rilettura finale del file generato, zip
template/             Messaggio_Modena.pro (versetti) e Canzone_ITA-ENG.pro (canzoni): i modelli originali,
                      incorporati nella pagina in base64
build.mjs             assembla dist/Script-Pro.html
test/                 test automatici (node --test)
dist/Script-Pro.html  il file finale, generato (non è nel repo): lo crea `node build.mjs`, lo pubblica la CI su GitHub Pages
.github/workflows/    test.yml: build e test a ogni push; pages.yml: pubblicazione su GitHub Pages dopo ogni merge su main
```

## Comandi (serve Node 18 o più recente, nessun pacchetto da installare)

```bash
node build.mjs     # rigenera dist/Script-Pro.html dai sorgenti
node --test test/*.test.mjs   # esegue i test dell'engine
node test/ui-fumo.mjs         # prova l'interfaccia nel browser (serve Playwright)
node test/ui-novita.mjs       # prova bozza, anteprima, annulla, video, colori, file Word e zip
node test/ui-layout.mjs       # prova l'avviso quando il testo non entra nel riquadro della slide
node test/ui-accessibilita.mjs # tastiera, nomi dei pulsanti, punti di riferimento
node test/ui-carattere.mjs    # maiuscolo e carattere caricato: anteprima, scaricamento, ricordo per la volta dopo
node test/ui-axe.mjs          # controllo automatico di accessibilità (serve: npm install --no-save axe-core@4)
```

Dopo ogni modifica ai sorgenti: `node build.mjs`, poi i test. I test dell'interfaccia aprono `dist/Script-Pro.html`, quindi vanno lanciati dopo la build. La CI esegue gli stessi passi a ogni push.
