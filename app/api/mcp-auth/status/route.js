import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  getAuthorizedHostsFromUser,
  getAuthorizedPrefixesFromUser,
  hydrateUserTokenVault,
} from "../../../../lib/mcp-token-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const authorizedPrefixes = new Set();
  const authorizedHosts = new Set();
  let sessionSlimmed = false;

  const allCookies = request.cookies.getAll();
  for (const c of allCookies) {
    if (c.name.startsWith("drive_mcp_tok_") && c.value && c.value !== "__public__") {
      authorizedPrefixes.add(c.name.slice("drive_mcp_tok_".length));
    }
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (token && url && key) {
    try {
      const supabase = createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const {
        data: { user },
      } = await supabase.auth.getUser(token);
      if (user) {
        const { migrated } = await hydrateUserTokenVault(user);
        if (migrated) sessionSlimmed = true;
        for (const p of getAuthorizedPrefixesFromUser(user)) authorizedPrefixes.add(p);
        for (const h of getAuthorizedHostsFromUser(user)) authorizedHosts.add(h);
      }
    } catch {}
  }

  return NextResponse.json(
    {
      authorizedPrefixes: [...authorizedPrefixes],
      authorizedHosts: [...authorizedHosts],
      sessionSlimmed,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
