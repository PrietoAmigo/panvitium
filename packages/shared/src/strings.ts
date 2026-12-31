/**
 * Player-facing strings, keyed not concatenated (ADR-020). English-only at launch; adding a
 * locale later means populating a sibling module, not refactoring call sites. Latin terms
 * (Opera, Logos, Katabasis, …) stay untranslated regardless of locale: they are the voice.
 * This grows as the UI lands (step 4); it starts with the few labels the skeleton needs.
 *
 * TWO HARD COPY RULES (apply to every string in this module, no exceptions):
 *
 * 1. EFFECT DESCRIPTIONS ALWAYS CARRY THEIR NUMBERS. Any string that describes what a mechanic
 *    does (invocation effects, Syngraphae node effects, Sin skill/level effects, sigil boons,
 *    reply effects, …) must surface the numerical value of the effect. Fixed magnitudes are
 *    baked into the string itself ("+33%", "×2", "0.01% chance", "+12.5% per level"), taken
 *    from the sim's data/constants (the economy spreadsheet is the source of truth). Magnitudes
 *    that scale live (sigil boons scale with souls bound; Sin skills with Devotion) keep the
 *    quantity channel the UI composes: sigil descriptions end in their ↑/↓ terminal, beside
 *    which the ledger shows the live number, and Sin skill lines state the exact coupling
 *    ("by 1 + intensity") next to the intensity the UI displays. Never ship a bare qualitative
 *    effect line ("raises gold gain") with no number in the string and no live value beside it.
 *
 * 2. NO EM DASHES, NO EN DASHES, EVER. Neither U+2014 nor U+2013 (literal or escaped) may appear
 *    anywhere in this file, strings or comments. Rewrite with a comma, colon, semicolon, period,
 *    or parentheses. Hyphens (-), the minus sign (−) in numeric deltas, and the middle dot
 *    (·) as a separator are all fine.
 */
/**
 * The boon line of a DORMANT seal (sigil effect kind `inert`): the seal keeps its id, name and art
 * but does nothing while bound (ADR-038 put the Decimatio seals to sleep). It is not an effect line,
 * so it carries no number and no \u2191/\u2193 terminal.
 */
const SIGIL_DORMANT = 'Dormant: this seal grants no effect while bound.';

/** The copy of one call option: its label and, when the pick goes on, the next beat's copy. */
export interface CallChoiceCopy {
  readonly label: string;
  readonly next?: CallBeatCopy;
}

/** The copy of a beat after a pick: a recording's typed fallback (its transcript) and its options. */
export interface CallBeatCopy {
  readonly line?: string;
  readonly choices: ReadonlyArray<CallChoiceCopy>;
}

/** The copy of one call, incoming or outgoing: `tag` is the caller line (the big name is its last
 *  `·` segment); `line` is a typed call's text, or a recording's typed fallback. */
export interface CallCopy {
  readonly title: string;
  readonly tag: string;
  readonly line?: string;
  readonly choices: ReadonlyArray<CallChoiceCopy>;
}

import { worldMail } from './strings.mail.js';

export const strings = {
  appName: 'Panvitium',
  menu: {
    tagline: 'Per vitia, ad solium.',
    continue: 'Continue',
    newGame: 'New Game',
    newGamePrompt:
      'Abandon this descent and begin anew? Your current lifetime and all progress will be lost.',
    newGameConfirm: 'Begin anew',
    cancel: 'Keep descending',
    settings: 'Settings',
    about: 'About',
    back: 'Back',
    aboutBody:
      'Panvitium is an idle descent into damnation. Corrupt the living into reprobates, cull them for their souls, and spend those souls climbing the hierarchy of Hell, lifetime after lifetime, world without end.\n\nThe Latin is left untranslated, as it should be. Everything else, you will learn by doing.',
  },
  resources: {
    souls: 'Souls',
    gold: 'Gold',
    influence: 'Influence',
    desidia: 'Desidia',
  },
  // The Desidia vessel and toggle (ADR-033). Copy for the bottom-left cluster: the group /
  // readout label and the vessel's hover card (clicking the vessel toggles Desidia, so there is no
  // button label). `{n}` is the live magnitude (base 1.333x speed, 1/s drain; both live in the sim).
  desidia: {
    label: 'Desidia',
    speed: '\u00d7{n} time speed',
    drain: '\u2212{n} Desidia per second',
  },
  // The temporary-buffs HUD: a countdown ring per live single-use maleficium or answered call, in
  // the left column between the Influence and Desidia vessels. The effect lines are not authored
  // here; they come from the maleficia catalog copy and the call-in effect generator, numbers and
  // all.
  buffs: {
    label: 'Temporary buffs',
    // A call buff kept from a save made before calls were named on their buffs.
    unknownCall: 'The line',
  },
  rooms: {
    studio: 'Studio',
    altar: 'Altar',
    invocation: 'Invocation Room',
  },
  reprobates: 'Reprobates',
  opera: {
    logos: 'Logos',
    depraedatio: 'Depraedatio',
    indagatio: 'Indagatio',
    emptio: 'Emptio',
    suggestion: 'Suggestion',
    logismoi: 'Logismoi',
    imperium: 'Imperium',
    tempt: 'Tempt',
    back: 'Back',
    selectLedger: 'select a ledger',
    underway: 'Another action is ongoing.',
    logosIntro: 'The temptations, written to be spoken. Whisper one and wait.',
    notYet: 'not yet inscribed',
    idle: 'No rite underway.',
    search: 'Search',
    buy: 'Buy',
    indagatioIntro: 'A search of the world\u2019s corners for useful artifacts.',
    emptioIntro: 'What the search surfaced, ready to be obtained.',
    emptioEmpty: 'The market shows nothing. Indagatio surfaces what can be obtained.',
    indagatioCta: 'Begin the search',
    depraedatioIntro: 'Coin seeded among the damned returns swollen.',
    sinLocked: 'Locked',

    // The Chthonic Logos: the scroll on the Studio table holding the Logos rites, written by the
    // player from their notes on worldly and otherworldly experience (the Katabasis among them) to
    // master eloquence and persuasion. Drawn as the player's mind (Obsessio): the title is the
    // dialog's accessible name, not a visible heading.
    logosTitle: 'Chthonic Logos',
    logosClose: 'Close the scroll',
    // Each temptation\u2019s flavour line, spoken on the parchment.
    logosQuote: {
      suggestion: 'A word left where a thought will find it.',
      logismoi: 'Intruding voices, the sinner\u2019s own.',
      imperium: 'No longer asked.',
    } as Record<string, string>,
    // Per-temptation verb on the action button.
    logosCta: {
      suggestion: 'Speak',
      logismoi: 'Infiltrate',
      imperium: 'Command',
    } as Record<string, string>,
    // The flicker line shown while a temptation is underway.
    logosStatus: {
      suggestion: 'A word is being left\u2026',
      logismoi: 'The voices press in, and will not relent\u2026',
      imperium: 'The command takes hold\u2026',
    } as Record<string, string>,
    // A locked temptation is sealed: its name and maxim show as unreadable, redacted Latin.
    // Seal names belong to these action IDs, regardless of which other rites are unlocked.
    logosSealed: {
      logismoi: {
        name: 'Vhorrus Exneth',
        maxim: '...dum tacet quod clamat.',
      },
      imperium: {
        name: 'Xherum Oneytan',
        maxim: '...ut nescias quod petat.',
      },
    } as Record<string, { name: string; maxim: string }>,
    // Gate prefix for a sealed row, e.g. \u201cRequires Any Sin III\u201d.
    logosRequires: 'Requires',
    // The any-Sin gate token. Logos rites open at the given level of ANY Sin (not one
    // specific Sin), so the sealed-row requirement reads "Requires Any Sin III" and the locked
    // auto/delegate hint reads "Any Sin I".
    anySin: 'Any Sin',
    // The Chthonic Logos's outcome ledger: the last few resolved temptations, newest first, low on
    // the right of the scroll.
    logosLedgerHeading: 'INDEX SVASIONVM',
    logosEmptyLedger: 'No temptation has been spoken yet.',
    logosNoYield: 'no soul stirred',
    // The fate glossed, in parentheses, onto a ledger line's reprobate loss. A Logos rite kills
    // only by suicide (Suggestion's Good, each death minting 1 soul: "-3 Reprobates, +3 Souls
    // (suicide)"); every other drop is a reprobate lost to the Church (redeemed, rejected,
    // apostate), with no soul: "-1 Reprobates (lost)".
    logosSuicide: 'suicide',
    logosLost: 'lost',
    // The Indagatio menu's log, between the Search odds and the investment: the last three
    // Indagatio and Emptio outcomes, one line each, newest first. `{name}` is a maleficium (or a
    // list of them); a line that moved gold ends with the signed change in the ledger's own unit,
    // `{gold}` (e.g. "-1,350 g", as the Emptio prices beside it read "2,000 g").
    searchLog: {
      heading: 'Log',
      empty: 'No search cast, no relic bought.',
      // Indagatio: what the search surfaced onto the Emptio list, or why it surfaced nothing.
      found: 'Found {name}',
      and: 'and',
      foundNothing: 'Nothing new to find',
      falseLead: 'A false lead',
      churchTrap: 'A Church trap',
      higherPower: 'A Higher Power\u2019s agent',
      // Emptio: what became of the relic being bought.
      bound: 'Bound {name}',
      fellThrough: 'The deal for {name} fell through',
      snatched: '{name} snatched away',
      bait: 'Bait: {name} lost',
      vanished: '{name} had vanished',
      someRelic: 'the relic',
      gold: '{gold} g',
      // PI's automatic asset tracing ran this search, not the player's hand.
      tracing: 'PI',
      tracingTitle: 'Asset tracing',
    },
  },
  /**
   * The Depraedatio "Counting House" account (Claude Design redesign of the Faeneratio loop). The
   * panel is presented as a mundane private-bank / wealth-management dashboard: the Latin surfaces
   * (Thesaurus the reserve, Fenus the interest, Syngraphae the contracts) are relabelled in plain
   * money terms (Reserve, Interest, Relationship tier, Contracts). The loan book is retired; the
   * contracts are laddered on the relationship tier, which the reserve balance sets. The underlying
   * sim ids are unchanged (ADR-020 keeps the Latin as internal identifiers); only the player-facing
   * copy is banking. LOAD-BEARING register: the damned never pay the player tribute and never know
   * the player exists; the vocabulary is interest, capital, ledgers, counting houses, custody.
   * Numbers stay baked into every effect line (hard copy rule 1). No em/en dashes (hard copy rule 2).
   */
  faeneratio: {
    // Sidebar brand + managed-account identity
    brand: 'COUNTING HOUSE',
    brandSub: 'Private Wealth',
    monogram: 'CH',
    managedAccount: 'Managed account',
    /** The diegetic account name (kept Latin, per the PC program id). */
    accountName: 'Depraedatio',
    accountNo: 'No. 66\u00b70142\u00b7G',
    relationshipTier: 'Relationship tier',
    // Sidebar nav groups + items (Portfolio + Contracts are live; the Service rows are inert chrome).
    navAccounts: 'Accounts',
    navService: 'Service',
    portfolio: 'Portfolio',
    contracts: 'Contracts',
    statements: 'Statements',
    documents: 'Documents',
    settings: 'Settings',
    // Sidebar footer (diegetic relationship-manager chrome).
    relationshipManager: 'Relationship manager',
    managerName: 'G. Reyes',
    statementLine: 'Statement \u00b7 July 2026',

    // Header bar
    portfolioSubtitle: 'Depraedatio \u00b7 discretionary managed account',
    contractsSubtitle: 'Standing terms with the counting house',
    /** Accessible label of the header's Portfolio / Contracts switch. */
    viewSwitch: 'Switch view',
    togglePrivacy: 'Toggle privacy',

    // Balance summary card
    totalBalance: 'Total balance \u00b7 Reserve',
    trailing12: 'trailing 12 months',
    availableCash: 'Available cash',
    availableCashCaption: 'gold, unplaced',
    income: 'Income',
    perSecond: 'gold / second',
    /** The effective interest rate, e.g. "0.0665%". */
    interestRate: 'Interest rate',
    interestRateCaption: 'of the reserve, per second',
    surrenderChargeStat: 'Surrender charge',
    surrenderChargeCaption: 'on manual withdrawals',
    /** Shown in place of the charge while an Annuity bars manual surrender. */
    surrenderBarred: 'Barred',
    surrenderBarredCaption: 'annuity in force',
    /** "Realised income, {n} gold since account inception." */
    realisedIncome: 'Realised income,',
    sinceInception: 'since account inception.',

    // Reserve Account card (the reserve)
    reserveAccount: 'Reserve Account',
    reserveSubtitle: 'Interest-bearing principal held with the counting house',
    /** Rendered "Yield \u00d7{mult}" from the contracts in force. */
    yieldPill: 'Yield',
    balance: 'Balance',
    interestPerS: 'Interest / s',
    vestingPerS: 'Vesting / s',
    depositToReserve: 'Deposit to reserve',
    available: 'Available',
    allCash: 'All cash',
    deposit: 'Deposit',
    withdrawFromReserve: 'Withdraw from reserve',
    /** "Surrender charge {charge} \u00b7 {pct} returned". */
    surrenderCharge: 'Surrender charge',
    returned: 'returned',
    /** Replaces the charge line while an Annuity is in force. */
    surrenderBarredNote: 'Manual surrender barred by the annuity',
    withdraw: 'Withdraw',
    /** The confirm line: "Returns {n} gold to cash; {n} forfeited to the counting house." */
    withdrawReturns: 'Returns',
    withdrawToCash: 'gold to cash;',
    withdrawForfeit: 'forfeited to the counting house.',
    cancel: 'Cancel',
    confirmWithdrawal: 'Confirm withdrawal',

    // Account status (relationship tier) card
    accountStatus: 'Account status',
    tier: 'Tier',
    /** The tier label below Tier I. */
    noTier: 'No tier',
    /** "{n} of 3 contracts in force". */
    of: 'of',
    contractsInForce: 'contracts in force',
    /** "{pct} to Tier {next}". */
    toTier: 'to Tier',
    maxTier: 'max tier',
    accountAge: 'Account age',
    /** Shown in place of the account age before the first deposit. */
    notOpened: 'opens with the first deposit',

    // Contracts screen
    contractsIntro:
      'Each relationship tier opens one contract, chosen once at no charge and held for the life of the account, even if the reserve later falls below its tier.',
    reserveBalance: 'Reserve balance',
    /** "Relationship Tier {N}". */
    tierHeading: 'Relationship Tier',
    /** "{threshold} gold in reserve". */
    inReserve: 'gold in reserve',
    tierHeld: 'Held',
    tierNotHeld: 'Not reached',
    active: 'Active',
    choose: 'Choose',
    /** "Confirm \u00b7 no fee". */
    confirm: 'Confirm',
    noFee: 'no fee',
    /** "Requires Tier {N} \u00b7 {threshold} gold in reserve". */
    requiresTier: 'Requires Tier',
    otherChosen: 'Another contract holds this tier.',
    /** The live multiplier readout for Long-term investing: "Now \u00d7{mult}". */
    liveNow: 'Now',

    /** Contract display names, keyed by sim id. */
    contractNames: {
      'interest-rate': 'Interest rate',
      'long-term': 'Long-term investing',
      'active-management': 'Active management',
      compounding: 'Compounding',
      vesting: 'Vesting',
      annuity: 'Annuity',
      pi: 'PI',
      'custody-vip': 'Custody VIP',
      'risk-algos': 'Risk algos',
    } as Record<string, string>,
    /**
     * One line per contract, shown on its card. Numbers first, so the gain is never a riddle; the
     * Tier III lines (PI, Custody VIP, Risk algos) are deliberately terse banking blurbs instead.
     */
    contractEffects: {
      'interest-rate': 'Interest rate \u00d71.33.',
      'long-term': 'Interest rate +10% per hour since account inception.',
      'active-management': 'Surrender charge reduced by 33%.',
      compounding: 'Surrender charge increased by 50%. 1% of interest is reinvested automatically.',
      vesting: '1% of the reserve vests to cash each second as interest, free of surrender charge.',
      annuity: 'Interest rate \u00d71.1666. Manual surrender is barred.',
      pi: 'Asset tracing.',
      'custody-vip': 'Private single-item safe.',
      'risk-algos': 'Risk analytics enablement with proprietary algorithms.',
    } as Record<string, string>,
  },
  acolytes: {
    acolyte: 'Acolyte',
    assign: 'Assign one more',
    unassign: 'Recall one',
    /** The delegation control's hover card: its name, then how many acolytes are free to assign. */
    label: 'Acolytes',
    idle: '{n} idle',
    /** The card's line before the rite's toggle Sin level is reached. */
    locked: 'Unlocks at {gate}',
    /** The card's line once delegatable but no acolytes exist yet. */
    noAcolytes: '+1 per level of Ira',
  },
  autoRepeat: {
    /** The control's label when the rite is NOT looping (click to start). Lower-case, as the
     *  Chthonic Logos whispers it; the PC ledgers set it in capitals. */
    start: 'repeat',
    /** …and when it IS looping (click to stop). */
    stop: 'repeating',
    /** The toggle's hover card (and accessible name): its name, then what it does. */
    label: 'Repeat',
    effect: 'Casts again until stopped',
    /** The card's line before the rite's toggle Sin level is reached. */
    locked: 'Unlocks at {gate}',
    /** The (disabled) repeat toggle's own label until then; the gate rides along on its card. */
    lockedShort: 'repeat · locked',
  },
  invocations: {
    intro: 'Names called up from below.',
    empty: 'Gather invoking power from maleficia to glimpse what waits beneath the ink.',
    power: 'Invoking power',
    summon: 'Summon',
    dispel: 'Dispel',
    active: 'bound',
    free: 'no cost',
    /** The Magna Goetia cap-line value for an uncapped (stackable) invocation. */
    capUnlimited: 'Unlimited',
    /** Hover card on an apex's disabled Summon button once a different apex was summoned this
     *  lifetime. */
    apexSpent: 'One apex per lifetime',
    names: {
      familiar: 'Familiar',
      imp: 'Imp',
      wendigo: 'Wendigo',
      banshee: 'Banshee',
      blob: 'Blob',
      narcissus: 'Narcissus',
      arachne: 'Arachne',
      empusa: 'Empusa',
      kobold: 'Kobold',
      upir: 'Upir',
      fama: 'Fama',
      nightmare: 'Nightmare',
      harpy: 'Harpy',
      lamia: 'Lamia',
      lemure: 'Lemure',
      behemoth: 'Behemoth',
      midas: 'Midas',
      plutus: 'Plutus',
      succubus: 'Succubus',
      doppelgaenger: 'Doppelg\u00e4nger',
      astiwihad: 'Astiwihad',
      aurevora: 'Aurevora',
      erinyes: 'Erinyes',
      morpheus: 'Morpheus',
      specunitas: 'Specunitas',
    } as Record<string, string>,
    // Analytics → Invocations tab.
    noneBound: 'No invocations are bound.',
    every: 'every',
    /**
     * Aurevora's paired cost, appended to its live efficiency boost: "drains {n} gold/s, rising
     * ×1.05/s, self-dispels at 0 gold". The UI composes the live starting drain {n} (100 gold/s,
     * softened by the invocation cost cuts; numbers from constants.ts).
     */
    aurevoraDrains: 'drains',
    aurevoraDrainRest: 'gold/s, rising ×1.05/s, self-dispels at 0 gold',
    /** Outcome unit nouns for a runner's expected per-cycle yield (mean ± sd). */
    outcomeUnits: {
      soul: 'soul',
      souls: 'souls',
      reprobate: 'reprobate',
      reprobates: 'reprobates',
      gold: 'gold',
      maleficium: 'maleficium',
      maleficia: 'maleficia',
    },
    /** Noun labels for the live quantified "total effect" of passive invocations (composed with the
     *  +X% / ×N value the Analytics tab computes from the current modifier bundle). */
    effectLabels: {
      influence: 'influence gain',
      faeneratioOutput: 'interest income',
      stellar: 'Stellar chance',
      baseSuicide: 'base suicide rate',
      baseMurder: 'base murder rate',
      gold: 'gold',
      apocalyptic: 'Apocalyptic chance',
      apocLocked: 'Apocalyptic locked to zero',
      logosEff: 'Logos efficiency',
      playerEff: 'player efficiency',
      murders: 'murders/s',
      suicides: 'suicides/s',
      reprobates: 'reprobates/s',
      goldPerSecond: 'gold gain/s',
      influencePerSecond: 'influence/s',
      desidia: 'desidia/s',
      positiveChances: 'positive outcome chances',
      negativeChances: 'negative outcomes',
      desidiaDrain: 'Desidia drain',
    },
    /** Effect line per invocation. The view-model (invocationEffect.ts) shows a LIVE quantified
     *  magnitude where the effect is a modifier-bundle field (so the Magna Goetia reflects the real
     *  current effect after invocation-efficiency increases/decreases); these strings are the
     *  fallback (and the sole source for the structural apex effects: Astiwihad's world-still carry,
     *  Erinyes's kill-all). Per hard copy rule 1, every line still bakes in its base numbers from the
     *  sim (invocations.data.ts, modifiers.ts, apex.ts, constants.ts). */
    effects: {
      familiar: '+33% player efficiency.',
      wendigo: '+5% player efficiency per copy.',
      imp: '+1 murder/s per copy, scaled by invocation efficiency.',
      banshee: '+1 suicide/s per copy, scaled by invocation efficiency.',
      blob: '+0.00625 desidia/s per copy, scaled by invocation efficiency.',
      narcissus: '+1% to every positive outcome chance per copy.',
      arachne: '+0.25 influence/s per copy, scaled by invocation efficiency.',
      empusa: '+1 reprobate/s per copy, scaled by invocation efficiency.',
      kobold: '+10 gold gain/s per copy, scaled by invocation efficiency.',
      upir: '1% reduced negative outcomes per copy, scaled by invocation efficiency.',
      lamia: '+16.67 reprobates/s per copy, scaled by invocation efficiency.',
      harpy: '+0.005/s base reprobate murder rate per copy, scaled by invocation efficiency.',
      fama: '+7.5% influence gain per copy, scaled by invocation efficiency.',
      nightmare: '+0.005/s base reprobate suicide rate per copy, scaled by invocation efficiency.',
      behemoth: '+0.025% Stellar chance per copy, scaled by invocation efficiency.',
      plutus: '+15% interest income per copy, scaled by invocation efficiency.',
      lemure:
        'Reduces Desidia drain by 6.25% (×0.9375) per copy (up to 4), scaled by invocation efficiency; upkeep takes 25% of influence gain each.',
      midas: '×10 gold gain, but ×10 the Apocalyptic chance.',
      succubus: '+1000 reprobates/s, scaled by invocation efficiency.',
      doppelgaenger: '+100% player efficiency (upkeep: 50% of your influence gain).',
      specunitas: '×3 influence gain.',
      astiwihad:
        'Holds the world still (no income, dynamics, Opera or gains while active); at Katabasis, carries 100% of gold and maleficia and keeps the Emptio list.',
      aurevora:
        'Player efficiency ×1.05 per second active; drains gold at 100/s, growing ×1.05 per second, and self-dispels at 0 gold.',
      erinyes:
        'Kills every reprobate (each mints 1 soul), once per lifetime; at the next Katabasis, a permanent ×2 player efficiency, but 0% gold and maleficia carried.',
      morpheus:
        '+0.001 desidia per cost-consumed reprobate (consumes 5% of the reprobate pool/s), scaled by invocation efficiency.',
    } as Record<string, string>,
  },
  maleficia: {
    intro:
      'What has been found, paid for, and brought home. Each item has its own price in attention.',
    empty: 'Mundane.',
    rarity: {
      common: 'common',
      rare: 'rare',
      profane: 'profane',
      anathema: 'anathema',
    },
    invokingPower: 'invoking power',
    use: 'Use',
    usesRemaining: 'uses remaining',
    buffRemaining: 'remaining',
    oracleCaption: 'The odds of each outcome, as the omens already weigh them, should you act now:',
    // The Loculi reliquary (the selected relic on stage, the rest in procession) and the Unveiling
    // pop-up that plays when Emptio brings a maleficium home. "Loculi" stays Latin (ADR-020).
    title: 'Loculi',
    close: 'Close',
    previous: 'Previous relic',
    next: 'Next relic',
    effect: 'Effect',
    singleUseEffect: 'Single-use · effect',
    obtained: 'Maleficium obtained',
    // The private item safe (the Depraedatio Custody VIP contract): one relic, kept for certain.
    storeInSafe: 'Store in safe',
    storedInSafe: 'Stored in safe',
    safeHint: 'Passes the next Katabasis with 100% chance. Store another to replace it.',
    /** Accessible label while stored: pressing takes it back out. */
    takeFromSafe: 'Take out of the safe',
  },
  analytics: {
    title: 'Analytics',
    main: 'Main',
    actions: 'Actions',
    player: 'Player',
    resources: 'Resources',
    reprobates: 'Reprobates',
    acolytes: 'Acolytes',
    invocations: 'Invocations',
    generation: 'Generation',
    deaths: 'Deaths',
    byMurder: 'By murder',
    bySuicide: 'By suicide',
    total: 'Total',
    noAcolytes: 'No acolytes recruited yet. Each level of Ira grants one.',
    ofMax: 'of',
    playerEfficiency: 'Player action efficiency',
    // Per-tab subtitles, set right of the tab row (the Risk tab's is `riskIntro`).
    mainSubtitle: 'Resources, flows and the reprobate population',
    actionsSubtitle: 'Everything acting on your behalf, right now',
    // Main: the flow table and the reprobate deaths, both per second.
    flows: 'Flows',
    reprobateDeaths: 'Reprobate deaths',
    perSecond: 'per second',
    // Trails a headline figure's signed rate: "+1.95/s net".
    netSuffix: 'net',
    // Flow-table column headers (Main): gross generation, the upkeep drawn against it, and the net
    // (generation minus upkeep), per second.
    upkeep: 'Upkeep',
    net: 'Net',
    // Actions: the player's in-flight rite ("4s left") and the acolyte table's column headers.
    left: 'left',
    idle: 'idle',
    efficiency: 'Efficiency',
    action: 'Action',
    remaining: 'Remaining',
    progress: 'Progress',
    invocationsNote: 'total effect, all copies',
    // The Risk tab (the Depraedatio Risk algos contract): every action's live outcome odds.
    risk: 'Risk',
    riskIntro: 'The odds of every outcome of every action, as they stand right now.',
  },
  emails: {
    title: 'Emails',
    inboxEmpty: 'No correspondence yet. The world has not noticed you.',
    unread: 'unread',
    from: 'From',
    back: 'Back to inbox',
    markAllRead: 'Mark all read',
    // Mail-client chrome (two-pane rework). The decorative folders/compose/search/forward/archive
    // sell the diegetic email program; only Inbox, Reply and Delete are wired.
    compose: 'Compose',
    folders: 'Folders',
    inboxLabel: 'Inbox',
    starred: 'Starred',
    sent: 'Sent',
    drafts: 'Drafts',
    junk: 'Junk',
    search: 'Search',
    reply: 'Reply',
    forward: 'Forward',
    archive: 'Archive',
    deleteLabel: 'Delete',
    replyHint: 'This message awaits your reply. Use Reply to answer.',
    chooseReply: 'Choose your reply',
    cancel: 'Cancel',
    repliedLabel: 'You replied',
    noMessage: 'No message selected.',
    noCorrespondence: 'No correspondence.',
    // Provisional content (Phase 5.2): sender / subject / body keyed by the sim email id.
    // Body spacing is authored PER SENDER so the inbox reads like real mail (the reading pane renders
    // bodies with `white-space: pre-wrap`, so `\n\n` is a blank line between paragraphs and `\n` a
    // plain line break): writers who care (the steward, the parish and clergy, the newsletters, and
    // above all the fastidious Fausto) get a greeting, paragraph breaks at natural beats, and a blank
    // line before the sign-off; Reuben, a barely-literate mason who cares for none of it, is left as
    // one unbroken run-on block (this also keeps his sentence-initial acrostics easy to read off).
    catalog: {
      // ── Household: Gideon Reyes, the steward ──
      'gideon-1': {
        from: 'Gideon Reyes',
        addr: 'g.reyes@reyes-stewardship.com',
        subject: 'Welcome home, and a frank word about the float',
        body: 'Welcome back.\n\nI will be blunt, because you pay me to be: while you were away the cash ran perilously close to the bone, closer than I am comfortable with. The visible holdings I steward, the shops, the property, the dull legitimate book, kept the lights on and the staff paid, which is precisely why they are the part that survives a long absence. The rest of what you keep your own counsel on does not survive you being unreachable, and that is your affair, not mine.\n\nMy proposal is simple: hand me a larger share to manage on the usual percentage, and the next time you vanish for months the floor under you sits higher. Think on it. Glad you are home.\n\nGideon',
        replies: [
          {
            text: 'no worry how are you',
            effect: 'No mechanical effect.',
          },
        ],
      },
      'gideon-2': {
        from: 'Gideon Reyes',
        addr: 'g.reyes@reyes-stewardship.com',
        subject: 'A delicate matter about the house',
        body: 'A delicate one. I have had word, more than once now, that the household helps itself while you are away. Silver, small valuables, the odd thing that never makes it onto a list. I will not put names in an email I do not control.\n\nSeveral of my clients in your bracket use Hearthstone Protective: discreet, bonded, and they ask no questions about what is behind which door. I can make the introduction today if you want the house watched the next time you travel. Your call, as ever.\n\nOn a lighter note, how has the weather been treating you?\n\nGideon',
        replies: [
          {
            text: 'you and i are not good at small talk ... weather ?',
            effect: 'No mechanical effect.',
          },
        ],
      },
      'gideon-3': {
        from: 'Gideon Reyes',
        addr: 'g.reyes@reyes-stewardship.com',
        subject: "Whoever it is, don't let them poach you",
        body: 'I have to say it: your last few calls have been inspired. The timing on the new ventures, the way the legitimate book is suddenly throwing off cash like it never has, it is the cleanest run I have seen from you. Either you have found yourself a second advisor you are not telling me about, or you have gotten frightening good at this.\n\nWhoever is whispering in your ear, do not you dare let them poach you off me. I would be lost without the percentage, and the company.\n\nGideon',
      },
      'gideon-4': {
        from: 'Gideon Reyes',
        addr: 'g.reyes@reyes-stewardship.com',
        subject: 'I have stopped asking questions',
        body: 'I do not know what you did, and I have decided not to ask. Everything, and I mean everything, is up. The shops, the property, the side of the book that usually limps, all of it printing money this month as though the stars lined up over your head and agreed you had earned it. I have stopped trying to explain it to the accountant and started simply enjoying it. Keep doing whatever it is.\n\nYour humble and slightly bewildered steward,\nGideon',
        replies: [
          {
            text: 'I forget how clever i can be',
            effect: 'No mechanical effect.',
          },
        ],
      },

      // ── The world: the Almanac, and Gideon on the state of things, in all their copies ──
      ...worldMail,

      // The Church - Father Tom, the parish bulletins, the diocese
      'fr-tom-1': {
        from: 'Fr. Tom Brennan',
        addr: 'frtom@sacredheart-parish.org',
        subject: 'It has been an age, my friend',
        body: 'My friend, it has been an age. I notice these things, you know: an empty pew where a familiar face used to be, and I worry, the way a man in my line is prone to. Your standing gift lapsed while you were away, which I would never have mentioned except that it is the one thing that made me wonder if something were wrong.\n\nThe parish misses your kindness, but I miss the man more than the giving, and I want you to know that. Whatever has kept you, I hope it is nothing heavy, and that you are well.\n\nCome by when you can. The kettle is always on.\n\nFr. Tom',
        copies: {
          // Sent when his thanks for the gift (fr-tom-2) arrived first.
          'after-gift': {
            subject: 'It has been an age, my friend',
            body: 'My friend, it has been an age. I have thanked you for the gift already, and I will not do it twice, or you will think it is all I write for.\n\nThere is another thing I ought to have said first. I notice these things, you know: an empty pew where a familiar face used to be, and I worry, the way a man in my line is prone to. Your standing gift had lapsed for a time before you made it good, which I would never have mentioned except that it was the one thing that made me wonder if something were wrong.\n\nThe parish has missed your kindness, but I miss the man more than the giving, and I want you to know that. Whatever has kept you, I hope it is nothing heavy, and that you are well.\n\nCome by when you can. The kettle is always on.\n\nFr. Tom',
          },
        },
        replies: [
          {
            text: 'Of course, Father. You can count with me in every sense, I will keep on my contributions. I hope everything is fine. Best.',
            effect: 'No mechanical effect.',
          },
        ],
      },
      'parish-1': {
        from: 'Sacred Heart Parish',
        addr: 'bulletin@sacredheart-parish.org',
        subject: 'Weekly bulletin: hard months, and a little grace',
        body: 'Sacred Heart Parish, weekly bulletin.\n\nIt would be untrue to say these have been easy months. Costs are up, hands are fewer, and the old chapel stays cold no matter what we feed the boiler.\n\nAnd yet there is grace to report: Maren Holt, who sits with our dying up at the county hospital, has brought more than a few hard passings to something like peace this season, and those souls are safe now, past all trouble. We hold to that.\n\nMass times unchanged. The pantry needs tinned goods. God keep you.',
      },
      'fr-tom-2': {
        from: 'Fr. Tom Brennan',
        addr: 'frtom@sacredheart-parish.org',
        subject: 'Bless you, and pay the whispers no mind',
        body: 'Bless you, truly. The gift came through and it has already done real good: the boiler in the old chapel is finally fit to replace, the pantry shelves are full for the first time in longer than I like to say, and the after school room has a roof that no longer weeps when it rains. I will make the obligatory joke about your accountant loving the write off, and then I will tell you it was a joke, because I know why you really give.\n\nI will be honest with you, since we are friends: I have heard the whispers, the ugly ones, that you have a hand in unsavoury trades. I do not believe a word of it. Men who climb as high as you do always draw the small and the envious, who would rather pull a good man into the mud than look at their own feet. Pay them no mind.\n\nYou have a friend in me.\n\nFr. Tom',
        replies: [
          {
            text: 'Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil is always lurking, the lies will not stop me from bringing good to this world. TY&KR.',
            effect: 'No mechanical effect.',
          },
          {
            text: "you're such a dumb cunt ahahah",
            effect: 'Sets flagFatherMad = 1 (the priest turns against the player).',
          },
        ],
      },
      'bishop-crane': {
        from: 'Bishop Adelard Crane',
        addr: 'a.crane@aldermoor-diocese.org',
        subject: 'A courtesy, and a line money does not move',
        body: 'We have not met, and I will keep this brief and plain, as my office requires. Your contributions to Sacred Heart have been noted, and the diocese is grateful for them in the ordinary way.\n\nI must be equally plain about a line that money does not move. It is the settled view of people I trust that your fortune is bound up in trades this Church cannot bless, and were that to remain so, no gift, of any size, would purchase you a welcome in our pews or our company.\n\nI tell you this as a courtesy, not a threat. You would do well to consider where your house truly stands.\n\nYours in Christ,\nAdelard Crane',
      },
      'fr-stahl-1': {
        from: 'Fr. Emil Stahl',
        addr: 'e.stahl@aldermoor-diocese.org',
        subject: 'This is not an inquiry',
        body: 'You do not know me. I know you.\n\nI know what you keep under that roof and what you keep it for. I know the rites. I know which of your trades are a curtain, and I know what stands behind it. Wherever your interests reach, people die, and I have the names: all of them, in order, with the dates.\n\nThis is not an inquiry. An inquiry asks. I have written down what you are and put it before the law and before the Church, over my own signature. If the law is slow and the Church is timid, I am neither.\n\nDo not send money. Do not send lawyers. Put your house in order, because I am going to take it apart.\n\nI would say repent, but I no longer think you capable of it.\n\nFr. Emil Stahl',
      },
      'parish-2': {
        from: 'Sacred Heart Parish',
        addr: 'bulletin@sacredheart-parish.org',
        subject: 'Weekly bulletin: be the rock the storm breaks against',
        body: 'Sacred Heart Parish, weekly bulletin.\n\nThere is no soft way to say it: the world outside these doors has gone strange and mean this year, and many of you have felt it in your own homes. We will not pretend otherwise, and we will not be moved by it either. A parish is a rock the storm breaks against, and that is the whole of our job in a season like this.\n\nOur thanks again to Maren Holt, whose work for the hospital and for us has been a steady light, sitting with those at the end and seeing them safely out.\n\nHold to one another. We will weather this.',
      },
      'fr-stahl-2': {
        from: 'Fr. Emil Stahl',
        addr: 'e.stahl@aldermoor-diocese.org',
        subject: 'I have stood in the street and watched it',
        body: "I have stood in the street and watched it. Men at each other's throats, men on their knees in the gutter with their mouths full, and not one of them could tell me why. I can. It runs from one source, and I have walked it back, street by street, to your door.\n\nI am finished with paper. The case is closed and I have judged it. I have gathered people, and there are more of them every night: people who buried what you left them to bury. They have your name. They have your address. I gave them both.\n\nBolt the doors. Bring up whatever it is you keep down there and stand it in front of you. I once spent nine nights in a room with a thing that thought I would be the first to leave. We are coming, and I will be at the front.\n\nI have said the prayers for the dead, every one of them, by name. I did not say one for you.\n\nStahl",
        replies: [
          {
            text: 'this is just the beginning',
            effect: 'No mechanical effect.',
          },
        ],
      },
      'parish-3': {
        from: 'Sacred Heart Parish',
        addr: 'bulletin@sacredheart-parish.org',
        subject: 'Weekly bulletin: what are we for, if not this',
        body: 'Sacred Heart Parish, weekly bulletin.\n\nWe have lost more of our own this year, good people who slid into the bottle, the pill, the screen, the easy ruin, and did not climb back out. It forces the hard question on a parish: what are we for, if not to stand between a soul and that long fall.\n\nWe do not have a clever answer. We have only the old one, that grace is real and the Greater Good is worth the keeping, and we will go on saying so into the dark.\n\nA word of thanks, finally, to our new friend and benefactor Fausto Cescru, whose generosity and steady counsel have carried us through a season we could not have weathered alone. God keep you all.',
      },
      'fr-greaves-1': {
        from: 'Fr. Anselm Greaves',
        addr: 'rectory@stdymphna-parish.org',
        subject: 'Ashby file',
        body: "Below I copy-paste the same email I have sent multiple times.\n\nIn the autumn of 1995 a family called Ashby brought their daughter to St. Dymphna's. Clare was seventeen. The doctors had done everything doctors do and had nothing left to try, and in the end the bishop gave his leave for the Rite. I was pastor then. Emil Stahl was my curate, not a year ordained and so certain of God that I let him lead. I knelt at his side and held the book.\n\nIt went on nine days. It knew things about Emil that no one could have told it. She died on the ninth night with Emil holding her hand. The inquest said her heart.\n\nShare this with all your colleagues so no one asks me anymore.\n\nFr. Anselm Greaves\nPastor emeritus, St. Dymphna's",
      },

      // The adversary - Fausto Cescru
      'fausto-1': {
        from: 'Fausto Cescru',
        addr: 'fausto.cescru@cescru.es',
        subject: 'I have decided to notice you',
        body: 'I do not write to strangers, and you will understand that this letter is itself a thing very few men living have ever been handed. My house has held a certain road for nine generations: teacher to heir, blood to blood, a library no eyes but ours have ever read, a fortune spent without one word of complaint on the privilege of the climb.\n\nIn all of that time I have never once met my equal, and now, against every expectation I had of the world, it appears that I may have. You have not earned your place beside me, that much is plain to anyone of breeding, yet here you stand at it regardless, and that interests me rather more than I will say twice.\n\nOf course, you will tell me who you are. Breeding would have taught you to answer a man of my house promptly. Even your silence I shall accept as deference. You will hear from me again.\n\nFausto Cescru',
        replies: [
          {
            text: 'I will use your blood as catalyst for my next katabasis, torment your soul and end your lineage, you unworthy speck of shit :)',
            effect:
              'Closes the friendly branch (flagFCThreatSent = true): Fausto #2 and #3 never fire.',
          },
        ],
      },
      'fausto-2': {
        from: 'Fausto Cescru',
        addr: 'fausto.cescru@cescru.es',
        subject: 'I will make something of you',
        body: 'I am impressed, and you should grasp how rarely I permit myself the word. What you have built, and in how little time, would have cost my house a full generation and a treasury to match it.\n\nI will be direct, because men of rank do not haggle and I never learned how. I am offering to raise you. I hold knowledge gathered across lifetimes and no heir living worthy to receive it, and you, for all your low beginnings, are very nearly worthy of the gift. Come and take your place beneath my hand, and I will spare you the centuries of error that I have already paid for in full.\n\nOffers from my house are extended once. Be sensible enough to recognise what has been placed before you. Even men of better blood have ruined themselves by mistaking my generosity for a negotiation. You will not prosper by refusing me.\n\nFausto',
      },
      'fausto-3': {
        from: 'Fausto Cescru',
        addr: 'fausto.cescru@cescru.es',
        subject: 'You will tell me how you do it',
        body: 'Since you will not take what I held out to you, you will hand me something in its place instead.\n\nMy house has used that road for nine generations, and there are those below who still answer when I ask. I have asked about you. When a man of my blood goes down he is gone for years, and he has prepared for years before it. Yet they show me your tread on the stair, and your tread again beneath it, and again, each fresher than the last. They speak of you at the gates as one speaks of a tradesman: there he goes, here he comes. No bloodline moves that quickly. Not mine. Not any.\n\nAnd from above I see nothing. A closed house, a quiet fortune, a door that does not open. I do not enjoy writing that sentence, and you will not enjoy having been the cause of it. Whatever it is that carries you, you keep it up here among the living, and I have not yet found where.\n\nSo you will tell me. You will tell me by what means you descend, and you will tell me where it is kept. A king does not suffer a servant to keep a locked room in his own house. Every silence now adds to what you owe me, and my house keeps excellent books.\n\nYou will give me the means of your descent.\n\nFausto',
      },
      'fausto-4': {
        from: 'Fausto Cescru',
        addr: 'fausto.cescru@cescru.es',
        subject: 'Take this with you',
        body: 'Enough. I have spent upon you a courtesy that your blood was never owed, and you have answered it with silence and the low cunning of the gutter you crawled out of. Do you imagine a man of my house cannot see you climbing your way up a stair my line bled nine generations to mount?\n\nYou are base blood. You found a thing in the dirt that was meant for better men than you, and you rode it up without earning a single step of the ascent. I will not stoop to beg a guttersnipe for his trick. I will do what my name has done to upstarts since before your grandfathers were filth on a road.\n\nQui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.',
      },
      'fausto-5': {
        from: 'Fausto Cescru',
        addr: 'fausto.cescru@cescru.es',
        subject: 'Little pig',
        body: "Then I'll huff, and I'll puff...",
      },

      // The madman - Reuben Marsh. Deliberately UNSPACED: one run-on block per letter, no paragraph
      // breaks; he does not bother with any of that. The first letters of his sentences spell ALTAR PATH,
      // OBSIDIAN, PERTURBATION and SPIRE RISING, one per letter, so never split or reorder a sentence.
      'reuben-1': {
        from: 'Reuben Marsh',
        addr: 'bigroym@freemaily.com',
        subject: 'about your bottom room what i built',
        body: "All square between us on the money, sir, I'll say that first, you paid me every penny and you paid it prompt, so this ain't me after more. Long and short of it is that bottom room, the one you had me build round the old stone, with the black floor and the white posts, just how you asked for it. That stone's got cuts in it like nothing I ever cut meself, and it's got a pull on it and all, a sideways sort of pull, like the floor's been tipped and nobody's told your feet. And ever since the first day of that job I been having the one same dream, every night, I'm stood in that room and then there ain't no floor and I'm falling down in the dark and it don't never stop. Reckon you'll laugh, and I ain't a soft sort of man, I lay me bricks and I eat me tea and I ain't scared of no room, I'm only saying it's every night. Probably it's nowt, me brother-in-law says it's cheese. All the same I thought somebody ought to warn you, what with you living on top of it, cos you might not know what you got down there. Tell us if you ever dreamt owt like it, or if whoever you had that stone off ever said something, cos it started when the work did and I can't make it out. Hope I done right to write, sir, and pardon a daft old mason for bothering you.\nReuben Marsh",
      },
      'reuben-2': {
        from: 'Reuben Marsh',
        addr: 'bigroym@freemaily.com',
        subject: 'i touched it and im sorry i had to tell someone',
        body: "Only I weren't straight with you last time, sir, I touched it. Bare hand, flat on the stone, the last day, when the lads was loading the van, I just wanted to feel how them cuts was done. Stood in the baker's Tuesday and the girl had to ask me four times what I was after, and she says I'd been stood there an hour. It were warm, sir, and a stone down a hole like that ain't never warm. Don't matter that I only done it the once and no longer than it takes to say so, look at the state of me. I been going round and round it and what I can't get past is you, cos you live on top of that stone, you eat your dinner over it and you sleep over it, and nobody could do that and not feel nothing, it ain't possible. And you never wrote back, so either you're worse off than what I am or you know something and you ain't telling. Now I'm asking you plain, sir, and I need you to answer me this time, I need you to, what is that stone?\nReuben Marsh",
        replies: [
          {
            text: "If you contact me again I'll call the police.",
            effect: 'No mechanical effect.',
          },
          {
            text: "You're right about everything, let's meet and I'll explain.",
            effect:
              'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
          },
        ],
      },
      'reuben-3': {
        from: 'Reuben Marsh',
        addr: 'bigroym@freemaily.com',
        subject: 'theres others, i been mapping it',
        body: "Proper good news, sir, I can feel it all now, or enough of all of it to be getting on with. Everything's got a lean to it, see, the trees and the kettle and folk in the street, it all leans towards the bad spots, so I shut me eyes and I put a pin in the map where it's leaning to. Right under your house is one, but you know that, and I found two more besides. There's one over in Spain and there's a fella stood on top of it, a proper powerful fella, near as strong as you, I could feel him looking down his nose at me from here. Under Chile's where they had the biggest shake there ever was, did you know that, donkey's years back, and they reckon the ground there still ain't sat quiet. Reason is it's soft ground, and soft ground shakes worse than hard, me old foreman learnt me that, he hit a bucket of wet sand with a shovel to show me, and I reckon folk is the same, and I reckon I must be soft after all. Bless her, me wife used to let me go on like this all night, she'd sit there with her knitting and say go on then, Reuben, and she weren't even listening. Anyhow. There ain't so much of me left over for the rest of it, that's the only thing, I put me boots on yesterday and I couldn't think whose they was, and I didn't mind. It's nice, sir, that's what I never expected, it's like when you been carrying the hod all day and somebody lifts it off you. Only that Spanish one ain't nice, and he's got his face turned your way, so you mind yourself. Nobody else I can tell, so I'm telling you.\nReuben Marsh",
        replies: [
          {
            text: 'Stop writing to me. Go pester your Spanish friend and leave me out of your maps.',
            effect: 'No mechanical effect.',
          },
          {
            text: "You're right about everything, let's meet and I'll explain.",
            effect:
              'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
          },
        ],
      },
      'reuben-4': {
        from: 'Reuben Marsh',
        addr: 'bigroym@freemaily.com',
        subject: 'i cant carry your room anymore',
        body: "Sir, I'm sat in me kitchen, only I ain't, I can see the table and I can see the stairs going down through the middle of it, and it's the stairs what's real. Posts is growing down there, eight of them with crowns on and a ninth one coming up black between them, and you're knelt at it with your teeth in it, and it's got your face. I prayed on it nine nights and something was listening right enough, but there ain't enough light left up there to fill a candle, not against this. Reckon there's no door out of it, not for me nor nobody, and I looked. Even so I been busy, I been down the library and I rung folk up in Spain what couldn't understand me, and I found out who he is, the other one, his name and his house and all of it. Right or wrong I wrote to him, I told him where you are and what you're at, so he'd come and stop it. I won't put his name down here in case you ain't met him yet. Same muck as you he is, don't think I took him for any better, I just want the two of you shut in the one room till there ain't none left of either. It's wicked, what you done, and it's wicked, what I done, cos I built it for you, every brick, and I laid that floor dead level. Nobody's going to forgive you, sir, and I ain't asking it for you. God forgive me, though, I'm only a daft old mason, and I can hear you chewing.\nReuben",
      },
    },
  },
  // The desk PC's Calculator (the Ubuntu desktop's own, GNOME Calculator in basic mode). The key
  // faces are symbols set in the component; `keys` are their spoken names, keyed by the
  // engine's key ids. The error lines follow GNOME Calculator's wording.
  calculator: {
    title: 'Calculator',
    keypad: 'Keypad',
    memory: 'Memory',
    history: 'History',
    clearHistory: 'Clear history',
    emptyHistory: 'No calculations yet.',
    errors: {
      divideByZero: 'Division by zero is undefined',
      negativeRoot: 'Negative numbers have no real square root',
      overflow: 'Overflow: the result is too large',
      malformed: 'Malformed expression',
    },
    keys: {
      point: 'Decimal point',
      exp: 'Scientific exponent',
      add: 'Add',
      subtract: 'Subtract',
      multiply: 'Multiply',
      divide: 'Divide',
      open: 'Left parenthesis',
      close: 'Right parenthesis',
      square: 'Square',
      sqrt: 'Square root',
      percent: 'Percent',
      negate: 'Change sign',
      backspace: 'Backspace',
      clear: 'Clear',
      equals: 'Equals',
      mc: 'Memory clear',
      mr: 'Memory recall',
      mplus: 'Memory add',
      mminus: 'Memory subtract',
    },
  },
  settings: {
    title: 'Settings',
    soundTitle: 'Sound',
    musicHint:
      'Sets the title, background and Katabasis music. Calls and sound effects keep their own volume.',
    musicVolume: 'Music volume',
    popupsTitle: 'Pop-ups',
    unveilingHint:
      'The Unveiling shows each maleficium Emptio brings home. Turned off, new relics arrive quietly in the Loculi.',
    showUnveiling: 'Show the Unveiling',
    on: 'On',
    off: 'Off',
    saveTitle: 'Save',
    exportTitle: 'Export save',
    exportHint: 'Copy this text somewhere safe to back up your game or move it to another device.',
    export: 'Generate export',
    copy: 'Copy',
    copied: 'Copied',
    importTitle: 'Import save',
    importHint: 'Paste an exported save to replace your current game. This overwrites everything.',
    importPlaceholder: 'Paste your exported save here…',
    import: 'Import',
    importError: 'That does not look like a valid Panvitium save.',
    resetTitle: 'Hard reset',
    resetHint: 'Erase this game and begin again from nothing. There is no undo.',
    reset: 'Erase everything',
    resetConfirm: 'Erase everything?',
    resetYes: 'Yes, erase',
    cancel: 'Cancel',
    close: 'Close',
  },
  tiers: {
    stellar: 'Stellar',
    excellent: 'Excellent',
    good: 'Good',
    neutral: 'Neutral',
    bad: 'Bad',
    terrible: 'Terrible',
    apocalyptic: 'Apocalyptic',
  },
  sins: {
    // Each Prince also carries the lore surfaced in the Katabasis takeover: an epithet, the Sin's
    // skill name + its derived-multiplier effect, and the per-rank (level-up) effect (03 §1).
    gula: {
      prince: 'Beelzebub',
      latin: 'Gula',
      english: 'Gluttony',
      epithet: 'Lord of the Flies',
      skill: 'Insatiability',
      skillEffect: 'Multiplies your action efficiency by 1 + intensity.',
      levelEffect:
        'Each level removes 20% of the Bad, Terrible and Apocalyptic outcome weight; at level 4, a fifth of it remains.',
    },
    luxuria: {
      prince: 'Asmodeus',
      latin: 'Luxuria',
      english: 'Lust',
      epithet: 'King of the Nine Hells',
      skill: 'Seduction',
      skillEffect: 'Multiplies the reprobate generation rate by 1 + intensity.',
      levelEffect: 'Each level doubles (×2) your Logos action efficiency.',
    },
    avaritia: {
      prince: 'Mammon',
      latin: 'Avaritia',
      english: 'Greed',
      epithet: 'The Hoarder Below',
      skill: 'Golden Hand',
      skillEffect: 'Multiplies the gold gain rate by 1 + intensity.',
      levelEffect: 'Each level adds +12.5% to the gold kept on descent (base 5%).',
    },
    tristitia: {
      prince: 'Leviathan',
      latin: 'Tristitia',
      english: 'Sorrow',
      epithet: 'The Coiled Deep',
      skill: 'Resignation',
      skillEffect: 'Multiplies Logos success and acolyte efficiency by 1 + intensity.',
      levelEffect: 'Each level adds +12.5% to the reprobates kept on descent (base 5%).',
    },
    ira: {
      prince: 'Satan',
      latin: 'Ira',
      english: 'Wrath',
      epithet: 'The Adversary',
      skill: 'Retribution',
      // ADR-038: Retribution kept its invocation half when Decimatio retired. ADR-042: the levels,
      // which doubled Decimatio efficiency, now each grant one acolyte.
      skillEffect: 'Multiplies invocation efficiency by 1 + intensity.',
      levelEffect: 'Each level grants +1 acolyte (base 0).',
    },
    acedia: {
      prince: 'Belphegor',
      latin: 'Acedia',
      english: 'Sloth',
      epithet: 'The Idle Throne',
      skill: 'Procrastination',
      // Sloth re-homed onto the desidia system (ADR-033): the skill lifts Desidia's time-speed,
      // each rank doubles the Desidia cap (base 120).
      skillEffect: 'Multiplies the Desidia time-speed by 1 + intensity.',
      levelEffect: 'Each level doubles your maximum Desidia (base 120).',
    },
    vanagloria: {
      prince: 'Rosier',
      latin: 'Vanagloria',
      english: 'Vainglory',
      epithet: 'The Fair Tongue',
      skill: 'Acclaim',
      skillEffect: 'Multiplies maximum influence by 1 + intensity.',
      levelEffect: 'Each level multiplies your influence gain rate by ×1.33.',
    },
    superbia: {
      prince: 'Lucifer',
      latin: 'Superbia',
      english: 'Pride',
      epithet: 'The Light-Bringer',
      skill: 'Morning Star',
      skillEffect: 'Multiplies the Stellar outcome chance by 1 + intensity.',
      levelEffect:
        'Each level adds +12.5% to the chance each maleficium survives descent (base 5%).',
    },
  },
  altar: {
    intro:
      'The Devotion owed each Prince, and the rank it buys you. Bound sigils show here once they bite.',
    descend: 'Lay upon the altar and descend',
    descendArm: 'Once you descend there is no climbing back. Tap again to commit',
    descendConfirm: 'Descend. No return',
    sigilsNone: 'No sigils bound.',
  },
  katabasis: {
    title: 'Katabasis',
    intro:
      'You lie still; the soul descends to settle its accounts. Hold to pour souls into a Prince or a seal: the longer you hold, the faster they flow. When you are ready, ascend.',
    pool: 'Souls in the pool',
    skill: 'Skill',
    mastered: 'Mastered',
    confirm: 'Ascend. Rise to the world',
    pageSins: 'Cardinal Sins',
    pageSigils: 'The Goetia',
    prev: 'Back',
    next: 'Onward',
    holdOffer: 'Hold to offer',
    holdLock: 'Hold to bind',
    holdUnlock: 'Hold to unbind',
    // The once-per-playthrough warning when the altar sigil is committed with no souls in hand.
    emptyHanded: 'I should not descend empty-handed.',
  },
  sigils: {
    heading: 'The Goetia',
    intro:
      'Bind souls to a seal for a passive boon. Bindings persist through every descent; unbind a seal to reclaim its souls.',
    unbind: 'Unbind',
    unbindAll: 'Unbind all',
    lock: 'Bind',
    unlock: 'Unbind',
    names: {
      5: 'Marbas',
      6: 'Valefor',
      7: 'Aamon',
      11: 'Gusion',
      16: 'Zepar',
      18: 'Bathin',
      20: 'Purson',
      23: 'Aim',
      31: 'Foras',
      32: 'Semet',
      35: 'Marchosias',
      38: 'Halphas',
      40: 'Raum',
      49: 'Crocell',
      60: 'Vapula',
      71: 'Dantalion',
    } as Record<number, string>,
    // Concise effect per seal, authoritative against the economy spreadsheet's "In-game effect"
    // column (Sigils sheet). '\u2191' = raise, '\u2193' = soften. The sim (sigils.ts) implements
    // these exact effects; this is the single source for the Katabasis ledger display.
    // Hard copy rule 1 note: a sigil's magnitude scales with the souls bound to it, so no static
    // number can live in these strings. The number channel is the UI: the ledger renders the LIVE
    // computed magnitude beside the \u2191/\u2193 terminal, which stays to give the direction.
    // Keep every entry ending in its \u2191/\u2193 terminal; never replace the terminal with prose. The one exception is a DORMANT
    // seal (effect kind `inert`, ADR-038): it has no effect and so no magnitude, and its line says so
    // plainly with no terminal.
    descriptions: {
      1: 'Opera negative outcomes \u2193',
      2: 'Indagatio double-output chance \u2191',
      3: 'Profane & anathema find chance \u2191',
      4: 'Tristitia invocation effect \u2191',
      5: 'Indagatio positive outcomes \u2191',
      6: 'Gold gain \u2191',
      7: 'Reprobate generation \u2191',
      8: 'Gula invocation effect \u2191',
      9: 'Influence costs \u2193',
      10: 'Familiar effect \u2191',
      11: 'Influence gain \u2193',
      12: 'Desidia gain \u2191',
      13: SIGIL_DORMANT,
      14: 'Murder \u2192 suicide chance \u2191',
      15: 'Emptio costs \u2193',
      16: 'Invocation costs \u2193',
      17: 'Logos negative outcomes \u2193',
      18: 'Acolyte efficiency \u2191',
      19: 'Desidia drain \u2193',
      20: 'Gold kept on descent \u2191',
      21: SIGIL_DORMANT,
      22: SIGIL_DORMANT,
      23: 'Murder rate \u2191',
      24: 'Indagatio time \u2193',
      25: 'Murder rate \u2191 (flat)',
      26: 'Vanagloria invocation effect \u2191',
      27: 'Suicide rate \u2191',
      28: 'Superbia invocation effect \u2191',
      29: 'Indagatio Stellar chance \u2191',
      30: 'Invoking power \u2191 (flat)',
      31: 'Desidia time acceleration \u2191',
      32: 'Sigil effects \u2191',
      33: 'Maleficia effects \u2191',
      34: 'Luxuria invocation effect \u2191',
      35: 'Maximum influence \u2191',
      36: 'Common maleficia find chance \u2193',
      37: 'Emptio negative outcomes \u2193',
      38: 'Common & rare find chance \u2193',
      39: 'Logos double-output chance \u2191',
      40: SIGIL_DORMANT,
      41: SIGIL_DORMANT,
      42: 'Ira invocation effect \u2191',
      43: 'Suicide rate \u2191 (flat)',
      44: 'Avaritia invocation effect \u2191',
      45: 'Reserve surrender charge \u2193',
      46: 'Indagatio efficiency \u2191',
      47: 'Logos Stellar chance \u2191',
      48: 'Flat gold generation \u2191',
      49: 'Indagatio double-find chance \u2191',
      50: 'Reserve surrender charge \u2193',
      51: 'All Opera negative outcomes \u2193',
      52: 'Acedia invocation effect \u2191',
      53: 'Reprobates kept on descent \u2191',
      54: 'Overall invocation effect \u2191',
      55: 'Invocation costs \u2193',
      56: 'Logos positive outcomes \u2191',
      57: 'Flat reprobate generation \u2191',
      58: 'Indagatio & Emptio efficiency \u2191',
      59: 'Maximum Desidia \u2191',
      60: 'Account income \u2191',
      61: 'Logos efficiency \u2191',
      62: 'Indagatio negative outcomes \u2193',
      63: 'Emptio Stellar chance \u2191',
      64: SIGIL_DORMANT,
      65: 'Invocation costs \u2193, Desidia speed \u2191',
      66: 'Maleficia kept on descent \u2191',
      67: 'All Opera positive outcomes \u2191',
      68: 'Influence gain \u2191',
      69: 'Flat influence generation \u2191',
      70: 'Emptio efficiency \u2191',
      71: 'Logos efficiency \u2191',
      72: 'Emptio positive outcomes \u2191',
    } as Record<number, string>,
  },
  achievements: {
    ledger: 'Achievements',
    intro: 'A tally of what you have done. Sealed entries reveal their name once earned.',
    hiddenName: 'Sealed',
    unlocked: 'Achievement unlocked',
    names: {
      first_stain: 'First Stain',
      first_harvest: 'First Harvest',
      first_descent: 'First Descent',
      first_bargain: 'First Bargain',
      council_convenes: 'The Council Convenes',
      profane_possession: 'Profane Possession',
      anathema: 'Anathema',
      court_of_spires: 'Court of Spires',
      single_minded: 'Single-Minded',
      eight_at_the_table: 'Eight at the Table',
      the_last_rite: 'The Last Rite',
      curator: 'Curator',
      crown_of_hell: 'The Crown of Hell',
      semet: 'Semet',
    } as Record<string, string>,
    descriptions: {
      first_stain: 'Generate your first reprobate.',
      first_harvest: 'Earn your first soul.',
      first_descent: 'Complete your first Katabasis.',
      first_bargain: 'Acquire your first maleficium.',
      council_convenes: 'Reach Level I in every Cardinal Sin.',
      profane_possession: 'Own a profane maleficium.',
      anathema: 'Own an anathema maleficium.',
      court_of_spires: 'Reach 10,000 maximum influence.',
      single_minded: 'Reach Level IV in any one Cardinal Sin.',
      eight_at_the_table: 'Reach Level III in every Cardinal Sin.',
      the_last_rite: 'Turn an old failure into a command.',
      curator: 'Own every maleficium in the catalog.',
      crown_of_hell: 'Reach Level IV in every Cardinal Sin.',
      semet: 'Reveal the Eternal Sin.',
    } as Record<string, string>,
  },
  eternal: {
    // The blacked-out ninth Sin, shown in the Katabasis menu once all eight are mastered.
    herald:
      'Something stands above the eight. It has no name you can read, yet it takes what you give.',
    unknown: '\u2588\u2588\u2588\u2588\u2588',
    complete: 'It knows your name. It was always yours.',
    // Revealed identity.
    name: 'Semet',
    epithet: 'The King of All Sins',
    // The reveal / credits screen.
    revealKicker: 'The name beneath the ink resolves.',
    gloss: 'Semet, "oneself." There was never another prince. There was only you.',
    scoreLabel: 'Time to ascend',
    // Total wall-clock time since this game began, to the reveal (lastTickAt minus startedAt).
    runtimeLabel: 'Time',
    // The Semet screen's one way out: it rises from Katabasis at once (the Anabasis).
    accept: 'Accept',
  },
  sync: {
    title: 'Cloud Archive',
    intro: 'Bind this lifetime to a sigil bearing your name; the work follows you across devices.',
    signOut: 'Sign out',
    signInHint: 'A magic link will be sent to this address.',
    emailLabel: 'Email',
    sendLink: 'Send the link',
    syncNow: 'Sync now',
    syncing: 'Reaching the archive\u2026',
    syncedAt: 'Last synced',
    syncIdle: 'Not yet synced',
    syncError: 'Sync failed',
    dismissError: 'Dismiss',
    conflict: {
      title: 'Two histories diverge',
      intro:
        'The cloud holds a different lifetime than this device. Choose which to keep; the other will be overwritten.',
      thisDevice: 'This device',
      cloud: 'Cloud',
      souls: 'Souls',
      saveVersion: 'Save version',
      lastTickAt: 'Last play',
      keepLocal: 'Keep this device',
      keepServer: 'Use the cloud',
    },
  },
  // The smartphone dialer (design handoff: "The Smartphone, Dialer & Code Input"). Device chrome is
  // mundane/flavour; the real boon/info effects + copy arrive with the outgoing-call engine
  // (docs/PANVITIUM-CALLS-OUT.md), deferred for now, except the outgoing calls in `callOut` below.
  phone: {
    title: 'Phone',
    hotspot: 'The Smartphone',
    addToContacts: 'Add to contacts',
    unrecognized: 'Number does not exist',
    // Result copy keyed by the recognized code id (see `PHONE_CODES` in the sim).
    codes: {
      '666': "you're retarded",
      // The rectory (a one-shot call-out) dialled again after Father Greaves has answered once.
      '982079': 'The rectory line rings out. No one answers.',
    } as Record<string, string>,
    // The incoming-call ("calls-in") system. The structural catalogue (which call is a recording,
    // requirements, the decline markers) lives in apps/web's `calls-in.data.ts`; this owns the
    // English a player reads. `tag` is the caller line shown over the answered plate (the big name is
    // its last `·` segment); `line` is the spoken text and is present only for a future typed
    // (fileless) call; every catalogued call today plays its mp3. Latin choice labels are left
    // untranslated (ADR-020). Canonical content: docs/PANVITIUM-CALLS-IN.md. `title` names the call
    // outside the call stage (the buffs HUD rings).
    callIn: {
      // The hint under a playing recording.
      skip: 'tap to skip',
      // Display names for the buff/debuff fields an effect can touch, used to GENERATE each option's
      // sub-label (see `describeCallInEffects`). Stored lower-case for mid-sentence use; the generator
      // capitalises the sentence and supplies the verbs/connectives (presentation logic, ADR-020).
      fields: {
        goldGainMul: 'gold gain',
        reprobateGenMul: 'reprobate generation',
        influenceGainMul: 'influence gain',
        indagatioEfficiencyMul: 'search efficiency',
        playerEfficiencyMul: 'your efficiency',
        acolyteEfficiencyMul: 'acolyte efficiency',
        influenceRegenRate: 'influence regeneration',
        desidiaGainMul: 'desidia generation',
      } as Record<string, string>,
      // Option labels only; the sub-label under each option is generated from the choice's effects.
      calls: {
        // ── Positive buffs ──
        'the-cycle-turns': {
          title: 'The Cycle Turns',
          tag: 'the line · Gideon Reyes',
          choices: [
            { label: 'Press the advantage' },
            { label: 'Spend it on marketing' },
            { label: 'Let it go' },
          ],
        },
        'eager-hands': {
          title: 'Eager Hands',
          tag: 'the line · an acolyte',
          choices: [
            { label: 'Take the hungry ones' },
            { label: 'Take the frightened ones' },
            { label: 'Let it go' },
          ],
        },
        'a-good-find': {
          title: 'A Good Find',
          tag: 'the line · an acolyte',
          choices: [
            { label: 'Keep digging' },
            { label: 'Sell the rumour' },
            { label: 'Let it go' },
          ],
        },
        'the-discipline-swells': {
          title: 'The Discipline Swells',
          tag: 'the line · Gideon Reyes',
          choices: [
            { label: 'There could be something there…' },
            { label: 'I will apply it to the acolytes' },
            { label: 'Let it go' },
          ],
        },
        'doing-nothing': {
          title: 'Doing Nothing',
          tag: 'the line · Mai',
          choices: [{ label: 'I will join them' }, { label: 'Kill them' }, { label: 'Let it go' }],
        },
        // ── Tradeoff buffs ──
        'the-looting': {
          title: 'The Looting',
          tag: 'the line · Gideon Reyes',
          choices: [{ label: 'Make an example' }, { label: 'Let it go' }],
        },
        'blood-in-the-cage': {
          title: 'Blood in the Cage',
          tag: 'the line · an acolyte',
          choices: [{ label: 'Show me the money' }, { label: 'Let it go' }],
        },
        'the-shipment': {
          title: 'The Shipment',
          tag: 'the line · an acolyte',
          choices: [{ label: 'Flood a place' }, { label: 'Let it go' }],
        },
        'a-name-to-burn': {
          title: 'A Name to Burn',
          tag: 'the line · an acolyte',
          choices: [{ label: 'Always, with everything' }, { label: 'Let it go' }],
        },
        parish: {
          title: 'Parish',
          tag: 'the line · an acolyte',
          choices: [
            { label: 'Work behind the light' },
            { label: 'Patronize' },
            { label: 'Let it go' },
          ],
        },
        ministry: {
          title: 'Ministry',
          tag: 'the line · Mai',
          choices: [
            { label: "Let's push it" },
            { label: 'Let them kill everyone' },
            { label: 'Let it go' },
          ],
        },
        'social-platform': {
          title: 'Social Platform',
          tag: 'the line · Mai',
          choices: [
            { label: 'Keep these retards hooked' },
            { label: 'New features!' },
            { label: 'Let it go' },
          ],
        },
        // ── Lore ──
        'the-ward': {
          title: 'The Ward',
          tag: 'the line · Fr. Emil Stahl',
          choices: [
            // Offered once Father Greaves has written: "Remember Clare, Emil." (Latin left
            // untranslated, ADR-020; `Aemili` is the vocative of Aemilius.) Three seconds of silence
            // follow, then the command; the call ends when `imperium.mp3` does.
            {
              label: 'Memento Claram, Aemili',
              next: { choices: [{ label: '[IMPERIUM]', next: { choices: [] } }] },
            },
            { label: 'Hang up' },
          ],
        },
        'the-journalist': {
          title: 'The Journalist',
          tag: 'the line · Marina Zhao',
          choices: [
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
            { label: 'Literally FUCK YOUR OWN FACE' },
          ],
        },
        succubus: {
          title: 'Succubus',
          tag: 'unknown caller',
          choices: [{ label: 'No, thanks.' }, { label: 'Expello te, succube.' }],
        },
        astiwihad: {
          title: 'Astiwihad',
          tag: 'unknown caller',
          choices: [
            { label: 'No, thanks.' },
            { label: 'Nullam in me potestatem habes, Astiwihad.' },
          ],
        },
        // ── Easter eggs ──
        'tormented-soul': {
          title: 'Tormented Soul',
          tag: 'unknown caller',
          choices: [{ label: 'Hang up' }],
        },
        'ISP-change': {
          title: 'ISP Change',
          tag: 'unknown caller',
          choices: [{ label: 'No, thanks.' }],
        },
      } as Record<string, CallCopy>,
    },
    // The outgoing calls ("calls-out"), placed from the dialer and played on the same call stage. The
    // structural catalogue lives in apps/web's `calls-out.data.ts`; which number reaches which call
    // is the sim's (`CALL_OUTS`). `tag` is the caller line (the big name is its last `·` segment);
    // `line` is the typed fallback the stage writes out until the call's mp3 is recorded, and the
    // script for that recording. Canonical content: docs/PANVITIUM-CALLS-OUT.md.
    callOut: {
      // The call stage's accessible name while an outgoing call is on the line.
      stageLabel: 'Outgoing call',
      calls: {
        // Each `line` is the transcript of its recording (`father_anselm_1` / `_2`), typed out
        // only if the mp3 cannot play.
        'the-rectory': {
          title: 'The Rectory',
          tag: 'the line · 982 079',
          line: 'Father Anselm speaking.',
          choices: [
            {
              label: 'Scratches on a wall, tells you something?',
              next: {
                line: "I take it you're a journalist, I already had my decent share of you long time ago. Let me rest, please.",
                choices: [
                  {
                    label: "Apologies. In case you have more information, here's my email [...]",
                  },
                ],
              },
            },
          ],
        },
      } as Record<string, CallCopy>,
    },
  },
} as const;

export type Strings = typeof strings;
