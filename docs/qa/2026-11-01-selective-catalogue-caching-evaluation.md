# Selective catalogue caching evaluation — 2026-11-01

## Decision

Do not adopt ISR, time-based revalidation, or tag-based caching for the catalogue pages yet. Keep the home page, catalogue page, and product detail page dynamically rendered while the public API remains the source of live price and stock truth.

| Surface | Decision | Reason |
| --- | --- | --- |
| `/` home page | Keep dynamic; reduce featured read to `limit=4` | The page renders four featured products, and the read contains price/stock that should not be allowed to age without an invalidation contract. |
| `/products` | Keep dynamic/client-fetched | Filtering and sorting currently happen in the browser after one catalogue read. A cached server shell would not remove the client API dependency, and no measured freshness benefit justifies changing this flow. |
| `/product/[slug]` | Keep dynamic and uncached for catalogue reads | Product detail and metadata expose price, stock, availability, and structured data. Staleness is user-visible and the page has no publish/update invalidation path today. |
| Checkout validation (`getPublishedProduct`) | Keep `cache: 'no-store'` | This is the freshness-critical final check before WhatsApp handoff. |
| Admin/session/mutation/readiness paths | Keep existing uncached behavior | These are authentication, writes, operational state, or privileged reads and are not catalogue-page caching candidates. |

## Local measurement

The local production build was served with `NEXT_PUBLIC_API_URL=http://127.0.0.1:4100`, using `apps/frontend/e2e/mock-api.mjs` as the API fixture.

- Actual serialized mock `GET /products/?limit=100` response: 12 items, 6,577 bytes.
- Actual serialized mock `GET /products/?limit=4` response: 4 items, 2,357 bytes.
- Estimated response reduction from the two mock responses for the home page featured read: 64.2%.
- Local API request timing for the mock was sub-millisecond; this is not representative of production latency and is only a request/payload-shape comparison.
- Production build smoke checks returned HTTP 200 for `/` and `/products`. The generated HTML was 43,891 bytes and 17,955 bytes respectively; these values include the full Next.js document and are not API payload sizes.

The measured evidence supports reducing the featured payload, but does not justify stale-while-revalidate behaviour. A real caching decision needs an invalidation contract and a representative API/DB latency sample.

## Implemented bounded change

`api.getProducts` accepts an optional limit while retaining the default of 100 for the full catalogue. `api.getFeaturedProducts` now requests `limit=4`, matching the four cards rendered on the home page. Checkout validation remains explicitly `cache: 'no-store'`.

Unit coverage verifies both the bounded featured URL and the uncached checkout validation request.

## CSP interaction

The current CSP uses `'unsafe-inline'` and therefore does not itself prevent a future ISR or tag-revalidation design. If issue #80 moves to nonce-based CSP, Next.js dynamic rendering may be required for nonce generation. That would further weaken the case for static/ISR catalogue pages unless CSP and caching are designed together. This evaluation does not change CSP or claim that nonce-based CSP is solved.

## Reconsideration criteria

Revisit selective caching only after:

1. Admin product writes have a documented invalidation mechanism (for example, tags keyed by product and catalogue scope).
2. Tests demonstrate that a price/stock change becomes visible within the stated bound on the intended page and that checkout remains fresh independently.
3. Representative local/staging measurements show meaningful TTFB or backend-load improvement beyond the bounded payload reduction.
4. The CSP/nonce decision in #80 is settled for the affected routes.
