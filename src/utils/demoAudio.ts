interface NoteEvent {
  t: number;
  m: number;
  d: number;
  v?: number;
  decay?: number;
}

function encodeWavFromSamples(samples: Float32Array, sampleRate = 22050): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function synthPiece(notes: NoteEvent[], totalSec: number, sampleRate = 22050): Blob {
  const len = Math.floor(totalSec * sampleRate);
  const buf = new Float32Array(len);
  for (const n of notes) {
    const start = Math.floor(n.t * sampleRate);
    const dur = Math.floor(n.d * sampleRate);
    const freq = midiToFreq(n.m);
    const amp = n.v ?? 0.18;
    const decay = n.decay ?? 1.6;
    for (let i = 0; i < dur && start + i < len; i++) {
      const t = i / sampleRate;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * decay);
      const wave =
        Math.sin(2 * Math.PI * freq * t) * 0.72 +
        Math.sin(4 * Math.PI * freq * t) * 0.2 +
        Math.sin(6 * Math.PI * freq * t) * 0.08;
      buf[start + i] += wave * env * amp;
    }
  }
  return encodeWavFromSamples(buf, sampleRate);
}

export type DemoAudioKind = 'satie' | 'bach' | 'debussy' | 'chopin' | 'seneca' | 'tao';

export function createDemoAudioBlob(kind: DemoAudioKind): Blob {
  if (kind === 'satie') {
    const notes: NoteEvent[] = [];
    const chords: [number, number[]][] = [
      [43, [59, 62, 66]],
      [38, [57, 61, 66]],
      [43, [59, 62, 66]],
      [38, [57, 61, 66]],
      [43, [59, 62, 66]],
      [38, [57, 61, 66]],
      [43, [59, 62, 66]],
      [38, [57, 61, 66]],
    ];
    const melody = [78, 81, 79, 78, 73, 71, 73, 74, 69, 71, 73, 74, 78, 76, 74, 71];
    let t = 0;
    for (let rep = 0; rep < 2; rep++) {
      for (let b = 0; b < chords.length; b++) {
        const [bass, triad] = chords[b];
        notes.push({ t, m: bass, d: 2.3, v: 0.18, decay: 1.1 });
        triad.forEach((m) => notes.push({ t: t + 0.75, m, d: 1.5, v: 0.11, decay: 1.4 }));
        const m1 = melody[(b * 2) % melody.length];
        const m2 = melody[(b * 2 + 1) % melody.length];
        notes.push({ t: t + 0.75, m: m1, d: 0.85, v: 0.17, decay: 1.5 });
        notes.push({ t: t + 1.5, m: m2, d: 0.9, v: 0.16, decay: 1.5 });
        t += 2.25;
      }
    }
    return synthPiece(notes, 38);
  }

  if (kind === 'bach') {
    const notes: NoteEvent[] = [];
    const patterns = [
      [60, 64, 67, 72, 76, 67, 72, 76],
      [60, 62, 69, 74, 77, 69, 74, 77],
      [59, 62, 67, 74, 77, 67, 74, 77],
      [60, 64, 67, 72, 76, 67, 72, 76],
      [60, 64, 69, 76, 81, 69, 76, 81],
      [60, 62, 66, 69, 74, 66, 69, 74],
      [59, 62, 67, 74, 79, 67, 74, 79],
      [59, 60, 64, 67, 72, 64, 67, 72],
    ];
    let t = 0;
    for (let r = 0; r < 2; r++) {
      for (const p of patterns) {
        for (let i = 0; i < p.length; i++) {
          notes.push({ t: t + i * 0.24, m: p[i], d: 1.2, v: i === 0 ? 0.18 : 0.13, decay: 2.2 });
        }
        t += 1.92;
      }
    }
    return synthPiece(notes, 33);
  }

  if (kind === 'debussy') {
    const notes: NoteEvent[] = [];
    const seq = [
      [65, 68, 72, 77],
      [63, 67, 70, 75],
      [61, 65, 68, 73],
      [60, 63, 68, 72],
      [58, 61, 65, 70],
      [56, 60, 63, 68],
      [58, 63, 67, 70],
      [60, 63, 68, 72],
    ];
    let t = 0;
    for (let r = 0; r < 2; r++) {
      for (const ch of seq) {
        ch.forEach((m, idx) => notes.push({ t: t + idx * 0.14, m, d: 2.2, v: 0.14, decay: 1.1 }));
        notes.push({ t: t + 1.1, m: ch[3] + 2, d: 1.2, v: 0.15, decay: 1.3 });
        t += 2.2;
      }
    }
    return synthPiece(notes, 37);
  }

  if (kind === 'chopin') {
    const notes: NoteEvent[] = [];
    const prog: [number, number[], number][] = [
      [51, [58, 63, 67], 70],
      [55, [58, 63, 67], 79],
      [56, [60, 63, 68], 77],
      [58, [62, 65, 70], 75],
      [51, [58, 63, 67], 74],
      [53, [58, 62, 68], 72],
      [58, [62, 65, 70], 70],
      [51, [58, 63, 67], 75],
    ];
    let t = 0;
    for (let r = 0; r < 2; r++) {
      for (const [b, ch, mel] of prog) {
        notes.push({ t, m: b, d: 2.0, v: 0.17, decay: 1.2 });
        ch.forEach((m, idx) => notes.push({ t: t + 0.4 + idx * 0.35, m, d: 1.2, v: 0.1, decay: 1.6 }));
        notes.push({ t: t + 0.2, m: mel, d: 1.8, v: 0.18, decay: 1.0 });
        t += 2.0;
      }
    }
    return synthPiece(notes, 34);
  }

  const notes: NoteEvent[] = [];
  const scale = kind === 'seneca' ? [57, 60, 64, 67, 69, 72] : [55, 57, 60, 62, 64, 67];
  for (let t = 0; t < 116; t += 3.2) {
    const root = scale[Math.floor((t / 3.2) % scale.length)];
    notes.push({ t, m: root - 12, d: 3.1, v: 0.11, decay: 0.8 });
    notes.push({ t: t + 0.4, m: root, d: 2.2, v: 0.14, decay: 1.2 });
    notes.push({ t: t + 1.3, m: root + 4, d: 1.6, v: 0.1, decay: 1.4 });
  }
  return synthPiece(notes, 120);
}
