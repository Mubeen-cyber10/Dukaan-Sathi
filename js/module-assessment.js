(function () {
  'use strict';

  const model = DS_ASSESSMENT;
  const byId = id => document.getElementById(id);
  let riskComponents = structuredClone(model.riskComponents);
  let currentModel;

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
  }

  function symbols(ids) {
    return ids.length ? ids.join(', ') : 'None';
  }

  function renderFailure() {
    const impact = model.failureImpact(currentModel.components, byId('failed-component').value);
    byId('failure-impact').textContent = 'Direct dependents: ' + symbols(impact.direct) +
      '. Additional indirect dependents: ' + symbols(impact.indirect) +
      '. These are possible effects. Read-only functions may continue when only the write path fails.';
  }

  function svgElement(tag, attributes, text) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (text) element.textContent = text;
    return element;
  }

  function renderGraph(components) {
    const svg = svgElement('svg', { viewBox: '0 0 1000 350', role: 'img', 'aria-label': 'Directed component dependency graph', style: 'width:100%;min-width:850px;color:var(--text);' });
    const defs = svgElement('defs', {});
    const marker = svgElement('marker', { id: 'dependency-arrow', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
    marker.append(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'var(--primary)' }));
    defs.append(marker);
    svg.append(defs);
    const positions = {
      C1: [10, 40], C2: [10, 250], C3: [260, 150],
      C4: [510, 40], C5: [510, 250], C6: [780, 150]
    };
    for (const edge of model.dependencyEdges(components)) {
      const [fromX, fromY] = positions[edge.from];
      const [toX, toY] = positions[edge.to];
      const route = edge.from === 'C2' && edge.to === 'C4'
        ? 'M190 280 H220 V15 H485 V70 H505'
        : 'M' + (fromX + 180) + ' ' + (fromY + 30) + ' L' + (toX - 5) + ' ' + (toY + 30);
      const line = svgElement('path', { d: route, fill: 'none', stroke: 'var(--primary)', 'stroke-width': '2', 'marker-end': 'url(#dependency-arrow)' });
      svg.append(line);
    }
    for (const component of components) {
      const [x, y] = positions[component.id];
      const group = svgElement('g', {});
      group.append(svgElement('rect', { x, y, width: '180', height: '60', rx: '8', fill: 'var(--surface-2)', stroke: 'var(--border)' }));
      group.append(svgElement('text', { x: x + 12, y: y + 22, fill: 'currentColor', 'font-size': '14', 'font-weight': '700' }, component.id));
      group.append(svgElement('text', { x: x + 12, y: y + 43, fill: 'currentColor', 'font-size': '11' }, component.name));
      svg.append(group);
    }
    byId('dependency-graph').replaceChildren(svg);
    byId('dependency-edges').textContent = model.dependencyEdges(components).map(edge => edge.from + ' → ' + edge.to).join(' · ');
  }

  function renderDependencies() {
    currentModel = model.dependencyModels[byId('dependency-module').value];
    const { components } = currentModel;
    const rows = components.map(component => {
      const row = node('tr');
      row.append(node('td', component.id, 'font-bold'), node('td', component.name + ' — ' + component.responsibility),
        node('td', symbols(component.dependsOn)), node('td', component.reason, 'text-xs text-muted'));
      return row;
    });
    byId('dependency-components').replaceChildren(...rows);
    const heading = node('tr');
    heading.append(node('th', 'Row / Column'), ...components.map(component => node('th', component.id)));
    const head = node('thead');
    head.append(heading);
    const body = node('tbody');
    model.dependencyMatrix(components).forEach((values, index) => {
      const row = node('tr');
      row.append(node('th', components[index].id), ...values.map(value => node('td', String(value), 'tabular-nums')));
      body.append(row);
    });
    byId('dependency-matrix').replaceChildren(node('caption', 'Dependency matrix', 'text-sm font-bold mb-8'), head, body);
    renderGraph(components);
    byId('failed-component').replaceChildren(...components.map(component => {
      const option = node('option', component.id + ' — ' + component.name);
      option.value = component.id;
      return option;
    }));
    byId('failed-component').value = currentModel.failures[0].id;
    renderFailure();
    byId('failure-scenarios').replaceChildren(...currentModel.failures.map((scenario, index) => {
      const section = node('div', '', 'mb-16');
      const impact = model.failureImpact(components, scenario.id);
      section.append(node('h3', 'Failure scenario ' + (index + 1) + ' — ' + scenario.id, 'font-bold mb-8'),
        node('p', 'Direct dependents: ' + symbols(impact.direct) + '. Additional indirect dependents: ' + symbols(impact.indirect) + '.', 'text-sm mb-8'),
        node('p', scenario.effect, 'text-sm mb-8'), node('p', 'Handling strategy: ' + scenario.strategy, 'text-sm text-muted'));
      return section;
    }));
    const critical = model.failureImpact(components, 'C6');
    byId('critical-component').textContent = 'Critical component — C6 SQLite database. Direct dependents: ' +
      symbols(critical.direct) + '. Additional indirect dependents: ' + symbols(critical.indirect) +
      '. Its failure prevents durable application operations and account status checks.';
    byId('dependency-reflection').textContent = currentModel.reflection;
  }

  function renderRanking() {
    const ranked = model.rankComponents(riskComponents);
    for (const component of ranked) byId('score-' + component.id).textContent = component.total;
    byId('exposure-ranking').replaceChildren(...ranked.map(component => {
      const row = node('tr');
      row.append(node('td', String(component.rank)), node('td', component.name),
        node('td', component.terms.map(term => term.score + ' × ' + term.weight).join(' + ')),
        node('td', String(component.total), 'font-bold tabular-nums'));
      return row;
    }));
    const highest = ranked.filter(component => component.rank === 1);
    byId('exposure-priority').textContent = highest.map(component => component.name).join(' and ') +
      (highest.length === 1 ? ' has' : ' have') + ' the highest score (' + highest[0].total +
      '). Review these components first under the selected assumptions. Equal totals share a rank.';
  }

  function renderInputs() {
    byId('exposure-inputs').replaceChildren(...riskComponents.map(component => {
      const row = node('tr');
      const heading = node('td');
      heading.append(node('div', component.name, 'font-bold text-sm'), node('p', component.rationale, 'text-xs text-muted mt-4'));
      row.append(heading);
      for (const factor of model.factors) {
        const cell = node('td');
        const select = node('select', '', 'input');
        select.setAttribute('aria-label', component.name + ' ' + factor.label);
        model.levels.forEach((score, index) => {
          const option = node('option', String(score) + ' — ' + factor.levels[index]);
          option.value = score;
          select.append(option);
        });
        select.value = component.scores[factor.key];
        select.addEventListener('change', () => {
          component.scores[factor.key] = Number(select.value);
          renderRanking();
        });
        cell.append(select);
        row.append(cell);
      }
      const total = node('td', '', 'font-bold tabular-nums');
      total.id = 'score-' + component.id;
      row.append(total);
      return row;
    }));
    renderRanking();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!await DS_AUTH.ready) return;
    byId('assessment-user').textContent = DS_AUTH.getUser().name;
    byId('dependency-module').addEventListener('change', renderDependencies);
    byId('failed-component').addEventListener('change', renderFailure);
    byId('reset-scores').addEventListener('click', () => {
      riskComponents = structuredClone(model.riskComponents);
      renderInputs();
      showToast('Assessment scores reset.', 'primary');
    });
    renderDependencies();
    renderInputs();
  });
})();
