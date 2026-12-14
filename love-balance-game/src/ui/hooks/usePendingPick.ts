import { useCallback, useEffect, useRef, useState } from 'react';
import type { Choice } from '../../domain/question';

export const SELECT_DELAY_MS = 110;

/**
 * 선택 확정 피드백을 보여준 뒤 PICK을 보낸다.
 * ref가 잠금의 진실이라 같은 틱 더블탭·키 반복을 동기적으로 막는다.
 */
export function usePendingPick(onCommit: (choice: Choice) => void) {
  const [pendingChoice, setPendingChoice] = useState<Choice | null>(null);
  const [locked, setLocked] = useState(false);
  const pendingRef = useRef<{ choice: Choice; token: number } | null>(null);
  const commitTimer = useRef<number | null>(null);
  const unlockTimer = useRef<number | null>(null);
  const tokenRef = useRef(0);
  const lockedRef = useRef(false);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  const clearTimers = useCallback(() => {
    if (commitTimer.current !== null) window.clearTimeout(commitTimer.current);
    if (unlockTimer.current !== null) window.clearTimeout(unlockTimer.current);
    commitTimer.current = null;
    unlockTimer.current = null;
  }, []);

  const flush = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    clearTimers();
    pendingRef.current = null;
    setPendingChoice(null);
    lockedRef.current = false;
    setLocked(false);
    commitRef.current(pending.choice);
  }, [clearTimers]);

  const cancel = useCallback(() => {
    clearTimers();
    pendingRef.current = null;
    setPendingChoice(null);
    lockedRef.current = false;
    setLocked(false);
  }, [clearTimers]);

  const pick = useCallback(
    (choice: Choice) => {
      if (pendingRef.current || lockedRef.current) return;
      const token = ++tokenRef.current;
      pendingRef.current = { choice, token };
      setPendingChoice(choice);
      lockedRef.current = true;
      setLocked(true);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      commitTimer.current = window.setTimeout(() => {
        if (pendingRef.current?.token !== token) return;
        const pending = pendingRef.current;
        pendingRef.current = null;
        setPendingChoice(null);
        commitRef.current(pending.choice);
      }, reduced ? 120 : SELECT_DELAY_MS);
      unlockTimer.current = window.setTimeout(() => { lockedRef.current = false; setLocked(false); }, reduced ? 220 : 300);
    },
    [],
  );

  useEffect(() => {
    function onVisibility(): void {
      if (document.visibilityState === 'hidden') flush();
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [flush]);

  useEffect(() => cancel, [cancel]);

  return { pendingChoice, locked, pick, cancel, flush };
}
