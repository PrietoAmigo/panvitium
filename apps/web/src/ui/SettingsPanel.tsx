import { Children, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { strings } from '@panvitium/shared';
import { useGameStore } from '../store/gameStore.js';
import { CloudArchive } from './CloudArchive.js';

/**
 * Settings: a fixed gear in the top-right, and the full-screen menu it opens (the title menu's entry
 * opens the same one). The menu is a ledger with every setting in view: one ruled row each, its name
 * and hint on the left and its control on the right, grouped under Sound, Pop-ups and Save. The
 * first two groups are this device's preferences; Save holds the Cloud Archive, the export and import
 * of a save, and the guarded hard reset. A new setting is one more `Row`.
 *
 * The gear carries a red mark while a signed-in player's saves are failing to reach the cloud.
 */
export function SettingsPanel(): ReactElement {
  const open = useGameStore((s) => s.settingsOpen);
  const openSettings = useGameStore((s) => s.openSettings);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const syncFailing = useGameStore((s) => s.user !== null && s.syncStatus === 'error');
  return (
    <>
      <button
        type="button"
        className="settings-gear"
        aria-label={strings.settings.title}
        {...(syncFailing ? { 'aria-description': strings.sync.syncError } : {})}
        onClick={openSettings}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2.5l1.3 2.4 2.7-.6.5 2.7 2.4 1.3-1 2.5 1 2.5-2.4 1.3-.5 2.7-2.7-.6L12 21.5l-1.3-2.4-2.7.6-.5-2.7-2.4-1.3 1-2.5-1-2.5 2.4-1.3.5-2.7 2.7.6L12 2.5z"
          />
        </svg>
        {syncFailing && <span className="settings-gear-alert" aria-hidden="true" />}
      </button>
      {open && <SettingsOverlay onClose={closeSettings} />}
    </>
  );
}

/** One group of the ledger: its name in the margin, its rows beside it. It takes a share of the
 *  screen per row, so every row on the page stands equally tall. */
function Group({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="settings-group" style={{ flexGrow: Children.count(children) }}>
      <h2 className="settings-group-title">{title}</h2>
      <div className="settings-rows">{children}</div>
    </section>
  );
}

/** One setting: what it is on the left, its control on the right. */
function Row({
  name,
  hint,
  children,
}: {
  name: string;
  hint: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="settings-row">
      <div>
        <h3 className="settings-name">{name}</h3>
        <p className="settings-hint">{hint}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}

function SettingsOverlay({ onClose }: { onClose: () => void }): ReactElement {
  const exportSave = useGameStore((s) => s.exportSave);
  const importSave = useGameStore((s) => s.importSave);
  const hardReset = useGameStore((s) => s.hardReset);
  const showUnveiling = useGameStore((s) => s.preferences.showUnveiling);
  const setShowUnveiling = useGameStore((s) => s.setShowUnveiling);
  const musicVolume = useGameStore((s) => s.preferences.musicVolume);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);

  const [exported, setExported] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const s = strings.settings;

  const doExport = (): void => {
    setExported(exportSave() ?? '');
    setCopied(false);
  };
  const doCopy = (): void => {
    if (!exported) return;
    void navigator.clipboard?.writeText(exported).then(
      () => setCopied(true),
      () => {
        /* clipboard unavailable — the field is selectable as a fallback */
      },
    );
  };
  const doImport = (): void => {
    const text = importText.trim();
    if (!text) return;
    if (importSave(text)) onClose();
    else setImportError(true);
  };
  const doReset = (): void => {
    hardReset();
    onClose();
  };

  return (
    <div className="settings-modal" role="dialog" aria-label={s.title}>
      <div className="settings-ledger">
        <header className="settings-header">
          <h1 className="settings-title">{s.title}</h1>
          <button type="button" className="settings-btn" onClick={onClose}>
            {s.close}
          </button>
        </header>

        <Group title={s.soundTitle}>
          <Row name={s.musicVolume} hint={s.musicHint}>
            <div className="settings-control">
              <input
                type="range"
                className="settings-range"
                min={0}
                max={100}
                step={5}
                value={musicVolume}
                style={{ '--fill': `${musicVolume}%` } as CSSProperties}
                aria-label={s.musicVolume}
                aria-valuetext={`${musicVolume}%`}
                onChange={(e) => setMusicVolume(Number(e.currentTarget.value))}
              />
              <span className="settings-range-value" aria-hidden="true">
                {musicVolume}%
              </span>
            </div>
          </Row>
        </Group>

        <Group title={s.popupsTitle}>
          <Row name={s.showUnveiling} hint={s.unveilingHint}>
            <div className="settings-switch" role="radiogroup" aria-label={s.showUnveiling}>
              {[true, false].map((value) => (
                <label key={String(value)}>
                  <input
                    type="radio"
                    name="settings-unveiling"
                    checked={showUnveiling === value}
                    onChange={() => setShowUnveiling(value)}
                  />
                  <span>{value ? s.on : s.off}</span>
                </label>
              ))}
            </div>
          </Row>
        </Group>

        <Group title={s.saveTitle}>
          <Row name={strings.sync.title} hint={strings.sync.intro}>
            <CloudArchive />
          </Row>

          <Row name={s.exportTitle} hint={s.exportHint}>
            <div className="settings-control">
              {exported === null ? (
                <button type="button" className="settings-btn" onClick={doExport}>
                  {s.export}
                </button>
              ) : (
                <>
                  <input
                    type="text"
                    className="settings-field"
                    readOnly
                    value={exported}
                    aria-label={s.exportTitle}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button type="button" className="settings-btn" onClick={doCopy}>
                    {copied ? s.copied : s.copy}
                  </button>
                </>
              )}
            </div>
          </Row>

          <Row name={s.importTitle} hint={s.importHint}>
            <div className="settings-control">
              <input
                type="text"
                className="settings-field"
                value={importText}
                placeholder={s.importPlaceholder}
                aria-label={s.importTitle}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(false);
                }}
              />
              <button
                type="button"
                className="settings-btn"
                onClick={doImport}
                disabled={importText.trim().length === 0}
              >
                {s.import}
              </button>
            </div>
            {importError && (
              <p className="settings-error" role="alert">
                {s.importError}
              </p>
            )}
          </Row>

          <Row name={s.resetTitle} hint={s.resetHint}>
            <div className="settings-control">
              {confirmReset ? (
                <>
                  <span className="settings-prompt">{s.resetConfirm}</span>
                  <button
                    type="button"
                    className="settings-btn settings-btn--erase"
                    onClick={doReset}
                  >
                    {s.resetYes}
                  </button>
                  <button
                    type="button"
                    className="settings-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    {s.cancel}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="settings-btn settings-btn--danger"
                  onClick={() => setConfirmReset(true)}
                >
                  {s.reset}
                </button>
              )}
            </div>
          </Row>
        </Group>
      </div>
    </div>
  );
}
