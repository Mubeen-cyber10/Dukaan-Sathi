# Final project scope

Dukaan Saathi is one integrated local business application for Pakistani shops. The final implementation retains the existing HTML, CSS, JavaScript, Express and SQLite architecture. The September proposal describes a larger product. This document records the scope delivered for the course.

## Implemented workflows

- Public visitors browse approved shops, open a shop catalog, build a cart, place a Cash on Delivery order, and track status using an unguessable receipt.
- Shop owners register an application, wait for admin approval, manage only their own inventory and orders, record customers and append-only credit/payment entries, view reports, and submit support cases.
- Platform admins approve/reject/suspend shops, maintain illustrative subscription settings and assignments, resolve support cases, inspect privacy-filtered audit metadata, verify the stored audit chain, and use the dependency/WSES assessment.
- Login uses server-verified bcrypt passwords and signed HS256 JWTs. A database session allows logout and suspension to revoke access before the token expires.

## Scope decisions

The semester implementation has two authenticated roles, owner and admin. Public visitors use receipt-based order tracking without an account. Manager, cashier, rider, moderator and supplier accounts remain roadmap items. Customer self-service ledger access, automated password-reset delivery and MFA enrollment are also future work. A visitor cannot retrieve private Khata balances with an order receipt.

Subscription prices and quotas are administrative configuration for demonstration. Billing, payment collection and enforcement of paid entitlements are outside the implemented workflow. There is no card or gateway payment flow. The document selector is optional browser screening and does not upload or retain a document. It is not used as identity verification.

SQLite replaces the originally proposed PostgreSQL/Redis services for a reproducible local classroom deployment. The application uses bound statements, tenant filters, foreign keys, transactions and append-only triggers. It does not claim PostgreSQL row-level security or encrypted database storage. Hosted use needs HTTPS, protected filesystem access, a persistent writable database volume and operational backup practices.

The original idea document is preserved. These decisions replace its broader implementation promises for the final demonstration and make the submitted claims match the code.

## Member responsibilities

Muhammad Mubeen (23F-3055) is assigned shop registration, approval and directory integration. Ahmad Abdullah (23F-3027) is assigned the complementary directory experience and Digital Khata. The later backend activity expanded Ahmad's work from browsing to the private ledger. Shared authentication, inventory/order integration and final verification support both modules.

The final corrections and automated checks were AI-assisted. Assigned responsibility does not establish that either student personally performed a test or wrote a particular correction. Both students must run the member demonstration and explain the code themselves.
