import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  LIMITS, dataset, readFiles, validateFiles, filterRows, sharedDirections, checkNext, markdown
} from '../shortlist/model.mjs';

const sample = JSON.parse(readFileSync(new URL('../shortlist/example.json', import.meta.url)));
const rows = dataset(sample);
const legacy = { name:'记录甲', college:'样例', research:['ＮＬＰ','图学习'], email:'private@example.invalid',
  office:'private-office', homepage:'https://example.invalid/private', id: 81, tutorTitle:'正高',
  rank:'正高', source:'homepage', projects:[{ title:'private-project' }] };
const file = (text, name = 'a.json') => ({ name, size: Buffer.byteLength(text), text: async () => text });

test('supports flat, projected and campus records; excludes arbitrary fields', () => {
  const [old, campus] = dataset([[legacy], { collegeName:'示例学院', teachers:[{ ...legacy, name:'记录乙', supervision:{ master:true } }] }]);
  assert.equal(old.qual, '未见明确标注');
  assert.equal(old.directions[0], 'NLP');
  assert.equal(campus.college, '示例学院');
  assert.deepEqual(campus.levels, ['硕导']);
  assert.doesNotMatch(JSON.stringify(old), /private|@|invalid/);
  assert.equal(filterRows([old], {query:'private'}).length, 0);
});
test('same names, uncertain links, false and historical qualifications stay separate', () => {
  const [a,b,c] = dataset([[legacy, { ...legacy, supervisor:{ confirmed:false, master:true } },
    { ...legacy, name:'记录丙', supervisor:{ doctoral:true, master:false, doctoralSource:'pdf-detail' } }]]);
  assert.notEqual(a.id, b.id);
  assert.ok(a.review && b.review && c.review);
  assert.match(checkNext(a), /身份/);
  assert.match(b.qual, /待核实/);
  assert.match(c.qual, /博导.*待核实/);
  assert.doesNotMatch(c.qual, /硕导/);
  assert.equal(filterRows([a,b,c], {field:'硕导'}).length, 1);
});
test('combined filters support multiple terms, Unicode, campus and reset', () => {
  assert.equal(rows.length, 6);
  assert.equal(filterRows(rows,{query:' 机器学习  '}).length,3);
  assert.equal(filterRows(rows,{query:'机器学习   影像',field:'博导',college:sample[1].collegeName}).length,1);
  assert.equal(filterRows(rows,{query:'机器学习',field:'review'}).length,1);
  assert.equal(filterRows(rows,{query:'机器学习',field:'missing'}).length,0);
  assert.equal(filterRows(rows,{research:true}).length,5);
  assert.equal(filterRows(dataset([[legacy]]),{query:'nlp 图学习'}).length,1);
  assert.equal(filterRows(rows).length,6);
});
test('only equal normalized labels count as shared', () => {
  assert.deepEqual(sharedDirections([rows[0],rows[1],rows[3]]),['机器学习']);
  assert.deepEqual(sharedDirections([rows[0],rows[2]]),[]);
  assert.deepEqual(sharedDirections([rows[0]]),[]);
  const subset = dataset([[legacy, {...legacy, name:'样本 G', research:['nlp','图学习算法']}]]);
  assert.deepEqual(sharedDirections(subset),['NLP']);
});
test('atomic reader accepts BOM + mixed file shapes; rejects partial failures', async () => {
  assert.equal((await readFiles([file(JSON.stringify(sample))])).length, 6);
  const old = file('\ufeff'+JSON.stringify([legacy]));
  assert.equal((await readFiles([old, file(JSON.stringify(sample[0]))])).length, 4);
  await assert.rejects(readFiles([old,file('not-json')]), /第 2 份/);
  await assert.rejects(readFiles([old,file('{"colleges":[]}')]), /index.json/);
  await assert.rejects(readFiles([file('[]')]), /没有导师/);
  assert.throws(()=>dataset([[legacy,null]]), /第 2 条/);
  assert.throws(()=>dataset([[{name:'样本',research:'not an array'}]]), /research/);
});
test('bounded file count, bytes and rows are enforced before projection', () => {
  assert.throws(()=>validateFiles(Array(65).fill(file('[]'))),/64/);
  assert.throws(()=>validateFiles([{name:'large.json',size:LIMITS.bytes+1}]),/24 MiB/);
  assert.throws(()=>validateFiles([file('[]','a.txt')]),/JSON/);
  assert.throws(()=>dataset([[{name:'样本', research:Array(257).fill('词')}]]), /256/);
  assert.throws(()=>dataset([Array(LIMITS.rows+1).fill(null)]), /12,000/);
});
test('Markdown contains only labels, caution and checklist; no raw identities or links', () => {
  const projected = dataset([[{...legacy, research:['机器学习','[test](https://example.invalid)','记录甲','<img onerror=x>',legacy.email,'1234567890','__raw__']}],sample[0]]);
  const result = markdown(projected,false);
  assert.match(result,/候选 1/);
  assert.match(result,/机器学习/);
  assert.match(result,/- \[ \]/);
  assert.doesNotMatch(result,/记录甲|样本 A|private|示例学院|https:|invalid|@|onerror|1234567890|__raw__/);
  assert.match(markdown(rows.slice(0,2),true),/虚构样例/);
});
test('single-file build has a deny-by-default policy, hash-bound script and styles', () => {
  const html = readFileSync(new URL('../web/public/shortlist.html',import.meta.url),'utf8').replace(/\r\n/g,'\n');
  assert.match(html,/default-src 'none'/);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/unsafe-inline|innerHTML|localStorage|sessionStorage|XMLHttpRequest|fetch\s*\(/);
  for (const tag of ['style','script']) {
    const text = html.split('<'+tag+'>')[1].split('</'+tag+'>')[0];
    assert.ok(html.includes(tag + "-src 'sha256-" + createHash('sha256').update(text).digest('base64') + "'"));
  }
});
