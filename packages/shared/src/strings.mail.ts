/**
 * The world's correspondence (05, ADR-045, ADR-048): the Riverside Almanac, the national news of the
 * ward, and the letters in which Gideon answers the state of the world, as opposed to the story letters
 * in `strings.ts`. Keyed by the sim's email id, then by the `copies` key the sim froze into the inbox
 * entry at delivery (`emails.ts`). Which copy is sent is the sim's
 * business; what it says is this file's.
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
  readonly replies?: readonly { readonly text: string; readonly effect: string }[];
}

const letter = (...paragraphs: readonly string[]): string => paragraphs.join('\n\n');

const ALMANAC = { from: 'The Riverside Almanac', addr: 'editor@riverside-almanac.com' } as const;
/** The national bulletin the player subscribes to: the sender and the footer of all its mail. */
const NEWS = {
  from: 'National News Bulletin',
  addr: 'newsletter@national-news-bulletin.com',
} as const;
const GIDEON = { from: 'Gideon Reyes', addr: 'g.reyes@reyes-stewardship.com' } as const;
const NEWS_FOOTER =
  'You are receiving this email because you are subscribed to the National News Bulletin. You can manage your subscription or unsubscribe at any time.';

export const worldMail = {
  // ── The county's own paper: Winifred Oakes, who reports what can be seen from the footbridge.
  // The numbers run from delight to despair, and a later one is never the lighter. Each says what was
  // seen from the footbridge at eight. ──
  'newsletter-local': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The footbridge, a squash, and a missing dog',
        body: letter(
          'Good morning from Riverside, and what a morning!',
          'The footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! Until it opens, do go round by the lock. It is ten minutes longer but there are ducks!',
          'The Pelhams have brought in the photograph I begged them for and now it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.',
          'Lost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove and, I am assured, a spring in his step.',
          'Seen from the footbridge at eight, the morning before they shut it: one heron, two anglers, no fish, and everybody perfectly happy about it. I do not know what we have all done to be so lucky.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
    },
  },
  'almanac-fair': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The {fairYear} fair and a modest squash',
        body: letter(
          'Good morning from Riverside, and a beautiful one!',
          'The results of the {fairYear} county fair are still pinned up outside the mill and I go that way on purpose so as to read them again.',
          'The Pelhams entered a squash of nineteen pounds and were not placed. I never saw a family take it better. Mr. Pelham says that the forty-one pounder of the other year was a freak, nobody can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things. He took the hat off to me from right across the fairground. I was pleased all day.',
          'The footbridge has its eleven new planks! They are paler than the others, and will weather to match in time, like anybody who marries into Riverside. I have stood on every one of them, individually, have tested resistance and the results are, as expected, satisfactory.',
          'Seen from the footbridge at eight: the heron, a good deal of mist and the splendor of a morning.',
          'Be kind to one another.\nWinifred Oakes, editor',
        ),
      },
    },
  },
  'almanac-fairground': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'What is on the fairground instead',
        body: letter(
          'Good morning from Riverside.',
          'It has come to my attention that the mill is busier at midnight than it ever was when it ground flour. I ask only that you be sensible and wear something, by which I do not mean a coat. Mr. Dunmore keeps a basket by the till at the chemist\u2019s, you may help yourselves without a word to anyone.',
          'The post office is having words with several of the town halls about protection as the postmen are being set upon more and more often. We all know exactly which boys it is, however I will not put their names here. I have known most of those boys since they were in prams. Please control your children.',
          'Seen from the footbridge at eight: the heron and stragglers leaving the mill.',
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
          'Good morning from Riverside. Some of you tell me that you still like to see it written down.',
          'The fairground has been given over to the county hospital until further notice.',
          'There will be no county fair this year. Besides the ground being put to better use, the organizers wanted to let you know that there were almost no contributions this time around.',
          'Seen from the footbridge at eight: nothing.',
          'PLEASE DO NOT BLOCK THE FAIRGROUND LANE WITH PARKED CARS - LANE IS FOR AMBULANCES - YOU MIGHT BE KILLING SOMEONE',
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
          'Good mourning from Riverside.',
          'I always told you what I had seen from the footbridge, so I had to do it once more. I stood at the middle from eight o\u2019clock and looked down. I saw no fish, but an escape.',
          'Winifred Oakes',
        ),
      },
    },
  },
  // The night on the ward is news to the whole country: the national bulletin's, and not the paper's own.
  'newsletter-ward': {
    ...NEWS,
    copies: {
      ordinary: {
        subject: 'Nurse and priest dead in hospital ward',
        body: letter(
          'NATIONAL NEWS BULLETIN',
          '{ward|when}, a nurse was strangled to death by a priest on the palliative ward of a county hospital. He then took his own life with a scalpel from a dressing trolley. Police are not looking for anyone else.',
          'The priest had been let onto the ward to sit with a dying man. A second patient, who cannot leave her bed, saw all of it. Staff were brought to the room by her screams.',
          'Investigators say there was no quarrel between the two that anyone knows of, and have given no motive. Neither has been named. The diocese confirmed that the priest was in good standing and declined to comment further.',
          'A colleague described the nurse as someone who "sat with people so that they would not be by themselves at the end". The local parish says its church will stay open.',
          'This is a developing story.',
          NEWS_FOOTER,
        ),
      },
    },
  },

  // ── The household ──
  'gideon-insurer': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'Insurer questionnaire',
        body: letter(
          'Harcourt Mutual have covered your warehouses since before my time and have never asked me anything except how to spell your name. This time I have had four pages.',
          'How many men on each shift. How many a year ago. How many of those who dissappeared gave notice. Whether the foreman has been replaced.',
          'I rang to ask what was behind it and it seems claims had been bunching. Supposedly it was men failing to come in across three counties.',
          'I answered honestly. We have lost five from the night side and I know where two of them are.',
          'The premium for the shift-covering clause will go up and my advise would be to pay it.',
          'Best,\nGideon',
        ),
      },
    },
    replies: [{ text: 'tough.', effect: 'No mechanical effect.' }],
  },
  'gideon-renewal': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'Warehouses & men',
        body: letter(
          'Harcourt Mutual have stopped writing cover for anybody who employs people.',
          "I found a business who might. I already aligned with them, long story short they would insure the real estate but not the shifts. So I have shut the second warehouse, moved operations and put the nineteen who are left into the first. I\u2019m making sure everyone's getting paid each Friday, in cash and flour to make sure they\u2019re not leaving and to keep the spirit up.",
          'Do not fret, you\u2019re still making good money. The book has never been better and our strategy is paying off.',
          'Best,\nGideon',
        ),
      },
    },
  },
} as const satisfies Record<string, WorldMail>;
