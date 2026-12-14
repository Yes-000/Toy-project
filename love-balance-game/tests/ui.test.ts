import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { choiceForKey } from '../src/ui/lib/keyboard';
import { HomeScreen } from '../src/ui/screens/HomeScreen';
import baseCss from '../src/ui/styles/base.css?raw';
import componentsCss from '../src/ui/styles/components.css?raw';
import tokensCss from '../src/ui/styles/tokens.css?raw';
import screensCss from '../src/ui/styles/screens.css?raw';
import { PlayingScreen } from '../src/ui/screens/PlayingScreen';

describe('keyboard pick', () => {
  it('maps A/B and 1/2 only', () => {
    expect(choiceForKey({ key: 'a' })).toBe('A');
    expect(choiceForKey({ key: 'B' })).toBe('B');
    expect(choiceForKey({ key: '1' })).toBe('A');
    expect(choiceForKey({ key: '2' })).toBe('B');
    expect(choiceForKey({ key: 'ArrowLeft' })).toBeNull();
    expect(choiceForKey({ key: 'ArrowRight' })).toBeNull();
  });

  it('ignores shortcuts, repeats, IME composition, and editable targets', () => {
    expect(choiceForKey({ key: 'a', ctrlKey: true })).toBeNull();
    expect(choiceForKey({ key: 'a', metaKey: true })).toBeNull();
    expect(choiceForKey({ key: 'b', altKey: true })).toBeNull();
    expect(choiceForKey({ key: 'a', repeat: true })).toBeNull();
    expect(choiceForKey({ key: 'a', isComposing: true })).toBeNull();
    expect(choiceForKey({ key: 'a', target: { tagName: 'INPUT' } as unknown as EventTarget })).toBeNull();
    expect(
      choiceForKey({ key: 'b', target: { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget }),
    ).toBeNull();
  });
});

describe('UI smoke render', () => {
  it('renders the home hierarchy with pair mode first', () => {
    const html = renderToStaticMarkup(
      createElement(HomeScreen, {
        name: '',
        onName: () => undefined,
        draft: null,
        onStart: () => undefined,
        onResume: () => undefined,
      }),
    );
    expect(html).toContain('둘이 따로 답하기');
    expect(html.indexOf('둘이 따로 답하기')).toBeLessThan(html.indexOf('혼자 먼저 해보기'));
    expect(html).toContain('결과에 이름 표시하기');
  });

  it('renders a prediction question with my-choice chip and progress bar', () => {
    const deck = QUESTIONS_V1.slice(0, 12);
    const answers = deck.map((_, i) => (i === 9 ? { choice: 'A' as const } : null));
    const html = renderToStaticMarkup(
      createElement(PlayingScreen, {
        state: {
          screen: 'playing',
          role: 'host',
          name: '',
          deck,
          index: 9,
          phase: 'predict',
          answers,
        },
        pendingChoice: null,
        locked: false,
        onPick: () => undefined,
        onReason: () => undefined,
        onConfidence: () => undefined,
        onBack: () => undefined,
      }),
    );
    expect(html).toContain('예측 1/3');
    expect(html).toContain('내 선택');
    expect(html).toContain('progress-track');
    expect(html).not.toContain('or-badge');
    expect(html).toContain('aria-valuetext="12개 중 10번째 질문"');
  });
});

describe('quiet messenger CSS contract', () => {
  it('keeps pair result one column until desktop width', () => {
    expect(screensCss).toContain('@media (min-width: 1024px)');
    expect(screensCss).toContain('grid-template-columns: 360px minmax(0, 1fr)');
    expect(screensCss).not.toContain('position: sticky');
    expect(screensCss).toContain('grid-template-columns: minmax(0, 1fr)');
  });

  it('has no print-record devices left', () => {
    const all = tokensCss + baseCss + componentsCss + screensCss;
    expect(all).not.toContain('#cfdd3f');
    expect(all).not.toContain('repeating-linear-gradient');
    expect(all).not.toContain('Serif');
    expect(all).not.toContain('monospace');
    expect(all).not.toContain('box-shadow: 4px 4px 0');
    expect(all).not.toContain('rotate(-');
  });

  it('uses the quiet messenger tokens and shapes', () => {
    expect(tokensCss).toContain('--bg: #fafaf9');
    expect(tokensCss).toContain('--accent: #0f766e');
    expect(tokensCss).toContain('--radius-card: 16px');
    expect(tokensCss).toContain('--radius-button: 14px');
    expect(tokensCss).toContain('--bg: #141716');
    expect(componentsCss).toContain('.action-bar.result-share-bar');
    expect(screensCss).toContain('.options.is-collapsed');
  });
});
