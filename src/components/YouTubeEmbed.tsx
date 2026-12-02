// Privacy-friendly YouTube embed (youtube-nocookie, lazy-loaded) for a pasted
// watch / youtu.be / shorts / embed URL. Renders nothing for any other URL.

export function youTubeIdOf(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else {
        const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
        id = m ? m[1] : null;
      }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function YouTubeEmbed({ url, title }: { url: string; title: string }) {
  const id = youTubeIdOf(url);
  if (!id) return null;
  return (
    <div className="relative mb-7 aspect-video w-full max-w-3xl overflow-hidden rounded-[10px] border border-sage-grey/40 bg-deep-forest">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
        title={title}
        loading="lazy"
        allow="accelerometer; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 h-full w-full border-0"
      />
    </div>
  );
}
