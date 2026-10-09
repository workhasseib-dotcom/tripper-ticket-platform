/**
 * Ports for capabilities that need an approved processor or library decision. None is called unless the tenant
 * enables it (`TenantIntakeConfig.aiExtraction` / `ocr`) and an implementation is supplied.
 */

/** AI candidate: must point at the stored text; values not found in their span are dropped (never fabricated). */
export interface AiCandidate {
  readonly field:
    'leadName' | 'hotel' | 'adults' | 'children' | 'date' | 'time' | 'flight' | 'pickup' | 'dropoff';
  readonly legIndex?: number;
  readonly value: string | number;
  readonly confidence: number;
  readonly start: number;
  readonly end: number;
}

export interface AiExtractor {
  readonly name: string;
  readonly version: string;
  /** Called only for fields deterministic extraction did not find; receives the redacted stored text only. */
  extract(storedText: string, missingFields: readonly string[]): Promise<readonly AiCandidate[]>;
}

/** OCR / vision for scanned PDFs and images; returns plain text per page. */
export interface OcrEngine {
  readonly name: string;
  recognize(bytes: Uint8Array, contentType: string): Promise<readonly string[]>;
}

/** XLSX reader (library decision pending, `BULK-INGESTION.md`): first sheet as rows, first row = header. */
export interface SpreadsheetReader {
  readonly name: string;
  read(bytes: Uint8Array): Promise<readonly (readonly string[])[]>;
}
