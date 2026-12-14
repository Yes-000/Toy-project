import { useMemo, useState } from 'react';
import type { GameState } from '../../application/game-machine';
import { CONTENT_VERSION } from '../../config/app-config';
import { COPY } from '../../content/copy';
import { optionText, PROMISE_CANDIDATE_MAX_LENGTH, PROMISE_TIME_MAX_LENGTH } from '../../domain/question';
import type { Choice, CustomQuestion, PromiseRole } from '../../domain/question';
import { buildPairResult, buildSoloResult } from '../../domain/scoring';
import { buildShareLink } from '../../infrastructure/share-link';
import { Icon, OverlapMark } from '../components/Chrome';
import { ResultCardButton } from '../components/ResultCardButton';
import { SharePanel } from '../components/SharePanel';
import { CustomQuestionForm, isValidCustom } from './FlowScreens';
import type { ComparedItem } from '../../domain/scoring';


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
          <h2>{COPY.soloTaste}</h2>
          <ul className="plain-list">
            {state.player.answers.map((answer, i) => {
              const question = state.deck[i];
              if (!question) return null;
              const reason = answer.reason !== undefined ? question.reasons?.[answer.reason] : undefined;
              return <li key={question.id}>{optionText(question, answer.choice)}{reason ? ` — ${reason}` : ''}</li>;
            })}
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
  const [reveal, setReveal] = useState(0);
  const [guestCustomChoice, setGuestCustomChoice] = useState<Choice | null>(payload.custom?.guestChoice ?? null);
  const [reply, setReply] = useState<CustomQuestion>({ prompt: '', optionA: '', optionB: '', authorChoice: 'A' });
  const [candidate, setCandidate] = useState('');
  const [time1, setTime1] = useState('이번 주말 오후');
  const [time2, setTime2] = useState('다음 주 평일 저녁');
  const [role, setRole] = useState<PromiseRole>('host-plans');
  if (!result) return null;
  const hostLabel = payload.host.name ?? COPY.hostFallback;
  const guestLabel = payload.guest.name ?? COPY.guestFallback;
  const visibleItems = result.items.filter((item) =>
    filter === 'all' ? true : filter === 'matched' ? item.matched : !item.matched,
  );
  const bestMatchText = result.bestMatch
    ? optionText(result.bestMatch.question, result.bestMatch.hostChoice)
    : undefined;
  const effectiveCandidate = candidate || (bestMatchText ?? '가볍게 만나기').slice(0, PROMISE_CANDIDATE_MAX_LENGTH);
  const sharePayload = payload.custom && guestCustomChoice
    ? { ...payload, custom: { ...payload.custom, guestChoice: guestCustomChoice } }
    : payload;
  const highlight = (title: string, item: ComparedItem) => (
    <article className="detail-card" key={title}>
      <h2>{title}</h2>
      <p className="highlight-prompt">{item.question.prompt}</p>
      <div className="person-rows">
        <p className="person-row">
          <span className="person-dot dot-a" aria-hidden="true" />
          <span><span className="person-name">{hostLabel}</span> · {optionText(item.question, item.hostChoice)}{item.hostReasonText ? <span className="person-reason"> — {item.hostReasonText}</span> : null}</span>
        </p>
        <p className="person-row">
          <span className="person-dot dot-b" aria-hidden="true" />
          <span><span className="person-name">{guestLabel}</span> · {optionText(item.question, item.guestChoice)}{item.guestReasonText ? <span className="person-reason"> — {item.guestReasonText}</span> : null}</span>
        </p>
      </div>
      <p className="ask-line">{COPY.askWhy}</p>
    </article>
  );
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
          <div className="sync-row">
            <span className="sync-value">{result.syncRate}%</span>
            <span className="sync-label">{COPY.syncRate}</span>
          </div>
          <div
            className="sync-track"
            role="img"
            aria-label={`${COPY.syncRate} ${result.syncRate}%`}
            data-sync-rate={result.syncRate}
          >
            <div className="sync-fill" style={{ width: `${result.syncRate}%` }} />
          </div>
          <div className="sync-dots" aria-hidden="true">
            {result.items.map((item) => (
              <span key={item.question.id} className={`sync-dot ${item.matched ? 'is-match' : 'is-diff'}`} />
            ))}
          </div>
          <p className="metric-line">
            {COPY.sameChoice} <strong>{result.matchCount}/{result.items.length}</strong>
            {' · '}
            {COPY.predictionHit} <strong>{result.predictionTotal > 0 ? `${result.predictionHits}/${result.predictionTotal}` : '-'}</strong>
          </p>
          <div className="record-grid" aria-label={COPY.recordGrid}>
            {result.items.map((item, i) => {
              const shown = i < reveal;
              const hit = item.hostPredictedGuest === true || item.guestPredictedHost === true;
              return <span key={item.question.id} className={`record-cell${shown ? (item.matched ? ' matched' : ' diff') : ''}${shown && hit ? ' predicted-hit' : ''}`}>{i + 1}</span>;
            })}
          </div>
          <p className="record-legend" aria-hidden="true">
            <span><span className="legend-swatch is-match" />{COPY.sameChoice}</span>
            <span><span className="legend-swatch is-diff" />{COPY.differentChoice}</span>
            <span><span className="legend-dot" />{COPY.predictedHit}</span>
          </p>
          {reveal < result.items.length && (
            <div className="btn-row">
              <button type="button" className="btn btn-secondary" onClick={() => setReveal((v) => Math.min(v + 1, result.items.length))}>{COPY.recordReveal}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setReveal(result.items.length)}>{COPY.recordRevealAll}</button>
            </div>
          )}
        </div>
        <div className="result-share">
          <h2>{COPY.resultShare}</h2>
          <p className="note">{COPY.resultShareDesc}</p>
          <SharePanel
            link={buildShareLink(sharePayload)}
            shareTitle={COPY.resultShareTitle}
            shareText={COPY.resultShareText}
            primaryLabel={COPY.resultShare}
            fixedBar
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
        {result.highlights.sameChoiceDiffReason && highlight(COPY.highlightSameDiffReason, result.highlights.sameChoiceDiffReason)}
        {result.highlights.diffChoiceSameReason && highlight(COPY.highlightDiffSameReason, result.highlights.diffChoiceSameReason)}
        {result.highlights.confidentMiss && highlight(COPY.highlightConfidentMiss, result.highlights.confidentMiss)}
        {!result.highlights.sameChoiceDiffReason && result.bestMatch && highlight(COPY.bestMatch, result.bestMatch)}
        {!result.highlights.diffChoiceSameReason && result.surprisingDiff && highlight(COPY.surprisingDiff, result.surprisingDiff)}
        {payload.custom && (
          <article className="detail-card">
            <h2>{COPY.customTitle}</h2>
            <p className="lead">{payload.custom.prompt}</p>
            <div className="options custom-options" role="group" aria-label={COPY.optionsLabel}>
              {(['A', 'B'] as const).map((choice) => (
                <button key={choice} type="button" className={`option option-${choice.toLowerCase()}${guestCustomChoice === choice ? ' is-selected' : ''}`} aria-pressed={guestCustomChoice === choice} onClick={() => setGuestCustomChoice(choice)}>
                  <span className="option-chip" aria-hidden="true">{choice}</span>
                  <strong>{choice === 'A' ? payload.custom?.optionA : payload.custom?.optionB}</strong>
                </button>
              ))}
            </div>
            {guestCustomChoice && payload.custom.authorChoice && (
              <p className="custom-result">{guestCustomChoice === payload.custom.authorChoice ? COPY.customSame : COPY.customDiff} 상대는 “{payload.custom.authorChoice === 'A' ? payload.custom.optionA : payload.custom.optionB}”를 골랐어요.</p>
            )}
          </article>
        )}
        <article className="detail-card">
          <h2>{COPY.customReplyTitle}</h2>
          <CustomQuestionForm value={reply} onChange={setReply} hideHeading />
          {isValidCustom(reply) && (
            <SharePanel link={buildShareLink({ kind: 'custom', contentVersion: CONTENT_VERSION, custom: reply })} shareTitle={COPY.customReplyShare} shareText={reply.prompt} primaryLabel={COPY.customReplyShare} />
          )}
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
                  <span><b className="answer-dot dot-a" aria-hidden="true" />{hostLabel}: {optionText(item.question, item.hostChoice)}{item.hostReasonText ? ` (${item.hostReasonText})` : ''}</span>
                  <span><b className="answer-dot dot-b" aria-hidden="true" />{guestLabel}: {optionText(item.question, item.guestChoice)}{item.guestReasonText ? ` (${item.guestReasonText})` : ''}</span>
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
        <article className="detail-card promise-panel">
          <h2>{COPY.promiseTitle}</h2>
          <p className="note">{COPY.promiseDesc}</p>
          <label>{COPY.promiseCandidate}<input value={effectiveCandidate} maxLength={PROMISE_CANDIDATE_MAX_LENGTH} onChange={(e) => setCandidate(e.target.value)} /></label>
          <div className="promise-times">
            <label>{COPY.promiseTime1}<input value={time1} maxLength={PROMISE_TIME_MAX_LENGTH} onChange={(e) => setTime1(e.target.value)} /></label>
            <label>{COPY.promiseTime2}<input value={time2} maxLength={PROMISE_TIME_MAX_LENGTH} onChange={(e) => setTime2(e.target.value)} /></label>
          </div>
          <div className="confidence-row" role="group" aria-label={COPY.promiseTitle}>
            <button type="button" className="confidence-option" aria-pressed={role === 'host-plans'} onClick={() => setRole('host-plans')}>{COPY.promiseRoleHost}</button>
            <button type="button" className="confidence-option" aria-pressed={role === 'guest-decides'} onClick={() => setRole('guest-decides')}>{COPY.promiseRoleGuest}</button>
          </div>
          {effectiveCandidate.trim() && time1.trim() && time2.trim() && (
            <SharePanel
              link={buildShareLink({ kind: 'promise', contentVersion: CONTENT_VERSION, promise: { candidate: effectiveCandidate.trim(), times: [time1.trim(), time2.trim()], role, ...(payload.guest.name ? { fromName: payload.guest.name } : {}), ...(payload.host.name ? { toName: payload.host.name } : {}) } })}
              shareTitle={COPY.promiseTitle}
              shareText={`${effectiveCandidate.trim()} · ${time1.trim()} / ${time2.trim()}`}
              primaryLabel={COPY.promiseShare}
            />
          )}
        </article>
      </div>
    </section>
  );
}
