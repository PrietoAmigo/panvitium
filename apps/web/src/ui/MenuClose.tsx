import type { ReactElement } from 'react';

interface MenuCloseProps {
  onClose: () => void;
  label?: string;
  className?: string;
  autoFocus?: boolean;
}

/** A gold cross set on the diagonal. The long arm starts at the upper right. */
export function MenuClose({
  onClose,
  label = 'Close',
  className,
  autoFocus,
}: MenuCloseProps): ReactElement {
  return (
    <button
      type="button"
      className={className ? `menu-close ${className}` : 'menu-close'}
      aria-label={label}
      autoFocus={autoFocus}
      onClick={(event) => {
        // Some menus also dismiss when their backdrop is clicked.
        event.stopPropagation();
        onClose();
      }}
    >
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <path
          fill="currentColor"
          transform="rotate(45 16 16)"
          d="M16 1L16.84375 5.5V15.15625H22.125V16.84375H16.84375V24
             H15.15625V16.84375H9.875V15.15625H15.15625V5.5Z"
        />
      </svg>
    </button>
  );
}
