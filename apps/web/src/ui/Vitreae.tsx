import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from 'react';
import { strings } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';
import { buildVitreae, type VitreaView } from '../game/vitreae.js';

type SeenVitrea = Extract<VitreaView, { seen: true }>;

// Apertures in cathedral.webp's native 1672 × 941 coordinates. The stone stays still as
// the plates move behind it. Each bay crops a 1184 × 666 plate.
const BAY = 1024;
const PLATE = 1184;
const ARCH = 'M324 746V490C324 294 555 150 835 84C1111 150 1343 294 1343 490V746Z';
const LEFT = 'M0 154Q126 256 148 375L159 415V746H0Z';
const RIGHT = 'M1672 150Q1539 256 1515 375L1507 415V746H1672Z';

function Glass({ windows, index }: { windows: VitreaView[]; index: number }): ReactElement {
  return (
    <svg
      className="vitrea-glass"
      viewBox="0 0 1672 941"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="vitrea-arches">
          <path d={ARCH} />
          <path d={LEFT} />
          <path d={RIGHT} />
        </clipPath>
        <pattern id="vitrea-quarry" width="50" height="80" patternUnits="userSpaceOnUse">
          <rect width="50" height="80" fill="#15110f" />
          <path d="M25 0L50 40L25 80L0 40Z" fill="#1b1614" stroke="#3a3029" strokeWidth="2.5" />
        </pattern>
      </defs>
      <g clipPath="url(#vitrea-arches)">
        {/* One extra bay offscreen on each side lets the next preview slide in even at wraparound. */}
        {[-2, -1, 0, 1, 2].map((offset) => {
          const w = windows[(index + offset + windows.length) % windows.length]!;
          // Keep the subject near the middle without exposing an edge of the source image.
          const x = w.seen ? Math.max(BAY - PLATE, Math.min(0, BAY / 2 - w.focus * PLATE)) : 0;
          return (
            <g key={w.id} className="vitrea" style={{ transform: `translateX(${offset * BAY}px)` }}>
              {w.seen ? (
                <svg x="322" y="82" width={BAY} height="666" overflow="hidden">
                  <image href={w.src} x={x} width={PLATE} height="666" />
                </svg>
              ) : (
                <rect x="322" y="82" width={BAY} height="666" fill="url(#vitrea-quarry)" />
              )}
            </g>
          );
        })}
        <path className="vitrea-shade vitrea-shade-left" d={LEFT} />
        <path className="vitrea-shade vitrea-shade-right" d={RIGHT} />
      </g>
      <path className="vitrea-rim" d={ARCH} fill="none" strokeWidth="5" />
    </svg>
  );
}

export function Vitreae({ onClose }: { onClose: () => void }): ReactElement {
  const state = useGameStore((s) => s.state);
  const windows = buildVitreae(state).flat();
  const total = windows.length;
  const seen = windows.filter((w) => w.seen).length;
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      windows.findIndex((w) => w.seen),
    ),
  );
  const current = windows[index]!;
  const [open, setOpen] = useState<SeenVitrea | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const touch = useRef<React.Touch | null>(null);
  const v = strings.vitreae;
  const count = (n: number): string =>
    v.count.replace('{n}', String(n)).replace('{total}', String(total));

  const move = useCallback(
    (step: number) => {
      setIndex((i) => (i + step + total) % total);
    },
    [total],
  );

  useEffect(() => {
    if (!open) opener.current?.focus();
  }, [open]);

  const closePlate = (): void => setOpen(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') {
        if (open) closePlate();
        else onClose();
      } else if (!open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        move(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, move]);

  return (
    <section className="vitreae" aria-label={v.title}>
      <div
        className="vitreae-wall"
        hidden={!!open}
        style={{ '--light': current.seen ? current.light : 'transparent' } as CSSProperties}
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? e.touches[0]! : null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const end = e.changedTouches[0]!;
          const dx = end.clientX - start.clientX;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(end.clientY - start.clientY)) {
            move(dx < 0 ? 1 : -1);
          }
        }}
      >
        <Glass windows={windows} index={index} />
        <header className="vitreae-header">
          <h1 className="vitreae-title">{v.title}</h1>
          <span className="vitreae-count">{count(seen)}</span>
          <button type="button" className="settings-btn" onClick={onClose}>
            {strings.menu.back}
          </button>
        </header>
        <button
          type="button"
          className="vitrea-prev"
          aria-label={v.previous}
          onClick={() => move(-1)}
        />
        {current.seen && (
          <button
            type="button"
            ref={opener}
            className="vitrea-open"
            aria-label={current.name}
            onClick={() => setOpen(current)}
          />
        )}
        <button type="button" className="vitrea-next" aria-label={v.next} onClick={() => move(1)} />
        <div className="vitrea-caption" aria-live="polite" aria-atomic="true">
          <span className="vitrea-name">{current.seen ? current.name : v.sealed}</span>
          <span className="vitrea-position" role="img" aria-label={count(index + 1)}>
            {windows.map((w, i) => (
              <span key={w.id} aria-current={i === index ? 'true' : undefined} />
            ))}
          </span>
        </div>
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
