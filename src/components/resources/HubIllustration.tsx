// Decorative line-and-shape scene along the bottom of the hub hero: a
// cottage in rolling fields, with a slow sun, drifting clouds and chimney
// smoke. Pure SVG and CSS (see the "Host Resource Hub — motion" block in
// globals.css), hidden from assistive tech, and still when the visitor
// prefers reduced motion.
export function HubIllustration() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 240"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[150px] w-full sm:h-[190px]"
    >
      {/* sun */}
      <g className="sos-hub-sun">
        <circle cx="1180" cy="78" r="34" fill="var(--light-sage)" opacity="0.28" />
        <circle cx="1180" cy="78" r="52" fill="none" stroke="var(--light-sage)" strokeWidth="1.5" opacity="0.25" strokeDasharray="3 9" />
      </g>

      {/* clouds */}
      <g className="sos-hub-cloud" fill="var(--cream)" opacity="0.16">
        <ellipse cx="260" cy="62" rx="58" ry="14" />
        <ellipse cx="300" cy="50" rx="36" ry="13" />
      </g>
      <g className="sos-hub-cloud sos-hub-cloud-slow" fill="var(--cream)" opacity="0.12">
        <ellipse cx="900" cy="40" rx="64" ry="13" />
        <ellipse cx="860" cy="30" rx="34" ry="11" />
      </g>

      {/* far hill */}
      <path d="M0 176 C 220 112, 420 132, 640 160 S 1080 118, 1440 150 L1440 240 L0 240 Z" fill="var(--light-sage)" opacity="0.16" />

      {/* field walls on the far hill */}
      <g stroke="var(--light-sage)" strokeWidth="1.5" opacity="0.3" fill="none" strokeLinecap="round">
        <path d="M150 150 C 210 162, 260 176, 300 198" />
        <path d="M1010 136 C 1060 154, 1090 176, 1104 204" />
        <path d="M1250 140 C 1232 162, 1226 184, 1232 206" />
      </g>

      {/* trees */}
      <g fill="var(--light-sage)" opacity="0.5">
        <g className="sos-hub-sway">
          <rect x="497" y="150" width="4" height="26" rx="2" />
          <ellipse cx="499" cy="140" rx="17" ry="22" />
        </g>
        <g className="sos-hub-sway sos-hub-sway-late">
          <rect x="878" y="146" width="4" height="26" rx="2" />
          <ellipse cx="880" cy="134" rx="15" ry="20" />
        </g>
        <ellipse cx="910" cy="148" rx="11" ry="14" />
      </g>

      {/* cottage */}
      <g>
        {/* smoke */}
        <g fill="var(--cream)" opacity="0.4">
          <circle className="sos-hub-smoke" cx="742" cy="92" r="5" />
          <circle className="sos-hub-smoke sos-hub-smoke-2" cx="742" cy="92" r="6" />
          <circle className="sos-hub-smoke sos-hub-smoke-3" cx="742" cy="92" r="4" />
        </g>
        {/* chimney */}
        <rect x="734" y="98" width="16" height="26" fill="var(--cream)" opacity="0.85" />
        {/* roof */}
        <path d="M620 136 L700 96 L780 136 Z" fill="var(--light-sage)" />
        {/* walls */}
        <rect x="634" y="134" width="132" height="52" fill="var(--cream)" />
        {/* door */}
        <path d="M690 186 v-30 a10 10 0 0 1 20 0 v30 Z" fill="var(--maroon)" />
        <circle cx="705" cy="172" r="1.6" fill="var(--light-sage)" />
        {/* windows, softly lit */}
        <g className="sos-hub-glow" fill="var(--light-sage)">
          <rect x="648" y="150" width="24" height="20" rx="2" />
          <rect x="728" y="150" width="24" height="20" rx="2" />
        </g>
        <g stroke="var(--cream)" strokeWidth="1.5">
          <path d="M660 150 v20 M648 160 h24 M740 150 v20 M728 160 h24" />
        </g>
      </g>

      {/* near hill, in the colour of the page so the hero melts into it */}
      <path d="M0 214 C 260 168, 520 184, 760 196 S 1220 172, 1440 198 L1440 240 L0 240 Z" fill="var(--cream)" />

      {/* path from the door */}
      <path d="M700 188 C 690 204, 660 214, 610 226" stroke="var(--light-sage)" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7" strokeDasharray="2 12" />
    </svg>
  );
}
