import { DECK_SIZE, PREDICTION_COUNT } from '../config/app-config';
import type { Choice, Confidence, PlayerAnswers, Question } from '../domain/question';
import type { CustomPayload, InvitePayload, PromiseConfirmPayload, PromisePayload, ResultPayload } from '../infrastructure/link-codec';

/**
 * 게임 상태 머신. 화면과 역할을 discriminated union으로 명시하고,
 * 전이는 이벤트로만 일어난다. 파생 값(싱크로율 등)은 저장하지 않는다.
 */

export type Role = 'solo' | 'host' | 'guest';

export interface DraftAnswer {
  readonly choice: Choice;
  readonly prediction?: Choice;
  readonly reason?: number;
  readonly confidence?: Confidence;
}

export type GameState =
  | { readonly screen: 'home' }
  | {
      readonly screen: 'playing';
      readonly role: Role;
      readonly name: string;
      readonly deck: readonly Question[];
      readonly index: number;
      /** 'answer': 내 선택, 'predict': 상대 예측(마지막 문항들, 2인 모드만) */
      readonly phase: 'answer' | 'reason' | 'predict' | 'confidence';
      readonly answers: readonly (DraftAnswer | null)[];
      readonly invite?: InvitePayload;
    }
  | { readonly screen: 'inviteShare'; readonly payload: InvitePayload }
  | { readonly screen: 'guestJoin'; readonly invite: InvitePayload; readonly deck: readonly Question[] }
  | { readonly screen: 'soloResult'; readonly deck: readonly Question[]; readonly player: PlayerAnswers }
  | { readonly screen: 'pairResult'; readonly payload: ResultPayload; readonly deck: readonly Question[] }
  | { readonly screen: 'custom'; readonly payload: CustomPayload }
  | { readonly screen: 'promise'; readonly payload: PromisePayload }
  | { readonly screen: 'promiseConfirm'; readonly payload: PromiseConfirmPayload }
  | { readonly screen: 'linkError'; readonly reason: string }
  | { readonly screen: 'loadingLegacy'; readonly payload: InvitePayload | ResultPayload };

export type GameEvent =
  | { readonly type: 'START'; readonly role: 'solo' | 'host'; readonly name: string; readonly deck: readonly Question[] }
  | { readonly type: 'RESUME'; readonly role: 'solo' | 'host'; readonly name: string; readonly deck: readonly Question[]; readonly answers: readonly (DraftAnswer | null)[]; readonly index: number }
  | { readonly type: 'ACCEPT_INVITE'; readonly name: string }
  | { readonly type: 'PICK'; readonly choice: Choice }
  | { readonly type: 'PICK_REASON'; readonly reason: number | null }
  | { readonly type: 'PICK_CONFIDENCE'; readonly confidence: Confidence | null }
  | { readonly type: 'BACK' }
  | { readonly type: 'FINISH_HOST'; readonly payload: InvitePayload }
  | { readonly type: 'FINISH_GUEST'; readonly payload: ResultPayload }
  | { readonly type: 'FINISH_SOLO'; readonly player: PlayerAnswers }
  | { readonly type: 'GO_HOME' }
  | { readonly type: 'OPEN_LEGACY'; readonly deck: readonly Question[] };

export const initialState: GameState = { screen: 'home' };

export function isPredictionIndex(index: number): boolean {
  return index >= DECK_SIZE - PREDICTION_COUNT;
}

function emptyAnswers(deck: readonly Question[]): (DraftAnswer | null)[] {
  return deck.map(() => null);
}

export function gameReducer(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case 'OPEN_LEGACY': {
      if (state.screen !== 'loadingLegacy') return state;
      return state.payload.kind === 'invite'
        ? { screen: 'guestJoin', invite: state.payload, deck: event.deck }
        : { screen: 'pairResult', payload: state.payload, deck: event.deck };
    }
    case 'GO_HOME':
      return initialState;
    case 'START':
      return {
        screen: 'playing',
        role: event.role,
        name: event.name,
        deck: event.deck,
        index: 0,
        phase: 'answer',
        answers: emptyAnswers(event.deck),
      };
    case 'RESUME':
      return {
        screen: 'playing',
        role: event.role,
        name: event.name,
        deck: event.deck,
        index: Math.min(Math.max(event.index, 0), event.deck.length - 1),
        phase: 'answer',
        answers: event.answers,
      };
    case 'ACCEPT_INVITE': {
      if (state.screen !== 'guestJoin') return state;
      return {
        screen: 'playing',
        role: 'guest',
        name: event.name,
        deck: state.deck,
        index: 0,
        phase: 'answer',
        answers: emptyAnswers(state.deck),
        invite: state.invite,
      };
    }
    case 'BACK': {
      if (state.screen !== 'playing') return state;
      if (state.phase === 'confidence') return { ...state, phase: 'predict' };
      if (state.phase === 'predict') return { ...state, phase: state.deck[state.index]?.reasons ? 'reason' : 'answer' };
      if (state.phase === 'reason') return { ...state, phase: 'answer' };
      if (state.index === 0) return state;
      return { ...state, index: state.index - 1, phase: 'answer' };
    }
    case 'PICK': {
      if (state.screen !== 'playing') return state;
      const answers = [...state.answers];
      const current = answers[state.index] ?? null;
      if (state.phase === 'answer') {
        answers[state.index] = {
          choice: event.choice,
          ...(current?.prediction !== undefined ? { prediction: current.prediction } : {}),
          ...(current?.confidence !== undefined ? { confidence: current.confidence } : {}),
        };
        if (state.deck[state.index]?.reasons?.length) {
          return { ...state, answers, phase: 'reason' };
        }
        const needsPrediction = state.role !== 'solo' && isPredictionIndex(state.index);
        if (needsPrediction) {
          return { ...state, answers, phase: 'predict' };
        }
        return advance(state, answers);
      }
      if (state.phase === 'reason' || state.phase === 'confidence') return state;
      // predict 단계: 내 선택은 이미 있고 상대 예측을 채운다.
      if (!current) return { ...state, phase: 'answer' };
      answers[state.index] = { ...current, prediction: event.choice };
      return { ...state, answers, phase: 'confidence' };
    }
    case 'PICK_REASON': {
      if (state.screen !== 'playing' || state.phase !== 'reason') return state;
      const answers = [...state.answers];
      const current = answers[state.index];
      if (!current) return { ...state, phase: 'answer' };
      const { reason: _old, ...rest } = current;
      answers[state.index] = event.reason === null ? rest : { ...rest, reason: event.reason };
      const needsPrediction = state.role !== 'solo' && isPredictionIndex(state.index);
      if (needsPrediction) return { ...state, answers, phase: 'predict' };
      return advance(state, answers);
    }
    case 'PICK_CONFIDENCE': {
      if (state.screen !== 'playing' || state.phase !== 'confidence') return state;
      const answers = [...state.answers];
      const current = answers[state.index];
      if (!current) return { ...state, phase: 'answer' };
      const { confidence: _old, ...rest } = current;
      answers[state.index] = event.confidence === null ? rest : { ...rest, confidence: event.confidence };
      return advance(state, answers);
    }
    case 'FINISH_HOST':
      return { screen: 'inviteShare', payload: event.payload };
    case 'FINISH_GUEST': {
      if (state.screen !== 'playing') return state;
      return { screen: 'pairResult', payload: event.payload, deck: state.deck };
    }
    case 'FINISH_SOLO': {
      if (state.screen !== 'playing') return state;
      return { screen: 'soloResult', deck: state.deck, player: event.player };
    }
    default:
      return state;
  }
}

function advance(
  state: Extract<GameState, { screen: 'playing' }>,
  answers: (DraftAnswer | null)[],
): GameState {
  if (state.index >= state.deck.length - 1) {
    // 마지막 문항 완료. 실제 종료 전이는 App이 답을 모아 FINISH_*로 보낸다.
    return { ...state, answers, phase: 'answer', index: state.deck.length };
  }
  return { ...state, answers, phase: 'answer', index: state.index + 1 };
}

export function isComplete(state: GameState): boolean {
  return (
    state.screen === 'playing'
    && state.index >= state.deck.length
    && state.answers.every((a) => a !== null)
  );
}

export function toPlayerAnswers(
  deck: readonly Question[],
  answers: readonly (DraftAnswer | null)[],
  name: string,
): PlayerAnswers {
  return {
    ...(name.trim() ? { name: name.trim() } : {}),
    answers: deck.map((question, i) => {
      const answer = answers[i];
      if (!answer) throw new Error('답변이 완료되지 않았습니다.');
      return {
        questionId: question.id,
        choice: answer.choice,
        ...(answer.prediction !== undefined ? { prediction: answer.prediction } : {}),
        ...(answer.reason !== undefined ? { reason: answer.reason } : {}),
        ...(answer.confidence !== undefined ? { confidence: answer.confidence } : {}),
      };
    }),
  };
}
