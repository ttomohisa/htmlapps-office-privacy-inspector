const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const release = fs.readFileSync(path.join(root, 'office-privacy-inspector.html'), 'utf8');
const config = JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'), 'utf8'));

function normalizeAboutBuild(value) {
  return value.replace(/ data-built="\d{4}-\d\d-\d\d \d\d:\d\d UTC" data-revision="(?:[a-f0-9]{40})?"/g, ' data-built="BUILD_TIME" data-revision=""')
    .replace(/(https:\/\/github\.com\/ttomohisa\/htmlapps-office-privacy-inspector)\/tree\/[0-9a-f]{40}(?=["<])/g, '$1')
    .replace(/(<span data-bk-en>Built<\/span><\/dt><dd(?: id="builtAt")?>)\d{4}-\d\d-\d\d \d\d:\d\d UTC<\/dd>/g, '$1BUILD_TIME</dd>');
}

function expandAboutSource() {
  const script = "$t=[IO.File]::ReadAllText((Join-Path $PWD 'src/index.template.html'));" +
    "$s=& ./scripts/expand-app-info.ps1 -Template $t;" +
    "[Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($s)))";
  const bytes = require('node:child_process').execFileSync('pwsh', ['-NoProfile','-Command',script],
    {cwd: root, encoding:'utf8', maxBuffer: 12 * 1024 * 1024});
  return Buffer.from(bytes, 'base64').toString('utf8');
}

function normalizeBuildValues(html) {
  html = normalizeAboutBuild(html);
  const icon = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'assets/favicon.svg')).toString('base64');
  return html.replaceAll(icon, '__APP_ICON_DATA_URI__')
    .replace(/^      const (APP_CONFIG|BUILD_MANIFEST|assetBundle) = .*;$/gm, '      const $1 = __BUILD_VALUE__;');
}

test('tracked public root release contains the exact editable application HTML', () => {
  const source = expandAboutSource();
  const hash = html => crypto.createHash('sha256').update(normalizeBuildValues(html)).digest('hex');
  assert.equal(hash(release), hash(source), 'Run the default standalone build to refresh the public root release');
});

test('tracked public root release embeds the current app configuration', () => {
  const embedded = release.match(/^      const APP_CONFIG = (.*);$/m);
  assert.ok(embedded, 'Missing root app config');
  assert.deepEqual(JSON.parse(embedded[1]), config);
});
