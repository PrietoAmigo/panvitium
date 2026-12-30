import { describe, it, expect } from 'vitest';
import {
  createInitialState,
  currentInvokingPower,
  INVOCATION_IDS,
  MALEFICIA,
} from '@panvitium/sim';
import { strings } from '@panvitium/shared';
import { INVOCATION_LORE } from '../menus/menus.data.js';
import { buildGoetia } from './invocations.js';
import { invocationEffectText } from './invocationEffect.js';

// Equip the full maleficia catalog so every invocation clears its visibility threshold, letting the
// adapter's mapping be exercised across the whole roster (locked + unlocked, illustrated + not).
function richState() {
  const s = createInitialState('goetia-test', 0);
  return { ...s, lifetime: { ...s.lifetime, maleficia: Object.keys(MALEFICIA) } };
}

describe('buildGoetia view-model adapter', () => {
  it('reports the real invoking power, pre-formatted as a string', () => {
    const state = richState();
    const view = buildGoetia(state);
    expect(view.invokingPower).toBe(String(currentInvokingPower(state)));
  });

  it('surfaces visible invocations as grimoire entries', () => {
    const view = buildGoetia(richState());
    expect(view.entries.length).toBeGreaterThanOrEqual(6);
  });

  it('maps every row from real data with the gate/unlocked invariant', () => {
    const view = buildGoetia(richState());
    for (const e of view.entries) {
      // Name always comes from the canonical strings table, never fabricated.
      expect(e.name).toBe(strings.invocations.names[e.id]);
      // Unlocked → no gate shown (omitted); locked → the gate carries the real requirement.
      if (e.unlocked) expect(e.gate).toBeUndefined();
      else expect(typeof e.gate).toBe('string');
      // Every seal points its painted plate at the dedicated folder, keyed by id (every catalog id
      // has a baked plate there: pinned in art/invocationPlates.test.ts).
      expect(e.illus).toBe(`/assets/panvitium/invocations-magna-goetia/${e.id}.png`);
    }
  });

  it('a fresh roster shows nothing bound', () => {
    for (const e of buildGoetia(richState()).entries) {
      expect(e.active).toBe(0);
      expect(e.bound).toBeUndefined();
      expect(e.atCap).toBe(false);
    }
  });

  it('reports the cap, affordability, and the live bound count', () => {
    const base = richState();
    // Stack a stackable invocation and bind a singleton apex (set directly on state).
    const s = {
      ...base,
      lifetime: { ...base.lifetime, invocations: { fama: 2, midas: 1 } },
    };
    const view = buildGoetia(s);

    const fama = view.entries.find((e) => e.id === 'fama')!;
    expect(fama.active).toBe(2);
    expect(fama.atCap).toBe(false); // 2 of 4 active — below Fama's cap
    // The bound field is the live count of summoned entities (player request), e.g. '2'.
    expect(fama.bound).toBe('2');

    const midas = view.entries.find((e) => e.id === 'midas')!;
    expect(midas.active).toBe(1);
    expect(midas.atCap).toBe(true); // apex, maxActive 1
    expect(midas.bound).toBe('1'); // one summoned → '1'
  });
});

describe('buildGoetia blocks the other apexes once one is summoned this lifetime', () => {
  const blockedIds = (lifetime: object): string[] => {
    const base = richState();
    return buildGoetia({ ...base, lifetime: { ...base.lifetime, ...lifetime } })
      .entries.filter((e) => e.blocked !== undefined)
      .map((e) => e.id);
  };
  const otherApexes = buildGoetia(richState())
    .entries.filter((e) => e.isApex && e.id !== 'midas')
    .map((e) => e.id);

  it('blocks nothing before any apex is summoned', () => {
    expect(blockedIds({})).toEqual([]);
  });

  it('blocks every other apex, and only those, while the summoned one is bound', () => {
    expect(otherApexes.length).toBeGreaterThan(0);
    expect(blockedIds({ invocations: { midas: 1 }, apexInvoked: 'midas' })).toEqual(otherApexes);
  });

  it('keeps them blocked after it is dispelled, leaving it free to be summoned again', () => {
    expect(blockedIds({ invocations: {}, apexInvoked: 'midas' })).toEqual(otherApexes);
  });
});

describe('buildGoetia effect lines (sim-derived, not stale static copy)', () => {
  const effectOf = (id: string): string => {
    const e = buildGoetia(richState()).entries.find((x) => x.id === id);
    return e?.effect ?? '';
  };

  it('never emits a broken \\u escape (the old menus.data.ts copy rendered literal \\u00D7)', () => {
    for (const e of buildGoetia(richState()).entries) {
      expect(e.effect ?? '').not.toMatch(/\\u[0-9A-Fa-f]{4}/);
    }
  });

  it('Harpy reads as a base murder-rate boost (no stale runner blurb)', () => {
    const eff = effectOf('harpy');
    expect(eff.toLowerCase()).toContain('murder');
    expect(eff).not.toMatch(/Pogrom|Logos/i);
  });

  it('Behemoth reads as a Stellar-chance boost, not the stale "reprobate generation"', () => {
    const eff = effectOf('behemoth');
    expect(eff.toLowerCase()).toContain('stellar');
    expect(eff.toLowerCase()).not.toContain('reprobate generation');
  });

  it('flat-dynamics invocations read as a live per-second magnitude (Lamia reprobates, Imp murders)', () => {
    expect(effectOf('lamia').toLowerCase()).toContain('reprobates/s');
    expect(effectOf('imp').toLowerCase()).toContain('murders/s');
  });

  it('Fama shows a live percentage, not a hardcoded "+50%"', () => {
    const eff = effectOf('fama');
    expect(eff).toMatch(/%/);
    expect(eff).not.toContain('50%');
  });
});

describe('buildGoetia cost line (every invocation cost is cut, ADR-035/036)', () => {
  // Obsidian Mirror (8) + Witch Bottle (2) = 10 invoking power reveals every entry.
  function withRelics(extra: string[]) {
    const s = createInitialState('goetia-cost', 0);
    const maleficia = ['obsidian_mirror', 'witch_bottle', ...extra];
    return { ...s, lifetime: { ...s.lifetime, maleficia } };
  }
  const cost = (state: ReturnType<typeof withRelics>, id: string): string =>
    buildGoetia(state).entries.find((e) => e.id === id)!.cost;

  it("shows Lemure's 25%-of-influence-gain upkeep cut to 23% by Black Vessel", () => {
    expect(cost(withRelics([]), 'lemure')).toContain('25%');
    expect(cost(withRelics(['black_vessel']), 'lemure')).toContain('23%');
  });

  it("shows Aurevora's starting drain cut by Black Vessel (100 to 93 gold/s)", () => {
    expect(cost(withRelics([]), 'aurevora')).toContain('drains 100 gold/s');
    expect(cost(withRelics(['black_vessel']), 'aurevora')).toContain('drains 93 gold/s');
  });
});

describe('buildGoetia describes ONE invocation, never the bound stack', () => {
  // Bind several copies of the stackables straight on state; the page must read the same as a
  // single copy (the unbound preview), while the Analytics total still sums the stack.
  const stacked = (invocations: Record<string, number>) => {
    const base = richState();
    return { ...base, lifetime: { ...base.lifetime, invocations } };
  };
  const entry = (state: ReturnType<typeof richState>, id: string) =>
    buildGoetia(state).entries.find((e) => e.id === id)!;

  it.each(['fama', 'kobold', 'imp', 'lamia', 'lemure', 'upir', 'narcissus', 'wendigo'])(
    '%s: effect and cost are per copy, whatever the bound count',
    (id) => {
      const one = entry(richState(), id);
      const three = entry(stacked({ [id]: 3 }), id);
      expect(three.active).toBe(3);
      expect(three.effect).toBe(one.effect);
      expect(three.cost).toBe(one.cost);
    },
  );

  it("Fama reads one copy's +7.5% influence gain on the page, the stack's total elsewhere", () => {
    // No invocation-efficiency relic here (richState's Black Candles would lift the 7.5%): Obsidian
    // Mirror (8) + Witch Bottle (2) = 10 invoking power reveals Fama at its catalog magnitude.
    const base = createInitialState('goetia-per-copy', 0);
    const s = {
      ...base,
      lifetime: {
        ...base.lifetime,
        maleficia: ['obsidian_mirror', 'witch_bottle'],
        invocations: { fama: 3 },
      },
    };
    expect(entry(s, 'fama').effect).toBe('+7.5% influence gain');
    // The Analytics line keeps the three-copy total (+22.5%, shown rounded as +23%).
    expect(invocationEffectText(s, 'fama')).toBe('+23% influence gain');
  });
});

describe('buildGoetia lore (every invocation has its grimoire page)', () => {
  it('carries each entry its own lore', () => {
    const entries = buildGoetia(richState()).entries;
    expect(entries.map((e) => e.id).sort()).toEqual([...INVOCATION_IDS].sort());
    for (const e of entries) expect(e.lore).toBe(INVOCATION_LORE[e.id]);
  });

  it('keeps the lore table to the catalog, one entry per id', () => {
    expect(Object.keys(INVOCATION_LORE).sort()).toEqual([...INVOCATION_IDS].sort());
  });

  it.each(Object.entries(INVOCATION_LORE))(
    '%s: closes on its formula, with balanced *…* spans and no dashes',
    (_id, lore) => {
      expect(lore).toMatch(/Formula: \*[^*]+\*$|\*[^*]+\*\.? Bind it under [^*]+\.$/);
      expect((lore.match(/\*/g) ?? []).length % 2).toBe(0);
      expect(lore).not.toMatch(/[\u2013\u2014]/);
    },
  );
});
