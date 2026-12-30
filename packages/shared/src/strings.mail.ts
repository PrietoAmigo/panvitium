/**
 * The world's correspondence (05, ADR-045): every newsletter, notice and background letter the inbox
 * can receive that is not one of the story letters in `strings.ts`. Keyed by the sim's email id, then
 * by the `copies` key the sim froze into the inbox entry at delivery (`newsletters` in
 * `emails.ts`, the bulletins in `bulletins.ts`). Which copy is sent is the sim's business; what it says
 * is this file's.
 *
 * House rules, on top of the two of `strings.ts` (no em or en dashes; effects carry their numbers):
 *   - A letter knows only what its sender could know. No counts of souls, no occult cause.
 *   - A letter stands alone unless the sim checks that the earlier one was received.
 *   - It is read long after it was written, so "today" and "Saturday" mean its own date.
 *   - `{name}` quotes a frozen number; `{name|when}` and `{name|date}` a frozen date (see `mail.ts`).
 *   - Subjects must survive the inbox row: about 44 characters.
 */

/** One text of an email. */
export interface MailCopy {
  readonly subject: string;
  readonly body: string;
}

/** A sender and every copy of the email they can send. */
export interface WorldMail {
  readonly from: string;
  readonly addr: string;
  readonly copies: Readonly<Record<string, MailCopy>>;
}

const letter = (...paragraphs: readonly string[]): string => paragraphs.join('\n\n');

const ALMANAC = { from: 'The Riverside Almanac', addr: 'editor@riverside-almanac.com' } as const;
const GIDEON = { from: 'Gideon Reyes', addr: 'g.reyes@reyes-stewardship.com' } as const;
const RETURNS = {
  from: 'Office of National Returns',
  addr: 'employers@national-returns.org',
} as const;

export const worldMail = {
  // ── The county's own paper: Winifred Oakes, who reports what she sees from the footbridge ──
  'newsletter-local': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The footbridge, a squash, and a missing dog',
        body: letter(
          'Good morning from Riverside.',
          'The footbridge by the mill is shut while the council replaces eleven planks. I have counted them. Until it opens, go round by the lock, and allow ten minutes more if you are pushing a pram.',
          'The Pelhams have brought in the photograph I asked for and it is over my desk: forty-one pounds of squash, first prize at the 2014 fair, with young Owen Pelham standing behind it so that only his hat shows. Entries for the next one go to the school office, as always.',
          'Lost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove. He answers to his name when it suits him.',
          'Seen from the footbridge, the morning before they shut it: one heron, two anglers, no fish.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
      strained: {
        subject: 'Relay called off, and who can drive the bus?',
        body: letter(
          'Good morning from Riverside.',
          'The school relay against Harle will not be run. Harle cannot find four who are well enough, and we found three. The games mistress offered to run a leg herself and was told there are rules.',
          'The Thursday bus to the county hospital has lost both its drivers. One is ill and the other is looking after him. If you hold the licence, Mrs. Pelham has the key and the timetable. Some of you know her for a forty-one pound squash. She would rather you knew her for the bus.',
          'A correction. The last issue gave the wrong hour for three funerals. There were more notices than I am used to setting and I muddled them. I have been to see the families.',
          'Seen from the footbridge at eight: one heron. The boats on the far side have not been moved since Sunday.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
      crisis: {
        subject: 'This issue is one sheet',
        body: letter(
          'Good morning from Riverside. One sheet this time, because I set it alone.',
          'The school opens Mondays and Thursdays. The forms have been put together and there is a desk for everyone.',
          'The baker will bake if flour comes. Please do not queue before nine. He cannot tell you any sooner than I can.',
          'If you have the key to a neighbour\u2019s house, please go in. Take someone with you. Then tell the parish office or tell me, so that nobody is called on twice and nobody is missed.',
          'It used to be my habit to end with what I had seen from the footbridge. Herons, mostly, and boys who ought to have been in school. This morning it was the heron, and Mrs. Pelham carrying bread to the far side. I walked back with her.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
    },
  },
  'newsletter-ward': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'What happened on the palliative ward',
        body: letter(
          'I do not print news of this kind, and I would give a good deal not to be printing it now.',
          '{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it. She called out until somebody came.',
          'I am not giving either name until both families have been told. The police say they know of no quarrel between the two of them. They have asked that the patient be left alone, and so do I.',
          'The nurse was known all over this county. She sat with a great many people so that they should not be by themselves at the end, and some of them were yours.',
          'Sacred Heart is open, and will stay open for anyone who wants to sit there.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
      delayed: {
        subject: 'The palliative ward: a full account',
        body: letter(
          'Some of you have been away, and have heard this in pieces, or wrongly. I would sooner you had it from me.',
          '{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient too weak to leave her bed saw all of it, and called out until somebody came.',
          'The police found no quarrel between them, then or since. The families have asked me not to print the names, and I have not. Everybody here knows hers.',
          'The nurse was buried from Sacred Heart. People stood in the road because the church was full. The parish has kept a chair for her at the back, which was where she sat, near the door, in case she was sent for.',
          'Please do not ask the patient about it. She has told it once.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
      notice: {
        subject: 'The sheet I kept back',
        body: letter(
          'The Almanac has ceased, but I said I would keep paper for one more sheet in case there was something you had to be told. This is it.',
          '{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it.',
          'Such police as there are know of no quarrel between them. I will not print the names. Most of you will know hers, because most of you have had her in the house.',
          'Sacred Heart has a lamp lit for the nurse, and the door is on the latch.',
          'I have no more paper. Be kind to one another.\nWinifred Oakes',
        ),
      },
    },
  },

  // ── Private offers ──
  'newsletter-broker': {
    from: 'Aldous Pike, Acquisitions',
    addr: 'apike@pike-acquisitions.com',
    copies: {
      ordinary: {
        subject: 'Four nightclubs, before they are listed',
        body: letter(
          'We have not met. A mutual acquaintance says you are not easily embarrassed, which in my trade is a compliment.',
          'I act for a family one county over who own four nightclubs and a private house of the kind that has no sign. The father built it up. The sons have found religion and a tax demand in the same month, and would like to be out of it with no press and no questions about the furniture.',
          'The licences are sound. The takings are better than the books admit, and I can show you by how much. I am telling three people, and I have started with you.',
          'My office is above the tobacconist in Aldermoor. Come up without an appointment. If the door is shut I am with one of the other two.',
          'Aldous Pike',
        ),
      },
      crisis: {
        subject: 'Thirty-one venues for the price of one',
        body: letter(
          'I used to call a business distressed when its owner was. That is not what I mean today.',
          'Thirty-one venues in six counties, freehold, fittings included. You may have them for what one would have cost you when I started in this trade. The reasons, in the order you would discover them yourself: they cannot be staffed. No insurer will write them. And there were five proprietors, of whom I can produce two. A third has signed, and his signature is good provided nobody asks to see him.',
          'I have sold several concerns on these terms lately. I notice that buyers have stopped asking me what the takings are. I notice that I have stopped asking what they want the buildings for.',
          'There used to be three names on my list for a thing like this. I am telling you.',
          'Bring your own pen. Bring your own witness, if you have one.',
          'Aldous Pike',
        ),
      },
    },
  },
  'newsletter-wealth': {
    from: 'Meridian Private, The Quiet Letter',
    addr: 'letter@meridian-private.com',
    copies: {
      ordinary: {
        subject: 'On not being noticed',
        body: letter(
          'You will find no photograph of our offices in this letter and no list of our clients. If you ask who else has received it, we shall say we cannot think what you mean.',
          'Most advice about money concerns how to have more of it. Ours begins a little later, with the question of who knows. A name on a gate, a car left in a drive, a sum mentioned at a wedding: we have seen each of these cost a family more than a bad year in the market.',
          'We act for people at every stage of their affairs, including some who have only the beginnings of any. Should the question come to interest you, there is a green door in the capital with a bell beside it. There is no plate.',
          'Meridian Private',
        ),
      },
      strained: {
        subject: 'Where your papers sleep',
        body: letter(
          'We are asked, more often than is usual, whether what we hold is safe. It is. We should like to describe what safe has come to require.',
          'Documents kept at our northern house have been moved to the capital, because the northern house no longer has two keyholders. Nothing was lost on the road. An inventory is being drawn up by the one colleague who knows the shelves.',
          'We are asking every household we write to, whether or not we act for it, to do a small thing. Name a second signatory, and then a third. Choose people who do not live under one roof. We have lately received a number of instructions that were perfectly valid on the day they were written, from gentlemen whom we could not afterwards reach to confirm them.',
          'The green door is open until three.',
          'Meridian Private',
        ),
      },
      crisis: {
        subject: 'An assurance regarding access',
        body: letter(
          'Meridian Private wishes to assure its friends that everything placed in our custody remains in our custody.',
          'It cannot at present be withdrawn, transferred, pledged or inspected. We would ask you to think of this as a protection. An asset that cannot move cannot be mislaid.',
          'The green door is open on Tuesdays. Please bring proof of who you are. If you are acting for somebody else, please bring proof that they are living. We regret that a letter from the family is no longer sufficient, as we have now had several, all sincere, about the same gentleman.',
          'Should you telephone and hear it ring, kindly infer nothing from that.',
          'This is the last Quiet Letter. Discretion turns out to need very little paper.',
          'Meridian Private',
        ),
      },
    },
  },

  // ── The appeal ──
  'newsletter-charity': {
    from: "Brightwater Children's Fund",
    addr: 'give@brightwaterfund.org',
    copies: {
      ordinary: {
        subject: 'Forty-two names on the caretaker\u2019s list',
        body: letter(
          'Dear friend,',
          'The caretaker at Mill Lane Primary keeps a list of the children who arrive without a coat. At the last count it had forty-two names on it. We have the money for nine.',
          'We are not a large charity. We are two rooms over the pharmacy, and a van. We buy the coats a size too big, so that they last a second winter, and the caretaker hands them out as if they had been found in lost property, because the children prefer it.',
          'Good second-hand ones are as welcome as money. Bring them to the Brightwater depot in Station Road, any weekday before four. Do look in the pockets first. We once found a wedding ring. It was claimed, with some embarrassment, the same afternoon.',
          'Thank you for reading this far.',
          'Judith Amery\nBrightwater Children\u2019s Fund',
        ),
      },
      'ordinary-warm': {
        subject: 'A strange month to be asking for coats',
        body: letter(
          'Dear friend,',
          'I know what the weather is doing. I am writing about coats anyway, because they are cheap now, and by the time you would think of it yourself they will not be.',
          'The caretaker at Mill Lane Primary keeps a list of the children who came through last winter without one. It has forty-two names on it. We have the money for nine. We buy them a size too big, so that they last, and he hands them out as if they had been found in lost property, because the children prefer it.',
          'If there is a good one in your cupboard that nobody will grow back into, the Brightwater depot in Station Road takes them any weekday before four. Do look in the pockets first. We once found a wedding ring.',
          'Thank you for reading this far.',
          'Judith Amery\nBrightwater Children\u2019s Fund',
        ),
      },
      crisis: {
        subject: 'We have the coats. We cannot find the children.',
        body: letter(
          'Dear friend,',
          'For once I am not writing about money. There are sixty new coats in our depot and we cannot give them out.',
          'We work from the school rolls, and the rolls are wrong. Mill Lane has a hundred and ninety children on paper and ninety at its desks. The office cannot tell us who has moved, who is being kept at home and who is minding somebody. We do not like to guess. So we have begun knocking at every address, and last week we found children at four houses that were down as empty.',
          'What we need is a Saturday morning and, if you have one, a car. You would go in pairs, with a list. If a child opens the door and there is no grown-up behind them, you do not leave. One of you stays and the other comes for me.',
          'The depot, Station Road, nine o\u2019clock. Bring a torch for the stairwells. The coats will be in the van.',
          'Judith Amery\nBrightwater Children\u2019s Fund',
        ),
      },
    },
  },

  // ── The amateurs with the instruments ──
  'newsletter-seismic': {
    from: 'Regional Micro Seismic Watch',
    addr: 'bulletin@geomonitor-network.org',
    copies: {
      ordinary: {
        subject: 'Nineteen small tremors, and a twin in Spain',
        body: letter(
          'Volunteer bulletin. Eleven stations reporting, one out of action (squirrel).',
          'Between us we logged nineteen small tremors under the county in the past month, the largest a 2.1. They all plot to the same spot, give or take a farm, and none of our maps shows a fault there.',
          'Before anybody writes to the newspapers: old workings settle, and quarries are not always truthful about their blasting hours. Either would do it.',
          'One curiosity. \u00CD\u00F1igo, who runs a station in Spain much as we run ours, out of a shed, sent me his own sheet to compare. He has a cluster very like it, also with no fault underneath, and his tremors fall within a few minutes of ours. We bought our clocks from the same supplier, so I expect it is the clocks. We are each posting the other a spare.',
          'Sheets by the fifth, please, and do write the time by the twenty-four hour clock.',
          'Colin Frayne, for the Watch',
        ),
      },
      corroborated: {
        subject: 'Two clusters under no fault, one here',
        body: letter(
          'Volunteer bulletin. Four stations reporting out of eleven. The others may be working. We have not heard from their owners.',
          'For new readers. There is a cluster of small tremors under this county, at a spot where no map shows a fault. A colleague in Spain, \u00CD\u00F1igo, has one just like it, and his fall within minutes of ours. We each suspected the other\u2019s clock, and exchanged clocks. They still agree.',
          'A mines surveyor in Kalgoorlie has read both sheets for us. She points out that ground which is settling grows quieter as it settles. Neither of these has. She offered to be proved wrong and I should like somebody to oblige her.',
          'A university in Chile, where they know about these things, searched its drums for a third. It found nothing of the sort. So it is not everywhere. It is here, and it is there.',
          'My own guess is still water in old workings, now that nobody is minding the pumps. It would serve for us. I admit it does nothing for Spain.',
          'Colin Frayne, for the Watch',
        ),
      },
    },
  },

  // ── The finance press ──
  'newsletter-markets': {
    from: 'Cinder & Vale Research',
    addr: 'brief@cindervale-research.com',
    copies: {
      ordinary: {
        subject: 'What beat the market: lenders, tables, clubs',
        body: letter(
          'Weekly note, for registered private investors.',
          'Three groups have beaten the broad market over the past twelve weeks: doorstep lenders, licensed gaming and members\u2019 clubs. Brewers were flat. Gymnasiums, to our surprise, came fourth.',
          'What the leaders share is not growth. They have no more customers than they had a year ago. The same customers are coming back sooner and staying longer.',
          'Somebody has noticed. Shares in the smaller names are changing hands away from the exchange, in even lots, at prices nobody has haggled over. We asked two brokers who was buying. Each of them asked us.',
          'Our view: own the habit, not the premises.',
          'We hold no position in any company mentioned. Two of our partners do.',
        ),
      },
      strained: {
        subject: 'Eleven winners in a falling market',
        body: letter(
          'Weekly note, for registered private investors.',
          'The broad market has fallen in nine of the past ten weeks. Factories cannot fill a shift. Shops have stock and nobody on the till. Against that, eleven private operators, all of them in lending, gaming or nightlife, report the best trading of their lives.',
          'Readers ask how both can be true. A man who has stopped going to work has not stopped spending. He has stopped buying paint, school shoes and railway tickets. What is left goes to whatever is open at two in the morning.',
          'We would not call it a healthy profit. Takings at the eleven are up by a half and the number of customers is down by a fifth. You may work out for yourselves what is being asked of the ones who remain.',
          'One reader wants to know if this is a conspiracy. We think it is a market share.',
        ),
      },
      crisis: {
        subject: 'A note on prices we cannot verify',
        body: letter(
          'There is no table this week. Four of the exchanges we quote did not open, and on a fifth the same parcel of shares was sold to two men, each of whom believes he has paid for it.',
          'What we can say is that a very few private holders now own most of what still takes money at the door. Their receipts are extraordinary. They consist, increasingly, of banknotes whose worth nobody will put in writing, handed over by the last customers in the district.',
          'We advised our readers to own the habit and not the premises. Those who followed that advice did very well by it. We have been trying to reach them.',
          'Subscriptions will not renew. There is nobody here who can take the payment.',
          'Cinder & Vale',
        ),
      },
    },
  },

  // ── The claims firm ──
  'newsletter-class-action': {
    from: 'Hollis, Renner & Pratt LLP',
    addr: 'claims@hrp-massaction.com',
    copies: {
      ordinary: {
        subject: 'Did you go on eating after you were full?',
        body: letter(
          'ADVERTISEMENT. NOT LEGAL ADVICE.',
          'If in the past five years you have regularly bought Harvest Table ready suppers, Tumblers, or the Big Thursday family bucket, you may have a claim.',
          'We hold company papers in which the makers discuss, in their own words, how to keep a customer "just short of satisfied". We say that is a design. They will say it is a recipe.',
          'You need not have been ill. You will need receipts, a photograph of yourself from before, and a doctor willing to write one paragraph. We do the rest for thirty-five per cent, and nothing at all if we lose.',
          'Claims evenings are held on Wednesdays at the Station Hotel, Aldermoor. There will be sandwiches.',
        ),
      },
      strained: {
        subject: 'Sixty-one thousand food claims are now one',
        body: letter(
          'NOTICE TO CLAIMANTS, AND TO ANYONE CONSIDERING IT.',
          'The court has joined sixty-one thousand separate food claims into a single action. This is good news. It means that one judge will be late, where before it was nine.',
          'On the national recall. Eleven product lines have been withdrawn. Please do not take them back to the shop. The shops are short of hands and have been putting them out on the shelves again. Write the date on the wrapper and put it in a cupboard. It is evidence.',
          'If you are claiming for a relative who has died since applying, use the blue form. If you have already used a blue form, copy it before you fill it in. The printers have asked us to be patient.',
          'Our share remains thirty-five per cent. We have been instructed to say so in larger type.',
        ),
      },
      crisis: {
        subject: 'The compensation fund has stopped paying',
        body: letter(
          'TO ALL CLAIMANTS.',
          'The Food Compensation Fund has stopped paying. We cannot tell you the date, because the last letter from its administrators did not carry one, and nobody at that address will confirm that they wrote it.',
          'The makers offered to settle in goods. We accepted on behalf of the class. We have since been to see the goods. The warehouse holds the eleven product lines that were recalled, and nothing else, and it has a guard on the door because people have been breaking in to eat them.',
          'Your claim is still valid. A valid claim can be left to your children, and we recommend that you do so in writing.',
          'The firm is now Mr. Pratt. He is keeping the files dry. He would be glad of any news of Miss Renner.',
        ),
      },
    },
  },

  // ── The county statistician ──
  'newsletter-health': {
    from: 'County Health Dispatch',
    addr: 'dispatch@countyhealth.org',
    copies: {
      ordinary: {
        subject: 'Sedative deaths: last complete quarter',
        body: letter(
          'For subscribers and licensed premises.',
          'In the last complete quarter the county registered 23 deaths in which a prescribed sedative or pain medicine played a part. The five-year average for the same quarter is 17. Six more is not by itself a trend, and I would ask the press not to call it one.',
          'Two things seem to me worth saying. A death is registered when the inquest closes, so most of these people died half a year ago or longer. And nine of the 23 held prescriptions from the same three clinics, out of forty-one in the county. The medical board has been asked to look at the three. It has found nothing yet, and I am not implying that it will.',
          'If there are tablets in your house that nobody is taking, any pharmacy will have them back.',
          'Dr. Ruth Calloway\nCounty statistician',
        ),
      },
      strained: {
        subject: 'Eleven clinics are taking no referrals',
        body: letter(
          'A bulletin about room, with one table fewer than usual.',
          'Eleven of the county\u2019s forty-one clinics have closed their lists for people who cannot sleep, cannot stop sleeping, or cannot stop taking what they were given for it. Harle and Wexcombe have asked whether we could take theirs. We had the letter to them half written.',
          'You will want the deaths. I can give you deaths registered. Inquests are running behind, and a quarter that is late looks on paper exactly like a quarter that is good, so please do not draw the line downwards.',
          'Some of what we are seeing is old. These are people who had been on the same tablets for years when their clinic shut its door. Some is not. The receptionists noticed it before I did: men and women of working age who miss one appointment, and then all of them, and are perfectly pleasant about it on the telephone.',
          'If you employ somebody like that, go round.',
          'Dr. Ruth Calloway\nCounty statistician',
        ),
      },
      crisis: {
        subject: 'What this office can no longer tell you',
        body: letter(
          'This bulletin has always opened with a number. Here instead is a list of the numbers I no longer have.',
          'Causes of death. There is one pathologist, and she certifies that the person is dead. She says that is as far as she can go in the time.',
          'Prescriptions. The pharmacies have stopped sending returns, and I have stopped asking them, because I would rather they opened.',
          'Population. Every rate I have ever printed is something divided by the number of people in this county. I am still using the last census. I know it is wrong, and it makes every one of my figures kinder than it should be.',
          'What I can give you is beds, because I walked round and counted them. There are 212 and somebody is in each.',
          'If your household is well, please send a line to say so. Nobody thinks to. I need it for the sum.',
          'Dr. Ruth Calloway\nFor all departments',
        ),
      },
    },
  },

  // ── The technology letter ──
  'newsletter-attention': {
    from: 'Loop Weekly',
    addr: 'hello@loopweekly.com',
    copies: {
      ordinary: {
        subject: 'Five hours a day! You did that!',
        body: letter(
          'Hello Loopers!',
          'Big one this week. The average person on DRIFT now watches for five hours and four minutes a day. That is a record, and it is more than some of you sleep. We know, because DRIFT makes an alarm clock.',
          'How did they do it? They took out the end. There is no last video any more. There is no "you are all caught up". If you put the phone face down, it takes that as a yes and plays the next one with the sound on.',
          'Their head of design told us that nobody is being kept. "The door is right there," she said. "We just stopped drawing attention to it."',
          'A reader wrote in to say she had missed her own birthday dinner. We are sending her a mug!',
          'See you next week. Or sooner. Probably sooner.',
          'Team Loop',
        ),
      },
      crisis: {
        subject: 'DRIFT now has 71% of absolutely everybody',
        body: letter(
          'Hello Loopers!',
          'Seventy-one per cent! No platform has ever had a share like it, and there was cake at DRIFT for everyone who came in.',
          'Small print, since three of you asked. The number of people watching has gone down again. The other platforms went down faster. So it is seventy-one per cent of a smaller everybody, watching for eleven hours each.',
          'It is showing up in odd places. A third of school desks are empty. A water engineer told us about a pump that had been sounding its alarm for nine days beside the man on duty, who was sitting next to it, watching. An extremely loyal user!',
          'We asked DRIFT whether they would ever think of putting the end back. They said they had tested one. People cried.',
          'Next week may be short. Four of the team have stopped answering messages. They are fine! They are online. We can see the little green dots.',
          'Team Loop',
        ),
      },
    },
  },

  // ── The outrage desk ──
  'newsletter-outrage': {
    from: 'PARSE Daily',
    addr: 'team@parsedaily.com',
    copies: {
      ordinary: {
        subject: 'She blew a kiss at a hearse',
        body: letter(
          'PARSE DAILY. What everyone is furious about, before you are.',
          '08.10. Breakfast host Dana Lisle, live from a high street, blows a kiss at what she takes to be a wedding. It is a funeral. The clip is nine seconds long.',
          '09.30. The clip is four seconds long. Someone has taken out the part where she realises.',
          '12.00. Three sponsors gone. One had been trying to leave since the spring and has sent us a cake.',
          '18.45. The apology. Kitchen table, no make-up. Four million views by the time she stopped crying, which is more than her programme has had since it launched.',
          'The widow, for the record, laughed and blew one back. That is not in the clip.',
          'Whoever owns those four seconds made more today than Dana makes in a month. We took a slice for carrying it.',
          'Tomorrow: a vicar and a parking space.',
        ),
      },
      crisis: {
        subject: 'Boil your water, says man in colander',
        body: letter(
          'PARSE DAILY. What everyone is furious about, if they are up.',
          '07.00. Emergency broadcast. Eastern counties to boil all water until told otherwise. 41,000 views.',
          '07.20. A man with a colander on his head reads out the emergency broadcast in a funny voice. Nineteen million.',
          '10.00. The man in the colander admits he made up the part about vinegar. The eastern counties are out of vinegar.',
          '13.00. Footage of a riot at the hospital in Harle. It is from a film. We carried it. It did well.',
          '15.00. A riot at the hospital in Harle, about the footage.',
          '17.00. The Ministry denies that the broadcast was a fake. Nobody had said it was. Sixty per cent of you now do.',
          'We have been asked, by somebody with a very tired voice, to print the next line without a joke in it.',
          'Boil the water.',
          'That line will be the least read thing we have ever published. We intend to show it to advertisers as a warning.',
        ),
      },
    },
  },

  // ── The city paper ──
  'newsletter-crime': {
    from: 'The Aldermoor Courier, Morning Wire',
    addr: 'wire@aldermoor-courier.com',
    copies: {
      ordinary: {
        subject: 'Man dies after cage bout at Dock Street',
        body: letter(
          'Morning wire. Aldermoor.',
          'A man of 24 has died in hospital after a bout at the Dock Street gymnasium. He had fought twice that evening. The promoter, Ironside, says he was cleared between the two. It has not said who cleared him.',
          'Officers who searched the changing rooms found forty knives of a single pattern, still in the maker\u2019s paper. The same paper has turned up in two arrests across the city that have nothing to do with boxing.',
          'It is printed with a stock number: 4471. We rang the wholesaler, as any customer might, and were offered a better price on a hundred.',
          'The hall was full on the night. Ironside has announced a second date, and has put up the price of a seat.',
          'We do not know that anybody planned this. We should like to know who has been paid.',
        ),
      },
      strained: {
        subject: 'One lorry, four counties, no paperwork',
        body: letter(
          'Morning wire. Aldermoor and district.',
          'A lorry stopped for a broken lamp outside Harle was carrying eleven hundred knives, two crates of fighting gloves and a ledger. The ledger has customers in four counties. One of them is a toy shop.',
          'The knives bear the stock number 4471, which readers in this city may have seen before, on the maker\u2019s paper left on their own pavements. Hospitals in all four counties have asked for a constable on the door at night. Two have been sent one.',
          'The firm that hired out the lorry has just had the best year in its history. So has a firm that replaces shop windows. We looked them up. They share an address, and a birthday.',
          'The driver was civil. He asked our reporter if this was going to take long, because he had another load.',
        ),
      },
      crisis: {
        subject: 'The same knife in five countries',
        body: letter(
          'Morning wire. Aldermoor, and further off than we usually look.',
          'We print one fact today because it is the one we can stand behind. 4471. It is stamped on the wrapping of knives taken from the dead in this city, in Harle and in the capital. Four newspapers have now written to tell us they have it too. They are in Marseille, Casablanca, Recife and Busan. None of them had heard of us. Each believed it had a local story.',
          'The maker no longer answers. We think it has been bought. Two of the ports it ships through have given up searching lorries, because the men who did the searching were needed on the wards, to stand between the patients.',
          'Two of our own reporters are in hospital. The Wire will come out when there is somebody to write it.',
          'This paper has asked before now who profits when a place turns mean. We have most of a list. We are looking for a court that is sitting.',
        ),
      },
    },
  },

  // ── The coach ──
  'newsletter-discipline': {
    from: 'ASCEND, the discipline letter',
    addr: 'coach@ascend-letter.com',
    copies: {
      ordinary: {
        subject: 'Your bed is lying to you',
        body: letter(
          'You. Sit up.',
          'I write these at twenty to five in the morning. At twenty to five your bed was telling you that you had earned it, and you believed it, because it is warm and it never argues.',
          'I was soft once. I had a sofa I was fond of. Then I gave up sugar, bread, naps, and two friends who laughed at me, and I have not missed one of them. One still writes. I do not open it.',
          'ASCEND is ninety mornings. Cold water. A written confession of yesterday\u2019s weakness. Me, shouting. Eleven thousand men have finished. I do not say how many started, because that is a number for people who are looking for company.',
          'You will tell yourself you are thinking about it. That is the bed again.',
          'COACH',
        ),
      },
      crisis: {
        subject: 'Tired is a word quitters use',
        body: letter(
          'You have seen them. Asleep on trains. Asleep at the counter with the queue watching. They will tell you it is exhaustion.',
          'It is a vote. They voted to stop.',
          'Employers write to me now. Serious ones, with factories. They have half a shift left and they want that half to do the whole, and they have read my book. So: ASCEND FOR TEAMS. No chairs. The names of the weak on a board beside the door. A man who sits down is asked why, in front of everyone, by the man who will have to do his share.',
          'One plant ran like that for nineteen days. The output was magnificent until the twentieth.',
          'People say, Coach, rest is medicine. I have buried two assistants, and neither of them ever rested, and I have never been so proud of anybody.',
          'For graduates who have noticed a heaviness in the arms there is SECOND WIND. It is the same programme. It costs more, because you need it more.',
          'COACH',
        ),
      },
    },
  },

  // ── The three Sins that had no letter of their own ──
  'newsletter-luxuria': {
    from: 'Linden House Family Counselling',
    addr: 'desk@lindenhouse-counselling.org',
    copies: {
      ordinary: {
        subject: 'To landlords: rooms, and who is paying',
        body: letter(
          'To landlords and licensees.',
          'We are a marriage guidance office. We are not campaigning against anything, and two of us met in a nightclub.',
          'We are writing because, of the couples who came to us last month, nineteen brought the same bank statement. The names were different. The entry was the same, in one case forty times: VELVET LINE, which sells an hour of somebody who will listen, and after that, by the hour, whatever else you had in mind.',
          'The husbands and wives are not ashamed, for the most part. They say that it is easier. One told us that if his wife asks about his day, he then has to ask about hers.',
          'The men and women who are paid to listen live six to a flat, and the rent is taken from their wages before they see them. If you own one of those flats you may not have known. Now you do. The desk is open every weekday and we do not ask for names.',
          'Miriam Vance, Linden House',
        ),
      },
      crisis: {
        subject: 'Nobody came for the children on Friday',
        body: letter(
          'To landlords and licensees.',
          'Parents who live apart use our waiting room to hand the children over. On an ordinary Friday they both come and do not look at one another. This Friday, at six, there were eleven children in the room and no parents at all. We rang round. Two had forgotten what day it was. One asked whether we could keep them until he had finished.',
          'Velvet Line now has houses in seven counties. The police emptied one in Wexcombe and brought out thirty-four adults who had been sold one another\u2019s debts. By the end of the week nineteen had gone back. They told our volunteer that the regulars were kind to them, and that there was nowhere else where anybody asked them to sit down.',
          'We are not mending any marriages at present. We have put beds in the counselling rooms. If you own a house that is standing empty we need it by the week, and we can pay something, though not much, and not always on the day.',
          'Miriam Vance, Linden House',
        ),
      },
    },
  },
  'newsletter-avaritia': {
    from: 'Tallow Street Advice Centre',
    addr: 'help@tallowstreet-advice.org',
    copies: {
      ordinary: {
        subject: 'Who holds the paper on Tallow Street?',
        body: letter(
          'To every property owner we can find in the land register.',
          'Kestrel Home Credit lends small sums on the doorstep. A week\u2019s shopping, a school trip. The rate is printed on the back in grey. That is legal, and we have stopped being surprised by it.',
          'What is new is that Kestrel does not keep the loans. It sells them within the week, and the buyer sells them again. By the time the woman at number 14 has missed a payment, she owes it to a company we cannot find in a building that does not exist, which has also bought her rent arrears, her gas bill and the note on her brother\u2019s van.',
          'Nobody has lent her any more. She has just been collected.',
          'We think one purchaser is behind most of it. If anybody approaches you for a freehold in Tallow Street, please come and see us before you answer. We have a kettle, and a large sheet of paper with arrows on it.',
          'D. Okafor, debt adviser',
        ),
      },
      crisis: {
        subject: 'All of Tallow Street has one owner',
        body: letter(
          'This is for the record only, as it is finished.',
          'One holder now has the freeholds, the rents, the gas and the debts of all sixty-two houses in Tallow Street and, we are told, of a good part of four counties. We cannot find that any law was broken. It was done in small sums, and nobody was asked to agree to the whole of it.',
          'And now it has stopped working. The residents cannot pay, because their wages come through a bank that is waiting for another bank, which is owed by the holder. The holder cannot collect, because there is nobody left to send. All the money there is has gone to one place, and the street is eating out of tins.',
          'On Thursday a bailiff came to number 14 for the cooker. He had not been paid either. She gave him his dinner on it first, and he left it where it was.',
          'We close this week. Our lease has been bought.',
          'D. Okafor, debt adviser',
        ),
      },
    },
  },
  'newsletter-tristitia': {
    from: 'Canal Side Allotment Society',
    addr: 'secretary@canalside-allotments.org',
    copies: {
      ordinary: {
        subject: 'Plot 9, the gate key, and the tea rota',
        body: letter(
          'Dear Neighbour,',
          'You are sent this because your wall is our northern boundary.',
          'Plot 9 is untended. So are 3 and 11, and both of the Hendersons\u2019. Nobody has given notice. When I called on Mr. Abbot of number 9 he was perfectly civil. He said he had been meaning to come down, and did I want his tools.',
          'He is not ill. I asked. He told me he had got as far as putting his boots on.',
          'The tea rota has been me for some time now. The gate key is supposed to go round by the week, and I have had it for seven. I am not complaining. I only think that there was a time when more than one of us would have noticed.',
          'If anything of ours comes over your wall, please help yourself to it.',
          'Percy Lund, hon. secretary',
        ),
      },
      crisis: {
        subject: 'I have stopped locking the gate',
        body: letter(
          'Dear Neighbour,',
          'There are forty plots here and four of us, so I have stopped locking the gate. I used to worry about boys getting in. I should be glad of some boys.',
          'The girl at the surgery says it is the same with appointments. The band practised with two. My sister writes from the coast that they rang the lifeboat bell to test it and one man came, in his slippers, to say that he was sorry. Nobody resigns from anything. They are just not there, and if you go round they are very nice about it.',
          'I used to call on Mr. Abbot of plot 9 of a Sunday. He always said, next week, Percy. I kept his ground dug over so that there would be something for him to be late for. He died on a Tuesday, and it was the Sunday before anybody knew, and that was me.',
          'I am going on with the tea. Ten o\u2019clock, by the water butt. I put out five cups. You would be very welcome and you need not bring anything, or say much.',
          'Percy Lund, hon. secretary',
        ),
      },
    },
  },

  // ── The household ──
  'gideon-office': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'My nephew, and your filing',
        body: letter(
          'A small thing, and you may refuse it.',
          'My sister\u2019s boy Daniel is sixteen and wants to know what a steward does. I told him I answer letters for people who would rather not. He asked if it was honest work. I said that mine was, and I noticed that he noticed.',
          'I should like to have him in the office on Saturdays, to do your filing on the property side and nothing else. He has a neat hand and he does not chatter. I have given him the one rule I work by where your house is concerned, which is that a shut door is a shut door.',
          'The shops are managing. One tenant is behind, and has sent a cake.',
          'I will take it that you do not mind unless I hear otherwise.',
          'Gideon',
        ),
      },
    },
  },
  'gideon-daniel': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'Daniel has a desk now',
        body: letter(
          'You will remember, or you will not, the boy I used to have in on Saturdays to do your filing. He was sixteen then, and frightened of the franking machine.',
          'He joins the firm on Monday. He has sat his papers. He owns a better suit than I do. He has also found a mistake of mine from his very first summer, which he had been too polite to mention until he was on the payroll.',
          'It set me counting. I have written you a fair number of letters to say welcome home, and in all that time you have never once sent me a postcard.',
          'I have had your name put on the door of the small office. You need not use it. I only thought that somebody ought to be able to say which one was yours.',
          'Gideon',
        ),
      },
      crisis: {
        subject: 'Daniel starts on Monday',
        body: letter(
          'You may recall the boy I used to have in on Saturdays to do your filing. He joins the firm on Monday. He is old enough, and there was nobody else. That is not how I had meant to put it to him.',
          'I had planned on the usual thing, a lunch, and his mother in a hat. Of the six people from the office I would have asked, two could come. He had done the sum before the plates were cleared, and he wanted to know which of their desks he ought to take. I told him to have one by the window.',
          'He is good. He has started a book by the front door in which he writes down everybody who comes in, and the time they leave. I asked him what it was for. He said that somebody ought to know.',
          'If you should ever come home and it is not me who writes, it will be Daniel. He will be shorter about it than I am, and he will have the figures right.',
          'Gideon',
        ),
      },
    },
  },
  'gideon-insurer': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'The insurers have sent a questionnaire',
        body: letter(
          'Harcourt Mutual have covered your warehouses since before my time, and have never asked me anything except how to spell your name. This time I have had four pages.',
          'How many men on each shift. How many a year ago. How many of those who left gave notice. Whether the foreman has been replaced, and by what method.',
          'I rang to ask what was behind it. The young woman said that claims had been bunching. It was not fires, and it was not theft. It was men failing to come in, across three counties, and then somebody being sent to find out why.',
          'I have answered honestly. We have lost five from the night side and I know where two of them are.',
          'The premium will go up. I advise you to pay it. I would sooner be overcharged than refused.',
          'Gideon',
        ),
      },
    },
  },
  'gideon-renewal': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'The warehouses, and the men left in them',
        body: letter(
          'Harcourt Mutual, who have insured you since before my time, have sent back the cheque. It is nothing to do with you. They have stopped writing cover for anybody who employs people.',
          'I found a man who might. I met him at the railway station, because he no longer has an office. He would insure the walls, the roof and the stock. He would not insure the shifts. He said that he would only be guessing.',
          'So I have shut the second warehouse and put the nineteen who are left into the first. I pay them each Friday, in cash and in flour, and it is the flour they come for. It is your flour. I hope that is all right. The shipment behind it has not arrived and I do not believe it will.',
          'I must also tell you that you are still making money, and I want to be plain about it because I cannot find a way to make it look decent. The book has never been better. A good half of it is rent from people who have stopped arguing with me. I add it up twice, and then I go and stand in the yard for a while.',
          'We need somebody for the roof who does not mind a ladder. I have given up asking what they did before.',
          'Gideon',
        ),
      },
    },
  },

  // ── The Almanac, continued ──
  'almanac-fair': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The {fairYear} fair, and a modest squash',
        body: letter(
          'Good morning from Riverside.',
          'The results of the {fairYear} county fair are still pinned up outside the mill, for those who like to dispute them.',
          'The Pelhams entered a squash of nineteen pounds and were not placed. Mr. Pelham says that the forty-one pounder of 2014 was a freak, and that no family can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things.',
          'The footbridge has its eleven new planks. They are paler than the others. I am told they will come down to match in time, like anybody who marries into Riverside.',
          'Biscuit is no longer lost, strictly speaking. The lock-keeper\u2019s wife has him. She says he is on loan.',
          'Seen from the footbridge at eight: the heron, and a good deal of mist.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
      crisis: {
        subject: 'What is on the fairground instead',
        body: letter(
          'Good morning from Riverside.',
          'The fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2014. There are forty beds in it. You give your name at the judges\u2019 table.',
          'Mr. Pelham has lent the big scales. They were wanted for working out doses.',
          'There will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. I do not mind. Come and tell me.',
          'Visiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep.',
          'Leave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
    },
  },
  'almanac-bridge': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The footbridge is the only way over',
        body: letter(
          'Good morning from Riverside.',
          'The county has closed the road bridge below the lock. The man who used to inspect it has not been replaced, and nobody else is willing to put his name to it. That leaves the footbridge by the mill.',
          'Until ten in the morning it is for bread and medicines going across to the hospital side. After ten it is for the rest of us. Anybody bringing someone home may cross at any hour, and you will not be asked to wait.',
          'Owen Pelham has hung lamps along the rail and goes round them at dusk with a can. He is doing it for nothing. If you have paraffin, leave it at the mill, and do not make a speech.',
          'I have walked over this bridge at eight every morning for longer than some of you have been alive, for the sake of one paragraph. These days I bring a handcart. I forgot to look for the heron until I was home again.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
    },
  },
  'almanac-last': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The last Almanac, for the present',
        body: letter(
          'This is the last number of the Riverside Almanac for the present. Mr. Pelham made me put in "for the present".',
          'I have paper for one more sheet, and I am keeping it back in case there is something you have to be told.',
          'The list of who is living in which house is on the mill door. It is only as good as the last person to correct it. There is a pencil on a string.',
          'Letters to the editor can be handed to the editor. I am at the footbridge most mornings.',
          'The photograph of the squash has gone back to the Pelhams. Owen asked for it. He says it is the only one there is of all of them.',
          'The heron was there at eight. I shall go on looking. I shall just not be writing it down.',
          'Be kind to one another.\nWinifred Oakes',
        ),
      },
    },
  },

  // ── The region ──
  'regional-staffing': {
    from: 'Three Counties Health Partnership',
    addr: 'cover@threecounties-health.org',
    copies: {
      ordinary: {
        subject: 'Shared night cover across three counties',
        body: letter(
          'To employers and licensed premises in Harle, Wexcombe and this county.',
          'From Monday the three counties will share one pool of night nurses and ambulance crews. We have been discussing it for six years and have adopted it in an afternoon.',
          'You may find a crew from Wexcombe at your door who do not know the road. Please send somebody to the corner with a torch.',
          'You are entitled to know why. Each of us had thought the trouble was its own. Harle put it down to a bad batch of spirits. Wexcombe put it down to the cannery closing. We blamed three of our clinics. Then somebody laid the three maps on one table, and you could not have said from the marks on them where one county stopped and the next began.',
          'We have one request. If a person does not come in to work, please do not simply strike them off the rota.',
          'J. Sorley, night coordinator',
        ),
      },
    },
  },

  // ── The country ──
  'national-returns': {
    ...RETURNS,
    copies: {
      ordinary: {
        subject: 'Deaths in service: please check your list',
        body: letter(
          'To all registered employers.',
          'This Office publishes the deaths registered in the country once a quarter, a quarter in arrears. This notice is not part of that series. We have not had to issue one like it before.',
          'Registrars in every one of the nineteen regions report more deaths than their books were ruled for. Four have run out of the form. The increase does not belong to one place, one trade or one cause. Our first thought was that we had made a mistake, and we sent people to count again by hand. The first count had been low.',
          'The Assembly has been informed and has asked for a table by region. We would like it to be a correct one.',
          'Please compare your payroll with the people you have actually seen this week. Report anyone for whom you cannot account to your local registrar. Do not assume that a colleague has done so.',
          'Employers who do not reply will be recorded as having nobody missing.',
          'Directorate of Registrations',
        ),
      },
    },
  },
  'national-correction': {
    ...RETURNS,
    copies: {
      ordinary: {
        subject: 'The national average is withdrawn',
        body: letter(
          'Correction to the table of deaths by region.',
          'We asked every employer in the country to report the people for whom they could not account. Where an employer did not reply, we entered nobody missing.',
          'It has been pointed out, by the most junior member of this Office, that the employers who did not reply were the ones we ought to have gone to see.',
          'The totals for seven of the nineteen regions are withdrawn, and with them the national average, which was reassuring. So is the statement we gave the Assembly on the strength of it.',
          'The map is still on public display. We have not been able to reach the person who can take it down. Please do not draw comfort from the pale areas.',
          'Directorate of Registrations',
        ),
      },
    },
  },
  'national-inquiry': {
    from: 'Joint Inquiry, Office of the Clerk',
    addr: 'clerk@joint-inquiry.org',
    copies: {
      balanced: {
        subject: 'Call for evidence: all licensed trades',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country. It is usual for a letter of this kind to say which trade is being examined. We began with four and have stopped choosing.',
          'Each trade has sent us a handsome report showing that the fault lies with one of the others. We have read them all. As far as they go, they are all correct.',
          'Hearings are held in the old Customs House in the capital and are open to the public. We would particularly like to hear from anyone who has had a good year and can tell us why.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      gula: {
        subject: 'Call for evidence: the food trade',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with food.',
          'More prepared food was sold last quarter than in any quarter on record. More people were admitted to hospital malnourished than in any quarter on record. We asked the trade how both could be so, and were shown a chart. In three cities the depots are full and the shelves are bare, because the lorries go first to whoever orders most, and what is ordered most is not anything a person can live on.',
          'If you let premises to a food business, please send us a copy of the lease. We are interested in the clauses that say what it is obliged to stock.',
          'The canteen at the Customs House is closed. Witnesses should bring something.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      luxuria: {
        subject: 'Call for evidence: company, by the hour',
        body: letter(
          'To owners of residential property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with the trade in paid company.',
          'This is not an inquiry into morals. We have returned some four hundred letters from people who hoped it was. We want to know who owns the houses. We want to know who is holding the identity papers of the men and women who work in them. And we want to know why so many of the clients who have died are found to have sold everything they owned, in good order, over the course of a few months, beginning with the photographs.',
          'Registrars in every region report the same: more separations than marriages, and next of kin who ask not to be told.',
          'Witnesses may be heard in private. Most have asked if somebody could sit with them.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      avaritia: {
        subject: 'Call for evidence: lending and ownership',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with debt.',
          'We asked for a list of the country\u2019s lenders and were given 1,140 names. We asked who owned them and were given nine. We have asked who owns the nine.',
          'The connection is not a theory. The deaths we have been able to place fall, in every region, at addresses that had changed hands twice in the previous year. The occupants seldom knew.',
          'You will want to know if a declaration of interest is required. It is. Three members of this Inquiry were asked for theirs, and have been replaced.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      tristitia: {
        subject: 'Call for evidence: who called last?',
        body: letter(
          'To owners of residential property.',
          'The Assembly appointed this Inquiry to find the trade responsible for the rise in deaths across the country. In the greater number of the cases before us there is no trade. Nobody sold these people anything. They stopped going to work, and then to the shop, and then to the door.',
          'Our witnesses are neighbours. Nearly all of them begin by apologising.',
          'We ask one thing of anyone who lets a house. Please write down the date on which each of your tenants last spoke to somebody, to the best of your knowledge. If you do not know, write that. It is the commonest answer we receive, in every region, and we are counting it.',
          'The hearings are open to the public. There has been one member of the public. He has asked us not to stop.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      ira: {
        subject: 'Call for evidence: blades, clubs and guards',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with violence.',
          'On the second day one witness struck another with the water jug. Evidence is now taken from one person at a time, and the furniture has been screwed down.',
          'Police forces in all nineteen regions have asked each other for men. None has any to send. We are therefore asking for ledgers. We want sales of blades, sales of steel doors, and contracts for private guards, for the past two years. We expect to find that these are three trades. We have been told by a man who left one of them that they are one.',
          'Please leave umbrellas and sticks with the porter.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      acedia: {
        subject: 'Call for evidence: work left undone',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with neglect.',
          'The first deaths put before us were at a level crossing. The signal had been reported eleven times. The man who took the reports was at his desk on each occasion, and he is not accused of anything worse than saying that he would see to it. He had a prescription, like half his office, and a screen. We have since heard the same evidence about a boiler, a lift, a hospital generator and a dam.',
          'Our own opening day was lost because nobody had booked the room.',
          'If you own premises with a boiler, a lift or a pump, please send us the name of the person who looks after it. Then please go and see whether they do.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      vanagloria: {
        subject: 'Call for evidence: warnings, true and false',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with the news.',
          'In the same week two warnings went out. One said that a batch of heart medicine was contaminated. Nobody believed it, and it was true. The other said that the capital\u2019s reservoir had been poisoned. Everybody believed it. It was made in a bedroom, for the advertising. More people were killed leaving the city than live in the street where it was made.',
          'Chairs of this Inquiry have been reported dead on two occasions, with photographs.',
          'You will want to be sure that this letter is genuine. Please do not ring the number printed on the others. Come to the old Customs House and ask for me by name. I shall be the one who is not filming.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
      superbia: {
        subject: 'Call for evidence: discipline at work',
        body: letter(
          'To owners of commercial property.',
          'The Assembly has appointed a Joint Inquiry into the rise in deaths across the country, and has directed it to begin with the workplace.',
          'In every region men and women are dying at their posts of nothing but the work. Their colleagues saw it coming. Asked why they did not speak, they say that a person who spoke would have been put on the board.',
          'We invited the nineteen regional governors. Seventeen replied that their own region was in excellent order and that the others had brought it on themselves. Two declined to be questioned by anybody below their rank. The President of the Medical Council, who should have been our first witness, writes that he has examined himself and is well.',
          'If there is a board of names on any premises of yours, please send it to us. Send the whole board.',
          'E. Thorne\nClerk to the Inquiry',
        ),
      },
    },
  },
  'national-intervention': {
    from: 'National Contingencies Office',
    addr: 'orders@national-contingencies.org',
    copies: {
      balanced: {
        subject: 'Order 14 is withdrawn: transferred staff',
        body: letter(
          'To all premises displaying Order 14. Please take it down.',
          'Order 14 moved nurses, drivers and engineers from the regions that had enough to the regions that had not. It is withdrawn from today.',
          'We judged who had enough from the staff returns. A region that sends full returns turns out to be a region that still has clerks. It is not necessarily one that has nurses. In eleven days the Order took the night cover away from nine hospitals that were working, and delivered it to the railway hotels where it was to be met by buses. The bus drivers had been transferred.',
          'Staff should go home. We cannot provide transport. If you have a vehicle, or a spare room, and you see somebody standing outside a station in uniform, please ask them where they were trying to get to.',
          'Order 15 will not be issued until this has been understood.',
          'Duty Officer',
        ),
      },
      appetite: {
        subject: 'Order 14 is withdrawn: purchase cards',
        body: letter(
          'To all premises displaying Order 14. Please take it down.',
          'Order 14 allowed each household two purchases a day, to make the stocks last. It is withdrawn from today.',
          'Before the Order most households bought less than that. Once they were told that they might have two, they came every day for two, because it was permitted and might not be tomorrow. Stocks meant to last until the next harvest lasted nine days.',
          'The cards themselves have become a currency. One day\u2019s card was changing hands on Friday for one day\u2019s wage. Lenders are taking them as security, and we are told that somebody has been buying them by the sack. They are now worth nothing. We know who will have been left holding them.',
          'Shops may open or not, as they are able.',
          'Duty Officer',
        ),
      },
      stillness: {
        subject: 'Order 14 is withdrawn: home visits',
        body: letter(
          'To all premises displaying Order 14. Please take it down.',
          'Order 14 required that anybody absent for three days be visited at home by a trained officer. It is withdrawn from today.',
          'We took 2,600 officers from clinics, schools and town halls, which have managed badly without them. They made forty thousand visits. They were politely received. At the second visit the door was generally open, and nobody came to it.',
          'We have now lost touch with more than a quarter of the officers. They have not been harmed. They have stopped reporting, and when we telephone they say that they have been meaning to ring.',
          'If one of ours is still calling on somebody in your building, please do not send them back to us. It appears to be the only appointment that either of them is keeping.',
          'Duty Officer',
        ),
      },
      violence: {
        subject: 'Order 14 is withdrawn: the curfew',
        body: letter(
          'To all premises displaying Order 14. Please take it down.',
          'Order 14 kept households indoors from six until six and called in all privately held weapons. It is withdrawn from today.',
          'Assaults in the street fell by a half in the first week, and we announced it. We did not then have the figures for assaults indoors. We have them now. We had shut a great many people in with the person they were most afraid of, for twelve hours a night, by law.',
          'The weapons handed in were stored at sixty police stations. Forty-one have been broken into. The thieves had a list of the sixty. It was ours. We had printed it on the back of the Order, so that people should know where to go.',
          'If you are at home and it is not safe, you may leave. You did not need our permission, and we are sorry that we let you think so.',
          'Duty Officer',
        ),
      },
    },
  },

  // ── The parish's side door ──
  'parish-pantry': {
    from: 'Sacred Heart Pantry',
    addr: 'pantry@sacredheart-parish.org',
    copies: {
      ordinary: {
        subject: 'Pantry hours, and tins with rings on',
        body: letter(
          'To everybody on the parish list, whether we see you or not.',
          'The wholesaler\u2019s lorry did not come on Tuesday. The firm has plenty in stock. It has no driver. Until it finds one the pantry will open on Wednesdays and Saturdays, ten till noon, and it will be one bag to a house.',
          'We used to know everyone who came. Thirty-one houses were new to us this week, and some of the people had carried boxes in for us at Christmas and did not know where to look. Come in by the side door. Nobody will ask you for a reason.',
          'If you are giving, tins with a ring on, please. A lot of the people we take a bag to are on their own, and you would be surprised how far away a tin opener can be.',
          'Agnes Tull, for the pantry',
        ),
      },
      crisis: {
        subject: 'The bell, and what it means now',
        body: letter(
          'To everybody, on the list or off it.',
          'The rice was coming from abroad. The shipping office says it is at anchor, in good order, in sight of the harbour, and that there is nobody aboard to bring it in. The next ship is not certain either. So there are no more pantry hours.',
          'Listen for the bell. One stroke means there is bread. Two strokes mean we need people to carry. If you have heard nothing by noon come down in any case, as there is soup, and somebody to sit next to while you have it.',
          'The after school room has six camp beds in it and is not a school room at present. We have left the drawings up.',
          'We used to ask that you only came if you were in need. We have taken the notice down. It seemed a silly thing to be still asking.',
          'Agnes Tull, for the pantry',
        ),
      },
    },
  },

  // ── Abroad ──
  'intl-registry': {
    from: 'Kitahama Laboratory, Osaka',
    addr: 'letters@kitahama-population.org',
    copies: {
      ordinary: {
        subject: 'Your country\u2019s table, laid beside ours',
        body: letter(
          'Dear Sir or Madam,',
          'Please forgive a letter from strangers. We are a small laboratory that studies births and deaths in eleven cities of the Inland Sea. We are writing to firms in the international trade directory, because our letters to your Office of National Returns have had no answer, and a firm may at least pass this on.',
          'We do not count as you count. We work from family registers, in which a death is not complete until a relative closes the page. For some time now we have been finding pages that nobody has closed.',
          'We believed that this was a matter for Osaka. Then a colleague obtained your national table, for another purpose, and laid it beside ours. The ages agree. The weeks agree. Between your country and these cities there is no common illness, no common trade large enough to matter, and no common weather.',
          'A registrar in Montevideo, who works in a third way, from burial permits, has written to say that she has found it also.',
          'We do not know what this is. We write only so that you will know that it is not yours alone, in case you have been told that it is.',
          'With respect,\nDr. Emi Sakuragi',
        ),
      },
      condensed: {
        subject: 'This is not only your country\u2019s trouble',
        body: letter(
          'Dear Sir or Madam,',
          'Please forgive a letter from strangers. We are a small laboratory in Osaka that studies births and deaths. We are writing to firms in the international trade directory because your public offices no longer answer.',
          'You may not have been told the whole of what your own country has found. Its Office of National Returns has reported that all nineteen regions are registering more deaths than their books were ruled for, with no single cause. Its Assembly has opened an inquiry, and is treating the matter as a national one. Our government did just the same, in the same month, about the same thing.',
          'We have now laid your table beside ours. We count from family registers and you count from certificates, so neither can have copied the other\u2019s mistake. The ages agree. The weeks agree. A registrar in Montevideo, who works from burial permits, has found it also.',
          'I had hoped to write to somebody whose country it was not happening in. If you know of one, I should be grateful for an address.',
          'With respect,\nDr. Emi Sakuragi',
        ),
      },
    },
  },
  'intl-shipping': {
    from: 'Cape Freight Conference, Durban',
    addr: 'notices@southerncape-freight.org',
    copies: {
      ordinary: {
        subject: 'Eleven ships at anchor off Durban',
        body: letter(
          'NOTICE TO CONSIGNEES AND THEIR AGENTS.',
          'Eleven vessels are lying off Durban this morning. They are sound and the weather is good. They have come in short of hands, under different owners and different flags, out of Santos, Chennai, Rotterdam and Fremantle.',
          'It is not a strike. A strike has a spokesman. The masters report men who stopped coming up for their watch, men who fought over nothing, and men who went ashore at the last port with a month\u2019s pay and were not seen again. No two masters tell it alike and every one of them is short by about a third.',
          'The underwriters asked us to compare the logs and find the port where it began. We have compared them. There is no such port. Ships that have not shared a harbour in two years have made the same entries in the same month.',
          'For you this means two sailings a week where there were nine. Medicines will be loaded first, then flour, then paper. If your goods are none of these, please do not write to ask.',
          'T. Naidoo\nSecretary to the Conference',
        ),
      },
    },
  },
  'intl-hospital': {
    from: 'Dr. Luc\u00EDa Arriagada, Valpara\u00EDso',
    addr: 'l.arriagada@hospital-del-puerto.org',
    copies: {
      ordinary: {
        subject: 'Your address was on a box of bandages',
        body: letter(
          'Good evening. You do not know me. I have your address from a box. A warehouse of yours sent dressings to this hospital some years ago and the label is still on our shelf. The box is empty now, which is why I was looking at it.',
          'First I would like to ask whether you have any more. Any kind.',
          'Then I would like to ask you something else, because I have run out of people to ask. I thought at first that this was us. We are a port, and things come in. Then a friend who works at the coast hospital in Mombasa described my ward to me over the telephone, before I had described it to her. It is not one disease. Some have not eaten and some have done nothing but eat. Some have been beaten. There is a man by the window with nothing the matter with him at all, and he is dying of it.',
          'At night the agencies ring my nurses, from three richer countries, offering a house. Eleven have gone. I do not blame them. Two have written to say that the ward there is the same ward.',
          'Is it the same with you? You do not have to be a doctor to answer. You only have to look out.',
          'Luc\u00EDa Arriagada',
        ),
      },
    },
  },
  'seismic-followup': {
    from: 'Regional Micro Seismic Watch',
    addr: 'bulletin@geomonitor-network.org',
    copies: {
      ordinary: {
        subject: 'It was not the clocks',
        body: letter(
          'Volunteer bulletin. Five stations reporting.',
          'Our last sheet blamed the clocks. You will remember that there was a cluster of small tremors here, under no fault, and another in Spain that kept step with it, and that \u00CD\u00F1igo and I had each posted the other a spare clock. Mine is now in his shed and his is in mine. The two clusters have gone on just as they were, a few minutes apart. It was not the clocks.',
          'A retired mines surveyor in Kalgoorlie has read both sheets. She says that ground which is settling grows quieter as it settles, and that ours is not doing what settling ground does. I had been fond of the settling.',
          'I still have the old pumps. There is nobody minding them, the water will be rising in the workings, and that could shake a good many teacups. I put this to \u00CD\u00F1igo. He says there are no workings where he is. He was very nice about it.',
          'To the six members who have stopped sending sheets: please send a blank one. A blank tells me the station is down. Nothing at all tells me something else, and I lie awake over it.',
          'Colin Frayne, for the Watch',
        ),
      },
    },
  },

  // ── Everywhere ──
  'world-settlement': {
    from: 'The Clearing Union, Rotterdam',
    addr: 'nightdesk@clearing-union.org',
    copies: {
      ordinary: {
        subject: 'Payments between countries are suspended',
        body: letter(
          'NOTICE TO CUSTOMERS OF MEMBER BANKS.',
          'At noon on the last working day fourteen of our sixty-one member banks were owed money by a bank that had not opened. By four o\u2019clock it was thirty-seven. We have suspended all settlement between countries until each member can tell us what it owes and to whom.',
          'Your money has not been lost. It has been promised by somebody to somebody, and we are unable to establish that both of them are there.',
          'Payments inside your own country may go on, if your bank does. Payments abroad will not. Goods already at sea will be landed where the port will accept a signature. Several are asking for coin.',
          'We are aware that a small number of accounts have grown very considerably in this period. Their holders should not try to move them. There is at present nowhere to move them to.',
          'Night desk. There are three of us. Please be brief.',
        ),
      },
      condensed: {
        subject: 'How the banks came to stop: a notice',
        body: letter(
          'NOTICE TO CUSTOMERS OF MEMBER BANKS.',
          'All settlement between countries is suspended. Many of you write that you had no warning, so we shall set down the order of it.',
          'First it was a national matter, in a good many nations at once. Each found more deaths than it could account for, and each opened an inquiry into itself. Then a laboratory in Osaka and a registry in Montevideo laid the tables side by side and found one table. Then the ships began to lie at anchor for want of crews. The banks were the last to notice. A dead man\u2019s account goes on behaving very well for some time.',
          'At noon on the last working day fourteen of our sixty-one members were owed money by a bank that had not opened. By four o\u2019clock it was thirty-seven.',
          'Payments inside your own country may go on, if your bank does. Payments abroad will not. A small number of accounts have grown very considerably in this period. Their holders should not try to move them. There is at present nowhere to move them to.',
          'Night desk. There are three of us. Please be brief.',
        ),
      },
    },
  },
  'world-rationing': {
    from: 'Office of Supply, Premises Division',
    addr: 'premises@office-of-supply.org',
    copies: {
      ordinary: {
        subject: 'Ration register: a clerk will call',
        body: letter(
          'To the occupier.',
          'Grain, cooking oil, insulin and fuel are now shared between thirty-one countries by the number of people in each. Two of the large grain ports have already left the agreement, and a third can load but has nobody who can weigh. We are therefore anxious to have our own number right. We have been asked to count again, at the door.',
          'A clerk will call. Please say how many people slept on the premises last night. Do not include people who are expected back.',
          'Your premises are down as one occupier with staff. A large private house holding stores is asked to declare them. There is a penalty for not doing so, and nobody to collect it, so we are simply asking.',
          'It is an offence to claim for a person who has died. It is not an offence to be mistaken. We find that most people are mistaken for about three weeks, and the clerk has been told to put down whatever you say and to come back.',
          'He will have walked. If you can give him something hot, that is not a declarable item.',
          'Premises Division',
        ),
      },
    },
  },

  // ── After ──
  'civil-registry': {
    ...RETURNS,
    copies: {
      ordinary: {
        subject: 'Automatic reply: Office of National Returns',
        body: letter(
          'Thank you for writing to the Office of National Returns. This is an automatic reply.',
          'You may be receiving it without having written to us. The machine is answering its own address book. We are sorry, and the person who could stop it is one of the people we are trying to reach.',
          'The quarterly release is postponed. No date has been set.',
          'If you are reporting a death, please telephone your registrar. If your registrar does not answer, please report the registrar.',
          'If you are reporting a birth, please write as well. It will make no difference to the table. We should like to hear about it.',
          'Office open: Records, on Wednesdays.\nCountries still sending us their figures: 46.\nCountries from which we have heard nothing for a quarter: 151.',
        ),
      },
      condensed: {
        subject: 'Automatic reply: all previous notices',
        body: letter(
          'Thank you for writing to the Office of National Returns. This is an automatic reply. Our records suggest that you have not received the following notices, which are summarised for your convenience.',
          '1. Deaths are above the usual number in all nineteen regions.\n2. The figure given in notice 1 was too low.\n3. Offices in Osaka, Montevideo and Durban confirm the same in their own countries. This is no longer considered a national matter.\n4. Payments between countries are suspended.\n5. Notices 1 to 4 were sent to the last known address.',
          'The quarterly release is postponed. No date has been set.',
          'If you are reporting a death, please telephone your registrar. If your registrar does not answer, please report the registrar.',
          'If you are reporting a birth, please write as well. It will make no difference to the table. We should like to hear about it.',
          'Office open: Records, on Wednesdays.',
        ),
      },
    },
  },
  'civil-post': {
    from: 'National Post and Telephones',
    addr: 'notices@national-post.org',
    copies: {
      ordinary: {
        subject: 'The overseas post is withdrawn',
        body: letter(
          'SERVICE NOTICE.',
          'The overseas post is withdrawn from today. It had run without a break for a hundred and forty years. Letters already posted will be kept. We cannot return them, as the sender\u2019s address is proving no more reliable than the other one.',
          'Inside the country there will be two deliveries a week wherever there is a postman. A list of the districts without one is on the door of every office. If the office is shut, please assume that your district is on the list.',
          'The telephone exchange is staffed and the lines will be kept up. We ask you not to ring a number merely to find out whether it will be answered. We understand why you do it.',
          'Aldermoor sorting office is receiving some forty letters a day addressed to "Anyone". The staff have been answering them in their dinner hour. If you would care to help, come to the side entrance and bring a pen.',
          'National Post and Telephones',
        ),
      },
    },
  },
} as const satisfies Record<string, WorldMail>;
