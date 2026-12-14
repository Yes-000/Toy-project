import { Suspense, lazy, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { CONTENT_VERSION } from '../config/app-config';
import { buildDeck, deckByIds } from '../domain/deck';
import type { Choice } from '../domain/question';
import {
  gameReducer,
  initialState,
  isComplete,
  toPlayerAnswers,
} from '../application/game-machine';
import type { GameState } from '../application/game-machine';
import type { InvitePayload, ResultPayload } from '../infrastructure/link-codec';
import { parseHash } from '../infrastructure/share-link';
import { clearDraft, loadDraft, saveDraft } from '../infrastructure/storage';
import type { Draft } from '../infrastructure/storage';
import { AppShell } from './components/Chrome';
import { usePendingPick } from './hooks/usePendingPick';
import { choiceForKey } from './lib/keyboard';
import { HomeScreen } from './screens/HomeScreen';
import { PlayingScreen } from './screens/PlayingScreen';

const InviteShareScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.InviteShareScreen })));
const GuestJoinScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.GuestJoinScreen })));
const LinkErrorScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.LinkErrorScreen })));
const CustomScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.CustomScreen })));
const PromiseScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.PromiseScreen })));
const PromiseConfirmScreen = lazy(() => import('./screens/FlowScreens').then((m) => ({ default: m.PromiseConfirmScreen })));
const SoloResultScreen = lazy(() => import('./screens/ResultScreens').then((m) => ({ default: m.SoloResultScreen })));
const PairResultScreen = lazy(() => import('./screens/ResultScreens').then((m) => ({ default: m.PairResultScreen })));

function initialFromHash(): GameState {
  const entry = parseHash(window.location.hash);
  if (entry.type === 'none') return initialState;
  if (!entry.result.ok) {
    return { screen: 'linkError', reason: entry.result.error };
  }
  if (entry.type === 'custom') return { screen: 'custom', payload: entry.result.payload };
  if (entry.type === 'promise') return { screen: 'promise', payload: entry.result.payload };
  if (entry.type === 'promiseConfirm') return { screen: 'promiseConfirm', payload: entry.result.payload };
  return { screen: 'loadingLegacy', payload: entry.result.payload };
}

function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, initialFromHash);
  const [name, setName] = useState('');
  const [draft, setDraft] = useState<Draft | null>(() => loadDraft());
  const [filter, setFilter] = useState<'all' | 'matched' | 'diff'>('all');
  const finishedRef = useRef<string>('');
  const commitPick = useCallback((choice: Choice) => dispatch({ type: 'PICK', choice }), []);
  const { pendingChoice, locked, pick, cancel } = usePendingPick(commitPick);

  useEffect(() => {
    if (state.screen !== 'loadingLegacy') return;
    let cancelled = false;
    void (async () => {
      const { QUESTIONS_V2 } = await import('../content/questions.v2');
      let deck = deckByIds(QUESTIONS_V2, state.payload.deckIds);
      if (!deck) {
        const { QUESTIONS_V1 } = await import('../content/questions.v1');
        deck = deckByIds(QUESTIONS_V1, state.payload.deckIds);
      }
      if (cancelled) return;
      if (deck) dispatch({ type: 'OPEN_LEGACY', deck });
      else dispatch({ type: 'GO_HOME' });
    })();
    return () => { cancelled = true; };
  }, [state]);

  const goHome = useCallback(() => {
    cancel();
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    dispatch({ type: 'GO_HOME' });
  }, [cancel]);

  // 완료 전이: 마지막 답이 채워지면 역할에 맞는 종료 이벤트를 보낸다.
  useEffect(() => {
    if (!isComplete(state) || state.screen !== 'playing') return;
    const key = `${state.role}:${state.deck.map((q) => q.id).join(',')}:${JSON.stringify(state.answers)}`;
    if (finishedRef.current === key) return;
    finishedRef.current = key;
    const player = toPlayerAnswers(state.deck, state.answers, state.name);
    if (state.role === 'solo') {
      clearDraft();
      setDraft(null);
      dispatch({ type: 'FINISH_SOLO', player });
    } else if (state.role === 'host') {
      clearDraft();
      setDraft(null);
      const payload: InvitePayload = {
        kind: 'invite',
        contentVersion: CONTENT_VERSION,
        deckIds: state.deck.map((q) => q.id),
        host: player,
      };
      dispatch({ type: 'FINISH_HOST', payload });
    } else if (state.invite) {
      const payload: ResultPayload = {
        kind: 'result',
        contentVersion: CONTENT_VERSION,
        deckIds: state.deck.map((q) => q.id),
        host: state.invite.host,
        guest: player,
        ...(state.invite.custom ? { custom: state.invite.custom } : {}),
      };
      dispatch({ type: 'FINISH_GUEST', payload });
    }
  }, [state]);

  // 자동 임시 저장(혼자/초대자만). 상대 답변은 링크로만 오가므로 저장하지 않는다.
  useEffect(() => {
    if (state.screen === 'playing' && state.role !== 'guest' && state.index < state.deck.length) {
      saveDraft({
        mode: state.role,
        name: state.name,
        deckIds: state.deck.map((q) => q.id),
        answers: state.answers.map((a) =>
          a ? { choice: a.choice, ...(a.prediction ? { prediction: a.prediction } : {}), ...(a.reason !== undefined ? { reason: a.reason } : {}), ...(a.confidence !== undefined ? { confidence: a.confidence } : {}) } : null,
        ),
        index: state.index,
      });
    }
  }, [state]);

  // 키보드 선택: A/B, 1/2만. 조합키·반복·IME·입력칸에서는 무시한다.
  useEffect(() => {
    if (state.screen !== 'playing' || (state.phase !== 'answer' && state.phase !== 'predict')) return;
    function onKey(event: KeyboardEvent): void {
      const choice = choiceForKey(event);
      if (choice) pick(choice);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.screen, state.screen === 'playing' ? state.phase : '', pick]);

  // 화면/질문이 바뀌면 새 제목으로 포커스를 옮겨 스크린리더가 바로 읽게 한다.
  const focusKey =
    state.screen === 'playing' ? `playing-${state.index}-${state.phase}` : state.screen;
  const firstFocus = useRef(true);
  useEffect(() => {
    if (firstFocus.current) {
      firstFocus.current = false;
      if (state.screen === 'home') return;
    }
    const timer = window.setTimeout(() => {
      document.querySelector<HTMLElement>('[data-focus-heading]')?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
    // focusKey가 바뀔 때만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  function start(role: 'solo' | 'host'): void {
    cancel();
    finishedRef.current = '';
    void import('../content/questions.v2').then(({ QUESTIONS_V2 }) => dispatch({ type: 'START', role, name, deck: buildDeck(QUESTIONS_V2, newSeed()) }));
  }

  function resume(): void {
    if (!draft) return;
    const currentDraft = draft;
    const open = (deck: ReturnType<typeof deckByIds>) => {
      if (!deck) {
        clearDraft();
        setDraft(null);
        return;
      }
      cancel();
      finishedRef.current = '';
      dispatch({
        type: 'RESUME',
        role: currentDraft.mode,
        name: currentDraft.name,
        deck,
        answers: currentDraft.answers,
        index: currentDraft.index,
      });
    };
    void (async () => {
      const { QUESTIONS_V2 } = await import('../content/questions.v2');
      const deck = deckByIds(QUESTIONS_V2, currentDraft.deckIds);
      if (deck) open(deck);
      else {
        const { QUESTIONS_V1 } = await import('../content/questions.v1');
        open(deckByIds(QUESTIONS_V1, currentDraft.deckIds));
      }
    })();
  }

  function openPastedLink(link: string): boolean {
    const hashIndex = link.indexOf('#');
    const hash = hashIndex >= 0 ? link.slice(hashIndex) : /^[ircpa]=/.test(link) ? `#${link}` : '';
    if (!hash) return false;
    const entry = parseHash(hash);
    if (entry.type === 'none' || !entry.result.ok) return false;
    window.location.hash = hash;
    window.location.reload();
    return true;
  }

  useEffect(() => {
    document.title =
      state.screen === 'pairResult' || state.screen === 'soloResult'
        ? '선택 기록 결과'
        : state.screen === 'inviteShare'
          ? '선택 기록 초대'
          : '선택 기록';
  }, [state.screen]);

  const wide = state.screen === 'home' || state.screen === 'pairResult';
  const meta =
    state.screen === 'playing' && state.index < state.deck.length
      ? `${state.index + 1} / ${state.deck.length}`
      : undefined;

  return (
    <AppShell wide={wide} playing={state.screen === 'playing'} meta={meta}>
      <Suspense fallback={null}>
      {state.screen === 'home' && (
        <HomeScreen name={name} onName={setName} draft={draft} onStart={start} onResume={resume} />
      )}
      {state.screen === 'playing' && state.index < state.deck.length && (
        <PlayingScreen
          state={state}
          pendingChoice={pendingChoice}
          locked={locked}
          onPick={pick}
          onReason={(reason) => dispatch({ type: 'PICK_REASON', reason })}
          onConfidence={(confidence) => dispatch({ type: 'PICK_CONFIDENCE', confidence })}
          onBack={() => {
            if (!locked) dispatch({ type: 'BACK' });
          }}
        />
      )}
      {state.screen === 'inviteShare' && <InviteShareScreen state={state} onHome={goHome} />}
      {state.screen === 'guestJoin' && (
        <GuestJoinScreen
          state={state}
          name={name}
          onName={setName}
          onAccept={() => {
            cancel();
            finishedRef.current = '';
            dispatch({ type: 'ACCEPT_INVITE', name });
          }}
        />
      )}
      {state.screen === 'soloResult' && (
        <SoloResultScreen
          state={state}
          onInvite={() => {
            const payload: InvitePayload = {
              kind: 'invite',
              contentVersion: CONTENT_VERSION,
              deckIds: state.deck.map((q) => q.id),
              host: state.player,
            };
            dispatch({ type: 'FINISH_HOST', payload });
          }}
          onAgain={() => start('solo')}
          onHome={goHome}
        />
      )}
      {state.screen === 'pairResult' && (
        <PairResultScreen
          state={state}
          filter={filter}
          onFilter={setFilter}
          onAgain={() => start('host')}
          onHome={goHome}
        />
      )}
      {state.screen === 'loadingLegacy' && <p className="lead">기록지를 펼치는 중이에요.</p>}
      {state.screen === 'custom' && <CustomScreen state={state} onHome={goHome} />}
      {state.screen === 'promise' && <PromiseScreen state={state} onHome={goHome} />}
      {state.screen === 'promiseConfirm' && <PromiseConfirmScreen state={state} onHome={goHome} />}
      {state.screen === 'linkError' && (
        <LinkErrorScreen reason={state.reason} onHome={goHome} onOpenLink={openPastedLink} />
      )}
      </Suspense>
    </AppShell>
  );
}
