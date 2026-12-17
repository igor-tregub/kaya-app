const PREFERRED_LANGS = ['en-gb', 'en-us'];
const FALLBACK_LANG = 'en-GB';

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const normalised = voices.map((voice) => ({ voice, lang: voice.lang.replace('_', '-').toLowerCase() }));
  for (const lang of PREFERRED_LANGS) {
    const hit = normalised.find((entry) => entry.lang === lang);
    if (hit) return hit.voice;
  }
  return undefined;
}

/**
 * Say `text` out loud in English, slowed a little. Call from a user tap, or after `prepareToSpeak` in one (Safari blocks speech otherwise).
 * Safari loads its voices late: asking for them once at startup (below) starts the load, so they are normally
 * ready by the first tap. Until they arrive the utterance only carries `lang`.
 */
export function speak(text: string): void {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  const synth = speechSynthesis;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = FALLBACK_LANG;
  utterance.rate = 0.9;
  const voice = pickVoice(synth.getVoices());
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  }
  synth.cancel();
  synth.speak(utterance);
}

/**
 * Call inside a tap when something is to be said a little later without one (the first question after a save). Safari
 * lets a page speak by itself only once it has spoken in a tap, so this says a silent word.
 */
export function prepareToSpeak(): void {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  const silence = new SpeechSynthesisUtterance(' ');
  silence.volume = 0;
  speechSynthesis.speak(silence);
}

/** Falls silent, e.g. when the screen that was speaking is gone. */
export function stopSpeaking(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

// Request voices once when the module loads so they are ready for the first tap.
if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices();
