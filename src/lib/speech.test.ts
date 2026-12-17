import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { prepareToSpeak, speak } from './speech';

class FakeUtterance {
  voice: unknown = null;
  lang = '';
  rate = 1;
  constructor(public text: string) {}
}

function stubSynth(voices: Array<{ lang: string; name: string }>) {
  const synth = {
    cancel: vi.fn(),
    speak: vi.fn(),
    getVoices: vi.fn(() => voices),
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  return synth;
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

it('does not throw without speechSynthesis', async () => {
  vi.stubGlobal('speechSynthesis', undefined);
  const { speak: fresh } = await import('./speech');
  expect(() => fresh('cat')).not.toThrow();
});

it('cancels current speech, picks the en-GB voice and speaks at rate 0.9', () => {
  const us = { lang: 'en-US', name: 'US' };
  const gb = { lang: 'en-GB', name: 'GB' };
  const synth = stubSynth([{ lang: 'de-DE', name: 'DE' }, us, gb]);
  speak('red');
  expect(synth.cancel).toHaveBeenCalledBefore(synth.speak);
  const utterance = synth.speak.mock.calls[0][0] as FakeUtterance;
  expect(utterance.text).toBe('red');
  expect(utterance.voice).toBe(gb);
  expect(utterance.rate).toBe(0.9);
});

it('falls back to en-US, and accepts en_GB spelling', () => {
  const us = { lang: 'en-US', name: 'US' };
  const synth = stubSynth([{ lang: 'fr-FR', name: 'FR' }, us]);
  speak('blue');
  expect((synth.speak.mock.calls[0][0] as FakeUtterance).voice).toBe(us);

  const gb = { lang: 'en_GB', name: 'GB' };
  const synth2 = stubSynth([us, gb]);
  speak('blue');
  expect((synth2.speak.mock.calls[0][0] as FakeUtterance).voice).toBe(gb);
});

it('asks for voices at startup; speaks with lang en-GB while none have loaded, then uses them', async () => {
  const voices: Array<{ lang: string; name: string }> = [];
  const synth = stubSynth(voices);
  const { speak: fresh } = await import('./speech');
  expect(synth.getVoices).toHaveBeenCalledTimes(1);
  fresh('one');
  const first = synth.speak.mock.calls[0][0] as FakeUtterance;
  expect(first.voice).toBeNull();
  expect(first.lang).toBe('en-GB');

  const gb = { lang: 'en-GB', name: 'GB' };
  voices.push(gb);
  fresh('two');
  expect((synth.speak.mock.calls[1][0] as FakeUtterance).voice).toBe(gb);
});

it('says a silent word inside her tap, so that the iPad lets a later question speak', () => {
  const synth = stubSynth([]);
  prepareToSpeak();
  expect((synth.speak.mock.calls[0][0] as FakeUtterance).text.trim()).toBe('');
  expect(synth.cancel).not.toHaveBeenCalled();
});
