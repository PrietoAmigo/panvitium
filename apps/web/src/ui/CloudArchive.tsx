import { useEffect, useState, type ReactElement } from 'react';
import { strings } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';

/**
 * The Cloud Archive (ADR-009 + ADR-010): the control of its row in Settings, and the launch probe.
 *   - signed-out: an email field and "Send the link".
 *   - signed-in:  the display name over the last-synced time, "Sync now", and a sign-out.
 *
 * A failure is spelled out under the control with a Dismiss button. The conflict-chooser modal
 * (ConflictModal.tsx) is its own component: this one just initiates the sync; if the server returns
 * a conflict the modal takes over, above Settings.
 */
function formatTime(ms: number): string {
  const d = new Date(ms);
  // HH:MM dd/mm — short and locale-agnostic for the indicator.
  const pad = (n: number): string => n.toString().padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/**
 * Asks the server who we are, once per launch. It lives in `App` rather than in Settings because the
 * automatic push on persist needs the answer whether or not Settings is ever opened.
 */
export function CloudArchiveProbe(): null {
  const authReady = useGameStore((s) => s.authReady);
  const refreshUser = useGameStore((s) => s.refreshUser);
  useEffect(() => {
    if (!authReady) void refreshUser();
  }, [authReady, refreshUser]);
  return null;
}

export function CloudArchive(): ReactElement | null {
  const user = useGameStore((s) => s.user);
  const authReady = useGameStore((s) => s.authReady);
  const syncStatus = useGameStore((s) => s.syncStatus);
  const syncError = useGameStore((s) => s.syncError);
  const lastSyncedAt = useGameStore((s) => s.lastSyncedAt);
  const signIn = useGameStore((s) => s.signIn);
  const signOut = useGameStore((s) => s.signOut);
  const syncToServer = useGameStore((s) => s.syncToServer);
  const dismissSyncError = useGameStore((s) => s.dismissSyncError);

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  // Avoid flashing the signed-out form while the initial me-check is in flight.
  if (!authReady) return null;

  const t = strings.sync;
  const syncing = syncStatus === 'syncing';

  const handleSend = (): void => {
    if (!email) return;
    void signIn(email).then(() => setSent(true));
  };

  return (
    <>
      {user ? (
        <div className="settings-control">
          <p className="settings-account">
            <span className="settings-account-name">{user.displayName}</span>
            <span className="settings-account-time">
              {syncing
                ? t.syncing
                : lastSyncedAt === null
                  ? t.syncIdle
                  : `${t.syncedAt} ${formatTime(lastSyncedAt)}`}
            </span>
          </p>
          <button
            type="button"
            className="settings-btn"
            onClick={() => void syncToServer()}
            disabled={syncing}
          >
            {t.syncNow}
          </button>
          <button
            type="button"
            className="settings-btn settings-btn--quiet"
            onClick={() => void signOut()}
          >
            {t.signOut}
          </button>
        </div>
      ) : sent ? (
        <p className="settings-sent" role="status">
          {t.signInHint}
        </p>
      ) : (
        <div className="settings-control">
          <input
            type="email"
            className="settings-field"
            value={email}
            placeholder={t.emailLabel}
            aria-label={t.emailLabel}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button
            type="button"
            className="settings-btn"
            onClick={handleSend}
            disabled={email.length === 0}
          >
            {t.sendLink}
          </button>
        </div>
      )}
      {syncError !== null && (
        <p className="settings-error" role="alert">
          {t.syncError}: {syncError}{' '}
          <button type="button" className="settings-error-dismiss" onClick={dismissSyncError}>
            {t.dismissError}
          </button>
        </p>
      )}
    </>
  );
}
