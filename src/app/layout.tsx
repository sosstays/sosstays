import type { Metadata } from "next";
import { Playfair_Display, Poppins } from "next/font/google";
import Script from "next/script";
import { Footer, type FooterContent } from "@/components/Footer";
import { CountryProvider, type Country } from "@/components/CountrySwitcher";
import { MARKET, LOCALE, DEFAULT_SEO } from "@/lib/market";
import { filterLinksForMarket } from "@/lib/marketLinks";
import { client } from "@/sanity/client";
import { SITE_SETTINGS_QUERY, FOOTER_QUERY, COUNTRY_SWITCHER_QUERY, HOME_PAGE_QUERY } from "@/sanity/queries";
import { HomeDock } from "@/components/home/HomeDock";
import { getDockMenus } from "@/lib/siteDock";
import { statsHubIsLive } from "@/lib/stats/data";
import { trackerIsLive } from "@/lib/tracker/data";
import { HomeBrandBand, type Initiative } from "@/components/home/HomeBrandBand";
import { getResourceHub } from "@/lib/resources/data";
import "./globals.css";

const GTM_ID = "GTM-TLKN98WH";

// Brand fonts per the Sos Stays brand knowledge base:
// Playfair Display for headlines/pull quotes, Poppins for body/UI.
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["600"],
  style: ["normal", "italic"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const revalidate = 60;

export const metadata: Metadata = {
  title: DEFAULT_SEO.title,
  description: DEFAULT_SEO.description,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, footer, countrySwitcher, homePage] = await Promise.all([
    client.fetch(SITE_SETTINGS_QUERY),
    client.fetch<FooterContent | null>(FOOTER_QUERY),
    client.fetch(COUNTRY_SWITCHER_QUERY),
    // Site-wide pieces of the "Homepage" document: the bottom menu and the
    // partner-initiative tiles under the big logo after the footer.
    client.fetch<{
      initiativesHeading?: string | null;
      initiatives?: Initiative[] | null;
      dockMenus?: Parameters<typeof getDockMenus>[0];
    } | null>(HOME_PAGE_QUERY),
  ]);
  const countries = ((countrySwitcher?.countries ?? []) as Partial<Country>[]).filter(
    (c): c is Country => Boolean(c.label && c.code && c.market && c.url)
  );

  // Market-filter the footer's links (and drop columns left empty by that).
  const footerColumns = footer?.columns
    ? (
        await Promise.all(
          footer.columns.map(async (column) => ({
            ...column,
            links: column.links ? await filterLinksForMarket(column.links) : [],
          }))
        )
      ).filter((column) => column.links.length > 0)
    : null;
  const dockMenus = await getDockMenus(homePage?.dockMenus);
  // Adds the footer's link to /statistics once the hub has published figures.
  const statsHubLive = await statsHubIsLive();
  const trackerLive = await trackerIsLive();
  const resourceHub = await getResourceHub();
  const footerContent = footer
    ? {
        ...footer,
        columns: footerColumns,
        seoLinks: footer.seoLinks ? await filterLinksForMarket(footer.seoLinks) : null,
        legalLinks: footer.legalLinks ? await filterLinksForMarket(footer.legalLinks) : null,
      }
    : footer;

  return (
    <html
      lang={LOCALE.html}
      className={`${playfair.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FAFAF8] font-sans text-[#1C1C1C]">
        {/* Google Tag Manager */}
        {/* lazyOnload: GTM (and the Clarity and Facebook tags it loads) starts
            after the page has finished loading, so it no longer competes with
            the page for the main thread. This is what PageSpeed flagged as
            high Total Blocking Time. */}
        <Script id="gtm" strategy="lazyOnload">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','${GTM_ID}');
          `}
        </Script>
        {/* End Google Tag Manager */}
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {/* End Google Tag Manager (noscript) */}
        {/* GA4 and Google Ads are configured as Google tags inside the GTM
            container (GTM-TLKN98WH), not loaded directly here — a second,
            hardcoded gtag.js install used to run alongside GTM for the same
            IDs (G-ZG60S049VC / AW-18365302458), which is why GTM reported
            "No Google tag found in this container" for the GA4 and Ads
            conversion tags. Keep this as the single source for both. */}
        <CountryProvider countries={countries} currentMarket={MARKET}>
          <div className="flex flex-1 flex-col">{children}</div>
        </CountryProvider>
        <Footer
          socialLinks={settings?.socialLinks}
          contact={{ email: settings?.contactEmail, telephone: settings?.telephone, address: settings?.address }}
          content={footerContent}
          statsHubLive={statsHubLive}
          trackerLive={trackerLive}
          ownerLinks={resourceHub ? [{ label: "Host resources", href: "/resources" }] : null}
        />
        {/* After the footer on every page: the big one-row logo and the
            partner-initiative tiles, then the bottom menu fixed over the
            page (it hides itself where a booking bar owns that space). */}
        <HomeBrandBand heading={homePage?.initiativesHeading} initiatives={homePage?.initiatives ?? []} />
        <HomeDock menus={dockMenus} />
      </body>
    </html>
  );
}
