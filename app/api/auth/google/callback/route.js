import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveOrigin(request) {
  const url = new URL(request.url);
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    url.protocol.replace(":", "") ||
    "https";
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host") ||
    url.host;
  return `${proto}://${host}`;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveOrigin(request);
  const code = searchParams.get("code") || "";
  const state = searchParams.get("state") || "";
  const oauthError = searchParams.get("error") || "";

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get("drive_google_oauth")?.value || "";

  let pending = null;
  try {
    if (rawCookie) {
      pending = JSON.parse(Buffer.from(rawCookie, "base64url").toString("utf8"));
    }
  } catch {}

  const next =
    pending?.next && pending.next.startsWith("/") && !pending.next.startsWith("//")
      ? pending.next
      : "/mcp?tab=my";

  if (oauthError || !code || !state || !pending || pending.state !== state) {
    const failed = NextResponse.redirect(
      `${origin}/mcp?tab=my&mcp_auth=error&reason=${encodeURIComponent(oauthError || "google_signin_failed")}`
    );
    failed.cookies.delete("drive_google_oauth");
    return failed;
  }

  const googleClientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!googleClientId || !googleClientSecret || !supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(`${origin}/mcp?tab=my`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: googleClientId,
        client_secret: googleClientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }).toString(),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.id_token) {
      const failed = NextResponse.redirect(
        `${origin}/mcp?tab=my&mcp_auth=error&reason=google_token_exchange_failed`
      );
      failed.cookies.delete("drive_google_oauth");
      return failed;
    }

    const cookiesToApply = [];
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          for (const c of cookiesToSet) cookiesToApply.push(c);
        },
      },
    });

    const { error: signInErr } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: tokenData.id_token,
      nonce: pending.rawNonce,
    });

    if (signInErr) {
      const failed = NextResponse.redirect(
        `${origin}/mcp?tab=my&mcp_auth=error&reason=${encodeURIComponent(signInErr.message.slice(0, 120))}`
      );
      failed.cookies.delete("drive_google_oauth");
      return failed;
    }

    const response = NextResponse.redirect(new URL(next, origin));
    response.cookies.delete("drive_google_oauth");
    for (const { name, value, options } of cookiesToApply) {
      response.cookies.set(name, value, options);
    }
    return response;
  } catch {
    const failed = NextResponse.redirect(
      `${origin}/mcp?tab=my&mcp_auth=error&reason=google_signin_exception`
    );
    failed.cookies.delete("drive_google_oauth");
    return failed;
  }
}
