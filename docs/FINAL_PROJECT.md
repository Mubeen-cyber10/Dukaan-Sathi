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
| Stored HTML attack text in directory | Literal text and no injected img element | Passed in DOM integration and browser screenshot verification |
| Unsupported, empty, oversized and mismatched files | Rejected with feedback | Passed in DOM integration; browser also checked unsupported/oversized/permitted selections |
| Credit/payment persisted and retrieved | Correct balance after reload | Passed through API and DOM |
| Append-only ledger and audit edits/deletes | SQLite abort | Passed |
| Logout JWT replay | 401 | Passed |
| Customer frontend validation and normalization | Invalid values send no POST; valid trimmed data persists | Passed |
| Logout storage and transient UI cleanup | Clear session, fields, panels, customer selector options and contacts; preserve only theme | Passed |
| Checkout retries and cancellation | One order/reservation and one stock restoration | Passed |
| WSES formula and dependency direction | Exact teacher totals and matching matrix/edges | Passed |

DOM integration tests execute the actual frontend scripts against the real API using jsdom. They check behavior and script errors but do not establish visual rendering, browser console cleanliness, layout or screenshot evidence. The localhost permission was corrected during the review. A real browser then verified owner/admin login, logout, Access Denied, a persisted Khata entry after reload, registration/approval/publication, and WSES recalculation. Admin plans, disputes, audit, security and storefront pages showed no captured console errors. Ten real browser screenshots are saved in evidence/screenshots/. A full responsive visual regression remains a further manual check.

Activity 5 adds thirteen browser screenshots in DukaanSaathi_Activity_PDFs/Activity5_Screenshots/, a detailed submission PDF, and evidence/activity5-security-checks.json. The latest complete automated run passes 39/39 tests. The earlier screenshot sets remain as their recorded workflow evidence.

Activity 6 adds DukaanSaathi_Activity_PDFs/DukaanSaathiActivity6.pdf, seven Chrome screenshots in Activity6_Screenshots/, 19 passing live API checks, redacted browser/API request records, and a separate SQLite connection confirming the approved shop, saved customer, credit/payment ledger and integrity checks. Browser capture stopped during payment selection because the active URL could not be verified; final payment and retrieval are explicitly documented as HTTP/database verification rather than a subsequent browser screenshot. The recorded browser credit returned 201 with balance 500; the API payment of 125 and retrieved ledger produced balance 375. See evidence/activity6-evidence-manifest.json and docs/ACTIVITY6.md.

The existing public prototype returned HTTP 200 at https://dukaan-sathi-rust.vercel.app/ on 27 November 2026. Its API path returned 404. The final integrated Express application is verified locally. Public deployment of the final backend requires a host with persistent SQLite storage.

## Latest final verification

The final review reran the full suite with 41 tests passed and 0 failed. Two additional tests verify the assessment interface's module switch/recalculation/reset and real transaction rollback when audit insertion is deliberately failed in a disposable database. The latter confirms that customer, ledger, registration and approval writes do not commit without their audit record, while read-only public directory access remains available. Expected simulated-failure traces appear in the server-side test log; clients receive only generic 500 errors.

A fresh extracted member package installed from cached npm dependencies using npm ci --offline --ignore-scripts --no-audit --no-fund and then passed all 41 tests with the built-in Node.js SQLite fallback. The records are evidence/final-clean-install-output.txt and evidence/final-clean-install-tests-output.txt. The final report is DukaanSaathi_Activity_PDFs/DukaanSaathiFinalActivity.pdf; evidence/final-verification.json records the latest counts, activity mapping and balanced responsibility allocation.

Earlier activity PDFs retain the test count recorded when each was created. The final PDF and current evidence/tests-output.txt identify the latest run. The seven-topic submission map includes WSES as final checklist Activity 5, secure coding as 6, and backend as 7; original secure-coding/backend filenames keep their supplied Activity 5/6 labels.

The final contribution section lists Ahmad first and Mubeen second with equal responsibility categories for their separate modules. It represents an equal allocation of module scope, not measured hours or verified independent authorship. Activity 1's unguided teammate test and each student's personal participation/demonstration are not established by technical test results. The hosted frontend remains the historical prototype; the final integrated application is verified locally. A complete responsive visual regression is also outside the recorded checks.

## Submission and member demonstration

Both member packages include the complete integrated application and updated activity documents. MY_MODULE/README.md distinguishes each assigned module. Both students must personally demonstrate their operations, explain the request-validation-database-audit flow, and review the evidence. Automated assistance is recorded honestly and is not evidence of individual classroom participation.

The final scope and remaining operational features are in PROJECT_SCOPE.md. No live database, real JWT secret, node_modules or repository metadata belongs in a submitted ZIP.
