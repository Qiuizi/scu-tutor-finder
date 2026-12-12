// A narrow, local projection of Tutor v1 records and the campus college shards.
// Do not spread source objects: they may also hold contact details and biographies.
export const LIMITS = { files: 64, bytes: 24 * 1024 * 1024, rows: 12000, selection: 4 };
const sources = new Map([
  ['homepage', '教师主页'], ['portal-roster', '教师门户名册'],
  ['college-site', '学院页面'], ['yz-catalog', '研招目录 · 姓名线索'],
  ['pdf-only', '历史名录'], ['pdf', '历史名录']
]);

export function validateFiles(files) {
  if (!files.length || files.length > LIMITS.files) throw Error('请一次选择 1–64 个 JSON 文件。');
  if (files.some(file => !/\.json$/i.test(file.name))) throw Error('只支持 JSON 文件。');
  if (files.reduce((n, file) => n + file.size, 0) > LIMITS.bytes) throw Error('文件合计超过 24 MiB，请分批缩小范围。');
}

function clean(value, limit = 120) {
  if (typeof value !== 'string') return '';
  return value.slice(0, 1024).normalize('NFKC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, limit);
}
const fold = value => value.normalize('NFKC').toLowerCase().trim();
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);

function project(t, college, index, location) {
  if (!object(t) || !clean(t.name) || !['research', 'college', 'source', 'supervisor', 'supervision', 'rank', 'title'].some(k => Object.hasOwn(t, k)))
    throw Error(location + '缺少姓名或导师字段。');
  if (t.research != null && (!Array.isArray(t.research) || t.research.some(x => typeof x !== 'string')))
    throw Error(location + 'research 应是字符串数组。');
  if ((t.research?.length || 0) > 256) throw Error(location + '方向标签超过 256 项。');
  const directions = [...new Set((t.research || []).map(r => clean(r, 180)).filter(Boolean))];
  const status = object(t.supervisor) ? t.supervisor : (object(t.supervision) ? t.supervision : {});
  const historic = ['pdf-only', 'pdf'].includes(t.source) || t.researchSource === 'pdf' ||
    status.masterSource === 'pdf-detail' || status.doctoralSource === 'pdf-detail';
  const cautions = [];
  if (t.source === 'yz-catalog' || status.confirmed === false || t.confidence === 'low' ||
      t.pdfLink?.confirmed === false && t.pdfLink?.linked === true) cautions.push('身份关联待核实');
  if (t.nameCollision && !t.nameCollisionResolved) cautions.push('存在同名线索');
  if (t.stale || t.parseOk === false) cautions.push('资料可能过期');
  if (historic) cautions.push('含历史资料');
  if (!sources.has(t.source)) cautions.push('未标明来源');
  if (!directions.length) cautions.push('方向待补');
  const levels = [status.master === true && '硕导', status.doctoral === true && '博导'].filter(Boolean);
  const row = {
    id: index, name: clean(t.name), college: college || clean(t.college) || '学院未标明',
    title: clean(t.title) || clean(t.rank) || '职称未标明',
    directions, source: sources.get(t.source) || '来源待查', cautions,
    levels, review: false
  };
  row.search = fold([row.name, row.college, row.title, ...directions].join(' '));
  return row;
}

export function dataset(docs) {
  if (!docs.length || docs.length > LIMITS.files) throw Error('请选择 1–64 份数据。');
  const rows = [];
  const names = new Map();
  for (const [d, doc] of docs.entries()) {
    const records = Array.isArray(doc) ? doc : doc?.teachers;
    if (!Array.isArray(records)) throw Error('第 ' + (d + 1) + ' 份不是导师列表。请选 teachers.json 或学院分片，不要选 index.json。');
    if (rows.length + records.length > LIMITS.rows) throw Error('合计超过 12,000 条，请减少学院数量。');
    const college = clean(doc.collegeName);
    for (const [i, record] of records.entries()) {
      const row = project(record, college, rows.length, '第 ' + (d + 1) + ' 份第 ' + (i + 1) + ' 条：');
      rows.push(row);
      names.set(row.name, (names.get(row.name) || 0) + 1);
    }
  }
  if (!rows.length) throw Error('所选文件没有导师记录。');
  for (const row of rows) {
    row.duplicate = names.get(row.name) > 1;
    if (row.duplicate && !row.cautions.includes('存在同名线索')) row.cautions.push('同名或重复记录');
    row.review = row.cautions.length > 0;
    row.qual = row.levels.length ? row.levels.join('、') + (row.review ? ' · 待核实' : ' · 原表标注') : '未见明确标注';
  }
  return rows;
}

// New imports are atomic: one malformed file must never replace a good list.
export async function readFiles(files) {
  validateFiles(files);
  const docs = [];
  for (const [n, file] of files.entries()) {
    try { docs.push(JSON.parse((await file.text()).replace(/^\ufeff/, ''))); }
    catch { throw Error('第 ' + (n + 1) + ' 份无法读取，请检查 UTF-8 JSON 格式。'); }
  }
  return dataset(docs.flatMap(doc => Array.isArray(doc) && doc.length && doc.every(entry => Array.isArray(entry?.teachers)) ? doc : [doc]));
}

export function filterRows(rows, { query = '', college = '', field = '', research = false } = {}) {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  return rows.filter(row => (!college || row.college === college) &&
    (!research || row.directions.length) && (!field ||
      (field === 'review' ? row.review : field === 'missing' ? !row.directions.length :
       row.levels.includes(field))) && terms.every(term => row.search.includes(term)));
}

export function sharedDirections(rows) {
  if (rows.length < 2) return [];
  return rows[0].directions.filter(topic => rows.slice(1).every(row =>
    row.directions.some(item => fold(topic) === fold(item))));
}

export function checkNext(row) {
  if (row.cautions.some(t => /身份|同名/.test(t))) return '先按院系、研究组或主页核对身份';
  if (row.cautions.some(t => /过期|历史|来源/.test(t))) return '找最近的学院页面，核对年份与出处';
  if (!row.directions.length) return '从个人主页补充研究方向';
  if (!row.levels.length) return '核对导师资格与对应专业';
  return '核对近期论文与当年招生目录';
}

// Markdown intentionally includes no raw identity, credentials, links, contacts,
// identifiers or free-form names. Check the remaining research topics before sharing.
export function markdown(rows, sample) {
  const safeTopic = topic => {
    if (/[@:\/\\<>\[\]\x60]|www\.|(?:\d[\s()-]*){7}|邮箱|电话|微信/i.test(topic) ||
        rows.some(r => topic.includes(r.name))) return '〔方向已隐藏〕';
    return topic.replace(/([#*_|~!{}().+-])/g, '\\$1');
  };
  const topics = list => list.map(safeTopic).join('、');
  const lines = ['# 导师候选核对表', '', sample ? '> 虚构样例，仅展示操作。' : '> 依据本次本地导入。仅代号，分享前请检查研究方向。',
    '> 标注不代表招生名额，缺失不代表没有。代号按加入顺序排列。', ''];
  if (rows.length > 1) lines.push('共同方向（标签相同）：' + (topics(sharedDirections(rows)) || '未找到相同标签'), '');
  rows.forEach((row, i) => {
    lines.push('## 候选 ' + (i + 1), '', '- 方向：' + (topics(row.directions) || '待补'),
      '- 来源类型：' + row.source, '- 资格：' + row.qual, '- 核对提示：' + (row.cautions.join('、') || '仍需核对原文'),
      '- [ ] ' + checkNext(row), '- [ ] 记录资料出处、日期与下一步', '');
  });
  return lines.join('\n');
}
