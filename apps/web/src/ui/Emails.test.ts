import { describe, it, expect, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  CALENDAR_EPOCH,
  createInitialState,
  EMAIL_DEFS,
  type GameState,
  type ReceivedEmail,
} from '@panvitium/sim';
import { civilDateTime, strings } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';
import { EmailsGroup } from './Emails.js';

/** Mirrors the Analytics render guard: rendering exercises the selectors + the read-on-display effect,
 *  so a fresh-array-in-selector loop or a setState-in-render would throw during `act`. */
function seed(inbox: ReceivedEmail[]): void {
  const base = createInitialState('seed', 0);
  const state: GameState = { ...base, lifetime: { ...base.lifetime, inbox } };
  useGameStore.setState({ state });
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = null;
  root = null;
});

function render(): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(EmailsGroup)));
}

function clickButtonWith(text: string): void {
  const btn = Array.from(container!.querySelectorAll('button')).find((b) =>
    (b.textContent ?? '').includes(text),
  ) as HTMLButtonElement | undefined;
  if (!btn) throw new Error(`no button containing "${text}"`);
  act(() => btn.dispatchEvent(new MouseEvent('click', { bubbles: true })));
}

describe('EmailsGroup (two-pane client)', () => {
  it('shows the empty state with no mail', () => {
    seed([]);
    render();
    expect(container!.textContent).toContain('No correspondence');
    expect(container!.textContent).toContain('No message selected');
  });

  it('auto-opens the newest message and reads its body', () => {
    seed([{ id: 'gideon-1', receivedAt: 1, readAt: null, sentAt: CALENDAR_EPOCH }]);
    render();
    // Listed (sender + subject) and the reading pane shows the body without a click.
    expect(container!.textContent).toContain('Welcome home, and a frank word about the float');
    expect(container!.textContent).toContain('I will be blunt, because you pay me to be');
    // Displaying it marked it read in the live state.
    expect(useGameStore.getState().state!.lifetime.inbox[0]!.readAt).not.toBeNull();
  });

  it('closes the reply on a letter once the same person writes again', () => {
    const hint = strings.emails.replyHint;
    const replyBtn = (): HTMLButtonElement =>
      Array.from(container!.querySelectorAll('button')).find((b) =>
        (b.textContent ?? '').endsWith(strings.emails.reply),
      )!;
    seed([{ id: 'gideon-1', receivedAt: 1, readAt: 0, sentAt: CALENDAR_EPOCH }]);
    render();
    expect(replyBtn().disabled).toBe(false);
    expect(container!.textContent).toContain(hint);
    clickButtonWith(strings.emails.reply);
    expect(container!.textContent).toContain(strings.emails.chooseReply);

    // Gideon's second letter lands while the reply chooser is open on his first.
    act(() =>
      seed([
        { id: 'gideon-1', receivedAt: 1, readAt: 0, sentAt: CALENDAR_EPOCH },
        { id: 'gideon-2', receivedAt: 2, readAt: 0, sentAt: CALENDAR_EPOCH },
      ]),
    );
    clickButtonWith(strings.emails.catalog['gideon-1'].subject);
    expect(replyBtn().disabled).toBe(true);
    expect(container!.textContent).not.toContain(hint);
    expect(container!.textContent).not.toContain(strings.emails.chooseReply);
    clickButtonWith(strings.emails.catalog['gideon-2'].subject);
    expect(replyBtn().disabled).toBe(false);
  });

  it("agrees with the sim on who wrote each letter (one address per person, and every reply's)", () => {
    const catalog = strings.emails.catalog as Record<string, { addr: string; replies?: unknown }>;
    const addrOf = new Map<string, string>();
    for (const { id, person } of EMAIL_DEFS) {
      const { addr, replies } = catalog[id]!;
      if (replies !== undefined) expect(person, id).toBeDefined();
      if (person === undefined) continue;
      expect(addrOf.get(person) ?? addr, id).toBe(addr);
      addrOf.set(person, addr);
    }
    expect(new Set(addrOf.values()).size).toBe(addrOf.size);
  });

  it('deletes the open message and falls back to the next', () => {
    seed([
      { id: 'gideon-1', receivedAt: 1, readAt: 0, sentAt: CALENDAR_EPOCH },
      { id: 'fr-stahl-1', receivedAt: 2, readAt: 0, sentAt: CALENDAR_EPOCH },
    ]);
    render();
    // Newest (fr-stahl-1) is selected and open.
    expect(container!.textContent).toContain('This is not an inquiry');
    clickButtonWith('Delete');
    // It is flagged deleted (kept in state so it can't re-trigger) and hidden; gideon-1 takes over.
    const entry = useGameStore.getState().state!.lifetime.inbox.find((e) => e.id === 'fr-stahl-1')!;
    expect(entry.deleted).toBe(true);
    expect(container!.textContent).not.toContain('This is not an inquiry');
    expect(container!.textContent).toContain('Welcome home, and a frank word about the float');
  });

  describe("the game's own dates (ADR-044)", () => {
    const at = (y: number, m: number, d: number, h: number): number => Date.UTC(y, m - 1, d, h, 5);
    const mail = (id: string, sentAt: number, over: Partial<ReceivedEmail> = {}) => ({
      id,
      receivedAt: Date.now(),
      readAt: 1,
      sentAt,
      ...over,
    });
    const today = (state: number): void => {
      const s = useGameStore.getState().state as GameState;
      act(() => useGameStore.setState({ state: { ...s, calendar: { at: state, carry: 0 } } }));
    };

    it('dates rows against its own today, and the open letter in full, the same date', () => {
      seed([
        mail('newsletter-local', at(2017, 12, 30, 9), { variant: 'ordinary' }),
        mail('gideon-1', at(2017, 12, 31, 23)),
        mail('gideon-2', at(2018, 1, 1, 8)),
      ]);
      today(at(2018, 1, 1, 10));
      render();
      const text = container!.textContent ?? '';
      expect(text).toContain('Today 08:05');
      expect(text).toContain('Yesterday');
      expect(text).toContain('30 Dec 2017');
      expect(text).toContain('Mon 1 Jan 2018, 08:05'); // the pane: the newest is open
      clickButtonWith('The footbridge, a squash, and a missing dog');
      expect(container!.textContent).toContain('Sat 30 Dec 2017, 09:05');
      // Never the host's year.
      expect(container!.textContent).not.toContain(String(new Date().getFullYear()));
    });

    it('sorts by the date sent, and keeps the order of delivery within one', () => {
      seed([
        mail('gideon-1', at(2016, 1, 1, 9)),
        mail('gideon-2', at(2016, 1, 1, 9)),
        mail('newsletter-local', at(2015, 1, 1, 9), { variant: 'ordinary' }),
      ]);
      render();
      const text = container!.textContent ?? '';
      const order = ['gideon-2', 'gideon-1'].map((id) =>
        text.indexOf(strings.emails.catalog[id as 'gideon-1'].subject),
      );
      expect(order[0]).toBeLessThan(order[1] as number);
      expect(text.indexOf('A squash'.slice(2))).toBeGreaterThan(order[1] as number);
    });

    it('shows mail from before the calendar to the month only, in the words it came with', () => {
      seed([mail('newsletter-local', at(2015, 3, 9, 4), { sentApprox: true, variant: 'v15' })]);
      render();
      expect(container!.textContent).toContain('March 2015');
      expect(container!.textContent).not.toContain('9 Mar');
      expect(container!.textContent).toContain('Fair results, a record squash');
    });

    it('dates the reply by the day it was sent', () => {
      const on = at(2016, 5, 4, 7);
      seed([mail('gideon-1', at(2016, 5, 1, 9), { answeredReply: 0, answeredOn: on })]);
      render();
      expect(container!.textContent).toContain(civilDateTime(on));
    });
  });
});
