# TradingView MCP config for Claude Code

This repo holds a project-scoped `.mcp.json` that wires
[Claude Code](https://docs.claude.com/en/docs/claude-code) to a local
[`LewisWJackson/tradingview-mcp-jackson`](https://github.com/LewisWJackson/tradingview-mcp-jackson)
server so Claude can query TradingView through MCP tool calls.

## Prerequisites

- Node.js on `PATH` (`node --version`).
- Claude Code CLI (`claude --version`).
- A local clone of `tradingview-mcp-jackson` with its dependencies installed:
  ```sh
  git clone https://github.com/LewisWJackson/tradingview-mcp-jackson.git ~/tradingview-mcp-jackson
  cd ~/tradingview-mcp-jackson && npm install
  ```

## Setup

1. Open `.mcp.json` and replace `YOUR_USERNAME` with your macOS short
   username, or change the absolute path entirely if the server lives
   elsewhere:
   ```json
   {
     "mcpServers": {
       "tradingview": {
         "command": "node",
         "args": ["/Users/<you>/tradingview-mcp-jackson/src/server.js"]
       }
     }
   }
   ```
2. From this directory, start Claude Code:
   ```sh
   claude
   ```
3. On first launch Claude Code detects the new project-scope MCP server and
   asks you to approve it. Choose **Approve**.
4. Inside Claude Code, run `/mcp` to confirm the `tradingview` server is
   **connected** and lists its tools.

## Troubleshooting

If `/mcp` shows the server as failed, run it standalone to see stderr:

```sh
node /Users/<you>/tradingview-mcp-jackson/src/server.js
```

Common causes: wrong path in `.mcp.json`, missing `npm install` in the
server repo, or a Node version mismatch.
