/** Turns a Pinterest link into the address of its picture. Only ever talks to Pinterest. */

const SITE = /^(?:(?:www|[a-z]{2})\.)?pinterest\.(?:com|co\.uk|co\.in|co\.kr|com\.au|com\.mx|ca|in|de|fr|es|it|jp|pt|se|ch|at|nz)$/;
const PICTURE = /^https:\/\/i\.pinimg\.com\/[\w/-]+\.(?:jpe?g|png|gif|webp)$/i;

const allowed = (u: URL) => u.protocol === "https:" && (u.hostname === "pin.it" || u.hostname === "api.pinterest.com" || SITE.test(u.hostname));
const pinId = (u: URL) => (SITE.test(u.hostname) ? u.pathname.match(/\/pin\/(?:[^/]*--)?(\d+)/)?.[1] : undefined);

export const isPinPicture = (v: unknown): v is string => typeof v === "string" && PICTURE.test(v);

/** The links in pasted text. The Pinterest app shares a sentence with the link inside it. */
export const linksIn = (text: string) => [...new Set((text.match(/https?:\/\/[^\s<>"']+/g) ?? []).map((l) => l.replace(/[).,!]+$/, "")))];

export class PinError extends Error {}
const NOT_A_PIN = "That is not a single Pin. Open the Pin and copy its link.";

export async function resolvePin(link: string, fetcher: typeof fetch = fetch): Promise<string> {
  if (PICTURE.test(link)) return link;
  let url: URL;
  try { url = new URL(link.replace(/^http:/, "https:")); } catch { throw new PinError("That does not look like a link."); }
  if (!allowed(url)) throw new PinError("That is not a Pinterest link.");

  // Short links (pin.it) hop a couple of times. Each hop must stay on Pinterest.
  for (let hop = 0; hop < 5 && !pinId(url); hop++) {
    const res = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const next = res.headers.get("location");
    if (!next) break;
    url = new URL(next, url);
    if (!allowed(url)) throw new PinError(NOT_A_PIN);
  }
  const id = pinId(url);
  if (!id) throw new PinError(NOT_A_PIN);

  const res = await fetcher(`https://www.pinterest.com/oembed.json?url=${encodeURIComponent(`https://www.pinterest.com/pin/${id}/`)}`, { signal: AbortSignal.timeout(8000) });
  const thumb = res.ok ? ((await res.json()) as { thumbnail_url?: unknown }).thumbnail_url : undefined;
  if (!isPinPicture(thumb)) throw new PinError("Pinterest did not give a picture for that Pin. It may be private or deleted.");
  return thumb.replace("/236x/", "/736x/");
}
