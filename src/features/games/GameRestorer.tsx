import { useEffect } from 'react';
import { useAppState, useSaveGame } from '../../state/useAppState';
import { gameDraft, same, type SavedGame } from './gameDraft';

function Restorer({ game }: { game: SavedGame }) {
  const { data, dataUpdatedAt } = useAppState();
  const { mutateAsync: send } = useSaveGame(game);
  const saved = data?.[game];

  useEffect(() => {
    const draft = gameDraft(game);
    const restore = draft.readRestore();
    if (!restore || !saved || dataUpdatedAt < restore.at) return;
    if (!restore.sent.some((one) => same(one, saved))) return draft.clearRestore();
    // Failed: tried again with the next fresh state (internet back, app opened).
    send(restore.value).then(draft.clearRestore, () => {});
  }, [game, saved, dataUpdatedAt, send]);

  return null;
}

/** Takes back what she gave up with "Don't save" (see gameDraft). Mounted once, above the screens. */
export function GameRestorer() {
  return (
    <>
      <Restorer game="tree" />
      <Restorer game="character" />
    </>
  );
}
