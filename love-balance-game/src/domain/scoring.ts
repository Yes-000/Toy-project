import { CATEGORY_LABEL, optionText } from './question';
import type { Answer, Category, Confidence, PlayerAnswers, Question } from './question';

export interface ComparedItem {
  readonly question: Question;
  readonly hostChoice: 'A' | 'B';
  readonly guestChoice: 'A' | 'B';
  readonly matched: boolean;
  readonly hostPredictedGuest?: boolean;
  readonly guestPredictedHost?: boolean;
  /** Question.reasons 인덱스(0..2). 이유를 고른 경우에만 있다. */
  readonly hostReason?: number;
  readonly guestReason?: number;
  /** reasons에서 찾은 이유 문구. 콘텐츠에 이유 후보가 없으면 생략한다. */
  readonly hostReasonText?: string;
  readonly guestReasonText?: string;
  readonly hostConfidence?: Confidence;
  readonly guestConfidence?: Confidence;
}

/**
 * 결과 화면의 핵심 장면들. 자동 생성 문장(대화 질문/추천 데이트/카테고리 요약)
 * 대신 실제 선택과 이유에서 뽑은 재료만 담는다. 해당 장면이 없으면 생략한다.
 * 같은 장면이 여럿이면 덱에서 먼저 나온 문항을 고른다(결정적).
 */
export interface PairHighlights {
  /** 같은 선택, 다른 이유: 통했는데 이유는 달랐던 문항. */
  readonly sameChoiceDiffReason?: ComparedItem;
  /** 다른 선택, 같은 이유: 갈렸는데 이유는 같았던 문항. */
  readonly diffChoiceSameReason?: ComparedItem;
  /**
   * 확신도 2(확신)로 예측했는데 빗나간 문항.
   * 어느 쪽인지는 item.hostPredictedGuest/hostConfidence,
   * item.guestPredictedHost/guestConfidence로 구분한다(둘 다일 수 있다).
   */
  readonly confidentMiss?: ComparedItem;
}

export interface PairResult {
  readonly items: readonly ComparedItem[];
  readonly matchCount: number;
  readonly syncRate: number; // 0~100
  readonly predictionHits: number;
  readonly predictionTotal: number;
  /** 실제 선택 재료(선택지 문구)로 조립한 헤드라인. */
  readonly headline: string;
  readonly highlights: PairHighlights;
  /** @deprecated highlights로 대체 예정. UI 통합 전까지만 유지한다. */
  readonly bestMatch?: ComparedItem;
  /** @deprecated highlights로 대체 예정. UI 통합 전까지만 유지한다. */
  readonly surprisingDiff?: ComparedItem;
  /** @deprecated 자동 추천 제거 방향. UI 통합 전까지만 유지한다. */
  readonly recommendedDate: string;
  /** @deprecated 자동 대화 질문 제거 방향. UI 통합 전까지만 유지한다. */
  readonly conversationPrompts: readonly string[];
  /** @deprecated 카테고리 요약 제거 방향. UI 통합 전까지만 유지한다. */
  readonly categorySummary: readonly { category: Category; label: string; matched: number; total: number }[];
}

function answerMap(player: PlayerAnswers): Map<string, Answer> {
  return new Map(player.answers.map((a) => [a.questionId, a]));
}

function reasonText(question: Question, reason: number | undefined): string | undefined {
  if (reason === undefined) return undefined;
  return question.reasons?.[reason];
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
    const hostReasonText = reasonText(question, h.reason);
    const guestReasonText = reasonText(question, g.reason);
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
      ...(h.reason !== undefined ? { hostReason: h.reason } : {}),
      ...(g.reason !== undefined ? { guestReason: g.reason } : {}),
      ...(hostReasonText !== undefined ? { hostReasonText } : {}),
      ...(guestReasonText !== undefined ? { guestReasonText } : {}),
      ...(h.confidence !== undefined ? { hostConfidence: h.confidence } : {}),
      ...(g.confidence !== undefined ? { guestConfidence: g.confidence } : {}),
    });
  }
  return items;
}

function buildHighlights(items: readonly ComparedItem[]): PairHighlights {
  const sameChoiceDiffReason = items.find(
    (i) =>
      i.matched
      && i.hostReason !== undefined
      && i.guestReason !== undefined
      && i.hostReason !== i.guestReason,
  );
  const diffChoiceSameReason = items.find(
    (i) =>
      !i.matched
      && i.hostReason !== undefined
      && i.guestReason !== undefined
      && i.hostReason === i.guestReason,
  );
  const confidentMiss = items.find(
    (i) =>
      (i.hostPredictedGuest === false && i.hostConfidence === 2)
      || (i.guestPredictedHost === false && i.guestConfidence === 2),
  );
  return {
    ...(sameChoiceDiffReason !== undefined ? { sameChoiceDiffReason } : {}),
    ...(diffChoiceSameReason !== undefined ? { diffChoiceSameReason } : {}),
    ...(confidentMiss !== undefined ? { confidentMiss } : {}),
  };
}

/** 낮은 싱크로율을 부정적으로 평가하지 않는다. 차이도 발견으로 해석한다. */
export function headlineFor(syncRate: number, predictionHits: number): string {
  if (syncRate >= 83) return '고르는 순간마다 같은 쪽을 보는 둘';
  if (syncRate >= 67) return '취향의 결이 닮아 있는 둘';
  if (syncRate >= 50) return '닮은 점과 다른 점이 골고루 있는 둘';
  if (predictionHits >= 4) return '취향은 달라도 서로를 잘 읽는 둘';
  return '매번 새로운 발견이 있는 둘';
}

/**
 * 헤드라인을 실제 선택 재료로 조립한다.
 * 재료가 없으면(문항 0개) 기존 headlineFor 문구로 떨어진다.
 * 어떤 비율에서도 부정적으로 평가하지 않는다.
 */
function materialHeadline(
  items: readonly ComparedItem[],
  syncRate: number,
  predictionHits: number,
): string {
  const matched = items.filter((i) => i.matched);
  const diff = items.filter((i) => !i.matched);
  const firstMatched = matched[0];
  const firstDiff = diff[0];
  if (firstMatched && !firstDiff) {
    const first = optionText(firstMatched.question, firstMatched.hostChoice);
    const lastItem = matched[matched.length - 1] as ComparedItem;
    const last = optionText(lastItem.question, lastItem.hostChoice);
    return first === last
      ? `전부 같은 쪽, “${first}”까지 닮은 둘`
      : `“${first}”부터 “${last}”까지 전부 같은 쪽인 둘`;
  }
  if (firstMatched && firstDiff) {
    const same = optionText(firstMatched.question, firstMatched.hostChoice);
    if (syncRate >= 67) {
      const other = optionText(firstDiff.question, firstDiff.guestChoice);
      return `“${same}”처럼 닮았고, “${other}”에선 의외인 둘`;
    }
    const hostSide = optionText(firstDiff.question, firstDiff.hostChoice);
    const guestSide = optionText(firstDiff.question, firstDiff.guestChoice);
    return `“${same}”에선 통하고, “${hostSide}”와 “${guestSide}” 사이에선 갈리는 둘`;
  }
  if (firstDiff) {
    const hostSide = optionText(firstDiff.question, firstDiff.hostChoice);
    const guestSide = optionText(firstDiff.question, firstDiff.guestChoice);
    return predictionHits >= 4
      ? `“${hostSide}”와 “${guestSide}”, 취향은 달라도 서로를 잘 읽는 둘`
      : `“${hostSide}”와 “${guestSide}”처럼 다른 쪽에서 만나는 둘`;
  }
  return headlineFor(syncRate, predictionHits);
}

/** @deprecated 자동 추천 제거 방향. UI 통합 전까지만 유지한다. */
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

/** @deprecated 자동 대화 질문 제거 방향. UI 통합 전까지만 유지한다. */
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
    headline: materialHeadline(items, syncRate, predictionHits),
    highlights: buildHighlights(items),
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
  /** @deprecated 자동 추천 제거 방향. UI 통합 전까지만 유지한다. */
  readonly recommendedDate: string;
  /** @deprecated 자동 대화 질문 제거 방향. UI 통합 전까지만 유지한다. */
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
  const firstPick = picked[0];
  const lastPick = picked[picked.length - 1];
  return {
    headline:
      firstPick && lastPick && firstPick.text !== lastPick.text
        ? `“${firstPick.text}”부터 “${lastPick.text}”까지, 취향이 또렷한 선택 기록`
        : '내 취향이 또렷하게 보이는 선택 기록',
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
