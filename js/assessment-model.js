(function (root) {
  'use strict';

  const factors = [
    { key: 'accessibility', label: 'Accessibility', weight: 2, levels: ['Internal only', 'Authenticated access', 'Public access'] },
    { key: 'sensitivity', label: 'Data sensitivity', weight: 3, levels: ['Non-sensitive', 'Moderately sensitive', 'Highly sensitive'] },
    { key: 'incidents', label: 'Past incidents', weight: 2, levels: ['No recorded incidents', 'Few minor incidents', 'Multiple major incidents'] },
    { key: 'complexity', label: 'Complexity', weight: 1, levels: ['Simple', 'Moderate', 'Complex'] }
  ];
  const levels = [1, 3, 5];

  function calculateExposure(scores) {
    if (!scores || typeof scores !== 'object' || Array.isArray(scores)) throw new TypeError('Provide factor scores');
    if (Object.keys(scores).some(key => !factors.some(factor => factor.key === key))) throw new TypeError('Unknown score factor');
    const terms = factors.map(factor => {
      const score = scores[factor.key];
      if (!levels.includes(score)) throw new TypeError('Each factor must be scored 1, 3, or 5');
      return { key: factor.key, score, weight: factor.weight, weighted: score * factor.weight };
    });
    return { total: terms.reduce((total, term) => total + term.weighted, 0), terms };
  }

  function rankComponents(components) {
    const ranked = components.map(component => ({ ...component, ...calculateExposure(component.scores) }))
      .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    let rank = 0;
    let previousTotal;
    return ranked.map((component, index) => {
      if (component.total !== previousTotal) rank = index + 1;
      previousTotal = component.total;
      return { ...component, rank };
    });
  }

  function validateComponents(components) {
    if (!Array.isArray(components) || components.length === 0) throw new TypeError('Provide components');
    const ids = components.map(component => component.id);
    if (ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) {
      throw new TypeError('Component IDs must be unique strings');
    }
    for (const component of components) {
      if (!Array.isArray(component.dependsOn) || new Set(component.dependsOn).size !== component.dependsOn.length) {
        throw new TypeError('Provide unique dependencies');
      }
      if (component.dependsOn.some(id => id === component.id || !ids.includes(id))) {
        throw new TypeError('Dependencies must reference another component');
      }
    }
  }

  function dependencyMatrix(components) {
    validateComponents(components);
    return components.map(component => components.map(target => Number(component.dependsOn.includes(target.id))));
  }

  function dependencyEdges(components) {
    validateComponents(components);
    return components.flatMap(component => component.dependsOn.map(target => ({ from: component.id, to: target })));
  }

  function failureImpact(components, failedId) {
    validateComponents(components);
    if (!components.some(component => component.id === failedId)) throw new TypeError('Unknown failed component');
    const direct = components.filter(component => component.dependsOn.includes(failedId)).map(component => component.id);
    const affected = new Set([failedId]);
    const queue = [failedId];
    while (queue.length) {
      const unavailable = queue.shift();
      for (const component of components) {
        if (component.dependsOn.includes(unavailable) && !affected.has(component.id)) {
          affected.add(component.id);
          queue.push(component.id);
        }
      }
    }
    const indirect = components.filter(component => affected.has(component.id) && component.id !== failedId &&
      !direct.includes(component.id)).map(component => component.id);
    return { failed: failedId, direct, indirect };
  }

  const dependencyModels = {
    mubeen: {
      title: 'Shop registration and approval',
      components: [
        { id: 'C1', name: 'Registration form', responsibility: 'Collect and validate a shop application', dependsOn: ['C3'], reason: 'POST /api/shops/register submits the form to the shop API.' },
        { id: 'C2', name: 'Public directory', responsibility: 'Search and display active shops', dependsOn: ['C3'], reason: 'GET /api/shops/public supplies the searchable records.' },
        { id: 'C3', name: 'Shop API', responsibility: 'Register, approve and retrieve shops', dependsOn: ['C4', 'C5', 'C6'], reason: 'Protected operations need authentication. Writes need an audit row and SQLite transaction.' },
        { id: 'C4', name: 'Authentication middleware', responsibility: 'Verify JWT and active user role', dependsOn: ['C6'], reason: 'Every protected request reloads the account from SQLite.' },
        { id: 'C5', name: 'Audit writer', responsibility: 'Append a hash-linked event', dependsOn: ['C6'], reason: 'The writer reads the last hash and appends a row in SQLite.' },
        { id: 'C6', name: 'SQLite database', responsibility: 'Persist users, shops and audit records', dependsOn: [], reason: 'Terminal data component in this application-level model.' }
      ],
      failures: [
        { id: 'C6', effect: 'Application submission, directory retrieval, protected account checks, and audited approvals fail. Static HTML and CSS can still be served. A write returns a generic error and its transaction rolls back.', strategy: 'Keep timestamped backups, test restoration in a disposable database, monitor database errors, and return safe retry feedback. Restore service before accepting new writes.' },
        { id: 'C5', effect: 'Registration and approval writes roll back when audit insertion fails. Directory reads and existing session checks can still operate if SQLite remains healthy.', strategy: 'Preserve atomic writes, report a generic failure, and repair the audit write path before retrying. Do not accept an unaudited approval.' }
      ],
      reflection: 'Mapping the registration path shows that a failed audit write must also cancel the shop change. Separating read and write consequences prevents a dependency arrow from being interpreted as an automatic shutdown of every feature.'
    },
    ahmad: {
      title: 'Digital Khata',
      components: [
        { id: 'C1', name: 'Khata page', responsibility: 'Create customers and credit or payment entries', dependsOn: ['C3', 'C4'], reason: 'The page guard verifies the account, then the page loads customers and entries from the khata API.' },
        { id: 'C2', name: 'Khata dashboard summary', responsibility: 'Display the owner’s customer and balance totals', dependsOn: ['C3', 'C4'], reason: 'The guard verifies the account and GET /api/khata/customers?view=summary computes totals.' },
        { id: 'C3', name: 'Khata API', responsibility: 'Validate tenant-scoped reads and append entries', dependsOn: ['C4', 'C5', 'C6'], reason: 'Requests need the verified owner. Writes need an audit row, and all balances use SQLite queries.' },
        { id: 'C4', name: 'Authentication middleware', responsibility: 'Load the active owner and shop identity', dependsOn: ['C6'], reason: 'JWT verification is followed by a current account lookup.' },
        { id: 'C5', name: 'Audit writer', responsibility: 'Record ledger writes and phone reveals', dependsOn: ['C6'], reason: 'Audit hashes and events are stored in SQLite.' },
        { id: 'C6', name: 'SQLite database', responsibility: 'Store customers, immutable entries and audit records', dependsOn: [], reason: 'Terminal data component in this application-level model.' }
      ],
      failures: [
        { id: 'C6', effect: 'Customer lists, running balances, dashboard totals, and authenticated access fail. Static navigation can still load, but the interface must show a failure instead of sample financial data.', strategy: 'Back up the database, test restore and ledger integrity, and display safe retry feedback. Do not present cached financial data as a successful live response.' },
        { id: 'C4', effect: 'Khata reads and writes and the two protected interfaces deny access. The public shop directory can continue because it does not require an owner login.', strategy: 'Fail closed on authentication errors, keep public routes available, and repair account verification before permitting protected requests.' }
      ],
      reflection: 'The khata graph makes SQLite and account verification visible as shared dependencies of reads and writes. Following reverse paths identifies affected screens while the transaction boundary protects the integrity of financial changes.'
    }
  };

  const riskComponents = [
    { id: 'authentication', name: 'Authentication API', scores: { accessibility: 5, sensitivity: 5, incidents: 1, complexity: 3 }, rationale: 'Public sign-in handles passwords and signed sessions with validation, lockout, and role checks.' },
    { id: 'registration', name: 'Shop registration and approval', scores: { accessibility: 5, sensitivity: 5, incidents: 1, complexity: 3 }, rationale: 'Public registration accepts owner contact details and passwords. Approval joins account and shop state in a transaction.' },
    { id: 'directory', name: 'Public shop directory', scores: { accessibility: 5, sensitivity: 1, incidents: 1, complexity: 1 }, rationale: 'Public readers receive active shop descriptions and addresses intended for publication.' },
    { id: 'khata', name: 'Digital Khata API', scores: { accessibility: 3, sensitivity: 5, incidents: 1, complexity: 3 }, rationale: 'Authenticated owners handle private customer balances, immutable entries and audited phone reveals.' },
    { id: 'inventory', name: 'Inventory management', scores: { accessibility: 3, sensitivity: 3, incidents: 1, complexity: 3 }, rationale: 'Owner access handles business stock and prices with validated updates.' },
    { id: 'orders', name: 'Order processing', scores: { accessibility: 5, sensitivity: 3, incidents: 1, complexity: 5 }, rationale: 'Public checkout and private owner fulfillment combine customer details, stock reservation and a controlled lifecycle.' },
    { id: 'audit', name: 'Platform audit API', scores: { accessibility: 3, sensitivity: 5, incidents: 1, complexity: 3 }, rationale: 'Authenticated administrators inspect protected event records and verify the SHA-256 chain.' },
    { id: 'database', name: 'SQLite database', scores: { accessibility: 1, sensitivity: 5, incidents: 1, complexity: 3 }, rationale: 'Only the local backend opens the database. It contains password hashes, contact details and financial records.' }
  ];

  const api = { factors, levels, calculateExposure, rankComponents, dependencyMatrix, dependencyEdges, failureImpact,
    dependencyModels, riskComponents };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DS_ASSESSMENT = api;
})(typeof window === 'undefined' ? globalThis : window);
