import type { RawAnalysis } from './draft';

export const ANALYZER_URL = 'http://127.0.0.1:5180';
export const ANALYZER_CMD = 'npm run analyzer';

export class AnalyzerOffline extends Error {}

export type AnalyzeInput = { kind: 'youtube'; videoId: string } | { kind: 'blob'; blob: Blob; fileName: string };

/** Sends the track to the local analyzer (analyzer/server.py) and returns raw beats + chord segments. */
export async function analyzeTrack(input: AnalyzeInput, signal?: AbortSignal): Promise<RawAnalysis> {
  let res: Response;
  try {
    if (input.kind === 'youtube') {
      res = await fetch(ANALYZER_URL + '/analyze/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId: input.videoId }),
        signal,
      });
    } else {
      const fd = new FormData();
      fd.append('file', input.blob, input.fileName);
      res = await fetch(ANALYZER_URL + '/analyze/file', { method: 'POST', body: fd, signal });
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new AnalyzerOffline('analyzer unreachable');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `분석 실패 (${res.status})`);
  }
  return (await res.json()) as RawAnalysis;
}
