import type { NextRequest } from "next/server";
import { PinError, resolvePin } from "../../../lib/pinterest";

/** The browser is not allowed to read Pinterest itself, so the server looks the picture up. Behind the login, like every page. */
export async function GET(request: NextRequest) {
  const url = (request.nextUrl.searchParams.get("url") ?? "").slice(0, 600);
  try {
    return Response.json({ image: await resolvePin(url) });
  } catch (e) {
    const error = e instanceof PinError ? e.message : "Pinterest did not answer. Try again in a moment.";
    return Response.json({ error }, { status: 422 });
  }
}
