# Café Frog

A very official coffee proposal. A voxel frog (barista) and a sparrow (management, sitting on
his head) tell the story as you scroll, then ask one question. If it's a yes, she picks a time
and gets a coffee ticket, approved by frog, that saves to her device by itself.

## Run it

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/
```

## The story, chapter by chapter

1. **Hello.** Frog on a wooden turntable, holding a latte. Scrolling dives the camera into the cup.
2. **The pitch.** The invitation is written in the milk foam and lights up word by word, with
   little pixel icons.
3–5 play as **a short film**, *The Perfect Cup*, on a projector in a little cinema, with title
   cards between the parts. Frog and sparrow watch from the front row (they react, too).
3. **The beans.** "The perfect cup starts with the perfect bean." Sparrow fetches them, one
   at a time. Roughly two thousand are needed. Sparrow brings six and lies down.
4. **The brew.** A mustard espresso machine with a face shakes alarmingly, dings, and produces
   one perfect drop.
5. **Latte art.** Frog walks along a row of attempts: a puddle, a blob, a sparrow, a very small
   leaf, a self portrait.
6. **The cup.** The camera walks into the screen, the light flares into foam, and there's the
   real frog. He offers the real one. The camera dives into it and the question is in the
   foam: "coffee with me sometime?"
   - **Yes:** coffee beans rain down, frog hops, sparrow spins. She picks when, and the ticket
     image downloads straight away (there's also a download icon to save it again).
   - **No:** frog droops, sparrow pats his head, frog has a brave sip. Kind, no pressure, and
     "Let them know" shares a gentle line.

Extras: drag frog sideways and he springs back; tap frog or sparrow and they say something.
The little espresso machine in the corner shows the chapter (tap it to skip ahead), fills its
cup as she scrolls, and has a music switch (so does the front page: "♪ music, maestro").

**Music.** An original soundtrack, composed in code and played with Web Audio
(`src/scripts/music.ts`, no audio files). It follows the story: a lo-fi café groove for the
opening, silent-movie ragtime on a honky-tonk piano for the film, a music box for the question,
then brighter (yes) or softer (no). It's off until she turns it on, because browsers don't let
pages play sound by themselves. Her answer is remembered in her browser, so coming back shows her ticket again (or
a gentle "hello again"). With reduced motion, everything still works without the movement.

## Change the words

Everything anyone reads is in **`src/content/story.ts`**: the chapters, the pitch (with little
markers for icons and styling), the film's title cards, every speech bubble (with the scroll range it shows in), the
question, the ticket, the share text and what everyone says when tapped. `src/config.ts` holds the ticket number, the "where"
line and the image file name.

## How her answer reaches you

Two ways, both automatic and silent:

- **The Google Form.** Her answer is posted to the form set in `src/config.ts` (`form`), with
  three short-text fields: Answer ("Yes ☕" or "Maybe another time"), Where, and When (the time
  she picked). A yes is sent once she picks a time; if she leaves before picking, it's still
  sent as the page closes, marked "(said yes, didn't pick a time)". A no is sent right away.
  Coming back to the page doesn't send it again. Set `form.id` to `""` to turn this off.
- **The ticket image.** On a yes, the ticket (frog, rendered from the 3D scene, with her ticket
  and the time she picked) downloads to her device by itself; the download icon saves it again.

On a no, **Let them know** also lets her share a kind one-liner, if she likes.

## The 3D

Frog, sparrow, the espresso machine, the bean sack and the latte art cups are sculpted in code from simple shapes on a voxel grid
(`src/scripts/voxel/models.ts`) and drawn as rounded cubes with Three.js
(`src/scripts/voxel/world.ts`). No model files. Change a colour or a shape there and the
character changes everywhere, including the ticket picture.

## Deploy

- **Vercel / Netlify / Cloudflare Pages:** import the repo; build `npm run build`, output `dist`.
  Works with private repos on free plans.
- **GitHub Pages:** the workflow in `.github/workflows/static.yml` builds and deploys on push to
  `main`. On a free GitHub plan, Pages needs the repo to be public.

## Files

```
src/content/story.ts         every word
src/config.ts                ticket number, where, file name, the Google Form
src/scripts/voxel/models.ts  frog, sparrow, machine, cups, props (voxel sculpting)
src/scripts/voxel/world.ts   the 3D café and the cinema: stations, the film, camera shots, moods, boops
src/scripts/main.ts          scroll → everything; bubbles; the question; memory
src/scripts/sound.ts         tiny 8-bit sounds, the sound switch
src/scripts/music.ts         the soundtrack (composed in code)
src/scripts/ticket-image.ts  the ticket image
src/pixel/icons.ts           pitch icons, favicon
src/pixel/art.ts             pixel sprites and latte art (used by the icons and ticket)
src/pages/index.astro        the page
src/styles/story.css         the look
```
