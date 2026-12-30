/**
 * Superseded wording of emails, kept word for word (ADR-044). Mail is history: an email delivered
 * before its text was rewritten must go on saying what it said. The v15 to v16 save migration marks
 * every email already delivered with the variant `v15`, and the renderer looks here first for those.
 *
 * Never send anything from this file and never edit it. When a shipped email's text is next rewritten,
 * give the old text a place here in the same way.
 */
import type { MailCopy } from './strings.mail.js';

/** The variant the migration gives to mail delivered before variants existed. */
export const ARCHIVED_VARIANT = 'v15';

export const mailArchive: Readonly<Record<string, MailCopy>> = {
  'newsletter-markets': {
    subject: 'The quiet money is in vice',
    body: 'Weekly note.\n\nThe sin trades lead the tape again: gaming, lending, and private leisure outpacing the broad market for a fifth straight week, with a cluster of privately held operators rumoured to be behind the move. Analysts cannot name the buyers; the flows are off exchange and patient.\n\nOur read: where appetite is the product, the cycle never turns. Positioned accordingly.',
  },
  'newsletter-class-action': {
    subject: 'Were you or a loved one harmed? You may be entitled to compensation',
    body: "Legal notice.\n\nOur firm is investigating a major processed and fast food operator for knowingly engineering its products to be over consumed, and for the downstream harm to its customers' health.\n\nIf you or someone you know suffered as a result, you may qualify to join a class action. No fee unless we recover. Time limits apply.",
  },
  'newsletter-health': {
    subject: 'Overdose deaths climb for the eleventh straight quarter',
    body: 'Public bulletin.\n\nThe county coroner reports another record quarter for fatal overdoses, concentrated in prescription sedatives and pain medication. Officials note that a small number of high volume clinics and pharmacies sit far outside the normal range, but name no parties pending review.\n\nFamilies are urged to secure medication and to seek help. Resources are listed below.',
  },
  'newsletter-local': {
    subject: 'Fair results, a record squash, and a note on the footbridge',
    body: 'This week: congratulations to the Pelham family, whose squash took first at the county fair at a frankly alarming forty one pounds. The relay team placed third at regionals; well run, all.\n\nThe footbridge by the mill is closed for repair through the month, so plan the long way round. Lost: a grey terrier answering to Biscuit, last seen near the canal.\n\nBe kind to one another.',
  },
  'newsletter-broker': {
    subject: 'Off market, discreet, yours first',
    body: 'A mutual acquaintance suggested you appreciate opportunity that others find distasteful. A private nightlife and adult entertainment group one county over is quietly distressed; the family wants out fast and clean, no press.\n\nThe figures are better than they have any right to be, for a buyer who is not squeamish about the trade. I show this to three people. You are the first.\n\nSay the word.',
  },
  'newsletter-outrage': {
    subject: 'The internet has decided. Again.',
    body: "Today's cycle: a daytime personality's old footage resurfaced, the pile on hit critical mass by lunch, three sponsors fled by dinner, and a tearful apology video is already past four million views.\n\nBy tomorrow no one will remember the cause, only the appetite for the next one. The outrage machine is the only thing in this country that never sleeps, and business has never been better for the people who feed it.",
  },
  'newsletter-charity': {
    subject: 'A warm coat is a small thing. To a child it is everything.',
    body: 'Winter is coming early this year, and our coat drive is short by two hundred. For the price of a coffee you can keep a child warm on the walk to school.\n\nWe are a small fund, and every gift reaches a child in the county directly. Thank you for caring. However you can help, it matters.',
  },
  'newsletter-wealth': {
    subject: 'For clients who prefer not to be seen',
    body: 'This month: why visible wealth is a liability, and how our clients structure theirs to be neither here nor there. We do not advertise, we do not appear in rankings, and our best clients like it that way.\n\nIf your affairs have grown complicated enough to need this letter, you already know who to call. Discretion is the only product worth paying for.',
  },
  'newsletter-crime': {
    subject: 'Violent incidents up sharply; a quiet boom in the trade behind them',
    body: 'Morning wire.\n\nReported assaults and weapons seizures are up across the county for the third month running, and a regional fight promotion is under scrutiny after a death in the cage. Off the record, two distributors are doing the best business of their careers and saying nothing about it.\n\nOur editorial asks the question no one wants asked: who profits when a place turns mean?',
  },
  'newsletter-attention': {
    subject: 'We cannot put it down (and neither can you)',
    body: 'The numbers are in and they are obscene: average daily watch time crossed five hours this quarter, a new record, with one platform quietly capturing most of the gain.\n\nDesigners call it engagement. Everyone else calls it not being able to stop. Whatever you call it, a great many people did very little else this week, and someone made a fortune from exactly that.',
  },
  'newsletter-discipline': {
    subject: 'Comfort is the enemy. Day 47.',
    body: 'Most men are asleep at the wheel of their own lives. Not you, because you opened this.\n\nThe clinics are full of men finally optimising, the schools are full of men finally grinding, and the ones who laugh at us are the ones we left behind. Pain is just weakness leaving.\n\nReply ASCEND to lock in next quarter at the founder rate.',
  },
  'newsletter-seismic': {
    subject: 'Tremor swarm with no mapped fault, and a second cluster abroad',
    body: 'Volunteer bulletin.\n\nOur sensors logged a small swarm of micro tremors under the county this month, none above 2.1 on the Richter scale, all from a point with no fault on any map we hold. Odder still, a colleague in Spain reports a near identical swarm under no fault either, the two clusters keeping a strange sort of time with one another.\n\nProbably instrument error at both ends. Probably. We will keep watching.',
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
};
