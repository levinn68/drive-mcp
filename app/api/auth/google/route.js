import { createHash, randomBytes } from "node:crypto";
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
  const rawNext = searchParams.get("next") || "/mcp?tab=my";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext === "/"
        ? "/mcp?tab=my"
        : rawNext
      : "/mcp?tab=my";

  const googleClientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();

  // Branded Google OAuth via DRIVE's own domain (shows drive-mcp-five.vercel.app / DRIVE MCP instead of *.supabase.co)
  if (googleClientId && googleClientSecret) {
    const state = randomBytes(20).toString("base64url");
    const rawNonce = randomBytes(20).toString("base64url");
    const hashedNonce = createHash("sha256").update(rawNonce).digest("hex");

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", googleClientId);
    authUrl.searchParams.set("redirect_uri", `${origin}/api/auth/google/callback`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("nonce", hashedNonce);
    authUrl.searchParams.set("prompt", "select_account");

    const response = NextResponse.redirect(authUrl.toString());
    const cookiePayload = Buffer.from(
      JSON.stringify({ state, rawNonce, next }),
      "utf8"
    ).toString("base64url");
    response.cookies.set("drive_google_oauth", cookiePayload, {
      httpOnly: true,
      secure: origin.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  }

  // Graceful fallback to Supabase OAuth when GOOGLE_CLIENT_ID/SECRET are not set yet
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(`${origin}/mcp?tab=my`);
  }

  const cookieStore = await cookies();
  const pendingCookies = [];
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const c of cookiesToSet) pendingCookies.push(c);
      },
    },
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data?.url) {
    return NextResponse.redirect(`${origin}/mcp?tab=my`);
  }

  const response = NextResponse.redirect(data.url);
  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  return response;
}
