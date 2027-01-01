import { type ReactNode, type ReactElement } from 'react';
import { MenuClose } from '../ui/MenuClose.js';

export type PanelVariant = 'scroll' | 'stone' | 'cabinet';

interface PanelShellProps {
  title: string;
  onClose: () => void;
  variant?: PanelVariant;
  hideHeader?: boolean;
  children: ReactNode;
}

// The framed overlay shared by the parchment (scroll), stone (altar) and wooden
// (cabinet) panels. Click-outside and the × both close. Magna Goetia, the PC and
// Katabasis render their own full-screen shells instead — they don't use this.
export function PanelShell({
  title,
  onClose,
  variant,
  hideHeader,
  children,
}: PanelShellProps): ReactElement {
  return (
    <div className="panel-overlay" onClick={onClose} role="presentation">
      <div
        className={'panel' + (variant ? ' panel--' + variant : '')}
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        {hideHeader ? (
          <MenuClose className="panel-close--float" onClose={onClose} />
        ) : (
          <header className="panel-header">
            <h2 className="panel-title">{title}</h2>
            <MenuClose onClose={onClose} />
          </header>
        )}
        <div className="panel-body">{children}</div>
      </div>
    </div>
  );
}
