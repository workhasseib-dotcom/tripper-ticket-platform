# PDF ingestion

> **HOLD — not supported in the Text Intake baseline** (owner decision on review #18, `DECISIONS.md`). The entry point returns `UNSUPPORTED_INPUT_TYPE` (metadata only); nothing below is ingested. The text describes the earlier, withdrawn implementation and the questions a structured-import boundary must answer before it returns. Do not document or market PDF ingestion as supported.

| Kind | Status |
|---|---|
| **Text PDF** | **HOLD** — the earlier text-layer implementation (`unpdf`) was removed from the baseline; `submitPdf` returns `UNSUPPORTED_INPUT_TYPE` |
| **Scanned PDF** | **NOT IMPLEMENTED** — routing detects `NO_TEXT_LAYER` and quarantines (`UNSUPPORTED_SOURCE_SHAPE`); an `OcrEngine` port exists (exercised only with a fake in tests). A real OCR/vision adapter is future work and needs an approved processor (OD-28) |
| **Image / screenshot** | **NOT IMPLEMENTED** — design only (same OCR/vision port) |

PDF is not supported. Attachment content can only return by being converted into the supported text pipeline under its own decision.

Rules:
1. Routing: `TEXT_LAYER_PRESENT` → native text; `NO_TEXT_LAYER` → scan → quarantined unless a real OCR adapter is
   enabled for the tenant.
2. Each page is normalized and **sanitized before persistence**; page offsets and evidence spans refer to the
   sanitized text; evidence carries the page number. The PDF itself is not stored (`originalRetention: NOT_RETAINED`).
3. Labelled lines ("Order ID: …") extract exactly like pasted text — the same deterministic extractor.
4. Unreadable/corrupt files → `UNSUPPORTED_SOURCE_SHAPE`.
5. Idempotency by file hash; e-mail attachments keep the Message-ID reference.

Tested with generated synthetic PDFs only.
