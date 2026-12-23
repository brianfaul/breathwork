(() => {
'use strict';

/* ---------------- Techniques ---------------- */
// Each phase declares its own target (1 = full inhale, 0 = full exhale) rather
// than a fixed key, so any sequence of phases works — including the custom
// builder's user-defined timing and patterns with an odd number of phases.
const TECHNIQUES = [
  {
    id: 'box', name: 'Box', meta: '3-3-3-3',
    desc: 'Equal parts inhale, hold, exhale, hold. A gentler count than the classic Navy SEAL version — steady and easy to sustain.',
    phases: [
      { label: 'Breathe In', dur: 3, target: 1 },
      { label: 'Hold', dur: 3, target: 1 },
      { label: 'Breathe Out', dur: 3, target: 0 },
      { label: 'Hold', dur: 3, target: 0 },
    ],
  },
  {
    id: '478', name: 'Calm Exhale', meta: '3-5-6',
    desc: "A gentler pace inspired by Dr. Andrew Weil's 4-7-8 method — a short hold and a long exhale to melt tension. Work up to the full 4-7-8 count as it gets easier.",
    phases: [
      { label: 'Breathe In', dur: 3, target: 1 },
      { label: 'Hold', dur: 5, target: 1 },
      { label: 'Breathe Out', dur: 6, target: 0 },
    ],
  },
  {
    id: 'full478', name: '4-7-8', meta: '4-7-8',
    desc: "The full 4-7-8 count from Dr. Andrew Weil: breathe in for 4, hold for 7, breathe out slowly for 8. If the longer hold feels hard, start with Calm Exhale and work up to this.",
    phases: [
      { label: 'Breathe In', dur: 4, target: 1 },
      { label: 'Hold', dur: 7, target: 1 },
      { label: 'Breathe Out', dur: 8, target: 0 },
    ],
  },
  {
    id: 'coherent', name: 'Coherent', meta: '5-5',
    desc: 'Smooth, even breathing at about 6 breaths a minute to balance your nervous system.',
    phases: [
      { label: 'Breathe In', dur: 5, target: 1 },
      { label: 'Breathe Out', dur: 5, target: 0 },
    ],
  },
  {
    id: 'belly', name: 'Deep Belly', meta: '4-5',
    desc: "Slow diaphragmatic breathing with an extended exhale to trigger your body's relaxation response.",
    phases: [
      { label: 'Breathe In', dur: 4, target: 1 },
      { label: 'Breathe Out', dur: 5, target: 0 },
    ],
  },
  {
    id: 'triangle', name: 'Triangle', meta: '3-3-3',
    desc: 'Three equal parts — inhale, hold, exhale — with no pause at the bottom. A simple, steady rhythm.',
    phases: [
      { label: 'Breathe In', dur: 3, target: 1 },
      { label: 'Hold', dur: 3, target: 1 },
      { label: 'Breathe Out', dur: 3, target: 0 },
    ],
  },
  {
    id: 'relaxing', name: 'Relaxing', meta: '3-3-5',
    desc: 'A short hold and a long, easy exhale — a gentle ratio for taking the edge off anxiety.',
    phases: [
      { label: 'Breathe In', dur: 3, target: 1 },
      { label: 'Hold', dur: 3, target: 1 },
      { label: 'Breathe Out', dur: 5, target: 0 },
    ],
  },
  {
    id: 'custom', name: 'Custom', meta: '',
    desc: 'Set your own inhale, hold, and exhale timing below.',
    phases: null,
  },
];
const CUSTOM_LIMITS = {
  inhale: { min: 2, max: 15 },
  hold1: { min: 0, max: 15 },
  exhale: { min: 2, max: 15 },
  hold2: { min: 0, max: 15 },
};
function getTechniquePhases(id) {
  if (id !== 'custom') return techniqueById(id).phases;
  const c = state.custom;
  const phases = [{ label: 'Breathe In', dur: c.inhale, target: 1 }];
  if (c.hold1 > 0) phases.push({ label: 'Hold', dur: c.hold1, target: 1 });
  phases.push({ label: 'Breathe Out', dur: c.exhale, target: 0 });
  if (c.hold2 > 0) phases.push({ label: 'Hold', dur: c.hold2, target: 0 });
  return phases;
}
function toneFor(target, isHold) {
  if (target === 1) return isHold ? 784 : 660;
  return isHold ? 330 : 392;
}
const DURATIONS = [
  { label: '1 min', value: 60 },
  { label: '3 min', value: 180 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
  { label: 'Open', value: 0 },
];

const byId = (id) => document.getElementById(id);
const $ = (sel, ctx) => (ctx || document).querySelector(sel);

/* ---------------- Persisted settings ---------------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('tidal.' + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  },
  set(key, val) { try { localStorage.setItem('tidal.' + key, JSON.stringify(val)); } catch (e) {} },
};

const state = {
  technique: store.get('technique', 'box'),
  duration: store.get('duration', 180),
  sound: store.get('sound', true),
  haptics: store.get('haptics', true),
  voice: store.get('voice', true),
  custom: store.get('custom', { inhale: 3, hold1: 3, exhale: 5, hold2: 0 }),
};

/* ---------------- Voice cues (pre-recorded clips) ---------------- */
const VOICE_CLIPS = {
  'Breathe In': 'audio/breathe-in.mp3',
  'Hold': 'audio/hold.mp3',
  'Breathe Out': 'audio/breathe-out.mp3',
};

class VoiceEngine {
  constructor() {
    this.clips = {};
    Object.entries(VOICE_CLIPS).forEach(([label, src]) => {
      const el = new Audio(src);
      el.preload = 'auto';
      this.clips[label] = el;
    });
  }
  say(label) {
    const clip = this.clips[label];
    if (!clip) return;
    this.stop();
    clip.currentTime = 0;
    clip.play().catch(() => {});
  }
  sayAll() {
    const order = ['Breathe In', 'Hold', 'Breathe Out'];
    const playNext = (i) => {
      if (i >= order.length) return;
      const clip = this.clips[order[i]];
      clip.currentTime = 0;
      clip.onended = () => playNext(i + 1);
      clip.play().catch(() => {});
    };
    this.stop();
    playNext(0);
  }
  stop() {
    Object.values(this.clips).forEach((a) => {
      a.onended = null;
      try { a.pause(); a.currentTime = 0; } catch (e) {}
    });
  }
}
const voiceEngine = new VoiceEngine();
function speakPhase(label) {
  if (state.voice) voiceEngine.say(label);
}

/* ---------------- Audio engine (synthesized phase chimes) ---------------- */
class AudioEngine {
  constructor() { this.ctx = null; this.master = null; this.muted = false; }
  ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setMuted(m) { this.muted = m; }
  chime(freq) {
    if (this.muted) return;
    this.ensure();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    const delay = ctx.createDelay(); delay.delayTime.value = 0.22;
    const feedback = ctx.createGain(); feedback.gain.value = 0.16;
    osc.connect(gain); gain.connect(this.master);
    gain.connect(delay); delay.connect(feedback); feedback.connect(delay); delay.connect(this.master);
    osc.start(now); osc.stop(now + 1.7);
  }
}
const audio = new AudioEngine();

function vibrate(ms) {
  if (state.haptics && navigator.vibrate) navigator.vibrate(ms);
}

/* ---------------- Canvas scene: bioluminescent tide ---------------- */
const canvas = byId('scene');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
const ACCENT = '#2dd4bf';

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize, { passive: true });
resize();

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c1, c2, t) {
  const a = hexToRgb(c1), b = hexToRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
function easeInOutSine(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }

function makeParticle(spawnAnywhere) {
  return {
    fx: Math.random(),
    fy: spawnAnywhere ? Math.random() : 1 + Math.random() * 0.08,
    r: 1 + Math.random() * 2.4,
    speed: 0.01 + Math.random() * 0.018,
    drift: (Math.random() - 0.5) * 0.006,
    twinkleSpeed: 0.4 + Math.random() * 1.1,
    twinkleOffset: Math.random() * Math.PI * 2,
  };
}
const particles = Array.from({ length: 30 }, () => makeParticle(true));

function makeBubble(spawnAnywhere) {
  return {
    fx: Math.random(),
    fy: spawnAnywhere ? Math.random() : 1 + Math.random() * 0.1,
    r: 7 + Math.random() * 17,
    speed: 0.006 + Math.random() * 0.012,
    wobbleSpeed: 0.3 + Math.random() * 0.5,
    wobbleAmp: 0.008 + Math.random() * 0.016,
    wobbleOffset: Math.random() * Math.PI * 2,
    baseAlpha: 0.09 + Math.random() * 0.13,
  };
}
const bubbles = Array.from({ length: 38 }, () => makeBubble(true));

const NIGHT = ['#04060c', '#0a111f', '#0e1830'];
const DAWN = ['#0b1220', '#111e34', '#17293f'];

let lastFrame = performance.now();

function renderScene(now, breathValue, dawnProgress) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  // sky
  const top = lerpColor(NIGHT[0], DAWN[0], dawnProgress);
  const mid = lerpColor(NIGHT[1], DAWN[1], dawnProgress);
  const bot = lerpColor(NIGHT[2], DAWN[2], dawnProgress);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top); sky.addColorStop(0.55, mid); sky.addColorStop(1, bot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // inhale glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.38, Math.max(W, H) * 0.6);
  glow.addColorStop(0, rgba(ACCENT, 0.06 * breathValue));
  glow.addColorStop(1, rgba(ACCENT, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // particles rising from the tide
  particles.forEach((p) => {
    p.fy -= p.speed * dt;
    p.fx += p.drift * dt;
    if (p.fx < 0) p.fx += 1; if (p.fx > 1) p.fx -= 1;
    if (p.fy < -0.06) Object.assign(p, makeParticle(false));
    const x = p.fx * W, y = p.fy * H;
    const twinkle = 0.5 + 0.5 * Math.sin(now / 1000 * p.twinkleSpeed + p.twinkleOffset);
    const alpha = (0.08 + 0.32 * twinkle) * (0.45 + 0.55 * breathValue);
    const rad = p.r * (0.85 + 0.35 * breathValue) * 3.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(ACCENT, alpha));
    g.addColorStop(1, rgba(ACCENT, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  });

  // rising bubbles, larger and closer than the background particles
  const bubbleSpeedMul = 0.6 + 0.8 * breathValue;
  bubbles.forEach((b) => {
    b.fy -= b.speed * bubbleSpeedMul * dt;
    if (b.fy < -0.08) Object.assign(b, makeBubble(false));
    const wobble = Math.sin(now / 1000 * b.wobbleSpeed + b.wobbleOffset) * b.wobbleAmp;
    const x = (b.fx + wobble) * W, y = b.fy * H;
    const r = b.r * (0.85 + 0.3 * breathValue);
    const alpha = b.baseAlpha * (0.6 + 0.4 * breathValue);

    const fill = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    fill.addColorStop(0, rgba(ACCENT, alpha * 1.3));
    fill.addColorStop(0.7, rgba(ACCENT, alpha * 0.3));
    fill.addColorStop(1, rgba(ACCENT, 0));
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = rgba(ACCENT, alpha * 1.9);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = rgba('#ffffff', alpha * 2.2);
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2); ctx.fill();
  });

  // tide waves
  const baseline = H * (0.9 - breathValue * 0.055);
  drawWave(now, baseline + 20, 18, 2.0, -0.35, 0.08);
  drawWave(now, baseline, 12, 1.35, 0.55, 0.12);

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawWave(now, baseline, amplitude, waveCount, speed, alpha) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, baseline);
  const step = Math.max(6, W / 90);
  for (let x = 0; x <= W; x += step) {
    const y = baseline + amplitude * Math.sin((x / W) * Math.PI * 2 * waveCount + now / 1000 * speed * Math.PI * 2);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = rgba(ACCENT, alpha);
  ctx.fill();
}

/* ---------------- Breathing session state machine ---------------- */
const session = {
  running: false, paused: false,
  phases: [], phaseIndex: 0, cycleNum: 1,
  value: 0, startValue: 0, targetValue: 1,
  phaseStartTime: 0, sessionStartTime: 0, pausedAt: 0,
  totalDuration: 0,
};

const els = {
  setup: byId('setupScreen'), sessionScreen: byId('sessionScreen'), complete: byId('completeScreen'),
  techniqueList: byId('techniqueList'), techniqueDesc: byId('techniqueDesc'), durationList: byId('durationList'),
  customEditor: byId('customEditor'),
  soundToggle: byId('soundToggle'), hapticsToggle: byId('hapticsToggle'), voiceToggle: byId('voiceToggle'),
  voiceTestBtn: byId('voiceTestBtn'),
  beginBtn: byId('beginBtn'), installBtn: byId('installBtn'),
  stopBtn: byId('stopBtn'), pauseBtn: byId('pauseBtn'), sessionSoundBtn: byId('sessionSoundBtn'),
  sessionTimer: byId('sessionTimer'), ring: byId('ringProgress'), phaseLabel: byId('phaseLabel'),
  phaseCount: byId('phaseCount'), cycleCount: byId('cycleCount'), liveRegion: byId('liveRegion'),
  completeStats: byId('completeStats'), doneBtn: byId('doneBtn'), againBtn: byId('againBtn'),
};

const RING_CIRC = 2 * Math.PI * 108;
els.ring.style.strokeDasharray = String(RING_CIRC);

function showScreen(name) {
  ['setup', 'sessionScreen', 'complete'].forEach((k) => {
    els[k].dataset.visible = String(k === name);
  });
}

function techniqueById(id) { return TECHNIQUES.find((t) => t.id === id); }

function formatTime(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/* ---- setup screen rendering ---- */
function customMetaText() {
  const c = state.custom;
  return `${c.inhale}-${c.hold1}-${c.exhale}-${c.hold2}`;
}
function renderTechniqueList() {
  els.techniqueList.innerHTML = '';
  TECHNIQUES.forEach((t) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'technique-card';
    btn.dataset.id = t.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(t.id === state.technique));
    const meta = t.id === 'custom' ? customMetaText() : t.meta;
    btn.innerHTML = `<span class="t-name">${t.name}</span><span class="t-meta">${meta}</span>`;
    btn.addEventListener('click', () => selectTechnique(t.id));
    els.techniqueList.appendChild(btn);
  });
  els.techniqueDesc.textContent = techniqueById(state.technique).desc;
  els.customEditor.hidden = state.technique !== 'custom';
}

function selectTechnique(id) {
  state.technique = id;
  store.set('technique', id);
  [...els.techniqueList.children].forEach((child, i) => {
    child.setAttribute('aria-checked', String(TECHNIQUES[i].id === id));
  });
  els.techniqueDesc.textContent = techniqueById(id).desc;
  els.customEditor.hidden = id !== 'custom';
}

function updateCustomMeta() {
  const card = els.techniqueList.querySelector('[data-id="custom"] .t-meta');
  if (card) card.textContent = customMetaText();
}

function renderCustomEditor() {
  ['inhale', 'hold1', 'exhale', 'hold2'].forEach((key) => {
    const valueEl = els.customEditor.querySelector(`.stepper-row[data-phase="${key}"] .stepper-value`);
    const v = state.custom[key];
    if (valueEl) valueEl.textContent = v === 0 ? 'Off' : v + 's';
  });
  updateCustomMeta();
}

els.customEditor.addEventListener('click', (e) => {
  const btn = e.target.closest('.stepper-btn');
  if (!btn) return;
  const row = btn.closest('.stepper-row');
  const key = row.dataset.phase;
  const dir = Number(btn.dataset.dir);
  const { min, max } = CUSTOM_LIMITS[key];
  state.custom[key] = Math.min(max, Math.max(min, state.custom[key] + dir));
  store.set('custom', state.custom);
  renderCustomEditor();
});

function renderDurationList() {
  els.durationList.innerHTML = '';
  DURATIONS.forEach((d) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(d.value === state.duration));
    btn.textContent = d.label;
    btn.addEventListener('click', () => selectDuration(d.value));
    els.durationList.appendChild(btn);
  });
}
function selectDuration(value) {
  state.duration = value;
  store.set('duration', value);
  [...els.durationList.children].forEach((child, i) => {
    child.setAttribute('aria-checked', String(DURATIONS[i].value === value));
  });
}

function setHidden(el, hide) {
  // SVG elements don't reliably honor the `hidden` attribute/CSS pseudo across
  // browsers, so visibility is driven by an explicit class instead.
  el.classList.toggle('icon-hidden', hide);
  if (hide) el.setAttribute('hidden', ''); else el.removeAttribute('hidden');
}
function setSoundUI(btn, on) {
  if (btn.getAttribute('role') === 'switch') btn.setAttribute('aria-checked', String(on));
  else btn.setAttribute('aria-pressed', String(on));
  setHidden($('.icon-sound-on', btn), !on);
  setHidden($('.icon-sound-off', btn), on);
  const stateLabel = $('.sound-switch-state', btn);
  if (stateLabel) stateLabel.textContent = on ? 'Phase chimes' : 'Muted';
}
function applySound(on) {
  state.sound = on;
  store.set('sound', on);
  setSoundUI(els.soundToggle, on);
  setSoundUI(els.sessionSoundBtn, on);
  audio.setMuted(!on);
}
els.soundToggle.addEventListener('click', () => applySound(!state.sound));
els.sessionSoundBtn.addEventListener('click', () => applySound(!state.sound));

function applyVoice(on) {
  state.voice = on;
  store.set('voice', on);
  els.voiceToggle.setAttribute('aria-pressed', String(on));
  if (!on) voiceEngine.stop();
}
els.voiceToggle.hidden = false;
els.voiceToggle.setAttribute('aria-pressed', String(state.voice));
els.voiceToggle.addEventListener('click', () => applyVoice(!state.voice));
els.voiceTestBtn.hidden = false;
els.voiceTestBtn.addEventListener('click', () => voiceEngine.sayAll());

if ('vibrate' in navigator) {
  els.hapticsToggle.hidden = false;
  els.hapticsToggle.setAttribute('aria-pressed', String(state.haptics));
  els.hapticsToggle.addEventListener('click', () => {
    state.haptics = !state.haptics;
    store.set('haptics', state.haptics);
    els.hapticsToggle.setAttribute('aria-pressed', String(state.haptics));
    if (state.haptics) vibrate(12);
  });
}

/* ---- keep the screen awake while a session is running ---- */
let wakeLock = null;
async function acquireWakeLock() {
  try {
    if (!('wakeLock' in navigator) || wakeLock) return;
    const lock = await navigator.wakeLock.request('screen');
    if (!session.running) { lock.release(); return; }
    wakeLock = lock;
    lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
  } catch (e) { wakeLock = null; }
}
function releaseWakeLock() {
  try { if (wakeLock) wakeLock.release(); } catch (e) {}
  wakeLock = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session.running) acquireWakeLock();
});

/* ---- session control ---- */
function startSession() {
  session.phases = getTechniquePhases(state.technique);
  session.phaseIndex = 0;
  session.cycleNum = 1;
  session.value = 0;
  session.startValue = 0;
  session.targetValue = session.phases[0].target;
  session.sessionStartTime = performance.now();
  session.phaseStartTime = session.sessionStartTime;
  session.totalDuration = state.duration;
  session.paused = false;
  session.running = true;
  acquireWakeLock();

  audio.ensure();
  audio.chime(toneFor(session.phases[0].target, false));
  speakPhase(session.phases[0].label);
  vibrate(12);

  els.phaseLabel.textContent = session.phases[0].label;
  els.cycleCount.textContent = 'Cycle 1';
  showScreen('sessionScreen');
}

function advancePhase(now) {
  const prevTarget = session.targetValue;
  session.startValue = session.targetValue;
  session.phaseIndex++;
  if (session.phaseIndex >= session.phases.length) {
    session.phaseIndex = 0;
    session.cycleNum++;
    if (session.totalDuration > 0) {
      const elapsed = (now - session.sessionStartTime) / 1000;
      if (elapsed >= session.totalDuration) { finishSession(now); return; }
    }
  }
  session.phaseStartTime = now;
  const phase = session.phases[session.phaseIndex];
  session.targetValue = phase.target;
  const isHold = phase.target === prevTarget;
  els.phaseLabel.textContent = phase.label;
  els.cycleCount.textContent = 'Cycle ' + session.cycleNum;
  els.liveRegion.textContent = phase.label;
  audio.chime(toneFor(phase.target, isHold));
  speakPhase(phase.label);
  vibrate(phase.target === 1 && !isHold ? 14 : 10);
}

function finishSession(now) {
  session.running = false;
  releaseWakeLock();
  voiceEngine.stop();
  const elapsedMin = Math.max(1, Math.round((now - session.sessionStartTime) / 60000));
  const cycles = Math.max(1, session.cycleNum - 1);
  els.completeStats.textContent = `${elapsedMin} minute${elapsedMin === 1 ? '' : 's'} · ${cycles} cycle${cycles === 1 ? '' : 's'}`;
  showScreen('complete');
}

function stopSession() {
  session.running = false;
  releaseWakeLock();
  voiceEngine.stop();
  showScreen('setup');
}

function togglePause() {
  if (!session.running) return;
  const now = performance.now();
  if (session.paused) {
    const pausedDuration = now - session.pausedAt;
    session.phaseStartTime += pausedDuration;
    session.sessionStartTime += pausedDuration;
    session.paused = false;
    els.pauseBtn.textContent = 'Pause';
  } else {
    session.paused = true;
    session.pausedAt = now;
    els.pauseBtn.textContent = 'Resume';
    voiceEngine.stop();
  }
}

els.beginBtn.addEventListener('click', startSession);
els.stopBtn.addEventListener('click', stopSession);
els.pauseBtn.addEventListener('click', togglePause);
els.doneBtn.addEventListener('click', () => showScreen('setup'));
els.againBtn.addEventListener('click', startSession);

/* ---- main loop: always animates the scene; drives the breath state machine when running ---- */
function tick(now) {
  let breathValue;
  let dawnProgress;

  if (session.running && !session.paused) {
    const phase = session.phases[session.phaseIndex];
    const elapsed = (now - session.phaseStartTime) / 1000;
    const progress = Math.min(1, elapsed / phase.dur);
    session.value = session.startValue + (session.targetValue - session.startValue) * easeInOutSine(progress);
    breathValue = session.value;

    const remaining = Math.max(1, Math.ceil(phase.dur - elapsed));
    els.phaseCount.textContent = String(remaining);
    els.ring.style.strokeDashoffset = String(RING_CIRC * (1 - progress));

    if (session.totalDuration > 0) {
      const remainingSession = Math.max(0, session.totalDuration - (now - session.sessionStartTime) / 1000);
      els.sessionTimer.textContent = formatTime(remainingSession);
    } else {
      els.sessionTimer.textContent = formatTime((now - session.sessionStartTime) / 1000);
    }

    if (progress >= 1) advancePhase(now);

    const denom = session.totalDuration > 0 ? session.totalDuration : 600;
    dawnProgress = Math.min(1, (now - session.sessionStartTime) / 1000 / denom);
  } else if (session.running && session.paused) {
    breathValue = session.value;
    const denom = session.totalDuration > 0 ? session.totalDuration : 600;
    dawnProgress = Math.min(1, (session.pausedAt - session.sessionStartTime) / 1000 / denom);
  } else {
    breathValue = (Math.sin((now / 4500) * Math.PI * 2) + 1) / 2;
    dawnProgress = 0.22 + 0.13 * Math.sin((now / 120000) * Math.PI * 2);
  }

  renderScene(now, breathValue, dawnProgress);
  requestAnimationFrame(tick);
}

/* ---------------- PWA install ---------------- */
let deferredPrompt = null;
const installTip = byId('installTip');
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
// On a slow connection this file can run with an older saved page, so don't count on the newer parts
const steps = window.installSteps || { button: 'Put on my home screen', device: 'phone', phone: true, html: '<p>Open your browser menu and choose <b>Add to Home Screen</b> or <b>Install</b>.</p>' };
const installLabel = byId('installLabel');
if (installLabel) installLabel.textContent = steps.button;
els.installBtn.hidden = !!isStandalone;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installTip.hidden = true;
});
els.installBtn.addEventListener('click', async () => {
  // Without the browser's own prompt (iPhone, for one), show the steps for this device
  if (!deferredPrompt) { installTip.innerHTML = steps.html; installTip.hidden = false; return; }
  const offer = deferredPrompt;
  deferredPrompt = null;
  offer.prompt();
  await offer.userChoice;
});
window.addEventListener('appinstalled', () => {
  els.installBtn.hidden = true;
  installTip.innerHTML = '<p>Done. Look for the new icon. The app works without internet too.</p>';
  installTip.hidden = false;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => {});
  });
  // When a new version takes over, reload once (but never in the middle of a breathing session)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    const setup = document.getElementById('setupScreen');
    if (setup && setup.dataset.visible !== 'true') return;
    reloaded = true;
    location.reload();
  });
}

/* ---------------- init ---------------- */
renderTechniqueList();
renderCustomEditor();
renderDurationList();
setSoundUI(els.soundToggle, state.sound);
setSoundUI(els.sessionSoundBtn, state.sound);
audio.setMuted(!state.sound);
requestAnimationFrame(tick);

})();

// ---- Visitor counter (counts every time the app is opened; tries two free services) ----
(function () {
  const el = document.getElementById('usageCounter');
  const num = document.getElementById('usageCount');
  if (!el || !num) return;
  const START = 1798; // people who had used the app before the counter was installed
  el.hidden = false;
  num.textContent = START.toLocaleString();
  const sources = [
    ['https://api.counterapi.dev/v1/brianfaul-breathwork/visitors/' + 'up', (d) => d.count],
    ['https://abacus.jasoncameron.dev/' + 'hit' + '/brianfaul-breathwork/visitors', (d) => d.value],
  ];
  const timeout = (ms) => (window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
  (async () => {
    for (const [url, pick] of sources) {
      try {
        const r = await fetch(url, { cache: 'no-store', signal: timeout(8000) });
        if (!r.ok) continue;
        const n = pick(await r.json());
        if (typeof n !== 'number') continue;
        num.textContent = (START + n).toLocaleString();
        return;
      } catch (e) {}
    }
    num.textContent = START.toLocaleString();
  })();
})();
