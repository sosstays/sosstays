import { SITE_URL } from "@/lib/market";
import type { TrackerData } from "./types";
import { PLANNING_PATH, TRACKER_PATH } from "./data";
import { asOfDate, sinceStart, summarise } from "./compute";
import { DATASET_URL, DATA_PUBLISHER } from "./graphics";

// planning-applications.csv and .json: the counted applications, with the
// link to each official file. No applicant details: the tracker holds none.

const COLUMNS = [
  "planning_reference",
  "planning_authority",
  "county",
  "area",
  "description",
  "category",
  "application_type",
  "received",
  "outcome",
  "decision_as_recorded",
  "decision_date",
  "status_as_recorded",
  "appeal_reference",
  "official_file",
  "provisional",
  "last_updated",
] as const;

type Cell = string | boolean | null;

function record(a: TrackerData["applications"][number]): Record<(typeof COLUMNS)[number], Cell> {
  return {
    planning_reference: a.planningRef,
    planning_authority: a.planningAuthority,
    county: a.county,
    area: a.area ?? null,
    description: a.description ?? null,
    category: a.category ?? null,
    application_type: a.applicationType ?? null,
    received: a.receivedDate,
    outcome: a.outcome ?? "pending",
    decision_as_recorded: a.decision ?? null,
    decision_date: a.decisionDate ?? null,
    status_as_recorded: a.status ?? null,
    appeal_reference: a.appealRef ?? null,
    official_file: a.fileUrl ?? null,
    provisional: a.reviewStatus === "auto",
    last_updated: a.lastUpdated ?? a._updatedAt ?? null,
  };
}

function csvCell(value: Cell): string {
  if (value === null) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function buildTrackerCsv(data: TrackerData): string {
  const rows = sinceStart(data).map((a) => {
    const r = record(a);
    return COLUMNS.map((c) => csvCell(r[c])).join(",");
  });
  return "﻿" + [COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
}

export function buildTrackerJson(data: TrackerData) {
  const apps = sinceStart(data);
  return {
    name: "Planning applications for short-term letting in Ireland",
    description:
      "Planning applications to change a property to short-term letting, or to retain that use, found by Sos Stays by keyword matching in public planning data. A Sos Stays calculation, not an official statistic.",
    url: SITE_URL + PLANNING_PATH,
    methodology: SITE_URL + TRACKER_PATH + "/methodology",
    publisher: { name: "Sos Stays", url: SITE_URL },
    source: { name: "National Planning Applications", publisher: DATA_PUBLISHER, url: DATASET_URL, licence: "CC BY 4.0" },
    attribution: "Source: Sos Stays, sosstays.com. Data: " + DATA_PUBLISHER + ", CC BY 4.0.",
    counted_from: data.startDate,
    counted_from_reason: data.startLabel,
    as_of: asOfDate(data),
    totals: summarise(apps),
    authorities_not_current: data.coverage.filter((row) => row.stale).map((row) => ({ authority: row.authority, latest_received: row.latestReceived ?? null })),
    applications: apps.map(record),
  };
}
