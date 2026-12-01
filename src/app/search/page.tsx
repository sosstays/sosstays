import { client } from "@/sanity/client";
import { PROPERTY_PAGES_QUERY, PROPERTY_ORDER_QUERY, SITE_SETTINGS_QUERY } from "@/sanity/queries";
import { orderProperties } from "@/lib/propertyOrder";
import { PropertyCard } from "@/components/PropertyCard";
import { SearchBar } from "@/components/SearchBar";
import { SearchResultCard, type SearchResultRoom } from "@/components/SearchResultCard";
import { WhatsAppContactLink } from "@/components/WhatsAppContactLink";
import { MinStayNotice } from "@/components/MinStayNotice";
import { searchUplistingAvailability } from "@/lib/uplisting/client";
import { withApproxPrices } from "@/lib/uplisting/approxPrice";
import { findMinStayShortfall } from "@/lib/uplisting/minStayShortfall";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/market";
import { JsonLd, buildWebPageSchema, buildTopLevelBreadcrumb } from "@/sanity/jsonld";
import { resolveSearchCity } from "@/lib/searchLocations";

export const metadata: Metadata = {
  title: "Search Stays and Find the Best Deals on Accommodations",
  description:
    "Find the best deals on available holiday homes across Louth, Meath, and the Mournes. Explore your options and plan your next getaway.",
  // Always canonical to the bare page: search params (dates, guests,
  // location) must not create duplicate indexable URLs.
  alternates: { canonical: `${SITE_URL}/search` },
};

type SosPropertyPage = {
  _id: string;
  name: string;
  slug: string;
  location: string;
  shortDescription?: string;
  sleeps?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  coverImage?: any;
  uplistingPropertySlug?: string;
  uplistingPropertyId?: number;
  wholeHouseAvailabilityId?: string;
  roomTypes?: SearchResultRoom[];
};

// Mirrors the on-site-checkout-over-external-link preference in
// /stays/[slug]/page.tsx, minus the Site Settings subdomain fallback (not
// needed here since both whole-house properties already have a real
// uplistingPropertyId) — kept in one place if that changes.
function buildWholeHouseBookNowUrl(
  property: SosPropertyPage,
  checkIn?: string,
  checkOut?: string,
  guests?: number
): string | null {
  if (property.uplistingPropertyId) {
    const params = new URLSearchParams();
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", String(guests));
    const query = params.toString();
    return `/stays/${property.slug}/book${query ? `?${query}` : ""}`;
  }
  return property.uplistingPropertySlug?.startsWith("http") ? property.uplistingPropertySlug : null;
}

type SearchPageParams = {
  location?: string;
  check_in?: string;
  check_out?: string;
  guests?: string;
};

// Real availability lookups are often fast enough (sub-second) that
// loading.tsx's "finding the best deals" animation barely registers —
// which reads as broken rather than reassuring. Padding the search out
// to a minimum perceived duration makes the wait feel intentional
// instead of instant/glitchy. Only applied when an actual search ran;
// plain browsing (no criteria) shouldn't be artificially slowed down.
const MIN_SEARCH_DELAY_MS = 2200;

function withMinDelay<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.all([promise, new Promise((resolve) => setTimeout(resolve, ms))]).then(([result]) => result);
}

function formatDateLabel(iso?: string) {
  if (!iso) return null;
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric" });
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<SearchPageParams>;
}) {
  const { location, check_in, check_out, guests } = await searchParams;
  const guestCount = guests ? Number(guests) : undefined;
  const hasSearchCriteria = Boolean(check_in || check_out || location || guestCount);

  const [allProperties, availability, siteSettings, propertyOrder] = await Promise.all([
    client.fetch<SosPropertyPage[]>(PROPERTY_PAGES_QUERY),
    // A search is only ever made for one specific date/guest combination —
    // never worth caching — and Uplisting being unreachable shouldn't take
    // the whole page down, so fall back to showing every stay instead.
    hasSearchCriteria
      ? withMinDelay(
          searchUplistingAvailability({
            checkIn: check_in,
            checkOut: check_out,
            guests: guestCount,
            city: resolveSearchCity(location),
          }).catch((error) => {
            console.error("Uplisting availability search failed:", error);
            return null;
          }),
          MIN_SEARCH_DELAY_MS
        )
      : Promise.resolve(null),
    client.fetch(SITE_SETTINGS_QUERY),
    client.fetch(PROPERTY_ORDER_QUERY),
  ]);
  const properties = orderProperties(allProperties, propertyOrder?.orderedSlugs);

  const whatsappUrl = siteSettings?.socialLinks?.find(
    (link: { platform: string; url: string }) => link.platform === "whatsapp",
  )?.url;

  const checkInLabel = formatDateLabel(check_in);
  const checkOutLabel = formatDateLabel(check_out);
  const criteriaBits = [
    location,
    checkInLabel && checkOutLabel ? `${checkInLabel} – ${checkOutLabel}` : null,
    guestCount ? `${guestCount} guest${guestCount === 1 ? "" : "s"}` : null,
  ].filter(Boolean);

  const availableSlugs = availability ? new Set(availability.map((room) => room.propertySlug)) : null;
  // Uplisting's calendar (used for pricing) is keyed by numeric property
  // id, not the property_slug Sanity's roomTypes[].roomId stores — the
  // availability search already carries both, so build the lookup once.
  const slugToPropertyId = new Map((availability ?? []).map((room) => [room.propertySlug, room.id]));

  // Sanity's roomTypes[].roomId is the Uplisting room ID for that room —
  // a property "matches" a search when at least one of its rooms is
  // among the available listings Uplisting just returned.
  //
  // Whole-house properties (e.g. tinnashrule-farm-lodge, howards-way-liscannor)
  // don't carry a roomId on any roomTypes entry, since the whole property is
  // one booking rather than separately bookable rooms — those instead match
  // on the property's own wholeHouseAvailabilityId (note: NOT
  // uplistingPropertySlug, which on these properties holds a booking URL/
  // placeholder rather than the real Uplisting property_slug). matchedRooms
  // stays empty for them, so SearchResultCard shows the property as
  // available without listing individual rooms.
  const matchedProperties = availableSlugs
    ? properties
        .map((property) => {
          const matchedRooms = (property.roomTypes ?? []).filter(
            (room) => room.roomId && availableSlugs.has(room.roomId)
          );
          const wholeHouseMatch =
            matchedRooms.length === 0 &&
            Boolean(
              property.wholeHouseAvailabilityId && availableSlugs.has(property.wholeHouseAvailabilityId)
            );
          return { property, matchedRooms, wholeHouseMatch };
        })
        .filter((entry) => entry.matchedRooms.length > 0 || entry.wholeHouseMatch)
    : [];

  const matchedPropertiesWithPrices =
    check_in && check_out
      ? await Promise.all(
          matchedProperties.map(async ({ property, matchedRooms, wholeHouseMatch }) => ({
            property,
            wholeHouseMatch,
            wholeHousePricePerNight: wholeHouseMatch
              ? await withApproxPrices(
                  property.wholeHouseAvailabilityId
                    ? slugToPropertyId.get(property.wholeHouseAvailabilityId)
                    : undefined,
                  check_in,
                  check_out
                )
              : undefined,
            bookNowUrl: wholeHouseMatch
              ? buildWholeHouseBookNowUrl(property, check_in, check_out, guestCount)
              : null,
            matchedRooms: await Promise.all(
              matchedRooms.map(async (room) => ({
                ...room,
                fromPricePerNight: await withApproxPrices(
                  room.roomId ? slugToPropertyId.get(room.roomId) : undefined,
                  check_in,
                  check_out
                ),
              }))
            ),
          }))
        )
      : matchedProperties.map((entry) => ({
          ...entry,
          wholeHousePricePerNight: undefined,
          bookNowUrl: entry.wholeHouseMatch
            ? buildWholeHouseBookNowUrl(entry.property, check_in, check_out, guestCount)
            : null,
        }));

  // Nothing matched — check whether that's specifically because every
  // candidate room/whole-house needs more nights than were searched (see
  // findMinStayShortfall), across every property rather than just the ones
  // that "almost" matched, since /availability already excluded all of
  // them from `availability` with no way to tell why.
  const noMatchMinStay =
    matchedProperties.length === 0 && availableSlugs && check_in && check_out
      ? await findMinStayShortfall(
          properties.flatMap((property) => [
            ...(property.roomTypes ?? []).map((room) => room.roomId).filter((id): id is string => Boolean(id)),
            ...(property.wholeHouseAvailabilityId ? [property.wholeHouseAvailabilityId] : []),
          ]),
          check_in,
          check_out
        )
      : null;

  const showMatches = hasSearchCriteria && availableSlugs !== null;

  // Everything that didn't match the search — shown below the results as
  // inspiration rather than left off the page entirely, since a guest
  // whose exact dates/location came up short (or empty) might still book
  // elsewhere on the site.
  const matchedPropertyIds = new Set(matchedProperties.map(({ property }) => property._id));
  const otherProperties = showMatches ? properties.filter((property) => !matchedPropertyIds.has(property._id)) : [];

  return (
    <main className="flex-1 bg-cream">
      <JsonLd
        data={[
          buildWebPageSchema({
            type: "SearchResultsPage",
            path: "/search",
            name: "Search stays",
            description: "Find an available holiday home across Louth, Meath, and the Mournes.",
          }),
          buildTopLevelBreadcrumb("/search", "Search stays"),
        ]}
      />
      <div className="mx-auto max-w-6xl px-8 py-8 sm:px-14">
        <SearchBar
          initialLocation={location}
          initialCheckIn={check_in}
          initialCheckOut={check_out}
          initialGuests={guestCount}
        />
      </div>

      <div className="mx-auto max-w-6xl px-8 pb-12 sm:px-14">
        <h1 className="font-serif text-4xl font-semibold text-forest-green">
          {criteriaBits.length > 0 ? "Available stays" : "All stays"}
        </h1>
        <p className="mt-2 text-near-black/60">
          {criteriaBits.length > 0
            ? criteriaBits.join(" · ")
            : "Book direct — no Airbnb fees, and you'll always know exactly who to call."}
        </p>

        {hasSearchCriteria && !availableSlugs && (
          <p className="mt-6 rounded-xl bg-light-forest-green px-5 py-3.5 text-sm text-near-black/80">
            We couldn&apos;t check live availability just now, so here&apos;s every stay — get in touch and
            we&apos;ll confirm dates directly.
          </p>
        )}

        {showMatches ? (
          <>
            <div className="mt-10 flex flex-col gap-12">
              {matchedPropertiesWithPrices.map(
                ({ property, matchedRooms, wholeHouseMatch, wholeHousePricePerNight, bookNowUrl }) => (
                  <SearchResultCard
                    key={property._id}
                    slug={property.slug}
                    name={property.name}
                    location={property.location}
                    sleeps={property.sleeps}
                    coverImage={property.coverImage}
                    rooms={matchedRooms}
                    wholeHouseMatch={wholeHouseMatch}
                    wholeHousePricePerNight={wholeHousePricePerNight}
                    bookNowUrl={bookNowUrl}
                    checkIn={check_in}
                    checkOut={check_out}
                    guests={guestCount}
                  />
                )
              )}
            </div>
            {matchedProperties.length === 0 &&
              (noMatchMinStay ? (
                <div className="mt-8">
                  <MinStayNotice minNights={noMatchMinStay} whatsappUrl={whatsappUrl} />
                </div>
              ) : (
                <p className="mt-8 text-near-black/60">
                  Nothing available for those dates — try a different range
                  {whatsappUrl ? (
                    <>
                      , or{" "}
                      <WhatsAppContactLink
                        whatsappUrl={whatsappUrl}
                        className="font-semibold text-forest-green underline underline-offset-2"
                      />{" "}
                      and we&apos;ll help sort something.
                    </>
                  ) : (
                    ", or check back soon."
                  )}
                </p>
              ))}

            {otherProperties.length > 0 && (
              <div className="mt-16">
                <h2 className="font-serif text-2xl font-semibold text-forest-green">
                  Other properties you might also be interested in
                </h2>
                <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                  {otherProperties.map((property) => (
                    <PropertyCard
                      key={property._id}
                      slug={property.slug}
                      name={property.name}
                      location={property.location}
                      shortDescription={property.shortDescription}
                      sleeps={property.sleeps}
                      coverImage={property.coverImage}
                      surface="framed"
                      hideDescription
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <PropertyCard
                key={property._id}
                slug={property.slug}
                name={property.name}
                location={property.location}
                shortDescription={property.shortDescription}
                sleeps={property.sleeps}
                coverImage={property.coverImage}
                surface="framed"
                hideDescription
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
