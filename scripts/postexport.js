// Runs after `expo export --platform web`: stamps the service worker with a
// unique build id so every deploy invalidates the old offline cache, and
// writes in the list of app files to download for offline use.
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const sw = path.join(dist, 'sw.js');

function files(dir, out = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) files(p, out);
    else out.push('/' + path.relative(dist, p).split(path.sep).join('/'));
  }
  return out;
}

if (fs.existsSync(sw)) {
  const id = process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_REF || Date.now().toString(36);
  // The app's code (every screen and language), icons and images. Fonts and the
  // glossy countdown icons are left out (only the chosen ones are used) and are
  // cached when first loaded.
  const precache = [
    '/',
    ...files(dist).filter(
      (f) => !/\.(ttf|otf|woff2?|map)$|\/images\/glossy\//i.test(f) && !['/index.html', '/sw.js', '/privacy.html', '/metadata.json', '/og-image.jpg'].includes(f),
    ),
  ];
  const src = fs.readFileSync(sw, 'utf8');
  const marker = /\[[^\]]*\] \/\* __PRECACHE__ \*\//;
  if (!marker.test(src)) throw new Error('[postexport] precache marker missing from sw.js');
  fs.writeFileSync(sw, src.replace('__BUILD_ID__', id.slice(0, 12)).replace(marker, JSON.stringify(precache)));
  console.log('[postexport] service worker stamped', id.slice(0, 12), `with ${precache.length} files to keep offline`);
}
