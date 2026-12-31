const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { deflateRawSync } = require('node:zlib');
const { app } = require('./app-harness.cjs');

function checksum(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Repack only test fixtures into a small, standards-compliant stored ZIP.
function makeZip(parts) {
  const locals = []; const centrals = []; let offset = 0;
  for (const [name, value] of parts) {
    const data = Buffer.from(value); const nameBytes = Buffer.from(name, 'utf8');
    const crc = checksum(data);
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26); nameBytes.copy(local, 30);
    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28); central.writeUInt32LE(offset, 42); nameBytes.copy(central, 46);
    locals.push(local, data); centrals.push(central); offset += local.length + data.length;
  }
  const index = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(parts.size, 8); end.writeUInt16LE(parts.size, 10);
  end.writeUInt32LE(index.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, index, end]);
}
async function fixtureParts(a, name) {
  const source = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', name)));
  const entries = a.api.parseZipDirectory(source); const parts = new Map();
  for (const [entryName, entry] of entries) parts.set(entryName, Buffer.from(await a.api.readZipEntry(source, entry)));
  return parts;
}
function putText(parts, name, value) { parts.set(name, Buffer.from(value, 'utf8')); }
function addRelation(parts, path, id, type, target) {
  const empty = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  const source = (parts.get(path) || Buffer.from(empty)).toString('utf8');
  const rel = '<Relationship Id="' + id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/' + type + '" Target="' + target + '"/>';
  assert.match(source, /<\/(?:\w+:)?Relationships>/);
  putText(parts, path, source.replace(/<\/(?:\w+:)?Relationships>/, rel + '$&'));
}
function noteRelsPath(part) {
  const slash = part.lastIndexOf('/');
  return part.slice(0, slash + 1) + '_rels/' + part.slice(slash + 1) + '.rels';
}

test('Word hidden runs inherit paragraph and character styles; an explicit off remains visible', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'clean.docx');
  const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const styles = '<?xml version="1.0"?><w:styles xmlns:w="' + namespace + '">' +
    '<w:style w:type="paragraph" w:styleId="PrivateParagraph"><w:rPr><w:vanish/></w:rPr></w:style>' +
    '<w:style w:type="character" w:styleId="PrivateCharacter"><w:rPr><w:vanish/></w:rPr></w:style></w:styles>';
  putText(parts, 'word/styles.xml', styles);
  const source = parts.get('word/document.xml').toString('utf8');
  const injected = '<w:p xmlns:w="' + namespace + '"><w:pPr><w:pStyle w:val="PrivateParagraph"/></w:pPr>' +
    '<w:r><w:t>INHERITED_PARAGRAPH_SECRET</w:t></w:r>' +
    '<w:r><w:rPr><w:vanish w:val="0"/></w:rPr><w:t>EXPLICITLY_VISIBLE</w:t></w:r></w:p>' +
    '<w:p xmlns:w="' + namespace + '"><w:r><w:rPr><w:rStyle w:val="PrivateCharacter"/></w:rPr>' +
    '<w:t>INHERITED_CHARACTER_SECRET</w:t></w:r></w:p>';
  assert.match(source, /<\/(?:\w+:)?body>/);
  putText(parts, 'word/document.xml', source.replace(/<\/(?:\w+:)?body>/, injected + '$&'));
  const result = await a.api.inspectOfficeFile(a.file('synthetic-hidden.docx', makeZip(parts)), a.api.generation, false);
  const texts = result.docx.hiddenText.map(item => item.text).join('\n');
  assert.match(texts, /INHERITED_PARAGRAPH_SECRET/);
  assert.match(texts, /INHERITED_CHARACTER_SECRET/);
  assert.doesNotMatch(texts, /EXPLICITLY_VISIBLE/);
});

test('Word flags text beside a hidden paragraph mark separately and honors run overrides', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'clean.docx');
  const xml = parts.get('word/document.xml').toString();
  const paragraphs = '<w:p><w:pPr><w:rPr><w:vanish/></w:rPr></w:pPr>' +
    '<w:r><w:t>PARA_LEVEL_HIDDEN</w:t></w:r>' +
    '<w:r><w:rPr><w:vanish w:val="0"/></w:rPr><w:t>VISIBLE</w:t></w:r>' +
    '<w:r><w:rPr><w:vanish/></w:rPr><w:t>RUN_LEVEL_HIDDEN</w:t></w:r></w:p>' +
    '<w:p><w:pPr><w:rPr><w:vanish w:val="off"/></w:rPr></w:pPr><w:r><w:t>ALSO_VISIBLE</w:t></w:r></w:p>';
  putText(parts, 'word/document.xml', xml.replace('<w:sectPr', paragraphs + '$&'));
  await a.api.inspectSelectedFile(a.file('paragraph.docx', makeZip(parts)));
  const hidden = a.api.result.docx.hiddenText;
  assert.deepEqual(Array.from(hidden, item => item.text), ['PARA_LEVEL_HIDDEN', 'RUN_LEVEL_HIDDEN']);
  assert.match(a.w.document.querySelector('#summaryPreviewList').textContent, /paragraph mark/i);
  assert.match(a.w.document.querySelector('#docxFindingList').textContent, /Hidden text/);
  a.w.document.querySelector('#languageButton').click();
  assert.match(a.w.document.querySelector('#docxFindingList').textContent, /段落記号/);
  const report = a.api.report(a.api.result);
  assert.equal(report.inspection.categoryCounts.hiddenText, 2);
  assert.doesNotMatch(JSON.stringify(report), /LEVEL_HIDDEN/);
});

async function inspectSlideObjects(a, objects) {
  const parts = await fixtureParts(a, 'clean.pptx');
  const slide = 'ppt/slides/slide1.xml';
  putText(parts, slide, parts.get(slide).toString().replace('</p:spTree>', objects + '$&'));
  await a.api.inspectSelectedFile(a.file('groups.pptx', makeZip(parts)));
  return a.api.result.pptx.offSlideObjects;
}
function shape(text, x, y, cx = 100000, cy = 100000) {
  return `<p:sp><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm></p:spPr>
    <p:txBody><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
}
function group(transform, children, attributes = '') {
  return `<p:grpSp><p:grpSpPr><a:xfrm ${attributes}>${transform}</a:xfrm></p:grpSpPr>${children}</p:grpSp>`;
}

test('PowerPoint composes nested child origins and scales before checking slide bounds', async t => {
  const a = app(); t.after(a.close);
  const outer = '<a:off x="1000000" y="600000"/><a:ext cx="4000000" cy="3000000"/>' +
    '<a:chOff x="12000000" y="3000000"/><a:chExt cx="2000000" cy="1000000"/>';
  const inner = '<a:off x="12200000" y="3100000"/><a:ext cx="1000000" cy="500000"/>' +
    '<a:chOff x="500000" y="500000"/><a:chExt cx="500000" cy="1000000"/>';
  // The first child looks off-slide in local coordinates, the nested one looks on-slide.
  const objects = group(outer, shape('VISIBLE', 12100000, 3100000) +
    group(inner, shape('NESTED_OFFSLIDE_SECRET', 2450000, 700000)));
  const found = await inspectSlideObjects(a, objects);
  assert.equal(found.length, 1);
  const { slide, text, x, y, cx, cy } = found[0];
  assert.deepEqual({ slide, text, x, y, cx, cy }, {
    slide: 1, text: 'NESTED_OFFSLIDE_SECRET', x: 9200000, y: 1200000, cx: 400000, cy: 150000
  });
  assert.match(a.w.document.querySelector('#pptxFindingList').textContent, /NESTED_OFFSLIDE_SECRET/);
  assert.equal(a.w.document.querySelector('[data-cleanup-target*="offSlide"]'), null);
  const report = a.api.report(a.api.result);
  assert.equal(report.inspection.categoryCounts.offSlideObjects, 1);
  assert.doesNotMatch(JSON.stringify(report), /OFFSLIDE_SECRET/);
});

test('PowerPoint checks flipped and rotated groups, keeps edge contact and counts an outside group once', async t => {
  const a = app(); t.after(a.close);
  const square = '<a:off x="0" y="0"/><a:ext cx="2000000" cy="2000000"/>' +
    '<a:chOff x="0" y="0"/><a:chExt cx="2000000" cy="2000000"/>';
  const objects = group(square, shape('EDGE', 1900000, 0) + shape('ROTATED', 1950000, 250000, 200000), 'rot="5400000" flipH="1"') +
    group('<a:off x="12000000" y="0"/><a:ext cx="1000000" cy="1000000"/>', shape('OUTSIDE_GROUP', 0, 0)) +
    group(square, shape('NESTED', 12000000, 0)) + shape('TOP_LEVEL', -1, 0);
  const found = await inspectSlideObjects(a, objects);
  assert.deepEqual(Array.from(found, item => item.text), ['ROTATED', 'OUTSIDE_GROUP', 'NESTED', 'TOP_LEVEL']);
  assert.equal(found[1].type, 'group');
  const { x, y, cx, cy } = found[0];
  assert.deepEqual({ x, y, cx, cy }, { x: 1650000, y: -150000, cx: 100000, cy: 200000 });
});

test('PowerPoint keeps child transforms separate when a group has missing or zero child extents', async t => {
  const a = app(); t.after(a.close);
  const picture = '<p:pic><p:spPr><a:xfrm><a:off x="-1" y="50"/><a:ext cx="100" cy="100"/></a:xfrm></p:spPr></p:pic>';
  const frame = '<p:graphicFrame><p:xfrm rot="5400000"><a:off x="0" y="100000"/>' +
    '<a:ext cx="100000" cy="300000"/></p:xfrm><a:graphic><a:graphicData uri="table"/></a:graphic></p:graphicFrame>';
  const untransformed = '<p:grpSp><p:grpSpPr/>' + picture + shape('ON_SLIDE', 0, 0) + '</p:grpSp>';
  const zero = '<a:off x="0" y="0"/><a:ext cx="500000" cy="500000"/><a:chExt cx="0" cy="0"/>';
  const found = await inspectSlideObjects(a, untransformed + group(zero, frame));
  assert.deepEqual(Array.from(found, item => [item.type, item.x, item.y]), [
    ['image', -1, 50], ['table', -100000, 200000]
  ]);
});

test('only the selected custom property is removed when empty XML entries precede it', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'custom-properties.docx');
  const path = 'docProps/custom.xml';
  putText(parts, path, parts.get(path).toString().replace('<property ', '<property pid="7"><vt:lpwstr> </vt:lpwstr></property>$&'));
  const original = makeZip(parts);
  const file = a.file('custom.docx', original);
  await a.api.inspectSelectedFile(file);
  const before = a.api.result;
  assert.deepEqual(Array.from(before.custom, item => item.name), ['ClientCode', 'ReviewRound']);
  const d = a.w.document;
  for (const box of d.querySelectorAll('[data-cleanup-target]')) box.checked = false;
  d.querySelector('[data-cleanup-target="custom:0"]').click();
  await a.api.createCleanedCopy();
  assert.ok(a.api.after, 'the selected property must pass reinspection');
  assert.deepEqual(Array.from(a.api.after.custom, item => item.name), ['ReviewRound']);
  assert.equal(d.querySelector('#cleanupRemovedCount').textContent, '1');
  d.querySelector('#downloadCleanedButton').click();
  const bytes = new Uint8Array(await a.downloads.at(-1).blob.arrayBuffer());
  const xml = await a.api.readZipText(bytes, a.api.parseZipDirectory(bytes), path, true);
  assert.match(xml, /pid="7"/);
  assert.match(xml, /ReviewRound/);
  assert.doesNotMatch(xml, /ClientCode|ACME-42/);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), original);
});

test('reinspection rejects deletion of the wrong custom property even when the count matches', async t => {
  const a = app(); t.after(a.close);
  const before = await a.api.inspectOfficeFile(a.file('custom-properties.docx'), a.api.generation, false);
  const wrong = { ...before, custom: [before.custom[0]] };
  assert.throws(() => a.api.validateCleanupReinspection(before, wrong, ['custom:0']), error => error.code === 'cleanupVerification');
});

test('PowerPoint notes with an image but no text are detected and can be removed', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'speaker-notes.pptx');
  const original = await a.api.inspectOfficeFile(a.file('original.pptx', makeZip(parts)), a.api.generation, false);
  assert.ok(original.pptx.notes.length > 0);
  const part = original.pptx.notes[0].part;
  let xml = parts.get(part).toString('utf8');
  xml = xml.replace(/(<(?:\w+:)?t>)[\s\S]*?(<\/(?:\w+:)?t>)/g, '$1$2');
  const spTree = xml.match(/<\/((?:\w+:)?)spTree>/);
  assert.ok(spTree, 'fixture must contain a note shape tree');
  xml = xml.replace(spTree[0], '<' + spTree[1] + 'pic/>' + spTree[0]);
  putText(parts, part, xml);
  const file = a.file('image-only-notes.pptx', makeZip(parts));
  const before = await a.api.inspectOfficeFile(file, a.api.generation, false);
  assert.ok(before.pptx.notes.some(note => note.part === part && note.text === ''));
  const cleaned = await a.api.buildCleanedOfficeBytes(file, before, ['pptx:notes:all'], a.api.generation);
  const after = await a.api.inspectOfficeFile(a.file('cleaned.pptx', cleaned), a.api.generation, false);
  assert.equal(after.pptx.notes.length, 0);
  a.api.validateCleanupReinspection(before, after, ['pptx:notes:all']);
  assert.ok(!a.api.parseZipDirectory(cleaned).has(part));
});

test('PowerPoint note-only media is removed, while shared slide media is retained', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'speaker-notes.pptx');
  const original = await a.api.inspectOfficeFile(a.file('original.pptx', makeZip(parts)), a.api.generation, false);
  assert.ok(original.pptx.notes.length > 0);
  const notePart = original.pptx.notes[0].part;
  const noteRels = noteRelsPath(notePart);
  const privateMedia = 'ppt/media/private-note-attachment.png';
  const sharedMedia = 'ppt/media/shared-note-attachment.png';
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9XqRAQAAAABJRU5ErkJggg==', 'base64');
  parts.set(privateMedia, image); parts.set(sharedMedia, image);
  addRelation(parts, noteRels, 'rIdNotePrivateMedia', 'image', '../media/private-note-attachment.png');
  addRelation(parts, noteRels, 'rIdNoteSharedMedia', 'image', '../media/shared-note-attachment.png');
  addRelation(parts, 'ppt/slides/_rels/slide1.xml.rels', 'rIdSlideSharedMedia', 'image', '../media/shared-note-attachment.png');
  const source = a.file('notes-with-images.pptx', makeZip(parts));
  const before = await a.api.inspectOfficeFile(source, a.api.generation, false);
  assert.ok(before.pptx.notes.length);
  const cleaned = await a.api.buildCleanedOfficeBytes(source, before, ['pptx:notes:all'], a.api.generation);
  const entries = a.api.parseZipDirectory(cleaned);
  assert.equal(entries.has(privateMedia), false, 'orphan media from the note must be removed');
  assert.equal(entries.has(sharedMedia), true, 'media still used on a slide must not be removed');
  const after = await a.api.inspectOfficeFile(a.file('cleaned.pptx', cleaned), a.api.generation, false);
  a.api.validateCleanupReinspection(before, after, ['pptx:notes:all']);
});

test('bounded decompression stops expansion before building a large buffer', async t => {
  const a = app(); t.after(a.close);
  const compressed = new Uint8Array(deflateRawSync(Buffer.alloc(4096, 65)));
  await assert.rejects(a.api.inflateRaw(compressed, 4096, 128), error => error.code === 'tooLarge');
});

test('ZIP entry CRC corruption is rejected and the Office inspection becomes partial', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'clean.docx');
  const zip = makeZip(parts);
  const entries = a.api.parseZipDirectory(zip);
  const entry = entries.get('word/document.xml'); assert.ok(entry);
  let offset = entries.zipMeta.centralOffset;
  while (offset < entries.zipMeta.eocdOffset) {
    const length = zip.readUInt16LE(offset + 28);
    const name = zip.subarray(offset + 46, offset + 46 + length).toString('utf8');
    if (name === entry.name) break;
    offset += 46 + length + zip.readUInt16LE(offset + 30) + zip.readUInt16LE(offset + 32);
  }
  assert.ok(offset < entries.zipMeta.eocdOffset);
  zip.writeUInt32LE(0, offset + 16);
  await assert.rejects(a.api.readZipEntry(zip, a.api.parseZipDirectory(zip).get(entry.name)), error => error.code === 'broken');
  const inspected = await a.api.inspectOfficeFile(a.file('crc-invalid.docx', zip), a.api.generation, false);
  assert.ok(inspected.package.partialFailures.some(failure => failure.part === entry.name));
  assert.ok(inspected.package.cleanupBlockedReasons.includes('partial'));
});

test('View findings scrolls to actual XLSX findings rather than empty metadata', async t => {
  const a = app(); t.after(a.close);
  const result = await a.api.inspectOfficeFile(a.file('hidden-sheet.xlsx'), a.api.generation, false);
  assert.ok(result.xlsx.hiddenSheets.length > 0);
  result.core = {}; result.extended = {}; result.custom = [];
  a.api.setInspection(result);
  let target = '';
  a.w.document.getElementById('reviewSection').scrollIntoView = () => { target = 'review'; };
  a.w.document.getElementById('xlsxSection').scrollIntoView = () => { target = 'xlsx'; };
  a.w.document.getElementById('jumpToFindingsButton').click();
  assert.equal(target, 'xlsx');
});


test('ZIP rejects a local method mismatch and an oversized declared entry', async t => {
  const a = app(); t.after(a.close);
  const parts = new Map([['sample.xml', Buffer.from('<sample/>')]]);
  const mismatch = makeZip(parts);
  mismatch.writeUInt16LE(8, 8); // The central directory still declares method 0.
  const entry = a.api.parseZipDirectory(mismatch).get('sample.xml');
  await assert.rejects(a.api.readZipEntry(mismatch, entry), error => error.code === 'broken');

  const huge = makeZip(parts);
  const index = huge.readUInt32LE(huge.length - 22 + 16);
  huge.writeUInt32LE(128 * 1024 * 1024 + 1, index + 24);
  const hugeEntry = a.api.parseZipDirectory(huge).get('sample.xml');
  await assert.rejects(a.api.readZipEntry(huge, hugeEntry), error => error.code === 'tooLarge');
});


test('PowerPoint geometry-only note shapes are not mistaken for empty placeholders', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'speaker-notes.pptx');
  const original = await a.api.inspectOfficeFile(a.file('original.pptx', makeZip(parts)), a.api.generation, false);
  const part = original.pptx.notes[0].part;
  let xml = parts.get(part).toString('utf8').replace(/(<(?:\w+:)?t>)[\s\S]*?(<\/(?:\w+:)?t>)/g, '$1$2');
  const spTree = xml.match(/<\/((?:\w+:)?)spTree>/); assert.ok(spTree);
  xml = xml.replace(spTree[0], '<' + spTree[1] + 'sp><' + spTree[1] + 'spPr/></' + spTree[1] + 'sp>' + spTree[0]);
  putText(parts, part, xml);
  const report = await a.api.inspectOfficeFile(a.file('shape-only-note.pptx', makeZip(parts)), a.api.generation, false);
  assert.ok(report.pptx.notes.some(note => note.part === part && note.text === ''));
});

test('Word document-wide hidden default style respects direct reveal formatting', async t => {
  const a = app(); t.after(a.close);
  const parts = await fixtureParts(a, 'clean.docx');
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  putText(parts, 'word/styles.xml', '<?xml version="1.0"?><w:styles xmlns:w="' + ns + '"><w:docDefaults><w:rPrDefault><w:rPr><w:vanish/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>');
  const xml = parts.get('word/document.xml').toString('utf8');
  const paragraph = '<w:p xmlns:w="' + ns + '"><w:r><w:t>HIDDEN_BY_DEFAULT</w:t></w:r>' +
    '<w:r><w:rPr><w:vanish w:val="0"/></w:rPr><w:t>VISIBLE_BY_OVERRIDE</w:t></w:r></w:p>';
  putText(parts, 'word/document.xml', xml.replace(/<\/(?:\w+:)?body>/, paragraph + '$&'));
  const result = await a.api.inspectOfficeFile(a.file('default-hidden.docx', makeZip(parts)), a.api.generation, false);
  const hidden = result.docx.hiddenText.map(item => item.text).join('\n');
  assert.match(hidden, /HIDDEN_BY_DEFAULT/);
  assert.doesNotMatch(hidden, /VISIBLE_BY_OVERRIDE/);
});
