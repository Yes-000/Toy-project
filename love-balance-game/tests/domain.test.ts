import { describe, expect, it } from 'vitest';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { DECK_QUOTA, buildDeck } from '../src/domain/deck';
import type { Category, PlayerAnswers, Question } from '../src/domain/question';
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

  it('이유/확신도에서 highlights를 뽑고 헤드라인에 실제 선택을 쓴다', () => {
    const deck: Question[] = [0, 1, 2].map((i) => ({
      id: `q-${i}`,
      category: 'taste',
      prompt: `질문 ${i}`,
      optionA: `선택지A${i}`,
      optionB: `선택지B${i}`,
      descA: '',
      descB: '',
      reasons: ['이유0', '이유1', '이유2'],
    }));
    const host: PlayerAnswers = {
      answers: [
        // 같은 선택, 다른 이유
        { questionId: 'q-0', choice: 'A', reason: 0 },
        // 다른 선택, 같은 이유
        { questionId: 'q-1', choice: 'A', reason: 1 },
        // 확신(2)했는데 예측 빗나감
        { questionId: 'q-2', choice: 'A', prediction: 'A', confidence: 2 },
      ],
    };
    const guest: PlayerAnswers = {
      answers: [
        { questionId: 'q-0', choice: 'A', reason: 2 },
        { questionId: 'q-1', choice: 'B', reason: 1 },
        { questionId: 'q-2', choice: 'B', prediction: 'A', confidence: 0 },
      ],
    };
    const result = buildPairResult(deck, host, guest);
    expect(result.highlights.sameChoiceDiffReason?.question.id).toBe('q-0');
    expect(result.highlights.sameChoiceDiffReason?.hostReasonText).toBe('이유0');
    expect(result.highlights.sameChoiceDiffReason?.guestReasonText).toBe('이유2');
    expect(result.highlights.diffChoiceSameReason?.question.id).toBe('q-1');
    expect(result.highlights.confidentMiss?.question.id).toBe('q-2');
    expect(result.highlights.confidentMiss?.hostConfidence).toBe(2);
    expect(result.headline).toContain('선택지A0');
  });

  it('이유/확신도가 없으면 highlights는 비어 있다 (구링크)', () => {
    const deck = buildDeck(QUESTIONS_V1, 42);
    const result = buildPairResult(deck, answers('A', 'B'), answers('B', 'A'));
    expect(result.highlights).toEqual({});
    expect(result.headline).toContain('“');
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
      if (state.screen === 'playing' && state.phase === 'reason') {
        state = gameReducer(state, { type: 'PICK_REASON', reason: 0 });
      }
      if (state.screen === 'playing' && state.phase === 'predict') {
        state = gameReducer(state, { type: 'PICK', choice: 'B' });
      }
      if (state.screen === 'playing' && state.phase === 'confidence') {
        state = gameReducer(state, { type: 'PICK_CONFIDENCE', confidence: 2 });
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
      if (state.screen === 'playing' && state.phase === 'reason') {
        state = gameReducer(state, { type: 'PICK_REASON', reason: null });
      }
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
