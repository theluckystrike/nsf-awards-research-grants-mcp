# nsf-awards-research-grants-mcp

Live National Science Foundation (NSF) research awards, institutional grants, state funding, and program records over Model Context Protocol (MCP). University grant offices, R&D teams, and policy analysts can search federal science awards with zero API keys and zero sign-up. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://nsf-awards-research-grants-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_nsf_awards` | Search NSF research awards by keyword with optional start and end date filters |
| `get_nsf_award_details` | Fetch full NSF award details including abstract, PI, institution, obligated funds, and dates by award ID |
| `search_awards_by_institution` | Find NSF research grants awarded to a specific university, laboratory, or research organization |
| `search_awards_by_state` | List NSF awards by 2-letter US state code with an optional keyword filter |
| `search_awards_by_program` | Search NSF awards funded under a specific NSF program name with an optional topic keyword |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "nsf-awards-research-grants": {
      "url": "https://nsf-awards-research-grants-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `api.nsf.gov/services/v1/awards.json` with a polite `User-Agent` header (`mcpstamp-nsf-awards/1.0 (hello@mcpstamp.com)`) and automatic retry on transient network or 5xx errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates protocol version `2026-07-28` down to the SDK version cleanly.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.nsf-awards-research-grants-mcp) with hosted commercial servers and priority endpoints.
