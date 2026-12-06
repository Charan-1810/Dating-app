import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Components can't set cookies. That's fine:
            // the proxy (Step 3) refreshes the session instead.
          }
        },
      },
    }
  );
}

// Who's logged in. getClaims() checks the login token's signature locally
// (the project uses asymmetric ES256 keys), so there's no network round trip,
// unlike getUser(), which asks Supabase's servers every time (~300 ms).
// cache() means a page that asks several times only does the work once.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return claims ? { id: claims.sub, email: claims.email } : null;
});
