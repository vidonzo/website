#!/usr/bin/env node
// Submits the site's URLs to IndexNow (Bing, Yandex, Seznam, Naver, ... share
// one endpoint), so a deploy is picked up without waiting for a recrawl.
//
// The key is public by design: it lives at https://vidonzo.com/<key>.txt and
// only proves that whoever submits URLs for vidonzo.com controls the site.
//
// Run it AFTER a deploy is live — the engines fetch the key file to verify the
// submission, so it must already be served by production:
//
//   npm run build && <deploy>
//   npm run indexnow                    # every URL in dist/ sitemaps
//   npm run indexnow -- --dry-run       # print what would be sent, send nothing
//   npm run indexnow -- https://vidonzo.com/blog/foo/ https://vidonzo.com/de/   # only these
//
// See docs/INDEXNOW.md.

import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HOST = 'vidonzo.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10_000; // protocol maximum per request

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = resolve(root, 'public');
const dist = resolve(root, 'dist');

async function findKey() {
  const keys = (await readdir(pub)).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (keys.length !== 1) throw new Error(`expected exactly one <32-hex>.txt key file in public/, found ${keys.length}`);
  const key = keys[0].slice(0, -4);
  const body = (await readFile(join(pub, keys[0]), 'utf8')).trim();
  if (body !== key) throw new Error(`public/${keys[0]} must contain exactly its own name (the key)`);
  return key;
}

async function sitemapUrls() {
  if (!existsSync(dist)) throw new Error('dist/ not found — run `npm run build` first');
  const files = (await readdir(dist)).filter((f) => /^sitemap-\d+\.xml$/.test(f));
  if (!files.length) throw new Error('no dist/sitemap-N.xml found — is @astrojs/sitemap still enabled?');
  const urls = new Set();
  for (const f of files) {
    const xml = await readFile(join(dist, f), 'utf8');
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.add(m[1].trim());
  }
  return [...urls];
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const explicit = args.filter((a) => !a.startsWith('--'));

const key = await findKey();
const urls = explicit.length ? explicit : await sitemapUrls();
const foreign = urls.filter((u) => new URL(u).hostname !== HOST);
if (foreign.length) {
  console.error(`indexnow: refusing URLs not on ${HOST}:\n  ${foreign.join('\n  ')}`);
  process.exit(1);
}

console.log(`indexnow: ${urls.length} URL(s), key ${key}${dryRun ? ' (dry run)' : ''}`);
if (dryRun) {
  for (const u of urls) console.log(`  ${u}`);
  process.exit(0);
}

for (let i = 0; i < urls.length; i += BATCH) {
  const urlList = urls.slice(i, i + BATCH);
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList }),
  });
  const text = await res.text();
  // 200 = accepted, 202 = accepted, key validation pending. Anything else is a failure.
  console.log(`indexnow: batch ${i / BATCH + 1}: HTTP ${res.status}${text ? ` ${text.slice(0, 300)}` : ''}`);
  if (res.status !== 200 && res.status !== 202) process.exit(1);
}
