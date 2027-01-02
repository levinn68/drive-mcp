"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import {
  BookOpen,
  Cable,
  Check,
  Compass,
  Copy,
  Globe,
  Layers,
  LockKeyhole,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
} from "lucide-react";
import { useDriveLang } from "./lang-context";
import DriveLogo from "./drive-logo";
import ClientSetupModal from "./client-setup-modal";

const NAV_ITEMS = [
  { id: "mcp", label: "MCP Hub", short: "MCP", path: "/mcp", icon: Cable },
  { id: "skills", label: "Skills Library", short: "Skills", path: "/skills", icon: BookOpen },
  { id: "account", label: "Account", short: "Account", path: "/acc", icon: LockKeyhole },
];

const TAB_TO_PATH = {
  mcp: "/mcp",
  skills: "/skills",
  account: "/acc",
};

const MCP_SUBTABS = [
  { id: "discover", label: "Directory" },
  { id: "my", label: "My MCPs" },
  { id: "custom", label: "+ Custom" },
];

function pathToTab(pathname) {
  const clean = String(pathname || "").toLowerCase().replace(/\/+$/, "");
  if (clean === "/skills") return "skills";
  if (clean === "/acc" || clean === "/account") return "account";
  if (clean === "/mcp" || clean === "" || clean === "/") return "mcp";
  return null;
}

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

function AccountStatusPanel({ onNavigate, onOpenSetup, serverCount = 0 }) {
  const { lang, setLang } = useDriveLang();
  const [session, setSession] = useState(null);
  const [mcp, setMcp] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [copiedGateway, setCopiedGateway] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState("https://drive-mcp-five.vercel.app/api/mcp");
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setGatewayUrl(`${window.location.origin}/api/mcp`);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Account status is not configured.");
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();
      setSession(currentSession || null);
      if (!currentSession) {
        setMcp([]);
        setSkills([]);
        return;
      }
      const [connectionResponse, skillResponse] = await Promise.all([
        fetch("/api/connections", {
          headers: { Authorization: `Bearer ${currentSession.access_token}` },
          credentials: "omit",
          cache: "no-store",
        }),
        supabase
          .from("user_skills")
          .select("id,name,status")
          .eq("status", "enabled")
          .order("updated_at", { ascending: false }),
      ]);
      const rawConnText = await connectionResponse.text();
      let connectionData = {};
      try {
        connectionData = rawConnText ? JSON.parse(rawConnText) : {};
      } catch {
        throw new Error(
          connectionResponse.status === 494
            ? "Session header too large (494). Tap Sign out and Sign in again to refresh."
            : `Could not load MCP status (HTTP ${connectionResponse.status}).`
        );
      }
      if (!connectionResponse.ok) {
        throw new Error(connectionData.error || "Could not load MCP status.");
      }
      if (connectionData.sessionSlimmed) {
        supabase.auth.refreshSession().catch(() => {});
      }
      if (skillResponse.error) throw new Error(skillResponse.error.message);
      setMcp((connectionData.connections || []).filter((item) => item.enabled));
      setSkills(skillResponse.data || []);
    } catch (e) {
      setError(e?.message || "Could not load active status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      refresh();
    }, 0);
    const onSync = () => refresh();
    window.addEventListener("drive:connections-changed", onSync);
    window.addEventListener("drive:auth-changed", onSync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("drive:connections-changed", onSync);
      window.removeEventListener("drive:auth-changed", onSync);
    };
  }, [refresh]);

  function handleSignIn() {
    setAuthBusy(true);
    window.location.assign(`/api/auth/google?next=${encodeURIComponent("/mcp?tab=my")}`);
  }

  async function handleSignOut() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setAuthBusy(true);
    try {
      await supabase.auth.signOut();
      setSession(null);
      setMcp([]);
      setSkills([]);
      window.dispatchEvent(new Event("drive:auth-changed"));
    } catch (e) {
      setError(e?.message || "Failed to sign out.");
    } finally {
      setAuthBusy(false);
    }
  }

  function copyGateway() {
    navigator.clipboard?.writeText(gatewayUrl).catch(() => {});
    setCopiedGateway(true);
    window.setTimeout(() => setCopiedGateway(false), 1500);
  }

  return (
    <section className="account-status-page" id="account">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <span className="pulse" /> ACCOUNT
          </div>
          <h1>Account &amp; Workspace</h1>
        </div>
        <button type="button" className="glass-chip-btn" onClick={refresh} disabled={loading}>
          <RefreshCw size={13} className={loading ? "spin" : ""} /> Refresh
        </button>
      </div>

      <article className="account-profile-card">
        <div className="account-profile-left">
          <span className="account-profile-avatar">
            <User size={18} />
          </span>
          <div className="account-profile-meta">
            {session?.user ? (
              <>
                <div className="account-profile-email-row">
                  <strong>{session.user.email}</strong>
                  <span className="account-sync-pill">Synced</span>
                </div>
                <small>Signed in to DRIVE · MCPs &amp; Skills synced across sessions</small>
              </>
            ) : (
              <>
                <strong>Not signed in</strong>
                <small>Sign in with Google to sync MCP connections &amp; installed Skills</small>
              </>
            )}
          </div>
        </div>
        {session?.user ? (
          <button
            type="button"
            className="account-auth-btn"
            onClick={handleSignOut}
            disabled={authBusy}
          >
            <LogOut size={13} /> {authBusy ? "Signing out..." : "Sign out"}
          </button>
        ) : (
          <button
            type="button"
            className="account-auth-btn is-primary"
            onClick={handleSignIn}
            disabled={authBusy}
          >
            <LogIn size={13} /> {authBusy ? "Redirecting..." : "Sign in with Google"}
          </button>
        )}
      </article>

      {error && <p className="skill-inline-error">{error}</p>}

      <div className="account-active-grid">
        <article
          className="account-active-card is-interactive"
          onClick={() => onNavigate("mcp", "my")}
        >
          <span className="account-active-icon">
            <Cable size={18} />
          </span>
          <small>ACTIVE MCPs</small>
          <strong>{loading ? "—" : mcp.length}</strong>
          <span>{mcp.length === 1 ? "server enabled" : "servers enabled"}</span>
          <div className="account-active-list">
            {mcp.slice(0, 4).map((item) => (
              <div key={item.id}>
                <i />
                {item.server?.title ||
                  item.server?.display_name ||
                  item.server?.server_name ||
                  "MCP connection"}
              </div>
            ))}
            {!loading && !mcp.length && <p>No active MCPs yet.</p>}
            {mcp.length > 4 && <p>+{mcp.length - 4} more active</p>}
          </div>
        </article>

        <article
          className="account-active-card is-interactive"
          onClick={() => onNavigate("skills", "discover")}
        >
          <span className="account-active-icon">
            <BookOpen size={18} />
          </span>
          <small>ACTIVE SKILLS</small>
          <strong>{loading ? "—" : skills.length}</strong>
          <span>{skills.length === 1 ? "skill enabled" : "skills enabled"}</span>
          <div className="account-active-list">
            {skills.slice(0, 4).map((item) => (
              <div key={item.id}>
                <i />
                {item.name}
              </div>
            ))}
            {!loading && !skills.length && <p>No active Skills yet.</p>}
            {skills.length > 4 && <p>+{skills.length - 4} more active</p>}
          </div>
        </article>
      </div>

      <article className="account-glass-panel">
        <div className="account-panel-head">
          <div className="account-panel-title">
            <span className="account-mini-icon">
              <DriveLogo size={20} />
            </span>
            <div>
              <h3>DRIVE Universal MCP Gateway</h3>
              <small>Use one endpoint to connect all your active MCPs &amp; Skills to any AI client</small>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="glass-chip-btn" onClick={onOpenSetup}>
              <Terminal size={12} /> Setup AI Client
            </button>
            <button type="button" className="glass-chip-btn" onClick={copyGateway}>
              {copiedGateway ? <Check size={12} /> : <Copy size={12} />}
              {copiedGateway ? "Copied" : "Copy URL"}
            </button>
          </div>
        </div>
        <div className="account-gateway-box">
          <code>{gatewayUrl}</code>
        </div>
        <div className="custom-policy-pills" style={{ marginTop: 10 }}>
          <span>Claude</span>
          <span>ChatGPT</span>
          <span>Cursor</span>
          <span>Windsurf</span>
          <span>VS Code</span>
          <span>Gemini CLI</span>
        </div>
      </article>

      <article className="account-glass-panel">
        <div className="account-panel-head" style={{ marginBottom: 10 }}>
          <div className="account-panel-title">
            <span className="account-mini-icon">
              <ShieldCheck size={15} />
            </span>
            <div>
              <h3>Preferences &amp; Security</h3>
              <small>Language applies to MCP &amp; Skill explanations only</small>
            </div>
          </div>
        </div>

        <div className="ios-settings-list">
          <div className="ios-settings-row">
            <div>
              <strong>Explanation Language</strong>
              <small>Translate MCP &amp; Skill descriptions (ID / EN)</small>
            </div>
            <div className="lang-toggle-group" role="group" aria-label="Explanation language">
              <button
                type="button"
                className={lang === "id" ? "is-active" : ""}
                onClick={() => setLang("id")}
                aria-pressed={lang === "id"}
              >
                <Globe size={11} /> ID
              </button>
              <button
                type="button"
                className={lang === "en" ? "is-active" : ""}
                onClick={() => setLang("en")}
                aria-pressed={lang === "en"}
              >
                EN
              </button>
            </div>
          </div>

          <div className="ios-settings-row">
            <div>
              <strong>OAuth 2.1 &amp; Token Vault</strong>
              <small>PKCE S256, CIMD &amp; DCR with AES-256-GCM encryption</small>
            </div>
            <span className="status is-enabled">Protected</span>
          </div>

          <div className="ios-settings-row">
            <div>
              <strong>Multi-Registry Index</strong>
              <small>Official Registry, PulseMCP, npm, Docker Hub &amp; Crates.io</small>
            </div>
            <span className="version-pill">
              <Layers size={10} /> {serverCount > 100 ? `${serverCount.toLocaleString()} MCPs` : "Live Index"}
            </span>
          </div>
        </div>
      </article>

      <div className="account-quick-grid">
        <button
          type="button"
          className="account-quick-tile"
          onClick={() => onNavigate("mcp", "discover")}
        >
          <Compass size={16} />
          <span>MCP Directory</span>
        </button>
        <button
          type="button"
          className="account-quick-tile"
          onClick={() => onNavigate("mcp", "my")}
        >
          <Cable size={16} />
          <span>My MCPs</span>
        </button>
        <button
          type="button"
          className="account-quick-tile"
          onClick={() => onNavigate("skills", "discover")}
        >
          <BookOpen size={16} />
          <span>Skills Library</span>
        </button>
        <button
          type="button"
          className="account-quick-tile"
          onClick={onOpenSetup}
        >
          <Terminal size={16} />
          <span>Setup AI Client</span>
        </button>
      </div>
    </section>
  );
}

function resolveInitialTab(initialTab, query) {
  if (query) return "mcp";
  if (initialTab === "skills" || initialTab === "account" || initialTab === "mcp") {
    return initialTab;
  }
  return "mcp";
}

export default function WorkspaceTabs({
  connections,
  discover,
  add,
  skills,
  initialTab = "mcp",
  initialSubTab = "discover",
  serverCount = 0,
  query = "",
}) {
  const [active, setActive] = useState(() => resolveInitialTab(initialTab, query));
  const [mcpView, setMcpView] = useState(() =>
    initialSubTab === "my" || initialSubTab === "custom" ? initialSubTab : "discover"
  );
  const [mountedTabs, setMountedTabs] = useState(() => new Set([resolveInitialTab(initialTab, query)]));
  const [mountedSubTabs, setMountedSubTabs] = useState(
    () => new Set([initialSubTab === "my" || initialSubTab === "custom" ? initialSubTab : "discover"])
  );
  const [setupOpen, setSetupOpen] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState("https://drive-mcp-five.vercel.app/api/mcp");
  const [dragIndex, setDragIndex] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimatingLens, setIsAnimatingLens] = useState(false);

  const dockRef = useRef(null);
  const glideTimerRef = useRef(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setGatewayUrl(`${window.location.origin}/api/mcp`);
    }
  }, []);

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === active)
  );
  const subIndex = Math.max(
    0,
    MCP_SUBTABS.findIndex((item) => item.id === mcpView)
  );

  const selectSubTab = useCallback((nextSub) => {
    setMcpView(nextSub);
    setMountedSubTabs((prev) => {
      if (prev.has(nextSub)) return prev;
      const next = new Set(prev);
      next.add(nextSub);
      return next;
    });
  }, []);

  const selectTab = useCallback((nextTab, pushUrl = true) => {
    setMountedTabs((prev) => {
      if (prev.has(nextTab)) return prev;
      const next = new Set(prev);
      next.add(nextTab);
      return next;
    });
    setActive((prev) => {
      if (prev !== nextTab) {
        setIsAnimatingLens(true);
        if (glideTimerRef.current) window.clearTimeout(glideTimerRef.current);
        glideTimerRef.current = window.setTimeout(() => setIsAnimatingLens(false), 240);
      }
      return nextTab;
    });
    if (pushUrl && typeof window !== "undefined") {
      const targetPath = TAB_TO_PATH[nextTab] || "/mcp";
      const search = nextTab === "mcp" ? window.location.search : "";
      const nextUrl = `${targetPath}${search}`;
      if (window.location.pathname !== targetPath) {
        try {
          window.history.pushState({ tab: nextTab }, "", nextUrl);
        } catch {}
      }
    }
  }, []);

  const handleAccountNavigate = useCallback(
    (tab, sub) => {
      selectTab(tab, true);
      if (tab === "mcp" && sub) selectSubTab(sub);
    },
    [selectTab, selectSubTab]
  );

  useEffect(() => {
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mcp_auth") || params.get("tab") === "my") {
        selectTab("mcp", false);
        selectSubTab("my");
        if (params.get("tab") === "my" && !params.get("mcp_auth")) {
          params.delete("tab");
          const clean = params.toString();
          try {
            window.history.replaceState(
              { tab: "mcp" },
              "",
              clean ? `/mcp?${clean}` : "/mcp"
            );
          } catch {}
        }
        return;
      }
      const mapped = pathToTab(window.location.pathname);
      if (mapped) {
        selectTab(mapped, false);
      }
      if (window.location.pathname === "/" && !window.location.search) {
        try {
          window.history.replaceState({ tab: "mcp" }, "", "/mcp");
        } catch {}
      }
    };

    const timer = window.setTimeout(syncFromLocation, 0);
    window.addEventListener("popstate", syncFromLocation);

    const onOpenAuth = () => {
      selectTab("mcp", true);
      selectSubTab("my");
    };
    window.addEventListener("drive:open-mcp-auth", onOpenAuth);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", syncFromLocation);
      window.removeEventListener("drive:open-mcp-auth", onOpenAuth);
      if (glideTimerRef.current) window.clearTimeout(glideTimerRef.current);
    };
  }, [selectTab, selectSubTab]);

  function getPointerTabIndex(clientX) {
    const dock = dockRef.current;
    if (!dock) return activeIndex;
    const rect = dock.getBoundingClientRect();
    const innerWidth = Math.max(1, rect.width - 12);
    const ratio = Math.min(0.999, Math.max(0, (clientX - rect.left - 6) / innerWidth));
    return Math.min(NAV_ITEMS.length - 1, Math.max(0, Math.floor(ratio * NAV_ITEMS.length)));
  }

  function handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    setIsDragging(true);
    const idx = getPointerTabIndex(event.clientX);
    setDragIndex(idx);
    const target = NAV_ITEMS[idx];
    if (target && target.id !== active) {
      selectTab(target.id, false);
    }
  }

  function handlePointerMove(event) {
    if (!isDragging) return;
    const idx = getPointerTabIndex(event.clientX);
    setDragIndex(idx);
    const target = NAV_ITEMS[idx];
    if (target && target.id !== active) {
      selectTab(target.id, false);
    }
  }

  function finishPointerDrag(event) {
    if (!isDragging) return;
    const finalIdx =
      typeof event?.clientX === "number"
        ? getPointerTabIndex(event.clientX)
        : dragIndex ?? activeIndex;
    setIsDragging(false);
    setDragIndex(null);
    const target = NAV_ITEMS[Math.min(NAV_ITEMS.length - 1, Math.max(0, finalIdx))];
    if (target) selectTab(target.id, true);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectTab(NAV_ITEMS[(activeIndex + 1) % NAV_ITEMS.length].id, true);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectTab(NAV_ITEMS[(activeIndex - 1 + NAV_ITEMS.length) % NAV_ITEMS.length].id, true);
    }
  }

  const currentLensIndex = isDragging && dragIndex !== null ? dragIndex : activeIndex;

  return (
    <main className="drive-app">
      <div className="ios-ambient-orbs" aria-hidden="true">
        <span className="ios-orb orb-1" />
        <span className="ios-orb orb-2" />
        <span className="ios-orb orb-3" />
      </div>

      <header className="app-topbar">
        <button
          type="button"
          className="app-brand"
          aria-label="DRIVE home"
          onClick={() => {
            selectTab("mcp", true);
            selectSubTab("discover");
          }}
        >
          <span className="brand-mark">
            <DriveLogo size={20} />
          </span>
          <span>DRIVE</span>
        </button>

        <div className="app-top-actions">
          <Link href="/roblox" className="top-pill-btn" title="Roblox Studio MCP setup">
            <Terminal size={13} />
            <span>Roblox</span>
          </Link>
          <button
            type="button"
            className="top-pill-btn"
            onClick={() => setSetupOpen(true)}
            title="1-Click AI Client Setup"
          >
            <Terminal size={13} />
            <span>Setup</span>
          </button>

          <button
            type="button"
            className="top-pill-btn is-accent"
            onClick={() => {
              if (active === "account") {
                selectTab("mcp", true);
                selectSubTab("discover");
              } else {
                selectTab("mcp", true);
                selectSubTab("custom");
              }
            }}
            title="Add Custom MCP"
          >
            {active === "account" ? <Sparkles size={12} /> : <Plus size={13} />}
            <span>{active === "account" ? "MCPs" : "Connect"}</span>
          </button>
        </div>
      </header>

      <section className="app-content" aria-live="polite">
        {mountedTabs.has("mcp") && (
          <div className="app-panel" hidden={active !== "mcp"}>
            <div className="drive-mcp-workspace">
              <div className="drive-subtabs-wrap">
                <div
                  className="drive-subtabs"
                  role="tablist"
                  aria-label="MCP sections"
                  style={{ "--sub-index": subIndex }}
                >
                  <span className="drive-subtabs-pill" aria-hidden="true" />
                  {MCP_SUBTABS.map((tab) => {
                    const isActive = mcpView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`drive-subtab-btn ${isActive ? "is-active" : ""}`}
                        onClick={() => selectSubTab(tab.id)}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {mountedSubTabs.has("discover") && (
                <div className="drive-subpanel" hidden={mcpView !== "discover"}>
                  {discover}
                </div>
              )}
              {mountedSubTabs.has("my") && (
                <div className="drive-subpanel" hidden={mcpView !== "my"}>
                  {connections}
                </div>
              )}
              {mountedSubTabs.has("custom") && (
                <div className="drive-subpanel" hidden={mcpView !== "custom"}>
                  {add}
                </div>
              )}
            </div>
          </div>
        )}

        {mountedTabs.has("skills") && (
          <div className="app-panel" hidden={active !== "skills"}>
            {skills}
          </div>
        )}

        {mountedTabs.has("account") && (
          <div className="app-panel" hidden={active !== "account"}>
            <AccountStatusPanel
              onNavigate={handleAccountNavigate}
              onOpenSetup={() => setSetupOpen(true)}
              serverCount={serverCount}
            />
          </div>
        )}
      </section>

      <div className="bottom-dock-stage">
        <nav
          ref={dockRef}
          className={`liquid-navbar-3 ${isDragging ? "is-dragging" : ""} ${
            isAnimatingLens ? "is-gliding" : ""
          }`}
          aria-label="Primary navigation"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerDrag}
          onPointerCancel={finishPointerDrag}
          onKeyDown={handleKeyDown}
          style={{
            "--lens-index": currentLensIndex,
          }}
        >
          <span className="liquid-lens-pill" aria-hidden="true" />
          {NAV_ITEMS.map(({ id, label, short, icon: Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                className={`dock-item ${isActive ? "active is-active" : ""}`}
                aria-current={isActive ? "page" : undefined}
                aria-label={label}
                onClick={() => selectTab(id, true)}
              >
                <span className="dock-icon">
                  <Icon size={17} />
                </span>
                <span className="dock-label">{short}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <ClientSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        gatewayUrl={gatewayUrl}
      />
    </main>
  );
}
