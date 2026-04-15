# tv-health-check

Small health check for a locally configured TradingView MCP server. Spawns the
server over stdio, performs an MCP `initialize` + `tools/list` handshake, and
prints a JSON report.

## Install

```sh
npm install
```

## Run

```sh
npm run health-check
```

By default this runs:

```
node /Users/YOUR_USERNAME/tradingview-mcp-jackson/src/server.js
```

which matches the Claude Code MCP config entry encoded in this repo's name.

### Overriding the server command

Env vars:

```sh
TV_MCP_COMMAND=node \
TV_MCP_ARGS="/absolute/path/to/tradingview-mcp/src/server.js" \
  npm run health-check
```

Or pass the command after `--`:

```sh
node scripts/tv_health_check.mjs -- node /absolute/path/to/server.js
```

### Optionally invoke a tool

```sh
node scripts/tv_health_check.mjs --call-tool get_quote
```

## Output

Success (exit 0):

```json
{
  "ok": true,
  "server": { "name": "tradingview-mcp", "version": "1.2.3", "protocolVersion": "2024-11-05" },
  "tools": { "count": 4, "names": ["get_quote", "get_chart", "..."] },
  "command": { "command": "node", "args": ["/Users/.../server.js"] },
  "durationMs": 412
}
```

Failure (exit 1):

```json
{
  "ok": false,
  "phase": "initialize",
  "error": "MCP error -32000: Connection closed",
  "command": { "command": "node", "args": ["/Users/.../server.js"] },
  "durationMs": 18
}
```

## Exit codes

- `0` — server started, responded to `initialize`, and returned a tool list
- `1` — any failure (spawn, initialize, tools/list, tool call, timeout)
