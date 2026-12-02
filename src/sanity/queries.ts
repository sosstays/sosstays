import { defineQuery } from "next-sanity";

// Shared SEO projection with fallback logic. `seo.title` and
// `seo.description` are never null — they resolve to the SEO override,
// then the page's own title, then an empty string. Keeps frontend
// metadata logic simple (see [slug]/page.tsx generateMetadata pattern).
// `image`/`imageAlt` fall back through every cover-image field name used
// across document types (coalesce just skips ones that don't exist on a
// given type) so every page/post gets a social share image and an alt text
// even when no custom Social Share Image was uploaded.
const seoProjection = `
  "seo": {
    "title": coalesce(seoTitle, name, title, areaName, ""),
    "description": coalesce(seoDescription, shortDescription, excerpt, ""),
    "image": coalesce(seoImage, heroImage, coverImage, gallery[0], heroImages[0]),
    "imageAlt": coalesce(seoImage.alt, heroImage.alt, coverImage.alt, gallery[0].alt, heroImages[0].alt, tags[0], name, title, areaName, ""),
    "noIndex": noIndex
  }
`;

// ---- Blog posts ----

export const BLOG_POSTS_QUERY = defineQuery(`
  *[_type == "blogPost" && market == $market && defined(slug.current)] | order(publishedAt desc) {
    _id,
    title,
    "slug": slug.current,
    excerpt,
    coverImage,
    publishedAt,
    "authorRef": authorRef->{ name, "slug": slug.current, photo },
    tags,
    featured
  }
`);

// Homepage blog grid: the newest featured post for the big tile, plus the
// newest few posts overall (the page drops the featured one and keeps two).
export const HOMEPAGE_BLOG_QUERY = defineQuery(`{
  "featured": *[_type == "blogPost" && market == $market && defined(slug.current) && featured == true && defined(coverImage)] | order(publishedAt desc) [0] {
    _id, title, "slug": slug.current, excerpt, coverImage
  },
  "recent": *[_type == "blogPost" && market == $market && defined(slug.current) && defined(coverImage)] | order(publishedAt desc) [0...3] {
    _id, title, "slug": slug.current, excerpt, coverImage
  }
}`);

// 3 most recent posts tagged "landlord" — used by the landlord-facing
// "worth a read while you wait" section, not the general blog index.
export const LANDLORD_BLOG_POSTS_QUERY = defineQuery(`
  *[_type == "blogPost" && market == $market && defined(slug.current) && "landlord" in tags] | order(publishedAt desc) [0...3] {
    _id,
    title,
    "slug": slug.current,
    excerpt,
    coverImage,
    publishedAt,
    tags
  }
`);

export const BLOG_POST_QUERY = defineQuery(`
  *[_type == "blogPost" && market == $market && slug.current == $slug][0] {
    _id,
    _updatedAt,
    title,
    "slug": slug.current,
    excerpt,
    coverImage,
    body,
    publishedAt,
    "authorRef": authorRef->{ name, "slug": slug.current, role, photo },
    tags,
    faqs,
    relatedAreaGuides[]-> {
      _id,
      areaName,
      "slug": slug.current,
      heroImage
    },
    promotedProperty-> {
      _id,
      name,
      "slug": slug.current,
      location,
      shortDescription,
      priceLabel,
      "coverImage": gallery[0]
    },
    "relatedPosts": *[_type == "blogPost" && market == $market && defined(slug.current) && _id != ^._id] | order(publishedAt desc) [0...3] {
      _id,
      title,
      "slug": slug.current,
      coverImage,
      tags,
      publishedAt
    },
    ${seoProjection}
  }
`);

// ---- Property pages ----

export const PROPERTY_PAGES_QUERY = defineQuery(`
  *[_type == "propertyPage" && market == $market && defined(slug.current) && hiddenFromListings != true] | order(name asc) {
    _id,
    name,
    "slug": slug.current,
    location,
    shortDescription,
    sleeps,
    "coverImage": gallery[0],
    uplistingPropertySlug,
    uplistingPropertyId,
    wholeHouseAvailabilityId,
    roomTypes[] {
      name,
      roomId,
      image,
      bedConfiguration,
      guests
    }
  }
`);

export const PROPERTY_PAGE_QUERY = defineQuery(`
  *[_type == "propertyPage" && market == $market && slug.current == $slug][0] {
    _id,
    name,
    "slug": slug.current,
    location,
    city,
    region,
    country,
    "geo": geo{lat, lng},
    locationLink,
    googlePlaceId,
    shortDescription,
    fullDescription,
    gallery,
    galleryPromotion {
      enabled,
      highlights[] {
        headline,
        description,
        image {
          ...,
          alt
        },
        supportingImages[] {
          ...,
          alt
        },
        ctaLabel,
        ctaHref
      },
      delaySeconds,
      autoplaySeconds
    },
    "videoUrl": video.asset->url,
    "videoMimeType": video.asset->mimeType,
    roomTypes,
    amenities,
    sleeps,
    priceLabel,
    offerMinPrice,
    offerMaxPrice,
    bedrooms,
    beds,
    bathrooms,
    propertyType,
    reviewScore,
    reviewCount,
    reviewCategories,
    reviewSource,
    reviewSourceUrl,
    reviewAsOf,
    uplistingPropertySlug,
    uplistingPropertyId,
    wholeHouseAvailabilityId,
    faqs,
    "addOns": *[
      _type == "shopProduct" && offerAsAddOn == true &&
      (count(addOnProperties) == 0 || !defined(addOnProperties) || ^._id in addOnProperties[]._ref)
    ] | order(name asc) {
      _id,
      name,
      "description": shortDescription,
      price,
      image
    },
    relatedAreaGuides[]-> {
      _id,
      areaName,
      "slug": slug.current,
      heroImage,
      introduction
    },
    ${seoProjection}
  }
`);

// Lean projection for the /stays/[slug]/book checkout flow — just enough to
// resolve a slug to its Uplisting property id and display a summary.
export const PROPERTY_BOOKING_QUERY = defineQuery(`
  *[_type == "propertyPage" && market == $market && slug.current == $slug][0] {
    _id,
    name,
    "slug": slug.current,
    location,
    sleeps,
    "coverImage": gallery[0],
    uplistingPropertyId,
    "addOns": *[
      _type == "shopProduct" && offerAsAddOn == true &&
      (count(addOnProperties) == 0 || !defined(addOnProperties) || ^._id in addOnProperties[]._ref)
    ] | order(name asc) {
      _id,
      name,
      "description": shortDescription,
      price,
      image
    }
  }
`);

// ---- Area guides ----

export const AREA_GUIDES_QUERY = defineQuery(`
  *[_type == "areaGuide" && market == $market && defined(slug.current)] | order(areaName asc) {
    _id,
    areaName,
    "slug": slug.current,
    heroImage,
    introduction
  }
`);

export const AREA_GUIDE_QUERY = defineQuery(`
  *[_type == "areaGuide" && market == $market && slug.current == $slug][0] {
    _id,
    areaName,
    "slug": slug.current,
    heroImage,
    introduction,
    thingsToDo,
    travelNotes,
    faqs,
    "featuredProperties": (featuredProperties[]->{
      _id,
      name,
      "slug": slug.current,
      location,
      shortDescription,
      sleeps,
      "coverImage": gallery[0],
      "gallery": gallery[0...3],
      uplistingPropertySlug,
      hiddenFromListings
    })[hiddenFromListings != true],
    "relatedBlogPosts": *[_type == "blogPost" && market == $market && references(^._id)] {
      _id,
      title,
      "slug": slug.current,
      excerpt,
      coverImage,
      tags
    },
    ${seoProjection}
  }
`);

// ---- Landlord pages ----

export const LANDLORD_PAGE_QUERY = defineQuery(`
  *[_type == "landlordPage" && market == $market && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    heroHeading,
    heroStatement,
    proofPoints,
    body,
    faqs,
    ctaLabel,
    ctaUrl,
    ${seoProjection}
  }
`);

export const LANDLORD_PAGES_QUERY = defineQuery(`
  *[_type == "landlordPage" && market == $market && defined(slug.current)] | order(_createdAt asc) {
    _id,
    title,
    "slug": slug.current,
    heroHeading,
    heroStatement,
    proofPoints,
    body,
    faqs,
    ctaLabel,
    ctaUrl,
    ${seoProjection}
  }
`);

// ---- Landlord audience tabs (singleton) ----

export const AUDIENCE_TABS_QUERY = defineQuery(`
  *[_type == "audienceTabs" && _id == "audienceTabs-" + $market][0] {
    eyebrow,
    tabs[] {
      label,
      heading,
      body,
      checklist,
      image
    }
  }
`);

// ---- Site settings (singleton) ----

export const SITE_SETTINGS_QUERY = defineQuery(`
  *[_type == "siteSettings" && _id == "siteSettings-" + $market][0] {
    siteName,
    defaultSeoTitle,
    defaultSeoDescription,
    defaultSeoImage,
    businessName,
    contactEmail,
    description,
    telephone,
    address,
    googlePlaceId,
    bookingSubdomainUrl,
    socialLinks[] {
      platform,
      url
    }
  }
`);

// The editor-controlled display order for property listings (homepage
// featured stays, /stays, the corporate-stays grid) — a drag-reorderable
// array of propertyPage references on the siteSettings singleton. See
// lib/propertyOrder.ts, which applies this order to a fetched property
// list; a property left off this list falls back to appearing after the
// ordered ones, alphabetically.
export const PROPERTY_ORDER_QUERY = defineQuery(`
  *[_type == "siteSettings" && _id == "siteSettings-" + $market][0] {
    "orderedSlugs": propertyOrder[]->slug.current
  }
`);

// ---- Bespoke Ireland trip page (singleton, CMS-driven) ----

export const BESPOKE_TRIP_PAGE_QUERY = defineQuery(`
  *[_type == "bespokeTripPage" && _id == "bespokeTripPage-" + $market][0] {
    heroSectionId,
    heroEyebrow,
    heading,
    subhead,
    heroParagraph,
    heroImage,
    detailsSectionId,
    detailsEyebrow,
    detailsHeading,
    detailsHeadingAccent,
    detailItems[] { label, icon, image },
    howSectionId,
    howItWorksHeading,
    howItWorksSteps[] { title, text },
    arrangeSectionId,
    whatWeArrangeHeading,
    whatWeArrangeItems,
    housesSectionId,
    housesHeading,
    houses[]-> {
      _id, name, "slug": slug.current, location, shortDescription,
      "coverImage": gallery[0]
    },
    housesFooterNote,
    areasSectionId,
    areasEyebrow,
    areasHeading,
    areaGuides[]-> {
      _id, areaName, "slug": slug.current, heroImage
    },
    moreAreasLabel,
    moreAreasDescription,
    itinerariesSectionId,
    itinerariesHeading,
    itineraries[] { title, text },
    usSectionId,
    usHeading,
    usItems[] { title, body },
    faqSectionId,
    faqHeading,
    faqs[] { question, answer },
    enquireSectionId,
    enquireHeading,
    enquireText,
    ${seoProjection}
  }
`);

// ---- Gift Maker page (singleton) ----
// Editorial copy only — the wizard tool itself reads the shop catalogue
// live via SHOP_PRODUCTS_QUERY, not this document.
export const GIFT_MAKER_PAGE_QUERY = defineQuery(`
  *[_type == "giftMakerPage" && _id == "giftMakerPage-" + $market][0] {
    heroSectionId,
    heroEyebrow,
    heading,
    subhead,
    heroParagraph,
    heroImage,
    whySectionId,
    whyHeading,
    whyItems[] { title, text },
    howSectionId,
    howHeading,
    howSteps[] { title, text },
    faqSectionId,
    faqHeading,
    faqs[] { question, answer },
    ctaSectionId,
    ctaHeading,
    ctaText,
    ${seoProjection}
  }
`);

// ---- Footer (singleton) ----

export const FOOTER_QUERY = defineQuery(`
  *[_type == "footer" && _id == "footer-" + $market][0] {
    tagline,
    columns[] {
      title,
      links[] {
        label,
        href
      }
    },
    seoLinksTitle,
    seoLinks[] {
      label,
      href
    },
    companyInfo,
    legalLinks[] {
      label,
      href
    },
    copyrightText
  }
`);

// ---- Navigation (singleton) ----

export const NAVIGATION_QUERY = defineQuery(`
  *[_type == "navigation" && _id == "navigation-" + $market][0] {
    guestNavLinks[] {
      label,
      href
    },
    landlordNavLinks[] {
      label,
      href
    }
  }
`);

// ---- Market content index (drives nav/footer link filtering) ----

export const MARKET_CONTENT_QUERY = defineQuery(`
  {
    "docs": *[_type in ["propertyPage", "areaGuide", "blogPost", "landlordPage"] && market == $market && defined(slug.current)] {
      _type,
      "slug": slug.current
    },
    "singletons": *[_type in ["aboutPage", "corporateStaysPage", "privacyPolicyPage", "termsPage", "shopPage"] && _id == _type + "-" + $market]._type
  }
`);

// ---- Country switcher (shared singleton) ----

export const COUNTRY_SWITCHER_QUERY = defineQuery(`
  *[_type == "countrySwitcher" && _id == "countrySwitcher"][0] {
    countries[] {
      label,
      code,
      market,
      url
    }
  }
`);

// ---- Privacy policy (singleton) ----

export const PRIVACY_POLICY_QUERY = defineQuery(`
  *[_type == "privacyPolicyPage" && _id == "privacyPolicyPage-" + $market][0] {
    title,
    lastUpdated,
    body,
    ${seoProjection}
  }
`);

// ---- Terms & conditions (singleton) ----

export const TERMS_PAGE_QUERY = defineQuery(`
  *[_type == "termsPage" && _id == "termsPage-" + $market][0] {
    title,
    lastUpdated,
    body,
    ${seoProjection}
  }
`);

// ---- Homepage hero (singleton) ----

export const HERO_SECTION_QUERY = defineQuery(`
  *[_type == "heroSection" && _id == "heroSection-" + $market][0] {
    eyebrow,
    heading,
    body,
    subBody,
    image,
    primaryCtaLabel,
    primaryCtaUrl,
    secondaryCtaLabel,
    secondaryCtaUrl,
    heroSectionId,
    landlordBannerSectionId,
    areasSectionId,
    instagramSectionId,
    blogSectionId,
    landlordsSectionId,
    bespokeTripSectionId
  }
`);

// ---- Homepage: search prompts, bottom menu, partner initiatives (singleton) ----

export const HOME_PAGE_QUERY = defineQuery(`
  *[_type == "homePage" && _id == "homePage-" + $market][0] {
    headerCtaLabel,
    headerCtaUrl,
    searchPrompts[] {
      typedText,
      chipLabel,
      location,
      property->{
        name,
        location,
        "image": coalesce(homepageImage, gallery[0])
      }
    },
    dockMenus[] {
      label,
      links[] {
        label,
        href,
        note
      }
    },
    initiativesHeading,
    initiatives[] {
      _key,
      title,
      tagline,
      tagLabel,
      image,
      href
    }
  }
`);

// Area guides for the bottom menu's default "Areas" list (see lib/siteDock.ts).
export const DOCK_AREAS_QUERY = defineQuery(`
  *[_type == "areaGuide" && market == $market && defined(slug.current)] | order(areaName asc) [0...4] {
    areaName, "slug": slug.current
  }
`);

// ---- Homepage hosts module (singleton) ----

export const HOSTS_MODULE_QUERY = defineQuery(`
  *[_type == "hostsModule" && _id == "hostsModule-" + $market][0] {
    hostsSectionId,
    eyebrow,
    heading,
    body,
    commissionRate,
    commissionLabel,
    commissionSuffix,
    commissionNote,
    ctaLabel,
    ctaUrl,
    stepperEyebrow,
    stepperHeading,
    steps[] {
      title,
      bullets,
      image
    },
    marqueeHeading,
    marqueeSubtext
  }
`);

// ---- Corporate Stays page (singleton) ----

export const CORPORATE_STAYS_PAGE_QUERY = defineQuery(`
  *[_type == "corporateStaysPage" && _id == "corporateStaysPage-" + $market][0] {
    heroSectionId,
    heroBadge,
    heroHeading,
    heroBody,
    heroPrimaryCtaLabel,
    heroSecondaryCtaLabel,
    heroFacts,
    heroImages,
    whoSectionId,
    whoEyebrow,
    whoHeading,
    whoBody,
    whoCards[] {
      title,
      body,
      image
    },
    howSectionId,
    howEyebrow,
    howHeading,
    howBody,
    howSteps[] {
      title,
      body
    },
    coverageSectionId,
    coverageEyebrow,
    coverageHeading,
    coverageAreas[] {
      county,
      live,
      body
    },
    coverageNote,
    includedSectionId,
    includedEyebrow,
    includedHeading,
    includedFeatures[] {
      title,
      body,
      icon
    },
    partnerSectionId,
    partnerEyebrow,
    partnerHeading,
    partnerBody,
    partnerCtaLabel,
    partnerCtaUrl,
    faqSectionId,
    faqEyebrow,
    faqHeading,
    faqs[] {
      question,
      answer
    },
    closingSectionId,
    closingHeading,
    closingBody,
    ${seoProjection}
  }
`);

// ---- List Your Property page (singleton) ----
// Public corporate-stay property submission form at
// /corporate-stays/list-your-property — only the hero banner's copy is
// CMS-driven; the form itself is not.
export const LIST_YOUR_PROPERTY_PAGE_QUERY = defineQuery(`
  *[_type == "listYourPropertyPage" && _id == "listYourPropertyPage-" + $market][0] {
    heroSectionId,
    heroEyebrow,
    heroHeading,
    heroBody,
    howSectionId,
    howHeading,
    howIntro,
    howItems[] {
      title,
      body
    },
    formSectionId,
    ${seoProjection}
  }
`);

// ---- About page (singleton) ----

export const ABOUT_PAGE_QUERY = defineQuery(`
  *[_type == "aboutPage" && _id == "aboutPage-" + $market][0] {
    heroSectionId,
    heroBadge,
    heroHeading,
    heroSubtext,
    heroImage,
    introSectionId,
    introParagraph1,
    introParagraph2,
    introParagraph3,
    whatWeDoSectionId,
    whatWeDoEyebrow,
    whatWeDoItems[] {
      title,
      body,
      image
    },
    coverageSectionId,
    coverageEyebrow,
    coverageHeading,
    coverageBody,
    coverageImage,
    regions[] {
      name,
      status,
      muted
    },
    staysSectionId,
    staysHeading,
    featuredStays[] {
      name,
      href,
      location,
      description,
      image
    },
    teamSectionId,
    teamEyebrow,
    teamHeading,
    teamIntro,
    teamMembers[] {
      name,
      title,
      plainTitle,
      highlights[] {
        icon,
        text
      },
      photo
    },
    workWithUsSectionId,
    workWithUsEyebrow,
    workWithUsHeading,
    workWithUsIntro,
    workWithUsCategories[] {
      title,
      body
    },
    workWithUsContactLine,
    ownershipSectionId,
    ownershipHeading,
    ownershipBody,
    ownershipCroLinkLabel,
    ownershipCroLinkUrl,
    reachUsSectionId,
    reachUsHeading,
    reachUsEmail,
    reachUsWhatsapp,
    reachUsWhatsappUrl,
    reachUsInstagramHandle,
    reachUsInstagramUrl,
    faqSectionId,
    faqHeading,
    faqs[] {
      question,
      answer
    },
    ${seoProjection}
  }
`);

// Onboarded properties for the corporate-stays "Partner with us" image
// grid — a live query against propertyPage, not stored on the singleton
// above, so the grid never goes stale as properties are added or removed.
// Fetches every property so the page can apply the editor-set
// propertyOrder (see lib/propertyOrder.ts) before slicing down to 8 — see
// the equivalent note on HOMEPAGE_QUERY.
export const CORPORATE_ONBOARDED_PROPERTIES_QUERY = defineQuery(`
  *[_type == "propertyPage" && market == $market && defined(slug.current) && hiddenFromListings != true] | order(name asc) {
    _id,
    name,
    "slug": slug.current,
    location,
    "coverImage": gallery[0]
  }
`);

// ---- Partners ----

export const PARTNERS_PAGE_QUERY = defineQuery(`
  *[_type == "partnersPage" && _id == "partnersPage-" + $market][0] {
    heroSectionId,
    heroBadge,
    heroHeading,
    heroSubtext,
    heroImage,
    introSectionId,
    introParagraph1,
    introParagraph2,
    introParagraph3,
    tiersSectionId,
    tiersEyebrow,
    tiersHeading,
    tiers[] {
      title,
      body
    },
    tiersNote,
    whoWeWantSectionId,
    whoWeWantEyebrow,
    whoWeWantHeading,
    whoWeWantCategories[] {
      title,
      body,
      tag
    },
    spotlightSectionId,
    spotlightHeading,
    spotlightBody,
    spotlightImage,
    directorySectionId,
    directoryEyebrow,
    directoryHeading,
    becomePartnerSectionId,
    becomePartnerEyebrow,
    becomePartnerHeading,
    becomePartnerIntro,
    ${seoProjection}
  }
`);

// All partner directory entries — a live query against the repeatable
// "partner" document type, not stored on the partnersPage singleton
// above, so the directory never goes stale as partners are added or
// removed (same pattern as CORPORATE_ONBOARDED_PROPERTIES_QUERY).
export const PARTNERS_QUERY = defineQuery(`
  *[_type == "partner" && market == $market] | order(featured desc, name asc) {
    _id,
    name,
    "slug": slug.current,
    tagline,
    category,
    description,
    href,
    featured,
    image,
    profileHref
  }
`);

export const PARTNER_BY_SLUG_QUERY = defineQuery(`
  *[_type == "partner" && market == $market && featured == true && slug.current == $slug][0] {
    _id,
    name,
    "slug": slug.current,
    tagline,
    category,
    description,
    href,
    featured,
    image,
    profileHref,
    profileIntro,
    profileBody
  }
`);

// Only slugs without a profileHref override — those partners' profile
// pages redirect elsewhere (see PartnerProfilePage), so there's nothing
// to statically generate at /partners/[slug] for them.
export const FEATURED_PARTNER_SLUGS_QUERY = defineQuery(`
  *[_type == "partner" && market == $market && featured == true && defined(slug.current) && !defined(profileHref)][].slug.current
`);

// ---- Homepage feed ----

// Fetches every property (not just the featured 3) so the page can apply
// the editor-set propertyOrder (see lib/propertyOrder.ts) before slicing
// down to the first 3 for the "A few places to start" section — slicing
// in GROQ first would lock that section to alphabetical order regardless
// of propertyOrder.
export const HOMEPAGE_QUERY = defineQuery(`{
  "properties": *[_type == "propertyPage" && market == $market && defined(slug.current) && hiddenFromListings != true] | order(name asc) {
    _id, name, "slug": slug.current, location, destinationHeading, shortDescription, sleeps,
    homepageImage,
    "coverImage": gallery[0], "gallery": gallery[0...3]
  },
  "areas": *[_type == "areaGuide" && market == $market && defined(slug.current)] | order(areaName asc) [0...4] {
    _id, areaName, "slug": slug.current, heroImage, introduction
  }
}`);

// ---- Landing pages (standalone marketing/campaign pages, site root) ----

export const LANDING_PAGE_QUERY = defineQuery(`
  *[_type == "landingPage" && slug.current == $slug && (market == $market || (!defined(market) && $market == "ie"))][0] {
    _id,
    title,
    "slug": slug.current,
    heroEyebrow,
    heroHeadline,
    heroSubtext,
    heroTags,
    heroImage,
    primaryCtaLabel,
    primaryCtaUrl,
    secondaryCtaLabel,
    secondaryCtaUrl,
    marqueeItems,
    distanceStat,
    distanceLabel,
    destinationName,
    distanceText,
    geographyHeading,
    proximityStats[] {
      value,
      label
    },
    directBookingBadge,
    directBookingHeadline,
    directBookingText,
    directBookingSavingsPercent,
    directBookingComparisonNote,
    roomsHeading,
    featuredProperty-> {
      _id,
      name,
      "slug": slug.current,
      location,
      shortDescription,
      sleeps,
      bedrooms,
      beds,
      bathrooms,
      reviewScore,
      reviewCount,
      amenities,
      roomTypes,
      "coverImage": gallery[0],
      "gallery": gallery[0...3],
      uplistingPropertySlug,
      uplistingPropertyId
    },
    infoSections[] {
      eyebrow,
      heading,
      body,
      layout,
      videoUrl,
      items[] {
        title,
        description,
        tag,
        image,
        link
      }
    },
    pricingTiers[] {
      amount,
      label
    },
    pricingNote,
    pricingLink,
    pricingLinkLabel,
    itineraryEyebrow,
    itineraryHeading,
    itineraryText,
    itineraryDays[] {
      dayLabel,
      items[] {
        time,
        title,
        description
      }
    },
    relatedAreaGuide-> {
      areaName,
      "slug": slug.current,
      thingsToDo
    },
    finalCtaHeadline,
    finalCtaText,
    finalCtaSecondaryLabel,
    finalCtaSecondaryUrl,
    stickyBarEnabled,
    ${seoProjection}
  }
`);

// ---- Sitemap ----

export const SITEMAP_QUERY = defineQuery(`
  *[_type in ["blogPost", "propertyPage", "areaGuide", "landlordPage", "landingPage"] && defined(slug.current) && (noIndex == false || (noIndex != true && $market == "ie")) && (market == $market || (_type == "landingPage" && $market == "ie"))] {
    _type,
    "slug": slug.current,
    "href": select(
      _type == "blogPost" => "/blog/" + slug.current,
      _type == "propertyPage" => "/stays/" + slug.current,
      _type == "areaGuide" => "/areas/" + slug.current,
      _type == "landlordPage" => "/landlords/" + slug.current,
      "/" + slug.current
    ),
    _updatedAt
  }
`);

// Singleton-backed static pages (about, corporate-stays, privacy-policy,
// terms) — the sitemap wants their real _updatedAt and noIndex flag rather
// than treating them as unchanging routes.
export const SITEMAP_SINGLETONS_QUERY = defineQuery(`
  *[_type in ["aboutPage", "corporateStaysPage", "privacyPolicyPage", "termsPage", "bespokeTripPage", "giftMakerPage", "partnersPage", "shopPage"] && _id == _type + "-" + $market] {
    "href": select(
      _type == "aboutPage" => "/about",
      _type == "corporateStaysPage" => "/corporate-stays",
      _type == "privacyPolicyPage" => "/privacy-policy",
      _type == "termsPage" => "/terms-and-conditions",
      _type == "bespokeTripPage" => "/bespoke-ireland-trip",
      _type == "giftMakerPage" => "/gift-maker",
      _type == "partnersPage" => "/partners",
      _type == "shopPage" => "/shop"
    ),
    _updatedAt,
    noIndex
  }
`);

// ---- llms.txt ----
// Same shape as the sitemap query, but keeps a title + one-line summary
// per entry so llms.txt can render human/LLM-readable link descriptions
// instead of bare URLs.
export const LLMS_TXT_QUERY = defineQuery(`
{
  "settings": *[_type == "siteSettings" && _id == "siteSettings-" + $market][0] {
    siteName,
    defaultSeoDescription,
    businessName,
    contactEmail,
    socialLinks
  },
  "entries": *[_type in ["blogPost", "propertyPage", "areaGuide", "landlordPage", "landingPage"] && defined(slug.current) && (noIndex == false || (noIndex != true && $market == "ie")) && (market == $market || (_type == "landingPage" && $market == "ie"))] {
    _type,
    "href": select(
      _type == "blogPost" => "/blog/" + slug.current,
      _type == "propertyPage" => "/stays/" + slug.current,
      _type == "areaGuide" => "/areas/" + slug.current,
      _type == "landlordPage" => "/landlords/" + slug.current,
      "/" + slug.current
    ),
    "title": coalesce(name, title, areaName, ""),
    "summary": coalesce(shortDescription, excerpt, heroStatement, pt::text(introduction), "")
  }
}
`);

// ---- Pricing page ----
// Only counties with `live == true` get real stats + the "live data"
// badge on /pricing — everything else falls back to the "expanding"
// state in src/lib/pricingCounties.ts. See the honesty-in-projections
// principle: never fabricate these figures in code.
export const COUNTY_PRICING_STATS_QUERY = defineQuery(`
  *[_type == "countyPricingStats" && live == true] {
    county,
    adr,
    occupancy,
    annualRevenue,
    statsSourceNote,
    realExample,
    drivers,
    faqs
  }
`);

// ---- Shop ----

export const SHOP_PAGE_QUERY = defineQuery(`
  *[_type == "shopPage" && _id == "shopPage-" + $market][0] {
    heroSectionId,
    heroEyebrow,
    heroHeading,
    heroSubtext,
    heroStats[] {
      value,
      label
    },
    shelvesSectionId,
    vouchersBlurb,
    goodsBlurb,
    ${seoProjection}
  }
`);

export const SHOP_PRODUCTS_QUERY = defineQuery(`
  *[_type == "shopProduct" && enabled != false] | order(kind asc, name asc) {
    _id,
    kind,
    name,
    tagline,
    badge,
    price,
    unit,
    maxQuantity,
    image,
    shortDescription,
    description,
    includes,
    deliveryNote,
    "allowStayDelivery": coalesce(allowStayDelivery, true),
    "allowAddressDelivery": coalesce(allowAddressDelivery, true)
  }
`);

// Single item for /shop/checkout — same shape as SHOP_PRODUCTS_QUERY's
// projection, just one document by id instead of the whole shelf.
export const SHOP_PRODUCT_BY_ID_QUERY = defineQuery(`
  *[_type == "shopProduct" && _id == $id && enabled != false][0] {
    _id,
    kind,
    name,
    tagline,
    badge,
    price,
    unit,
    maxQuantity,
    image,
    shortDescription,
    description,
    includes,
    deliveryNote,
    "allowStayDelivery": coalesce(allowStayDelivery, true),
    "allowAddressDelivery": coalesce(allowAddressDelivery, true)
  }
`);

// Minimal property list for the "which stay is this for" picker on a
// goods purchase — deliberately leaner than PROPERTY_PAGES_QUERY, which
// pulls a lot more than a delivery picker needs.
export const SHOP_DELIVERY_PROPERTIES_QUERY = defineQuery(`
  *[_type == "propertyPage" && market == $market && defined(slug.current) && hiddenFromListings != true] | order(name asc) {
    _id,
    name,
    "slug": slug.current
  }
`);

export const PROMO_GRID_QUERY = defineQuery(`
  *[_type == "promoGrid" && _id == "promoGrid-" + $market][0] {
    promoSectionId,
    heading,
    note,
    promos[] {
      _key,
      title,
      subtitle,
      link,
      image
    }
  }
`);

// ---- Authors ----

export const AUTHOR_QUERY = defineQuery(`
  *[_type == "author" && slug.current == $slug][0] {
    _id,
    name,
    "slug": slug.current,
    role,
    bio,
    photo,
    sameAs,
    "posts": *[_type == "blogPost" && market == $market && defined(slug.current) && authorRef._ref == ^._id] | order(publishedAt desc) {
      _id,
      title,
      "slug": slug.current,
      excerpt,
      coverImage,
      tags,
      publishedAt
    }
  }
`);

// ---- Redirects ----
// Read by src/proxy.ts. Not market-scoped: a redirect only ever fires for a
// path that was requested, so an entry for another market's URL is inert.
export const REDIRECTS_QUERY = defineQuery(`
  *[_type == "redirect" && defined(from) && defined(to)] { from, to, permanent }
`);

// ---- Reviews ----
// Approved reviews for one property, newest stay first.
export const PROPERTY_REVIEWS_QUERY = defineQuery(`
  *[_type == "review" && approved == true && property._ref == $propertyId] | order(stayYear desc, stayMonth desc, _createdAt desc) {
    _id,
    guestFirstName,
    stayMonth,
    stayYear,
    rating,
    text,
    source,
    sourceUrl
  }
`);

// ---- Statistics hub (/statistics) ----
// One query feeds every statistics page, the CSV/JSON feeds, the embeds
// and the sitemap: the set is small (tens of figures) and hand-curated, so
// one cached fetch is cheaper than a query per page. Only documents that
// are published in Sanity come back (no token, published perspective), and
// of those only status "published" or "superseded": a superseded figure
// keeps its page, with a notice pointing at its replacement.
const statSeoProjection = `
  "seo": {
    "title": coalesce(seoTitle, title, ""),
    "description": coalesce(seoDescription, statement, intro, ""),
    "image": seoImage,
    "noIndex": noIndex
  }
`;

export const STATS_DATA_QUERY = defineQuery(`{
  "hub": *[_type == "statsHub" && _id == "statsHub-" + $market][0] {
    _updatedAt,
    title,
    intro,
    "featuredSlugs": featuredStats[]->slug.current,
    howToCite,
    faqs[] { question, answer },
    methodology,
    correctionPolicy,
    correctionsEmail,
    ${statSeoProjection}
  },
  "categories": *[_type == "statCategory" && market == $market && defined(slug.current)] | order(order asc, title asc) {
    _id,
    _updatedAt,
    title,
    "slug": slug.current,
    intro,
    order,
    ${statSeoProjection}
  },
  "sources": *[_type == "statSource" && market == $market] | order(name asc) {
    _id,
    name,
    publisher,
    url,
    licence,
    lastChecked,
    checkFrequency
  },
  "stats": *[_type == "statDataPoint" && market == $market && defined(slug.current) && status in ["published", "superseded"]] | order(publishedAt desc, title asc) {
    _id,
    _updatedAt,
    title,
    "slug": slug.current,
    value,
    unit,
    unitLabel,
    numericValue,
    statement,
    explanation,
    periodLabel,
    periodStart,
    periodEnd,
    geographyType,
    geographyName,
    "category": category->{ title, "slug": slug.current },
    "source": source->{ _id, name, publisher, url, licence },
    sourceTitle,
    sourceDate,
    sourceDatePrecision,
    sourceUrl,
    sourceLocation,
    sourceQuote,
    isOwnCalculation,
    methodNote,
    lastVerified,
    chartType,
    chartSeries[] { label, value, display, highlight },
    status,
    publishedAt,
    changeNote,
    "supersededBy": supersededBy->{ title, "slug": slug.current, value, periodLabel },
    "supersedes": *[_type == "statDataPoint" && status == "superseded" && supersededBy._ref == ^._id] { title, "slug": slug.current, value, periodLabel },
    ${statSeoProjection}
  }
}`);

// ---- Short-Term Letting Law Tracker (/short-term-letting-law-tracker) ----
// One query for every tracker page, feed, graphic and the sitemap. Only
// published documents come back, and of the applications only those a
// person approved or the weekly job auto-published ("provisional"):
// "needs review" and "excluded" records never leave Sanity. The
// description is the reviewer's override where one was written.
export const TRACKER_DATA_QUERY = defineQuery(`{
  "hub": *[_type == "trackerHub" && _id == "trackerHub-" + $market][0] {
    _updatedAt,
    title,
    intro,
    statusItems[] { label, value, detail, sourceName, sourceUrl, asOf, confirmed },
    relatedLinks[] { label, href, description },
    faqs[] { question, answer },
    countStartDate,
    countStartLabel,
    countStartSourceUrl,
    minDecidedForRates,
    minForCountyPage,
    methodology,
    knownGaps,
    correctionPolicy,
    correctionsEmail,
    "seo": {
      "title": coalesce(seoTitle, title, ""),
      "description": coalesce(seoDescription, intro, ""),
      "image": seoImage,
      "noIndex": noIndex
    }
  },
  "state": *[_type == "trackerState" && _id == "trackerState-" + $market][0] {
    updatedAt,
    dataAsOf,
    coverage[] { authority, county, latestReceived, stale }
  },
  "milestones": *[_type == "trackerMilestone" && market == $market && defined(date) && defined(title)] | order(date desc) {
    _id,
    _updatedAt,
    title,
    date,
    kind,
    summary,
    sourceName,
    sourceUrl,
    sourceDate,
    confirmed,
    unconfirmedNote
  },
  "applications": *[_type == "trackerApplication" && market == $market && reviewStatus in ["approved", "auto"] && defined(receivedDate)] | order(receivedDate desc) {
    _id,
    _updatedAt,
    planningRef,
    planningAuthority,
    county,
    area,
    "description": coalesce(publicDescription, description),
    applicationType,
    receivedDate,
    outcome,
    decision,
    decisionDate,
    status,
    appealRef,
    appealDecision,
    fileUrl,
    category,
    reviewStatus,
    lastUpdated
  }
}`);

// ---- Host Resource Hub (/resources) ----
// An item only resolves when what it points at is published: a draft-only
// blog post gives a null href and the item is dropped (see lib/resources).
const resourceItemProjection = `
  "id": _id,
  "title": coalesce(title, post->title),
  "href": select(
    linkType == "post" => "/blog/" + post->slug.current,
    linkType == "page" => path,
    linkType == "external" => url
  ),
  "external": linkType == "external",
  source,
  "postSlug": post->slug.current,
  "image": post->coverImage,
  whyRead,
  stage,
  format,
  "featured": featured == true,
  lastChecked
`;

const resourceStageProjection = `
  buttonLabel,
  "sectionOrder": sectionOrder[]->slug.current,
  leadHeading,
  leadText,
  "featuredItems": featuredItems[]->{ ${resourceItemProjection} },
  cta,
  searchPrompts,
  guideTitle,
  guideIntro,
  guideSeoTitle,
  guideSeoDescription
`;

export const RESOURCE_HUB_QUERY = defineQuery(`
  *[_type == "resourceHub" && _id == "resourceHub-" + $market][0] {
    title,
    intro,
    stageQuestion,
    showAllLabel,
    "sections": sections[]->{
      "id": _id,
      "slug": slug.current,
      title,
      intro,
      icon,
      "rulesContent": rulesContent == true,
      "items": items[]->{ ${resourceItemProjection} },
      nextStep,
      softLink,
      seoTitle,
      seoDescription,
      seoImage,
      noIndex,
      "updatedAt": _updatedAt
    },
    keyDates[] { date, label, sourceName, sourceUrl },
    keyDatesLastChecked,
    formHeading,
    formIntro,
    faqs[] { question, answer },
    researching { ${resourceStageProjection} },
    hosting { ${resourceStageProjection} },
    seoTitle,
    seoDescription,
    seoImage,
    noIndex,
    "updatedAt": _updatedAt
  }
`);

// Which hub section (if any) lists this blog post, for the "Part of the
// Host Resource Hub" link on the post. Only sections the published hub
// actually shows count.
export const RESOURCE_BACKLINK_QUERY = defineQuery(`
  *[_type == "resourceSection" && market == $market
    && _id in *[_type == "resourceHub" && _id == "resourceHub-" + $market][0].sections[]._ref
    && count(items[@->post._ref == $postId]) > 0][0] {
    title,
    "slug": slug.current
  }
`);
