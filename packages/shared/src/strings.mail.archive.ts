/**
 * Superseded wording of emails, kept word for word (ADR-044, ADR-046). Mail is history: an email
 * delivered before its text was rewritten must go on saying what it said. The save migration that
 * comes with a rewrite marks every affected email already delivered with a variant of this file, and
 * the renderer looks here first:
 *
 *   - `v15`: delivered before copies existed (the v15 to v16 migration).
 *   - `v16`, or `v16-` and the copy it was sent in: delivered before the inbox was cut down and
 *     rewritten (the v16 to v17 migration).
 *
 * Never send anything from this file and never edit it. When a shipped email's text is next rewritten,
 * give the old text a variant of its own here in the same way. An email that is retired outright
 * leaves the inbox in its migration instead, and keeps no text.
 */
import type { MailCopy } from './strings.mail.js';

/** Superseded text by the variant that marks it, then by email id. */
export const mailArchive: Readonly<
  Record<string, Readonly<Record<string, MailCopy | undefined>> | undefined>
> = {
  v15: {
    'newsletter-local': {
      subject: 'Fair results, a record squash, and a note on the footbridge',
      body: 'This week: congratulations to the Pelham family, whose squash took first at the county fair at a frankly alarming forty one pounds. The relay team placed third at regionals; well run, all.\n\nThe footbridge by the mill is closed for repair through the month, so plan the long way round. Lost: a grey terrier answering to Biscuit, last seen near the canal.\n\nBe kind to one another.',
    },
    'newsletter-ward': {
      subject: 'A terrible night on the hospital ward',
      body: 'We do not print news like this, and we wish we did not have to now.\n\nLate last night, on the palliative ward of the county hospital, a nurse was found strangled by a priest who had come to sit with a dying man. He then opened his own throat with a scalpel from the dressing trolley. A patient too weak to leave her bed saw all of it.\n\nPolice say there was no quarrel between them that anyone knows of.\n\nThe nurse was very active in the community and known for helping people in need. There will be a vigil at Sacred Heart on Sunday.\n\nBe kind to one another.',
    },
    'fr-tom-2': {
      subject: 'Bless you, and pay the whispers no mind',
      body: 'Bless you, truly. The gift came through and it has already done real good: the boiler in the old chapel is finally fit to replace, the pantry shelves are full for the first time since spring, and the after school room has a roof that no longer weeps when it rains. I will make the obligatory joke about your accountant loving the write off, and then I will tell you it was a joke, because I know why you really give.\n\nI will be honest with you, since we are friends: I have heard the whispers, the ugly ones, that you have a hand in unsavoury trades. I do not believe a word of it. Men who climb as high as you do always draw the small and the envious, who would rather pull a good man into the mud than look at their own feet. Pay them no mind.\n\nYou have a friend in me.\n\nFr. Tom',
    },
    'fr-stahl-2': {
      subject: 'I have stood in the street and watched it',
      body: 'God forgive me, I did not want to believe it of any living soul, and now I have stood in the street and watched it and I cannot unsee it. This is you. The madness loose in this city tonight, the appetite in every gutter, all of it pours from one source, and I know its name and its address.\n\nI am done building a quiet case. I am gathering everyone who will listen, with everything I have, and we are coming for the thing you have made of yourself. I will not stop.\n\nAnd though it will do no good, I pray for your soul, because someone must.\n\nStahl',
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
    },
    'fausto-3': {
      subject: 'You will tell me how you do it',
      body: 'Since you will not take what I held out to you, you will hand me something in its place instead. I have watched you closely: the vanishings, the fortune sunk into the ground and risen again, and your cycles turning over in a fraction of the time any inheritance on earth permits. No bloodline moves that quickly.\n\nYou hold an instrument and I have decided that I will know what it is. So you will tell me by what means you descend, and you will not make me ask a third time.\n\nOnly your cleverness has purchased this much patience. But a king does not suffer a servant to keep a locked room in his own house. Every silence now adds to what you owe me. You will give me the means of your descent.\n\nFausto',
    },
    'reuben-1': {
      subject: 'about your bottom room what i built',
      body: "Know what, I done your bottom room, the one with the black shiny floor and them white posts. All this time I kept me mouth shut, but the thing down there won't leave me be. There was a funny old stone set in that floor, sir, and the cuts on it weren't like no stone I ever cut in me life. At night that shape comes back in me head, bits of it I shouldn't even be able to mind. Believe me, I ain't a soft sort of man, I lay brick and I sleep sound, mostly. A pull comes off that stone, a sideways sort of feeling, like the floor's been tipped up the wrong way. Strange dreams ever since, same room every time, going down and down and never back up. I only write cos I reckon you, of all folk, might know what got put in your house. Sorry to bother a big busy man, write us back if any of this means owt to you, and pardon a daft old mason for fretting.\nReuben Marsh",
    },
    'reuben-2': {
      subject: 'i touched it and im sorry i had to tell someone',
      body: "Ok, I'll just say it, I put me bare hand flat on the stone to feel the cut of them carvings. Before that day I never once dreamed the same thing twice, and now I dream the one room every single night. Something's down there and it's awake and it waits, and it counts, sir, counts and counts. I can't put the dreams down in a letter proper, the words just slide off them like water off a slate. Down is the only way they ever go, always down, the steps wore smooth on the going-down side. I started writing on the wall under me wallpaper at home, and don't ask me why cos I can't stop. A black slab, smooth like a still pond, and a man stood up on top of it what I reckon is you. Never mind a daft old man's nerves, just tell me, did you stick a dark thing under your house?\nReuben Marsh",
    },
    'reuben-3': {
      subject: 'theres others, i been mapping it',
      body: "I been at this with pins and a big map and I'm not mad, whatever you lot think. There's others like you, sir, bad spots I call them, places the wrong feeling pours out of, and I found two more besides your house. One of them sits over in Spain, a proper powerful fella by the size of him, near as strong on me readings as you are, near enough that I felt him before I ever found him on the paper. Did you know the biggest shake there ever was happened over in Chile, donkey's years back, and they reckon the ground down there still ain't sat quiet even now. Soft ground shakes worse than hard ground, see, me old foreman learnt me that, a soft patch rings like a hit bucket while the hard stuff barely passes it on. I could go on about this for hours, and me wife, God rest her, used to let me. Anyhow. That Spanish one is the only other I'd put near as strong as you, and I thought you ought to know you ain't the only door left stood open.\nReuben Marsh",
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
    'almanac-fair': {
      subject: 'What is on the fairground instead',
      body: 'Good morning from Riverside.\n\nThe fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2014. There are forty beds in it. You give your name at the judges\u2019 table.\n\nMr. Pelham has lent the big scales. They were wanted for working out doses.\n\nThere will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. I do not mind. Come and tell me.\n\nVisiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep.\n\nLeave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v16-delayed': {
    'newsletter-ward': {
      subject: 'The palliative ward: a full account',
      body: 'Some of you have been away, and have heard this in pieces, or wrongly. I would sooner you had it from me.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient too weak to leave her bed saw all of it, and called out until somebody came.\n\nThe police found no quarrel between them, then or since. The families have asked me not to print the names, and I have not. Everybody here knows hers.\n\nThe nurse was buried from Sacred Heart. People stood in the road because the church was full. The parish has kept a chair for her at the back, which was where she sat, near the door, in case she was sent for.\n\nPlease do not ask the patient about it. She has told it once.\n\nBe kind to one another.\nWinifred Oakes, editor',
    },
  },
  'v16-notice': {
    'newsletter-ward': {
      subject: 'The sheet I kept back',
      body: 'The Almanac has ceased, but I said I would keep paper for one more sheet in case there was something you had to be told. This is it.\n\n{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it.\n\nSuch police as there are know of no quarrel between them. I will not print the names. Most of you will know hers, because most of you have had her in the house.\n\nSacred Heart has a lamp lit for the nurse, and the door is on the latch.\n\nI have no more paper. Be kind to one another.\nWinifred Oakes',
    },
  },
};
