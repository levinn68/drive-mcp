<div align="center">

# DRIVE MCP

**One Hub. Every Connection.**

A universal **Model Context Protocol (MCP) Gateway**, **Multi-Registry Directory (10,000+ MCPs)**, and **Agent Skills Hub** with built-in **OAuth 2.1 (PKCE S256 / CIMD / DCR)** and **NVIDIA SkillSpector** security scanning.

[![Live App](https://img.shields.io/badge/Live%20Demo-drive--mcp--five.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://drive-mcp-five.vercel.app/mcp)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-111111?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![MCP Spec](https://img.shields.io/badge/MCP-2025--03--26-30d158?style=for-the-badge)](https://modelcontextprotocol.io/)
[![OAuth 2.1](https://img.shields.io/badge/Auth-OAuth%202.1%20%2B%20PKCE-0a84ff?style=for-the-badge)](https://oauth.net/2.1/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffffff?style=for-the-badge)](./LICENSE)

[Try Live App](https://drive-mcp-five.vercel.app/mcp) · [Quick Start](#1-minute-quick-start) · [Architecture](#architecture) · [Self-Host Guide](#self-hosting-vercel--supabase) · [Contributing](./CONTRIBUTING.md)

</div>

---

## Why DRIVE MCP?

Connecting AI assistants to 10+ tools usually means juggling local configs, broken OAuth flows, expired tokens, and unverified community packages. **DRIVE MCP** gives you **one single Streamable HTTP endpoint** (`/api/mcp`) that routes tool calls to every remote MCP server and Agent Skill enabled in your workspace.

| Capability | Standard Manual Setup | DRIVE MCP |
| :--- | :--- | :--- |
| **Client Configuration** | Repeat JSON config per server, per IDE | **1 URL** (`https://drive-mcp-five.vercel.app/api/mcp`) for all clients |
| **OAuth 2.1 & Token Refresh** | Manual tokens, frequent expiry | **PKCE S256 + CIMD + DCR** with encrypted AES-256-GCM auto-refresh |
| **Discovery** | Hunt across GitHub & npm manually | **10,000+ MCPs** across Official Registry, PulseMCP, npm, Docker & Crates |
| **1-Click Starter Packs** | Install one by one | **AI Media & Editing**, **Fullstack Dev**, and **Web Research** packs |
| **Agent Skills Security** | Blindly trust community markdown | **NVIDIA SkillSpector** static scan before import |

---

## Architecture

```mermaid
flowchart LR
    Client["AI Clients<br/>(Claude · Cursor · Windsurf · VS Code · ChatGPT · Gemini CLI)"]
    Gateway["DRIVE Universal MCP Gateway<br/>/api/mcp (Streamable HTTP)"]
    Vault["AES-256-GCM Token Vault<br/>OAuth 2.1 · PKCE · CIMD · DCR"]
    Scanner["NVIDIA SkillSpector<br/>Static Skill Scanner"]
    MCPs["Upstream Remote MCPs<br/>GitHub · Supabase · Vercel · Photoroom · Recraft · fal.ai · ElevenLabs · ..."]
    Skills["User Agent Skills Library"]

    Client <-->|"1 Endpoint"| Gateway
    Gateway --> Vault
    Gateway <-->|"Auto-Refreshed Bearer / OAuth"| MCPs
    Gateway <--> Skills
    Scanner -->|"SAFE Verdict Gate"| Skills
```

---

## 1-Minute Quick Start

1. Open **[drive-mcp-five.vercel.app/mcp](https://drive-mcp-five.vercel.app/mcp)** and sign in.
2. Connect any MCPs from the **Directory** (or install a **1-Click Starter Pack**).
3. Click **Setup** in the top bar (or copy the config for your AI client below):

### Cursor (`.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "drive-mcp": {
      "url": "https://drive-mcp-five.vercel.app/api/mcp"
    }
  }
}
```

### Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "drive-mcp": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://drive-mcp-five.vercel.app/api/mcp"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)
```json
{
  "servers": {
    "drive-mcp": {
      "type": "http",
      "url": "https://drive-mcp-five.vercel.app/api/mcp"
    }
  }
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)
```json
{
  "mcpServers": {
    "drive-mcp": {
      "serverUrl": "https://drive-mcp-five.vercel.app/api/mcp"
    }
  }
}
```

### Gemini CLI
```bash
gemini mcp add --transport http drive-mcp https://drive-mcp-five.vercel.app/api/mcp
```

### ChatGPT
Go to **Settings → Apps & Connectors → Create Connector** and paste:
```text
https://drive-mcp-five.vercel.app/api/mcp
```

---

## Curated Built-In Starter Packs

- **AI Media & Editing Pack**: Photo Sweat Shop (Remove BG, 2x/4x Upscale, Colorize), BackGone (Remove BG), Unmerge (Image Layer Splitter), Photoroom, Recraft (SVG & Image Edit), and ElevenLabs (Audio & Voice) — plus Cloudinary, fal.ai, ComfyUI Cloud, InVideo, HeyGen, and Tellers in the Directory.
- **Fullstack Dev Pack**: Context7 Docs, GitHub MCP (All 19 Toolsets), Supabase MCP, and Vercel MCP.
- **Web Research Pack**: Firecrawl Web Scraper, Exa AI Search, Tavily AI Search, and DeepWiki.

---

## Self-Hosting (Vercel + Supabase)

### 1. Clone & install
```bash
git clone https://github.com/levinn68/drive-mcp.git
cd drive-mcp
npm install
cp .env.example .env.local
```

### 2. Configure environment variables
Set these in `.env.local` and your Vercel project settings:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase publishable/anon key |
| `SUPABASE_URL` | Yes | Server-side Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only service role key (never expose with `NEXT_PUBLIC_`) |
| `DRIVE_TOKEN_SECRET` | Recommended | 32+ char secret for AES-256-GCM token & OAuth state encryption |
| `GOOGLE_CLIENT_ID` | Optional | Enables branded Google Sign-In on your own domain (hides `*.supabase.co`) |
| `GOOGLE_CLIENT_SECRET` | Optional | Paired with `GOOGLE_CLIENT_ID` for `/api/auth/google/callback` |
| `DRIVE_SKILLSPECTOR_URL` | Optional | HTTPS URL of your self-hosted [SkillSpector](./security-scanner/README.md) container |
| `DRIVE_SKILLSPECTOR_TOKEN` | Optional | Bearer token for the SkillSpector scanner service |

### 3. Branded Google Login (Hide `*.supabase.co`)
By default, Supabase OAuth shows `<project-ref>.supabase.co` on Google's account picker. To show your own app name & domain instead:
1. In **Google Cloud Console → Google Auth Platform → Branding**, set **App Name** to `DRIVE MCP`.
2. In your Google OAuth Client, add `https://<your-domain>/api/auth/google/callback` to **Authorized redirect URIs**.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel and redeploy. DRIVE automatically switches to direct Google ID Token sign-in via your domain.

### 4. Run locally
```bash
npm run dev
```

---

## Security Model

- **Owner-scoped RLS**: Every user's MCP connections, custom endpoints, and installed Skills are isolated by Supabase Row Level Security.
- **Encrypted Token Vault**: Upstream OAuth access/refresh tokens and PATs are encrypted per user with AES-256-GCM before storage, with automatic refresh on expiry.
- **Compact Signed OAuth State**: OAuth 2.1 state parameters are AES-256-GCM encrypted and self-contained (`drv1.*`), surviving mobile browser tab switches.
- **SSRF & Endpoint Guardrails**: Custom remote MCP registration rejects non-HTTPS URLs, embedded credentials, localhost, and private IP ranges.
- **Fail-Closed Skill Scanning**: Optional [NVIDIA SkillSpector](./security-scanner/README.md) integration statically audits imported Skill bundles before activation.

---

## Contributing

Contributions, curated MCP additions, and bug reports are welcome! Read [CONTRIBUTING.md](./CONTRIBUTING.md) to get started.

## License

MIT © 2026 [levinn68](https://github.com/levinn68)
