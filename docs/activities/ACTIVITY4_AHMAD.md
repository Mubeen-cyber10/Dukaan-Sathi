# Individual Analysis - Ahmad Abdullah (23F-3027)

**Project:** Dukaan Saathi

**Selected module:** Digital Khata

This is a six-component, application-level model of the selected module inside the same integrated project. Component symbols C1-C6 are local to this member's analysis and keep the same order in its tables, matrix, and graph. Operating system, disk, network, web hosting, bcrypt, and other implementation details are outside this simplified component boundary.

## 1. System components and responsibilities

| Symbol | Component | Main responsibility |
| --- | --- | --- |
| C1 | Khata page | Create customers and credit or payment entries |
| C2 | Khata dashboard summary | Display the owner’s customer and balance totals |
| C3 | Khata API | Validate tenant-scoped reads and append entries |
| C4 | Authentication middleware | Load the active owner and shop identity |
| C5 | Audit writer | Record ledger writes and phone reveals |
| C6 | SQLite database | Store customers, immutable entries and audit records |

## 2. Direct dependency table

| Component | Directly depends on | Reason |
| --- | --- | --- |
| C1 | C3, C4 | The page guard verifies the account, then the page loads customers and entries from the khata API. |
| C2 | C3, C4 | The guard verifies the account and GET /api/khata/customers?view=summary computes totals. |
| C3 | C4, C5, C6 | Requests need the verified owner. Writes need an audit row, and all balances use SQLite queries. |
| C4 | C6 | JWT verification is followed by a current account lookup. |
| C5 | C6 | Audit hashes and events are stored in SQLite. |
| C6 | None | Terminal data component in this application-level model. |

**Operation-level interpretation:** An arrow records a direct requirement of at least one operation, not a promise that every operation needs every listed dependency. Public registration and directory reads do not need owner/admin authentication; protected shop actions do. Audit writing is required for audited mutations/reveals, while ordinary successful directory and ledger-list reads do not append an audit event. Authentication also checks current session revocation/expiry in SQLite.

**Authentication boundary:** C4 models requireAuth identity/session verification and the guarded GET /api/auth/me check. Endpoint-specific requireRole authorization and its denied-operation audit are included in C3. Login/logout auditing is outside this C4 boundary. These are logical responsibilities, not exclusive whole-file groupings.

**C6 boundary:** None means no dependency on another component inside this model. SQLite still depends on functioning storage and an operating system in the real deployment. A frontend calls the API rather than opening SQLite directly, so its database dependency is indirect.

## 3. Completed dependency matrix

Rows are the dependent components; columns are the components they require. A 1 means a direct dependency. All diagonal cells are 0; transitive dependencies are excluded.

| Row / column | C1 | C2 | C3 | C4 | C5 | C6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | 0 | 0 | 1 | 1 | 0 | 0 |
| C2 | 0 | 0 | 1 | 1 | 0 | 0 |
| C3 | 0 | 0 | 0 | 1 | 1 | 1 |
| C4 | 0 | 0 | 0 | 0 | 0 | 1 |
| C5 | 0 | 0 | 0 | 0 | 0 | 1 |
| C6 | 0 | 0 | 0 | 0 | 0 | 0 |

## 4. Two component-failure scenarios

### Failure scenario 1 - C6 SQLite database

**Direct dependents:** C3, C4, C5.

**Additional indirect candidates from graph paths:** C1, C2.

**Disrupted or degraded functions:** Customer lists, running balances, dashboard totals, and authenticated access fail. Static navigation can still load, but the interface must show a failure instead of sample financial data.

**Scope of the outage:** This scenario assumes an already running server loses usable database access. Static files may still be served, but live data-dependent requests fail. A database failure during startup can also prevent the application server from starting. A thrown database error is returned as a generic failure rather than as successful sample data.

### Failure scenario 2 - C4 Authentication middleware

**Direct dependents:** C1, C2, C3.

**Additional indirect candidates from graph paths:** None.

**Disrupted or degraded functions:** Khata reads and writes and the two protected interfaces deny access. The public shop directory can continue because it does not require an owner login.

**Why no additional indirect components are listed:** C1, C2, and C3 already have direct edges to C4; they are counted once as direct dependents. C5 and C6 are downstream dependencies, so a C4 failure does not propagate backwards into their availability. Public directory functionality lies outside this Khata model and can continue if its own dependencies remain healthy.

## 5. Critical component

**Selected component:** C6 SQLite database.

C6 has three direct dependents: C3 Khata API, C4 Authentication middleware, and C5 Audit writer. C1 and C2 also reach it indirectly. C4 also has three direct dependents in this model, so direct-dependency count alone is a tie. C6 is prioritized because it holds both financial records and current account/session state and is required by every dynamic path in this scoped model; C4 remains a separate security-critical dependency.

A failed component is not counted as its own dependent. The failure affects availability, while the stored financial/audit data also makes recovery integrity and access control important.

## 6. Proposed failure-handling strategy

**Selected failure:** C4 Authentication middleware cannot reliably verify accounts or sessions.

**Proposed strategy:** Fail closed for protected Khata routes; give safe sign-in/retry feedback; keep independent public reads available; investigate the account/session lookup or verification failure; and restore verified authorization before reopening protected access. Never bypass signature, active-account, role, session, or shop-ownership checks as a workaround.

**How it reduces impact:** Private balances, customer contacts, and ledger writes remain protected while the verification service is unreliable. A restricted outage is preferable to assigning an unverified request another shop's identity.

**What can continue:** With the database, public shop API, and server healthy, unauthenticated directory reads and static public pages can continue. C1, C2, and protected C3 operations remain unavailable. C5 and C6 are not themselves disabled merely because an upstream caller cannot authenticate.

**Current support versus proposed operations:** server/middleware/auth.js validates JWT signatures and current account/session state; js/guard.js prevents an unverified protected interface from being displayed. Generic error handling already avoids exposing internal errors. Monitoring, incident alerts, and the operational repair procedure are proposed measures, not an implemented redundant authentication service.

## 7. Dependency graph

Each arrow points from a dependent component to the component it requires, matching a 1 in the corresponding matrix row and column. Failure analysis follows incoming arrows in reverse to find callers affected by a failed dependency.

```mermaid
flowchart LR
  C1["C1 Khata page"]
  C2["C2 Khata dashboard summary"]
  C3["C3 Khata API"]
  C4["C4 Authentication middleware"]
  C5["C5 Audit writer"]
  C6["C6 SQLite database"]
  C1 --> C3
  C1 --> C4
  C2 --> C3
  C2 --> C4
  C3 --> C4
  C3 --> C5
  C3 --> C6
  C4 --> C6
  C5 --> C6
```

**Text version for Markdown viewers without Mermaid support:**

```text
C1 Khata page -> C3, C4
C2 Khata dashboard summary -> C3, C4
C3 Khata API -> C4, C5, C6
C4 Authentication middleware -> C6
C5 Audit writer -> C6
C6 SQLite database -> None
```

## Final reflection

The khata graph makes SQLite and account verification visible as shared dependencies of reads and writes. Following reverse paths identifies affected screens while the transaction boundary protects the integrity of financial changes.

## Code basis

| Component | Current project files |
| --- | --- |
| C1 | `app-khata.html`; `js/guard.js`; `js/module-khata.js` |
| C2 | `app-dashboard.html`; `js/guard.js`; `server/routes/khata.js (dashboardSummary)` |
| C3 | `server/routes/khata.js` |
| C4 | `server/middleware/auth.js (requireAuth)`; `server/routes/auth.js (GET /me)` |
| C5 | `server/audit.js` |
| C6 | `server/db.js`; `db/schema.sql`; `db/session.sql` |
