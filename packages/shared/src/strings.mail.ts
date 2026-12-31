/**
 * The world's correspondence (05, ADR-045, ADR-046): the Riverside Almanac, and the letters in which
 * Gideon answers the state of the world, as opposed to the story letters in `strings.ts`. Keyed by the
 * sim's email id, then by the `copies` key the sim froze into the inbox entry at delivery (the
 * newsletters in `emails.ts`, the bulletins in `bulletins.ts`). Which copy is sent is the sim's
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
}

const letter = (...paragraphs: readonly string[]): string => paragraphs.join('\n\n');

const ALMANAC = { from: 'The Riverside Almanac', addr: 'editor@riverside-almanac.com' } as const;
const GIDEON = { from: 'Gideon Reyes', addr: 'g.reyes@reyes-stewardship.com' } as const;

export const worldMail = {
  // ── The county's own paper: Winifred Oakes, who reports what can be seen from the footbridge.
  // The numbers run from delight to despair, and a later one is never the lighter. The heron, the
  // eleven planks, the squash and the Pelhams come back each time, altered. ──
  'newsletter-local': {
    ...ALMANAC,
    copies: {
      ordinary: {
        subject: 'The footbridge, a squash, and a missing dog',
        body: letter(
          'Good morning from Riverside, and what a morning!',
          'The footbridge by the mill is shut, and hooray for that, because it is getting eleven brand new planks! I have counted them twice, for the pleasure of it. Until it opens, do go round by the lock. It is ten minutes longer, and there are ducks.',
          'The Pelhams have brought in the photograph I begged them for, and it hangs over my desk, where I can beam at it: forty-one pounds of squash, first prize at the 2013 fair, with young Owen Pelham standing behind it so that only his hat shows. Forty-one pounds! I have told the postman. I have told him twice.',
          'Lost: Biscuit, a grey terrier, last seen by the canal with somebody\u2019s glove and, I am assured, a spring in his step. He answers to his name when it suits him, and which of us does not?',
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
        subject: 'The {fairYear} fair, and a modest squash',
        body: letter(
          'Good morning from Riverside, and a beautiful one!',
          'The results of the {fairYear} county fair are still pinned up outside the mill, and I go that way on purpose so as to read them again.',
          'The Pelhams entered a squash of nineteen pounds and were not placed, and I never saw a family take it better. Mr. Pelham says that the forty-one pounder of 2013 was a freak, and that nobody can be expected to live up to a vegetable. Owen, of whom you could see only the hat in that photograph, can now be seen over the top of most things. He took the hat off to me from right across the fairground. I was pleased all day.',
          'The footbridge has its eleven new planks! They are paler than the others, and will come down to match in time, like anybody who marries into Riverside. I have stood on every one of them. I recommend the sixth.',
          'Biscuit is no longer lost, strictly speaking. The lock-keeper\u2019s wife has him. She says he is on loan. He has a cushion.',
          'Seen from the footbridge at eight: the heron, a good deal of mist, and then the sun, all at once, as if somebody had just thought of it. I clapped. There was nobody about.',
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
          'The fairground has been given over to the county hospital until further notice. The produce tent is up, the long one, where the Pelhams took first prize in 2013. There are forty beds in it. You give your name at the judges\u2019 table.',
          'Mr. Pelham has lent the big scales. They were wanted for working out doses. He asked me if I remembered where the needle went to, the year of the squash. I did. Neither of us could think how to go on from there.',
          'There will be no county fair until the ground is given back. Entry money already paid is in a tin in my desk. You may come for yours, or you may tell me to give the tin to the nurses. So far everybody has told me to give it to the nurses, and nobody has said it in fewer than ten minutes. Please do come. I have got into the way of listening for the door.',
          'Visiting is from two until three. It used to be until six. There is one sister for the ward and the tent together, and she has to sleep. I am told that one ought to.',
          'Leave the car at the mill, please, and walk over the footbridge. The lane is for the ambulances. I counted the eleven new planks again this morning. It used to cheer me up.',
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
          'The county has closed the road bridge below the lock. The man who used to inspect it has not been replaced, and nobody else is willing to put his name to it. That leaves the footbridge by the mill.',
          'Until ten in the morning it is for bread and medicines going across to the hospital side. After ten it is for the rest of us. Anybody bringing someone home may cross at any hour, and you will not be asked to wait.',
          'Owen Pelham has hung lamps along the rail and goes round them at dusk with a can. If you have paraffin, leave it at the mill. On Sunday he found me out at the middle, after dark, and asked if I had lost something. I said that I was counting the new planks. He is a polite boy. He did not say that there are eleven, and that I had been there an hour. There is an extra lamp at the middle now.',
          'I have walked over this bridge at eight every morning for longer than some of you have been alive, and in all that time I only ever looked at what was on the water. I had not noticed how quiet it is underneath. I notice it most of the day now, wherever I am.',
          'I forgot to look for the heron.',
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
          'Good morning from Riverside. This is the last number of the Almanac for the present. Mr. Pelham made me put in "for the present".',
          'The list of who is living in which house is on the mill door. It is only as good as the last person to correct it. There is a pencil on a string. I put a question mark against my own name, and rubbed it out, and then I put it back.',
          'The photograph of the squash has gone home to the Pelhams. Owen asked for it. He says it is the only one there is of all of them. It has left a pale square on the wall over my desk, and I cannot seem to sit underneath it.',
          'I always told you what I had seen from the footbridge, so I had better do it once more. The heron was not there. I stood at the middle from eight o\u2019clock and looked down, and I wanted to go in. I am not going to dress it up for you. I used to want a great many things, and this morning it was only that, and I wanted it more than I ever wanted any of the others.',
          'I came home, as you see. I had remembered that I have paper for one more sheet, and I am keeping it back in case there is something you have to be told. It is not much of a reason. I have been through the house, and it is the only one I can find.',
          'I shall be on the bridge again tomorrow at eight. I do not know what I shall see.',
          'Be kind to one another. I did mean it, every time.\nWinifred Oakes',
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
          'I cannot put a good morning on this one.',
          '{ward|when}, on the palliative ward of the county hospital, a nurse was strangled by a priest who had come to sit with a dying man. He then took a scalpel from the dressing trolley and cut his own throat. A patient who cannot leave her bed saw all of it and other nurses came to her screams.',
          'The nurse was known all over this county and you will notice her absence. She sat with a great many people so that they should not be by themselves at the end. She was one of the kindest souls, if not the single kindest, to set foot here.',
          'I usually put something cheerful at the foot of these emails, out of habit. I had to take it out with my own hands this time around.',
          'Father Tom wants you to know Sacred Heart is open and will stay open for anyone who wants to sit there.',
          'Be kind to one another.\nWinifred Oakes, editor',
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
          'How many men on each shift. How many a year ago. How many of those who disappeared gave notice. Whether the foreman has been replaced.',
          'I rang to ask what was behind it and it seems claims had been bunching. Supposedly it was men failing to come in across three counties.',
          'I answered honestly. We have lost five from the night side and I know where two of them are.',
          'The premium for the shift-covering clause will go up and my advice would be to pay it.',
          'Best,\nGideon',
        ),
      },
    },
  },
  'gideon-renewal': {
    ...GIDEON,
    copies: {
      ordinary: {
        subject: 'Warehouses & men',
        body: letter(
          'Harcourt Mutual have stopped writing cover for anybody who employs people.',
          'I found a man who might. He lacks an office so I met him at the railway station. He would insure the real estate but not the shifts. So I have shut the second warehouse and put the nineteen who are left into the first. I\u2019m making sure they\u2019re paid each Friday, in cash and in flour to make sure they\u2019re not leaving and to keep the spirit up.',
          'Do not fret, you\u2019re still making good money. The book has never been better and your strategy is paying off.',
          'Best,\nGideon',
        ),
      },
    },
  },
} as const satisfies Record<string, WorldMail>;
