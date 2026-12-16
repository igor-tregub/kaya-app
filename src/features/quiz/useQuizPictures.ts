import { useEffect, useRef, useState } from 'react';
import { pickQuestion, playableWords, type QuizWord, type WordEntry, type WordProgress } from '../../../shared/quiz';
import wordsJson from '../../../shared/words.json';
import { isPictureLoaded, loadPicture } from '../../lib/loadPicture';
import { useWordProgress } from '../../state/useQuiz';

const words: QuizWord[] = playableWords(wordsJson as WordEntry[]);

/** Pictures for this many questions are fetched before the quiz: up to 4 each. */
const QUESTIONS_AHEAD = 20;
/** Start is possible with this many; the rest arrives while she plays. */
const ENOUGH = 12;
const MINIMUM = 4;
/** Without an answer by then, all words count as unseen. */
const PROGRESS_WAIT_MS = 2000;
const PICTURES_WAIT_MS = 15_000;

const loadedWords = () => words.filter((w) => isPictureLoaded(w.image));

/**
 * Chooses words for this quiz (the ones she needs most first) and loads their pictures ahead, so a question
 * never shows an empty card and the quiz can be finished when the internet drops.
 */
export function useQuizPictures(): {
  status: 'loading' | 'ready' | 'failed';
  /** The words that can be asked right now. */
  available: () => QuizWord[];
  /** Her progress, kept up to date by the caller during the quiz. */
  progress: Map<string, WordProgress>;
} {
  const query = useWordProgress();
  const [progress] = useState(() => new Map<string, WordProgress>());
  const [waited, setWaited] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PROGRESS_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const progressSettled = waited || !query.isFetching;
  const savedProgress = useRef(query.data);
  savedProgress.current = query.data;

  useEffect(() => {
    if (!progressSettled) return;
    for (const p of savedProgress.current ?? []) progress.set(p.wordId, p);

    const chosen = new Set<string>();
    const asked: string[] = [];
    for (let i = 0; i < QUESTIONS_AHEAD; i++) {
      const { answer, options } = pickQuestion(words, progress, asked, Math.random);
      asked.push(answer.id);
      options.forEach((w) => chosen.add(w.image));
    }

    let active = true;
    const settle = (atLeast: number, otherwise: 'loading' | 'failed') => {
      if (!active) return;
      const enough = loadedWords().length >= atLeast;
      setStatus((before) => (before === 'ready' || enough ? 'ready' : otherwise));
    };
    const requests = [...chosen].map((src) => loadPicture(src).then(() => settle(ENOUGH, 'loading')));
    void Promise.all(requests).then(() => settle(MINIMUM, 'failed'));
    const timer = setTimeout(() => settle(MINIMUM, 'failed'), PICTURES_WAIT_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [progressSettled, progress]);

  return { status, available: loadedWords, progress };
}
