# Dependency mapping and failure analysis

Muhammad Mubeen 23F-3055

Project Dukaan Saathi

Selected module Shop registration and approval

This individual analysis covers the selected module within the integrated application. Component labels are local to this analysis. Each arrow describes a direct runtime requirement of at least one operation. A dependency may affect writes while reads continue. Infrastructure below SQLite, including disk and operating system, is outside this six-component application model.

## Components and direct dependencies

| Symbol | Component | Responsibility | Directly depends on | Reason |
| --- | --- | --- | --- | --- |
| C1 | Registration form | Collect and validate a shop application | C3 | POST /api/shops/register submits the form to the shop API. |
| C2 | Public directory | Search and display active shops | C3 | GET /api/shops/public supplies the searchable records. |
| C3 | Shop API | Register, approve and retrieve shops | C4, C5, C6 | Protected operations need authentication. Writes need an audit row and SQLite transaction. |
| C4 | Authentication middleware | Verify JWT and active user role | C6 | Every protected request reloads the account from SQLite. |
| C5 | Audit writer | Append a hash-linked event | C6 | The writer reads the last hash and appends a row in SQLite. |
| C6 | SQLite database | Persist users, shops and audit records | None | Terminal data component in this application-level model. |

## Dependency matrix

Rows depend on columns. A 1 records a direct requirement. Diagonal entries are 0. Indirect dependencies are calculated by following paths and are excluded from this matrix.

| Row / Column | C1 | C2 | C3 | C4 | C5 | C6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | 0 | 0 | 1 | 0 | 0 | 0 |
| C2 | 0 | 0 | 1 | 0 | 0 | 0 |
| C3 | 0 | 0 | 0 | 1 | 1 | 1 |
| C4 | 0 | 0 | 0 | 0 | 0 | 1 |
| C5 | 0 | 0 | 0 | 0 | 0 | 1 |
| C6 | 0 | 0 | 0 | 0 | 0 | 0 |

## Dependency graph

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

The interactive diagram and matrix on admin-assessment.html are generated from the same component model in js/assessment-model.js.

## Failure scenario 1

Failed component C6 SQLite database.

Direct dependents C3, C4, C5.

Additional indirect dependents C1, C2.

Application submission, directory retrieval, protected account checks, and audited approvals fail. Static HTML and CSS can still be served. A write returns a generic error and its transaction rolls back.

Handling strategy. Keep timestamped backups, test restoration in a disposable database, monitor database errors, and return safe retry feedback. Restore service before accepting new writes.

## Failure scenario 2

Failed component C5 Audit writer.

Direct dependents C3.

Additional indirect dependents C1, C2.

Registration and approval writes roll back when audit insertion fails. Directory reads and existing session checks can still operate if SQLite remains healthy.

Handling strategy. Preserve atomic writes, report a generic failure, and repair the audit write path before retrying. Do not accept an unaudited approval.

## Critical component

C6 SQLite is the critical persistence dependency. Direct dependents are C3, C4, C5. Additional indirect dependents are C1, C2. A loss of database availability blocks durable operations and account status checks. Static assets remain available while API responses fail safely.

## Reflection

Mapping the registration path shows that a failed audit write must also cancel the shop change. Separating read and write consequences prevents a dependency arrow from being interpreted as an automatic shutdown of every feature.

## Verification and demonstration

Open admin-assessment.html as an admin and select this module. Compare each matrix 1 with the arrow list. Select each failure component to inspect direct and indirect effects. The assessment tests verify square matrices, zero diagonals, graph equivalence, reverse dependency closure, invalid references, and cycle termination. These calculations model availability consequences. Actual failure tests and their observed results belong to the integrated final test evidence.
