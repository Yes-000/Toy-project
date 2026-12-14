import { describe, expect, it } from 'vitest';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { DECK_QUOTA, buildDeck } from '../src/domain/deck';
import type { Category, PlayerAnswers } from '../src/domain/question';
import { buildPairResult, buildSoloResult, headlineFor } from '../src/domain/scoring';
import { gameReducer, initialState, isComplete } from '../src/application/game-machine';
import type { GameState } from '../src/application/game-machine';

describe('deck', () => {
  it('12문항을 카테고리 비율대로 구성한다', () => {
    const deck = buildDeck(QUESTIONS_V1, 7);
    expect(deck).toHaveLength(12);
    for (const category of Object.keys(DECK_QUOTA) as Category[]) {
      expect(deck.filter((q) => q.category === category)).toHaveLength(DECK_QUOTA[category]);
    }
    expect(new Set(deck.map((q) => q.id)).size).toBe(12);
  });

  it('같은 시드면 같은 덱, 다른 시드면 대체로 다른 덱', () => {
    expect(buildDeck(QUESTIONS_V1, 1).map((q) => q.id)).toEqual(
      buildDeck(QUESTIONS_V1, 1).map((q) => q.id),
    );
    expect(buildDeck(QUESTIONS_V1, 1).map((q) => q.id)).not.toEqual(
      buildDeck(QUESTIONS_V1, 2).map((q) => q.id),
    );
  });

  it('마지막 두 문항은 상상 카테고리다', () => {
    const deck = buildDeck(QUESTIONS_V1, 99);
    expect(deck[10]?.category).toBe('imagination');
    expect(deck[11]?.category).toBe('imagination');
  });
});

function answers(choice: 'A' | 'B', prediction?: 'A' | 'B'): PlayerAnswers {
  const deck = buildDeck(QUESTIONS_V1, 42);
  return {
    answers: deck.map((q, i) => ({
      questionId: q.id,
      choice,
      ...(i >= 9 && prediction ? { prediction } : {}),
    })),
  };
}

describe('scoring', () => {
  it('전부 같으면 싱크로율 100', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    const result = buildPairResult(deck, answers('A', 'A'), answers('A', 'A'));
    expect(result.syncRate).toBe(100);
    expect(result.predictionHits).toBe(6);
    expect(result.conversationPrompts).toHaveLength(3);
  });

  it('전부 달라도 부정적으로 평가하지 않는다', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    const result = buildPairResult(deck, answers('A', 'B'), answers('B', 'A'));
    expect(result.syncRate).toBe(0);
    expect(result.headline).not.toContain('안 맞');
    expect(headlineFor(0, 0)).toContain('발견');
    expect(result.surprisingDiff).toBeDefined();
  });

  it('혼자 결과도 완결된다', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    const result = buildSoloResult(deck, answers('A'));
    expect(result.tasteSummary.length).toBeGreaterThan(0);
    expect(result.conversationPrompts).toHaveLength(3);
  });
});

describe('game machine', () => {
  it('호스트 흐름: 선택과 마지막 예측을 거쳐 완료된다', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    let state: GameState = gameReducer(initialState, {
      type: 'START', role: 'host', name: '', deck,
    });
    for (let i = 0; i < 12; i += 1) {
      state = gameReducer(state, { type: 'PICK', choice: 'A' });
      if (state.screen === 'playing' && state.phase === 'predict') {
        state = gameReducer(state, { type: 'PICK', choice: 'B' });
      }
    }
    expect(isComplete(state)).toBe(true);
    if (state.screen === 'playing') {
      expect(state.answers[11]?.prediction).toBe('B');
      expect(state.answers[0]?.prediction).toBeUndefined();
    }
  });

  it('혼자 모드는 예측 단계가 없다', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    let state: GameState = gameReducer(initialState, {
      type: 'START', role: 'solo', name: '', deck,
    });
    for (let i = 0; i < 12; i += 1) {
      state = gameReducer(state, { type: 'PICK', choice: 'B' });
    }
    expect(isComplete(state)).toBe(true);
  });

  it('이전 문항으로 돌아가 수정할 수 있다', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    let state: GameState = gameReducer(initialState, {
      type: 'START', role: 'solo', name: '', deck,
    });
    state = gameReducer(state, { type: 'PICK', choice: 'A' });
    state = gameReducer(state, { type: 'BACK' });
    state = gameReducer(state, { type: 'PICK', choice: 'B' });
    if (state.screen === 'playing') {
      expect(state.answers[0]?.choice).toBe('B');
      expect(state.index).toBe(1);
    }
  });
});
