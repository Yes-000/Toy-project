import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CONTENT_VERSION } from '../config/app-config';
import { COPY } from '../content/copy';
import { QUESTIONS_V1 } from '../content/questions.v1';
import { buildDeck, deckByIds } from '../domain/deck';
import { CATEGORY_LABEL, optionText } from '../domain/question';
import type { Choice } from '../domain/question';
import { buildPairResult, buildSoloResult } from '../domain/scoring';
import {
  gameReducer,
  initialState,
  isComplete,
  isPredictionIndex,
  toPlayerAnswers,
} from '../application/game-machine';
import type { GameState } from '../application/game-machine';
import type { LinkPayload } from '../infrastructure/link-codec';
import { buildShareLink, parseHash } from '../infrastructure/share-link';
import { clearDraft, loadDraft, saveDraft } from '../infrastructure/storage';
import type { Draft } from '../infrastructure/storage';
import { SharePanel } from './components/SharePanel';
import { ResultCardButton } from './components/ResultCardButton';

function initialFromHash(): GameState {
  const entry = parseHash(window.location.hash);
  if (entry.type === 'none') return initialState;
  if (!entry.result.ok) {
    return { screen: 'linkError', reason: entry.result.error };
  }
  const payload = entry.result.payload;
  const deck = deckByIds(QUESTIONS_V1, payload.deckIds);
  if (!deck) return { screen: 'linkError', reason: 'unknown-question' };
  if (entry.type === 'invite') return { screen: 'guestJoin', invite: payload, deck };
  return { screen: 'pairResult', payload, deck };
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

  const goHome = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    dispatch({ type: 'GO_HOME' });
  }, []);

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
      const payload: LinkPayload = {
        kind: 'invite',
        contentVersion: CONTENT_VERSION,
        deckIds: state.deck.map((q) => q.id),
        host: player,
      };
      dispatch({ type: 'FINISH_HOST', payload });
    } else if (state.invite) {
      const payload: LinkPayload = {
        kind: 'result',
        contentVersion: CONTENT_VERSION,
        deckIds: state.deck.map((q) => q.id),
        host: state.invite.host,
        guest: player,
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
          a ? { choice: a.choice, ...(a.prediction ? { prediction: a.prediction } : {}) } : null,
        ),
        index: state.index,
      });
    }
  }, [state]);

  // 키보드 선택: A/B, 1/2, 방향키
  useEffect(() => {
    if (state.screen !== 'playing') return;
    function onKey(event: KeyboardEvent): void {
      const key = event.key.toLowerCase();
      if (key === 'a' || key === '1' || key === 'arrowleft') {
        dispatch({ type: 'PICK', choice: 'A' });
      } else if (key === 'b' || key === '2' || key === 'arrowright') {
        dispatch({ type: 'PICK', choice: 'B' });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.screen]);

  function start(role: 'solo' | 'host'): void {
    finishedRef.current = '';
    dispatch({ type: 'START', role, name, deck: buildDeck(QUESTIONS_V1, newSeed()) });
  }

  function resume(): void {
    if (!draft) return;
    const deck = deckByIds(QUESTIONS_V1, draft.deckIds);
    if (!deck) {
      clearDraft();
      setDraft(null);
      return;
    }
    finishedRef.current = '';
    dispatch({
      type: 'RESUME',
      role: draft.mode,
      name: draft.name,
      deck,
      answers: draft.answers,
      index: draft.index,
    });
  }

  return (
    <main className="shell">
      {state.screen === 'home' && (
        <section>
          <p className="eyebrow">{COPY.appName}</p>
          <h1>{COPY.homeTitle}</h1>
          <p className="lead">{COPY.homeDesc}</p>
          <div className="field">
            <label htmlFor="player-name">{COPY.nameLabel}</label>
            <input
              id="player-name"
              value={name}
              maxLength={20}
              placeholder={COPY.namePlaceholder}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="mode-grid">
            <button type="button" className="card mode-card" onClick={() => start('host')}>
              <strong>{COPY.pairTitle}</strong>
              <span>{COPY.pairDesc}</span>
            </button>
            <button type="button" className="card mode-card" onClick={() => start('solo')}>
              <strong>{COPY.soloTitle}</strong>
              <span>{COPY.soloDesc}</span>
            </button>
          </div>
          {draft && (
            <div className="btn-row">
              <button type="button" className="btn secondary" onClick={resume}>
                {COPY.resume} ({draft.index + 1} / {draft.deckIds.length})
              </button>
            </div>
          )}
          <p className="note">{COPY.homeNote}</p>
        </section>
      )}

      {state.screen === 'playing' && state.index < state.deck.length && (
        <PlayingScreen state={state} onPick={(choice) => dispatch({ type: 'PICK', choice })} onBack={() => dispatch({ type: 'BACK' })} />
      )}

      {state.screen === 'inviteShare' && (
        <section>
          <p className="eyebrow">{COPY.appName}</p>
          <h1>{COPY.inviteTitle}</h1>
          <p className="lead">{COPY.inviteDesc}</p>
          <SharePanel
            link={buildShareLink(state.payload)}
            shareTitle="선택 기록이 도착했어요"
            shareText="12개의 질문에 답하고 결과를 확인해 보세요. 약 2분이면 돼요."
            primaryLabel={COPY.inviteShare}
          />
          <p className="note">{COPY.linkContainsNote}</p>
          <p className="note">{COPY.noNotificationNote}</p>
          <div className="btn-row">
            <button type="button" className="btn secondary" onClick={goHome}>{COPY.home}</button>
          </div>
        </section>
      )}

      {state.screen === 'guestJoin' && (
        <section>
          <p className="eyebrow">{COPY.appName}</p>
          <h1>{COPY.guestTitle}</h1>
          <p className="lead">
            {state.invite.host.name
              ? `${state.invite.host.name}님이 같은 질문을 보냈어요. ${COPY.guestDesc}`
              : COPY.guestDesc}
          </p>
          <div className="field">
            <label htmlFor="guest-name">{COPY.nameLabel}</label>
            <input
              id="guest-name"
              value={name}
              maxLength={20}
              placeholder={COPY.namePlaceholder}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                finishedRef.current = '';
                dispatch({ type: 'ACCEPT_INVITE', name });
              }}
            >
              {COPY.guestStart}
            </button>
          </div>
          <p className="note">{COPY.guestNote}</p>
        </section>
      )}

      {state.screen === 'soloResult' && (
        <SoloResultScreen
          state={state}
          onInvite={() => {
            const payload: LinkPayload = {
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

      {state.screen === 'linkError' && (
        <section>
          <p className="eyebrow">{COPY.appName}</p>
          <h1>{COPY.linkErrorTitle}</h1>
          <p className="lead">{COPY.linkErrorDesc}</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={goHome}>{COPY.home}</button>
          </div>
        </section>
      )}
    </main>
  );
}

function PlayingScreen({
  state,
  onPick,
  onBack,
}: {
  readonly state: Extract<GameState, { screen: 'playing' }>;
  readonly onPick: (choice: Choice) => void;
  readonly onBack: () => void;
}) {
  const question = state.deck[state.index];
  if (!question) return null;
  const predicting = state.phase === 'predict';
  const current = state.answers[state.index];
  const selected = predicting ? current?.prediction : current?.choice;
  const total = state.deck.length;
  return (
    <section>
      <div className="progress-wrap">
        <div className="progress-meta">
          <span>{CATEGORY_LABEL[question.category]}</span>
          <span aria-label={`${total}개 중 ${state.index + 1}번째 질문`}>
            {state.index + 1} / {total}
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={state.index + 1}
          aria-label="진행 상태"
        >
          <div className="progress-fill" style={{ width: `${((state.index + 1) / total) * 100}%` }} />
        </div>
      </div>
      <h1 className="question">{predicting ? COPY.predictTitle : question.prompt}</h1>
      <p className="question-sub">
        {predicting
          ? `${question.prompt} ${COPY.predictDesc}`
          : isPredictionIndex(state.index) && state.role !== 'solo'
            ? '내 선택을 고른 뒤, 상대의 선택도 예측해요.'
            : '더 끌리는 쪽을 골라 주세요. 어느 쪽도 틀린 답은 아니에요.'}
      </p>
      <div className="options" role="group" aria-label="선택지">
        <button
          type="button"
          className="option"
          aria-pressed={selected === 'A'}
          onClick={() => onPick('A')}
        >
          <span className="key">A</span>
          <strong>{question.optionA}</strong>
          <span>{question.descA}</span>
        </button>
        <div className="or-divider" aria-hidden="true">또는</div>
        <button
          type="button"
          className="option"
          aria-pressed={selected === 'B'}
          onClick={() => onPick('B')}
        >
          <span className="key">B</span>
          <strong>{question.optionB}</strong>
          <span>{question.descB}</span>
        </button>
      </div>
      <div className="btn-row">
        <button type="button" className="btn secondary" onClick={onBack} disabled={state.index === 0 && !predicting}>
          {COPY.back}
        </button>
      </div>
    </section>
  );
}

function SoloResultScreen({
  state,
  onInvite,
  onAgain,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'soloResult' }>;
  readonly onInvite: () => void;
  readonly onAgain: () => void;
  readonly onHome: () => void;
}) {
  const result = useMemo(() => buildSoloResult(state.deck, state.player), [state]);
  return (
    <section>
      <p className="eyebrow">{COPY.appName}</p>
      <h1>{result.headline}</h1>
      <p className="lead">{result.recommendedDate}</p>
      <h2>내가 고른 취향</h2>
      <ul className="list">
        {result.tasteSummary.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h2>대화해 볼 만한 이야기</h2>
      <ul className="list">
        {result.conversationPrompts.map((prompt) => (
          <li key={prompt}>{prompt}</li>
        ))}
      </ul>
      <div className="btn-row">
        <button type="button" className="btn" onClick={onInvite}>
          같은 질문으로 상대 초대하기
        </button>
        <button type="button" className="btn secondary" onClick={onAgain}>{COPY.again}</button>
        <button type="button" className="btn secondary" onClick={onHome}>{COPY.home}</button>
      </div>
    </section>
  );
}

function PairResultScreen({
  state,
  filter,
  onFilter,
  onAgain,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'pairResult' }>;
  readonly filter: 'all' | 'matched' | 'diff';
  readonly onFilter: (filter: 'all' | 'matched' | 'diff') => void;
  readonly onAgain: () => void;
  readonly onHome: () => void;
}) {
  const { payload, deck } = state;
  const result = useMemo(
    () => (payload.guest ? buildPairResult(deck, payload.host, payload.guest) : null),
    [deck, payload],
  );
  if (!result || !payload.guest) return null;
  const hostLabel = payload.host.name ?? '초대한 사람';
  const guestLabel = payload.guest.name ?? '답한 사람';
  const visibleItems = result.items.filter((item) =>
    filter === 'all' ? true : filter === 'matched' ? item.matched : !item.matched,
  );
  return (
    <section>
      <p className="eyebrow">{COPY.appName}</p>
      <h1>{result.headline}</h1>
      <p className="lead">
        {hostLabel}님과 {guestLabel}님의 선택을 비교했어요. 점수보다, 서로의 이유를 듣는 게 더 재밌어요.
      </p>
      <div className="stats">
        <div className="stat"><b>{result.syncRate}%</b><span>취향 싱크로율</span></div>
        <div className="stat"><b>{result.matchCount}/{result.items.length}</b><span>같은 선택</span></div>
        <div className="stat">
          <b>{result.predictionTotal > 0 ? `${result.predictionHits}/${result.predictionTotal}` : '-'}</b>
          <span>상대 예측 적중</span>
        </div>
        <div className="stat">
          <b>{result.categorySummary.filter((c) => c.matched === c.total).length}</b>
          <span>완전히 통한 카테고리</span>
        </div>
      </div>

      {result.bestMatch && (
        <div className="card">
          <strong>가장 잘 통했던 선택</strong>
          <p className="note">
            {result.bestMatch.question.prompt} — 둘 다 “{optionText(result.bestMatch.question, result.bestMatch.hostChoice)}”를 골랐어요.
          </p>
        </div>
      )}
      {result.surprisingDiff && (
        <div className="card" style={{ marginTop: 12 }}>
          <strong>가장 의외였던 차이</strong>
          <p className="note">
            {result.surprisingDiff.question.prompt} — {hostLabel}님은 “{optionText(result.surprisingDiff.question, result.surprisingDiff.hostChoice)}”,
            {guestLabel}님은 “{optionText(result.surprisingDiff.question, result.surprisingDiff.guestChoice)}”를 골랐어요.
          </p>
        </div>
      )}

      <h2>두 선택을 합친 추천 데이트</h2>
      <p>{result.recommendedDate}</p>

      <h2>대화해 볼 만한 질문</h2>
      <ul className="list">
        {result.conversationPrompts.map((prompt) => (
          <li key={prompt}>{prompt}</li>
        ))}
      </ul>

      <h2>카테고리별 요약</h2>
      <ul className="list">
        {result.categorySummary.map((summary) => (
          <li key={summary.category}>
            {summary.label}: {summary.matched}/{summary.total} 같은 선택
          </li>
        ))}
      </ul>

      <h2>질문별 비교</h2>
      <div className="btn-row" role="group" aria-label="비교 필터">
        {(
          [
            ['all', '전체'],
            ['matched', '같은 선택'],
            ['diff', '다른 선택'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={filter === value ? 'btn' : 'btn secondary'}
            aria-pressed={filter === value}
            onClick={() => onFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="compare">
        {visibleItems.map((item) => (
          <article className="compare-item" key={item.question.id}>
            <p>
              {item.question.prompt}
              <span className={item.matched ? 'badge' : 'badge diff'}>
                {item.matched ? '같은 선택' : '다른 선택'}
              </span>
            </p>
            <div className="answers">
              <span>{hostLabel}: {optionText(item.question, item.hostChoice)}</span>
              <span>{guestLabel}: {optionText(item.question, item.guestChoice)}</span>
              {item.hostPredictedGuest !== undefined && (
                <span>{hostLabel}님의 예측: {item.hostPredictedGuest ? '적중' : '빗나감'}</span>
              )}
              {item.guestPredictedHost !== undefined && (
                <span>{guestLabel}님의 예측: {item.guestPredictedHost ? '적중' : '빗나감'}</span>
              )}
            </div>
          </article>
        ))}
      </div>

      <h2>{COPY.resultShare}</h2>
      <p className="note">{COPY.resultShareDesc}</p>
      <SharePanel
        link={buildShareLink(payload)}
        shareTitle="선택 기록 결과가 나왔어요"
        shareText="두 사람의 선택 비교 결과를 확인해 보세요."
        primaryLabel={COPY.resultShare}
      />
      <p className="note">{COPY.linkContainsNote}</p>
      <div className="btn-row">
        <ResultCardButton
          headline={result.headline}
          syncRate={result.syncRate}
          predictionHits={result.predictionHits}
          predictionTotal={result.predictionTotal}
        />
        <button type="button" className="btn secondary" onClick={onAgain}>{COPY.again}</button>
        <button type="button" className="btn secondary" onClick={onHome}>{COPY.home}</button>
      </div>
    </section>
  );
}
