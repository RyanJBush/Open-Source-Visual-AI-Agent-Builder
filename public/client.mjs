import {LIMIT, parseWorkflow} from './contract.mjs';

export async function runWorkflow(workflow) {
  const response = await fetch('/api/run', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(workflow), signal: AbortSignal.timeout(LIMIT.clientMs)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}

export async function readWorkflowFile(file) {
  if (file.size > LIMIT.bytes) throw new Error('Workflow exceeds the 32 KiB limit.');
  return parseWorkflow(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
}

export function downloadWorkflow(json, name) {
  const link = document.createElement('a');
  link.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}
