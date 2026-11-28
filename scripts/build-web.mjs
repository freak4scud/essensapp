// Baut die Web-App (PWA) nach dist/ und ergänzt Manifest, Icons und Service Worker.
// Aufruf: npm run build:web
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

execSync('npx expo export --platform web', { stdio: 'inherit', env: { ...process.env } });

const file = 'dist/index.html';
let html = readFileSync(file, 'utf8');
const head = `
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#E2603B" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Essensplan" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="description" content="Gemeinsam als Familie Essen planen, Rezepte bewerten, Wünsche sammeln und einkaufen." />`;
const sw = `
    <script>if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));</script>`;
html = html.replace('<html lang="en">', '<html lang="de">').replace('</head>', head + '\n  </head>').replace('</body>', sw + '\n  </body>');
html = html.replace(/<title>.*?<\/title>/, '<title>Essensplan</title>');
html = html.replace('content="width=device-width, initial-scale=1, shrink-to-fit=no"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"');
writeFileSync(file, html);
console.log('PWA fertig in dist/');
