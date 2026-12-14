import { useEffect, useMemo, useState } from 'react';
import type { GameState } from '../../application/game-machine';
import { COPY } from '../../content/copy';
import { optionText } from '../../domain/question';
import { buildPairResult, buildSoloResult } from '../../domain/scoring';
import { buildShareLink } from '../../infrastructure/share-link';
import { Icon, OverlapMark } from '../components/Chrome';
import { ResultCardButton } from '../components/ResultCardButton';
import { SharePanel } from '../components/SharePanel';

function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - started) / 560, 1);
      setValue(Math.round(target * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

function initial(name: string): string {
  return Array.from(name.trim())[0] ?? '·';
}

export function SoloResultScreen({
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
    <section className="solo-result" aria-labelledby="solo-result-title">
      <div className="result-hero solo-hero">
        <OverlapMark className="hero-mark" />
        <h1 id="solo-result-title" tabIndex={-1} data-focus-heading>{result.headline}</h1>
        <ul className="taste-chips">
          {result.tasteSummary.slice(0, 3).map((item) => <li key={item}>{item}</li>)}
        </ul>
      </div>
      <div className="result-detail">
        <article className="detail-card">
          <h2>{COPY.recommendedDate}</h2>
          <p>{result.recommendedDate}</p>
        </article>
        <article className="detail-card conversation-card">
          <h2>{COPY.soloConversation}</h2>
          <ol className="conversation-list">
            {result.conversationPrompts.map((prompt, i) => (
              <li key={prompt}><span aria-hidden="true">{i + 1}</span><p>{prompt}</p></li>
            ))}
          </ol>
        </article>
        <article className="detail-card">
          <h2>{COPY.soloTaste}</h2>
          <ul className="plain-list">
            {result.tasteSummary.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={onInvite}>{COPY.soloInvite}</button>
        <button type="button" className="btn btn-secondary" onClick={onAgain}>
          <Icon name="restart" /> {COPY.again}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onHome}>{COPY.home}</button>
      </div>
    </section>
  );
}

export function PairResultScreen({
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
  const shownSync = useCountUp(result?.syncRate ?? 0);
  if (!result || !payload.guest) return null;
  const hostLabel = payload.host.name ?? COPY.hostFallback;
  const guestLabel = payload.guest.name ?? COPY.guestFallback;
  const visibleItems = result.items.filter((item) =>
    filter === 'all' ? true : filter === 'matched' ? item.matched : !item.matched,
  );
  const bestMatchText = result.bestMatch
    ? optionText(result.bestMatch.question, result.bestMatch.hostChoice)
    : undefined;
  return (
    <section className="pair-result" aria-labelledby="pair-result-title">
      <aside className="result-summary">
        <div className="result-hero">
          <div className="overlap-avatars" aria-hidden="true">
            <span className="avatar avatar-a">{initial(hostLabel)}</span>
            <span className="avatar avatar-b">{initial(guestLabel)}</span>
          </div>
          <h1 id="pair-result-title" tabIndex={-1} data-focus-heading>{result.headline}</h1>
          <p className="lead">{COPY.resultIntro(hostLabel, guestLabel)}</p>
          <div className="sync-diagram" aria-label={`${COPY.syncRate} ${result.syncRate}%`}>
            <span className="diagram-square diagram-a" aria-hidden="true" />
            <span className="diagram-square diagram-b" aria-hidden="true" />
            <span className="sync-value">
              <strong>{shownSync}%</strong>
              <small>{COPY.syncRate}</small>
            </span>
          </div>
          <dl className="metric-row">
            <div><dt>{COPY.sameChoice}</dt><dd>{result.matchCount}/{result.items.length}</dd></div>
            <div>
              <dt>{COPY.predictionHit}</dt>
              <dd>{result.predictionTotal > 0 ? `${result.predictionHits}/${result.predictionTotal}` : '-'}</dd>
            </div>
          </dl>
        </div>
        <div className="result-share">
          <h2>{COPY.resultShare}</h2>
          <p className="note">{COPY.resultShareDesc}</p>
          <SharePanel
            link={buildShareLink(payload)}
            shareTitle={COPY.resultShareTitle}
            shareText={COPY.resultShareText}
            primaryLabel={COPY.resultShare}
          />
          <p className="note privacy-note"><Icon name="lock" /> {COPY.linkContainsNote}</p>
        </div>
        <ResultCardButton
          headline={result.headline}
          syncRate={result.syncRate}
          predictionHits={result.predictionHits}
          predictionTotal={result.predictionTotal}
          {...(bestMatchText ? { bestMatchText } : {})}
        />
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={onAgain}>
            <Icon name="restart" /> {COPY.again}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onHome}>{COPY.home}</button>
        </div>
      </aside>

      <div className="result-detail">
        <article className="detail-card conversation-card">
          <h2>{COPY.todayConversation}</h2>
          <ol className="conversation-list">
            {result.conversationPrompts.map((prompt, i) => (
              <li key={prompt}><span aria-hidden="true">{i + 1}</span><p>{prompt}</p></li>
            ))}
          </ol>
        </article>

        {result.bestMatch && (
          <article className="detail-card highlight-card is-match">
            <h2>{COPY.bestMatch}</h2>
            <p>
              {result.bestMatch.question.prompt} — 둘 다 “{optionText(result.bestMatch.question, result.bestMatch.hostChoice)}”를 골랐어요.
            </p>
            <p className="ask-line">{COPY.askWhy}</p>
          </article>
        )}
        {result.surprisingDiff && (
          <article className="detail-card highlight-card is-diff">
            <h2>{COPY.surprisingDiff}</h2>
            <p>
              {result.surprisingDiff.question.prompt} — {hostLabel}님은 “{optionText(result.surprisingDiff.question, result.surprisingDiff.hostChoice)}”,
              {guestLabel}님은 “{optionText(result.surprisingDiff.question, result.surprisingDiff.guestChoice)}”를 골랐어요.
            </p>
            <p className="ask-line">{COPY.askWhy}</p>
          </article>
        )}

        <article className="detail-card">
          <h2>{COPY.recommendedDate}</h2>
          <p>{result.recommendedDate}</p>
        </article>

        <article className="detail-card">
          <h2>{COPY.categorySummary}</h2>
          <ul className="category-bars">
            {result.categorySummary.map((summary) => (
              <li key={summary.category}>
                <span>{summary.label}</span>
                <span className="category-track" aria-hidden="true">
                  <span style={{ width: `${summary.total ? (summary.matched / summary.total) * 100 : 0}%` }} />
                </span>
                <strong>{summary.matched}/{summary.total}</strong>
              </li>
            ))}
          </ul>
        </article>

        <details className="detail-card compare-details">
          <summary>{COPY.compareTitle}</summary>
          <div className="segmented" role="group" aria-label={COPY.compareTitle}>
            {(
              [
                ['all', COPY.compareAll],
                ['matched', COPY.compareMatched],
                ['diff', COPY.compareDiff],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => onFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="sr-only" role="status" aria-live="polite">{COPY.compareCount(visibleItems.length)}</p>
          {visibleItems.length === 0 && <p className="note">{COPY.compareEmpty}</p>}
          <div className="compare">
            {visibleItems.map((item) => (
              <article className="compare-item" key={item.question.id}>
                <p>
                  {item.question.prompt}
                  <span className={item.matched ? 'badge is-match' : 'badge is-diff'}>
                    {item.matched ? COPY.sameChoice : COPY.differentChoice}
                  </span>
                </p>
                <div className="answers">
                  <span><b className="answer-dot dot-a" aria-hidden="true" />{hostLabel}: {optionText(item.question, item.hostChoice)}</span>
                  <span><b className="answer-dot dot-b" aria-hidden="true" />{guestLabel}: {optionText(item.question, item.guestChoice)}</span>
                  {item.hostPredictedGuest !== undefined && (
                    <span>{hostLabel}님의 예측: {item.hostPredictedGuest ? COPY.predictedHit : COPY.predictedMiss}</span>
                  )}
                  {item.guestPredictedHost !== undefined && (
                    <span>{guestLabel}님의 예측: {item.guestPredictedHost ? COPY.predictedHit : COPY.predictedMiss}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}
