// Settings for the Short-Term Letting Law Tracker's weekly job.

export const FEATURE_SERVICE = "https://services.arcgis.com/NzlPQPKn5QF9v2US/arcgis/rest/services/IrishPlanningApplications/FeatureServer";
export const DATASET_PAGE = "https://data.gov.ie/dataset/national-planning-applications";
export const DATASET_NAME = "National Planning Applications";
export const DATASET_PUBLISHER = "Department of Housing, Local Government and Heritage";
export const DATASET_LICENCE = "CC BY 4.0";

// The only fields ever requested from the service. The dataset also holds
// ApplicantForename, ApplicantSurname and ApplicantAddress: they are left
// out here on purpose and must stay out.
export const OUT_FIELDS = [
  "OBJECTID",
  "PlanningAuthority",
  "ApplicationNumber",
  "DevelopmentDescription",
  "DevelopmentAddress",
  "ApplicationStatus",
  "ApplicationType",
  "Decision",
  "ReceivedDate",
  "DecisionDate",
  "WithdrawnDate",
  "AppealRefNumber",
  "AppealDecision",
  "LinkAppDetails",
];

// How far back the job fetches. The headline counts start later (the
// "since the new rules" date on the Law Tracker Hub document); the extra
// months feed the weekly trend chart.
export const FETCH_FROM_DEFAULT = "2026-01-01";

// An authority whose newest application is older than this many days
// before the dataset's own last edit is shown as "not current".
export const STALE_AFTER_DAYS = 28;

// Official pages watched for changes to the law. A change never publishes
// anything: it raises a DRAFT timeline entry with the new text for a
// person to read. `keep` narrows an index page to the lines that matter.
// Terms and robots.txt for each were checked on 1 December 2026 (README).
export function legalWatchList(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.toLocaleString("en-IE", { month: "long", timeZone: "UTC" }).toLowerCase();
  const lettings = /short[- ]term let|short[- ]term rental|tourism act|tourism bill|tourist accommodation/i;
  return [
    {
      label: "Short-Term Letting and Tourism Bill 2026: stages (Oireachtas API)",
      sourceName: "Houses of the Oireachtas",
      url: "https://api.oireachtas.ie/v1/legislation?bill_no=101&bill_year=2026",
      publicUrl: "https://www.oireachtas.ie/en/bills/bill/2026/101/",
      json: true,
    },
    {
      label: `Acts of ${year} (Irish Statute Book)`,
      sourceName: "Irish Statute Book",
      url: `https://www.irishstatutebook.ie/eli/${year}/acts.html`,
      keep: /letting|tourism/i,
    },
    {
      label: `Statutory instruments of ${year} (Irish Statute Book)`,
      sourceName: "Irish Statute Book",
      url: `https://www.irishstatutebook.ie/eli/${year}/statutory.html`,
      keep: lettings,
    },
    {
      label: "Short-term letting in Ireland: what you need to know",
      sourceName: "Department of Enterprise, Tourism and Employment",
      url: "https://enterprise.gov.ie/en/what-we-do/trade-investment/tourism/short-term-letting/short-term-letting-in-ireland.html",
    },
    {
      label: `Department news, ${month} ${year}`,
      sourceName: "Department of Enterprise, Tourism and Employment",
      url: `https://enterprise.gov.ie/en/news-and-events/department-news/${year}/${month}/`,
      keep: /letting|tourism/i,
    },
    {
      label: "Planning circulars and guidelines library",
      sourceName: "Office of the Planning Regulator",
      url: "https://www.opr.ie/planning-library-planning-policy-guidelines-directives-circulars-planning-and-development-act/",
      keep: /short[- ]term|letting/i,
    },
  ];
}
