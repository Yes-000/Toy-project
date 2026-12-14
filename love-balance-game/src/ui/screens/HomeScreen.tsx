import { COPY } from '../../content/copy';
import type { Draft } from '../../infrastructure/storage';
import { Icon, NameField, Steps } from '../components/Chrome';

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
      <p className="eyebrow">{COPY.homeDesc}</p>
      <h1 id="home-title" tabIndex={-1} data-focus-heading>{COPY.homeTitle}</h1>
      <p className="home-lead">{COPY.pairDesc}</p>
      {draft && (
        <button type="button" className="resume-banner" onClick={onResume}>
          <span>{COPY.resume}</span>
          <strong>{COPY.resumeFrom(draft.index + 1, draft.deckIds.length)}</strong>
        </button>
      )}
      <div className="home-actions">
        <button type="button" className="btn btn-primary" onClick={() => onStart('host')}>
          {COPY.pairTitle}
        </button>
        <button type="button" className="home-solo" onClick={() => onStart('solo')}>
          {COPY.soloTitle}
        </button>
      </div>
      <div className="home-steps">
        <Steps items={COPY.pairSteps} />
      </div>
      <p className="note home-note">
        <Icon name="lock" /> {COPY.homeNote}
      </p>
      <NameField id="player-name" value={name} onChange={onName} />
    </section>
  );
}
