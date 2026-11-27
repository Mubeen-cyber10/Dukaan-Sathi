const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  calculateExposure, rankComponents, dependencyMatrix, dependencyEdges,
  failureImpact, dependencyModels, riskComponents
} = require('../js/assessment-model');

test('WSES reproduces the instructor examples 40, 24 and 8', () => {
  for (const [factor, expected] of [[5, 40], [3, 24], [1, 8]]) {
    const result = calculateExposure({ accessibility: factor, sensitivity: factor, incidents: factor, complexity: factor });
    assert.equal(result.total, expected);
    assert.deepEqual(result.terms.map(term => term.weight), [2, 3, 2, 1]);
  }
});

test('WSES applies each factor weight independently', () => {
  const result = calculateExposure({ accessibility: 5, sensitivity: 3, incidents: 1, complexity: 3 });
  assert.equal(result.total, 24);
  assert.deepEqual(result.terms.map(term => term.weighted), [10, 9, 2, 3]);
});

test('WSES rejects unsupported, missing, coerced and unknown factor values', () => {
  const valid = { accessibility: 1, sensitivity: 1, incidents: 1, complexity: 1 };
  for (const input of [null, [], {}, { ...valid, incidents: 8 }, { ...valid, complexity: '3' },
    { ...valid, accessibility: NaN }, { ...valid, extra: 5 }]) {
    assert.throws(() => calculateExposure(input), TypeError);
  }
});

test('WSES ranks descending and gives equal totals the same competition rank', () => {
  const components = [
    { id: 'a', scores: { accessibility: 1, sensitivity: 1, incidents: 1, complexity: 1 } },
    { id: 'b', scores: { accessibility: 5, sensitivity: 5, incidents: 5, complexity: 5 } },
    { id: 'c', scores: { accessibility: 5, sensitivity: 5, incidents: 5, complexity: 5 } }
  ];
  const ranked = rankComponents(components);
  assert.deepEqual(ranked.map(component => [component.id, component.total, component.rank]), [
    ['b', 40, 1], ['c', 40, 1], ['a', 8, 3]
  ]);
  components[0].scores = { accessibility: 5, sensitivity: 5, incidents: 5, complexity: 5 };
  assert.deepEqual(rankComponents(components).map(component => component.rank), [1, 1, 1]);
});

test('Initial project WSES scores are bounded and do not invent past incidents', () => {
  const ranked = rankComponents(riskComponents);
  assert.equal(ranked[0].total, 30);
  assert.deepEqual(ranked.filter(component => component.rank === 1).map(component => component.id),
    ['authentication', 'registration']);
  for (const component of ranked) {
    assert.ok(component.total >= 8 && component.total <= 40);
    assert.equal(component.scores.incidents, 1);
    assert.ok(component.rationale.length > 0);
  }
});

test('Both individual dependency models have matching matrix and graph edges', () => {
  for (const assessment of Object.values(dependencyModels)) {
    const { components } = assessment;
    assert.equal(components.length, 6);
    const matrix = dependencyMatrix(components);
    const edges = dependencyEdges(components);
    const edgeKeys = edges.map(edge => edge.from + '>' + edge.to);
    assert.equal(new Set(edgeKeys).size, edges.length);
    matrix.forEach((row, source) => {
      assert.equal(row.length, components.length);
      assert.equal(row[source], 0);
      row.forEach((value, target) => {
        assert.equal(value, Number(edgeKeys.includes(components[source].id + '>' + components[target].id)));
      });
    });
  }
});

test('Registration database and audit failures distinguish direct and indirect effects', () => {
  const components = dependencyModels.mubeen.components;
  assert.deepEqual(failureImpact(components, 'C6'), {
    failed: 'C6', direct: ['C3', 'C4', 'C5'], indirect: ['C1', 'C2']
  });
  assert.deepEqual(failureImpact(components, 'C5'), {
    failed: 'C5', direct: ['C3'], indirect: ['C1', 'C2']
  });
});

test('Khata account verification failure reaches both guarded interfaces', () => {
  assert.deepEqual(failureImpact(dependencyModels.ahmad.components, 'C4'), {
    failed: 'C4', direct: ['C1', 'C2', 'C3'], indirect: []
  });
});

test('Dependency validation rejects invalid references and diagonal dependencies', () => {
  for (const components of [[], [{ id: 'C1', dependsOn: ['C1'] }],
    [{ id: 'C1', dependsOn: ['C2'] }], [{ id: 'C1', dependsOn: [] }, { id: 'C1', dependsOn: [] }],
    [{ id: 'C1', dependsOn: ['C2', 'C2'] }, { id: 'C2', dependsOn: [] }]]) {
    assert.throws(() => dependencyMatrix(components), TypeError);
    assert.throws(() => dependencyEdges(components), TypeError);
  }
  assert.throws(() => failureImpact(dependencyModels.mubeen.components, 'unknown'), TypeError);
});

test('Cascading failure traversal terminates for cycles and excludes the failed node', () => {
  const components = [
    { id: 'A', dependsOn: ['B'] },
    { id: 'B', dependsOn: ['A'] },
    { id: 'C', dependsOn: ['A'] },
    { id: 'D', dependsOn: ['C'] }
  ];
  assert.deepEqual(failureImpact(components, 'A'), { failed: 'A', direct: ['B', 'C'], indirect: ['D'] });
});
