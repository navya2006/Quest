import type { NextRequest } from "next/server";
import { downloadPin, PinError } from "../../../lib/pinterest";

/** The browser is not allowed to read Pinterest itself, so the server fetches the picture. Behind the login, like every page. */
export async function GET(request: NextRequest) {
  const url = (request.nextUrl.searchParams.get("url") ?? "").slice(0, 600);
  try {
    const { bytes, type } = await downloadPin(url);
    return new Response(bytes, { headers: { "content-type": type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
  } catch (e) {
    const error = e instanceof PinError ? e.message : "Pinterest did not answer. Try again in a moment.";
    return Response.json({ error }, { status: 422 });
  }
}
