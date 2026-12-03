// Core NSF Awards v1 API client and normalizers.
import type { FetchText } from './types.js';

export const REPO = 'nsf-awards-research-grants-mcp';
export const NSF_API_URL = 'https://api.nsf.gov/services/v1/awards.json';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

const PRINT_FIELDS = [
  'id',
  'title',
  'agency',
  'awardeeName',
  'awardeeCity',
  'awardeeStateCode',
  'piFirstName',
  'piLastName',
  'fundsObligatedAmt',
  'startDate',
  'expDate',
  'fundProgramName',
  'abstractText',
].join(',');

export interface NormalizedNsfAward {
  id: string;
  title: string;
  agency: string | null;
  awardeeName: string | null;
  city: string | null;
  state: string | null;
  principalInvestigator: string | null;
  fundsObligatedUsd: number | null;
  startDate: string | null;
  expirationDate: string | null;
  program: string | null;
  abstractSnippet: string | null;
}

function clampLimit(limit?: number, fallback = 10): number {
  if (limit === undefined) return fallback;
  if (!Number.isInteger(limit) || limit < 1 || limit > 25) {
    throw new InputError('limit must be an integer between 1 and 25.');
  }
  return limit;
}

function normalizeAward(raw: Record<string, any>, fullAbstract = false): NormalizedNsfAward {
  const pi = [raw.piFirstName, raw.piLastName].filter(Boolean).join(' ').trim() || null;
  const amt = raw.fundsObligatedAmt !== undefined && raw.fundsObligatedAmt !== null ? Number(raw.fundsObligatedAmt) : null;
  const rawAbstract = typeof raw.abstractText === 'string' ? raw.abstractText.replace(/\s+/g, ' ').trim() : null;
  const abstractSnippet =
    rawAbstract && !fullAbstract && rawAbstract.length > 420
      ? `${rawAbstract.slice(0, 417)}...`
      : rawAbstract;

  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? '').trim(),
    agency: raw.agency ? String(raw.agency) : null,
    awardeeName: raw.awardeeName ? String(raw.awardeeName) : null,
    city: raw.awardeeCity ? String(raw.awardeeCity) : null,
    state: raw.awardeeStateCode ? String(raw.awardeeStateCode) : null,
    principalInvestigator: pi,
    fundsObligatedUsd: amt !== null && Number.isFinite(amt) ? amt : null,
    startDate: raw.startDate ? String(raw.startDate) : null,
    expirationDate: raw.expDate ? String(raw.expDate) : null,
    program: raw.fundProgramName ? String(raw.fundProgramName) : null,
    abstractSnippet,
  };
}

async function queryNsf(fetchText: FetchText, params: Record<string, string>): Promise<Record<string, any>[]> {
  const qs = new URLSearchParams({
    printFields: PRINT_FIELDS,
    ...params,
  });
  const url = `${NSF_API_URL}?${qs.toString()}`;
  const text = await fetchText(url, { cacheTtl: 300, timeoutMs: 15000 });
  const parsed = JSON.parse(text) as { response?: { award?: Record<string, any>[]; serviceNotification?: Array<{ notificationMessage?: string }> } };
  const awards = parsed.response?.award;
  return Array.isArray(awards) ? awards : [];
}

export async function searchNsfAwards(
  fetchText: FetchText,
  args: { keyword: string; dateStart?: string; dateEnd?: string; limit?: number; offset?: number }
) {
  const kw = args.keyword?.trim();
  if (!kw || kw.length < 2) throw new InputError('keyword must be at least 2 characters.');
  const limit = clampLimit(args.limit, 10);
  const offset = args.offset ?? 1;
  if (!Number.isInteger(offset) || offset < 1) throw new InputError('offset must be an integer >= 1.');

  const params: Record<string, string> = {
    keyword: kw,
    rpp: String(limit),
    offset: String(offset),
  };
  if (args.dateStart?.trim()) params.dateStart = args.dateStart.trim();
  if (args.dateEnd?.trim()) params.dateEnd = args.dateEnd.trim();

  const rows = await queryNsf(fetchText, params);
  const awards = rows.map((r) => normalizeAward(r));
  return {
    summary: `Found ${awards.length} NSF awards matching "${kw}".`,
    keyword: kw,
    count: awards.length,
    awards,
  };
}

export async function getNsfAwardDetails(fetchText: FetchText, args: { awardId: string }) {
  const id = args.awardId?.trim();
  if (!id || !/^\d{5,10}$/.test(id)) {
    throw new InputError('awardId must be a 5 to 10 digit numeric NSF award ID (e.g. "2412345").');
  }
  const rows = await queryNsf(fetchText, { id, rpp: '1' });
  const awards = rows.map((r) => normalizeAward(r, true));
  const lead = awards[0];
  return {
    summary: lead
      ? `NSF Award ${lead.id}: "${lead.title}" at ${lead.awardeeName ?? 'Unknown institution'} ($${(lead.fundsObligatedUsd ?? 0).toLocaleString('en-US')}).`
      : `No NSF award found for ID "${id}".`,
    awardId: id,
    found: Boolean(lead),
    award: lead ?? null,
  };
}

export async function searchAwardsByInstitution(
  fetchText: FetchText,
  args: { institution: string; state?: string; keyword?: string; limit?: number }
) {
  const inst = args.institution?.trim();
  if (!inst || inst.length < 2) throw new InputError('institution must be at least 2 characters.');
  const limit = clampLimit(args.limit, 10);

  const params: Record<string, string> = {
    awardeeName: inst,
    rpp: String(limit),
  };
  if (args.state?.trim()) {
    const st = args.state.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(st)) throw new InputError('state must be a 2-letter US state code (e.g. "MA", "CA").');
    params.awardeeStateCode = st;
  }
  if (args.keyword?.trim()) params.keyword = args.keyword.trim();

  const rows = await queryNsf(fetchText, params);
  const awards = rows.map((r) => normalizeAward(r));
  return {
    summary: `Found ${awards.length} NSF awards for institution "${inst}".`,
    institution: inst,
    count: awards.length,
    awards,
  };
}

export async function searchAwardsByState(
  fetchText: FetchText,
  args: { state: string; keyword?: string; limit?: number }
) {
  const st = args.state?.trim().toUpperCase();
  if (!st || !/^[A-Z]{2}$/.test(st)) {
    throw new InputError('state must be a 2-letter US state code (e.g. "CA", "NY", "TX").');
  }
  const limit = clampLimit(args.limit, 10);

  const params: Record<string, string> = {
    awardeeStateCode: st,
    rpp: String(limit),
  };
  if (args.keyword?.trim()) params.keyword = args.keyword.trim();

  const rows = await queryNsf(fetchText, params);
  const awards = rows.map((r) => normalizeAward(r));
  return {
    summary: `Found ${awards.length} NSF awards in state ${st}.`,
    state: st,
    count: awards.length,
    awards,
  };
}

export async function searchAwardsByProgram(
  fetchText: FetchText,
  args: { program: string; keyword?: string; limit?: number }
) {
  const prog = args.program?.trim();
  if (!prog || prog.length < 2) throw new InputError('program must be at least 2 characters.');
  const limit = clampLimit(args.limit, 10);

  const params: Record<string, string> = {
    fundProgramName: prog,
    rpp: String(limit),
  };
  if (args.keyword?.trim()) params.keyword = args.keyword.trim();

  const rows = await queryNsf(fetchText, params);
  const awards = rows.map((r) => normalizeAward(r));
  return {
    summary: `Found ${awards.length} NSF awards under program "${prog}".`,
    program: prog,
    count: awards.length,
    awards,
  };
}
