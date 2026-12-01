import type { NextConfig } from "next";

// Kill switch for keeping a whole deployment out of search (see
// SITE_NOINDEX in src/lib/market.ts) — belt and braces with the meta tag.
const noIndexHeaders =
  process.env.SITE_NOINDEX?.trim().toLowerCase() === "true"
    ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
    : [];

// Clickjacking protection: no page may be shown inside a frame on another
// site. The one exception is /embed/*, the chrome-less statistic graphics
// that exist to be framed (src/app/embed/stat/[slug]/route.ts sets its own
// `frame-ancestors *`). X-Frame-Options is the legacy header, kept for old
// browsers alongside CSP frame-ancestors.
const frameHeaders = [
  {
    source: "/((?!embed/).*)",
    headers: [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
    ],
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [...noIndexHeaders, ...frameHeaders];
  },
  async redirects() {
    return [
      // Funtasia's real page is the SEO landing page at /hotels-near-funtasia
      // (see src/app/[slug]/page.tsx) — /partners/funtasia is a duplicate
      // that shouldn't be reachable. The [slug] partner-profile page also
      // redirects dynamically via profileHref for defense in depth; this
      // catches the request before it even reaches that page.
      {
        source: "/partners/funtasia",
        destination: "/hotels-near-funtasia",
        permanent: true,
      },
      // Editor-managed redirects live in Sanity ("Redirect" documents) and
      // are applied by src/proxy.ts; this one is seeded in code.
      {
        source: "/blog/ryder-cup-trip-plan",
        destination: "/blog/plan-irish-holiday-ryder-cup",
        permanent: true,
      },
    ];
  },
  images: {
    // Serve AVIF first, then WebP, and stop generating 2048/3840px
    // variants: full-bleed hero images were being delivered at 3840px wide,
    // which is where most of the "large image" weight came from.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        // Uplisting's photo CDN — used by room detail pages, which pull
        // gallery images straight from Uplisting instead of Sanity.
        protocol: "https",
        hostname: "djts5lg061pqs.cloudfront.net",
      },
    ],
  },
};

export default nextConfig;
