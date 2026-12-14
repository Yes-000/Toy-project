import { describe, expect, it } from 'vitest';
import { CONTENT_VERSION, PUBLIC_BASE_URL, isPublicBaseUrl } from '../src/config/app-config';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { buildDeck } from '../src/domain/deck';
import type { PlayerAnswers } from '../src/domain/question';
import { decodePayload, encodePayload } from '../src/infrastructure/link-codec';
import type { InvitePayload, LinkPayload } from '../src/infrastructure/link-codec';
import { buildShareLink, parseHash } from '../src/infrastructure/share-link';

function player(name: string, flip = false): PlayerAnswers {
  const deck = buildDeck(QUESTIONS_V1, 42);
  return {
    name,
    answers: deck.map((q, i) => ({
      questionId: q.id,
      choice: (i % 2 === 0) !== flip ? 'A' : 'B',
      ...(i >= 9 ? { prediction: 'A' as const } : {}),
    })),
  };
}

function invitePayload(): InvitePayload {
  const deck = buildDeck(QUESTIONS_V1, 42);
  return {
    kind: 'invite',
    contentVersion: CONTENT_VERSION,
    deckIds: deck.map((q) => q.id),
    host: player('은상'),
  };
}

describe('link codec', () => {
  it('초대 페이로드를 왕복한다 (한글 이름 포함)', () => {
    const payload = invitePayload();
    const decoded = decodePayload(encodePayload(payload), 'invite');
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload.deckIds).toEqual(payload.deckIds);
      expect(decoded.payload.host.name).toBe('은상');
      expect(decoded.payload.host.answers).toEqual(payload.host.answers);
    }
  });

  it('결과 페이로드를 왕복한다', () => {
    const payload: LinkPayload = { ...invitePayload(), kind: 'result', guest: player('상대', true) };
    const decoded = decodePayload(encodePayload(payload), 'result');
    expect(decoded.ok).toBe(true);
    if (decoded.ok && payload.kind === 'result') {
      expect(decoded.payload.guest.answers).toEqual(payload.guest.answers);
    }
  });

  it('잘린 링크는 오류로 처리한다', () => {
    const code = encodePayload(invitePayload());
    const decoded = decodePayload(code.slice(0, code.length - 12), 'invite');
    expect(decoded.ok).toBe(false);
  });

  it('변조된 링크는 체크섬 오류로 처리한다', () => {
    const code = encodePayload(invitePayload());
    const tampered = code.slice(0, 20) + (code[20] === 'A' ? 'B' : 'A') + code.slice(21);
    const decoded = decodePayload(tampered, 'invite');
    expect(decoded.ok).toBe(false);
  });

  it('종류가 다른 링크는 거부한다', () => {
    const code = encodePayload(invitePayload());
    expect(decodePayload(code, 'result').ok).toBe(false);
  });

  it('빈 값과 쓰레기 입력에서 크래시하지 않는다', () => {
    expect(decodePayload('', 'invite').ok).toBe(false);
    expect(decodePayload('!!!<script>', 'invite').ok).toBe(false);
    expect(decodePayload('a'.repeat(5000), 'invite').ok).toBe(false);
  });
});

describe('share link', () => {
  it('설정된 공개 기준 주소로 초대/결과 링크를 만든다', () => {
    const invite = buildShareLink(invitePayload());
    expect(invite.startsWith(`${PUBLIC_BASE_URL}#i=`)).toBe(true);
    const result = buildShareLink({ ...invitePayload(), kind: 'result', guest: player('상대') });
    expect(result.startsWith(`${PUBLIC_BASE_URL}#r=`)).toBe(true);
  });

  it('공유 링크에 내부 주소가 섞이지 않는다', () => {
    const link = buildShareLink(invitePayload());
    expect(link).not.toContain('metaaivm');
    expect(link).not.toContain('localhost');
    expect(isPublicBaseUrl(PUBLIC_BASE_URL)).toBe(true);
    expect(PUBLIC_BASE_URL).toContain('love-balance-game');
  });

  it('해시를 파싱해 진입 종류를 구분한다', () => {
    const link = buildShareLink(invitePayload());
    const entry = parseHash(link.slice(link.indexOf('#')));
    expect(entry.type).toBe('invite');
    expect(parseHash('').type).toBe('none');
    expect(parseHash('#x=abc').type).toBe('none');
  });
});
