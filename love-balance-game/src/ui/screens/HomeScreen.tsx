import { COPY } from '../../content/copy';
import type { Draft } from '../../infrastructure/storage';
import { Icon, NameField, OverlapMark, Steps } from '../components/Chrome';

export function HomeScreen({
  name,
  onName,
  draft,
  onStart,
  onResume,
}: {
  readonly name: string;
  readonly onName: (name: string) => void;
  readonly draft: Draft | null;
  readonly onStart: (role: 'solo' | 'host') => void;
  readonly onResume: () => void;
}) {
  return (
    <section className="home-screen" aria-labelledby="home-title">
      <div className="home-copy">
        <p className="eyebrow">{COPY.homeDesc}</p>
        <h1 id="home-title" tabIndex={-1} data-focus-heading>{COPY.homeTitle}</h1>
        <p className="lead">{COPY.pairDesc}</p>
        <Steps items={COPY.pairSteps} />
        <p className="note home-note">
          <Icon name="lock" /> {COPY.homeNote}
        </p>
      </div>
      <div className="home-actions">
        {draft && (
          <button type="button" className="resume-banner" onClick={onResume}>
            <span>{COPY.resume}</span>
            <strong>{COPY.resumeFrom(draft.index + 1, draft.deckIds.length)}</strong>
          </button>
        )}
        <button type="button" className="mode-card mode-card-primary" onClick={() => onStart('host')}>
          <span className="mode-card-head">
            <OverlapMark />
            <strong>{COPY.pairTitle}</strong>
          </span>
          <span>{COPY.pairDesc}</span>
          <Steps items={COPY.pairSteps} />
        </button>
        <button type="button" className="mode-row" onClick={() => onStart('solo')}>
          <span>
            <strong>{COPY.soloTitle}</strong>
            <small>{COPY.soloDesc}</small>
          </span>
          <span aria-hidden="true">→</span>
        </button>
        <NameField id="player-name" value={name} onChange={onName} />
        <div className="abstract-preview" aria-hidden="true">
          <span className="preview-card preview-a"><b>A</b><i /></span>
          <span className="preview-or">{COPY.or}</span>
          <span className="preview-card preview-b"><b>B</b><i /></span>
        </div>
      </div>
    </section>
  );
}
