import { type ReactElement } from 'react';
import { useGameStore } from '../store/gameStore.js';
import { Katabasis } from '../menus/Katabasis.js';

/**
 * The full-screen Katabasis flow. It renders the cinematic descent
 * (`menus/Katabasis`), where naming Semet raises the Semet screen over the cleared Court (ADR-041).
 * The rise commits the lifetime, and the Anabasis plays over the new one's room (the `anabasis`
 * phase) and lands straight back in it: there is no recap screen (ADR-043).
 */
export function KatabasisModal(): ReactElement | null {
  const phase = useGameStore((s) => s.katabasisPhase);
  return phase !== null ? <Katabasis /> : null;
}
