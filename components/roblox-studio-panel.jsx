"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clipboard,
  Download,
  ExternalLink,
  Gamepad2,
  Monitor,
  ShieldCheck,
  Terminal,
  AlertTriangle,
} from "lucide-react";

const TARGETS = {
  windows: {
    label: "Windows",
    config: {
      mcpServers: {
        Roblox_Studio: {
          command: "cmd.exe",
          args: ["/c", "%LOCALAPPDATA%\\Roblox\\mcp.bat"],
        },
      },
    },
    note: "Roblox Studio harus terpasang di Windows. MCP berjalan lokal melalui mcp.bat.",
  },
  macos: {
    label: "macOS",
    config: {
      mcpServers: {
        Roblox_Studio: {
          command: "/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP",
        },
      },
    },
    note: "Jika Studio dipasang di folder ~/Applications, sesuaikan path executable.",
  },
};

export default function RobloxStudioPanel() {
  const [platform, setPlatform] = useState("windows");
  const [copied, setCopied] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const selected = TARGETS[platform];
  const json = useMemo(() => JSON.stringify(selected.config, null, 2), [selected]);
  const toml = platform === "windows"
    ? '[mcp_servers.Roblox_Studio]\ncommand = "cmd.exe"\nargs = ["/c", "cd /d %LOCALAPPDATA%\\\\Roblox && .\\\\mcp.bat"]'
    : '[mcp_servers.Roblox_Studio]\ncommand = "/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"';

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(showCodex ? toml : json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function downloadConfig() {
    const blob = new Blob([json + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "roblox-studio.mcp.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="drive-app" style={{ minHeight: "100vh", padding: "clamp(18px, 4vw, 42px)", color: "#eef4ff" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <Link href="/mcp" className="glass-chip-btn" style={{ display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none", marginBottom: 26 }}>
          <ArrowLeft size={14} /> Back to DRIVE MCP
        </Link>

        <header style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Gamepad2 size={15} /> DRIVE TOOLS / STUDIO CONNECTOR
          </div>
          <h1 style={{ fontSize: "clamp(30px, 5vw, 48px)", letterSpacing: "-.045em", margin: "10px 0 8px" }}>
            Roblox Studio MCP
          </h1>
          <p style={{ maxWidth: 680, color: "#aebbd0", lineHeight: 1.65, margin: 0 }}>
            Siapkan koneksi resmi Roblox Studio MCP untuk AI client lokal. Panel ini membuat konfigurasi client; server Studio tetap berjalan di komputer yang menjalankan Roblox Studio.
          </p>
        </header>

        <section className="account-glass-panel" style={{ padding: 20, marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <span className="account-mini-icon"><ShieldCheck size={17} /></span>
            <div>
              <h2 style={{ margin: 0, fontSize: 17 }}>Native Studio MCP</h2>
              <small style={{ color: "#9eacc3" }}>Official Roblox integration · stdio transport</small>
            </div>
            <span className="status" style={{ marginLeft: "auto" }}>Setup required</span>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            {Object.entries(TARGETS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                className={platform === key ? "glass-add-button" : "glass-chip-btn"}
                onClick={() => { setPlatform(key); setCopied(false); }}
                aria-pressed={platform === key}
                style={{ minHeight: 42 }}
              >
                <Monitor size={14} /> {item.label}
              </button>
            ))}
          </div>

          <div style={{ border: "1px solid rgba(177,193,255,.16)", borderRadius: 15, padding: 14, background: "rgba(2,8,20,.42)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
              <strong style={{ fontSize: 13 }}>{showCodex ? "Codex config.toml" : "MCP JSON configuration"}</strong>
              <button type="button" className="glass-chip-btn" onClick={() => { setShowCodex((v) => !v); setCopied(false); }}>
                {showCodex ? "Show JSON" : "Show Codex TOML"}
              </button>
            </div>
            <pre style={{ overflowX: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#cfe0ff", fontSize: 12, lineHeight: 1.65, margin: 0 }}>
              {showCodex ? toml : json}
            </pre>
            <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 14 }}>
              <button type="button" className="glass-add-button" onClick={copyConfig}>
                {copied ? <Check size={14} /> : <Clipboard size={14} />} {copied ? "Copied" : "Copy config"}
              </button>
              <button type="button" className="glass-chip-btn" onClick={downloadConfig}>
                <Download size={14} /> Download JSON
              </button>
            </div>
          </div>
          <p style={{ color: "#aebbd0", fontSize: 12, lineHeight: 1.55, margin: "12px 0 0" }}>{selected.note}</p>
        </section>

        <section className="account-glass-panel" style={{ padding: 20, marginBottom: 16 }}>
          <h2 style={{ fontSize: 17, margin: "0 0 14px" }}>Enable MCP in Roblox Studio</h2>
          <ol style={{ color: "#c2cee0", fontSize: 13, lineHeight: 1.8, paddingLeft: 20, margin: 0 }}>
            <li>Update and open Roblox Studio on your computer.</li>
            <li>Open <strong>Assistant</strong>, then <strong>⋯ → Manage MCP Servers</strong>.</li>
            <li>Enable <strong>Enable Studio as MCP server</strong>.</li>
            <li>Register the generated configuration in your local AI client, then restart that client or open a new chat.</li>
            <li>Confirm the green connected-client indicator in Studio.</li>
          </ol>
          <a href="https://create.roblox.com/docs/studio/mcp" target="_blank" rel="noreferrer" className="glass-chip-btn" style={{ display: "inline-flex", alignItems: "center", gap: 7, marginTop: 16, textDecoration: "none" }}>
            Official Roblox setup guide <ExternalLink size={13} />
          </a>
        </section>

        <section className="account-glass-panel" style={{ padding: 18, borderColor: "rgba(255,190,100,.25)", background: "rgba(90,55,18,.12)" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <AlertTriangle size={17} style={{ color: "#f3c47d", flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong style={{ display: "block", fontSize: 13, color: "#f3d7a9" }}>Important: local MCP vs DRIVE cloud gateway</strong>
              <p style={{ color: "#d4c3a5", fontSize: 12, lineHeight: 1.6, margin: "6px 0 0" }}>
                Roblox Studio exposes its built-in MCP over local stdio. DRIVE MCP's hosted gateway accepts remote HTTPS MCP endpoints, so this panel does not claim that Studio is already connected to the cloud gateway. This setup connects a supported local AI client directly to Studio. A separate authenticated local-to-HTTPS bridge would be required to route Studio through DRIVE's hosted gateway.
              </p>
            </div>
          </div>
        </section>
        <footer style={{ color: "#8291aa", fontSize: 11, marginTop: 20 }}>
          DRIVE MCP · Roblox Studio connector · Configuration generator only
        </footer>
      </div>
    </main>
  );
}
