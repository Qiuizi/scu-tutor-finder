import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(path.join(root, file), 'utf8').replace(/\r\n?/g, '\n');
const hash = (text, format = 'base64') => createHash('sha256').update(text, 'utf8').digest(format);
const model = read('shortlist/model.mjs').replace(/^export /gm, '');
const sample = JSON.stringify(JSON.parse(read('shortlist/example.json'))).replaceAll('<', '\\u003c');
const js = ["'use strict';", model, 'const EXAMPLE = ' + sample + ';', read('shortlist/app.js')].join('\n');
const css = read('shortlist/style.css');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Unexpected closing tag');
const html = read('shortlist/shell.html')
  .replace('SCRIPT_HASH', hash(js)).replace('STYLE_HASH', hash(css))
  .replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
const target = 'web/public/shortlist.html';
if (process.argv.includes('--check')) {
  if (read(target) !== html) throw Error('Run npm run build:shortlist and commit the rebuilt file.');
} else writeFileSync(path.join(root, target), html);
if (process.argv.includes('--release')) {
  const { version } = JSON.parse(read('package.json'));
  const filename = 'Tutor-' + version + '-Offline.html';
  const out = path.join(root, 'release');
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, filename), html);
  writeFileSync(path.join(out, 'SHA256SUMS.txt'), hash(html, 'hex') + '  ' + filename + '\n');
}
console.log('Tutor offline:', Buffer.byteLength(html), 'bytes, SHA-256', hash(html, 'hex'));
