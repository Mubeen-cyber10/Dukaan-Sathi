# Dependency mapping and failure analysis

Ahmad Abdullah 23F-3027

Project Dukaan Saathi

Selected module Digital Khata

This individual analysis covers the selected module within the integrated application. Component labels are local to this analysis. Each arrow describes a direct runtime requirement of at least one operation. A dependency may affect writes while reads continue. Infrastructure below SQLite, including disk and operating system, is outside this six-component application model.

## Components and direct dependencies

| Symbol | Component | Responsibility | Directly depends on | Reason |
| --- | --- | --- | --- | --- |
| C1 | Khata page | Create customers and credit or payment entries | C3, C4 | The page guard verifies the account, then the page loads customers and entries from the khata API. |
| C2 | Khata dashboard summary | Display the owner’s customer and balance totals | C3, C4 | The guard verifies the account and GET /api/khata/customers?view=summary computes totals. |
| C3 | Khata API | Validate tenant-scoped reads and append entries | C4, C5, C6 | Requests need the verified owner. Writes need an audit row, and all balances use SQLite queries. |
| C4 | Authentication middleware | Load the active owner and shop identity | C6 | JWT verification is followed by a current account lookup. |
| C5 | Audit writer | Record ledger writes and phone reveals | C6 | Audit hashes and events are stored in SQLite. |
| C6 | SQLite database | Store customers, immutable entries and audit records | None | Terminal data component in this application-level model. |

## Dependency matrix

Rows depend on columns. A 1 records a direct requirement. Diagonal entries are 0. Indirect dependencies are calculated by following paths and are excluded from this matrix.

| Row / Column | C1 | C2 | C3 | C4 | C5 | C6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | 0 | 0 | 1 | 1 | 0 | 0 |
| C2 | 0 | 0 | 1 | 1 | 0 | 0 |
| C3 | 0 | 0 | 0 | 1 | 1 | 1 |
| C4 | 0 | 0 | 0 | 0 | 0 | 1 |
| C5 | 0 | 0 | 0 | 0 | 0 | 1 |
| C6 | 0 | 0 | 0 | 0 | 0 | 0 |

## Dependency graph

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

The interactive diagram and matrix on admin-assessment.html are generated from the same component model in js/assessment-model.js.

## Failure scenario 1

Failed component C6 SQLite database.

Direct dependents C3, C4, C5.

Additional indirect dependents C1, C2.

Customer lists, running balances, dashboard totals, and authenticated access fail. Static navigation can still load, but the interface must show a failure instead of sample financial data.

Handling strategy. Back up the database, test restore and ledger integrity, and display safe retry feedback. Do not present cached financial data as a successful live response.

## Failure scenario 2

Failed component C4 Authentication middleware.

Direct dependents C1, C2, C3.

Additional indirect dependents None.

Khata reads and writes and the two protected interfaces deny access. The public shop directory can continue because it does not require an owner login.

Handling strategy. Fail closed on authentication errors, keep public routes available, and repair account verification before permitting protected requests.

## Critical component

C6 SQLite is the critical persistence dependency. Direct dependents are C3, C4, C5. Additional indirect dependents are C1, C2. A loss of database availability blocks durable operations and account status checks. Static assets remain available while API responses fail safely.

## Reflection

The khata graph makes SQLite and account verification visible as shared dependencies of reads and writes. Following reverse paths identifies affected screens while the transaction boundary protects the integrity of financial changes.

## Verification and demonstration

Open admin-assessment.html as an admin and select this module. Compare each matrix 1 with the arrow list. Select each failure component to inspect direct and indirect effects. The assessment tests verify square matrices, zero diagonals, graph equivalence, reverse dependency closure, invalid references, and cycle termination. These calculations model availability consequences. Actual failure tests and their observed results belong to the integrated final test evidence.
