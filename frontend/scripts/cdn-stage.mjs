// Copies what Cloudflare Pages serves for DevPath into a folder of its own: the hashed bundles (main-*, chunk-*,
// styles-*, polyfills-*) and the fonts under media/. Nothing else: index.html, Monaco, the code runners and the
// pictures stay on the site (backend Services/CdnAssets.cs). Adds _headers (CORS, because module scripts and fonts are
// fetched cross-origin; a year's cache, because every name carries a content hash) and a 404 page, so a missing file
// is a 404 and not the Pages default of answering with the nearest page.
// Usage: node scripts/cdn-stage.mjs <dist/frontend/browser> <out-folder>
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('Usage: node scripts/cdn-stage.mjs <dist/frontend/browser> <out-folder>');

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
let count = 0;
for (const name of readdirSync(from)) {
  if (/^(main|chunk|styles|polyfills)-[\w-]+\.(js|css)$/.test(name)) {
    cpSync(join(from, name), join(to, name));
    count++;
  }
}
cpSync(join(from, 'media'), join(to, 'media'), { recursive: true, filter: (src) => !src.endsWith('.br') });
writeFileSync(join(to, '_headers'), [
  '/*',
  '  Access-Control-Allow-Origin: *',
  '  Cache-Control: public, max-age=31536000, immutable',
  '  X-Content-Type-Options: nosniff',
  '',
].join('\n'));
writeFileSync(join(to, '404.html'), '<!doctype html><title>Not found</title>Not found\n');
console.log(`CDN folder ready: ${count} bundles and media/ in ${to}`);
