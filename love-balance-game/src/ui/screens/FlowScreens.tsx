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
  const [custom, setCustom] = useState<CustomQuestion>({ prompt: '', optionA: '', optionB: '', authorChoice: 'A' });
  const payload = isValidCustom(custom)
    ? { ...state.payload, custom: { ...custom, ...(state.payload.host.name ? { authorName: state.payload.host.name } : {}) } }
    : state.payload;
  return (
    <section className="flow-screen" aria-labelledby="invite-title">
      <h1 id="invite-title" tabIndex={-1} data-focus-heading>{COPY.inviteTitle}</h1>
      <p className="lead">{COPY.inviteDesc}</p>
      <Steps items={COPY.inviteSteps} />
      <SharePanel
        link={buildShareLink(payload)}
        shareTitle={COPY.inviteShareTitle}
        shareText={COPY.inviteShareText}
        primaryLabel={COPY.inviteShare}
      />
      <p className="note privacy-note">
        <Icon name="lock" /> {COPY.linkContainsNote} {COPY.noNotificationNote}
      </p>
      <div className="flow-section">
        <CustomQuestionForm value={custom} onChange={setCustom} />
      </div>
      <button type="button" className="btn btn-ghost flow-home" onClick={onHome}>{COPY.home}</button>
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
      <p className="info-line">{COPY.guestChips.join(' · ')}</p>
      <p className="assurance-note">
        <Icon name="lock" />
        <span>{COPY.guestNote}</span>
      </p>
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

import { CONTENT_VERSION } from '../../config/app-config';
import {
  CUSTOM_OPTION_MAX_LENGTH,
  CUSTOM_PROMPT_MAX_LENGTH,
  PROMISE_CANDIDATE_MAX_LENGTH,
  PROMISE_TIME_MAX_LENGTH,
} from '../../domain/question';
import type { Choice, CustomQuestion, PromiseConfirmation } from '../../domain/question';

export function CustomQuestionForm({
  value,
  onChange,
  authorName,
  hideHeading = false,
}: {
  readonly value: CustomQuestion;
  readonly onChange: (value: CustomQuestion) => void;
  readonly authorName?: string;
  readonly hideHeading?: boolean;
}) {
  const set = (patch: Partial<CustomQuestion>) =>
    onChange({ ...value, ...(authorName ? { authorName } : {}), ...patch });
  return (
    <div className="custom-form">
      {!hideHeading && <h2>{COPY.customTitle}</h2>}
      <p className="note">{COPY.customDesc}</p>
      <label>
        {COPY.customPromptLabel}
        <input
          value={value.prompt}
          maxLength={CUSTOM_PROMPT_MAX_LENGTH}
          onChange={(e) => set({ prompt: e.target.value })}
          placeholder="우리 다음 반차, 어디 갈까?"
        />
      </label>
      <label>
        {COPY.customOptionA}
        <input
          value={value.optionA}
          maxLength={CUSTOM_OPTION_MAX_LENGTH}
          onChange={(e) => set({ optionA: e.target.value })}
          placeholder="한강 피크닉"
        />
      </label>
      <label>
        {COPY.customOptionB}
        <input
          value={value.optionB}
          maxLength={CUSTOM_OPTION_MAX_LENGTH}
          onChange={(e) => set({ optionB: e.target.value })}
          placeholder="전시회"
        />
      </label>
      <div className="confidence-row" role="group" aria-label={COPY.customMyChoice}>
        <span>{COPY.customMyChoice}</span>
        {(['A', 'B'] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            className="confidence-option"
            aria-pressed={value.authorChoice === choice}
            onClick={() => set({ authorChoice: choice })}
          >
            {choice}
          </button>
        ))}
      </div>
      <p className="note">{COPY.customSkipNote}</p>
    </div>
  );
}

export function isValidCustom(value: CustomQuestion): boolean {
  return Boolean(value.prompt.trim() && value.optionA.trim() && value.optionB.trim());
}

function downloadIcs(confirmation: PromiseConfirmation): void {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//choice-record//promise//KO',
    'BEGIN:VEVENT', `UID:${Date.now()}@choice-record`, `DTSTAMP:${stamp}`,
    `SUMMARY:${confirmation.candidate} (${confirmation.time})`,
    `DESCRIPTION:${confirmation.role === 'host-plans' ? COPY.promiseRoleHost : COPY.promiseRoleGuest}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'promise.ics';
  a.click();
  URL.revokeObjectURL(url);
}

export function CustomScreen({
  state,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'custom' }>;
  readonly onHome: () => void;
}) {
  const custom = state.payload.custom;
  const [mine, setMine] = useState<Choice | null>(null);
  const [reply, setReply] = useState<CustomQuestion>({ prompt: '', optionA: '', optionB: '', authorChoice: 'A' });
  return (
    <section className="flow-screen" aria-labelledby="custom-title">
      <h1 id="custom-title" tabIndex={-1} data-focus-heading>
        {custom.authorName ? COPY.customFrom(custom.authorName) : COPY.customAnonymous}
      </h1>
      <p className="lead">{custom.prompt}</p>
      <div className="options custom-options" role="group" aria-label={COPY.optionsLabel}>
        {(['A', 'B'] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            className={`option option-${choice.toLowerCase()}${mine === choice ? ' is-selected' : ''}`}
            aria-pressed={mine === choice}
            onClick={() => setMine(choice)}
          >
            <span className="option-chip" aria-hidden="true">{choice}</span>
            <strong>{choice === 'A' ? custom.optionA : custom.optionB}</strong>
          </button>
        ))}
      </div>
      {mine && custom.authorChoice && (
        <p className="custom-result">
          {mine === custom.authorChoice ? COPY.customSame : COPY.customDiff}
          {' '}상대는 “{custom.authorChoice === 'A' ? custom.optionA : custom.optionB}”를 골랐어요.
        </p>
      )}
      {mine && (
        <>
          <div className="flow-section">
            <h2>{COPY.customReplyTitle}</h2>
            <CustomQuestionForm value={reply} onChange={setReply} hideHeading />
          </div>
          {isValidCustom(reply) && (
            <SharePanel
              link={buildShareLink({ kind: 'custom', contentVersion: CONTENT_VERSION, custom: reply })}
              shareTitle={COPY.customReplyShare}
              shareText={reply.prompt}
              primaryLabel={COPY.customReplyShare}
            />
          )}
        </>
      )}
      <button type="button" className="btn btn-ghost flow-home" onClick={onHome}>{COPY.home}</button>
    </section>
  );
}

export function PromiseScreen({
  state,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'promise' }>;
  readonly onHome: () => void;
}) {
  const promise = state.payload.promise;
  const [time, setTime] = useState<string | null>(null);
  const confirmation: PromiseConfirmation | null = time
    ? {
        candidate: promise.candidate,
        time,
        role: promise.role,
        ...(promise.toName ? { fromName: promise.toName } : {}),
        ...(promise.fromName ? { toName: promise.fromName } : {}),
      }
    : null;
  return (
    <section className="flow-screen" aria-labelledby="promise-title">
      <h1 id="promise-title" tabIndex={-1} data-focus-heading>
        {promise.fromName ? COPY.promiseFrom(promise.fromName) : COPY.promiseAnonymous}
      </h1>
      <div className="promise-panel">
        <p className="promise-candidate">{promise.candidate}</p>
        <p className="promise-role">{promise.role === 'host-plans' ? COPY.promiseRoleHost : COPY.promiseRoleGuest}</p>
        <h2>{COPY.promisePickTime}</h2>
        <div className="promise-times" role="group" aria-label={COPY.promisePickTime}>
          {promise.times.map((candidate) => (
            <button
              key={candidate}
              type="button"
              className="promise-time"
              aria-pressed={time === candidate}
              onClick={() => setTime(candidate)}
            >
              {candidate}
            </button>
          ))}
        </div>
      </div>
      {confirmation && (
        <>
          <SharePanel
            link={buildShareLink({ kind: 'promiseConfirm', contentVersion: CONTENT_VERSION, confirmation })}
            shareTitle={COPY.promiseConfirmed}
            shareText={`${confirmation.candidate} · ${confirmation.time}`}
            primaryLabel={COPY.promiseConfirmShare}
          />
          <button type="button" className="btn btn-secondary" onClick={() => downloadIcs(confirmation)}>
            {COPY.promiseCalendar}
          </button>
        </>
      )}
      <button type="button" className="btn btn-ghost flow-home" onClick={onHome}>{COPY.home}</button>
    </section>
  );
}

export function PromiseConfirmScreen({
  state,
  onHome,
}: {
  readonly state: Extract<GameState, { screen: 'promiseConfirm' }>;
  readonly onHome: () => void;
}) {
  const confirmation = state.payload.confirmation;
  return (
    <section className="flow-screen" aria-labelledby="promise-confirm-title">
      <h1 id="promise-confirm-title" tabIndex={-1} data-focus-heading>{COPY.promiseConfirmed}</h1>
      <div className="promise-panel">
        <p className="promise-candidate">{confirmation.candidate}</p>
        <p>{confirmation.time}</p>
        <p className="promise-role">{confirmation.role === 'host-plans' ? COPY.promiseRoleHost : COPY.promiseRoleGuest}</p>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => downloadIcs(confirmation)}>
        {COPY.promiseCalendar}
      </button>
      <button type="button" className="btn btn-ghost flow-home" onClick={onHome}>{COPY.home}</button>
    </section>
  );
}

export { PROMISE_CANDIDATE_MAX_LENGTH, PROMISE_TIME_MAX_LENGTH };
