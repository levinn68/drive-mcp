import { redirect } from "next/navigation";
import CustomMcpForm from "../components/custom-mcp-form";
import McpDirectoryGrid from "../components/mcp-directory-grid";
import MyMcpPanel from "../components/my-mcps";
import WorkspaceTabs from "../components/workspace-tabs";
import SkillLibrary from "../components/skill-library";

export const revalidate = 3600;

const VERIFIED_POPULAR_MCPS = [
  {
    verifiedPopular: true,
    category: "search",
    authType: "none",
    stars: 38500,
    sourceLabel: "Official",
    server: {
      name: "com.upstash/context7-mcp",
      title: "Context7 Docs MCP",
      version: "official",
      description: "Live, version-specific documentation & code examples for any library or framework.",
      repository: { url: "https://context7.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.context7.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "github",
    authType: "pat",
    stars: 24800,
    sourceLabel: "Official",
    server: {
      name: "com.github/github-mcp-server",
      title: "GitHub MCP",
      version: "official",
      description: "Official GitHub remote MCP server for repositories, issues, PRs, code search, and Actions.",
      repository: { url: "https://github.com/github/github-mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://api.githubcopilot.com/mcp/" }],
    },
  },
  {
    verifiedPopular: true,
    category: "github",
    authType: "pat",
    stars: 24500,
    sourceLabel: "Official",
    server: {
      name: "com.github/github-mcp-all",
      title: "GitHub MCP (All 19 Toolsets)",
      version: "official",
      description: "Full GitHub remote MCP with all 116+ tools across Actions, Code Security, Projects, Gists, and Orgs.",
      repository: { url: "https://github.com/github/github-mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://api.githubcopilot.com/mcp/x/all" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "pat",
    stars: 19600,
    sourceLabel: "Official",
    server: {
      name: "com.photoroom/mcp",
      title: "Photoroom Official MCP (Remove BG & Photo Edit)",
      version: "official",
      description: "Official Photoroom remote MCP for AI background removal, studio product photography, shadows, and resizing.",
      repository: { url: "https://www.photoroom.com/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.photoroom.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "pat",
    stars: 19400,
    sourceLabel: "Official",
    server: {
      name: "io.elevenlabs/mcp",
      title: "ElevenLabs Audio & Voice MCP",
      version: "official",
      description: "Official ElevenLabs remote MCP for studio voiceovers, dubbing, sound effects (SFX), and audio editing.",
      repository: { url: "https://elevenlabs.io/mcp" },
      remotes: [{ type: "streamable-http", url: "https://api.elevenlabs.io/v1/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "oauth",
    stars: 19100,
    sourceLabel: "Official",
    server: {
      name: "com.cloudinary/asset-management-mcp",
      title: "Cloudinary Media Editing MCP",
      version: "official",
      description: "Official Cloudinary remote MCP for image & video editing, cropping, background removal, upscaling, and format conversion.",
      repository: { url: "https://cloudinary.com/documentation/cloudinary_llm_mcp" },
      remotes: [{ type: "streamable-http", url: "https://asset-management.mcp.cloudinary.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "pat",
    stars: 18800,
    sourceLabel: "Official",
    server: {
      name: "ai.fal/mcp",
      title: "fal.ai Image & Video Editing MCP",
      version: "official",
      description: "Official fal.ai remote MCP for AI image editing, inpainting, upscaling, background removal, and video editing.",
      repository: { url: "https://fal.ai/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.fal.ai/mcp-relay" }],
    },
  },
  {
    verifiedPopular: true,
    category: "design",
    authType: "pat",
    stars: 18700,
    sourceLabel: "Official",
    server: {
      name: "ai.recraft/mcp",
      title: "Recraft Official MCP (Image Edit, Remove BG & SVG)",
      version: "official",
      description: "Official Recraft remote MCP to generate and edit images, replace backgrounds, upscale, and export clean SVG vectors.",
      repository: { url: "https://www.recraft.ai/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.recraft.ai/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "pat",
    stars: 18500,
    sourceLabel: "Official",
    server: {
      name: "org.comfy/cloud-mcp",
      title: "ComfyUI Cloud MCP",
      version: "official",
      description: "Official ComfyUI Cloud remote MCP to run node-based image editing, inpainting, upscaling, and video workflows.",
      repository: { url: "https://comfy.org/mcp/" },
      remotes: [{ type: "streamable-http", url: "https://cloud.comfy.org/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "none",
    stars: 18400,
    sourceLabel: "Official",
    server: {
      name: "shop.photosweat/mcp",
      title: "Photo Sweat Shop (Remove BG, Upscale, Colorize)",
      version: "official",
      description: "Hosted image editing MCP: remove background, Real-ESRGAN 2x/4x upscale, restore/colorize old photos, and ID photos (free tier, no auth).",
      repository: { url: "https://photosweat.shop/remove-background-mcp" },
      remotes: [{ type: "streamable-http", url: "https://photosweat.shop/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "search",
    authType: "none",
    stars: 18200,
    sourceLabel: "Official",
    server: {
      name: "com.openai/docs-mcp",
      title: "OpenAI Docs MCP",
      version: "free",
      description: "Official OpenAI developer documentation search & API reference MCP (zero auth).",
      repository: { url: "https://developers.openai.com" },
      remotes: [{ type: "streamable-http", url: "https://developers.openai.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "oauth",
    stars: 17900,
    sourceLabel: "Official",
    server: {
      name: "com.heygen/mcp",
      title: "HeyGen Official MCP (AI Avatar & Video)",
      version: "official",
      description: "Official HeyGen remote MCP for AI avatar videos, lipsync, video translation, templates, and AI clipping.",
      repository: { url: "https://www.heygen.com/model-context-protocol" },
      remotes: [{ type: "streamable-http", url: "https://mcp.heygen.com/mcp/v1/" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "oauth",
    stars: 17600,
    sourceLabel: "Official",
    server: {
      name: "io.invideo/mcp",
      title: "InVideo Official MCP (AI Video Editor)",
      version: "official",
      description: "Official InVideo remote MCP server for AI video editing, script-to-video creation, cuts, captions, and voiceovers.",
      repository: { url: "https://invideo.io/mcp/" },
      remotes: [{ type: "streamable-http", url: "https://mcp.invideo.io/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "none",
    stars: 17100,
    sourceLabel: "Official",
    server: {
      name: "com.backgone/mcp",
      title: "BackGone Remove BG MCP",
      version: "official",
      description: "Hosted remote MCP to remove image backgrounds cleanly to transparent PNG/WebP and check ID photo specs (free tier, no auth).",
      repository: { url: "https://backgone.com/" },
      remotes: [{ type: "streamable-http", url: "https://backgone.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "none",
    stars: 16950,
    sourceLabel: "Official",
    server: {
      name: "app.unmerge/mcp",
      title: "Unmerge Image Layer Splitter MCP",
      version: "official",
      description: "Split flat PNG/JPG/WebP images into separate named transparent PNG layers with occluded areas filled in (no auth).",
      repository: { url: "https://unmerge.app/" },
      remotes: [{ type: "streamable-http", url: "https://unmerge.app/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "database",
    authType: "oauth",
    stars: 16900,
    sourceLabel: "Official",
    server: {
      name: "com.supabase/supabase-mcp",
      title: "Supabase MCP",
      version: "official",
      description: "Official Supabase remote MCP — Postgres SQL, schema migrations, Edge Functions, and logs.",
      repository: { url: "https://supabase.com/docs/guides/getting-started/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.supabase.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "search",
    authType: "none",
    stars: 15400,
    sourceLabel: "Official",
    server: {
      name: "com.deepwiki/deepwiki-mcp",
      title: "DeepWiki MCP",
      version: "free",
      description: "Zero-auth codebase wiki & architecture Q&A powered by Cognition DeepWiki.",
      repository: { url: "https://deepwiki.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.deepwiki.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "media",
    authType: "oauth",
    stars: 15200,
    sourceLabel: "Official",
    server: {
      name: "ai.tellers/mcp",
      title: "Tellers AI Video Editor MCP",
      version: "official",
      description: "Remote AI video editing MCP to turn scripts, stories, or prompts into edited video clips automatically.",
      repository: { url: "https://tellers.ai/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.tellers.ai/" }],
    },
  },
  {
    verifiedPopular: true,
    category: "browser",
    authType: "pat",
    stars: 14600,
    sourceLabel: "Official",
    server: {
      name: "dev.firecrawl/firecrawl-mcp",
      title: "Firecrawl Web Scraper MCP",
      version: "official",
      description: "Turn any website into clean Markdown, structured JSON, or crawled knowledge for AI.",
      repository: { url: "https://www.firecrawl.dev/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.firecrawl.dev/v2/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "cloud",
    authType: "oauth",
    stars: 14200,
    sourceLabel: "Official",
    server: {
      name: "com.vercel/vercel-mcp",
      title: "Vercel MCP",
      version: "official",
      description: "Official Vercel MCP — deployments, projects, domains, build logs, and env management.",
      repository: { url: "https://vercel.com/docs/mcp/vercel-mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.vercel.com" }],
    },
  },
  {
    verifiedPopular: true,
    category: "finance",
    authType: "oauth",
    stars: 13500,
    sourceLabel: "Official",
    server: {
      name: "com.stripe/stripe-mcp",
      title: "Stripe MCP",
      version: "official",
      description: "Official Stripe MCP — payments, customers, invoices, subscriptions, and docs.",
      repository: { url: "https://docs.stripe.com/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.stripe.com" }],
    },
  },
  {
    verifiedPopular: true,
    category: "design",
    authType: "oauth_catalog",
    stars: 12800,
    sourceLabel: "Official",
    server: {
      name: "com.figma/figma-mcp",
      title: "Figma Dev Mode MCP",
      version: "official",
      description: "Official Figma remote MCP — inspect design frames, components, tokens, and code.",
      repository: { url: "https://developers.figma.com/docs/figma-mcp-server/" },
      remotes: [{ type: "streamable-http", url: "https://mcp.figma.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "design",
    authType: "oauth",
    stars: 12400,
    sourceLabel: "Official",
    server: {
      name: "com.canva/canva-mcp",
      title: "Canva Official MCP",
      version: "official",
      description: "Official Canva AI Connector — generate, edit, and export Canva designs & decks.",
      repository: { url: "https://www.canva.dev/docs/apps/mcp/" },
      remotes: [{ type: "streamable-http", url: "https://mcp.canva.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "design",
    authType: "oauth",
    stars: 12100,
    sourceLabel: "Official",
    server: {
      name: "com.miro/miro-mcp",
      title: "Miro Official MCP",
      version: "official",
      description: "Summarize Miro boards, create architecture diagrams, and act on board comments.",
      repository: { url: "https://miro.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.miro.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "ai",
    authType: "oauth",
    stars: 11900,
    sourceLabel: "Official",
    server: {
      name: "co.hf/huggingface-mcp",
      title: "Hugging Face MCP",
      version: "official",
      description: "Search models, datasets, Spaces, and run Hugging Face inference directly via MCP.",
      repository: { url: "https://huggingface.co/mcp" },
      remotes: [{ type: "streamable-http", url: "https://huggingface.co/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "productivity",
    authType: "oauth",
    stars: 11800,
    sourceLabel: "Official",
    server: {
      name: "do.craft/craft-mcp",
      title: "Craft.do Official MCP",
      version: "official",
      description: "Official Craft.do remote MCP — read, search, and edit Craft documents and knowledge spaces.",
      repository: { url: "https://www.craft.do/imagine/guide/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.craft.do/my/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "productivity",
    authType: "oauth",
    stars: 11400,
    sourceLabel: "Official",
    server: {
      name: "com.notion/notion-mcp",
      title: "Notion MCP",
      version: "official",
      description: "Official Notion remote MCP — search pages, edit docs, query databases, and comments.",
      repository: { url: "https://developers.notion.com/docs/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.notion.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "automation",
    authType: "oauth",
    stars: 10800,
    sourceLabel: "Official",
    server: {
      name: "com.make/make-mcp",
      title: "Make.com Official MCP",
      version: "official",
      description: "Official Make.com remote MCP — run automated scenarios and cross-app workflows via OAuth.",
      repository: { url: "https://developers.make.com/mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://mcp.make.com/v2" }],
    },
  },
  {
    verifiedPopular: true,
    category: "cloud",
    authType: "none",
    stars: 10500,
    sourceLabel: "Official",
    server: {
      name: "com.cloudflare/docs-mcp",
      title: "Cloudflare Docs MCP",
      version: "free",
      description: "Official zero-auth Cloudflare Workers, R2, D1, Pages, and Zero Trust docs search.",
      repository: { url: "https://developers.cloudflare.com/agents/model-context-protocol/" },
      remotes: [{ type: "streamable-http", url: "https://docs.mcp.cloudflare.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "cloud",
    authType: "oauth",
    stars: 10200,
    sourceLabel: "Official",
    server: {
      name: "com.cloudflare/workers-bindings-mcp",
      title: "Cloudflare Workers MCP",
      version: "official",
      description: "Manage Cloudflare Workers, KV namespaces, R2 buckets, and D1 databases via OAuth.",
      repository: { url: "https://developers.cloudflare.com/agents/model-context-protocol/" },
      remotes: [{ type: "streamable-http", url: "https://bindings.mcp.cloudflare.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "messaging",
    authType: "oauth",
    stars: 9800,
    sourceLabel: "Official",
    server: {
      name: "com.slack/slack-mcp",
      title: "Slack Workspace MCP",
      version: "official",
      description: "Read channels, search messages, and send updates across Slack workspaces.",
      repository: { url: "https://api.slack.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.slack.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "productivity",
    authType: "oauth",
    stars: 9600,
    sourceLabel: "Official",
    server: {
      name: "app.linear/linear-mcp",
      title: "Linear MCP",
      version: "official",
      description: "Official Linear MCP — issues, projects, cycles, teams, and sprint workflows.",
      repository: { url: "https://linear.app/docs/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.linear.app/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "productivity",
    authType: "oauth",
    stars: 9200,
    sourceLabel: "Official",
    server: {
      name: "com.atlassian/rovo-mcp",
      title: "Atlassian Jira & Confluence",
      version: "official",
      description: "Official Atlassian MCP — search Jira issues, Confluence spaces, and sprint boards.",
      repository: { url: "https://www.atlassian.com/platform/remote-mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://mcp.atlassian.com/v2/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "cloud",
    authType: "oauth",
    stars: 8900,
    sourceLabel: "Official",
    server: {
      name: "dev.sentry/sentry-mcp",
      title: "Sentry MCP",
      version: "official",
      description: "Official Sentry MCP — inspect stack traces, error groups, and release health.",
      repository: { url: "https://docs.sentry.io/product/sentry-mcp/" },
      remotes: [{ type: "streamable-http", url: "https://mcp.sentry.dev/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "coding",
    authType: "oauth",
    stars: 8700,
    sourceLabel: "Official",
    server: {
      name: "com.prisma/prisma-mcp",
      title: "Prisma Postgres MCP",
      version: "official",
      description: "Official Prisma MCP — manage Prisma Postgres databases, backups, and schemas.",
      repository: { url: "https://www.prisma.io/docs/orm/more/ai-tools/mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://mcp.prisma.io/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "database",
    authType: "oauth",
    stars: 8200,
    sourceLabel: "Official",
    server: {
      name: "tech.neon/neon-mcp",
      title: "Neon Postgres MCP",
      version: "official",
      description: "Official Neon serverless Postgres MCP — branching, SQL queries, and migrations.",
      repository: { url: "https://neon.tech/docs/ai/neon-mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://mcp.neon.tech/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "search",
    authType: "pat",
    stars: 7800,
    sourceLabel: "Official",
    server: {
      name: "ai.exa/exa-mcp",
      title: "Exa AI Search MCP",
      version: "official",
      description: "Real-time neural web search, company research, and live code context for AI.",
      repository: { url: "https://exa.ai" },
      remotes: [{ type: "streamable-http", url: "https://mcp.exa.ai/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "search",
    authType: "pat",
    stars: 7200,
    sourceLabel: "Official",
    server: {
      name: "com.tavily/tavily-mcp",
      title: "Tavily AI Search MCP",
      version: "official",
      description: "Real-time web search and content extraction optimized for LLM research agents.",
      repository: { url: "https://tavily.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.tavily.com/mcp/" }],
    },
  },
  {
    verifiedPopular: true,
    category: "data",
    authType: "oauth",
    stars: 6800,
    sourceLabel: "Official",
    server: {
      name: "com.posthog/posthog-mcp",
      title: "PostHog Analytics MCP",
      version: "official",
      description: "Query product analytics, funnels, feature flags, and session insights via MCP.",
      repository: { url: "https://posthog.com/docs/model-context-protocol" },
      remotes: [{ type: "streamable-http", url: "https://mcp.posthog.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "finance",
    authType: "oauth",
    stars: 6400,
    sourceLabel: "Official",
    server: {
      name: "com.paypal/paypal-mcp",
      title: "PayPal MCP",
      version: "official",
      description: "Official PayPal MCP — invoices, orders, disputes, and payment links.",
      repository: { url: "https://mcp.paypal.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.paypal.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "data",
    authType: "pat",
    stars: 6300,
    sourceLabel: "Official",
    server: {
      name: "com.datadog/datadog-mcp",
      title: "Datadog Observability MCP",
      version: "official",
      description: "Inspect monitors, logs, APM traces, and production metrics directly from AI.",
      repository: { url: "https://docs.datadoghq.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.datadoghq.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "cloud",
    authType: "oauth",
    stars: 6200,
    sourceLabel: "Official",
    server: {
      name: "com.netlify/netlify-mcp",
      title: "Netlify Deploy MCP",
      version: "official",
      description: "Create sites, manage deploys, env vars, and serverless functions on Netlify.",
      repository: { url: "https://docs.netlify.com" },
      remotes: [{ type: "streamable-http", url: "https://netlify-mcp.netlify.app/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "browser",
    authType: "pat",
    stars: 6100,
    sourceLabel: "Official",
    server: {
      name: "com.apify/apify-mcp",
      title: "Apify Actors & Scraping MCP",
      version: "official",
      description: "Run 4,000+ Apify web scraping and browser automation Actors directly from AI.",
      repository: { url: "https://apify.com/mcp" },
      remotes: [{ type: "streamable-http", url: "https://mcp.apify.com" }],
    },
  },
  {
    verifiedPopular: true,
    category: "crm",
    authType: "oauth",
    stars: 5900,
    sourceLabel: "Official",
    server: {
      name: "com.hubspot/hubspot-mcp",
      title: "HubSpot CRM MCP",
      version: "official",
      description: "Search CRM contacts, deals, companies, and engagement notes in HubSpot.",
      repository: { url: "https://developers.hubspot.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.hubspot.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "security",
    authType: "pat",
    stars: 5600,
    sourceLabel: "Official",
    server: {
      name: "io.snyk/snyk-mcp",
      title: "Snyk Security MCP",
      version: "official",
      description: "Scan dependencies, containers, and IaC code for CVEs and security vulnerabilities.",
      repository: { url: "https://docs.snyk.io" },
      remotes: [{ type: "streamable-http", url: "https://mcp.snyk.io/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "productivity",
    authType: "oauth",
    stars: 5300,
    sourceLabel: "Official",
    server: {
      name: "com.asana/asana-mcp",
      title: "Asana Tasks MCP",
      version: "official",
      description: "Official Asana MCP — tasks, projects, timelines, and team collaboration.",
      repository: { url: "https://developers.asana.com/docs/mcp-server" },
      remotes: [{ type: "streamable-http", url: "https://mcp.asana.com/v2/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "design",
    authType: "oauth",
    stars: 5100,
    sourceLabel: "Official",
    server: {
      name: "com.webflow/webflow-mcp",
      title: "Webflow Sites & CMS MCP",
      version: "official",
      description: "Manage Webflow CMS collections, pages, and site publishing via MCP.",
      repository: { url: "https://developers.webflow.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.webflow.com/mcp" }],
    },
  },
  {
    verifiedPopular: true,
    category: "messaging",
    authType: "oauth",
    stars: 4900,
    sourceLabel: "Official",
    server: {
      name: "com.intercom/intercom-mcp",
      title: "Intercom Support MCP",
      version: "official",
      description: "Official Intercom MCP — customer conversations, contacts, and help center docs.",
      repository: { url: "https://developers.intercom.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.intercom.com/sse" }],
    },
  },
  {
    verifiedPopular: true,
    category: "ecommerce",
    authType: "oauth",
    stars: 4500,
    sourceLabel: "Official",
    server: {
      name: "com.squareup/square-mcp",
      title: "Square Commerce MCP",
      version: "official",
      description: "Official Square MCP — POS catalog, orders, payments, and inventory management.",
      repository: { url: "https://developer.squareup.com" },
      remotes: [{ type: "streamable-http", url: "https://mcp.squareup.com/sse" }],
    },
  },
];

function serializeCurated(entry) {
  const server = entry.server || {};
  const remotes = Array.isArray(server.remotes) ? server.remotes : [];
  const packages = Array.isArray(server.packages) ? server.packages : [];
  const repoStr = typeof server.repository === "string" ? server.repository : server.repository?.url || "";
  const isRemote = remotes.length > 0;
  return {
    name: server.title || server.name || "Unnamed MCP",
    id: server.name || "",
    description: server.description || "MCP server indexed in DRIVE Directory.",
    version: server.version || "latest",
    transport: isRemote ? "Remote HTTP" : packages.length ? "STDIO" : "Registry",
    repository: repoStr,
    sourceLabel: entry.sourceLabel || "Official",
    isRemote,
    verifiedPopular: Boolean(entry.verifiedPopular),
    category: entry.category || "coding",
    authType: entry.authType || "oauth",
    stars: Number(entry.stars || 0),
    rawEntry: {
      server: {
        name: server.name || "",
        title: server.title || server.name || "",
        version: server.version || "latest",
        description: server.description || "",
        repository: repoStr ? { url: repoStr } : undefined,
        remotes: remotes.slice(0, 2),
      },
    },
  };
}

const INITIAL_CURATED_SERVERS = VERIFIED_POPULAR_MCPS.map(serializeCurated);

export async function renderWorkspaceHome(searchParams, forcedTab = "mcp") {
  const params = (await searchParams) || {};
  const oauthCode = typeof params?.code === "string" ? params.code.trim() : "";
  if (oauthCode) {
    redirect(`/auth/callback?code=${encodeURIComponent(oauthCode)}&next=${encodeURIComponent("/mcp?tab=my")}`);
  }

  const query = typeof params?.q === "string" ? params.q : "";
  const hasMcpAuth = Boolean(params?.mcp_auth);
  const requestedSubTab =
    hasMcpAuth || params?.tab === "my"
      ? "my"
      : params?.tab === "custom"
      ? "custom"
      : "discover";

  const discover = (
    <McpDirectoryGrid
      initialServers={INITIAL_CURATED_SERVERS}
      initialQuery={query}
      unavailable={false}
    />
  );

  const add = (
    <section className="platform-section" id="custom">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <span className="pulse" /> CUSTOM ENDPOINT
          </div>
          <h1>Add Custom MCP</h1>
        </div>
      </div>
      <CustomMcpForm />
    </section>
  );

  const connections = <MyMcpPanel />;
  const skills = <SkillLibrary />;

  return (
    <WorkspaceTabs
      connections={connections}
      discover={discover}
      add={add}
      skills={skills}
      initialTab={forcedTab}
      initialSubTab={requestedSubTab}
      serverCount={INITIAL_CURATED_SERVERS.length}
      query={query}
    />
  );
}

export default async function Home({ searchParams }) {
  return renderWorkspaceHome(searchParams, "mcp");
}
