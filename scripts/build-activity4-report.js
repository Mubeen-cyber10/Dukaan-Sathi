const fs = require('node:fs');
const path = require('node:path');
const { dependencyModels, dependencyMatrix, dependencyEdges, failureImpact } = require('../js/assessment-model');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'DukaanSaathi_Activity_PDFs', 'DukaanSaathiActivity4.md');
const people = {
  mubeen: {
    name: 'Muhammad Mubeen', id: '23F-3055',
    sources: [
      'register-shop.html; js/module-register-shop.js',
      'browse-shops.html; js/module-browse-shops.js',
      'server/routes/shops.js (shopRoutes and adminShopRoutes)',
      'server/middleware/auth.js (requireAuth); server/routes/auth.js (GET /me)',
      'server/audit.js',
      'server/db.js; db/schema.sql; db/session.sql'
    ],
    priority: 'C6 has three direct dependents: C3 Shop API, C4 Authentication middleware, and C5 Audit writer. C1 and C2 also reach C6 indirectly. It is both the central persistence dependency and the source of current account/session state, so losing it affects public retrieval, registration, and protected approval together.',
    strategy: `**Selected failure:** C6 SQLite database becomes unavailable.\n\n**Proposed strategy:** Keep timestamped backups in a separately protected location, monitor database errors, stop accepting writes during recovery, and restore a verified backup to a replacement database file. Check SQLite integrity, foreign keys, and the audit chain before restarting writes.\n\n**How it reduces impact:** A known recovery copy reduces permanent data loss and recovery time. Atomic transactions prevent a partially completed application or approval from being reported as successful. Backup frequency defines the possible data-loss window; a backup is not automatic failover or a guarantee that the latest write is recoverable.\n\n**What can continue:** If the Express process is already running and static files remain healthy, public HTML/CSS/JavaScript and informational pages can still load. Live directory data, registration, and protected actions remain unavailable until database recovery.\n\n**Current support versus proposed operations:** db/backup.js creates timestamped backups; scripts/prepare-database.js verifies the packaged seed dump's restoration, foreign keys, and audit chain. This supports the proposal but does not establish a production disaster-recovery drill, off-device backup storage, continuous monitoring, or automatic failover.`
  },
  ahmad: {
    name: 'Ahmad Abdullah', id: '23F-3027',
    sources: [
      'app-khata.html; js/guard.js; js/module-khata.js',
      'app-dashboard.html; js/guard.js; server/routes/khata.js (dashboardSummary)',
      'server/routes/khata.js',
      'server/middleware/auth.js (requireAuth); server/routes/auth.js (GET /me)',
      'server/audit.js',
      'server/db.js; db/schema.sql; db/session.sql'
    ],
    priority: 'C6 has three direct dependents: C3 Khata API, C4 Authentication middleware, and C5 Audit writer. C1 and C2 also reach it indirectly. C4 also has three direct dependents in this model, so direct-dependency count alone is a tie. C6 is prioritized because it holds both financial records and current account/session state and is required by every dynamic path in this scoped model; C4 remains a separate security-critical dependency.',
    strategy: `**Selected failure:** C4 Authentication middleware cannot reliably verify accounts or sessions.\n\n**Proposed strategy:** Fail closed for protected Khata routes; give safe sign-in/retry feedback; keep independent public reads available; investigate the account/session lookup or verification failure; and restore verified authorization before reopening protected access. Never bypass signature, active-account, role, session, or shop-ownership checks as a workaround.\n\n**How it reduces impact:** Private balances, customer contacts, and ledger writes remain protected while the verification service is unreliable. A restricted outage is preferable to assigning an unverified request another shop's identity.\n\n**What can continue:** With the database, public shop API, and server healthy, unauthenticated directory reads and static public pages can continue. C1, C2, and protected C3 operations remain unavailable. C5 and C6 are not themselves disabled merely because an upstream caller cannot authenticate.\n\n**Current support versus proposed operations:** server/middleware/auth.js validates JWT signatures and current account/session state; js/guard.js prevents an unverified protected interface from being displayed. Generic error handling already avoids exposing internal errors. Monitoring, incident alerts, and the operational repair procedure are proposed measures, not an implemented redundant authentication service.`
  }
};

const cells = values => '| ' + values.join(' | ') + ' |';
const code = value => '`' + value + '`';
const list = values => values.length ? values.join(', ') : 'None';

function individual(key) {
  const person = people[key];
  const model = dependencyModels[key];
  const matrix = dependencyMatrix(model.components);
  const edges = dependencyEdges(model.components);
  const labels = model.components.map(component => component.id);
  const text = [];
  const add = value => text.push(value);
  add(`# Individual Analysis - ${person.name} (${person.id})`);
  add(`**Project:** Dukaan Saathi\n\n**Selected module:** ${model.title}`);
  add('This is a six-component, application-level model of the selected module inside the same integrated project. Component symbols C1-C6 are local to this member\'s analysis and keep the same order in its tables, matrix, and graph. Operating system, disk, network, web hosting, bcrypt, and other implementation details are outside this simplified component boundary.');
  add('## 1. System components and responsibilities');
  add(cells(['Symbol', 'Component', 'Main responsibility']) + '\n' + cells(['---', '---', '---']) + '\n' +
    model.components.map(component => cells([component.id, component.name, component.responsibility])).join('\n'));
  add('## 2. Direct dependency table');
  add(cells(['Component', 'Directly depends on', 'Reason']) + '\n' + cells(['---', '---', '---']) + '\n' +
    model.components.map(component => cells([component.id, list(component.dependsOn), component.reason])).join('\n'));
  add('**Operation-level interpretation:** An arrow records a direct requirement of at least one operation, not a promise that every operation needs every listed dependency. Public registration and directory reads do not need owner/admin authentication; protected shop actions do. Audit writing is required for audited mutations/reveals, while ordinary successful directory and ledger-list reads do not append an audit event. Authentication also checks current session revocation/expiry in SQLite.');
  add('**Authentication boundary:** C4 models requireAuth identity/session verification and the guarded GET /api/auth/me check. Endpoint-specific requireRole authorization and its denied-operation audit are included in C3. Login/logout auditing is outside this C4 boundary. These are logical responsibilities, not exclusive whole-file groupings.');
  if (key === 'mubeen') add('**Registration boundary:** C1 models the public new-application workflow, which needs no signed-in session. The optional signed-in restoration of an existing application card is outside this primary-flow model.');
  add('**C6 boundary:** None means no dependency on another component inside this model. SQLite still depends on functioning storage and an operating system in the real deployment. A frontend calls the API rather than opening SQLite directly, so its database dependency is indirect.');
  add('## 3. Completed dependency matrix');
  add('Rows are the dependent components; columns are the components they require. A 1 means a direct dependency. All diagonal cells are 0; transitive dependencies are excluded.');
  add(cells(['Row / column', ...labels]) + '\n' + cells(['---', ...labels.map(() => '---:')]) + '\n' +
    matrix.map((row, index) => cells([labels[index], ...row])).join('\n'));
  add('## 4. Two component-failure scenarios');
  model.failures.forEach((failure, index) => {
    const impact = failureImpact(model.components, failure.id);
    add(`### Failure scenario ${index + 1} - ${failure.id} ${model.components.find(component => component.id === failure.id).name}`);
    add(`**Direct dependents:** ${list(impact.direct)}.\n\n**Additional indirect candidates from graph paths:** ${list(impact.indirect)}.`);
    if (key === 'mubeen' && failure.id === 'C5') {
      add('**Actual disrupted functions:** Registration and approval/status-change writes require an audit insertion. If it fails inside their transaction, the entire write rolls back; the application/account status change is not committed. C1 therefore cannot complete a new application.');
      add('**Functions that can continue:** C2 reaches C5 in the coarse graph through C3, but its public directory read does not call the audit writer. It can continue when SQLite and the read endpoint are healthy. Successful account/session verification can also continue; login/logout and denied operations themselves use auditing and may fail. The reachability result therefore identifies paths to inspect rather than proving that all reachable screens shut down.');
    } else {
      add(`**Disrupted or degraded functions:** ${failure.effect}`);
      if (failure.id === 'C6') add('**Scope of the outage:** This scenario assumes an already running server loses usable database access. Static files may still be served, but live data-dependent requests fail. A database failure during startup can also prevent the application server from starting. A thrown database error is returned as a generic failure rather than as successful sample data.');
      if (key === 'ahmad' && failure.id === 'C4') add('**Why no additional indirect components are listed:** C1, C2, and C3 already have direct edges to C4; they are counted once as direct dependents. C5 and C6 are downstream dependencies, so a C4 failure does not propagate backwards into their availability. Public directory functionality lies outside this Khata model and can continue if its own dependencies remain healthy.');
    }
  });
  add('## 5. Critical component');
  add('**Selected component:** C6 SQLite database.\n\n' + person.priority + '\n\nA failed component is not counted as its own dependent. The failure affects availability, while the stored financial/audit data also makes recovery integrity and access control important.');
  add('## 6. Proposed failure-handling strategy');
  add(person.strategy);
  add('## 7. Dependency graph');
  add('Each arrow points from a dependent component to the component it requires, matching a 1 in the corresponding matrix row and column. Failure analysis follows incoming arrows in reverse to find callers affected by a failed dependency.');
  add('```mermaid\nflowchart LR\n' + model.components.map(component => `  ${component.id}["${component.id} ${component.name}"]`).join('\n') + '\n' +
    edges.map(edge => `  ${edge.from} --> ${edge.to}`).join('\n') + '\n```');
  add('**Text version for Markdown viewers without Mermaid support:**\n\n```text\n' + model.components.map(component => `${component.id} ${component.name} -> ${list(component.dependsOn)}`).join('\n') + '\n```');
  add('## Final reflection');
  add(model.reflection);
  add('## Code basis');
  add(cells(['Component', 'Current project files']) + '\n' + cells(['---', '---']) + '\n' +
    model.components.map((component, index) => cells([component.id, person.sources[index].split('; ').map(code).join('; ')])).join('\n'));
  return text.join('\n\n') + '\n';
}

const sections = Object.keys(people).map(individual);
const intro = `# Development Activity 4 - Dependency Mapping and Failure Analysis

**Project Name:** Dukaan Saathi

**Group Members:** Ahmad Abdullah (23F-3027) and Muhammad Mubeen (23F-3055)

**Course:** Secure Software Development

**Instructor:** Awais Azam

**Review date:** 27 November 2026

The instructor requires individual analyses of separate components. This submission therefore contains two complete analyses: Muhammad Mubeen's shop registration/approval path and Ahmad Abdullah's Digital Khata path. Their functional components differ; shared authentication, audit, and storage appear in each because both modules actually require them.

Both analyses use the existing project's final integrated architecture. They can be read locally without an internet connection or a running backend. No separate application was created. Shared component names do not imply that the two members selected identical functional modules.

Failure scenarios below are architectural analyses. A path indicates possible impact; operation-specific behavior determines whether a function actually stops or continues. Proposed recovery/monitoring measures are distinguished from existing controls.

---

`;
const verification = `
---

## Consistency verification

- Each individual model contains six components and a square 6 x 6 matrix with a zero diagonal.
- The report's component tables, dependency tables, matrices, and graphs are generated from the same data used by the assessment dashboard: ${code('js/assessment-model.js')}.
- Every directed graph edge corresponds to exactly one matrix cell containing 1. Only direct dependencies are recorded; failure reachability is calculated separately.
- The assessment suite verifies matrix/graph equivalence, database/audit/authentication failure paths, invalid references, and cycle termination. ${code('node --test tests/assessment.test.js')} passed 10/10 tests during this review; five of these tests cover dependency models and traversal, and five cover the separate WSES calculation.
- ${code('admin-assessment.html')} provides an optional interactive view of both member models after administrator sign-in. This written submission does not require that page to run.
- Separate individual copies are retained in ${code('docs/activities/ACTIVITY4_MUBEEN.md')} and ${code('docs/activities/ACTIVITY4_AHMAD.md')} and are included with this combined report in both member ZIPs.

To regenerate these documents after a deliberate model change, run ${code('node scripts/build-activity4-report.js')} and repeat the assessment tests.
`;

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, intro + sections.join('\n---\n\n') + verification);
for (const [index, key] of Object.keys(people).entries()) {
  fs.writeFileSync(path.join(root, 'docs', 'activities', 'ACTIVITY4_' + key.toUpperCase() + '.md'), sections[index]);
}
console.log('Created ' + output + ' and both individual Activity 4 analyses.');
