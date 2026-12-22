/* Next.js bakes NEXT_PUBLIC_ values in at build time, so they must be written out in full here. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

/** Null means no account set up: everything stays in this browser and there is no login. */
export const cloud = url && key ? { url, key } : null;
