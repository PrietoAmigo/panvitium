/**
 * The mail sample for a human reader (ADR-045): two whole playthroughs, one slow and one fast, played
 * through the real tick, descent, scheduler and catalog and written out as `docs/review/mail-sample.md`.
 * What is scripted is only what a player and the economy would supply: when each descent is made,
 * what is offered at it, and when the world's reach passes each mark. Those hours are the ones measured
 * for a slow and a fast build (`docs/07-world-and-calendar.md`).
 *
 * The file is a snapshot: after an intended change to the mail or its timing, rewrite it with
 * `pnpm --filter @panvitium/shared test mail-sample -u` and read the difference.
 */
import { describe, expect, it } from 'vitest';
import {
  bn,
  commitKatabasis,
  createInitialState,
  devotionForLevel,
  enterKatabasis,
  offerDevotion,
  prominentSin,
  sinLevel,
  tick,
  WORLD_STAGE_NAMES,
  worldStage,
  type GameState,
  type Sin,
} from '@panvitium/sim';
import { civilDateTime } from './civil-date.js';
import { renderMail } from './mail.js';

interface Run {
  readonly title: string;
  readonly about: string;
  /** Hours of play at which each descent is made. */
  readonly descents: readonly number[];
  /** The Sins raised by one level each, in order, and how many at each descent. */
  readonly offerings: readonly Sin[];
  readonly perDescent: number;
  /** [hours of play, souls claimed in all] */
  readonly reach: readonly (readonly [number, number])[];
  /** Hours of play at which the sample ends. */
  readonly end: number;
}

const rest: readonly Sin[] = ['gula', 'luxuria', 'avaritia', 'superbia', 'vanagloria'];
const SLOW: Run = {
  title: 'Slow run: many short lifetimes, Tristitia and Acedia first',
  about:
    'One level bought at each descent, 32 descents in about nineteen hours of play. The world takes years to notice.',
  descents: [
    0.4, 0.7, 1.0, 1.2, 1.35, 1.55, 1.85, 2.0, 4.9, 6.9, 8.2, 9.5, 10.35, 11.2, 11.9, 12.5, 16.7,
    16.9, 17.2, 17.35, 17.5, 17.7, 17.85, 18.0, 18.2, 18.35, 18.5, 18.7, 18.85, 19.0, 19.2, 19.35,
  ],
  offerings: [
    'tristitia',
    'tristitia',
    'acedia',
    'acedia',
    ...rest,
    'ira',
    'tristitia',
    'acedia',
    ...rest,
    'ira',
    ...rest,
    'ira',
    'tristitia',
    'acedia',
    ...rest,
    'ira',
  ],
  perDescent: 1,
  reach: [
    [3.4, 1e4],
    [8.35, 1e5],
    [15.75, 1e6],
    [16.85, 1e7],
    [17.37, 1e8],
    [17.38, 1e9],
  ],
  end: 19.6,
};
const FAST: Run = {
  title: 'Fast run: few lifetimes, large culls, Ira first',
  about:
    'Three levels bought at each descent, 11 descents in about nine hours of play. The world breaks within three years.',
  descents: [0.5, 0.95, 2.95, 5.13, 6.6, 8.94, 9.03, 9.11, 9.2, 9.3, 9.4],
  offerings: [
    'ira',
    'ira',
    'vanagloria',
    'ira',
    'superbia',
    'gula',
    'luxuria',
    'avaritia',
    'tristitia',
    'acedia',
    'vanagloria',
    'superbia',
    'gula',
    'luxuria',
    'avaritia',
    'tristitia',
    'acedia',
    ...rest,
    'tristitia',
    'acedia',
    'ira',
    ...rest,
    'tristitia',
    'acedia',
  ],
  perDescent: 3,
  reach: [
    [2.2, 1e4],
    [5.1, 1e5],
    [8.4, 1e6],
    [8.93, 1e7],
    [9.06, 1e8],
    [9.1, 1e9],
  ],
  end: 9.7,
};

const STEP = 10; // seconds

interface Played {
  readonly state: GameState;
  readonly rows: readonly string[];
}

function play(run: Run, seed: string): Played {
  let s = createInitialState(seed, 0);
  const rows: string[] = [];
  let seen = 0;
  let descents = 0;
  let marks = 0;
  const report = (): void => {
    for (; seen < s.lifetime.inbox.length; seen += 1) {
      const e = s.lifetime.inbox[seen];
      if (e === undefined) break;
      const m = renderMail(e);
      const stage = WORLD_STAGE_NAMES[worldStage(s)];
      rows.push(
        `| ${civilDateTime(e.sentAt)} | ${stage} | ${m.from} | ${m.subject} | \`${e.id}\` | ${e.variant ?? ''} |`,
      );
    }
  };
  for (let t = 0; t < run.end * 3600; t += STEP) {
    for (let mark = run.reach[marks]; mark !== undefined && t >= mark[0] * 3600; ) {
      s = { ...s, totalSoulsObtained: bn(mark[1]) };
      marks += 1;
      mark = run.reach[marks];
    }
    s = tick(s, STEP).state;
    report();
    const due = run.descents[descents];
    if (due !== undefined && t >= due * 3600) {
      // Enough to pay for the offerings, and nothing left over.
      s = enterKatabasis({ ...s, souls: bn(1e18) });
      for (let i = 0; i < run.perDescent; i += 1) {
        const sin = run.offerings[descents * run.perDescent + i];
        if (sin === undefined) continue;
        const level = sinLevel(s.devotion[sin]);
        const price = Number(devotionForLevel(level + 1)) - Number(devotionForLevel(level));
        s = offerDevotion(s, sin, price);
      }
      s = commitKatabasis({ ...s, souls: bn(0) }, s.lastTickAt).state;
      descents += 1;
      rows.push(
        `| **${civilDateTime(s.calendar.at)}** | | | _Return ${descents}. Foremost Sin: ${prominentSin(s) ?? 'none'}_ | | |`,
      );
      // Letters of the absence were sent before the return and belong above its line.
      const line = rows.pop() as string;
      report();
      rows.push(line);
    }
  }
  return { state: s, rows };
}

/** One letter in full, as the reading pane shows it. */
function letter(s: GameState, id: string): string {
  const e = s.lifetime.inbox.find((x) => x.id === id);
  if (e === undefined) throw new Error(`the sample run never received ${id}`);
  const m = renderMail(e);
  const body = m.body
    .split('\n')
    .map((l) => (l === '' ? '>' : `> ${l}`))
    .join('\n');
  return [
    `### ${m.subject}`,
    '',
    `${m.from} <${m.addr}>, ${civilDateTime(e.sentAt)} (\`${id}\`${e.variant ? `, ${e.variant}` : ''})`,
    '',
    body,
  ].join('\n');
}

const table = (p: Played): string =>
  ['| Sent | World | Sender | Subject | Id | Copy |', '|---|---|---|---|---|---|', ...p.rows].join(
    '\n',
  );

describe('the mail sample', () => {
  const slow = play(SLOW, 'slow');
  const fast = play(FAST, 'fast');
  const sent = (p: Played, id: string) => p.state.lifetime.inbox.find((e) => e.id === id);

  it('dates every letter in the order it came, in both runs', () => {
    for (const { state } of [slow, fast]) {
      const dates = state.lifetime.inbox.map((e) => e.sentAt);
      expect([...dates].sort((a, b) => a - b)).toEqual(dates);
      expect(state.lifetime.inbox.every((e) => e.readAt === null)).toBe(true); // never opened one
    }
  });

  it('goes national, then abroad, then home to the county, in both', () => {
    const order = ['national-returns', 'intl-registry', 'world-settlement', 'almanac-last'];
    for (const p of [slow, fast]) {
      const at = order.map((id) => p.state.lifetime.inbox.findIndex((e) => e.id === id));
      expect(at).not.toContain(-1);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
  });

  it('tells two different crises', () => {
    for (const id of ['national-inquiry', 'national-intervention']) {
      expect(sent(slow, id)?.variant).toBeDefined();
      expect(sent(slow, id)?.variant).not.toBe(sent(fast, id)?.variant);
    }
  });

  it('is written out for a reader', async () => {
    const doc = [
      '# Mail sample: a slow run and a fast run',
      '',
      '_Generated by `packages/shared/src/mail-sample.test.ts` from the live catalog, scheduler and calendar. Do not edit: run `pnpm --filter @panvitium/shared test mail-sample -u`._',
      '',
      'The hours of the descents, the offerings and the growth of the reach are scripted from measured playthroughs; every date, choice of letter and choice of copy is the game’s own. Letters that need a trading network, a relic, an invocation or a telephone call do not appear, because the script supplies none, so a real inbox holds a few more. "World" is the stage at delivery.',
      '',
      `## ${SLOW.title}`,
      '',
      SLOW.about,
      '',
      table(slow),
      '',
      `## ${FAST.title}`,
      '',
      FAST.about,
      '',
      table(fast),
      '',
      '## Letters in full',
      '',
      'From the slow run: an ordinary county, the first national sign, the national account of the crisis, the same trouble seen from abroad, and what comes back to the county.',
      '',
      ...['newsletter-local', 'national-returns', 'national-inquiry', 'intl-registry']
        .concat(['almanac-bridge', 'world-settlement', 'almanac-last'])
        .flatMap((id) => [letter(slow.state, id), '']),
      'From the fast run: the same inquiry and order in a country where Ira leads, and years passing in one household.',
      '',
      ...['national-inquiry', 'national-intervention', 'gideon-office', 'gideon-renewal']
        .concat(['civil-registry'])
        .flatMap((id) => [letter(fast.state, id), '']),
    ].join('\n');
    await expect(doc).toMatchFileSnapshot('../../../docs/review/mail-sample.md');
  });
});
