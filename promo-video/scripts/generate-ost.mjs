import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const FPS = 30;
const TOTAL_FRAMES = 1125; // 37.5 seconds @ 30fps | 120 BPM -> 15 frames = 1 beat, 60 frames = 1 bar
const TOTAL_SAMPLES = Math.floor((TOTAL_FRAMES / FPS) * SR);

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

const f2s = (frame) => Math.floor((frame / FPS) * SR);
const midi2freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

let seed = 1337420;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function addSample(idx, lVal, rVal = lVal) {
  if (idx < 0 || idx >= TOTAL_SAMPLES) return;
  left[idx] += lVal;
  right[idx] += rVal;
}

function addKick(startFrame, amp = 0.66) {
  const start = f2s(startFrame);
  const len = Math.floor(0.2 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const freq = 40 + 135 * Math.exp(-t * 34);
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.exp(-t * 15) * Math.min(1, i / 40);
    const click = Math.exp(-t * 170) * 0.42 * rand();
    const val = Math.tanh((Math.sin(phase) * 1.45 + click) * env) * amp;
    addSample(start + i, val, val);
  }
}

function addSnare(startFrame, amp = 0.42) {
  const start = f2s(startFrame);
  const len = Math.floor(0.17 * SR);
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const freq = 180 + 90 * Math.exp(-t * 42);
    phase += (2 * Math.PI * freq) / SR;
    const tone = Math.sin(phase) * Math.exp(-t * 26) * 0.55;
    const raw = rand();
    lp = lp * 0.35 + raw * 0.65;
    const noise = (raw - lp * 0.45) * Math.exp(-t * 17) * 0.9;
    const vL = (tone + noise) * amp;
    const vR = (tone + noise * (0.92 + 0.16 * Math.sin(i * 0.01))) * amp;
    addSample(start + i, vL, vR);
  }
}

function addHat(startFrame, amp = 0.13, dur = 0.05, pan = 0) {
  const start = f2s(startFrame);
  const len = Math.floor(dur * SR);
  let prev = 0;
  const gL = amp * (1 - Math.max(0, pan));
  const gR = amp * (1 + Math.min(0, pan));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rand();
    const hp = n - prev * 0.85;
    prev = n;
    const env = Math.exp(-t * (6 / dur));
    addSample(start + i, hp * env * gL, hp * env * gR);
  }
}

function addAcidBass(startFrame, midi, durSec = 0.26, amp = 0.32, bright = 1) {
  const start = f2s(startFrame);
  const len = Math.floor(durSec * SR);
  const freq = midi2freq(midi);
  let phase = 0;
  let filt = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    phase += freq / SR;
    const saw = (phase % 1) * 2 - 1;
    const sub = Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.5;
    const cutoff = Math.min(0.85, 0.08 + 0.5 * bright * Math.exp(-t * 12));
    filt += (saw - filt) * cutoff;
    const env = Math.min(1, i / 80) * Math.exp(-t * (4.0 / durSec));
    const val = Math.tanh((filt * 1.55 + sub) * 1.28) * env * amp;
    addSample(start + i, val, val);
  }
}

function addSynthStab(startFrame, midiNotes, durSec = 0.28, amp = 0.16, detune = 0.006) {
  const start = f2s(startFrame);
  const len = Math.floor(durSec * SR);
  for (const m of midiNotes) {
    const f1 = midi2freq(m);
    const f2 = f1 * (1 + detune);
    const f3 = f1 * (1 - detune);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const s1 = ((f1 * t) % 1) * 2 - 1;
      const s2 = ((f2 * t) % 1) * 2 - 1;
      const s3 = ((f3 * t) % 1) * 2 - 1;
      const env = Math.min(1, i / 120) * Math.exp(-t * (3.4 / durSec));
      const vL = (s1 * 0.5 + s2 * 0.5) * env * (amp / midiNotes.length);
      const vR = (s1 * 0.5 + s3 * 0.5) * env * (amp / midiNotes.length);
      addSample(start + i, vL, vR);
    }
  }
}

function addParryClang(startFrame, pitchMult = 1, amp = 0.68) {
  const start = f2s(startFrame);
  const len = Math.floor(0.48 * SR);
  const ratios = [1, 1.49, 2.31, 3.17, 4.11];
  const base = 710 * pitchMult;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const subFreq = 165 * Math.exp(-t * 18) + 34;
    const sub = Math.sin(2 * Math.PI * subFreq * t) * Math.exp(-t * 14) * 0.72;
    let metal = 0;
    for (let k = 0; k < ratios.length; k++) {
      const f = base * ratios[k];
      metal += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (7 + k * 4.5)) * (0.34 / (k + 1));
    }
    const shatter = rand() * Math.exp(-t * 26) * 0.42;
    const vL = Math.tanh((sub + metal + shatter) * 1.15) * amp;
    const vR = Math.tanh((sub + metal * 0.96 - shatter * 0.85) * 1.15) * amp;
    addSample(start + i, vL, vR);
  }
}

function addSlashRip(startFrame, pitchMult = 1, amp = 0.54) {
  const start = f2s(startFrame);
  const len = Math.floor(0.26 * SR);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rand();
    const cut = 0.45 * Math.exp(-t * 10) + 0.05;
    lp += (n - lp) * cut;
    const sweep = Math.sin(2 * Math.PI * (1400 * pitchMult * Math.exp(-t * 13) + 180) * t);
    const env = Math.min(1, i / 50) * Math.exp(-t * 12);
    const val = (lp * 1.2 + sweep * 0.45) * env * amp;
    addSample(start + i, val, val * 0.94);
  }
}

function addTimeWarpWhoosh(startFrame, amp = 0.58) {
  const start = f2s(startFrame);
  const len = Math.floor(0.42 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const freq = 960 * Math.exp(-t * 9) + 110;
    phase += (2 * Math.PI * freq) / SR;
    const chime = Math.sin(2 * Math.PI * (1568 + t * 900) * t) * Math.exp(-t * 10) * 0.25;
    const env = Math.min(1, i / 80) * Math.exp(-t * 7);
    const val = (Math.sin(phase) * 0.65 + chime) * env * amp;
    addSample(start + i, val, val * 1.05);
  }
}

function addDazeBoom(startFrame, amp = 0.8) {
  const start = f2s(startFrame);
  const len = Math.floor(0.9 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 125 * Math.exp(-t * 5) + 28;
    const sub = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 4) * 0.85;
    const brass =
      (Math.sin(2 * Math.PI * 110 * t) * 0.35 +
        Math.sin(2 * Math.PI * 165 * t) * 0.22 +
        Math.sin(2 * Math.PI * 220 * t) * 0.14) *
      Math.exp(-t * 5.2);
    const glass =
      (Math.sin(2 * Math.PI * 2217 * t) + Math.sin(2 * Math.PI * 3136 * t)) *
      Math.exp(-t * 17) *
      0.16;
    const noise = rand() * Math.exp(-t * 9.5) * 0.38;
    const val = Math.tanh((sub + brass + glass + noise) * 1.2) * amp;
    addSample(start + i, val, val);
  }
}

function addStaticCut(startFrame, dur = 0.08, amp = 0.26) {
  const start = f2s(startFrame);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.sin((t / dur) * Math.PI);
    addSample(start + i, rand() * env * amp, rand() * env * amp);
  }
}

function addAlarmSiren(startFrame, amp = 0.3) {
  const start = f2s(startFrame);
  const len = Math.floor(0.32 * SR);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = t < 0.1 ? 820 : t < 0.2 ? 560 : 940;
    const sq = Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1;
    const env = Math.exp(-t * 6.5);
    addSample(start + i, sq * env * amp * 0.45, sq * env * amp * 0.45);
  }
}

function addTerminalSlam(startFrame, idx) {
  const start = f2s(startFrame);
  const len = Math.floor(0.11 * SR);
  const baseF = 240 + idx * 44;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const tone = Math.sin(2 * Math.PI * baseF * t) * Math.exp(-t * 28);
    const click = rand() * Math.exp(-t * 65) * 0.55;
    const val = (tone * 0.5 + click) * 0.44;
    addSample(start + i, val, val);
  }
}

// =========================================================================
// 1. SCENE 1 (f 0 - 210): Cold Open Slop Barrage -> Slash Drop at f 180
// =========================================================================
{
  const end = f2s(174);
  for (let i = 0; i < end; i++) {
    const t = i / SR;
    const rise = 40 + (t / 5.8) * 30;
    const drone = Math.sin(2 * Math.PI * rise * t) * 0.2 * Math.min(1, t * 2);
    addSample(i, drone, drone);
  }
}
[6, 22, 42, 60, 78, 94].forEach((f, idx) => addTerminalSlam(f, idx));
addAlarmSiren(118, 0.34);
// Giant BACKSPACE slash right on "来粉碎它们吧！" (f 180)
addSlashRip(178, 1.28, 0.65);
addParryClang(180, 1.12, 0.72);
addDazeBoom(180, 0.55);

// =========================================================================
// 2. MAIN 120 BPM ZZZ ELECTRO-FUNK GROOVE (f 210 -> f 870)
// 1 beat = 15 frames (0.50s) | 16th-note step = 3.75 frames | 1 bar = 60 frames (2.0s)
// =========================================================================
const bassLine = [40, -1, 40, 43, 45, -1, 43, 42, 40, -1, 47, 45, 43, 42, 40, -1];
const leadLine = [64, -1, 67, -1, 71, 69, 67, -1, 64, -1, 74, 71, 69, -1, 67, -1];

for (let stepIdx = 0; ; stepIdx++) {
  const f = 210 + stepIdx * 3.75;
  if (f >= 870) break;
  const step = stepIdx % 16;
  const isClimax = f >= 615;

  if (step === 0 || step === 4 || step === 8 || step === 12 || (isClimax && step === 14)) {
    addKick(f, isClimax ? 0.72 : 0.64);
  }
  if (step === 4 || step === 12) {
    addSnare(f, isClimax ? 0.46 : 0.4);
  }
  if (step % 2 === 0 || isClimax) {
    const open = step % 4 === 2;
    addHat(f, open ? 0.14 : 0.075, open ? 0.085 : 0.036, step % 4 === 0 ? -0.35 : 0.35);
  }
  const bNote = bassLine[step];
  if (bNote > 0) {
    addAcidBass(f, bNote, 0.24, isClimax ? 0.34 : 0.3, isClimax ? 1.4 : 1.0);
  }
  if (step === 0) {
    addSynthStab(f, [52, 55, 59, 62], 0.28, 0.14);
  } else if (step === 10) {
    addSynthStab(f, [55, 59, 62, 66], 0.22, 0.12);
  }
  if (isClimax) {
    const lNote = leadLine[step];
    if (lNote > 0) {
      addSynthStab(f, [lNote, lNote + 12], 0.19, 0.13, 0.008);
    }
  }
}

// =========================================================================
// 3. SCENE 3 BOSS CUT STINGERS (f 375, 435, 495, 555 — 60f / 2.0s each!)
// =========================================================================
addStaticCut(373, 0.09, 0.3);
addSlashRip(375, 0.85, 0.42);

addStaticCut(433, 0.09, 0.3);
addParryClang(435, 0.82, 0.36);

addStaticCut(493, 0.09, 0.3);
addSynthStab(495, [64, 68, 71, 76, 83], 0.42, 0.24);

addStaticCut(553, 0.09, 0.3);
addAlarmSiren(555, 0.3);

// =========================================================================
// 4. SCENE 4 COMBAT CLIMAX SFX (f 615 -> 870)
// =========================================================================
addStaticCut(613, 0.08, 0.28);
// Beat 1 Perfect Parry ("少扯黑话！") at f 647
addParryClang(647, 1.0, 0.72);
// Beat 2 Perfect Parry ("没收破折号！") at f 707
addParryClang(707, 1.15, 0.75);
// Beat 3 Red Dodge ("不接！") at f 759
addAlarmSiren(745, 0.28);
addTimeWarpWhoosh(759, 0.65);
// Beat 4 DAZE 100% BREAK at f 789 + 3 Execution Slashes at f 807, 827, 847
addDazeBoom(789, 0.82);
addSlashRip(807, 1.1, 0.62);
addParryClang(807, 1.22, 0.48);
addSlashRip(827, 1.3, 0.64);
addParryClang(827, 1.38, 0.5);
addSlashRip(847, 1.55, 0.68);
addParryClang(847, 1.55, 0.56);

// =========================================================================
// 5. SCENE 5: WIPEOUT (f 870) + S+ STAMP (f 902) + OUTRO CHORDS (f 942)
// =========================================================================
addDazeBoom(870, 0.92);
addTimeWarpWhoosh(876, 0.45);
addKick(902, 0.78);
addParryClang(902, 1.35, 0.52);

// Final triumphant outro progression (f 942 -> 1125)
addKick(942, 0.68);
addSynthStab(942, [40, 52, 55, 59, 64, 67], 2.2, 0.3, 0.007);
addAcidBass(942, 40, 1.8, 0.32, 1.0);
addSnare(957, 0.35);
addKick(972, 0.58);
addSynthStab(972, [47, 59, 62, 66, 71], 2.5, 0.24, 0.006);
addKick(1032, 0.5);
addSynthStab(1032, [40, 52, 55, 59, 64, 71], 2.8, 0.24, 0.006);

// Master limiter + smooth fade-out tail (last 0.7s)
const fadeLen = Math.floor(0.7 * SR);
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  let g = 1;
  if (i > TOTAL_SAMPLES - fadeLen) {
    g = (TOTAL_SAMPLES - i) / fadeLen;
  }
  left[i] = Math.tanh(left[i] * 0.92) * g;
  right[i] = Math.tanh(right[i] * 0.92) * g;
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'trailer-ost.wav');

const dataSize = TOTAL_SAMPLES * 4;
const buf = Buffer.alloc(44 + dataSize);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + dataSize, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(dataSize, 40);

let offset = 44;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const sL = Math.max(-1, Math.min(1, left[i]));
  const sR = Math.max(-1, Math.min(1, right[i]));
  buf.writeInt16LE(Math.round(sL * 32767), offset);
  buf.writeInt16LE(Math.round(sR * 32767), offset + 2);
  offset += 4;
}

fs.writeFileSync(outPath, buf);
console.log(`Generated 120 BPM 37.5s trailer OST: ${outPath} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
