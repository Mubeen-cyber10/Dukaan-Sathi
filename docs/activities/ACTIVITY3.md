# Activity 3 individual modules and integration

Muhammad Mubeen 23F-3055 is assigned shop registration and approval. The registration form validates owner/shop data, submits an application, returns a Pending status, and shows the submitted result. An admin can approve, reject with a reason, or suspend the account. The public directory retrieves only Active shops.

Ahmad Abdullah 23F-3027 is assigned the complementary browse directory and Digital Khata. The directory supports search, category/city filters, sorting and details. The ledger supports customer creation, credit/payment entry, server-computed balances, persistent timeline retrieval, and an audited ten-second phone reveal. The backend phase expanded the earlier browsing assignment to the ledger module.

Both modules share the existing navigation, theme, API client, JWT middleware, database and audit function. New storefront and order flows connect to the approved directory. Protected links remain role-specific.

The final tests exercise valid submission and retrieval, empty fields, search, invalid input, role denial and cross-shop record access. Registration and Khata DOM integration tests submit to a real temporary server and reload saved records. Real browser checks on 27 November 2026 verified registration validation and Pending feedback, directory search/filter/reset/details, and a persisted Khata entry. The report and three screenshots are in DukaanSaathi_Activity_PDFs/DukaanSaathiActivity3.md and its Activity3_Screenshots/ folder. The Khata DOM test now waits for the post-save customer refresh before closing the simulated page; the complete suite passes 37/37 tests.

These are assigned member modules with AI-assisted review and repairs. Neither independent/simultaneous development nor each member's personal testing is established by the automated or assistant-run evidence. The manual's personal testing requirement is not claimed as completed.

Possible misuse includes a shop owner self-approving, submitting script markup, and retrieving another shop's ledger by changing an identifier. The API rejects those attempts with 403, validation errors, or a scoped 404. Text rendering prevents legacy malicious strings from becoming executable markup.
