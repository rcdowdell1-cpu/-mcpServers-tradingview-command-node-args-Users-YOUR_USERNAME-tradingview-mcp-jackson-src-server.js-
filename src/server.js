#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import TradingView from '@mathieuc/tradingview';

const log = (...args) => console.error('[tv-mcp]', ...args);

const VALID_INTERVALS = ['1m', '5m', '15m', '30m', '1h', '2h', '4h', '1D', '1W', '1M'];

const TOOLS = [
  {
    name: 'get_quote',
    description:
      'Fetch the latest quote (price, change, volume) for a TradingView symbol. Symbol must be exchange-qualified, e.g. "NASDAQ:AAPL" or "BINANCE:BTCUSDT".',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: {
          type: 'string',
          description: 'Exchange-qualified symbol, e.g. NASDAQ:AAPL',
        },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_symbol',
    description: 'Search TradingView for symbols matching a free-text query.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search text, e.g. "apple" or "btc"' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'Max number of results to return (default 10).',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_technical_analysis',
    description:
      'Return TradingView technical analysis (Recommend.All/MA/Other plus oscillators and moving averages) for a symbol at a given interval.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: {
          type: 'string',
          description: 'Exchange-qualified symbol, e.g. NASDAQ:AAPL',
        },
        interval: {
          type: 'string',
          enum: VALID_INTERVALS,
          description: 'Candle interval. Default 1D.',
        },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
];

function splitSymbol(symbol) {
  const idx = symbol.indexOf(':');
  if (idx <= 0 || idx === symbol.length - 1) {
    throw new Error(`Symbol must be in EXCHANGE:TICKER form (got "${symbol}")`);
  }
  return { exchange: symbol.slice(0, idx), ticker: symbol.slice(idx + 1) };
}

async function getQuote({ symbol }) {
  return new Promise((resolve, reject) => {
    const client = new TradingView.Client();
    const session = new client.Session.Quote();
    const market = new session.Market(symbol);
    const timeout = setTimeout(() => {
      try { client.end(); } catch {}
      reject(new Error(`Timeout waiting for quote: ${symbol}`));
    }, 15000);

    market.onData((data) => {
      clearTimeout(timeout);
      try { client.end(); } catch {}
      resolve({ symbol, ...data });
    });
    market.onError((...err) => {
      clearTimeout(timeout);
      try { client.end(); } catch {}
      reject(new Error(`Quote error for ${symbol}: ${err.join(' ')}`));
    });
  });
}

async function searchSymbol({ query, limit = 10 }) {
  const results = await TradingView.searchMarket(query);
  return results.slice(0, limit);
}

async function getTechnicalAnalysis({ symbol, interval = '1D' }) {
  const { exchange, ticker } = splitSymbol(symbol);
  return TradingView.getTA(exchange, ticker, interval);
}

const HANDLERS = {
  get_quote: getQuote,
  search_symbol: searchSymbol,
  get_technical_analysis: getTechnicalAnalysis,
};

async function main() {
  const server = new Server(
    { name: 'tradingview-mcp', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    const handler = HANDLERS[name];
    if (!handler) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      };
    }
    try {
      const result = await handler(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Error: ${err?.message ?? String(err)}` }],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('ready');
}

main().catch((err) => {
  log('fatal', err);
  process.exit(1);
});
