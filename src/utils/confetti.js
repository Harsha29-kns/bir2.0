const CONFETTI_COLORS = [
  "#8b1538",
  "#c83e5b",
  "#e96b85",
  "#e6b85c",
  "#f7d98c",
  "#ffffff",
];

let canvasRef = null;
const pieces = [];
let rafId = null;

export function registerConfettiCanvas(el) {
  canvasRef = el;
  if (canvasRef) {
    canvasRef.width = window.innerWidth;
    canvasRef.height = window.innerHeight;
  }
}

export function launchConfetti(
  originX = window.innerWidth / 2,
  originY = window.innerHeight * 0.35,
  amount = 85
) {
  if (!canvasRef) return;
  if (
    canvasRef.width !== window.innerWidth ||
    canvasRef.height !== window.innerHeight
  ) {
    canvasRef.width = window.innerWidth;
    canvasRef.height = window.innerHeight;
  }

  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 9;
    pieces.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4.2,
      w: 6 + Math.random() * 7,
      h: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      life: 1,
      decay: 0.009 + Math.random() * 0.008,
      circle: i % 5 === 0,
    });
  }

  if (!rafId) {
    rafId = requestAnimationFrame(tick);
  }
}

function tick() {
  if (!canvasRef) {
    rafId = null;
    return;
  }
  const ctx = canvasRef.getContext("2d");
  ctx.clearRect(0, 0, canvasRef.width, canvasRef.height);

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.vy += 0.19;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vRot;
    p.life -= p.decay;

    if (p.life <= 0 || p.y > canvasRef.height + 30) {
      pieces.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.circle) {
      ctx.beginPath();
      ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    ctx.restore();
  }

  if (pieces.length > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    rafId = null;
    ctx.clearRect(0, 0, canvasRef.width, canvasRef.height);
  }
}

// Synthesized Web Audio Music-Box Happy Birthday Melody
const MELODY = [
  [60, 320], [60, 220], [62, 520], [60, 520], [65, 520], [64, 950],
  [60, 320], [60, 220], [62, 520], [60, 520], [67, 520], [65, 950],
  [60, 320], [60, 220], [72, 520], [69, 520], [65, 520], [64, 520], [62, 900],
  [70, 320], [70, 220], [69, 520], [65, 520], [67, 520], [65, 1100],
];

let audioCtx = null;

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function playChime(freq, durationSec = 0.6) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const harmonic = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const hGain = audioCtx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  harmonic.type = "triangle";
  harmonic.frequency.setValueAtTime(freq * 2, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

  hGain.gain.setValueAtTime(0.03, now);
  hGain.gain.exponentialRampToValueAtTime(0.0005, now + durationSec * 0.65);

  osc.connect(gain);
  harmonic.connect(hGain);
  hGain.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  harmonic.start(now);
  osc.stop(now + durationSec + 0.05);
  harmonic.stop(now + durationSec + 0.05);
}

export function createMelodyPlayer() {
  let active = false;
  let timer = null;
  let idx = 0;

  function step() {
    if (!active) return;
    const [midi, dur] = MELODY[idx % MELODY.length];
    playChime(midiToFreq(midi), Math.max(0.45, dur / 900));
    idx++;
    timer = setTimeout(step, dur);
  }

  return {
    start() {
      active = true;
      idx = 0;
      step();
    },
    stop() {
      active = false;
      if (timer) clearTimeout(timer);
    },
  };
}
