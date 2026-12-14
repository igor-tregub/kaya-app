const PREFERRED_LANGS = ['en-gb', 'en-us'];
const FALLBACK_LANG = 'en-GB';

let listening = false;

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const normalised = voices.map((voice) => ({ voice, lang: voice.lang.replace('_', '-').toLowerCase() }));
  for (const lang of PREFERRED_LANGS) {
    const hit = normalised.find((entry) => entry.lang === lang);
    if (hit) return hit.voice;
  }
  return undefined;
}

/**
 * Say `text` out loud in English, slowed a little. Call only from a user tap (Safari blocks speech otherwise).
 * Safari loads its voices late: until they arrive the utterance only carries `lang`, and every later call
 * finds them through `getVoices()`.
 */
export function speak(text: string): void {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  const synth = speechSynthesis;

  if (!listening) {
    listening = true;
    // Asking for voices starts the load; the event keeps the list fresh on engines that cache it.
    synth.addEventListener?.('voiceschanged', () => synth.getVoices());
  }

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
