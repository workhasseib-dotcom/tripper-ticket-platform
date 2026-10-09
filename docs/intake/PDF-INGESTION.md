# PDF ingestion

| Kind | Status |
|---|---|
| **Text PDF** | **IMPLEMENTED / TESTED (synthetic)** — the PDF's own text layer is read page by page (`unpdf`, MIT, pdf.js-based, in-process; no network, no external processor) |
| **Scanned PDF** | **NOT IMPLEMENTED** — routing detects `NO_TEXT_LAYER` and quarantines (`UNSUPPORTED_SOURCE_SHAPE`); an `OcrEngine` port exists (exercised only with a fake in tests). A real OCR/vision adapter is future work and needs an approved processor (OD-28) |
| **Image / screenshot** | **NOT IMPLEMENTED** — design only (same OCR/vision port) |

`unpdf` proves **text PDF ingestion only**; PDF is not "complete".

Rules:
1. Routing: `TEXT_LAYER_PRESENT` → native text; `NO_TEXT_LAYER` → scan → quarantined unless a real OCR adapter is
   enabled for the tenant.
2. Each page is normalized and **sanitized before persistence**; page offsets and evidence spans refer to the
   sanitized text; evidence carries the page number. The PDF itself is not stored (`originalRetention: NOT_RETAINED`).
3. Labelled lines ("Order ID: …") extract exactly like pasted text — the same deterministic extractor.
4. Unreadable/corrupt files → `UNSUPPORTED_SOURCE_SHAPE`.
5. Idempotency by file hash; e-mail attachments keep the Message-ID reference.

Tested with generated synthetic PDFs only.
