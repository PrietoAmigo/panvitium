# 04 — Architecture Decision Records

This document captures the architectural decisions taken during the project's lifetime. Each record states the context, the decision, what it costs us, and what we rejected.

**Conventions.**
- `Accepted` — decision is in force and should be relied on.
- `Proposed` — direction agreed, but room remains to revise before code commits.
- `Deferred` — deliberate non-decision; date the conversation, not the resolution.
- `Superseded by ADR-NNN` — kept for history; do not act on.

If any of the records below should be downgraded from `Accepted` to `Proposed`, change the status line; do not delete the record.

**On "the sheet".** Many records cite the economy spreadsheet (`Panvitium_Economy_Template.xlsx`) as
authoritative for numbers. It was retired and removed from the repository on 2027-01-01: the numbers now
live only in the sim's data tables (`packages/sim/src/*.data.ts`, `constants.ts`), which win over any
doc. Read those mentions as history; its last version is in the git history.

---

## ADR-001: Frontend framework — React + TypeScript + Vite

**Status:** Accepted 2026-05-14

**Context.** The game is a single-page browser application with a three-room interactive UI, many menu panels, and a tick loop driving frequent state updates. The math surface (stacking sigil, sin, invocation, maleficium, and reprobate-subtype modifiers converging on single resource values) is where the project is most likely to regress under continuous tuning. A type system is not a nice-to-have on that surface.

**Decision.** React 18 + TypeScript (strict mode) + Vite as the dev/build toolchain.

**Consequences.**
- Mature ecosystem for menu components, animation, forms, accessibility.
- Vite's HMR keeps iteration fast even with large modifier graphs.
- Bundle size is acceptable for this scale; tree-shaking handled by Vite.
- TypeScript strictness will catch most modifier-math bugs at compile time.
- Re-render cost requires care for high-frequency counters — see ADR-003.

**Alternatives considered.**
- Svelte: smaller bundles, faster reactivity, but smaller game-adjacent ecosystem and less material for a solo developer to lean on.
- Solid: closer to bare metal, but the ecosystem and hiring surface are thin.
- Plain JS + Canvas: rejected — wastes the menu surface, which is the bulk of the UI.

---

## ADR-002: Room rendering — DOM-first, sprite-layer composition

**Status:** Accepted 2026-05-14 (rendering detail amended by ADR-021, 2026-05-22)

**Context.** Each room (Studio, Altar room, Invocation Room) is composed from many small sprite layers — decor, fixtures, active-invocation silhouettes, mood overlays (the red glow of *Panvitium* on the Studio window). Rooms are mostly static backgrounds with discrete click regions and modest per-layer animation needs (candle flicker, fireplace, silhouette idle loops).

**Decision.** Render rooms as a stack of positioned `<div>`s and `<img>`s, organized through a scene-graph abstraction (`Room` → `Layer[]`, each layer has position, z-index, click region, optional animation). PixiJS reserved as an explicit escape hatch if a future requirement (particles, hundreds of layers, frame-synchronized animation) demands it. **The rendering detail (pixelation strategy, asset resolution) is amended by ADR-021 — see that record for the current pipeline; this ADR retains the DOM-first scene-graph framework.**

**Consequences.**
- Fast iteration; layers are inspectable in browser DevTools.
- React handles click and hover natively; no bridge between Canvas and React menus.
- CSS keyframes cover candle flicker, fireplace crackle, *Panvitium* overlay pulses.
- The scene-graph abstraction means a future renderer swap touches one module, not every room.
- Performance ceiling is lower than Canvas — at hundreds of animated layers we would feel it. We are not near that ceiling.

**Alternatives considered.**
- PixiJS from day 1: rejected for now — adds setup cost and a React/Canvas bridge before we know we need the headroom.
- Phaser: rejected — the game-engine framing fights React's component model for the menu surface.
- Single PNG per room: rejected — user requirement is many small composable sprite layers.

**Amendment (ADR-021, 2026-05-22).** The `image-rendering: pixelated` decision and the implicit "sprite layers at *native pixel size*" framing are amended by ADR-021. Pixelation is now baked into high-resolution source assets via the GIMP recipe, layers are stored at a high base resolution (~1280×720), and rendering uses default/auto image rendering rather than `pixelated`. The DOM-first, positioned-layer, scene-graph composition described above is otherwise unchanged and remains in force.

---

## ADR-003: Client state management — Zustand

**Status:** Accepted 2026-05-14

**Context.** A 10 Hz tick loop writes to global game state. Many components subscribe to slices of that state — resource bars, panel contents, active-invocation rendering. React Context re-renders all subscribers on any change; that is the wrong shape for this access pattern.

**Decision.** Zustand for the global game store. Selector-based subscriptions so each component only re-renders on the slice it reads. UI-only state (open menus, hover, modals) stays in local component state.

**Consequences.**
- Tiny bundle, no boilerplate, idiomatic with React.
- Per-second tick writes do not cascade through unrelated components.
- Store is plain serializable JS, friendly to save/load.
- Immer can be added later if mutation patterns get unwieldy.

**Alternatives considered.**
- Redux Toolkit: overkill for one developer at this scale.
- React Context: wrong re-render shape for the tick loop.
- Jotai: atomic state model is a poor fit for a cohesive game-state object.
- MobX: mutable reactivity is harder to serialize cleanly.

---

## ADR-004: Tick loop — fixed-timestep RAF with accumulator

**Status:** Accepted 2026-05-14

**Context.** Toggles consume resources per second, action timers tick down, counters accumulate, and the player can background the tab or close the laptop and come back hours later. The loop must be deterministic, must survive tab throttling, and must compute offline progression on load.

**Decision.** A single `requestAnimationFrame` driver. Internal logical tick is 100 ms (10 Hz). An accumulator captures wall-clock delta and flushes whole ticks per frame, so a slow or backgrounded tab catches up correctly. Offline progression is computed on load as the same tick function called once with `delta = (Date.now() − lastSaveAt) / 1000` seconds, capped to a sane maximum.

**Consequences.**
- Deterministic: same inputs produce same outputs across machines.
- The offline-gain code path is the same as the online one — no duplicate logic to drift.
- 10 Hz is invisible to the player for accumulating counters and cheap for the CPU.
- Tick function must remain pure with respect to the store (no DOM access, no `Math.random` outside seeded RNG — see ADR-011).

**Alternatives considered.**
- `setInterval`: drifts; pauses or throttles in background tabs.
- Real-time wall-clock polling: loses the elegance of "online tick = offline tick."
- Variable timestep: introduces nondeterminism, complicates the test surface.

**Amendment (2026-06-01) — offline progression is uncapped.** The "capped to a sane maximum" clause is superseded: offline progression now accrues for the *full* elapsed wall-clock, however long the absence. The original cap existed so a long absence couldn't fast-forward unbounded time and warp the economy; in practice every offline term is safe under an unbounded delta *except one*. Income and the reprobate pools are linear in time; the apex `eᵗ` ramps (Panvitium, Aurevora) self-dispel via their `Number.isFinite` guards; Astiwihad's mass-suicide uses the geometric integration `1 − (1 − p)^Δt`, saturating at 1. The sole term that is exponential in time is the **Acedia time-compound bonus** `BASE^(offlineMinutes × L²)`. It is therefore the only thing now bounded: its `offlineMinutes` input saturates at the former seven-day cap (`ACEDIA_COMPOUND_CAP_SECONDS` in `apps/web/src/game/session.ts`), so the sloth bonus holds at its previous maximum while real time accrues without limit beyond it. The "online tick = offline tick" property, and the determinism and purity consequences above, are unchanged. (The earlier seven-day cap and the welcome-back recap's `capped` flag are removed.)

---

## ADR-005: Big-number arithmetic — break_infinity.js

**Status:** Accepted 2026-05-14

**Context.** Hard-spec numbers reach 8 billion (the Eternal Sin reveal threshold). Under stacking sigil bindings, sin skill multipliers, and the exponential growth of *Panvitium* gold cost, intermediate values can exceed `Number.MAX_SAFE_INTEGER` (9.007 × 10¹⁵). The systems doc explicitly anticipates this.

**Decision.** All gameplay resource values (souls, gold, influence, Devotion totals, sigil-bound counts, intermediate scaling factors) stored and computed as `Decimal` from break_infinity.js. Naturally-bounded integer counts (reprobate counts by subtype, acolytes, invocation counts) stay as plain `number`. A thin `BigNum` helper module wraps the most-used operations so the rest of the codebase doesn't read `a.add(b).mul(c)` everywhere.

**Consequences.**
- Operator-call syntax replaces infix arithmetic — discipline required, the helper module reduces friction.
- Arithmetic is 10× to 100× slower than native — negligible at our tick budget but worth knowing.
- Serialization needs explicit `toJSON` / `fromJSON` helpers in the save format.
- Range is effectively unbounded for any value this game will ever generate.

**Alternatives considered.**
- Plain `number`: rejected — design floor crosses MAX_SAFE_INTEGER once modifier stacking starts.
- BigInt: rejected — no fractional support; idle games need fractions for rates and multipliers.
- decimal.js: heavier; arbitrary precision we don't need.
- break_eternity.js: supports 10↑↑308; overkill — we are nowhere near needing it.

---

## ADR-006: Persistence — local-first, cloud-synced

**Status:** Accepted 2026-05-14

**Context.** Multi-user accounts are confirmed in phase 1. The game must still work offline as a first-class case — latency on every action would ruin the feel, and players will be on planes, trains, and patchy hotel Wi-Fi.

**Decision.** Game state writes to `localStorage` on every save event (debounced, every 10–30 seconds and on significant state changes). Logged-in users additionally push the save to the server on the same cadence and on `beforeunload` via `navigator.sendBeacon`. The server stores the latest accepted save plus a rolling history of the last ten accepted versions for recovery.

**Consequences.**
- The game is fully playable signed-out and offline.
- Cloud-save is a backup and cross-device feature, not a runtime dependency.
- Network failure never blocks gameplay.
- localStorage version field drives forward migration on load and rejection of unknown future versions (see ADR-023 for the evolution policy).
- Save blob size budget: 100 KB compressed is the hard ceiling; alert if approached.

**Alternatives considered.**
- Server-authoritative: kills offline play, raises latency on every action, complicates anti-cheat without solving it.
- Local-only: rejected by user requirement (accounts confirmed).
- IndexedDB: overkill for save sizes well under 100 KB.

---

## ADR-007: Backend stack — Node + Fastify + TypeScript

**Status:** Accepted 2026-05-14

**Context.** The backend serves accounts, authentication, save sync, and eventually leaderboards. Solo developer ergonomics matter — one language across the stack reduces context-switching cost.

**Decision.** Node 22 LTS + Fastify + TypeScript. Save schema and game-state types live in a shared workspace package consumed by both client and server, so the wire format is checked at compile time on both ends.

**Consequences.**
- One language across the codebase; shared types prevent drift.
- Fastify is fast, has built-in JSON schema validation via Ajv, and a mature plugin ecosystem.
- Small container footprint; trivial to deploy.
- Shares the same test runner (Vitest) as the frontend.

**Alternatives considered.**
- FastAPI / Python: language split costs more than it saves for one developer.
- Go: faster runtime, but no shared types with the frontend and slower iteration on schema changes.
- Hono: newer, smaller community.
- Express: slower; less ergonomic with TypeScript.

---

## ADR-008: Database — PostgreSQL 16

**Status:** Accepted 2026-05-14

**Context.** We need durable storage for users, sessions, save blobs, save history, and eventually leaderboard records and audit trails. Save blobs are opaque JSON; user records are relational.

**Decision.** PostgreSQL 16 in its own container. Schema-light approach: relational tables for users / sessions / metadata, JSONB columns for save blobs. Drizzle ORM for type-safe queries; raw SQL where Drizzle adds friction. Redis deferred until rate-limiting or session caching is a measured hotspot.

**Consequences.**
- Boring, reliable, well-understood; the right kind of choice for the data layer.
- JSONB columns absorb save-format evolution without DDL churn.
- Full SQL available for future leaderboard queries, analytics, replay tools.
- One stateful service to back up and restore (see ADR-018).

**Alternatives considered.**
- SQLite: multi-user/multi-process write contention complicates the story.
- MongoDB: no benefit at this shape; loses SQL.
- MySQL/MariaDB: acceptable, but PostgreSQL is stronger on JSON.

---

## ADR-009: Authentication — email magic links + Discord OAuth

**Status:** Accepted 2026-05-14

**Context.** The target audience (r/incremental_games) overlaps heavily with Discord. Password storage is a liability with non-trivial security surface. Signup friction directly affects whether players opt into accounts at all.

**Decision.** Two login paths: (a) email magic links (one-time signed tokens sent via Resend or self-hosted SMTP), (b) Discord OAuth. Sessions via signed HTTP-only `Secure` cookies with `SameSite=Lax`. No password hashes stored. Account recovery via the email on file.

**Consequences.**
- No password column means no password breach to suffer or disclose.
- Signup is one email or one Discord click.
- Cookie auth is simpler than JWT for a browser SPA — no token refresh dance, no localStorage exposure.
- Edge case: a player who loses access to their email is locked out; recovery flow needs design before launch.

**Alternatives considered.**
- Password + email: rejected — security surface not worth it for a game.
- Auth0 / Clerk: rejected — cost and vendor lock-in for a feature we can ship in a few hundred lines.
- Discord-only OAuth: rejected — excludes the non-Discord segment of the audience.

---

## ADR-010: Save synchronization — client-authoritative with monotonic-version conflict resolution

**Status:** Accepted 2026-05-14

**Context.** Cloud-save must not silently overwrite a player's progress when they play on a second device, when a flaky connection rolls a stale save back, or when the server crashes mid-write.

**Decision.** Each save carries `{ schemaVersion, saveVersion, lastTickAt, deviceId }`. The client submits a save with the current `saveVersion`. The server accepts only if the stored `saveVersion` is less than or equal to the submitted one. On rejection, the client receives the server's save and prompts the player with a chooser showing both summaries (in-game time, souls, sin levels). The server retains the last ten accepted saves per user for recovery.

**Consequences.**
- No silent overwrites; multi-device play is supported but the player is in the loop on divergence.
- Server crashes mid-write are recoverable from the version-history table.
- Client must handle the "your local save is older" UX gracefully.
- The chooser UI is its own design problem — design before exposing multi-device.

**Alternatives considered.**
- Server-authoritative: kills offline, raises latency, doesn't solve cheating.
- Last-write-wins: loses player progress without their knowledge.
- CRDT-style merge: too complex for a save with heavily derived state.

---

## ADR-011: Anti-tampering posture — minimal now, structured for later

**Status:** Accepted 2026-05-14

**Context.** Idle games are trivially client-cheatable. With no public leaderboards in scope yet, the cost of cheating is low. But the design (Eternal Sin → potential future Ladder) telegraphs that leaderboards are eventually coming, and ladder integrity is far harder to retrofit.

**Decision.** Phase 1: the server validates that incoming saves carry a monotonically increasing `lastTickAt`, that the wall-clock delta between submissions is plausible (no fake offline-progression of years), and that the schemaVersion is one the server recognizes. Save blobs are HMAC-signed by the server on storage so out-of-band edits are detectable on next load. Game RNG uses a seeded PRNG keyed to the save, so a replay validator can be added later without breaking determinism.

**Consequences.**
- The save format is forward-compatible with server-side replay validation.
- We do not ship a paranoid client (obfuscation, integrity checks) — the audience is technical and hostile UX would land badly.
- Public leaderboards are off-limits in this state. Do not expose one until replay validation lands.
- Determinism requirement falls on every randomized system from day 1 — RNG is injected, not global.

**Alternatives considered.**
- Full server-side simulation: extremely expensive; correct answer for a competitive ladder, wrong answer for phase 1.
- Obfuscated client: false security; antagonizes modders for no real gain.
- Nothing at all: leaves a structural hole that gets expensive to fix later.

---

## ADR-012: Testing — Vitest + Playwright

**Status:** Accepted 2026-05-14

**Context.** The game's correctness lives in math: probability tier normalization, sigil binding curves, the 180^X devotion ladder, the skill intensity formula, exponential *Panvitium* cost, offline gain integration, per-tier modifier composition. Math is exactly what regresses under continuous tuning, and tuning is what we will do most.

**Decision.** Vitest for unit tests against the pure-functional game-math package (`packages/sim`). Playwright for end-to-end: a full Katabasis, save/refresh, cloud-sync roundtrip, two-device divergence-and-chooser. CI runs unit tests on every push; e2e tests on PRs to `main` and on release tags.

**Consequences.**
- Tuning numbers is safe — every coefficient change runs through the suite.
- New sigils / opera get a one-time test pinning their math.
- The e2e suite catches save-format regressions before they hit users.
- `packages/sim` must remain framework-free so unit tests don't drag in React.

**Alternatives considered.**
- Jest: slower with TypeScript; Vitest aligns with the Vite toolchain.
- No tests: idle games eat you alive once the modifier graph grows.
- Only e2e: too slow to catch math regressions during a tuning session.

---

## ADR-013: Asset pipeline — Aseprite, per-room sprite layers

**Status:** Superseded by ADR-021 (2026-05-22)

> **Superseded by ADR-021.** Kept for history. The art direction has moved from authored pixel-art to *degraded-photoreal* source assets, and Aseprite is no longer the authoring tool (see ADR-021 and `01-vision-and-core-loop.md`, "Visual and tonal identity"). The per-room layer + JSON-manifest model described below survives in ADR-021; the pixel-art authoring assumptions do not. Do not act on this record's tool choice.

**Context.** Rooms are composed from many small sprite layers (confirmed phase-1 requirement). Layers need to be editable independently — a different artist or pass might touch the candelabra without touching the fireplace.

**Decision.** Aseprite (`.aseprite`) as authoring source, committed to the repo. Each room is a directory of layer PNGs at native pixel size, exported alongside a per-room JSON manifest defining position, z-order, click region, and any animation frames. Build step runs `oxipng` and emits the room manifests into `apps/web/public/rooms/`.

**Consequences.**
- Each sprite editable in isolation; non-overlapping art tasks parallelizable.
- Animation is per-layer (a flickering candle is a layer with frames); the manifest carries the animation metadata.
- The manifest is the single source of room layout — code does not hardcode positions.
- Sprite atlases deferred until layer count warrants the build complexity.

**Alternatives considered.**
- Single PNG per room: rejected by user.
- Sprite atlases from day 1: premature optimization at the current layer count.
- SVG: wrong aesthetic.

---

## ADR-014: Audio — Howler.js, stubbed now, populated later

**Status:** Accepted 2026-05-14

**Context.** Audio is half the feel of an idle game and should not be deferred to launch, but no audio direction has been set yet. The cost of deferring is having no slot for it in the architecture; the cost of starting now is wasted iterations on the wrong direction.

**Decision.** Reserve Howler.js as the audio library. Implement a thin `audio.play(event)` API stub from day 1, called at every architecturally significant moment (Katabasis, tier outcomes, *Panvitium* activation, invocation summon, maleficium acquisition). The stub does nothing until files exist.

**Consequences.**
- Audio events are wired throughout the codebase before there's any audio, so populating audio later is a content task, not a refactor.
- Visual direction can solidify before audio direction is locked.
- Swapping libraries later is a one-wrapper change.

**Alternatives considered.**
- Web Audio API direct: too low-level for the surface we need.
- Tone.js: overkill; we want playback, not synthesis.
- Defer entirely: leaves a structural hole.

---

## ADR-015: Repository layout — monorepo, pnpm workspaces

**Status:** Accepted 2026-05-14

**Context.** Solo developer; frontend, backend, shared types, and a pure-functional game-math package. Cross-cutting changes (save format evolution, shared type adjustments) are routine.

**Decision.** Single repository, pnpm workspaces:
- `apps/web` — React frontend.
- `apps/api` — Fastify backend.
- `packages/shared` — wire-format types, save schema, version migrations.
- `packages/sim` — pure-functional game math, framework-free, consumed by `apps/web` and exercised directly by tests.

**Consequences.**
- Cross-cutting changes land in one PR.
- Shared types prevent client/server drift.
- `packages/sim` is the testable core — most regressions are caught there before they reach the UI.
- pnpm is fast and disk-efficient.

**Alternatives considered.**
- Polyrepo: coordination cost not worth it for one developer.
- npm/yarn workspaces: slower.
- Nx / Turborepo: overkill at this size.

---

## ADR-016: Deployment — Docker Compose on own VPS, Caddy reverse proxy

**Status:** Accepted 2026-05-14

**Context.** Own VPS confirmed in phase 1. Traffic at launch is expected to be modest (low thousands of concurrent users at most). Operational simplicity matters more than scale headroom.

**Decision.** Single `docker-compose.prod.yml` on a single VPS (Hetzner CX22 class as a starting target). Services: `web` (Nginx serving the static SPA build), `api` (Fastify backend), `postgres`, `caddy` (HTTPS reverse proxy with automatic Let's Encrypt). Production env vars in a `.env.prod` file managed out-of-band; never committed.

**Consequences.**
- One machine, one compose file, one operator (the developer).
- HTTPS is automatic; certificates renew themselves.
- Horizontal scaling is a future problem, not a setup problem — when needed, split `postgres` out and put the app behind a load balancer.
- Caddy's small config means less to debug at 3 a.m.

**Alternatives considered.**
- Kubernetes: rejected at this scale.
- Traefik: acceptable, more configuration.
- Nginx as the reverse proxy: acceptable, but Caddy's auto-HTTPS is the killer feature.
- Managed PaaS (Fly.io, Railway): rejected — VPS confirmed.

---

## ADR-017: CI/CD — GitHub Actions → GHCR → webhook deploy

**Status:** Accepted 2026-05-14

**Context.** Automation needed but not enterprise-grade infrastructure. Solo developer; no review gates; deployment cadence will be irregular.

**Decision.** GitHub Actions on push to `main`: lint, typecheck, unit tests, build container images for `web` and `api`, push to GHCR (GitHub Container Registry). A small webhook receiver on the VPS pulls and redeploys via `docker compose pull && docker compose up -d` on a `release` branch update or a versioned tag. `main` does not auto-deploy to production; the release branch is the production gate.

**Consequences.**
- Free CI for public repos; cheap for private.
- GHCR avoids Docker Hub's pull-rate issues.
- Webhook receiver is ~30 lines and can be replaced with `watchtower` if it gets fiddly.
- Manual release gate prevents accidental `main` → production.

**Alternatives considered.**
- GitLab CI: acceptable, no migration reason today.
- CircleCI: paid; no value-add at this scale.
- Manual `rsync` deploys: works but the rebuild surface becomes inconsistent.

---

## ADR-018: Backups — nightly Postgres dump to S3-compatible storage

**Status:** Accepted 2026-05-14

**Context.** User saves are irreplaceable progress. VPS disks fail. Provider snapshots are tied to the provider account and are not sufficient on their own.

**Decision.** Nightly `pg_dump` from the `postgres` container, encrypted client-side with `age`, uploaded to Backblaze B2 (or Cloudflare R2). 30-day retention. Weekly restore test on a staging container that ingests the most recent dump and runs a smoke query.

**Consequences.**
- Worst-case data loss is 24 hours.
- "Backups never worked" — the otherwise-invisible failure mode — is caught weekly.
- B2/R2 cost at this volume is single-digit USD monthly.
- Encryption keys are out-of-band; losing them loses the backups.

**Alternatives considered.**
- VPS-provider snapshots only: belt-but-not-braces; tied to one account.
- No backups: negligent for user data.
- WAL streaming to a hot standby: premature at this scale.

---

## ADR-019: Observability — Dozzle, uptime monitor, PostHog later

**Status:** Accepted 2026-05-14

**Context.** Need to know when things break and have enough log access to debug when they do. Full SRE tooling (Grafana / Loki / Prometheus) is more than we need at this scale.

**Decision.** Dozzle as a long-running container exposing live container logs over an authenticated endpoint. External uptime monitoring via UptimeRobot free tier (HTTPS check every 5 minutes against the SPA and the API health endpoint). Self-hosted PostHog for product analytics when player-behavior questions become tactical. Error tracking (Sentry or equivalent) deferred until error volume justifies it.

**Consequences.**
- Logs available immediately when something is wrong.
- Outage alerts arrive within ~10 minutes of a real outage.
- No third-party analytics scripts on the player's browser until self-hosted PostHog ships.
- No GDPR / cookie-banner overhead until that point.

**Alternatives considered.**
- Grafana + Loki + Prometheus: overkill at this stage.
- Google Analytics: privacy concerns; defeated by ad-blockers; self-hosted PostHog is the better fit.
- No observability: untenable past the first real outage.

---

## ADR-020: Localization — English-only at launch, structure-aware

**Status:** Accepted 2026-05-14

**Context.** The grimoire-baroque tone depends on tight word choice — Latin terms, ecclesiastical cadence, careful flavour text. Translation is its own essay and is not in scope for launch. But hardcoded strings make later localization a refactor.

**Decision.** English-only at launch. All player-facing strings live in a single `packages/shared/strings.ts` module from day 1, keyed not concatenated. Latin terms (*Opera*, *Logos*, *Panvitium*, *Vitium Compositum*, etc.) stay untranslated regardless of locale — they are the product's voice. No i18n framework yet.

**Consequences.**
- Adding a translation later means populating one module per locale, not refactoring.
- Copy edits stay in one file.
- Translators eventually need significant tone guidance — the Latin stays Latin.
- No bundle size cost from an i18n library we don't use.

**Alternatives considered.**
- Hardcoded strings in JSX: refactor-hostile once we want translations.
- i18next from day 1: premature.
- Never localize: closes a door for no benefit.

---

## ADR-021: Visual direction — degraded-photoreal source assets, GIMP pipeline

**Status:** Accepted 2026-05-22 (supersedes ADR-013; amends ADR-002)

**Context.** The visual identity has pivoted from authored pixel-art ("pixelart grimoire-baroque") to *lo-fi grimoire-baroque* — photographic and rendered source imagery passed through a uniform light-pixelation and colour-degradation pass, in the lineage of PS1-era and analog horror (the cursed-CD-ROM look). See `01-vision-and-core-loop.md`, "Visual and tonal identity." This invalidates the core assumption of ADR-013 (Aseprite as a pixel-art authoring source) and the rendering detail of ADR-002 (`image-rendering: pixelated` over native-resolution sprites). The room-as-layered-scene model from both ADRs is unaffected and retained.

**Decision.**
- **Source.** Room and prop imagery originates as photographs, 3D renders, or generated images — not hand-drawn pixels.
- **Composition.** Each room remains a stack of separable layers (decor, fixtures, active-invocation silhouettes, mood overlays), composited in GIMP and exported as PNG layers plus the per-room JSON manifest defined in ADR-013 (position, z-order, click region, animation frames). The manifest / layer / click-region model is retained wholesale; only the authoring tool and the asset nature change.
- **Degradation recipe (GIMP).** Every visual element — backgrounds, props, character and invocation sprites, and UI surfaces — passes through one identical recipe: GIMP *Pixelize* (Filters → Blur → Pixelize) at a fixed block size, then colour-depth reduction (Image → Mode → Indexed at a fixed palette size, or Colors → Posterize), then a fixed warm/dark grade. The recipe parameters are a single project-wide constant set, recorded once the first room is built (see open items).
- **Resolution.** Author and store at a high base (~1280×720) with the pixelation baked into the asset. Integer scaling is no longer load-bearing; the scene displays near 1:1.
- **Rendering.** `image-rendering: pixelated` is dropped — the pixelation is a property of the asset, not of runtime upscaling. Default/auto image rendering applies (amends ADR-002).

**Consequences.**
- The single-recipe rule is the load-bearing constraint: uniform fidelity across every element is what makes the look intentional. Mismatched fidelity (sharp background under a coarse sprite) reads as a bug — exactly the flaw in the early composited mockups.
- GIMP replaces Aseprite as the authoring tool; the `.aseprite` source-of-truth is dropped. The `oxipng` export and the per-room manifest build step survive.
- High-resolution PNG layers are heavier than native-res pixel sprites; the per-room asset-size budget grows, though still trivial at three rooms.
- Because the recipe is a fixed constant set, re-grading the whole game is a one-pass batch operation, not a re-draw — a GIMP script-fu / batch step can re-apply it across all layers.
- Sprite atlases remain deferred (as in ADR-013).

**Alternatives considered.**
- *Authored pixel-art (ADR-013, now superseded):* rejected — not resourcing a pixel artist, and the authored-pixel look was not the desired identity.
- *Photo-to-true-low-res indexed art:* rejected — over-converts; loses the soft degraded-photo feel in favour of crisp pixel clusters.
- *Straight photoreal, no degradation:* rejected — contradicts the lo-fi grimoire identity and the store positioning in `01-vision`.

---

## ADR-022: Modifier engine — single composition point for all derived multipliers

**Status:** Accepted 2026-05-27 (retroactively documented after implementation)

**Context.** Many independent sources affect many independent targets. Sin levels feed player efficiency and influence rate. Sin skills (intensity ∝ ln(devotion)²) feed gold rate, max influence, per-category efficiency, and tier-weight shifts. Equipped maleficia feed gold rate, influence rate, max influence, and tier-weight zeroing. Sigil bindings feed nearly every modifier dimension at some intensity. Acolytes and invocations will feed efficiency. Reprobate subtypes feed several rates (positive and negative). There is no realistic future where this graph gets simpler.

If each consumer (tick loop, action engine, probability resolver) reads sources directly, every new source means editing every consumer; every consumer drifts away from every other; and the test surface grows as the product of sources × consumers. The only design that survives is one composition point that every consumer reads from.

**Decision.** A single function, `computeModifiers(state: GameState): Modifiers`, in `packages/sim/src/modifiers.ts`, assembles the `Modifiers` bundle from every source. Consumers (the tick loop, `startAction`, `resolveAction`, future systems) consume only the bundle.

**The bundle shape grows over time.** Each field is a single scalar multiplier or a small structured value (e.g. `TierModifiers` for per-tier weights). New sources slot in as additional terms folded into existing fields, or new fields when a new dimension lands. The bundle is immutable per-call (functional return).

**Composition rule.** All effects compose multiplicatively unless a target's nature demands otherwise (e.g. tier-weight modifiers are multiplicative per-tier, but `Mark of Cain` zeroes Apocalyptic outright — a "lock" that overrides further multipliers). The default is `out *= source.contribution`; deviations are explicit and commented.

**Skill→effect coupling.** A Sin skill that "increases X" multiplies X by `1 + intensity`. A skill that "decreases X" multiplies X by `1 / (1 + intensity)`, which is asymptotic to 0 and never negative. This convention is fixed across the project; per-skill coefficients (the divisor inside `intensity`, per-Sin overrides) are tunable in the spreadsheet.

**Discipline.** No system reads `state.devotion` or `state.lifetime.maleficia` to derive a multiplier directly — that derivation must live in `computeModifiers`. Consumers are read-only with respect to the bundle. A test pinning `NEUTRAL_MODIFIERS` (all fields at 1, empty tier mul) guards against accidental dependency on a specific source.

**Consequences.**
- Adding a new source is a one-line change: `result.someField *= sourceContribution`. Adding a new dimension is a new field on `Modifiers` plus its initial value in `NEUTRAL_MODIFIERS`.
- Tests pin per-source contributions in isolation (e.g. "Leviathan 180 → logosEfficiencyMul ≈ 5.1253") and per-target composition (e.g. "Avaritia 180 + Thirty Pieces of Silver → goldRateMul ≈ 15.376").
- The bundle is recomputed each tick. Cost is negligible at our budget (a handful of multiplications and one log per Sin).
- The bundle is **derived**, not persisted. The save format stores sources (Devotion, sigil bindings, equipped maleficia, etc.); the bundle is rebuilt on load.
- A consumer that wants only one field (e.g. `playerEfficiency(state)`) gets a thin helper that calls the engine and reads the field; this preserves the discipline that the bundle is the source of truth.

**Alternatives considered.**
- *Distribute the math across each consumer.* Rejected. Drift is the entire problem this ADR exists to solve.
- *Event-driven recomputation on state change.* Rejected. The tick loop is already the right cadence; on-change adds complexity for no measurable saving.
- *Per-source registries with a runtime composition step.* Rejected at this size — a single function is more honest and more debuggable; we can move to a registry pattern later if the source list ever exceeds ~50 distinct contributions.
- *Encode the bundle in the save.* Rejected. Storing derived data invites desynchronization between sources and effect; rebuilding on load is cheap and removes the entire class of bugs.

---

## ADR-023: Save schema evolution policy

**Status:** Accepted 2026-05-27

**Context.** The save schema (`packages/shared/src/save/state-schema.ts`) will evolve over the project's lifetime. Some changes are additive (a new optional field on `ActionTimer` for Emptio's target maleficium); some are breaking (a renamed field, a type change, a removed field, a non-optional addition). We need a clear rule for when each kind requires what.

Without a policy, ad-hoc decisions accumulate: a developer adds a non-optional field without a migration; a player's old save fails to load; the developer scrambles to write a migration retroactively under load. The cost of a written policy is one paragraph; the cost of skipping it is one bad night per user-base outage.

**Decision.**

**Additive optional fields do not bump `schemaVersion`.** A new optional field on an existing object is parsed cleanly by Zod from old saves (the field is simply absent), and TypeScript's `exactOptionalPropertyTypes` is honoured at the de/serialiser by *conditionally* including the field in the output object only when defined (never assigning `undefined` to the key). Example: adding `ActionTimer.target?: string` for the Emptio purchase target — old saves without a target field load as if `target` is absent; new saves with a target round-trip correctly. **No version bump.**

**The following changes DO require a `schemaVersion` bump and a migration file:**
- Renaming a field.
- Removing a field.
- Changing a field's type (string → number, string → enum, etc.).
- Adding a non-optional field.
- Changing the shape of a nested object (e.g. converting `maleficia: string[]` to `maleficia: Record<string, number>`).
- Tightening a Zod validator in a way that would reject previously-valid saves.

**Migration file layout.** Migrations live in `packages/shared/src/save/migrations/` as `v{from}-to-v{to}.ts`. Each exports a single function `migrate(input: SerializedGameStateVFrom): SerializedGameStateVTo`. A migration is pure, deterministic, and has its own unit test. The save-load path calls migrations in order until the input matches the current version. A save whose `schemaVersion` is *higher* than the runtime's current version is rejected with a user-visible message ("save is from a newer version of the game"); a save with an unknown lower version is rejected the same way.

**Versioning started at v1; the current schema is v3.** Two real migrations are registered in `packages/shared/src/save/migrations/` and applied in sequence by the load path (`migrate.ts`), each with its own unit test (`migrate.test.ts`): **v1→v2** collapses the removed reprobate subtypes (summing the per-subtype counts into one integer) and drops the conversion pool / cursed-subtype field (ADR-024); **v2→v3** carries the retired per-business save onto the Mercatus system — crediting 25% of each owned business's build cost as gold, fizzling the in-flight build queue, and dropping the legacy fields (ADR-025). The original `_noop.ts` placeholder has been removed now that real migrations exercise the harness.

**Consequences.**
- Most schema changes (adding new game systems, new state fields for new dynamics like reprobate accrual pools) are additive-optional and need no migration. The team's velocity stays high.
- Breaking changes are explicit, locally-scoped, and tested. A v1-to-v2 migration is a self-contained PR.
- The de/serializer becomes slightly more verbose because of the conditional-spread rule for optional fields, but the verbosity is local to one file and follows a single recipe.
- A regression suite of "old save loads cleanly" can be built by checking sample saves from each prior version into the repo and running the load path on them.
- A future "the save format is so different we can't migrate" decision (an apocalyptic rewrite) is explicitly *not* in scope here. If it happens, that becomes its own ADR superseding this one.

**Alternatives considered.**
- *Bump schemaVersion on every change.* Rejected — too much ceremony for additive-optional changes; migrations become trivial-but-numerous and lose meaning.
- *Never migrate; tolerate old saves with absent-field fallbacks in code.* Rejected — works for additive changes but accumulates implicit-defaults everywhere and breaks any rename or shape change. The policy here covers both worlds (the easy cases stay easy; the hard cases get explicit attention).
- *Use a "tolerant Zod schema" that accepts any superset.* Rejected — undermines the integrity check we need on the server side, where a malformed save should be flagged not silently coerced.

---

## ADR-024: Reprobates are a single pool — subtypes and the Vitium conversion mechanic removed

**Status.** Accepted [2026-06-07].

**Context.** The original design (03 §3) split reprobates into eight Sin-themed subtypes plus an
unconverted default, with a *conversion* mechanic that turned unconverted reprobates into subtypes
at a rate driven by Vitium Mercatura businesses and Vitium Compositum ceremonies. Each subtype
carried two effects: a per-Sin Vitium-gold boost and a secondary global-rate penalty
(offline/suicide/murder/generation/efficiency/gold/influence). This coupling reached into nearly
every sim module (`dynamics`, `modifiers`, `businesses`, `compositum`, `sigils`, `apex`,
`katabasis`), the save schema, and the web UI. In play it added bookkeeping and surface area without
proportionate depth, and it made the Vitium Mercatura / Vitium Compositum economies harder to reason
about and rebalance.

**Decision.** Collapse reprobates to a single undifferentiated pool. `lifetime.reprobates` becomes
one integer. Remove the `ReprobateSubtype` type, `SUBTYPE_OF_SIN`, the conversion pool,
`biasedSubtype`/`conversionBiasMul`, the eight per-subtype rate penalties, and the per-Sin
Vitium-gold boost. Re-anchor murder from a per-Choleric rate to a per-capita rate on the whole
population. Pogrom culls the pool (no target); Defixio curses the pool (no subtype). Vitium Mercatura
businesses become gold + generation only; the three ceremonies whose sole effect was conversion or a
subtype penalty (Outrage Cycle, Vegas, Crusade) are kept as compile-green stubs pending the Vitium
rework; subtype/conversion-keyed sigils and Specunitas are neutralized to an `inert` effect with
their catalog IDs preserved. The persisted shape changes (record → integer, two field removals), so
per ADR-023 this is a breaking change: bump `schemaVersion` 1 → 2 with a migration
(`migrations/v1-to-v2.ts`) that sums the old per-subtype counts into one integer, drops
`conversionPool`, and strips `defixio.target`.

**Consequences.**
- Large one-time churn (a root type change touches every consumer), but a markedly smaller and more
  legible model afterward. Net −55 tests as the subtype/conversion/penalty specs retire.
- Vitium Mercatura and Vitium Compositum need a redesign of the dimension conversion used to fill;
  that is deliberately separated into follow-up slices (the economy spreadsheet is authoritative for
  composition). Three ceremonies and a set of sigils sit inert in the meantime, flagged in the README.
- This is the project's first real save migration — a worked example of the ADR-023 breaking-change
  path (version bump + a self-contained, tested migration).

**Alternatives considered.**
- *Keep subtypes, simplify only the penalties.* Rejected — the conversion mechanic and per-Sin gold
  boost were the load-bearing coupling; trimming penalties alone leaves the complexity in place.
- *Keep the subtype field but always use one bucket.* Rejected — a half-measure that preserves the
  record shape (and its serialization/migration cost) while delivering none of the simplification.

---

## ADR-025: Vitium Mercatura → the Mercatus system + the Foedera coupling

**Status.** Accepted [2026-06-12]; **superseded by ADR-030** [2026-07-03] — the Mercatus system
and the Foedera revenue coupling are removed in favour of the Faeneratio loop (the Vitium
Compositum decisions referenced here stand). Implements `vm-vc-redesign-spec.md`; the §1.5 clause
table was amended in session before implementation (the amended values below were authoritative
and mirrored on the `Vitium Mercatura` sheet).

**Context.** The legacy *Vitium Mercatura* was a 32-business catalog (eight Sins × four tiers) with
a build queue and flat per-business gold/generation emitters. After ADR-024 removed subtypes and the
conversion mechanic, what remained added bookkeeping without depth: income was flat and decoupled
from the population the game is about, build timers were dead time, and the two *Vitium* systems
(Mercatura, Compositum) no longer coupled at all — conversion had been their only bridge.

**Decision.** Replace the business system entirely with the **Mercatus** system: eight trades,
exactly one per Cardinal Sin, each a single integer **depth** `d ≥ 0`. Deepening is an instant gold
purchase (`investCost = floor(C0 × r^d)` on the trade's own cost curve; cap `10 × sinLevel`);
divesting refunds the Globals shutdown-recovery fraction (0.25, Vine #45 still applies) of the
**closed-form** cumulative cost — derived, never stored. Revenue is **demand-driven**
(`spendPerCapita × reprobates × (1 − e^(−a·d))`), composed at the exact tick site the legacy
`businessGoldPerSecond` held (`× vitiumMercaturaOutputMul × goldRateMul`); generation contributes
`genPerDepth × d` to the pool. On Katabasis all trades auto-divest into gold **before** the
remaining-gold roll. **Foedera** couple the two systems:
`tier = min(floor(min member depth / 10), 4)`; an active ceremony's per-second upkeep takes
`× (1 − 0.125 × tier)` on its **computed** cost (so Panvitium's eᵗ ramp is discounted — the
late-game payoff), and each member Sin's trade revenue takes `× (1 + 0.05 × tier)`, stacking
multiplicatively across active ceremonies sharing a Sin; a per-ceremony `foedusOptOut` flag
defaults all-on. Each trade carries one **signature clause** (§1.5 as amended): Gulae take ×1.25;
Luxuriae generation ×1.25; Avaritiae each depth bargains the next 0.5% cheaper (compounding —
effective ratio `r × 0.995`, refunds on the same basis); Tristitiae / Irae +0.825% per depth on the
suicide / murder rate multipliers; Acediae revenue exempt from the offline efficiency factor plus
+0.825% per depth on the offline gain rate; Vanagloriae +0.25% of **effective** max influence as
flat influence/s per full 10 depths (stepped); Superbiae depths ×1.25 dearer, its take and breeding
×1.33. Per ADR-023 the field removals (`businesses`, `buildQueue`) bump `schemaVersion` 2 → 3 with
a migration (`migrations/v2-to-v3.ts`): credit 25% of each owned business's frozen legacy build
cost as gold, fizzle the build queue without refund (matching the only prior teardown semantics),
drop both fields, and seed `mercatusDepths` by omission.

**Consequences.**

- Income now rides the population curve — no population, no take — which is the design point: the
  trades earn from the living damned, so growing and preserving reprobates matters to the economy.
- The Foedera give every ceremony a structural role even where its sheet effect is still a
  placeholder, and create the deep-trades-cheap-rituals late game intentionally.
- The 32 business name strings, the build-queue UI tab, and `startBuild`/`advanceBuilds`/
  `shutdownBusiness` retire; the email triggers re-key from owned-business counts to total depth.
- **Deliberately not done here ("Slice 3"):** the Vitium Compositum roster / effects rework. The
  sheet's canonical roster is nine ceremonies; the code still carries the four subtype-era pairs
  (*Outrage Cycle* effectless, *Loan Shark Op* / *No-babies Movement* / *Ethnocentric Revolt* with
  placeholder effects), and Vegas / Crusade have flat placeholder costs and incomes where the sheet
  specifies percentage-of-income semantics. Tracked in the README backlog.
- The 16 sigils neutralized to `inert` by ADR-024 now have natural retarget destinations (depths,
  penetration, Foedus tiers); the orphaned-sigils pass is unblocked. Tracked in the README backlog.
  *(Resolved by ADR-029 [2026-06-12]: the revised Sigils sheet re-specified all 72; no sigil is
  inert anymore.)*

**Alternatives considered.**

- *Keep the catalog, re-tune the emitters.* Rejected — flat emitters stay decoupled from the
  population and the conversion-shaped hole between the two Vitium systems stays open.
- *Per-business penetration curves.* Rejected — 32 curves to tune against the sheet instead of
  eight; the per-Sin clause table delivers the same flavour variety at an eighth of the surface.

---

## ADR-026: Player offline efficiency — wired at 0.5×, with resume clock reconciliation

**Status.** Accepted [2026-06-12]. Amends the resume semantics described in ADR-004 (whose uncap
amendment stands unchanged).

**Context.** Globals row 8 ("Player base offline efficiency", 0.5×) has been on the sheet from the
start but never had a code counterpart — offline catch-up accrued at full rate. The Mercatus
Acediae signature clause (ADR-025) exempts that trade's revenue from "the ×0.5 offline efficiency
factor", which requires the factor to exist; the spreadsheet wins on numbers, so the gap is a
parity bug, not a choice to preserve. Separately, `tick` advances `lastTickAt` by the (scaled)
delta it consumed, so any offline scaling ≠ 1 desynchronized the logical clock from wall-clock:
harmlessly eating the overshoot when scaling > 1 (the Acedia compound), but **double-counting** the
unconsumed span on every reload at scaling < 1 — free gains, had the 0.5 shipped without the fix.

**Decision.** `resumeGame` scales the offline catch-up by `PLAYER_OFFLINE_EFFICIENCY = 0.5`,
composed with `offlineTimeMul` (Procrastination, Dolce Far Niente, Lemure, Mercatus Acediae's
per-depth lift) and the Acedia level compound exactly as before, and passes the factor to the tick
as a dependency (`offlineEfficiency`) so the Mercatus Acediae trade's revenue alone is divided back
to full wall-clock rate. After the catch-up tick, `lastTickAt` is reconciled to `now`: a resume, by
definition, catches the player up to the present, whatever the gains were scaled by.

**Consequences.**

- A global balance change: offline progression now runs at the half-rate base the spreadsheet
  always specified. Flagged for playtest.
- The latent clock bug is fixed in both directions and pinned in the session tests.
- Online ticks pass no `offlineEfficiency`, so live play and the per-second readouts are untouched.

---

## ADR-027: Vitium Compositum — the canonical nine, with percentage ceremonies *(superseded by ADR-031: the lesser ceremonies and the percentage machinery are retired; Panvitium alone survives)*

**Status.** Accepted [2026-06-12]. Implements the "Slice 3" rework registered as an open item by
ADR-025, per the revised economy template.

**Context.** After ADR-024 removed subtypes and conversion, four ceremonies survived only as
placeholders (*Outrage Cycle* effectless; *Loan Shark Op* / *No-babies Movement* / *Ethnocentric
Revolt* with improvised effects), and Vegas / Crusade carried flat placeholder costs and incomes
where the sheet had always intended percentage-of-income semantics. The revised template fixes the
canonical roster at nine and specifies every cost, output, and effect.

**Decision.** The four subtype-era pairs are **deleted from the catalog**; `advanceToggles`'
unknown-id path drops their ids from old saves without billing them (no migration needed — the
field shapes are unchanged, so no schema bump per ADR-023). The five subtype-era plumbing fields
(`flatGenerationPerSecond`, `flatBaseSuicideRatePerSecond`, `flatBaseMurderRatePerSecond`,
`populationGeneration`, `deathFractionPerSecond`) and their helpers are removed with them. The
pair ceremonies take their sheet effects as **multiplicative rate boosts** folded into the
modifier bundle: Bacchanal ×1.1 generation, Doom Gathering ×1.1 suicide, Enraging Broadcast ×1.1
murder, each while active; Charity's upkeep gains its missing 100 gold/s leg (100 g + 25 i → 200
g/s); Dolce Far Niente and Gala stand as coded. **Vegas and Crusade become percentage ceremonies**:
each second Vegas pays 50% of the current gold gain rate (in gold) and yields 1% of that rate as
influence; Crusade pays 50% of the current influence gain rate (in influence) and yields 1000%
(×10) of that rate as gold. The percentage base is computed by the tick **without any
percentage-VC outputs** — Vegas and Crusade can never feed each other or themselves — and passed
into `advanceToggles` (upkeep) and the income lines (output, riding `vitiumCompositumOutputMul`
and the resource rate multipliers like any ceremony income). The HUD's `perSecondRates` mirrors
the same composition.

**Consequences.**

- The roster, costs, outputs, and effects now match the sheet row for row; the VM sheet's Foedus
  opt-out flag table shrinks to nine with it.
- Old saves with retired ids self-heal on the first tick (dropped, unbilled, durations cleared).
- A late-game loop emerges by design: deep trades feed gold gain → Vegas converts a slice to
  influence → Crusade converts influence gain back to gold at ×10 — but since each measures the
  PRE-percentage base, the loop cannot compound on itself.
- The Foedera (ADR-025) apply unchanged: the percentage upkeeps take the per-tier discount on
  their computed per-second cost, exactly like Panvitium's ramp.

**Alternatives considered.**

- *Keep the four with re-imagined effects.* Rejected — the sheet is canonical and lists nine; the
  retired pairs' niches (gold income, murder/suicide pressure, birth suppression) are all covered
  by the survivors or the Mercatus clauses.
- *Percentage base measured post-output (self-referential).* Rejected — a fixed point that
  compounds Vegas→Crusade→Vegas would be the dominant strategy and numerically fragile.

---

## ADR-028: The Sins remap — skills and per-level effects per the revised template

**Status.** Accepted [2026-06-12]. Implements the Sins & Devotion sheet (rev 2026-06-12).

**Context.** The original mapping grew organically: Gula levels doubled player efficiency while
its skill damped two negative tiers; Tristitia's skill drove Logos efficiency AND the suicide
rate, with a per-level suicide doubling on top; Ira's skill drove Decimatio while its levels fed a
×1.33 acolyte+invocation ladder. The revised sheet redraws the whole table.

**Decision.** Per the sheet: **Gula** — the Insatiability SKILL (intensity) lifts player
efficiency; each LEVEL strips a quarter of the negative tiers' weight (Bad / Terrible /
Apocalyptic ×(1 − 0.25·L), level 4 → no negative outcomes; the freed mass renormalizes).
**Luxuria** — ×2 Logos efficiency per level (Seduction skill keeps generation). **Ira** — ×2
Decimatio efficiency per level; the Retribution SKILL moves to invocation efficiency.
**Tristitia** — the Resignation SKILL moves to acolyte efficiency; both old suicide couplings
(skill lift and 2×-per-level) are removed — the despair channel is the Mercatus Tristitiae
signature clause (ADR-025). Avaritia / Acedia / Vanagloria / Superbia stand as already coded
(slice 1 set Vanagloria ×1.33 and the per-second Acedia compound). The ×1.33
`IRA_ACOLYTE_INVOCATION_PER_LEVEL` ladder is deleted.

**Consequences.**

- Action efficiency now splits cleanly: Gula's skill is the global throttle; Luxuria / Ira levels
  are the category throttles — and since cost-outcome / time modes scale costs with efficiency,
  Logos rites get pricier exactly as they get stronger.
- Acolytes and invocations each gain a dedicated, continuously-scaling Sin skill instead of
  sharing one Ira ladder.
- Suicide pressure no longer comes free with Tristitia Devotion; it must be bought through trade
  depth (the clause), Doom Gathering, or the suicide sigils/maleficia.
- Negative-outcome protection is a level milestone (a Katabasis goal), not a passive intensity
  curve — and at Gula 4 the Opera cannot roll Bad, Terrible, or Apocalyptic at all.

**Alternatives considered.** Keeping the suicide couplings alongside the new mapping — rejected:
the sheet lists neither, and double-dipping despair (Devotion AND depth) would undercut the
Mercatus clause as the deliberate price of that flavour.

---

## ADR-029: The 72-sigil respecification

**Status.** Accepted [2026-06-12]. Implements the revised Sigils sheet (economy retune slice 5)
and resolves the orphaned-sigils pass left open by ADR-024.

**Context.** ADR-024 neutralized 16 subtype/conversion-keyed sigils to `inert`, and the surviving
catalog carried near-uniform placeholder coefficients (0.001) with several effects parked on
improvised targets. The revised template specifies every one of the 72: effect, curve (√ default,
log where noted), and per-sigil coefficient (√ rows mostly 1e-4; Paimon 5e-5, Foras 2.5e-5; log
rows 0.001–3), with √/log strengths reading as percentage increases/decreases and "(flat)" rows as
flat amounts.

**Decision.** The catalog is rewritten wholesale from the sheet — all 72 defs, no `inert` kind
left. The 16 dead sigils revive on their sheet effects; the notable re-targets: Sitri #12 →
a dedicated **Vitium Mercatura GENERATION multiplier** (revenue stays on `vitiumMercaturaOutputMul`
— Plutus/Vapula no longer leak into breeding); Gusion #11 + Naberius #24 → a **VC ceremony-EFFECT
multiplier** scaling the rate boosts ×(1 + boost × mul), incomes excluded; Orias #59 → a **VC
influence-output multiplier** (the gold side keeps Zagan #61); Leraie #14 → **murder-triggers-
suicide** (rate-level: suicides/s += chance × murders/s; the old murder-gold kind is retired);
Eligos #15 → offline influence and Forneus #30 → invoking power (log 0.5), swapping their old
roles; **Crocell #49 ⇄ Furcas #50** swap (double-find ⇄ divestment refund, Furcas composing with
Vine); Amy #58 → a CURSED multi-field decrease on Indagatio AND Emptio efficiency; Glasya #25 /
Sabnock #43 / Ose #57 → flat murder / suicide / generation channels through the modifier bundle.
New mechanics: **duplicate-output** sigils (Agares #2 Indagatio, Malphas #39 Logos, Focalor #41
Decimatio — one roll per resolution, only positive tiers duplicate); **Marax #21** speeds offline
action-timer advancement (a tick dep from `resumeGame`); **Foras #31** extends the Acedia-compound
accrual window; **Zepar #16** multiplies offline reprobate generation (threaded
tick→`applyReprobateDynamics`); **Bael #1 / Balam #51 / Amdusias #67** act on whole tier groups;
**Gaap #33** inflates the bonus part of the maleficia sigil-enhancer stack (`1 + (raw − 1) ×
(1 + gaap)`, read against the raw stack); **Semet #32** becomes the sigil-effect scaler — every
OTHER sigil's strength is multiplied by `(1 + semet)`, with Semet's own strength read against the
Gaap-inflated maleficia stack, so neither feeds itself.

**Consequences.**

- No catalog entry is inert; the ADR-024 open item closes. Save shapes are untouched (bindings are
  id-keyed souls), so per ADR-023 no schema bump is needed — old bindings simply wake up with the
  sheet effects.
- The duplicate-output roll deliberately skips negative tiers: the curse never doubles a
  catastrophe. The mirrored design risk (doubling an Apocalyptic) was judged un-fun rather than
  interesting.
- Gaap's reach is the maleficia→sigil ENHANCER stack only (Solomon's Ring et al.), not every
  maleficia constant in the game — the narrow reading is well-defined and acyclic; widening it is
  a future decision if the sheet ever demands it.
- Purson #20 / Camio #53 / Cimejes #66 settle the three Katabasis carry-over rolls on log curves
  with coefficient 1 (flat percentage points at the roll).

**Alternatives considered.** Keeping `inert` as a kind for future retirements — rejected; an empty
catalog state should be expressed by deleting the def, not by a dead enum member. A self-inclusive
Semet (fixed-point) — rejected as numerically fragile for no design gain.

---

## ADR-030: Mercatus removed — the Faeneratio loop under Depraedatio; the Foedus re-anchored to the hoard

**Status.** Accepted [2026-07-03]. Implements the approved *Depraedatio gold rework* spec;
supersedes ADR-025 as the gold-obtaining half of *Depraedatio* (the overarching system and panel
name remain **Depraedatio**; only the internals change). *Partly superseded by ADR-037
[2026-09-29]: the Mutuum loan book, the Syngraphae tree, the Peculium / liquidation bonus and the
Foedus are retired; the Thesaurus survives.*

**Context.** The eight per-Sin Mercatūs (ADR-025) delivered the population coupling but at the
price of eight parallel depth curves, eight signature clauses reaching into four unrelated
systems (suicide, murder, offline gain, influence), a per-Sin Foedus tier, and a wide sheet
surface — a lot of bookkeeping for what was in play a single decision ("deepen the best trade").
The clauses also made the trades load-bearing for pressure channels (despair, violence, sloth)
that ceremonies, maleficia, and sigils already serve.

**Decision.** Remove the Mercatus system entirely (`mercatus.ts`, `foedera.ts`, the depth state,
the clauses, the per-Sin Foedus revenue coupling) and replace it with a single Avaritia-centric
gold loop in three parts, all unlocking at Avaritia level 1:

- **Mutuum** (the loan book): passive income `MUTUUM_PER_CAPITA × mutuumPerCapitaMul ×
  reprobates` — no principal, no decision; the income floor and the population coupling (the
  ADR-025 design point survives).
- **Thesaurus** (the hoard): `lifetime.hoard` (BigNum, additive-optional). Instant floored
  deposits; interest `FENUS_RATE × fenusRateMul × hoard` paid into *liquid* gold; withdrawal
  returns only `THESAURUS_RECOVERY (0.25) × thesaurusRecoveryMul`, capped at 0.9 effective. At
  `enterKatabasis` the hoard liquidates **in full** (×1.25 with *faeneratio-4*) before the
  remaining-gold roll, and the hoard's value at descent is stamped (`hoardAtDescent`,
  additive-optional, survives a mid-descent reload) for the Peculium floor at commit. The
  miser's trap is intentional: interest rides the locked principal, so spending liquid gold is
  never punished, and Katabasis is the horizon that keeps full-recycle exponential growth bounded.
- **Syngraphae** (the contracts): `lifetime.syngraphae` (string[], additive-optional), twelve
  nodes in three linear branches (Usura / Faeneratio / Custodia), bought with **burned** gold,
  gated on Avaritia levels and branch order, reset at commit (kept readable through the frozen
  menu so commit can apply *custodia-4*). Catalog in `syngraphae.data.ts`; folds in
  `computeModifiers` (ADR-022). The four mechanism nodes: **Anatocismus** (half of each interest
  payment auto-deposits, split AFTER all multipliers; the HUD shows the liquid half), **Escheat**
  (+1 gold/murder, +0.5/suicide, minted per applied death at the dynamics drain via two additive
  bundle fields), the *faeneratio-4* liquidation ×1.25, and **Peculium** (kept gold floored at
  10% of `hoardAtDescent`; Erinyes zeroes gold and wins — pinned in tests).

Modifier bundle (ADR-022): `vitiumMercaturaOutputMul` **renames** to `faenerationOutputMul`,
scaling the SUM of Mutuum income and Thesaurus interest at the tick's gold line (Plutus and
Vapula #60 fold there unchanged in magnitude); `fenusRateMul`, `mutuumPerCapitaMul`,
`thesaurusRecoveryMul`, `escheatGoldPerMurder`, `escheatGoldPerSuicide` are added
(default-neutral); `vitiumMercaturaGenerationMul` and the four signature-clause couplings are
removed; the *custodia-2* hoard-milestone bonus folds into `goldRateMul` directly (derived, never
persisted). `baseGainRates` includes the two new terms exactly as it included Mercatus revenue,
so Vegas / Crusade measure them (ADR-027 semantics unchanged).

The **Foedus** survives on its upkeep side only, re-anchored to the hoard: one **global** tier —
`0` below `T0` (placeholder 10,000), else `min(floor(log10(hoard/T0)) + 1, 4)` — discounting
every non-opted-out ceremony's **computed** per-second cost by `1 − 0.125 × tier` (Panvitium's eᵗ
ramp included; the late-game payoff survives). The revenue side is gone.

Per ADR-023 the `mercatusDepths` removal is a breaking change: `schemaVersion` **4 → 5** with
`migrations/v4-to-v5.ts` — each trade is credited its divest value (25% of the closed-form
cumulative cost, with the Avaritiae compounding ratio `1.6 × 0.995` and the Superbiae ×1.25
frozen inside the migration file), the field drops, and `hoard` / `syngraphae` seed by omission.

**Consequences.**

- The Mercatus `genPerDepth × d` reprobate-generation channel disappears and **nothing replaces
  it by default** — population-proportional growth stays Bacchanal's exclusive niche; if the
  sheet wants compensation it raises the base generation constants. Flagged for the sheet owner.
- The signature-clause niches that fed other systems (Tristitiae suicide, Irae murder, Acediae
  offline exemption + per-depth lift, Vanagloriae flat influence) retire with the clauses; their
  pressure sources remain available via ceremonies, maleficia, and sigils. The tick's
  `offlineEfficiency` dep (the Acediae exemption plumbing) is removed — every income term now
  takes the ADR-026 0.5× base uniformly.
- **Sitri #12** (`vitiumMercaturaGenerationMul`) is orphaned: per ADR-029's pattern its catalog
  def is deleted (no `inert` kind; the seal keeps its number/name in strings and binding is
  harmless). Not silently re-pinned — a per-sigil sheet decision. **Vine #45** and **Furcas #50**
  re-pin from the Mercatus divest fraction to `thesaurusRecoveryMul` (the same "recovery" niche,
  unchanged magnitude, raw-enhancer scope preserved). **Plutus** / **Vapula #60** follow the
  `faenerationOutputMul` rename with descriptions in the lending voice.
- The rework opens natural retarget surfaces for future orphaned-sigil passes: hoard size, the
  Fenus rate, the Mutuum take, Syngraphae costs, the Foedus thresholds.
- Email triggers re-key: the per-Sin depth-gated newsletters move to the Sin levels that gated
  those depths; the finance beat (*markets*) keys to the hoard's first Foedus decade.
- The `Vitium Mercatura` sheet needs a Faeneratio block (`MUTUUM_PER_CAPITA` 0.05/s,
  `FENUS_RATE` 0.0005/s, recovery 0.25 / cap 0.9, `T0` 10,000, the twelve node costs and
  magnitudes, the Escheat coefficients, the Anatocismus split 0.5, the Peculium floor 0.10, the
  liquidation bonus 1.25, the custodia-2 step/cap): the code carries the approved spec's
  placeholders until the sheet settles them, and the sheet wins once it does.

**Alternatives considered.** *Interest on liquid gold* — rejected: pure passivity, and it
punishes spending (the design wants the lock-vs-liquid tension, not a tax on acting). *A pure
upgrade tree with flat income* — rejected: loses the population coupling that makes growing and
preserving reprobates matter to the economy.

---

## ADR-031: The gating rebalance, numeric contract copy, and the Vitium Compositum retirement

**Status.** Accepted [2026-07-04]. Amends ADR-030 (the Faeneratio gates) and supersedes the
ceremony half of ADR-025/ADR-027 (the lesser Vitium Compositum ceremonies). Its Panvitium survivor (the
toggle engine, the scroll's fourth rite) is superseded by ADR-039.

**Context.** Playtesting feedback on the Depraedatio gold rework: the Avaritia-I gate put the
whole gold loop behind the first Devotion offering, the Syngraphae effect copy read as riddles
("the counting house releases more of what it holds" — more *how much*?), and the Vitium
Compositum roster had shrunk in practice to a Panvitium delivery vehicle — eight ceremonies of
bookkeeping (incomes, rate boosts, ADR-027 percentage semantics, an effect-multiplier sigil
channel) around one ritual that actually matters.

**Decision.** Three coupled changes:

1. **The gating rebalance.** Every Faeneratio gate moves one level down: the old Avaritia-I
   unlock on Mutuum / Thesaurus becomes no gate at all (`faenerationUnlocked` deleted — the loan
   book and the vault are open from the first tick), and the Syngraphae node gates shift from
   I–IV to **0–III** (each branch's first node is ungated; the chain then gates at Avaritia
   I / II / III). Costs are unchanged.
2. **Numeric contract copy.** Every Syngrapha effect line leads with its number
   ("Withdrawal recovery ×1.6 — 25% becomes 40%", "+2% gold gain per decade of hoard above
   1,000, capped at +20%"); the grim register survives in the clauses, not in place of the
   magnitudes.
3. **The Vitium Compositum retirement.** The eight lesser ceremonies (Bacchanal, Charity, Gala,
   Doom Gathering, Enraging Broadcast, Dolce Far Niente, Vegas, Crusade) are removed wholesale —
   the catalog is **Panvitium alone**. With them go: the ceremony gold/influence incomes and the
   flat generation channel; the three rate-boost channels (generation / suicide / murder); Dolce's
   offline-gain boost; the ADR-027 percentage-of-income machinery (`GainRates`, the percent
   cost/output legs, the tick's base-gain-rate plumbing); and the three ceremony modifier-bundle
   fields (`vitiumCompositumOutputMul`, `vitiumCompositumInfluenceOutputMul`,
   `vitiumCompositumEffectMul`). The toggle engine survives in the shape Panvitium needs
   (Sin-gated activation, per-second cost with the eᵗ ramp, the Foedus upkeep discount,
   auto-deactivation, unknown-id self-healing for old saves — no schema bump per ADR-023, since
   `activeToggles` is a plain string list and retired ids drop unbilled on the first tick).
   **Panvitium moves to the Logos scroll** (since renamed the Chthonic Logos) as its sealed fourth rite: gated visually exactly like
   the other temptations (redacted Latin name/maxim + the "Requires Every Sin III" label), with a
   two-press Unleash confirm; the Depraedatio panel drops its Compositum tab and carries only
   Thesaurus / Syngraphae.

**Consequences.**

- Four more sigils are orphaned per ADR-029's no-`inert` pattern (defs deleted, ids/names kept in
  strings, binding harmless): **Gusion #11** and **Naberius #24** (the ceremony-effect channel),
  **Orias #59** (ceremony influence output), **Zagan #61** (ceremony gold output). Each re-pin
  needs a per-sigil sheet decision; they join Sitri #12 on the orphan list.
- The despair/violence/breeding pressure the pair ceremonies carried (Doom Gathering, Enraging
  Broadcast, Bacchanal) now rests entirely on maleficia, invocations, and sigils; Dolce's
  offline-gain niche rests on Procrastination, Lemure, and the offline sigils. If the sheet wants
  ceremony-shaped pressure back, that is a new-content decision, not a revert.
- The `Vitium Compositum` sheet reduces to Panvitium's row (costs, growth base, rate base) plus
  the Foedus opt-out flag; the Vegas/Crusade percentage rows retire with ADR-027's machinery.
- Gold and influence lose their ceremony income legs; the gold line is now
  `(base + Faeneratio + flat) × goldRateMul` and influence is purely proportional + flat sources.
- Acolyte help on ceremonies (a doc-level promise never implemented in code) is dropped from the
  docs rather than carried as dead text.

**Alternatives considered.** *Keeping the ceremonies but pruning their effects* — rejected: the
bookkeeping (upkeep pairs, percentage semantics, the effect sigil channel) was the cost, and a
roster of effectless toggles pays it for nothing. *Moving Panvitium to its own panel* — rejected:
the scroll already renders the sealed-rite idiom the gate needs, and Panvitium is diegetically a
temptation spoken over the whole city.

---

## ADR-032: Offline is a freeze — no offline progression; the desidia resource replaces catch-up

**Status.** Accepted [2026-09-07]. Supersedes the offline-progression half of ADR-004 (the offline
catch-up tick) and all of ADR-026 (player offline efficiency), and retires the offline-gain
machinery layered on since (the Acedia sloth compound, the offline-only sigils, Lemure's offline
boost, the Analytics Offline tab, the welcome-back recap).

**Context.** Offline catch-up had become a liability. Resuming a save ran one large `tick`
(`resumeGame`) that fast-forwarded the whole simulation, scaled by an ever-growing stack of
offline-only modifiers: a 0.5x base efficiency (ADR-026), a static `offlineTimeMul` (Procrastination
+ Lemure), an exponential Acedia time-compound, and four offline-only sigils. The result was hard to
reason about, easy to exploit (the Panvitium reload trick, closed defensively by lapsing the ramped
systems on the catch-up tick), and pulled the whole tick's correctness onto a code path that only
ran once per load. It also fought the design: an idle game whose reward for closing the tab is a
fast-forward has little reason to be left open.

**Decision.** The game **freezes while offline.** There is no offline progression at all.

- `resumeGame(saved, now)` no longer ticks: it returns the saved state with `lastTickAt` advanced to
  `now` (never backwards), so the live loop resumes from the present instead of replaying the
  absence. The player is restored exactly where they left off — the persisted `inKatabasis` flag
  already reopens a mid-descent save on the Katabasis menu, and every other screen restores as saved.
- The only thing the resume path needs is **how long the player was away** (`now - saved.lastTickAt`,
  a plain subtraction). A forthcoming **desidia** resource will be granted from that time and spent
  by a **Desidia** toggle that accelerates the live tick; this ADR records the demolition, not that
  system.
- The offline-gain machinery is removed: `PLAYER_OFFLINE_EFFICIENCY`, `ACEDIA_OFFLINE_COMPOUND_BASE`,
  and the `offlineTimeMul` modifier field with its sources (Acedia's Procrastination skill, the Lemure
  invocation); the `TickDeps.offline` flag, the four offline income/timer multipliers, and their
  `stripRampedForOffline` lapse; the web `offlineRecap` / `offlineProjection` / `offlineFactors`
  helpers, the Analytics **Offline** tab, and the welcome-back "Litany" modal.

**Consequences.**

- **Five sigils are orphaned** per ADR-029's no-`inert` pattern (defs deleted, ids/names kept in
  strings with placeholder copy, binding harmless): **Eligos #15**, **Zepar #16**, **Sallos #19**,
  **Marax #21**, **Foras #31** — the offline gain / accrual channels. They join the ADR-029/031
  orphan list, to be re-homed onto desidia.
- **Acedia (Sloth) is mechanically dormant.** Both its Procrastination skill and its per-level
  time-compound only touched offline gains, so offering Devotion to Acedia currently does nothing; the
  Sin's strings and Ledger row carry placeholder "pending the desidia rework" copy and hide the
  unused magnitude. Re-homing Acedia onto desidia is the intended next step. The **Lemure**
  invocation is dormant for the same reason.
- The tick keeps its big-delta correctness invariants (fractional pools, the exact eᵗ / geometric
  integrals) even though nothing large reaches it today — the live loop chunks into 100 ms steps and
  the resume path no longer ticks. Those invariants become load-bearing again the moment Desidia lands
  (time-acceleration ticks larger spans), so the agreement tests stay.
- No save-schema bump (ADR-023): sigil bindings and invocation counts persist regardless of what their
  effects do, and nothing persisted changed shape.
- The `doing-nothing` call-in's "offline progress triples" option becomes an effectless placeholder
  pending desidia.

**Alternatives considered.** *Keeping a bounded offline catch-up* — rejected: it carried the same
reasoning and exploit surface at a smaller magnitude, and still rewards being closed. *Building
desidia in the same pass* — deferred: the demolition is safe and self-contained, while the
resource, its cap, its generation/spend rates, and the Desidia acceleration curve are a design pass of
their own.

---

## ADR-033: Desidia — the offline resource and the time-acceleration toggle

**Status.** Accepted [2026-09-07]. Builds on ADR-032 (offline is a freeze): this is the "desidia
system" that ADR-032 deferred, and it re-homes the Sloth effects (Acedia, Lemure) that ADR-032 left
dormant.

**Note (rename).** The resource named **Stagnation** in the original decision was later renamed
**Desidia**: the offline resource and its time-acceleration toggle now share one name. The persisted
`stagnation` field became `desidia` through save migration v6 → v7. This ADR uses the current name
throughout.

**Context.** ADR-032 froze the game offline and recorded that a **Desidia** resource would later
be granted from time away and spent by a time-acceleration toggle. With the demolition merged, this
ADR builds that system and gives Acedia and the Lemure invocation a purpose again.

**Decision.**

- **Desidia** is a top-level, permanent `number` (bounded, so not a BigNum — ADR-005). It is
  granted only on resume: `DESIDIA_PER_SECOND (1/60) × secondsAway`, clamped to `desidiaMax`.
  (Originally 0.2 per minute; raised fivefold to 1 per minute on 2026-12-30. Offline only: what
  invocations generate during live play has its own rates.)
  It is **top-level and carries across Katabasis** (like Devotion): real-world time away is not a
  per-lifetime quantity, and its cap scales with the persistent Acedia total, so a per-lifetime reset
  would make offline accrual pointless for anyone who descends. `desidiaMax = 120 × 2^(Acedia
  level)` — derived, never stored.
- **The Desidia toggle** (`desidiaActive`, top-level, cleared on `enterKatabasis` — a torn-down
  lifetime cannot be accelerated). Its button lives under the Desidia HUD, not in the Opera queue.
  While active the live tick advances the sim by `simDelta = realDelta × DESIDIA_BASE_SPEED (1.333) ×
  mods.desidiaSpeedMul` and drains `DESIDIA_BASE_COST_PER_SECOND (1) × mods.desidiaDrainMul` per REAL
  second. Charged like a Vitium Compositum toggle: the tick it cannot pay, it drains the remainder,
  switches off, and runs at normal speed (no partial, no refund). Desidia never runs offline
  (`resumeGame` does not tick) or while frozen (handled before the drain).
- **`lastTickAt` advances by the REAL delta, never `simDelta`.** Desidia accelerates the sim, not the
  wall clock, so the offline anchor (`now − lastTickAt`) and the runtime score stay honest. Threading
  a separate `simDelta` through the tick body (income, dynamics, actions, apex, runners, toggles,
  Panvitium, defixio) while keeping `lastTickAt` on real time is the load-bearing detail.
- **Acedia re-homed.** Its Procrastination skill lifts `desidiaSpeedMul` by (1 + intensity); each Sin
  tier doubles `desidiaMax`. **Lemure re-homed**: capped at 4 bound, upkeep 25% of influence gain
  per copy (so 4 copies consume all influence gain), effect ×0.875 to `desidiaDrainMul` per copy.
- **HUD placeholders.** A top-right Desidia container (fill + `value / cap`) with the
  toggle button beneath it, wired to live state but deliberately plain (a bar, not the carved-vessel
  canvas) pending a final art pass.

**Consequences.**

- No save-schema bump (ADR-023): `desidia` (omit when 0) and `desidiaActive` (omit when false) are
  additive-optional; nothing existing changed shape.
- The tick's big-delta correctness invariants (fractional pools, the exact eᵗ / geometric integrals)
  are now genuinely exercised in live play, since `simDelta` > `realDelta` under Desidia — the reason
  ADR-032 kept those tests.
- The five offline sigils orphaned by ADR-032 (Eligos #15, Zepar #16, Sallos #19, Marax #21, Foras
  #31) are re-homed by **ADR-034**, which wires them (with the ADR-031 ceremony orphans and the
  Depraedatio Sitri #12) onto the desidia levers and the live economy.

**Alternatives considered.** *Desidia as a lifetime resource (reset on Katabasis)* — rejected: it
would discard banked offline time on every descent, fighting its own purpose, and clashes with the
Acedia-scaled (persistent) cap. *Advancing `lastTickAt` by the accelerated `simDelta`* — rejected: it
drifts the clock ahead of wall-time, corrupting the next offline grant. *Desidia as a Vitium
Compositum ceremony* — rejected: its upkeep is Desidia (not gold/influence) and its effect is a
time multiplier (not an income/rate), neither of which fits the `CompositumDef` vocabulary; it gets
its own flag and HUD control.

---

## ADR-034: The full Goetia — all 72 sigils named, the ten orphaned seals re-homed

**Status.** Accepted [2026-09-07]. Closes the orphaned-sigil threads left open by ADR-031 (the four
ceremony seals), ADR-032 (the five offline seals), and the Depraedatio gold rework (Sitri #12);
supersedes those ADRs' "awaits a per-sigil sheet decision" notes for these ten ids.

**Context.** Ten seals carried a demon name in `strings.ts` but no catalog def, so binding them did
nothing (ADR-029's no-`inert` convention: an orphaned seal keeps its id/name and is harmless to
bind). With Desidia landed (ADR-033) and the live economy stable, each has a natural
home. The catalog is now the full Goetia 1..72: every seal has a name and a real effect.

**Decision.** Name the whole catalog (all 72 named) and wire the ten seals.

- **Onto the Desidia levers (ADR-033):** **Sitri #12** raises `desidiaGainMul` (the
  offline accrual rate, read by `grantDesidiaForOffline`); **Orias #59** raises `desidiaMaxMul`
  (the cap, on top of the Acedia doubling, read by `desidiaMax`); **Foras #31** raises
  `desidiaSpeedMul` (Desidia acceleration, composing with Procrastination); **Sallos #19** lowers
  `desidiaDrainMul` (the drain, composing with Lemure). The two Desidia fields were already
  sigil-targetable; Sitri and Orias add two new modifier-bundle fields (`desidiaGainMul`,
  `desidiaMaxMul`).
- **Onto the live economy:** **Gusion #11** lowers `influenceRateMul` (a cursed seal); **Eligos #15**
  reduces the `emptioGold` cost channel; **Zepar #16** reduces the `invocationSoul` cost channel;
  **Marax #21** raises `decimatioEfficiencyMul`; **Naberius #24** raises `indagatioEfficiencyMul`
  (Indagatio is time-mode, so the lift shortens the search); **Zagan #61** raises
  `logosEfficiencyMul`.
- **Coefficient 1/3.** Zepar #16, Marax #21 and Zagan #61 carry `coefficient: 1/3` (a third of the
  standard pct strength), per the brief — following the sub-unit precedent (Paimon 0.5, Foras 0.25).

**Consequences.**

- No orphaned sigils remain: `SIGIL_IDS` is now the full 1..72 and `sigilById(id)` is defined for
  every id. The ADR-031 / ADR-032 / Depraedatio orphan lists are closed for these ten.
- No save-schema bump (ADR-023): the two new modifier fields are derived, not persisted; the effects
  read the existing `sigilBindings`.
- Determinism (ADR-011) is untouched: none of the ten draws from the RNG (all are passive
  multipliers or cost divisors), so save sequences stay byte-identical.
- The `Sigils` sheet stays authoritative for the exact coefficients and curves; the strings-table
  effect lines gain their ↑/↓ terminals for the Katabasis ledger.

---

## ADR-035: Composite sigil effects; the invocation cost channel covers all costs (renamed)

**Status.** Accepted [2026-09-08]. Extends the sigil effect model (ADR-022/034) and the invocation
cost-reduction channel.

**Context.** Two limits surfaced while auditing the 72-seal catalog. (1) A seal could carry only ONE
effect, so several seals duplicated another exactly (Raum #40 was a full-strength twin of the
Decimatio boost; Dantalion #71 of the Logos boost; Andrealphus #65 shared Forneus #30's
invoking-power niche). (2) The invocation cost-reduction channel was named `invocationSoul` and only
softened the soul summon price plus the flat gold/influence upkeep — not the one-time gold summon
price (Morpheus) nor the %-of-gain upkeep — so both its name and its reach understated it.

**Decision.**

- **`composite` effect kind.** A seal may bundle several `modifier` / `costReduction` parts under one
  `{ kind: 'composite', effects: [...] }`, ALL sharing the seal's single strength. `effectParts`
  flattens a seal's effect(s); `sigilModifierContributions` and `sigilCostReductionByChannel` iterate
  the parts, so a composite folds into whichever channel each part belongs to. The type permits only
  those two sub-effect kinds inside a composite, keeping every other dispatch function composite-agnostic.
- **Three seals rewired onto composites** (closing the exact-duplicate findings):
  - **Raum #40** → +Decimatio efficiency / −Logos efficiency (a tradeoff seal).
  - **Dantalion #71** → +Logos efficiency / −Decimatio efficiency (Raum's mirror; bound at equal
    strength the two cancel to neutral).
  - **Andrealphus #65** → −all invocation costs / +Desidia speed (a dual seal on the default pct
    curve; its old sqrt invoking-power role stays with Forneus #30).
- **The cost channel `invocationSoul` is renamed `invocation` and now covers EVERY invocation cost**:
  the soul and gold summon prices AND every per-second upkeep drain — flat and %-of-gain alike — each
  divided by `(1 + strength)`. The previously-excluded %-of-gain apex tradeoffs (Succubus,
  Doppelganger, Lemure, ...) are softened too now.

**Consequences.**

- No save-schema bump (ADR-023): effects are derived, not persisted; a bound composite reads the
  existing `sigilBindings`.
- Determinism (ADR-011) is untouched: no new RNG draw.
- The ledger renders a composite as its parts' signed magnitudes joined (`effectDisplay`) — Raum #40
  reads `+X% / −X%`; the boon text names which lever is which.
- Softening the apex %-of-gain tradeoffs is a deliberate balance shift: a heavy `invocation`-channel
  stack now relieves the steep apex upkeep, not only the flat drains.

## ADR-036: One sigil-strength multiplier; Gaap boosts every maleficium; every invocation cost cut by 1/(1 + x); the runner channel removed

**Status.** Accepted [2026-09-24]. Supersedes the "SCOPE (deliberate)" split in `computeModifiers`
and ADR-029's narrow reading of Gaap #33; extends ADR-035's cost channel.

**Context.** A dead-modifier audit found several modifiers that were defined but reached only part
of what they claim. (1) Semet #32 ("Increases all sigil effects") scaled only the passive-bundle
seals, 41 of the other 70; the per-category tier, cost-reduction, invoking-power, Katabasis,
duplicate-output, double-find and Thesaurus-recovery seals took a "raw" stack without it. (2) Gaap
#33 ("Maleficia effects ↑") boosted only the three sigil-effect relics' bonus, so with none of
them equipped it did nothing. (3) Six seals took no enhancer at all (fixed in the same pass). (4)
Black Vessel cut invocation costs linearly (×0.93) and was missing from the grimoire's cost line;
the "summon price" half of the cost channel (`soulCost`/`goldCost`) had no entry using it, and
Aurevora's gold drain, shown as its cost, took no discount. (5) The autonomous invocation-runner
channel had no user since the roster rework, yet still ran every tick and persisted its timers.

**Decision.**

- **One multiplier for every seal.** `sigilEffectStack(state)` (sigils.ts) evaluates, in one
  acyclic order: the relics' raw bonus → Semet's strength (read against the raw bonus) → Gaap's
  strength (read against raw × (1 + Semet)) → the relics' bonus boosted by Gaap → `sigilMul =
  relics × (1 + Semet)`. EVERY sigil channel takes `sigilStrengthMul(state)`; none may skip it.
  Semet no longer reads against the Gaap-inflated stack (that order would be cyclic now that Semet
  scales Gaap).
- **Gaap boosts every maleficium effect.** `maleficiaBoost = 1 + Gaap` multiplies every maleficium
  magnitude: rate percents, flat per-second amounts, the single-use buffs, Black Vessel's cut and
  the sigil-effect relics' bonus. Increases scale linearly (`1 + bonus × boost`); cuts use the
  asymptotic form `1 / (1 + k × boost)` with `k = 1/factor − 1` (`boostMaleficiumFactor`), so a
  boosted cut deepens toward zero and never inverts. Invoking power is a gate stat, not an effect,
  and is not boosted.
- **Every invocation cost is cut by 1/(1 + x).** `invocationCostMul(state)` = the cost channel's
  `1/(1 + strength)` (Orobas #55, Zepar #16, Andrealphus #65) × Black Vessel's `1/(1 + k)`
  (exactly −7% at base, Gaap-boostable). It applies to every upkeep drain (flat, %-of-gain,
  %-of-pool, desidia) and to Aurevora's exponential gold drain, and the grimoire's cost line reads
  the same multiplier. The unused `soulCost` / `goldCost` / `upkeep.maxInfluenceFraction`
  dimensions are deleted: summoning is free, the whole cost is upkeep.
- **The runner channel is removed.** `InvocationDef.autonomous`, `advanceInvocationRunners`, the
  tick step, `lifetime.invocationRunners`, the `invocationSinEffectivenessMul` bundle field and the
  `'invocation'` event source go. `runner.ts` stays: acolytes use it.

**Consequences.**

- Save schema **v8 → v9** (ADR-023): `lifetime.invocationRunners` is dropped by
  `migrations/v8-to-v9.ts`.
- Balance: every enhancer now reaches every seal, and a Gaap binding now lifts the whole maleficia
  loadout, so late-game sigil and relic stacks are stronger. Without Gaap, Semet or a relic every
  number is unchanged.
- Determinism (ADR-011): no new RNG draw; the dup / double-find draws stay gated on a bound seal.
- Amy #58's description arrow is corrected to ↑, matching its (player-tuned) efficiency increase.

---

## ADR-037: Depraedatio reworked — the loan book and the Foedus retired; contracts laddered on the relationship tier

**Status.** Accepted [2026-09-29]. Supersedes ADR-030's *Mutuum*, *Syngraphae* tree and Foedus
upkeep coupling; ADR-030's *Thesaurus* (the reserve) survives with a lower surrender charge.

**Context.** The Faeneratio loop's loan book paid gold per living reprobate with no decision
attached, and the twelve-node Avaritia tree was a linear fee ladder. The account needed choices
instead: a few mutually exclusive terms keyed to how much the player has committed to the reserve.

**Decision.**

- **The loan book is removed.** `MUTUUM_PER_CAPITA`, `mutuumGoldPerSecond`, the
  `mutuumPerCapitaMul` bundle field and the Escheat death duties (`escheatGoldPerMurder` /
  `escheatGoldPerSuicide`) go. The account's only income is the reserve's interest.
- **The Foedus is removed.** The ceremony-upkeep rebate (12.5% per hoard decade, up to 50%) and
  `CompositumDef.foedusOptOut` go; Panvitium pays full upkeep.
- **The surrender charge is a first-class quantity.** A manual withdrawal forfeits
  `BASE_SURRENDER_CHARGE (0.15) × surrenderChargeMul`, clamped to [0, 1] (a fifth of the old 0.75
  implied by the 0.25 recovery). `surrenderChargeMul` replaces `thesaurusRecoveryMul`; Vine #45 /
  Furcas #50 divide it (asymptotic ×1/(1 + strength)). The 0.9 recovery cap is dropped.
- **The relationship tier** is set by the floored reserve: Tier I at 100 gold, II at 10,000, III at
  1,000,000. It gates only the choice of contracts.
- **Contracts (Syngraphae)**: three per tier, ONE chosen per tier, free, final for the lifetime,
  lapsing at Katabasis. A chosen contract stays in force even if the reserve later falls below its
  tier.
  - Tier I: *Interest rate* (interest ×1.33); *Long-term investing* (interest ×(1 + 0.1 × hours
    since account inception)); *Active management* (surrender charge ×0.67).
  - Tier II: *Compounding* (charge ×1.5; 1% of each interest payment reinvested after all
    multipliers); *Vesting* (1% of the reserve per second vests to cash as interest, with no charge
    and no %-of-gain upkeep, integrated exactly as `hoard × (1 − e^(−0.01·t))`); *Annuity* (interest
    ×1.1666; manual withdrawal barred).
  - Tier III: *PI* (a free, hand-cast-equivalent Indagatio every 150 s of game time; only Desidia's
    faster game time shortens it); *Custody VIP* (the private item safe: one owned maleficium is
    kept at the next Katabasis with no roll; judged at `enterKatabasis`; Erinyes still wins);
    *Risk algos* (the Analytics Risk tab: every action's live outcome odds).
- **Account inception** is the first deposit of a lifetime; `lifetime.accountAge` then advances in
  game time (`simDelta`). `lifetime.accountIncome` tallies the realised interest (reinvested share
  included) plus the Vesting payouts, for the "Realised income since account inception" line.

**Consequences.**

- Save schema **v9 → v10** (ADR-023): `migrations/v9-to-v10.ts` strips the retired contract ids
  (refunding their burned fees to gold) and drops `hoardAtDescent` (the Peculium base). The new
  fields (`accountAge`, `accountIncome`, `safeItem`, `assetTracingElapsed`) are additive-optional.
- Determinism (ADR-011): PI draws the RNG only when a trace fires, and the safe's copy skips its
  carry-over draw, so an account without them leaves every stream byte-identical.
- Balance: early gold loses its population-coupled floor (the loan book), and every loan-book
  modifier source (Plutus, Vapula #60) now scales interest alone. See the README's Remaining list for
  the follow-ups this opens.

---

## ADR-038: Decimatio removed — the culling rites, their lever and their seals retired

**Status.** Accepted [2026-10-01]. Supersedes ADR-028's Ira per-level effect (×2 Decimatio
efficiency) and the Decimatio half of the Retribution skill; supersedes the Decimatio entries of
ADR-029 / ADR-034 / ADR-035 (Beleth #13, Marax #21, Ipos #22, Raum #40, Focalor #41, Haures #64 and
Dantalion #71's cost leg).

**Context.** Design decision (player request): *Decimatio*, the culling category, leaves the game
entirely. Its three gold-priced rites, *Caedes*, *Pogrom* and *Purgatio*, were the only
player-driven way to turn reprobates into souls; everything else that touched the category (an Ira
lever, a Retribution success shift, seven seals, a PC program) existed to serve them.

**Decision.**

- **The rites are removed.** `caedes`, `pogrom` and `purgatio` leave `ACTIONS` with their tier
  weights, resolvers (`resolveCaedes` / `resolvePogrom` / `resolvePurgatio`) and forecast model. The
  action category union is `'logos' | 'indagatio' | 'emptio'`. Starting, resolving, auto-repeating
  or delegating a retired id fails as an unknown action.
- **The lever is removed.** `decimatioEfficiencyMul` leaves the `Modifiers` bundle, the
  sigil-targetable fields and `categoryEfficiency`; `IRA_DECIMATIO_EFF_PER_LEVEL` is deleted.
- **Ira's levels carry no effect** (the slot is empty, pending a re-home; re-homed by ADR-042, each
  level now grants an acolyte). They still count toward
  the max-Sin-level availability and toggle gates. **Retribution** keeps only its invocation half:
  `categoryTierModifiers` no longer shifts any category for Ira.
- **Dormant seals.** A new `SigilEffect` kind, `{ kind: 'inert' }` (ADR-024's holding pattern),
  keeps a seal's id, name and art while it does nothing; every channel filters by kind, so a dormant
  seal is skipped everywhere and draws no RNG. Beleth #13, Marax #21, Ipos #22, Focalor #41 and
  Haures #64 served only Decimatio and go dormant. **Raum #40** goes dormant too: its other leg was a
  Logos penalty, and a pure curse is worse than nothing for a player who had bound it. **Dantalion
  #71** keeps its Logos lift alone (a plain modifier, no longer composite). The ledger reads a
  dormant seal's boon as "Dormant" with no magnitude. Bindings are recoverable, so souls already on
  a dormant seal can be unbound.
- **The surface is removed.** The PC's *Decimatio* program ("The Breathing Dark"), its strings and
  CSS, its label/oracle/Risk-tab entries and the unused `effectLabels.decimatioEff` go.

**Consequences.**

- Save schema **v10 → v11** (ADR-023): `migrations/v10-to-v11.ts` strips the retired ids from
  `lifetime.autoRepeat`, drops in-flight retired timers from `lifetime.actionQueue` (crediting each
  one's printed base gold price, frozen in the migration: 10 / 100 / 100,000, a floor of what was
  paid) and returns acolytes delegated to a retired rite to idle. Without it an acolyte would be
  stuck on an action with no control left to recall it.
- Determinism (ADR-011): no new RNG draw. A dormant Focalor no longer enters the duplicate-output
  roll, which only ever drew when a dup seal was bound.
- Balance: souls now come only from deaths (suicide and murder, their invocation / maleficium /
  sigil / Panvitium multipliers, Erinyes, Astiwihad). Early soul income is the ambient death rate
  alone (0.0003 per reprobate per second at base), and gold loses its main early sink. See the
  README's Remaining list for every gap this opens; each needs a design or sheet decision.

---

## ADR-039: Panvitium removed — the seal of Semet ends the game

**Status.** Accepted [2026-10-21]. Supersedes the Panvitium half of ADR-031 (the toggle engine and
Panvitium's place on the Chthonic Logos) and every Panvitium mention in ADR-025 / ADR-027 / ADR-030 /
ADR-037 / ADR-038.

**Context.** Design decision (player request, with the Claude Design "Semet ending" handoff): the
*Panvitium* rite, the Chthonic Logos's sealed fourth temptation and the last surviving Vitium
Compositum ceremony, will not be used. Separately, the Eternal Sin reveal had no ending of its own:
once Semet was named the player rose and went on descending. The two meet at the altar: the game's
end is now the altar's, not a ritual's.

**Decision.**

- **Panvitium is removed, and with it the toggle engine that served it alone.** `COMPOSITA`,
  `compositum.ts` / `compositum.data.ts` (`activateToggle`, `deactivateToggle`, `advanceToggles`,
  `panvitiumRate`), `PANVITIUM_RATE_BASE`, the tick's upkeep step and soul harvest, its flat
  generation term in `reprobateRates`, and its ×10 / ×20 / ×20 generation / suicide / murder
  multipliers in `computeModifiers` all go. `LifetimeState` loses `activeToggles` and
  `toggleDurations`.
- **The surface goes too.** The scroll shows only Suggestion, Logismoi and Imperium; Panvitium's
  strings (its name, maxim, verb, confirm, status, the redacted seal-name *Zvorpo Wermurn* and the
  "Every Sin III" gate), the store's `activateCeremony` / `deactivateCeremony`, the Studio's red
  window glow (the degradation pass's `signature` channel and its CSS), the unused
  `panvitium-activate` audio event and the old ritual-row CSS are deleted.
- **The Long Burn** ("Sustain Panvitium for 60 seconds") leaves the achievement catalog.
- **Father Stahl's second letter is re-gated.** It answered a three-second burn of Panvitium; it now
  arms once every Sin reaches level III and arrives ten minutes later (Stahl #1 always precedes it).
  It still opens the ward call (`the-ward`) with the parish bulletins, so the Stahl arc and *The Last
  Rite* stay reachable.
- **The seal of Semet.** Once Semet is named (`eternalSinRevealed`), clicking the altar raises the
  golden seal of Semet (`seal-semet.png`, #32's seal drawn at the Katabasis seal's size) in the
  Katabasis sigil's place, through the same show → arm → commit machine (`useAltarSigil`), with its
  glow painted through the pass (`altarGlow.ts`: a deep amber hugging the strokes, darker than the
  gold art so the crisp seal stands clear of it, inside a dim gold aura) and **no STATUS QUO**
  beneath it. The first press arms it; the second ends the
  game (`PanvitiumEnd`): black over everything, the gold PANVITIUM wordmark after 1 s, set exactly
  where the title menu sets it, then after 5 s the save is wiped (as New Game, `returnToTitle`) and
  the title menu rises beneath as the black lifts over 1.2 s. Calls, subliminals and the Unveiling
  hold while it plays.

**Consequences.**

- Save schema **v14 → v15** (ADR-023): `migrations/v14-to-v15.ts` drops `activeToggles` /
  `toggleDurations` (a burn in flight simply ends; its upkeep was paid per second, nothing is owed
  back) and strips `the_long_burn` from `achievements`.
- Determinism (ADR-011): Panvitium drew no RNG, so no stream changes for any save.
- Once Semet is named there is no further descent and no Status Quo Ledger (STATUS QUO was its
  only door): the altar offers only the end.
- `gameEnded` is UI state, not saved: a reload during the 7.2 s ending returns to the room un-reset,
  and the seal can be pressed again.
- Balance: the balance audit's top finding (Panvitium's unbounded harvest) is closed by removal.
  Souls lose the harvest and gold loses the upkeep sink; the README's open-work list is updated.
- The Katabasis sigil's art keeps its file name (`seal-panvitium.png`): it is the game's seal, not
  the rite's.
- `02` / `03` still describe Panvitium and the Compositum; this ADR governs until they are synced.

**Alternatives considered.** *Hiding Panvitium from the UI only* (the handoff's caveat) — rejected:
a sim system, a modifier term and a save field kept alive for an unreachable rite is the same dead
bookkeeping ADR-031 removed from the lesser ceremonies. *Persisting a game-ended flag* so a reload
mid-ending still wipes — deferred: the ending is 7.2 s and pressing the seal again finishes it.

---

## ADR-040: Naming Semet raises no reveal screen

**Status.** Accepted [2026-10-22]. Supersedes the reveal / credits screen of `01` ("After the Eternal
Sin") and `03` §8.

**Context.** Design decision (player request): naming Semet showed two Semet screens in a row. The
pour that crossed the Eternal Sin's threshold laid a full-screen reveal over the descent (the name,
the closing Latin verse, the runtime, *Accept*); dismissed, it uncovered the Ninth's modal, which had
already turned to its named face (Semet, *Peccatum Æternum*, the runtime). With ADR-039 the game's
end is the seal of Semet at the altar, so the reveal no longer has to carry the close.

**Decision.**

- **The reveal overlay is removed.** Once the player finishes pouring souls into the obelisk, the
  Ninth's modal turns to its named face in place: that is the only Semet screen. The store's
  one-shot `eternalReveal` flag and `dismissEternalReveal` go; `offerEternal` only offers, and the
  reveal stays derived (`eternalSinRevealed`).
- The overlay's strings (the Latin `verse`, the *Accept* `dismiss`) and its CSS (`.reveal`,
  `.reveal-verse`, `.reveal-dismiss`, `.katabasis-flow--overlay`, with the already unused
  `.reveal-kicker` / `.reveal-gloss`) are deleted.

**Consequences.**

- The runtime score is still shown, on the named modal. The Latin verse no longer appears in the
  game; `03` §8 keeps its text.
- No sim, save or RNG change: `eternalReveal` was UI state, never persisted.
- `01` / `03` §8 still describe the reveal screen; this ADR governs until they are synced.

---

## ADR-041: The Eternal is fed inside a red cloud; Semet's Accept rises

**Status.** Accepted [2026-10-27]. Supersedes ADR-040's "the Ninth's modal turns to its named face
in place" (the modal is gone); ADR-040's removal of the reveal overlay and its verse stands.

**Context.** Design decision (Claude Design "Red Cloud" handoff, option 4a, kept in
`docs/frontend/Eternal_Red_Cloud_handoff.md` with its canvas `Monolith_Feed.dc.html`): feeding the
Eternal Sin was a takeover modal over the ended Court (a title, a meter with a percentage, a hold
button whose verb churned). The designer replaces it with the scene itself. Player requests on top:
the eight statues stop opening once every Prince is mastered, and the Semet screen's *Accept* rises
from Katabasis at once.

**Decision.**

- **The ended scene is the feeding screen.** Once `eternalSinVisible`, the Princes' scene shows the
  end-state Court under a drifting red cloud (`menus/RedCloud.tsx`), with no modal, meter,
  percentage, title (the arrival caption included), verb or added glow (`.end-glow` goes). Its
  density is `1 − eternalProgress(state)`: it drives the Court's blur (9 px to none), a red
  multiply wash and two value-noise fields painted once per density into small canvases that drift
  by compositor transform only (a live `feTurbulence` filter was too slow). No new store state.
- **The obelisk is the hold target.** An invisible column over the painted obelisk, from the top
  down to the hell floor, pours through the HoldButton ramp, factored out as `useHoldPour`. An empty
  pool makes the hold do nothing. `ETERNAL_HOLD_VERBS` and HoldButton's `onHoldChange` go.
- **No statue opens in the ended scene.** The eight Prince hotspots are not rendered once every Sin
  is at `MAX_SIN_LEVEL`: their ranks are complete and the painting is the whole of the scene.
- **The Semet screen rises.** The pour that crosses the threshold leaves the Court clear; a beat
  later (1.2 s, then a 1.4 s fade) the Semet screen (Semet, *Peccatum Æternum*, the runtime) rises
  over it, with the hell floor withdrawn. Its one control is *Accept* (`strings.eternal.accept`),
  which rises at once, as any other rise does (it commits, then the Anabasis plays: ADR-043). The "You Rise"
  recap does not mention the naming (its "The Ninth: Named" line is removed [2026-10-27], player
  request). A descent reopened after the naming resumes on the Semet screen.

**Consequences.**

- No sim, save or RNG change: the cloud, the hold and the Semet screen all derive from
  `eternalDevotion`.
- Once Semet is named the descent's only way on is up, and the altar then raises the seal of Semet
  (ADR-039): naming leads straight to the end.
- The hold column follows the painting, not the handoff's 42.2% estimate: the obelisk stands at the
  centre at any aspect, so the column reuses the old `ETERNAL_POS` span (44.25% to 55.75%).
- `strings.eternal.ninth` is orphaned by the modal's removal and deleted.

---

## ADR-042: Each level of Ira grants an acolyte

**Status.** Accepted [2026-10-28]. Supersedes the `02 §10` acolyte count (`floor(log100(total
devoted souls))`, player tuning) and fills the Ira per-level slot ADR-038 left empty.

**Context.** Design decision (player request): acolytes are enabled by Ira, not by Devotion in
general. Their cap followed the sum of Devotion across all eight Sins (the Nth acolyte at 100^N
devoted souls), so they arrived as a side effect of any offering and kept coming without limit,
while Ira's levels did nothing at all since *Decimatio* retired.

**Decision.**

- **The cap is Ira's level.** `maxAcolytes(state) = sinLevel(devotion.ira)`: none at a fresh game,
  one at Ira I (180 Ira Devotion), four at Ira IV. Devotion offered to the other Sins grants none.
  Recruitment is unchanged: automatic, free, immediate, on the tick; the list clears at Katabasis
  and is re-recruited at once (in the commit itself [2026-12-28]), since Devotion persists.
- **No modifier.** The grant is a count, not a multiplier, so it lives in `acolytes.ts`, not in
  `computeModifiers` (ADR-022); the Retribution skill still lifts invocation efficiency alone.
- **A surplus is dismissed.** `autoRecruitAcolytes` brings the list *to* the cap rather than only
  up to it: acolytes above it are dismissed from the top (highest ids), dropping their delegations.
  Ira's level never falls (Devotion only grows), so this fires only for a save made under the old
  rule, on its first tick.
- **The ledger.** Ira's Level line reads "Each level grants +1 acolyte (base 0)." with the live
  count beside it (`+N`).

**Consequences.**

- No save schema change (ADR-023): the persisted shape is unchanged, and the old-rule surplus is
  reconciled by the tick rather than by a migration.
- Determinism (ADR-011): no new RNG draw. A dismissed acolyte stops drawing for its delegated
  rite, so an old save with a surplus diverges from its old sequence from the first tick.
- The cap is four, matching the Altar's per-count plates (0–4) exactly: no acolyte works unseen.
- Balance: the first acolyte now costs 180 souls offered to Ira (it was 100 offered anywhere), and
  each further one a whole Ira level (32,400 / 5,832,000 / 1,049,760,000 cumulative). A player
  who never offers to Ira has no acolytes, and with them no free Logos casting (the balance audit's
  acolyte finding) and no delegated Indagatio.

---

## ADR-043: The rise shows no recap

**Status.** Accepted [2026-11-17]. Supersedes the recap screen of `01` ("The Katabasis recap") and
`02 §6` step 4, and the "You Rise" recap ADR-041 refers to.

**Context.** Design decision (player request): after the Anabasis the "You Rise" recap (a black
page listing the reprobates still here, the unlooted maleficia and the remaining gold, closed by
*Acknowledge*) stood between the ascent and the room. Exstinctio's Anabasis already brings the light
back into the room the player rises into, so the recap only interrupted that landing with a dismiss
click.

**Decision.**

- **The recap is removed.** The flow closes as the Anabasis' hold ends: the player is back in the
  room, the live tick running from the risen clock.
- **The Katabasis ends at the rise** [2026-12-28, player request]. "Fall upwards" (or Semet's
  *Accept*) commits and saves the lifetime (`confirmKatabasis`), and only then does the Anabasis play
  (`katabasisPhase: 'anabasis'`), so the light comes back into the room of the new lifetime, its
  acolytes included. It used to commit after the hold, relighting the old room and swapping its plate
  on landing. The live tick waits for the landing (`landAnabasis`); a reload mid-Anabasis opens in
  the room, already risen.
- The store's `recap` phase, its `recap` field and `closeRecap` go; `KatabasisPhase` is `'menu' |
  'anabasis' | null`. The recap's view, its CSS (`.recap*` in both stylesheets) and its strings (`recapTitle`,
  with the already orphaned `soulsCarried` / `goldKept` / `reprobatesKept` / `maleficiaKept` /
  `maleficiaLost` / `rise`) are deleted.

**Consequences.**

- No sim, save or RNG change: the recap was UI state, never persisted. `commitKatabasis` still
  returns its `KatabasisRecap` (what carried over), which the sim tests read; the store ignores it.
- The time the recap was open no longer exists, so its dismiss no longer grants Desidia for it.
- `01` / `02 §6` still describe the recap screen; this ADR governs until they are synced.

---

## ADR-044: The fictional calendar and mail fixed at delivery

**Status.** Accepted [2026-12-30]. Supersedes the date rule of `05` (real date, year always 2015) and the
real device time of the phone's status bar. Schema v15 → v16.

**Context.** Every descent costs months, people write about those absences, and yet every letter was dated
2015 on the host's own day. The inbox could not show time passing, and a late letter could contradict
an earlier one.

**Decision.**

- **One persisted date** (`calendar.ts`, `GameState.calendar`): whole civil milliseconds, handled as
  UTC fields, so no host clock, time zone or daylight saving enters it. It opens on Thursday 1 January
  2015 at 09:00.
- **It moves in two places.** The live tick adds one day per hour of game time (`simDelta`, so the
  hastened pace of Desidia counts, and Astiwihad's stillness and the frozen descent do not). The commit
  of a Katabasis adds **four calendar months**, once, clamped to the month's end. Opening the menu,
  leaving the Ledger, the Anabasis and a reload add nothing. Closing the game adds nothing (ADR-032).
- **Four months is kept constant.** Measured completions take 5 to 33 descents, so a game ends between
  2016 and 2026 and the cast ages by eleven years at most. No cap, no loop.
- **The absence is dates only.** No income, no expiry, no arm timer and no part of the runtime score
  moves for the months below.
- **Mail is fixed at delivery.** An inbox entry stores `sentAt` (fictional), `variant` (which copy) and
  `vars` (numbers it quotes). `renderMail` in `packages/shared` is the only reader. `receivedAt` stays
  real, for the delays and the reply window, and is never shown.
- **The date is shown** in the PC's title bar, the phone's status bar and the inbox. No new screen.
- **Migration v15 → v16 is an approximation and says so.** The date is the opening plus the completed
  descents (surface days were never recorded, so none are claimed). Old mail is spread between the known
  moments in delivery order, marked `sentApprox` and shown to the month only. It keeps the words it
  was delivered with (`variant: 'v15'`, `strings.mail.archive.ts`).

**Consequences.**

- A save made before this opens on a plausible date with its history intact and unread marks unmoved.
- No RNG draw is added (ADR-011).
- Editing a copy in the catalog still changes delivered mail that names it. A rewrite must add a new
  key or archive the old text, as this one did.

---

## ADR-045: World stages and correspondence; souls come only from the living

**Status.** Accepted [2026-12-30]. Its correspondence (leads, condensed copies, the letters coloured by the
prominent Sin) is cut down by ADR-046; the stages and the soul accounting stand.

**Context.** The world was meant to notice the player, but its twelve newsletters all arrive early and
nothing carried the second half of a game. The design also needed its soul accounting stated, because
the lore bible still listed "the not-yet-settled dead" among those who can be claimed.

**Decision.**

- **The measure is reach**, `totalSoulsObtained`: monotonic, raised only by `mintSouls`, lowered by nothing.
  It is a proxy for living people lost and is never shown to the player as a toll.
- **Six stages** (`world.ts`): local 0, regional 10⁴, national 10⁵, international 10⁶, worldwide 10⁷,
  civilizational 10⁹. The three middle marks are a decade lower than first proposed: at the proposed
  ones a measured game passed from national to civilizational in half an hour to two hours.
- **Background letters are a table and one rule** (`bulletins.ts`): the current stage's lead, else the letter
  whose span closes soonest, else table order. One at a time; 6 minutes of live play after a lead or a
  newsletter, 12 after any other; at most two dated inside an absence. A skipped stage is never
  reported late: the next lead is sent in a condensed copy that looks back. Story mail is independent.
- **The prominent Sin** colours the national inquiry and the remedy that fails: the highest level; of
  two tied, the larger Devotion, then the order of the Sins; three or more tied, or none, is neutral.
  During an absence it is the one that led at departure.
- **There is no harvest of the already deceased.** One living, corrupted person gives one soul, in the
  transaction that removes them. Reports, spending, binding, loading and migrating give none, and
  neither do Reuben Marsh, Maren Holt or Father Stahl.
- **The balance is not changed here.** The permanent offerings a finished game needs exceed the number
  of people alive (`07`, "The living population"). That is recorded with a proposal, not patched.

**Consequences.**

- The national and world story runs on any build, with no Devotion at all.
- A save from before the tally existed starts from its unspent souls, a lower bound, so its world may
  stand a stage behind.
- Selection uses no randomness.

---

## ADR-046: The inbox cut down to its story

**Status.** Accepted [2026-12-31]. Amends ADR-045. Schema v16 → v17.

**Context.** The inbox had grown to 34 senders and 59 emails. Most were institutions the player meets once,
and they drowned the handful of people the story is about.

**Decision.**

- **Nine senders stay**: Gideon, Father Tom, the parish bulletin, Bishop Crane, Father Stahl, Father Greaves,
  Fausto, Reuben and the Riverside Almanac, with 29 emails between them.
- **Retired**: every newsletter but the Almanac's, every national, foreign and worldwide bulletin, the
  parish pantry, the seismic watch, and Gideon's two letters about his nephew. Nothing in the sim, the calls or
  the achievements hung on any of them.
- **Rewritten**: Reuben's four (new acrostics ALTAR PATH, OBSIDIAN, PERTURBATION, SPIRE RISING, and a new
  address), Stahl's two (harder, and without a prayer), Fausto's third (he has word of the descents from
  Hell and sees nothing from above) and every number of the Almanac, which now runs from delight to despair.
- **The scheduler loses the lead and the condensed copy**, which no remaining letter uses. The rest of its
  rule stands: span closing soonest, then table order; one at a time; 12 minutes apart.
- **The glad fair is not sent at the regional stage**, so that no Almanac is lighter than the one before it.
- **Retired mail leaves old saves** (v16 → v17), delivered or armed. **Rewritten mail already delivered keeps
  its words** (ADR-044): the migration marks it and `strings.mail.archive.ts` holds the text.

**Consequences.**

- The national, international and worldwide stages have fewer letters of their own, and the
  character of the crisis no longer follows the Sin the player fed most.
- `prominentSin`, `departureSin`, `daysSinceStage` and `stageAt` have no reader. They are kept, tested, for the
  next letters that need them; removing them would be a further schema change.
- Selection still uses no randomness, and no existing save's random sequence moves (ADR-011).

---

## ADR-047: The inbox re-timed, and two standing debuffs

**Status.** Accepted [2026-12-31]. Amends ADR-044, ADR-045 and ADR-046. Schema v17 → v18.

**Context.** The author rewrote most of the inbox and moved nearly every trigger earlier, so that the arcs start
inside the first hours. Two letters now cost the player something for as long as they matter.

**Decision.**

- **The parish follows what is offered, not what is obtained**: `devotedSouls`, the Devotion of the eight Sins and
  of the Eternal Sin. Thresholds 1,000, 1,000,000 and 100,000,000.
- **The Almanac's two glad numbers follow time played** (`playSeconds`, 6 and 30 minutes) while under 10,000 souls
  have been offered. The seeded random window of the first number is gone.
- **Every letter has one copy.** The strained and crisis first numbers, the delayed and single-sheet ward reports
  and Father Tom's after-gift letter are retired. The fair's crisis copy becomes a letter of its own,
  `almanac-fairground`: at thirty minutes of play it could practically never have been chosen.
- **The big squash belongs to the 2013 fair**: thirty minutes in, the last fair held is that of 2014.
- **Father Tom's thanks come with the second return**, never ahead of his first letter.
- **Fraying**: Father Stahl's second letter lowers influence generation by 20% from its arrival until his death,
  through `computeModifiers` like every other multiplier. Only the Imperium answer to `the-ward` lifts it.
- **Eclipsed** is the name of the curse in Fausto's fourth letter (×0.33, lifted by deleting it). Both stand first in
  the buffs HUD: an icon in a full red ring, with no countdown.
- **Archived copies carry their replies** where those changed, so a reply already sent reads as it was sent.

**Consequences.**

- An offering is spent on levels, so the parish and the Sin-gated letters now move together.
- A save that already holds Father Stahl's old second letter is not given Fraying: its call may be long past answering.
- A day passes per hour of play, so both glad numbers carry the same date unless a descent falls between them.
- No randomness is drawn, and no save's sequence moves (ADR-011).

---

## ADR-048: The inbox by souls obtained, and the two forms of Fausto's third letter

**Status.** Accepted [2027-01-01]. Amends ADR-045, ADR-046 and ADR-047. Schema v19 → v20.

**Context.** The author revised the whole inbox again: most texts, nearly every trigger, and where the arcs of the
Church and of Fausto branch. The background letters were down to a handful, each with a mark of its own, which
left their scheduler with nothing to choose.

**Decision.**

- **Ten letters follow the souls obtained**, each sent the moment its mark is reached: the five numbers of the
  Almanac, the three parish bulletins and Gideon's two world letters (table in `07-world-and-calendar.md`).
  `devotedSouls` and the play-time windows are gone.
- **The background scheduler is retired** (`bulletins.ts`): the gap, the choice by stage, the letters dated inside
  an absence and `world.mailGap`. `emails.ts` holds the one table.
- **Father Tom always turns**: by the cruel reply, or by the Bishop's letter after the third return. Father Stahl
  follows his turning, and Fausto follows Father Stahl.
- **The threat answers Fausto's second letter**, and his third has two forms: `fausto-3-friend` (the former fourth) or
  `fausto-3-foe`. Both carry the curse. The former third is retired.
- **The debuffs are renamed**: Eclipsed is Reverse crucified, Fraying is Smitten. Their effects are unchanged.
- **The night on the ward is national news**, and no longer the Almanac's. An archived copy may therefore carry its
  own sender.
- **Letters of one arc keep their order**: where one descent can cross two marks, the later letter waits for the
  earlier to arrive (`fr-stahl-2`, `fausto-3-friend`, `reuben-3`, `reuben-4`). Otherwise a shorter wait could
  overtake a longer one, or close a reply that decides the branch before it could be read.

**Consequences.**

- Delivered mail keeps its words, its replies and its sender. The one letter that leaves an old inbox is the former
  `fausto-3`.
- A save that crossed marks before the update receives what it is owed at once, except the Almanac's earlier
  numbers once a later one is held.
- `reuben-2` no longer offers the meeting. One delivered before still does, and it still ends him.
- Only the third of Reuben's letters now holds an acrostic.
- No randomness is drawn, and no save's sequence moves (ADR-011).

---

## Open items not yet decided

These are deliberate non-decisions, dated for revisit.

- **Living-only economy** [2026-12-30]: the compulsory offerings (16,796,160,000 souls) exceed the living
  population of 2015. Proposal and measurements in `07-world-and-calendar.md`; needs a design decision.
- **Visual / art direction recipe constants** [2026-05-14; updated 2026-05-22] — direction and pipeline now resolved by ADR-021. Still open: the exact recipe constants (Pixelize block size, Indexed palette size, grade curve), animation count per layer, and whether UI / grimoire-page surfaces take the same block size as the rooms or a finer one. Will firm up as the first room is built.
- **Audio direction** [2026-05-14] — see ADR-014. The slot is reserved; the content is open.
- **Account-recovery flow** [2026-05-14] — see ADR-009. Magic-link auth leaves users locked out if their email is lost; resolve before launching accounts publicly.
- **Multi-device save chooser UI** [2026-05-14] — see ADR-010. The mechanism is decided; the in-game presentation is not.
- **Sentry or equivalent error tracking** [2026-05-14] — deferred until error volume justifies the integration.
- **Public ladder / Eternal Sin Ladder** [2026-05-14] — deliberately out of scope until ADR-011's anti-tampering posture has server-side replay validation.
- **Vitium Compositum "Slice 3" — roster & effects** [2026-06-12] — **resolved by ADR-027**
  [2026-06-12]: the four subtype-era pairs are retired, Vegas / Crusade carry the percentage
  semantics, the pair effects are the sheet's ×1.1 rate boosts.
- **Orphaned-sigils pass** [2026-06-12] — re-target the 16 sigils neutralized to `inert` by ADR-024
  (#1 Bael, #15 Eligos, #25 Glasya-Labolas, #27 Ronove, #33 Gaap, #37 Phenex, #39 Malphas,
  #41 Focalor, #43 Sabnock, #47 Vual, #53 Camio, #56 Gremory, #57 Ose, #59 Orias, #62 Volac,
  #64 Haures) onto the new Mercatus / Foedera surfaces (depths, penetration, invest costs, Foedus
  tiers) — needs a design decision per sigil.
- **Indagatio pre-acolyte UX** [2026-05-27] — Indagatio's baseline duration (1800 s, per spreadsheet) collides with the one-player-action-at-a-time rule before acolytes exist, so a solo player effectively locks their action queue for 30 minutes per search. The unblocking system is **acolyte delegation** — until that lands, the design tolerates the friction. Pinned here so we don't lower the baseline number reflexively when the real fix is the delegation system.
