const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(process.env.OFFICE_TEST_HTML || path.join(__dirname, '../src/index.template.html'), 'utf8');
const helpStart = html.lastIndexOf('<dialog', html.indexOf('id="helpDialog"'));
const help = html.slice(helpStart, html.indexOf('</dialog>', helpStart));
test('only the informational page footer hides at the existing phone breakpoint', () => {
  assert.ok(html.includes('@media (max-width: 720px) { body > footer { display: none; } }'));
});
test('the footer and end of Help share the build version and the app license', () => {
  const appRoot = require('node:path').resolve(__dirname, '..');
  const readApp = file => fs.readFileSync(require('node:path').join(appRoot, file), 'utf8');
  const version = JSON.parse(readApp('app.config.json').replace(/^\uFEFF/, '')).version;
  const license = JSON.parse(readApp('src/app-info.json').replace(/^\uFEFF/, '')).license;
  const source = html;
  const footer = source.match(/<footer\b[^>]*data-bk-footer[\s\S]*?<\/footer>/)[0];
  const help = source.match(/<dialog\b[^>]*data-bk-panel="help"[\s\S]*?<\/dialog>/)[0];
  const compiled = !source.includes('<!--BK:VERSION-->');
  const expected = compiled ? version : '<!--BK:VERSION-->';
  assert.equal((source.match(/<details [^>]*data-bk-about\b/g) || []).length, 1);
  assert.doesNotMatch(source, /id="(?:versionBadge|helpVersion)"/);
  assert.match(source, /@media\(max-width:820px\)\{\[data-bk-footer\]\{display:none!important\}\}/);
  assert.ok(footer.includes('v' + expected));
  assert.ok(footer.includes(compiled ? license : '<!--BK:LICENSE-->'));
  assert.ok(help.includes('data-version="' + expected + '"'));
  assert.ok(help.includes('>' + expected + '</dd>'));
  assert.equal((help.match(/data-built="/g) || []).length, 1);
  assert.match(help, /data-bk-license\b[\s\S]*data-bk-copy\b/);
  assert.match(help, /<\/details>\s*(?:<!--[^>]*-->\s*)?(?:<\/div>\s*)*(?:<!--[^>]*-->\s*)?<\/dialog>$/);
  assert.equal((help.match(/id="dependencyCount"/g) || []).length, 1);
});

test('keyboard activation inside Help cannot trigger backdrop dismissal', () => {
  assert.match(html, /helpDialog\.addEventListener\('click',\s*event\s*=>\s*\{\s*if\s*\(event\.target\s*!==\s*helpDialog\)\s*return;/);
});
test('the existing Japanese and English privacy badge remains canonical', () => {
  assert.match(html, /localBadge:\s*'完全ローカル処理'/);
  assert.match(html, /localBadge:\s*'Fully local processing'/);
});

test('phone header scrolls away while desktop header remains sticky', () => {
  assert.match(html, /\.app-header \{\s*position: sticky; z-index: 30; top: 0;/);
  const mobile = html.match(/@media \(max-width: 720px\) \{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(mobile, 'the main mobile media query exists');
  assert.match(mobile, /\.app-header \{ position: static; \}/);
  assert.match(mobile, /\.section-panel, \.cleanup-output \{ scroll-margin-top: 12px; \}/);
});
