import { DECK_SIZE, SUPPORTED_CONTENT_VERSIONS } from '../config/app-config';
import {
  CUSTOM_OPTION_MAX_LENGTH,
  CUSTOM_PROMPT_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PROMISE_CANDIDATE_MAX_LENGTH,
  PROMISE_TIME_MAX_LENGTH,
} from '../domain/question';
import type {
  Answer,
  Choice,
  Confidence,
  CustomQuestion,
  PlayerAnswers,
  PromiseConfirmation,
  PromiseProposal,
  PromiseRole,
} from '../domain/question';

/**
 * 링크 페이로드 코덱 v3 (v2 디코딩 호환).
 *
 * 서버 없이 초대/결과/손글씨 질문/약속을 URL 해시에 담는다.
 * 해시는 서버 로그에 남지 않지만 브라우저 기록과 메신저 대화에는 남으므로,
 * 화면에서 "링크 안에 이름과 답이 담겨요"라고 안내한다.
 * 체크섬은 잘림/복사 오류 감지용이며, 클라이언트 전용 구조에서
 * 답 위조를 완전히 막을 수는 없다(서버 서명이 필요).
 *
 * v3 압축 형식 (JSON, 짧은 키):
 *   { v:3, k:'i'|'r'|'c'|'p'|'a', cv:1|2, sum, ...종류별 필드 }
 *   - invite/result: d=덱 ID를 '.'로 이은 문자열, h/g=플레이어 {n?, a}
 *     a는 답 12개를 문항당 7비트로 패킹한 바이트열의 base64url 문자열이다.
 *     7비트 = 선택 1비트(A=0,B=1) + 예측 2비트(0=없음,1=A,2=B,3=무효)
 *           + 이유 2비트(0=없음,1..3=reason 0..2)
 *           + 확신도 2비트(0=없음,1..3=confidence 0..2), MSB부터 채운다.
 *     답 순서 = 덱 순서와 같으므로 문항 ID를 답마다 반복하지 않는다.
 *   - custom:        q={p:질문, a:선택지A, b:선택지B, an?:작성자, ac?:작성자 선택}
 *   - promise:       m={c:후보, t:[시간,시간], r:'h'|'g', fn?, tn?}
 *   - promiseConfirm:m={c:후보, t:시간, r:'h'|'g', fn?, tn?}
 *     r: 'h'=host-plans, 'g'=guest-decides.
 *
 * v2 형식(디코딩만): { v:2, k:'i'|'r', cv, d:[ID...],
 *   h/g={n?, a:[[문항ID, 선택, 예측?], ...]}, sum }
 *
 * 콘텐츠 버전(cv)은 1과 2를 모두 허용하고, payload.contentVersion에는
 * 링크에 적힌 실제 값을 그대로 돌려준다. 그 외 버전은 unsupported-version.
 *
 * 엄격 스키마: 종류별로 허용된 키만 받고, 길이 상한/범위/형식을 검사하며,
 * 잘리거나 변조된 링크(체크섬 불일치)는 거부한다.
 * 덱 ID는 [A-Za-z0-9_-]{1,40}만 허용한다('.'는 구분자라 쓸 수 없다).
 */

export type PayloadKind = 'invite' | 'result' | 'custom' | 'promise' | 'promiseConfirm';

interface LinkPayloadBase {
  readonly contentVersion: number;
}

/**
 * 종류별 판별 유니온. 해당 종류에 없는 필드는 `?: undefined`로 선언해
 * payload.deckIds / payload.custom 같은 접근 자체는 컴파일되게 하되,
 * 값은 undefined일 수 있음을 타입으로 드러낸다.
 * 덱이 필요한 화면은 DeckLinkPayload로 좁혀서 쓰는 것을 권장한다.
 */
export interface InvitePayload extends LinkPayloadBase {
  readonly kind: 'invite';
  readonly deckIds: readonly string[];
  readonly host: PlayerAnswers;
  readonly guest?: undefined;
  readonly custom?: CustomQuestion;
  readonly promise?: undefined;
  readonly confirmation?: undefined;
}

export interface ResultPayload extends LinkPayloadBase {
  readonly kind: 'result';
  readonly deckIds: readonly string[];
  readonly host: PlayerAnswers;
  readonly guest: PlayerAnswers;
  readonly custom?: CustomQuestion;
  readonly promise?: undefined;
  readonly confirmation?: undefined;
}

export interface CustomPayload extends LinkPayloadBase {
  readonly kind: 'custom';
  readonly custom: CustomQuestion;
  readonly deckIds?: undefined;
  readonly host?: undefined;
  readonly guest?: undefined;
  readonly promise?: undefined;
  readonly confirmation?: undefined;
}

export interface PromisePayload extends LinkPayloadBase {
  readonly kind: 'promise';
  readonly promise: PromiseProposal;
  readonly deckIds?: undefined;
  readonly host?: undefined;
  readonly guest?: undefined;
  readonly custom?: undefined;
  readonly confirmation?: undefined;
}

export interface PromiseConfirmPayload extends LinkPayloadBase {
  readonly kind: 'promiseConfirm';
  readonly confirmation: PromiseConfirmation;
  readonly deckIds?: undefined;
  readonly host?: undefined;
  readonly guest?: undefined;
  readonly custom?: undefined;
  readonly promise?: undefined;
}

export type LinkPayload =
  | InvitePayload
  | ResultPayload
  | CustomPayload
  | PromisePayload
  | PromiseConfirmPayload;

/** 덱과 호스트 답을 가진 페이로드(초대/결과). */
export type DeckLinkPayload = InvitePayload | ResultPayload;

export type PayloadForKind<K extends PayloadKind> = Extract<LinkPayload, { kind: K }>;

export function isDeckPayload(payload: LinkPayload): payload is DeckLinkPayload {
  return payload.kind === 'invite' || payload.kind === 'result';
}

export type DecodeError =
  | 'empty'
  | 'malformed'
  | 'checksum'
  | 'unsupported-version'
  | 'invalid-schema';

export type DecodeResult<K extends PayloadKind = PayloadKind> =
  | { readonly ok: true; readonly payload: PayloadForKind<K> }
  | { readonly ok: false; readonly error: DecodeError };

const MAX_CODE_LENGTH = 4000;
const DECK_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const KIND_CODE: Record<PayloadKind, string> = {
  invite: 'i',
  result: 'r',
  custom: 'c',
  promise: 'p',
  promiseConfirm: 'a',
};
const CODE_KIND: Record<string, PayloadKind> = {
  i: 'invite',
  r: 'result',
  c: 'custom',
  p: 'promise',
  a: 'promiseConfirm',
};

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

/** 코드 포인트 수. 한글/이모지 한 글자를 1로 센다. */
function charLength(text: string): number {
  return [...text].length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 허용된 키만 있고 필수 키가 모두 있는지 검사한다(엄격 스키마). */
function hasExactShape(
  record: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
): boolean {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(record)) {
    if (!allowedSet.has(key)) return false;
  }
  return required.every((key) => record[key] !== undefined);
}

function isChoice(value: unknown): value is Choice {
  return value === 'A' || value === 'B';
}

function isSupportedContentVersion(value: unknown): value is number {
  return (
    typeof value === 'number'
    && (SUPPORTED_CONTENT_VERSIONS as readonly number[]).includes(value)
  );
}

/**
 * 디코딩용 문자열 검사: 인코더가 trim해서 넣으므로 앞뒤 공백이 있는 값,
 * 빈 값, 상한 초과, 제어문자는 스키마 위반으로 본다.
 */
function parseBoundedText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  if (value !== value.trim() || value.length === 0) return null;
  if (charLength(value) > maxLength) return null;
  if (CONTROL_CHARS.test(value)) return null;
  return value;
}

function parseOptionalName(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  return parseBoundedText(value, NAME_MAX_LENGTH);
}

/* ------------------------------------------------------------------ */
/* 인코딩                                                              */
/*                                                                     */
/* 인코딩 입력이 계약을 어기면 조용히 잘라내지 않고 RangeError를       */
/* 던진다(프로그램 오류). 단, 플레이어 이름만 기존 동작대로 20자에서    */
/* 자른다. 손글씨/약속 텍스트는 사용자가 쓴 내용이라 자르면 의미가     */
/* 바뀌므로 던지는 쪽을 택했다. UI는 도메인 상한 상수로 미리 막아야 한다. */
/* ------------------------------------------------------------------ */

function boundedTextOrThrow(value: string, maxLength: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) throw new RangeError(`${label}이(가) 비어 있습니다.`);
  if (charLength(trimmed) > maxLength) {
    throw new RangeError(`${label}은(는) ${maxLength}자까지 가능합니다.`);
  }
  if (CONTROL_CHARS.test(trimmed)) {
    throw new RangeError(`${label}에 제어문자를 쓸 수 없습니다.`);
  }
  return trimmed;
}

function optionalNameOrThrow(value: string | undefined, label: string): string | undefined {
  if (value === undefined || value.trim().length === 0) return undefined;
  return boundedTextOrThrow(value, NAME_MAX_LENGTH, label);
}

function packAnswers(answers: readonly Answer[], deckIds: readonly string[]): string {
  if (answers.length !== deckIds.length) {
    throw new RangeError('답변 수가 덱 문항 수와 다릅니다.');
  }
  const bytes = new Uint8Array(Math.ceil((answers.length * 7) / 8));
  let bitPos = 0;
  answers.forEach((answer, i) => {
    if (answer.questionId !== deckIds[i]) {
      throw new RangeError('답변 순서가 덱 순서와 다릅니다.');
    }
    if (!isChoice(answer.choice)) throw new RangeError('선택 값이 올바르지 않습니다.');
    if (answer.prediction !== undefined && !isChoice(answer.prediction)) {
      throw new RangeError('예측 값이 올바르지 않습니다.');
    }
    if (
      answer.reason !== undefined
      && (!Number.isInteger(answer.reason) || answer.reason < 0 || answer.reason > 2)
    ) {
      throw new RangeError('이유 인덱스는 0..2여야 합니다.');
    }
    if (
      answer.confidence !== undefined
      && answer.confidence !== 0
      && answer.confidence !== 1
      && answer.confidence !== 2
    ) {
      throw new RangeError('확신도는 0..2여야 합니다.');
    }
    const value =
      ((answer.choice === 'B' ? 1 : 0) << 6)
      | ((answer.prediction === undefined ? 0 : answer.prediction === 'A' ? 1 : 2) << 4)
      | ((answer.reason === undefined ? 0 : answer.reason + 1) << 2)
      | (answer.confidence === undefined ? 0 : answer.confidence + 1);
    for (let bit = 6; bit >= 0; bit -= 1) {
      if ((value >> bit) & 1) {
        const byteIndex = Math.floor(bitPos / 8);
        bytes[byteIndex] = (bytes[byteIndex] ?? 0) | (1 << (7 - (bitPos % 8)));
      }
      bitPos += 1;
    }
  });
  return toBase64Url(bytes);
}

function compactPlayerV3(
  player: PlayerAnswers,
  deckIds: readonly string[],
): Record<string, unknown> {
  // 이름은 던지지 않고 정리한다: 제어문자 제거 후 20자에서 자르고 다시 trim.
  // (디코딩 엄격 스키마가 거부하는 값을 인코더가 만들지 않게 하기 위함)
  const name = player.name
    ?.replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, NAME_MAX_LENGTH)
    .trim();
  return {
    ...(name ? { n: name } : {}),
    a: packAnswers(player.answers, deckIds),
  };
}

function compactDeck(deckIds: readonly string[]): string {
  if (deckIds.length !== DECK_SIZE) {
    throw new RangeError(`덱은 ${DECK_SIZE}문항이어야 합니다.`);
  }
  if (deckIds.some((id) => !DECK_ID_PATTERN.test(id))) {
    throw new RangeError('덱 ID 형식이 올바르지 않습니다.');
  }
  if (new Set(deckIds).size !== deckIds.length) {
    throw new RangeError('덱 ID가 중복됩니다.');
  }
  return deckIds.join('.');
}

function compactCustom(custom: CustomQuestion): Record<string, unknown> {
  const authorName = optionalNameOrThrow(custom.authorName, '작성자 이름');
  if (custom.authorChoice !== undefined && !isChoice(custom.authorChoice)) {
    throw new RangeError('작성자 선택 값이 올바르지 않습니다.');
  }
  if (custom.guestChoice !== undefined && !isChoice(custom.guestChoice)) {
    throw new RangeError('상대 선택 값이 올바르지 않습니다.');
  }
  return {
    p: boundedTextOrThrow(custom.prompt, CUSTOM_PROMPT_MAX_LENGTH, '질문'),
    a: boundedTextOrThrow(custom.optionA, CUSTOM_OPTION_MAX_LENGTH, '선택지'),
    b: boundedTextOrThrow(custom.optionB, CUSTOM_OPTION_MAX_LENGTH, '선택지'),
    ...(authorName ? { an: authorName } : {}),
    ...(custom.authorChoice !== undefined ? { ac: custom.authorChoice } : {}),
    ...(custom.guestChoice !== undefined ? { gc: custom.guestChoice } : {}),
  };
}

function compactRole(role: PromiseRole): 'h' | 'g' {
  if (role === 'host-plans') return 'h';
  if (role === 'guest-decides') return 'g';
  throw new RangeError('약속 역할 값이 올바르지 않습니다.');
}

function compactPromise(promise: PromiseProposal): Record<string, unknown> {
  if (!Array.isArray(promise.times) || promise.times.length !== 2) {
    throw new RangeError('약속 시간 후보는 2개여야 합니다.');
  }
  const fromName = optionalNameOrThrow(promise.fromName, '보내는 사람 이름');
  const toName = optionalNameOrThrow(promise.toName, '받는 사람 이름');
  return {
    c: boundedTextOrThrow(promise.candidate, PROMISE_CANDIDATE_MAX_LENGTH, '약속 후보'),
    t: promise.times.map((time) =>
      boundedTextOrThrow(time, PROMISE_TIME_MAX_LENGTH, '약속 시간'),
    ),
    r: compactRole(promise.role),
    ...(fromName ? { fn: fromName } : {}),
    ...(toName ? { tn: toName } : {}),
  };
}

function compactConfirmation(confirmation: PromiseConfirmation): Record<string, unknown> {
  const fromName = optionalNameOrThrow(confirmation.fromName, '보내는 사람 이름');
  const toName = optionalNameOrThrow(confirmation.toName, '받는 사람 이름');
  return {
    c: boundedTextOrThrow(confirmation.candidate, PROMISE_CANDIDATE_MAX_LENGTH, '약속 후보'),
    t: boundedTextOrThrow(confirmation.time, PROMISE_TIME_MAX_LENGTH, '약속 시간'),
    r: compactRole(confirmation.role),
    ...(fromName ? { fn: fromName } : {}),
    ...(toName ? { tn: toName } : {}),
  };
}

export function encodePayload(payload: LinkPayload): string {
  if (!isSupportedContentVersion(payload.contentVersion)) {
    throw new RangeError(`지원하지 않는 콘텐츠 버전입니다: ${payload.contentVersion}`);
  }
  const base = { v: 3 as const, k: KIND_CODE[payload.kind], cv: payload.contentVersion };
  let body: Record<string, unknown>;
  switch (payload.kind) {
    case 'invite':
      body = {
        ...base,
        d: compactDeck(payload.deckIds),
        h: compactPlayerV3(payload.host, payload.deckIds),
        ...(payload.custom ? { q: compactCustom(payload.custom) } : {}),
      };
      break;
    case 'result':
      body = {
        ...base,
        d: compactDeck(payload.deckIds),
        h: compactPlayerV3(payload.host, payload.deckIds),
        g: compactPlayerV3(payload.guest, payload.deckIds),
        ...(payload.custom ? { q: compactCustom(payload.custom) } : {}),
      };
      break;
    case 'custom':
      body = { ...base, q: compactCustom(payload.custom) };
      break;
    case 'promise':
      body = { ...base, m: compactPromise(payload.promise) };
      break;
    case 'promiseConfirm':
      body = { ...base, m: compactConfirmation(payload.confirmation) };
      break;
    default:
      throw new RangeError('알 수 없는 페이로드 종류입니다.');
  }
  const compact = { ...body, sum: checksum(JSON.stringify(body)) };
  return toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

/* ------------------------------------------------------------------ */
/* 디코딩                                                              */
/* ------------------------------------------------------------------ */

function parseDeckIds(value: unknown, version: 2 | 3): string[] | null {
  const ids: unknown[] | null =
    version === 3
      ? typeof value === 'string'
        ? value.split('.')
        : null
      : Array.isArray(value)
        ? value
        : null;
  if (!ids || ids.length !== DECK_SIZE) return null;
  if (ids.some((id) => typeof id !== 'string' || !DECK_ID_PATTERN.test(id))) return null;
  if (new Set(ids).size !== ids.length) return null;
  return ids as string[];
}

function unpackAnswers(code: unknown, deckIds: readonly string[]): Answer[] | null {
  if (typeof code !== 'string') return null;
  const bytes = fromBase64Url(code);
  const expectedBytes = Math.ceil((deckIds.length * 7) / 8);
  if (!bytes || bytes.length !== expectedBytes) return null;
  // 마지막 바이트의 패딩 비트는 0이어야 한다(정규 인코딩만 허용).
  const paddingBits = expectedBytes * 8 - deckIds.length * 7;
  if (paddingBits > 0) {
    const last = bytes[expectedBytes - 1] ?? 0;
    if ((last & ((1 << paddingBits) - 1)) !== 0) return null;
  }
  const answers: Answer[] = [];
  let bitPos = 0;
  for (const questionId of deckIds) {
    let value = 0;
    for (let bit = 0; bit < 7; bit += 1) {
      const byte = bytes[Math.floor(bitPos / 8)] ?? 0;
      value = (value << 1) | ((byte >> (7 - (bitPos % 8))) & 1);
      bitPos += 1;
    }
    const choice: Choice = (value >> 6) & 1 ? 'B' : 'A';
    const predictionCode = (value >> 4) & 0b11;
    const reasonCode = (value >> 2) & 0b11;
    const confidenceCode = value & 0b11;
    if (predictionCode === 3) return null;
    answers.push({
      questionId,
      choice,
      ...(predictionCode !== 0
        ? { prediction: predictionCode === 1 ? ('A' as const) : ('B' as const) }
        : {}),
      ...(reasonCode !== 0 ? { reason: reasonCode - 1 } : {}),
      ...(confidenceCode !== 0
        ? { confidence: (confidenceCode - 1) as Confidence }
        : {}),
    });
  }
  return answers;
}

function parsePlayerV3(value: unknown, deckIds: readonly string[]): PlayerAnswers | null {
  if (!isRecord(value) || !hasExactShape(value, ['n', 'a'], ['a'])) return null;
  const name = parseOptionalName(value['n']);
  if (name === null) return null;
  const answers = unpackAnswers(value['a'], deckIds);
  if (!answers) return null;
  return { ...(name ? { name } : {}), answers };
}

/** v2 플레이어 파싱. 구링크 호환을 위해 이름 trim 등 기존 관용을 유지한다. */
function parsePlayerV2(value: unknown, deckIds: readonly string[]): PlayerAnswers | null {
  if (!isRecord(value) || !hasExactShape(value, ['n', 'a'], ['a'])) return null;
  const name = value['n'];
  if (name !== undefined && (typeof name !== 'string' || name.length > NAME_MAX_LENGTH)) {
    return null;
  }
  const rawAnswers = value['a'];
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

function parseCustom(value: unknown): CustomQuestion | null {
  if (!isRecord(value) || !hasExactShape(value, ['p', 'a', 'b', 'an', 'ac', 'gc'], ['p', 'a', 'b'])) {
    return null;
  }
  const prompt = parseBoundedText(value['p'], CUSTOM_PROMPT_MAX_LENGTH);
  const optionA = parseBoundedText(value['a'], CUSTOM_OPTION_MAX_LENGTH);
  const optionB = parseBoundedText(value['b'], CUSTOM_OPTION_MAX_LENGTH);
  const authorName = parseOptionalName(value['an']);
  const authorChoice = value['ac'];
  const guestChoice = value['gc'];
  if (!prompt || !optionA || !optionB || authorName === null) return null;
  if (authorChoice !== undefined && !isChoice(authorChoice)) return null;
  if (guestChoice !== undefined && !isChoice(guestChoice)) return null;
  return {
    prompt,
    optionA,
    optionB,
    ...(authorName ? { authorName } : {}),
    ...(authorChoice !== undefined ? { authorChoice } : {}),
    ...(guestChoice !== undefined ? { guestChoice } : {}),
  };
}

function parseRole(value: unknown): PromiseRole | null {
  if (value === 'h') return 'host-plans';
  if (value === 'g') return 'guest-decides';
  return null;
}

function parsePromise(value: unknown): PromiseProposal | null {
  if (!isRecord(value) || !hasExactShape(value, ['c', 't', 'r', 'fn', 'tn'], ['c', 't', 'r'])) {
    return null;
  }
  const candidate = parseBoundedText(value['c'], PROMISE_CANDIDATE_MAX_LENGTH);
  const role = parseRole(value['r']);
  const fromName = parseOptionalName(value['fn']);
  const toName = parseOptionalName(value['tn']);
  const rawTimes = value['t'];
  if (!candidate || !role || fromName === null || toName === null) return null;
  if (!Array.isArray(rawTimes) || rawTimes.length !== 2) return null;
  const first = parseBoundedText(rawTimes[0], PROMISE_TIME_MAX_LENGTH);
  const second = parseBoundedText(rawTimes[1], PROMISE_TIME_MAX_LENGTH);
  if (!first || !second) return null;
  return {
    candidate,
    times: [first, second],
    role,
    ...(fromName ? { fromName } : {}),
    ...(toName ? { toName } : {}),
  };
}

function parseConfirmation(value: unknown): PromiseConfirmation | null {
  if (!isRecord(value) || !hasExactShape(value, ['c', 't', 'r', 'fn', 'tn'], ['c', 't', 'r'])) {
    return null;
  }
  const candidate = parseBoundedText(value['c'], PROMISE_CANDIDATE_MAX_LENGTH);
  const time = parseBoundedText(value['t'], PROMISE_TIME_MAX_LENGTH);
  const role = parseRole(value['r']);
  const fromName = parseOptionalName(value['fn']);
  const toName = parseOptionalName(value['tn']);
  if (!candidate || !time || !role || fromName === null || toName === null) return null;
  return {
    candidate,
    time,
    role,
    ...(fromName ? { fromName } : {}),
    ...(toName ? { toName } : {}),
  };
}

const BODY_SHAPE: Record<PayloadKind, { allowed: string[]; required: string[] }> = {
  invite: { allowed: ['v', 'k', 'cv', 'd', 'h', 'q', 'sum'], required: ['v', 'k', 'cv', 'd', 'h'] },
  result: {
    allowed: ['v', 'k', 'cv', 'd', 'h', 'g', 'q', 'sum'],
    required: ['v', 'k', 'cv', 'd', 'h', 'g'],
  },
  custom: { allowed: ['v', 'k', 'cv', 'q', 'sum'], required: ['v', 'k', 'cv', 'q'] },
  promise: { allowed: ['v', 'k', 'cv', 'm', 'sum'], required: ['v', 'k', 'cv', 'm'] },
  promiseConfirm: { allowed: ['v', 'k', 'cv', 'm', 'sum'], required: ['v', 'k', 'cv', 'm'] },
};

export function decodePayload<K extends PayloadKind>(
  code: string,
  expectedKind: K,
): DecodeResult<K> {
  const fail = (error: DecodeError): DecodeResult<K> => ({ ok: false, error });
  const trimmed = code.trim();
  if (!trimmed) return fail('empty');
  if (trimmed.length > MAX_CODE_LENGTH) return fail('invalid-schema');
  const bytes = fromBase64Url(trimmed);
  if (!bytes) return fail('malformed');
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return fail('malformed');
  }
  if (!isRecord(parsed)) return fail('invalid-schema');
  const version = parsed['v'];
  if (version !== 2 && version !== 3) return fail('unsupported-version');
  const { sum, ...body } = parsed;
  if (typeof sum !== 'string' || checksum(JSON.stringify(body)) !== sum) {
    return fail('checksum');
  }
  const kindCode = parsed['k'];
  const kind = typeof kindCode === 'string' ? CODE_KIND[kindCode] : undefined;
  if (kind === undefined || kind !== expectedKind) return fail('invalid-schema');
  // v2에는 초대/결과만 있었다.
  if (version === 2 && kind !== 'invite' && kind !== 'result') {
    return fail('invalid-schema');
  }
  const contentVersion = parsed['cv'];
  if (!isSupportedContentVersion(contentVersion)) return fail('unsupported-version');
  const shape = BODY_SHAPE[kind];
  if (!hasExactShape(parsed, shape.allowed, shape.required)) return fail('invalid-schema');

  let payload: LinkPayload;
  if (kind === 'invite' || kind === 'result') {
    const deckIds = parseDeckIds(parsed['d'], version);
    if (!deckIds) return fail('invalid-schema');
    const parsePlayer = version === 3 ? parsePlayerV3 : parsePlayerV2;
    const host = parsePlayer(parsed['h'], deckIds);
    if (!host) return fail('invalid-schema');
    const custom = parsed['q'] === undefined ? undefined : parseCustom(parsed['q']);
    if (parsed['q'] !== undefined && !custom) return fail('invalid-schema');
    if (kind === 'invite') {
      payload = { kind, contentVersion, deckIds, host, ...(custom ? { custom } : {}) };
    } else {
      const guest = parsePlayer(parsed['g'], deckIds);
      if (!guest) return fail('invalid-schema');
      payload = { kind, contentVersion, deckIds, host, guest, ...(custom ? { custom } : {}) };
    }
  } else if (kind === 'custom') {
    const custom = parseCustom(parsed['q']);
    if (!custom) return fail('invalid-schema');
    payload = { kind, contentVersion, custom };
  } else if (kind === 'promise') {
    const promise = parsePromise(parsed['m']);
    if (!promise) return fail('invalid-schema');
    payload = { kind, contentVersion, promise };
  } else {
    const confirmation = parseConfirmation(parsed['m']);
    if (!confirmation) return fail('invalid-schema');
    payload = { kind, contentVersion, confirmation };
  }
  return { ok: true, payload: payload as PayloadForKind<K> };
}
