"use client";

import { useState } from "react";
import { Check, Copy, Terminal, X } from "lucide-react";

const CLIENTS = [
  {
    id: "claude",
    label: "Claude Desktop",
    hint: "Settings → Connectors → Add custom connector, or paste into claude_desktop_config.json:",
    build: (url) =>
      JSON.stringify(
        {
          mcpServers: {
            "drive-mcp": {
              command: "npx",
              args: ["-y", "mcp-remote", url],
            },
          },
        },
        null,
        2
      ),
  },
  {
    id: "cursor",
    label: "Cursor",
    hint: "Paste into .cursor/mcp.json (project) or ~/.cursor/mcp.json (global):",
    build: (url) =>
      JSON.stringify(
        {
          mcpServers: {
            "drive-mcp": {
              url,
            },
          },
        },
        null,
        2
      ),
  },
  {
    id: "windsurf",
    label: "Windsurf",
    hint: "Paste into ~/.codeium/windsurf/mcp_config.json:",
    build: (url) =>
      JSON.stringify(
        {
          mcpServers: {
            "drive-mcp": {
              serverUrl: url,
            },
          },
        },
        null,
        2
      ),
  },
  {
    id: "vscode",
    label: "VS Code",
    hint: "Paste into .vscode/mcp.json in your workspace:",
    build: (url) =>
      JSON.stringify(
        {
          servers: {
            "drive-mcp": {
              type: "http",
              url,
            },
          },
        },
        null,
        2
      ),
  },
  {
    id: "gemini",
    label: "Gemini CLI",
    hint: "Run in your terminal or add to ~/.gemini/settings.json:",
    build: (url) => `gemini mcp add --transport http drive-mcp ${url}`,
  },
  {
    id: "chatgpt",
    label: "ChatGPT",
    hint: "Settings → Apps & Connectors → Create Connector → paste this MCP Server URL:",
    build: (url) => url,
  },
];

export default function ClientSetupModal({ open, onClose, gatewayUrl }) {
  const [selected, setSelected] = useState("cursor");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const url = gatewayUrl || "https://drive-mcp-five.vercel.app/api/mcp";
  const activeClient = CLIENTS.find((c) => c.id === selected) || CLIENTS[0];
  const snippet = activeClient.build(url);

  function handleCopy() {
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div
      className="skill-inspector-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Connect AI Client to DRIVE MCP"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="skill-inspector-modal">
        <div className="skill-inspector-head">
          <div>
            <h3 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Terminal size={16} /> Connect AI Client
            </h3>
            <small>1 gateway endpoint for all your active MCPs &amp; Skills</small>
          </div>
          <button
            type="button"
            className="glass-chip-btn"
            onClick={onClose}
            aria-label="Close setup modal"
            style={{ padding: "0 10px" }}
          >
            <X size={14} />
          </button>
        </div>

        <div className="skill-inspector-scroll">
          <div className="client-setup-tabs" role="tablist" aria-label="AI clients">
            {CLIENTS.map((client) => (
              <button
                key={client.id}
                type="button"
                role="tab"
                aria-selected={selected === client.id}
                className={`category-chip ${selected === client.id ? "is-active" : ""}`}
                onClick={() => {
                  setSelected(client.id);
                  setCopied(false);
                }}
              >
                {client.label}
              </button>
            ))}
          </div>

          <p className="custom-form-hint" style={{ marginTop: 10, marginBottom: 10 }}>
            {activeClient.hint}
          </p>

          <pre className="client-setup-code">{snippet}</pre>

          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            <button type="button" className="custom-submit-btn" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied!" : `Copy ${activeClient.label} Config`}
            </button>
            <button type="button" className="glass-chip-btn" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
