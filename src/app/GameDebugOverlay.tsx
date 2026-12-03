import { useEffect, useRef, useState } from 'react';
import { STRINGS } from '@/data/strings';
import { useGameStore } from '@/state/store';
import { Modal } from '@/ui';
import { GameDebugPanel } from './GameDebugPanel';
import { PauseOverlay } from './PauseOverlay';

const PHRASE = 'i want to debug';

export function GameDebugOverlay() {
  const [open, setOpen] = useState(false);
  const pausedBefore = useRef<boolean | null>(null);

  function close(resume = false) {
    if (pausedBefore.current === null) return;
    useGameStore.getState().setPaused(!resume && pausedBefore.current);
    pausedBefore.current = null;
    setOpen(false);
  }

  useEffect(() => {
    let matched = 0;
    const reset = () => {
      matched = 0;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      if (pausedBefore.current !== null) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (!event.repeat) close();
        }
        return;
      }
      if (
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest('input, textarea, select')))
      ) {
        reset();
        return;
      }
      if (!event.repeat) {
        matched = event.key === PHRASE[matched] ? matched + 1 : Number(event.key === PHRASE[0]);
      }
      if (matched === 0 || (event.repeat && event.key !== PHRASE[matched - 1])) return;

      // Espaço e WASD também são comandos do jogo. O prefixo reconhecido fica com o painel.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (matched !== PHRASE.length) return;
      reset();
      const { session, setPaused } = useGameStore.getState();
      pausedBefore.current = session.paused;
      setPaused(true);
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', reset);
    window.addEventListener('pointerdown', reset, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', reset);
      window.removeEventListener('pointerdown', reset, true);
    };
  }, []);

  return (
    <>
      <PauseOverlay suspended={open} />
      {open && (
        <Modal
          open
          title={STRINGS.debug.title}
          onClose={() => close()}
          size="lg"
          overlayClassName="z-[80]"
        >
          <GameDebugPanel onJump={() => close(true)} />
        </Modal>
      )}
    </>
  );
}
