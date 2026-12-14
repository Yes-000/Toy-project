import { CONTENT_VERSION, DECK_SIZE } from '../config/app-config';
import type { Answer, Choice, PlayerAnswers } from '../domain/question';

/**
 * 링크 페이로드 v2.
 *
 * 서버 없이 초대/결과를 전달하기 위해 답을 URL 해시에 담는다.
 * 해시는 서버 로그에 남지 않지만 브라우저 기록과 메신저 대화에는 남으므로,
 * 화면에서 "링크 안에 이름과 답이 담겨요"라고 안내한다.
 * 체크섬은 잘림/복사 오류 감지용이며, 클라이언트 전용 구조에서
 * 답 위조를 완전히 막을 수는 없다(서버 서명이 필요).
 */

export type PayloadKind = 'invite' | 'result';

export interface LinkPayload {
  readonly kind: PayloadKind;
  readonly contentVersion: number;
  readonly deckIds: readonly string[];
  readonly host: PlayerAnswers;
  readonly guest?: PlayerAnswers;
}

export type DecodeError =
  | 'empty'
  | 'malformed'
  | 'checksum'
  | 'unsupported-version'
  | 'invalid-schema';

export type DecodeResult =
  | { readonly ok: true; readonly payload: LinkPayload }
  | { readonly ok: false; readonly error: DecodeError };

type CompactAnswer = [string, Choice] | [string, Choice, Choice];

interface CompactPlayer {
  n?: string;
  a: CompactAnswer[];
}

interface CompactPayload {
  v: 2;
  k: 'i' | 'r';
  cv: number;
  d: string[];
  h: CompactPlayer;
  g?: CompactPlayer;
  sum: string;
}

const MAX_CODE_LENGTH = 4000;
const MAX_NAME_LENGTH = 20;

/** FNV-1a 32bit 체크섬. 우연한 손상 감지용이다. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const padded = code.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (code.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function compactPlayer(player: PlayerAnswers): CompactPlayer {
  const name = player.name?.trim().slice(0, MAX_NAME_LENGTH);
  return {
    ...(name ? { n: name } : {}),
    a: player.answers.map((answer): CompactAnswer =>
      answer.prediction !== undefined
        ? [answer.questionId, answer.choice, answer.prediction]
        : [answer.questionId, answer.choice],
    ),
  };
}

export function encodePayload(payload: LinkPayload): string {
  const body = {
    v: 2 as const,
    k: payload.kind === 'invite' ? ('i' as const) : ('r' as const),
    cv: payload.contentVersion,
    d: [...payload.deckIds],
    h: compactPlayer(payload.host),
    ...(payload.guest ? { g: compactPlayer(payload.guest) } : {}),
  };
  const compact: CompactPayload = { ...body, sum: checksum(JSON.stringify(body)) };
  return toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

function isChoice(value: unknown): value is Choice {
  return value === 'A' || value === 'B';
}

function parsePlayer(value: unknown, deckIds: readonly string[]): PlayerAnswers | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  const name = record['n'];
  if (name !== undefined && (typeof name !== 'string' || name.length > MAX_NAME_LENGTH)) {
    return null;
  }
  const rawAnswers = record['a'];
  if (!Array.isArray(rawAnswers) || rawAnswers.length !== deckIds.length) return null;
  const answers: Answer[] = [];
  for (let i = 0; i < rawAnswers.length; i += 1) {
    const entry: unknown = rawAnswers[i];
    if (!Array.isArray(entry) || entry.length < 2 || entry.length > 3) return null;
    const [questionId, choice, prediction] = entry as unknown[];
    if (questionId !== deckIds[i]) return null;
    if (!isChoice(choice)) return null;
    if (prediction !== undefined && !isChoice(prediction)) return null;
    answers.push({
      questionId: questionId as string,
      choice,
      ...(prediction !== undefined ? { prediction } : {}),
    });
  }
  return {
    ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
    answers,
  };
}

export function decodePayload(code: string, expectedKind: PayloadKind): DecodeResult {
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (trimmed.length > MAX_CODE_LENGTH) return { ok: false, error: 'invalid-schema' };
  const bytes = fromBase64Url(trimmed);
  if (!bytes) return { ok: false, error: 'malformed' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, error: 'malformed' };
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'invalid-schema' };
  }
  const record = parsed as Record<string, unknown>;
  if (record['v'] !== 2) return { ok: false, error: 'unsupported-version' };
  const { sum, ...body } = record;
  if (typeof sum !== 'string' || checksum(JSON.stringify(body)) !== sum) {
    return { ok: false, error: 'checksum' };
  }
  const kind = record['k'] === 'i' ? 'invite' : record['k'] === 'r' ? 'result' : null;
  if (kind === null || kind !== expectedKind) return { ok: false, error: 'invalid-schema' };
  if (record['cv'] !== CONTENT_VERSION) return { ok: false, error: 'unsupported-version' };
  const deckIds = record['d'];
  if (
    !Array.isArray(deckIds)
    || deckIds.length !== DECK_SIZE
    || deckIds.some((id) => typeof id !== 'string' || id.length === 0 || id.length > 40)
    || new Set(deckIds).size !== deckIds.length
  ) {
    return { ok: false, error: 'invalid-schema' };
  }
  const host = parsePlayer(record['h'], deckIds as string[]);
  if (!host) return { ok: false, error: 'invalid-schema' };
  if (kind === 'result') {
    const guest = parsePlayer(record['g'], deckIds as string[]);
    if (!guest) return { ok: false, error: 'invalid-schema' };
    return {
      ok: true,
      payload: { kind, contentVersion: CONTENT_VERSION, deckIds: deckIds as string[], host, guest },
    };
  }
  if (record['g'] !== undefined) return { ok: false, error: 'invalid-schema' };
  return {
    ok: true,
    payload: { kind, contentVersion: CONTENT_VERSION, deckIds: deckIds as string[], host },
  };
}
