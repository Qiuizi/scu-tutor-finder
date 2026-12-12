// The builder inlines this file after model.mjs and the synthetic fixture.
const $ = id => document.getElementById(id);
const pageSize = 30;
let rows = [], sample = true, visible = pageSize, request = 0, timer;
const chosen = new Set();
const picks = () => [...chosen].map(index => rows[index]);
function node(tag, text, cls) {
  const elem = document.createElement(tag);
  if (text != null) elem.textContent = text;
  if (cls) elem.className = cls;
  return elem;
}
function button(text, callback, cls) {
  const b = node('button', text, cls);
  b.type = 'button';
  b.addEventListener('click', callback);
  return b;
}
function tell(text) {
  clearTimeout(timer);
  $('toast').textContent = text;
  timer = setTimeout(() => { $('toast').textContent = ''; }, 2700);
}
function modal(title, content, actions = []) {
  $('heading').textContent = title;
  $('body').replaceChildren(...content);
  $('dialogActions').replaceChildren(...actions);
  $('dialog').showModal();
}
function confirmChange(text, next, label) {
  const epoch = request;
  modal('替换当前列表？', [node('p', text)], [
    button('取消', () => $('dialog').close()),
    button(label, () => { $('dialog').close(); if (epoch === request) next(); }, 'primary')
  ]);
}
function install(data, isSample) {
  rows = data;
  sample = isSample;
  chosen.clear();
  $('warning').hidden = true;
  $('sample').hidden = sample;
  const colleges = [...new Set(rows.map(row => row.college))];
  $('college').replaceChildren(new Option('全部学院', ''), ...colleges.map(c => new Option(c, c)));
  const counts = colleges.length + ' 个学院 · ' + rows.length + ' 条记录';
  $('summary').replaceChildren(...(sample ? [node('b', '虚构样例'), '试搜「机器学习」，选两条并排对比。'] :
    ['本地导入 · ' + counts + ' · 刷新后清空']));
  reset();
  tray();
}
function reset() {
  $('query').value = '';
  $('college').value = '';
  $('field').value = '';
  $('research').checked = false;
  run();
}
function run() {
  visible = pageSize;
  render();
}
function render() {
  const query = $('query').value;
  const list = filterRows(rows, { query, college: $('college').value, field: $('field').value, research: $('research').checked });
  $('count').textContent = '找到 ' + list.length + ' / ' + rows.length + ' 条';
  const out = document.createDocumentFragment();
  const terms = fold(query).split(/\s+/).filter(Boolean);
  for (const row of list.slice(0, visible)) {
    const picked = chosen.has(row.id);
    const card = node('article', null, 'record' + (picked ? ' selected' : ''));
    const info = node('div'), person = node('div', null, 'person');
    person.append(node('h3', row.name + (row.duplicate ? ' · 第 ' + (row.id + 1) + ' 条' : '')), node('span', row.college + ' · ' + row.title));
    const tags = node('div', null, 'tags');
    for (const topic of row.directions) {
      const hit = terms.some(term => fold(topic).includes(term));
      tags.append(node('span', topic, hit ? 'hit' : ''));
    }
    const meta = node('p', row.source + ' · ' + row.qual, 'meta');
    if (row.review) meta.append(node('span', ' · ' + row.cautions.join('、'), 'caution'));
    info.append(person, tags, meta);
    const add = button(picked ? '已加入 ✓' : '＋ 加入', () => toggle(row.id, true));
    add.dataset.row = row.id;
    add.setAttribute('aria-pressed', String(picked));
    add.setAttribute('aria-label', (picked ? '移除' : '加入') + row.name + '，记录 ' + (row.id + 1));
    card.append(info, add);
    out.append(card);
  }
  if (!list.length) {
    const empty = node('div', null, 'empty');
    empty.append(node('strong', '没有匹配的记录'), node('p', '试试删掉一个关键词，或者放宽标注筛选。'), button('显示全部', reset));
    out.append(empty);
  }
  $('results').replaceChildren(out);
  $('more').hidden = visible >= list.length;
  $('more').textContent = '再看 ' + Math.min(pageSize, Math.max(list.length - visible, 0)) + ' 条';
}
function toggle(id, fromList) {
  if (chosen.has(id)) chosen.delete(id);
  else if (chosen.size === LIMITS.selection) return tell('已选满 4 条，请先移除一条。');
  else chosen.add(id);
  tray();
  render();
  if (fromList) {
    document.querySelector('[data-row="' + id + '"]')?.focus({ preventScroll: true });
    tell('候选清单 · 已选 ' + chosen.size + ' 条');
  } else {
    ($('picks').querySelector('button') || $('query')).focus({ preventScroll: true });
  }
}
function tray() {
  $('amount').textContent = chosen.size + ' / ' + LIMITS.selection;
  $('clear').disabled = !chosen.size;
  $('compare').disabled = chosen.size < 2;
  $('export').disabled = !chosen.size;
  $('picks').replaceChildren();
  if (!chosen.size) $('picks').append(node('p', '在结果中点击「＋ 加入」。换学院或关键词，已选记录仍会保留。'));
  picks().forEach((row, i) => {
    const item = node('div', null, 'picked'), who = node('div');
    who.append(node('strong', (i + 1) + '. ' + row.name), node('small', row.college + (row.duplicate ? ' · 第 ' + (row.id + 1) + ' 条' : '')));
    const remove = button('移除', () => toggle(row.id, false), 'text');
    remove.setAttribute('aria-label', '移除候选 ' + (i + 1));
    item.append(who, remove);
    $('picks').append(item);
  });
  jump.textContent = '查看候选 · ' + chosen.size;
  jump.hidden = !chosen.size || $('picks').getBoundingClientRect().bottom > 0;
}
function download() {
  if (!chosen.size) return;
  const blob = new Blob([markdown(picks(), sample)], { type: 'text/markdown;charset=utf-8' });
  const link = node('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = sample ? 'Tutor-Sample.md' : 'Tutor-Shortlist.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function compare() {
  const selected = picks();
  const shared = sharedDirections(selected);
  const cols = node('div', null, 'comparison');
  selected.forEach((row, i) => {
    const col = node('article'), details = node('dl');
    for (const [title, text] of [
      ['学院 · 职称', row.college + ' · ' + row.title + (row.duplicate ? ' · 第 ' + (row.id + 1) + ' 条' : '')], ['研究方向', row.directions.join('、') || '待补'],
      ['来源类型', row.source], ['导师资格', row.qual], ['核对提示', row.cautions.join('、') || '仍需查阅原文'],
      ['下一步', checkNext(row)]
    ]) details.append(node('dt', title), node('dd', text));
    col.append(node('h3', (i + 1) + '. ' + row.name), details);
    cols.append(col);
  });
  modal('候选对比' + (sample ? ' · 虚构样例' : ''), [
    node('p', '共同方向：' + (shared.join('、') || '未找到相同标签') + '。只比较相同标签，不推断相关性。'),
    cols, node('p', '原表标注不代表当年在招。Markdown 使用候选代号，不含姓名栏和联系方式栏。', 'meta')
  ], [button('导出核对表', download, 'primary')]);
}
const jump = button('查看候选', () => {
  $('picks').scrollIntoView({ block: 'center' });
  ($('compare').disabled ? $('export') : $('compare')).focus({ preventScroll: true });
}, 'jump primary');
jump.hidden = true;
document.body.append(jump);
new IntersectionObserver(() => {
  jump.hidden = !chosen.size || $('picks').getBoundingClientRect().bottom > 0;
}).observe($('picks'));
$('choose').onclick = () => $('files').click();
$('files').onchange = async () => {
  const files = [...$('files').files];
  $('files').value = '';
  if (!files.length) return;
  const epoch = ++request;
  $('warning').hidden = true;
  try {
    const data = await readFiles(files);
    if (epoch !== request) return;
    if (chosen.size || !sample) {
      confirmChange('将载入 ' + data.length + ' 条记录，替换当前数据与已选候选。请先导出需要保留的清单。', () => install(data, false), '确认替换');
    } else install(data, false);
  } catch (error) {
    if (epoch !== request) return;
    $('warning').textContent = error.message + ' 原列表已保留。';
    $('warning').hidden = false;
  }
};
$('sample').onclick = () => {
  ++request;
  confirmChange('将从本页清除导入内容和已选候选，不会修改原始文件。', () => install(dataset(EXAMPLE), true), '清除并返回');
};
$('help').onclick = () => modal('导入说明', [
  node('p', '只选择有权使用的 UTF-8 JSON。可以一次多选 64 个文件，总计不超过 24 MiB 和 12,000 条记录。'),
  node('p', '支持旧版 teachers.json 数组，以及新版学院分片 { collegeName, teachers }。不要选择 index.json。'),
  node('pre', '[{"name":"样本 A","college":"示例学院","research":["机器学习"],"source":"homepage"}]'),
  node('p', '数据仅在本页处理，刷新后清空。不会读取邮箱、办公室、简介作为检索或导出字段。导出仍含方向，分享前请检查。'),
  node('p', '研招目录姓名匹配与历史名录只作线索。未见标注不等于没有资格。')
]);
$('close').onclick = () => $('dialog').close();
$('dialog').addEventListener('close', () => { if (!$('dialog').open) { $('body').replaceChildren(); $('dialogActions').replaceChildren(); } });
$('query').oninput = run;
for (const id of ['college', 'field', 'research']) $(id).onchange = run;
$('reset').onclick = reset;
$('more').onclick = () => { visible += pageSize; render(); };
$('clear').onclick = () => { chosen.clear(); tray(); render(); $('query').focus(); };
$('compare').onclick = compare;
$('export').onclick = download;
document.addEventListener('keydown', event => {
  if ($('dialog').open || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (event.key === '/' && !['INPUT','SELECT'].includes(event.target.tagName)) {
    event.preventDefault();
    $('query').focus();
  }
  if (event.key === 'Escape' && event.target === $('query')) { $('query').value = ''; run(); }
});
install(dataset(EXAMPLE), true);
