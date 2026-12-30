/* Magna Goetia — presentation types. Self-contained: this menu no longer depends
   on the degradation-layer types.ts, so it can be integrated on its own.

   One GoetiaEntry is design FLAVOUR (rank numeral, lore, painted plate) merged
   with sim MECHANICS (name, cost, gate, effect, unlocked) by invocation id.
   All numeric/gated values arrive PRE-FORMATTED as strings — never format raw
   bignums in the component (DESIGNING_FOR_PANVITIUM §5). */

export interface GoetiaEntry {
  /** Invocation id (imp, upir, harpy, fama, nightmare, behemoth, …). */
  id: string;
  /** Canonical display name. REAL (from the strings table). */
  name: string;
  /** Rank numeral. FLAVOUR. */
  rank: string;
  /** Pre-formatted per-second upkeep of ONE copy, e.g. '10 Gold/s'. REAL. */
  cost: string;
  /** Pre-formatted max-active cap, e.g. '1', '4', or 'Unlimited'. REAL. */
  cap: string;
  /** True for the apex entities (Sin level 3, one kind per lifetime). REAL. */
  isApex: boolean;
  /** Pre-formatted gate label, e.g. 'Gula III'. REAL. Omit if ungated. */
  gate?: string;
  /** Effect of ONE copy (never the bound stack's total). REAL string where one exists, else omit. */
  effect?: string;
  /** Lore prose, set across the bottom half of both pages; `*…*` marks a span set upright (the
   *  Latin). FLAVOUR. */
  lore?: string;
  /** The painted plate's url (a 600×800 PNG), shown in the top half of the right-hand page. Omit, or
   *  a plate that fails to load, → that half stays bare. FLAVOUR. */
  illus?: string;
  /** Whether the entry passes its gate (invoking power + Sin level). REAL. */
  unlocked: boolean;
  /** How many copies are currently bound/active. REAL (0 = none summoned). */
  active: number;
  /** True when at its max-active cap (the apexes cap at 1). REAL. Summoning itself is free: an
   *  invocation's whole cost is its per-second upkeep (`cost`). */
  atCap: boolean;
  /** Why an entry that may pass its gate still cannot be summoned (a different apex was already
   *  summoned this lifetime). REAL. Omit when nothing blocks it. */
  blocked?: string;
  /** Pre-formatted bound badge, e.g. 'bound' or 'bound ×2'. Omit when nothing is bound. REAL. */
  bound?: string;
}

export interface MagnaGoetiaBookProps {
  /** The roster, in book order. Un-illustrated entries degrade gracefully. */
  entries: GoetiaEntry[];
  /** Pre-formatted current invoking power, e.g. '14'. REAL. */
  invokingPower: string;
  /** Bind an entry (Summon). */
  onSummon: (id: string) => void;
  /** Unbind an entry (Dispel). */
  onDispel: (id: string) => void;
  /** Close the overlay. */
  onClose: () => void;
}
