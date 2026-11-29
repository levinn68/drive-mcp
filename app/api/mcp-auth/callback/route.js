import { NextResponse } from "next/server";
import {
  decryptPendingOAuthState,
  persistOAuthCallbackToken,
} from "../../../../lib/mcp-token-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolvePendingState(state, cookieRaw) {
  // 1. Primary: self-contained AES-256-GCM encrypted OAuth state parameter
  //    (survives mobile browser/Custom Tab switches & avoids 4KB cookie limits)
  const fromState = decryptPendingOAuthState(state);
  if (fromState) {
    return {
      codeVerifier: fromState.cv,
      clientId: fromState.cid,
      clientSecret: fromState.cs || "",
      tokenEndpoint: fromState.te,
      redirectUri: fromState.ru,
      resource: fromState.res || "",
      connectionId: fromState.conn,
      serverTitle: fromState.st || "MCP",
      userId: fromState.uid || "",
      userToken: "",
    };
  }

  // 2. Fallback: encrypted or legacy base64url cookie
  if (!cookieRaw) return null;
  const fromCookieEnc = decryptPendingOAuthState(cookieRaw);
  if (fromCookieEnc) {
    return {
      codeVerifier: fromCookieEnc.cv,
      clientId: fromCookieEnc.cid,
      clientSecret: fromCookieEnc.cs || "",
      tokenEndpoint: fromCookieEnc.te,
      redirectUri: fromCookieEnc.ru,
      resource: fromCookieEnc.res || "",
      connectionId: fromCookieEnc.conn,
      serverTitle: fromCookieEnc.st || "MCP",
      userId: fromCookieEnc.uid || "",
      userToken: "",
    };
  }

  try {
    const legacy = JSON.parse(Buffer.from(cookieRaw, "base64url").toString("utf8"));
    if (legacy && legacy.state === state) {
      return legacy;
    }
  } catch {}
  return null;
}

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const oauthError = url.searchParams.get("error") || "";
  const oauthErrorDesc = url.searchParams.get("error_description") || "";
  const origin = url.origin;

  const cookieRaw = request.cookies.get("drive_upstream_oauth")?.value || "";
  if (oauthError) {
    const reason = oauthErrorDesc ? `${oauthError}: ${oauthErrorDesc}` : oauthError;
    return NextResponse.redirect(
      `${origin}/mcp?mcp_auth=error&reason=${encodeURIComponent(reason.slice(0, 160))}`
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(`${origin}/mcp?mcp_auth=error&reason=missing_oauth_state`);
  }

  const pending = resolvePendingState(state, cookieRaw);
  if (!pending || !pending.tokenEndpoint || !pending.clientId) {
    return NextResponse.redirect(`${origin}/mcp?mcp_auth=error&reason=invalid_or_expired_state`);
  }

  try {
    const form = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: pending.redirectUri,
      client_id: pending.clientId,
      code_verifier: pending.codeVerifier,
    });
    if (pending.clientSecret) {
      form.set("client_secret", pending.clientSecret);
    }
    if (pending.resource) {
      form.set("resource", pending.resource);
    }

    const tokenRes = await fetch(pending.tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    });

    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      const reason = tokenData.error_description || tokenData.error || "token_exchange_failed";
      return NextResponse.redirect(
        `${origin}/mcp?mcp_auth=error&reason=${encodeURIComponent(String(reason).slice(0, 160))}`
      );
    }

    await persistOAuthCallbackToken({
      userId: pending.userId || "",
      userToken: pending.userToken || "",
      connectionId: pending.connectionId || "",
      accessToken: tokenData.access_token,
      expiresIn: tokenData.expires_in,
      endpointUrl: pending.resource || "",
      refreshToken: tokenData.refresh_token || "",
      tokenEndpoint: pending.tokenEndpoint || "",
      clientId: pending.clientId || "",
      clientSecret: pending.clientSecret || "",
    });

    const dest = `${origin}/mcp?mcp_auth=connected&server=${encodeURIComponent(
      pending.serverTitle || "MCP"
    )}`;
    const response = NextResponse.redirect(dest);
    response.cookies.delete("drive_upstream_oauth");
    if (pending.connectionId) {
      response.cookies.set(
        `drive_mcp_tok_${String(pending.connectionId).slice(0, 12)}`,
        tokenData.access_token,
        {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: Number(tokenData.expires_in || 60 * 60 * 24 * 30),
        }
      );
    }
    return response;
  } catch {
    return NextResponse.redirect(`${origin}/mcp?mcp_auth=error&reason=exchange_exception`);
  }
}
