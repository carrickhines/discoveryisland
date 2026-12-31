// Reads lessons aloud with the iPad's own voice, and makes a few small sounds. It never listens.
const words = (t) => t.replace(/(\d+)\/(\d+)/g, '$1 over $2').replaceAll('×', ' times ').replaceAll('÷', ' divided by ').replaceAll('−', ' minus ').replaceAll('+', ' plus ').replaceAll('=', ' equals ').replaceAll('°', ' degrees').replace(/\bft\b/g, 'feet').replace(/\bin\b(?=[.,?]|$)/g, 'inches').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '');
export function makeVoice(on) {
  const synth = window.speechSynthesis; let ctx = null, voice = null; const self = { on };
  const pick = () => { const l = synth?.getVoices?.().filter((v) => v.lang.startsWith('en-US')) || []; voice = l.find((v) => /samantha|ava|allison|aaron|nicky/i.test(v.name)) || l[0] || null; }; pick(); synth?.addEventListener?.('voiceschanged', pick);
  /** Sound on an iPad only starts inside a tap, so call this from the first one. */
  self.wake = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); if (synth && self.on) synth.speak(new SpeechSynthesisUtterance('')); } catch { /* silent iPad */ } };
  self.stop = () => { try { synth?.cancel(); } catch { /* nothing to stop */ } };
  self.say = (text) => { if (!self.on || !synth || !text) return; try { synth.cancel(); const u = new SpeechSynthesisUtterance(words(text)); u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = 0.9; u.pitch = 1.05; synth.speak(u); } catch { /* no voice here */ } };
  const tone = (f, at, len, vol = 0.12, type = 'sine') => { if (!self.on || !ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.05); };
  self.play = (name) => ({ right: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.4)), wrong: () => [233, 196].forEach((f, i) => tone(f, i * 0.16, 0.35, 0.1, 'triangle')), rune: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.9, 0.1)), chop: () => tone(150, 0, 0.09, 0.16, 'square'), got: () => [440, 587].forEach((f, i) => tone(f, i * 0.07, 0.2, 0.09)), land: () => tone(330, 0, 0.1, 0.05, 'triangle'), tap: () => tone(660, 0, 0.07, 0.05) }[name]?.());
  return self;
}
