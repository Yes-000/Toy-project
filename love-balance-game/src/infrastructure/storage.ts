/** 진행 중 세션 임시 저장. 회사에서 중간에 끊겨도 이어서 할 수 있게 한다. */

const DRAFT_KEY = 'choice-record:draft:v1';

export interface Draft {
  readonly mode: 'solo' | 'host';
  readonly name: string;
  readonly deckIds: readonly string[];
  readonly answers: readonly ({ choice: 'A' | 'B'; prediction?: 'A' | 'B'; reason?: number; confidence?: 0 | 1 | 2 } | null)[];
  readonly index: number;
}

export function saveDraft(draft: Draft): void {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // 저장 실패는 게임 진행을 막지 않는다.
  }
}

export function loadDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Draft;
    if (
      (parsed.mode !== 'solo' && parsed.mode !== 'host')
      || !Array.isArray(parsed.deckIds)
      || !Array.isArray(parsed.answers)
      || typeof parsed.index !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // 무시
  }
}
