# Sparrow rig layers

All positions are in pixels on the original 773 x 870 canvas (see sparrow_layout.json).

Layer order, back to front:
1. sparrow_body: the sparrow without the left wing; the area under the wing is filled in.
2. sparrow_eyelid_L / sparrow_eyelid_R: feather-coloured lids. Pivot at the top edge.
   Blink = scaleY 0 -> 1 -> 0 over ~120 ms, every 3-6 s at random.
3. sparrow_wing_cup: the wing holding the cup. Pivot at the shoulder (55, 330).
   Sip = rotate up to about -8 deg, hold ~400 ms, rotate back.

Also included:
- sparrow_full: all layers combined (eyes open), same look as the original.
- sparrow_blink: all layers combined with eyes closed (for a simple frame-swap blink
  without Rive).

PNG = full quality for Rive. WebP = small files for the website.
