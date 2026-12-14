import { useState } from 'react';
import type { GameState } from '../../application/game-machine';
import { COPY } from '../../content/copy';
import { buildShareLink } from '../../infrastructure/share-link';
import { Icon, NameField, Steps } from '../components/Chrome';
import { SharePanel } from '../components/SharePanel';

export function InviteShareScreen({
  state,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'inviteShare' }>;
  readonly onHome: () => void;
}) {
  return (
    <section className="flow-screen" aria-labelledby="invite-title">
      <h1 id="invite-title" tabIndex={-1} data-focus-heading>{COPY.inviteTitle}</h1>
      <p className="lead">{COPY.inviteDesc}</p>
      <Steps items={COPY.inviteSteps} />
      <SharePanel
        link={buildShareLink(state.payload)}
        shareTitle={COPY.inviteShareTitle}
        shareText={COPY.inviteShareText}
        primaryLabel={COPY.inviteShare}
      />
      <p className="note privacy-note">
        <Icon name="lock" /> {COPY.linkContainsNote} {COPY.noNotificationNote}
      </p>
      <button type="button" className="btn btn-ghost" onClick={onHome}>{COPY.home}</button>
    </section>
  );
}

export function GuestJoinScreen({
  state,
  name,
  onName,
  onAccept,
}: {
  readonly state: Extract<GameState, { screen: 'guestJoin' }>;
  readonly name: string;
  readonly onName: (name: string) => void;
  readonly onAccept: () => void;
}) {
  const hostName = state.invite.host.name;
  return (
    <section className="flow-screen" aria-labelledby="guest-title">
      <h1 id="guest-title" tabIndex={-1} data-focus-heading>
        {hostName ? COPY.guestFrom(hostName) : COPY.guestTitle}
      </h1>
      <p className="lead">{COPY.guestDesc}</p>
      <ul className="info-chips" aria-label={COPY.guestDesc}>
        {COPY.guestChips.map((chip) => <li key={chip}>{chip}</li>)}
      </ul>
      <div className="assurance-card">
        <Icon name="lock" />
        <p>{COPY.guestNote}</p>
      </div>
      <NameField id="guest-name" value={name} onChange={onName} />
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={onAccept}>{COPY.guestStart}</button>
      </div>
    </section>
  );
}

export function LinkErrorScreen({
  reason,
  onHome,
  onOpenLink,
}: {
  readonly reason: string;
  readonly onHome: () => void;
  readonly onOpenLink: (link: string) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  return (
    <section className="flow-screen" aria-labelledby="link-error-title">
      <h1 id="link-error-title" tabIndex={-1} data-focus-heading>{COPY.linkErrorTitle}</h1>
      <p className="lead">{reason === 'unknown-question' ? COPY.linkErrorUnknown : COPY.linkErrorDesc}</p>
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={onHome}>{COPY.home}</button>
        <button
          type="button"
          className="btn btn-secondary"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {COPY.pasteLinkToggle}
        </button>
      </div>
      {open && (
        <form
          className="paste-link"
          onSubmit={(e) => {
            e.preventDefault();
            setInvalid(!onOpenLink(value.trim()));
          }}
        >
          <label htmlFor="paste-link">{COPY.pasteLinkLabel}</label>
          <input
            id="paste-link"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={COPY.pasteLinkPlaceholder}
            autoComplete="off"
          />
          <button type="submit" className="btn btn-secondary">{COPY.pasteLinkOpen}</button>
          <p className="status-message is-error" role="status" aria-live="polite">
            {invalid ? COPY.pasteLinkInvalid : ''}
          </p>
        </form>
      )}
    </section>
  );
}
