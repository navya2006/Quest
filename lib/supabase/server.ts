import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cloud } from "./config";

/** The Supabase client used by server actions and route handlers. */
export const serverClient = async () => {
  if (!cloud) throw new Error("Supabase is not set up");
  const store = await cookies();
  return createServerClient(cloud.url, cloud.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* pages cannot set cookies; proxy.ts refreshes the session for them */
        }
      },
    },
  });
};
