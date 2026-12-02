'use strict';

// Single-file project format (.ppx): bundles the original media (audio OR
// audio+video — for a video project the media IS the whole video), the per-song
// settings, (optionally) the separated stems compressed as Opus, and (optionally)
// the chord/key analysis, so one file restores the whole practice setup on any
// machine. Self-contained — no external zip dependency; media is streamed in/out
// to stay memory-light.
//
// Layout:
//   [0..4)            magic  "PPX1"
//   [4..8)            uint32 LE  header JSON length (H)
//   [8..8+H)          header JSON (utf8):
//                       { v, media:{ name, size }, settings,
//                         stems?: { codec, sources[], total, sr, blobs:[{name,size}] },
//                         chords?: { key, chords } }
//   [8+H .. +media)   raw media bytes (exactly media.size)
//   [ .. EOF)         stem blobs, concatenated in `stems.blobs` order
//
// Version: v3 adds `chords` in the header (a few KB of JSON). v2 files still
// read fine — the field is simply absent.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

const MAGIC = 'PPX1';

// Write mediaPath + settings (+ optional stemPack) (+ optional chords) into a
// single .ppx at outPath.
// stemPack: { codec, sources[], total, sr, blobs:[{ name, buffer }] } | null.
// chords:   { key, chords } | null  (the raw output of chords.analyze).
async function save(mediaPath, settings, outPath, stemPack, chords) {
  const stat = fs.statSync(mediaPath);
  const stems = stemPack ? {
    codec: stemPack.codec,
    model: stemPack.model,
    sources: stemPack.sources,
    total: stemPack.total,
    sr: stemPack.sr,
    blobs: stemPack.blobs.map((b) => ({ name: b.name, size: b.buffer.length }))
  } : null;

  const header = Buffer.from(JSON.stringify({
    v: 3,
    media: { name: path.basename(mediaPath), size: stat.size },
    settings: settings || {},
    stems,
    chords: chords || null
  }), 'utf8');

  const head = Buffer.alloc(8);
  head.write(MAGIC, 0, 'ascii');
  head.writeUInt32LE(header.length, 4);

  const tmp = outPath + '.part';
  try {
    // One pipeline: backpressure + error handling for the whole write (a disk-full
    // error used to be an uncaught exception in the main process).
    await pipeline(async function* () {
      yield head;
      yield header;
      for await (const c of fs.createReadStream(mediaPath)) yield c;
      if (stemPack) for (const b of stemPack.blobs) yield b.buffer;
    }, fs.createWriteStream(tmp));
    fs.renameSync(tmp, outPath);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch {}
    throw e;
  }
  return outPath;
}

// Read header (magic + JSON) from the start of a .ppx file.
function readHeader(ppxPath) {
  const fd = fs.openSync(ppxPath, 'r');
  try {
    const head = Buffer.alloc(8);
    fs.readSync(fd, head, 0, 8, 0);
    if (head.toString('ascii', 0, 4) !== MAGIC) {
      throw new Error('File di progetto non valido (intestazione mancante).');
    }
    const headerLen = head.readUInt32LE(4);
    if (8 + headerLen > fs.fstatSync(fd).size) throw new Error('File di progetto non valido (intestazione troncata).');
    const hbuf = Buffer.alloc(headerLen);
    fs.readSync(fd, hbuf, 0, headerLen, 8);
    const meta = JSON.parse(hbuf.toString('utf8'));
    return { meta, mediaOffset: 8 + headerLen };
  } finally {
    fs.closeSync(fd);
  }
}

// Extract the media to a stable folder under extractRoot and return its path +
// settings. The same .ppx path always extracts to the same folder (keyed by path
// only: keying by mtime left a full media copy behind after every save).
async function load(ppxPath, extractRoot) {
  const { meta, mediaOffset } = readHeader(ppxPath);
  const st = fs.statSync(ppxPath);
  const key = crypto.createHash('sha1').update(path.resolve(ppxPath)).digest('hex').slice(0, 16);

  const dir = path.join(extractRoot, key);
  fs.mkdirSync(dir, { recursive: true });
  // The header comes from a possibly foreign file: never let its name leave `dir`.
  const name = path.basename(String((meta.media && meta.media.name) || ''));
  if (!name || name === '.' || name === '..') throw new Error('File di progetto non valido (nome media).');
  const mediaPath = path.join(dir, name);

  // Re-extract if missing, the wrong size, or older than the .ppx (re-saved).
  // Read exactly media.size bytes (the stem blobs follow and must not leak in).
  let ok = false;
  try {
    const ms = fs.statSync(mediaPath);
    ok = ms.size === meta.media.size && ms.mtimeMs >= st.mtimeMs;
  } catch { /* missing */ }
  if (!ok) {
    const tmp = mediaPath + '.part';
    await pipeline(
      fs.createReadStream(ppxPath, { start: mediaOffset, end: mediaOffset + meta.media.size - 1 }),
      fs.createWriteStream(tmp)
    );
    fs.renameSync(tmp, mediaPath);
  }

  // Read the embedded stem blobs (v2), if present.
  let stems = null;
  if (meta.stems && Array.isArray(meta.stems.blobs) && meta.stems.blobs.length) {
    const fd = fs.openSync(ppxPath, 'r');
    try {
      let offset = mediaOffset + meta.media.size;
      const blobs = [];
      for (const b of meta.stems.blobs) {
        const buf = Buffer.alloc(b.size);
        fs.readSync(fd, buf, 0, b.size, offset);
        blobs.push({ name: b.name, buffer: buf });
        offset += b.size;
      }
      stems = { codec: meta.stems.codec, model: meta.stems.model, sources: meta.stems.sources, total: meta.stems.total, sr: meta.stems.sr, blobs };
    } finally {
      fs.closeSync(fd);
    }
  }

  return {
    mediaPath,
    settings: meta.settings || {},
    name,
    stems,
    chords: meta.chords || null
  };
}

module.exports = { save, load };
