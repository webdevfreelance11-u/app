import type { GenerateInput, GenerationMeta, GenerationOutput, GenerationResult } from '../types.js';

interface GenerationRow {
  id: string;
  createdAt: Date;
  platform: string;
  input: unknown;
  output: unknown;
  meta: unknown;
}

/** Maps a stored Generation row to the contract's GenerationResult shape. */
export function toGenerationResult(row: GenerationRow, remainingToday: number): GenerationResult {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    platform: row.platform,
    input: row.input as GenerateInput,
    output: row.output as GenerationOutput,
    meta: row.meta as GenerationMeta,
    remainingToday,
  };
}
