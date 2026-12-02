import { urlFor } from "@/sanity/image";
import { portableTextToPlain } from "@/sanity/portableText";
import { SITE_URL } from "@/sanity/metadata";
import { COMMISSION_PLAIN, COMMISSION_RANGE } from "@/lib/businessFacts";

// Renders a schema.org JSON-LD <script> tag. `data` can be a single node
// or an array of nodes (schema.org allows either). Escaping "<" prevents
// content like a title containing "</script>" from breaking out of the tag.
export function JsonLd({ data }: { data: object | object[] }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
  );
}

type SocialLink = { platform?: string | null; url?: string | null };
type SiteAddress = {
  streetAddress?: string | null;
  addressLocality?: string | null;
  addressRegion?: string | null;
  postalCode?: string | null;
  addressCountry?: string | null;
};
type SiteSettings = {
  siteName?: string | null;
  businessName?: string | null;
  contactEmail?: string | null;
  description?: string | null;
  telephone?: string | null;
  address?: SiteAddress | null;
  socialLinks?: SocialLink[] | null;
} | null | undefined;

const DEFAULT_SITE_NAME = "Sos Stays";
const LEGAL_NAME = "Power Rangers Ltd";
const DEFAULT_CONTACT_EMAIL = "info@sosstays.com";
const DEFAULT_LOGO_URL = `${SITE_URL}/logo.svg`;

// One stable identifier for the business, so every page's markup (the
// homepage Organization, a post's publisher, a stay's parentOrganization)
// is recognisably the same entity.
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

// Only genuine brand profiles belong in sameAs — not a WhatsApp chat link
// or a review-site listing for one property.
const SAME_AS_PLATFORMS = ["instagram", "tiktok", "facebook", "linkedin", "youtube", "googlebusiness", "reddit", "quora"];

// The brand name is always "Sos Stays" regardless of CMS content; the
// legal entity ("Power Rangers Ltd") is only ever `legalName`. Used
// wherever another node points at the business, so the name is identical
// everywhere.
export function organizationRef() {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: DEFAULT_SITE_NAME,
    legalName: LEGAL_NAME,
    url: SITE_URL,
    logo: DEFAULT_LOGO_URL,
  };
}

// What the business offers owners, in the words the landlord page already
// uses (pricing, cleaning, maintenance, guest messages). Shared by the
// homepage Organization and the landlord-page Service so both say the same.
function managementOfferCatalog() {
  return {
    "@type": "OfferCatalog",
    name: "Short-term rental management",
    itemListElement: ["Dynamic pricing", "Cleaning", "Maintenance and repairs", "Guest communication"].map((name) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name },
    })),
  };
}

// ---- Organization (homepage) ----

export function buildOrganizationSchema(settings?: SiteSettings) {
  const sameAs = (settings?.socialLinks ?? [])
    .filter((link) => SAME_AS_PLATFORMS.includes((link.platform ?? "").toLowerCase()))
    .map((link) => link.url)
    .filter((url): url is string => Boolean(url));

  const a = settings?.address;
  const address =
    a && (a.streetAddress || a.addressLocality || a.addressRegion || a.postalCode || a.addressCountry)
      ? {
          "@type": "PostalAddress",
          ...(a.streetAddress ? { streetAddress: a.streetAddress } : {}),
          ...(a.addressLocality ? { addressLocality: a.addressLocality } : {}),
          ...(a.addressRegion ? { addressRegion: a.addressRegion } : {}),
          ...(a.postalCode ? { postalCode: a.postalCode } : {}),
          ...(a.addressCountry ? { addressCountry: a.addressCountry } : {}),
        }
      : undefined;

  return {
    "@context": "https://schema.org",
    ...organizationRef(),
    ...(settings?.description ? { description: settings.description } : {}),
    email: settings?.contactEmail || DEFAULT_CONTACT_EMAIL,
    ...(settings?.telephone ? { telephone: settings.telephone } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: settings?.contactEmail || DEFAULT_CONTACT_EMAIL,
      ...(settings?.telephone ? { telephone: settings.telephone } : {}),
      areaServed: "IE",
      availableLanguage: "en",
    },
    ...(address ? { address } : {}),
    hasOfferCatalog: managementOfferCatalog(),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

// ---- WebSite (homepage) ----

export function buildWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: DEFAULT_SITE_NAME,
    url: SITE_URL,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

// ---- Blog (blog index) ----

type BlogListPost = { title?: string | null; slug?: string | null; publishedAt?: string | null };

export function buildBlogSchema(posts: BlogListPost[] | null | undefined) {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${SITE_URL}/blog#blog`,
    name: `${DEFAULT_SITE_NAME} Blog`,
    url: `${SITE_URL}/blog`,
    publisher: organizationRef(),
    blogPost: (posts ?? [])
      .filter((post) => post.slug && post.title)
      .map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        url: `${SITE_URL}/blog/${post.slug}`,
        ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
      })),
  };
}

// ---- Person (author page) ----

type AuthorForSchema = {
  name: string;
  slug: string;
  role?: string | null;
  bio?: string | null;
  photo?: any;
  sameAs?: string[] | null;
};

export function authorUrl(slug: string) {
  return `${SITE_URL}/authors/${slug}`;
}

export function buildPersonSchema(author: AuthorForSchema) {
  const sameAs = (author.sameAs ?? []).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${authorUrl(author.slug)}#person`,
    name: author.name,
    url: authorUrl(author.slug),
    ...(author.role ? { jobTitle: author.role } : {}),
    ...(author.bio ? { description: author.bio } : {}),
    ...(author.photo?.asset ? { image: urlFor(author.photo).width(600).height(600).url() } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    worksFor: { "@id": ORGANIZATION_ID },
  };
}

// ---- LodgingBusiness (property page) ----
//
// This builder is fed entirely by verified Sanity fields — no per-property
// hardcoded facts. It used to be preceded by a PROPERTY_SCHEMA_OVERRIDES map
// of hand-typed payloads (retired here) that had already drifted from the
// CMS on 2 of 3 properties it covered (stale review counts), fabricated a
// "Pet-friendly" amenity/petsAllowed claim for a property whose real
// amenities list has no such entry, and fell back to a thinner, inconsistent
// shape for any property without an override. Every fact below is read
// straight from the field it names; anything the CMS doesn't hold is
// omitted rather than guessed.
type PropertyForSchema = {
  name: string;
  slug: string;
  location?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  geo?: { lat?: number | null; lng?: number | null } | null;
  locationLink?: string | null;
  shortDescription?: string | null;
  gallery?: any[] | null;
  amenities?: string[] | null;
  sleeps?: number | null;
  bedrooms?: number | null;
  propertyType?: string | null;
  priceLabel?: string | null;
  offerMinPrice?: number | null;
  offerMaxPrice?: number | null;
};

function isFiniteCoordinate(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function buildPropertyAddress(property: PropertyForSchema) {
  const addressLocality = property.city || property.location || undefined;
  const addressRegion = property.region || undefined;
  if (!addressLocality && !addressRegion && !property.country) return undefined;
  return {
    "@type": "PostalAddress",
    ...(addressLocality ? { addressLocality } : {}),
    ...(addressRegion ? { addressRegion } : {}),
    ...(property.country ? { addressCountry: property.country } : {}),
  };
}

// schema.org defines `numberOfBedrooms`, `occupancy` etc. on `Accommodation`
// (the physical unit being booked) — NOT on `LodgingBusiness` (the business
// operating it). A previous version of this builder put bedroom count and
// occupancy directly on the LodgingBusiness, which both conflated the two
// entities and used properties outside LodgingBusiness's own vocabulary.
// `isGuestHouseRoom` is true for a "Room" property (e.g. Rathescar Grove):
// there, `bedrooms` genuinely means "how many separately-bookable rooms this
// guest house has" — a true LodgingBusiness-level fact — not the bedroom
// count of any single accommodation, so no nested Accommodation entity is
// invented for it.
function isGuestHouseRoom(property: PropertyForSchema) {
  return (property.propertyType ?? "").trim().toLowerCase() === "room";
}

// Maps the CMS's free-text `propertyType` to a real schema.org Accommodation
// subtype where one applies, falling back to the generic `Accommodation`
// type rather than asserting a style (e.g. "House") the data doesn't confirm.
function accommodationTypeFor(propertyType?: string | null): string {
  const type = (propertyType ?? "").trim().toLowerCase();
  if (type === "apartment") return "Apartment";
  if (["entire house", "cottage", "cabin", "villa", "bungalow", "townhouse"].includes(type)) {
    return "House";
  }
  return "Accommodation";
}

// The accommodation actually being booked — distinct from the LodgingBusiness
// that operates it. Omitted entirely for a guest-house "Room" listing, where
// there's no single unit this would describe (see isGuestHouseRoom above).
function buildAccommodation(property: PropertyForSchema) {
  if (isGuestHouseRoom(property)) return undefined;
  const hasAnyFact = property.sleeps || property.bedrooms;
  if (!hasAnyFact) return undefined;
  return {
    "@type": accommodationTypeFor(property.propertyType),
    ...(property.sleeps
      ? { occupancy: { "@type": "QuantitativeValue", maxValue: property.sleeps } }
      : {}),
    ...(property.bedrooms ? { numberOfBedrooms: property.bedrooms } : {}),
  };
}

// Only reviews guests gave us directly may be marked up, and only once
// there are enough of them to be a meaningful aggregate. Reviews copied
// from Airbnb, Booking.com or Google are shown on the page but never
// appear in structured data.
export const MIN_DIRECT_REVIEWS_FOR_SCHEMA = 3;

type ReviewForSchema = {
  guestFirstName?: string | null;
  stayMonth?: number | null;
  stayYear?: number | null;
  rating?: number | null;
  text?: string | null;
  source?: string | null;
};

function buildReviewMarkup(reviews: ReviewForSchema[] | null | undefined) {
  const direct = (reviews ?? []).filter(
    (r) => r.source === "direct" && typeof r.rating === "number" && r.rating >= 1 && r.rating <= 5
  );
  if (direct.length < MIN_DIRECT_REVIEWS_FOR_SCHEMA) return {};
  const average = direct.reduce((sum, r) => sum + (r.rating as number), 0) / direct.length;
  return {
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Math.round(average * 10) / 10,
      bestRating: 5,
      worstRating: 1,
      reviewCount: direct.length,
    },
    review: direct.map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.guestFirstName || "Guest" },
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      ...(r.text ? { reviewBody: r.text } : {}),
      ...(r.stayYear
        ? { datePublished: r.stayMonth ? `${r.stayYear}-${String(r.stayMonth).padStart(2, "0")}` : String(r.stayYear) }
        : {}),
    })),
  };
}

export function buildLodgingBusinessSchema(
  property: PropertyForSchema,
  settings?: SiteSettings,
  reviews?: ReviewForSchema[] | null
) {
  const images = (property.gallery ?? [])
    .slice(0, 5)
    .map((img) => urlFor(img).width(1600).height(1200).url());

  const address = buildPropertyAddress(property);
  // Guards against bad geopoint data entry (e.g. a longitude typed without
  // its sign/decimal point) rather than publishing coordinates that place
  // the property somewhere else on Earth.
  const hasValidGeo = property.geo && isFiniteCoordinate(property.geo.lat, property.geo.lng);
  const accommodation = buildAccommodation(property);

  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: property.name,
    ...(property.shortDescription ? { description: property.shortDescription } : {}),
    url: `${SITE_URL}/stays/${property.slug}`,
    ...(images.length > 0 ? { image: images } : {}),
    ...(address ? { address } : {}),
    ...(hasValidGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: property.geo!.lat,
            longitude: property.geo!.lng,
          },
        }
      : {}),
    ...(property.locationLink ? { hasMap: property.locationLink } : {}),
    // numberOfRooms here means "total separately-bookable rooms in this
    // guest house business" — only meaningful, and only ever set, for a
    // "Room"-type property. For every other type the total room count at
    // the business level isn't a distinct, known fact from the one
    // accommodation's own numberOfBedrooms below, so it's omitted rather
    // than assumed to be 1 (or equal to bedrooms).
    ...(isGuestHouseRoom(property) && property.bedrooms ? { numberOfRooms: property.bedrooms } : {}),
    ...(accommodation ? { containsPlace: accommodation } : {}),
    // Passed through exactly as entered in Studio — not reformatted into a
    // min–max range, since the CMS only holds a single price value/label.
    ...(property.priceLabel ? { priceRange: property.priceLabel } : {}),
    // Structured price range for search engines, from the property's own
    // manually-maintained offerMinPrice/offerMaxPrice fields — an
    // approximate figure, like priceRange above, not a live Uplisting rate.
    // Omitted unless both bounds are set.
    ...(typeof property.offerMinPrice === "number" && typeof property.offerMaxPrice === "number"
      ? {
          makesOffer: {
            "@type": "Offer",
            url: `${SITE_URL}/stays/${property.slug}`,
            priceCurrency: "EUR",
            priceSpecification: {
              "@type": "PriceSpecification",
              priceCurrency: "EUR",
              minPrice: property.offerMinPrice,
              maxPrice: property.offerMaxPrice,
            },
          },
        }
      : {}),
    // True of every property on the site — booking is always handled
    // on-platform via Uplisting, not a per-property editorial claim.
    acceptsReservations: true,
    ...(property.amenities && property.amenities.length > 0
      ? {
          amenityFeature: property.amenities.map((name) => ({
            "@type": "LocationFeatureSpecification",
            name,
            value: true,
          })),
        }
      : {}),
    // The property's own reviewScore/reviewCount fields are editor-typed
    // figures taken from other platforms, so they never feed structured
    // data — only first-party reviews do (see buildReviewMarkup).
    ...buildReviewMarkup(reviews),
    email: settings?.contactEmail || DEFAULT_CONTACT_EMAIL,
    parentOrganization: organizationRef(),
  };
}

// ---- Place / TouristAttraction array (area guide page) ----

type ThingToDo = {
  title: string;
  category?: "Explore" | "Things to Do" | "Food" | "Transport" | null;
  description?: string | null;
  image?: any;
};

type AreaGuideForSchema = {
  areaName: string;
  slug: string;
  heroImage?: any;
  introduction?: any;
  thingsToDo?: ThingToDo[] | null;
};

function thingToDoType(category?: ThingToDo["category"]) {
  if (category === "Food") return "FoodEstablishment";
  if (category === "Transport") return "Place";
  return "TouristAttraction";
}

export function buildAreaGuideSchema(guide: AreaGuideForSchema) {
  const areaUrl = `${SITE_URL}/areas/${guide.slug}`;
  const description = portableTextToPlain(guide.introduction, 300);

  const area = {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: guide.areaName,
    url: areaUrl,
    ...(description ? { description } : {}),
    ...(guide.heroImage
      ? { image: urlFor(guide.heroImage).width(1600).height(1200).url() }
      : {}),
  };

  const attractions = (guide.thingsToDo ?? []).map((item) => ({
    "@context": "https://schema.org",
    "@type": thingToDoType(item.category),
    name: item.title,
    ...(item.description ? { description: item.description } : {}),
    ...(item.image ? { image: urlFor(item.image).width(800).height(600).url() } : {}),
    containedInPlace: { "@type": "Place", name: guide.areaName },
  }));

  return [area, ...attractions];
}

// ---- BlogPosting (blog post page) ----

type BlogPostForSchema = {
  title: string;
  slug: string;
  excerpt?: string | null;
  coverImage?: any;
  publishedAt?: string | null;
  _updatedAt?: string | null;
  authorRef?: { name?: string | null; slug?: string | null; role?: string | null } | null;
};

function buildArticleAuthor(post: BlogPostForSchema) {
  if (post.authorRef?.name && post.authorRef.slug) {
    return {
      "@type": "Person",
      "@id": `${authorUrl(post.authorRef.slug)}#person`,
      name: post.authorRef.name,
      url: authorUrl(post.authorRef.slug),
      ...(post.authorRef.role ? { jobTitle: post.authorRef.role } : {}),
    };
  }
  return organizationRef();
}

export function buildArticleSchema(post: BlogPostForSchema, settings?: SiteSettings) {
  const url = `${SITE_URL}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    ...(post.coverImage
      ? { image: urlFor(post.coverImage).width(1200).height(675).url() }
      : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post._updatedAt ? { dateModified: post._updatedAt } : {}),
    author: buildArticleAuthor(post),
    publisher: {
      ...organizationRef(),
      logo: { "@type": "ImageObject", url: DEFAULT_LOGO_URL },
    },
  };
}

// ---- Service (national /pricing page) ----

export function buildNationalPricingServiceSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Airbnb & Short-Term Let Management Ireland",
    serviceType: "Short-term rental property management",
    description:
      "Commission-only Airbnb and holiday let management for landlords across Ireland and Northern Ireland. Dynamic pricing, cleaning, maintenance and guest comms handled — 15–30% commission, no setup fee.",
    url: `${SITE_URL}/pricing`,
    brand: { "@type": "Brand", name: DEFAULT_SITE_NAME },
    provider: organizationRef(),
    areaServed: [
      { "@type": "Country", name: "Ireland" },
      { "@type": "AdministrativeArea", name: "Northern Ireland" },
    ],
    offers: {
      "@type": "Offer",
      description:
        "Commission-only pricing — 15–30% of gross booking revenue, cleaning fees excluded. No setup fee, no monthly retainer.",
    },
  };
}

// ---- Service (per-county /pricing/[slug] page) ----

export function buildCountyServiceSchema(county: { name: string; slug: string; region: "roi" | "ni" }) {
  const areaName = county.region === "ni" ? `County ${county.name}, Northern Ireland` : `County ${county.name}`;
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `Airbnb & Short-Term Let Management in ${county.name}`,
    serviceType: "Short-term rental property management",
    description: `Commission-only Airbnb and short-term let management for landlords in County ${county.name}. Dynamic pricing, cleaning, maintenance and guest comms handled — 15–30% commission, no setup fee.`,
    url: `${SITE_URL}/pricing/${county.slug}`,
    brand: { "@type": "Brand", name: DEFAULT_SITE_NAME },
    provider: organizationRef(),
    areaServed: { "@type": "AdministrativeArea", name: areaName },
    offers: {
      "@type": "Offer",
      description:
        "Commission-only pricing — 15–30% of gross booking revenue, cleaning fees excluded. No setup fee, no monthly retainer.",
    },
  };
}

// ---- Service (landlord page) ----

type LandlordPageForSchema = {
  title?: string | null;
  heroStatement?: string | null;
  proofPoints?: string[] | null;
  slug?: string | null;
};

// The landlordPage doc's slug field has at times been entered as "/landlords"
// (a full path) rather than a bare segment — building the URL as
// `/landlords/${slug}` then produced the broken
// "https://sosstays.com/landlords//landlords". Normalize whatever shape the
// slug is in (bare, leading slash, or redundantly repeating "landlords")
// down to just the extra segment, if any, so the one actual landlords page
// always resolves to a clean "/landlords".
export function normalizeLandlordSlug(slug?: string | null): string {
  if (!slug) return "";
  return slug
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/^landlords\/?/, "");
}

export function buildServiceSchema(page: LandlordPageForSchema, settings?: SiteSettings) {
  const slug = normalizeLandlordSlug(page.slug);
  const url = slug ? `${SITE_URL}/landlords/${slug}` : `${SITE_URL}/landlords`;
  const isHub = !slug;

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: "Short-term rental property management",
    name: isHub
      ? "Airbnb & Holiday Home Management Ireland"
      : page.title || page.heroStatement || "Property Management",
    description: isHub
      ? `Commission-only Airbnb and short-term let management for landlords across Ireland and Northern Ireland. Dynamic pricing, cleaning, maintenance and guest comms handled — ${COMMISSION_RANGE} commission, no setup fee.`
      : page.heroStatement || page.proofPoints?.[0],
    url,
    provider: organizationRef(),
    areaServed: ["County Louth", "County Meath", "County Wexford", "County Clare", "The Mournes"].map((name) => ({
      "@type": "AdministrativeArea",
      name,
    })),
    ...(isHub
      ? {
          hasOfferCatalog: managementOfferCatalog(),
          offers: {
            "@type": "Offer",
            description: `${COMMISSION_PLAIN} No setup fee and no monthly retainer.`,
          },
        }
      : {}),
  };
}

// ---- CollectionPage + ItemList (Host Resource Hub) ----
// One node per hub page: the page itself as a CollectionPage whose
// mainEntity is the ordered list of what it links to. Only real, visible
// links are passed in, in the order they appear on the page.

export function buildCollectionPageSchema(page: {
  name: string;
  description: string;
  url: string;
  dateModified?: string | null;
  /** The hub this page belongs to; omit on the hub itself. */
  partOf?: { name: string; url: string };
  items: { name: string; url: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${page.url}#collection`,
    url: page.url,
    name: page.name,
    description: page.description,
    inLanguage: "en-IE",
    ...(page.dateModified ? { dateModified: page.dateModified } : {}),
    isPartOf: page.partOf
      ? { "@type": "CollectionPage", name: page.partOf.name, url: page.partOf.url }
      : { "@id": WEBSITE_ID },
    publisher: organizationRef(),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: page.items.length,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: page.items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: item.url,
      })),
    },
  };
}

// ---- BreadcrumbList (shared) ----

export function buildBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

// ---- FAQPage (shared) ----

export function buildFaqSchema(faqs: { question: string; answer: string }[] | null | undefined) {
  if (!faqs || faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

// ---- Dataset (statistics hub, category and data point pages) ----
//
// schema.org/Dataset, following Google's dataset guidelines: name and a
// description of at least 50 characters, plus creator, publisher,
// temporalCoverage (ISO 8601 date or start/end interval), spatialCoverage
// and a distribution of DataDownloads. Everything is read from the same
// records the page shows; a property with no data behind it is left out.

type DatasetStat = {
  title: string;
  slug: string;
  value: string;
  unit?: string | null;
  numericValue?: number | null;
  statement: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  geographyName: string;
  geographyType: string;
  source?: { name: string; publisher?: string | null; url?: string | null; licence?: string | null } | null;
  sourceTitle: string;
  sourceDate: string;
  sourceDatePrecision?: string | null;
  sourceUrl: string;
  isOwnCalculation?: boolean | null;
  publishedAt?: string | null;
  _updatedAt?: string | null;
};

const STATS_HUB_URL = `${SITE_URL}/statistics`;
export const STATS_DATASET_ID = `${STATS_HUB_URL}#dataset`;

const isoDay = (date?: string | null) => (date ? date.slice(0, 10) : undefined);

// One date, or "start/end". Open-ended periods use "start/.." (ISO 8601-1).
export function temporalCoverageOf(start?: string | null, end?: string | null): string | undefined {
  const s = isoDay(start);
  const e = isoDay(end);
  if (s && e) return s === e ? s : `${s}/${e}`;
  if (s) return s;
  if (e) return `../${e}`;
  return undefined;
}

function coverageOfAll(stats: DatasetStat[]): string | undefined {
  const starts = stats.map((s) => isoDay(s.periodStart ?? s.periodEnd)).filter((d): d is string => Boolean(d)).sort();
  const ends = stats.map((s) => isoDay(s.periodEnd ?? s.periodStart)).filter((d): d is string => Boolean(d)).sort();
  if (starts.length === 0 || ends.length === 0) return undefined;
  return temporalCoverageOf(starts[0], ends[ends.length - 1]);
}

const placeOf = (stat: DatasetStat) => ({
  "@type": stat.geographyType === "national" ? "Country" : "AdministrativeArea",
  name: stat.geographyName,
});

const UNIT_TEXT: Record<string, string> = {
  percent: "percent",
  eur: "EUR",
  "guest-nights": "guest nights",
  nights: "nights",
  days: "days",
  properties: "properties",
  people: "people",
  count: "count",
};

function statDistribution(extra: object[] = []) {
  return [
    {
      "@type": "DataDownload",
      name: "CSV",
      encodingFormat: "text/csv",
      contentUrl: `${SITE_URL}/statistics.csv`,
    },
    {
      "@type": "DataDownload",
      name: "JSON",
      encodingFormat: "application/json",
      contentUrl: `${SITE_URL}/statistics.json`,
    },
    ...extra,
  ];
}

export function buildStatsHubDatasetSchema(input: {
  name: string;
  description: string;
  stats: DatasetStat[];
  dateModified?: string | null;
  url?: string;
  id?: string;
}) {
  const coverage = coverageOfAll(input.stats);
  const published = input.stats.map((s) => s.publishedAt).filter((d): d is string => Boolean(d)).sort();
  const isHub = !input.url || input.url === STATS_HUB_URL;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": input.id ?? STATS_DATASET_ID,
    name: input.name,
    description: input.description,
    url: input.url ?? STATS_HUB_URL,
    inLanguage: "en-IE",
    isAccessibleForFree: true,
    keywords: ["short-term rentals", "short-term lets", "Airbnb", "self-catering", "Ireland", "tourism accommodation"],
    creator: organizationRef(),
    publisher: organizationRef(),
    ...(isHub ? {} : { isPartOf: { "@id": STATS_DATASET_ID } }),
    ...(published.length > 0 ? { datePublished: published[0] } : {}),
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    ...(coverage ? { temporalCoverage: coverage } : {}),
    spatialCoverage: { "@type": "Country", name: "Ireland" },
    distribution: statDistribution(),
    hasPart: input.stats.map((stat) => ({
      "@type": "Dataset",
      "@id": `${STATS_HUB_URL}/${stat.slug}#dataset`,
      name: stat.title,
      // Google requires a description on every Dataset, nested ones included.
      description: stat.statement,
      url: `${STATS_HUB_URL}/${stat.slug}`,
    })),
  };
}

export function buildStatDatasetSchema(stat: DatasetStat) {
  const url = `${STATS_HUB_URL}/${stat.slug}`;
  const coverage = temporalCoverageOf(stat.periodStart, stat.periodEnd);
  const sourceOrg = stat.source
    ? {
        "@type": "Organization",
        name: stat.source.publisher || stat.source.name,
        ...(stat.source.url ? { url: stat.source.url } : {}),
      }
    : undefined;
  // "Undated page" sources have no publication date to assert.
  const sourceDate = stat.sourceDatePrecision === "accessed" ? undefined : isoDay(stat.sourceDate);
  const sourceWork = {
    "@type": "CreativeWork",
    name: stat.sourceTitle,
    url: stat.sourceUrl,
    ...(sourceOrg ? { publisher: sourceOrg } : {}),
    ...(sourceDate ? { datePublished: sourceDate } : {}),
  };
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${url}#dataset`,
    name: stat.title,
    description: stat.statement,
    url,
    inLanguage: "en-IE",
    isAccessibleForFree: true,
    isPartOf: { "@id": STATS_DATASET_ID },
    // The figure's author is its source; Sos Stays only compiles and
    // publishes it (unless it is flagged as our own calculation).
    creator: stat.isOwnCalculation || !sourceOrg ? organizationRef() : sourceOrg,
    publisher: organizationRef(),
    isBasedOn: sourceWork,
    citation: sourceWork,
    ...(stat.publishedAt ? { datePublished: stat.publishedAt } : {}),
    ...(stat._updatedAt ? { dateModified: stat._updatedAt } : {}),
    ...(coverage ? { temporalCoverage: coverage } : {}),
    spatialCoverage: placeOf(stat),
    variableMeasured: {
      "@type": "PropertyValue",
      name: stat.title,
      value: typeof stat.numericValue === "number" ? stat.numericValue : stat.value,
      ...(stat.unit && UNIT_TEXT[stat.unit] ? { unitText: UNIT_TEXT[stat.unit] } : {}),
      description: stat.value,
    },
    distribution: statDistribution([
      { "@type": "DataDownload", name: "Infographic (PNG)", encodingFormat: "image/png", contentUrl: `${url}/image.png` },
      { "@type": "DataDownload", name: "Infographic (SVG)", encodingFormat: "image/svg+xml", contentUrl: `${url}/image.svg` },
    ]),
  };
}

// ---- Dataset (Short-Term Letting Law Tracker: planning applications) ----
//
// The tracker's counts are a Sos Stays compilation (creator and publisher)
// of an openly licensed public dataset, so the licence is stated and the
// source dataset is named with isBasedOn.

const TRACKER_URL = `${SITE_URL}/short-term-letting-law-tracker`;
export const TRACKER_DATASET_ID = `${TRACKER_URL}/planning-applications#dataset`;

export function buildTrackerDatasetSchema(input: {
  name: string;
  description: string;
  url: string;
  startDate: string;
  asOf: string;
  dateModified?: string | null;
  county?: string | null;
  count: number;
}) {
  const isNational = !input.county;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": isNational ? TRACKER_DATASET_ID : `${input.url}#dataset`,
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: "en-IE",
    isAccessibleForFree: true,
    keywords: ["short-term letting", "planning applications", "change of use", "retention", "Ireland", "Airbnb"],
    creator: organizationRef(),
    publisher: organizationRef(),
    license: "https://creativecommons.org/licenses/by/4.0/",
    ...(isNational ? {} : { isPartOf: { "@id": TRACKER_DATASET_ID } }),
    isBasedOn: {
      "@type": "Dataset",
      name: "National Planning Applications",
      url: "https://data.gov.ie/dataset/national-planning-applications",
      license: "https://creativecommons.org/licenses/by/4.0/",
      publisher: { "@type": "GovernmentOrganization", name: "Department of Housing, Local Government and Heritage" },
    },
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    temporalCoverage: `${input.startDate}/${input.asOf}`,
    spatialCoverage: input.county
      ? { "@type": "AdministrativeArea", name: `County ${input.county}`, containedInPlace: { "@type": "Country", name: "Ireland" } }
      : { "@type": "Country", name: "Ireland" },
    measurementTechnique: "Keyword matching of development descriptions, with manual review of ambiguous matches",
    variableMeasured: { "@type": "PropertyValue", name: "Planning applications for short-term letting received", value: input.count },
    distribution: [
      { "@type": "DataDownload", name: "CSV", encodingFormat: "text/csv", contentUrl: `${TRACKER_URL}/planning-applications.csv` },
      { "@type": "DataDownload", name: "JSON", encodingFormat: "application/json", contentUrl: `${TRACKER_URL}/planning-applications.json` },
    ],
  };
}

// ---- WebPage family (shared) ----
//
// Generic page-level node for index/info pages (stays, areas, shop, about,
// contact, legal...). Points at the shared WebSite/Organization @ids rather
// than redefining them, and only states what the caller passes in — nothing
// is hardcoded per page.
type WebPageType =
  | "WebPage"
  | "AboutPage"
  | "ContactPage"
  | "CollectionPage"
  | "SearchResultsPage";

export function buildWebPageSchema(opts: {
  type?: WebPageType;
  path: string;
  name: string;
  description?: string | null;
  headline?: string;
  dateModified?: string | null;
  mainEntityId?: string;
}) {
  const url = `${SITE_URL}${opts.path}`;
  return {
    "@context": "https://schema.org",
    "@type": opts.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: opts.name,
    ...(opts.headline ? { headline: opts.headline } : {}),
    ...(opts.description ? { description: opts.description } : {}),
    ...(opts.dateModified ? { dateModified: opts.dateModified } : {}),
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    ...(opts.mainEntityId ? { mainEntity: { "@id": opts.mainEntityId } } : {}),
  };
}

// BreadcrumbList for a top-level page (Home > Page), with an @id the
// WebPage node above points at.
export function buildTopLevelBreadcrumb(path: string, name: string) {
  return {
    ...buildBreadcrumbSchema([
      { name: "Home", url: SITE_URL },
      { name, url: `${SITE_URL}${path}` },
    ]),
    "@id": `${SITE_URL}${path}#breadcrumb`,
  };
}

// ItemList of things that live at their own URLs (stays, areas).
export function buildItemListSchema(opts: {
  path: string;
  name: string;
  items: { name: string; url: string; description?: string | null }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}${opts.path}#itemlist`,
    name: opts.name,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: item.url,
    })),
  };
}
