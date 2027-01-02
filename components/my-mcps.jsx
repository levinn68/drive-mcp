"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  ArrowUpRight,
  Cable,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  KeyRound,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

async function getAccessToken() {
  const supabase = getSupabase();
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token || null;
}

function extractEndpointHost(endpointUrl) {
  try {
    return endpointUrl ? new URL(endpointUrl).hostname.toLowerCase() : "";
  } catch {
    return "";
  }
}

function derivePortalFallback(endpointUrl) {
  try {
    const u = new URL(endpointUrl);
    const host = u.hostname.toLowerCase();
    const stripped = host.replace(/^(?:[a-z0-9-]+\.)?(mcp|api|agents|agent|oauth|auth)\./, "");
    if (stripped !== host && stripped.includes(".")) return `https://${stripped}`;
    return u.origin;
  } catch {
    return "";
  }
}

function getAuthMethodLabel(endpointUrl) {
  const lower = String(endpointUrl || "").toLowerCase();
  if (!lower) return { label: "STDIO", cls: "", isNoAuth: false };
  if (
    lower.includes("context7.com") ||
    lower.includes("deepwiki.com") ||
    lower.includes("developers.openai.com") ||
    lower.includes("docs.mcp.cloudflare.com") ||
    lower.includes("photosweat.shop") ||
    lower.includes("backgone.com") ||
    lower.includes("unmerge.app")
  ) {
    return { label: "No Auth", cls: "is-auth-none", isNoAuth: true };
  }
  if (
    lower.includes("githubcopilot.com") ||
    lower.includes("firecrawl") ||
    lower.includes("tavily") ||
    lower.includes("apify") ||
    lower.includes("exa.ai") ||
    lower.includes("snyk") ||
    lower.includes("datadog") ||
    lower.includes("photoroom.com") ||
    lower.includes("recraft.ai") ||
    lower.includes("fal.ai") ||
    lower.includes("elevenlabs.io") ||
    lower.includes("comfy.org")
  ) {
    return { label: "PAT / Token", cls: "is-auth-pat", isNoAuth: false };
  }
  if (lower.includes("figma.com")) {
    return { label: "OAuth Catalog", cls: "is-auth-pat", isNoAuth: false };
  }
  return { label: "OAuth 2.1", cls: "is-auth-oauth", isNoAuth: false };
}

export function AddMcpButton({
  serverName,
  version,
  registryEntry,
  remoteAvailable,
  onConnected,
}) {
  const [state, setState] = useState("idle");

  async function add() {
    const supabase = getSupabase();
    if (!supabase) {
      setState("Auth not configured");
      return;
    }
    setState("adding");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/")}`,
          },
        });
        return;
      }

      const response = await fetch("/api/connections", {
        method: "POST",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ serverName, version, registryEntry }),
      });
      const result = await response.json();
      if (!response.ok) {
        setState(result.error || "Could not connect");
        return;
      }

      if (typeof onConnected === "function") onConnected(result);
      window.dispatchEvent(new Event("drive:connections-changed"));

      const endpointUrl =
        registryEntry?.server?.remotes?.[0]?.url ||
        result?.connection?.server?.endpoint_url ||
        result?.connection?.server?.remote_url ||
        "";
      const connectionId = result?.connection?.id || "";
      const title = registryEntry?.server?.title || serverName;
      const websiteUrl =
        registryEntry?.server?.websiteUrl ||
        result?.connection?.server?.website_url ||
        "";
      const repositoryUrl =
        registryEntry?.server?.repository?.url ||
        result?.connection?.server?.repository_url ||
        "";

      if (remoteAvailable && endpointUrl && connectionId) {
        const authRes = await fetch("/api/mcp-auth/start", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            connectionId,
            endpointUrl,
            serverTitle: title,
            websiteUrl,
            repositoryUrl,
          }),
        });
        const authData = await authRes.json().catch(() => ({}));
        if (authData.mode === "oauth" && authData.authorizeUrl) {
          window.location.assign(authData.authorizeUrl);
          return;
        }
        if (authData.mode === "bearer") {
          window.dispatchEvent(
            new CustomEvent("drive:open-mcp-auth", {
              detail: {
                id: connectionId,
                title,
                endpointUrl,
                note: authData.message || "",
                tokenPortalUrl: authData.tokenPortalUrl || derivePortalFallback(endpointUrl),
                tokenPortalLabel: authData.tokenPortalLabel || `Buat Token di ${title}`,
                oauthAppPortalUrl: authData.oauthAppPortalUrl || derivePortalFallback(endpointUrl),
                oauthAppPortalLabel: authData.oauthAppPortalLabel || `Buat OAuth App di ${title}`,
                supportsOAuthApp: Boolean(authData.supportsOAuthApp),
                callbackUrl:
                  authData.callbackUrl || `${window.location.origin}/api/mcp-auth/callback`,
              },
            })
          );
          setState("added");
          return;
        }
      }

      setState("added");
    } catch {
      setState("Network error");
    }
  }

  const isAdding = state === "adding";
  const isAdded = state === "added";
  const isError = state !== "idle" && !isAdding && !isAdded;

  return (
    <button
      type="button"
      className={`add-mcp-btn ${isAdded ? "is-installed" : ""}`}
      onClick={add}
      disabled={isAdding}
      title={
        isError
          ? state
          : remoteAvailable
          ? "Connect & redirect to original MCP authorization"
          : "Save this MCP entry to your workspace"
      }
    >
      {isAdding ? (
        <LoaderCircle size={13} className="spin" />
      ) : isAdded ? (
        <Check size={13} />
      ) : (
        <Plus size={13} />
      )}
      <span>
        {isAdding ? "Connecting..." : isAdded ? "Connected" : isError ? "Retry" : "Connect"}
      </span>
    </button>
  );
}

export default function MyMcpPanel() {
  const [connections, setConnections] = useState([]);
  const [authorizedPrefixes, setAuthorizedPrefixes] = useState(() => new Set());
  const [authorizedHosts, setAuthorizedHosts] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [authBusyId, setAuthBusyId] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState("");
  const [bearerTarget, setBearerTarget] = useState(null);
  const [authModeTab, setAuthModeTab] = useState("token");
  const [bearerValue, setBearerValue] = useState("");
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [openToolsId, setOpenToolsId] = useState("");
  const [toolsById, setToolsById] = useState({});
  const [toolSearchById, setToolSearchById] = useState({});

  const tokenRef = useRef("");
  const bearerFormRef = useRef(null);

  useEffect(() => {
    if (bearerTarget?.id && bearerFormRef.current) {
      bearerFormRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [bearerTarget]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAccessToken();
      tokenRef.current = token || "";
      if (!token) {
        setSignedIn(false);
        setConnections([]);
        setAuthorizedPrefixes(new Set());
        setAuthorizedHosts(new Set());
        return;
      }
      setSignedIn(true);
      const [connRes, authStatusRes] = await Promise.all([
        fetch("/api/connections", {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "omit",
          cache: "no-store",
        }),
        fetch("/api/mcp-auth/status", {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "omit",
          cache: "no-store",
        }),
      ]);
      const rawConn = await connRes.text();
      let data = {};
      try {
        data = rawConn ? JSON.parse(rawConn) : {};
      } catch {
        throw new Error(
          connRes.status === 494
            ? "Session header too large (494). Open Account → Sign out and Sign in again."
            : `Could not load saved connections (HTTP ${connRes.status}).`
        );
      }
      if (!connRes.ok) {
        throw new Error(data.error || "Could not load saved connections.");
      }
      setConnections(Array.isArray(data.connections) ? data.connections : []);
      let slimmed = Boolean(data.sessionSlimmed);
      if (authStatusRes.ok) {
        const st = await authStatusRes.json().catch(() => ({}));
        if (st.sessionSlimmed) slimmed = true;
        setAuthorizedPrefixes(
          new Set(Array.isArray(st.authorizedPrefixes) ? st.authorizedPrefixes : [])
        );
        setAuthorizedHosts(
          new Set(Array.isArray(st.authorizedHosts) ? st.authorizedHosts : [])
        );
      }
      if (slimmed) {
        getSupabase()?.auth.refreshSession().catch(() => {});
      }
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Could not load saved connections." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      load();
      const params = new URLSearchParams(window.location.search);
      const authStatus = params.get("mcp_auth");
      if (authStatus === "connected") {
        const srv = params.get("server") || "MCP";
        setBanner({
          type: "success",
          text: `${srv} authorized via OAuth & active in your DRIVE account!`,
        });
        params.delete("mcp_auth");
        params.delete("server");
        const clean = params.toString();
        window.history.replaceState(
          null,
          "",
          clean ? `${window.location.pathname}?${clean}` : window.location.pathname
        );
      } else if (authStatus === "error") {
        setBanner({
          type: "error",
          text: `OAuth error: ${params.get("reason") || "authorization_failed"}`,
        });
        params.delete("mcp_auth");
        params.delete("reason");
        const clean = params.toString();
        window.history.replaceState(
          null,
          "",
          clean ? `${window.location.pathname}?${clean}` : window.location.pathname
        );
      }
    }, 0);
    const refresh = () => load();
    const openAuth = (ev) => {
      if (ev?.detail?.id) {
        setBearerTarget(ev.detail);
        setAuthModeTab("token");
        setBearerValue("");
      }
    };
    window.addEventListener("drive:connections-changed", refresh);
    window.addEventListener("drive:auth-changed", refresh);
    window.addEventListener("drive:open-mcp-auth", openAuth);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("drive:connections-changed", refresh);
      window.removeEventListener("drive:auth-changed", refresh);
      window.removeEventListener("drive:open-mcp-auth", openAuth);
    };
  }, [load]);

  async function loadToolsForConnection(item, forceRefresh = false) {
    const endpointUrl =
      item.server?.endpoint_url ||
      item.server?.remote_url ||
      item.server?.remotes?.[0]?.url ||
      "";
    if (!endpointUrl) return;

    if (!forceRefresh && openToolsId === item.id) {
      setOpenToolsId("");
      return;
    }

    setOpenToolsId(item.id);
    if (!forceRefresh && toolsById[item.id]?.loaded && !toolsById[item.id]?.requiresAuth) {
      return;
    }

    setToolsById((prev) => ({
      ...prev,
      [item.id]: { ...(prev[item.id] || {}), loading: true, error: "" },
    }));

    try {
      const token = tokenRef.current || (await getAccessToken());
      if (!token) throw new Error("Sign in required.");
      const res = await fetch("/api/mcp-auth/tools", {
        method: "POST",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          connectionId: item.id,
          endpointUrl,
        }),
      });
      const data = await res.json();
      const loadedTools = Array.isArray(data.tools) ? data.tools : [];
      if (data.authorized === true) {
        setAuthorizedPrefixes((prev) => {
          const next = new Set(prev);
          next.add(String(item.id).slice(0, 12));
          return next;
        });
      }
      setToolsById((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          loaded: true,
          tools: loadedTools,
          total: Number(data.total || 0),
          requiresAuth: Boolean(data.requiresAuth),
          message: data.message || "",
          error: data.error || "",
        },
      }));
    } catch (err) {
      setToolsById((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          loaded: true,
          tools: [],
          total: 0,
          requiresAuth: false,
          error: err?.message || "Failed to load tools list.",
        },
      }));
    }
  }

  async function authorizeUpstream(item, forceAuth = true) {
    const endpointUrl =
      item.server?.endpoint_url ||
      item.server?.remote_url ||
      item.server?.remotes?.[0]?.url ||
      "";
    const title =
      item.server?.title ||
      item.server?.display_name ||
      item.server?.server_name ||
      item.server_name ||
      "MCP Server";
    const websiteUrl = item.server?.website_url || "";
    const repositoryUrl = item.server?.repository_url || "";

    if (!endpointUrl) {
      setBanner({ type: "error", text: "This MCP has no remote HTTPS endpoint." });
      return;
    }

    setAuthBusyId(item.id);
    setBanner({ type: "", text: "" });
    try {
      const token = tokenRef.current || (await getAccessToken());
      if (!token) throw new Error("Sign in required.");
      const res = await fetch("/api/mcp-auth/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          connectionId: item.id,
          endpointUrl,
          serverTitle: title,
          websiteUrl,
          repositoryUrl,
          forceAuth,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start MCP authorization.");

      if (data.mode === "oauth" && data.authorizeUrl) {
        window.location.assign(data.authorizeUrl);
        return;
      }
      if (data.mode === "none") {
        setBanner({ type: "success", text: data.message || `${title} active without login.` });
        await load();
        loadToolsForConnection(item, true);
        return;
      }
      if (data.mode === "bearer") {
        const fallbackPortal = derivePortalFallback(endpointUrl);
        setBearerTarget({
          id: item.id,
          title,
          endpointUrl,
          note: data.message,
          tokenPortalUrl: data.tokenPortalUrl || fallbackPortal,
          tokenPortalLabel: data.tokenPortalLabel || `Buat Token di ${title}`,
          oauthAppPortalUrl: data.oauthAppPortalUrl || fallbackPortal,
          oauthAppPortalLabel: data.oauthAppPortalLabel || `Buat OAuth App di ${title}`,
          supportsOAuthApp: Boolean(data.supportsOAuthApp),
          callbackUrl: data.callbackUrl || `${window.location.origin}/api/mcp-auth/callback`,
        });
        setAuthModeTab("token");
        setBearerValue("");
        setOauthClientId("");
        setOauthClientSecret("");
      }
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "MCP authorization failed." });
    } finally {
      setAuthBusyId("");
    }
  }

  async function saveManualAuth(event) {
    event.preventDefault();
    if (!bearerTarget) return;
    setAuthBusyId(bearerTarget.id);
    setBanner({ type: "", text: "" });
    try {
      const token = tokenRef.current || (await getAccessToken());
      const payload =
        authModeTab === "oauth_app" && bearerTarget.supportsOAuthApp
          ? {
              connectionId: bearerTarget.id,
              endpointUrl: bearerTarget.endpointUrl,
              serverTitle: bearerTarget.title,
              oauthClientId: oauthClientId.trim(),
              oauthClientSecret: oauthClientSecret.trim(),
              forceAuth: true,
            }
          : {
              connectionId: bearerTarget.id,
              endpointUrl: bearerTarget.endpointUrl,
              serverTitle: bearerTarget.title,
              bearerToken: bearerValue.trim(),
            };

      const res = await fetch("/api/mcp-auth/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save credentials.");

      if (data.mode === "oauth" && data.authorizeUrl) {
        window.location.assign(data.authorizeUrl);
        return;
      }

      setBanner({
        type: "success",
        text: `Token for ${bearerTarget.title} saved & active.`,
      });
      const savedTarget = bearerTarget;
      setAuthorizedPrefixes((prev) => {
        const next = new Set(prev);
        next.add(String(savedTarget.id).slice(0, 12));
        return next;
      });
      setBearerTarget(null);
      setBearerValue("");
      await load();
      loadToolsForConnection(
        { id: savedTarget.id, server: { endpoint_url: savedTarget.endpointUrl } },
        true
      );
    } catch (err) {
      setBanner({ type: "error", text: err?.message || "Failed to save credentials." });
    } finally {
      setAuthBusyId("");
    }
  }

  async function toggleEnabled(item) {
    const nextEnabled = !item.enabled;
    setConnections((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, enabled: nextEnabled } : row))
    );
    try {
      const token = tokenRef.current || (await getAccessToken());
      if (!token) throw new Error("Sign in again.");
      const response = await fetch(`/api/connections/${item.id}`, {
        method: "PATCH",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not update connection.");
      }
      window.dispatchEvent(new Event("drive:connections-changed"));
    } catch (err) {
      setConnections((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, enabled: item.enabled } : row))
      );
      setBanner({ type: "error", text: err?.message || "Could not update connection." });
    }
  }

  async function removeConnection(item) {
    setConfirmRemoveId("");
    const snapshot = connections;
    setConnections((prev) => prev.filter((row) => row.id !== item.id));
    try {
      const token = tokenRef.current || (await getAccessToken());
      if (!token) throw new Error("Sign in again.");
      const response = await fetch(`/api/connections/${item.id}`, {
        method: "DELETE",
        credentials: "omit",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not remove connection.");
      }
      window.dispatchEvent(new Event("drive:connections-changed"));
    } catch (err) {
      setConnections(snapshot);
      setBanner({ type: "error", text: err?.message || "Could not remove connection." });
    }
  }

  function copyUrl(id, url) {
    if (!url) return;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? "" : prev)), 1400);
  }

  const activeCount = useMemo(
    () => connections.filter((item) => item.enabled).length,
    [connections]
  );

  const visibleConnections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return connections.filter((item) => {
      if (filter === "active" && !item.enabled) return false;
      if (filter === "off" && item.enabled) return false;
      if (!q) return true;
      const hay = [
        item.server?.title,
        item.server?.display_name,
        item.server?.server_name,
        item.server?.endpoint_url,
        item.server_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [connections, filter, search]);

  const activeTokenPortalUrl =
    bearerTarget?.tokenPortalUrl || derivePortalFallback(bearerTarget?.endpointUrl || "");
  const activeOAuthPortalUrl =
    bearerTarget?.oauthAppPortalUrl || activeTokenPortalUrl;

  return (
    <section className="my-mcps-section" id="my-mcps">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <span className="pulse" /> MY WORKSPACE
          </div>
          <h1>My MCPs</h1>
        </div>
        <button type="button" className="glass-chip-btn" onClick={load} disabled={loading}>
          <RefreshCw size={13} className={loading ? "spin" : ""} /> Refresh
        </button>
      </div>

      {banner.text && (
        <div
          className={`custom-form-alert ${banner.type === "error" ? "is-error" : "is-success"}`}
          style={{ marginBottom: 12 }}
          role={banner.type === "error" ? "alert" : "status"}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="glass-chip-btn"
            onClick={() => setBanner({ type: "", text: "" })}
          >
            OK
          </button>
        </div>
      )}

      <div className="my-mcp-summary-strip">
        <div className="my-mcp-counts">
          <div>
            <strong>{connections.length}</strong>
            <span>SAVED</span>
          </div>
          <div>
            <strong className="is-accent">{activeCount}</strong>
            <span>ACTIVE</span>
          </div>
        </div>
        <div className="my-mcp-filters" role="group" aria-label="Filter connections">
          {[
            { id: "all", label: "All" },
            { id: "active", label: "Active" },
            { id: "off", label: "Off" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`category-chip ${filter === opt.id ? "is-active" : ""}`}
              onClick={() => setFilter(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="catalog-search" style={{ marginBottom: 12 }}>
        <Search size={15} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter saved connections..."
          aria-label="Filter saved connections"
        />
      </div>

      {bearerTarget && (
        <form
          ref={bearerFormRef}
          className="custom-form-clean"
          onSubmit={saveManualAuth}
          style={{ marginBottom: 14 }}
        >
          <div className="custom-fields">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#7cd4ff", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <KeyRound size={13} /> CONNECT — {bearerTarget.title.toUpperCase()}
              </span>
              {bearerTarget.supportsOAuthApp && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className={`category-chip ${authModeTab === "token" ? "is-active" : ""}`}
                    onClick={() => setAuthModeTab("token")}
                  >
                    Access Token (PAT)
                  </button>
                  <button
                    type="button"
                    className={`category-chip ${authModeTab === "oauth_app" ? "is-active" : ""}`}
                    onClick={() => setAuthModeTab("oauth_app")}
                  >
                    OAuth App
                  </button>
                </div>
              )}
            </div>

            <p className="custom-form-hint" style={{ marginTop: 0 }}>
              {bearerTarget.note}
            </p>

            {authModeTab === "token" || !bearerTarget.supportsOAuthApp ? (
              <>
                {activeTokenPortalUrl && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a
                      href={activeTokenPortalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="glass-chip-btn"
                      style={{ textDecoration: "none" }}
                    >
                      <ExternalLink size={12} />{" "}
                      {bearerTarget.tokenPortalLabel || `Buat Token di ${bearerTarget.title}`}
                    </a>
                  </div>
                )}
                <label className="custom-field-label">
                  <span>API KEY / PERSONAL ACCESS TOKEN</span>
                  <input
                    type="password"
                    value={bearerValue}
                    onChange={(e) => setBearerValue(e.target.value)}
                    placeholder="Paste your provider token here..."
                    required
                  />
                </label>
              </>
            ) : (
              <>
                {activeOAuthPortalUrl && (
                  <a
                    href={activeOAuthPortalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="glass-chip-btn"
                    style={{ width: "fit-content", textDecoration: "none" }}
                  >
                    <ExternalLink size={12} />{" "}
                    {bearerTarget.oauthAppPortalLabel || `Buat OAuth App di ${bearerTarget.title}`}
                  </a>
                )}
                <div className="custom-policy-pills">
                  <span>Callback URL: {bearerTarget.callbackUrl}</span>
                  <button
                    type="button"
                    className="glass-chip-btn"
                    onClick={() => copyUrl("oauth-cb", bearerTarget.callbackUrl)}
                  >
                    {copiedId === "oauth-cb" ? <Check size={11} /> : <Copy size={11} />}
                    {copiedId === "oauth-cb" ? "Copied" : "Copy Callback"}
                  </button>
                </div>
                <label className="custom-field-label">
                  <span>OAUTH CLIENT ID</span>
                  <input
                    value={oauthClientId}
                    onChange={(e) => setOauthClientId(e.target.value)}
                    placeholder="Enter Client ID from provider OAuth App..."
                    required
                  />
                </label>
                <label className="custom-field-label">
                  <span>OAUTH CLIENT SECRET (OPTIONAL)</span>
                  <input
                    type="password"
                    value={oauthClientSecret}
                    onChange={(e) => setOauthClientSecret(e.target.value)}
                    placeholder="Enter Client Secret if required..."
                  />
                </label>
              </>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="submit"
                className="custom-submit-btn"
                disabled={authBusyId === bearerTarget.id}
              >
                {authModeTab === "oauth_app" && bearerTarget.supportsOAuthApp
                  ? "Continue OAuth Login"
                  : "Save Token"}
              </button>
              <button
                type="button"
                className="glass-chip-btn"
                onClick={() => setBearerTarget(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {!signedIn ? (
        <div className="empty-state">
          <ShieldCheck size={22} />
          <h3>Sign in to manage your MCPs</h3>
          <p>Open the Account tab and tap Sign in with Google.</p>
        </div>
      ) : loading ? (
        <div className="empty-state">
          <LoaderCircle size={22} className="spin" />
          <h3>Loading My MCPs...</h3>
        </div>
      ) : visibleConnections.length === 0 ? (
        <div className="empty-state">
          <Cable size={22} />
          <h3>No MCP connections yet</h3>
          <p>Open the Directory tab to connect official MCPs like GitHub, Supabase, or Vercel.</p>
        </div>
      ) : (
        <div className="my-mcp-list">
          {visibleConnections.map((item) => {
            const title =
              item.server?.title ||
              item.server?.display_name ||
              item.server?.server_name ||
              item.server_name ||
              "MCP Server";
            const endpoint =
              item.server?.endpoint_url ||
              item.server?.remote_url ||
              item.server?.remotes?.[0]?.url ||
              "";
            const isCustom = item.source === "custom" || Boolean(item.custom_server_id);
            const enabled = Boolean(item.enabled);
            const isAuthorizing = authBusyId === item.id;
            const isConfirmingRemove = confirmRemoveId === item.id;
            const isToolsOpen = openToolsId === item.id;
            const toolState = toolsById[item.id];
            const authInfo = getAuthMethodLabel(endpoint);
            const endpointHost = extractEndpointHost(endpoint);
            const hasSavedAuth =
              authorizedPrefixes.has(String(item.id).slice(0, 12)) ||
              (endpointHost && authorizedHosts.has(endpointHost));
            const isAuthorized = authInfo.isNoAuth || hasSavedAuth;
            const toolFilter = (toolSearchById[item.id] || "").trim().toLowerCase();
            const filteredTools = (toolState?.tools || []).filter((tool) => {
              if (!toolFilter) return true;
              return `${tool.name} ${tool.description}`.toLowerCase().includes(toolFilter);
            });

            return (
              <article key={item.id} className="my-mcp-row-card">
                <div className="my-mcp-row-main">
                  <div className="integration-icon">
                    <Cable size={16} />
                  </div>
                  <div className="my-mcp-row-copy">
                    <div className="my-mcp-row-title">
                      <strong>{title}</strong>
                      <span className="status">{isCustom ? "CUSTOM" : "REMOTE"}</span>
                      <span className={`transport-pill ${authInfo.cls}`}>{authInfo.label}</span>
                      {isAuthorized && (
                        <span className="status is-enabled">
                          <CheckCircle2 size={10} /> Connected
                        </span>
                      )}
                    </div>
                    <p>{endpoint || item.server?.description || "Connected via DRIVE MCP"}</p>
                    <div className="my-mcp-row-actions">
                      {endpoint && (
                        <button
                          type="button"
                          className="glass-chip-btn"
                          onClick={() => loadToolsForConnection(item)}
                        >
                          <Wrench size={11} />
                          {toolState?.loaded && toolState.total > 0
                            ? `Tools (${toolState.total})`
                            : "Tools"}
                          {isToolsOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                        </button>
                      )}
                      {endpoint && !authInfo.isNoAuth && (
                        <button
                          type="button"
                          className="glass-chip-btn"
                          onClick={() => authorizeUpstream(item, true)}
                          disabled={isAuthorizing}
                        >
                          {isAuthorizing ? (
                            <LoaderCircle size={11} className="spin" />
                          ) : (
                            <ArrowUpRight size={11} />
                          )}
                          {isAuthorizing
                            ? "Authorizing..."
                            : isAuthorized
                            ? "Re-auth"
                            : "Authorize"}
                        </button>
                      )}
                      {endpoint && (
                        <button
                          type="button"
                          className="glass-chip-btn"
                          onClick={() => copyUrl(item.id, endpoint)}
                        >
                          {copiedId === item.id ? <Check size={11} /> : <Copy size={11} />}
                          {copiedId === item.id ? "Copied" : "Copy URL"}
                        </button>
                      )}
                      {isConfirmingRemove ? (
                        <>
                          <button
                            type="button"
                            className="glass-chip-btn is-danger"
                            onClick={() => removeConnection(item)}
                          >
                            <Trash2 size={11} /> Yakin hapus?
                          </button>
                          <button
                            type="button"
                            className="glass-chip-btn"
                            onClick={() => setConfirmRemoveId("")}
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="glass-chip-btn is-danger"
                          onClick={() => setConfirmRemoveId(item.id)}
                        >
                          <Trash2 size={11} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`Toggle ${title}`}
                    className={`ios-toggle ${enabled ? "is-on" : ""}`}
                    onClick={() => toggleEnabled(item)}
                  >
                    <span className="ios-toggle-thumb" />
                  </button>
                </div>

                {isToolsOpen && (
                  <div className="mcp-tools-drawer">
                    {toolState?.loading ? (
                      <div className="mcp-tools-status">
                        <LoaderCircle size={14} className="spin" />
                        <span>Loading tools from {title}...</span>
                      </div>
                    ) : toolState?.requiresAuth ? (
                      <div className="mcp-tools-status">
                        <span>
                          {toolState.message || "Authorization required to list available tools."}
                        </span>
                        <button
                          type="button"
                          className="glass-chip-btn"
                          onClick={() => authorizeUpstream(item, true)}
                        >
                          <ArrowUpRight size={11} /> Authorize now
                        </button>
                      </div>
                    ) : toolState?.error ? (
                      <div className="mcp-tools-status">
                        <span>{toolState.error}</span>
                        <button
                          type="button"
                          className="glass-chip-btn"
                          onClick={() => loadToolsForConnection(item, true)}
                        >
                          <RefreshCw size={11} /> Retry
                        </button>
                      </div>
                    ) : (toolState?.tools || []).length === 0 ? (
                      <div className="mcp-tools-status">
                        <span>Server did not report any public tools right now.</span>
                      </div>
                    ) : (
                      <>
                        <div className="mcp-tools-head">
                          <strong>{toolState.total} tools ready to use</strong>
                          <button
                            type="button"
                            className="glass-chip-btn"
                            onClick={() => loadToolsForConnection(item, true)}
                          >
                            <RefreshCw size={11} /> Refresh
                          </button>
                        </div>
                        {toolState.total > 6 && (
                          <input
                            className="mcp-tools-search"
                            value={toolSearchById[item.id] || ""}
                            onChange={(e) =>
                              setToolSearchById((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder={`Filter ${toolState.total} tools...`}
                            aria-label={`Filter tools for ${title}`}
                          />
                        )}
                        <div className="mcp-tools-list">
                          {filteredTools.map((tool) => (
                            <div key={tool.name} className="mcp-tool-item">
                              <code>{tool.name}</code>
                              {tool.description && <p>{tool.description}</p>}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
