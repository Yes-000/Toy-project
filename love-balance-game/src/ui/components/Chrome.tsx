import { useState } from 'react';
import type { ReactNode } from 'react';
import { COPY } from '../../content/copy';
import type { Choice } from '../../domain/question';

export function OverlapMark({ className = '' }: { readonly className?: string }) {
  return (
    <svg className={`overlap-mark ${className}`} viewBox="0 0 44 36" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="26" height="26" rx="2" className="mark-a" />
      <rect x="16" y="10" width="26" height="26" rx="2" className="mark-b" />
    </svg>
  );
}

const ICON_PATHS = {
  back: 'M15 5l-7 7 7 7',
  link: 'M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 1 0-7.1-7.1L11 5.9M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 1 0 7.1 7.1L13 18.1',
  copy: 'M9 9h10v12H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  share: 'M12 3v12M7 8l5-5 5 5M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
  check: 'M4 12.5l5 5L20 6.5',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  restart: 'M4 5v6h6M5.5 11a8 8 0 1 1-.6 5',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z',
  chevron: 'M6 9l6 6 6-6',
} as const;

export function Icon({ name }: { readonly name: keyof typeof ICON_PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export function AppShell({
  children,
  meta,
  wide = false,
  playing = false,
}: {
  readonly children: ReactNode;
  readonly meta?: ReactNode;
  readonly wide?: boolean;
  readonly playing?: boolean;
}) {
  return (
    <div className={`app-shell${wide ? ' is-wide' : ''}${playing ? ' is-playing' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <OverlapMark />
          <span>{COPY.appName}</span>
        </div>
        {meta ? <div className="topbar-meta">{meta}</div> : null}
      </header>
      <main className="shell">{children}</main>
    </div>
  );
}

export function NameField({
  id,
  value,
  onChange,
}: {
  readonly id: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(value.trim().length > 0);
  return (
    <div className="name-field">
      <button
        type="button"
        className="name-toggle"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{COPY.nameToggle}</span>
        <Icon name="chevron" />
      </button>
      {open && (
        <div className="field" id={`${id}-panel`}>
          <label htmlFor={id}>{COPY.nameLabel}</label>
          <input
            id={id}
            value={value}
            maxLength={20}
            placeholder={COPY.namePlaceholder}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="nickname"
          />
        </div>
      )}
    </div>
  );
}

export function ProgressSegments({
  total,
  index,
  answers,
  pairMode,
  phase,
}: {
  readonly total: number;
  readonly index: number;
  readonly answers: readonly ({ readonly choice: Choice; readonly prediction?: Choice } | null)[];
  readonly pairMode: boolean;
  readonly phase: 'answer' | 'reason' | 'predict' | 'confidence';
}) {
  return (
    <div
      className="progress-segments"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(index + 1, total)}
      aria-valuetext={COPY.progressText(Math.min(index + 1, total), total)}
      aria-label={COPY.progressLabel}
    >
      {Array.from({ length: total }, (_, i) => {
        const answer = answers[i];
        const predictionSlot = pairMode && i >= total - 3;
        const done = Boolean(answer) && (!predictionSlot || answer?.prediction !== undefined || i < index);
        const halfDone = predictionSlot && Boolean(answer) && answer?.prediction === undefined;
        const current = i === index;
        return (
          <span
            key={i}
            className={`segment${done ? ' is-done' : ''}${halfDone ? ' is-half' : ''}${current ? ' is-current' : ''}${predictionSlot ? ' is-prediction' : ''}${current && phase === 'predict' ? ' is-predicting' : ''}`}
            aria-hidden="true"
          >
            {predictionSlot && <span className="segment-half" />}
          </span>
        );
      })}
    </div>
  );
}

export function OptionCard({
  choice,
  title,
  desc,
  selected,
  dimmed,
  predicting,
  disabled,
  onPick,
}: {
  readonly choice: Choice;
  readonly title: string;
  readonly desc: string;
  readonly selected: boolean;
  readonly dimmed: boolean;
  readonly predicting: boolean;
  readonly disabled: boolean;
  readonly onPick: (choice: Choice) => void;
}) {
  return (
    <button
      type="button"
      className={`option option-${choice.toLowerCase()}${selected ? ' is-selected' : ''}${dimmed ? ' is-dimmed' : ''}${predicting ? ' is-predicting' : ''}`}
      aria-pressed={selected}
      aria-disabled={disabled}
      onClick={() => { if (!disabled) onPick(choice); }}
    >
      <span className="option-chip" aria-hidden="true">
        {selected ? <Icon name="check" /> : choice}
      </span>
      <strong>{title}</strong>
      <span className="option-desc">{desc}</span>
      <span className="option-key" aria-hidden="true">{choice} 키</span>
    </button>
  );
}

export function Steps({ items }: { readonly items: readonly string[] }) {
  return (
    <ol className="steps">
      {items.map((item, i) => (
        <li key={item}>
          <span aria-hidden="true">{i + 1}</span>
          {item}
        </li>
      ))}
    </ol>
  );
}
