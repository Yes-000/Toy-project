import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION, PUBLIC_BASE_URL } from '../src/config/app-config';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { buildDeck } from '../src/domain/deck';
import type { Answer, Choice, Confidence, PlayerAnswers } from '../src/domain/question';
import {
  checksum,
  decodePayload,
  encodePayload,
  isDeckPayload,
} from '../src/infrastructure/link-codec';
import type {
  CustomPayload,
  InvitePayload,
  PromiseConfirmPayload,
  PromisePayload,
  ResultPayload,
} from '../src/infrastructure/link-codec';
import { buildShareLink, parseHash } from '../src/infrastructure/share-link';

const deck = buildDeck(QUESTIONS_V1, 42);
const deckIds = deck.map((q) => q.id);

/** 체크섬까지 갖춘 임의 JSON 본문을 링크 코드로 만든다(엄격 스키마 검증용). */
function craftCode(body: Record<string, unknown>): string {
  const compact = { ...body, sum: checksum(JSON.stringify(body)) };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 구버전 v2 형식 그대로 만든 코드. 실제 배포됐던 링크와 같은 모양이다. */
function v2Code(kind: 'i' | 'r', contentVersion: number): string {
  const player = (name: string, flip: boolean) => ({
    n: name,
    a: deck.map((q, i) => {
      const choice = (i % 2 === 0) !== flip ? 'A' : 'B';
      return i >= 9 ? [q.id, choice, 'A'] : [q.id, choice];
    }),
  });
  return craftCode({
    v: 2,
    k: kind,
    cv: contentVersion,
    d: deckIds,
    h: player('은상', false),
    ...(kind === 'r' ? { g: player('상대', true) } : {}),
  });
}

function richPlayer(name: string): PlayerAnswers {
  return {
    name,
    answers: deck.map((q, i) => ({
      questionId: q.id,
      choice: i % 2 === 0 ? 'A' : 'B',
      reason: i % 3,
      ...(i >= 9
        ? { prediction: 'B' as const, confidence: (i - 9) as Confidence }
        : {}),
    })),
  };
}

function invite(): InvitePayload {
  return { kind: 'invite', contentVersion: CONTENT_VERSION, deckIds, host: richPlayer('은상') };
}

describe('codec v3: 초대/결과', () => {
  it('이유/확신도를 포함해 왕복한다', () => {
    const payload = invite();
    const decoded = decodePayload(encodePayload(payload), 'invite');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload.contentVersion).toBe(2);
      expect(decoded.payload.deckIds).toEqual(deckIds);
      expect(decoded.payload.host).toEqual(payload.host);
    }
  });

  it('결과도 게스트 이유/확신도까지 왕복한다', () => {
    const payload: ResultPayload = {
      kind: 'result',
      contentVersion: CONTENT_VERSION,
      deckIds,
      host: richPlayer('은상'),
      guest: richPlayer('상대'),
    };
    const decoded = decodePayload(encodePayload(payload), 'result');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.payload).toEqual(payload);
  });

  it('선택/예측/이유/확신도 전 조합(96가지)을 왕복한다', () => {
    const combos: Omit<Answer, 'questionId'>[] = [];
    for (const choice of ['A', 'B'] as Choice[]) {
      for (const prediction of [undefined, 'A', 'B'] as (Choice | undefined)[]) {
        for (const reason of [undefined, 0, 1, 2]) {
          for (const confidence of [undefined, 0, 1, 2] as (Confidence | undefined)[]) {
            combos.push({
              choice,
              ...(prediction !== undefined ? { prediction } : {}),
              ...(reason !== undefined ? { reason } : {}),
              ...(confidence !== undefined ? { confidence } : {}),
            });
          }
        }
      }
    }
    expect(combos).toHaveLength(96);
    for (let start = 0; start < combos.length; start += 12) {
      const answers = combos
        .slice(start, start + 12)
        .map((combo, i) => ({ questionId: deckIds[i] as string, ...combo }));
      const payload: InvitePayload = {
        kind: 'invite',
        contentVersion: CONTENT_VERSION,
        deckIds,
        host: { answers },
      };
      const decoded = decodePayload(encodePayload(payload), 'invite');
      expect(decoded.ok).toBe(true);
      if (decoded.ok) expect(decoded.payload.host.answers).toEqual(answers);
    }
  });

  it('contentVersion 1인 v3 링크도 허용하고 실제 값을 돌려준다', () => {
    const payload: InvitePayload = { ...invite(), contentVersion: 1 };
    const decoded = decodePayload(encodePayload(payload), 'invite');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.payload.contentVersion).toBe(1);
  });

  it('긴 이름/제어문자가 있어도 디코딩 가능한 링크를 만든다', () => {
    const payload: InvitePayload = {
      ...invite(),
      host: { ...richPlayer('은상'), name: `  ${'가'.repeat(25)}\n` },
    };
    const decoded = decodePayload(encodePayload(payload), 'invite');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.payload.host.name).toBe('가'.repeat(20));
  });

  it('인코딩 입력이 계약을 어기면 RangeError를 던진다', () => {
    const badReason: InvitePayload = {
      ...invite(),
      host: {
        answers: deck.map((q) => ({ questionId: q.id, choice: 'A' as const, reason: 3 })),
      },
    };
    expect(() => encodePayload(badReason)).toThrow(RangeError);
    const badConfidence: InvitePayload = {
      ...invite(),
      host: {
        answers: deck.map((q) => ({
          questionId: q.id,
          choice: 'A' as const,
          confidence: 3 as Confidence,
        })),
      },
    };
    expect(() => encodePayload(badConfidence)).toThrow(RangeError);
    expect(() => encodePayload({ ...invite(), contentVersion: 3 })).toThrow(RangeError);
    expect(() => encodePayload({ ...invite(), deckIds: deckIds.slice(0, 11) })).toThrow(
      RangeError,
    );
  });
});

describe('codec v2 구링크 호환', () => {
  it('v2 초대 링크(cv=1)를 디코딩하고 contentVersion 1을 돌려준다', () => {
    const decoded = decodePayload(v2Code('i', 1), 'invite');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload.contentVersion).toBe(1);
      expect(decoded.payload.deckIds).toEqual(deckIds);
      expect(decoded.payload.host.name).toBe('은상');
      expect(decoded.payload.host.answers).toHaveLength(12);
      expect(decoded.payload.host.answers[0]).toEqual({
        questionId: deckIds[0],
        choice: 'A',
      });
      expect(decoded.payload.host.answers[9]?.prediction).toBe('A');
      expect(decoded.payload.host.answers[9]?.reason).toBeUndefined();
    }
  });

  it('v2 결과 링크와 cv=2인 v2 링크도 디코딩한다', () => {
    const result = decodePayload(v2Code('r', 1), 'result');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.guest.name).toBe('상대');
    const cv2 = decodePayload(v2Code('i', 2), 'invite');
    expect(cv2.ok).toBe(true);
    if (cv2.ok) expect(cv2.payload.contentVersion).toBe(2);
  });

  it('지원하지 않는 버전은 unsupported-version으로 거부한다', () => {
    expect(decodePayload(v2Code('i', 3), 'invite')).toEqual({
      ok: false,
      error: 'unsupported-version',
    });
    const v4 = craftCode({ v: 4, k: 'i', cv: 2, d: deckIds.join('.'), h: { a: 'AAAA' } });
    expect(decodePayload(v4, 'invite')).toEqual({
      ok: false,
      error: 'unsupported-version',
    });
  });
});

const customPayload: CustomPayload = {
  kind: 'custom',
  contentVersion: CONTENT_VERSION,
  custom: {
    prompt: '주말 아침, 눈 뜨자마자 먼저 하고 싶은 건?',
    optionA: '늦잠 더 자기',
    optionB: '브런치 먹기',
    authorName: '은상',
    authorChoice: 'B',
  },
};

const promisePayload: PromisePayload = {
  kind: 'promise',
  contentVersion: CONTENT_VERSION,
  promise: {
    candidate: '한강에서 붕어빵 먹기',
    times: ['토요일 오후 3시', '일요일 오전 11시'],
    role: 'host-plans',
    fromName: '은상',
    toName: '상대',
  },
};

const confirmPayload: PromiseConfirmPayload = {
  kind: 'promiseConfirm',
  contentVersion: CONTENT_VERSION,
  confirmation: {
    candidate: '한강에서 붕어빵 먹기',
    time: '토요일 오후 3시',
    role: 'guest-decides',
    fromName: '상대',
    toName: '은상',
  },
};

describe('codec v3: 손글씨/약속/확정', () => {
  it('손글씨 질문을 왕복한다 (덱/호스트 없이)', () => {
    const decoded = decodePayload(encodePayload(customPayload), 'custom');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload).toEqual(customPayload);
      expect(decoded.payload.deckIds).toBeUndefined();
      expect(isDeckPayload(decoded.payload)).toBe(false);
    }
    expect(isDeckPayload(invite())).toBe(true);
  });

  it('선택 필드 없는 손글씨 질문도 왕복한다', () => {
    const payload: CustomPayload = {
      kind: 'custom',
      contentVersion: CONTENT_VERSION,
      custom: { prompt: '둘 중 하나만?', optionA: '이것', optionB: '저것' },
    };
    const decoded = decodePayload(encodePayload(payload), 'custom');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(decoded.payload).toEqual(payload);
  });

  it('약속 제안과 확정을 왕복한다', () => {
    const promise = decodePayload(encodePayload(promisePayload), 'promise');
    expect(promise.ok).toBe(true);
    if (promise.ok) expect(promise.payload).toEqual(promisePayload);
    const confirm = decodePayload(encodePayload(confirmPayload), 'promiseConfirm');
    expect(confirm.ok).toBe(true);
    if (confirm.ok) expect(confirm.payload).toEqual(confirmPayload);
  });

  it('종류가 다른 링크는 거부한다', () => {
    expect(decodePayload(encodePayload(customPayload), 'promise').ok).toBe(false);
    expect(decodePayload(encodePayload(promisePayload), 'promiseConfirm').ok).toBe(false);
    expect(decodePayload(encodePayload(invite()), 'custom').ok).toBe(false);
  });

  it('잘리거나 변조된 손글씨/약속 링크를 거부한다', () => {
    for (const payload of [customPayload, promisePayload, confirmPayload]) {
      const code = encodePayload(payload);
      expect(decodePayload(code.slice(0, code.length - 8), payload.kind).ok).toBe(false);
      const tampered = code.slice(0, 16) + (code[16] === 'A' ? 'B' : 'A') + code.slice(17);
      expect(decodePayload(tampered, payload.kind).ok).toBe(false);
    }
  });
});

describe('엄격 스키마', () => {
  it('손글씨 길이 상한(질문 28자/선택지 10자)을 인코딩에서 강제한다', () => {
    const longPrompt: CustomPayload = {
      ...customPayload,
      custom: { ...customPayload.custom, prompt: '가'.repeat(29) },
    };
    expect(() => encodePayload(longPrompt)).toThrow(RangeError);
    const longOption: CustomPayload = {
      ...customPayload,
      custom: { ...customPayload.custom, optionA: '가'.repeat(11) },
    };
    expect(() => encodePayload(longOption)).toThrow(RangeError);
    const atLimit: CustomPayload = {
      ...customPayload,
      custom: {
        prompt: '가'.repeat(28),
        optionA: '나'.repeat(10),
        optionB: '다'.repeat(10),
      },
    };
    expect(decodePayload(encodePayload(atLimit), 'custom').ok).toBe(true);
  });

  it('체크섬이 맞아도 상한을 넘는 손글씨/약속은 디코딩에서 거부한다', () => {
    const longPrompt = craftCode({
      v: 3, k: 'c', cv: 2,
      q: { p: '가'.repeat(29), a: '이것', b: '저것' },
    });
    expect(decodePayload(longPrompt, 'custom').ok).toBe(false);
    const longCandidate = craftCode({
      v: 3, k: 'p', cv: 2,
      m: { c: '가'.repeat(21), t: ['토요일', '일요일'], r: 'h' },
    });
    expect(decodePayload(longCandidate, 'promise').ok).toBe(false);
    const longTime = craftCode({
      v: 3, k: 'a', cv: 2,
      m: { c: '붕어빵', t: '가'.repeat(17), r: 'g' },
    });
    expect(decodePayload(longTime, 'promiseConfirm').ok).toBe(false);
    const badRole = craftCode({
      v: 3, k: 'p', cv: 2,
      m: { c: '붕어빵', t: ['토요일', '일요일'], r: 'x' },
    });
    expect(decodePayload(badRole, 'promise').ok).toBe(false);
    const oneTime = craftCode({
      v: 3, k: 'p', cv: 2,
      m: { c: '붕어빵', t: ['토요일'], r: 'h' },
    });
    expect(decodePayload(oneTime, 'promise').ok).toBe(false);
  });

  it('허용되지 않은 키가 있으면 거부한다', () => {
    const extraBodyKey = craftCode({
      v: 3, k: 'c', cv: 2,
      q: { p: '질문?', a: '이것', b: '저것' },
      d: deckIds.join('.'),
    });
    expect(decodePayload(extraBodyKey, 'custom').ok).toBe(false);
    const extraCustomKey = craftCode({
      v: 3, k: 'c', cv: 2,
      q: { p: '질문?', a: '이것', b: '저것', x: 1 },
    });
    expect(decodePayload(extraCustomKey, 'custom').ok).toBe(false);
  });

  it('예측 코드 3(무효)과 패딩 비트가 0이 아닌 답 문자열을 거부한다', () => {
    // 첫 답 7비트 = 0(선택A) 11(예측 무효) 00 00, 나머지는 0으로 채운다.
    const bytes = new Uint8Array(11);
    bytes[0] = 0b01100000;
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const packed = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const badPrediction = craftCode({
      v: 3, k: 'i', cv: 2, d: deckIds.join('.'), h: { a: packed },
    });
    expect(decodePayload(badPrediction, 'invite').ok).toBe(false);

    const paddedBytes = new Uint8Array(11);
    paddedBytes[10] = 0b00000001; // 패딩 비트(하위 4비트)가 0이 아님
    let paddedBinary = '';
    for (const byte of paddedBytes) paddedBinary += String.fromCharCode(byte);
    const padded = btoa(paddedBinary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const badPadding = craftCode({
      v: 3, k: 'i', cv: 2, d: deckIds.join('.'), h: { a: padded },
    });
    expect(decodePayload(badPadding, 'invite').ok).toBe(false);
  });
});

describe('share link v3 접두사', () => {
  it('#c= #p= #a= 링크를 만들고 파싱한다', () => {
    const cases = [
      { payload: customPayload, prefix: '#c=', type: 'custom' },
      { payload: promisePayload, prefix: '#p=', type: 'promise' },
      { payload: confirmPayload, prefix: '#a=', type: 'promiseConfirm' },
    ] as const;
    for (const { payload, prefix, type } of cases) {
      const link = buildShareLink(payload);
      expect(link.startsWith(`${PUBLIC_BASE_URL}${prefix}`)).toBe(true);
      const entry = parseHash(link.slice(link.indexOf('#')));
      expect(entry.type).toBe(type);
      if (entry.type !== 'none') {
        expect(entry.result.ok).toBe(true);
        if (entry.result.ok) expect(entry.result.payload).toEqual(payload);
      }
    }
  });
});

describe('링크 길이', () => {
  it('v3 링크 길이가 상한 안에 있다 (이유/확신도 포함, 최대 길이 텍스트)', () => {
    const result: ResultPayload = {
      kind: 'result',
      contentVersion: CONTENT_VERSION,
      deckIds,
      host: richPlayer('은상'),
      guest: richPlayer('상대'),
    };
    const maxCustom: CustomPayload = {
      kind: 'custom',
      contentVersion: CONTENT_VERSION,
      custom: {
        prompt: '가'.repeat(28),
        optionA: '나'.repeat(10),
        optionB: '다'.repeat(10),
        authorName: '라'.repeat(20),
        authorChoice: 'A',
      },
    };
    const maxPromise: PromisePayload = {
      kind: 'promise',
      contentVersion: CONTENT_VERSION,
      promise: {
        candidate: '가'.repeat(20),
        times: ['나'.repeat(16), '다'.repeat(16)],
        role: 'guest-decides',
        fromName: '라'.repeat(20),
        toName: '마'.repeat(20),
      },
    };
    // 2026-12-14 측정값(전체 링크 길이): invite 326, result 382,
    // custom(최대) 419, promise(최대) 521, confirm(일반) 230.
    // v2는 코드만 invite 616, result 968이었다. 상한은 회귀 방지용 여유 포함.
    expect(buildShareLink(invite()).length).toBeLessThan(340);
    expect(buildShareLink(result).length).toBeLessThan(400);
    expect(buildShareLink(maxCustom).length).toBeLessThan(440);
    expect(buildShareLink(maxPromise).length).toBeLessThan(540);
    expect(encodePayload(invite()).length * 2).toBeLessThan(v2Code('i', 1).length);
    expect(encodePayload(result).length * 2).toBeLessThan(v2Code('r', 1).length);
  });
});
