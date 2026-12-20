# Café Frog

A tiny pixel café that asks one question. Sparrow and frog talk her through it, game-style:
tap to continue, pick an answer, and (if it's a yes) she gets a coffee ticket, approved by frog,
that she can send straight back to you.

## Run it

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/
```

## Change the words

Everything anyone reads is in **`src/content/story.ts`**: the conversation (in order), the
choices, the "when" options, the ticket, the share text and the little surprises.
`src/config.ts` holds the ticket number, the "where" line and the image file name.

## How her answer reaches you

No forms, no backend. On a yes, **Send it back** opens her phone's share sheet with the ticket
image and a line of text ("Yes to coffee. A weekend morning."), so it arrives in whatever chat
she picks. Where sharing isn't available (most desktops), the image downloads and the text is
copied. On a no, **Let them know** shares a kind one-liner the same way.

## Little things it does

- **Loading screen.** "Brewing…" with a pixel bar and a random tip (tips are in `TIPS`).
- **Shutter.** The café opens closed; tapping the bell rolls the shutter up.
- **Her local time.** The window shows morning, day, evening or night from her clock, with
  stars and a moon at night, a lamp glow in the evening, and snow from December to February.
  At night sparrow adds one extra line (`night: true` in the story).
- **Waiting.** After 20 seconds without a tap, sparrow dozes off (Z) and frog polishes a cup.
  The next tap wakes them up (sparrow startles) and doesn't move the conversation on.
- **Celebrate.** On a yes, frog flips the sign to "Reserved / for you" and sparrow has a fifth coffee.
- **Remember.** Her answer is saved in her browser (localStorage, on her device only). When she
  comes back, the café greets her: a yes can see the ticket again; a no is welcome to ask again or
  just visit. To reset, clear the `cafe-frog` key in her browser storage.
- **End credits.** "Roll the credits" plays a credits roll (tap to skip, Esc to close). Text is
  in `CREDITS` and `CREDITS_END`.

## The pixel art

All art is code: text grids in **`src/pixel/art.ts`** (one character = one pixel), drawn as one
crisp SVG and redrawn at 8 frames a second. The same functions draw the first frame on the server
and the ticket image on a canvas, so all three always match. The scene is 64 × 44 pixels and is
scaled by whole numbers so pixels stay square. Moves are at most 2 pixels; with reduced motion
everything holds still and text appears at once.

## Deploy

- **GitHub Pages:** the workflow in `.github/workflows/static.yml` builds and deploys on push
  to `main` (enable Pages → Source: GitHub Actions). It sets the sub-path for you.
- **Vercel / Netlify:** import the repo; build `npm run build`, output `dist`.

## Files

```
src/content/story.ts     every word
src/config.ts            ticket number, where, file name
src/pixel/art.ts         sprites, café, latte art (as grids)
src/scripts/app.ts       dialogue, taps, keys, sharing
src/scripts/ticket-image.ts  the image she sends back
src/pages/index.astro    the page
src/styles/app.css       layout and UI chrome
```

(Try tapping the characters.)
