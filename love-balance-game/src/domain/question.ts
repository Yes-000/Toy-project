/** 질문 도메인 타입. React/DOM/브라우저 API에 의존하지 않는다. */

export type Category = 'taste' | 'time' | 'expression' | 'imagination';

export const CATEGORY_LABEL: Record<Category, string> = {
  taste: '가벼운 취향',
  time: '함께 보내는 시간',
  expression: '마음 표현 방식',
  imagination: '둘만의 상상',
};

export type Choice = 'A' | 'B';

export interface Question {
  /** 안정 ID. 이미 보낸 링크가 질문 순서 변경으로 깨지지 않게 절대 재사용/변경하지 않는다. */
  readonly id: string;
  readonly category: Category;
  readonly prompt: string;
  readonly optionA: string;
  readonly optionB: string;
  readonly descA: string;
  readonly descB: string;
}

/** 한 문항에 대한 답. prediction은 마지막 문항들에서만 존재한다. */
export interface Answer {
  readonly questionId: string;
  readonly choice: Choice;
  readonly prediction?: Choice;
}

export interface PlayerAnswers {
  readonly name?: string;
  readonly answers: readonly Answer[];
}

export function optionText(question: Question, choice: Choice): string {
  return choice === 'A' ? question.optionA : question.optionB;
}
