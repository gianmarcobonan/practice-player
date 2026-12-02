'use strict';

const { app, BrowserWindow, ipcMain, dialog, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { decodeToPcm, hasVideoStream } = require('./services/decode');
const youtube = require('./services/youtube');
const separate = require('./services/separate');
const models = require('./services/models');
const project = require('./services/project');
const stemsPack = require('./services/stems-pack');
const updater = require('./services/updater');
const { dataDir, ffmpegPath } = require('./paths');

function cacheKeyFor(filePath) {
  const st = fs.statSync(filePath);
  return crypto.createHash('sha1')
    .update(`${filePath}|${st.size}|${Math.round(st.mtimeMs)}`)
    .digest('hex').slice(0, 16);
}

// Content hash of the media bytes. Unlike cacheKeyFor (path+mtime), this is the
// SAME for a file and any identical copy — e.g. the original song and the media
// re-extracted from a .ppx. Used to key the stem cache so reopening a project
// reuses the stems already separated (no re-separation), and so export finds them.
// Memoized per path+size+mtime: hashing a large video takes seconds and is
// needed several times per load/save.
const contentKeys = new Map();
async function contentKeyFor(filePath) {
  const st = await fs.promises.stat(filePath);
  const id = `${filePath}|${st.size}|${st.mtimeMs}`;
  if (!contentKeys.has(id)) {
    contentKeys.set(id, new Promise((resolve, reject) => {
      const h = crypto.createHash('sha1');
      const s = fs.createReadStream(filePath);
      s.on('data', (d) => h.update(d));
      s.on('end', () => resolve(h.digest('hex').slice(0, 16)));
      s.on('error', reject);
    }).catch((e) => { contentKeys.delete(id); throw e; }));
  }
  return contentKeys.get(id);
}

// The stem cache is keyed by media content AND model id (different models give
// different stems, so they must not collide).
async function stemCacheDir(filePath, modelId) {
  return path.join(dataDir(), 'cache', 'stems', (await contentKeyFor(filePath)) + '_' + modelId);
}

// Chord analysis cache: one small JSON per media content hash. Same content
// (song file or media re-extracted from a .ppx) reuses the same file.
async function chordsCachePath(filePath) {
  const dir = path.join(dataDir(), 'cache', 'chords');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, (await contentKeyFor(filePath)) + '.json');
}

// shortcut: age-only prune (unused for 60 days), no size cap; add a cap if disks still fill up.
// Stem caches (~500 MB per song) and media extracted from .ppx files are
// rebuilt on demand, so deleting old ones loses nothing. Downloads are left alone.
const CACHE_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;
async function pruneOldCache() {
  for (const root of [path.join(dataDir(), 'cache', 'stems'), path.join(dataDir(), 'projects')]) {
    let names = [];
    try { names = await fs.promises.readdir(root); } catch { continue; }
    for (const n of names) {
      const d = path.join(root, n);
      try {
        if (Date.now() - (await fs.promises.stat(d)).mtimeMs > CACHE_MAX_AGE_MS) {
          await fs.promises.rm(d, { recursive: true, force: true });
        }
      } catch { /* in use or gone — skip */ }
    }
  }
}

// Mark a cache folder as just used, so pruneOldCache keeps it.
function touchDir(d) {
  try { const now = new Date(); fs.utimesSync(d, now, now); } catch {}
}

function readChordsCache(cachePath) {
  try {
    if (!fs.existsSync(cachePath)) return null;
    return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
  } catch { return null; }
}

// Read the separated stems from the cache and encode each to Opus, ready to be
// embedded in a .ppx. Returns null if this media has no (complete) stem cache.
async function packStemsFromCache(mediaPath, modelId, onProgress) {
  const cacheDir = await stemCacheDir(mediaPath, modelId);
  const metaPath = path.join(cacheDir, 'meta.json');
  if (!fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const sources = meta.sources || [];
  const blobs = [];
  for (let i = 0; i < sources.length; i++) {
    const f32 = path.join(cacheDir, `${sources[i]}.f32`);
    if (!fs.existsSync(f32)) return null; // incomplete cache — don't embed a partial set
    if (onProgress) onProgress({ step: i + 1, total: sources.length });
    blobs.push({ name: sources[i], buffer: await stemsPack.encodeOpus(ffmpegPath(), f32) });
  }
  return { codec: 'opus', model: modelId, sources, total: meta.total, sr: meta.sr, blobs };
}

// Decode stems embedded in a .ppx back into the stem cache, so the normal
// separation flow finds them (instant) instead of re-running the model.
// The .ppx header may come from someone else: the model id and stem names are
// checked against the known model so they can never become paths outside the cache.
async function unpackStemsToCache(mediaPath, stems, onProgress) {
  const model = models.getModel(stems.model);
  const cacheDir = await stemCacheDir(mediaPath, model.id);
  if (separate.readCache(cacheDir)) return; // already present
  const sources = (stems.sources || []).filter((s) => model.sources.includes(s));
  const blobs = stems.blobs.filter((b) => sources.includes(b.name));
  if (!Number.isInteger(stems.total) || stems.total <= 0 || !blobs.length || blobs.length !== sources.length) throw new Error('stem del progetto non validi');
  fs.mkdirSync(cacheDir, { recursive: true });
  const bytes = stems.total * 2 * 4; // interleaved stereo f32
  for (let bi = 0; bi < blobs.length; bi++) {
    const blob = blobs[bi];
    if (onProgress) onProgress({ step: bi + 1, total: blobs.length });
    let f32 = await stemsPack.decodeOpus(ffmpegPath(), blob.buffer);
    // Opus resampling can drift by a few samples — force exactly `total` frames.
    if (f32.length > bytes) f32 = f32.subarray(0, bytes);
    else if (f32.length < bytes) { const b = Buffer.alloc(bytes); f32.copy(b); f32 = b; }
    fs.writeFileSync(path.join(cacheDir, `${blob.name}.f32`), f32);
  }
  fs.writeFileSync(path.join(cacheDir, 'meta.json'),
    JSON.stringify({ total: stems.total, sr: stems.sr, sources }));
}

// Extract a real file path from an argv array (used for the .ppx file
// association, drag-onto-icon, and command-line auto-load/testing).
function fileArgFrom(argv, skip) {
  for (const a of argv.slice(skip)) {
    if (a && !a.startsWith('-') && fs.existsSync(a) && fs.statSync(a).isFile()) return a;
  }
  return null;
}

// This process's launch argument (exe is argv[0] when packaged, node+script in dev).
function fileArg() {
  return fileArgFrom(process.argv, app.isPackaged ? 1 : 2);
}

// --- Basic IPC ---
ipcMain.handle('app:version', () => ({
  app: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node
}));

// --- Audio loading ---
const AUDIO_EXTS = ['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'opus', 'wma', 'aiff'];
const VIDEO_EXTS = ['mp4', 'webm', 'mkv', 'mov', 'avi', 'm4v'];
const MEDIA_EXTS = [...AUDIO_EXTS, ...VIDEO_EXTS];

ipcMain.handle('audio:openDialog', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Apri un brano o un video',
    properties: ['openFile'],
    filters: [
      { name: 'Audio e video', extensions: MEDIA_EXTS },
      { name: 'Tutti i file', extensions: ['*'] }
    ]
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

// Rubber Band wasm bytes for the AudioWorklet (avoids file:// fetch/CSP issues).
ipcMain.handle('engine:wasm', async () => {
  const p = path.join(__dirname, '..', 'renderer', 'dist', 'rubberband.wasm');
  return fs.readFileSync(p);
});

// --- Per-song settings ---
function settingsDir() {
  const d = path.join(dataDir(), 'settings');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
ipcMain.handle('settings:get', (_e, filePath) => {
  try {
    const f = path.join(settingsDir(), cacheKeyFor(filePath) + '.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  } catch { return null; }
});
ipcMain.handle('settings:set', (_e, filePath, data) => {
  try {
    fs.writeFileSync(path.join(settingsDir(), cacheKeyFor(filePath) + '.json'), JSON.stringify(data));
    return true;
  } catch { return false; }
});

// Run heavy work (separation, chord analysis, export) in a utilityProcess so it
// never blocks the main process. One job message in; progress is forwarded and
// the promise resolves with the worker's final 'done' message.
function runWorker(script, job, onProgress) {
  return new Promise((resolve, reject) => {
    const child = utilityProcess.fork(path.join(__dirname, script));
    let settled = false;
    const finish = (fn, arg) => { if (settled) return; settled = true; try { child.kill(); } catch {} fn(arg); };
    child.on('message', (msg) => {
      if (!msg) return;
      if (msg.type === 'progress') onProgress(msg.payload);
      else if (msg.type === 'done') finish(resolve, msg);
      else if (msg.type === 'error') finish(reject, new Error(msg.message || `${script} fallito`));
    });
    child.on('exit', (code) => { if (!settled) finish(reject, new Error(`${script} terminato (codice ${code})`)); });
    child.postMessage(job);
  });
}

ipcMain.handle('models:list', () => models.publicList());

// --- Chord + key detection ---
// Cached by media content hash so re-loads and .ppx re-opens are instant.

ipcMain.handle('chords:analyze', async (evt, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) throw new Error('Nessun file da analizzare.');
  const cachePath = await chordsCachePath(filePath);
  const cached = readChordsCache(cachePath);
  if (cached && cached.chords && cached.key) return cached;

  const { result } = await runWorker('chords-worker.js',
    { filePath, ffmpegPath: ffmpegPath() },
    (p) => evt.sender.send('chords:progress', p)
  );
  try { fs.writeFileSync(cachePath, JSON.stringify(result)); } catch (e) { console.error('CHORDS_CACHE_WRITE_ERROR', e); }
  return result;
});

ipcMain.handle('stem:separate', async (evt, filePath, modelId) => {
  const model = models.getModel(modelId);
  const modelDir = path.join(dataDir(), 'models', model.id);
  const cacheDir = await stemCacheDir(filePath, model.id);

  if (!separate.readCache(cacheDir)) {
    await runWorker('separate-worker.js',
      { filePath, ffmpegPath: ffmpegPath(), modelDir, cacheDir, model },
      (p) => evt.sender.send('stem:progress', p)
    );
  }

  const cached = separate.readCache(cacheDir);
  touchDir(cacheDir);
  return { sources: cached.sources, total: cached.total, sampleRate: cached.sr, stems: cached.stems, model: model.id };
});

// --- Single-file project (.ppx): media + settings bundled together ---
ipcMain.handle('project:save', async (evt, mediaPath, settings, suggestedName, targetPath, includeStems, modelId) => {
  if (!mediaPath || !fs.existsSync(mediaPath)) throw new Error('Nessun brano da salvare.');
  // Overwrite the open project directly when a target path is given; otherwise
  // prompt for a location ("Salva con nome" / first save of a new project).
  let dest = targetPath;
  if (!dest) {
    const base = (suggestedName || 'progetto').replace(/[\\/:*?"<>|]+/g, '_');
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Salva progetto',
      defaultPath: base + '.ppx',
      filters: [{ name: 'Progetto Practice Player', extensions: ['ppx'] }]
    });
    if (res.canceled || !res.filePath) return null;
    dest = res.filePath;
  }
  // Embed the separated stems (Opus) so the project is fully portable.
  const stemPack = includeStems
    ? await packStemsFromCache(mediaPath, modelId || models.DEFAULT_MODEL,
        (p) => evt.sender.send('project:progress', { phase: 'save', ...p }))
    : null;
  // Bundle the chord/key analysis too if we already have it cached (small JSON,
  // no worker run needed at save time).
  let chordsData = null;
  try { chordsData = readChordsCache(await chordsCachePath(mediaPath)); } catch {}
  evt.sender.send('project:progress', { phase: 'save', writing: true });
  await project.save(mediaPath, settings, dest, stemPack, chordsData);
  return dest;
});

ipcMain.handle('project:open', async (evt, ppxPath) => {
  let p = ppxPath;
  if (!p) {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Apri progetto',
      properties: ['openFile'],
      filters: [{ name: 'Progetto Practice Player', extensions: ['ppx'] }]
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    p = res.filePaths[0];
  }
  const { mediaPath, settings, stems, chords: embeddedChords } = await project.load(p, path.join(dataDir(), 'projects'));
  touchDir(path.dirname(mediaPath));
  // Restore embedded stems into the cache so opening the project loads them
  // instantly (no re-separation), on this or any other machine.
  if (stems) {
    try { await unpackStemsToCache(mediaPath, stems, (pr) => evt.sender.send('project:progress', { phase: 'open', ...pr })); }
    catch (e) { console.error('STEM_UNPACK_ERROR', e); }
  }
  // Restore the embedded chord analysis into the cache too, so the renderer's
  // automatic analyze call finds it instantly instead of re-running the worker.
  if (embeddedChords && embeddedChords.chords && embeddedChords.key) {
    try { fs.writeFileSync(await chordsCachePath(mediaPath), JSON.stringify(embeddedChords)); }
    catch (e) { console.error('CHORDS_UNPACK_ERROR', e); }
  }
  return { mediaPath, settings, projectPath: p, hasStems: !!stems, stemModel: stems ? models.getModel(stems.model).id : null };
});

// --- Export processed audio / audio+video ---

ipcMain.handle('export:render', async (evt, opts) => {
  const { filePath, mode, settings, useStems, suggestedName, modelId } = opts;
  if (!filePath || !fs.existsSync(filePath)) throw new Error('Nessun brano caricato.');
  const isVideo = mode === 'video';
  const ext = isVideo ? 'mp4' : 'mp3';
  const base = (suggestedName || 'export').replace(/[\\/:*?"<>|]+/g, '_');
  const res = await dialog.showSaveDialog(mainWindow, {
    title: isVideo ? 'Esporta audio + video' : 'Esporta audio (MP3)',
    defaultPath: `${base} (modificato).${ext}`,
    filters: [{ name: isVideo ? 'Video MP4' : 'Audio MP3', extensions: [ext] }]
  });
  if (res.canceled || !res.filePath) return null;

  const cacheDir = await stemCacheDir(filePath, modelId || models.DEFAULT_MODEL);
  await runWorker('export-worker.js', {
    filePath,
    ffmpegPath: ffmpegPath(),
    wasmPath: path.join(__dirname, '..', 'renderer', 'dist', 'rubberband.wasm'),
    cacheDir,
    useStems: !!useStems,
    settings,
    mode,
    outPath: res.filePath,
    tmpDir: path.join(dataDir(), 'tmp')
  }, (p) => evt.sender.send('export:progress', p));
  return res.filePath;
});

ipcMain.handle('youtube:search', async (_evt, query) => {
  if (!query || !query.trim()) return [];
  return youtube.search(query.trim(), 8);
});

ipcMain.handle('youtube:streamUrl', async (_evt, url) => youtube.streamUrl(url));

ipcMain.handle('youtube:download', async (evt, url, opts) => {
  const mode = opts && opts.video ? 'video' : 'audio';
  return youtube.download(url, mode, (p) => {
    evt.sender.send('youtube:progress', p);
  });
});

ipcMain.handle('audio:decode', async (_evt, filePath) => {
  const { sampleRate, channels, frames, interleaved } = await decodeToPcm(filePath);
  // Detect a real video stream (extension is unreliable: audio-only YouTube
  // downloads can be .webm with no video).
  const isVideo = await hasVideoStream(filePath);
  return {
    name: path.basename(filePath),
    filePath,
    // file:// URL for the <video> element (handles spaces/brackets in the name).
    fileUrl: pathToFileURL(filePath).href,
    isVideo,
    sampleRate,
    channels,
    frames,
    duration: frames / sampleRate,
    // Transfer the underlying buffer to avoid a structured-clone copy.
    interleaved
  };
});

// Keep a reference so the window isn't garbage collected.
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: '#16181d',
    title: 'Practice Player',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // AudioWorklet + WASM need these standard defaults; nothing extra required.
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // Forward renderer console to the main stdout (useful for headless testing).
  mainWindow.webContents.on('console-message', (_e, level, message) => {
    process.stdout.write(`[renderer] ${message}\n`);
  });

  // Auto-load a file passed on the command line once the page is ready.
  mainWindow.webContents.on('did-finish-load', () => {
    const f = fileArg();
    if (f) mainWindow.webContents.send('app:autoload', {
      filePath: f,
      autoplay: !!process.env.PP_AUTOTEST,
      separate: !!process.env.PP_AUTOTEST_STEM,
      looptest: !!process.env.PP_AUTOTEST_LOOP,
      metrotest: !!process.env.PP_AUTOTEST_METRO
    });
  });

  // Resource-saturation indicator: sample the app's total CPU across all its
  // processes (main + renderer + audio service + any utility processes) once a
  // second and push it to the renderer. percentCPUUsage is per-core, so divide
  // by the core count to get a 0–100% share of the whole machine.
  const cores = Math.max(1, os.cpus().length);
  const cpuTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const metrics = app.getAppMetrics();
      let sum = 0;
      for (const m of metrics) sum += (m.cpu && m.cpu.percentCPUUsage) || 0;
      const pct = Math.max(0, Math.min(100, Math.round(sum / cores)));
      mainWindow.webContents.send('perf:cpu', { pct, cores });
    } catch { /* metrics unavailable — skip this tick */ }
  }, 1000);

  mainWindow.on('closed', () => {
    clearInterval(cpuTimer);
    mainWindow = null;
  });
}

// Single instance: double-clicking a .ppx while the app is already open should
// focus the existing window and load that file, not spawn a second copy.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    const f = fileArgFrom(argv, 1); // second instance is always the packaged exe
    if (f) mainWindow.webContents.send('app:autoload', { filePath: f });
  });

  app.whenReady().then(() => {
    createWindow();
    updater.initAutoUpdate(() => mainWindow);
    // YouTube cambia gli extractor spesso: aggiorna yt-dlp in background
    // (copia scrivibile in data/) così i download non restano fermi a una
    // versione bundled vecchia tra un rilascio e l'altro dell'app.
    youtube.maybeUpdateYtDlp().catch(() => {});
    pruneOldCache().catch(() => {});

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

// Renderer asks to restart into the freshly downloaded update.
ipcMain.handle('update:install', () => updater.installUpdate());
// Update panel: current version + whether self-update is available in this build.
ipcMain.handle('update:info', () => ({
  version: app.getVersion(),
  supported: updater.isSupported(),
  portable: updater.isPortableBuild()
}));
// Manual "check for updates" trigger.
ipcMain.handle('update:check', () => updater.checkForUpdates());

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
