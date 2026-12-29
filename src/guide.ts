export const stages = ['Connect', 'Configure', 'Build tools', 'Ship'] as const;
export type Stage = (typeof stages)[number];

interface Check {
  id: string;
  stage: Stage;
  title: string;
  symptom: string;
  keywords: readonly string[];
  steps: readonly string[];
  source: { title: string; url: string };
}

export const checks: readonly Check[] = [
  {
    id: 'wallet-not-detected',
    stage: 'Connect',
    title: 'AI Wallet is missing',
    symptom: 'The picker offers an install even though the extension is already present.',
    keywords: ['extension', 'browser', 'origin', 'https', 'localhost', 'reload', 'missing wallet'],
    steps: [
      'Open the integration on HTTPS, localhost, or 127.0.0.1.',
      'Confirm the extension is enabled in this browser profile and that it has an AI account connected.',
      'Reload the site after an extension update or reload, then open the picker again.',
    ],
    source: { title: 'TensorPass help', url: 'https://tensorpass.app/help' },
  },
  {
    id: 'wallet-needs-approval',
    stage: 'Connect',
    title: 'The wallet sees the site but will not answer',
    symptom: 'The visitor has a wallet but the site is disconnected or the wallet is locked.',
    keywords: ['approval', 'permission', 'locked', '401', '403', 'connected', 'unlock'],
    steps: [
      'Start the connection from a user click or keyboard action.',
      'Have the visitor unlock the wallet if requested, then approve this site and choose an account.',
      'Check the SDK connection state before enabling the question form.',
    ],
    source: { title: 'Wallet provider protocol', url: 'https://tensorpass.app/docs/protocol/wallet-provider' },
  },
  {
    id: 'site-key-missing',
    stage: 'Configure',
    title: 'Free answers or TensorPass sign-in are missing',
    symptom: 'The connect picker works but the features associated with a site key are absent.',
    keywords: ['key', 'free', 'signin', 'sign in', 'explore', 'tpk', 'environment'],
    steps: [
      'Create a public TensorPass site key for the deployment domain.',
      'In a Vite app, set VITE_TENSORPASS_SITE_KEY and pass it as siteKey when creating AiConnect.',
      'Rebuild after changing the environment variable and verify the deployed host matches the key.',
    ],
    source: { title: 'Site key quickstart', url: 'https://tensorpass.app/docs/quickstart/site-key' },
  },
  {
    id: 'signin-return',
    stage: 'Configure',
    title: 'Sign-in fails on the deployed subpath',
    symptom: 'The sign-in window returns to a missing page after deployment.',
    keywords: ['callback', 'return', 'subpath', 'github pages', '404', 'popup', 'vite'],
    steps: [
      'Create a small callback page that runs finishSignIn from @tensorpass/aiconnect/callback.',
      'Include the callback page as a separate build input.',
      'Pass a signInCallback URL that resolves to the deployed page, including any site subpath.',
    ],
    source: { title: 'React quickstart', url: 'https://tensorpass.app/docs/quickstart/react#offer-the-tensorpass-sign-in' },
  },
  {
    id: 'tool-source',
    stage: 'Build tools',
    title: 'The answer never calls site tools',
    symptom: 'Chat responds but does not use the site data you expected.',
    keywords: ['tool', 'mcp', 'read', 'schemas', 'tool call', 'data', 'local'],
    steps: [
      'Pass a ToolSource to useAiChat. For an in-memory source, implement listTools and callTool.',
      'Give the definition a specific description and a schema with bounded, meaningful inputs.',
      'When using an MCP tool source, verify its endpoint serves tools and can be reached from the app.',
    ],
    source: { title: 'React tool-source example', url: 'https://tensorpass.app/docs/quickstart/react#chat-with-your-tools' },
  },
  {
    id: 'chat-concurrency',
    stage: 'Build tools',
    title: 'A second question disappears',
    symptom: 'An additional submission while the current answer is streaming does not appear.',
    keywords: ['busy', 'send', 'stream', 'streaming', 'queue', 'concurrent', 'multiple'],
    steps: [
      'Disable submission while the useAiChat hook reports busy.',
      'Keep the question draft until the visitor submits it while idle.',
      'Expose an error and keep prior turns visible if the provider stops before the answer completes.',
    ],
    source: { title: 'React chat behavior', url: 'https://tensorpass.app/docs/quickstart/react#chat-with-your-tools' },
  },
  {
    id: 'explore-verification',
    stage: 'Ship',
    title: 'The site is absent from Explore',
    symptom: 'The site key is valid, but TensorPass has not verified the domain for discovery.',
    keywords: ['discovery', 'explore', 'domain', 'dns', 'well-known', 'publish', 'shared host'],
    steps: [
      'Check that the deployment uses a domain eligible for Explore.',
      'Publish tensorpass-key with the public key at /.well-known/tensorpass-site.txt or in the _tensorpass DNS TXT record.',
      'Check the published file or DNS response before rechecking the site in the owner dashboard.',
    ],
    source: { title: 'Explore and domain verification', url: 'https://tensorpass.app/docs/quickstart/site-key' },
  },
];

const words = (value: string) => value.toLowerCase().match(/[a-z0-9]+/g) ?? [];

export function searchChecks(query: string, stage?: Stage): Check[] {
  const normalized = query.trim().toLowerCase();
  const queryWords = new Set(words(query));

  return checks
    .filter((check) => !stage || check.stage === stage)
    .map((check) => {
      const titleWords = new Set(words(check.title));
      const symptomWords = new Set(words(check.symptom));
      const score = [...queryWords].reduce((sum, word) =>
        sum + (titleWords.has(word) ? 3 : 0) + (symptomWords.has(word) ? 1 : 0), 0);
      const keywordScore = check.keywords.filter((keyword) => {
        const terms = words(keyword);
        return terms.length === 1 ? queryWords.has(terms[0]) : normalized.includes(keyword);
      }).length * 5;
      return { check, score: score + keywordScore };
    })
    .filter(({ score }) => !normalized || score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ check }) => check);
}

export function getCheck(id: string): Check | undefined {
  return checks.find((check) => check.id === id);
}
