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
the story, `strings.mail.ts` for the Almanac, the national news and Gideon's world letters. What was delivered before a
rewrite keeps its old words from `strings.mail.archive.ts`.

**Spacing rule (per sender).** Body whitespace characterises the writer, so the inbox reads like real
mail. The reading pane renders bodies with `white-space: pre-wrap`, so in the strings catalog a blank
line between paragraphs is `\n\n` and a plain line break (e.g. before a sign-off) is `\n`. Senders who
care about how a letter looks — the steward Gideon, the parish and the clergy, the newsletter
publications, and above all the fastidious aristocrat Fausto — are written with a greeting, paragraph
breaks at natural beats, and a blank line before the sign-off. Reuben Marsh, a barely-literate mason
who cares for none of it, is left as run-on blocks (the third letter as a single one, which keeps its
sentence-initial acrostic, SAME BLOOD, contiguous and easy to read off). The
blockquote bodies below follow the strings catalog, rewrapped.

**Slips are deliberate.** Misspellings and odd turns of phrase in the letters (Gideon, the parish, Father
Tom, Father Stahl, Reuben, the Almanac) are the author's and stay as written. Do not correct them.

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
  `katabasisCount` increments to N. "X minutes after" counts real time from that moment, the time the game
  is closed included: a letter that fell due meanwhile is delivered on resuming.
- **`totalSinLevel`**: the sum of the eight Cardinal-Sin levels (each `sinLevel` floored). "All
  sins lvl N" means every one of the eight Cardinal Sins is at level N or higher.
- **`totalSoulsObtained`**: a monotonic, never-decreasing running total of every soul ever minted
  across the whole game (spans lifetimes). Drives the world's stages, the Almanac,
  the parish bulletins and Gideon's two world letters, each sent the moment its mark is reached.
- **`flagSmitten`**: default false. Set true on receipt of `fr-stahl-2`. Influence generation is multiplied
  by 0.8 while it is set and `flagMarenDead = 0`. Permanent.
- **Inbox persistence**: the inbox is permanent mail history — it is **not** wiped on Katabasis, and
  delivery is deduped per email id across the whole game. Every email below therefore arrives **at
  most once per game**: once a beat (a soul-threshold bulletin, a newsletter, Fausto's door-knock or his
  curse) has been delivered, it never replays on a later return. The arm timers and the
  Fausto flags persist with the inbox, so the threat branch stays closed and the curse holds until its
  letter is deleted. (Earlier drafts reset the inbox each descent, which replayed these beats; the
  "per run" framing on the world newsletters below is superseded by once-per-game delivery.)
- **Reply window**: only a person's latest letter can be answered. When someone writes again, the
  replies to all their earlier letters close, with their effects; a reply already sent stands, and
  deleting the newer letter does not reopen them. Senders are independent of one another.
- **Order within an arc**: a person's letter waits for the one before it where a single descent could
  cross both marks at once, so the letters keep their order and there is time to answer.
- **Plutus**: the `plutus` invocation. "Active" means `lifetime.invocations.plutus` is greater than 0.
- **Thirty Pieces of Silver**: the `thirty_pieces_of_silver` maleficium (×3 gold gain). "In your
  ownership" means it is present in `lifetime.maleficia`.
- **`flagFatherMad`**: default 0. Set to 1 by `fr-tom-2` Answer (2), or by the arrival of `bishop-crane`.
- **`flagFCThreatSent`**: default 0. Set to 1 when the threat reply to `fausto-2` is sent. His third letter is
  then `fausto-3-foe`; unsent, it is `fausto-3-friend`. Never both.
- **`flagReubenDead`**: default 0. Set to 1 by `reuben-3` Answer (2), after which he writes no more. No soul
  is minted: Reuben dies uncorrupted, so there is no soul to claim.
- **`flagFaustoCurse`**: default false. Set true on receipt of either form of Fausto's third letter. While
  true, reprobate generation rate, influence gain rate and gold gain rate are each multiplied by 0.33 (a
  67% reduction), shown in the HUD as **Reverse crucified**. Deleting the letter sets it false.
- **Door-knock SFX**: a one-shot sound played on receipt of `fausto-5` (Howler, per ADR-014).
- **`callsPlaced`**: the permanent list of outgoing calls the player has placed from the phone
  (`PANVITIUM-CALLS-OUT.md`). `fr-greaves-1` keys off `the-rectory`. Additive-optional.
- **`flagMarenDead`**: default 0. Set to 1 when Father Stahl's call (`the-ward`) is answered with
  [IMPERIUM]. Sends the national news of the ward and lifts Smitten. Permanent; additive-optional.

---

## Gideon Reyes, the steward

### `gideon-1`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Welcome home, and a frank word about the float
- **Body:**
  > Welcome back.
  >
  > I will be blunt, because you pay me to be: while you were away the cash ran perilously close to
  > the bone, closer than I am comfortable with. The holdings I steward, the shops, the property,
  > the legitimate book, kept the lights on and the staff paid, which is precisely why they are the
  > part that survives a long absence. But I lose oversight of the part managed by yourself.
  >
  > My proposal is simple: hand me a larger share to manage on the usual percentage to try and
  > minimize the financial risk of your long absences. Think on it. Glad you are home.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "no worry how are you". No mechanical effect.
- **Trigger:** 7 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### `gideon-2`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** A delicate matter about the house
- **Body:**
  > A delicate one. I have had word (more than once now) that the household helps itself while you
  > are away. Silver, small valuables and I'm guessing other things...
  >
  > Several of my clients in your bracket use Hearthstone Protective: discreet, bonded and they ask
  > no questions about what is behind which door. I have contacts there, I can make the
  > introduction today if you want the house watched the next time you travel. Your call.
  >
  > On a lighter note, how has the weather been treating you?
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "you and i are not good at small talk ... weather ?". No mechanical effect.
- **Trigger:** 7 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### `gideon-3`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Whoever it is, don't let them poach you
- **Body:**
  > I have to say it: your last few calls have been inspired. The timing on the new ventures, the
  > way the book is suddenly throwing off cash like it never has, it is the cleanest run I have
  > seen from you. Either you have found yourself a second advisor you are not telling me about, or
  > you have gotten frightening good at this.
  >
  > Whoever is whispering in your ear, do not you dare let them poach you off me haha.
  > Seriously.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "I forget how clever i can be". No mechanical effect.
- **Trigger:** 3 minutes after Plutus is first active.
- **Gates:** `plutus` still active when the wait ends. If not, it comes as soon as Plutus is active
  again.

### `gideon-4`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** I have stopped asking questions
- **Body:**
  > Everything is printing money. The dumpsters behind the burger place seem a long way from here,
  > thankfully. Quite strange because most of the managed capital should be impacted by the ongoing
  > depression; in case it's you behind and I could somehow support this going on, please let me
  > know how.
  >
  > Best regard,
  > Gideon
- **Answers:**
  - (1) "calls". No mechanical effect.
- **Trigger:** 1 minute after the Thirty Pieces of Silver enter your ownership.
- **Gates:** still owned when the wait ends. If not, it comes as soon as they are owned again.

### `gideon-insurer`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Insurer questionnaire
- **Body:**
  > Harcourt Mutual have covered your warehouses since before my time and have never asked me
  > anything except how to spell your name. This time I have had four pages.
  >
  > How many men on each shift. How many a year ago. How many of those who dissappeared gave
  > notice. Whether the foreman has been replaced.
  >
  > I rang to ask what was behind it and it seems claims had been bunching. Supposedly it was men
  > failing to come in across three counties.
  >
  > I answered honestly. We have lost five from the night side and I know where two of them are.
  >
  > The premium for the shift-covering clause will go up and my advise would be to pay it.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "tough.". No mechanical effect.
- **Trigger:** `totalSoulsObtained` reaches 9,734.
- **Gates:** `gideon-renewal` not received (older saves only).

### `gideon-renewal`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Warehouses & men
- **Body:**
  > Harcourt Mutual have stopped writing cover for anybody who employs people.
  >
  > I found a business who might. I already aligned with them, long story short they would insure
  > the real estate but not the shifts. So I have shut the second warehouse, moved operations and
  > put the nineteen who are left into the first. I’m making sure everyone's getting paid each
  > Friday, in cash and flour to make sure they’re not leaving and to keep the spirit up.
  >
  > Do not fret, you’re still making good money. The book has never been better and our strategy is
  > paying off.
  >
  > Best,
  > Gideon
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 68,412.

---

## The Riverside Almanac

*Author note: Winifred Oakes goes from delight to despair, and the paper is where it shows. Each number tells
what was seen from the footbridge at eight. None follows a later one, which only a save from before ADR-048
could otherwise bring about.*

### `newsletter-local`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The footbridge, a squash, and a missing dog
- **Body:**
  > Good morning from Riverside, and what a morning!
  >
  > The footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new
  > planks! Until it opens, do go round by the lock. It is ten minutes longer but there are ducks!
  >
  > The Pelhams have brought in the photograph I begged them for and now it hangs over my desk,
  > where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young
  > Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the
  > postman. I have told him twice.
  >
  > Lost: Biscuit, a grey terrier, last seen by the canal with somebody’s glove and, I am assured,
  > a spring in his step.
  >
  > Seen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no
  > fish, and everybody perfectly happy about it. I do not know what we have all done to be so
  > lucky.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 24.

### `almanac-fair`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The {fairYear} fair and a modest squash
- **Body:**
  > Good morning from Riverside, and a beautiful one!
  >
  > The results of the {fairYear} county fair are still pinned up outside the mill and I go that
  > way on purpose so as to read them again.
  >
  > The Pelhams entered a squash of nineteen pounds and were not placed. I never saw a family take
  > it better. Mr. Pelham says that the forty-one pounder of the other year was a freak, nobody can
  > be expected to live up to a vegetable. Owen, of whom you could see only the hat in that
  > photograph, can now be seen over the top of most things. He took the hat off to me from right
  > across the fairground. I was pleased all day.
  >
  > The footbridge has its eleven new planks! They are paler than the others, and will weather to
  > match in time, like anybody who marries into Riverside. I have stood on every one of them,
  > individually, have tested resistance and the results are, as expected, satisfactory.
  >
  > Seen from the footbridge at eight: the heron, a good deal of mist and the splendor of a
  > morning.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 689.
- *Author note: `{fairYear}` is the last Riverside Fair held, on the last Sunday of September, when the
  letter was sent.*

### `almanac-fairground`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** What is on the fairground instead
- **Body:**
  > Good morning from Riverside.
  >
  > It has come to my attention that the mill is busier at midnight than it ever was when it ground
  > flour. I ask only that you be sensible and wear something, by which I do not mean a coat. Mr.
  > Dunmore keeps a basket by the till at the chemist’s, you may help yourselves without a word to
  > anyone.
  >
  > The post office is having words with several of the town halls about protection as the postmen
  > are being set upon more and more often. We all know exactly which boys it is, however I will
  > not put their names here. I have known most of those boys since they were in prams. Please
  > control your children.
  >
  > Seen from the footbridge at eight: the heron and stragglers leaving the mill.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 2,569.

### `almanac-bridge`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The footbridge is the only way over
- **Body:**
  > Good morning from Riverside. Some of you tell me that you still like to see it written down.
  >
  > The fairground has been given over to the county hospital until further notice.
  >
  > There will be no county fair this year. Besides the ground being put to better use, the
  > organizers wanted to let you know that there were almost no contributions this time around.
  >
  > Seen from the footbridge at eight: nothing.
  >
  > PLEASE DO NOT BLOCK THE FAIRGROUND LANE WITH PARKED CARS - LANE IS FOR AMBULANCES - YOU MIGHT
  > BE KILLING SOMEONE
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 34,090.

### `almanac-last`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The last Almanac, for the present
- **Body:**
  > Good mourning from Riverside.
  >
  > I always told you what I had seen from the footbridge, so I had to do it once more. I stood at
  > the middle from eight o’clock and looked down. I saw no fish, but an escape.
  >
  > Winifred Oakes
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 87,065.

---

## The national news

### `newsletter-ward`
- **From:** National News Bulletin, `alerts@national-news-bulletin.com`
- **Subject:** Nurse and priest dead in hospital ward
- **Body:**
  > BREAKING NEWS
  >
  > {ward|when}, a nurse was strangled to death by a priest on the palliative ward of a county
  > hospital. He then took his own life with a scalpel from a dressing trolley. Police are not
  > looking for anyone else.
  >
  > The priest had been let onto the ward to sit with a dying man. A second patient, who cannot
  > leave her bed, saw all of it. Staff were brought to the room by her screams.
  >
  > Investigators say there was no quarrel between the two that anyone knows of, and have given no
  > motive. Neither has been named. The diocese confirmed that the priest was in good standing and
  > declined to comment further.
  >
  > A colleague described the nurse as someone who "sat with people so that they would not be by
  > themselves at the end". The local parish says its church will stay open.
  >
  > This is a developing story.
  >
  > You are receiving this email because you signed up for Breaking News. Too many alerts? Choose
  > only the stories that matter to you.
- **Answers:** none.
- **Trigger:** 1 minute after `flagMarenDead = 1` (Father Stahl's call answered with [IMPERIUM]).
- **Effect:** its arrival earns the achievement "The Last Rite". No soul is minted for either death.
- *Author note: a wire report to the whole country, in place of the Almanac since ADR-048.
  `{ward|when}` is the night itself, frozen from `wardAt`, however long the player was away. The nurse
  is Maren Holt, the priest Father Stahl; the report names neither and offers no cause.*

---

## The Church

### `fr-tom-1`
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Subject:** It has been an age, my friend
- **Body:**
  > My friend, it has been an age. I notice these things, you know: an empty pew where a familiar
  > face used to be, and I worry, the way a man in my line is prone to. Your standing gift lapsed
  > while you were away, which I would never have mentioned except that it is the one thing that
  > made me wonder if something were wrong.
  >
  > The parish misses your kindness, but I miss the man more than the giving, and I want you to
  > know that. Whatever has kept you, I hope it is nothing heavy, and that you are well.
  >
  > Come by when you can. The kettle is always on.
  >
  > Fr. Tom
- **Answers:**
  - (1) "Of course, Father. You can count with me in every sense, I will keep on my contributions.
    I hope everything is fine. Best.". No mechanical effect.
- **Trigger:** 3 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### `parish-1`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Subject:** Hard months
- **Body:**
  > Sacred Heart Parish, monthly bulletin.
  >
  > It would be untrue to say these have been easy months: costs are up and the old chapel stays
  > cold even though we try to warm it up with our love.
  >
  > And yet, there is grace to report. Maren Holt, known and loved by every one of us, has brought
  > more than a few hard passings to something like peace this season. We hold to that, and we
  > thank her for it. She wants me to remind you of the free first aid trainings held on the parish
  > every Monday afternoon.
  >
  > Mass times unchanged. The pantry needs tinned goods. God keep you.
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 990.

### `fr-tom-2`
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Subject:** Bless you, and pay the whispers no mind
- **Body:**
  > Bless you, truly. The gift came through and it has already done real good: the boiler in the
  > old chapel is finally fit to replace, the pantry shelves are full for the first time in longer
  > than I like to say and the after school room has a roof that no longer weeps when it rains. I
  > have to make the obligatory joke about your accountant loving the write off (because I know why
  > you really give and it's appreciated).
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
  - (2) "You will soon bow before me and blood will pour out of your every pore. I will lick it
    with my eyes.". Effect: set `flagFatherMad = 1`.
- **Trigger:** 3 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### `bishop-crane`
- **From:** Bishop Adelard Crane, `a.crane@aldermoor-diocese.org`
- **Subject:** Red line and advice.
- **Body:**
  > We have not met and I will keep this brief and plain. Your contributions to Sacred Heart have
  > been noted and appreciated. The diocese is grateful for them in the ordinary way.
  >
  > I must be equally plain about a line that money does not move. It is the settled view of people
  > I trust that your fortune is bound up in trades this Church cannot bless. Were that to remain
  > so, no gift, of any size, would purchase you a welcome.
  >
  > You would do well to consider where your house truly stands. For further advice, refer to
  > Father Tom.
  >
  > Yours in Christ,
  > Adelard Crane
- **Answers:** none.
- **Trigger:** 3 minutes after returning from the third katabasis (`katabasisCount` reaches 3).
- **Gates:** `flagFatherMad = 0`.
- **Effect:** on receipt, sets `flagFatherMad = 1`: Father Tom turns here if the player has not turned
  him.

### `fr-stahl-1`
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Subject:** This is not an inquiry
- **Body:**
  > This is not an inquiry. I have written down what you are involved in and put it before the law
  > and before the Church, over my own signature. If the law is slow and the Church is timid, I am
  > neither.
  > You can save you money and lawyers, I will not be deterred by none. I am going to tear you
  > roots apart.
  > Repent before it is too late.
  >
  > Fr. Emil Stahl
- **Answers:** none.
- **Trigger:** 2 minutes after `flagFatherMad = 1`.
- **Effect:** the code plates flash from its arrival (`PANVITIUM-CALLS-OUT.md`).

### `parish-2`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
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
- **Trigger:** `totalSoulsObtained` reaches 784,065.
- **Effect:** with `fr-stahl-2`, opens Father Stahl's call (`the-ward`, `PANVITIUM-CALLS-IN.md`).

### `fr-stahl-2`
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Subject:** I have stood in the street and watched it
- **Body:**
  > I have stood in the street and watched it unfold. It runs from one source and you've made clear
  > it's you.
  > As reciprocity is my law, I want you to know it is me.
  >
  > Stahl
- **Answers:** none.
- **Trigger:** 1 minute after all sins reach level 2.
- **Gates:** `flagFatherMad = 1`; `fr-stahl-1` received.
- **Effect:** on receipt, lays the debuff **Smitten** (`flagSmitten`): influence generation ×0.8
  (−20%), shown in the HUD. Neither deleting the email nor a descent lifts it. Only Stahl's death does
  (`flagMarenDead = 1`, the Imperium answer to `the-ward`); that call is answered once, so any other
  answer leaves Smitten for the rest of the game.

### `parish-3`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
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
  > A deserved mention and a word of thanks to our new friend Fausto, whose generosity,
  > philanthropy and steady counsel have carried us through a season we could not have weathered
  > alone. God keep you all.
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 851,059,943.

### `fr-greaves-1`
- **From:** Fr. Anselm Greaves, `rectory@stdymphna-parish.org`
- **Subject:** Ashby file
- **Body:**
  > Below I copy-paste the same email I have sent multiple times.
  >
  > In the autumn of 1995 a family called Ashby brought their daughter to St. Dymphna's. Clare was
  > seventeen. The doctors had done everything doctors do and had nothing left to try, and in the
  > end the bishop gave his leave for the Rite. I was pastor then. Emil Stahl was my curate, not a
  > year ordained and so certain of God that I let him lead. I knelt at his side and held the book.
  >
  > It went on nine days. It knew things about Emil that no one could have told it. She died on the
  > ninth night with Emil holding her hand. The inquest said her heart.
  >
  > Share this with all your colleagues so no one asks me anymore.
  >
  > Fr. Anselm Greaves
  > Pastor emeritus, St. Dymphna's
- **Answers:** none.
- **Trigger:** 1 minute after the player places the outgoing call to the rectory (`callsPlaced`
  contains `the-rectory`: 982079 dialled). Keyed to the call alone: it arrives however early in the
  game, and even after `the-ward` has been answered.
- **Effect:** its presence in the inbox, with the Imperium rite unlocked (any Sin at III), opens the
  Imperium answer to Father Stahl's call.
- *Author note: he took the caller for one more journalist and sends his stock account. The thing in
  Clare is a minor demon that answers to the player now by rank, though nothing here says so. Her soul
  is in Hell; Greaves does not say what he believes. The number she wrote is the one on the code
  plates.*

---

## The adversary

### `fausto-1`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Fellow traveler
- **Body:**
  > For countless generations, the men of my family have travelled a road with which it seems you
  > could have recently become acquainted. I had grown quite accustomed to the idea that everyone
  > with whom I might discuss the particulars of the journey was buried in chapels.
  >
  > It is a considerable pleasure to discover that I was mistaken.
  >
  > One question, if I may. By whom were you taught? Even a surname would be most welcome. You see,
  > there is a fair chance I have some of his books.
  >
  > Forgive me for writing without a proper personal introduction.
  > My name is Fausto Cescru.
- **Answers:** none.
- **Trigger:** 4 minutes after `fr-stahl-1` is received.
- *Author note: Father Stahl puts the player before the Church, and somebody in the Church reports to
  Fausto.*

### `fausto-2`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** A proper home
- **Body:**
  > Before I was permitted my first descent, they had me copy, in my own hand, the account of every
  > known journey undertaken, by a member of our family or else. I was nineteen when I began and
  > thirty-one when they took the pen from me.
  >
  > You have pushed for considerably more in the interval between my two letters. This
  > acknowledgement is both compliment and reproval.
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
- **Answers:**
  - (1) "Voy a decapitar tu linaje.". The threat. Effect: set `flagFCThreatSent = 1`.
- **Trigger:** 4 minutes after `totalSinLevel >= 18`.
- **Gates:** `fausto-1` received; `flagFCThreatSent = 0` (only an older save can have sent it already).

### `fausto-3-foe`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Quisiera saber
- **Body:**
  > Mi linaje, dices. Imbécil. Es el tuyo.
  >
  > Pensaba callármelo por decoro. Mi casa tuvo un hijo de más, parido en una cuadra, y mi casa,
  > que siempre ha sido demasiado blanda, le dio techo, le dio nombre y le dio un sitio en la mesa.
  > Lo pagó como pagan los perros. Esperó a que su padre bajara. Esperó a que no quedase aquí
  > arriba más que el cuerpo, tendido, sin nadie dentro que pudiera levantar una mano, y lo degolló
  > como a un cerdo. A su propio padre. Nadie ha caído nunca tan bajo, y en esta familia, créeme,
  > sabemos medir lo bajo que se cae.
  >
  > De ahí vienes tú. De ese bastardo, de ese parricida, de ese cobarde hijo de la gran puta. Y
  > todo lo que salió después de él ha sido lo mismo: ladrones, ratas, sanguijuelas, malnacidos,
  > mierda con un apellido robado. Generación tras generación de escoria revolcándose en la misma
  > pocilga, y al final de todos ellos tú, que encima has aprendido a escribir.
  >
  > No se fue con las manos vacías. Se llevó un libro. Tengo miles, y de cada uno puedo decirte de
  > memoria lo que pone en cada página. De ese conservo el hueco en el estante. Mando que le quiten
  > el polvo todas las semanas, y el último que me preguntó de qué trataba ya no trabaja en esta
  > casa.
  >
  > Te pregunté quién te había enseñado. Ya no hace falta que contestes.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
  >
  > Púdrete,
  > Fausto Cescru
- **Answers:** none.
- **Trigger:** 4 minutes after `totalSinLevel >= 23`.
- **Gates:** `flagFCThreatSent = 1`; `fausto-3-friend` not received.
- **Effect:** lays the debuff **Reverse crucified** (`flagFaustoCurse`): reprobate generation,
  influence gain and gold gain are each multiplied by 0.33 (a 67% reduction), shown in the HUD.
  **Deleting this email** lifts it.
- *Author note: the threat answers his second letter in Spanish, and so does he. A bastard of his house
  killed his own father while the father was below and only the body lay upstairs, and ran off with a
  book; the player's line is his. Fausto knows the gap on the shelf and not what the book says, which
  the letter lets slip and never admits.*

### `fausto-3-friend`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** You should keep it
- **Body:**
  > I have been reflecting on the extraordinary progress you have made and have come to the
  > conclusion that a somewhat more leisurely pace would be beneficial to us both. Ours was never a
  > road to be taken at a run and I should so dislike to see you out of breath.
  >
  > I have taken the liberty of making a small arrangement to that effect. I trust it will cause
  > you no undue inconvenience.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
  >
  > With my warmest regards,
  > Fausto Cescru
- **Answers:** none.
- **Trigger:** 4 minutes after `totalSinLevel >= 23`.
- **Gates:** `flagFCThreatSent = 0`; `fausto-2` received, so that there is always time to send the
  threat.
- **Effect:** lays the debuff **Reverse crucified** (`flagFaustoCurse`): reprobate generation,
  influence gain and gold gain are each multiplied by 0.33 (a 67% reduction), shown in the HUD.
  **Deleting this email** lifts it.
- *Author note: the curse, in both forms: "Whoever reads or holds this letter, be cursed. Let his blood
  wither, let his hands fail, and let his gold turn to ash. As long as these words remain, the curse
  remains." The last line is the tell that deleting the email lifts it.*

### `fausto-5`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Cerdito bastardo
- **Body:**
  > Entonces, soplaré y soplaré...
- **Answers:** none.
- **Trigger:** 3 minutes after `parish-3` is received.
- **Gates:** `fausto-3-friend` or `fausto-3-foe` received.
- **Effect:** on receipt, plays a knock at the door once.

---

## The madman

### `reuben-1`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** about your bottom room what i built
- **Body:**
  > All square between us on the money, sir, I'll say that first, you paid me every penny and fast,
  > so this ain't me after more. Long and short of it is that bottom room, the one you had me build
  > round the old stone, with the black floor and the white posts, just how you asked for it. That
  > stone's got cuts in it like nothing I ever cut myself and it's got a pull on it and all, like a
  > sideways sort of pull like the floor's been tipped and nobody's told your feet. All these
  > nights I have been having the one same dream, every night, I'm stood in that room and then
  > there ain't no floor and I'm falling down in the dark. Right, I know what you think but I ain't
  > a soft sort of man, I lay bricks and I drink tea and I ain't usually scared I'm saying it's
  > every night...
  > I thought somebody had to warn you, what with you living on top of it becauase you might not
  > know what you got down there. If you ever dream something like it or if whoever you had that
  > stone off ever said something, becuase it started when the work did and I can't make it out.
  > Hope this helps and pardon a daft old mason for bothering you.
  > Reuben Marsh
- **Answers:** none.
- **Trigger:** 2 minutes after `totalSinLevel >= 2`.

### `reuben-2`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** i touched it and im sorry i had to tell someone
- **Body:**
  > I weren't straight with you last time, I touched it. Bare hand flat on the stone the last day
  > when the lads were loading the van I just wanted to feel how the cuts were done. Stood in the
  > baker's Tuesday and the girl had to ask me four times what I was after and she says I'd been
  > stood there three minutes. It was warm and a stone like that is not warm. I only did it once
  > and no longer than it takes to say so but now look at the state of me. I been going round and
  > round it and what I can't get past is you, becauase you live on top of that stone, you eat your
  > dinner over it and you sleep over it, and nobody could do that and not feel nothing, it ain't
  > possible. And you never wrote back, so either you're worse off than what I am or you know
  > something and you ain't telling. Now I'm asking you plain and I need you to answer me this
  > time, please what is that stone?
  > Reuben Marsh
- **Answers:**
  - (1) "If you contact me again I'll call the police.". No mechanical effect.
- **Trigger:** 6 minutes after `totalSinLevel >= 13`.

### `reuben-3`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** theres others, i been mapping it
- **Body:**
  > So I been sat with it long enough now and this is only to tell you I don't care no more. All
  > that asking I did about the stone, well you can keep it, I ain't asking now. My hands have
  > stopped shaking and I had my tea and I went down in the dark same as every night and I did not
  > mind it. Every bone I got knows you're something bad, not the stone and not the room, you. But
  > you ain't the only one, there's another thing like you only farther off, I been at it with the
  > map and he's a long way past the edge of it. Like a scream you are, top of your lungs and no
  > breath took, I hear you over the kettle and over the telly and over my own self talking. Other
  > one is more like the drone on a bagpipe, that one low note what sits under the tune and never
  > lets up. Only now can I hear him clear but he's been there a good while, longer than you I
  > reckon, it's just nobody notices a drone till they do. Do what you like with that, it's all one
  > to me.
  > Reuben Marsh
- **Answers:**
  - (1) "Stop writing to me, you've had me mistaken and I've let the police know you're a stalker.
    Weirdo.". No mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead
    = 1` (no soul: he dies uncorrupted).
- **Trigger:** 7 minutes after `totalSinLevel >= 21`.
- **Gates:** `flagReubenDead = 0`; `reuben-2` received.
- *Author note: the first letters of the sentences spell **SAME BLOOD**. He no longer cares. The player
  is a scream; the other, the drone under the tune, is Fausto.*

### `reuben-4`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** i cant carry your room anymore
- **Body:**
  > I found out who he is, his name and his house and all of it. Right or wrong I wrote to his
  > people and I told them where you are and what you're at so he'd come and stop it. I won't put
  > his name down here in case you didnt met him yet. Same muck as you he is, I mean SAME. don't
  > think I took him for any better, I just want the two of you shut in the one room till there is
  > none left of either
  > God forgive me. I can hear you below
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 25`.
- **Gates:** `flagReubenDead = 0`; `reuben-3` received.## Gideon Reyes, the steward

### `gideon-1`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Welcome home, and a frank word about the float
- **Body:**
  > Welcome back.
  >
  > I will be blunt, because you pay me to be: while you were away the cash ran perilously close to
  > the bone, closer than I am comfortable with. The holdings I steward, the shops, the property,
  > the legitimate book, kept the lights on and the staff paid, which is precisely why they are the
  > part that survives a long absence. But I lose oversight of the part managed by yourself.
  >
  > My proposal is simple: hand me a larger share to manage on the usual percentage to try and
  > minimize the financial risk of your long absences. Think on it. Glad you are home.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "no worry how are you". No mechanical effect.
- **Trigger:** 7 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### `gideon-2`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** A delicate matter about the house
- **Body:**
  > A delicate one. I have had word (more than once now) that the household helps itself while you
  > are away. Silver, small valuables and I'm guessing other things...
  >
  > Several of my clients in your bracket use Hearthstone Protective: discreet, bonded and they ask
  > no questions about what is behind which door. I have contacts there, I can make the
  > introduction today if you want the house watched the next time you travel. Your call.
  >
  > On a lighter note, how has the weather been treating you?
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "you and i are not good at small talk ... weather ?". No mechanical effect.
- **Trigger:** 7 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### `gideon-3`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Whoever it is, don't let them poach you
- **Body:**
  > I have to say it: your last few calls have been inspired. The timing on the new ventures, the
  > way the book is suddenly throwing off cash like it never has, it is the cleanest run I have
  > seen from you. Either you have found yourself a second advisor you are not telling me about, or
  > you have gotten frightening good at this.
  >
  > Whoever is whispering in your ear, do not you dare let them poach you off me haha.
  > Seriously.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "I forget how clever i can be". No mechanical effect.
- **Trigger:** 3 minutes after Plutus is first active.
- **Gates:** `plutus` still active when the wait ends. If not, it comes as soon as Plutus is active
  again.

### `gideon-4`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** I have stopped asking questions
- **Body:**
  > Everything is printing money. The dumpsters behind the burger place seem a long way from here,
  > thankfully. Quite strange because most of the managed capital should be impacted by the ongoing
  > depression; in case it's you behind and I could somehow support this going on, please let me
  > know how.
  >
  > Best regard,
  > Gideon
- **Answers:**
  - (1) "calls". No mechanical effect.
- **Trigger:** 1 minute after the Thirty Pieces of Silver enter your ownership.
- **Gates:** still owned when the wait ends. If not, it comes as soon as they are owned again.

### `gideon-insurer`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Insurer questionnaire
- **Body:**
  > Harcourt Mutual have covered your warehouses since before my time and have never asked me
  > anything except how to spell your name. This time I have had four pages.
  >
  > How many men on each shift. How many a year ago. How many of those who dissappeared gave
  > notice. Whether the foreman has been replaced.
  >
  > I rang to ask what was behind it and it seems claims had been bunching. Supposedly it was men
  > failing to come in across three counties.
  >
  > I answered honestly. We have lost five from the night side and I know where two of them are.
  >
  > The premium for the shift-covering clause will go up and my advise would be to pay it.
  >
  > Best,
  > Gideon
- **Answers:**
  - (1) "tough.". No mechanical effect.
- **Trigger:** `totalSoulsObtained` reaches 9,734.
- **Gates:** `gideon-renewal` not received (older saves only).

### `gideon-renewal`
- **From:** Gideon Reyes, `g.reyes@reyes-stewardship.com`
- **Subject:** Warehouses & men
- **Body:**
  > Harcourt Mutual have stopped writing cover for anybody who employs people.
  >
  > I found a business who might. I already aligned with them, long story short they would insure
  > the real estate but not the shifts. So I have shut the second warehouse, moved operations and
  > put the nineteen who are left into the first. I’m making sure everyone's getting paid each
  > Friday, in cash and flour to make sure they’re not leaving and to keep the spirit up.
  >
  > Do not fret, you’re still making good money. The book has never been better and our strategy is
  > paying off.
  >
  > Best,
  > Gideon
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 68,412.

---

## The Riverside Almanac

*Author note: Winifred Oakes goes from delight to despair, and the paper is where it shows. Each number tells
what was seen from the footbridge at eight. None follows a later one, which only a save from before ADR-048
could otherwise bring about.*

### `newsletter-local`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The footbridge, a squash, and a missing dog
- **Body:**
  > Good morning from Riverside, and what a morning!
  >
  > The footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new
  > planks! Until it opens, do go round by the lock. It is ten minutes longer but there are ducks!
  >
  > The Pelhams have brought in the photograph I begged them for and now it hangs over my desk,
  > where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young
  > Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the
  > postman. I have told him twice.
  >
  > Lost: Biscuit, a grey terrier, last seen by the canal with somebody’s glove and, I am assured,
  > a spring in his step.
  >
  > Seen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no
  > fish, and everybody perfectly happy about it. I do not know what we have all done to be so
  > lucky.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 24.

### `almanac-fair`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The {fairYear} fair and a modest squash
- **Body:**
  > Good morning from Riverside, and a beautiful one!
  >
  > The results of the {fairYear} county fair are still pinned up outside the mill and I go that
  > way on purpose so as to read them again.
  >
  > The Pelhams entered a squash of nineteen pounds and were not placed. I never saw a family take
  > it better. Mr. Pelham says that the forty-one pounder of the other year was a freak, nobody can
  > be expected to live up to a vegetable. Owen, of whom you could see only the hat in that
  > photograph, can now be seen over the top of most things. He took the hat off to me from right
  > across the fairground. I was pleased all day.
  >
  > The footbridge has its eleven new planks! They are paler than the others, and will weather to
  > match in time, like anybody who marries into Riverside. I have stood on every one of them,
  > individually, have tested resistance and the results are, as expected, satisfactory.
  >
  > Seen from the footbridge at eight: the heron, a good deal of mist and the splendor of a
  > morning.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 689.
- *Author note: `{fairYear}` is the year of the last fair held (it falls in September) when the letter
  was sent.*

### `almanac-fairground`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** What is on the fairground instead
- **Body:**
  > Good morning from Riverside.
  >
  > It has come to my attention that the mill is busier at midnight than it ever was when it ground
  > flour. I ask only that you be sensible and wear something, by which I do not mean a coat. Mr.
  > Dunmore keeps a basket by the till at the chemist’s, you may help yourselves without a word to
  > anyone.
  >
  > The post office is having words with several of the town halls about protection as the postmen
  > are being set upon more and more often. We all know exactly which boys it is, however I will
  > not put their names here. I have known most of those boys since they were in prams. Please
  > control your children.
  >
  > Seen from the footbridge at eight: the heron and stragglers leaving the mill.
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 2,569.

### `almanac-bridge`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The footbridge is the only way over
- **Body:**
  > Good morning from Riverside. Some of you tell me that you still like to see it written down.
  >
  > The fairground has been given over to the county hospital until further notice.
  >
  > There will be no county fair this year. Besides the ground being put to better use, the
  > organizers wanted to let you know that there were almost no contributions this time around.
  >
  > Seen from the footbridge at eight: nothing.
  >
  > PLEASE DO NOT BLOCK THE FAIRGROUND LANE WITH PARKED CARS - LANE IS FOR AMBULANCES - YOU MIGHT
  > BE KILLING SOMEONE
  >
  > Be kind to one another.
  > Winifred Oakes, editor
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 34,090.

### `almanac-last`
- **From:** The Riverside Almanac, `editor@riverside-almanac.com`
- **Subject:** The last Almanac, for the present
- **Body:**
  > Good mourning from Riverside.
  >
  > I always told you what I had seen from the footbridge, so I had to do it once more. I stood at
  > the middle from eight o’clock and looked down. I saw no fish, but an escape.
  >
  > Winifred Oakes
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 87,065.

---

## The national news

### `newsletter-ward`
- **From:** National News Bulletin, `alerts@national-news-bulletin.com`
- **Subject:** Nurse and priest dead in hospital ward
- **Body:**
  > BREAKING NEWS
  >
  > {ward|when}, a nurse was strangled to death by a priest on the palliative ward of a county
  > hospital. He then took his own life with a scalpel from a dressing trolley. Police are not
  > looking for anyone else.
  >
  > The priest had been let onto the ward to sit with a dying man. A second patient, who cannot
  > leave her bed, saw all of it. Staff were brought to the room by her screams.
  >
  > Investigators say there was no quarrel between the two that anyone knows of, and have given no
  > motive. Neither has been named. The diocese confirmed that the priest was in good standing and
  > declined to comment further.
  >
  > A colleague described the nurse as someone who "sat with people so that they would not be by
  > themselves at the end". The local parish says its church will stay open.
  >
  > This is a developing story.
  >
  > You are receiving this email because you signed up for Breaking News. Too many alerts? Choose
  > only the stories that matter to you.
- **Answers:** none.
- **Trigger:** 1 minute after `flagMarenDead = 1` (Father Stahl's call answered with [IMPERIUM]).
- **Effect:** its arrival earns the achievement "The Last Rite". No soul is minted for either death.
- *Author note: a wire report to the whole country, in place of the Almanac since ADR-048.
  `{ward|when}` is the night itself, frozen from `wardAt`, however long the player was away. The nurse
  is Maren Holt, the priest Father Stahl; the report names neither and offers no cause.*

---

## The Church

### `fr-tom-1`
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Subject:** It has been an age, my friend
- **Body:**
  > My friend, it has been an age. I notice these things, you know: an empty pew where a familiar
  > face used to be, and I worry, the way a man in my line is prone to. Your standing gift lapsed
  > while you were away, which I would never have mentioned except that it is the one thing that
  > made me wonder if something were wrong.
  >
  > The parish misses your kindness, but I miss the man more than the giving, and I want you to
  > know that. Whatever has kept you, I hope it is nothing heavy, and that you are well.
  >
  > Come by when you can. The kettle is always on.
  >
  > Fr. Tom
- **Answers:**
  - (1) "Of course, Father. You can count with me in every sense, I will keep on my contributions.
    I hope everything is fine. Best.". No mechanical effect.
- **Trigger:** 3 minutes after returning from the first katabasis (`katabasisCount` reaches 1).

### `parish-1`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
- **Subject:** Hard months
- **Body:**
  > Sacred Heart Parish, monthly bulletin.
  >
  > It would be untrue to say these have been easy months: costs are up and the old chapel stays
  > cold even though we try to warm it up with our love.
  >
  > And yet, there is grace to report. Maren Holt, known and loved by every one of us, has brought
  > more than a few hard passings to something like peace this season. We hold to that, and we
  > thank her for it. She wants me to remind you of the free first aid trainings held on the parish
  > every Monday afternoon.
  >
  > Mass times unchanged. The pantry needs tinned goods. God keep you.
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 990.

### `fr-tom-2`
- **From:** Fr. Tom Brennan, `frtom@sacredheart-parish.org`
- **Subject:** Bless you, and pay the whispers no mind
- **Body:**
  > Bless you, truly. The gift came through and it has already done real good: the boiler in the
  > old chapel is finally fit to replace, the pantry shelves are full for the first time in longer
  > than I like to say and the after school room has a roof that no longer weeps when it rains. I
  > have to make the obligatory joke about your accountant loving the write off (because I know why
  > you really give and it's appreciated).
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
  - (2) "You will soon bow before me and blood will pour out of your every pore. I will lick it
    with my eyes.". Effect: set `flagFatherMad = 1`.
- **Trigger:** 3 minutes after returning from the second katabasis (`katabasisCount` reaches 2).

### `bishop-crane`
- **From:** Bishop Adelard Crane, `a.crane@aldermoor-diocese.org`
- **Subject:** Red line and advice.
- **Body:**
  > We have not met and I will keep this brief and plain. Your contributions to Sacred Heart have
  > been noted and appreciated. The diocese is grateful for them in the ordinary way.
  >
  > I must be equally plain about a line that money does not move. It is the settled view of people
  > I trust that your fortune is bound up in trades this Church cannot bless. Were that to remain
  > so, no gift, of any size, would purchase you a welcome.
  >
  > You would do well to consider where your house truly stands. For further advice, refer to
  > Father Tom.
  >
  > Yours in Christ,
  > Adelard Crane
- **Answers:** none.
- **Trigger:** 3 minutes after returning from the third katabasis (`katabasisCount` reaches 3).
- **Gates:** `flagFatherMad = 0`.
- **Effect:** on receipt, sets `flagFatherMad = 1`: Father Tom turns here if the player has not turned
  him.

### `fr-stahl-1`
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Subject:** This is not an inquiry
- **Body:**
  > This is not an inquiry. I have written down what you are involved in and put it before the law
  > and before the Church, over my own signature. If the law is slow and the Church is timid, I am
  > neither.
  > You can save you money and lawyers, I will not be deterred by none. I am going to tear you
  > roots apart.
  > Repent before it is too late.
  >
  > Fr. Emil Stahl
- **Answers:** none.
- **Trigger:** 2 minutes after `flagFatherMad = 1`.
- **Effect:** the code plates flash from its arrival (`PANVITIUM-CALLS-OUT.md`).

### `parish-2`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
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
- **Trigger:** `totalSoulsObtained` reaches 784,065.
- **Effect:** with `fr-stahl-2`, opens Father Stahl's call (`the-ward`, `PANVITIUM-CALLS-IN.md`).

### `fr-stahl-2`
- **From:** Fr. Emil Stahl, `e.stahl@aldermoor-diocese.org`
- **Subject:** I have stood in the street and watched it
- **Body:**
  > I have stood in the street and watched it unfold. It runs from one source and you've made clear
  > it's you.
  > As reciprocity is my law, I want you to know it is me.
  >
  > Stahl
- **Answers:** none.
- **Trigger:** 1 minute after all sins reach level 2.
- **Gates:** `flagFatherMad = 1`; `fr-stahl-1` received.
- **Effect:** on receipt, lays the debuff **Smitten** (`flagSmitten`): influence generation ×0.8
  (−20%), shown in the HUD. Neither deleting the email nor a descent lifts it. Only Stahl's death does
  (`flagMarenDead = 1`, the Imperium answer to `the-ward`); that call is answered once, so any other
  answer leaves Smitten for the rest of the game.

### `parish-3`
- **From:** Sacred Heart Parish, `bulletin@sacredheart-parish.org`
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
  > A deserved mention and a word of thanks to our new friend Fausto, whose generosity,
  > philanthropy and steady counsel have carried us through a season we could not have weathered
  > alone. God keep you all.
- **Answers:** none.
- **Trigger:** `totalSoulsObtained` reaches 851,059,943.

### `fr-greaves-1`
- **From:** Fr. Anselm Greaves, `rectory@stdymphna-parish.org`
- **Subject:** Ashby file
- **Body:**
  > Below I copy-paste the same email I have sent multiple times.
  >
  > In the autumn of 1995 a family called Ashby brought their daughter to St. Dymphna's. Clare was
  > seventeen. The doctors had done everything doctors do and had nothing left to try, and in the
  > end the bishop gave his leave for the Rite. I was pastor then. Emil Stahl was my curate, not a
  > year ordained and so certain of God that I let him lead. I knelt at his side and held the book.
  >
  > It went on nine days. It knew things about Emil that no one could have told it. She died on the
  > ninth night with Emil holding her hand. The inquest said her heart.
  >
  > Share this with all your colleagues so no one asks me anymore.
  >
  > Fr. Anselm Greaves
  > Pastor emeritus, St. Dymphna's
- **Answers:** none.
- **Trigger:** 1 minute after the player places the outgoing call to the rectory (`callsPlaced`
  contains `the-rectory`: 982079 dialled). Keyed to the call alone: it arrives however early in the
  game, and even after `the-ward` has been answered.
- **Effect:** its presence in the inbox, with the Imperium rite unlocked (any Sin at III), opens the
  Imperium answer to Father Stahl's call.
- *Author note: he took the caller for one more journalist and sends his stock account. The thing in
  Clare is a minor demon that answers to the player now by rank, though nothing here says so. Her soul
  is in Hell; Greaves does not say what he believes. The number she wrote is the one on the code
  plates.*

---

## The adversary

### `fausto-1`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Fellow traveler
- **Body:**
  > For countless generations, the men of my family have travelled a road with which it seems you
  > could have recently become acquainted. I had grown quite accustomed to the idea that everyone
  > with whom I might discuss the particulars of the journey was buried in chapels.
  >
  > It is a considerable pleasure to discover that I was mistaken.
  >
  > One question, if I may. By whom were you taught? Even a surname would be most welcome. You see,
  > there is a fair chance I have some of his books.
  >
  > Forgive me for writing without a proper personal introduction.
  > My name is Fausto Cescru.
- **Answers:** none.
- **Trigger:** 4 minutes after `fr-stahl-1` is received.
- *Author note: Father Stahl puts the player before the Church, and somebody in the Church reports to
  Fausto.*

### `fausto-2`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** A proper home
- **Body:**
  > Before I was permitted my first descent, they had me copy, in my own hand, the account of every
  > known journey undertaken, by a member of our family or else. I was nineteen when I began and
  > thirty-one when they took the pen from me.
  >
  > You have pushed for considerably more in the interval between my two letters. This
  > acknowledgement is both compliment and reproval.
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
- **Answers:**
  - (1) "Voy a decapitar tu linaje.". The threat. Effect: set `flagFCThreatSent = 1`.
- **Trigger:** 4 minutes after `totalSinLevel >= 18`.
- **Gates:** `fausto-1` received; `flagFCThreatSent = 0` (only an older save can have sent it already).

### `fausto-3-foe`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Quisiera saber
- **Body:**
  > Mi linaje, dices. Imbécil. Es el tuyo.
  >
  > Pensaba callármelo por decoro. Mi casa tuvo un hijo de más, parido en una cuadra, y mi casa,
  > que siempre ha sido demasiado blanda, le dio techo, le dio nombre y le dio un sitio en la mesa.
  > Lo pagó como pagan los perros. Esperó a que su padre bajara. Esperó a que no quedase aquí
  > arriba más que el cuerpo, tendido, sin nadie dentro que pudiera levantar una mano, y lo degolló
  > como a un cerdo. A su propio padre. Nadie ha caído nunca tan bajo, y en esta familia, créeme,
  > sabemos medir lo bajo que se cae.
  >
  > De ahí vienes tú. De ese bastardo, de ese parricida, de ese cobarde hijo de la gran puta. Y
  > todo lo que salió después de él ha sido lo mismo: ladrones, ratas, sanguijuelas, malnacidos,
  > mierda con un apellido robado. Generación tras generación de escoria revolcándose en la misma
  > pocilga, y al final de todos ellos tú, que encima has aprendido a escribir.
  >
  > No se fue con las manos vacías. Se llevó un libro. Tengo miles, y de cada uno puedo decirte de
  > memoria lo que pone en cada página. De ese conservo el hueco en el estante. Mando que le quiten
  > el polvo todas las semanas, y el último que me preguntó de qué trataba ya no trabaja en esta
  > casa.
  >
  > Te pregunté quién te había enseñado. Ya no hace falta que contestes.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
  >
  > Púdrete,
  > Fausto Cescru
- **Answers:** none.
- **Trigger:** 4 minutes after `totalSinLevel >= 23`.
- **Gates:** `flagFCThreatSent = 1`; `fausto-3-friend` not received.
- **Effect:** lays the debuff **Reverse crucified** (`flagFaustoCurse`): reprobate generation,
  influence gain and gold gain are each multiplied by 0.33 (a 67% reduction), shown in the HUD.
  **Deleting this email** lifts it.
- *Author note: the threat answers his second letter in Spanish, and so does he. A bastard of his house
  killed his own father while the father was below and only the body lay upstairs, and ran off with a
  book; the player's line is his. Fausto knows the gap on the shelf and not what the book says, which
  the letter lets slip and never admits.*

### `fausto-3-friend`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** You should keep it
- **Body:**
  > I have been reflecting on the extraordinary progress you have made and have come to the
  > conclusion that a somewhat more leisurely pace would be beneficial to us both. Ours was never a
  > road to be taken at a run and I should so dislike to see you out of breath.
  >
  > I have taken the liberty of making a small arrangement to that effect. I trust it will cause
  > you no undue inconvenience.
  >
  > Qui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus
  > eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.
  >
  > With my warmest regards,
  > Fausto Cescru
- **Answers:** none.
- **Trigger:** 4 minutes after `totalSinLevel >= 23`.
- **Gates:** `flagFCThreatSent = 0`; `fausto-2` received, so that there is always time to send the
  threat.
- **Effect:** lays the debuff **Reverse crucified** (`flagFaustoCurse`): reprobate generation,
  influence gain and gold gain are each multiplied by 0.33 (a 67% reduction), shown in the HUD.
  **Deleting this email** lifts it.
- *Author note: the curse, in both forms: "Whoever reads or holds this letter, be cursed. Let his blood
  wither, let his hands fail, and let his gold turn to ash. As long as these words remain, the curse
  remains." The last line is the tell that deleting the email lifts it.*

### `fausto-5`
- **From:** Fausto Cescru, `fausto.cescru@cescru.es`
- **Subject:** Cerdito bastardo
- **Body:**
  > Entonces, soplaré y soplaré...
- **Answers:** none.
- **Trigger:** 3 minutes after `parish-3` is received.
- **Gates:** `fausto-3-friend` or `fausto-3-foe` received.
- **Effect:** on receipt, plays a knock at the door once.

---

## The madman

### `reuben-1`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** about your bottom room what i built
- **Body:**
  > All square between us on the money, sir, I'll say that first, you paid me every penny and fast,
  > so this ain't me after more. Long and short of it is that bottom room, the one you had me build
  > round the old stone, with the black floor and the white posts, just how you asked for it. That
  > stone's got cuts in it like nothing I ever cut myself and it's got a pull on it and all, like a
  > sideways sort of pull like the floor's been tipped and nobody's told your feet. All these
  > nights I have been having the one same dream, every night, I'm stood in that room and then
  > there ain't no floor and I'm falling down in the dark. Right, I know what you think but I ain't
  > a soft sort of man, I lay bricks and I drink tea and I ain't usually scared I'm saying it's
  > every night...
  > I thought somebody had to warn you, what with you living on top of it becauase you might not
  > know what you got down there. If you ever dream something like it or if whoever you had that
  > stone off ever said something, becuase it started when the work did and I can't make it out.
  > Hope this helps and pardon a daft old mason for bothering you.
  > Reuben Marsh
- **Answers:** none.
- **Trigger:** 2 minutes after `totalSinLevel >= 2`.

### `reuben-2`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** i touched it and im sorry i had to tell someone
- **Body:**
  > I weren't straight with you last time, I touched it. Bare hand flat on the stone the last day
  > when the lads were loading the van I just wanted to feel how the cuts were done. Stood in the
  > baker's Tuesday and the girl had to ask me four times what I was after and she says I'd been
  > stood there three minutes. It was warm and a stone like that is not warm. I only did it once
  > and no longer than it takes to say so but now look at the state of me. I been going round and
  > round it and what I can't get past is you, becauase you live on top of that stone, you eat your
  > dinner over it and you sleep over it, and nobody could do that and not feel nothing, it ain't
  > possible. And you never wrote back, so either you're worse off than what I am or you know
  > something and you ain't telling. Now I'm asking you plain and I need you to answer me this
  > time, please what is that stone?
  > Reuben Marsh
- **Answers:**
  - (1) "If you contact me again I'll call the police.". No mechanical effect.
- **Trigger:** 6 minutes after `totalSinLevel >= 13`.

### `reuben-3`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** theres others, i been mapping it
- **Body:**
  > So I been sat with it long enough now and this is only to tell you I don't care no more. All
  > that asking I did about the stone, well you can keep it, I ain't asking now. My hands have
  > stopped shaking and I had my tea and I went down in the dark same as every night and I did not
  > mind it. Every bone I got knows you're something bad, not the stone and not the room, you. But
  > you ain't the only one, there's another thing like you only farther off, I been at it with the
  > map and he's a long way past the edge of it. Like a scream you are, top of your lungs and no
  > breath took, I hear you over the kettle and over the telly and over my own self talking. Other
  > one is more like the drone on a bagpipe, that one low note what sits under the tune and never
  > lets up. Only now can I hear him clear but he's been there a good while, longer than you I
  > reckon, it's just nobody notices a drone till they do. Do what you like with that, it's all one
  > to me.
  > Reuben Marsh
- **Answers:**
  - (1) "Stop writing to me, you've had me mistaken and I've let the police know you're a stalker.
    Weirdo.". No mechanical effect.
  - (2) "You're right about everything, let's meet and I'll explain.". Effect: set `flagReubenDead
    = 1` (no soul: he dies uncorrupted).
- **Trigger:** 7 minutes after `totalSinLevel >= 21`.
- **Gates:** `flagReubenDead = 0`; `reuben-2` received.
- *Author note: the first letters of the sentences spell **SAME BLOOD**. He no longer cares. The player
  is a scream; the other, the drone under the tune, is Fausto.*

### `reuben-4`
- **From:** Reuben Marsh, `bigroym@freemaily.com`
- **Subject:** i cant carry your room anymore
- **Body:**
  > I found out who he is, his name and his house and all of it. Right or wrong I wrote to his
  > people and I told them where you are and what you're at so he'd come and stop it. I won't put
  > his name down here in case you didnt met him yet. Same muck as you he is, I mean SAME. don't
  > think I took him for any better, I just want the two of you shut in the one room till there is
  > none left of either
  > God forgive me. I can hear you below
- **Answers:** none.
- **Trigger:** 7 minutes after `totalSinLevel >= 25`.
- **Gates:** `flagReubenDead = 0`; `reuben-3` received.
