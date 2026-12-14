import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QUESTIONS_V1 } from '../src/content/questions.v1';
import { choiceForKey } from '../src/ui/lib/keyboard';
import { HomeScreen } from '../src/ui/screens/HomeScreen';
import componentsCss from '../src/ui/styles/components.css?raw';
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
    expect(html.indexOf('둘이 따로 답하기')).toBeLessThan(html.indexOf('혼자 가볍게'));
    expect(html).toContain('결과에 이름 표시하기');
  });

  it('renders a prediction question with my-choice chip and segments', () => {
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
    expect(html).toContain('progress-segments');
    expect(html).toContain('aria-valuetext="12개 중 10번째 질문"');
  });
});

describe('result responsive CSS contract', () => {
  it('keeps pair result one column until desktop width', () => {
    const screens = screensCss;
    const components = componentsCss;
    expect(screens).toContain('@media (min-width: 1024px)');
    expect(screens).toContain('grid-template-columns: 340px minmax(0, 1fr)');
    expect(screens).not.toContain('.result-summary { position: sticky');
    expect(screens).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(components).toContain('.action-bar.share-actions');
    expect(components).toContain('padding-bottom: calc(176px + env(safe-area-inset-bottom))');
  });
});
