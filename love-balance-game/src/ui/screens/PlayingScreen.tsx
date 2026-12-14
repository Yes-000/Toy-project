import type { GameState } from '../../application/game-machine';
import { isPredictionIndex } from '../../application/game-machine';
import { COPY } from '../../content/copy';
import { CATEGORY_LABEL, optionText } from '../../domain/question';
import type { Choice } from '../../domain/question';
import { Icon, OptionCard, ProgressSegments } from '../components/Chrome';

export function PlayingScreen({
  state,
  pendingChoice,
  locked,
  onPick,
  onBack,
}: {
  readonly state: Extract<GameState, { screen: 'playing' }>;
  readonly pendingChoice: Choice | null;
  readonly locked: boolean;
  readonly onPick: (choice: Choice) => void;
  readonly onBack: () => void;
}) {
  const question = state.deck[state.index];
  if (!question) return null;
  const predicting = state.phase === 'predict';
  const current = state.answers[state.index];
  const existing = predicting ? current?.prediction : current?.choice;
  const selected = pendingChoice ?? existing;
  const total = state.deck.length;
  const firstPrediction = predicting && state.index === total - 3;
  const predictionNumber = state.index - (total - 3) + 1;
  return (
    <section className={`playing-screen${predicting ? ' is-predicting' : ''}`} aria-labelledby="question-title">
      <div className="playing-meta">
        <button
          type="button"
          className="back-button"
          onClick={onBack}
          disabled={locked || (state.index === 0 && !predicting)}
        >
          <Icon name="back" /> {COPY.back}
        </button>
        <span className="category-label">{CATEGORY_LABEL[question.category]}</span>
        <span className="progress-count" aria-hidden="true">{state.index + 1} / {total}</span>
      </div>
      <ProgressSegments
        total={total}
        index={state.index}
        answers={state.answers}
        pairMode={state.role !== 'solo'}
        phase={state.phase}
      />
      <div className="question-stage" key={`${state.index}-${state.phase}`}>
        <div className="question-copy">
          {predicting && (
            <p className="predict-row">
              <span className="predict-badge">{COPY.predictBadge(predictionNumber, 3)}</span>
              {current && (
                <span className="my-choice-chip">
                  {COPY.myChoice} · {optionText(question, current.choice)}
                </span>
              )}
            </p>
          )}
          <h1 id="question-title" className="question" tabIndex={-1} data-focus-heading>
            {predicting ? COPY.predictTitle : question.prompt}
          </h1>
          <p className="question-sub">
            {predicting
              ? firstPrediction
                ? `${question.prompt} ${COPY.predictDesc}`
                : question.prompt
              : isPredictionIndex(state.index) && state.role !== 'solo'
                ? COPY.predictionHint
                : COPY.chooseHint}
          </p>
        </div>
        <div className="options" role="group" aria-label={COPY.optionsLabel}>
          <OptionCard
            choice="A"
            title={question.optionA}
            desc={question.descA}
            selected={selected === 'A'}
            dimmed={selected === 'B'}
            predicting={predicting}
            disabled={locked}
            onPick={onPick}
          />
          <span className="or-badge" aria-hidden="true">{COPY.or}</span>
          <OptionCard
            choice="B"
            title={question.optionB}
            desc={question.descB}
            selected={selected === 'B'}
            dimmed={selected === 'A'}
            predicting={predicting}
            disabled={locked}
            onPick={onPick}
          />
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {COPY.progressText(state.index + 1, total)}
        {predicting ? ` ${COPY.predictBadge(predictionNumber, 3)}` : ''}
      </p>
    </section>
  );
}
