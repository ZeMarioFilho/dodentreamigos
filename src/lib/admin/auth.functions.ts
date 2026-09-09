import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side authorization for the DEA admin area.
 *
 * Identity comes exclusively from the authenticated session (bearer token
 * validated by requireSupabaseAuth). The role is resolved on the server via
 * the existing `has_role(_user_id, _role)` security-definer function against
 * the existing `user_roles` table. Nothing is trusted from the client.
 *
 * Every future administrative operation (import, rebuild, purge, stats)
 * must call `assertAdmin` inside its own handler before doing any work.
 */
export async function assertAdmin(context: {
  supabase: any;
  userId: string;
}): Promise<string> {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });

  if (error || data !== true) {
    throw new Error("Forbidden");
  }

  return context.userId;
}

/** Returns whether the current authenticated session belongs to an admin. */
export const getAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (error) {
      // Do not leak authorization internals to the client.
      return { isAdmin: false };
    }

    return { isAdmin: data === true };
  });
