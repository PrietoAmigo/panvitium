/**
 * Superseded wording of emails, kept word for word (ADR-044, ADR-046, ADR-047). Mail is history: an email
 * delivered before its text was rewritten must go on saying what it said. The save migration that
 * comes with a rewrite marks every affected email already delivered with a variant of this file, and
 * the renderer looks here first:
 *
 *   - `v15`: delivered before copies existed (the v15 to v16 migration).
 *   - `v16`, or `v16-` and the copy it was sent in: delivered before the inbox was cut down and
 *     rewritten (the v16 to v17 migration).
 *   - `v17`, or `v17-` and the copy: delivered before the second rewrite (the v17 to v18 migration).
 *   - `v19`, or `v19-` and the copy: delivered before the third (the v19 to v20 migration, ADR-048).
 *   - `ordinary`: the Almanac's numbers before they were given new subjects. The present ones are sent
 *     under a key of their own, so this needed no migration.
 *   - `retitled`: the Almanac's first number before it was trimmed; now sent as `trimmed`, likewise.
 *
 * A copy carries `replies` when those offered with it have changed since: an answer already sent goes
 * on reading as it was sent. It carries its sender when that has changed. (What a reply does is keyed to its place in the list, and never moved.)
 *
 * Never send anything from this file and never edit it. When a shipped email's text is next rewritten,
 * give the old text a variant of its own here in the same way. An email that is retired outright
 * leaves the inbox in its migration instead, and keeps no text.
 */
import type { MailReply } from './mail.js';
import type { MailCopy } from './strings.mail.js';

export interface ArchivedCopy extends MailCopy {
  /** The sender, when somebody else now writes the letter. */
  readonly from?: string;
  readonly addr?: string;
  readonly replies?: readonly MailReply[];
}

const ALMANAC = { from: 'The Riverside Almanac', addr: 'editor@riverside-almanac.com' } as const;

/** Superseded text by the variant that marks it, then by email id. */
export const mailArchive: Readonly<
  Record<string, Readonly<Record<string, ArchivedCopy | undefined>> | undefined>
> = {
  v15: {
    'newsletter-local': {
      subject: 'Fair results, a record squash, and a note on the footbridge',
      body: 'This week: congratulations to the Pelham family, whose squash took first at the county fair at a frankly alarming forty one pounds. The relay team placed third at regionals; well run, all.\n\nThe footbridge by the mill is closed for repair through the month, so plan the long way round. Lost: a grey terrier answering to Biscuit, last seen near the canal.\n\nBe kind to one another.',
    },
    'newsletter-ward': {
      subject: 'A terrible night on the hospital ward',
      body: 'We do not print news like this, and we wish we did not have to now.\n\nLate last night, on the palliative ward of the county hospital, a nurse was found strangled by a priest who had come to sit with a dying man. He then opened his own throat with a scalpel from the dressing trolley. A patient too weak to leave her bed saw all of it.\n\nPolice say there was no quarrel between them that anyone knows of.\n\nThe nurse was very active in the community and known for helping people in need. There will be a vigil at Sacred Heart on Sunday.\n\nBe kind to one another.',
      ...ALMANAC,
    },
    'fr-tom-2': {
      subject: 'Bless you, and pay the whispers no mind',
      body: 'Bless you, truly. The gift came through and it has already done real good: the boiler in the old chapel is finally fit to replace, the pantry shelves are full for the first time since spring, and the after school room has a roof that no longer weeps when it rains. I will make the obligatory joke about your accountant loving the write off, and then I will tell you it was a joke, because I know why you really give.\n\nI will be honest with you, since we are friends: I have heard the whispers, the ugly ones, that you have a hand in unsavoury trades. I do not believe a word of it. Men who climb as high as you do always draw the small and the envious, who would rather pull a good man into the mud than look at their own feet. Pay them no mind.\n\nYou have a friend in me.\n\nFr. Tom',
      replies: [
        {
          text: 'Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil is always lurking, the lies will not stop me from bringing good to this world. TY&KR.',
          effect: 'No mechanical effect.',
        },
        {
          text: "you're such a dumb cunt ahahah",
          effect: 'Sets flagFatherMad = 1 (the priest turns against the player).',
        },
      ],
    },
    'fr-stahl-2': {
      subject: 'I have stood in the street and watched it',
      body: 'God forgive me, I did not want to believe it of any living soul, and now I have stood in the street and watched it and I cannot unsee it. This is you. The madness loose in this city tonight, the appetite in every gutter, all of it pours from one source, and I know its name and its address.\n\nI am done building a quiet case. I am gathering everyone who will listen, with everything I have, and we are coming for the thing you have made of yourself. I will not stop.\n\nAnd though it will do no good, I pray for your soul, because someone must.\n\nStahl',
      replies: [{ text: 'this is just the beginning', effect: 'No mechanical effect.' }],
    },
    'fr-greaves-1': {
      subject: 'Ashby file',
      body: "Below I copy-paste the same email I have sent multiple times.\n\nTwenty years ago this autumn a family called Ashby brought their daughter to St. Dymphna's. Clare was seventeen. The doctors had done everything doctors do and had nothing left to try, and in the end the bishop gave his leave for the Rite. I was pastor then. Emil Stahl was my curate, not a year ordained and so certain of God that I let him lead. I knelt at his side and held the book.\n\nIt went on nine days. It knew things about Emil that no one could have told it. She died on the ninth night with Emil holding her hand. The inquest said her heart.\n\nShare this with all your colleagues so no one asks me anymore.\n\nFr. Anselm Greaves\nPastor emeritus, St. Dymphna's",
    },
  },
  v16: {
    'fr-stahl-1': {
      subject: 'This is not an inquiry',
      body: 'You do not know me. I have known you for some time. I will not insult either of us by pretending this is an inquiry. I know the nature of the things you keep, and the rites you keep them for. I know the trades your wealth truly springs from, and I know that wherever your interests reach, people die in numbers a place this size should not produce.\n\nI have set it all down, carefully, and I have placed it before those who answer to the law and those who answer to God. You will hear from both.\n\nI would say repent, but I no longer think you capable of it.\n\nFr. Emil Stahl',
    },
    'fr-stahl-2': {
      subject: 'I have stood in the street and watched it',
      body: 'God forgive me, I did not want to believe it of any living soul, and now I have stood in the street and watched it and I cannot unsee it. This is you. The madness loose in this city, the appetite in every gutter, all of it pours from one source, and I know its name and its address.\n\nI am done building a quiet case. I am gathering everyone who will listen, with everything I have, and we are coming for the thing you have made of yourself. I will not stop.\n\nAnd though it will do no good, I pray for your soul, because someone must.\n\nStahl',
      replies: [{ text: 'this is just the beginning', effect: 'No mechanical effect.' }],
    },
    'reuben-1': {
      subject: 'about your bottom room what i built',
      body: "Know what, I done your bottom room, the one with the black shiny floor and them white posts. All this time I kept me mouth shut, but the thing down there won't leave me be. There was a funny old stone set in that floor, sir, and the cuts on it weren't like no stone I ever cut in me life. At night that shape comes back in me head, bits of it I shouldn't even be able to mind. Believe me, I ain't a soft sort of man, I lay brick and I sleep sound, mostly. A pull comes off that stone, a sideways sort of feeling, like the floor's been tipped up the wrong way. Strange dreams ever since, same room every time, going down and down and never back up. I only write cos I reckon you, of all folk, might know what got put in your house. Sorry to bother a big busy man, write us back if any of this means owt to you, and pardon a daft old mason for fretting.\nReuben Marsh",
    },
    'reuben-2': {
      subject: 'i touched it and im sorry i had to tell someone',
      body: "Ok, I'll just say it, I put me bare hand flat on the stone to feel the cut of them carvings. Before that day I never once dreamed the same thing twice, and now I dream the one room every single night. Something's down there and it's awake and it waits, and it counts, sir, counts and counts. I can't put the dreams down in a letter proper, the words just slide off them like water off a slate. Down is the only way they ever go, always down, the steps wore smooth on the going-down side. I started writing on the wall under me wallpaper at home, and don't ask me why cos I can't stop. A black slab, smooth like a still pond, and a man stood up on top of it what I reckon is you. Never mind a daft old man's nerves, just tell me, did you stick a dark thing under your house?\nReuben Marsh",
      replies: [
        { text: "If you contact me again I'll call the police.", effect: 'No mechanical effect.' },
        {
          text: "You're right about everything, let's meet and I'll explain.",
          effect:
            'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
        },
      ],
    },
    'reuben-3': {
      subject: 'theres others, i been mapping it',
      body: "I been at this with pins and a big map and I'm not mad, whatever you lot think. There's others like you, sir, bad spots I call them, places the wrong feeling pours out of, and I found two more besides your house. One of them sits over in Spain, a proper powerful fella by the size of him, near as strong on me readings as you are, near enough that I felt him before I ever found him on the paper. Did you know the biggest shake there ever was happened over in Chile, donkey's years back, and they reckon the ground down there still ain't sat quiet even now. Soft ground shakes worse than hard ground, see, me old foreman learnt me that, a soft patch rings like a hit bucket while the hard stuff barely passes it on. I could go on about this for hours, and me wife, God rest her, used to let me. Anyhow. That Spanish one is the only other I'd put near as strong as you, and I thought you ought to know you ain't the only door left stood open.\nReuben Marsh",
      replies: [
        {
          text: 'Stop writing to me. Go pester your Spanish friend and leave me out of your maps.',
          effect: 'No mechanical effect.',
        },
        {
          text: "You're right about everything, let's meet and I'll explain.",
          effect:
            'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
        },
      ],
    },
    'reuben-4': {
      subject: 'i cant carry your room anymore',
      body: "When I shut me eyes I'm down in your bottom room, on the down side of the stone, going under with all the rest. And I seen what you do at the bottom of it, you get on your knees at a black post and you bite at it, teeth and nails, working it into a shape. Knelt over the eight of them you are, the eight with crowns on, chewing that black stone into the shape of your own self stood up over the lot of them. Eight chairs and a ninth one that's you, and the biting is how you climb up, I see it, I see it. Unforgivable, the whole of it, and you're the near dark, the big one, so I wrote off to the other fella to come and stop you. Pray forgive a broke old man, but I can't hold your room in me head one more night, God keep the three of us.\nReuben",
    },
  },
  'v16-ordinary': {
    'newsletter-local': {
      subject: 'The footbridge, a squash, and a missing dog',
      body: 'Good morning from Riverside.\n\nThe footbridge by the mill is shut while the council replaces eleven planks. I have counted them. Until it opens, go round by the lock, and allow ten minutes more if you are pushing a pram.\n\nThe Pelhams have brought in the photograph I asked for and it is over my desk: forty-one pounds of squash, first prize at the 2014 fair, with young Owen Pelham standing behind it so that only his hat shows. Entries for the next one go to the school office, as always.\n\nLost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove. He answers to his name when it suits him.\n\nSeen from the footbridge, the morning before they shut it: one heron, two anglers, no fish.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'newsletter-ward': {
      subject: 'What happened on the palliative ward',
      body: 'I do not print news of this kind, and I would give a good deal not to be printing it now.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it. She called out until somebody came.\n\nI am not giving either name until both families have been told. The police say they know of no quarrel between the two of them. They have asked that the patient be left alone, and so do I.\n\nThe nurse was known all over this county. She sat with a great many people so that they should not be by themselves at the end, and some of them were yours.\n\nSacred Heart is open, and will stay open for anyone who wants to sit there.\n\nBe kind to one another.\nWinifred Oakes, editor',
      ...ALMANAC,
    },
    'almanac-fair': {
      subject: 'The {fairYear} fair, and a modest squash',
      body: 'Good morning from Riverside.\n\nThe results of the {fairYear} county fair are still pinned up outside the mill, for those who like to dispute them.\n\nThe Pelhams entered a squash of nineteen pounds and were not placed. Mr. Pelham says that the forty-one pounder of 2014 was a freak, and that no family can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things.\n\nThe footbridge has its eleven new planks. They are paler than the others. I am told they will come down to match in time, like anybody who marries into Riverside.\n\nBiscuit is no longer lost, strictly speaking. The lock-keeper\u2019s wife has him. She says he is on loan.\n\nSeen from the footbridge at eight: the heron, and a good deal of mist.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-bridge': {
      subject: 'The footbridge is the only way over',
      body: 'Good morning from Riverside.\n\nThe county has closed the road bridge below the lock. The man who used to inspect it has not been replaced, and nobody else is willing to put his name to it. That leaves the footbridge by the mill.\n\nUntil ten in the morning it is for bread and medicines going across to the hospital side. After ten it is for the rest of us. Anybody bringing someone home may cross at any hour, and you will not be asked to wait.\n\nOwen Pelham has hung lamps along the rail and goes round them at dusk with a can. He is doing it for nothing. If you have paraffin, leave it at the mill, and do not make a speech.\n\nI have walked over this bridge at eight every morning for longer than some of you have been alive, for the sake of one paragraph. These days I bring a handcart. I forgot to look for the heron until I was home again.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-last': {
      subject: 'The last Almanac, for the present',
      body: 'This is the last number of the Riverside Almanac for the present. Mr. Pelham made me put in "for the present".\n\nI have paper for one more sheet, and I am keeping it back in case there is something you have to be told.\n\nThe list of who is living in which house is on the mill door. It is only as good as the last person to correct it. There is a pencil on a string.\n\nLetters to the editor can be handed to the editor. I am at the footbridge most mornings.\n\nThe photograph of the squash has gone back to the Pelhams. Owen asked for it. He says it is the only one there is of all of them.\n\nThe heron was there at eight. I shall go on looking. I shall just not be writing it down.\n\nBe kind to one another.\nWinifred Oakes',
    },
  },
  'v16-strained': {
    'newsletter-local': {
      subject: 'Relay called off, and who can drive the bus?',
      body: 'Good morning from Riverside.\n\nThe school relay against Harle will not be run. Harle cannot find four who are well enough, and we found three. The games mistress offered to run a leg herself and was told there are rules.\n\nThe Thursday bus to the county hospital has lost both its drivers. One is ill and the other is looking after him. If you hold the licence, Mrs. Pelham has the key and the timetable. Some of you know her for a forty-one pound squash. She would rather you knew her for the bus.\n\nA correction. The last issue gave the wrong hour for three funerals. There were more notices than I am used to setting and I muddled them. I have been to see the families.\n\nSeen from the footbridge at eight: one heron. The boats on the far side have not been moved since Sunday.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v16-crisis': {
    'newsletter-local': {
      subject: 'This issue is one sheet',
      body: 'Good morning from Riverside. One sheet this time, because I set it alone.\n\nThe school opens Mondays and Thursdays. The forms have been put together and there is a desk for everyone.\n\nThe baker will bake if flour comes. Please do not queue before nine. He cannot tell you any sooner than I can.\n\nIf you have the key to a neighbour\u2019s house, please go in. Take someone with you. Then tell the parish office or tell me, so that nobody is called on twice and nobody is missed.\n\nIt used to be my habit to end with what I had seen from the footbridge. Herons, mostly, and boys who ought to have been in school. This morning it was the heron, and Mrs. Pelham carrying bread to the far side. I walked back with her.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fairground': {
      subject: 'What is on the fairground instead',
      body: 'Good morning from Riverside.\n\nThe fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2014. There are forty beds in it. You give your name at the judges\u2019 table.\n\nMr. Pelham has lent the big scales. They were wanted for working out doses.\n\nThere will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. I do not mind. Come and tell me.\n\nVisiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep.\n\nLeave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v16-delayed': {
    'newsletter-ward': {
      subject: 'The palliative ward: a full account',
      body: 'Some of you have been away, and have heard this in pieces, or wrongly. I would sooner you had it from me.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient too weak to leave her bed saw all of it, and called out until somebody came.\n\nThe police found no quarrel between them, then or since. The families have asked me not to print the names, and I have not. Everybody here knows hers.\n\nThe nurse was buried from Sacred Heart. People stood in the road because the church was full. The parish has kept a chair for her at the back, which was where she sat, near the door, in case she was sent for.\n\nPlease do not ask the patient about it. She has told it once.\n\nBe kind to one another.\nWinifred Oakes, editor',
      ...ALMANAC,
    },
  },
  'v16-notice': {
    'newsletter-ward': {
      subject: 'The sheet I kept back',
      body: 'The Almanac has ceased, but I said I would keep paper for one more sheet in case there was something you had to be told. This is it.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it.\n\nSuch police as there are know of no quarrel between them. I will not print the names. Most of you will know hers, because most of you have had her in the house.\n\nSacred Heart has a lamp lit for the nurse, and the door is on the latch.\n\nI have no more paper. Be kind to one another.\nWinifred Oakes',
      ...ALMANAC,
    },
  },
  v17: {
    'gideon-1': {
      subject: 'Welcome home, and a frank word about the float',
      body: 'Welcome back.\n\nI will be blunt, because you pay me to be: while you were away the cash ran perilously close to the bone, closer than I am comfortable with. The visible holdings I steward, the shops, the property, the dull legitimate book, kept the lights on and the staff paid, which is precisely why they are the part that survives a long absence. The rest of what you keep your own counsel on does not survive you being unreachable, and that is your affair, not mine.\n\nMy proposal is simple: hand me a larger share to manage on the usual percentage, and the next time you vanish for months the floor under you sits higher. Think on it. Glad you are home.\n\nGideon',
    },
    'gideon-2': {
      subject: 'A delicate matter about the house',
      body: 'A delicate one. I have had word, more than once now, that the household helps itself while you are away. Silver, small valuables, the odd thing that never makes it onto a list. I will not put names in an email I do not control.\n\nSeveral of my clients in your bracket use Hearthstone Protective: discreet, bonded, and they ask no questions about what is behind which door. I can make the introduction today if you want the house watched the next time you travel. Your call, as ever.\n\nOn a lighter note, how has the weather been treating you?\n\nGideon',
    },
    'gideon-3': {
      subject: "Whoever it is, don't let them poach you",
      body: 'I have to say it: your last few calls have been inspired. The timing on the new ventures, the way the legitimate book is suddenly throwing off cash like it never has, it is the cleanest run I have seen from you. Either you have found yourself a second advisor you are not telling me about, or you have gotten frightening good at this.\n\nWhoever is whispering in your ear, do not you dare let them poach you off me. I would be lost without the percentage, and the company.\n\nGideon',
      replies: [],
    },
    'gideon-4': {
      subject: 'I have stopped asking questions',
      body: 'I do not know what you did, and I have decided not to ask. Everything, and I mean everything, is up. The shops, the property, the side of the book that usually limps, all of it printing money this month as though the stars lined up over your head and agreed you had earned it. I have stopped trying to explain it to the accountant and started simply enjoying it. Keep doing whatever it is.\n\nYour humble and slightly bewildered steward,\nGideon',
      replies: [{ text: 'I forget how clever i can be', effect: 'No mechanical effect.' }],
    },
    'parish-1': {
      subject: 'Weekly bulletin: hard months, and a little grace',
      body: 'Sacred Heart Parish, weekly bulletin.\n\nIt would be untrue to say these have been easy months. Costs are up, hands are fewer, and the old chapel stays cold no matter what we feed the boiler.\n\nAnd yet there is grace to report: Maren Holt, who sits with our dying up at the county hospital, has brought more than a few hard passings to something like peace this season, and those souls are safe now, past all trouble. We hold to that.\n\nMass times unchanged. The pantry needs tinned goods. God keep you.',
    },
    'fr-tom-2': {
      subject: 'Bless you, and pay the whispers no mind',
      body: 'Bless you, truly. The gift came through and it has already done real good: the boiler in the old chapel is finally fit to replace, the pantry shelves are full for the first time in longer than I like to say, and the after school room has a roof that no longer weeps when it rains. I will make the obligatory joke about your accountant loving the write off, and then I will tell you it was a joke, because I know why you really give.\n\nI will be honest with you, since we are friends: I have heard the whispers, the ugly ones, that you have a hand in unsavoury trades. I do not believe a word of it. Men who climb as high as you do always draw the small and the envious, who would rather pull a good man into the mud than look at their own feet. Pay them no mind.\n\nYou have a friend in me.\n\nFr. Tom',
      replies: [
        {
          text: 'Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil is always lurking, the lies will not stop me from bringing good to this world. TY&KR.',
          effect: 'No mechanical effect.',
        },
        {
          text: "you're such a dumb cunt ahahah",
          effect: 'Sets flagFatherMad = 1 (the priest turns against the player).',
        },
      ],
    },
    'bishop-crane': {
      subject: 'A courtesy, and a line money does not move',
      body: 'We have not met, and I will keep this brief and plain, as my office requires. Your contributions to Sacred Heart have been noted, and the diocese is grateful for them in the ordinary way.\n\nI must be equally plain about a line that money does not move. It is the settled view of people I trust that your fortune is bound up in trades this Church cannot bless, and were that to remain so, no gift, of any size, would purchase you a welcome in our pews or our company.\n\nI tell you this as a courtesy, not a threat. You would do well to consider where your house truly stands.\n\nYours in Christ,\nAdelard Crane',
    },
    'fr-stahl-1': {
      subject: 'This is not an inquiry',
      body: 'You do not know me. I know you.\n\nI know what you keep under that roof and what you keep it for. I know the rites. I know which of your trades are a curtain, and I know what stands behind it. Wherever your interests reach, people die, and I have the names: all of them, in order, with the dates.\n\nThis is not an inquiry. An inquiry asks. I have written down what you are and put it before the law and before the Church, over my own signature. If the law is slow and the Church is timid, I am neither.\n\nDo not send money. Do not send lawyers. Put your house in order, because I am going to take it apart.\n\nI would say repent, but I no longer think you capable of it.\n\nFr. Emil Stahl',
    },
    'parish-2': {
      subject: 'Weekly bulletin: be the rock the storm breaks against',
      body: 'Sacred Heart Parish, weekly bulletin.\n\nThere is no soft way to say it: the world outside these doors has gone strange and mean this year, and many of you have felt it in your own homes. We will not pretend otherwise, and we will not be moved by it either. A parish is a rock the storm breaks against, and that is the whole of our job in a season like this.\n\nOur thanks again to Maren Holt, whose work for the hospital and for us has been a steady light, sitting with those at the end and seeing them safely out.\n\nHold to one another. We will weather this.',
    },
    'fr-stahl-2': {
      subject: 'I have stood in the street and watched it',
      body: "I have stood in the street and watched it. Men at each other's throats, men on their knees in the gutter with their mouths full, and not one of them could tell me why. I can. It runs from one source, and I have walked it back, street by street, to your door.\n\nI am finished with paper. The case is closed and I have judged it. I have gathered people, and there are more of them every night: people who buried what you left them to bury. They have your name. They have your address. I gave them both.\n\nBolt the doors. Bring up whatever it is you keep down there and stand it in front of you. I once spent nine nights in a room with a thing that thought I would be the first to leave. We are coming, and I will be at the front.\n\nI have said the prayers for the dead, every one of them, by name. I did not say one for you.\n\nStahl",
      replies: [{ text: 'this is just the beginning', effect: 'No mechanical effect.' }],
    },
    'parish-3': {
      subject: 'Weekly bulletin: what are we for, if not this',
      body: 'Sacred Heart Parish, weekly bulletin.\n\nWe have lost more of our own this year, good people who slid into the bottle, the pill, the screen, the easy ruin, and did not climb back out. It forces the hard question on a parish: what are we for, if not to stand between a soul and that long fall.\n\nWe do not have a clever answer. We have only the old one, that grace is real and the Greater Good is worth the keeping, and we will go on saying so into the dark.\n\nA word of thanks, finally, to our new friend and benefactor Fausto Cescru, whose generosity and steady counsel have carried us through a season we could not have weathered alone. God keep you all.',
    },
    'fausto-1': {
      subject: 'I have decided to notice you',
      body: 'I do not write to strangers, and you will understand that this letter is itself a thing very few men living have ever been handed. My house has held a certain road for nine generations: teacher to heir, blood to blood, a library no eyes but ours have ever read, a fortune spent without one word of complaint on the privilege of the climb.\n\nIn all of that time I have never once met my equal, and now, against every expectation I had of the world, it appears that I may have. You have not earned your place beside me, that much is plain to anyone of breeding, yet here you stand at it regardless, and that interests me rather more than I will say twice.\n\nOf course, you will tell me who you are. Breeding would have taught you to answer a man of my house promptly. Even your silence I shall accept as deference. You will hear from me again.\n\nFausto Cescru',
      replies: [
        {
          text: 'I will use your blood as catalyst for my next katabasis, torment your soul and end your lineage, you unworthy speck of shit :)',
          effect:
            'Closes the friendly branch (flagFCThreatSent = true): Fausto #2 and #3 never fire.',
        },
      ],
    },
    'fausto-2': {
      subject: 'I will make something of you',
      body: 'I am impressed, and you should grasp how rarely I permit myself the word. What you have built, and in how little time, would have cost my house a full generation and a treasury to match it.\n\nI will be direct, because men of rank do not haggle and I never learned how. I am offering to raise you. I hold knowledge gathered across lifetimes and no heir living worthy to receive it, and you, for all your low beginnings, are very nearly worthy of the gift. Come and take your place beneath my hand, and I will spare you the centuries of error that I have already paid for in full.\n\nOffers from my house are extended once. Be sensible enough to recognise what has been placed before you. Even men of better blood have ruined themselves by mistaking my generosity for a negotiation. You will not prosper by refusing me.\n\nFausto',
      replies: [],
    },
    'fausto-3-friend': {
      subject: 'Take this with you',
      body: 'Enough. I have spent upon you a courtesy that your blood was never owed, and you have answered it with silence and the low cunning of the gutter you crawled out of. Do you imagine a man of my house cannot see you climbing your way up a stair my line bled nine generations to mount?\n\nYou are base blood. You found a thing in the dirt that was meant for better men than you, and you rode it up without earning a single step of the ascent. I will not stoop to beg a guttersnipe for his trick. I will do what my name has done to upstarts since before your grandfathers were filth on a road.\n\nQui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.',
    },
    'reuben-3': {
      subject: 'theres others, i been mapping it',
      body: "Proper good news, sir, I can feel it all now, or enough of all of it to be getting on with. Everything's got a lean to it, see, the trees and the kettle and folk in the street, it all leans towards the bad spots, so I shut me eyes and I put a pin in the map where it's leaning to. Right under your house is one, but you know that, and I found two more besides. There's one over in Spain and there's a fella stood on top of it, a proper powerful fella, near as strong as you, I could feel him looking down his nose at me from here. Under Chile's where they had the biggest shake there ever was, did you know that, donkey's years back, and they reckon the ground there still ain't sat quiet. Reason is it's soft ground, and soft ground shakes worse than hard, me old foreman learnt me that, he hit a bucket of wet sand with a shovel to show me, and I reckon folk is the same, and I reckon I must be soft after all. Bless her, me wife used to let me go on like this all night, she'd sit there with her knitting and say go on then, Reuben, and she weren't even listening. Anyhow. There ain't so much of me left over for the rest of it, that's the only thing, I put me boots on yesterday and I couldn't think whose they was, and I didn't mind. It's nice, sir, that's what I never expected, it's like when you been carrying the hod all day and somebody lifts it off you. Only that Spanish one ain't nice, and he's got his face turned your way, so you mind yourself. Nobody else I can tell, so I'm telling you.\nReuben Marsh",
      replies: [
        {
          text: 'Stop writing to me. Go pester your Spanish friend and leave me out of your maps.',
          effect: 'No mechanical effect.',
        },
        {
          text: "You're right about everything, let's meet and I'll explain.",
          effect:
            'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
        },
      ],
    },
  },
  'v17-ordinary': {
    'newsletter-local': {
      subject: 'The footbridge, a squash, and a missing dog',
      body: 'Good morning from Riverside, and what a morning!\n\nThe footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! I have counted them twice, for the pleasure of it. Until it opens, do go round by the lock. It is ten minutes longer, and there are ducks.\n\nThe Pelhams have brought in the photograph I begged them for, and it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2014 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.\n\nLost: Biscuit, a grey terrier, last seen by the canal with somebody’s glove and, I am assured, a spring in his step. He answers to his name when it suits him, and which of us does not?\n\nSeen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no fish, and everybody perfectly happy about it. I do not know what we have all done to be so lucky.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'newsletter-ward': {
      subject: 'What happened on the palliative ward',
      body: 'I cannot put a good morning on this one.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it. She called out until somebody came.\n\nI am not giving either name until both families have been told. The police say they know of no quarrel between the two of them. They have asked that the patient be left alone, and so do I.\n\nThe nurse was known all over this county. She sat with a great many people so that they should not be by themselves at the end, and some of them were yours. One of them was mine. I find that I had always counted on its being her, when it came to me.\n\nI have set this page three times. The first two had something cheerful at the foot of them, out of habit, and I had to take it out with my own hands.\n\nSacred Heart is open, and will stay open for anyone who wants to sit there.\n\nBe kind to one another.\nWinifred Oakes, editor',
      ...ALMANAC,
    },
    'almanac-fair': {
      subject: 'The {fairYear} fair, and a modest squash',
      body: 'Good morning from Riverside, and a beautiful one!\n\nThe results of the {fairYear} county fair are still pinned up outside the mill, and I go that way on purpose so as to read them again.\n\nThe Pelhams entered a squash of nineteen pounds and were not placed, and I never saw a family take it better. Mr. Pelham says that the forty-one pounder of 2014 was a freak, and that nobody can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things. He took the hat off to me from right across the fairground. I was pleased all day.\n\nThe footbridge has its eleven new planks! They are paler than the others, and will come down to match in time, like anybody who marries into Riverside. I have stood on every one of them. I recommend the sixth.\n\nBiscuit is no longer lost, strictly speaking. The lock-keeper’s wife has him. She says he is on loan. He has a cushion.\n\nSeen from the footbridge at eight: the heron, a good deal of mist, and then the sun, all at once, as if somebody had just thought of it. I clapped. There was nobody about.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'gideon-insurer': {
      subject: 'The insurers have sent a questionnaire',
      body: 'Harcourt Mutual have covered your warehouses since before my time, and have never asked me anything except how to spell your name. This time I have had four pages.\n\nHow many men on each shift. How many a year ago. How many of those who left gave notice. Whether the foreman has been replaced, and by what method.\n\nI rang to ask what was behind it. The young woman said that claims had been bunching. It was not fires, and it was not theft. It was men failing to come in, across three counties, and then somebody being sent to find out why.\n\nI have answered honestly. We have lost five from the night side and I know where two of them are.\n\nThe premium will go up. I advise you to pay it. I would sooner be overcharged than refused.\n\nGideon',
      replies: [],
    },
    'gideon-renewal': {
      subject: 'The warehouses, and the men left in them',
      body: 'Harcourt Mutual, who have insured you since before my time, have sent back the cheque. It is nothing to do with you. They have stopped writing cover for anybody who employs people.\n\nI found a man who might. I met him at the railway station, because he no longer has an office. He would insure the walls, the roof and the stock. He would not insure the shifts. He said that he would only be guessing.\n\nSo I have shut the second warehouse and put the nineteen who are left into the first. I pay them each Friday, in cash and in flour, and it is the flour they come for. It is your flour. I hope that is all right. The shipment behind it has not arrived and I do not believe it will.\n\nI must also tell you that you are still making money, and I want to be plain about it because I cannot find a way to make it look decent. The book has never been better. A good half of it is rent from people who have stopped arguing with me. I add it up twice, and then I go and stand in the yard for a while.\n\nWe need somebody for the roof who does not mind a ladder. I have given up asking what they did before.\n\nGideon',
    },
  },
  'v17-strained': {
    'newsletter-local': {
      subject: 'Relay called off, and who can drive the bus?',
      body: 'Good morning from Riverside! Now, nobody is to be glum.\n\nThe school relay against Harle is off. Harle cannot find four who are well enough, and we found three. The games mistress offered to run a leg herself and was told that there are rules. I laughed at that for a good while, and then I noticed that I had stopped.\n\nThe Thursday bus to the county hospital has lost both its drivers. One is ill and the other is looking after him. If you hold the licence, Mrs. Pelham has the key and the timetable. A forty-one pound squash, and now a bus! Is there nothing that family will not carry?\n\nA correction. The last number gave the wrong hour for three funerals. I had never had three to set at once, and I muddled them. I have been to see the families. They were very kind about it. I should have liked it better if they had not been.\n\nSeen from the footbridge at eight: one heron. I stayed until nine, in case there was going to be anything else.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v17-crisis': {
    'newsletter-local': {
      subject: 'This issue is one sheet',
      body: 'Good morning from Riverside. I have sat and looked at that sentence for some time. I am leaving it in because it is what we print.\n\nOne sheet this time, because I set it alone.\n\nThe school opens Mondays and Thursdays. The forms have been put together and there is a desk for everyone. There are a great many desks.\n\nThe baker will bake if flour comes. Please do not queue before nine. He cannot tell you any sooner than I can.\n\nIf you have the key to a neighbour’s house, please go in. Take someone with you. Then tell the parish office or tell me, so that nobody is called on twice and nobody is missed. I have been into four this week. I knew all of their names, and I had thought that would be a help.\n\nIt used to be my habit to end with what I had seen from the footbridge. This morning it was the heron, and Mrs. Pelham carrying bread to the far side. I walked over with her. When she had gone in I came back as far as the middle, and I was there a good deal longer than it takes to look at a heron.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fairground': {
      subject: 'What is on the fairground instead',
      body: 'Good morning from Riverside.\n\nThe fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2014. There are forty beds in it. You give your name at the judges’ table.\n\nMr. Pelham has lent the big scales. They were wanted for working out doses. He asked me if I remembered where the needle went to, the year of the squash. I did. Neither of us could think how to go on from there.\n\nThere will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. Please do come. I have got into the way of listening for the door.\n\nVisiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep. I am told that one ought to.\n\nLeave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances. I counted the eleven new planks again this morning. It used to cheer me up.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v17-delayed': {
    'newsletter-ward': {
      subject: 'The palliative ward: a full account',
      body: 'Some of you have been away, and have heard this in pieces, or wrongly. I would sooner you had it from me, although I would sooner still that nobody had it at all.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient too weak to leave her bed saw all of it, and called out until somebody came.\n\nThe police found no quarrel between them, then or since. The families have asked me not to print the names, and I have not. Everybody here knows hers.\n\nThe nurse was buried from Sacred Heart. People stood in the road because the church was full. The parish has kept a chair for her at the back, which was where she sat, near the door, in case she was sent for. I sat down in it by mistake, and I could not get up again for some time.\n\nPlease do not ask the patient about it. She has told it once.\n\nBe kind to one another.\nWinifred Oakes, editor',
      ...ALMANAC,
    },
  },
  'v17-notice': {
    'newsletter-ward': {
      subject: 'The sheet I kept back',
      body: 'The Almanac has ceased, but I kept one sheet back in case there was something you had to be told. I had thought that I should be gone before I came to use it.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it.\n\nSuch police as there are know of no quarrel between them. I will not print the names. Most of you will know hers, because most of you have had her in the house.\n\nI will tell you one thing about her. After the last number went out she found me on the footbridge, very early, on the wrong side of the rail. She did not say anything clever. She took hold of my sleeve and she kept hold of it until I was cold enough to want my breakfast, and then she walked me home and made it. She came again after that. She never once mentioned it.\n\nNobody came this morning.\n\nSacred Heart has a lamp lit for her, and the door is on the latch. I can see it from the bridge.\n\nI have no more paper. Be kind to one another.\nWinifred Oakes',
      ...ALMANAC,
    },
  },
  'v17-after-gift': {
    'fr-tom-1': {
      subject: 'It has been an age, my friend',
      body: 'My friend, it has been an age. I have thanked you for the gift already, and I will not do it twice, or you will think it is all I write for.\n\nThere is another thing I ought to have said first. I notice these things, you know: an empty pew where a familiar face used to be, and I worry, the way a man in my line is prone to. Your standing gift had lapsed for a time before you made it good, which I would never have mentioned except that it was the one thing that made me wonder if something were wrong.\n\nThe parish has missed your kindness, but I miss the man more than the giving, and I want you to know that. Whatever has kept you, I hope it is nothing heavy, and that you are well.\n\nCome by when you can. The kettle is always on.\n\nFr. Tom',
    },
  },
  v19: {
    'gideon-1': {
      subject: 'Welcome home, and a frank word about the float',
      body: 'Welcome back.\n\nI will be blunt, because you pay me to be: while you were away the cash ran perilously close to the bone, closer than I am comfortable with. The holdings I steward, the shops, the property, the legitimate book, kept the lights on and the staff paid, which is precisely why they are the part that survives a long absence. The rest of what you keep your own counsel on does not survive you being unreachable, and that is your affair, not mine.\n\nMy proposal is simple: hand me a larger share to manage on the usual percentage. Think on it. Glad you are home.\n\nBest,\nGideon',
    },
    'gideon-2': {
      subject: 'A delicate matter about the house',
      body: "A delicate one. I have had word, more than once now, that the household helps itself while you are away. Silver, small valuables and I'm guessing other things...\n\nSeveral of my clients in your bracket use Hearthstone Protective: discreet, bonded, and they ask no questions about what is behind which door. I can make the introduction today if you want the house watched the next time you travel. Your call.\n\nOn a lighter note, how has the weather been treating you?\n\nBest,\nGideon",
    },
    'gideon-3': {
      subject: "Whoever it is, don't let them poach you",
      body: 'I have to say it: your last few calls have been inspired. The timing on the new ventures, the way the book is suddenly throwing off cash like it never has, it is the cleanest run I have seen from you. Either you have found yourself a second advisor you are not telling me about, or you have gotten frightening good at this.\n\nWhoever is whispering in your ear, do not you dare let them poach you off me. I would be lost.\n\nBest,\nGideon',
      replies: [],
    },
    'gideon-4': {
      subject: 'I have stopped asking questions',
      body: "Everything is printing money. As if the stars aligned on us. It seems quite strange becuase most of the managed capital should be impacted by the ongoing depression; in case it's you behind and I could somehow support this going on, please let me know.\n\nBest,\nGideon",
      replies: [{ text: 'I forget how clever i can be', effect: 'No mechanical effect.' }],
    },
    'fr-tom-2': {
      subject: 'Bless you, and pay the whispers no mind',
      body: "Bless you, truly. The gift came through and it has already done real good: the boiler in the old chapel is finally fit to replace, the pantry shelves are full for the first time in longer than I like to say, and the after school room has a roof that no longer weeps when it rains. I will make the obligatory joke about your accountant loving the write off, and then I will tell you it was a joke, because I know why you really give and it's appreciated.\n\nI will be honest with you, since we are friends: I have heard untasteful whispers that you have a hand in unsavoury trades. I do not believe a word of it. Men like you always draw the small and the envious, who would rather pull a good man into the mud than look at their own feet. Pay them no mind, as I do.\n\nYou have a friend in me.\n\nFr. Tom",
      replies: [
        {
          text: 'Thank YOU, Father. I would do anything to keep this Parish standing. As you know the evil is always lurking, the lies will not stop me from bringing good to this world. TY&KR.',
          effect: 'No mechanical effect.',
        },
        {
          text: 'You will soon bow before me, and blood will pour out of your every pore. I will lick it with my eyes.',
          effect: 'Sets flagFatherMad = 1 (the priest turns against the player).',
        },
      ],
    },
    'fr-stahl-1': {
      subject: 'This is not an inquiry',
      body: "You're not the first one I've faced or the first one who's tried. We will make sure you're not fed. I want you to know it's me.\nThis is not an inquiry. I have written down what you are and put it before the law and before the Church, over my own signature. If the law is slow and the Church is timid, I am neither.\nYou can save you money and lawyers, I will not be deterred by none. I am going to tear you roots apart.\n\nRepent.\n\nFr. Emil Stahl",
    },
    'fr-stahl-2': {
      subject: 'I have stood in the street and watched it',
      body: "I have stood in the street and watched it unfold. It runs from one source and you've made clear it's you.\nAs reciprocity is my law, I want you to know it is me.\nStahl",
    },
    'parish-3': {
      subject: 'What are we for if not this',
      body: 'Sacred Heart Parish, monthly bulletin.\n\nWe have lost more of our own this year, good people who slid into the bottle, the pill, the screen, the easy ruin and did not climb back out, even with our help. It forces the hard question on a parish: what are we for if not to stand between a soul and that long fall.\n\nWe do not have a new answer. We have only the single, old one: that Grace is real and the Greater Good is worth the keeping and the effort.\n\nA deserved mention and a word of thanks to our new friend Fausto, whose generosity, philantrophy and steady counsel have carried us through a season we could not have weathered alone. God keep you all.',
    },
    'fausto-1': {
      subject: 'Fellow traveler',
      body: 'For nine generations, the men of my family have travelled the road with which you have recently become acquainted. I had grown quite accustomed to the idea that everyone with whom I might discuss the particulars of the journey was buried in chapels.\n\nIt is a considerable pleasure to discover that I was mistaken.\n\nOne question, if I may. By whom were you taught? Even a surname would be most welcome. You see, there is a fair chance I have some of his books.\n\nForgive me for writing without a proper personal introduction.\nMy name is Fausto Cescru.',
      replies: [
        {
          text: 'I will end your lineage.',
          effect:
            'Closes the friendly branch (flagFCThreatSent = true): Fausto #2 and #3 never fire.',
        },
      ],
    },
    'fausto-2': {
      subject: 'A proper home',
      body: 'Before I was permitted my first descent, they had me copy, in my own hand, the account of every known journey undertaken, by a member of our family or else. I was nineteen when I began and thirty when they took the pen from me.\n\nYou have accomplished considerably more in the interval between my two letters.\n\nI have given your circumstances some thought. My library is rather extensive, my health is excellent, and I have reached an age at which the absence of a suitable heir has begun to inconvenience me. I wonder whether you might consider spending some time here as my pupil. I should be delighted to receive you, and naturally all expenses would be mine.\n\nOnly a small formality would be required of you. Before your arrival, I should like a written account of the precise manner in which you accomplish your descents. Every detail is of interest, however insignificant it may seem to you. You will find me a most attentive reader.\n\nYours truly,\nFausto',
      replies: [],
    },
    'fausto-3-friend': {
      subject: 'You should keep it',
      body: 'You will perhaps remember the rather amusing misunderstanding at the gate that first prompted me to write to you.\n\nYesterday, upon presenting myself there, I was asked whether I was a pupil of yours.\n\nI thought you might enjoy that.\n\nI have been reflecting on the extraordinary progress you have made and have come to the conclusion that a somewhat more leisurely pace would be beneficial to us both. I have taken the liberty of making a small arrangement to that effect. I trust it will cause you no undue inconvenience.\n\nQui hanc epistulam legit aut tenet, maledictus esto. Marcescat sanguis eius, deficiant manus eius, et aurum eius in cinerem vertatur. Quamdiu haec verba manent, manet maledictio.\n\nWith my warmest regards,\nFausto Cescru',
    },
    'fausto-5': { subject: 'Little pig', body: "Then I'll huff, and I'll puff..." },
    'reuben-1': {
      subject: 'about your bottom room what i built',
      body: "All square between us on the money, sir, I'll say that first, you paid me every penny and you paid it prompt, so this ain't me after more. Long and short of it is that bottom room, the one you had me build round the old stone, with the black floor and the white posts, just how you asked for it. That stone's got cuts in it like nothing I ever cut meself, and it's got a pull on it and all, a sideways sort of pull, like the floor's been tipped and nobody's told your feet. And ever since the first day of that job I been having the one same dream, every night, I'm stood in that room and then there ain't no floor and I'm falling down in the dark and it don't never stop. Reckon you'll laugh, and I ain't a soft sort of man, I lay me bricks and I eat me tea and I ain't scared of no room, I'm only saying it's every night. Probably it's nowt, me brother-in-law says it's cheese. All the same I thought somebody ought to warn you, what with you living on top of it, cos you might not know what you got down there. Tell us if you ever dreamt owt like it, or if whoever you had that stone off ever said something, cos it started when the work did and I can't make it out. Hope I done right to write, sir, and pardon a daft old mason for bothering you.\nReuben Marsh",
    },
    'reuben-2': {
      subject: 'i touched it and im sorry i had to tell someone',
      body: "Only I weren't straight with you last time, sir, I touched it. Bare hand, flat on the stone, the last day, when the lads was loading the van, I just wanted to feel how them cuts was done. Stood in the baker's Tuesday and the girl had to ask me four times what I was after, and she says I'd been stood there an hour. It were warm, sir, and a stone down a hole like that ain't never warm. Don't matter that I only done it the once and no longer than it takes to say so, look at the state of me. I been going round and round it and what I can't get past is you, cos you live on top of that stone, you eat your dinner over it and you sleep over it, and nobody could do that and not feel nothing, it ain't possible. And you never wrote back, so either you're worse off than what I am or you know something and you ain't telling. Now I'm asking you plain, sir, and I need you to answer me this time, I need you to, what is that stone?\nReuben Marsh",
      replies: [
        { text: "If you contact me again I'll call the police.", effect: 'No mechanical effect.' },
        {
          text: "You're right about everything, let's meet and I'll explain.",
          effect:
            'Sets flagReubenDead = 1 (ends the mason; stops his later letters). No soul: he dies uncorrupted.',
        },
      ],
    },
    'reuben-3': {
      subject: 'theres others, i been mapping it',
      body: "Proper good news, sir, I can feel it all now, or enough of all of it to be getting on with. Everything's got a lean to it, see, the trees and the kettle and folk in the street, it all leans towards the bad spots, so I shut me eyes and I put a pin in the map where it's leaning to. Right under your house is one, but you know that, and I found two more besides. There's one over in Spain and there's a fella stood on top of it, a proper powerful fella, near as strong as you, I could feel him looking down his nose at me from here. Under Chile's where they had the biggest shake there ever was, did you know that, donkey's years back, and they reckon the ground there still ain't sat quiet. Reason is it's soft ground, and soft ground shakes worse than hard, me old foreman learnt me that, he hit a bucket of wet sand with a shovel to show me, and I reckon folk is the same, and I reckon I must be soft after all. Bless her, me wife used to let me go on like this all night, she'd sit there with her knitting and say go on then, Reuben, and she weren't even listening. Anyhow. There ain't so much of me left over for the rest of it, that's the only thing, I put me boots on yesterday and I couldn't think whose they was, and I didn't mind. It's nice, sir, that's what I never expected, it's like when you been carrying the hod all day and somebody lifts it off you. Only that Spanish one ain't nice, and he's got his face turned your way, so you mind yourself. Nobody else I can tell, so I'm telling you.\nReuben Marsh",
    },
    'reuben-4': {
      subject: 'i cant carry your room anymore',
      body: "Sir, I'm sat in me kitchen, only I ain't, I can see the table and I can see the stairs going down through the middle of it, and it's the stairs what's real. Posts is growing down there, eight of them with crowns on and a ninth one coming up black between them, and you're knelt at it with your teeth in it, and it's got your face. I prayed on it nine nights and something was listening right enough, but there ain't enough light left up there to fill a candle, not against this. Reckon there's no door out of it, not for me nor nobody, and I looked. Even so I been busy, I been down the library and I rung folk up in Spain what couldn't understand me, and I found out who he is, the other one, his name and his house and all of it. Right or wrong I wrote to him, I told him where you are and what you're at, so he'd come and stop it. I won't put his name down here in case you ain't met him yet. Same muck as you he is, don't think I took him for any better, I just want the two of you shut in the one room till there ain't none left of either. It's wicked, what you done, and it's wicked, what I done, cos I built it for you, every brick, and I laid that floor dead level. Nobody's going to forgive you, sir, and I ain't asking it for you. God forgive me, though, I'm only a daft old mason, and I can hear you chewing.\nReuben",
    },
  },
  'v19-ordinary': {
    'newsletter-local': {
      subject: 'The footbridge, a squash, and a missing dog',
      body: 'Good morning from Riverside, and what a morning!\n\nThe footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! I have counted them twice, for the pleasure of it. Until it opens, do go round by the lock. It is ten minutes longer, and there are ducks.\n\nThe Pelhams have brought in the photograph I begged them for, and it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.\n\nLost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove and, I am assured, a spring in his step. He answers to his name when it suits him, and which of us does not?\n\nSeen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no fish, and everybody perfectly happy about it. I do not know what we have all done to be so lucky.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fair': {
      subject: 'The {fairYear} fair, and a modest squash',
      body: 'Good morning from Riverside, and a beautiful one!\n\nThe results of the {fairYear} county fair are still pinned up outside the mill, and I go that way on purpose so as to read them again.\n\nThe Pelhams entered a squash of nineteen pounds and were not placed, and I never saw a family take it better. Mr. Pelham says that the forty-one pounder of 2013 was a freak, and that nobody can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things. He took the hat off to me from right across the fairground. I was pleased all day.\n\nThe footbridge has its eleven new planks! They are paler than the others, and will come down to match in time, like anybody who marries into Riverside. I have stood on every one of them. I recommend the sixth.\n\nBiscuit is no longer lost, strictly speaking. The lock-keeper\u2019s wife has him. She says he is on loan. He has a cushion.\n\nSeen from the footbridge at eight: the heron, a good deal of mist, and then the sun, all at once, as if somebody had just thought of it. I clapped. There was nobody about.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fairground': {
      subject: 'What is on the fairground instead',
      body: 'Good morning from Riverside.\n\nThe fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2013. There are forty beds in it. You give your name at the judges\u2019 table.\n\nMr. Pelham has lent the big scales. They were wanted for working out doses. He asked me if I remembered where the needle went to, the year of the squash. I did. Neither of us could think how to go on from there.\n\nThere will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. Please do come. I have got into the way of listening for the door.\n\nVisiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep. I am told that one ought to.\n\nLeave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances. I counted the eleven new planks again this morning. It used to cheer me up.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-bridge': {
      subject: 'The footbridge is the only way over',
      body: 'Good morning from Riverside. Some of you tell me that you still like to see it written down.\n\nThe county has closed the road bridge below the lock. The man who used to inspect it has not been replaced, and nobody else is willing to put his name to it. That leaves the footbridge by the mill.\n\nUntil ten in the morning it is for bread and medicines going across to the hospital side. After ten it is for the rest of us. Anybody bringing someone home may cross at any hour, and you will not be asked to wait.\n\nOwen Pelham has hung lamps along the rail and goes round them at dusk with a can. If you have paraffin, leave it at the mill. On Sunday he found me out at the middle, after dark, and asked if I had lost something. I said that I was counting the new planks. He is a polite boy. He did not say that there are eleven, and that I had been there an hour. There is an extra lamp at the middle now.\n\nI have walked over this bridge at eight every morning for longer than some of you have been alive, and in all that time I only ever looked at what was on the water. I had not noticed how quiet it is underneath. I notice it most of the day now, wherever I am.\n\nI forgot to look for the heron.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-last': {
      subject: 'The last Almanac, for the present',
      body: 'Good morning from Riverside. This is the last number of the Almanac for the present. Mr. Pelham made me put in "for the present".\n\nThe list of who is living in which house is on the mill door. It is only as good as the last person to correct it. There is a pencil on a string. I put a question mark against my own name, and rubbed it out, and then I put it back.\n\nThe photograph of the squash has gone home to the Pelhams. Owen asked for it. He says it is the only one there is of all of them. It has left a pale square on the wall over my desk, and I cannot seem to sit underneath it.\n\nI always told you what I had seen from the footbridge, so I had better do it once more. The heron was not there. I stood at the middle from eight o\u2019clock and looked down, and I wanted to go in. I am not going to dress it up for you. I used to want a great many things, and this morning it was only that, and I wanted it more than I ever wanted any of the others.\n\nI came home, as you see. I had remembered that I have paper for one more sheet, and I am keeping it back in case there is something you have to be told. It is not much of a reason. I have been through the house, and it is the only one I can find.\n\nI shall be on the bridge again tomorrow at eight. I do not know what I shall see.\n\nBe kind to one another. I did mean it, every time.\nWinifred Oakes',
    },
    'newsletter-ward': {
      subject: 'What happened on the palliative ward',
      body: 'I cannot put a good morning on this one.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it and other nurses came to her screams.\n\nThe nurse was known all over this county adn you will notice her absence. She sat with a great many people so that they should not be by themselves at the end. She was one of if not the single kindest soul to set foot on here.\n\nI susually put something cheerful at the foot of these emails, out of habit. I had to take it out with my own hands this time around.\n\nFather Tom wants you to know Sacred Heart is open and will stay open for anyone who wants to sit there.\n\nBe kind to one another.\nWinifred Oakes, editor',
      ...ALMANAC,
    },
    'gideon-insurer': {
      subject: 'Insurer questionnaire',
      body: 'Harcourt Mutual have covered your warehouses since before my time and have never asked me anything except how to spell your name. This time I have had four pages.\n\nHow many men on each shift. How many a year ago. How many of those who dissappeared gave notice. Whether the foreman has been replaced.\n\nI rang to ask what was behind it and it seems claims had been bunching. Supposedly it was men failing to come in across three counties.\n\nI answered honestly. We have lost five from the night side and I know where two of them are.\n\nThe premium for the shift-covering clause will go up and my advise would be to pay it.\n\nBest,\nGideon',
      replies: [],
    },
    'gideon-renewal': {
      subject: 'Warehouses & men',
      body: 'Harcourt Mutual have stopped writing cover for anybody who employs people.\n\nI found a man who might. He lacks an office so I met him at the railway station. He would insure the real estate but not the shifts. So I have shut the second warehouse and put the nineteen who are left into the first. I\u2019m making sure they\u2019re paid each Friday, in cash and in flour to make sure they\u2019re not leaving and to keep the spirit up.\n\nDo not fret, you\u2019re still making good money. The book has never been better and your strategy is paying off.\n\nBest,\nGideon',
    },
  },
  ordinary: {
    'newsletter-local': {
      subject: 'The footbridge, a squash, and a missing dog',
      body: 'Good morning from Riverside, and what a morning!\n\nThe footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! Until it opens, do go round by the lock. It is ten minutes longer but there are ducks!\n\nThe Pelhams have brought in the photograph I begged them for and now it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.\n\nLost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove and, I am assured, a spring in his step.\n\nSeen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no fish, and everybody perfectly happy about it. I do not know what we have all done to be so lucky.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fair': {
      subject: 'The {fairYear} fair and a modest squash',
      body: 'Good morning from Riverside, and a beautiful one!\n\nThe results of the {fairYear} county fair are still pinned up outside the mill and I go that way on purpose so as to read them again.\n\nThe Pelhams entered a squash of nineteen pounds and were not placed. I never saw a family take it better. Mr. Pelham says that the forty-one pounder of the other year was a freak, nobody can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things. He took the hat off to me from right across the fairground. I was pleased all day.\n\nThe footbridge has its eleven new planks! They are paler than the others, and will weather to match in time, like anybody who marries into Riverside. I have stood on every one of them, individually, have tested resistance and the results are, as expected, satisfactory.\n\nSeen from the footbridge at eight: the heron, a good deal of mist and the splendor of a morning.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-fairground': {
      subject: 'What is on the fairground instead',
      body: 'Good morning from Riverside.\n\nIt has come to my attention that the mill is busier at midnight than it ever was when it ground flour. I ask only that you be sensible and wear something, by which I do not mean a coat. Mr. Dunmore keeps a basket by the till at the chemist\u2019s, you may help yourselves without a word to anyone.\n\nThe post office is having words with several of the town halls about protection as the postmen are being set upon more and more often. We all know exactly which boys it is, however I will not put their names here. I have known most of those boys since they were in prams. Please control your children.\n\nSeen from the footbridge at eight: the heron and stragglers leaving the mill.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-bridge': {
      subject: 'The footbridge is the only way over',
      body: 'Good morning from Riverside. Some of you tell me that you still like to see it written down.\n\nThe fairground has been given over to the county hospital until further notice.\n\nThere will be no county fair this year. Besides the ground being put to better use, the organizers wanted to let you know that there were almost no contributions this time around.\n\nSeen from the footbridge at eight: nothing.\n\nPLEASE DO NOT BLOCK THE FAIRGROUND LANE WITH PARKED CARS - LANE IS FOR AMBULANCES - YOU MIGHT BE KILLING SOMEONE\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
    'almanac-last': {
      subject: 'The last Almanac, for the present',
      body: 'Good mourning from Riverside.\n\nI always told you what I had seen from the footbridge, so I had to do it once more. I stood at the middle from eight o\u2019clock and looked down. I saw no fish, but an escape.\n\nWinifred Oakes',
    },
  },
  retitled: {
    'newsletter-local': {
      subject: 'Big Squash!',
      body: 'Good morning from Riverside, and what a morning!\n\nThe footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! Until it opens, do go round by the lock. It is ten minutes longer but there are ducks!\n\nThe Pelhams have brought in the photograph I begged them for and now it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.\n\nLost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove and, I am assured, a spring in his step.\n\nSeen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no fish, and everybody perfectly happy about it. I do not know what we have all done to be so lucky.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
};
