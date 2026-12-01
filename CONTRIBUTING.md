# Contributing to DRIVE MCP

Thank you for helping make **DRIVE MCP** better for the MCP ecosystem!

## Ways to Contribute

1. **Add Verified Remote MCPs**: Submit a PR adding working Streamable HTTP MCP endpoints to `app/page.js` (`VERIFIED_POPULAR_MCPS`) and `app/api/catalog/mcp/route.js` (`CURATED_POPULAR_MCPS`).
2. **Add Direct Auth Portal URLs**: If an MCP provider uses a specific API key or OAuth app creation page, add it to `getProviderHints()` in `lib/mcp-token-store.js`.
3. **Improve Client Setup Guides**: Add or refine client configs in `components/client-setup-modal.jsx`.
4. **Report Bugs & Request Features**: Open an issue with reproduction steps, endpoint URL (if applicable), and screenshots.

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Before opening a pull request, run:

```bash
npm run lint
npm run build
```

## Pull Request Guidelines

- Keep PRs focused on one feature or bug fix.
- Never commit secrets, `.env.local`, or user tokens.
- Verify that remote MCP endpoints use HTTPS and respond to MCP `initialize`.
