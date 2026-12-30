/**
 * Tests for the game's one hover card. jsdom has no layout, so where the card lands is left to the
 * browser; these pin its contract: what it draws, when it opens and closes, and that only one shows.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NAME_DELAY_MS, Tip, type TipContent } from './Tip.js';

let container: HTMLDivElement;
let root: Root;

const SEALED: TipContent = { name: 'Repeat', lines: [{ text: 'Unlocks at Any Sin I' }] };
const NAME_ONLY: TipContent = { name: 'Clear history' };

function render(tips: readonly (TipContent | null)[], disabled = false): void {
  act(() =>
    root.render(
      tips.map((tip, i) =>
        createElement(Tip, {
          key: i,
          tip,
          children: createElement('button', { disabled }) as ReactElement,
        }),
      ),
    ),
  );
}

const button = (i = 0): HTMLButtonElement => container.querySelectorAll('button')[i]!;
const cards = (): Element[] => [...document.querySelectorAll('.tip-card')];

function pointer(type: 'pointerover' | 'pointerout' | 'pointerdown', el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget: document.body }));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe('Tip', () => {
  it('draws the name, the lines (cuts in red) and the foot, in the accent given', () => {
    render([
      {
        name: 'Social Platform',
        lines: [{ text: 'gains' }, { text: 'cuts', debuff: true }],
        foot: '18m 4s remaining',
        accent: '#de9493',
      },
    ]);
    expect(cards()).toHaveLength(0);
    pointer('pointerover', button());
    const card = cards()[0] as HTMLElement;
    expect([...card.children].map((c) => [c.className, c.textContent])).toEqual([
      ['tip-card-name', 'Social Platform'],
      ['tip-card-line', 'gains'],
      ['tip-card-line is-debuff', 'cuts'],
      ['tip-card-foot', '18m 4s remaining'],
    ]);
    expect(card.style.getPropertyValue('--tip-accent')).toBe('#de9493');
    pointer('pointerout', button());
    expect(cards()).toHaveLength(0);
  });

  it('opens on a disabled control, which is the one that must say why', () => {
    render([SEALED], true);
    pointer('pointerover', button());
    expect(cards()).toHaveLength(1);
  });

  it('holds a name-only card back a moment, and a press puts it away', () => {
    render([NAME_ONLY]);
    pointer('pointerover', button());
    expect(cards()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(NAME_DELAY_MS));
    expect(cards()).toHaveLength(1);
    pointer('pointerdown', button());
    expect(cards()).toHaveLength(0);
  });

  it('never opens for a pointer that has already gone', () => {
    render([NAME_ONLY]);
    pointer('pointerover', button());
    pointer('pointerout', button());
    act(() => vi.advanceTimersByTime(NAME_DELAY_MS));
    expect(cards()).toHaveLength(0);
  });

  it('shows one card at a time across targets', () => {
    render([SEALED, { name: 'Acolytes', lines: [{ text: '2 idle' }] }]);
    pointer('pointerover', button(0));
    pointer('pointerover', button(1));
    expect(cards().map((c) => c.firstElementChild?.textContent)).toEqual(['Acolytes']);
  });

  it('goes with its target, and a null tip leaves the target bare without remounting it', () => {
    render([SEALED]);
    const el = button();
    pointer('pointerover', el);
    render([null]);
    expect(cards()).toHaveLength(0);
    expect(button()).toBe(el);
    render([SEALED]);
    render([]);
    expect(cards()).toHaveLength(0);
  });
});
