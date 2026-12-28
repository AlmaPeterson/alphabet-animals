// Reads letters aloud with the iPad's own voice, which works without internet.
import { flags } from './flags.js';

const speech = window.speechSynthesis;
const works = () => flags.voice && speech && window.SpeechSynthesisUtterance;

function pickVoice() {
  const english = speech.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en'));
  const offline = english.filter((v) => v.localService);
  return offline.find((v) => v.default) || offline.find((v) => v.lang.endsWith('US')) || offline[0] || null;
}

export function say(...parts) {
  if (!works()) return;
  try {
    if (speech.speaking || speech.pending) speech.cancel();
    const voice = pickVoice();
    for (const text of parts) {
      const words = new SpeechSynthesisUtterance(text);
      words.lang = 'en-US';
      if (voice) words.voice = voice;
      words.rate = 0.85;
      speech.speak(words);
    }
  } catch { /* play on without the voice */ }
}

export function hush() {
  try { if (works()) speech.cancel(); } catch { /* nothing to stop */ }
}
