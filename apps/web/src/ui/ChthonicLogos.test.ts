/**
 * Render smoke tests for the Chthonic Logos's outcome ledger (the Index Suasionum). The scroll's
 * rites / echoes / dismissal are covered by LogosPanel.test.ts; this pins the ledger wiring the
 * wrapper introduces: the heading + empty state before anything resolves, a real Logos outcome
 * surfacing as a tier chip beside its soul yield, and a reprobate loss naming its fate. Which
 * outcomes reach the ledger (Logos only, the last five) is the store's: see gameStore.test.ts.
 * Also pins the acolyte controls across rites: acolytes on one rite are not idle for another.
 */
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { strings } from '@panvitium/shared';
import { autoRecruitAcolytes, bn } from '@panvitium/sim';
import { useGameStore } from '../store/gameStore.js';
import { ChthonicLogos } from './panels.js';

let container: HTMLDivElement | null = null;
let root: Root | null = null;

const store = (): ReturnType<typeof useGameStore.getState> => useGameStore.getState();

function render(): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(ChthonicLogos, { onClose: () => {} })));
}

beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({ state: null, ready: false, logosLog: [] });
  store().init();
});

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = null;
  root = null;
});

describe('ChthonicLogos — outcome ledger', () => {
  it('shows the ledger heading and the empty-state line before any temptation resolves', () => {
    render();
    expect(container!.querySelector('.logos-ledger-head')?.textContent).toBe(
      strings.opera.logosLedgerHeading,
    );
    expect(container!.querySelector('.logos-ledger-empty')?.textContent).toBe(
      strings.opera.logosEmptyLedger,
    );
  });

  it('sits apart from the rites, outside the drifting thoughts', () => {
    render();
    const ledger = container!.querySelector('.logos-ledger');
    expect(ledger?.closest('.logos-index')).not.toBeNull();
    expect(ledger?.closest('.logos-row')).toBeNull();
    expect(ledger?.closest('.logos-drift')).toBeNull();
    expect(container!.querySelector('.logos-index .logos-drift')).toBeNull();
  });

  it('replays the logged temptations in order, newest first', () => {
    useGameStore.setState({
      logosLog: Array.from({ length: 5 }, (_, i) => ({
        actionId: 'suggestion',
        tier: 'good' as const,
        soulsDelta: i + 1,
        reprobateDelta: 0,
        goldDelta: 0,
      })),
    });
    render();
    const texts = Array.from(container!.querySelectorAll('.logos-ledger-text')).map(
      (el) => el.textContent ?? '',
    );
    expect(texts.length).toBe(5);
    expect(texts[0]).toContain('+1');
    expect(texts[4]).toContain('+5');
  });

  it('surfaces a resolved Logos outcome as a tier chip beside its soul yield', () => {
    useGameStore.setState({
      logosLog: [
        { actionId: 'suggestion', tier: 'good', soulsDelta: 5, reprobateDelta: 0, goldDelta: 0 },
      ],
    });
    render();
    const rows = Array.from(container!.querySelectorAll('.logos-ledger-row'));
    expect(rows.length).toBe(1);
    expect(rows[0]!.querySelector('.logos-ledger-tier')?.textContent).toBe(strings.tiers.good);
    const text = rows[0]!.querySelector('.logos-ledger-text')?.textContent ?? '';
    expect(text).toContain(strings.opera.suggestion); // the rite name
    expect(text).toContain('+5'); // the soul yield
    expect(text).toContain(strings.resources.souls);
  });

  it('names a reprobate loss as a suicide (with its souls) or a plain loss', () => {
    useGameStore.setState({
      logosLog: [
        { actionId: 'suggestion', tier: 'good', soulsDelta: 3, reprobateDelta: -3, goldDelta: 0 },
        // A vast soul hoard rounds the suicides' yield out of the event delta: still a suicide.
        { actionId: 'suggestion', tier: 'good', soulsDelta: 0, reprobateDelta: -2, goldDelta: 0 },
        { actionId: 'suggestion', tier: 'bad', soulsDelta: 0, reprobateDelta: -1, goldDelta: 0 },
        {
          actionId: 'imperium',
          tier: 'terrible',
          soulsDelta: 0,
          reprobateDelta: -40,
          goldDelta: 0,
        },
      ],
    });
    render();
    const texts = Array.from(container!.querySelectorAll('.logos-ledger-text')).map(
      (el) => el.textContent,
    );
    const { suggestion, imperium, logosSuicide, logosLost } = strings.opera;
    const R = strings.reprobates;
    const S = strings.resources.souls;
    expect(texts).toEqual([
      `${suggestion} · −3 ${R}, +3 ${S} (${logosSuicide})`,
      `${suggestion} · −2 ${R}, +2 ${S} (${logosSuicide})`,
      `${suggestion} · −1 ${R} (${logosLost})`,
      `${imperium} · −40 ${R} (${logosLost})`,
    ]);
  });
});

describe('ChthonicLogos — rite controls', () => {
  it('labels a locked Auto toggle in words, with its gate as the hint', () => {
    render();
    const auto = container!.querySelector<HTMLButtonElement>('.logos-row .auto-repeat-btn--locked');
    expect(auto).not.toBeNull();
    expect(auto!.disabled).toBe(true);
    expect(auto!.textContent).toBe(strings.autoRepeat.lockedShort);
    expect(auto!.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(auto!.getAttribute('aria-label')).toBe('Repeat: Unlocks at Any Sin I');
  });

  it('calls the unlocked toggle repeat, and repeating once it loops', () => {
    const initial = store().state!;
    useGameStore.setState({
      state: { ...initial, devotion: { ...initial.devotion, luxuria: bn(180) } },
    });
    render();
    const toggle = (): HTMLButtonElement =>
      container!.querySelector<HTMLButtonElement>('.logos-row .auto-repeat-btn')!;
    expect(toggle().disabled).toBe(false);
    expect(toggle().textContent).toBe(`\u21bb ${strings.autoRepeat.start}`);
    act(() => toggle().click());
    expect(toggle().getAttribute('aria-pressed')).toBe('true');
    expect(toggle().textContent).toBe(`\u21bb ${strings.autoRepeat.stop}`);
  });
});

describe('ChthonicLogos — sealed action names', () => {
  it('keeps each seal on its action as other rites unlock, including after relocking', () => {
    const initial = store().state!;
    render();

    function expectRites(names: string[], locked: boolean[]): void {
      const rows = Array.from(container!.querySelectorAll('.logos-row'));
      expect(rows.map((row) => row.querySelector('.logos-name')?.textContent)).toEqual(names);
      expect(rows.map((row) => row.classList.contains('logos-row--locked'))).toEqual(locked);
    }

    const sealedNames = [strings.opera.suggestion, 'Vhorrus Exneth', 'Xherum Oneytan'];
    expectRites(sealedNames, [false, true, true]);

    act(() => {
      useGameStore.setState({
        state: { ...initial, devotion: { ...initial.devotion, luxuria: bn(180) } },
      });
    });
    expectRites(
      [strings.opera.suggestion, strings.opera.logismoi, 'Xherum Oneytan'],
      [false, false, true],
    );

    act(() => {
      useGameStore.setState({
        state: { ...initial, devotion: { ...initial.devotion, luxuria: bn(180 ** 3) } },
      });
    });
    expectRites(
      [strings.opera.suggestion, strings.opera.logismoi, strings.opera.imperium],
      [false, false, false],
    );

    act(() => {
      const devotion = { ...initial.devotion };
      for (const sin of Object.keys(devotion) as (keyof typeof devotion)[]) {
        devotion[sin] = bn(180 ** 3);
      }
      useGameStore.setState({ state: { ...initial, devotion } });
    });
    // Every Sin at III no longer adds a fourth rite: Panvitium is gone from the scroll.
    expectRites(
      [strings.opera.suggestion, strings.opera.logismoi, strings.opera.imperium],
      [false, false, false],
    );

    act(() => useGameStore.setState({ state: initial }));
    expectRites(sealedNames, [false, true, true]);
  });
});

describe('ChthonicLogos: acolyte controls', () => {
  /** Ira II: two acolytes, with Suggestion and Logismoi both open to delegation. */
  function withTwoAcolytes(): void {
    const s = store().state!;
    useGameStore.setState({
      state: autoRecruitAcolytes({ ...s, devotion: { ...s.devotion, ira: bn(180 ** 2) } }),
    });
  }

  const controls = (): HTMLElement[] =>
    Array.from(container!.querySelectorAll<HTMLElement>('.acolyte-controls'));
  const addButton = (group: HTMLElement): HTMLButtonElement =>
    group.querySelector<HTMLButtonElement>(`[aria-label="${strings.acolytes.assign}"]`)!;
  const idleLabel = (n: number): string =>
    `${strings.acolytes.label}: ${strings.acolytes.idle.replace('{n}', String(n))}`;

  it('counts acolytes on another rite as busy, and bars adding once none are idle', () => {
    withTwoAcolytes();
    render();
    const [suggestion, logismoi] = controls() as [HTMLElement, HTMLElement];
    expect(logismoi.getAttribute('aria-label')).toBe(idleLabel(2));

    act(() => addButton(suggestion).click());
    expect(logismoi.getAttribute('aria-label')).toBe(idleLabel(1));
    expect(addButton(logismoi).disabled).toBe(false);

    act(() => addButton(suggestion).click());
    expect(logismoi.getAttribute('aria-label')).toBe(idleLabel(0));
    expect(addButton(logismoi).disabled).toBe(true);

    // Recalling one from the first rite frees it for the other.
    act(() =>
      suggestion
        .querySelector<HTMLButtonElement>(`[aria-label="${strings.acolytes.unassign}"]`)!
        .click(),
    );
    expect(logismoi.getAttribute('aria-label')).toBe(idleLabel(1));
    expect(addButton(logismoi).disabled).toBe(false);
  });

  it('shows none on Imperium, which keeps only its repeat toggle', () => {
    const s = store().state!;
    useGameStore.setState({
      state: autoRecruitAcolytes({ ...s, devotion: { ...s.devotion, ira: bn(180 ** 4) } }),
    });
    render();
    const rows = Array.from(container!.querySelectorAll<HTMLElement>('.logos-row'));
    expect(rows.map((r) => r.querySelectorAll('.acolyte-controls').length)).toEqual([1, 1, 0]);
    expect(rows[2]!.querySelector<HTMLButtonElement>('.auto-repeat-btn')!.disabled).toBe(false);
  });
});
