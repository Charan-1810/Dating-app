import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The link in the "Confirm your email" mail ends up here, already logged in-able.
// Two kinds of link are handled:
//  • ?code=…               the default: Supabase confirms the email, then sends a one-time
//                          code that only works in the browser you signed up in.
//  • ?token_hash=…&type=…  if the email template is changed (see README): works on any
//                          device, e.g. sign up on a laptop, confirm on your phone.
// Either way you land logged in, and "/" sends new accounts on to onboarding.
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = safeNext(searchParams.get("next"));

  const supabase = await createClient();
  let error = { message: "Missing code" };
  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  }

  if (!error) return NextResponse.redirect(`${origin}${next}`);

  // A ?code link opened in a different browser can't log you in, but Supabase has
  // already confirmed the email by this point, so just ask them to log in.
  const reason = code ? "confirmed" : "link-expired";
  return NextResponse.redirect(`${origin}/login?status=${reason}`);
}

// Only allow paths on this site (stops ?next=https://evil.example)
function safeNext(next) {
  return next?.startsWith("/") && !next.startsWith("//") ? next : "/";
}
