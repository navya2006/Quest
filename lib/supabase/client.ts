import { createBrowserClient } from "@supabase/ssr";
import { cloud } from "./config";

/** The Supabase client used in the browser. The session lives in cookies, shared with the server. */
export const browserClient = () => {
  if (!cloud) throw new Error("Supabase is not set up");
  return createBrowserClient(cloud.url, cloud.key);
};
