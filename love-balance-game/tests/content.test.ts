import { describe, expect, it } from 'vitest';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { QUESTIONS_V2 } from '../src/content/questions.v2';
import type { Category } from '../src/domain/question';

const EXPECTED_COUNT: Record<Category, number> = {
  taste: 15,
  time: 18,
  expression: 15,
  imagination: 12,
};

// 싸움 유발 소재 금지 목록. 질문 문구에 등장하면 실패한다.
const FORBIDDEN = [
  '전 연인', '전애인', '질투', '연락 빈도', '휴대폰', '비밀번호',
  '결혼', '부모님', '시댁', '처가', '월급', '연봉', '외모 평가',
  '사랑해?', '얼마나 사랑',
];

describe('content', () => {
  it('질문 풀은 60개이고 카테고리 비율이 맞다', () => {
    expect(QUESTIONS_V2).toHaveLength(60);
    for (const category of Object.keys(EXPECTED_COUNT) as Category[]) {
      expect(QUESTIONS_V2.filter((q) => q.category === category)).toHaveLength(
        EXPECTED_COUNT[category],
      );
    }
  });

  it('질문 ID가 중복되지 않고 카테고리 접두사를 따른다', () => {
    const ids = QUESTIONS_V2.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of QUESTIONS_V2) {
      expect(q.id).toMatch(/^q2\d\d$/);
    }
  });

  it('빈 문구가 없고 양쪽 설명 길이가 크게 차이 나지 않는다', () => {
    for (const q of QUESTIONS_V2) {
      expect(q.prompt.length).toBeGreaterThan(5);
      expect(q.optionA.length).toBeGreaterThan(1);
      expect(q.optionB.length).toBeGreaterThan(1);
      expect(Math.abs(q.descA.length - q.descB.length)).toBeLessThanOrEqual(14);
      expect(q.reasons).toHaveLength(3);
      expect(q.reasons.every((r) => r.length > 1 && r.length <= 20)).toBe(true);
    }
  });

  it('싸움 유발 소재가 없다', () => {
    for (const q of QUESTIONS_V2) {
      const text = `${q.prompt} ${q.optionA} ${q.optionB} ${q.descA} ${q.descB}`;
      for (const word of FORBIDDEN) {
        expect(text, `${q.id}에 금지 소재 ${word}`).not.toContain(word);
      }
    }
  });
});

describe('legacy content pool', () => {
  it('구버전 링크용 v1 질문 풀을 보관한다', () => {
    expect(QUESTIONS_V1).toHaveLength(60);
  });
});
