import type { SupabaseClient } from "@supabase/supabase-js";
import type { Api } from "./sync";

/** The two database calls the app makes. Row level security limits both to the signed-in person. */
export const supabaseApi = (db: SupabaseClient, userId: string): Api => ({
  async fetch() {
    const { data, error, status } = await db.from("app_state").select("data, revision").eq("user_id", userId).maybeSingle();
    if (error) throw { ...error, code: error.code || undefined, status };
    return data ? { data: data.data, revision: Number(data.revision) } : null;
  },
  async save(state, baseRevision) {
    const { data, error, status } = await db.rpc("save_state", { owner: userId, new_data: state, base_revision: baseRevision });
    if (error) throw { ...error, code: error.code || undefined, status };
    return data === null ? null : Number(data);
  },
});
