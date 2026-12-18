# Grounded learning assistant: retrieval-only fallback

1. An authorized course owner uploads PDF or UTF-8 .txt (max 5 MiB; PDFs at most 100 pages).
2. Validate extension/content signature and readability; reject unsupported/scanned documents with no text. Binary goes to a generated local storage key.
3. PDF text is extracted page-by-page. Text chunks are 1200 characters with 200-character overlap and retained page references; metadata stays in the database.
4. Before querying or downloading, enforce admin/owner/enrollment permission for that exact course.
5. Tokenize question and chunks; score lexical term overlap; return up to four matching excerpts with document name, document ID and page.
6. With no supported text overlap, return an honest insufficient-context response.

This is not a semantic RAG/LLM implementation. It is the permitted non-generative retrieval-only local fallback. Embeddings/pgvector and optional generative grounded answers remain unimplemented. Retrieved text is rendered escaped, never executed, and never treated as instructions. No document is sent to an external model. Source downloads repeat authorization checks.

Tests exercise enrollment denial, cross-course isolation, insufficient context, real two-page PDF extraction and page-2 citations. The browser journey tests uploaded text retrieval and clickable source download citations.
