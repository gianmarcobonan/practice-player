import { Player } from './engine.js';
import { Waveform } from './waveform.js';
import { computePeaks, formatTime, clamp } from './util.js';
import { estimateTuning } from './tuning.js';
import { Metronome } from './metronome.js';
import { DEFAULT_SOUND, isMetroSound } from './metro-sounds.js';
import { SHORTCUTS, comboLabel, footerItems, matchShortcut } from './shortcuts.js';
import { Tuner } from './tuner.js';
import { ChordsStrip } from './chords-strip.js';
import { EqGraph } from './eq-graph.js';

const els = {
  status: document.getElementById('status'),
  openBtn: document.getElementById('openBtn'),
  newProjectBtn: document.getElementById('newProjectBtn'),
  openProjectBtn: document.getElementById('openProjectBtn'),
  saveProjectBtn: document.getElementById('saveProjectBtn'),
  saveProjectAsBtn: document.getElementById('saveProjectAsBtn'),
  busyOverlay: document.getElementById('busyOverlay'),
  busyTitle: document.getElementById('busyTitle'),
  busyDetail: document.getElementById('busyDetail'),
  busyProgress: document.getElementById('busyProgress'),
  busyBar: document.getElementById('busyBar'),
  exportMp3Btn: document.getElementById('exportMp3Btn'),
  exportMp4Btn: document.getElementById('exportMp4Btn'),
  ytUrl: document.getElementById('ytUrl'),
  ytBtn: document.getElementById('ytBtn'),
  ytDlBtn: document.getElementById('ytDlBtn'),
  ytResults: document.getElementById('ytResults'),
  ytProgress: document.getElementById('ytProgress'),
  ytBar: document.getElementById('ytBar'),
  ytProgressText: document.getElementById('ytProgressText'),
  playBtn: document.getElementById('playBtn'),
  volSlider: document.getElementById('volSlider'),
  volVal: document.getElementById('volVal'),
  volReset: document.getElementById('volReset'),
  normBtn: document.getElementById('normBtn'),
  autoNormBtn: document.getElementById('autoNormBtn'),
  songName: document.getElementById('songName'),
  curTime: document.getElementById('curTime'),
  durTime: document.getElementById('durTime'),
  waveCanvas: document.getElementById('waveform'),
  transport: document.getElementById('transport'),
  videoWrap: document.getElementById('videoWrap'),
  videoEl: document.getElementById('videoEl'),
  videoExpand: document.getElementById('videoExpand'),
  // audio/video sync shift
  videoSyncRow: document.getElementById('videoSyncRow'),
  avOffset: document.getElementById('avOffset'),
  avOffDown: document.getElementById('avOffDown'),
  avOffUp: document.getElementById('avOffUp'),
  avOffsetVal: document.getElementById('avOffsetVal'),
  avOffReset: document.getElementById('avOffReset'),
  // graphic equalizer
  eqCanvas: document.getElementById('eqCanvas'),
  eqReset: document.getElementById('eqReset'),
  dropOverlay: document.getElementById('dropOverlay'),
  // download choice modal
  dlModal: document.getElementById('dlModal'),
  dlAudio: document.getElementById('dlAudio'),
  dlVideo: document.getElementById('dlVideo'),
  dlCancel: document.getElementById('dlCancel'),
  // "download from URL" prompt modal
  urlModal: document.getElementById('urlModal'),
  urlInput: document.getElementById('urlInput'),
  urlOk: document.getElementById('urlOk'),
  urlCancel: document.getElementById('urlCancel'),
  urlError: document.getElementById('urlError'),
  // pitch
  pitchDown: document.getElementById('pitchDown'),
  pitchUp: document.getElementById('pitchUp'),
  pitchReset: document.getElementById('pitchReset'),
  pitchVal: document.getElementById('pitchVal'),
  tuningVal: document.getElementById('tuningVal'),
  tuningApply: document.getElementById('tuningApply'),
  tuningAuto: document.getElementById('tuningAuto'),
  fineCents: document.getElementById('fineCents'),
  // speed
  speedPresets: document.getElementById('speedPresets'),
  speedDown: document.getElementById('speedDown'),
  speedUp: document.getElementById('speedUp'),
  speedSlider: document.getElementById('speedSlider'),
  speedVal: document.getElementById('speedVal'),
  // audio engine quality toggle
  qualityHigh: document.getElementById('qualityHigh'),
  qualityFast: document.getElementById('qualityFast'),
  // resource-saturation indicators
  cpuBar: document.getElementById('cpuBar'),
  cpuVal: document.getElementById('cpuVal'),
  audioBar: document.getElementById('audioBar'),
  audioVal: document.getElementById('audioVal'),
  // stems
  separateBtn: document.getElementById('separateBtn'),
  stemModel: document.getElementById('stemModel'),
  stemMixer: document.getElementById('stemMixer'),
  stemHint: document.getElementById('stemHint'),
  stemProgress: document.getElementById('stemProgress'),
  stemBar: document.getElementById('stemBar'),
  stemProgressText: document.getElementById('stemProgressText'),
  // loop + markers
  setA: document.getElementById('setA'),
  setB: document.getElementById('setB'),
  loopToggle: document.getElementById('loopToggle'),
  loopClear: document.getElementById('loopClear'),
  loopInfo: document.getElementById('loopInfo'),
  addMarker: document.getElementById('addMarker'),
  markerList: document.getElementById('markerList'),
  // auto-update (compact badge in the top-right of the topbar with a popover)
  updateMenu: document.getElementById('updateMenu'),
  updateBadge: document.getElementById('updateBadge'),
  updatePopover: document.getElementById('updatePopover'),
  appVersion: document.getElementById('appVersion'),
  updateStatus: document.getElementById('updateStatus'),
  updateProgress: document.getElementById('updateProgress'),
  updateBar: document.getElementById('updateBar'),
  checkUpdateBtn: document.getElementById('checkUpdateBtn'),
  applyUpdateBtn: document.getElementById('applyUpdateBtn'),
  // metronome
  metroToggle: document.getElementById('metroToggle'),
  metroDown: document.getElementById('metroDown'),
  metroUp: document.getElementById('metroUp'),
  metroBpm: document.getElementById('metroBpm'),
  metroTap: document.getElementById('metroTap'),
  metroHalf: document.getElementById('metroHalf'),
  metroDouble: document.getElementById('metroDouble'),
  metroSig: document.getElementById('metroSig'),
  metroSound: document.getElementById('metroSound'),
  metroVol: document.getElementById('metroVol'),
  metroVolVal: document.getElementById('metroVolVal'),
  countIn: document.getElementById('countIn'),
  // keyboard shortcuts help
  helpBtn: document.getElementById('helpBtn'),
  shortcutsBar: document.getElementById('shortcutsBar'),
  shortcutsOverlay: document.getElementById('shortcutsOverlay'),
  shortcutsBody: document.getElementById('shortcutsBody'),
  shortcutsClose: document.getElementById('shortcutsClose'),
  // tuner
  tunerKeys: document.getElementById('tunerKeys'),
  octDown: document.getElementById('octDown'),
  octUp: document.getElementById('octUp'),
  octVal: document.getElementById('octVal'),
  tunerStop: document.getElementById('tunerStop'),
  tunerBeep: document.getElementById('tunerBeep'),
  tunerPiano: document.getElementById('tunerPiano'),
  // fine tuning manual
  fineDown: document.getElementById('fineDown'),
  fineUp: document.getElementById('fineUp'),
  fineSlider: document.getElementById('fineSlider'),
  // pitch lock: keep drums at original tuning while the rest is transposed
  pitchLockDrums: document.getElementById('pitchLockDrums'),
  // chords strip
  chordsStrip: document.getElementById('chordsStrip'),
  chordsKey: document.getElementById('chordsKey'),
  chordsStatus: document.getElementById('chordsStatus'),
  chordsPrev: document.getElementById('chordsPrev'),
  chordsCurrent: document.getElementById('chordsCurrent'),
  chordsNext: document.getElementById('chordsNext')
};

const loop = { a: null, b: null, on: false };
let markers = [];
let applying = false;
let saveTimer = null;
let savedStemState = null;

const STEM_LABELS = { drums: 'Batteria', bass: 'Basso', other: 'Altro', vocals: 'Voce', guitar: 'Chitarra', piano: 'Piano', instrumental: 'Strumentale' };
let currentFilePath = null;
let currentProjectPath = null; // path of the open .ppx, so "Salva" overwrites it
let currentModel = 'htdemucs_6s'; // model selected for the NEXT separation
let loadedStemModel = null;       // model whose stems are currently in the mixer
let stemState = [];

const player = new Player();
const waveform = new Waveform(els.waveCanvas, {
  onSeek: (t) => { player.seek(t); render(); }
});
const chordsStrip = new ChordsStrip({
  root: els.chordsStrip, key: els.chordsKey, status: els.chordsStatus,
  prev: els.chordsPrev, current: els.chordsCurrent, next: els.chordsNext
});

player.onended = () => { videoPause(); updatePlayBtn(); console.log('ENDED'); };
player.onready = () => console.log('ENGINE_READY');

// Auto-fallback: the worklet reports sustained underruns (the audio thread can't
// keep up) — drop to the lighter "performance" engine so playback stops glitching.
player.onQualityAuto = () => {
  if (engineQuality === 'performance') return;
  setEngineQuality('performance', { status: 'audio a scatti rilevato: passo automaticamente a "Prestazioni"' });
  console.log('QUALITY_AUTO_FALLBACK performance');
};
// Live audio-engine load stats (2x/s) → drive the "Audio" indicator.
player.onPerfStats = (m) => updateAudioMeter(m);

// Standalone metronome: its tempo is absolute (NOT tied to the song or playback
// speed) and it clicks independently of the loaded track.
const metro = new Metronome(player.ctx);
function updateMetroBtn() {
  els.metroToggle.textContent = metro.on ? '⏸ Click' : '▶ Click';
  els.metroToggle.classList.toggle('active', metro.on);
}

// Click timbre and level. Both are global preferences (localStorage) that a
// song may override: applySettings() resolves song → global → default.
let metroSoundPref = DEFAULT_SOUND;
let metroVolPref = 0.5;
try {
  const s = localStorage.getItem('metroSound');
  if (isMetroSound(s)) metroSoundPref = s;
  const v = parseFloat(localStorage.getItem('metroVol'));
  if (Number.isFinite(v)) metroVolPref = clamp(v / 100, 0, 1);
} catch {}

// Apply to the metronome + the controls; `remember` also stores the global pref.
function applyMetroSound(id, remember) {
  els.metroSound.value = metro.setSound(id);
  if (remember) {
    metroSoundPref = metro.sound;
    try { localStorage.setItem('metroSound', metro.sound); } catch {}
  }
}
function applyMetroVolume(v01, remember) {
  const v = metro.setVolume(v01);
  const pct = Math.round(v * 100);
  els.metroVol.value = pct;
  els.metroVolVal.textContent = pct + '%';
  if (remember) {
    metroVolPref = v;
    try { localStorage.setItem('metroVol', String(pct)); } catch {}
  }
}
applyMetroSound(metroSoundPref);
applyMetroVolume(metroVolPref);

// Simple reference-tone tuner.
const tuner = new Tuner(player.ctx);
let tunerOctave = 4;

const state = {
  semitones: 0, speedPct: 100, fineCents: 0, estimatedCents: null, volume: 1,
  videoOffset: 0,   // seconds; +video ahead of audio, −video behind
  eq: null          // array of {f,g,q} bands; built in init from engine defaults
};

// --- Video (tutorial) sync ---
// The audio engine (rubberband) is the master clock; the <video> element is a
// muted, slaved picture. We match its playbackRate to the song speed and only
// reseek when it drifts past a tolerance (per-frame seeking would stutter).
let hasVideo = false;
const VIDEO_DRIFT = 0.12; // seconds

function setupVideo(decoded) {
  const v = els.videoEl;
  if (decoded.isVideo && decoded.fileUrl) {
    hasVideo = true;
    v.muted = true;
    v.playbackRate = state.speedPct / 100;
    v.src = decoded.fileUrl;
    els.videoWrap.style.display = '';
    els.videoSyncRow.style.display = '';
    try { v.load(); } catch {}
  } else {
    hasVideo = false;
    try { v.pause(); } catch {}
    v.removeAttribute('src');
    try { v.load(); } catch {}
    els.videoWrap.style.display = 'none';
    els.videoSyncRow.style.display = 'none';
  }
}

function syncVideoTime(force) {
  if (!hasVideo) return;
  const v = els.videoEl;
  // Apply the user's manual A/V offset: positive shifts the picture ahead of
  // the audio, negative behind. Clamp into the media's valid range.
  const dur = v.duration || player.duration || 0;
  const target = Math.max(0, Math.min(player.currentTime + state.videoOffset, dur || Infinity));
  if (force || Math.abs(v.currentTime - target) > VIDEO_DRIFT) {
    try { v.currentTime = target; } catch {}
  }
}

// --- A/V sync shift ---
function applyVideoOffset() {
  state.videoOffset = clamp(state.videoOffset, -1, 1);
  const ms = Math.round(state.videoOffset * 1000);
  els.avOffsetVal.textContent = (ms > 0 ? '+' : '') + ms + ' ms';
  els.avOffset.value = String(ms);
  if (hasVideo) syncVideoTime(true);
  scheduleSave();
}

// --- Graphic equalizer (8 bands + live spectrum, monitoring only) ---
let eqGraph = null;

const EQ_Q_DEFAULT = 1.4;
function defaultEqBands() { return player.eqDefaultFreqs.map((f) => ({ f, g: 0, q: EQ_Q_DEFAULT })); }

// Accepts the current state, a saved band list, or (back-compat) an old array
// of plain gain numbers, and returns a clean array of {f,g,q} bands.
function normalizeEq(raw) {
  const freqs = player.eqDefaultFreqs;
  if (!Array.isArray(raw)) return defaultEqBands();
  return freqs.map((f, i) => {
    const v = raw[i];
    if (v == null) return { f, g: 0, q: EQ_Q_DEFAULT };
    if (typeof v === 'number') return { f, g: clamp(Math.round(v), -12, 12), q: EQ_Q_DEFAULT };
    return {
      f: clamp(v.f != null ? v.f : f, 20, 20000),
      g: clamp(Math.round(v.g || 0), -12, 12),
      q: clamp(v.q != null ? v.q : EQ_Q_DEFAULT, 0.3, 10)
    };
  });
}

function buildEq() {
  if (!Array.isArray(state.eq)) state.eq = defaultEqBands();
  eqGraph = new EqGraph(els.eqCanvas, {
    bands: state.eq,
    defaultFreqs: player.eqDefaultFreqs,
    gainRange: 12,
    responseFn: (freqs) => player.getEqResponseDb(freqs),
    onChange: (i, band) => {
      state.eq[i] = band;
      player.setEqBand(i, band);
      scheduleSave();
    }
  });
}

// Normalize state.eq, push all bands to the engine, and refresh the graph.
function applyEq() {
  state.eq = normalizeEq(state.eq);
  player.setEqBands(state.eq);
  if (eqGraph) eqGraph.setBands(state.eq);
}

function resetEq() {
  state.eq = defaultEqBands();
  applyEq();
  scheduleSave();
}

// Feed the live spectrum to the EQ graph (called from the render loop).
function updateEqSpectrum() {
  if (!eqGraph) return;
  if (player.isPlaying) eqGraph.pushSpectrum(player.getSpectrum(), player.analyserSampleRate, player.fftSize);
  else eqGraph.clearSpectrum();
}

function videoPlay() {
  if (!hasVideo) return;
  els.videoEl.playbackRate = state.speedPct / 100;
  syncVideoTime(true);
  els.videoEl.play().catch(() => {});
}

function videoPause() {
  if (!hasVideo) return;
  els.videoEl.pause();
}

function setStatus(msg) {
  els.status.textContent = msg;
  els.status.title = msg || '';
}
function updatePlayBtn() { els.playBtn.textContent = player.isPlaying ? '⏸' : '▶'; }

function render() {
  waveform.setProgress(player.currentTime);
  els.curTime.textContent = formatTime(player.currentTime);
  chordsStrip.update(player.currentTime);
  // Force-align the still frame while paused/scrubbing; drift-correct while playing.
  if (hasVideo) syncVideoTime(!player.isPlaying);
  updateEqSpectrum();
}

// --- Pitch + fine tuning ---
function applyPitch() {
  state.semitones = clamp(state.semitones, -12, 12);
  state.fineCents = clamp(Math.round(state.fineCents), -50, 50);
  els.pitchVal.textContent = (state.semitones > 0 ? '+' : '') + state.semitones;
  els.fineCents.textContent = state.fineCents ? `${state.fineCents > 0 ? '+' : ''}${state.fineCents} cent` : '0 cent';
  if (els.fineSlider) els.fineSlider.value = String(state.fineCents);
  player.setPitch(state.semitones, state.fineCents);
  // Keep the chord strip in sync with the audible pitch: shifting semitones
  // transposes chord + key labels so what you see matches what you hear.
  chordsStrip.setTranspose(state.semitones);
  // If the user asked to keep drums at their original pitch, kick off stem
  // separation the first time a non-zero pitch is set — the routing takes
  // effect as soon as the stems arrive.
  if (!applying && pitchLockDrums && state.semitones !== 0) ensureDrumsStemLoaded();
  scheduleSave();
  console.log(`PITCH semitones=${state.semitones} fineCents=${state.fineCents}`);
}

function showTuning() {
  const c = state.estimatedCents;
  if (c == null) { els.tuningVal.textContent = '—'; els.tuningApply.disabled = true; return; }
  const r = Math.round(c);
  els.tuningVal.textContent = Math.abs(r) <= 2 ? '≈ intonato (440)' : `≈ ${r > 0 ? '+' : ''}${r} cent`;
  els.tuningApply.disabled = Math.abs(r) <= 2;
}

// --- Speed ---
function applySpeed() {
  state.speedPct = clamp(Math.round(state.speedPct), 50, 150);
  els.speedVal.textContent = state.speedPct;
  els.speedSlider.value = String(state.speedPct);
  player.setSpeed(state.speedPct / 100);
  if (hasVideo) els.videoEl.playbackRate = state.speedPct / 100;
  [...els.speedPresets.children].forEach((b) => {
    b.classList.toggle('active', Math.round(parseFloat(b.dataset.speed) * 100) === state.speedPct);
  });
  scheduleSave();
  console.log(`SPEED pct=${state.speedPct}`);
}

// --- Volume / normalization ---
function applyVolume() {
  state.volume = clamp(state.volume, 0, 3);
  player.setVolume(state.volume);
  const pct = Math.round(state.volume * 100);
  els.volSlider.value = String(pct);
  els.volVal.textContent = pct + '%';
  scheduleSave();
}

// Loudness normalization: bring every track to a consistent perceived level so
// you don't have to ride the volume. Uses RMS toward a target, with a peak ceiling
// that prevents clipping (a loud master is turned down, a quiet one is boosted).
const NORM_TARGET_RMS = 0.18; // ≈ -15 dBFS, a comfortable constant level
const NORM_PEAK_CEIL = 0.97;
function computeNormalizeGain() {
  if (!player.channelData) return 1;
  let sumSq = 0, n = 0, peak = 0;
  for (const ch of player.channelData) {
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i]; sumSq += x * x;
      const a = x < 0 ? -x : x; if (a > peak) peak = a;
    }
    n += ch.length;
  }
  if (n === 0) return 1;
  const rms = Math.sqrt(sumSq / n);
  if (rms < 1e-6) return 1;
  let gain = NORM_TARGET_RMS / rms;
  if (peak > 1e-6) gain = Math.min(gain, NORM_PEAK_CEIL / peak); // never clip
  return clamp(gain, 0.1, 4);
}

function normalizeVolume() {
  if (!player.loaded || !player.channelData) return;
  state.volume = computeNormalizeGain();
  applyVolume();
  setStatus(`volume normalizzato (${Math.round(state.volume * 100)}%)`);
}

// Global "auto-normalize" preference (persists across sessions).
let autoNorm = false;
try { autoNorm = localStorage.getItem('autoNormalize') === '1'; } catch {}
function updateAutoNormBtn() {
  els.autoNormBtn.classList.toggle('active', autoNorm);
}

// Global "auto-intonation" preference: correct each track's tuning toward A440
// automatically on load (the detection is precise; this applies it for you).
let autoTune = false;
try { autoTune = localStorage.getItem('autoTune') === '1'; } catch {}
function updateTuningAutoBtn() {
  els.tuningAuto.classList.toggle('active', autoTune);
}

// Global "keep drums at original pitch" preference. When on, changing the
// pitch stepper triggers an automatic stem separation (if not already done)
// so the drums can be routed through a bypass rubberband instance whose pitch
// stays at 1. Until stems are ready the whole mix gets pitched (fallback).
let pitchLockDrums = false;
try { pitchLockDrums = localStorage.getItem('pitchLockDrums') === '1'; } catch {}
function updatePitchLockBtn() {
  els.pitchLockDrums.classList.toggle('active', pitchLockDrums);
}

// Global audio-engine quality preference (per-machine, not per-song). 'quality'
// = R3 Finer (best, heavy); 'performance' = R2 Faster (lighter, for weak CPUs).
// The auto-fallback flips this to 'performance' when it detects stutter.
let engineQuality = 'quality';
try { engineQuality = localStorage.getItem('engineQuality') === 'performance' ? 'performance' : 'quality'; } catch {}
function updateQualityBtns() {
  els.qualityHigh.classList.toggle('active', engineQuality === 'quality');
  els.qualityFast.classList.toggle('active', engineQuality === 'performance');
}
function setEngineQuality(mode, opts = {}) {
  engineQuality = mode === 'performance' ? 'performance' : 'quality';
  try { localStorage.setItem('engineQuality', engineQuality); } catch {}
  updateQualityBtns();
  player.setQuality(engineQuality);
  if (opts.status) setStatus(opts.status);
}

// --- Resource-saturation indicators (topbar meters) ---
// Paint one meter: width = value%, colour bumps to amber/red past the thresholds.
function paintMeter(bar, pct, warn, crit) {
  const meter = bar.parentElement;
  bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  meter.classList.toggle('warn', pct >= warn && pct < crit);
  meter.classList.toggle('crit', pct >= crit);
}
function updateCpuMeter(pct) {
  els.cpuVal.textContent = pct + '%';
  paintMeter(els.cpuBar, pct, 50, 85);
}
// Audio load: an underrun in the last window forces red (stutter happening now);
// otherwise use the measured DSP load when available, else "ok"/green.
function updateAudioMeter(m) {
  if (m.underruns > 0) {
    els.audioVal.textContent = 'scatti';
    paintMeter(els.audioBar, 100, 60, 85);
    return;
  }
  if (m.hasTiming) {
    const pct = Math.round((m.load || 0) * 100);
    els.audioVal.textContent = pct + '%';
    paintMeter(els.audioBar, pct, 60, 85);
  } else {
    els.audioVal.textContent = 'ok';
    paintMeter(els.audioBar, 20, 60, 85);
  }
}
// Trigger separation on the current track if the user asked to lock drums but
// no stems are loaded yet. No-op if already loaded, or separation is running,
// or there is no track loaded.
async function ensureDrumsStemLoaded() {
  if (!currentFilePath) return;
  if (player.hasDrumsStem && player.hasDrumsStem()) return;
  if (separating) return; // separation already running
  setStatus('separo la batteria per bloccarla dal pitch (può richiedere qualche minuto)…');
  await separateStems();
}
// True only when the detected offset is meaningful (ignore ±2 cent noise).
function tuningCorrectionCents() {
  if (state.estimatedCents == null) return null;
  const r = Math.round(state.estimatedCents);
  return Math.abs(r) > 2 ? -r : 0;
}

// --- Loop A/B ---
function applyLoop() {
  const ok = loop.on && loop.a != null && loop.b != null && loop.b > loop.a;
  player.setLoop(ok ? { start: loop.a, end: loop.b } : null);
  waveform.setLoop(loop.a != null && loop.b != null && loop.b > loop.a ? { start: loop.a, end: loop.b } : null);
  els.loopToggle.classList.toggle('active', ok);
  const fmt = (t) => (t == null ? '–' : formatTime(t));
  els.loopInfo.textContent = (loop.a != null || loop.b != null) ? `A ${fmt(loop.a)} · B ${fmt(loop.b)}` : '';
  scheduleSave();
}

// --- Markers ---
function renderMarkers() {
  markers.sort((a, b) => a.time - b.time);
  waveform.setMarkers(markers);
  els.markerList.innerHTML = '';
  markers.forEach((m, i) => {
    const chip = document.createElement('div');
    chip.className = 'marker-chip';
    chip.innerHTML = `<span class="m-go">${m.label} · ${formatTime(m.time)}</span><span class="m-del" title="Rimuovi">✕</span>`;
    chip.querySelector('.m-go').addEventListener('click', () => { player.seek(m.time); render(); });
    chip.querySelector('.m-del').addEventListener('click', () => { markers.splice(i, 1); renderMarkers(); });
    els.markerList.appendChild(chip);
  });
  scheduleSave();
}

function addMarker() {
  if (!player.loaded) return;
  markers.push({ time: player.currentTime, label: 'M' + (markers.length + 1) });
  renderMarkers();
}

// Animation frame loop while playing.
let rafId = null;
function frameTick() {
  render();
  if (player.isPlaying) {
    rafId = requestAnimationFrame(frameTick);
  } else {
    updatePlayBtn();
    rafId = null;
  }
}
function startLoop() { if (!rafId) rafId = requestAnimationFrame(frameTick); }

function resetMixer() {
  stemState = [];
  els.stemMixer.innerHTML = '';
  els.stemHint.style.display = '';
}

function buildMixer(sources) {
  const useSaved = savedStemState && savedStemState.length === sources.length;
  stemState = sources.map((name, i) => {
    const s = useSaved ? savedStemState[i] : {};
    // Default noPitch: explicit saved value wins, otherwise inherit the global
    // "Batteria fissa" toggle for the drums stem (backward compat).
    const defaultNoPitch = (name === 'drums' && pitchLockDrums);
    return {
      gain: s.gain ?? 1,
      mute: !!s.mute,
      solo: !!s.solo,
      noPitch: s.noPitch != null ? !!s.noPitch : defaultNoPitch
    };
  });
  els.stemMixer.innerHTML = '';
  els.stemHint.style.display = 'none';
  sources.forEach((name, i) => {
    const row = document.createElement('div');
    row.className = 'mixer-row';
    row.innerHTML =
      `<span class="stem-name">${STEM_LABELS[name] || name}</span>` +
      `<button class="btn mini mute" title="Muto">M</button>` +
      `<button class="btn mini solo" title="Solo">S</button>` +
      `<button class="btn mini pitchlock" title="Blocca dal pitch shifter: questa traccia resta alla tonalità originale (utile per batteria e percussioni)">🔒</button>` +
      `<input type="range" min="0" max="150" value="100" class="vol" />`;
    const mute = row.querySelector('.mute');
    const solo = row.querySelector('.solo');
    const lock = row.querySelector('.pitchlock');
    const vol = row.querySelector('.vol');
    mute.addEventListener('click', () => {
      stemState[i].mute = !stemState[i].mute;
      mute.classList.toggle('active', stemState[i].mute);
      applyStemGains();
    });
    solo.addEventListener('click', () => {
      stemState[i].solo = !stemState[i].solo;
      solo.classList.toggle('active', stemState[i].solo);
      applyStemGains();
    });
    lock.addEventListener('click', () => {
      stemState[i].noPitch = !stemState[i].noPitch;
      lock.classList.toggle('active', stemState[i].noPitch);
      applyPitchLock();
      // Keep the global "Batteria fissa" toggle in sync with the drums row so
      // the two controls always agree on the drums state.
      if (name === 'drums' && stemState[i].noPitch !== pitchLockDrums) {
        pitchLockDrums = stemState[i].noPitch;
        try { localStorage.setItem('pitchLockDrums', pitchLockDrums ? '1' : '0'); } catch {}
        updatePitchLockBtn();
      }
      scheduleSave();
    });
    vol.addEventListener('input', () => {
      stemState[i].gain = parseInt(vol.value, 10) / 100;
      applyStemGains();
    });
    // Reflect restored state on controls.
    mute.classList.toggle('active', stemState[i].mute);
    solo.classList.toggle('active', stemState[i].solo);
    lock.classList.toggle('active', stemState[i].noPitch);
    vol.value = String(Math.round(stemState[i].gain * 100));
    els.stemMixer.appendChild(row);
  });
  applyPitchLock();
  if (useSaved) applyStemGains();
}

// Push the current per-stem noPitch flags to the engine.
function applyPitchLock() {
  player.setPitchLockMask(stemState.map((s) => !!s.noPitch));
}

function applyStemGains() {
  player.setStemGains(stemState.map((s) => ({ gain: s.gain, mute: s.mute, solo: s.solo })));
  scheduleSave();
}

// --- Per-song memory ---
function gatherSettings() {
  return {
    semitones: state.semitones,
    fineCents: state.fineCents,
    speedPct: state.speedPct,
    volume: state.volume,
    videoOffset: state.videoOffset,
    eq: (state.eq || []).map((b) => ({ f: b.f, g: b.g, q: b.q })),
    loop: { a: loop.a, b: loop.b, on: loop.on },
    markers,
    stemState,
    metro: {
      bpm: metro.bpm,
      beatsPerBar: metro.beatsPerBar,
      countIn: parseInt(els.countIn.value, 10) || 0,
      sound: metro.sound,
      volume: metro.volume
    }
  };
}

function scheduleSave() {
  if (applying || !currentFilePath) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; window.api.saveSettings(currentFilePath, gatherSettings()); }, 500);
}

// Write a pending save now, before switching track: otherwise it would be lost,
// or fire later and store this song's state under the next song's path.
function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  if (currentFilePath && !applying) window.api.saveSettings(currentFilePath, gatherSettings());
}

async function applySettings(s) {
  const wasApplying = applying;
  applying = true;
  try {
    state.semitones = s.semitones || 0;
    state.fineCents = s.fineCents || 0;
    applyPitch();
    state.speedPct = s.speedPct || 100;
    applySpeed();
    state.volume = s.volume != null ? s.volume : 1;
    applyVolume();
    state.videoOffset = s.videoOffset || 0;
    applyVideoOffset();
    state.eq = normalizeEq(s.eq);
    applyEq();
    loop.a = s.loop && s.loop.a != null ? s.loop.a : null;
    loop.b = s.loop && s.loop.b != null ? s.loop.b : null;
    loop.on = !!(s.loop && s.loop.on);
    applyLoop();
    markers = Array.isArray(s.markers) ? s.markers : [];
    renderMarkers();
    if (s.metro) {
      metro.setBpm(s.metro.bpm || 120);
      els.metroBpm.value = metro.bpm;
      metro.setBeatsPerBar(s.metro.beatsPerBar || 4);
      els.metroSig.value = String(metro.beatsPerBar);
      els.countIn.value = String(s.metro.countIn || 0);
    }
    // Sound/level: song value wins, else fall back to the global preference —
    // never keep the previous song's timbre.
    applyMetroSound(s.metro && s.metro.sound ? s.metro.sound : metroSoundPref);
    applyMetroVolume(s.metro && s.metro.volume != null ? s.metro.volume : metroVolPref);
    savedStemState = Array.isArray(s.stemState) ? s.stemState : null;
  } finally {
    applying = wasApplying;
  }
}

let sepStart = 0;
let sepStartChunk = 0;
function setStemBar(frac, text, indeterminate) {
  els.stemProgress.style.display = '';
  els.stemBar.classList.toggle('indeterminate', !!indeterminate);
  if (!indeterminate) els.stemBar.style.width = Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%';
  els.stemProgressText.textContent = text;
}
function hideStemBar() {
  els.stemProgress.style.display = 'none';
  els.stemBar.classList.remove('indeterminate');
}
function fmtEta(sec) {
  sec = Math.round(sec);
  if (sec < 60) return `~${sec}s rimanenti`;
  return `~${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s rimanenti`;
}

let separating = false;
async function separateStems() {
  if (!currentFilePath || separating) return;
  separating = true;
  const filePath = currentFilePath;
  try {
    els.separateBtn.disabled = true;
    sepStart = 0;
    setStemBar(0, 'avvio separazione…', true);
    setStatus('separazione in corso…');
    const payload = await window.api.separateStems(filePath, currentModel);
    if (currentFilePath !== filePath) { hideStemBar(); return; } // user switched track meanwhile
    await player.loadStems(payload);
    loadedStemModel = payload.model || currentModel;
    buildMixer(payload.sources);
    updatePlayBtn();
    hideStemBar();
    setStatus('stem pronti');
    console.log('STEMS_LOADED sources=' + payload.sources.join(','));
  } catch (err) {
    hideStemBar();
    setStatus('errore separazione: ' + err.message);
    console.error('STEM_ERROR', err);
  } finally {
    separating = false;
    els.separateBtn.disabled = false;
  }
}

// --- Stem-separation model picker ---
let modelList = [];
function setModel(id) {
  if (!modelList.some((m) => m.id === id)) return;
  currentModel = id;
  if (els.stemModel) els.stemModel.value = id;
  try { localStorage.setItem('stemModel', id); } catch {}
  const m = modelList.find((x) => x.id === id);
  if (m && els.stemModel) els.stemModel.title = m.note || '';
}
async function buildModelPicker() {
  if (!window.api.listModels || !els.stemModel) return;
  try { modelList = await window.api.listModels(); } catch { modelList = []; }
  if (!modelList.length) return;
  els.stemModel.innerHTML = '';
  for (const m of modelList) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    els.stemModel.appendChild(opt);
  }
  let saved = 'htdemucs_6s';
  try { saved = localStorage.getItem('stemModel') || saved; } catch {}
  if (!modelList.some((m) => m.id === saved)) saved = modelList[0].id;
  setModel(saved);
  els.stemModel.addEventListener('change', () => {
    setModel(els.stemModel.value);
    // Stems already loaded from another model? Remind the user to re-run Separa.
    if (loadedStemModel && loadedStemModel !== currentModel) {
      setStatus('premi "Separa" per riseparare con il nuovo modello');
    }
  });
}

window.api.onStemProgress((p) => {
  if (p.phase === 'models') {
    setStemBar(0, 'preparazione modello AI…', true);
    setStatus('preparazione separazione…');
  } else if (p.phase === 'download') {
    const part = p.nFiles > 1 ? ` (file ${p.fileIndex + 1}/${p.nFiles})` : '';
    setStemBar(p.frac, `scarico modello AI${part}… ${Math.round(p.frac * 100)}% (una sola volta)`, false);
    setStatus('scarico modello AI…');
  } else if (p.phase === 'separate') {
    if (!sepStart) { sepStart = performance.now(); sepStartChunk = p.chunk; }
    // A chunk is fully processed when its progress events fire, so chunk-based
    // fraction is accurate. (Each chunk emits one event per stem; same fraction.)
    const frac = (p.chunk + 1) / p.nChunks;
    let txt = `separazione ${Math.round(frac * 100)}% (parte ${p.chunk + 1}/${p.nChunks})`;
    const elapsed = (performance.now() - sepStart) / 1000;
    const chunksSince = p.chunk - sepStartChunk;        // chunks timed since the reference
    if (chunksSince >= 1 && elapsed > 1) {
      const remaining = (p.nChunks - 1 - p.chunk) * (elapsed / chunksSince);
      txt += ' · ' + fmtEta(remaining);
    }
    setStemBar(frac, txt, false);
    setStatus(`separazione ${Math.round(frac * 100)}%`);
  }
});

async function loadPath(filePath, presetSettings) {
  flushSave();
  // No autosave while the new track loads: the UI still holds the old song's
  // state, which must not be written under the new path.
  applying = true;
  try {
    setStatus('decodifica in corso…');
    els.transport.classList.add('busy');
    els.saveProjectBtn.disabled = true;
    els.saveProjectAsBtn.disabled = true;
    els.exportMp3Btn.disabled = true;
    els.exportMp4Btn.disabled = true;
    currentFilePath = filePath;
    currentProjectPath = null; // a plain media load isn't tied to a .ppx yet (openProject sets it after)
    loadedStemModel = null;    // no stems loaded for the new track yet
    resetMixer();
    loop.a = loop.b = null; loop.on = false; applyLoop();
    markers = []; renderMarkers();
    chordsStrip.clear();
    chordsStrip.show(true);
    const decoded = await window.api.decodeFile(filePath);
    await player.load(decoded);
    setupVideo(decoded);

    const peaks = computePeaks(player.channelData, decoded.frames, 2000);
    waveform.setPeaks(peaks, decoded.duration);

    els.songName.textContent = decoded.name;
    els.durTime.textContent = formatTime(decoded.duration);
    els.curTime.textContent = formatTime(0);
    waveform.setProgress(0);
    updatePlayBtn();

    // Reset volume for the new track (saved settings, if any, override below).
    state.volume = 1; applyVolume();

    // Estimate tuning offset (suggestion only).
    state.fineCents = 0; applyPitch();
    try {
      state.estimatedCents = estimateTuning(player.channelData, decoded.sampleRate);
      console.log(`TUNING estimatedCents=${state.estimatedCents.toFixed(1)}`);
    } catch (e) { state.estimatedCents = null; console.error('TUNING_ERROR', e); }
    showTuning();

    // Restore settings: embedded project settings take precedence, otherwise the
    // per-song settings saved for this path.
    savedStemState = null;
    const saved = presetSettings || await window.api.getSettings(filePath);
    if (saved) { await applySettings(saved); console.log('SETTINGS_RESTORED'); }
    applying = false;

    // Auto-normalize (if enabled) overrides any saved/default volume so every
    // track plays at a consistent level without manual adjustment.
    if (autoNorm) { state.volume = computeNormalizeGain(); applyVolume(); console.log(`AUTONORM vol=${state.volume.toFixed(2)}`); }

    // Auto-intonation (if enabled): correct toward A440 automatically, overriding
    // any saved fine offset (unless the user has a manual non-zero correction saved).
    if (autoTune) {
      const corr = tuningCorrectionCents();
      if (corr != null) { state.fineCents = corr; applyPitch(); console.log(`AUTOTUNE fineCents=${corr}`); }
    }

    els.saveProjectBtn.disabled = false;
    els.saveProjectAsBtn.disabled = false;
    els.exportMp3Btn.disabled = false;
    els.exportMp4Btn.disabled = !hasVideo;
    setStatus('pronto');
    console.log(`LOADED name=${decoded.name} dur=${decoded.duration.toFixed(2)}s ` +
      `sr=${decoded.sampleRate} ch=${decoded.channels} frames=${decoded.frames}`);

    // Fire chord + key analysis in the background. Cached results (previous
    // session or embedded in a .ppx) return instantly; otherwise the worker
    // decodes the file mono@22kHz and runs a chromagram pipeline (~5-10s).
    // Done in a "fire and forget" way so it never blocks the UI.
    const analysisFilePath = filePath;
    chordsStrip.setStatus('analisi accordi…');
    window.api.analyzeChords(analysisFilePath).then((res) => {
      if (currentFilePath !== analysisFilePath) return; // user switched track
      chordsStrip.setResult(res);
      console.log(`CHORDS ok key=${res && res.key ? res.key.label : '?'} segs=${res && res.chords ? res.chords.length : 0}`);
    }).catch((e) => {
      if (currentFilePath !== analysisFilePath) return;
      chordsStrip.setStatus('accordi non disponibili');
      console.error('CHORDS_ERROR', e);
    });
  } catch (err) {
    setStatus('errore: ' + err.message);
    console.error('LOAD_ERROR', err);
  } finally {
    applying = false;
    els.transport.classList.remove('busy');
  }
}

async function openFile() {
  const filePath = await window.api.openFileDialog();
  if (filePath) await loadPath(filePath);
}

// "Nuovo": close the current track and return the app to its initial empty
// state. Per-file settings are already auto-persisted, and any open .ppx still
// lives on disk, so nothing is lost — this just clears the workspace so a
// fresh media/project can be loaded from scratch.
function newProject() {
  flushSave();
  try { player.pause(); } catch {}
  videoPause();
  hasVideo = false;
  els.videoWrap.style.display = 'none';
  try { els.videoEl.removeAttribute('src'); els.videoEl.load(); } catch {}

  currentFilePath = null;
  currentProjectPath = null;
  loadedStemModel = null;
  savedStemState = null;
  stemState = [];
  resetMixer();
  markers = []; renderMarkers();
  loop.a = loop.b = null; loop.on = false; applyLoop();

  waveform.setPeaks([], 0);
  waveform.setProgress(0);
  chordsStrip.clear();
  chordsStrip.show(false);

  state.semitones = 0; state.fineCents = 0; state.estimatedCents = null;
  state.speedPct = 100; state.volume = 1;
  state.videoOffset = 0; state.eq = defaultEqBands();
  applyPitch(); applySpeed(); applyVolume(); applyVideoOffset(); applyEq(); showTuning();

  els.songName.textContent = 'nessun brano';
  els.curTime.textContent = formatTime(0);
  els.durTime.textContent = formatTime(0);
  els.saveProjectBtn.disabled = true;
  els.saveProjectAsBtn.disabled = true;
  els.exportMp3Btn.disabled = true;
  els.exportMp4Btn.disabled = true;
  updatePlayBtn();
  setStatus('pronto');
  console.log('NEW_PROJECT reset');
}

// --- Blocking "please wait" overlay for long save/open (so the user doesn't
// think the app is frozen and force-quit mid-operation). ---
function showBusy(title, detail, withBar) {
  els.busyTitle.textContent = title;
  els.busyDetail.textContent = detail || 'Non chiudere l\'app.';
  els.busyProgress.style.display = withBar ? '' : 'none';
  els.busyBar.style.width = '0%';
  els.busyOverlay.style.display = '';
}
function updateBusy(detail, frac) {
  if (detail != null) els.busyDetail.textContent = detail;
  if (frac != null) { els.busyProgress.style.display = ''; els.busyBar.style.width = `${Math.round(frac * 100)}%`; }
}
function hideBusy() { els.busyOverlay.style.display = 'none'; }

if (window.api.onProjectProgress) {
  window.api.onProjectProgress((p) => {
    if (!p) return;
    if (p.phase === 'save') {
      if (p.writing) updateBusy('Scrivo il file del progetto…');
      else if (p.total) updateBusy(`Comprimo gli stem… ${p.step}/${p.total}`, p.step / p.total);
    } else if (p.phase === 'open' && p.total) {
      updateBusy(`Estraggo gli stem dal progetto… ${p.step}/${p.total}`, p.step / p.total);
    }
  });
}

// Chord/key analysis progress: only the STFT pass reports a fraction; the
// decode phase is short enough that "analisi accordi…" is fine as-is.
if (window.api.onChordsProgress) {
  window.api.onChordsProgress((p) => {
    if (!p) return;
    if (p.phase === 'decode') chordsStrip.setStatus('decodifica per accordi…');
    else if (p.phase === 'analyze') chordsStrip.setStatus('analisi accordi', p.frac);
  });
}

// Save the current media (audio or audio+video) + all settings into one .ppx file.
// "Salva" overwrites the open project (or asks a name the first time); "Salva con
// nome" (asNew=true) always asks for a new file and switches to it.
async function saveProject(asNew) {
  if (!currentFilePath) { setStatus('nessun brano da salvare'); return; }
  const name = (els.songName.textContent || 'progetto').replace(/\.[^.]+$/, '');
  // When overwriting, target the open .ppx (no dialog); otherwise pass null to prompt.
  const target = asNew ? null : currentProjectPath;
  const withStems = stemState.length > 0;
  try {
    els.saveProjectBtn.disabled = true;
    els.saveProjectAsBtn.disabled = true;
    setStatus(withStems ? 'salvataggio progetto (comprimo stem)…' : 'salvataggio progetto…');
    // Saving with stems compresses them to Opus (several seconds) — block the UI
    // with a clear "please wait" overlay so the user doesn't force-quit.
    if (withStems) showBusy('Salvataggio progetto…', 'Comprimo gli stem e scrivo il file. Non chiudere l\'app.', true);
    const saved = await window.api.saveProject(currentFilePath, gatherSettings(), name, target, withStems, loadedStemModel || currentModel);
    if (saved) currentProjectPath = saved;
    setStatus(saved ? 'progetto salvato' : 'pronto');
  } catch (err) {
    setStatus('errore salvataggio: ' + err.message);
    console.error('PROJECT_SAVE_ERROR', err);
  } finally {
    hideBusy();
    els.saveProjectBtn.disabled = !currentFilePath;
    els.saveProjectAsBtn.disabled = !currentFilePath;
  }
}

async function openProject(ppxPath) {
  showBusy('Apertura progetto…', 'Attendi, non chiudere l\'app.');
  try {
    setStatus('apertura progetto…');
    const res = await window.api.openProject(ppxPath);
    if (!res) { setStatus('pronto'); return; }
    updateBusy('Carico il brano…');
    await loadPath(res.mediaPath, res.settings);
    // Remember the .ppx so a later "Salva" overwrites it (set AFTER loadPath, which clears it).
    currentProjectPath = res.projectPath || null;
    // Switch to the model the project's stems were made with (so re-separation and
    // the picker match), then restore the stems.
    if (res.stemModel) setModel(res.stemModel);
    // If the project carries stems (embedded in the .ppx, or a saved stem state),
    // restore them so the saved mute/solo/volume take effect. Instant when the
    // stems are embedded/cached; otherwise it re-separates with the progress bar.
    if (res.hasStems || (savedStemState && savedStemState.length)) { updateBusy('Ripristino gli stem…'); await separateStems(); }
  } catch (err) {
    setStatus('errore apertura progetto: ' + err.message);
    console.error('PROJECT_OPEN_ERROR', err);
  } finally {
    hideBusy();
  }
}

// --- Export (audio MP3 / audio+video MP4) with current speed, pitch, stem volumes ---
let exporting = false;
async function exportMedia(mode) {
  if (!currentFilePath || exporting) return;
  exporting = true;
  const label = mode === 'video' ? 'MP4' : 'MP3';
  els.exportMp3Btn.disabled = true; els.exportMp4Btn.disabled = true;
  try {
    setStatus(`esporto ${label}…`);
    const name = (els.songName.textContent || 'export').replace(/\.[^.]+$/, '');
    const out = await window.api.exportMedia({
      filePath: currentFilePath,
      mode,
      settings: gatherSettings(),
      useStems: stemState.length > 0,
      modelId: loadedStemModel || currentModel,
      suggestedName: name
    });
    setStatus(out ? `esportato: ${out.split(/[\\/]/).pop()}` : 'pronto');
  } catch (err) {
    setStatus('errore export: ' + err.message);
    console.error('EXPORT_ERROR', err);
  } finally {
    exporting = false;
    els.exportMp3Btn.disabled = !currentFilePath;
    els.exportMp4Btn.disabled = !hasVideo;
  }
}

// --- Tuner (reference tones) ---
function refreshTunerKeys() {
  [...els.tunerKeys.children].forEach((b) => {
    b.classList.toggle('active', tuner.current === b.dataset.note + tunerOctave);
  });
}
function buildTuner() {
  els.tunerKeys.innerHTML = '';
  Tuner.NOTES.forEach((note) => {
    const b = document.createElement('button');
    b.className = 'btn' + (note.includes('#') ? ' sharp' : '');
    b.textContent = note;
    b.dataset.note = note;
    b.addEventListener('click', () => { tuner.toggle(note, tunerOctave); refreshTunerKeys(); });
    els.tunerKeys.appendChild(b);
  });
}
function setOctave(o) {
  tunerOctave = Math.max(1, Math.min(7, o));
  els.octVal.textContent = String(tunerOctave);
  if (tuner.current) tuner.play(tuner.current.replace(/\d+$/, ''), tunerOctave); // re-pitch a sounding note
  refreshTunerKeys();
}
function setTunerMode(mode) {
  tuner.setMode(mode);
  try { localStorage.setItem('tunerMode', mode); } catch {}
  els.tunerBeep.classList.toggle('active', mode === 'beep');
  els.tunerPiano.classList.toggle('active', mode === 'piano');
}

// Ask whether to download audio only or audio+video. Resolves to
// 'audio' | 'video' | null (cancelled).
function askDownloadMode() {
  return new Promise((resolve) => {
    els.dlModal.style.display = '';
    const done = (mode) => {
      els.dlModal.style.display = 'none';
      els.dlAudio.onclick = els.dlVideo.onclick = els.dlCancel.onclick = null;
      window.removeEventListener('keydown', onKey, true);
      resolve(mode);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    els.dlAudio.onclick = () => done('audio');
    els.dlVideo.onclick = () => done('video');
    els.dlCancel.onclick = () => done(null);
    window.addEventListener('keydown', onKey, true);
  });
}

// Prompt for a YouTube URL in a modal. Resolves to the trimmed URL, or null if
// cancelled. Validates inline (keeps the modal open on an invalid link).
function askYoutubeUrl(prefill = '') {
  return new Promise((resolve) => {
    els.urlModal.style.display = '';
    els.urlError.style.display = 'none';
    els.urlInput.value = prefill;
    els.urlInput.focus();
    els.urlInput.select();
    const cleanup = () => {
      els.urlModal.style.display = 'none';
      els.urlOk.onclick = els.urlCancel.onclick = els.urlInput.onkeydown = null;
      window.removeEventListener('keydown', onKey, true);
    };
    const submit = () => {
      const v = els.urlInput.value.trim();
      if (!v) { cleanup(); resolve(null); return; }
      if (!isYtUrl(v)) { els.urlError.style.display = ''; els.urlInput.focus(); els.urlInput.select(); return; }
      cleanup(); resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cleanup(); resolve(null); } };
    els.urlOk.onclick = submit;
    els.urlCancel.onclick = () => { cleanup(); resolve(null); };
    els.urlInput.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
    window.addEventListener('keydown', onKey, true);
  });
}

function isYtUrl(s) { return /^https?:\/\//i.test(s) || /(youtube\.com|youtu\.be)\//i.test(s); }

function fmtDur(s) {
  s = Math.round(s || 0);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
// Audio preview (stream the bestaudio URL without downloading). A seek bar lets
// you scrub forward/back through the streamed audio.
const previewAudio = new Audio();
previewAudio.preload = 'none';
let previewId = null;
let previewSeeking = false;
function previewRowEl() {
  return previewId ? els.ytResults.querySelector(`.yt-result[data-id="${CSS.escape(previewId)}"]`) : null;
}
function refreshPreviewButtons() {
  els.ytResults.querySelectorAll('.yt-result').forEach((row) => {
    const b = row.querySelector('.yt-prev');
    if (b) b.textContent = (row.dataset.id === previewId && !previewAudio.paused) ? '⏸' : '▶';
    const seek = row.querySelector('.yt-seek');
    if (seek) seek.style.display = (row.dataset.id === previewId) ? '' : 'none';
  });
}
function updatePreviewSeek() {
  const row = previewRowEl();
  if (!row) return;
  const range = row.querySelector('.yt-seek-range');
  const time = row.querySelector('.yt-seek-time');
  const dur = previewAudio.duration || 0;
  const cur = previewAudio.currentTime || 0;
  if (!previewSeeking && dur > 0) range.value = String(Math.round((cur / dur) * 1000));
  time.textContent = `${fmtDur(cur)} / ${dur ? fmtDur(dur) : '—'}`;
}
previewAudio.addEventListener('play', refreshPreviewButtons);
previewAudio.addEventListener('pause', refreshPreviewButtons);
previewAudio.addEventListener('timeupdate', updatePreviewSeek);
previewAudio.addEventListener('loadedmetadata', updatePreviewSeek);
previewAudio.addEventListener('ended', () => { previewId = null; refreshPreviewButtons(); });
function stopPreview() {
  try { previewAudio.pause(); previewAudio.removeAttribute('src'); } catch {}
  previewId = null;
  previewSeeking = false;
  refreshPreviewButtons();
}
async function togglePreview(r, btn) {
  if (previewId === r.id) { stopPreview(); return; }
  if (player.isPlaying) { player.pause(); videoPause(); updatePlayBtn(); } // avoid overlap
  previewId = r.id;
  btn.textContent = '…';
  refreshPreviewButtons(); // reveal this row's seek bar
  try {
    const url = await window.api.youtubeStreamUrl(r.url);
    if (previewId !== r.id) return; // switched/cancelled while loading
    previewAudio.src = url;
    await previewAudio.play();
  } catch (err) {
    if (previewId === r.id) previewId = null;
    setStatus('anteprima non disponibile: ' + err.message);
    console.error('YT_PREVIEW_ERROR', err);
  }
  refreshPreviewButtons();
}

function hideYtResults() { stopPreview(); els.ytResults.style.display = 'none'; els.ytResults.innerHTML = ''; }
function renderYtResults(results) {
  stopPreview();
  els.ytResults.innerHTML = '';
  if (!results.length) { hideYtResults(); return; }
  results.forEach((r) => {
    const row = document.createElement('div');
    row.className = 'yt-result';
    row.dataset.id = r.id;
    row.innerHTML =
      '<div class="yt-r-main">' +
        '<img class="yt-thumb" alt="" />' +
        '<div class="yt-r-info"><span class="yt-r-title"></span><span class="yt-r-meta"></span></div>' +
        '<button class="btn yt-prev" title="Ascolta anteprima">▶</button>' +
        '<button class="btn yt-dl" title="Scarica">⬇</button>' +
      '</div>' +
      '<div class="yt-seek" style="display:none">' +
        '<input class="yt-seek-range" type="range" min="0" max="1000" value="0" title="Vai avanti/indietro" />' +
        '<span class="yt-seek-time">0:00 / —</span>' +
      '</div>';
    row.querySelector('.yt-thumb').src = `https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`;
    row.querySelector('.yt-r-title').textContent = r.title;
    row.querySelector('.yt-r-meta').textContent = [r.channel, fmtDur(r.duration)].filter(Boolean).join(' · ');
    const prevBtn = row.querySelector('.yt-prev');
    prevBtn.addEventListener('click', () => togglePreview(r, prevBtn));
    row.querySelector('.yt-dl').addEventListener('click', () => downloadUrl(r.url));
    const range = row.querySelector('.yt-seek-range');
    range.addEventListener('pointerdown', () => { previewSeeking = true; });
    const commitSeek = () => {
      if (previewId === r.id && previewAudio.duration) {
        previewAudio.currentTime = (parseInt(range.value, 10) / 1000) * previewAudio.duration;
      }
      previewSeeking = false;
    };
    range.addEventListener('change', commitSeek);
    range.addEventListener('input', () => {
      const time = row.querySelector('.yt-seek-time');
      if (previewAudio.duration) {
        time.textContent = `${fmtDur((parseInt(range.value, 10) / 1000) * previewAudio.duration)} / ${fmtDur(previewAudio.duration)}`;
      }
    });
    els.ytResults.appendChild(row);
  });
  els.ytResults.style.display = '';
}

function setYtBar(frac, text, indeterminate) {
  els.ytProgress.style.display = '';
  els.ytBar.classList.toggle('indeterminate', !!indeterminate);
  if (!indeterminate) els.ytBar.style.width = Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%';
  els.ytProgressText.textContent = text;
}
function hideYtBar() { els.ytProgress.style.display = 'none'; els.ytBar.classList.remove('indeterminate'); }

// Download a specific URL (asks audio vs audio+video).
async function downloadUrl(url) {
  const mode = await askDownloadMode();
  if (!mode) return;
  const label = mode === 'video' ? 'audio+video' : 'solo audio';
  try {
    els.ytBtn.disabled = true;
    els.ytDlBtn.disabled = true;
    hideYtResults();
    ytLastPct = -1; ytPass = 0;
    setYtBar(0, `download YouTube (${label})… avvio…`, true);
    setStatus(`download YouTube (${label})…`);
    const { filePath } = await window.api.downloadYoutube(url, { video: mode === 'video' });
    setYtBar(1, 'download completato, decodifica…', false);
    setStatus('download completato, decodifica…');
    els.ytUrl.value = '';
    await loadPath(filePath);
    hideYtBar();
  } catch (err) {
    hideYtBar();
    setStatus('errore download: ' + err.message);
    console.error('YT_ERROR', err);
  } finally {
    els.ytBtn.disabled = false;
    els.ytDlBtn.disabled = false;
  }
}

async function searchYoutube(query) {
  try {
    els.ytBtn.disabled = true;
    els.ytDlBtn.disabled = true;
    setStatus('cerco su YouTube…');
    const results = await window.api.searchYoutube(query);
    renderYtResults(results);
    setStatus(results.length ? `${results.length} risultati — scegli un brano` : 'nessun risultato');
  } catch (err) {
    setStatus('errore ricerca: ' + err.message);
    console.error('YT_SEARCH_ERROR', err);
  } finally {
    els.ytBtn.disabled = false;
    els.ytDlBtn.disabled = false;
  }
}

// Toolbar action: a pasted URL downloads directly, anything else is a search.
async function downloadYoutube() {
  const q = els.ytUrl.value.trim();
  if (!q) return;
  if (isYtUrl(q)) await downloadUrl(q);
  else await searchYoutube(q);
}

// Toolbar action: open a prompt asking for the YouTube URL, then download it.
// Pre-fills the field's content if it already looks like a link (convenience).
async function downloadFromUrl() {
  const cur = els.ytUrl.value.trim();
  const url = await askYoutubeUrl(isYtUrl(cur) ? cur : '');
  if (!url) return;
  await downloadUrl(url);
}

// yt-dlp reports 0–100 per stream; for video it downloads two streams (video then
// audio) so the bar fills, resets, and fills again before the final merge.
let ytLastPct = -1, ytPass = 0;
window.api.onYoutubeProgress((p) => {
  const pct = (p && typeof p === 'object') ? p.percent : p; // back-compat with plain number
  if (isNaN(pct)) return;
  if (ytLastPct < 0) ytPass = 1;
  else if (pct < ytLastPct - 15) ytPass++;
  ytLastPct = pct;
  const tag = ytPass > 1 ? ` · flusso ${ytPass}` : '';
  const eta = p && p.eta && !/unknown|^00:00$/i.test(p.eta) ? ` · ${p.eta} rimanenti` : '';
  const spd = p && p.speed && !/unknown/i.test(p.speed) ? ` · ${p.speed}` : '';
  setYtBar(pct / 100, `scarico… ${pct.toFixed(0)}%${tag}${eta}${spd}`, false);
});

if (window.api.onExportProgress) {
  window.api.onExportProgress((p) => {
    const pct = p.frac != null ? ` ${Math.round(p.frac * 100)}%` : '';
    const ph = { prepare: 'preparazione', render: 'elaborazione audio', encode: 'codifica video/audio' }[p.phase] || p.phase;
    setStatus(`export · ${ph}${pct}`);
  });
}

// --- Auto-update popover (compact badge in the topbar) ---
let updateSupported = false;
function setUpdateStatus(text, { progress = null, ready = false } = {}) {
  els.updateStatus.textContent = text;
  if (progress == null) {
    els.updateProgress.style.display = 'none';
  } else {
    els.updateProgress.style.display = '';
    els.updateBar.style.width = `${Math.max(0, Math.min(100, progress))}%`;
  }
  // The apply-and-restart button lives inside the popover; the badge itself
  // turns green so the user notices without opening the menu.
  els.applyUpdateBtn.style.display = ready ? '' : 'none';
  els.updateBadge.classList.toggle('has-update', !!ready);
}

function toggleUpdatePopover(force) {
  const nowHidden = els.updatePopover.style.display === 'none';
  const showing = (force == null) ? nowHidden : !!force;
  els.updatePopover.style.display = showing ? '' : 'none';
}

if (window.api.onUpdateStatus) {
  window.api.onUpdateStatus((s) => {
    if (!s) return;
    switch (s.state) {
      case 'checking': setUpdateStatus('Controllo aggiornamenti in corso…'); break;
      case 'none': setUpdateStatus('Sei alla versione più recente.'); break;
      case 'available': setUpdateStatus(`Nuova versione ${s.version} trovata: scarico…`, { progress: 0 }); break;
      case 'downloading': setUpdateStatus(`Scarico l'aggiornamento… ${s.percent || 0}%`, { progress: s.percent || 0 }); break;
      case 'downloaded': setUpdateStatus(`Aggiornamento ${s.version} pronto.`, { ready: true }); break;
      case 'error': setUpdateStatus('Errore nel controllo aggiornamenti.'); console.error('UPDATE_ERROR', s.message); break;
    }
  });
}

async function checkForUpdate(manual) {
  if (!updateSupported) return;
  setUpdateStatus('Controllo aggiornamenti in corso…');
  const r = await window.api.checkUpdate();
  // If the check couldn't even start (offline/feed error) and no event followed.
  if (r && r.error && manual) setUpdateStatus('Impossibile controllare ora (sei offline?).');
}

els.checkUpdateBtn.addEventListener('click', () => checkForUpdate(true));
els.applyUpdateBtn.addEventListener('click', () => window.api.installUpdate());
els.updateBadge.addEventListener('click', (e) => {
  e.stopPropagation(); // don't trigger the outside-click close below
  toggleUpdatePopover();
});
// Click outside the update menu closes the popover.
document.addEventListener('click', (e) => {
  if (!els.updateMenu.contains(e.target)) toggleUpdatePopover(false);
});

(async function initUpdates() {
  try {
    const info = await window.api.updateInfo();
    els.appVersion.textContent = info.version || '—';
    updateSupported = !!info.supported;
    if (!updateSupported) {
      els.checkUpdateBtn.disabled = true;
      setUpdateStatus(info.portable
        ? 'La versione portable non si auto-aggiorna: scarica la nuova dalle Releases.'
        : 'Aggiornamenti non disponibili in questa build (sviluppo).');
    } else {
      setUpdateStatus('Premi "Controlla" per cercare aggiornamenti.');
    }
  } catch (e) { console.error('UPDATE_INFO_ERROR', e); }
})();

async function togglePlay() {
  if (!player.loaded) return;
  if (player.isPlaying) { player.pause(); videoPause(); updatePlayBtn(); return; }
  if (player.ctx.state === 'suspended') await player.ctx.resume();
  const bars = parseInt(els.countIn.value, 10) || 0;
  const beats = bars * metro.beatsPerBar;
  if (beats > 0) {
    const delay = metro.countIn(beats);
    els.playBtn.disabled = true;
    setTimeout(async () => {
      els.playBtn.disabled = false;
      await player.play();
      videoPlay();
      updatePlayBtn();
      startLoop();
    }, delay * 1000);
  } else {
    await player.play();
    videoPlay();
    updatePlayBtn();
    startLoop();
  }
}

// --- Wiring ---
els.openBtn.addEventListener('click', openFile);
els.newProjectBtn.addEventListener('click', newProject);
els.openProjectBtn.addEventListener('click', () => openProject());
els.saveProjectBtn.addEventListener('click', () => saveProject(false));
els.saveProjectAsBtn.addEventListener('click', () => saveProject(true));
els.exportMp3Btn.addEventListener('click', () => exportMedia('mp3'));
els.exportMp4Btn.addEventListener('click', () => exportMedia('video'));
els.volSlider.addEventListener('input', () => { state.volume = parseInt(els.volSlider.value, 10) / 100; applyVolume(); });
els.volReset.addEventListener('click', () => { state.volume = 1; applyVolume(); setStatus('volume a 100%'); });

// A/V sync shift (video offset in ms → seconds)
els.avOffset.addEventListener('input', () => { state.videoOffset = (parseInt(els.avOffset.value, 10) || 0) / 1000; applyVideoOffset(); });
els.avOffDown.addEventListener('click', () => { state.videoOffset -= 0.01; applyVideoOffset(); });
els.avOffUp.addEventListener('click', () => { state.videoOffset += 0.01; applyVideoOffset(); });
els.avOffReset.addEventListener('click', () => { state.videoOffset = 0; applyVideoOffset(); setStatus('sync video azzerato'); });

// Graphic equalizer
els.eqReset.addEventListener('click', () => { resetEq(); setStatus('equalizzatore azzerato'); });
els.normBtn.addEventListener('click', normalizeVolume);
els.autoNormBtn.addEventListener('click', () => {
  autoNorm = !autoNorm;
  try { localStorage.setItem('autoNormalize', autoNorm ? '1' : '0'); } catch {}
  updateAutoNormBtn();
  if (autoNorm && player.loaded) normalizeVolume();   // apply right away
  setStatus(autoNorm ? 'auto-normalizzazione attiva' : 'auto-normalizzazione disattivata');
});
els.octDown.addEventListener('click', () => setOctave(tunerOctave - 1));
els.octUp.addEventListener('click', () => setOctave(tunerOctave + 1));
els.tunerStop.addEventListener('click', () => { tuner.stop(); refreshTunerKeys(); });
els.tunerBeep.addEventListener('click', () => setTunerMode('beep'));
els.tunerPiano.addEventListener('click', () => setTunerMode('piano'));

// Enlarge the video to fullscreen (Esc or the button again exits).
els.videoExpand.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else els.videoWrap.requestFullscreen().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  const fs = document.fullscreenElement === els.videoWrap;
  els.videoExpand.textContent = fs ? '🗗' : '⛶';
  els.videoExpand.title = fs ? 'Riduci video' : 'Ingrandisci video (schermo intero)';
});
els.ytBtn.addEventListener('click', downloadYoutube);
els.ytDlBtn.addEventListener('click', downloadFromUrl);
els.separateBtn.addEventListener('click', separateStems);

els.qualityHigh.addEventListener('click', () => setEngineQuality('quality', { status: 'motore audio: Qualità' }));
els.qualityFast.addEventListener('click', () => setEngineQuality('performance', { status: 'motore audio: Prestazioni' }));

// App CPU % pushed from the main process ~1x/s.
if (window.api.onPerfCpu) window.api.onPerfCpu(({ pct }) => updateCpuMeter(pct));

els.setA.addEventListener('click', () => { loop.a = player.currentTime; if (loop.b != null && loop.b <= loop.a) loop.b = null; applyLoop(); });
els.setB.addEventListener('click', () => { loop.b = player.currentTime; if (loop.a != null && loop.a >= loop.b) loop.a = null; applyLoop(); });
els.loopToggle.addEventListener('click', () => { loop.on = !loop.on; applyLoop(); });
els.loopClear.addEventListener('click', () => { loop.a = loop.b = null; loop.on = false; applyLoop(); });
els.addMarker.addEventListener('click', addMarker);

els.metroToggle.addEventListener('click', async () => {
  if (player.ctx.state === 'suspended') await player.ctx.resume();
  metro.toggle();
  updateMetroBtn();
});
els.metroDown.addEventListener('click', () => { els.metroBpm.value = metro.setBpm(metro.bpm - 1); scheduleSave(); });
els.metroUp.addEventListener('click', () => { els.metroBpm.value = metro.setBpm(metro.bpm + 1); scheduleSave(); });
els.metroBpm.addEventListener('change', () => {
  els.metroBpm.value = metro.setBpm(parseInt(els.metroBpm.value, 10) || 120);
  scheduleSave();
});
els.metroTap.addEventListener('click', () => { els.metroBpm.value = Math.round(metro.tap()); scheduleSave(); });
els.metroSig.addEventListener('change', () => { metro.setBeatsPerBar(parseInt(els.metroSig.value, 10) || 4); scheduleSave(); });
els.metroSound.addEventListener('change', () => { applyMetroSound(els.metroSound.value, true); scheduleSave(); });
els.metroVol.addEventListener('input', () => { applyMetroVolume((parseInt(els.metroVol.value, 10) || 0) / 100, true); scheduleSave(); });
els.countIn.addEventListener('change', scheduleSave);
els.metroHalf.addEventListener('click', () => { els.metroBpm.value = metro.setBpm(metro.bpm / 2); scheduleSave(); });
els.metroDouble.addEventListener('click', () => { els.metroBpm.value = metro.setBpm(metro.bpm * 2); scheduleSave(); });

// Manual fine tuning (cents) — coexists with the automatic suggestion.
els.fineDown.addEventListener('click', () => { state.fineCents--; applyPitch(); });
els.fineUp.addEventListener('click', () => { state.fineCents++; applyPitch(); });
els.fineSlider.addEventListener('input', () => { state.fineCents = parseInt(els.fineSlider.value, 10); applyPitch(); });
els.ytUrl.addEventListener('keydown', (e) => { if (e.key === 'Enter') downloadYoutube(); });
els.playBtn.addEventListener('click', togglePlay);

els.pitchDown.addEventListener('click', () => { state.semitones--; applyPitch(); });
els.pitchUp.addEventListener('click', () => { state.semitones++; applyPitch(); });
// Restore the original key: no transposition and no fine correction.
els.pitchReset.addEventListener('click', () => {
  state.semitones = 0; state.fineCents = 0; applyPitch();
  setStatus('tonalità originale ripristinata');
});
// One-shot: apply the detected tuning correction now.
els.tuningApply.addEventListener('click', () => {
  const corr = tuningCorrectionCents();
  if (corr == null) return;
  state.fineCents = corr; // bring toward A440
  applyPitch();
});
// Toggle automatic intonation correction on every loaded track.
els.tuningAuto.addEventListener('click', () => {
  autoTune = !autoTune;
  try { localStorage.setItem('autoTune', autoTune ? '1' : '0'); } catch {}
  updateTuningAutoBtn();
  if (autoTune) {
    const corr = tuningCorrectionCents();
    if (corr != null) { state.fineCents = corr; applyPitch(); }
  }
  setStatus(autoTune ? 'auto-intonazione attiva' : 'auto-intonazione disattivata');
});
// Toggle: drums (once separated) stay at their original tuning while the rest
// follows the pitch stepper. Convenience shortcut for the mixer's 🔒 button on
// the drums row: also kicks off separation on first non-zero pitch.
els.pitchLockDrums.addEventListener('click', async () => {
  pitchLockDrums = !pitchLockDrums;
  try { localStorage.setItem('pitchLockDrums', pitchLockDrums ? '1' : '0'); } catch {}
  updatePitchLockBtn();
  // If stems are already loaded, mirror the toggle on the drums mixer row so
  // the two controls stay in sync (mixer row is the source of truth once built).
  if (player.stemNames && stemState.length === player.stemNames.length) {
    const drumsIdx = player.stemNames.indexOf('drums');
    if (drumsIdx >= 0) {
      stemState[drumsIdx].noPitch = pitchLockDrums;
      const rows = els.stemMixer.querySelectorAll('.mixer-row');
      const btn = rows[drumsIdx] && rows[drumsIdx].querySelector('.pitchlock');
      if (btn) btn.classList.toggle('active', pitchLockDrums);
      applyPitchLock();
      scheduleSave();
    }
  }
  if (pitchLockDrums && state.semitones !== 0) await ensureDrumsStemLoaded();
  setStatus(pitchLockDrums ? 'batteria bloccata dal pitch' : 'batteria segue il pitch');
});

els.speedDown.addEventListener('click', () => { state.speedPct--; applySpeed(); });
els.speedUp.addEventListener('click', () => { state.speedPct++; applySpeed(); });
els.speedSlider.addEventListener('input', () => { state.speedPct = parseInt(els.speedSlider.value, 10); applySpeed(); });
els.speedPresets.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-speed]');
  if (!b) return;
  state.speedPct = Math.round(parseFloat(b.dataset.speed) * 100);
  applySpeed();
});

// --- Keyboard shortcuts ---
// The combos live in shortcuts.js (also used for the help panel and the
// tooltips); here each id is bound to its action. `enabled` reuses the
// buttons' disabled state so there is a single source of truth.
const SHORTCUT_ACTIONS = {
  newProject: { run: () => newProject() },
  openFile: { run: () => openFile() },
  openProject: { run: () => openProject() },
  saveProject: { run: () => saveProject(false), enabled: () => !els.saveProjectBtn.disabled },
  saveProjectAs: { run: () => saveProject(true), enabled: () => !els.saveProjectAsBtn.disabled },
  exportMp3: { run: () => exportMedia('mp3'), enabled: () => !els.exportMp3Btn.disabled },
  exportMp4: { run: () => exportMedia('video'), enabled: () => !els.exportMp4Btn.disabled },

  playPause: { run: () => togglePlay() },
  seekBack: { run: () => { player.seek(player.currentTime - 5); render(); } },
  seekFwd: { run: () => { player.seek(player.currentTime + 5); render(); } },
  seekBack30: { run: () => { player.seek(player.currentTime - 30); render(); } },
  seekFwd30: { run: () => { player.seek(player.currentTime + 30); render(); } },

  loopA: { run: () => { loop.a = player.currentTime; if (loop.b != null && loop.b <= loop.a) loop.b = null; applyLoop(); } },
  loopB: { run: () => { loop.b = player.currentTime; if (loop.a != null && loop.a >= loop.b) loop.a = null; applyLoop(); } },
  loopToggle: { run: () => { loop.on = !loop.on; applyLoop(); } },
  addMarker: { run: () => addMarker() },

  pitchDown: { run: () => { state.semitones--; applyPitch(); } },
  pitchUp: { run: () => { state.semitones++; applyPitch(); } },
  speedDown: { run: () => { state.speedPct--; applySpeed(); } },
  speedUp: { run: () => { state.speedPct++; applySpeed(); } },
  resetSpeedPitch: { run: () => { state.speedPct = 100; applySpeed(); state.semitones = 0; state.fineCents = 0; applyPitch(); } },

  metroToggle: {
    run: async () => {
      if (player.ctx.state === 'suspended') await player.ctx.resume();
      metro.toggle();
      updateMetroBtn();
    }
  },
  metroBpmDown: { run: () => { els.metroBpm.value = metro.setBpm(metro.bpm - 1); scheduleSave(); } },
  metroBpmUp: { run: () => { els.metroBpm.value = metro.setBpm(metro.bpm + 1); scheduleSave(); } },
  metroTap: { run: () => { els.metroBpm.value = Math.round(metro.tap()); scheduleSave(); } },
  metroVolDown: { run: () => { applyMetroVolume(metro.volume - 0.05, true); scheduleSave(); } },
  metroVolUp: { run: () => { applyMetroVolume(metro.volume + 0.05, true); scheduleSave(); } },

  help: { run: () => toggleShortcuts() }
};

function isTextField(el) {
  if (!el) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
}
function modalOpen() {
  return [els.dlModal, els.urlModal, els.busyOverlay].some((m) => m && m.style.display !== 'none');
}

window.addEventListener('keydown', (e) => {
  // Modals bring their own capture-phase handlers; don't fire behind them.
  if (modalOpen()) return;
  const hit = matchShortcut(e);
  // While the help panel is open only Esc and the help key itself do anything.
  if (els.shortcutsOverlay.style.display !== 'none') {
    if (e.key === 'Escape' || (hit && hit.entry.id === 'help')) { e.preventDefault(); toggleShortcuts(false); }
    return;
  }
  if (!hit) return;
  // Bare keys must not steal typing; Ctrl/Alt combos still work in a field.
  if (!hit.combo.ctrl && !hit.combo.alt && isTextField(e.target)) return;
  const { entry } = hit;
  if (entry.needsSong && !player.loaded) return;
  const action = SHORTCUT_ACTIONS[entry.id];
  if (!action || (action.enabled && !action.enabled())) return;
  e.preventDefault();
  action.run();
});

// --- Keyboard shortcuts help panel (built from the same table) ---
function buildShortcutsHelp() {
  const groups = [];
  for (const s of SHORTCUTS) {
    let g = groups.find((x) => x.name === s.group);
    if (!g) { g = { name: s.group, rows: [] }; groups.push(g); }
    g.rows.push(s);
  }
  els.shortcutsBody.innerHTML = '';
  for (const g of groups) {
    const box = document.createElement('div');
    box.className = 'sc-group';
    const title = document.createElement('div');
    title.className = 'sc-group-title';
    title.textContent = g.name;
    box.appendChild(title);
    for (const s of g.rows) {
      const row = document.createElement('div');
      row.className = 'sc-row';
      const label = document.createElement('span');
      label.textContent = s.label;
      const keys = document.createElement('kbd');
      keys.className = 'sc-keys';
      keys.textContent = comboLabel(s);
      row.append(label, keys);
      box.appendChild(row);
    }
    els.shortcutsBody.appendChild(box);
  }
}

function toggleShortcuts(on) {
  const show = on != null ? on : els.shortcutsOverlay.style.display === 'none';
  if (show && !els.shortcutsBody.childElementCount) buildShortcutsHelp();
  els.shortcutsOverlay.style.display = show ? '' : 'none';
}
els.helpBtn.addEventListener('click', () => toggleShortcuts());
els.shortcutsClose.addEventListener('click', () => toggleShortcuts(false));
els.shortcutsOverlay.addEventListener('click', (e) => { if (e.target === els.shortcutsOverlay) toggleShortcuts(false); });

// Quick-reference bar at the bottom.
for (const item of footerItems()) {
  const span = document.createElement('span');
  const b = document.createElement('b');
  b.textContent = item.keys;
  span.append(b, ' ' + item.text);
  els.shortcutsBar.appendChild(span);
}

// Append the combo to the tooltip of every button that has one, so the UI
// cannot drift from the table.
for (const s of SHORTCUTS) {
  if (!s.btn) continue;
  const el = els[s.btn];
  if (!el) continue;
  const base = el.title || s.label;
  el.title = `${base} (${comboLabel(s)})`;
}

// --- Drag & drop: drop an audio/video file for a new project, or a .ppx to open it ---
let dragDepth = 0;
function showDrop(on) { els.dropOverlay.style.display = on ? 'flex' : 'none'; }
window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; showDrop(true); });
window.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
window.addEventListener('dragleave', (e) => { e.preventDefault(); dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) showDrop(false); });
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0; showDrop(false);
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (!file) return;
  let p = '';
  try { p = window.api.getPathForFile(file); } catch (err) { console.error('DROP_PATH_ERROR', err); }
  if (!p) { setStatus('impossibile leggere il file trascinato'); return; }
  if (/\.ppx$/i.test(p)) await openProject(p);
  else await loadPath(p);
});

// Dev/test: auto-load a file passed on the command line.
if (window.api.onAutoload) {
  window.api.onAutoload(async ({ filePath, autoplay, separate, looptest, metrotest }) => {
    window.__PP_LOOP = looptest;
    window.__PP_METRO = metrotest;
    console.log(`AUTOLOAD autoplay=${autoplay} separate=${separate} looptest=${looptest}`);
    if (/\.ppx$/i.test(filePath)) await openProject(filePath);
    else await loadPath(filePath);
    if (separate) await separateStems();
    if (autoplay) {
      state.semitones = 2; applyPitch();
      state.speedPct = 90; applySpeed();
      if (window.__PP_LOOP) { loop.a = 1.0; loop.b = 2.0; loop.on = true; applyLoop(); player.seek(1.0); }
      if (window.__PP_METRO) { metro.onClick = (t, acc) => console.log(`METROCLICK song=${player.currentTime.toFixed(3)} acc=${acc}`); metro.start(); }
      await togglePlay();
      let n = 0;
      const iv = setInterval(() => {
        console.log(`POS t=${player.currentTime.toFixed(2)} playing=${player.isPlaying}`);
        if (++n >= 10 || !player.isPlaying) clearInterval(iv);
      }, 350);
    }
  });
}

(async function init() {
  buildEq();
  applyPitch();
  applySpeed();
  applyVolume();
  applyVideoOffset();
  applyEq();
  updateAutoNormBtn();
  updateTuningAutoBtn();
  updatePitchLockBtn();
  updateQualityBtns();
  player.setQuality(engineQuality); // apply the saved per-machine engine choice
  els.metroBpm.value = metro.bpm;
  buildModelPicker();
  buildTuner();
  let savedTunerMode = 'beep';
  try { savedTunerMode = localStorage.getItem('tunerMode') || 'beep'; } catch {}
  setTunerMode(savedTunerMode);
  try {
    const v = await window.api.version();
    setStatus(`pronto · Electron ${v.electron}`);
  } catch {
    setStatus('pronto');
  }
})();
