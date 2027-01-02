# PANVITIUM: INCOMING CALLS CATALOG (calls-in)

Canonical, single-source list of every call you can RECEIVE and the event it opens when answered. One entry per incoming call, fixed format. A call RINGS for a 15 s window during active play only (never offline; the phone is dark during Katabasis, see `06-smartphone-content.md`). Weights and magnitudes are placeholders.

**Implementation status.** The calls-in *front-end* is built: the catalogue lives in `apps/web/src/menus/calls-in.data.ts`, the copy in `strings.phone.callIn.<id>`, selection/eligibility in `apps/web/src/game/callIn.ts`, the arrival scheduler in `useIncomingCall`, and answering raises the "voice in the room" overlay (`SmartphoneCallIn`). The **buff / cost / cull effects are now applied**: answering routes App's `onChoose` to the store's `answerCall`, which hands the chosen option's `-> effects` to the sim's `applyCallEffects` (framework-free, ADR-022, `packages/sim/src/callBuffs.ts`). Timed buffs join `lifetime.callBuffs` and fold into the modifier bundle via `callBuffMultipliers` (decayed each tick like Hand of Glory); one-shot effects (gold cost, reprobate cull/loss, permanent maxInfluence) apply at once. A gold cost (`resource(gold, -N%)`) takes the same N% of liquid gold **and** of the Thesaurus reserve (`lifetime.hoard`), with no surrender charge. **Still pending:** settling the weights, and moving the trigger/draw into the tick (deterministic + offline-correct). The story-flag `setFlag` is built (for the Imperium answer to `the-ward`), as are multi-beat calls and unskippable calls. See "Implementation notes" at the foot of this file for the flags, the cadence/recency settings, and the determinism caveat.

**Out of scope: sigils and Princes.** Sigils and the Princes are never interacted with from earth. They belong to the altar and the descent, not to a phone on a desk. So no call here frames a reward as binding a soul to a sigil, feeding a seal, or giving Devotion to a Prince. The phone speaks only of the mundane vice lines, the invocations, the household and its culling, the search, money, and standing.

* * *

## Selection model

**Cadence (as built).** A call arrives once every **10 minutes** of eligible active play — paced, not random bursts. It rings only while you are in the Studio (it keeps ringing, audibly, behind an open Studio menu); leaving the Studio or letting the 15 s window lapse misses it. A **recency cooldown** keeps the same call from recurring within 5 calls (the scheduler suppresses the last 4 callers from the draw; best-effort — it relaxes the cooldown rather than fall silent if too few calls are eligible).

When an incoming call fires (active play only), the caller is drawn from a weighted bag, all calls inside a same class have the same weight, but some could have requirements stopping them from being eligible. **Only calls whose Requirements are met are eligible**, and once-only calls already received are excluded; the bag is drawn as class buckets whose weights renormalise when a bucket empties (so the splits below hold over whatever is actually eligible):

- **49% a buff call**:
    - **25% a completely positive buff.** Clean upside. You choose which upside, and every option is good. The only way to lose is to let it go.
    - **24% a big tradeoff buff.** A strong buff bought with a real, painful cost. You choose your cost (or which strong-buff-plus-cost), or you let it go.
- **50% a lore call.** Narrative and atmosphere, no mechanical effect. Lore calls can only be received once.
- **1% an easter egg.** A rare collectible, no mechanical reward. Easter egg calls can only be received once.

Every incoming call is an opportunity. You may always take it or let it go, and letting it go (or missing it, or declining) costs nothing. There are no punitive incoming calls: the phone never fines you, only ever offers.

**The choices are based on lore.** A buff is never a bare number. Each call has a diegetic reason it exists (a cull went clean, a vice line is booming, the adversary is making noise you can work behind), and each take-option is the in-fiction shape of that reason. The parentheticals on every choice below are that reason, and they are load-bearing: if a buff cannot be justified from the fiction it does not belong in this catalogue.

**The cull is one for one, and nothing buffs it.** One reprobate equals one soul, fixed. Soul-gain multipliers are forbidden, and so is any multiplier on cull yield, because both would break that identity. Souls enter the game only by culling the corrupted, one soul per reprobate, and no call changes that ratio. So buffs act only on the upstream and the side economies:

A call may also hand you reprobates or money directly. The only place a call grants a soul is by culling a reprobate you already hold, one for one (see `dying-soul`).

**Composition.** Buffs are temporary modifiers and compose multiplicatively with one another and with everything else through the modifier system (ADR-022). All multipliers, durations, costs, ring windows, and thresholds are placeholders; where this file and the code disagree on a number, the code wins.

**Ring window** is always 15 seconds, after which the call is missed (opportunity-only). Walking out of the Studio mid-ring also misses it.

## Entry format

```
### <id>
- Class:       buff-positive | buff-tradeoff | lore | easter-egg
- Weight:      <relative weight in the bag>
- Caller:      <name | Unknown>
- Requirements:     <eligibility predicate and/or seeded cadence>
- Choices:     <Label [req: ...] -> effects>   (always includes a "let it go" that does nothing)
```

Every entry is opportunity-only by the rule above, so no per-entry "on miss" line is needed: missing or declining is always `nothing()`.

The quoted text after a take-option (— "…") is the **player-facing sub-label shown under that option in the UI**. It is not authored separately: it is generated from the option's structured effect by `describeCallInEffects` (`apps/web/src/game/callIn.ts`), with the field nouns from `strings.phone.callIn.fields`. A small multiplier reads as "increases"; a ×2 / ×3 reads as "doubles" / "triples"; a cost is appended as "…, but …". Keep the effect and the sentence in sync — the sentence is derived from the numbers.

* * *

## Positive buffs (clean upside, 45)

### the-cycle-turns

- Class: buff-positive
- Caller: Gideon Reyes
- Requirements: none
- Choices:
    - [Press the advantage] -> buff(goldGainMul, ×1.33, 15 minutes) — "Gold gain increases for 15 minutes"
    - [Spend it on marketing] -> buff(reprobateGenMul, ×1.33, 15 minutes) — "Reprobate generation increases for 15 minutes"
    - [Let it go] -> nothing()

### eager-hands

- Class: buff-positive
- Caller: Acolyte
- Requirements: none
- Choices:
    - [Take the hungry ones] -> buff(reprobateGenMul, ×1.33, 15 minutes) — "Reprobate generation increases for 15 minutes"
    - [Take the frightened ones] -> buff(influenceGainMul, ×1.33, 15 minutes) — "Influence gain increases for 15 minutes"
    - [Let it go] -> nothing()

### a-good-find

- Class: buff-positive
- Caller: Acolyte
- Requirements: none
- Choices:
    - [Keep digging] -> buff(indagatioEfficiencyMul, ×2, 15 minutes) — "Search efficiency doubles for 15 minutes"
    - [Sell the rumour] -> buff(goldGainMul, ×1.25, 15 minutes) — "Gold gain increases for 15 minutes"
    - [Let it go] -> nothing()

### the-discipline-swells

- Class: buff-positive
- Caller: Gideon Reyes
- Requirements: none
- Choices:
    - [There could be something there...] -> buff(playerEfficiencyMul, ×1.33, 15 minutes) — "Your efficiency increases for 15 minutes"
    - [I will apply to the acolytes] -> buff(acolyteEfficiencyMul, ×1.33, 15 minutes) — "Acolyte efficiency increases for 15 minutes"
    - [Let it go] -> nothing()
 
### doing-nothing

- Class: buff-positive
- Caller: Mai
- Requirements: none
    - [I will join them] -> buff(desidiaGainMul, ×3.0, 75 seconds). — "Desidia generation triples for 75 seconds"   (offline progression was retired in ADR-032; this offline buff is re-homed onto the Desidia-generation rate of ADR-034, so it multiplies the Desidia banked while away, and the Desidia invocations generate in play: Blob and Morpheus)
    - [Kill them] -> Kills 10% current reprobates. — "Kills 10% of your reprobates"
    - [Let it go] -> nothing()

* * *

## Tradeoff buffs (a strong buff bought with a real cost, 45)

### the-looting

- Class: buff-tradeoff
- Caller: Gideon Reyes
- Requirements: katabasisCount≥1
- Choices:
    - [Make an example] -> buff(acolyteEfficiencyMul, ×2.0, 15 minutes); resource(influenceRegen, /1.5, 15 minutes) — "Acolyte efficiency doubles for 15 minutes, but influence regeneration drops"
    - [Let it go] -> nothing()

### blood-in-the-cage

- Class: buff-tradeoff
- Caller: Acolyte
- Requirements: none
- Choices:
    - [Show me the money] -> buff(goldGainMul, ×2.0, 15 minutes); resource(reprobates, -10%) — "Gold gain doubles for 15 minutes, but you lose 10% of your reprobates"
    - [Let it go] -> nothing()

### the-shipment

- Class: buff-tradeoff
- Caller: Acolyte
- Requirements: none
- Choices:
    - [Flood a place] -> buff(reprobateGenMul, ×2, 15 minutes); resource(gold, -16.5%) — "Reprobate generation doubles for 15 minutes, but costs a sixth of your gold and reserve"
    - [Let it go] -> nothing()

### a-name-to-burn

- Class: buff-tradeoff
- Caller: Acolyte
- Requirements: flagFCThreatSent=1
- Choices:
    - [Always, with everything] -> resource(gold, -50%); maxInfluence x 1.1 permanently. — "Permanently raises maximum influence by 10%, but costs half your gold and reserve"
    - [Let it go] -> nothing()

### parish

- Class: buff-tradeoff
- Caller: Acolyte
- Requirements: none
    - [Work behind the light] -> buff(reprobateGenMul, ×2.0, 15 minutes); debuff(influenceRegenRate, -50%, 15 minutes). — "Reprobate generation doubles for 15 minutes, but influence regeneration halves"
    - [Patronize] -> buff(reprobateGenMul, ×2.0, 15 minutes); resource(gold, -25%). — "Reprobate generation doubles for 15 minutes, but costs a quarter of your gold and reserve"
    - [Let it go] -> nothing()
 
### ministry

- Class: buff-tradeoff
- Caller: Mai
- Requirements: none
    - [Let's push it] -> buff(influenceRegenRate, ×2.0, 15 minutes); debuff(reprobateGenMul, -50%, 15 minutes). — "Influence regeneration doubles for 15 minutes, but reprobate generation halves"
    - [Let them kill everyone] -> Kills 15% of current reprobates. — "Kills 15% of your reprobates"
    - [Let it go] -> nothing()
 
### social-platform

- Class: buff-tradeoff
- Caller: Mai
- Requirements: none
    - [Keep these retards hooked] -> buff(influenceRegenRate, ×2.0, 15 minutes); debuff(reprobateGenMul, -50%, 15 minutes). — "Influence regeneration doubles for 15 minutes, but reprobate generation halves"
    - [New features!] -> buff(influenceRegenRate, ×2.0, 15 minutes); resource(gold, -25%). — "Influence regeneration doubles for 15 minutes, but costs a quarter of your gold and reserve"
    - [Let it go] -> nothing()

* * *

## Lore (narrative, 9)

### the-ward

- Class: lore
- Caller: Father Emil Stahl
- Requirements: having received both set-up emails: Parish bulletin #2 (`parish-2`, which always follows #1) and Father Emil Stahl's second letter (`fr-stahl-2`). The inbox is a permanent, per-email "received" record (deduped, survives deletion, persists across Katabasis), so each one's presence in the inbox is its "received" flag; the call requires both.
- Setting: Stahl rings from the county hospital, at Maren Holt's side on the palliative ward.
- Unskippable: no part of the call can be cut short, the recording, the silence or `imperium.mp3` (no "tap to skip").
- Choices:
    - [Memento Claram, Aemili] [req: Father Greaves's letter `fr-greaves-1` received, and the Imperium rite unlocked (any Sin at III)] -> three seconds of silence (counted from the pick), then one answer: ("Remember Clare, Emil."; Latin left untranslated, ADR-020)
        - [[IMPERIUM]] -> setFlag(flagMarenDead, 1); `imperium.mp3` plays and the call ends when it does. The secret answer: you remind Stahl of Clare Ashby, the girl whose exorcism he failed (`00-lore-bible.md` §11), and command him while she unmans him. He strangles Maren with his stole and then kills himself. No roll and no cost: it always lands. The flag sends the national news report a minute later and lifts the debuff Smitten (`newsletter-ward`, `05-email-content.md`), whose arrival earns the achievement "The Last Rite". No soul is minted for either of them.
    - [Hang up] -> nothing()
 
### the-journalist

- Class: lore
- Caller: Marina Zhao
- Requirements: katabasisCount≥5 and flagFCThreatSent=1
- Choices:
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
    - [Literally FUCK YOUR OWN FACE] -> nothing()
 
### succubus

- Class: lore
- Caller: Unknown
- Requirements: fausto-1 received and flagFCThreatSent=0
- Choices:
    - [No, thanks.] -> nothing()
    - [Expello te, succube.] -> nothing()
 
### astiwihad

- Class: lore
- Caller: Unknown
- Requirements: flagFCThreatSent=1
- Choices:
    - [No, thanks.] -> nothing()
    - [Nullam in me potestatem habes, Astiwihad.]  -> nothing()

* * *

## Easter eggs (rare collectibles)

### tormented-soul

- Class: easter-egg
- Caller: Unknown
- Requirements: none
- Choices:
    - [Hang up] -> nothing()
 
### ISP-change

- Class: easter-egg
- Caller: Unknown
- Requirements: none
- Choices:
    - [No, thanks.] -> nothing()

* * *

## Implementation notes (flags, settings, peculiarities)

How the built calls-in front-end reconciles with this catalogue. The numbers are placeholders; the behaviour is what currently ships.

**Catalogue parity.** All 18 entries above are wired, each a **recording** — `apps/web/public/assets/panvitium/music/<id>.mp3` (e.g. `the-cycle-turns.mp3`, `succubus.mp3`, `ISP-change.mp3`). There are **no typed calls** in the catalogue: the design prototype's typed lines (`dying-soul`, `fausto-feeler`) are not canonical and were dropped, though the overlay retains a typewriter mode for any future fileless call.

**Settings.**

- **Cadence:** one call per **10 minutes** of eligible active play (`GAP_MS` in `useIncomingCall`).
- **Ring window:** **15 s**, then missed (`RING_WINDOW_MS`).
- **Recency cooldown:** the same call rings at most **once every 5 calls** — the last 4 callers are excluded from the draw (`RECENT_WINDOW = 4`), best-effort (relaxed before it would starve the line).
- **Weights:** class buckets 49 % buff (25 positive / 24 tradeoff) / 50 % lore / 1 % easter egg (`CLASS_WEIGHT`), renormalised over non-empty buckets.

**Where it rings.** Studio only; it keeps ringing (audibly) behind an open Studio menu (PC, Logos, dialer). Tapping the phone answers and takes priority over dialling out. Not in the title, not during Katabasis, not while another call is on the line.

**Flags (as implemented).**

- `katabasisCount` — read from top-level game state (gates `the-looting` ≥1, `the-journalist` ≥5).
- `flagFCThreatSent` — the Fausto branch (`lifetime.flagFCThreatSent`, set when the threat reply to Fausto #2 is sent). `flagFCThreatSent=0` is the friendly branch, `=1` the hostile one, so Succubus (`=0`) and Astiwihad / `a-name-to-burn` / `the-journalist` (`=1`) are mutually exclusive. Succubus additionally requires the first Fausto letter (`fausto-1`) to have arrived, so it never rings before the arc begins — matching Astiwihad, whose `=1` gate already implies that letter was received.
- Emails — `the-ward` is gated on `fr-stahl-2` and `parish-2` both sitting in the inbox (see its entry); inbox membership is the permanent per-email "received" record.
- **Gated options.** A choice may carry its own `requires` (the same predicate as a call's), checked when the call is answered; an unmet option is hidden, and the shown options keep their catalogue index for the effect lookup. Only `the-ward`'s Imperium answer uses it: gated on `fr-greaves-1` and on the Imperium rite being unlocked (`actions: ['imperium']`, the sim's `actionUnlocked`). Stahl can ring before the rite is unlocked (`fr-stahl-2` needs only every Sin at II), and then the answer is not offered.
- **Beats.** A choice may carry a `next` beat: the caller's next recording (`recording`, a file stem in `music/`), or a silence (`silenceSec`, counted from the pick), with its own choices; a beat with no choices ends the call when it does. The store resolves a pick by its catalogue path (the index picked at each beat, e.g. `[0, 0]` for `the-ward`'s [IMPERIUM]). A call's opening recording is `<id>.mp3` unless its row names another (`recording`).
- **Unskippable calls.** A row with `skippable: false` (`the-ward`) ignores taps on the stage and shows no "tap to skip": every recording and silence plays out.
- `setFlag(...)` is built for the permanent top-level story flags (`CallStoryFlag` in `callBuffs.ts`): `flagMarenDead` (the Imperium answer to `the-ward`), persisted at once.

**Once-only.** Lore and easter-egg calls are consumed on **answer** (not on a miss), so a missed once-only call can ring again; an answered one never does. Picking up records the call in the save's permanent `callsAnswered` list (carried across Katabasis), so this holds across reloads and lifetimes too.

**Determinism (ADR-011).** The scheduler draws its arrivals from `Math.random`, **not** the sim's seeded PRNG, so it does not advance the RNG stream. Answering now applies effects, but `applyCallEffects` draws no seeded RNG either (the cull is a deterministic percentage, no per-reprobate roll), so a save's sequence is still identical whether or not a call rang or was answered — only the resources/buffs it granted differ. The remaining determinism work is to move the trigger/draw itself into the tick (deterministic + offline-correct) and persist the recency buffer (ADR-023 additive-optional); the once-only "seen" set is already persisted as `callsAnswered`.
