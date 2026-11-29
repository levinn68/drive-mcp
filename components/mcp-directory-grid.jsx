"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Globe2,
  KeyRound,
  LoaderCircle,
  Lock,
  Search,
  Server,
  ShieldCheck,
  Star,
  Unlock,
} from "lucide-react";
import { AddMcpButton } from "./my-mcps";
import { explainItem, useDriveLang } from "./lang-context";

export const MCP_CATEGORIES = [
  { id: "", label: "All" },
  { id: "remote", label: "Remote Ready" },
  { id: "media", label: "Media & Video" },
  { id: "design", label: "Design & UI" },
  { id: "ai", label: "AI & Agents" },
  { id: "coding", label: "Coding & Dev" },
  { id: "github", label: "GitHub & Git" },
  { id: "database", label: "Database" },
  { id: "cloud", label: "Cloud & DevOps" },
  { id: "search", label: "Search & Docs" },
  { id: "browser", label: "Browser & Scrape" },
  { id: "ecommerce", label: "E-Commerce" },
  { id: "productivity", label: "Productivity" },
  { id: "messaging", label: "Messaging & Social" },
  { id: "finance", label: "Finance & Pay" },
  { id: "web3", label: "Web3 & Crypto" },
  { id: "crm", label: "CRM & Sales" },
  { id: "maps", label: "Maps & Travel" },
  { id: "automation", label: "Automation" },
  { id: "security", label: "Security & Auth" },
  { id: "data", label: "Data & Analytics" },
];

const COLLAPSED_CAT_COUNT = 8;

const AUTH_BADGE_MAP = {
  none: { label: "No Auth", cls: "is-auth-none", Icon: Unlock },
  oauth: { label: "OAuth 2.1", cls: "is-auth-oauth", Icon: Lock },
  pat: { label: "PAT / Token", cls: "is-auth-pat", Icon: KeyRound },
  oauth_catalog: { label: "OAuth Catalog", cls: "is-auth-pat", Icon: Lock },
};

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

function normalizeKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
}

function getEntryKeys(entry) {
  const server = entry?.server || entry || {};
  const keys = [];
  if (server.name) keys.push(normalizeKey(server.name));
  if (server.title) keys.push(normalizeKey(server.title));
  if (server.endpoint_url) keys.push(normalizeKey(server.endpoint_url));
  if (server.remote_url) keys.push(normalizeKey(server.remote_url));
  if (Array.isArray(server.remotes)) {
    for (const r of server.remotes) {
      if (r?.url) keys.push(normalizeKey(r.url));
    }
  }
  return keys.filter(Boolean);
}

function normalizeCatalogItem(item) {
  const server = item?.server || item || {};
  const remotes = Array.isArray(server.remotes) ? server.remotes : [];
  const packages = Array.isArray(server.packages) ? server.packages : [];
  const repo = server.repository;
  const repoStr = typeof repo === "string" ? repo : repo?.url || "";
  const isRemote = remotes.length > 0;
  const id = String(server.name || item?.name || "").trim();
  const name = String(server.title || item?.title || id || "Unnamed MCP").trim();
  const description = String(
    server.description || item?.description || "MCP server indexed in DRIVE Directory."
  ).trim();
  const lower = `${name} ${description}`.toLowerCase();
  const authType = !isRemote
    ? "none"
    : /\b(zero[- ]auth|no[- ]auth|no auth|free tier|public|docs)\b/.test(lower)
    ? "none"
    : /\b(api key|pat|token|bearer)\b/.test(lower)
    ? "pat"
    : "oauth";

  return {
    name,
    id,
    description,
    version: server.version || "latest",
    transport: isRemote ? "Remote HTTP" : packages.length ? "STDIO" : "Registry",
    repository: repoStr,
    sourceLabel: item?.sourceLabel || "Registry",
    isRemote,
    verifiedPopular: Boolean(item?.verified || item?.verifiedPopular),
    category: item?.category || server.category || "coding",
    authType: item?.authType || authType,
    stars: Number(item?.stars || 0),
    rawEntry: {
      server: {
        name: id,
        title: name,
        version: server.version || "latest",
        description,
        repository: repoStr ? { url: repoStr } : undefined,
        remotes: remotes.slice(0, 2),
      },
    },
  };
}

function mergeServers(base, incoming) {
  const map = new Map();
  for (const item of base) {
    const key = normalizeKey(item.id || item.name);
    if (key) map.set(key, item);
  }
  for (const raw of incoming) {
    const item = raw?.rawEntry ? raw : normalizeCatalogItem(raw);
    const key = normalizeKey(item.id || item.name);
    if (!key || map.has(key)) continue;
    map.set(key, item);
  }
  return [...map.values()];
}

export default function McpDirectoryGrid({
  initialServers = [],
  initialQuery = "",
  unavailable = false,
}) {
  const { lang, setLang } = useDriveLang();
  const [servers, setServers] = useState(initialServers);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [catalogPage, setCatalogPage] = useState(1);
  const [hasMoreRemote, setHasMoreRemote] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [showAllCats, setShowAllCats] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [connectedKeys, setConnectedKeys] = useState(() => new Set());
  const searchTimerRef = useRef(null);
  const loadedCatsRef = useRef(new Set());

  const loadConnected = useCallback(async () => {
    try {
      const supabase = getSupabase();
      if (!supabase) return;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setConnectedKeys(new Set());
        return;
      }
      const res = await fetch("/api/connections", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const rows = Array.isArray(data.connections) ? data.connections : [];
      const nextSet = new Set();
      for (const row of rows) {
        const srv = row.server || {};
        const candidates = [
          row.server_name,
          srv.server_name,
          srv.name,
          srv.title,
          srv.display_name,
          srv.endpoint_url,
          srv.remote_url,
          ...(Array.isArray(srv.remotes) ? srv.remotes.map((r) => r?.url) : []),
        ];
        for (const c of candidates) {
          const norm = normalizeKey(c);
          if (norm) nextSet.add(norm);
        }
      }
      setConnectedKeys(nextSet);
    } catch {}
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => loadConnected(), 0);
    const refresh = () => loadConnected();
    window.addEventListener("drive:connections-changed", refresh);
    window.addEventListener("drive:auth-changed", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("drive:connections-changed", refresh);
      window.removeEventListener("drive:auth-changed", refresh);
    };
  }, [loadConnected]);

  // Background-hydrate page 1 of multi-registry catalog without blocking initial paint
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setCatalogLoading(true);
    fetch("/api/catalog/mcp?page=1&limit=250", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !Array.isArray(data?.servers)) return;
        setServers((prev) => mergeServers(prev, data.servers));
        if (Number(data.totalAvailable) > 0) {
          setTotalAvailable(Number(data.totalAvailable));
        }
        setHasMoreRemote(Boolean(data.hasMore));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // On-demand fetch when user picks a specific category chip
  useEffect(() => {
    if (!category || category === "remote" || loadedCatsRef.current.has(category)) return;
    loadedCatsRef.current.add(category);
    let cancelled = false;
    const controller = new AbortController();
    setCatalogLoading(true);
    fetch(`/api/catalog/mcp?category=${encodeURIComponent(category)}&page=1&limit=200`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !Array.isArray(data?.servers)) return;
        setServers((prev) => mergeServers(prev, data.servers));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [category]);

  // Debounced live remote search when user types >= 2 chars
  useEffect(() => {
    const q = query.trim();
    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    if (q.length < 2) return undefined;

    let cancelled = false;
    const controller = new AbortController();
    searchTimerRef.current = window.setTimeout(() => {
      setCatalogLoading(true);
      fetch(`/api/catalog/mcp?q=${encodeURIComponent(q)}&page=1&limit=180`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !Array.isArray(data?.servers)) return;
          setServers((prev) => mergeServers(prev, data.servers));
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setCatalogLoading(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      controller.abort();
      if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    };
  }, [query]);

  const handleOptimisticConnected = useCallback((entry) => {
    const keys = getEntryKeys(entry);
    if (!keys.length) return;
    setConnectedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
  }, []);

  const filteredServers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cat = category.trim().toLowerCase();

    return servers.filter((entry) => {
      if (connectedKeys.size > 0) {
        const entryKeys = getEntryKeys(entry);
        if (entryKeys.some((k) => connectedKeys.has(k))) {
          return false;
        }
      }

      if (cat === "remote") {
        if (!entry.isRemote) return false;
      } else if (cat) {
        const entryCat = String(entry.category || "").toLowerCase();
        if (entryCat !== cat) return false;
      }

      if (!q) return true;
      const hay = [
        entry.name,
        entry.id,
        entry.description,
        entry.category,
        entry.transport,
        entry.authType,
        entry.sourceLabel,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [servers, connectedKeys, category, query]);

  const visibleServers = useMemo(
    () => filteredServers.slice(0, visibleLimit),
    [filteredServers, visibleLimit]
  );

  async function handleLoadMore() {
    const nextLimit = visibleLimit + 36;
    setVisibleLimit(nextLimit);
    if (nextLimit >= filteredServers.length - 24 && hasMoreRemote && !loadingMore) {
      const nextPage = catalogPage + 1;
      setLoadingMore(true);
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          limit: "200",
        });
        if (query.trim().length >= 2) params.set("q", query.trim());
        if (category && category !== "remote") params.set("category", category);
        const res = await fetch(`/api/catalog/mcp?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.servers) && data.servers.length) {
            setServers((prev) => mergeServers(prev, data.servers));
            setCatalogPage(nextPage);
          }
          setHasMoreRemote(Boolean(data?.hasMore));
        }
      } catch {} finally {
        setLoadingMore(false);
      }
    }
  }

  const displayedCategories = useMemo(() => {
    if (showAllCats) return MCP_CATEGORIES;
    const base = MCP_CATEGORIES.slice(0, COLLAPSED_CAT_COUNT);
    if (category && !base.some((c) => c.id === category)) {
      const activeObj = MCP_CATEGORIES.find((c) => c.id === category);
      if (activeObj) return [...base.slice(0, COLLAPSED_CAT_COUNT - 1), activeObj];
    }
    return base;
  }, [showAllCats, category]);

  const remainingCatCount = MCP_CATEGORIES.length - COLLAPSED_CAT_COUNT;
  const headlineCount =
    !query && !category && totalAvailable > filteredServers.length
      ? `${totalAvailable.toLocaleString()}+`
      : filteredServers.length.toLocaleString();

  return (
    <section className="catalog-section" id="directory">
      <form
        className="catalog-search"
        onSubmit={(e) => {
          e.preventDefault();
          setVisibleLimit(24);
        }}
      >
        <Search size={15} />
        <input
          name="q"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleLimit(24);
          }}
          placeholder="Search 10,000+ MCPs (GitHub, Photoroom, Supabase, Remove BG...)"
          aria-label="Search MCP servers"
        />
        {query ? (
          <button
            type="button"
            className="glass-chip-btn"
            onClick={() => {
              setQuery("");
              setVisibleLimit(24);
            }}
            style={{ minHeight: 32, padding: "0 10px" }}
          >
            Clear
          </button>
        ) : (
          <button type="submit">Search</button>
        )}
      </form>

      <div className="mcp-category-filter" aria-label="MCP categories">
        {displayedCategories.map((cat) => (
          <button
            key={cat.id || "all"}
            type="button"
            className={`category-chip ${category === cat.id ? "is-active" : ""}`}
            onClick={() => {
              setCategory(cat.id);
              setVisibleLimit(24);
            }}
          >
            {cat.label}
          </button>
        ))}
        {remainingCatCount > 0 && (
          <button
            type="button"
            className="category-chip is-more-chip"
            onClick={() => setShowAllCats((prev) => !prev)}
          >
            {showAllCats ? (
              <>
                <ChevronUp size={12} /> Less
              </>
            ) : (
              <>
                <ChevronDown size={12} /> +{remainingCatCount} More
              </>
            )}
          </button>
        )}
      </div>

      <div className="directory-toolbar">
        <div className="directory-stats">
          <strong>{headlineCount}</strong>{" "}
          {query ? `results for "${query}"` : "MCPs indexed"}
          <span className="registry-live">
            {catalogLoading ? <LoaderCircle size={11} className="spin" /> : <i />}
            {catalogLoading ? "Syncing..." : "Most Popular First"}
          </span>
        </div>
        <div className="lang-toggle-group is-compact" role="group" aria-label="Explanation language">
          <button
            type="button"
            className={lang === "id" ? "is-active" : ""}
            onClick={() => setLang("id")}
            title="Penjelasan dalam Bahasa Indonesia"
          >
            <Globe size={10} /> ID
          </button>
          <button
            type="button"
            className={lang === "en" ? "is-active" : ""}
            onClick={() => setLang("en")}
            title="Explanations in English"
          >
            EN
          </button>
        </div>
      </div>

      {unavailable ? (
        <div className="empty-state">
          <Globe2 size={22} />
          <h3>Registry temporarily unavailable</h3>
          <p>Try refreshing in a moment.</p>
        </div>
      ) : visibleServers.length ? (
        <>
          <div className="integration-grid">
            {visibleServers.map((item, index) => {
              const authBadge = AUTH_BADGE_MAP[item.authType] || AUTH_BADGE_MAP.oauth;
              const AuthIcon = authBadge.Icon;
              return (
                <article
                  key={`${item.id || item.name}-${index}`}
                  className="integration-card server-card"
                >
                  <div className="card-top">
                    <div className="integration-icon">
                      {item.verifiedPopular ? (
                        <ShieldCheck size={16} />
                      ) : (
                        <Server size={16} />
                      )}
                    </div>
                    <span
                      className={`status ${item.verifiedPopular ? "is-enabled" : ""}`}
                    >
                      {item.verifiedPopular
                        ? "Verified"
                        : item.isRemote
                        ? "Remote"
                        : item.sourceLabel || "STDIO"}
                    </span>
                  </div>

                  <div className="server-meta">
                    {item.stars > 0 && (
                      <span className="version-pill is-star-pill">
                        <Star size={10} /> {Number(item.stars).toLocaleString()}
                      </span>
                    )}
                    <span className={`transport-pill ${authBadge.cls}`}>
                      <AuthIcon size={9} /> {authBadge.label}
                    </span>
                    {item.category && (
                      <span className="version-pill">{item.category}</span>
                    )}
                  </div>

                  <h3>{item.name}</h3>
                  <p>
                    {explainItem(item.description, lang, {
                      kind: "mcp",
                      name: item.name,
                      category: item.category,
                    })}
                  </p>

                  <div className="card-bottom">
                    {item.repository ? (
                      <div className="server-actions">
                        <a href={item.repository} target="_blank" rel="noreferrer">
                          {item.sourceLabel || "Source"} <ExternalLink size={11} />
                        </a>
                      </div>
                    ) : null}
                    <AddMcpButton
                      serverName={item.id}
                      version={item.version}
                      registryEntry={item.rawEntry}
                      remoteAvailable={item.isRemote}
                      onConnected={() => handleOptimisticConnected(item.rawEntry)}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {(visibleLimit < filteredServers.length || hasMoreRemote) && (
            <div className="load-more-row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="load-more-button"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <>
                    <LoaderCircle size={13} className="spin" /> Loading more MCPs...
                  </>
                ) : visibleLimit < filteredServers.length ? (
                  `Load more (${(filteredServers.length - visibleLimit).toLocaleString()} loaded, more available)`
                ) : (
                  "Load more MCPs from registries"
                )}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">
          <Search size={22} />
          <h3>No matching MCPs</h3>
          <p>Try a broader keyword or select another category.</p>
        </div>
      )}
    </section>
  );
}
