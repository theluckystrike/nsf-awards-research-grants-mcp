import { describe, expect, it } from 'vitest';
import {
  getNsfAwardDetails,
  InputError,
  searchAwardsByInstitution,
  searchAwardsByProgram,
  searchAwardsByState,
  searchNsfAwards,
} from '../src/core.js';
import { TOOL_INFO } from '../src/tools.js';
import { normalizeProtocolVersion } from '../src/worker.js';
import type { FetchText } from '../src/types.js';

const SAMPLE_RESPONSE = JSON.stringify({
  response: {
    award: [
      {
        id: '2412345',
        title: 'Quantum Fault Tolerance for Scalable Photonic Processors',
        agency: 'NSF',
        awardeeName: 'Massachusetts Institute of Technology',
        awardeeCity: 'CAMBRIDGE',
        awardeeStateCode: 'MA',
        piFirstName: 'Alice',
        piLastName: 'Chen',
        fundsObligatedAmt: '750000',
        startDate: '09/01/2024',
        expDate: '08/31/2027',
        fundProgramName: 'Quantum Information Science',
        abstractText: 'This award investigates photonic error correction codes for quantum hardware.',
      },
    ],
  },
});

let lastUrl = '';
const mockFetch: FetchText = async (url) => {
  lastUrl = url;
  return SAMPLE_RESPONSE;
};

describe('nsf-awards-research-grants-mcp', () => {
  it('registers all 5 expected tools', () => {
    expect(TOOL_INFO.map((t) => t.name)).toEqual([
      'search_nsf_awards',
      'get_nsf_award_details',
      'search_awards_by_institution',
      'search_awards_by_state',
      'search_awards_by_program',
    ]);
  });

  it('searchNsfAwards builds keyword query and normalizes fields', async () => {
    const res = await searchNsfAwards(mockFetch, { keyword: 'quantum', limit: 5 });
    expect(res.count).toBe(1);
    expect(res.awards[0].id).toBe('2412345');
    expect(res.awards[0].fundsObligatedUsd).toBe(750000);
    expect(res.awards[0].principalInvestigator).toBe('Alice Chen');
    expect(lastUrl).toContain('keyword=quantum');
    expect(lastUrl).toContain('rpp=5');
  });

  it('searchNsfAwards rejects short keywords', async () => {
    await expect(searchNsfAwards(mockFetch, { keyword: 'q' })).rejects.toThrow(InputError);
  });

  it('getNsfAwardDetails returns full award details by numeric ID', async () => {
    const res = await getNsfAwardDetails(mockFetch, { awardId: '2412345' });
    expect(res.found).toBe(true);
    expect(res.award?.awardeeName).toBe('Massachusetts Institute of Technology');
    expect(lastUrl).toContain('id=2412345');
  });

  it('getNsfAwardDetails rejects non-numeric IDs', async () => {
    await expect(getNsfAwardDetails(mockFetch, { awardId: 'ABC-123' })).rejects.toThrow(InputError);
  });

  it('searchAwardsByInstitution passes awardeeName and state code', async () => {
    const res = await searchAwardsByInstitution(mockFetch, {
      institution: 'MIT',
      state: 'ma',
      limit: 3,
    });
    expect(res.count).toBe(1);
    expect(lastUrl).toContain('awardeeName=MIT');
    expect(lastUrl).toContain('awardeeStateCode=MA');
  });

  it('searchAwardsByInstitution rejects invalid state code', async () => {
    await expect(searchAwardsByInstitution(mockFetch, { institution: 'MIT', state: 'MASS' })).rejects.toThrow(
      InputError
    );
  });

  it('searchAwardsByState uppercases state code and passes optional keyword', async () => {
    const res = await searchAwardsByState(mockFetch, { state: 'ca', keyword: 'robotics' });
    expect(res.state).toBe('CA');
    expect(lastUrl).toContain('awardeeStateCode=CA');
    expect(lastUrl).toContain('keyword=robotics');
  });

  it('searchAwardsByState rejects invalid state code', async () => {
    await expect(searchAwardsByState(mockFetch, { state: '123' })).rejects.toThrow(InputError);
  });

  it('searchAwardsByProgram queries fundProgramName', async () => {
    const res = await searchAwardsByProgram(mockFetch, { program: 'SBIR', keyword: 'photonics' });
    expect(res.program).toBe('SBIR');
    expect(lastUrl).toContain('fundProgramName=SBIR');
    expect(lastUrl).toContain('keyword=photonics');
  });

  it('normalizeProtocolVersion downgrades 2026-07-28 to SDK latest', () => {
    const req = new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2026-07-28' },
    });
    const out = normalizeProtocolVersion(req);
    expect(out.headers.get('mcp-protocol-version')).not.toBe('2026-07-28');
  });
});
