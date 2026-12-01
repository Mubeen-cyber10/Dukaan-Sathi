# Individual Analysis - Muhammad Mubeen (23F-3055)

**Project:** Dukaan Saathi

**Selected module:** Shop registration and approval

This is a six-component, application-level model of the selected module inside the same integrated project. Component symbols C1-C6 are local to this member's analysis and keep the same order in its tables, matrix, and graph. Operating system, disk, network, web hosting, bcrypt, and other implementation details are outside this simplified component boundary.

## 1. System components and responsibilities

| Symbol | Component | Main responsibility |
| --- | --- | --- |
| C1 | Registration form | Collect and validate a shop application |
| C2 | Public directory | Search and display active shops |
| C3 | Shop API | Register, approve and retrieve shops |
| C4 | Authentication middleware | Verify JWT and active user role |
| C5 | Audit writer | Append a hash-linked event |
| C6 | SQLite database | Persist users, shops and audit records |

## 2. Direct dependency table

| Component | Directly depends on | Reason |
| --- | --- | --- |
| C1 | C3 | POST /api/shops/register submits the form to the shop API. |
| C2 | C3 | GET /api/shops/public supplies the searchable records. |
| C3 | C4, C5, C6 | Protected operations need authentication. Writes need an audit row and SQLite transaction. |
| C4 | C6 | Every protected request reloads the account from SQLite. |
| C5 | C6 | The writer reads the last hash and appends a row in SQLite. |
| C6 | None | Terminal data component in this application-level model. |

**Operation-level interpretation:** An arrow records a direct requirement of at least one operation, not a promise that every operation needs every listed dependency. Public registration and directory reads do not need owner/admin authentication; protected shop actions do. Audit writing is required for audited mutations/reveals, while ordinary successful directory and ledger-list reads do not append an audit event. Authentication also checks current session revocation/expiry in SQLite.

**Authentication boundary:** C4 models requireAuth identity/session verification and the guarded GET /api/auth/me check. Endpoint-specific requireRole authorization and its denied-operation audit are included in C3. Login/logout auditing is outside this C4 boundary. These are logical responsibilities, not exclusive whole-file groupings.

**Registration boundary:** C1 models the public new-application workflow, which needs no signed-in session. The optional signed-in restoration of an existing application card is outside this primary-flow model.

**C6 boundary:** None means no dependency on another component inside this model. SQLite still depends on functioning storage and an operating system in the real deployment. A frontend calls the API rather than opening SQLite directly, so its database dependency is indirect.

## 3. Completed dependency matrix

Rows are the dependent components; columns are the components they require. A 1 means a direct dependency. All diagonal cells are 0; transitive dependencies are excluded.

| Row / column | C1 | C2 | C3 | C4 | C5 | C6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | 0 | 0 | 1 | 0 | 0 | 0 |
| C2 | 0 | 0 | 1 | 0 | 0 | 0 |
| C3 | 0 | 0 | 0 | 1 | 1 | 1 |
| C4 | 0 | 0 | 0 | 0 | 0 | 1 |
| C5 | 0 | 0 | 0 | 0 | 0 | 1 |
| C6 | 0 | 0 | 0 | 0 | 0 | 0 |

## 4. Two component-failure scenarios

### Failure scenario 1 - C6 SQLite database

**Direct dependents:** C3, C4, C5.

**Additional indirect candidates from graph paths:** C1, C2.

**Disrupted or degraded functions:** Application submission, directory retrieval, protected account checks, and audited approvals fail. Static HTML and CSS can still be served. A write returns a generic error and its transaction rolls back.

**Scope of the outage:** This scenario assumes an already running server loses usable database access. Static files may still be served, but live data-dependent requests fail. A database failure during startup can also prevent the application server from starting. A thrown database error is returned as a generic failure rather than as successful sample data.

### Failure scenario 2 - C5 Audit writer

**Direct dependents:** C3.

**Additional indirect candidates from graph paths:** C1, C2.

**Actual disrupted functions:** Registration and approval/status-change writes require an audit insertion. If it fails inside their transaction, the entire write rolls back; the application/account status change is not committed. C1 therefore cannot complete a new application.

**Functions that can continue:** C2 reaches C5 in the coarse graph through C3, but its public directory read does not call the audit writer. It can continue when SQLite and the read endpoint are healthy. Successful account/session verification can also continue; login/logout and denied operations themselves use auditing and may fail. The reachability result therefore identifies paths to inspect rather than proving that all reachable screens shut down.

## 5. Critical component

**Selected component:** C6 SQLite database.

C6 has three direct dependents: C3 Shop API, C4 Authentication middleware, and C5 Audit writer. C1 and C2 also reach C6 indirectly. It is both the central persistence dependency and the source of current account/session state, so losing it affects public retrieval, registration, and protected approval together.

A failed component is not counted as its own dependent. The failure affects availability, while the stored financial/audit data also makes recovery integrity and access control important.

## 6. Proposed failure-handling strategy

**Selected failure:** C6 SQLite database becomes unavailable.

**Proposed strategy:** Keep timestamped backups in a separately protected location, monitor database errors, stop accepting writes during recovery, and restore a verified backup to a replacement database file. Check SQLite integrity, foreign keys, and the audit chain before restarting writes.

**How it reduces impact:** A known recovery copy reduces permanent data loss and recovery time. Atomic transactions prevent a partially completed application or approval from being reported as successful. Backup frequency defines the possible data-loss window; a backup is not automatic failover or a guarantee that the latest write is recoverable.

**What can continue:** If the Express process is already running and static files remain healthy, public HTML/CSS/JavaScript and informational pages can still load. Live directory data, registration, and protected actions remain unavailable until database recovery.

**Current support versus proposed operations:** db/backup.js creates timestamped backups; scripts/prepare-database.js verifies the packaged seed dump's restoration, foreign keys, and audit chain. This supports the proposal but does not establish a production disaster-recovery drill, off-device backup storage, continuous monitoring, or automatic failover.

## 7. Dependency graph

Each arrow points from a dependent component to the component it requires, matching a 1 in the corresponding matrix row and column. Failure analysis follows incoming arrows in reverse to find callers affected by a failed dependency.

```mermaid
flowchart LR
  C1["C1 Registration form"]
  C2["C2 Public directory"]
  C3["C3 Shop API"]
  C4["C4 Authentication middleware"]
  C5["C5 Audit writer"]
  C6["C6 SQLite database"]
  C1 --> C3
  C2 --> C3
  C3 --> C4
  C3 --> C5
  C3 --> C6
  C4 --> C6
  C5 --> C6
```

**Text version for Markdown viewers without Mermaid support:**

```text
C1 Registration form -> C3
C2 Public directory -> C3
C3 Shop API -> C4, C5, C6
C4 Authentication middleware -> C6
C5 Audit writer -> C6
C6 SQLite database -> None
```

## Final reflection

Mapping the registration path shows that a failed audit write must also cancel the shop change. Separating read and write consequences prevents a dependency arrow from being interpreted as an automatic shutdown of every feature.

## Code basis

| Component | Current project files |
| --- | --- |
| C1 | `register-shop.html`; `js/module-register-shop.js` |
| C2 | `browse-shops.html`; `js/module-browse-shops.js` |
| C3 | `server/routes/shops.js (shopRoutes and adminShopRoutes)` |
| C4 | `server/middleware/auth.js (requireAuth)`; `server/routes/auth.js (GET /me)` |
| C5 | `server/audit.js` |
| C6 | `server/db.js`; `db/schema.sql`; `db/session.sql` |
