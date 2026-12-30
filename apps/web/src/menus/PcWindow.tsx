import { useState, type ReactElement } from 'react';
import { civilDateTime } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';

interface PcWindowProps {
  /** Render the real body for a launched program (by its display id, e.g. "Depraedatio"). */
  renderProgram: (id: string) => ReactElement;
  onClose: () => void;
  /** Unread/attention counts per program id (e.g. `{ Emails: 3 }`), shown as a tile badge. */
  badges?: Record<string, number>;
}

const EXECUTABLES = [
  { id: 'Depraedatio', color: '#E95420', glyph: '$' },
  { id: 'Indagatio', color: '#2c7bbe', glyph: '?' },
  { id: 'Analytics', color: '#1f9e8f', glyph: '\u03A3' },
  { id: 'Achievements', color: '#c79a2b', glyph: '★' },
  { id: 'Emails', color: '#9e6b4a', glyph: '\u2709' },
  // A calculator's face: its signs in a 2 × 2 grid (decorative; the tile reads as its name).
  { id: 'Calculator', color: '#5a6170', glyph: '+\u2212\u00D7=', grid: true },
] as const;

// Programs that render their own full window surface (e.g. the Emails mail client) rather than sitting
// in the dark titled card. They fill the desk area directly; the PC titlebar already names them.
const FULLBLEED = new Set<string>([
  'Emails',
  'Depraedatio',
  'Indagatio',
  'Analytics',
  'Calculator',
]);

/** The desktop clock: the date in the game's world (ADR-044), which a descent moves on by months. */
function DesktopClock(): ReactElement | null {
  const now = useGameStore((s) => (s.state ? civilDateTime(s.state.calendar.at) : null));
  return now === null ? null : <span className="pc-clock">{now}</span>;
}

// The Studio desk PC — an Ubuntu-style file manager whose "files" are ritual programs. Full-screen
// shell (does not use PanelShell). The chrome is the design; each launched program's body is the real
// system component, supplied by `renderProgram`.
export function PcWindow({ renderProgram, onClose, badges }: PcWindowProps): ReactElement {
  const [running, setRunning] = useState<string | null>(null);
  return (
    <div className="panel-overlay" onClick={onClose} role="presentation">
      <div
        className="pc-window"
        role="dialog"
        aria-label="The PC"
        onClick={(e) => e.stopPropagation()}
      >
        {running === null ? (
          <>
            <div className="pc-titlebar">
              <div className="pc-tb-left">
                <span className="pc-tb-nav" aria-hidden="true">
                  ‹
                </span>
                <span className="pc-tb-nav pc-tb-nav--off" aria-hidden="true">
                  ›
                </span>
                <span className="pc-location">opera</span>
              </div>
              <div className="pc-tb-right">
                <DesktopClock />
                <button type="button" className="pc-winbtn" onClick={onClose} aria-label="Close">
                  {'\u00D7'}
                </button>
              </div>
            </div>
            <div className="pc-body">
              <aside className="pc-sidebar">
                <span className="pc-side-head">Places</span>
                <span className="pc-side-item">Recent</span>
                <span className="pc-side-item">Starred</span>
                <span className="pc-side-item">Home</span>
                <span className="pc-side-item pc-side-item--active">opera</span>
                <span className="pc-side-item">Trash</span>
              </aside>
              <div className="pc-files">
                {EXECUTABLES.map((e) => {
                  const badge = badges?.[e.id] ?? 0;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      className="pc-file"
                      onClick={() => setRunning(e.id)}
                    >
                      <span className="pc-file-icon" style={{ background: e.color }}>
                        {'grid' in e ? (
                          <span className="pc-file-glyph-grid" aria-hidden="true">
                            {[...e.glyph].map((c) => (
                              <span key={c}>{c}</span>
                            ))}
                          </span>
                        ) : (
                          e.glyph
                        )}
                        {badge > 0 && (
                          <span className="pc-file-badge" aria-label={`${badge} unread`}>
                            {badge}
                          </span>
                        )}
                      </span>
                      <span className="pc-file-name">{e.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="pc-titlebar pc-titlebar--app">
              <div className="pc-tb-left">
                <button type="button" className="pc-tb-back" onClick={() => setRunning(null)}>
                  ‹ Files
                </button>
                <span className="pc-location">{running}</span>
              </div>
              <div className="pc-tb-right">
                <DesktopClock />
                <button type="button" className="pc-winbtn" onClick={onClose} aria-label="Close">
                  {'\u00D7'}
                </button>
              </div>
            </div>
            <div className={'pc-app' + (FULLBLEED.has(running) ? ' pc-app--fullbleed' : '')}>
              {FULLBLEED.has(running) ? (
                renderProgram(running)
              ) : (
                <div className="pc-app-card">
                  <h3 className="pc-app-title">{running}</h3>
                  {renderProgram(running)}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
