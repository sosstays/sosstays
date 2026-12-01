# Fonts for server-rendered images

Poppins (400, 600) and Playfair Display (600), Latin subset, WOFF, taken
from the `@fontsource/poppins` and `@fontsource/playfair-display` npm
packages. Both families are licensed under the SIL Open Font License 1.1.

They are read from disk by `src/lib/stats/card.tsx` to draw the statistics
PNG downloads (`/statistics/<slug>/image.png`). The site itself loads its
fonts through `next/font` and does not use these files.
