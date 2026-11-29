import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 3600;
export const maxDuration = 30;

const REGISTRY = "https://registry.modelcontextprotocol.io";
const NPM_SEARCH_API = "https://registry.npmjs.org/-/v1/search";
const PULSEMCP_API = "https://api.pulsemcp.com/v0beta/servers";
const DOCKER_HUB_API = "https://hub.docker.com/v2/search/repositories/";
const CRATES_IO_API = "https://crates.io/api/v1/crates";

const JUNK_MCP_RX = /^(test|demo|hello[-_]?world|example|sample|foo|bar|tmp|temp)[-_0-9]*$/i;

const CURATED_POPULAR_MCPS = [
  {
    name: "com.github/mcp",
    title: "GitHub Official MCP",
    version: "official",
    category: "github",
    description: "Official GitHub remote MCP server for repositories, issues, pull requests, branches, commits, and code search.",
    repository: { url: "https://github.com/github/github-mcp-server" },
    remotes: [{ type: "streamable_http", url: "https://api.githubcopilot.com/mcp/", authentication: { required: true, type: "bearer" } }],
    stars: 28000,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.github/mcp-all",
    title: "GitHub Official MCP (All Toolsets)",
    version: "official",
    category: "github",
    description: "Full GitHub remote MCP with all 19 toolsets including Actions, Code Security, Projects, Gists, and Orgs.",
    repository: { url: "https://github.com/github/github-mcp-server" },
    remotes: [{ type: "streamable_http", url: "https://api.githubcopilot.com/mcp/x/all", authentication: { required: true, type: "bearer" } }],
    stars: 27500,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.supabase/mcp",
    title: "Supabase Official MCP",
    version: "official",
    category: "database",
    description: "Official Supabase remote MCP server for Postgres queries, migrations, Edge Functions, logs, and project management.",
    repository: { url: "https://supabase.com/docs/guides/getting-started/mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.supabase.com/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 24000,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.vercel/mcp",
    title: "Vercel Official MCP",
    version: "official",
    category: "cloud",
    description: "Official Vercel remote MCP server for deployments, build logs, projects, domains, and documentation.",
    repository: { url: "https://vercel.com/docs/mcp/vercel-mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.vercel.com", authentication: { required: true, type: "oauth2" } }],
    stars: 22000,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "shop.photosweat/mcp",
    title: "Photo Sweat Shop (Remove BG, Upscale, Colorize)",
    version: "official",
    category: "media",
    description: "Hosted image editing MCP: remove background (transparent/solid), Real-ESRGAN 2x/4x upscale, restore/colorize old photos, and 300 DPI ID photos (free tier, no auth required).",
    repository: { url: "https://photosweat.shop/remove-background-mcp" },
    remotes: [{ type: "streamable_http", url: "https://photosweat.shop/mcp" }],
    stars: 18400,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.backgone/mcp",
    title: "BackGone Remove BG MCP",
    version: "official",
    category: "media",
    description: "Hosted remote MCP to remove image backgrounds cleanly to transparent PNG/WebP and check ID/passport photo specs (free tier, no auth required).",
    repository: { url: "https://backgone.com/" },
    remotes: [{ type: "streamable_http", url: "https://backgone.com/mcp" }],
    stars: 17100,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "app.unmerge/mcp",
    title: "Unmerge Image Layer Splitter MCP",
    version: "official",
    category: "media",
    description: "Split flat PNG/JPG/WebP images into separate named transparent PNG layers with occluded background areas filled in.",
    repository: { url: "https://unmerge.app/" },
    remotes: [{ type: "streamable_http", url: "https://unmerge.app/mcp" }],
    stars: 16900,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.photoroom/mcp",
    title: "Photoroom Official MCP (Remove BG & Product Edit)",
    version: "official",
    category: "media",
    description: "Official Photoroom remote MCP for AI background removal, studio product photography, shadows, resizing, and photo editing.",
    repository: { url: "https://www.photoroom.com/mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.photoroom.com/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 19600,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "ai.recraft/mcp",
    title: "Recraft Official MCP (Image Edit, Remove BG & SVG)",
    version: "official",
    category: "design",
    description: "Official Recraft remote MCP to generate and edit images, replace backgrounds, upscale, and export clean editable SVG vectors.",
    repository: { url: "https://www.recraft.ai/mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.recraft.ai/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 18700,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.cloudinary/asset-management-mcp",
    title: "Cloudinary Media Editing MCP",
    version: "official",
    category: "media",
    description: "Official Cloudinary remote MCP for image & video editing, cropping, resizing, background removal, upscaling, format conversion, and asset management.",
    repository: { url: "https://cloudinary.com/documentation/cloudinary_llm_mcp" },
    remotes: [{ type: "streamable_http", url: "https://asset-management.mcp.cloudinary.com/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 19100,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "ai.fal/mcp",
    title: "fal.ai Image & Video Editing MCP",
    version: "official",
    category: "media",
    description: "Official fal.ai remote MCP for AI image editing, inpainting, upscaling, background removal, and AI video generation/editing.",
    repository: { url: "https://fal.ai/mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.fal.ai/mcp-relay", authentication: { required: true, type: "oauth2" } }],
    stars: 18800,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "org.comfy/cloud-mcp",
    title: "ComfyUI Cloud MCP",
    version: "official",
    category: "media",
    description: "Official ComfyUI Cloud remote MCP to run node-based image editing, inpainting, upscaling, and video workflows from AI agents.",
    repository: { url: "https://comfy.org/mcp/" },
    remotes: [{ type: "streamable_http", url: "https://cloud.comfy.org/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 18500,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "io.invideo/mcp",
    title: "InVideo Official MCP (AI Video Editor)",
    version: "official",
    category: "media",
    description: "Official InVideo remote MCP server for AI video editing, script-to-video creation, cuts, captions, and voiceovers.",
    repository: { url: "https://invideo.io/mcp/" },
    remotes: [{ type: "streamable_http", url: "https://mcp.invideo.io/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 17600,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "com.heygen/mcp",
    title: "HeyGen Official MCP (AI Avatar & Video)",
    version: "official",
    category: "media",
    description: "Official HeyGen remote MCP for AI avatar videos, lipsync, video translation, templates, and AI clipping.",
    repository: { url: "https://www.heygen.com/model-context-protocol" },
    remotes: [{ type: "streamable_http", url: "https://mcp.heygen.com/mcp/v1/", authentication: { required: true, type: "oauth2" } }],
    stars: 17900,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "ai.tellers/mcp",
    title: "Tellers AI Video Editor MCP",
    version: "official",
    category: "media",
    description: "Remote AI video editing MCP to turn scripts, stories, or prompts into edited video clips automatically.",
    repository: { url: "https://tellers.ai/mcp" },
    remotes: [{ type: "streamable_http", url: "https://mcp.tellers.ai/", authentication: { required: true, type: "oauth2" } }],
    stars: 15200,
    verified: true,
    sourceLabel: "Official",
  },
  {
    name: "io.elevenlabs/mcp",
    title: "ElevenLabs Audio & Voice MCP",
    version: "official",
    category: "media",
    description: "Official ElevenLabs remote MCP for studio voiceovers, dubbing, sound effects (SFX), voice cloning, and audio editing.",
    repository: { url: "https://elevenlabs.io/mcp" },
    remotes: [{ type: "streamable_http", url: "https://api.elevenlabs.io/v1/mcp", authentication: { required: true, type: "oauth2" } }],
    stars: 19400,
    verified: true,
    sourceLabel: "Official",
  },
];

const CATEGORY_SEARCH_MAP = {
  media: ["mcp image video", "mcp audio ffmpeg", "mcp remove background"],
  design: ["mcp figma canva", "mcp design svg 3d"],
  ai: ["mcp ai llm agent", "mcp memory rag vector"],
  coding: ["mcp-server", "mcp devtools code"],
  github: ["mcp github git", "mcp gitlab"],
  database: ["mcp postgres supabase", "mcp sql mongodb redis"],
  cloud: ["mcp aws cloudflare", "mcp docker kubernetes vercel"],
  search: ["mcp search docs", "mcp firecrawl exa tavily"],
  browser: ["mcp playwright puppeteer", "mcp browser scrape"],
  ecommerce: ["mcp shopify ecommerce", "mcp stripe square"],
  productivity: ["mcp notion linear", "mcp jira calendar pdf"],
  messaging: ["mcp slack discord", "mcp telegram email gmail"],
  finance: ["mcp stripe finance", "mcp payment stock"],
  web3: ["mcp crypto solana", "mcp ethereum blockchain web3"],
  crm: ["mcp hubspot salesforce", "mcp crm marketing"],
  maps: ["mcp maps weather", "mcp travel flight geo"],
  automation: ["mcp n8n zapier", "mcp workflow automation"],
  security: ["mcp security auth", "mcp snyk vault audit"],
  data: ["mcp analytics grafana", "mcp datadog excel pandas"],
};

const MCP_CATEGORY_RULES = [
  { id: "search", rx: /\b(exa|tavily|firecrawl|perplexity|brave|serper|searx|search|scrape|scraping|crawl|fetch|context7|deepwiki|docs|wiki)\b/i },
  { id: "cloud", rx: /\b(cloudflare|aws|gcp|azure|vercel|netlify|terraform|pulumi|kubernetes|k8s|helm|docker|ansible|infra|sentry)\b/i },
  { id: "database", rx: /\b(supabase|postgres|postgresql|mysql|sqlite|neon|prisma|drizzle|mongo|mongodb|redis|clickhouse|duckdb|neo4j|qdrant|pinecone|turso|convex|sql|database)\b/i },
  { id: "finance", rx: /\b(stripe|paypal|invoice|billing|payment|fintech|accounting|quickbooks|xero|plaid|tax|stock|trading)\b/i },
  { id: "web3", rx: /\b(crypto|defi|solana|ethereum|wallet|blockchain|web3|bitcoin|polygon)\b/i },
  { id: "ecommerce", rx: /\b(shopify|woocommerce|magento|ecommerce|storefront|checkout|catalog|inventory|order|square)\b/i },
  { id: "messaging", rx: /\b(slack|discord|telegram|whatsapp|email|gmail|outlook|resend|twilio|sendgrid|intercom|zendesk|notification|chat|twitter|reddit)\b/i },
  { id: "design", rx: /\b(figma|figcraft|vectorcraft|photocraft|texturecraft|materialcraft|canva|recraft|miro|excalidraw|mermaid|diagram|design|ui|ux|sketch|blender|3d|svg|canvas|webflow)\b/i },
  { id: "media", rx: /\b(remotion|effectcraft|soundcraft|photoroom|cloudinary|photosweat|backgone|unmerge|fal\.ai|comfy|invideo|heygen|tellers|elevenlabs|remove.?bg|upscale|colorize|video|audio|youtube|spotify|ffmpeg|whisper|tts|voice|image|photo|midjourney|comfyui|music)\b/i },
  { id: "security", rx: /\b(security|audit|owasp|pentest|vuln|cve|snyk|trivy|semgrep|vault|keycloak|clerk|auth0|oauth|secret)\b/i },
  { id: "browser", rx: /\b(playwright|puppeteer|cypress|selenium|browser|headless|chrome)\b/i },
  { id: "productivity", rx: /\b(notion|linear|jira|confluence|atlassian|asana|trello|calendar|obsidian|airtable|todoist|clickup|craft\.do|pdf|docx)\b/i },
  { id: "crm", rx: /\b(hubspot|salesforce|crm|marketing|seo)\b/i },
  { id: "maps", rx: /\b(maps|geo|weather|flight|travel|hotel|gps|location)\b/i },
  { id: "automation", rx: /\b(n8n|zapier|make\.com|apify|workflow|automation|cron|webhook|scheduler|iot)\b/i },
  { id: "data", rx: /\b(analytics|bigquery|snowflake|dbt|pandas|jupyter|airflow|kafka|tableau|chart|grafana|prometheus|datadog|posthog|excel|csv)\b/i },
  { id: "github", rx: /\b(github|gitlab|bitbucket|git\b)\b/i },
  { id: "ai", rx: /\b(ai|llm|agent|openai|anthropic|claude|gemini|langchain|ollama|memory|prompt|rag|huggingface)\b/i },
];

function classifyMcpCategory(text) {
  const hay = String(text || "");
  for (const rule of MCP_CATEGORY_RULES) {
    if (rule.rx.test(hay)) return rule.id;
  }
  return "coding";
}

const GENERAL_NPM_QUERIES = [
  "mcp-server",
  "@modelcontextprotocol",
  "modelcontextprotocol",
  "fastmcp",
];

async function fetchOfficialRegistry(q, page = 1) {
  const all = [];
  if (page > 1 && !q) return all;
  const maxPages = q ? 2 : 3;
  const deadline = Date.now() + 3000;
  let cursor = "";
  for (let p = 0; p < maxPages && Date.now() < deadline; p++) {
    const params = new URLSearchParams({ limit: "100", version: "latest" });
    if (q) params.set("search", q);
    if (cursor) params.set("cursor", cursor);
    try {
      const response = await fetch(`${REGISTRY}/v0.1/servers?${params}`, {
        headers: { accept: "application/json" },
        next: { revalidate: q ? 900 : 3600 },
        signal: AbortSignal.timeout(2600),
      });
      if (!response.ok) break;
      const payload = await response.json();
      const servers = Array.isArray(payload.servers) ? payload.servers : [];
      if (!servers.length) break;
      all.push(...servers);
      cursor = payload.metadata?.nextCursor || "";
      if (!cursor) break;
    } catch {
      break;
    }
  }
  return all;
}

async function fetchPulseMcps(q, page = 1) {
  const offset = (page - 1) * 100;
  const url = new URL(PULSEMCP_API);
  url.searchParams.set("count_per_page", "100");
  url.searchParams.set("offset", String(offset));
  if (q) url.searchParams.set("query", q);
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "DRIVE-MCP-Catalog/5.3" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { rows: [], total: 0 };
    const payload = await res.json();
    return {
      rows: Array.isArray(payload?.servers) ? payload.servers : [],
      total: Number(payload?.total_count || 0),
    };
  } catch {
    return { rows: [], total: 0 };
  }
}

async function fetchNpmMcps(q, category, page = 1) {
  const queries = q
    ? [`${q} mcp`, q]
    : category && CATEGORY_SEARCH_MAP[category]
    ? CATEGORY_SEARCH_MAP[category]
    : GENERAL_NPM_QUERIES;
  const from = (page - 1) * 60;
  let maxTotal = 0;

  const settled = await Promise.allSettled(
    queries.map(async (text) => {
      const url = new URL(NPM_SEARCH_API);
      url.searchParams.set("text", text);
      url.searchParams.set("size", "60");
      url.searchParams.set("from", String(from));
      const res = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "DRIVE-MCP-Catalog/5.3" },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(2800),
      });
      if (!res.ok) return [];
      const payload = await res.json();
      if (Number(payload?.total || 0) > maxTotal) maxTotal = Number(payload.total);
      return Array.isArray(payload?.objects) ? payload.objects : [];
    })
  );
  return {
    rows: settled.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    total: maxTotal,
  };
}

async function fetchDockerMcps(q, category, page = 1) {
  const term = q
    ? `mcp ${q}`
    : category && CATEGORY_SEARCH_MAP[category]
    ? CATEGORY_SEARCH_MAP[category][0]
    : "mcp-server";
  try {
    const url = new URL(DOCKER_HUB_API);
    url.searchParams.set("query", term);
    url.searchParams.set("page_size", "40");
    url.searchParams.set("page", String(page));
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "DRIVE-MCP-Catalog/5.3" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { rows: [], total: 0 };
    const payload = await res.json();
    return {
      rows: Array.isArray(payload?.results) ? payload.results : [],
      total: Number(payload?.count || 0),
    };
  } catch {
    return { rows: [], total: 0 };
  }
}

async function fetchCratesMcps(q, page = 1) {
  const term = q ? `mcp ${q}` : "mcp-server";
  try {
    const url = new URL(CRATES_IO_API);
    url.searchParams.set("q", term);
    url.searchParams.set("per_page", "30");
    url.searchParams.set("page", String(page));
    url.searchParams.set("sort", "downloads");
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "DRIVE-MCP-Catalog/5.3 (https://drive-mcp-five.vercel.app)" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { rows: [], total: 0 };
    const payload = await res.json();
    return {
      rows: Array.isArray(payload?.crates) ? payload.crates : [],
      total: Number(payload?.meta?.total || 0),
    };
  } catch {
    return { rows: [], total: 0 };
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100).toLowerCase();
  const category = (searchParams.get("category") || "").trim().toLowerCase();
  const requestedPage = Number(searchParams.get("page") || 1);
  const page = Number.isFinite(requestedPage) ? Math.min(50, Math.max(1, Math.floor(requestedPage))) : 1;
  const requestedLimit = Number(searchParams.get("limit") || 200);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(500, Math.max(20, Math.floor(requestedLimit)))
    : 200;

  const effectiveQuery = q || (category && category !== "remote" ? category : "");

  try {
    const [regRes, pulseRes, npmRes, dockerRes, cratesRes] = await Promise.allSettled([
      fetchOfficialRegistry(effectiveQuery, page),
      fetchPulseMcps(effectiveQuery, page),
      fetchNpmMcps(q, category, page),
      fetchDockerMcps(q, category, page),
      fetchCratesMcps(effectiveQuery, page),
    ]);

    const regRows = regRes.status === "fulfilled" ? regRes.value : [];
    const pulseData = pulseRes.status === "fulfilled" ? pulseRes.value : { rows: [], total: 0 };
    const npmData = npmRes.status === "fulfilled" ? npmRes.value : { rows: [], total: 0 };
    const dockerData = dockerRes.status === "fulfilled" ? dockerRes.value : { rows: [], total: 0 };
    const cratesData = cratesRes.status === "fulfilled" ? cratesRes.value : { rows: [], total: 0 };

    const unique = new Map();

    function upsert(entry) {
      const server = entry.server || entry;
      const name = String(server.name || "").trim();
      if (!name || JUNK_MCP_RX.test(name)) return;
      const key = name.toLowerCase();
      if (unique.has(key)) {
        const existing = unique.get(key);
        if ((entry.stars || 0) > (existing.stars || 0)) existing.stars = entry.stars;
        if (entry.verified) existing.verified = true;
        return;
      }
      const title = String(server.title || name).trim();
      const desc = String(server.description || "").trim();
      const cat = entry.category || classifyMcpCategory(`${name} ${title} ${desc}`);
      unique.set(key, {
        ...entry,
        server: {
          ...server,
          name,
          title,
          description: desc,
          category: cat,
        },
        name,
        title,
        description: desc,
        category: cat,
        stars: Number(entry.stars || 0),
        verified: Boolean(entry.verified),
        sourceLabel: entry.sourceLabel || "Registry",
      });
    }

    if (page === 1) {
      for (const curated of CURATED_POPULAR_MCPS) {
        const hay = `${curated.name} ${curated.title} ${curated.description} ${curated.category}`.toLowerCase();
        if ((!q || hay.includes(q)) && (!category || category === "remote" || curated.category === category)) {
          upsert({ server: curated, ...curated });
        }
      }
    }

    for (const entry of regRows) {
      const s = entry.server || entry;
      if (!s?.name) continue;
      upsert({
        server: s,
        stars: 1200,
        verified: true,
        sourceLabel: "MCP Registry",
      });
    }

    for (const s of pulseData.rows) {
      if (!s?.name || JUNK_MCP_RX.test(s.name)) continue;
      const targetUrl = s.url || s.source_code_url || "";
      upsert({
        server: {
          name: `pulsemcp/${s.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`,
          title: s.name,
          version: "pulsemcp",
          description: s.short_description || s.description || "Indexed from PulseMCP Directory.",
          repository: targetUrl ? { url: targetUrl } : undefined,
          remotes: Array.isArray(s.remotes) ? s.remotes : [],
          packages: [],
        },
        stars: Number(s.github_stars || s.estimated_downloads || 0),
        verified: Number(s.github_stars || 0) >= 200,
        sourceLabel: "PulseMCP",
      });
    }

    for (const obj of npmData.rows) {
      const pkg = obj?.package;
      if (!pkg?.name || JUNK_MCP_RX.test(pkg.name)) continue;
      const popScore = Math.round(Number(obj?.score?.detail?.popularity || 0) * 2000);
      const repoUrl = pkg.links?.repository || pkg.links?.homepage || pkg.links?.npm || "";
      upsert({
        server: {
          name: pkg.name,
          title: pkg.name.replace(/^@[^/]+\//, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          version: pkg.version || "latest",
          description: pkg.description || `Published npm MCP Server package (${pkg.name}).`,
          repository: repoUrl ? { url: repoUrl } : undefined,
          packages: [{ registryType: "npm", identifier: pkg.name, transport: { type: "stdio" } }],
          remotes: [],
        },
        stars: popScore,
        verified: popScore >= 350,
        sourceLabel: "npm",
      });
    }

    for (const repo of dockerData.rows) {
      const name = String(repo?.repo_name || "").trim();
      if (!name) continue;
      const pulls = Number(repo.pull_count || 0);
      if (pulls < 100) continue;
      const score = Math.min(4000, Math.max(Number(repo.star_count || 0) * 5, Math.round(Math.sqrt(pulls))));
      upsert({
        server: {
          name: `docker/${name}`,
          title: (name.split("/")[1] || name).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          version: "latest",
          description: repo.short_description || `Containerized MCP Server on Docker Hub (${pulls.toLocaleString()} pulls).`,
          repository: { url: `https://hub.docker.com/r/${name}` },
          packages: [{ registryType: "oci", identifier: name, transport: { type: "stdio" } }],
          remotes: [],
        },
        stars: score,
        verified: Boolean(repo.is_official) || pulls >= 50000,
        sourceLabel: "Docker Hub",
      });
    }

    for (const c of cratesData.rows) {
      const name = String(c?.name || "").trim();
      if (!name || JUNK_MCP_RX.test(name)) continue;
      const downloads = Number(c.downloads || 0);
      const score = Math.min(3500, Math.round(Math.sqrt(downloads) * 2));
      upsert({
        server: {
          name: `crates/${name}`,
          title: name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c2) => c2.toUpperCase()),
          version: c.newest_version || "latest",
          description: c.description || `Rust MCP Server crate (${downloads.toLocaleString()} downloads).`,
          repository: { url: c.repository || c.homepage || `https://crates.io/crates/${name}` },
          packages: [{ registryType: "cargo", identifier: name, transport: { type: "stdio" } }],
          remotes: [],
        },
        stars: score,
        verified: downloads >= 10000,
        sourceLabel: "Crates.io",
      });
    }

    const sorted = [...unique.values()]
      .sort((a, b) => (b.stars || 0) - (a.stars || 0))
      .slice(0, limit);

    const upstreamSum =
      pulseData.total + npmData.total + dockerData.total + cratesData.total + regRows.length;
    const totalAvailable = Math.max(sorted.length, upstreamSum);
    const hasMore = page < 50 && (npmData.rows.length > 0 || pulseData.rows.length > 0 || dockerData.rows.length > 0);

    return NextResponse.json(
      {
        servers: sorted,
        count: sorted.length,
        totalAvailable,
        page,
        hasMore,
        source: "Official MCP Registry + PulseMCP + npm + Docker Hub + Crates.io",
        query: q || null,
        category: category || null,
      },
      {
        headers: {
          "Cache-Control": q
            ? "public, s-maxage=900, stale-while-revalidate=3600"
            : "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        servers: CURATED_POPULAR_MCPS.map((c) => ({ server: c, ...c })),
        count: CURATED_POPULAR_MCPS.length,
        totalAvailable: CURATED_POPULAR_MCPS.length,
        page,
        hasMore: false,
        error: "Could not load the full MCP catalog",
        detail: String(error?.message || "").slice(0, 240),
      },
      { status: 200 }
    );
  }
}
