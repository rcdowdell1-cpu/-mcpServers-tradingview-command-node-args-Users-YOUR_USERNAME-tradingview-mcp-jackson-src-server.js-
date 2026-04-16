# tradingview-mcp-jackson

A minimal [Model Context Protocol](https://modelcontextprotocol.io) server that exposes TradingView quotes, symbol search, and technical analysis as tools for Claude Desktop (and any other MCP-compatible client).

Data source: [`@mathieuc/tradingview`](https://github.com/Mathieu2301/TradingView-API) (unofficial WebSocket client — no API key required).

## Tools

| Tool                     | Input                                               | Output                                                                 |
| ------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------- |
| `get_quote`              | `{ symbol: "NASDAQ:AAPL" }`                         | Latest price, change, volume, etc. for the symbol.                     |
| `search_symbol`          | `{ query: "apple", limit?: 10 }`                    | Array of matching TradingView symbols.                                 |
| `get_technical_analysis` | `{ symbol: "NASDAQ:AAPL", interval?: "1D" }`        | `Recommend.All/MA/Other` + oscillators + moving averages for interval. |

Valid `interval` values: `1m`, `5m`, `15m`, `30m`, `1h`, `2h`, `4h`, `1D` (default), `1W`, `1M`.

## Install

Requires Node.js 18+.

```bash
git clone <this repo> /Users/YOUR_USERNAME/tradingview-mcp-jackson
cd /Users/YOUR_USERNAME/tradingview-mcp-jackson
npm install
```

## Wire into Claude Desktop

Edit your Claude Desktop config:

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

Add the `tradingview` entry under `mcpServers`:

```json
{
  "mcpServers": {
    "tradingview": {
      "command": "node",
      "args": ["/Users/YOUR_USERNAME/tradingview-mcp-jackson/src/server.js"]
    }
  }
}
```

Replace `YOUR_USERNAME` with your actual username and restart Claude Desktop. The three tools should appear under the `tradingview` server in the MCP panel.

## Manual smoke test

```bash
node --check src/server.js

printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"cli","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  | node src/server.js
```

Expect `[tv-mcp] ready` on stderr and a JSON-RPC response on stdout listing the three tools.

## Troubleshooting

- Logs: `~/Library/Logs/Claude/mcp*.log` (macOS).
- `@mathieuc/tradingview` is unofficial; if the upstream WebSocket protocol changes, you may need to bump the dependency.
- Some symbols require the exchange prefix (`NASDAQ:AAPL`, `BINANCE:BTCUSDT`, `NYSE:GME`, `FX:EURUSD`). Use `search_symbol` to discover the correct form.
