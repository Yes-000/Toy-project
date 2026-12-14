import type { Choice } from '../../domain/question';

export interface KeyPickEvent {
  readonly key: string;
  readonly repeat?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly isComposing?: boolean;
  readonly target?: EventTarget | null;
}

function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as { tagName?: string; isContentEditable?: boolean };
  const tag = element.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable === true;
}

/** A/B·1/2만 선택으로 인정한다. 조합키, 키 반복, IME 조합, 입력칸에서는 무시한다. */
export function choiceForKey(event: KeyPickEvent): Choice | null {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return null;
  if (isEditableTarget(event.target)) return null;
  const key = event.key.toLowerCase();
  if (key === 'a' || key === '1') return 'A';
  if (key === 'b' || key === '2') return 'B';
  return null;
}
