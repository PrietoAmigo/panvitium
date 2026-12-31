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

## The world: the Almanac and Gideon

The world answers the player through two senders only (ADR-046): the county's own paper, and Gideon when
the state of things reaches the holdings. None of these letters has a mechanical effect or a reply, and
none needs a Sin, a reply, a call or opened mail. The copy is chosen by the world's stage at delivery (L
local, R regional, N national, I international, W worldwide, C civilizational; thresholds and the rule
of choice in `07-world-and-calendar.md`). Full text: `packages/shared/src/strings.mail.ts`. A dated
sample of both a slow and a fast game: `review/mail-sample.md`.

| Id | Sender | Span | Also needs | Copies (first stage) |
|---|---|---|---|---|
| `newsletter-local` | The Riverside Almanac | any | 1 to 10 minutes into the game | ordinary, strained (R), crisis (I) |
| `almanac-fair` | The Riverside Almanac | L, N to I | `newsletter-local`; at L, a fair since 2015 | ordinary, crisis (N) |
| `gideon-insurer` | Gideon Reyes | R to N | at home | ordinary |
| `almanac-bridge` | The Riverside Almanac | I to C | `newsletter-local` | ordinary |
| `gideon-renewal` | Gideon Reyes | I to C | at home | ordinary |
| `almanac-last` | The Riverside Almanac | C | `newsletter-local` | ordinary; closes the Almanac |

*Author note on the Almanac: Winifred Oakes goes from delight to despair, and the paper is where it shows.
The first number can hardly contain its joy; the strained one insists on cheer; from the crisis issue on
the editor lingers at the middle of the footbridge; in the last number they want to go in, and say so. The
heron, the eleven new planks, the squash and the Pelhams come back each time, altered. The despair is
stated plainly and never made a remedy or a method. The glad fair is never sent once the region has
begun to feel it, so no later number is lighter than an earlier one.*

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
  > You do not know me. I know you.
  >
  > I know what you keep under that roof and what you keep it for. I know the rites. I know which of
  > your trades are a curtain, and I know what stands behind it. Wherever your interests reach,
  > people die, and I have the names: all of them, in order, with the dates.
  >
  > This is not an inquiry. An inquiry asks. I have written down what you are and put it before the
  > law and before the Church, over my own signature. If the law is slow and the Church is timid, I
  > am neither.
  >
  > Do not send money. Do not send lawyers. Put your house in order, because I am going to take it
  > apart.
  >
  > I would say repent, but I no longer think you capable of it.
  >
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
  > I have stood in the street and watched it. Men at each other's throats, men on their knees in
  > the gutter with their mouths full, and not one of them could tell me why. I can. It runs from
  > one source, and I have walked it back, street by street, to your door.
  >
  > I am finished with paper. The case is closed and I have judged it. I have gathered people, and
  > there are more of them every night: people who buried what you left them to bury. They have your
  > name. They have your address. I gave them both.
  >
  > Bolt the doors. Bring up whatever it is you keep down there and stand it in front of you. I once
  > spent nine nights in a room with a thing that thought I would be the first to leave. We are
  > coming, and I will be at the front.
  >
  > I have said the prayers for the dead, every one of them, by name. I did not say one for you.
  >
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
  sheet, when the Almanac has already sent its last number (the nurse had been the one who talked the
  editor off the bridge). Each has its own subject.
- **Body:** the editor reports the date of the night itself (`{ward|when}`, frozen from `wardAt`), the
  strangled nurse, the priest who had come to sit with a dying man, the scalpel, the one witness, and
  what the parish did afterwards. Neither is named and no cause is offered.
- **Answers:** none.
- **Trigger:** 2 minutes after `flagMarenDead = 1` (Father Stahl's call answered with [IMPERIUM]).
- **Effect:** its arrival earns the achievement "The Last Rite". No soul is minted for either
  death.
- *Author note: the same local paper as `newsletter-local`, the squash and the lost terrier, now
  carrying this. The nurse is Maren Holt, the priest Father Stahl; the paper names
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
  > Since you will not take what I held out to you, you will hand me something in its place instead.
  >
  > My house has used that road for nine generations, and there are those below who still answer
  > when I ask. I have asked about you. When a man of my blood goes down he is gone for years, and
  > he has prepared for years before it. Yet they show me your tread on the stair, and your tread
  > again beneath it, and again, each fresher than the last. They speak of you at the gates as one
  > speaks of a tradesman: there he goes, here he comes. No bloodline moves that quickly. Not mine.
  > Not any.
  >
  > And from above I see nothing. A closed house, a quiet fortune, a door that does not open. I do
  > not enjoy writing that sentence, and you will not enjoy having been the cause of it. Whatever it
  > is that carries you, you keep it up here among the living, and I have not yet found where.
  >
  > So you will tell me. You will tell me by what means you descend, and you will tell me where it
  > is kept. A king does not suffer a servant to keep a locked room in his own house. Every silence
  > now adds to what you owe me, and my house keeps excellent books.
  >
  > You will give me the means of your descent.
  >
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
- **Trigger:** 39 minutes after `totalSinLevel >= 5`.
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
- **Trigger:** 39 minutes after `totalSinLevel >= 15`.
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
  - (1) "Stop writing to me. Go pester your Spanish friend and leave me out of your maps.". No
    mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead = 1`
    (no soul: he dies uncorrupted).
- **Trigger:** 39 minutes after `totalSinLevel >= 25`, while `flagReubenDead = 0`.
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
- **Trigger:** 39 minutes after `totalSoulsObtained >= 1,000,000,000`, while `flagReubenDead = 0` and
  once Reuben Marsh #3 has arrived (a hoard can pass a billion souls before it does; the 39 minutes
  then run from its arrival). No Sin-level requirement of its own.
- *Author note: the first letters of the sentences spell **SPIRE RISING**. The content states the obsidian
  gnawing, the eight Princes, and the ninth that is the player (Semet), all on the surface, never
  confirmed. He has found Fausto and written to him, not because Fausto is better but so that the two
  destroy each other, and he will not name him in case you have not met. He asks pardon for himself
  alone.*
