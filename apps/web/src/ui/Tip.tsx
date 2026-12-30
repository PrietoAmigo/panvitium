import {
  cloneElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import './tip.css';

/** One line of a hover card: a bare clause, number first ("+50% suicide rate"), no full stop. */
export interface TipLine {
  readonly text: string;
  /** A cost or a cut: the line reads in the debuff red. */
  readonly debuff?: boolean;
}

/** What a hover card says. Keep it to the name and the fewest clauses that carry the numbers. */
export interface TipContent {
  /** The thing hovered, in small caps. */
  readonly name: string;
  readonly lines?: readonly TipLine[];
  /** A closing figure or status, set in tabular numerals ("18m 4s remaining"). */
  readonly foot?: string;
  /** The name's colour; gold leaf by default. */
  readonly accent?: string;
}

type TipSide = 'top' | 'right';

/** The handlers a tip adds to its target, which must be a DOM element with none of these its own. */
interface TipTargetProps {
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave?: () => void;
  onPointerDown?: () => void;
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: () => void;
}

/** Air between the card and its target, and between the card and the viewport's edge, in px. */
const GAP = 12;
const EDGE = 8;
/** How long the pointer rests on a control before a card that only names it shows, in ms. */
export const NAME_DELAY_MS = 400;

/** Closes the card now open (or about to open): only one shows at a time, across the whole app. */
let closeCurrent: (() => void) | null = null;

function TipCard({
  tip,
  side,
  anchor,
}: {
  tip: TipContent;
  side: TipSide;
  anchor: HTMLElement;
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  // Re-placed after every render: a live card's text, and so its size, changes with the tick.
  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    const a = anchor.getBoundingClientRect();
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let x = a.right + GAP;
    let y = a.top;
    if (side === 'top') {
      x = a.left + a.width / 2 - w / 2;
      y = a.top - GAP - h;
      if (y < EDGE) y = a.bottom + GAP;
    }
    card.style.left = `${Math.max(EDGE, Math.min(x, window.innerWidth - w - EDGE))}px`;
    card.style.top = `${Math.max(EDGE, Math.min(y, window.innerHeight - h - EDGE))}px`;
  });

  return createPortal(
    <div
      ref={ref}
      className="tip-card"
      aria-hidden="true"
      style={tip.accent ? ({ '--tip-accent': tip.accent } as CSSProperties) : undefined}
    >
      <span className="tip-card-name">{tip.name}</span>
      {tip.lines?.map((l, i) => (
        <span key={i} className={'tip-card-line' + (l.debuff ? ' is-debuff' : '')}>
          {l.text}
        </span>
      ))}
      {tip.foot !== undefined && <span className="tip-card-foot">{tip.foot}</span>}
    </div>,
    document.body,
  );
}

/**
 * The game's one hover card, in place of the browser's own `title` tooltip (which ESLint bars): wrap
 * any DOM element and hovering it, or reaching it by keyboard, opens the card beside it. The look is
 * the temporary-buffs HUD's details card (Claude Design handoff), drawn over everything from
 * `document.body` so no panel clips it.
 *
 * A card with lines opens at once and stays while the pointer does. A card that only names a control
 * waits a moment and gives way to a press, so sweeping over a keypad does not strobe.
 *
 * The card is visual only (`aria-hidden`): the target must carry the same words itself, in its
 * accessible name or an `aria-description`. A null `tip` leaves the target bare.
 */
export function Tip({
  tip,
  side = 'top',
  children,
}: {
  tip: TipContent | null;
  side?: TipSide;
  children: ReactElement<TipTargetProps>;
}): ReactElement {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const nameOnly = (tip?.lines?.length ?? 0) === 0;

  const close = useCallback((): void => {
    window.clearTimeout(timer.current);
    if (closeCurrent === close) closeCurrent = null;
    setAnchor(null);
  }, []);

  const open = (el: HTMLElement): void => {
    if (closeCurrent !== close) closeCurrent?.();
    closeCurrent = close;
    window.clearTimeout(timer.current);
    if (nameOnly) timer.current = window.setTimeout(() => setAnchor(el), NAME_DELAY_MS);
    else setAnchor(el);
  };

  // The target can go while hovered (a buff runs out, a panel closes) and never see the pointer leave.
  useEffect(() => close, [close]);

  // A card does not follow its target: it closes when the target scrolls or the window resizes.
  useEffect(() => {
    if (!anchor) return undefined;
    const onScroll = (e: Event): void => {
      if (e.target instanceof Node && e.target.contains(anchor)) close();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [anchor, close]);

  // Bare or not, the target keeps its place in the tree, so gaining or losing a tip never remounts it.
  return (
    <>
      {tip
        ? cloneElement(children, {
            // Pointer events, not mouse events: React drops the latter on a disabled button, and a
            // sealed control is the one that most needs to say why.
            onPointerEnter: (e) => open(e.currentTarget),
            onPointerLeave: close,
            ...(nameOnly ? { onPointerDown: close } : {}),
            // Keyboard focus only: a click also focuses, and must not leave a card behind.
            onFocus: (e) => {
              if (e.target.matches(':focus-visible')) open(e.currentTarget);
            },
            onBlur: close,
          })
        : children}
      {tip && anchor && <TipCard tip={tip} side={side} anchor={anchor} />}
    </>
  );
}
