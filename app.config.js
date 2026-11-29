// Ergänzt app.json: Pfad der Web-App. Standard /app (Netlify), bei GitHub Pages z. B. SITE_BASE=/essensapp -> /essensapp/app
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: `${process.env.SITE_BASE || ''}/app` },
});
