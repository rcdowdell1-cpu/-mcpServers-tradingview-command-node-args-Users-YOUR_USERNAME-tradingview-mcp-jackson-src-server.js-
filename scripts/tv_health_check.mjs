#!/usr/bin/env node
// Health check for a locally configured TradingView MCP server.
//
// Spawns the server over stdio, performs `initialize` + `tools/list`, and
// optionally invokes one tool. Prints a single JSON report to stdout and
// exits 0 on success, 1 on failure.
//
// Server command resolution (first match wins):
//   1. CLI args after `--`  e.g. `tv-health-check -- node /path/server.js`
//   2. Env vars TV_MCP_COMMAND / TV_MCP_ARGS (TV_MCP_ARGS is space-separated)
//   3. Defaults: node /Users/YOUR_USERNAME/tradingview-mcp-jackson/src/server.js

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const PHASE_TIMEOUT_MS = 10_000;
const DEFAULT_COMMAND = "node";
const DEFAULT_ARGS = [
  "/Users/YOUR_USERNAME/tradingview-mcp-jackson/src/server.js",
];

function parseArgs(argv) {
  const out = { command: null, args: [], callTool: null };
  const rest = argv.slice(2);
  const sepIdx = rest.indexOf("--");

  if (sepIdx !== -1) {
    const after = rest.slice(sepIdx + 1);
    if (after.length > 0) {
      out.command = after[0];
      out.args = after.slice(1);
    }
  }

  const flags = sepIdx === -1 ? rest : rest.slice(0, sepIdx);
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === "--call-tool" && flags[i + 1]) {
      out.callTool = flags[++i];
    }
  }
  return out;
}

function resolveServerCommand(cli) {
  if (cli.command) return { command: cli.command, args: cli.args };
  if (process.env.TV_MCP_COMMAND) {
    const args = process.env.TV_MCP_ARGS
      ? process.env.TV_MCP_ARGS.split(/\s+/).filter(Boolean)
      : [];
    return { command: process.env.TV_MCP_COMMAND, args };
  }
  return { command: DEFAULT_COMMAND, args: DEFAULT_ARGS };
}

function withTimeout(promise, ms, phase) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${phase} timed out after ${ms}ms`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function emit(report, ok) {
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  process.exit(ok ? 0 : 1);
}

async function main() {
  const started = Date.now();
  const cli = parseArgs(process.argv);
  const { command, args } = resolveServerCommand(cli);

  const transport = new StdioClientTransport({ command, args });
  const client = new Client(
    { name: "tv-health-check", version: "0.1.0" },
    { capabilities: {} },
  );

  let phase = "initialize";
  try {
    await withTimeout(client.connect(transport), PHASE_TIMEOUT_MS, "initialize");
    phase = "tools/list";
    const { tools = [] } = await withTimeout(
      client.listTools(),
      PHASE_TIMEOUT_MS,
      "tools/list",
    );

    const report = {
      ok: true,
      server: {
        name: client.getServerVersion()?.name ?? null,
        version: client.getServerVersion()?.version ?? null,
        protocolVersion: client.getServerVersion()?.protocolVersion ?? null,
      },
      tools: { count: tools.length, names: tools.map((t) => t.name) },
      command: { command, args },
      durationMs: Date.now() - started,
    };

    if (cli.callTool) {
      phase = `tools/call:${cli.callTool}`;
      const result = await withTimeout(
        client.callTool({ name: cli.callTool, arguments: {} }),
        PHASE_TIMEOUT_MS,
        phase,
      );
      report.toolCall = { name: cli.callTool, isError: !!result.isError };
    }

    await client.close().catch(() => {});
    emit(report, true);
  } catch (err) {
    await client.close().catch(() => {});
    emit(
      {
        ok: false,
        phase,
        error: err instanceof Error ? err.message : String(err),
        command: { command, args },
        durationMs: Date.now() - started,
      },
      false,
    );
  }
}

main();
