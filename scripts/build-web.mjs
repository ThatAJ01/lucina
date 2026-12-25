// Builds the website into dist/, ready for any static host: npm run build:web
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true, maxRetries: 5 });
const built = spawnSync(
  process.execPath,
  [join(root, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', 'dist'],
  { cwd: root, stdio: 'inherit' },
);
if (built.status !== 0) process.exit(built.status ?? 1);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const url = (path) => path.slice(dist.length).replaceAll('\\', '/');

const texts = () => walk(dist).filter((file) => /\.(js|css|html)$/.test(file));
const replaceEverywhere = (from, to) => {
  for (const path of texts()) {
    const text = readFileSync(path, 'utf8');
    if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
  }
};

// "[type]-4cf1.js" is written in two ways in addresses, so the copy kept for
// use without a connection would not be found. Plain names avoid that.
for (const path of walk(join(dist, '_expo')).filter((file) => /[[\]]/.test(basename(file)))) {
  const plain = basename(path).replace(/[[\]]/g, '');
  replaceEverywhere(basename(path), plain);
  copyFileSync(path, join(dirname(path), plain));
  rmSync(path);
}

// Hosts leave out folders called node_modules, and with them the fonts.
const vendor = join(dist, 'assets/node_modules');
if (existsSync(vendor)) {
  // Copied instead of renamed: Windows refuses that while a dev server watches the folder.
  // Names lose their "@" too: Cloudflare redirects such addresses, which costs a request each.
  for (const name of readdirSync(vendor)) {
    cpSync(join(vendor, name), join(dist, 'assets/vendor', name.replace('@', '')), { recursive: true });
  }
  rmSync(vendor, { recursive: true, force: true, maxRetries: 5 });
  replaceEverywhere('/assets/node_modules/@', '/assets/vendor/');
  replaceEverywhere('/assets/node_modules/', '/assets/vendor/');
}
// Larger copies of icons are for phone apps. The website only refers to the plain ones.
for (const path of walk(join(dist, 'assets')).filter((file) => /@\dx\.png$/.test(file))) rmSync(path);

// The files a phone keeps for use without a connection.
const files = walk(dist).filter((path) => !/\.(map|txt)$|metadata\.json$|index\.html$/.test(path));
const hash = createHash('sha256');
for (const path of [...files, join(dist, 'index.html')].sort()) hash.update(url(path)).update(readFileSync(path));
const worker = readFileSync(join(root, 'scripts/service-worker.js'), 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 12))
  .replace('__FILES__', JSON.stringify(['/', ...files.map((path) => encodeURI(url(path)))], null, 2));
writeFileSync(join(dist, 'sw.js'), worker);

// The page may talk to our own server and to nobody else, even if a script were tampered with.
const setting = () => {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL) return process.env.EXPO_PUBLIC_SUPABASE_URL;
  for (const name of ['.env.local', '.env']) {
    const file = join(root, name);
    const line = existsSync(file) && readFileSync(file, 'utf8').match(/^EXPO_PUBLIC_SUPABASE_URL=(.+)$/m);
    if (line) return line[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
};
const server = setting() && new URL(setting()).origin;
const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${server && ` ${server}`}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${server && ` ${server} ${server.replace(/^http/, 'ws')}`}`,
  "object-src 'self' blob:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');
writeFileSync(
  join(dist, '_headers'),
  `/*
  Content-Security-Policy: ${policy}
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: geolocation=(), microphone=(), payment=()
  Strict-Transport-Security: max-age=31536000

/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: no-cache
`,
);
console.log(`\nWebsite ready in dist/ (${files.length + 1} files, ${server ? `server ${server}` : 'no server: sharing is off'})`);
