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
the story, `strings.mail.ts` for the newsletters and world correspondence. What was delivered before the
rewrite keeps its old words from `strings.mail.archive.ts`.

**Spacing rule (per sender).** Body whitespace characterises the writer, so the inbox reads like real
mail. The reading pane renders bodies with `white-space: pre-wrap`, so in the strings catalog a blank
line between paragraphs is `\n\n` and a plain line break (e.g. before a sign-off) is `\n`. Senders who
care about how a letter looks — the steward Gideon, the parish and the clergy, the newsletter
publications, and above all the fastidious aristocrat Fausto — are written with a greeting, paragraph
breaks at natural beats, and a blank line before the sign-off. Reuben Marsh, a barely-literate mason
who cares for none of it, is left as a single unbroken run-on block per letter (which also keeps his
sentence-initial acrostics — KATABASIS, OBSIDIAN, WAKE UP — contiguous and easy to read off). The
blockquote bodies below are reference prose; the authored spacing lives in the strings catalog.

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
  across the whole game (spans lifetimes). Drives the parish soul thresholds. Add as an
  additive-optional field if not already present.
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
  67% reduction). The debuff is shown in the HUD. Deleting Fausto #4 sets it false and clears the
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
  > Welcome back. I will be blunt, because you pay me to be: while you were away the cash ran
  > perilously close to the bone, closer than I am comfortable with. The visible holdings I steward,
  > the shops, the property, the dull legitimate book, kept the lights on and the staff paid, which
  > is precisely why they are the part that survives a long absence. The rest of what you keep your
  > own counsel on does not survive you being unreachable, and that is your affair, not mine. My
  > proposal is simple: hand me a larger share to manage on the usual percentage, and the next time
  > you vanish for months the floor under you sits higher. Think on it. Glad you are home.
  > Gideon
- **Answers:**
  - (1) "no worry how are you". No mechanical effect.
- **Trigger:** 2 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### Gideon Reyes #2
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** A delicate matter about the house
- **Body:**
  > A delicate one. I have had word, more than once now, that the household helps itself while you
  > are away. Silver, small valuables, the odd thing that never makes it onto a list. I will not put
  > names in an email I do not control. Several of my clients in your bracket use Hearthstone
  > Protective: discreet, bonded, and they ask no questions about what is behind which door. I can
  > make the introduction today if you want the house watched the next time you travel. Your call,
  > as ever. On a lighter note, how has the weather been treating you?
  > Gideon
- **Answers:**
  - (1) "you and i are not good at small talk ... weather ?". No mechanical effect.
- **Trigger:** 2 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### Gideon Reyes #3
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** Whoever it is, don't let them poach you
- **Body:**
  > I have to say it: your last few calls have been inspired. The timing on the new ventures, the way
  > the legitimate book is suddenly throwing off cash like it never has, it is the cleanest run I
  > have seen from you. Either you have found yourself a second advisor you are not telling me about,
  > or you have gotten frightening good at this. Whoever is whispering in your ear, do not you dare
  > let them poach you off me. I would be lost without the percentage, and the company.
  > Gideon
- **Answers:** none.
- **Trigger:** 5 minutes after the first Plutus of the run is invoked, fired only if `plutus` is
  still active at that moment.

### Gideon Reyes #4
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Date:** {sent date}
- **Subject:** I have stopped asking questions
- **Body:**
  > I do not know what you did, and I have decided not to ask. Everything, and I mean everything, is
  > up. The shops, the property, the side of the book that usually limps, all of it printing money
  > this month as though the stars lined up over your head and agreed you had earned it. I have
  > stopped trying to explain it to the accountant and started simply enjoying it. Keep doing
  > whatever it is.
  > Your humble and slightly bewildered steward,
  > Gideon
- **Answers:**
  - (1) "I forget how clever i can be". No mechanical effect.
- **Trigger:** 5 minutes after the Thirty Pieces of Silver maleficium enters your ownership.

---

## The world: newsletters

Fifteen once-only newsletters: the original twelve, rewritten, and one each for the three Sins that had
none. Each fires at a deterministic moment 1 to 10 minutes after it first becomes eligible, at most once
per game, and none has a mechanical effect or a reply. Its copy is chosen by the world's stage at that
moment (L local, R regional, N national, I international, W worldwide, C civilizational; thresholds
in `07-world-and-calendar.md`), so a first issue that arrives late is a late issue. Full text:
`packages/shared/src/strings.mail.ts`. A dated sample of both a slow and a fast game:
`review/mail-sample.md`.

| Id | Sender | Eligible | Copies (first stage) |
|---|---|---|---|
| `newsletter-local` | The Riverside Almanac | always | ordinary, strained (R), crisis (I) |
| `newsletter-broker` | Aldous Pike, Acquisitions | always | ordinary, crisis (N) |
| `newsletter-charity` | Brightwater Children's Fund | always | ordinary (Oct to Mar), ordinary-warm (Apr to Sep), crisis (N) |
| `newsletter-wealth` | Meridian Private | always | ordinary, strained (N), crisis (W) |
| `newsletter-seismic` | Regional Micro Seismic Watch | always | ordinary, corroborated (I) |
| `newsletter-markets` | Cinder & Vale Research | Depraedatio Relationship Tier II | ordinary, strained (N), crisis (W) |
| `newsletter-class-action` | Hollis, Renner & Pratt LLP | Gula I | ordinary, strained (N), crisis (W) |
| `newsletter-health` | County Health Dispatch | Acedia I | ordinary, strained (R), crisis (I) |
| `newsletter-attention` | Loop Weekly | Acedia II | ordinary, crisis (N) |
| `newsletter-outrage` | PARSE Daily | Vanagloria I | ordinary, crisis (N) |
| `newsletter-crime` | The Aldermoor Courier | Ira I | ordinary, strained (R), crisis (I) |
| `newsletter-discipline` | ASCEND | Superbia I | ordinary, crisis (N) |
| `newsletter-luxuria` | Linden House Family Counselling | Luxuria I | ordinary, crisis (N) |
| `newsletter-avaritia` | Tallow Street Advice Centre | Avaritia I | ordinary, crisis (N) |
| `newsletter-tristitia` | Canal Side Allotment Society | Tristitia I | ordinary, crisis (N) |

*Author note on the seismic watch: it brushes the truth (two epicentres for the two descenders) and
never confirms it. "Tremor", "epicentre" and "Richter" are ordinary seismology terms; no banned soul
vocabulary is used.*

## The world: correspondence

Twenty-one bulletins that carry the world's reaction, from the county to everywhere and back (ADR-045).
They need no Sin, reply, call or opened mail. One is sent at a time and only while it is still news
(its span of stages); the rule of choice and the gaps are in `07-world-and-calendar.md`.

| Id | Sender | Span | Also needs | Copies |
|---|---|---|---|---|
| `gideon-office` | Gideon Reyes | L to N | 3 days after Gideon #1; at home | ordinary |
| `gideon-daniel` | Gideon Reyes | L to C | 3 years after `gideon-office`; at home | ordinary, crisis (N) |
| `almanac-fair` | The Riverside Almanac | L to I | `newsletter-local`; a fair since 2015, or N | ordinary, crisis (N) |
| `regional-staffing` | Three Counties Health Partnership | R, **lead** | | ordinary |
| `gideon-insurer` | Gideon Reyes | R to N | at home | ordinary |
| `national-returns` | Office of National Returns | N, **lead** | | ordinary |
| `national-inquiry` | Joint Inquiry | N to I | | one per prominent Sin, balanced |
| `national-intervention` | National Contingencies Office | N to W | 21 days of N | appetite, stillness, violence, balanced |
| `parish-pantry` | Sacred Heart Pantry | N to W | | ordinary, crisis (I) |
| `intl-registry` | Kitahama Laboratory, Osaka | I, **lead** | | ordinary, condensed |
| `intl-shipping` | Cape Freight Conference, Durban | I to W | | ordinary |
| `intl-hospital` | Dr. Lucía Arriagada, Valparaíso | I to W | | ordinary |
| `national-correction` | Office of National Returns | I to W | 14 days since N | ordinary |
| `seismic-followup` | Regional Micro Seismic Watch | I to C | 14 days after an ordinary `newsletter-seismic` | ordinary |
| `almanac-bridge` | The Riverside Almanac | I to C | `newsletter-local` | ordinary |
| `gideon-renewal` | Gideon Reyes | I to C | at home | ordinary |
| `world-settlement` | The Clearing Union, Rotterdam | W, **lead** | | ordinary, condensed |
| `world-rationing` | Office of Supply | W to C | | ordinary |
| `civil-registry` | Office of National Returns | C, **lead** | | ordinary, condensed |
| `civil-post` | National Post and Telephones | C | | ordinary |
| `almanac-last` | The Riverside Almanac | C | `newsletter-local` | ordinary; closes the Almanac |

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
- **Trigger:** 12 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### Parish Newsletter #1
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Weekly bulletin: hard months, and a little grace
- **Body:**
  > Sacred Heart Parish, weekly bulletin. It would be untrue to say these have been easy months.
  > Costs are up, hands are fewer, and the old chapel stays cold no matter what we feed the boiler.
  > And yet there is grace to report: Maren Holt, who sits with our dying up at the county hospital,
  > has brought more than a few hard passings to something like peace this season, and those souls
  > are safe now, past all trouble. We hold to that. Mass times unchanged. The pantry needs tinned
  > goods. God keep you.
- **Answers:** none.
- **Trigger:** reaching 1,000,000 `totalSoulsObtained`.

### Father Tom Brennan #2
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Bless you, and pay the whispers no mind
- **Body:**
  > Bless you, truly. The gift came through and it has already done real good: the boiler in the old
  > chapel is finally fit to replace, the pantry shelves are full for the first time since spring,
  > and the after school room has a roof that no longer weeps when it rains. I will make the
  > obligatory joke about your accountant loving the write off, and then I will tell you it was a
  > joke, because I know why you really give. I will be honest with you, since we are friends: I have
  > heard the whispers, the ugly ones, that you have a hand in unsavoury trades. I do not believe a
  > word of it. Men who climb as high as you do always draw the small and the envious, who would
  > rather pull a good man into the mud than look at their own feet. Pay them no mind. You have a
  > friend in me.
  > Fr. Tom
- **Answers:**
  - (1) "Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil is
    always lurking, the lies will not stop me from bringing good to this world. TY&KR.". No
    mechanical effect.
  - (2) "you're such a dumb cunt ahahah". Effect: set `flagFatherMad = 1`.
- **Trigger:** Avaritia (Mammon) reaches level 2.

### Bishop Adelard Crane #3
- **From:** Bishop Adelard Crane, `a.crane@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** A courtesy, and a line money does not move
- **Body:**
  > We have not met, and I will keep this brief and plain, as my office requires. Your contributions
  > to Sacred Heart have been noted, and the diocese is grateful for them in the ordinary way. I must
  > be equally plain about a line that money does not move. It is the settled view of people I trust
  > that your fortune is bound up in trades this Church cannot bless, and were that to remain so, no
  > gift, of any size, would purchase you a welcome in our pews or our company. I tell you this as a
  > courtesy, not a threat. You would do well to consider where your house truly stands.
  > Yours in Christ,
  > Adelard Crane
- **Answers:** none.
- **Trigger:** all sins level 2 and `flagFatherMad = 0`.

### Father Emil Stahl #4
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** This is not an inquiry
- **Body:**
  > You do not know me. I have known you for some time. I will not insult either of us by pretending
  > this is an inquiry. I know the nature of the things you keep, and the rites you keep them for. I
  > know the trades your wealth truly springs from, and I know that wherever your interests reach,
  > people die in numbers a place this size should not produce. I have set it all down, carefully,
  > and I have placed it before those who answer to the law and those who answer to God. You will
  > hear from both. I would say repent, but I no longer think you capable of it.
  > Fr. Emil Stahl
- **Answers:** none.
- **Trigger:** (all sins level 3 and `flagFatherMad = 0`) **or** (all sins level 2 and `flagFatherMad
  = 1`).

### Parish Newsletter #2
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Weekly bulletin: be the rock the storm breaks against
- **Body:**
  > Sacred Heart Parish, weekly bulletin. There is no soft way to say it: the world outside these
  > doors has gone strange and mean this year, and many of you have felt it in your own homes. We
  > will not pretend otherwise, and we will not be moved by it either. A parish is a rock the storm
  > breaks against, and that is the whole of our job in a season like this. Our thanks again to Maren
  > Holt, whose work for the hospital and for us has been a steady light, sitting with those at the
  > end and seeing them safely out. Hold to one another. We will weather this.
- **Answers:** none.
- **Trigger:** reaching 10,000,000 `totalSoulsObtained`.

### Father Emil Stahl #5
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Date:** {sent date}
- **Subject:** I have stood in the street and watched it
- **Body:**
  > God forgive me, I did not want to believe it of any living soul, and now I have stood in the
  > street and watched it and I cannot unsee it. This is you. The madness loose in this city tonight,
  > the appetite in every gutter, all of it pours from one source, and I know its name and its
  > address. I am done building a quiet case. I am gathering everyone who will listen, with
  > everything I have, and we are coming for the thing you have made of yourself. I will not stop.
  > And though it will do no good, I pray for your soul, because someone must.
  > Stahl
- **Answers:**
  - (1) "this is just the beginning". No mechanical effect.
- **Trigger:** every sin level 3, delivered 10 minutes after (Stahl #4 always arrives first). Until
  ADR-039 it was the Panvitium (VC) toggle running for at least 3 seconds; the rite is retired.

### Parish Newsletter #3
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Date:** {sent date}
- **Subject:** Weekly bulletin: what are we for, if not this
- **Body:**
  > Sacred Heart Parish, weekly bulletin. We have lost more of our own this year, good people who
  > slid into the bottle, the pill, the screen, the easy ruin, and did not climb back out. It forces
  > the hard question on a parish: what are we for, if not to stand between a soul and that long
  > fall. We do not have a clever answer. We have only the old one, that grace is real and the
  > Greater Good is worth the keeping, and we will go on saying so into the dark. A word of thanks,
  > finally, to our new friend and benefactor Fausto Cescru, whose generosity and steady counsel have
  > carried us through a season we could not have weathered alone. God keep you all.
- **Answers:** none.
- **Trigger:** reaching 100,000,000 `totalSoulsObtained` and `flagFatherMad = 1`.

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
- **Trigger:** 3 minutes after the player places the outgoing call to the rectory (`callsPlaced`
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
- **Copies** (`newsletter-ward` in `strings.mail.ts`): *ordinary*; *delayed*, when more than three
  fictional days have passed since the night (a descent straight after the call); *notice*, a single
  sheet, when the Almanac has already sent its last number. Each has its own subject.
- **Body:** the editor reports the date of the night itself (`{ward|when}`, frozen from `wardAt`), the
  strangled nurse, the priest who had come to sit with a dying man, the scalpel, the one witness, and
  what the parish did afterwards. Neither is named and no cause is offered.
- **Answers:** none.
- **Trigger:** 2 minutes after `flagMarenDead = 1` (Father Stahl's call answered with [IMPERIUM]).
- **Effect:** its arrival earns the achievement "The Last Rite". No soul is minted for either
  death.
- *Author note: the same cosy local newsletter as `newsletter-local`, the squash and the lost
  terrier, now carrying this. The nurse is Maren Holt, the priest Father Stahl; the paper names
  neither. Both earlier parish bulletins thank Maren, and both always arrive before Stahl can call
  (his call needs them), so nothing contradicts her death.*

---

## The adversary

### Fausto Cescru #1
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** I have decided to notice you
- **Body:**
  > I do not write to strangers, and you will understand that this letter is itself a thing very few
  > men living have ever been handed. My house has held a certain road for nine generations: teacher
  > to heir, blood to blood, a library no eyes but ours have ever read, a fortune spent without one
  > word of complaint on the privilege of the climb. In all of that time I have never once met my
  > equal, and now, against every expectation I had of the world, it appears that I may have. You have
  > not earned your place beside me, that much is plain to anyone of breeding, yet here you stand at it
  > regardless, and that interests me rather more than I will say twice. Of course, you will tell me
  > who you are. Breeding would have taught you to answer a man of my house promptly. Even your
  > silence I shall accept as deference. You will hear from me again.
  > Fausto Cescru
- **Answers:**
  - (1) "I will use your blood as catalyst for my next katabasis, torment your soul and end your
    lineage, you unworthy speck of shit :)". Effect: set `flagFCThreatSent = 1` permanently (the
    friendly branch closes; #2 and #3 never fire; the arc routes to #4 and #5).
- **Trigger:** 7 minutes after `totalSinLevel >= 10`.
- **Effect (no answer):** none — leaving the threat reply unsent keeps `flagFCThreatSent = 0`, so the friendly branch (#2/#3) opens.

### Fausto Cescru #2
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** I will make something of you
- **Body:**
  > I am impressed, and you should grasp how rarely I permit myself the word. What you have built, and
  > in how little time, would have cost my house a full generation and a treasury to match it. I will
  > be direct, because men of rank do not haggle and I never learned how. I am offering to raise you.
  > I hold knowledge gathered across lifetimes and no heir living worthy to receive it, and you, for
  > all your low beginnings, are very nearly worthy of the gift. Come and take your place beneath my
  > hand, and I will spare you the centuries of error that I have already paid for in full. Offers
  > from my house are extended once. Be sensible enough to recognise what has been placed before you.
  > Even men of better blood have ruined themselves by mistaking my generosity for a negotiation. You
  > will not prosper by refusing me.
  > Fausto
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 20` and `flagFCThreatSent = 0`.

### Fausto Cescru #3
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** You will tell me how you do it
- **Body:**
  > Since you will not take what I held out to you, you will hand me something in its place instead. I
  > have watched you closely: the vanishings, the fortune sunk into the ground and risen again, and
  > your cycles turning over in a fraction of the time any inheritance on earth permits. No bloodline
  > moves that quickly. You hold an instrument and I
  > have decided that I will know what it is. So you will tell me by what means you descend, and you
  > will not make me ask a third time. Only your cleverness has purchased this much patience. But a
  > king does not suffer a servant to keep a locked room in his own house. Every silence now adds to
  > what you owe me. You will give me the means of your descent.
  > Fausto
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 30` and `flagFCThreatSent = 0`.

### Fausto Cescru #4
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Date:** {sent date}
- **Subject:** Take this with you
- **Body:**
  > Enough. I have spent upon you a courtesy that your blood was never owed, and you have answered it
  > with silence and the low cunning of the gutter you crawled out of. Do you imagine a man of my
  > house cannot see you climbing your way up a stair my line bled nine generations
  > to mount? You are base blood. You found a thing in the dirt that was meant for better men than
  > you, and you rode it up without earning a single step of the ascent. I will not stoop to beg a
  > guttersnipe for his trick. I will do what my name has done to upstarts since before your
  > grandfathers were filth on a road.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 40`.
- **Effect:** on receipt, set `flagFaustoCurse = true`. While true, reprobate generation rate,
  influence gain rate and gold gain rate are each multiplied by 0.33 (a 67% reduction). The debuff is
  shown in the HUD as an active curse. **Deleting this email** sets `flagFaustoCurse = false` and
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
- **From:** Reuben Marsh, `reubenmarsh.mason@gmail.com`
- **Date:** {sent date}
- **Subject:** about your bottom room what i built
- **Body:**
  > Know what, I done your bottom room, the one with the black shiny floor and them white posts. All
  > this time I kept me mouth shut, but the thing down there won't leave me be. There was a funny old
  > stone set in that floor, sir, and the cuts on it weren't like no stone I ever cut in me life. At
  > night that shape comes back in me head, bits of it I shouldn't even be able to mind. Believe me, I
  > ain't a soft sort of man, I lay brick and I sleep sound, mostly. A pull comes off that stone, a
  > sideways sort of feeling, like the floor's been tipped up the wrong way. Strange dreams ever
  > since, same room every time, going down and down and never back up. I only write cos I reckon you,
  > of all folk, might know what got put in your house. Sorry to bother a big busy man, write us back
  > if any of this means owt to you, and pardon a daft old mason for fretting.
  > Reuben Marsh
- **Answers:** none.
- **Trigger:** 39 minutes after `totalSinLevel >= 5`.
- *Author note: the first letters of the sentences spell **KATABASIS**.*

### Reuben Marsh #2
- **From:** Reuben Marsh, `reubenmarsh.mason@gmail.com`
- **Date:** {sent date}
- **Subject:** i touched it and im sorry i had to tell someone
- **Body:**
  > Ok, I'll just say it, I put me bare hand flat on the stone to feel the cut of them carvings. Before
  > that day I never once dreamed the same thing twice, and now I dream the one room every single
  > night. Something's down there and it's awake and it waits, and it counts, sir, counts and counts. I
  > can't put the dreams down in a letter proper, the words just slide off them like water off a slate.
  > Down is the only way they ever go, always down, the steps wore smooth on the going-down side. I
  > started writing on the wall under me wallpaper at home, and don't ask me why cos I can't stop. A
  > black slab, smooth like a still pond, and a man stood up on top of it what I reckon is you. Never
  > mind a daft old man's nerves, just tell me, did you stick a dark thing under your house?
  > Reuben Marsh
- **Answers:**
  - (1) "If you contact me again I'll call the police.". No mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead = 1`
    (no soul: he dies uncorrupted).
- **Trigger:** 39 minutes after `totalSinLevel >= 15`.
- *Author note: the first letters of the sentences spell **OBSIDIAN**, the coded easter egg, and the
  "black slab" line foreshadows the obsidian monolith that pays off in #4.*

### Reuben Marsh #3
- **From:** Reuben Marsh, `reubenmarsh.mason@gmail.com`
- **Date:** {sent date}
- **Subject:** theres others, i been mapping it
- **Body:**
  > I been at this with pins and a big map and I'm not mad, whatever you lot think. There's others
  > like you, sir, bad spots I call them, places the wrong feeling pours out of, and I found two more
  > besides your house. One of them sits over in Spain, a proper powerful fella by the size of him,
  > near as strong on me readings as you are, near enough that I felt him before I ever found him on
  > the paper. Did you know the biggest shake there ever was happened over in Chile, donkey's years
  > back, and they reckon the ground down there still ain't sat quiet even now. Soft ground shakes
  > worse than hard ground, see, me old foreman learnt me that, a soft patch rings like a hit bucket
  > while the hard stuff barely passes it on. I could go on about this for hours, and me wife, God
  > rest her, used to let me. Anyhow. That Spanish one is the only other I'd put near as strong as you,
  > and I thought you ought to know you ain't the only door left stood open.
  > Reuben Marsh
- **Answers:**
  - (1) "Stop writing to me. Go pester your Spanish friend and leave me out of your maps.". No
    mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead = 1`
    (no soul: he dies uncorrupted).
- **Trigger:** 39 minutes after `totalSinLevel >= 25`, while `flagReubenDead = 0`.

### Reuben Marsh #4
- **From:** Reuben Marsh, `reubenmarsh.mason@gmail.com`
- **Date:** {sent date}
- **Subject:** i cant carry your room anymore
- **Body:**
  > When I shut me eyes I'm down in your bottom room, on the down side of the stone, going under with
  > all the rest. And I seen what you do at the bottom of it, you get on your knees at a black post and
  > you bite at it, teeth and nails, working it into a shape. Knelt over the eight of them you are, the
  > eight with crowns on, chewing that black stone into the shape of your own self stood up over the
  > lot of them. Eight chairs and a ninth one that's you, and the biting is how you climb up, I see it,
  > I see it. Unforgivable, the whole of it, and you're the near dark, the big one, so I wrote off to
  > the other fella to come and stop you. Pray forgive a broke old man, but I can't hold your room in
  > me head one more night, God keep the three of us.
  > Reuben
- **Answers:** none.
- **Trigger:** 39 minutes after `totalSoulsObtained >= 1,000,000,000`, while `flagReubenDead = 0` and
  once Reuben Marsh #3 has arrived (a hoard can pass a billion souls before it does; the 39 minutes
  then run from its arrival). No Sin-level requirement of its own.
- *Author note: the first letters of the sentences spell **WAKE UP**, the one sanctioned and
  deniable brush at the fourth wall (he could mean himself). The content states the obsidian gnawing,
  the eight Princes, and the ninth that is the player (Semet), all on the surface, never confirmed.*
