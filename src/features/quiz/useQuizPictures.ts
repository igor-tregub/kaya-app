import { useEffect, useRef, useState } from 'react';
import { pickQuestion, playableWords, practiceGroup, type Question, type QuizWord, type Theme, type WordEntry, type WordProgress } from '../../../shared/quiz';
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

/**
 * The words whose pictures are here, from themes with enough of them: the wrong cards have to come from the
 * theme of the right one. Only if no theme has enough, everything that is here.
 */
function loadedWords(): { list: QuizWord[]; wholeThemes: boolean } {
  const loaded = words.filter((w) => isPictureLoaded(w.image));
  const perTheme = new Map<Theme, number>();
  for (const { theme } of loaded) perTheme.set(theme, (perTheme.get(theme) ?? 0) + 1);
  const list = loaded.filter((w) => perTheme.get(w.theme)! >= MINIMUM);
  return list.length > 0 ? { list, wholeThemes: true } : { list: loaded, wholeThemes: false };
}

/**
 * Chooses words for this quiz (the ones she needs most first) and loads their pictures ahead, so a question
 * never shows an empty card and the quiz can be finished when the internet drops.
 */
export function useQuizPictures(): {
  status: 'loading' | 'ready' | 'failed';
  /** The next question, from the words whose pictures are here. `asked`: the word ids so far, oldest first. */
  nextQuestion: (asked: string[]) => Question;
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
    const practice = practiceGroup(words, progress);
    for (let i = 0; i < QUESTIONS_AHEAD; i++) {
      const { answer, options } = pickQuestion(words, practice, progress, asked, Math.random);
      asked.push(answer.id);
      options.forEach((w) => chosen.add(w.image));
    }

    let active = true;
    const onArrival = () => {
      const { list, wholeThemes } = loadedWords();
      if (active && wholeThemes && list.length >= ENOUGH) setStatus('ready');
    };
    // Nothing more to wait for: make do with what is here.
    const decide = () => {
      if (active) setStatus((before) => (before === 'ready' || loadedWords().list.length >= MINIMUM ? 'ready' : 'failed'));
    };
    void Promise.all([...chosen].map((src) => loadPicture(src).then(onArrival))).then(decide);
    const timer = setTimeout(decide, PICTURES_WAIT_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [progressSettled, progress]);

  // The practice group is taken from all words: one whose picture is missing here must not let in another.
  const nextQuestion = (asked: string[]) =>
    pickQuestion(loadedWords().list, practiceGroup(words, progress), progress, asked, Math.random);

  return { status, nextQuestion, progress };
}
