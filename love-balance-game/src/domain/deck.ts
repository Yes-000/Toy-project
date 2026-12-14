import type { Category, Question } from './question';

/**
 * 한 판 덱 구성 규칙.
 * 12문항 카테고리 비율: 가벼운 취향 25%(3), 함께 보내는 시간 30%(4),
 * 마음 표현 방식 25%(3), 둘만의 상상 20%(2).
 * 흐름은 가볍게 시작해 깊어지고, 상상 질문으로 기분 좋게 끝난다.
 */
export const DECK_QUOTA: Record<Category, number> = {
  taste: 3,
  time: 4,
  expression: 3,
  imagination: 2,
};

const DECK_ORDER: readonly Category[] = [
  'taste',
  'time',
  'taste',
  'expression',
  'time',
  'taste',
  'expression',
  'time',
  'expression',
  'time',
  'imagination',
  'imagination',
];

/** 결정적 의사난수(mulberry32). 같은 시드면 같은 덱이 나온다. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = tmp;
  }
  return result;
}

export function buildDeck(questions: readonly Question[], seed: number): Question[] {
  const random = seededRandom(seed);
  const pools = new Map<Category, Question[]>();
  for (const category of Object.keys(DECK_QUOTA) as Category[]) {
    pools.set(
      category,
      shuffle(
        questions.filter((q) => q.category === category),
        random,
      ),
    );
  }
  const deck: Question[] = [];
  for (const category of DECK_ORDER) {
    const pool = pools.get(category);
    const next = pool?.shift();
    if (!next) {
      throw new Error(`질문 풀이 부족합니다: ${category}`);
    }
    deck.push(next);
  }
  return deck;
}

export function deckByIds(
  questions: readonly Question[],
  ids: readonly string[],
): Question[] | null {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const deck: Question[] = [];
  for (const id of ids) {
    const question = byId.get(id);
    if (!question) return null;
    deck.push(question);
  }
  return deck;
}
