import { createClient } from "@supabase/supabase-js";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const MAX_STORED_TOKENS = 100;
const TOKEN_VAULT_BUCKET = "drive-token-vault";
const CIMD_REGISTERED_SCOPES = new Set(["openid", "profile", "email", "offline_access"]);
let vaultBucketReady = false;

export const AUTH_REQUIRED_HOSTS = [
  "api.githubcopilot.com",
  "mcp.vercel.com",
  "mcp.supabase.com",
  "mcp.notion.com",
  "mcp.linear.app",
  "mcp.stripe.com",
  "mcp.sentry.dev",
  "mcp.figma.com",
  "mcp.canva.com",
  "mcp.craft.do",
  "mcp.make.com",
  "mcp.slack.com",
  "mcp.miro.com",
  "mcp.neon.tech",
  "mcp.atlassian.com",
  "mcp.paypal.com",
  "mcp.asana.com",
  "mcp.intercom.com",
  "mcp.cloudbrowser.ai",
  "mcp.apify.com",
  "mcp.tavily.com",
  "mcp.zapier.com",
  "mcp.photoroom.com",
  "mcp.recraft.ai",
  "asset-management.mcp.cloudinary.com",
  "mcp.fal.ai",
  "cloud.comfy.org",
  "mcp.invideo.io",
  "mcp.heygen.com",
  "mcp.tellers.ai",
  "api.elevenlabs.io",
];

export function endpointRequiresAuth(endpointUrl) {
  try {
    const host = new URL(endpointUrl).hostname.toLowerCase();
    return AUTH_REQUIRED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function deriveFallbackPortalUrl(endpointUrl, preferredUrl = "") {
  if (typeof preferredUrl === "string" && preferredUrl.startsWith("https://")) {
    return preferredUrl;
  }
  try {
    const u = new URL(endpointUrl);
    const host = u.hostname.toLowerCase();
    const stripped = host.replace(/^(?:[a-z0-9-]+\.)?(mcp|api|agents|agent|oauth|auth)\./, "");
    if (stripped !== host && stripped.includes(".")) {
      return `https://${stripped}`;
    }
    return u.origin;
  } catch {
    return "";
  }
}

function getMasterSecret() {
  return (
    process.env.DRIVE_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "drive-mcp-gateway-secret"
  );
}

function getAdminSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function extractHost(endpointUrl) {
  try {
    return endpointUrl ? new URL(endpointUrl).hostname.toLowerCase() : "";
  } catch {
    return "";
  }
}

function extractJwtSub(jwtToken) {
  try {
    const parts = String(jwtToken || "").split(".");
    if (parts.length !== 3) return "";
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload?.sub === "string" ? payload.sub : "";
  } catch {
    return "";
  }
}

function deriveUserKey(userId) {
  return createHash("sha256")
    .update(`drive-mcp-v1:${getMasterSecret()}:${String(userId || "")}`)
    .digest();
}

function deriveOAuthStateKey() {
  return createHash("sha256")
    .update(`drive-oauth-state-v1:${getMasterSecret()}`)
    .digest();
}

export function base64Url(buf) {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function encryptPendingOAuthState(payload) {
  const key = deriveOAuthStateKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `drv1.${base64Url(iv)}.${base64Url(tag)}.${base64Url(enc)}`;
}

export function decryptPendingOAuthState(token) {
  try {
    const str = String(token || "");
    if (!str.startsWith("drv1.")) return null;
    const parts = str.split(".");
    if (parts.length !== 4) return null;
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const enc = Buffer.from(parts[3], "base64url");
    const key = deriveOAuthStateKey();
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(plain);
    if (!parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function encryptUserToken(plainText, userId) {
  const key = deriveUserKey(userId);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plainText), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${base64Url(iv)}.${base64Url(tag)}.${base64Url(enc)}`;
}

export function decryptUserToken(packed, userId) {
  try {
    const parts = String(packed || "").split(".");
    if (parts.length !== 3) return "";
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const enc = Buffer.from(parts[2], "base64url");
    const key = deriveUserKey(userId);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

async function ensureTokenVaultBucket(admin) {
  if (!admin) return false;
  if (vaultBucketReady) return true;
  try {
    const { data, error } = await admin.storage.getBucket(TOKEN_VAULT_BUCKET);
    if (!error && data) {
      vaultBucketReady = true;
      return true;
    }
    const { error: createErr } = await admin.storage.createBucket(TOKEN_VAULT_BUCKET, {
      public: false,
      fileSizeLimit: 524288,
      allowedMimeTypes: ["application/json"],
    });
    if (!createErr || /already exists/i.test(String(createErr.message || ""))) {
      vaultBucketReady = true;
      return true;
    }
  } catch {}
  return false;
}

async function readVaultMap(admin, userId) {
  if (!admin || !userId) return null;
  try {
    const { data, error } = await admin.storage
      .from(TOKEN_VAULT_BUCKET)
      .download(`${userId}.json`);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function writeVaultMap(admin, userId, tokenMap) {
  if (!admin || !userId || !tokenMap || typeof tokenMap !== "object") return false;
  const ready = await ensureTokenVaultBucket(admin);
  if (!ready) return false;
  try {
    const payload = Buffer.from(JSON.stringify(tokenMap), "utf8");
    const { error } = await admin.storage
      .from(TOKEN_VAULT_BUCKET)
      .upload(`${userId}.json`, payload, {
        contentType: "application/json",
        upsert: true,
      });
    return !error;
  } catch {
    return false;
  }
}

async function clearLegacyMetadataTokens(admin, user) {
  if (!admin || !user?.id) return false;
  const legacy = user.user_metadata?.drive_mcp_tokens;
  if (!legacy || (typeof legacy === "object" && Object.keys(legacy).length === 0)) {
    return false;
  }
  try {
    const nextMeta = { ...(user.user_metadata || {}), drive_mcp_tokens: null };
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      user_metadata: nextMeta,
    });
    if (!error) {
      user.user_metadata = nextMeta;
      return true;
    }
  } catch {}
  return false;
}

function getTokenMapFromUser(user) {
  if (user?._driveTokenMap && typeof user._driveTokenMap === "object") {
    return user._driveTokenMap;
  }
  const meta = user?.user_metadata?.drive_mcp_tokens;
  return meta && typeof meta === "object" ? meta : null;
}

export async function hydrateUserTokenVault(user) {
  if (!user?.id) return { map: {}, migrated: false };
  const admin = getAdminSupabaseClient();
  const legacyMeta =
    user.user_metadata?.drive_mcp_tokens &&
    typeof user.user_metadata.drive_mcp_tokens === "object" &&
    Object.keys(user.user_metadata.drive_mcp_tokens).length > 0
      ? user.user_metadata.drive_mcp_tokens
      : null;

  if (!admin) {
    const map = legacyMeta || {};
    user._driveTokenMap = map;
    return { map, migrated: false };
  }

  let vaultMap = user._driveTokenMap || (await readVaultMap(admin, user.id)) || {};
  let migrated = false;

  if (legacyMeta) {
    const merged = { ...legacyMeta, ...vaultMap };
    const saved = await writeVaultMap(admin, user.id, merged);
    if (saved) {
      vaultMap = merged;
      migrated = await clearLegacyMetadataTokens(admin, user);
    }
  }

  user._driveTokenMap = vaultMap;
  return { map: vaultMap, migrated };
}

export function connectionPrefix(connectionId) {
  return String(connectionId || "").trim().slice(0, 12);
}

function findTokenEntry(user, connectionId, endpointUrl = "") {
  if (!user || !connectionId) return null;
  const map = getTokenMapFromUser(user);
  if (!map || typeof map !== "object") return null;
  const prefix = connectionPrefix(connectionId);
  const direct = map[prefix] || map[connectionId];
  if (direct) return { key: prefix, entry: direct };

  const targetHost = extractHost(endpointUrl);
  if (targetHost) {
    const hostMatches = Object.entries(map)
      .filter(([, item]) => item && typeof item === "object" && item.h === targetHost)
      .sort((a, b) => Number(b[1]?.t || 0) - Number(a[1]?.t || 0));
    if (hostMatches.length) {
      return { key: hostMatches[0][0], entry: hostMatches[0][1] };
    }
  }
  return null;
}

function unpackValidEntry(entry, userId, { allowRefreshable = false } = {}) {
  if (!entry) return "";
  const packed = typeof entry === "string" ? entry : entry.v || "";
  if (!packed) return "";
  const isExpired = typeof entry === "object" && entry.exp && Date.now() > Number(entry.exp);
  if (isExpired) {
    if (allowRefreshable && entry.r && entry.te) {
      return decryptUserToken(packed, userId);
    }
    return "";
  }
  return decryptUserToken(packed, userId);
}

export function getUserMcpToken(user, connectionId, endpointUrl = "") {
  if (!user || !connectionId) return "";
  const found = findTokenEntry(user, connectionId, endpointUrl);
  if (!found) return "";
  return unpackValidEntry(found.entry, user.id, { allowRefreshable: true });
}

export async function getValidUserMcpToken(
  supabase,
  user,
  connectionId,
  endpointUrl = "",
  userToken = ""
) {
  if (!user || !connectionId) return "";
  await hydrateUserTokenVault(user);
  const found = findTokenEntry(user, connectionId, endpointUrl);
  if (!found) return "";
  const { entry } = found;

  const packed = typeof entry === "string" ? entry : entry.v || "";
  if (!packed) return "";
  const exp = typeof entry === "object" && entry.exp ? Number(entry.exp) : 0;
  const needsRefresh = exp > 0 && Date.now() > exp - 60 * 1000;

  if (!needsRefresh) {
    return decryptUserToken(packed, user.id);
  }

  if (typeof entry === "object" && entry.r && entry.te) {
    const refreshToken = decryptUserToken(entry.r, user.id);
    const clientSecret = entry.cs ? decryptUserToken(entry.cs, user.id) : "";
    if (refreshToken) {
      try {
        const form = new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        });
        if (entry.cid) form.set("client_id", entry.cid);
        if (clientSecret) form.set("client_secret", clientSecret);

        const res = await fetch(entry.te, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body: form.toString(),
          signal: AbortSignal.timeout(9000),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.access_token) {
          await saveUserMcpToken(supabase, user, connectionId, data.access_token, {
            expiresIn: data.expires_in,
            userToken,
            endpointUrl,
            refreshToken: data.refresh_token || refreshToken,
            tokenEndpoint: entry.te,
            clientId: entry.cid || "",
            clientSecret,
          });
          return data.access_token;
        }
      } catch {}
    }
  }

  if (exp > 0 && Date.now() > exp) return "";
  return decryptUserToken(packed, user.id);
}

export function getAuthorizedPrefixesFromUser(user) {
  const map = getTokenMapFromUser(user);
  if (!map || typeof map !== "object") return [];
  const now = Date.now();
  const out = [];
  for (const [prefix, entry] of Object.entries(map)) {
    if (!entry) continue;
    const isExpired = typeof entry === "object" && entry.exp && now > Number(entry.exp);
    if (isExpired && !(entry.r && entry.te)) continue;
    out.push(prefix);
  }
  return out;
}

export function getAuthorizedHostsFromUser(user) {
  const map = getTokenMapFromUser(user);
  if (!map || typeof map !== "object") return [];
  const now = Date.now();
  const out = new Set();
  for (const entry of Object.values(map)) {
    if (!entry || typeof entry !== "object" || !entry.h) continue;
    const isExpired = entry.exp && now > Number(entry.exp);
    if (isExpired && !(entry.r && entry.te)) continue;
    out.add(String(entry.h).toLowerCase());
  }
  return [...out];
}

export async function persistOAuthCallbackToken({
  userId = "",
  userToken = "",
  connectionId = "",
  accessToken = "",
  expiresIn,
  endpointUrl = "",
  refreshToken = "",
  tokenEndpoint = "",
  clientId = "",
  clientSecret = "",
}) {
  if (!connectionId || !accessToken) return false;
  const resolvedUserId = userId || extractJwtSub(userToken);

  const admin = getAdminSupabaseClient();
  if (admin && resolvedUserId) {
    try {
      await admin
        .from("user_mcp_connections")
        .update({ enabled: true, updated_at: new Date().toISOString() })
        .eq("id", connectionId)
        .eq("user_id", resolvedUserId);

      const { data: userData } = await admin.auth.admin.getUserById(resolvedUserId);
      const user = userData?.user || { id: resolvedUserId, user_metadata: {} };
      return await saveUserMcpToken(admin, user, connectionId, accessToken, {
        expiresIn,
        userToken,
        endpointUrl,
        refreshToken,
        tokenEndpoint,
        clientId,
        clientSecret,
      });
    } catch {}
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseKey && userToken) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${userToken}` } },
      });
      await supabase
        .from("user_mcp_connections")
        .update({ enabled: true, updated_at: new Date().toISOString() })
        .eq("id", connectionId);

      const {
        data: { user },
      } = await supabase.auth.getUser(userToken);
      if (user) {
        return await saveUserMcpToken(supabase, user, connectionId, accessToken, {
          expiresIn,
          userToken,
          endpointUrl,
          refreshToken,
          tokenEndpoint,
          clientId,
          clientSecret,
        });
      }
    } catch {}
  }

  return false;
}

export async function saveUserMcpToken(
  supabase,
  user,
  connectionId,
  accessToken,
  {
    expiresIn,
    userToken = "",
    endpointUrl = "",
    refreshToken = "",
    tokenEndpoint = "",
    clientId = "",
    clientSecret = "",
  } = {}
) {
  if (!user?.id || !connectionId || !accessToken) return false;
  try {
    const prefix = connectionPrefix(connectionId);
    const admin = getAdminSupabaseClient();
    const { map: currentMap } = await hydrateUserTokenVault(user);
    const existing = currentMap && typeof currentMap === "object" ? { ...currentMap } : {};

    const exp =
      expiresIn && Number(expiresIn) > 0
        ? Date.now() + Math.min(Number(expiresIn), 60 * 60 * 24 * 365) * 1000
        : Date.now() + 1000 * 60 * 60 * 24 * 90;

    const host = extractHost(endpointUrl);
    const record = {
      v: encryptUserToken(accessToken, user.id),
      t: Date.now(),
      exp,
      ...(host ? { h: host } : {}),
    };
    if (refreshToken && tokenEndpoint) {
      record.r = encryptUserToken(refreshToken, user.id);
      record.te = tokenEndpoint;
      if (clientId) record.cid = clientId;
      if (clientSecret) record.cs = encryptUserToken(clientSecret, user.id);
    }

    existing[prefix] = record;

    const entries = Object.entries(existing)
      .sort((a, b) => Number(b[1]?.t || 0) - Number(a[1]?.t || 0))
      .slice(0, MAX_STORED_TOKENS);
    const nextMap = Object.fromEntries(entries);

    // Primary storage: private Supabase Storage vault (keeps Auth JWT & cookies tiny!)
    if (admin) {
      const vaultSaved = await writeVaultMap(admin, user.id, nextMap);
      if (vaultSaved) {
        user._driveTokenMap = nextMap;
        await clearLegacyMetadataTokens(admin, user);
        return true;
      }
    }

    // Fallback (only if service role key is missing): cap to 4 entries so JWT never bloats
    const smallMap = Object.fromEntries(entries.slice(0, 4));
    let persisted = false;
    if (userToken) {
      const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
      if (supabaseUrl && anonKey) {
        try {
          const restRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
            method: "PUT",
            headers: {
              apikey: anonKey,
              Authorization: `Bearer ${userToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ data: { drive_mcp_tokens: smallMap } }),
            signal: AbortSignal.timeout(8000),
          });
          if (restRes.ok) persisted = true;
        } catch {}
      }
    }
    if (!persisted && supabase) {
      try {
        const { error } = await supabase.auth.updateUser({
          data: { drive_mcp_tokens: smallMap },
        });
        if (!error) persisted = true;
      } catch {}
    }
    if (persisted) {
      user._driveTokenMap = smallMap;
      user.user_metadata = { ...(user.user_metadata || {}), drive_mcp_tokens: smallMap };
    }
    return persisted;
  } catch {
    return false;
  }
}

export function createSignedGoToken(payload) {
  const data = { ...payload, exp: Date.now() + 10 * 60 * 1000 };
  const body = base64Url(JSON.stringify(data));
  const sig = base64Url(createHmac("sha256", getMasterSecret()).update(`drive-go:${body}`).digest());
  return `${body}.${sig}`;
}

export function verifySignedGoToken(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = base64Url(createHmac("sha256", getMasterSecret()).update(`drive-go:${body}`).digest());
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isSafeHttpsUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".local")) return false;
    return true;
  } catch {
    return false;
  }
}

const KNOWN_PROVIDER_HINTS = [
  {
    match: ["githubcopilot.com", "github.com"],
    authType: "pat",
    envId: () => process.env.GITHUB_MCP_CLIENT_ID || process.env.GITHUB_CLIENT_ID || "",
    envSecret: () => process.env.GITHUB_MCP_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET || "",
    tokenPortalUrl: "https://github.com/settings/personal-access-tokens/new",
    tokenPortalLabel: "Buat GitHub PAT (Token)",
    oauthAppPortalUrl: "https://github.com/settings/applications/new",
    oauthAppPortalLabel: "Buat GitHub OAuth App",
    defaultScopes: "repo read:org read:user",
  },
  {
    match: ["mcp.vercel.com", "vercel.com"],
    authType: "oauth",
    envId: () => process.env.VERCEL_MCP_CLIENT_ID || "",
    envSecret: () => process.env.VERCEL_MCP_CLIENT_SECRET || "",
    tokenPortalUrl: "https://vercel.com/account/tokens",
    tokenPortalLabel: "Buat Vercel Access Token",
    oauthAppPortalUrl: "https://vercel.com/dashboard/integrations/console",
    oauthAppPortalLabel: "Buat Vercel OAuth Integration",
    preferCimd: true,
    defaultScopes: "openid profile email offline_access",
  },
  {
    match: ["supabase.com"],
    authType: "oauth",
    envId: () => process.env.SUPABASE_MCP_CLIENT_ID || "",
    envSecret: () => process.env.SUPABASE_MCP_CLIENT_SECRET || "",
    tokenPortalUrl: "https://supabase.com/dashboard/account/tokens",
    tokenPortalLabel: "Buat Supabase Access Token",
    oauthAppPortalUrl: "https://supabase.com/dashboard/org/_/apps",
    oauthAppPortalLabel: "Buat Supabase OAuth App",
  },
  { match: ["photoroom.com"], authType: "pat", tokenPortalUrl: "https://app.photoroom.com/api-dashboard", tokenPortalLabel: "Buat Photoroom API Key" },
  { match: ["recraft.ai"], authType: "pat", tokenPortalUrl: "https://www.recraft.ai/app/api/api-keys", tokenPortalLabel: "Buat Recraft API Token" },
  { match: ["cloudinary.com"], authType: "oauth", tokenPortalUrl: "https://console.cloudinary.com/app/settings/api-keys", tokenPortalLabel: "Buat Cloudinary API Key", oauthAppPortalUrl: "https://console.cloudinary.com/app/settings/api-keys", oauthAppPortalLabel: "Buka Cloudinary API Keys" },
  { match: ["fal.ai"], authType: "pat", tokenPortalUrl: "https://fal.ai/dashboard/keys", tokenPortalLabel: "Buat fal.ai API Key" },
  { match: ["comfy.org"], authType: "pat", tokenPortalUrl: "https://platform.comfy.org/profile/api-keys", tokenPortalLabel: "Buat ComfyUI API Key" },
  { match: ["elevenlabs.io"], authType: "pat", tokenPortalUrl: "https://elevenlabs.io/app/api/api-keys", tokenPortalLabel: "Buat ElevenLabs API Key" },
  { match: ["heygen.com"], authType: "oauth", tokenPortalUrl: "https://platform.heygen.com/api-keys", tokenPortalLabel: "Buat HeyGen API Key", oauthAppPortalUrl: "https://platform.heygen.com/api-keys", oauthAppPortalLabel: "Buka HeyGen API Keys" },
  { match: ["invideo.io"], authType: "oauth", tokenPortalUrl: "https://invideo.io/mcp/", tokenPortalLabel: "Buka InVideo MCP Setup", oauthAppPortalUrl: "https://invideo.io/mcp/", oauthAppPortalLabel: "Buka InVideo MCP Setup" },
  { match: ["tellers.ai"], authType: "oauth", tokenPortalUrl: "https://tellers.ai/mcp", tokenPortalLabel: "Buka Tellers MCP Setup", oauthAppPortalUrl: "https://tellers.ai/mcp", oauthAppPortalLabel: "Buka Tellers MCP Setup" },
  { match: ["craft.do"], authType: "oauth", tokenPortalUrl: "https://support.craft.do/en/integrate/api", tokenPortalLabel: "Buat Craft API Connection", oauthAppPortalUrl: "https://support.craft.do/en/integrate/mcp", oauthAppPortalLabel: "Buka Craft MCP Setup" },
  { match: ["openai.com"], authType: "pat", tokenPortalUrl: "https://platform.openai.com/api-keys", tokenPortalLabel: "Buat OpenAI API Key" },
  { match: ["anthropic.com"], authType: "pat", tokenPortalUrl: "https://console.anthropic.com/settings/keys", tokenPortalLabel: "Buat Anthropic API Key" },
  { match: ["replicate.com"], authType: "pat", tokenPortalUrl: "https://replicate.com/account/api-tokens", tokenPortalLabel: "Buat Replicate API Token" },
  { match: ["stability.ai"], authType: "pat", tokenPortalUrl: "https://platform.stability.ai/account/keys", tokenPortalLabel: "Buat Stability API Key" },
  { match: ["cloudbrowser.ai"], authType: "oauth", tokenPortalUrl: "https://cloudbrowser.ai/devs", tokenPortalLabel: "Buat CloudBrowser API Token", oauthAppPortalUrl: "https://cloudbrowser.ai/mcp", oauthAppPortalLabel: "Buka CloudBrowser MCP Setup" },
  { match: ["apify.com"], authType: "oauth", tokenPortalUrl: "https://console.apify.com/settings/integrations", tokenPortalLabel: "Buat Apify API Token", oauthAppPortalUrl: "https://console.apify.com/settings/integrations", oauthAppPortalLabel: "Buka Apify Integrations" },
  { match: ["tavily.com"], authType: "pat", tokenPortalUrl: "https://app.tavily.com/home", tokenPortalLabel: "Buat Tavily API Key" },
  { match: ["zapier.com"], authType: "oauth", tokenPortalUrl: "https://mcp.zapier.com/", tokenPortalLabel: "Buat Zapier MCP Token", oauthAppPortalUrl: "https://mcp.zapier.com/", oauthAppPortalLabel: "Buka Zapier MCP Setup" },
  { match: ["firecrawl.dev"], authType: "pat", tokenPortalUrl: "https://www.firecrawl.dev/app/api-keys", tokenPortalLabel: "Buat Firecrawl API Key" },
  { match: ["exa.ai"], authType: "pat", tokenPortalUrl: "https://dashboard.exa.ai/api-keys", tokenPortalLabel: "Buat Exa API Key" },
  { match: ["canva.com"], authType: "oauth", tokenPortalUrl: "https://www.canva.com/developers/integrations/", tokenPortalLabel: "Buat Canva Integration", oauthAppPortalUrl: "https://www.canva.com/developers/integrations/", oauthAppPortalLabel: "Buat Canva OAuth Integration" },
  { match: ["slack.com"], authType: "oauth", tokenPortalUrl: "https://api.slack.com/apps", tokenPortalLabel: "Buat Slack App Token", oauthAppPortalUrl: "https://api.slack.com/apps", oauthAppPortalLabel: "Buat Slack OAuth App" },
  { match: ["miro.com"], authType: "oauth", tokenPortalUrl: "https://miro.com/app/settings/user-profile/apps", tokenPortalLabel: "Buat Miro App Token", oauthAppPortalUrl: "https://miro.com/app/settings/user-profile/apps", oauthAppPortalLabel: "Buat Miro OAuth App" },
  { match: ["atlassian.com"], authType: "oauth", tokenPortalUrl: "https://id.atlassian.com/manage-profile/security/api-tokens", tokenPortalLabel: "Buat Atlassian API Token", oauthAppPortalUrl: "https://developer.atlassian.com/console/myapps/", oauthAppPortalLabel: "Buat Atlassian OAuth App" },
  { match: ["asana.com"], authType: "oauth", tokenPortalUrl: "https://app.asana.com/0/my-apps", tokenPortalLabel: "Buat Asana Personal Access Token", oauthAppPortalUrl: "https://app.asana.com/0/my-apps", oauthAppPortalLabel: "Buat Asana OAuth App" },
  { match: ["paypal.com"], authType: "oauth", tokenPortalUrl: "https://developer.paypal.com/dashboard/applications/live", tokenPortalLabel: "Buat PayPal API Credentials", oauthAppPortalUrl: "https://developer.paypal.com/dashboard/applications/live", oauthAppPortalLabel: "Buat PayPal OAuth App" },
  { match: ["intercom.com"], authType: "oauth", tokenPortalUrl: "https://app.intercom.com/a/apps/_/developer-hub", tokenPortalLabel: "Buat Intercom Access Token", oauthAppPortalUrl: "https://app.intercom.com/a/apps/_/developer-hub", oauthAppPortalLabel: "Buat Intercom OAuth App" },
  { match: ["make.com"], authType: "oauth", tokenPortalUrl: "https://developers.make.com/mcp-server/connect-using-api-key", tokenPortalLabel: "Panduan Buat Make API Token", oauthAppPortalUrl: "https://www.make.com/en/login", oauthAppPortalLabel: "Buka Make Profile (API Access)" },
  {
    match: ["figma.com"],
    authType: "oauth_catalog",
    envId: () => process.env.FIGMA_MCP_CLIENT_ID || "",
    envSecret: () => process.env.FIGMA_MCP_CLIENT_SECRET || "",
    tokenPortalUrl: "https://www.figma.com/developers/api#access-tokens",
    tokenPortalLabel: "Buat Figma Personal Access Token",
    oauthAppPortalUrl: "https://www.figma.com/developers/apps",
    oauthAppPortalLabel: "Buat Figma OAuth App",
    catalogRestricted: true,
  },
  { match: ["stripe.com"], authType: "oauth", tokenPortalUrl: "https://dashboard.stripe.com/apikeys", tokenPortalLabel: "Buat Stripe API Key", oauthAppPortalUrl: "https://dashboard.stripe.com/settings/apps", oauthAppPortalLabel: "Buat Stripe App" },
  { match: ["notion.com"], authType: "oauth", tokenPortalUrl: "https://www.notion.so/profile/integrations", tokenPortalLabel: "Buat Notion Integration Token", oauthAppPortalUrl: "https://www.notion.so/profile/integrations", oauthAppPortalLabel: "Buat Notion OAuth Integration" },
  { match: ["linear.app"], authType: "oauth", tokenPortalUrl: "https://linear.app/settings/api", tokenPortalLabel: "Buat Linear API Key", oauthAppPortalUrl: "https://linear.app/settings/api/applications/new", oauthAppPortalLabel: "Buat Linear OAuth App" },
  { match: ["sentry.dev", "sentry.io"], authType: "oauth", tokenPortalUrl: "https://sentry.io/settings/account/api/auth-tokens/", tokenPortalLabel: "Buat Sentry Auth Token", oauthAppPortalUrl: "https://sentry.io/settings/developer-settings/", oauthAppPortalLabel: "Buat Sentry OAuth App" },
  { match: ["cloudflare.com"], authType: "oauth", tokenPortalUrl: "https://dash.cloudflare.com/profile/api-tokens", tokenPortalLabel: "Buat Cloudflare API Token", oauthAppPortalUrl: "https://dash.cloudflare.com/profile/api-tokens", oauthAppPortalLabel: "Buka Cloudflare API Tokens" },
  { match: ["neon.tech"], authType: "oauth", tokenPortalUrl: "https://console.neon.tech/app/settings/api-keys", tokenPortalLabel: "Buat Neon API Key", oauthAppPortalUrl: "https://console.neon.tech/app/settings/api-keys", oauthAppPortalLabel: "Buka Neon API Keys" },
];

export function getProviderHints(endpointUrl, { serverTitle = "", websiteUrl = "", repositoryUrl = "" } = {}) {
  const lower = String(endpointUrl || "").toLowerCase();
  for (const p of KNOWN_PROVIDER_HINTS) {
    if (p.match.some((m) => lower.includes(m))) {
      return {
        hasKnownPortal: true,
        authType: p.authType || "oauth",
        envClientId: p.envId ? p.envId() : "",
        envClientSecret: p.envSecret ? p.envSecret() : "",
        tokenPortalUrl: p.tokenPortalUrl || "",
        tokenPortalLabel: p.tokenPortalLabel || "",
        oauthAppPortalUrl: p.oauthAppPortalUrl || "",
        oauthAppPortalLabel: p.oauthAppPortalLabel || "",
        preferCimd: Boolean(p.preferCimd),
        catalogRestricted: Boolean(p.catalogRestricted),
        defaultScopes: p.defaultScopes || "",
      };
    }
  }

  const fallbackPortal = deriveFallbackPortalUrl(endpointUrl, websiteUrl || repositoryUrl);
  const labelTarget = serverTitle || extractHost(endpointUrl) || "Provider";
  return {
    hasKnownPortal: false,
    authType: "oauth",
    envClientId: "",
    envClientSecret: "",
    tokenPortalUrl: fallbackPortal,
    tokenPortalLabel: `Buat Token di ${labelTarget}`,
    oauthAppPortalUrl: fallbackPortal,
    oauthAppPortalLabel: `Buat OAuth App di ${labelTarget}`,
    preferCimd: false,
    catalogRestricted: false,
    defaultScopes: "",
  };
}

async function fetchJsonSafe(url, timeoutMs = 6500) {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "DRIVE-MCP-Gateway/2.7" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function discoverUpstreamOAuth(endpointUrl, { forceAuth = false } = {}) {
  const target = new URL(endpointUrl);
  const origin = target.origin;
  const knownAuthRequired = endpointRequiresAuth(endpointUrl);

  let wwwAuth = "";
  let probeOk = false;
  try {
    const probe = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "DRIVE MCP", version: "2.7" },
        },
      }),
      signal: AbortSignal.timeout(6000),
    });
    probeOk = probe.ok;
    wwwAuth = probe.headers.get("www-authenticate") || "";
  } catch {}

  let resourceMetaUrl = "";
  const match = wwwAuth.match(/resource_metadata="([^"]+)"/i);
  if (match && isSafeHttpsUrl(match[1])) {
    resourceMetaUrl = match[1];
  }

  const cleanPath = target.pathname.replace(/\/$/, "");
  const prmCandidates = [
    resourceMetaUrl,
    cleanPath ? `${origin}/.well-known/oauth-protected-resource${cleanPath}` : "",
    `${origin}/.well-known/oauth-protected-resource`,
  ].filter(Boolean);

  let authServerOrigin = origin;
  let scopesSupported = [];
  let canonicalResource = endpointUrl.replace(/\/$/, "");
  let hasProtectedResourceMeta = false;

  const prmTimeout = probeOk && !knownAuthRequired && !forceAuth ? 3500 : 6500;
  for (const candidate of prmCandidates) {
    const prm = await fetchJsonSafe(candidate, prmTimeout);
    if (prm && Array.isArray(prm.authorization_servers) && prm.authorization_servers[0]) {
      hasProtectedResourceMeta = true;
      authServerOrigin = prm.authorization_servers[0].replace(/\/$/, "");
      if (Array.isArray(prm.scopes_supported)) scopesSupported = prm.scopes_supported;
      if (typeof prm.resource === "string" && prm.resource.startsWith("https://")) {
        canonicalResource = prm.resource;
      }
      break;
    }
  }

  if (probeOk && !hasProtectedResourceMeta && !knownAuthRequired && !forceAuth) {
    return { mode: "none", verified: true };
  }

  const asCandidates = [
    `${authServerOrigin}/.well-known/oauth-authorization-server`,
    `${authServerOrigin}/.well-known/openid-configuration`,
    `${origin}/.well-known/oauth-authorization-server`,
  ];

  let metadata = null;
  for (const candidate of asCandidates) {
    const doc = await fetchJsonSafe(candidate);
    if (doc?.authorization_endpoint && doc?.token_endpoint) {
      metadata = doc;
      break;
    }
  }

  if (!metadata) {
    return {
      mode: "bearer",
      canonicalResource,
      message: "MCP ini menggunakan API Key / Personal Access Token (PAT).",
    };
  }

  return {
    mode: "oauth",
    metadata,
    canonicalResource,
    scopes: scopesSupported.length
      ? scopesSupported.slice(0, 6).join(" ")
      : Array.isArray(metadata.scopes_supported)
      ? metadata.scopes_supported.slice(0, 6).join(" ")
      : "",
  };
}

export async function prepareUpstreamOAuthRedirect({
  endpointUrl,
  reqOrigin,
  serverTitle,
  connectionId,
  userToken = "",
  userId = "",
  websiteUrl = "",
  repositoryUrl = "",
  customClientId = "",
  customClientSecret = "",
  forceAuth = false,
}) {
  const hints = getProviderHints(endpointUrl, { serverTitle, websiteUrl, repositoryUrl });
  const discovery = await discoverUpstreamOAuth(endpointUrl, { forceAuth });
  const redirectUri = `${reqOrigin}/api/mcp-auth/callback`;
  const cimdClientId = `${reqOrigin}/.well-known/oauth-client-metadata.json`;

  if (discovery.mode === "none") {
    return { mode: "none", hints };
  }

  if (discovery.mode === "bearer") {
    return {
      mode: "bearer",
      hints: {
        ...hints,
        authType: "pat",
        tokenPortalUrl: hints.tokenPortalUrl || deriveFallbackPortalUrl(endpointUrl, websiteUrl || repositoryUrl),
        tokenPortalLabel: hints.tokenPortalLabel || `Buat Token di ${serverTitle || "Provider"}`,
      },
      redirectUri,
      supportsOAuthApp: false,
      message: `${serverTitle} membutuhkan API Key / Personal Access Token (PAT).`,
    };
  }

  const { metadata, canonicalResource } = discovery;

  if (hints.catalogRestricted && !hints.envClientId) {
    return {
      mode: "bearer",
      hints: {
        ...hints,
        authType: "pat",
        tokenPortalUrl: hints.tokenPortalUrl || "https://www.figma.com/developers/api#access-tokens",
        tokenPortalLabel: hints.tokenPortalLabel || "Buat Figma Personal Access Token",
      },
      redirectUri,
      supportsOAuthApp: false,
      message:
        "Figma Remote MCP (mcp.figma.com) membatasi scope OAuth 'mcp:connect' hanya untuk client yang terdaftar di Figma MCP Catalog. Gunakan Personal Access Token.",
    };
  }

  let scopes = discovery.scopes || hints.defaultScopes || "";
  let clientId = customClientId || hints.envClientId || "";
  let clientSecret = customClientSecret || hints.envClientSecret || "";
  let registrationMethod = clientId ? "preregistered" : "";

  const explicitCimdSupported = metadata.client_id_metadata_document_supported === true;
  if (!clientId && (explicitCimdSupported || hints.preferCimd) && reqOrigin.startsWith("https://")) {
    clientId = cimdClientId;
    registrationMethod = "cimd";
    const filtered = scopes
      .split(/\s+/)
      .filter((s) => s && CIMD_REGISTERED_SCOPES.has(s));
    scopes = filtered.length ? filtered.join(" ") : "openid profile email offline_access";
  }

  if (!clientId && metadata.registration_endpoint) {
    try {
      const regBody = {
        client_name: "DRIVE MCP",
        client_uri: reqOrigin,
        redirect_uris: [redirectUri],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      };
      if (scopes) regBody.scope = scopes;

      const regRes = await fetch(metadata.registration_endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(regBody),
        signal: AbortSignal.timeout(8000),
      });
      if (regRes.ok) {
        const reg = await regRes.json();
        clientId = reg.client_id || "";
        clientSecret = reg.client_secret || "";
        registrationMethod = "dcr";
        if (typeof reg.scope === "string" && reg.scope.trim()) {
          scopes = reg.scope.trim();
        }
      }
    } catch {}
  }

  if (!clientId) {
    const docUrl =
      typeof metadata.service_documentation === "string" &&
      metadata.service_documentation.startsWith("https://")
        ? metadata.service_documentation
        : "";
    const fallbackPortal = deriveFallbackPortalUrl(endpointUrl, docUrl || websiteUrl || repositoryUrl);
    const isPatOnly = hints.authType === "pat";
    const supportsOAuthApp = !isPatOnly && Boolean(metadata.authorization_endpoint);
    const resolvedTokenPortal = hints.hasKnownPortal
      ? hints.tokenPortalUrl
      : docUrl || hints.tokenPortalUrl || fallbackPortal;
    const resolvedOAuthPortal = supportsOAuthApp
      ? hints.hasKnownPortal
        ? hints.oauthAppPortalUrl || hints.tokenPortalUrl
        : docUrl || hints.oauthAppPortalUrl || fallbackPortal
      : "";
    return {
      mode: "bearer",
      hints: {
        ...hints,
        tokenPortalUrl: resolvedTokenPortal,
        tokenPortalLabel: hints.tokenPortalLabel || `Buat Token di ${serverTitle || "Provider"}`,
        oauthAppPortalUrl: resolvedOAuthPortal,
        oauthAppPortalLabel: supportsOAuthApp
          ? hints.oauthAppPortalLabel || `Buat OAuth App di ${serverTitle || "Provider"}`
          : "",
      },
      redirectUri,
      supportsOAuthApp,
      message: supportsOAuthApp
        ? `${serverTitle} membutuhkan Personal Access Token (PAT) atau OAuth App (Client ID & Secret).`
        : `${serverTitle} membutuhkan API Key / Personal Access Token (PAT).`,
    };
  }

  const resolvedUserId = userId || extractJwtSub(userToken);
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());

  const compactPending = {
    n: base64Url(randomBytes(10)),
    cv: codeVerifier,
    cid: clientId,
    cs: clientSecret || "",
    te: metadata.token_endpoint,
    ru: redirectUri,
    res: canonicalResource || "",
    conn: connectionId,
    st: String(serverTitle || "MCP").slice(0, 60),
    uid: resolvedUserId,
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encryptedState = encryptPendingOAuthState(compactPending);

  const authorizeUrl = new URL(metadata.authorization_endpoint);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("state", encryptedState);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");
  if (canonicalResource) authorizeUrl.searchParams.set("resource", canonicalResource);
  if (scopes) authorizeUrl.searchParams.set("scope", scopes);

  return {
    mode: "oauth",
    registrationMethod,
    authorizeUrl: authorizeUrl.toString(),
    pendingCookieValue: encryptedState,
  };
}
