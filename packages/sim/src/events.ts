/**
 * Outcome events — the transient record of what an Opera action produced (02 §2), surfaced to the
 * UI for the outcome ledgers and the Unveiling. These are NOT part of the persisted state; `tick` returns the
 * events generated that tick and the caller decides what to show.
 */
import { type Tier } from './probability.js';

export interface OutcomeEvent {
  readonly actionId: string;
  readonly tier: Tier;
  /** Net change this outcome caused, for a one-line summary. */
  readonly soulsDelta: number;
  readonly reprobateDelta: number;
  readonly goldDelta: number;
  /**
   * Who produced this outcome. Absent ⇒ the player's own action (the default). Acolyte delegations
   * tag their outcomes so a consumer can separate them; PI's automatic asset tracing (the account's
   * free Indagatio) tags `tracing`. The UI's outcome ledgers show player and tracing outcomes.
   * Transient (events are not persisted).
   */
  readonly source?: EventSource;
  /** Maleficium ids surfaced into the Emptio list this outcome (Indagatio). */
  readonly maleficiaSurfaced?: readonly string[];
  /** Maleficium ids added to the player's inventory this outcome (Emptio purchase). */
  readonly maleficiaAcquired?: readonly string[];
  /** Maleficium ids dropped from the Emptio list (Emptio failure terrible/apocalyptic). */
  readonly maleficiaLost?: readonly string[];
  /**
   * The maleficium an Emptio was buying, whatever the tier made of the deal: a Bad one names no
   * relic in the three lists above, so a log line reads the target from here (Emptio only).
   */
  readonly target?: string;
}

/** The origin of an outcome event. */
export type EventSource = 'player' | 'acolyte' | 'tracing';
