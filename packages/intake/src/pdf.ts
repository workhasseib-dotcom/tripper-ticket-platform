import { extractText, getDocumentProxy } from 'unpdf';

/**
 * Native text extraction first (`PDF-INGESTION.md`): the PDF's own text layer, page by page. A document without a
 * text layer is a scan; OCR/vision is used only for those, and only when enabled.
 */
export async function pdfTextPages(
  bytes: Uint8Array,
): Promise<{ readonly pages: readonly string[]; readonly hasText: boolean }> {
  const doc = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(doc, { mergePages: false });
  const pages = text.map((p) => p.trim());
  return { pages, hasText: pages.some((p) => p.length > 0) };
}
