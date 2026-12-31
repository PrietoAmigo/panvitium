import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { strings } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';
import { buildVitreae, type VitreaView } from '../game/vitreae.js';

/* The Vitreae, opened from the title menu: the stained-glass plates as tiers of lancet windows in a
   dark wall. A plate already seen lights its window and opens in full; one not yet seen is blind
   leaded glass that gives nothing away. The plates are shown crisp, outside the degradation pass:
   in play they pass in an instant, and this is where they can be looked at. */

type SeenVitrea = Extract<VitreaView, { seen: true }>;

/** The lancet, in the units of its viewBox. */
const W = 300;
const H = 345;
const LANCET = `M0 ${H}V184A187.5 187.5 0 0 1 150 0A187.5 187.5 0 0 1 300 184V${H}Z`;
/** The plates are 1672 × 941; one fills the window's height and overflows its sides. */
const PLATE_W = (H * 1672) / 941;

/** The left edge of the plate that centres `focus` in the window without baring either side. */
function plateX(focus: number): number {
  return Math.min(0, Math.max(W - PLATE_W, W / 2 - focus * PLATE_W));
}

function Lancet({ view }: { view: VitreaView }): ReactElement {
  return (
    <svg className="vitrea-glass" viewBox={`-6 -10 ${W + 12} ${H + 16}`} aria-hidden="true">
      {view.seen ? (
        <image
          href={view.src}
          x={plateX(view.focus)}
          y="0"
          width={PLATE_W}
          height={H}
          clipPath="url(#vitrea-lancet)"
        />
      ) : (
        <path d={LANCET} fill="url(#vitrea-quarry)" />
      )}
      <path className="vitrea-lead" d={LANCET} />
      <path className="vitrea-frame" d={LANCET} />
    </svg>
  );
}

export function Vitreae({ onClose }: { onClose: () => void }): ReactElement {
  const state = useGameStore((s) => s.state);
  const [open, setOpen] = useState<SeenVitrea | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const v = strings.vitreae;
  const tiers = buildVitreae(state);
  const windows = tiers.flat();
  const seen = windows.filter((w) => w.seen).length;

  const closePlate = (): void => {
    setOpen(null);
    opener.current?.focus();
  };

  // Escape steps back once: from the open plate to the windows, from the windows to the menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (open) {
        setOpen(null);
        opener.current?.focus();
      } else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <section className="vitreae" aria-label={v.title}>
      <svg className="vitreae-defs" aria-hidden="true">
        <defs>
          <clipPath id="vitrea-lancet">
            <path d={LANCET} />
          </clipPath>
          <pattern id="vitrea-quarry" width="50" height="80" patternUnits="userSpaceOnUse">
            <rect width="50" height="80" fill="#15110f" />
            <path d="M25 0L50 40L25 80L0 40Z" fill="#1b1614" />
            <path d="M25 0L50 40L25 80L0 40Z" fill="none" stroke="#3a3029" strokeWidth="2.5" />
          </pattern>
        </defs>
      </svg>

      <header className="vitreae-header">
        <h1 className="vitreae-title">{v.title}</h1>
        <span className="vitreae-count">
          {v.count.replace('{n}', String(seen)).replace('{total}', String(windows.length))}
        </span>
        <button type="button" className="settings-btn" onClick={onClose}>
          {strings.menu.back}
        </button>
      </header>

      <div className="vitreae-wall">
        {tiers.map((tier) => (
          <ul key={tier[0]?.id} className="vitreae-tier">
            {tier.map((w) =>
              w.seen ? (
                <li key={w.id} className="vitrea" style={{ '--light': w.light } as CSSProperties}>
                  <button
                    type="button"
                    className="vitrea-open"
                    aria-label={w.name}
                    onClick={(e) => {
                      opener.current = e.currentTarget;
                      setOpen(w);
                    }}
                  >
                    <Lancet view={w} />
                    <span className="vitrea-name">{w.name}</span>
                  </button>
                </li>
              ) : (
                <li key={w.id} className="vitrea vitrea--sealed">
                  <Lancet view={w} />
                  <span className="vitrea-name">{v.sealed}</span>
                </li>
              ),
            )}
          </ul>
        ))}
      </div>

      {open && (
        <div className="vitrea-plate" role="dialog" aria-modal="true" aria-label={open.name}>
          <img src={open.src} alt={open.alt} onClick={closePlate} />
          <div className="vitrea-plate-bar">
            <h2 className="vitrea-plate-name">{open.name}</h2>
            <button type="button" className="settings-btn" autoFocus onClick={closePlate}>
              {strings.menu.back}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
