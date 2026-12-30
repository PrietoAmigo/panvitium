import { describe, it, expect, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createInitialState, EMAIL_DEFS, type GameState, type ReceivedEmail } from '@panvitium/sim';
import { strings } from '@panvitium/shared';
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
    seed([{ id: 'gideon-1', receivedAt: 1, readAt: null }]);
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
    seed([{ id: 'gideon-1', receivedAt: 1, readAt: 0 }]);
    render();
    expect(replyBtn().disabled).toBe(false);
    expect(container!.textContent).toContain(hint);
    clickButtonWith(strings.emails.reply);
    expect(container!.textContent).toContain(strings.emails.chooseReply);

    // Gideon's second letter lands while the reply chooser is open on his first.
    act(() =>
      seed([
        { id: 'gideon-1', receivedAt: 1, readAt: 0 },
        { id: 'gideon-2', receivedAt: 2, readAt: 0 },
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
      { id: 'gideon-1', receivedAt: 1, readAt: 0 },
      { id: 'fr-stahl-1', receivedAt: 2, readAt: 0 },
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
});
