/* Synthesised ride soundtrack: engine, wind and a slow night-drive synth score. No audio files. */
import { clamp, smooth } from './util';

const CHORDS = [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [130.81, 196, 261.63, 329.63], [98, 146.83, 196, 246.94]]; // Am F C G

export function createRideAudio() {
  let C: AudioContext | null = null, on = false, next = 0, step = 0, timer = 0, energy = 0.4;
  let master: GainNode, verb: ConvolverNode, e1: OscillatorNode, e2: OscillatorNode, ef: BiquadFilterNode, eg: GainNode, wg: GainNode, wf: BiquadFilterNode, synth: GainNode, pad: OscillatorNode[] = [], padF: BiquadFilterNode, noise: AudioBuffer;

  const note = (f: number, t: number, len: number, vol: number, type: OscillatorType, cut: number) => {
    const o = C!.createOscillator(), g = C!.createGain(), q = C!.createBiquadFilter(); o.type = type; o.frequency.value = f; q.type = 'lowpass'; q.Q.value = 5; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * 0.3, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(q).connect(g).connect(synth); o.start(t); o.stop(t + len + 0.05);
  };
  const kick = (t: number) => { const o = C!.createOscillator(), g = C!.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.14); g.gain.setValueAtTime(0.34, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g).connect(master); o.start(t); o.stop(t + 0.35); };
  const tick = () => {
    if (!C || !on) return;
    const d = 60 / 92 / 4;
    while (next < C.currentTime + 0.25) {
      const bar = Math.floor(step / 16) % 4, k = step % 16, ch = CHORDS[bar];
      if (k === 0) pad.forEach((o, i) => o.frequency.setTargetAtTime(ch[i % 4] * (i > 3 ? 2 : 1), next, 0.12));
      note(ch[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] * 2, next, 0.3, 0.035 + energy * 0.035, 'sawtooth', 700 + energy * 2200);
      if (k % 2 === 0) note(ch[0] / 2, next, 0.22, 0.1 + energy * 0.08, 'sawtooth', 320);
      if (energy > 0.5 && k % 4 === 0) kick(next);
      if (energy > 0.6 && k % 8 === 4) { const s = C.createBufferSource(), g = C.createGain(), f = C.createBiquadFilter(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 1900; g.gain.setValueAtTime(0.1, next); g.gain.exponentialRampToValueAtTime(0.0001, next + 0.22); s.connect(f).connect(g); g.connect(master); g.connect(verb); s.start(next); s.stop(next + 0.25); }
      next += d; step++;
    }
  };

  return {
    get on() { return on; },
    start() {
      on = true;
      if (C) { C.resume(); next = C.currentTime + 0.1; master.gain.setTargetAtTime(0.8, C.currentTime, 0.4); return; }
      C = new AudioContext(); master = C.createGain(); master.gain.value = 0; const lim = C.createDynamicsCompressor(); master.connect(lim).connect(C.destination); master.gain.setTargetAtTime(0.8, C.currentTime, 1);
      const ir = C.createBuffer(2, C.sampleRate * 3, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
      verb = C.createConvolver(); verb.buffer = ir; const vg = C.createGain(); vg.gain.value = 0.4; verb.connect(vg).connect(master);
      synth = C.createGain(); synth.gain.value = 1; const dl = C.createDelay(1), fb = C.createGain(); dl.delayTime.value = (60 / 92) * 0.75; fb.gain.value = 0.36; synth.connect(master); synth.connect(verb); synth.connect(dl); dl.connect(fb).connect(dl); fb.connect(master);
      noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      e1 = C.createOscillator(); e1.type = 'sawtooth'; e2 = C.createOscillator(); e2.type = 'square'; const g2 = C.createGain(); g2.gain.value = 0.25; ef = C.createBiquadFilter(); ef.type = 'lowpass'; ef.Q.value = 3; eg = C.createGain(); eg.gain.value = 0; e1.connect(ef); e2.connect(g2).connect(ef); ef.connect(eg).connect(master);
      const ns = C.createBufferSource(); ns.buffer = noise; ns.loop = true; wf = C.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 0.6; wg = C.createGain(); wg.gain.value = 0; ns.connect(wf).connect(wg).connect(master);
      const pg = C.createGain(); pg.gain.value = 0.05; padF = C.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 600; pg.connect(padF); padF.connect(master); padF.connect(verb);
      pad = Array.from({ length: 8 }, (_, i) => { const o = C!.createOscillator(); o.type = 'sawtooth'; o.frequency.value = CHORDS[0][i % 4] * (i > 3 ? 2 : 1); o.detune.value = (i % 3 - 1) * 9; const g = C!.createGain(); g.gain.value = i > 3 ? 0.3 : 0.6; o.connect(g).connect(pg); o.start(); return o; });
      [e1, e2, ns].forEach((n) => n.start()); next = C.currentTime + 0.1; timer = window.setInterval(tick, 80);
    },
    stop() { on = false; if (C) { master.gain.setTargetAtTime(0, C.currentTime, 0.2); } },
    update(kmh: number, P: number) {
      if (!C || !on) return; const t = C.currentTime, k = clamp(kmh / 80);
      energy = 0.25 + smooth(0.04, 0.2, P) * 0.5 - smooth(0.34, 0.4, P) * 0.35 + smooth(0.56, 0.62, P) * 0.5 - smooth(0.93, 1, P) * 0.5;
      e1.frequency.setTargetAtTime(34 + kmh * 0.8, t, 0.15); e2.frequency.setTargetAtTime(68 + kmh * 1.6, t, 0.15); ef.frequency.setTargetAtTime(200 + kmh * 10, t, 0.2); eg.gain.setTargetAtTime(kmh > 1 ? 0.025 + k * 0.05 : 0.012, t, 0.3);
      wg.gain.setTargetAtTime(k * 0.05, t, 0.3); wf.frequency.setTargetAtTime(500 + kmh * 10, t, 0.3); padF.frequency.setTargetAtTime(450 + energy * 1500, t, 0.8);
    },
    dispose() { clearInterval(timer); on = false; C?.close(); C = null; },
  };
}
export type RideAudio = ReturnType<typeof createRideAudio>;
