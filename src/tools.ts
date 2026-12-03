// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getNsfAwardDetails,
  InputError,
  REPO,
  searchAwardsByInstitution,
  searchAwardsByProgram,
  searchAwardsByState,
  searchNsfAwards,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.0';

export const META = {
  alias: 'nsf-awards-research-grants',
  metaDescription:
    'Live National Science Foundation (NSF) research awards, institutional grants, state funding, and program records over MCP.',
  intro:
    'Live National Science Foundation (NSF) research awards, awardee institutions, state-level science funding, and program records.',
};

export const TOOL_INFO = [
  {
    name: 'search_nsf_awards',
    blurb: 'Search NSF research awards by keyword with optional start/end date filters and pagination.',
  },
  {
    name: 'get_nsf_award_details',
    blurb: 'Fetch full NSF award details including abstract, PI, institution, obligated funds, and dates by award ID.',
  },
  {
    name: 'search_awards_by_institution',
    blurb: 'Find NSF research grants awarded to a specific university, laboratory, or research organization.',
  },
  {
    name: 'search_awards_by_state',
    blurb: 'List NSF awards by 2-letter US state code with an optional keyword filter.',
  },
  {
    name: 'search_awards_by_program',
    blurb: 'Search NSF awards funded under a specific NSF program name with an optional topic keyword.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream NSF Awards API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_nsf_awards',
    {
      title: 'Search NSF research awards',
      description:
        'Search live National Science Foundation (NSF) awards by keyword with optional award date window (MM/DD/YYYY) and pagination.',
      inputSchema: {
        keyword: z.string().min(2).describe('Search keyword (e.g. "quantum computing", "machine learning").'),
        dateStart: z.string().optional().describe('Optional start date in MM/DD/YYYY format (e.g. "01/01/2025").'),
        dateEnd: z.string().optional().describe('Optional end date in MM/DD/YYYY format (e.g. "12/31/2026").'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum awards to return (1-25, default 10).'),
        offset: z.number().int().min(1).optional().describe('1-based result offset (default 1).'),
      },
      annotations: { title: 'Search NSF research awards', ...RO },
    },
    wrap((a: any) => searchNsfAwards(fetchText, a))
  );

  server.registerTool(
    'get_nsf_award_details',
    {
      title: 'Get NSF award details by ID',
      description:
        'Retrieve full NSF award details including title, principal investigator, awardee institution, obligated funds, dates, program, and full abstract.',
      inputSchema: {
        awardId: z.string().min(5).max(10).describe('Numeric NSF award ID (e.g. "2412345").'),
      },
      annotations: { title: 'Get NSF award details by ID', ...RO },
    },
    wrap((a: any) => getNsfAwardDetails(fetchText, a))
  );

  server.registerTool(
    'search_awards_by_institution',
    {
      title: 'Search NSF awards by institution',
      description:
        'Find NSF grants awarded to a specific university or research institution, optionally narrowed by US state or keyword.',
      inputSchema: {
        institution: z.string().min(2).describe('Awardee institution name (e.g. "Massachusetts Institute of Technology", "Stanford").'),
        state: z.string().length(2).optional().describe('Optional 2-letter US state code (e.g. "MA", "CA").'),
        keyword: z.string().min(2).optional().describe('Optional topic keyword filter.'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum awards to return (1-25, default 10).'),
      },
      annotations: { title: 'Search NSF awards by institution', ...RO },
    },
    wrap((a: any) => searchAwardsByInstitution(fetchText, a))
  );

  server.registerTool(
    'search_awards_by_state',
    {
      title: 'Search NSF awards by US state',
      description:
        'Retrieve NSF research awards granted to institutions in a specific US state, optionally filtered by keyword.',
      inputSchema: {
        state: z.string().length(2).describe('2-letter US state code (e.g. "CA", "NY", "TX").'),
        keyword: z.string().min(2).optional().describe('Optional keyword filter (e.g. "robotics", "climate").'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum awards to return (1-25, default 10).'),
      },
      annotations: { title: 'Search NSF awards by US state', ...RO },
    },
    wrap((a: any) => searchAwardsByState(fetchText, a))
  );

  server.registerTool(
    'search_awards_by_program',
    {
      title: 'Search NSF awards by funding program',
      description:
        'Search NSF research grants funded under a specific NSF program name (e.g. "EPSCoR", "SBIR", "CAREER").',
      inputSchema: {
        program: z.string().min(2).describe('NSF funding program name or code (e.g. "SBIR", "EPSCoR", "CISE").'),
        keyword: z.string().min(2).optional().describe('Optional keyword filter.'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum awards to return (1-25, default 10).'),
      },
      annotations: { title: 'Search NSF awards by funding program', ...RO },
    },
    wrap((a: any) => searchAwardsByProgram(fetchText, a))
  );

  return server;
}
