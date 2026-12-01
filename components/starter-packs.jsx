"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Check, Code2, Globe, Layers, LoaderCircle, Sparkles } from "lucide-react";

const STARTER_PACKS = [
  {
    id: "media-editing",
    title: "AI Media & Editing Pack",
    badge: "6 MCPs",
    description: "Remove BG, upscale, layer split, photo edit & AI voiceovers.",
    Icon: Sparkles,
    items: [
      {
        name: "shop.photosweat/mcp",
        title: "Photo Sweat Shop (Remove BG, Upscale, Colorize)",
        endpoint: "https://photosweat.shop/mcp",
        repo: "https://photosweat.shop/remove-background-mcp",
      },
      {
        name: "com.backgone/mcp",
        title: "BackGone Remove BG MCP",
        endpoint: "https://backgone.com/mcp",
        repo: "https://backgone.com/",
      },
      {
        name: "app.unmerge/mcp",
        title: "Unmerge Image Layer Splitter MCP",
        endpoint: "https://unmerge.app/mcp",
        repo: "https://unmerge.app/",
      },
      {
        name: "com.photoroom/mcp",
        title: "Photoroom Official MCP",
        endpoint: "https://mcp.photoroom.com/mcp",
        repo: "https://www.photoroom.com/mcp",
      },
      {
        name: "ai.recraft/mcp",
        title: "Recraft Official MCP",
        endpoint: "https://mcp.recraft.ai/mcp",
        repo: "https://www.recraft.ai/mcp",
      },
      {
        name: "io.elevenlabs/mcp",
        title: "ElevenLabs Audio & Voice MCP",
        endpoint: "https://api.elevenlabs.io/v1/mcp",
        repo: "https://elevenlabs.io/mcp",
      },
    ],
  },
  {
    id: "fullstack-dev",
    title: "Fullstack Dev Pack",
    badge: "4 MCPs",
    description: "Docs, GitHub repos/PRs, Supabase SQL & Vercel deploys.",
    Icon: Code2,
    items: [
      {
        name: "com.upstash/context7-mcp",
        title: "Context7 Docs MCP",
        endpoint: "https://mcp.context7.com/mcp",
        repo: "https://context7.com",
      },
      {
        name: "com.github/github-mcp-all",
        title: "GitHub MCP (All 19 Toolsets)",
        endpoint: "https://api.githubcopilot.com/mcp/x/all",
        repo: "https://github.com/github/github-mcp-server",
      },
      {
        name: "com.supabase/supabase-mcp",
        title: "Supabase MCP",
        endpoint: "https://mcp.supabase.com/mcp",
        repo: "https://supabase.com/docs/guides/getting-started/mcp",
      },
      {
        name: "com.vercel/vercel-mcp",
        title: "Vercel MCP",
        endpoint: "https://mcp.vercel.com",
        repo: "https://vercel.com/docs/mcp/vercel-mcp",
      },
    ],
  },
  {
    id: "web-research",
    title: "Web Research Pack",
    badge: "4 MCPs",
    description: "Scrape sites, neural search, live docs & repo wikis.",
    Icon: Globe,
    items: [
      {
        name: "dev.firecrawl/firecrawl-mcp",
        title: "Firecrawl Web Scraper MCP",
        endpoint: "https://mcp.firecrawl.dev/v2/mcp",
        repo: "https://www.firecrawl.dev/mcp",
      },
      {
        name: "ai.exa/exa-mcp",
        title: "Exa AI Search MCP",
        endpoint: "https://mcp.exa.ai/mcp",
        repo: "https://exa.ai",
      },
      {
        name: "com.tavily/tavily-mcp",
        title: "Tavily AI Search MCP",
        endpoint: "https://mcp.tavily.com/mcp/",
        repo: "https://tavily.com",
      },
      {
        name: "com.deepwiki/deepwiki-mcp",
        title: "DeepWiki MCP",
        endpoint: "https://mcp.deepwiki.com/mcp",
        repo: "https://deepwiki.com",
      },
    ],
  },
];

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createBrowserClient(url, key);
}

export default function StarterPacks({ onInstalled }) {
  const [busyId, setBusyId] = useState("");
  const [progress, setProgress] = useState("");
  const [installedIds, setInstalledIds] = useState(() => new Set());

  async function installPack(pack) {
    const supabase = getSupabase();
    if (!supabase) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      window.location.assign(`/api/auth/google?next=${encodeURIComponent("/mcp")}`);
      return;
    }

    setBusyId(pack.id);
    let done = 0;
    setProgress(`0/${pack.items.length}`);

    for (const item of pack.items) {
      try {
        await fetch("/api/connections", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            serverName: item.name,
            version: "official",
            registryEntry: {
              server: {
                name: item.name,
                title: item.title,
                version: "official",
                description: pack.description,
                repository: { url: item.repo },
                remotes: [{ type: "streamable-http", url: item.endpoint }],
              },
            },
          }),
        });
      } catch {}
      done += 1;
      setProgress(`${done}/${pack.items.length}`);
    }

    setInstalledIds((prev) => {
      const next = new Set(prev);
      next.add(pack.id);
      return next;
    });
    setBusyId("");
    setProgress("");
    window.dispatchEvent(new Event("drive:connections-changed"));
    if (typeof onInstalled === "function") onInstalled(pack);
  }

  return (
    <div className="starter-packs-wrap" aria-label="1-Click Starter Packs">
      <div className="starter-packs-head">
        <span>
          <Layers size={13} /> 1-CLICK STARTER PACKS
        </span>
      </div>
      <div className="starter-packs-grid">
        {STARTER_PACKS.map((pack) => {
          const Icon = pack.Icon;
          const isBusy = busyId === pack.id;
          const isDone = installedIds.has(pack.id);
          return (
            <article key={pack.id} className="starter-pack-card">
              <div className="starter-pack-top">
                <span className="starter-pack-icon">
                  <Icon size={15} />
                </span>
                <span className="version-pill">{pack.badge}</span>
              </div>
              <strong>{pack.title}</strong>
              <p>{pack.description}</p>
              <button
                type="button"
                className={`add-mcp-btn ${isDone ? "is-installed" : ""}`}
                disabled={Boolean(busyId)}
                onClick={() => installPack(pack)}
              >
                {isBusy ? (
                  <>
                    <LoaderCircle size={12} className="spin" /> Installing ({progress})
                  </>
                ) : isDone ? (
                  <>
                    <Check size={12} /> Installed
                  </>
                ) : (
                  "Install Pack"
                )}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
