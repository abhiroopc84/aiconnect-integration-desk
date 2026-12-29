import type { ToolDefinition, ToolSource } from '@tensorpass/aiconnect';
import { getCheck, searchChecks, stages } from './guide';
import type { Stage } from './guide';

const definitions: ToolDefinition[] = [
  {
    name: 'search_integration_checks',
    description: 'Find up to four documented troubleshooting checks for an AI Connect symptom. Use short diagnostic keywords such as wallet, callback, site key, busy, or Explore.',
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', maxLength: 160 },
        stage: { type: 'string', enum: [...stages] },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_integration_check',
    description: 'Read the full checklist and official documentation URL for an ID from search_integration_checks.',
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', maxLength: 60 } },
      required: ['id'],
      additionalProperties: false,
    },
  },
];

export const guideTools: ToolSource = {
  async listTools() {
    return definitions;
  },
  async callTool(name, args) {
    if (name === 'search_integration_checks') {
      if (typeof args.query !== 'string' || !args.query.trim() || args.query.length > 160) {
        return JSON.stringify({ error: 'Provide a non-empty query of at most 160 characters.' });
      }
      if (args.stage !== undefined && !stages.includes(args.stage as Stage)) {
        return JSON.stringify({ error: 'Choose a supported integration stage.' });
      }
      const matches = searchChecks(args.query, args.stage as Stage | undefined).slice(0, 4);
      return JSON.stringify({ matches: matches.map(({ id, stage, title, symptom }) => ({ id, stage, title, symptom })) });
    }

    if (name === 'read_integration_check') {
      const check = typeof args.id === 'string' ? getCheck(args.id) : undefined;
      if (!check) return JSON.stringify({ error: 'Check not found. Search for a valid ID first.' });
      const { keywords: _keywords, ...details } = check;
      return JSON.stringify(details);
    }

    throw new Error('Unknown integration desk tool.');
  },
};
