import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useGameLoop } from './game/useGameLoop.js';
import { useIncomingCall } from './game/useIncomingCall.js';
import { useAltarSigil } from './game/useAltarSigil.js';
import { buildCallInView, buildCallOutView, eligibleCallIds } from './game/callIn.js';
import { ROOMS } from './menus/menus.data.js';
import { RoomView } from './menus/RoomView.js';
import { SmartphoneCallIn } from './menus/SmartphoneCallIn.js';
import { boundVisualsFor } from './menus/degrade.data.js';
import { MagnaGoetiaBook } from './menus/MagnaGoetiaBook.js';
import type { RoomId, PanelId, HotspotAction } from './menus/types.js';
import { buildGoetia } from './game/invocations.js';
import { Loculi, PcDesk, ChthonicLogos, PhoneDialer } from './ui/panels.js';
import { InfluenceGoldHud } from './ui/InfluenceGoldHud.js';
import { DesidiaHud } from './ui/DesidiaHud.js';
import { BuffsHud } from './ui/BuffsHud.js';
import { usePrefersReducedMotion } from './ui/usePrefersReducedMotion.js';
import { AchievementToast } from './ui/AchievementToast.js';
import { Unveiling } from './ui/Unveiling.js';
import { KatabasisModal } from './ui/KatabasisModal.js';
import { CloudArchiveProbe } from './ui/CloudArchive.js';
import { ConflictModal } from './ui/ConflictModal.js';
import { SettingsPanel } from './ui/SettingsPanel.js';
import { TitleSequence } from './ui/TitleSequence.js';
import { Jumpscare, JUMPSCARE_IMG } from './ui/Jumpscare.js';
import { EmptyHandedWarning } from './ui/EmptyHandedWarning.js';
import { FirstDescent, primeFirstDescent, releaseFirstDescent } from './ui/FirstDescent.js';
import { Subliminal } from './ui/Subliminal.js';
import { PanvitiumEnd } from './ui/PanvitiumEnd.js';
import { useRandomSubliminals } from './game/useRandomSubliminals.js';
import { useImperiumSubliminal } from './game/useImperiumSubliminal.js';
import { codePlatesShown } from './game/subliminals.js';
import { preloadImage } from './menus/DegradedScene.js';
import { useGameStore } from './store/gameStore.js';
import { audio, summonCue } from './audio/audio.js';
import { BackgroundMusic } from './audio/BackgroundMusic.js';
import { strings } from '@panvitium/shared';
import {
  ACTIONS,
  actionUnlocked,
  emptyHandedWarningDue,
  eternalSinRevealed,
  firstDescentDue,
} from '@panvitium/sim';

/**
 * The full-screen Magna Goetia grimoire, wired to real state. Kept as its own subscriber so its
 * per-tick re-render (soul cost tracks the pool) stays local and doesn't re-render the room shell.
 */
function GoetiaBook({ onClose }: { onClose: () => void }): ReactElement {
  const state = useGameStore((s) => s.state);
  const summon = useGameStore((s) => s.summon);
  const banish = useGameStore((s) => s.banish);
  const view = state ? buildGoetia(state) : { invokingPower: '0', entries: [] };
  // A successful Summon may carry a cue (the Banshee's rare scream); played on the click itself, so
  // the user gesture satisfies the browser's autoplay policy. A refused summon never sounds.
  const onSummon = (id: string): void => {
    if (!summon(id)) return;
    const cue = summonCue(id);
    if (cue !== null) audio.play(cue);
  };
  return (
    <MagnaGoetiaBook
      entries={view.entries}
      invokingPower={view.invokingPower}
      onSummon={onSummon}
      onDispel={banish}
      onClose={onClose}
    />
  );
}

export function App(): ReactElement {
  useGameLoop();

  const [room, setRoom] = useState<RoomId>('altar');
  const [panel, setPanel] = useState<PanelId | null>(null);
  // The incoming call the player has answered (its id), shown as the full-screen call-in stage; null
  // when no call is on the line.
  const [answeredCall, setAnsweredCall] = useState<string | null>(null);
  // The outgoing call the player placed from the dialer (docs/PANVITIUM-CALLS-OUT.md), played on the
  // same stage; null when none. At most one of the two is ever set: the line is busy while either is.
  const [placedCall, setPlacedCall] = useState<string | null>(null);
  const onCall = answeredCall !== null || placedCall !== null;
  const katabasisPhase = useGameStore((s) => s.katabasisPhase);
  const openKatabasis = useGameStore((s) => s.openKatabasis);
  const beginKatabasis = useGameStore((s) => s.beginKatabasis);
  const warnEmptyHanded = useGameStore((s) => s.warnEmptyHanded);
  const emptyHandedWarning = useGameStore((s) => s.emptyHandedWarning);
  const endEmptyHandedWarning = useGameStore((s) => s.endEmptyHandedWarning);
  const playFirstDescent = useGameStore((s) => s.playFirstDescent);
  const firstDescentPlaying = useGameStore((s) => s.firstDescentPlaying);
  const endFirstDescent = useGameStore((s) => s.endFirstDescent);
  // Whether the next commit that the empty-handed warning lets through plays the first-descent
  // cinematic (a stable primitive, so App does not re-render every tick).
  const firstDescentNext = useGameStore((s) =>
    s.state ? firstDescentDue(s.state) && !emptyHandedWarningDue(s.state) : false,
  );
  const titleOpen = useGameStore((s) => s.titleOpen);
  const ready = useGameStore((s) => s.ready);

  // Inputs to incoming-call requirement-gating, each a stable primitive so App does not re-render
  // every tick: lifetime descents, the Fausto "friendly" branch (open until the threat reply is
  // sent), and a stable join of the inbox ids (unchanged across ticks unless mail actually arrives).
  const katabasisCount = useGameStore((s) => s.state?.katabasisCount ?? 0);
  const fcFriendly = useGameStore((s) => s.state?.lifetime.flagFCThreatSent !== true);
  const inboxKey = useGameStore((s) =>
    s.state ? s.state.lifetime.inbox.map((e) => e.id).join('|') : '',
  );
  // The unlocked Opera actions, as a stable join (changes only when a Sin level unlocks a rite).
  const unlockedKey = useGameStore((s) => {
    const state = s.state;
    if (!state) return '';
    return Object.values(ACTIONS)
      .filter((def) => actionUnlocked(state, def))
      .map((def) => def.id)
      .join('|');
  });

  // Fausto's curse (05): while his fourth letter sits unbroken in the inbox, the room sways and
  // doubles — the "Vertigo" degrade layer. Read straight off the flag; the pass eases it in/out.
  const curseActive = useGameStore((s) => s.state?.lifetime.flagFaustoCurse === true);
  // Desidia (the time-acceleration toggle): while active the room reads as a VHS tape shuttled forward, the
  // fast-forward degrade layer. Read straight off the flag; the pass eases it in/out.
  const desidiaActive = useGameStore((s) => s.state?.desidiaActive === true);
  // The curse's sway/zoom/double-vision and the fast-forward tracking motion are vestibular triggers;
  // honour prefers-reduced-motion (each layer drops its sub-effects).
  const reducedMotion = usePrefersReducedMotion();
  // The currently-bound invocations. Select a stable primitive key (the sorted set of active ids)
  // so the room only re-renders when the summoned set actually changes, not every 10 Hz tick;
  // RoomView composites the designed display for any id that has one through the degradation pass.
  const summonedKey = useGameStore((s) => {
    const inv = s.state?.lifetime.invocations;
    if (!inv) return '';
    return Object.keys(inv)
      .filter((id) => (inv[id] ?? 0) > 0)
      .sort()
      .join(',');
  });
  const summoned = useMemo(() => (summonedKey ? summonedKey.split(',') : []), [summonedKey]);

  // The Altar backdrop varies with the acolyte count (0–4). A stable primitive selector, so this
  // only re-renders the room when an acolyte is gained/lost, not every tick.
  const acolytes = useGameStore((s) => s.state?.lifetime.acolytes.length ?? 0);

  // The one-time Doppelgänger jumpscare. It arms when a Doppelgänger is bound for the FIRST time ever
  // (the permanent `flagDoppelgaengerSeen` is still unset) and the player is in the Studio; the next
  // interaction (PC / phone / Logos / the door) then triggers the scare instead of its action.
  const doppelgaengerSeen = useGameStore((s) => s.state?.flagDoppelgaengerSeen ?? false);
  // The Studio's bound figures, for the answered-call stage: it paints the Studio over the room, so
  // it composites the same figures the room does (picking up the phone never dismisses them).
  const studioFigures = useMemo(
    () => boundVisualsFor('studio', summoned, doppelgaengerSeen),
    [summoned, doppelgaengerSeen],
  );
  const markDoppelgaengerSeen = useGameStore((s) => s.markDoppelgaengerSeen);
  // Applies a chosen incoming-call option's effects to the game state (docs/PANVITIUM-CALLS-IN.md).
  const answerCall = useGameStore((s) => s.answerCall);
  // Records a picked-up call in the save, so an answered once-only call (lore, easter egg) never
  // rings again, even after a reload.
  const markCallAnswered = useGameStore((s) => s.markCallAnswered);
  // The answered calls, as a stable primitive join (changes only when a call is picked up).
  const answeredKey = useGameStore((s) => (s.state?.callsAnswered ?? []).join('|'));
  // The placed outgoing calls, as a stable primitive join (changes only when a dialled number connects).
  const placedKey = useGameStore((s) => (s.state?.callsPlaced ?? []).join('|'));
  const [jumpscareArmed, setJumpscareArmed] = useState(false);
  const [jumpscare, setJumpscare] = useState(false);
  const doppelgaengerBound = summoned.includes('doppelgaenger');
  useEffect(() => {
    // Arm once the conditions hold (bound + first time + in the Studio). Stays armed until the next
    // interaction consumes it, so even leaving via the door triggers the scare rather than escaping it.
    if (room === 'studio' && doppelgaengerBound && !doppelgaengerSeen) {
      setJumpscareArmed(true);
      // Decode the plate now (while armed) so the overlay paints it on its first frame — no black flash.
      preloadImage(JUMPSCARE_IMG);
    }
  }, [room, doppelgaengerBound, doppelgaengerSeen]);

  // The altar sigil (Claude Design "Altar sigil" handoff): clicking the altar raises the Katabasis
  // sigil over the room with STATUS QUO beneath it. The second press on the sigil commits the
  // descent (the teardown + freeze, then the Exstinctio transition into the flow); STATUS QUO opens the
  // read-only Ledger. Untouched for 4 s, it fades away. A commit made with no souls in hand before
  // the playthrough's first descent does not descend: the sigil goes down and the empty-handed warning plays
  // instead (checked before any teardown); the next commit descends as usual. The playthrough's
  // first commit that does descend plays the first-descent cinematic before the Exstinctio transit: the
  // descent itself (teardown, freeze, transit) begins at the cinematic's hand-off, late in its fall.
  // Once Semet is named (the Eternal Sin revealed) and the player has risen through Anabasis, the
  // altar raises the golden seal of Semet instead of the Katabasis sigil. Its presses mirror the
  // descent's (show, arm, commit), but the commit ends the game: the black, then PANVITIUM.
  const semetAltar = useGameStore((s) => (s.state ? eternalSinRevealed(s.state) : false));
  const [gameEnded, setGameEnded] = useState(false);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const descend = (): void => {
    beginKatabasis();
    audio.play('katabasis');
  };
  const altarSigil = useAltarSigil({
    onDescend: () => {
      if (semetAltar) {
        setGameEnded(true);
        return;
      }
      if (warnEmptyHanded()) return;
      if (playFirstDescent()) return;
      descend();
    },
    onStatusQuo: () => {
      openKatabasis();
      audio.play('panel-open');
    },
  });
  const dismissAltarSigil = altarSigil.dismiss;
  // The cinematic's plates decode, and its dissolve bakes, the moment the sigil rises with the
  // cinematic next in line, so it never shows an empty frame. Put away with no commit, the sigil
  // lets the baked frames go; a commit leaves them to the cinematic, which lets them go at its end.
  const altarSigilUp = altarSigil.phase !== 'off';
  useEffect(() => {
    if (!altarSigilUp || !firstDescentNext || semetAltar) return undefined;
    primeFirstDescent();
    return () => {
      if (!useGameStore.getState().firstDescentPlaying) releaseFirstDescent();
    };
  }, [altarSigilUp, firstDescentNext, semetAltar]);

  // The descent takes the full screen; close any grimoire panel (and put the sigil away) when it opens.
  useEffect(() => {
    if (katabasisPhase === null) return;
    setPanel(null);
    dismissAltarSigil();
  }, [katabasisPhase, dismissAltarSigil]);

  // A call may ring during eligible active play in the Studio: live session, not in the title or a
  // descent, no call already answered, no jumpscare (06-smartphone-content.md §2: active play only,
  // dark in Katabasis). A Studio menu (PC, Logos, the dialer) does NOT silence the line — the phone
  // still rings behind it (you hear it; close the menu and tap the phone to answer).
  const callInEnabled =
    ready &&
    katabasisPhase === null &&
    !titleOpen &&
    room === 'studio' &&
    !onCall &&
    !jumpscare &&
    !emptyHandedWarning &&
    !firstDescentPlaying &&
    !gameEnded;
  // The requirement context, read both by the draw and by the answered call's gated options (the
  // Imperium answer to Father Stahl). Memoised off the primitive inputs so it changes only when the
  // gated state does, not every tick.
  const callCtx = useMemo(
    () => ({
      katabasisCount,
      fcFriendly,
      receivedEmailIds: new Set(inboxKey ? inboxKey.split('|') : []),
      unlockedActions: new Set(unlockedKey ? unlockedKey.split('|') : []),
    }),
    [katabasisCount, fcFriendly, inboxKey, unlockedKey],
  );
  // Only calls whose requirements are met may be drawn (e.g. the mutually-exclusive Succubus/Astiwihad
  // lines, gated on the Fausto branch).
  const eligibleIds = useMemo(() => eligibleCallIds(callCtx), [callCtx]);
  const answeredIds = useMemo(
    () => new Set(answeredKey ? answeredKey.split('|') : []),
    [answeredKey],
  );
  const { ringing, answer } = useIncomingCall(callInEnabled, eligibleIds, answeredIds);

  // Subliminal plates (game/subliminals.ts): the head of the store's queue flashes over everything.
  // Fausto's are queued by the tick the moment one of his letters is earned, wherever the player is;
  // the random ones surface about once every six minutes of live play, anywhere but the title, a
  // descent, an answered call, the jumpscare, the empty-handed warning, the first-descent
  // cinematic or the end. Fausto's wait in the queue while the warning, the cinematic or the end
  // plays.
  const subliminal = useGameStore((s) => s.subliminalQueue[0] ?? null);
  const flashSubliminal = useGameStore((s) => s.flashSubliminal);
  const onRecordingEnded = useImperiumSubliminal(flashSubliminal);
  const dismissSubliminal = useGameStore((s) => s.dismissSubliminal);
  // The two code plates surface only from Father Stahl's first letter until the player dials the
  // number they spell (the rectory call is placed).
  const codePlates = useMemo(
    () => codePlatesShown(callCtx.receivedEmailIds, new Set(placedKey ? placedKey.split('|') : [])),
    [callCtx, placedKey],
  );
  useRandomSubliminals(
    ready &&
      !titleOpen &&
      katabasisPhase === null &&
      !onCall &&
      !jumpscare &&
      !emptyHandedWarning &&
      !firstDescentPlaying &&
      !gameEnded,
    codePlates,
    flashSubliminal,
  );
  const callInView = answeredCall
    ? buildCallInView(answeredCall, callCtx)
    : placedCall
      ? buildCallOutView(placedCall)
      : null;
  // Defensive: a call id that has no view (would never happen for catalogue ids) must not strand the
  // line — clear it so a new call can ring.
  useEffect(() => {
    if (onCall && callInView === null) {
      setAnsweredCall(null);
      setPlacedCall(null);
    }
  }, [onCall, callInView]);

  // The background music plays whenever the player is in the world above: from the title's dismissal,
  // and again from each landing out of Anabasis. A committed descent silences it from its first moment
  // (the first-descent cinematic included), as does the end; the Ledger (STATUS QUO) commits nothing,
  // so it plays on there. Its drums join it in the Altar Room alone.
  const inDescent = useGameStore(
    (s) => s.katabasisPhase === 'anabasis' || s.state?.inKatabasis === true,
  );
  const musicPlaying = ready && !titleOpen && !inDescent && !firstDescentPlaying && !gameEnded;

  const handleAction = (action: HotspotAction): void => {
    // While armed, the player's very next interaction is replaced by the one-time Doppelgänger scare
    // (no menu opens, no room change). Consume the arming, mark it seen (permanent + persisted), and
    // raise the overlay. Guard on `jumpscare` so a stray event during the scare can't re-fire it.
    if (jumpscareArmed && !jumpscare) {
      setJumpscareArmed(false);
      setJumpscare(true);
      markDoppelgaengerSeen();
      return;
    }
    if (action.type === 'door') {
      // Leaving puts the altar sigil away at once (no fade).
      altarSigil.dismiss();
      setRoom(action.to);
      audio.play('room-change');
    } else if (action.type === 'altar') {
      // The altar raises its sigil over the room (clicked again, the sigil's timer restarts).
      // Nothing is torn down until the sigil's second press.
      altarSigil.showAltar();
      audio.play('panel-open');
    } else if (action.panel === 'phone' && ringing !== null) {
      // A call is ringing on the desk: answering the incoming call takes priority over opening the
      // dial-out pad. Tapping the phone IS the answer gesture — raise the full-screen call-in stage.
      const id = answer();
      if (id) {
        markCallAnswered(id); // picked up: a once-only call never rings again (persisted)
        setAnsweredCall(id);
      } else setPanel('phone');
      audio.play('panel-open');
    } else {
      setPanel(action.panel);
      audio.play('panel-open');
    }
  };

  const closePanel = (): void => {
    setPanel(null);
    audio.play('panel-close');
  };

  // The persistent Influence/Gold HUD rides over the Invocation and Studio rooms and over the
  // Loculi, the Magna Goetia book and the Chthonic Logos — but not in the Altar room, not over
  // the PC desk or the Status Quo Ledger, not during a descent (the Ledger + an ongoing Katabasis
  // both hold `katabasisPhase !== null`), and not behind the launch title menu. It mounts at the app
  // level (below) so it layers over those menu overlays rather than under them.
  const hudVisible =
    katabasisPhase === null && room !== 'altar' && panel !== 'pc' && !onCall && !titleOpen;
  const unveilingVisible =
    katabasisPhase === null &&
    !onCall &&
    !jumpscare &&
    !emptyHandedWarning &&
    !firstDescentPlaying &&
    !gameEnded &&
    !titleOpen;

  return (
    <div className="app">
      <main className="stage">
        <RoomView
          room={ROOMS[room]}
          summoned={summoned}
          doppelgaengerSeen={doppelgaengerSeen}
          acolytes={acolytes}
          curseActive={curseActive}
          desidiaActive={desidiaActive}
          reducedMotion={reducedMotion}
          ringing={ringing !== null}
          altarSigil={
            altarSigil.phase === 'off'
              ? null
              : {
                  armed: altarSigil.armed,
                  fading: altarSigil.phase === 'fading',
                  semet: semetAltar,
                }
          }
          onSigilPress={altarSigil.press}
          onStatusQuo={altarSigil.statusQuo}
          onAction={handleAction}
          covered={panel === 'logos'}
        />
      </main>
      <AchievementToast />
      <KatabasisModal />
      <CloudArchiveProbe />
      <ConflictModal />
      <SettingsPanel />
      <TitleSequence />
      <BackgroundMusic playing={musicPlaying} atAltar={room === 'altar'} ducked={onCall} />
      {/* Every menu is its own full-surface overlay (designed reliquary / grimoire / desk /
          parchment / phone); none wears a framed panel. */}
      {panel === 'maleficia' && <Loculi onClose={closePanel} />}
      {panel === 'magna-goetia' && <GoetiaBook onClose={closePanel} />}
      {panel === 'pc' && <PcDesk onClose={closePanel} />}
      {panel === 'logos' && <ChthonicLogos onClose={closePanel} />}
      {panel === 'phone' && (
        <PhoneDialer
          onClose={closePanel}
          onCall={(id) => {
            setPanel(null);
            setPlacedCall(id);
          }}
        />
      )}
      {/* The call on the line — a full-screen stage that takes over until the call resolves: an
          answered incoming call, or an outgoing one placed from the dialer. Keyed by id so each call
          mounts fresh (its FSM starts at the answer). For an incoming call `onChoose` applies the
          picked option's effects to the game state (docs/PANVITIUM-CALLS-IN.md): a timed buff, a
          one-shot cost/cull, a permanent maxInfluence raise or a story flag. Options are looked up by
          their catalogue path (a gated option may be hidden, and a pick may lead to a further beat). A
          decline resolves with no effect; an outgoing call's work was done when it connected (the
          sim's `dialNumber`). */}
      {callInView && (
        <SmartphoneCallIn
          key={answeredCall ?? placedCall ?? ''}
          call={callInView}
          onRecordingEnded={onRecordingEnded}
          figures={studioFigures}
          {...(placedCall !== null ? { label: strings.phone.callOut.stageLabel } : {})}
          onChoose={(path) => {
            if (answeredCall) answerCall(answeredCall, path);
          }}
          onDone={() => {
            setAnsweredCall(null);
            setPlacedCall(null);
          }}
        />
      )}
      {/* Rendered last (a sibling of the menu overlays above) so it layers over the Maleficia / Ars
          Goetia / Logos surfaces, pinned to the viewport's top-left edge. */}
      {hudVisible && <InfluenceGoldHud />}
      {/* Desidia (ADR-033), pinned to the viewport's bottom-left edge; same visibility
          as the Influence & Gold HUD, except over the Loculi: there its vessel would sit on the
          reliquary's ‹ arrow and the first relics of a full procession, and swallow their clicks as
          Desidia toggles. Clicking the vessel toggles Desidia (no separate button). */}
      {hudVisible && panel !== 'maleficia' && <DesidiaHud />}
      {/* The temporary buffs: a countdown ring per live consumable or answered call, in the left
          column between the two vessels. It shares Desidia's column, so it shares its rule and
          steps aside over the Loculi too. Renders nothing while no buff runs. */}
      {hudVisible && panel !== 'maleficia' && <BuffsHud />}
      {/* The Unveiling (z 88): a maleficium Emptio just brought home, over the room and every menu
          overlay and HUD, under the system modals. It waits (the queue holds in the store) while a
          descent, an answered call, the jumpscare, the empty-handed warning, the first-descent
          cinematic or the end has the screen. */}
      {unveilingVisible && <Unveiling />}
      {/* The empty-handed warning (z 9000): the black, the one line, the black lifting. Over the
          room, every menu and the system modals, under the jumpscare and subliminals; it blocks all
          input and clears itself when its timeline ends. See EmptyHandedWarning. */}
      {emptyHandedWarning && <EmptyHandedWarning onDone={endEmptyHandedWarning} />}
      {/* The first-descent cinematic (z 9100): the soul leaving the body, over the warning's layer,
          under the jumpscare and subliminals; it blocks all input. Its hand-off begins the descent,
          which mounts the Exstinctio transit underneath, and it clears itself once it has lifted off
          it. See FirstDescent. */}
      {firstDescentPlaying && (
        <FirstDescent onTransit={descend} onDone={endFirstDescent} reducedMotion={reducedMotion} />
      )}
      {/* The one-time Doppelgänger scare covers EVERYTHING (highest layer), blocks all input, and
          clears itself after 2s — see Jumpscare. */}
      {jumpscare && <Jumpscare onDone={() => setJumpscare(false)} />}
      {/* The end of the game (the seal of Semet's second press): black over everything, then the
          golden PANVITIUM where the title sets it. After its hold the save is wiped and the title
          menu rises beneath; the black lifts off it, and a new game begins from Continue. */}
      {gameEnded && (
        <PanvitiumEnd
          onReset={() => {
            returnToTitle();
            setPanel(null);
            setRoom('altar');
          }}
          onDone={() => setGameEnded(false)}
        />
      )}
      {/* A subliminal plate flashes over even the jumpscare, for a fraction of a second, and takes
          no input; it holds in the queue while the empty-handed warning, the first-descent
          cinematic or the end plays. Keyed by its seq so each flash mounts fresh. */}
      {subliminal && !emptyHandedWarning && !firstDescentPlaying && !gameEnded && (
        <Subliminal
          key={subliminal.seq}
          src={subliminal.src}
          onDone={() => dismissSubliminal(subliminal.seq)}
        />
      )}
    </div>
  );
}
