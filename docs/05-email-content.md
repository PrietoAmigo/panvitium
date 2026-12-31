# 05: Email Content

This document captures the content and triggers for the email system. Each record states the sender
name, the sender email, the date, the subject, the body, the available answers (with their effects,
where applicable) and the trigger.

**Date rule** (ADR-044; supersedes "the real date with the year always rendered as 2015"). Every date
in the inbox is the date of the game's own calendar on which the message was sent, fixed at delivery:
`{sent date}` in the records below. The calendar opens on 1 January 2015, runs one day per hour of
play and moves on four months at each completed descent. The real delivery time stays in the save for
the timers and is never shown. See `07-world-and-calendar.md`.

**Copy rule** (ADR-044, ADR-045). A message may exist in several copies. The copy, and any number it
quotes, is chosen when it is delivered and stored with the inbox entry, so an old letter never
changes. The active text is the strings catalog: `packages/shared/src/strings.ts` for the people of
the story, `strings.mail.ts` for the Almanac and Gideon's world letters. What was delivered before a
rewrite keeps its old words from `strings.mail.archive.ts`.

**Spacing rule (per sender).** Body whitespace characterises the writer, so the inbox reads like real
mail. The reading pane renders bodies with `white-space: pre-wrap`, so in the strings catalog a blank
line between paragraphs is `\n\n` and a plain line break (e.g. before a sign-off) is `\n`. Senders who
care about how a letter looks — the steward Gideon, the parish and the clergy, the newsletter
publications, and above all the fastidious aristocrat Fausto — are written with a greeting, paragraph
breaks at natural beats, and a blank line before the sign-off. Reuben Marsh, a barely-literate mason
who cares for none of it, is left as a single unbroken run-on block per letter (which also keeps his
sentence-initial acrostics — ALTAR PATH, OBSIDIAN, PERTURBATION, SPIRE RISING — contiguous and easy to
read off). The
blockquote bodies below are reference prose; the authored spacing lives in the strings catalog.

**Slips are deliberate.** Misspellings and odd turns of phrase in the letters (Gideon, the parish, Father
Tom, Father Stahl, the Almanac's ward report) are the author's and stay as written. Do not correct them.

**Voice and the two layers (per the lore bible §0, §4, §10).** The household and the world know
nothing and never use occult vocabulary. The parish is oblique and never about the player directly.
The bishop and the investigator know more than they say and sharpen toward the endgame. The
adversary speaks the truth plainly because he shares it. The madman has only the symptoms. No
hidden-layer vocabulary (vibration, frequency, wave, field, energy, resonance, and the rest) appears
anywhere a player can read it.

---

## Implementation notes (flags, derived values, hooks)

Triggers and effects below reference the following. New persisted fields follow the ADR-023
additive-optional pattern.

- **`katabasisCount`**: existing. "Return from the Nth katabasis" is the surface tick after
  `katabasisCount` increments to N. "X mins after" counts surface time after that moment.
- **`totalSinLevel`**: the sum of the eight Cardinal-Sin levels (each `sinLevel` floored). "All
  sins lvl N" means every one of the eight Cardinal Sins is at level N or higher.
- **`totalSoulsObtained`**: a monotonic, never-decreasing running total of every soul ever minted
  across the whole game (spans lifetimes). Drives the world's stages, Reuben Marsh #4 and Fausto
  Cescru #5.
- **`devotedSouls`**: every soul ever offered, the eight Sins' Devotion and what went to the Eternal
  Sin. Drives the parish bulletins and closes the Almanac's two glad numbers (ADR-047).
- **`playSeconds`**: real seconds played, descents included and time with the game closed excluded.
  Drives the Almanac's two glad numbers.
- **`flagFraying`**: default false. Set true on receipt of Father Emil Stahl #5. Influence generation is
  multiplied by 0.8 while it is set and `flagMarenDead = 0`. Permanent.
- **Inbox persistence**: the inbox is permanent mail history — it is **not** wiped on Katabasis, and
  delivery is deduped per email id across the whole game. Every email below therefore arrives **at
  most once per game**: once a beat (a soul-threshold bulletin, a newsletter, Fausto #5's door-knock,
  the Fausto #4 curse) has been delivered, it never replays on a later return. The arm timers and the
  Fausto flags persist with the inbox, so the threat branch stays closed and the curse holds until its
  letter is deleted. (Earlier drafts reset the inbox each descent, which replayed these beats; the
  "per run" framing on the world newsletters below is superseded by once-per-game delivery.)
- **Reply window**: only a person's latest letter can be answered. When someone writes again, the
  replies to all their earlier letters close, with their effects; a reply already sent stands, and
  deleting the newer letter does not reopen them. Senders are independent of one another.
- **Plutus**: the `plutus` invocation (static modifier-bundle contribution on Vitium Mercatura
  output). "First Plutus of the run" is the first transition of `lifetime.invocations.plutus` from 0
  to greater than 0 this lifetime. "Still active" means it is greater than 0 at fire time.
- **Thirty Pieces of Silver**: the `thirty_pieces_of_silver` maleficium (×3 gold gain). "In your
  ownership" means it is present in `lifetime.maleficia`.
- **`flagFatherMad`**: default 0. Set to 1 by Father Tom Brennan #2, Answer (2).
- **`flagFCThreatSent`**: default 0. Set to 1 when the threat reply to Fausto Cescru #1 (Answer 1) is
  sent, which closes the friendly branch — #2 and #3 never fire, and the arc routes to #4/#5. Left
  unsent it stays 0, and the friendly branch (#2/#3) opens.
- **`flagReubenDead`**: default 0. Set to 1 by Reuben Marsh #2 Answer (2) or Reuben Marsh #3
  Answer (2). No soul is minted: Reuben dies uncorrupted, so there is no soul to claim.
- **`flagFaustoCurse`**: default false. New. Set true on receipt of Fausto Cescru #4. While true,
  reprobate generation rate, influence gain rate and gold gain rate are each multiplied by 0.33 (a
  67% reduction). The debuff is shown in the HUD as **Eclipsed**. Deleting Fausto #4 sets it false and clears the
  debuff. Add as an additive-optional field.
- **Door-knock SFX**: a one-shot sound played on receipt of Fausto Cescru #5 (Howler, per ADR-014).
- **`callsPlaced`**: the permanent list of outgoing calls the player has placed from the phone
  (`PANVITIUM-CALLS-OUT.md`). Father Greaves #1 keys off `the-rectory`. Additive-optional.
- **`flagMarenDead`**: default 0. Set to 1 when Father Stahl's call (`the-ward`) is answered with
  [IMPERIUM]. Sends the Riverside Almanac's report of the ward. Permanent; additive-optional.

---

## Household emails

### Gideon Reyes #1
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** Welcome home, and a frank word about the float
- **Body:**
  > Welcome back.
  >
  > I will be blunt, because you pay me to be: while you were away the cash ran perilously close to
  > the bone, closer than I am comfortable with. The holdings I steward, the shops, the property,
  > the legitimate book, kept the lights on and the staff paid, which is precisely why they are the
  > part that survives a long absence. The rest of what you keep your own counsel on does not
  > survive you being unreachable, and that is your affair, not mine.
  >
  > My proposal is simple: hand me a larger share to manage on the usual percentage. Think on it.
  > Glad you are home.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "no worry how are you". No mechanical effect.
- **Trigger:** 1 minute after returning from the first katabasis (`katabasisCount` reaches 1).

### Gideon Reyes #2
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** A delicate matter about the house
- **Body:**
  > A delicate one. I have had word, more than once now, that the household helps itself while you
  > are away. Silver, small valuables and I'm guessing other things...
  >
  > Several of my clients in your bracket use Hearthstone Protective: discreet, bonded, and they ask
  > no questions about what is behind which door. I can make the introduction today if you want the
  > house watched the next time you travel. Your call.
  >
  > On a lighter note, how has the weather been treating you?
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "you and i are not good at small talk ... weather ?". No mechanical effect.
- **Trigger:** 2 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### Gideon Reyes #3
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** Whoever it is, don't let them poach you
- **Body:**
  > I have to say it: your last few calls have been inspired. The timing on the new ventures, the
  > way the book is suddenly throwing off cash like it never has, it is the cleanest run I have seen
  > from you. Either you have found yourself a second advisor you are not telling me about, or you
  > have gotten frightening good at this.
  >
  > Whoever is whispering in your ear, do not you dare let them poach you off me. I would be lost.
  >
  > Best,
  > Gideon
- **Answers:** none.
- **Trigger:** 3 minutes after the first Plutus of the run is invoked, fired only if `plutus` is
  still active at that moment.

### Gideon Reyes #4
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** I have stopped asking questions
- **Body:**
  > Everything is printing money. As if the stars aligned on us. It seems quite strange becuase most
  > of the managed capital should be impacted by the ongoing depression; in case it's you behind and
  > I could somehow support this going on, please let me know.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "I forget how clever i can be". No mechanical effect.
- **Trigger:** 2 minutes after the Thirty Pieces of Silver maleficium enters your ownership.

---

## The world: the Almanac and Gideon

The world answers the player through two senders only (ADR-046): the county's own paper, and Gideon when
the state of things reaches the holdings. None of these letters has a mechanical effect or a reply, and
none needs a Sin, a reply, a call or opened mail. Each has one copy. The span is the world's stage (L
local, R regional, N national, I international, W worldwide, C civilizational; thresholds and the rule
of choice in `07-world-and-calendar.md`); the first two go by time played instead. Full text: `packages/shared/src/strings.mail.ts`. A dated
sample of both a slow and a fast game: `review/mail-sample.md`.

| Id | Sender | Span | Also needs |
|---|---|---|---|
| `newsletter-local` | The Riverside Almanac | any | 6 minutes played, `devotedSouls` under 10,000 |
| `almanac-fair` | The Riverside Almanac | any | `newsletter-local`; 30 minutes played, `devotedSouls` under 10,000; no later Almanac yet |
| `almanac-fairground` | The Riverside Almanac | N to I | `newsletter-local` |
| `gideon-insurer` | Gideon Reyes | R to N | at home |
| `almanac-bridge` | The Riverside Almanac | I to C | `newsletter-local` |
| `gideon-renewal` | Gideon Reyes | I to C | at home |
| `almanac-last` | The Riverside Almanac | C | `newsletter-local`; closes the Almanac |

*Author note on the Almanac: Winifred Oakes goes from delight to despair, and the paper is where it shows.
The first two numbers can hardly contain their joy; the fairground is the hospital's; from the bridge on
the editor lingers at the middle of it; in the last number they want to go in, and say so. The heron, the
eleven new planks, the squash of 2013 and the Pelhams come back each time, altered. The despair is stated
plainly and never made a remedy or a method. The glad fair is never sent after a later number, so none is
lighter than the one before it.*

---

## The Church emails

### Father Tom Brennan #1
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** It has been an age, my friend
- **Body:**
  > My friend, it has been an age. I notice these things, you know: an empty pew where a familiar
  > face used to be, and I worry, the way a man in my line is prone to. Your standing gift lapsed
  > while you were away, which I would never have mentioned except that it is the one thing that made
  > me wonder if something were wrong. The parish misses your kindness, but I miss the man more than
  > the giving, and I want you to know that. Whatever has kept you, I hope it is nothing heavy, and
  > that you are well. Come by when you can. The kettle is always on.
  > Fr. Tom
- **Answers:**
  - (1) "Of course, Father. You can count with me in every sense, I will keep on my contributions. I
    hope everything is fine. Best.". No mechanical effect.
- **Trigger:** 3 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### Parish Newsletter #1
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Hard months
- **Body:**
  > Sacred Heart Parish, monthly bulletin.
  >
  > It would be untrue to say these have been easy months: costs are up and the old chapel stays
  > cold even though we try to warm it up with our love.
  >
  > And yet, there is grace to report. Maren Holt, known and loved by every one of us, has brought
  > more than a few hard passings to something like peace this season. We hold to that, and we thank
  > her for it. She wants me to remind you of the free first aid trainings held on the parish every
  > Monday afternoon.
  >
  > Mass times unchanged. The pantry needs tinned goods. God keep you.
- **Answers:** none.
- **Trigger:** 3 minutes after `devotedSouls` reaches 1,000.

### Father Tom Brennan #2
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Bless you, and pay the whispers no mind
- **Body:**
  > Bless you, truly. The gift came through and it has already done real good: the boiler in the old
  > chapel is finally fit to replace, the pantry shelves are full for the first time in longer than
  > I like to say, and the after school room has a roof that no longer weeps when it rains. I will
  > make the obligatory joke about your accountant loving the write off, and then I will tell you it
  > was a joke, because I know why you really give and it's appreciated.
  >
  > I will be honest with you, since we are friends: I have heard untasteful whispers that you have
  > a hand in unsavoury trades. I do not believe a word of it. Men like you always draw the small
  > and the envious, who would rather pull a good man into the mud than look at their own feet. Pay
  > them no mind, as I do.
  >
  > You have a friend in me.
  >
  > Fr. Tom
- **Answers:**
  - (1) "Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil
    is always lurking, the lies will not stop me from bringing good to this world. TY&KR.". No
    mechanical effect.
  - (2) "You will soon bow before me, and blood will pour out of your every pore. I will lick it
    with my eyes.". Effect: set `flagFatherMad = 1`.
- **Trigger:** on returning from the second katabasis (`katabasisCount` reaches 2), once Father Tom
  Brennan #1 has arrived.

### Bishop Adelard Crane #3
- **From:** Bishop Adelard Crane, `a.crane@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** Red line and advice.
- **Body:**
  > We have not met and I will keep this brief and plain. Your contributions to Sacred Heart have
  > been noted and appreciated. The diocese is grateful for them in the ordinary way.
  >
  > I must be equally plain about a line that money does not move. It is the settled view of people
  > I trust that your fortune is bound up in trades this Church cannot bless. Were that to remain
  > so, no gift, of any size, would purchase you a welcome.
  >
  > You would do well to consider where your house truly stands. For further advice, refer to Father
  > Tom.
  >
  > Yours in Christ,
  > Adelard Crane
- **Answers:** none.
- **Trigger:** all sins level 1 and `flagFatherMad = 0`.

### Father Emil Stahl #4
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** This is not an inquiry
- **Body:**
  > You're not the first one I've faced or the first one who's tried. We will make sure you're not
  > fed. I want you to know it's me.
  > This is not an inquiry. I have written down what you are and put it before the law and before
  > the Church, over my own signature. If the law is slow and the Church is timid, I am neither.
  > You can save you money and lawyers, I will not be deterred by none. I am going to tear you roots
  > apart.
  >
  > Repent.
  >
  > Fr. Emil Stahl
- **Answers:** none.
- **Trigger:** 4 minutes after all sins reach level 2, or level 1 if `flagFatherMad = 1`.

### Parish Newsletter #2
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Be the rock the storm breaks against
- **Body:**
  > Sacred Heart Parish, monthly bulletin.
  >
  > There is no soft way to say it: the world outside these doors has gone strange and mean this
  > year and many of you have felt it in your own homes. We will not pretend otherwise. A parish is
  > a rock the storm breaks against and that is the whole of our job in a season like this. Maren,
  > our steady light, would appreciate volunteers for helping her sitting with those at the end and
  > for the AA meetings.
  >
  > Hold to one another. We will weather this together.
- **Answers:** none.
- **Trigger:** 2 minutes after `devotedSouls` reaches 1,000,000.

### Father Emil Stahl #5
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** I have stood in the street and watched it
- **Body:**
  > I have stood in the street and watched it unfold. It runs from one source and you've made clear
  > it's you.
  > As reciprocity is my law, I want you to know it is me.
  > Stahl
- **Answers:** none.
- **Trigger:** 4 minutes after all sins reach level 3, or level 2 if `flagFatherMad = 1`, once
  Father Emil Stahl #4 has arrived.
- **Effect:** on receipt, lays the debuff **Fraying** (`flagFraying`): influence generation ×0.8
  (−20%), shown among the buffs in the HUD. Deleting the email does not lift it and a descent does
  not either. Only Stahl's death does (`flagMarenDead = 1`, the Imperium answer to `the-ward`); that
  call is answered once, so any other answer leaves Fraying for the rest of the game.

### Parish Newsletter #3
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** What are we for if not this
- **Body:**
  > Sacred Heart Parish, monthly bulletin.
  >
  > We have lost more of our own this year, good people who slid into the bottle, the pill, the
  > screen, the easy ruin and did not climb back out, even with our help. It forces the hard
  > question on a parish: what are we for if not to stand between a soul and that long fall.
  >
  > We do not have a new answer. We have only the single, old one: that Grace is real and the
  > Greater Good is worth the keeping and the effort.
  >
  > A deserved mention and a word of thanks to our new friend Fausto, whose generosity, philantrophy
  > and steady counsel have carried us through a season we could not have weathered alone. God keep
  > you all.
- **Answers:** none.
- **Trigger:** `devotedSouls` reaches 100,000,000 and `flagFatherMad = 1`.

### Father Anselm Greaves #1
- **From:** Fr. Anselm Greaves, `rectory@stdymphna-parish.org`
- **Date:** {sent date}
- **Subject:** Ashby file
- **Body:**
  > Below I copy-paste the same email I have sent multiple times.
  >
  > In the autumn of 1995 a family called Ashby brought their daughter to St. Dymphna's.
  > Clare was seventeen. The doctors had done everything doctors do and had nothing left to try, and
  > in the end the bishop gave his leave for the Rite. I was pastor then. Emil Stahl was my curate,
  > not a year ordained and so certain of God that I let him lead. I knelt at his side and held the
  > book.
  >
  > It went on nine days. It knew things about Emil that no one could have told it. She died on the
  > ninth night with Emil holding her hand. The inquest said her heart.
  >
  > Share this with all your colleagues so no one asks me anymore.
  >
  > Fr. Anselm Greaves
  > Pastor emeritus, St. Dymphna's
- **Answers:** none.
- **Trigger:** 2 minutes after the player places the outgoing call to the rectory (`callsPlaced`
  contains `the-rectory`: 982079 dialled, `PANVITIUM-CALLS-OUT.md`). Keyed to the call alone: it
  arrives however early in the game, and even after `the-ward` has been answered.
- **Effect:** its presence in the inbox, with the Imperium rite unlocked (any Sin at III), opens
  the Imperium answer to Father Stahl's call (`the-ward`, `PANVITIUM-CALLS-IN.md`).
- *Author note: he took the caller for one more journalist and sends his stock account. The thing
  in Clare is a minor demon that answers to the player now by rank, though nothing here says so.
  Her soul is in Hell; Greaves does not say what he believes. The number she wrote is the one on
  the code plates.*

### The Riverside Almanac: the ward
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Date:** {sent date}
- **Body:** `newsletter-ward` in `strings.mail.ts`. The editor reports the date of the night itself
  (`{ward|when}`, frozen from `wardAt`, however long the player was away), the strangled nurse, the
  priest who had come to sit with a dying man, the scalpel and the one witness, and passes on Father
  Tom's word that the church stays open. Neither is named and no cause is offered. It comes even
  after the last Almanac.
- **Answers:** none.
- **Trigger:** 1 minute after `flagMarenDead = 1` (Father Stahl's call answered with [IMPERIUM]).
- **Effect:** its arrival earns the achievement "The Last Rite". No soul is minted for either
  death.
- *Author note: the same local paper as `newsletter-local`, the squash and the lost terrier, now
  carrying this. The nurse is Maren Holt, the priest Father Stahl; the paper names
  neither. Both earlier parish bulletins speak of Maren, and both always arrive before Stahl can call
  (his call needs them), so nothing contradicts her death.*

---

## The adversary

### Fausto Cescru #1
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** Fellow traveler
- **Body:**
  > For nine generations, the men of my family have travelled the road with which you have recently
  > become acquainted. I had grown quite accustomed to the idea that everyone with whom I might
  > discuss the particulars of the journey was buried in chapels.
  >
  > It is a considerable pleasure to discover that I was mistaken.
  >
  > One question, if I may. By whom were you taught? Even a surname would be most welcome. You see,
  > there is a fair chance I have some of his books.
  >
  > Forgive me for writing without a proper personal introduction.
  > My name is Fausto Cescru.
- **Answers:**
  - (1) "I will end your lineage.". The threat. Effect: set `flagFCThreatSent = 1`.
- **Trigger:** 7 minutes after `totalSinLevel >= 5`.
- **Effect (no answer):** none — leaving the threat reply unsent keeps `flagFCThreatSent = 0`, so the friendly branch (#2/#3) opens.

### Fausto Cescru #2
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** A proper home
- **Body:**
  > Before I was permitted my first descent, they had me copy, in my own hand, the account of every
  > known journey undertaken, by a member of our family or else. I was nineteen when I began and
  > thirty when they took the pen from me.
  >
  > You have accomplished considerably more in the interval between my two letters.
  >
  > I have given your circumstances some thought. My library is rather extensive, my health is
  > excellent, and I have reached an age at which the absence of a suitable heir has begun to
  > inconvenience me. I wonder whether you might consider spending some time here as my pupil. I
  > should be delighted to receive you, and naturally all expenses would be mine.
  >
  > Only a small formality would be required of you. Before your arrival, I should like a written
  > account of the precise manner in which you accomplish your descents. Every detail is of
  > interest, however insignificant it may seem to you. You will find me a most attentive reader.
  >
  > Yours truly,
  > Fausto
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 13` and `flagFCThreatSent = 0`.

### Fausto Cescru #3
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** I would like to know
- **Body:**
  > Eleven years my father spent below on his last descent. I was seven when he kissed me goodbye.
  > Upon his return, he shook my hand and introduced himself.
  >
  > I mention this because I recently had occasion to enquire how long you had been away.
  >
  > They asked me which time. I confess I found that rather charming.
  >
  > I hope you will forgive a small indiscretion on my part. I have had your environment observed
  > for some time now. Your affairs appear to be in excellent order.
  >
  > One small difficulty remains in my understanding of the matter. By what means do you accomplish
  > the passage? Exactly where in the house do you keep the artifact concerned? You are most welcome
  > to send a drawing if you find the arrangement difficult to describe.
  >
  > With every good wish,
  > Fausto
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 20` and `flagFCThreatSent = 0`.

### Fausto Cescru #4
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** You should keep it
- **Body:**
  > You will perhaps remember the rather amusing misunderstanding at the gate that first prompted me
  > to write to you.
  >
  > Yesterday, upon presenting myself there, I was asked whether I was a pupil of yours.
  >
  > I thought you might enjoy that.
  >
  > I have been reflecting on the extraordinary progress you have made and have come to the
  > conclusion that a somewhat more leisurely pace would be beneficial to us both. I have taken the
  > liberty of making a small arrangement to that effect. I trust it will cause you no undue
  > inconvenience.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
  >
  > With my warmest regards,
  > Fausto Cescru
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 26`.
- **Effect:** on receipt, set `flagFaustoCurse = true`. While true, reprobate generation rate,
  influence gain rate and gold gain rate are each multiplied by 0.33 (a 67% reduction). The debuff is
  shown among the buffs in the HUD as **Eclipsed**. **Deleting this email** sets `flagFaustoCurse = false` and
  removes the debuff.
- *Author note (translation, not shown to the player): "Whoever reads or holds this letter, be
  cursed. Let his blood wither, let his hands fail, and let his gold turn to ash. As long as these
  words remain, the curse remains." The final line is the in fiction tell that deleting the email
  lifts it.*

### Fausto Cescru #5
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** Little pig
- **Body:**
  > Then I'll huff, and I'll puff...
- **Answers:** none.
- **Trigger:** `totalSoulsObtained >= 1,000,000,000`, then by Reuben Marsh's fate:
  - `flagReubenDead = 0`: 7 minutes after Reuben Marsh #4 arrives, so his warning always comes before
    the knock.
  - `flagReubenDead = 1`: at once if `flagFatherMad = 1`, otherwise never.
- **Effect:** on receipt, play a door-knocking sound once.

---

## The madman

### Reuben Marsh #1
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Date:** {sent date}
- **Subject:** about your bottom room what i built
- **Body:**
  > All square between us on the money, sir, I'll say that first, you paid me every penny and you
  > paid it prompt, so this ain't me after more. Long and short of it is that bottom room, the one
  > you had me build round the old stone, with the black floor and the white posts, just how you
  > asked for it. That stone's got cuts in it like nothing I ever cut meself, and it's got a pull on
  > it and all, a sideways sort of pull, like the floor's been tipped and nobody's told your feet.
  > And ever since the first day of that job I been having the one same dream, every night, I'm
  > stood in that room and then there ain't no floor and I'm falling down in the dark and it don't
  > never stop. Reckon you'll laugh, and I ain't a soft sort of man, I lay me bricks and I eat me
  > tea and I ain't scared of no room, I'm only saying it's every night. Probably it's nowt, me
  > brother-in-law says it's cheese. All the same I thought somebody ought to warn you, what with
  > you living on top of it, cos you might not know what you got down there. Tell us if you ever
  > dreamt owt like it, or if whoever you had that stone off ever said something, cos it started
  > when the work did and I can't make it out. Hope I done right to write, sir, and pardon a daft
  > old mason for bothering you.
  > Reuben Marsh
- **Answers:** none.
- **Trigger:** 5 minutes after `totalSinLevel >= 5`.
- *Author note: the first letters of the sentences spell **ALTAR PATH**. He opens by
  clearing the money out of the way, calls the altar only a "stone", and warns you: he does not know
  that you know.*

### Reuben Marsh #2
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Date:** {sent date}
- **Subject:** i touched it and im sorry i had to tell someone
- **Body:**
  > Only I weren't straight with you last time, sir, I touched it. Bare hand, flat on the stone, the
  > last day, when the lads was loading the van, I just wanted to feel how them cuts was done. Stood
  > in the baker's Tuesday and the girl had to ask me four times what I was after, and she says I'd
  > been stood there an hour. It were warm, sir, and a stone down a hole like that ain't never warm.
  > Don't matter that I only done it the once and no longer than it takes to say so, look at the
  > state of me. I been going round and round it and what I can't get past is you, cos you live on
  > top of that stone, you eat your dinner over it and you sleep over it, and nobody could do that
  > and not feel nothing, it ain't possible. And you never wrote back, so either you're worse off
  > than what I am or you know something and you ain't telling. Now I'm asking you plain, sir, and I
  > need you to answer me this time, I need you to, what is that stone?
  > Reuben Marsh
- **Answers:**
  - (1) "If you contact me again I'll call the police.". No mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead = 1`
    (no soul: he dies uncorrupted).
- **Trigger:** 9 minutes after `totalSinLevel >= 13`.
- *Author note: the first letters of the sentences spell **OBSIDIAN**. That the thing is gaining on him
  is never said, only shown (the hour lost at the baker's, how hard he presses for an answer).*

### Reuben Marsh #3
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Date:** {sent date}
- **Subject:** theres others, i been mapping it
- **Body:**
  > Proper good news, sir, I can feel it all now, or enough of all of it to be getting on with.
  > Everything's got a lean to it, see, the trees and the kettle and folk in the street, it all
  > leans towards the bad spots, so I shut me eyes and I put a pin in the map where it's leaning to.
  > Right under your house is one, but you know that, and I found two more besides. There's one over
  > in Spain and there's a fella stood on top of it, a proper powerful fella, near as strong as you,
  > I could feel him looking down his nose at me from here. Under Chile's where they had the biggest
  > shake there ever was, did you know that, donkey's years back, and they reckon the ground there
  > still ain't sat quiet. Reason is it's soft ground, and soft ground shakes worse than hard, me
  > old foreman learnt me that, he hit a bucket of wet sand with a shovel to show me, and I reckon
  > folk is the same, and I reckon I must be soft after all. Bless her, me wife used to let me go on
  > like this all night, she'd sit there with her knitting and say go on then, Reuben, and she
  > weren't even listening. Anyhow. There ain't so much of me left over for the rest of it, that's
  > the only thing, I put me boots on yesterday and I couldn't think whose they was, and I didn't
  > mind. It's nice, sir, that's what I never expected, it's like when you been carrying the hod all
  > day and somebody lifts it off you. Only that Spanish one ain't nice, and he's got his face
  > turned your way, so you mind yourself. Nobody else I can tell, so I'm telling you.
  > Reuben Marsh
- **Answers:**
  - (1) "Stop writing to me, you've had me mistaken and I've let the police know you're a stalker.
    Weirdo.". No mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead =
    1` (no soul: he dies uncorrupted).
- **Trigger:** 7 minutes after `totalSinLevel >= 21`, while `flagReubenDead = 0`.
- *Author note: the first letters of the sentences spell **PERTURBATION**; "Anyhow." is the second A.
  He is changed, and nearly happy. "I must be soft after all" answers his "I ain't a soft sort of man"
  of #1.*

### Reuben Marsh #4
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Date:** {sent date}
- **Subject:** i cant carry your room anymore
- **Body:**
  > Sir, I'm sat in me kitchen, only I ain't, I can see the table and I can see the stairs going
  > down through the middle of it, and it's the stairs what's real. Posts is growing down there,
  > eight of them with crowns on and a ninth one coming up black between them, and you're knelt at
  > it with your teeth in it, and it's got your face. I prayed on it nine nights and something was
  > listening right enough, but there ain't enough light left up there to fill a candle, not against
  > this. Reckon there's no door out of it, not for me nor nobody, and I looked. Even so I been
  > busy, I been down the library and I rung folk up in Spain what couldn't understand me, and I
  > found out who he is, the other one, his name and his house and all of it. Right or wrong I wrote
  > to him, I told him where you are and what you're at, so he'd come and stop it. I won't put his
  > name down here in case you ain't met him yet. Same muck as you he is, don't think I took him for
  > any better, I just want the two of you shut in the one room till there ain't none left of
  > either. It's wicked, what you done, and it's wicked, what I done, cos I built it for you, every
  > brick, and I laid that floor dead level. Nobody's going to forgive you, sir, and I ain't asking
  > it for you. God forgive me, though, I'm only a daft old mason, and I can hear you chewing.
  > Reuben
- **Answers:** none.
- **Trigger:** 1 minute after `totalSoulsObtained >= 1,000,000,000`, while `flagReubenDead = 0` and
  once Reuben Marsh #3 has arrived (a hoard can pass a billion souls before it does; the minute then
  runs from its arrival). No Sin-level requirement of its own.
- *Author note: the first letters of the sentences spell **SPIRE RISING**. The content states the obsidian
  gnawing, the eight Princes, and the ninth that is the player (Semet), all on the surface, never
  confirmed. He has found Fausto and written to him, not because Fausto is better but so that the two
  destroy each other, and he will not name him in case you have not met. He asks pardon for himself
  alone.*
