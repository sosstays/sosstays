// Minimal Sanity HTTP client for the statistics scripts: plain fetch, so
// the scripts run with nothing installed (GitHub Actions, or locally with
// `node --env-file=.env.local`).

const API_VERSION = "v2026-07-25";

export function sanityConfig() {
  const projectId = process.env.SANITY_PROJECT_ID || process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_WRITE_TOKEN;
  if (!projectId) throw new Error("Set SANITY_PROJECT_ID (or NEXT_PUBLIC_SANITY_PROJECT_ID).");
  return { projectId, dataset, token, base: `https://${projectId}.api.sanity.io/${API_VERSION}/data` };
}

export async function sanityQuery(query, params = {}, { perspective = "published" } = {}) {
  const { base, dataset, token } = sanityConfig();
  const url = new URL(`${base}/query/${dataset}`);
  url.searchParams.set("query", query);
  // Published documents only: the scan must never act on an unreviewed draft.
  // (The law tracker's job passes "raw" to see its own drafts too.)
  url.searchParams.set("perspective", perspective);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(`$${key}`, JSON.stringify(value));
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error(`Sanity query failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).result;
}

export async function sanityMutate(mutations) {
  const { base, dataset, token } = sanityConfig();
  if (!token) throw new Error("Set SANITY_WRITE_TOKEN (an Editor token) to write to Sanity.");
  const res = await fetch(`${base}/mutate/${dataset}?returnIds=true`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ mutations }),
  });
  if (!res.ok) throw new Error(`Sanity mutation failed (${res.status}): ${(await res.text()).slice(0, 500)}`);
  return res.json();
}

// A reference from a draft to a document that may itself still be a draft.
// Sanity keeps it weak until the referring document is published.
export const draftSafeRef = (id, type) => ({
  _type: "reference",
  _ref: id,
  _weak: true,
  _strengthenOnPublish: { type },
});
