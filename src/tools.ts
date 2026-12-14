// Read-only tools expose the same fictional evidence that the workbench shows to its visitor.
import type { ToolDefinition, ToolSource } from '@tensorpass/aiconnect';
import { incidents, runbooks, searchRunbooks } from './catalog.ts';

const textSchema = (name: string) => ({
  type: 'object', properties: { [name]: { type: 'string', minLength: 1, maxLength: 200 } },
  required: [name], additionalProperties: false,
});

const definitions: ToolDefinition[] = [
  { name: 'search_runbooks', description: 'Search operator-written runbooks by symptom or technology.',
    inputSchema: textSchema('query'), annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'read_runbook', description: 'Read a runbook by its RB- identifier, including checks and recovery criteria.',
    inputSchema: textSchema('id'), annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'read_incident', description: 'Read the evidence timeline and observed metrics for an INC- identifier.',
    inputSchema: textSchema('id'), annotations: { readOnlyHint: true, openWorldHint: false } },
];

function textArgument(args: Record<string, unknown>, name: string): string {
  if (Object.keys(args).some((key) => key !== name)) throw new Error('Unexpected tool argument');
  const value = args[name];
  if (typeof value !== 'string' || !value.trim() || value.length > 200) {
    throw new Error(`${name} must be a nonempty string of at most 200 characters`);
  }
  return value.trim();
}

export function createTools(onCall: (name: string) => void = () => {}): ToolSource {
  return {
    async listTools() { return structuredClone(definitions); },
    async callTool(name, args, options = {}) {
      options.signal?.throwIfAborted();
      let result: unknown;
      switch (name) {
        case 'search_runbooks':
          result = searchRunbooks(textArgument(args, 'query')).map(({ id, title, summary }) => ({ id, title, summary }));
          break;
        case 'read_runbook':
          result = runbooks.find((book) => book.id === textArgument(args, 'id'));
          break;
        case 'read_incident':
          result = incidents.find((incident) => incident.id === textArgument(args, 'id'));
          break;
        default: throw new Error(`Unknown tool: ${name}`);
      }
      if (result === undefined) throw new Error('No matching record. Use an ID from the workbench.');
      onCall(name);
      return JSON.stringify(result);
    },
  };
}

export const SYSTEM = `You help a developer investigate fictional incidents in Incident Atlas.
Use read_incident for evidence and search_runbooks/read_runbook for checks before recommending a mitigation.
Cite record IDs such as INC-1042 and RB-001. Separate observations from hypotheses and missing evidence.
Answer with a likely explanation, supporting evidence, next checks, a reversible mitigation proposal,
and a measurable recovery condition. Never claim a hypothesis is confirmed by timing alone.
These tools only read synthetic data. You cannot execute commands or change infrastructure.
Do not claim to run a command, roll back a release, or fix a system. Keep operational actions as
proposals for a human operator to review. Never request passwords, keys or private production logs.`;
