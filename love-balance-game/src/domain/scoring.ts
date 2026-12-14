import { CATEGORY_LABEL, optionText } from './question';
import type { Answer, Category, PlayerAnswers, Question } from './question';

export interface ComparedItem {
  readonly question: Question;
  readonly hostChoice: 'A' | 'B';
  readonly guestChoice: 'A' | 'B';
  readonly matched: boolean;
  readonly hostPredictedGuest?: boolean;
  readonly guestPredictedHost?: boolean;
}

export interface PairResult {
  readonly items: readonly ComparedItem[];
  readonly matchCount: number;
  readonly syncRate: number; // 0~100
  readonly predictionHits: number;
  readonly predictionTotal: number;
  readonly headline: string;
  readonly bestMatch?: ComparedItem;
  readonly surprisingDiff?: ComparedItem;
  readonly recommendedDate: string;
  readonly conversationPrompts: readonly string[];
  readonly categorySummary: readonly { category: Category; label: string; matched: number; total: number }[];
}

function answerMap(player: PlayerAnswers): Map<string, Answer> {
  return new Map(player.answers.map((a) => [a.questionId, a]));
}

export function compareAnswers(
  deck: readonly Question[],
  host: PlayerAnswers,
  guest: PlayerAnswers,
): ComparedItem[] {
  const hostMap = answerMap(host);
  const guestMap = answerMap(guest);
  const items: ComparedItem[] = [];
  for (const question of deck) {
    const h = hostMap.get(question.id);
    const g = guestMap.get(question.id);
    if (!h || !g) continue;
    items.push({
      question,
      hostChoice: h.choice,
      guestChoice: g.choice,
      matched: h.choice === g.choice,
      ...(h.prediction !== undefined
        ? { hostPredictedGuest: h.prediction === g.choice }
        : {}),
      ...(g.prediction !== undefined
        ? { guestPredictedHost: g.prediction === h.choice }
        : {}),
    });
  }
  return items;
}

/** 낮은 싱크로율을 부정적으로 평가하지 않는다. 차이도 발견으로 해석한다. */
export function headlineFor(syncRate: number, predictionHits: number): string {
  if (syncRate >= 83) return '고르는 순간마다 같은 쪽을 보는 둘';
  if (syncRate >= 67) return '취향의 결이 닮아 있는 둘';
  if (syncRate >= 50) return '닮은 점과 다른 점이 골고루 있는 둘';
  if (predictionHits >= 4) return '취향은 달라도 서로를 잘 읽는 둘';
  return '매번 새로운 발견이 있는 둘';
}

function recommendDate(items: readonly ComparedItem[]): string {
  // 한쪽이 이기는 구조가 아니라, 두 사람의 선택을 합치는 제안을 만든다.
  const timeItems = items.filter((i) => i.question.category === 'time');
  const matched = timeItems.find((i) => i.matched);
  if (matched) {
    return `둘 다 고른 “${optionText(matched.question, matched.hostChoice)}”부터 시작해 보세요. 같은 취향에서 출발하면 다음 계획도 자연스럽게 이어져요.`;
  }
  const diff = timeItems[0] ?? items[0];
  if (diff) {
    return `“${optionText(diff.question, diff.hostChoice)}”와 “${optionText(diff.question, diff.guestChoice)}”를 한 번에 해보는 코스는 어때요? 서로의 취향을 번갈아 맛보는 하루가 될 거예요.`;
  }
  return '가볍게 만나서 오늘의 선택 이야기를 나눠 보세요.';
}

function conversationPrompts(items: readonly ComparedItem[]): string[] {
  const prompts: string[] = [];
  const diff = items.find((i) => !i.matched);
  if (diff) {
    prompts.push(
      `“${diff.question.prompt}”에서 서로 다른 쪽을 골랐어요. 각자 그 선택이 끌린 이유를 하나씩 말해 볼까요?`,
    );
  }
  const missed = items.find(
    (i) => i.hostPredictedGuest === false || i.guestPredictedHost === false,
  );
  if (missed) {
    prompts.push(
      `예측이 빗나간 “${missed.question.prompt}” — 상대의 실제 선택이 의외였던 이유를 물어보세요.`,
    );
  }
  const matched = items.find((i) => i.matched && i.question.category === 'imagination')
    ?? items.find((i) => i.matched);
  if (matched) {
    prompts.push(
      `둘 다 고른 “${optionText(matched.question, matched.hostChoice)}”, 실제로 해본다면 언제 해볼까요? 날짜까지 정해 보면 더 재밌어요.`,
    );
  }
  while (prompts.length < 3) {
    prompts.push('오늘 선택 중 하나를 골라, 그 취향이 생긴 계기를 이야기해 보세요.');
  }
  return prompts.slice(0, 3);
}

export function buildPairResult(
  deck: readonly Question[],
  host: PlayerAnswers,
  guest: PlayerAnswers,
): PairResult {
  const items = compareAnswers(deck, host, guest);
  const matchCount = items.filter((i) => i.matched).length;
  const syncRate = items.length === 0 ? 0 : Math.round((matchCount / items.length) * 100);
  let predictionHits = 0;
  let predictionTotal = 0;
  for (const item of items) {
    if (item.hostPredictedGuest !== undefined) {
      predictionTotal += 1;
      if (item.hostPredictedGuest) predictionHits += 1;
    }
    if (item.guestPredictedHost !== undefined) {
      predictionTotal += 1;
      if (item.guestPredictedHost) predictionHits += 1;
    }
  }
  const categories = [...new Set(deck.map((q) => q.category))];
  const bestMatch: ComparedItem | undefined = items.find((i) => i.matched);
  const surprisingDiff: ComparedItem | undefined = items.find((i) => !i.matched);
  return {
    items,
    matchCount,
    syncRate,
    predictionHits,
    predictionTotal,
    headline: headlineFor(syncRate, predictionHits),
    ...(bestMatch !== undefined ? { bestMatch } : {}),
    ...(surprisingDiff !== undefined ? { surprisingDiff } : {}),
    recommendedDate: recommendDate(items),
    conversationPrompts: conversationPrompts(items),
    categorySummary: categories.map((category) => {
      const inCategory = items.filter((i) => i.question.category === category);
      return {
        category,
        label: CATEGORY_LABEL[category],
        matched: inCategory.filter((i) => i.matched).length,
        total: inCategory.length,
      };
    }),
  };
}

export interface SoloResult {
  readonly headline: string;
  readonly tasteSummary: readonly string[];
  readonly recommendedDate: string;
  readonly conversationPrompts: readonly string[];
}

export function buildSoloResult(
  deck: readonly Question[],
  player: PlayerAnswers,
): SoloResult {
  const map = answerMap(player);
  const picked = deck
    .map((q) => {
      const answer = map.get(q.id);
      return answer ? { question: q, text: optionText(q, answer.choice) } : null;
    })
    .filter((x): x is { question: Question; text: string } => x !== null);
  const timePick = picked.find((p) => p.question.category === 'time');
  const expressionPick = picked.find((p) => p.question.category === 'expression');
  return {
    headline: '내 취향이 또렷하게 보이는 선택 기록',
    tasteSummary: picked.slice(0, 4).map((p) => p.text),
    recommendedDate: timePick
      ? `“${timePick.text}” 같은 시간을 좋아하는 편이네요. 상대와 같은 질문을 해보면 닮은 점이 보일 거예요.`
      : '상대와 같은 질문을 해보면 닮은 점이 보일 거예요.',
    conversationPrompts: [
      expressionPick
        ? `“${expressionPick.question.prompt}”에서 고른 이유를 상대에게 말해 보세요.`
        : '오늘 고른 선택 중 가장 마음에 드는 하나를 상대에게 소개해 보세요.',
      '상대는 같은 질문에서 어느 쪽을 고를 것 같은지, 보내기 전에 예측해 보세요.',
      '둘의 선택이 갈리면 어느 쪽도 틀린 게 아니에요. 이유를 듣는 게 이 게임의 재미예요.',
    ],
  };
}
