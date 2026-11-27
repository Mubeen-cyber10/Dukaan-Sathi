# Final project review and validation

The review used the project idea, all seven supplied activity PDFs, the additional Weighted Security Exposure Score slides, the earlier Claude chat and the actual project source. The manuals define the coursework requirements. The prompts describe how previous versions were built and do not prove a feature works.

## Activity numbering

| Supplied material | Final checklist label | Updated deliverable |
| --- | --- | --- |
| Project Activity 1 | Development Activity 1 | activities/ACTIVITY1.md |
| Development Activity 2 | Development Activity 2 | activities/ACTIVITY2.md |
| Development Activity 3 SSD | Development Activity 3 | activities/ACTIVITY3.md |
| Development Activity 4 | Development Activity 4 | activities/ACTIVITY4_MUBEEN.md and activities/ACTIVITY4_AHMAD.md |
| Weighted Security Exposure Score | Development Activity 5 | activities/WSES.md and admin-assessment.html |
| Project Activity 5 secure coding | Development Activity 6 | activities/ACTIVITY5_SECURE_CODING.md |
| Project Activity 6 backend | Development Activity 7 | ACTIVITY6.md and API_ENDPOINTS.md |
| Final Project Activity, titled Final Activity 8 | Final activity | This report, source and evidence |

## Findings and corrections

| Component | Discovered issue and impact | Correction | Verification |
| --- | --- | --- | --- |
| Session | Logout removed the browser token but a copied token remained valid | Server sessions identify and revoke each JWT. Suspension revokes that account's sessions | Copied-token replay receives 401 after logout |
| Browser storage | Legacy sample customer phones, disputes and financial data could survive in localStorage and appear across accounts | Removed mock data store and unused legacy app script. Purge old application storage and load tenant data from APIs | DOM storage tests and role/tenant API checks |
| Inventory and orders | Existing pages operated on browser demo records | SQLite products/orders, validated CRUD, receipt checkout/tracking and controlled lifecycle | Real HTTP and DOM initialization tests |
| Inventory concurrency | An editor could overwrite a stock reservation using an old product snapshot | Optimistic product version and transactional stock updates | Stale product update returns 409 |
| Order retry/cancellation | New persistent checkout needed consistent retries and cancellation | Unique request reference and body hash, one stock reservation, idempotent cancellation | Retry returns same order and cancelled stock is restored once |
| Reporting | Static graphs and browser sample reports did not reflect recorded ledger entries | Real collections, debtors, order totals and scoped activity | Backend data assertions and page initialization |
| Admin audit | Visible hash verification used an unrelated editable browser demonstration | Verify the actual database chain; expose privacy-filtered metadata. Tamper demonstration uses a disposable copy | Server chain verification and unchanged append-only triggers |
| Plans/support | Admin settings and resolutions were browser-only | Validated persistent settings, assignments and support cases with audit events | API persistence and permission checks |
| Assessment | Individual dependency analyses and WSES dashboard were absent | Separate member models, matrix/graph/failure analysis and editable teacher-weighted scores | Ten model tests including teacher totals 40, 24 and 8 |
| Registration | Incomplete inline messages, normalization and cleanup | Shared text normalization, category/city feedback, exact helper feedback and page-exit cleanup | Real form-to-DB DOM test |
| Claims | Earlier pages and documents described future controls as implemented | Final scope distinguishes delivered functions and operational limits | PROJECT_SCOPE.md and factual Security Center |

## Security test record

The final npm test output in evidence/tests-output.txt is the authoritative run record. The suite uses freshly seeded temporary databases and ephemeral local servers.

| Check | Expected | Actual automated result |
| --- | --- | --- |
| Missing, malformed, changed, unsigned or expired JWT | 401 | Passed |
| Owner requests admin action | 403 and denied audit record | Passed |
| Admin requests owner ledger | 403 | Passed |
| Owner changes another shop's customer or product ID | 404 and no data access | Passed |
| Empty/long/unknown fields, invalid amounts | 400 without stack or SQL | Passed |
| SQL injection login/search fixture | Invalid credentials and no disclosure | Passed |
| Stored HTML attack text in directory | Literal text and no injected img element | Passed in DOM integration |
| Unsupported, empty, oversized and mismatched files | Rejected with feedback | Passed in DOM integration |
| Credit/payment persisted and retrieved | Correct balance after reload | Passed through API and DOM |
| Append-only ledger and audit edits/deletes | SQLite abort | Passed |
| Logout JWT replay | 401 | Passed |
| Checkout retries and cancellation | One order/reservation and one stock restoration | Passed |
| WSES formula and dependency direction | Exact teacher totals and matching matrix/edges | Passed |

DOM integration tests execute the actual frontend scripts against the real API using jsdom. They check behavior and script errors but do not establish visual rendering, browser console cleanliness, layout or screenshot evidence. The localhost permission was corrected during the review. A real browser then verified owner/admin login, logout, Access Denied, a persisted Khata entry after reload, registration/approval/publication, and WSES recalculation. Admin plans, disputes, audit, security and storefront pages showed no captured console errors. Ten real browser screenshots are saved in evidence/screenshots/. A full responsive visual regression remains a further manual check.

The existing public prototype returned HTTP 200 at https://dukaan-sathi-rust.vercel.app/ on 27 November 2026. Its API path returned 404. The final integrated Express application is verified locally. Public deployment of the final backend requires a host with persistent SQLite storage.

## Submission and member demonstration

Both member packages include the complete integrated application and updated activity documents. MY_MODULE/README.md distinguishes each assigned module. Both students must personally demonstrate their operations, explain the request-validation-database-audit flow, and review the evidence. Automated assistance is recorded honestly and is not evidence of individual classroom participation.

The final scope and remaining operational features are in PROJECT_SCOPE.md. No live database, real JWT secret, node_modules or repository metadata belongs in a submitted ZIP.
