// Baut die Webseite nach site/ (GitHub Pages oder Netlify):
//   site/            Startseite (aus website/) mit Download und Installation
//   site/app/        die Web-App (PWA) mit allen Funktionen
//   site/downloads/  Android-App (APK), falls vorhanden
// Aufruf: npm run build:web
// Umgebungsvariablen:
//   SITE_BASE  Unterpfad der Seite, z. B. /essensapp bei GitHub Pages (leer = Domain-Wurzel)
//   APK_URL    Download-Adresse der Android-App (Standard: downloads/essensplan.apk auf der Seite)
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const B = (process.env.SITE_BASE || '').replace(/\/$/, '');
// ohne ${B}: der Unterpfad wird unten beim Umschreiben der Links ergänzt
const APK = process.env.APK_URL || `/downloads/essensplan.apk`;
const VERSION = (process.env.APK_VERSION || JSON.parse(readFileSync('app.json', 'utf8')).expo.version).replace(/^v/, '');
execSync('npx expo export --platform web', { stdio: 'inherit', env: { ...process.env } });

const file = 'dist/index.html';
let html = readFileSync(file, 'utf8');
// Kennung dieses Baus: ändert sich nur, wenn sich eine der Skriptdateien (Hash im Namen) ändert
const scripts = html.match(/_expo\/static\/js\/web\/[^"]+\.js/g);
if (!scripts) throw new Error('Skriptdateien der Web-App in index.html nicht gefunden (nötig für version.json)');
const BUILD = createHash('sha256').update(scripts.join('\n')).digest('hex').slice(0, 16);
const head = `
    <meta name="app-build" content="${BUILD}" />
    <link rel="manifest" href="${B}/app/manifest.webmanifest" />
    <meta name="theme-color" content="#557A9F" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Essensplan" />
    <link rel="apple-touch-icon" href="${B}/app/apple-touch-icon.png" />
    <meta name="description" content="Gemeinsam als Familie Essen planen, Rezepte bewerten, Wünsche sammeln und einkaufen." />`;
const sw = `
    <script>if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('${B}/app/sw.js', { scope: '${B}/app/' }));</script>`;
html = html.replace('<html lang="en">', '<html lang="de">').replace('</head>', head + '\n  </head>').replace('</body>', sw + '\n  </body>');
html = html.replace(/<title>.*?<\/title>/, '<title>Essensplan</title>');
html = html.replace('content="width=device-width, initial-scale=1, shrink-to-fit=no"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"');
writeFileSync(file, html);

rmSync('site', { recursive: true, force: true });
mkdirSync('site/app', { recursive: true });
cpSync('dist', 'site/app', { recursive: true });
cpSync('website', 'site', { recursive: true });
for (const f of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) cpSync(`public/${f}`, `site/${f}`);
if (existsSync('downloads')) cpSync('downloads', 'site/downloads', { recursive: true });
// Pfade an den Unterpfad anpassen
const rewrite = (f, fn) => writeFileSync(f, fn(readFileSync(f, 'utf8')));
if (B) {
  rewrite('site/app/manifest.webmanifest', (t) => t.replaceAll('"/app/', `"${B}/app/`));
  rewrite('site/app/sw.js', (t) => t.replaceAll("'/app/", `'${B}/app/`));
}
rewrite('site/index.html', (t) =>
  t
    .replaceAll('href="/downloads/essensplan.apk"', `href="${APK}"`)
    .replaceAll('__APK_VERSION__', VERSION)
    .replace(/(href|src|content)="\/(?!\/)/g, `$1="${B}/`),
);
// Für den Knopf „App aktualisieren“ (src/lib/update.ts): welche Version liegt auf der Seite?
// android nur, wenn die APK des Releases wirklich mitgeliefert wird
const android = process.env.APK_VERSION && existsSync('site/downloads/essensplan.apk') ? VERSION : null;
writeFileSync('site/version.json', JSON.stringify({ android, web: BUILD }) + '\n');
// GitHub Pages: Unterseiten der App (z. B. /app/rezepte) über 404.html auffangen, _expo-Ordner nicht ignorieren
cpSync('site/app/index.html', 'site/404.html');
writeFileSync('site/.nojekyll', '');
console.log(`Webseite fertig in site/ (App unter ${B}/app)`);
