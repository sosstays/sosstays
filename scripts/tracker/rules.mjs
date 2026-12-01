// Matching rules for the Short-Term Letting Law Tracker. Pure functions, no
// network: this is the file to edit when tuning what the tracker picks up.
// Every rule change should come with a case in tests/tracker.test.ts.
//
// How a planning application is classified from its development description:
//
//   strict        an unambiguous short-term-letting phrase (CORE), together
//                 with a change of use or retention, and none of the warning
//                 signs below. Published automatically as "provisional" when
//                 auto-publish is on.
//   needs-review  anything less clear: a CORE phrase with a warning sign, or
//                 a looser phrase (AMBIGUOUS) with a change of use, retention
//                 or conversion. Goes to the Studio queue and is not counted
//                 until a person approves it.
//   null          not picked up at all.
//
// Warning signs that send a CORE match to review:
//   negation   "not proposed for short-term letting"
//   reverse    "from short-term letting to permanent residential use"
//   other use  student accommodation, hotels, hostels, camping
//   new build  cabins, pods or new units built for letting, as opposed to
//              an existing home changing use

export const START_DATE_DEFAULT = "2026-09-29";

const QUALIFIER = "(?:HOLIDAY |TOURIST |TOURISM |GUEST |VISITOR |RESIDENTIAL |COMMERCIAL |SELF[- ]CATERING |ACCOMMODATION )?";

export const CORE_RULES = [
  { id: "short-term-let", pattern: new RegExp("SHORT[- ]TERM " + QUALIFIER + "(?:LET|LETS|LETTING|LETTINGS|RENTAL|RENTALS)\\b") },
  { id: "airbnb", pattern: /\bAIR ?B ?(?:N|&|AND) ?B\b/ },
  { id: "short-term-tourist-accommodation", pattern: /SHORT[- ]TERM (?:TOURIST|TOURISM|HOLIDAY|GUEST|VISITOR) (?:ACCOMMODATION|USE|UNITS?)\b/ },
];

export const AMBIGUOUS_RULES = [
  { id: "holiday-let", pattern: /HOLIDAY[- ](?:LET|LETS|LETTING|RENTAL|RENTALS)\b/ },
  { id: "holiday-home", pattern: /HOLIDAY[- ](?:HOME|HOMES|COTTAGE|COTTAGES|UNIT|UNITS)\b/ },
  { id: "holiday-accommodation", pattern: /HOLIDAY ACCOMMODATION/ },
  { id: "tourist-accommodation", pattern: /(?:TOURIST|VISITOR) ACCOMMODATION/ },
  { id: "self-catering", pattern: /SELF[- ]CATERING/ },
  { id: "short-stay", pattern: /SHORT[- ]STAY(?! (?:BICYCLE|BIKE|CYCLE|CAR|VISITOR)? ?(?:PARKING|SPACES?|STANDS?))/ },
  { id: "short-term-accommodation", pattern: /SHORT[- ]TERM (?:ACCOMMODATION|STAYS?)\b/ },
  { id: "guest-accommodation", pattern: /GUEST ACCOMMODATION/ },
];

const CHANGE_OR_RETAIN = /CHANGE[- ]OF[- ]USE|CHANGE (?:THE |OF THE )?USE|RETENTION|RETAIN/;
const ACTION = /CHANGE[- ]OF[- ]USE|CHANGE (?:THE |OF THE )?USE|RETENTION|RETAIN|CONVER(?:T|SION)|USE (?:AS|FOR)\b/;
const NEGATION = /NOT (?:PROPOSED |INTENDED |TO BE |BE )?(?:USED |LET )?(?:FOR|AS) (?:A )?SHORT|(?:SHALL|WILL) NOT BE (?:USED|LET)|EXCLUDING SHORT|OTHER THAN SHORT|NO SHORT[- ]TERM/;
const REVERSE =
  /FROM (?:EXISTING |PERMITTED |AUTHORISED |ITS )?(?:USE AS )?(?:AN? )?(?:SHORT[- ]TERM|TOURIST|HOLIDAY|GUEST|AIR ?B ?N ?B)[^.;]{0,70} TO |TO (?:PERMANENT|LONG[- ]TERM|FULL[- ]TIME|PRIVATE) (?:RESIDEN|DWELLING|LETTING|OCCUPATION|USE)/;
const OTHER_USE = /STUDENT|HOTEL|APARTHOTEL|HOSTEL|NURSING HOME|CAMPING|CAMPSITE|GLAMPING|CARAVAN|MOTORHOME|MOBILE HOME/;
const NEW_BUILD = /(?:ERECTION|CONSTRUCTION|CONSTRUCT|ERECT|INSTALLATION) (?:OF )?(?:\(?\d+\)? ?(?:NO\.? ?)?)?(?:NEW |DETACHED |SINGLE STOREY |TWO STOREY )*(?:CABIN|POD|LODGE|CHALET|HUT|DWELLING|HOUSE|UNIT|APARTMENT|COTTAGE)S?\b|\d+ ?NO\.? (?:NEW )?(?:CABIN|POD|LODGE|CHALET|HUT)S?\b/;

export const normaliseText = (text) =>
  String(text ?? "")
    .toUpperCase()
    .replace(/[‐-―]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

// ---- personal details in descriptions ----

// Some councils open the description with the applicant ("Mary Murphy
// intends to apply for permission for..."). The tracker must not store or
// publish applicant names, so that opening is cut off, and anything that
// still looks like it names a person is sent to review instead of being
// published automatically. A reviewer can also set "Description shown on
// the site" in the Studio to replace the text entirely.
const APPLICANT_OPENING = /^.{0,160}?\b(?:INTENDS?|INTENDING|WISH(?:ES)?|PROPOSES?|HEREBY|IS|ARE|AM)\s+(?:TO\s+)?(?:APPLY(?:ING)?|SEEK(?:S|ING)?)\b(?:\s+TO\s+[A-Z ]{0,60}?(?:COUNCIL|AUTHORITY))?(?:\s+FOR)?\s*/i;
const NAME_HINT = /\b(?:MR|MRS|MS|MISS|DR|FR)\.? [A-Z]|\bI, |\bWE, |\bC\/O\b|\bON BEHALF OF\b|\b(?:LTD|LIMITED|UNLIMITED COMPANY|DAC|CLG)\b/i;

export function scrubDescription(description) {
  const text = String(description ?? "").replace(/\s+/g, " ").trim();
  const cut = text.replace(APPLICANT_OPENING, "");
  const scrubbed = cut !== text;
  const cleaned = scrubbed ? cut.charAt(0).toUpperCase() + cut.slice(1) : text;
  return { text: cleaned, scrubbed, possibleName: NAME_HINT.test(cleaned) };
}

export function classify(description, applicationType = "") {
  const text = normaliseText(description);
  const type = normaliseText(applicationType);
  if (!text) return null;
  const retention = /RETENTION|RETAIN/.test(text) || type.includes("RETENTION");
  const core = CORE_RULES.find((rule) => rule.pattern.test(text));

  if (core) {
    const warnings = [];
    if (NEGATION.test(text)) warnings.push("negation");
    if (REVERSE.test(text)) warnings.push("reverse");
    if (OTHER_USE.test(text)) warnings.push("other-use");
    if (NEW_BUILD.test(text)) warnings.push("new-build");
    if (!CHANGE_OR_RETAIN.test(text) && !retention) warnings.push("no-change-of-use");
    const category = warnings.includes("reverse")
      ? "reverse"
      : warnings.includes("new-build")
        ? "new-build"
        : warnings.includes("no-change-of-use") || warnings.includes("negation") || warnings.includes("other-use")
          ? "other"
          : retention
            ? "retention"
            : "change-of-use";
    return {
      rule: warnings.length > 0 ? `${core.id} (${warnings.join(", ")})` : core.id,
      confidence: warnings.length > 0 ? "needs-review" : "strict",
      category,
      warnings,
    };
  }

  const ambiguous = AMBIGUOUS_RULES.find((rule) => rule.pattern.test(text));
  if (ambiguous && (ACTION.test(text) || retention)) {
    return {
      rule: ambiguous.id,
      confidence: "needs-review",
      category: REVERSE.test(text) ? "reverse" : NEW_BUILD.test(text) ? "new-build" : "other",
      warnings: ["ambiguous-phrase"],
    };
  }
  return null;
}

// The LIKE terms sent to the feature service: a deliberately wide net, so
// the precise rules above run locally and can be tuned without re-querying.
export const FETCH_TERMS = ["short term", "short-term", "short stay", "short-stay", "holiday", "tourist accommodation", "visitor accommodation", "airbnb", "air bnb", "air b&b", "air b & b", "self-catering", "self catering", "guest accommodation"];

// ---- outcomes ----

// Councils record decisions in their own words ("CONDITIONAL", "GRANT
// PERMISSION", "REFUSE RETENTION PERMISSI"...). This folds them into six
// outcomes. Anything unrecognised stays "pending" only when there is no
// decision text at all; otherwise it is "other", never guessed.
/** @param {{ decision?: unknown, status?: unknown, withdrawnDate?: unknown }} input */
export function normaliseOutcome({ decision, status, withdrawnDate }) {
  const d = normaliseText(decision);
  const s = normaliseText(status);
  if (withdrawnDate || /WITHDRAW/.test(d) || /WITHDRAW/.test(s)) return "withdrawn";
  if (/INVALID/.test(d) || /INVALID|INCOMPLETE/.test(s)) return "invalid";
  if (/SPLIT/.test(d)) return "other";
  if (/REFUS/.test(d)) return "refused";
  if (/GRANT|CONDITIONAL|APPROV/.test(d)) return "granted";
  if (!d || d === "N/A" || d === "NA") return "pending";
  return "other";
}

// ---- authorities and counties ----

const COUNTY_OVERRIDES = {
  "Cork City Council": "Cork",
  "Cork County Council": "Cork",
  "Dublin City Council": "Dublin",
  "Dun Laoghaire Rathdown County Council": "Dublin",
  "Fingal County Council": "Dublin",
  "South Dublin County Council": "Dublin",
  "Galway City Council": "Galway",
  "Galway County Council": "Galway",
  "Waterford City and County Council": "Waterford",
  "Limerick City and County Council": "Limerick",
};

export function countyOf(authority) {
  const name = String(authority ?? "").trim();
  if (COUNTY_OVERRIDES[name]) return COUNTY_OVERRIDES[name];
  return name.replace(/ (City and County|County|City) Council$/i, "").trim();
}

export const slugify = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const applicationId = (market, authority, ref) => `trackerApplication-${market}-${slugify(authority)}-${slugify(ref)}`.slice(0, 120);

// ---- dates ----

// ArcGIS epoch milliseconds to YYYY-MM-DD. Out-of-range values (the
// dataset has at least one decision dated 2075) become null.
export function isoDate(ms, now = Date.now()) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
  if (ms < Date.UTC(1990, 0, 1) || ms > now + 2 * 365 * 86_400_000) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

// ---- area ----

const EIRCODE = /\b[AC-FHKNPRTV-Y]\d{2} ?[0-9AC-FHKNPRTV-Y]{4}\b/gi;

// A town or locality from a development address, for display in place of
// the address. Conservative: takes the last part of the address that is
// not a county, a country, an Eircode or a street-level line, and returns
// "" when unsure. Editable in the Studio; the job never overwrites it.
export function areaFromAddress(address, county = "") {
  const parts = String(address ?? "")
    .replace(EIRCODE, "")
    .split(/[,\n]/)
    .map((part) => part.replace(/\s+/g, " ").replace(/\.$/, "").replace(/\s+P\.?O\.?$/i, "").trim())
    .filter(Boolean);
  const isCounty = (part) => /^(co\.\s*|co\s+|county\s+)/i.test(part) || part.toLowerCase() === county.toLowerCase();
  const isNoise = (part) => /^(ireland|eire|rep(ublic)? of ireland)$/i.test(part);
  const isStreetLevel = (part) => /\d|\b(road|rd|street|st|avenue|ave|lane|drive|park|close|court|terrace|villas|square|place|estate|view|heights|grove|crescent|way|row|house|lodge|cottage|farm|site|lands?)\b/i.test(part);
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    if (isCounty(part) || isNoise(part)) continue;
    if (isStreetLevel(part) || part.length > 40) return "";
    return part
      .toLowerCase()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase())
      .replace(/\bMc([a-z])/g, (_, c) => "Mc" + c.toUpperCase());
  }
  return "";
}

// The facts the weekly job owns. Compared field by field to decide
// whether a stored record has changed on the register.
export const REGISTER_FIELDS = ["planningAuthority", "county", "description", "applicationType", "receivedDate", "outcome", "decision", "decisionDate", "status", "appealRef", "appealDecision", "fileUrl", "matchRule", "confidence"];

// One feature from the service into the fields we keep. Applicant name
// and address fields are never requested, so they cannot leak from here.
/** @param {Record<string, any>} attributes @param {string} market @param {number} [now] */
export function toRecord(attributes, market, now = Date.now()) {
  const match = classify(attributes.DevelopmentDescription, attributes.ApplicationType);
  if (!match) return null;
  const scrub = scrubDescription(attributes.DevelopmentDescription);
  if (scrub.possibleName) {
    match.confidence = "needs-review";
    match.rule = `${match.rule.replace(/\)$/, "")}${match.rule.endsWith(")") ? ", " : " ("}possible name in description)`;
  }
  const authority = String(attributes.PlanningAuthority ?? "").trim();
  const ref = String(attributes.ApplicationNumber ?? "").trim();
  if (!authority || !ref) return null;
  const county = countyOf(authority);
  const clean = (value, max) => {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    return text ? text.slice(0, max) : undefined;
  };
  const fileUrl = /^https?:\/\//i.test(String(attributes.LinkAppDetails ?? "").trim()) ? String(attributes.LinkAppDetails).trim() : undefined;
  return {
    _id: applicationId(market, authority, ref),
    planningRef: ref,
    planningAuthority: authority,
    county,
    description: clean(scrub.text, 4000),
    applicationType: clean(attributes.ApplicationType, 80),
    receivedDate: isoDate(attributes.ReceivedDate, now) ?? undefined,
    outcome: normaliseOutcome({ decision: attributes.Decision, status: attributes.ApplicationStatus, withdrawnDate: attributes.WithdrawnDate }),
    decision: clean(attributes.Decision, 120),
    decisionDate: isoDate(attributes.DecisionDate, now) ?? undefined,
    status: clean(attributes.ApplicationStatus, 120),
    appealRef: clean(attributes.AppealRefNumber, 80),
    appealDecision: clean(attributes.AppealDecision, 120),
    fileUrl,
    matchRule: match.rule,
    confidence: match.confidence,
    category: match.category,
    area: areaFromAddress(attributes.DevelopmentAddress, county) || undefined,
  };
}
