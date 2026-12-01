// Types for the Host Resource Hub (/resources). Hand-written rather than
// generated: see the note on typegen in the README's hub section.

export type Stage = "researching" | "hosting";
export type ItemStage = Stage | "both";
export type ItemFormat = "guide" | "checklist" | "tool" | "template" | "official";

export const STAGES: readonly Stage[] = ["researching", "hosting"];

export function isStage(value: unknown): value is Stage {
  return value === "researching" || value === "hosting";
}

export type HubLink = { label: string; href: string };

export type ResourceItem = {
  id: string;
  title: string;
  href: string;
  /** True for an official source on another site. */
  external: boolean;
  /** Publisher of an external source, e.g. "Revenue". */
  source?: string | null;
  /** For a blog post: its slug, used to link posts back to their section. */
  postSlug?: string | null;
  whyRead: string;
  stage: ItemStage;
  format: ItemFormat;
  featured: boolean;
  /** Cover image of the blog post this item links to (a Sanity image), if any. */
  image?: { asset?: unknown; alt?: string | null } | null;
  /** ISO date (YYYY-MM-DD) the facts were last checked against the source. */
  lastChecked?: string | null;
};

export type ResourceSection = {
  id: string;
  slug: string;
  title: string;
  intro: string;
  icon?: string | null;
  rulesContent: boolean;
  items: ResourceItem[];
  nextStep?: HubLink | null;
  softLink?: HubLink | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoImage?: unknown;
  noIndex?: boolean | null;
  updatedAt?: string | null;
};

export type StageConfig = {
  buttonLabel: string;
  /** Section slugs in this stage's order. Sections left out follow in the default order. */
  sectionOrder: string[];
  leadHeading: string;
  leadText?: string | null;
  featuredItems: ResourceItem[];
  cta?: HubLink | null;
  /** Example questions the search bar types out for this stage. */
  searchPrompts: string[];
  guideTitle: string;
  guideIntro: string;
  guideSeoTitle?: string | null;
  guideSeoDescription?: string | null;
};

export type KeyDate = { date: string; label: string; sourceName: string; sourceUrl: string };

export type Faq = { question: string; answer: string };

export type ResourceHub = {
  title: string;
  intro: string;
  stageQuestion: string;
  showAllLabel: string;
  /** Every section, in the default (server-rendered) order. */
  sections: ResourceSection[];
  keyDates: KeyDate[];
  keyDatesLastChecked?: string | null;
  formHeading: string;
  formIntro?: string | null;
  faqs: Faq[];
  researching: StageConfig;
  hosting: StageConfig;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoImage?: unknown;
  noIndex?: boolean | null;
  updatedAt?: string | null;
};
