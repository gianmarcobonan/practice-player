// .ppx format check (no Electron): save -> load round trip keeps media and stem
// bytes exact, re-saving reuses one extraction folder, and a header whose media
// name tries to escape the extraction folder is neutralised.
//   node scripts/test-project.cjs
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const project = require('../src/main/services/project');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ppx-test-'));
  const extract = path.join(tmp, 'extract');
  const media = path.join(tmp, 'song.mp3');
  const mediaBytes = Buffer.from(Array.from({ length: 300000 }, (_, i) => i % 251));
  fs.writeFileSync(media, mediaBytes);
  const stem = (n) => ({ name: n, buffer: Buffer.alloc(1000 + n.length, n) });
  const stemPack = { codec: 'opus', model: 'karaoke', sources: ['vocals', 'instrumental'], total: 10, sr: 44100, blobs: [stem('vocals'), stem('instrumental')] };
  const ppx = path.join(tmp, 'p.ppx');

  await project.save(media, { speedPct: 80 }, ppx, stemPack, { key: 'C', chords: [] });
  const a = await project.load(ppx, extract);
  assert.deepStrictEqual(fs.readFileSync(a.mediaPath), mediaBytes, 'media bytes');
  assert.strictEqual(a.settings.speedPct, 80);
  assert.strictEqual(a.chords.key, 'C');
  assert.deepStrictEqual(a.stems.blobs.map((b) => b.buffer), stemPack.blobs.map((b) => b.buffer), 'stem bytes');
  assert.ok(!fs.existsSync(ppx + '.part'), 'no leftover .part');

  // Re-save (new mtime) must reuse the same extraction folder, not add a copy.
  await new Promise((r) => setTimeout(r, 20));
  await project.save(media, { speedPct: 90 }, ppx, null, null);
  const b = await project.load(ppx, extract);
  assert.strictEqual(b.mediaPath, a.mediaPath);
  assert.strictEqual(b.settings.speedPct, 90);
  assert.strictEqual(b.stems, null);
  assert.strictEqual(fs.readdirSync(extract).length, 1, 'one extraction folder');

  // Hostile header: media name with ../ must stay inside the extraction folder.
  const header = Buffer.from(JSON.stringify({ v: 3, media: { name: '../../evil.txt', size: 3 }, settings: {} }));
  const head = Buffer.alloc(8); head.write('PPX1', 0, 'ascii'); head.writeUInt32LE(header.length, 4);
  const evil = path.join(tmp, 'evil.ppx');
  fs.writeFileSync(evil, Buffer.concat([head, header, Buffer.from('abc')]));
  const c = await project.load(evil, extract);
  assert.ok(path.resolve(c.mediaPath).startsWith(path.resolve(extract) + path.sep), 'stays in extract dir');
  assert.ok(!fs.existsSync(path.join(tmp, 'evil.txt')) && !fs.existsSync(path.join(os.tmpdir(), 'evil.txt')));

  // Truncated header is rejected.
  const bad = path.join(tmp, 'bad.ppx');
  const h2 = Buffer.alloc(8); h2.write('PPX1', 0, 'ascii'); h2.writeUInt32LE(1e6, 4);
  fs.writeFileSync(bad, h2);
  await assert.rejects(project.load(bad, extract));

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('PPX_TEST ok');
})().catch((e) => { console.error(e); process.exit(1); });
