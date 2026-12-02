'use strict';

const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const https = require('https');
const {
  ytDlpPath, bundledYtDlpPath, userYtDlpPath, ffmpegPath, dataDir
} = require('../paths');

function downloadsDir() {
  const d = path.join(dataDir(), 'downloads');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function extractVideoId(url) {
  const m = String(url || '').match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Fallback per ritrovare il file scaricato quando il path stampato da yt-dlp
// non è utilizzabile (mismatch di normalizzazione Unicode, encoding, ecc.).
// Il template -o inserisce sempre "[videoId]" nel nome, quindi cerchiamo il
// file piu' recente in downloads/ che contiene quel marker.
function findByVideoId(dir, videoId) {
  if (!videoId) return null;
  try {
    const marker = `[${videoId}].`;
    const files = fs.readdirSync(dir)
      .filter((f) => f.includes(marker))
      .map((f) => {
        const p = path.join(dir, f);
        try { return { p, mtime: fs.statSync(p).mtimeMs }; } catch { return null; }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtime - a.mtime);
    return files.length ? files[0].p : null;
  } catch { return null; }
}

// YouTube (ago 2026) ha rotto il client `android_vr` con un esperimento SABR:
// yt-dlp elenca i formati ma il download dei media torna HTTP 403. Le yt-dlp
// < 2026.08.19 lo tengono ancora tra i default, e `bestaudio` sceglie proprio
// quel client. Lo escludiamo e aggiungiamo `android` (format 18) come rete di
// sicurezza. Sulle yt-dlp nuove i client default (visionos, …) restano e
// vincono comunque come qualità.
const YT_CLIENT_ARGS = ['--extractor-args', 'youtube:player_client=default,-android_vr,android'];
const YT_CLIENT_FALLBACK = ['--extractor-args', 'youtube:player_client=android'];

const UPDATE_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const officialYtDlpUrl = () => process.platform === 'win32'
  ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
  : process.platform === 'darwin'
    ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos'
    : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux';

function updateStampPath() {
  return path.join(dataDir(), 'bin', 'ytdlp-last-update');
}

function parseVer(s) {
  const m = String(s || '').match(/(\d{4})\.(\d{2})\.(\d{2})/);
  if (!m) return 0;
  return (Number(m[1]) * 10000) + (Number(m[2]) * 100) + Number(m[3]);
}

function spawnOnce(bin, args, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawn(bin, args, { windowsHide: true });
    let stdout = '', stderr = '';
    const finish = (status) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    };
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish(-1);
    }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      stderr += String((err && err.message) || err || '');
      finish(-1);
    });
    child.on('close', (code) => finish(code));
  });
}

function ytdlpVersion(bin) {
  try {
    const r = spawnSync(bin, ['--version'], {
      encoding: 'utf8', timeout: 15000, windowsHide: true
    });
    if (r.status !== 0) return '';
    return String(r.stdout || '').trim().split(/\r?\n/)[0] || '';
  } catch {
    return '';
  }
}

function findOnPath(name) {
  try {
    const cmd = process.platform === 'win32' ? `where ${name}` : `command -v ${name}`;
    const r = spawnSync(cmd, {
      encoding: 'utf8', timeout: 3000, windowsHide: true, shell: true
    });
    if (r.status !== 0) return null;
    const line = String(r.stdout || '').trim().split(/\r?\n/).find(Boolean);
    return line || null;
  } catch {
    return null;
  }
}

let cachedJsArgs = null;
function jsRuntimeArgs() {
  if (cachedJsArgs) return cachedJsArgs;
  const deno = findOnPath('deno');
  if (deno) {
    cachedJsArgs = ['--js-runtimes', `deno:${deno}`];
    return cachedJsArgs;
  }
  const node = findOnPath('node');
  if (node) {
    try {
      const r = spawnSync(node, ['-v'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
      const major = parseInt(String(r.stdout || '').replace(/^v/, ''), 10);
      if (major >= 22) {
        cachedJsArgs = ['--js-runtimes', `node:${node}`];
        return cachedJsArgs;
      }
    } catch { /* ignore */ }
  }
  cachedJsArgs = [];
  return cachedJsArgs;
}

function chmodIfNeeded(p) {
  if (process.platform !== 'win32') {
    try { fs.chmodSync(p, 0o755); } catch { /* ignore */ }
  }
}

function httpsGetFile(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'PracticePlayer' },
      timeout: 120000
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (redirects >= 8) return reject(new Error('troppi redirect'));
        return httpsGetFile(res.headers.location, dest, redirects + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const tmp = dest + '.part';
      const out = fs.createWriteStream(tmp);
      res.pipe(out);
      out.on('finish', () => {
        out.close(() => {
          try { fs.renameSync(tmp, dest); } catch {
            fs.copyFileSync(tmp, dest);
            try { fs.unlinkSync(tmp); } catch { /* ignore */ }
          }
          resolve(dest);
        });
      });
      out.on('error', reject);
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout download yt-dlp')); });
  });
}

// The version check spawns yt-dlp twice synchronously (~1 s each, blocking the
// main process), so do it once per run.
let userCopyReady = false;
function ensureUserCopy() {
  if (userCopyReady && fs.existsSync(userYtDlpPath())) return userYtDlpPath();
  const bundled = bundledYtDlpPath();
  const user = userYtDlpPath();
  fs.mkdirSync(path.dirname(user), { recursive: true });
  const bundledOk = fs.existsSync(bundled);
  if (!bundledOk && !fs.existsSync(user)) {
    throw new Error('yt-dlp non trovato. In sviluppo esegui: npm run fetch-binaries');
  }
  if (!bundledOk) return user;

  let needCopy = !fs.existsSync(user);
  if (!needCopy) {
    const uv = parseVer(ytdlpVersion(user));
    const bv = parseVer(ytdlpVersion(bundled));
    if (!uv || bv > uv) needCopy = true;
  }
  if (needCopy) {
    fs.copyFileSync(bundled, user);
    chmodIfNeeded(user);
  }
  userCopyReady = true;
  return user;
}

async function downloadOfficialYtDlp(dest) {
  const tmp = dest + '.new';
  await httpsGetFile(officialYtDlpUrl(), tmp);
  chmodIfNeeded(tmp);
  try { fs.renameSync(tmp, dest); } catch {
    fs.copyFileSync(tmp, dest);
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
  chmodIfNeeded(dest);
}

let updatePromise = null;

function isUpdateFresh() {
  try {
    return (Date.now() - fs.statSync(updateStampPath()).mtimeMs) < UPDATE_MAX_AGE_MS;
  } catch {
    return false;
  }
}

function touchUpdateStamp() {
  try {
    fs.mkdirSync(path.dirname(updateStampPath()), { recursive: true });
    fs.writeFileSync(updateStampPath(), String(Date.now()));
  } catch { /* ignore */ }
}

// Copy bundled yt-dlp into the writable data dir and pull the latest GitHub
// release at most every 12 hours. YouTube breaks extractors between app
// releases; this is how installed copies keep working without a new installer.
// Must stay async (no spawnSync on -U): a sync update would freeze the UI.
function maybeUpdateYtDlp({ force = false } = {}) {
  if (updatePromise) return updatePromise;
  updatePromise = (async () => {
    try {
      ensureUserCopy();
      if (!force && isUpdateFresh()) return { skipped: true };
      const bin = userYtDlpPath();
      const r = await spawnOnce(bin, ['-U'], 60000);
      if (r.status !== 0) {
        await downloadOfficialYtDlp(bin);
      }
      touchUpdateStamp();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message };
    }
  })().finally(() => { updatePromise = null; });
  return updatePromise;
}

async function prepareYtDlp() {
  ensureUserCopy();
  // Don't start a new update here (extractor-args already make older
  // binaries work). If one is already rewriting the exe, wait it out.
  if (updatePromise) {
    try { await updatePromise; } catch { /* ignore */ }
  }
}

function commonArgs(extra = []) {
  return [
    '--ignore-config',
    '--no-playlist',
    '--no-warnings',
    '--ffmpeg-location', path.dirname(ffmpegPath()),
    ...jsRuntimeArgs(),
    ...extra
  ];
}

function formatYtError(code, stderr) {
  const lines = String(stderr || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const errors = lines.filter((l) => /^ERROR:/i.test(l));
  const detail = (errors.length ? errors : lines.slice(-4)).join(' ');
  if (/HTTP Error 403/i.test(detail)) {
    return `YouTube ha rifiutato il download (HTTP 403). Riprova tra poco. ${detail}`;
  }
  if (/Sign in to confirm|not a bot/i.test(detail)) {
    return `YouTube ha bloccato il download (controllo anti-bot). Riprova più tardi. ${detail}`;
  }
  if (/Requested format is not available/i.test(detail)) {
    return `Nessun formato scaricabile per questo video. ${detail}`;
  }
  if (/Video unavailable/i.test(detail)) {
    return `Video non disponibile. ${detail}`;
  }
  return `yt-dlp ha fallito (codice ${code})${detail ? `: ${detail}` : ''}`;
}

function isRecoverableFail(err) {
  const m = String((err && err.message) || err || '');
  return /HTTP Error 403|Requested format is not available|Sign in to confirm|not a bot|nsig|Unable to download video data/i.test(m);
}

function runDownload(url, mode, onProgress, extraArgs) {
  const wantVideo = mode === 'video';
  return new Promise((resolve, reject) => {
    const outTpl = path.join(downloadsDir(), '%(title).200B [%(id)s].%(ext)s');
    // Prefer H.264 + AAC in mp4 so the <video> element always renders the picture
    // (Chromium plays avc1/mp4a everywhere; av1/opus can fail to load). Fall back
    // to any mp4, then anything, merging into mp4.
    const formatArgs = wantVideo
      ? ['-f', 'bv*[vcodec^=avc1]+ba[acodec^=mp4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4']
      : ['-f', 'bestaudio/best'];
    const args = [
      ...commonArgs(extraArgs),
      ...formatArgs,
      '-o', outTpl,
      '--no-simulate',
      // Marker esplicito: cosi' riconosciamo la riga del filepath senza dover
      // testare fs.existsSync() su ogni riga di stdout (fragile con Unicode
      // non-ASCII su Windows).
      '--print', 'after_move:@@FILE@@%(filepath)s',
      // Structured progress so we can report percent + ETA (remaining) + speed.
      '--progress-template', 'download:@@PP@@|%(progress._percent_str)s|%(progress._eta_str)s|%(progress._speed_str)s',
      '--newline',
      url
    ];

    const yt = spawn(ytDlpPath(), args, { windowsHide: true });
    let stderr = '';
    let resultPath = '';
    let buf = '';

    const handleLine = (line) => {
      const l = line.trim();
      if (!l) return;
      // Structured progress: "@@PP@@| 12.3%|00:42|1.20MiB/s"
      if (l.startsWith('@@PP@@')) {
        const p = l.split('|');
        const percent = parseFloat((p[1] || '').replace('%', '').trim());
        if (onProgress && !isNaN(percent)) {
          onProgress({ percent, eta: (p[2] || '').trim(), speed: (p[3] || '').trim() });
        }
        return;
      }
      if (l.startsWith('@@FILE@@')) {
        resultPath = l.slice('@@FILE@@'.length).trim();
        return;
      }
      // Fallback for the default progress line: "[download]  12.3% of ~3.4MiB at ..."
      const m = l.match(/\[download\]\s+([\d.]+)%/);
      if (m && onProgress) onProgress({ percent: parseFloat(m[1]), eta: '', speed: '' });
    };

    yt.stdout.on('data', (d) => {
      buf += d.toString();
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        handleLine(buf.slice(0, idx));
        buf = buf.slice(idx + 1);
      }
    });
    yt.stderr.on('data', (d) => { stderr += d.toString(); });
    yt.on('error', (err) => reject(new Error(`Impossibile avviare yt-dlp: ${err.message}`)));
    yt.on('close', (code) => {
      if (buf) handleLine(buf);
      if (code !== 0) {
        return reject(new Error(formatYtError(code, stderr)));
      }
      if (!resultPath || !fs.existsSync(resultPath)) {
        const fallback = findByVideoId(downloadsDir(), extractVideoId(url));
        if (fallback && fs.existsSync(fallback)) {
          resultPath = fallback;
        } else {
          const tail = stderr.trim().split('\n').slice(-2).join(' ');
          return reject(new Error(`Download completato ma file non trovato${tail ? ` (${tail})` : ''}.`));
        }
      }
      resolve({ filePath: resultPath, title: path.basename(resultPath).replace(/\.[^.]+$/, '') });
    });
  });
}

// Download a URL with yt-dlp.
//  - mode 'audio' (default): bestaudio container (m4a/webm/opus) fed straight to
//    our ffmpeg decoder, no re-encode.
//  - mode 'video': best video+audio merged into an mp4 (also decodable for the
//    audio engine, and playable in the <video> element for song tutorials).
// onProgress(percent 0..100) is called during the download.
async function download(url, mode, onProgress) {
  await prepareYtDlp();
  try {
    return await runDownload(url, mode, onProgress, YT_CLIENT_ARGS);
  } catch (err) {
    if (!isRecoverableFail(err)) throw err;
    try {
      return await runDownload(url, mode, onProgress, YT_CLIENT_FALLBACK);
    } catch (err2) {
      if (!isRecoverableFail(err2)) throw err2;
      await maybeUpdateYtDlp({ force: true });
      return runDownload(url, mode, onProgress, YT_CLIENT_ARGS);
    }
  }
}

function runSearch(query, count) {
  return new Promise((resolve, reject) => {
    const args = [
      ...commonArgs(YT_CLIENT_ARGS),
      '--flat-playlist',
      '--print', '%(id)s\t%(title)s\t%(duration)s\t%(channel)s',
      `ytsearch${count}:${query}`
    ];
    const yt = spawn(ytDlpPath(), args, { windowsHide: true });
    let out = '', stderr = '';
    yt.stdout.on('data', (d) => { out += d.toString(); });
    yt.stderr.on('data', (d) => { stderr += d.toString(); });
    yt.on('error', (err) => reject(new Error(`Impossibile avviare yt-dlp: ${err.message}`)));
    yt.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Ricerca fallita: ${formatYtError(code, stderr)}`));
      }
      const results = out.split('\n').map((l) => l.replace(/\r$/, '')).filter(Boolean).map((l) => {
        const [id, title, duration, channel] = l.split('\t');
        return { id, title: title || id, duration: parseFloat(duration) || 0, channel: channel || '', url: `https://www.youtube.com/watch?v=${id}` };
      }).filter((r) => r.id);
      resolve(results);
    });
  });
}

// Fast YouTube search (flat extraction): returns up to `count` results with
// id/title/duration/channel, without downloading anything.
async function search(query, count = 8) {
  await prepareYtDlp();
  return runSearch(query, count);
}

function runStreamUrl(videoUrl, extraArgs) {
  return new Promise((resolve, reject) => {
    const args = [
      ...commonArgs(extraArgs),
      '-f', 'bestaudio[ext=m4a]/bestaudio/best',
      '-g',
      videoUrl
    ];
    const yt = spawn(ytDlpPath(), args, { windowsHide: true });
    let out = '', stderr = '';
    yt.stdout.on('data', (d) => { out += d.toString(); });
    yt.stderr.on('data', (d) => { stderr += d.toString(); });
    yt.on('error', (err) => reject(new Error(`Impossibile avviare yt-dlp: ${err.message}`)));
    yt.on('close', (code) => {
      const url = out.split('\n').map((s) => s.trim()).filter(Boolean)[0];
      if (code !== 0 || !url) return reject(new Error(formatYtError(code || 1, stderr) || 'anteprima non disponibile'));
      resolve(url);
    });
  });
}

// Resolve a directly-playable audio stream URL (for preview before downloading).
async function streamUrl(videoUrl) {
  await prepareYtDlp();
  try {
    return await runStreamUrl(videoUrl, YT_CLIENT_ARGS);
  } catch (err) {
    if (!isRecoverableFail(err)) throw err;
    try {
      return await runStreamUrl(videoUrl, YT_CLIENT_FALLBACK);
    } catch (err2) {
      if (!isRecoverableFail(err2)) throw err2;
      await maybeUpdateYtDlp({ force: true });
      return runStreamUrl(videoUrl, YT_CLIENT_ARGS);
    }
  }
}

module.exports = { download, search, streamUrl, maybeUpdateYtDlp };
