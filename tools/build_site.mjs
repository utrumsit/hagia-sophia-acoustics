// Assemble the deployable site in ./dist. There is no compile step: this only copies the files
// the browser needs, so development tools, backups and screenshots never reach the web.
//   node tools/build_site.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const entry of ['index.html', '404.html', 'styles.css', 'src', 'assets', 'vendor']) {
  const from = join(root, entry);
  if (!existsSync(from)) throw new Error(`missing ${entry}`);
  cpSync(from, join(dist, entry), { recursive: true, filter: (path) => !path.endsWith('.DS_Store') });
}

// Cloudflare static-asset response headers. Source files are not fingerprinted, so they keep
// the default revalidate-every-time policy; only versioned or rarely-changing files are cached.
writeFileSync(join(dist, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/assets/fonts/*
  Cache-Control: public, max-age=2592000
`);

console.log(`Site assembled in ${dist}`);
