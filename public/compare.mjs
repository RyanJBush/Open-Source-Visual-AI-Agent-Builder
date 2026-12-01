import {LABEL, parseWorkflow} from './contract.mjs';
import {downloadWorkflow, readWorkflowFile, runWorkflow} from './client.mjs';

const field = id => document.getElementById(id);
const form = field('compare-form');
const results = field('comparison');
const status = field('comparison-status');

function cell(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

async function version(id, example, input) {
  const file = field(id).files[0];
  let workflow;
  if (file) workflow = await readWorkflowFile(file);
  else {
    const response = await fetch(example);
    if (!response.ok) throw new Error('Could not load the saved example.');
    workflow = parseWorkflow(await response.text());
  }
  workflow.nodes.find(node => node.type === 'input').config.text = input;
  return {name:file?.name || (id === 'left' ? 'support.json' : 'support-invoice-prompt.json'),
    workflow:parseWorkflow(JSON.stringify(workflow))};
}

function render(arms) {
  const table = document.createElement('table');
  table.className = 'comparison-table';
  const head = table.createTHead().insertRow();
  for (const label of ['Measure', ...arms.map(a => a.name), 'Difference']) {
    const th = cell('th',label); th.scope = 'col'; head.append(th);
  }
  const body = table.createTBody();
  function row(label, values, difference = values[0] === values[1] ? 'Same' : 'Changed') {
    const tr = body.insertRow();
    const th = cell('th',label); th.scope = 'row'; tr.append(th);
    for (const value of [...values,difference]) tr.append(cell('td',value));
  }
  row('Final output', arms.map(a => a.result.output ?? '(no output)'));
  row('HTTP round trip', arms.map(a => a.ms.toFixed(2)+' ms'), (arms[1].ms-arms[0].ms).toFixed(2)+' ms (B − A)');
  for (const [i, step] of arms[0].result.steps.entries()) {
    row(LABEL[step.type], arms.map(a => {
      const s = a.result.steps[i];
      return s.state + '\n' + (s.error ?? s.text ?? 'Downstream step skipped.');
    }));
  }
  results.append(table);
  for (const [i,arm] of arms.entries()) {
    const which = i ? 'B' : 'A';
    const button = cell('button','Export replay '+which);
    button.onclick = () => downloadWorkflow(JSON.stringify(arm.workflow,null,2)+'\n','relay-replay-'+which+'.json');
    results.append(button);
  }
}

form.oninput = () => { results.replaceChildren(); status.textContent = ''; };
form.onsubmit = async event => {
  event.preventDefault();
  results.replaceChildren();
  const input = field('shared-input').value;
  form.querySelector('fieldset').disabled = true;
  status.textContent = 'Comparing versions…';
  try {
    const arms = await Promise.all([version('left','/example.json',input),version('right','/example-invoice.json',input)]);
    for (const arm of arms) {
      const start = performance.now();
      arm.result = await runWorkflow(arm.workflow);
      arm.ms = performance.now() - start;
    }
    render(arms);
    status.textContent = 'Both versions ran sequentially on the shared request.';
  } catch (error) {
    status.textContent = 'Comparison failed. '+error.message;
  } finally {
    form.querySelector('fieldset').disabled = false;
  }
};
