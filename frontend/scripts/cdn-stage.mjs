// Copies what Cloudflare Pages serves for DevPath into a folder of its own: the hashed bundles (main-*, chunk-*,
// styles-*, polyfills-*), the fonts under media/ and the C#, Python and SQL engines under runners/ (the app downloads
// their large files from here: core/runners/runner-assets.ts). Nothing else: index.html, Monaco, the other runners and the pictures
// stay on the site (backend Services/CdnAssets.cs). Pages compresses by itself, so the .br and .gz copies stay behind. Adds _headers (CORS, because module scripts and fonts are
// fetched cross-origin; a year's cache, because every name carries a content hash) and a 404 page, so a missing file
// is a 404 and not the Pages default of answering with the nearest page.
// Usage: node scripts/cdn-stage.mjs <dist/frontend/browser> <out-folder>
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
const plain = (src) => !/\.(br|gz)$/.test(src);
cpSync(join(from, 'media'), join(to, 'media'), { recursive: true, filter: plain });
// The engines whose files the app serves (core/runners/runner-assets.ts, ON_CDN).
const engines = ['csharp', 'python', 'sql'].filter((engine) => {
  const source = join(from, 'runners', engine);
  if (!existsSync(source)) {
    console.warn(`No runners/${engine} in the build (npm run build:runners): that engine stays on the site only.`);
    return false;
  }
  cpSync(source, join(to, 'runners', engine), { recursive: true, filter: plain });
  return true;
});
writeFileSync(join(to, '_headers'), [
  '/*',
  '  Access-Control-Allow-Origin: *',
  // The app checks a cached engine file with HEAD and compares this (core/runners/runner-assets.ts).
  '  Access-Control-Expose-Headers: ETag',
  '  Cache-Control: public, max-age=31536000, immutable',
  '  X-Content-Type-Options: nosniff',
  '',
].join('\n'));
writeFileSync(join(to, '404.html'), '<!doctype html><title>Not found</title>Not found\n');
console.log(`CDN folder ready: ${count} bundles, media/ and the engines ${engines.join(', ') || '(none)'} in ${to}`);
