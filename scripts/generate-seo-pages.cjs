const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync('index.html', 'utf8');
const catalogStart = html.indexOf('const PRELOADED_GAMES = [');
if (catalogStart < 0) throw new Error('PRELOADED_GAMES catalog not found');
const arrayStart = html.indexOf('[', catalogStart);
const arrayEnd = html.indexOf('\n    ];', arrayStart);
if (arrayEnd < 0) throw new Error('Catalog array end not found');
const catalogSource = html.slice(arrayStart + 1, arrayEnd);
const objects = catalogSource.match(/\{[\s\S]*?\}/g) || [];
const games = objects.map((source) => {
  const get = (key) => {
    const match = source.match(new RegExp("(?:^|\\n)\\s*" + key + ":\\s*(['\"])([\\s\\S]*?)\\1\\s*,?"));
    return match ? match[2] : '';
  };
  return { id: get('id'), title: get('title'), category: get('category'), description: get('description') };
}).filter((game) => game.id && game.title && game.description);

if (!games.length) throw new Error('No SEO-ready games found in catalog');
const escapeHtml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
fs.mkdirSync('giochi', { recursive: true });
const urls = [
  'https://palygiochi.it/',
  'https://palygiochi.it/chi-siamo.html',
  'https://palygiochi.it/contatti.html',
  'https://palygiochi.it/privacy.html',
  'https://palygiochi.it/cookie.html',
  'https://palygiochi.it/termini.html'
];
for (const game of games) {
  const title = game.title + ' – Gioca Online Gratis | PlayGiochi';
  const description = (game.title + ': ' + game.description + ' Gioca online gratis su PlayGiochi.').slice(0, 300);
  const pageUrl = 'https://palygiochi.it/giochi/' + game.id + '.html';
  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: pageUrl,
    inLanguage: 'it-IT',
    isPartOf: { '@type': 'WebSite', name: 'PlayGiochi', url: 'https://palygiochi.it/' },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://palygiochi.it/' },
        { '@type': 'ListItem', position: 2, name: game.category || 'Giochi online', item: 'https://palygiochi.it/' },
        { '@type': 'ListItem', position: 3, name: game.title, item: pageUrl }
      ]
    }
  }).replace(/</g, '\\u003c');
  const page = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://palygiochi.it/giochi/${escapeHtml(game.id)}.html">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="PlayGiochi">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="https://palygiochi.it/giochi/${escapeHtml(game.id)}.html">
  <script type="application/ld+json">${structuredData}</script>
  <style>body{margin:0;min-height:100vh;background:#070b14;color:#f8fafc;font:16px system-ui,sans-serif;display:grid;place-items:center;padding:24px;box-sizing:border-box}.card{max-width:760px;background:#111b30;border:1px solid #334155;border-radius:22px;padding:clamp(24px,5vw,48px);box-shadow:0 20px 60px #020617}h1{font-size:clamp(2rem,6vw,3.4rem);margin:0 0 12px;color:#67e8f9}p{line-height:1.7;color:#cbd5e1}.tag{color:#a5b4fc;font-weight:700;text-transform:uppercase;font-size:.8rem}a{display:inline-block;margin:12px 10px 0 0;padding:13px 20px;border-radius:12px;background:#0891b2;color:white;text-decoration:none;font-weight:700}a.secondary{background:#263449}.site-links{display:flex;flex-wrap:wrap;gap:14px;margin-top:28px;padding-top:18px;border-top:1px solid #334155}.site-links a{background:transparent;color:#a5b4fc;padding:4px 0;margin:0;font-weight:600}</style>
</head>
<body><main class="card">
  <div class="tag">${escapeHtml(game.category || 'Gioco online gratis')}</div>
  <h1>${escapeHtml(game.title)}</h1>
  <p>${escapeHtml(game.description)}</p>
  <h2>Come giocare a ${escapeHtml(game.title)}</h2>
  <p>Apri il gioco dal pulsante qui sotto e segui le indicazioni mostrate nel player. Le regole e i comandi possono variare in base al gioco: prenditi un momento per leggere la schermata iniziale e scegliere la modalità disponibile.</p>
  <h2>Che tipo di gioco è?</h2>
  <p>${escapeHtml(game.title)} è proposto nella categoria ${escapeHtml(game.category || 'giochi online')}. Se ami ${escapeHtml(game.category ? game.category.toLowerCase() : 'i giochi da browser')} e vuoi provare qualcosa senza installare un’app dedicata, questa scheda ti permette di raggiungere rapidamente il titolo e scoprire la sua esperienza di gioco.</p>
  <h2>Gioca dal browser</h2>
  <p>PlayGiochi raccoglie giochi accessibili dal browser su dispositivi compatibili. Per i titoli incorporati da piattaforme esterne, caricamento, disponibilità, account e funzionalità dipendono anche dal provider del gioco e dalla connessione internet. Alcuni contenuti potrebbero non funzionare su tutti i browser o dispositivi.</p>
  <h2>Domande frequenti</h2>
  <h3>${escapeHtml(game.title)} è gratis?</h3>
  <p>La scheda è disponibile gratuitamente su PlayGiochi. Eventuali condizioni, acquisti o account richiesti all’interno di un player esterno dipendono dal relativo fornitore.</p>
  <h3>Devo scaricare qualcosa?</h3>
  <p>Puoi aprire il gioco direttamente dal sito. Se il provider esterno richiede componenti, accessi o impostazioni aggiuntive, saranno indicati nel suo player.</p>
  <h3>Posso giocare da smartphone?</h3>
  <p>Il portale è pensato anche per dispositivi mobili, ma la compatibilità e i controlli del singolo gioco dipendono dal titolo e dal browser utilizzato.</p>
  <a href="https://palygiochi.it/?game=${encodeURIComponent(game.id)}">Gioca ora</a>
  <a class="secondary" href="https://palygiochi.it/">Scopri tutti i giochi</a>
  <nav class="site-links" aria-label="Informazioni sul sito">
    <a href="https://palygiochi.it/chi-siamo.html">Chi siamo</a>
    <a href="https://palygiochi.it/contatti.html">Contatti</a>
    <a href="https://palygiochi.it/privacy.html">Privacy</a>
    <a href="https://palygiochi.it/cookie.html">Cookie</a>
    <a href="https://palygiochi.it/termini.html">Termini d’uso</a>
  </nav>
</main></body></html>`;
  fs.writeFileSync(path.join('giochi', game.id + '.html'), page);
  urls.push('https://palygiochi.it/giochi/' + game.id + '.html');
}
const date = new Date().toISOString().slice(0, 10);
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((url) => '  <url><loc>' + url + '</loc><lastmod>' + date + '</lastmod><changefreq>' + (url.endsWith('/') ? 'weekly' : (url.includes('/giochi/') ? 'weekly' : 'yearly')) + '</changefreq><priority>' + (url.endsWith('/') ? '1.0' : (url.includes('/giochi/') ? '0.8' : '0.4')) + '</priority></url>').join('\n') +
  '\n</urlset>\n';
fs.writeFileSync('sitemap.xml', sitemap);
console.log('Generated ' + games.length + ' SEO game pages and sitemap with ' + urls.length + ' URLs.');
