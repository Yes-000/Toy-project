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
  /**
   * 선택 이유 후보(보통 3개). Answer.reason은 이 배열의 인덱스(0..2)다.
   * 이유 후보가 없는 구버전 콘텐츠(v1)에서는 생략한다.
   * 인덱스의 의미가 바뀌면 이미 보낸 링크의 이유가 달라지므로 순서 변경 금지.
   */
  readonly reasons?: readonly string[];
}

/** 상대 선택 예측에 대한 확신도. 0=반반, 1=꽤 확신, 2=확신. */
export type Confidence = 0 | 1 | 2;

/** 한 문항에 대한 답. prediction은 마지막 문항들에서만 존재한다. */
export interface Answer {
  readonly questionId: string;
  readonly choice: Choice;
  readonly prediction?: Choice;
  /** Question.reasons의 인덱스(0..2). 이유를 고르지 않았으면 생략한다. */
  readonly reason?: number;
  /** prediction에 대한 확신도. 예측이 없거나 확신도를 고르지 않았으면 생략한다. */
  readonly confidence?: Confidence;
}

export interface PlayerAnswers {
  readonly name?: string;
  readonly answers: readonly Answer[];
}

export function optionText(question: Question, choice: Choice): string {
  return choice === 'A' ? question.optionA : question.optionB;
}

/* ------------------------------------------------------------------ */
/* 손글씨 질문 / 약속                                                  */
/*                                                                     */
/* 아래 길이 상한은 링크 코덱의 엄격 스키마와 입력 UI가 공유하는       */
/* 단일 기준이다. 길이는 유니코드 코드 포인트 수로 센다(한글 1자=1).   */
/* ------------------------------------------------------------------ */

/** 이름 길이 상한(플레이어/작성자/약속 상대 공통). */
export const NAME_MAX_LENGTH = 20;
/** 손글씨 질문 본문 길이 상한. */
export const CUSTOM_PROMPT_MAX_LENGTH = 28;
/** 손글씨 질문 선택지 하나의 길이 상한. */
export const CUSTOM_OPTION_MAX_LENGTH = 10;
/** 약속 후보(무엇을 할지) 길이 상한. */
export const PROMISE_CANDIDATE_MAX_LENGTH = 20;
/** 약속 시간 후보 하나의 길이 상한. */
export const PROMISE_TIME_MAX_LENGTH = 16;

/** 사용자가 직접 쓴 밸런스 질문 하나. */
export interface CustomQuestion {
  readonly prompt: string;
  readonly optionA: string;
  readonly optionB: string;
  readonly authorName?: string;
  /** 작성자 본인의 선택. 상대가 답하기 전에는 숨기는 용도 등으로 쓴다. */
  readonly authorChoice?: Choice;
  /** 초대 링크의 손글씨 질문에 상대가 답한 선택(결과 링크에서만). */
  readonly guestChoice?: Choice;
}

/** 약속에서 누가 계획을 맡는가. host-plans=제안자가 계획, guest-decides=상대가 결정. */
export type PromiseRole = 'host-plans' | 'guest-decides';

/** 약속 제안: 후보 하나와 시간 후보 둘 중 상대가 고른다. */
export interface PromiseProposal {
  readonly candidate: string;
  readonly times: readonly [string, string];
  readonly role: PromiseRole;
  readonly fromName?: string;
  readonly toName?: string;
}

/** 약속 확정: 상대가 고른 시간으로 확정된 약속. */
export interface PromiseConfirmation {
  readonly candidate: string;
  readonly time: string;
  readonly role: PromiseRole;
  readonly fromName?: string;
  readonly toName?: string;
}
