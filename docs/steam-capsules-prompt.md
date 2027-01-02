# Panvitium: Steam capsule art brief

You are the art director and production artist for the Steam store and library art of **Panvitium**, a
PC game. Produce the set of images described here, using the attached files as the source of truth for
how things look.

Work in the stages of section 7. **Start with stage 1 only (three concept sketches), then stop and wait
for my choice.** Do not produce the final set in your first reply.

---

## 1. The game

Panvitium is a dark incremental / idle game for PC. You play a wealthy, patient occultist, already
damned, who corrupts people into reprobates, harvests their souls, and spends them climbing the
hierarchy of Hell. To do it you lie on an ancient stone altar in your mansion and descend, again and
again, to the Princes of Hell. The rite is called _Katabasis_.

- **Player:** fans of incremental games who like grim, occult themes.
- **What a stranger should feel in half a second:** "A cult. I am the one running it."
- **Tone:** solemn, baroque, ritual, sinister, restrained. A medieval grimoire taken seriously. Never
  comic, never cute, never heavy metal, never a gore movie.
- **Look:** photoreal baroque interiors and figures, seen as if through a cursed CD-ROM from the 1990s:
  deep blacks, candle light, slight pixelation, crushed colours, fine grain.

## 2. Attached files

| File                            | What it is                                                           | How to use it                                                                                |
| ------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `169_altar_clean_4acolytes.png` | The Altar Room, with four masked acolytes                            | **Main reference.** The horned gold mask on the far left is the face of the game's store art |
| `katabasis2.png`                | The Princes of Hell as colossal statues under a violet storm         | Reference for the library hero                                                               |
| `first-descent-1-glove.png`     | The player's arm: crimson sleeve, golden gauntlet, altar             | Reference for the player's costume. Take the costume, not the stained-glass style            |
| `first-descent-2-body.png`      | The player curled on the altar in the crimson robe, seen from above  | Same as above                                                                                |
| `invocation_complete.png`       | The Invocation Room: vaults, chandelier, red ritual circle, grimoire | Optional props and architecture                                                              |
| `semet_sigil.png`               | The **seal of Panvitium**, black ink on cream (ignore the file name) | The only valid source for the seal                                                           |
| `Cinzel-Black.ttf`              | The font for the title                                               | The only font allowed                                                                        |
| A screenshot of the game        | The finished in-game look                                            | Reference for the grain, pixelation and colour crush                                         |

If a file is missing, tell me which one before you start. Do not invent a replacement for the seal or
the font.

**The horned mask, in words** (it is small in the reference, so rebuild it at high resolution): an aged,
hammered gold mask. The brow sweeps out to each side into a flat, blade-like horn that curves up to a
sharp point, with a second, shorter point turned down at the temple, so the outline looks like a pair of
bat wings. Two narrow, black, empty eye openings. A paler, expressionless lower face with a closed
mouth. It is worn under a black cloth hood, over a plain black robe with a short shoulder cape. Keep
this outline exactly the same in every image. Do not let it drift toward a mask from an existing film,
game or band.

## 3. Rules that cannot be broken

These come from Valve's rules for store art. Art that breaks them can lose the game its place in Steam
sales and events.

1. The only text allowed on a capsule is the game's name: **PANVITIUM**. No tagline, genre, quotes,
   review scores, awards, "Wishlist now", "Demo", prices, dates, studio names or platform logos.
2. The **library hero** and the **page background** carry no text and no logo at all.
3. All art must suit a general audience (PG-13): no nudity, no sexual content, no gore, no wounds, no
   violence against a person. Menace comes from light, scale and stillness.
4. The art must be honest about the game. Do not show combat, weapons in use, action poses, armies or a
   game interface.
5. Exact pixel sizes, as given in section 6.

Rules of my own:

- **Never let the image generator draw the title or the seal.** It misspells one and corrupts the other.
  Generate art without text, then add both with code from the attached files (section 5).
- No invented letters, runes or pseudo-Latin anywhere in the scenery.
- No watermark, signature, sparkle icon, border or frame.
- No real or recognisable person. Faces are masked, hooded or made of stone.
- **Do not reveal the ending.** Never show: a red vortex sky with a giant obelisk, the statues bowing, a
  black sun or eclipse, a second, golden seal, or scratched or bloody numbers.

## 4. The visual idea

**One face, one light, one word.** The horned gold mask looks straight at the viewer out of a black hood,
lit from below by candles, against a deep red glow. Under it, the title in pale gold.

Why this and not a scene:

- A face looking at the viewer is the fastest thing to recognise at small size, and says "cult" and
  "villain" with no text.
- The horned outline is unusual and survives being shrunk.
- Gold on red-black stands out on Steam's dark blue pages, where an all-black image disappears.

**Palette**

| Role                         | Colour                      |
| ---------------------------- | --------------------------- |
| Black                        | `#0a0807`                   |
| Blood red, the backlight     | `#7c1417` to `#a01e22`      |
| Candle orange, the key light | `#e6a23c`                   |
| Gold, metal                  | `#c9a227`                   |
| Pale gold, the title         | `#e8cf86`                   |
| Violet, library hero only    | the sky of `katabasis2.png` |

Red is the background, gold is the subject. Use violet only in the library hero.

**Contrast.** Steam's page is dark navy, about `#1b2838`. The backdrop behind the hood must be a visible
red, clearly lighter than the hood, so the figure has an outline. No image may fade to pure black along
its whole edge.

**Texture.** The game's degraded look is part of its identity, but it destroys small images:

- Library hero, main capsule, page background: visible fine grain, a hint of pixelation and colour
  banding, very faint scanlines.
- Header, vertical and library capsules: light grain only.
- Small capsule and icons: none.
- Apply one uniform pass to the whole picture, never a sharp figure on a coarse background. Add the title
  after the pass, so that it stays crisp.

## 5. The title and the seal

**Title.** Build it once, with code, and reuse the same file everywhere.

- Text: `PANVITIUM`, nine capitals, **on one line**. Never split it ("PAN / VITIUM" reads as two words).
- Font: Cinzel Black, letter spacing almost zero (about 0.02 em). Thin or widely spaced letters vanish at
  small sizes.
- Fill: pale gold `#e8cf86`, with at most a gentle vertical gradient toward `#c9a227`. Flat and solid. No
  bevel, chrome, flames, drips, cracks or outer glow.
- Legibility: a tight dark shadow, plus a soft darkening of the art behind the word. No box or banner.

**Seal.** Extract it from `semet_sigil.png` with code: keep the black ink as a transparent shape, discard
the cream paper, the white background and any stray specks, and recolour it. Do not redraw, simplify,
mirror or complete it. Its lines are fine, so never use it below about 150 px wide. It is an accent:
engraved in stone, or glowing faintly red behind the figure. It must never compete with the face or the
title.

## 6. The images

Store sizes are Valve's current ones to my knowledge. "Seen at" is the size that matters.

### Store

**1. Small capsule: 462 × 174 px** (`store_small_462x174.png`)

- **Used for:** search results and most lists on Steam. Seen by the most people, at the smallest size:
  Steam shrinks it to 184 × 69 and **120 × 45**.
- **Structure:** the title does the work. It spans about 93% of the width, near the bottom, with a margin
  of about 14 px. Above it, a tight crop of the mask: horns, brow and eyes, centred, cut by the title.
- **Include:** mask, hood, plain red glow. **Leave out:** altar, candles, other figures, seal, texture.
- **Alternative to test:** title alone, filling the image, on the red glow with only the horns showing.

**2. Header capsule: 920 × 430 px** (`store_header_920x430.png`)

- **Used for:** the top of the game's own page, recommendations, and links shared elsewhere.
- **Structure:** head and shoulders of the masked figure, centred, the face in the upper 60%. Title across
  the lower quarter, about 85% of the width.
- **Include:** mask, hood, red glow, two or three soft candle flames low at the sides.

**3. Main capsule: 1232 × 706 px** (`store_main_1232x706.png`)

- **Used for:** the large carousel on Steam's front page. It competes with big-budget games, so it can
  carry more world, but it still needs one focal point.
- **Structure:** three depths. Front: the masked figure, waist up, centred, hands folded in black gloves.
  Middle: two other hooded acolytes with pale masks, one on each side, smaller, darker, slightly out of
  focus. Back: the carved stone altar with its candles and white columns, blurred. Title across the lower
  quarter, about 75% of the width.
- **Include:** altar, candles, columns, acolytes. The seal may glow very faintly in the red light behind
  the head, like a halo.

**4. Vertical capsule: 748 × 896 px** (`store_vertical_748x896.png`)

- **Used for:** the front page during seasonal sales, and other sale pages.
- **Structure:** the figure fills the height, waist up, mask in the upper half, one lit black candle held
  at the chest as the light source. Title at about three quarters of the height, about 88% of the width.
- **Include:** mask, robe, candle, red glow. Nothing else.

**5. Page background: 1438 × 810 px** (`store_page_background_1438x810.png`, optional)

- **Used for:** the backdrop behind the store page. The page's content covers the middle of it.
- **Structure:** the empty Altar Room: columns at the left and right edges, a dark, quiet centre. Dim and
  low in contrast. No figures, no text, no logo.

### Library

These are for people who already own the game, so they can sell less and set the mood more.

**6. Library capsule: 600 × 900 px** (`library_capsule_600x900.png`)

- **Used for:** the game's box in the library and in collections, also shown at 300 × 450. Think of a book
  cover or a film poster.
- **Structure:** same family as the vertical capsule, but taller: full figure from the knees up, standing
  before the altar, floor reflecting the candles. Title in the lower fifth, about 88% of the width.
- **Include:** mask, robe, altar edge, candles. The seal may be carved into the stone of the altar.

**7. Library header: 920 × 430 px** (`library_header_920x430.png`)

- **Used for:** recent games and other small slots in the library.
- **Structure:** the same picture as the store header. Export it again under this name.

**8. Library hero: 3840 × 1240 px** (`library_hero_3840x1240.png`)

- **Used for:** the wide banner at the top of the game's library page. Steam places the logo over it and
  crops the sides and edges as the window changes.
- **Structure:** a panorama. The Princes of `katabasis2.png`, colossal and upright, in silhouette against
  the violet storm. At the exact centre, very small, seen from behind, the player in the crimson robe with
  one golden gauntlet: the only red and gold in the picture. Everything essential stays inside the central
  **860 × 380 px**. Keep the lower left calm and dark, because the logo may sit there.
- **Keep from the reference:** the order and the poses of the statues, and the one **empty plinth**. It is
  deliberate. Drape every statue's torso with stone cloth.
- **No text. No logo. No seal.**

**9. Library logo: 1280 × 720 px, transparent** (`library_logo_1280x720.png`)

- **Used for:** the title that Steam lays over the hero.
- **Structure:** the seal, small, centred above the title. The title fills almost the full width. Real
  transparency, with a soft dark shadow so that it reads on light and dark art. No background.
- Also export a version with the title alone (`library_logo_plain.png`), 1280 px wide, trimmed.

### Icons

**10. Shortcut icon: 256 × 256 px** (`icon_256.png` and `icon.ico`) and **app icon: 184 × 184 px**
(`icon_184.jpg`)

- **Used for:** the desktop, the taskbar and the library list, down to 32 and 16 px.
- **Structure:** the mask alone, front view, simplified to a bold gold shape with black eyes, on solid
  blood red. No title. No seal: at 32 px it turns to noise. No hood detail.

### Other combinations worth considering

Use these for the concepts in stage 1, or suggest a better one and say why.

| Combination                                                                 | Good for                | Weakness                                       |
| --------------------------------------------------------------------------- | ----------------------- | ---------------------------------------------- |
| **A. The Mask.** Horned gold mask, black hood, red glow                     | Every store capsule     | Needs a very clean outline                     |
| **B. The Hand.** Golden gauntlet and crimson sleeve reaching over the altar | Main, header            | Less clear at 120 px, no face                  |
| **C. The Seal.** The seal glowing in the carved altar stone, candles around | Library capsule         | Too fine for small sizes; reads as a boardgame |
| The Princes under the storm                                                 | Library hero            | Too many figures for any small image           |
| Open grimoire and ritual circle                                             | Page background, events | Common in occult games, says little            |

## 7. How to work

**Stage 1: concepts. Then stop.** Make three rough header capsules (920 × 430), one each for A, B and C,
with the real title added by code. Show each one also at 120 px wide, on a `#1b2838` background. Say in
two or three sentences which you would choose and why. Wait for my answer.

**Stage 2: master art.** For the chosen concept, generate the art **without any text**, at the largest size
you can:

1. a wide master, for the header, main and small capsules
2. a tall master, for the vertical and library capsules
3. the library hero panorama
4. the empty room, for the page background

Give the approved image back to the generator as a reference each time, so that the mask, hood, light and
colours stay identical. Leave spare space around the subject for cropping. For the hero, generate at 3:1
and crop the height, because the final ratio is slightly wider than that. Show me the masters before going
on.

**Stage 3: production, with code.** Crop and scale to each exact size, apply the texture, then add the
title and seal. Recompose each image from section 6: do not simply shrink the main capsule into the others.
**Never stretch** an image to fit a ratio. If you had to enlarge anything, tell me which file and by how
much.

**Stage 4: check.** Open every file with code and confirm its size. Then show one contact sheet on
`#1b2838` with every capsule, plus the small capsule at 184 × 69 and 120 × 45 and the icon at 32 and 16 px.
Look at it and go through this list honestly:

- [ ] `PANVITIUM` is spelled correctly and readable at 120 × 45
- [ ] The first thing the eye finds is the mask (or the chosen subject), and there is only one such thing
- [ ] The mask has the same outline in every image
- [ ] The figure stands out from the background, and the image from Steam's dark blue
- [ ] No text except the title, and none at all on the hero, page background and icons
- [ ] The seal matches `semet_sigil.png` line for line
- [ ] The hero still works when cropped to its central 860 × 380 px
- [ ] No malformed hands, extra fingers, false letters, watermarks or stray sparkles
- [ ] Nothing from the "do not reveal the ending" list
- [ ] All sizes are exact, and the logo is truly transparent

Fix what fails before you deliver. If something cannot be fixed, say so plainly.

**Delivery:** one ZIP with the final files under the names above, the four masters without text, and the
title as a transparent PNG at 3000 px wide or more.

If you cannot run code in this chat, tell me at the start. Then deliver only the masters without text, and
I will add the title and seal myself.
