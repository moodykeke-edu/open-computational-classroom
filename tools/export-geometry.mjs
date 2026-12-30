import assert from 'node:assert/strict';
import {lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import {createContext, runInContext} from 'node:vm';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const output = join(root, '.local', 'geometry');
const library = process.argv.includes('--library');

function checkPath(path, directory = false) {
  const entry = lstatSync(path, {throwIfNoEntry: false});
  if (!entry) return false;
  assert.ok(!entry.isSymbolicLink() && realpathSync(path) === path &&
    (directory ? entry.isDirectory() : entry.isFile() && entry.nlink === 1),
    'Unexpected file or link at ' + path);
  return true;
}

const context = createContext({en: false, TextEncoder, btoa}, {codeGeneration: {strings: false, wasm: false}});
runInContext('const t = pair => pair[Number(en)]', context);
for (const filename of [
  ...(library ? ['catalog.js','transfer.js','concept-examples.js','methods-core.js','methods-lab.js',
    'methods-teaching.js','methods.js'] : []),
  'zome.js', 'zome-extensions.js', 'zome-guides.js',
  'zome-figures-a.js', 'zome-figures-b.js', 'zome-reader.js', 'editor-material.js'
]) {
  const path = join(root, filename);
  assert.ok(checkPath(path), 'Missing ' + filename);
  runInContext(readFileSync(path, 'utf8'), context, {filename});
}
const {zomeUnits, zomeExtensions, zomeGuides, zgAll, zgKey, zgCode, zgDiagram} =
  runInContext('({zomeUnits,zomeExtensions,zomeGuides,zgAll,zgKey,zgCode,zgDiagram})', context);

function csvCell(value) {
  const text = String(value);
  // Quoting alone will not stop a spreadsheet from executing a formula.
  if (/^[\s\p{Cf}]*[=+@\-＝＋＠－]|[\p{Cc}]/u.test(text)) throw new Error('Unsafe CSV field');
  return '"' + text.replaceAll('"', '""') + '"';
}

const files = new Map();
const rows = [[
  'id', 'unit', 'type', 'print_page', 'title_zh', 'title_en',
  'task_zh', 'task_en', 'guide_zh', 'guide_en', 'svg_zh', 'svg_en'
]];
const languages = ['zh', 'en'];
function figure(unit, part, code, language) {
  const path = language + '/' + code + '.svg';
  context.en = language === 'en';
  const svg = zgDiagram(unit, part);
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && svg.endsWith('</svg>') &&
    svg.includes(' · ' + code + '"') && svg.includes('<metadata>') &&
    svg.includes('<path ') && svg.includes('<text '),
    'Incomplete diagram ' + path);
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|<(?!\/?(?:svg|title|metadata|rect|g|path|circle|polygon|text)\b)|\s(?:[\w-]+:)?(?:href|on\w+)\s*=|url\s*\(/i, path);
  assert.ok(!files.has(path), 'Duplicate diagram ' + path);
  files.set(path, svg);
  return path;
}

assert.equal(zomeUnits.length, 25);
assert.equal(zomeExtensions.length, zomeUnits.length);
assert.equal(zomeGuides.length, zomeUnits.length);
assert.equal(zomeExtensions.flat().length, 170);
assert.equal(zomeGuides.flat().length, 63);
const unused = new Set(zgAll);
for (const [index, unit] of zomeUnits.entries()) {
  const n = index + 1;
  const guides = zomeGuides[index];
  assert.equal(guides.length, unit.activities.length, 'Check guide count in unit ' + n);
  function add(code, type, page, task, guide, part) {
    assert.ok(/^(?:P\d+|\d+\.[1-9]\d*|\d+[A-Z])$/.test(code) && unused.delete(code),
      'Unexpected or repeated task ' + code);
    assert.ok(Number.isInteger(page) && page > 0, 'Missing print page for ' + code);
    for (const pair of [unit.title, task, ...(type === 'activity' ? [guide] : [])]) {
      assert.ok(Array.isArray(pair) && pair.length === 2 && pair.every(s => typeof s === 'string' && s.trim()),
        'Missing translation for ' + code);
    }
    // A numeric activity code such as 7.3 can otherwise turn into a date or decimal.
    const id = type === 'activity' ? 'ZG-' + code : code;
    const images = part ? languages.map(lang => figure(n, part, code, lang)) : ['', ''];
    rows.push([id, n, type, page, ...unit.title, ...task, ...(guide ?? ['', '']), ...images]);
  }
  add('P' + n, 'project', unit.page, unit.project, null, n === 25 ? 1 : null);
  unit.activities.forEach(([page, ...task], i) => {
    add(zgKey(n, i + 1), 'activity', page, task, guides[i], i + 1);
  });
  zomeExtensions[index].forEach(([page, ...task], i) => {
    add(zgCode(n, i), 'extension', page, task, null, null);
  });
}
assert.equal(unused.size, 0, 'Not all reader tasks were exported');
assert.equal(rows.length, 259);
assert.equal(files.size, 128);
const material = runInContext('occMaterial', context);
function portable(md,lang){
  const content=material.portable(md, code => files.get(lang + '/' + code + '.svg'));
  assert.ok(md.startsWith('# ') && !content.includes('](occ:'));
  assert.equal(material.localize(content),md,'Markdown round trip '+lang);
  return content;
}
function renderLibrary(){
  const docs=[];
  for (const lang of languages) {
    const en=lang==='en';
    context.en=en;
    for (const {type,key,group,name} of material.library(en)) {
      const text=portable(material.make(type,key,en),lang);
      docs.push({lang,group,name,path:type+'/'+key+'.md',text});
    }
  }
  process.stdout.write(JSON.stringify(docs));
}
function writeGeometry() {
  for (const lang of languages) {
    for (let i = 0; i <= zomeUnits.length; i++) {
      const md = material.make(i ? 'unit' : 'demo', String(i), lang === 'en', true);
      const content = portable(md,lang);
      assert.ok(content.includes('data:image/svg+xml;base64,'));
      files.set(lang + '/' + (i ? 'unit-' + String(i).padStart(2, '0') : 'demo') + '.md', content);
    }
  }
  files.set('CONTENT-LICENSE.txt', readFileSync(join(root, 'CONTENT-LICENSE.txt'), 'utf8'));
  files.set('tasks.csv', '\uFEFF' + rows.map(row => row.map(csvCell).join(',') + '\r\n').join(''));

  // Check all destinations before replacing any previous export.
  for (const path of [join(root, '.local'), output, ...languages.map(lang => join(output, lang))]) {
    if (!checkPath(path, true)) mkdirSync(path);
  }
  for (const lang of languages) {
    for (const name of readdirSync(join(output, lang))) {
      if (/\.svg$/i.test(name)) assert.ok(files.has(lang + '/' + name), 'Unexpected existing SVG ' + name);
    }
  }
  for (const path of files.keys()) checkPath(join(output, path));
  for (const [path, content] of files) writeFileSync(join(output, path), content, 'utf8');
  console.log('Exported ' + (rows.length - 1) + ' tasks, 128 SVG and 52 Markdown files to .local/geometry/');
}
if (library) renderLibrary();
else writeGeometry();
