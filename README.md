# AI Connect Integration Desk

A small React and TypeScript demo for developers integrating [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). Search checks for wallet connection, site keys, tool calls, and deployment. Each check links to the official documentation.

The sidebar runs chat through `AiConnectProvider` and `useAiChat`. Two read-only tools search the checklist and fetch a check by ID. The browser and the assistant use the same data. Expand a tool call in the chat to see what it retrieved.

## Try it

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. You can search, filter, and expand checks without connecting an AI account.

To try chat, open the site in a browser with [AI Wallet](https://tensorpass.app/docs) and an AI account connected. Choose **Connect an AI**, approve the site, and ask “Why are free answers missing from my Vite app?” Open the tool trace to see the search and source lookup. A visitor who connects an account uses that account’s model. The app holds no provider API key.

An optional public site key enables TensorPass’s free answers and sign-in features. Copy `.env.example` to `.env.local`, set `VITE_TENSORPASS_SITE_KEY` to a key issued for your site, and restart Vite. The app builds a separate sign-in return page for static hosting. [Site key guide](https://tensorpass.app/docs/quickstart/site-key)

## Implementation

- `src/guide.ts` holds the checked guidance and ranks searches. It works without a network request or AI account.
- `src/tools.ts` adapts the same data to the AI Connect `ToolSource` interface and validates its inputs.
- `src/main.tsx` connects the SDK, shows the streamed answer and exposes tool activity. It disables new submissions while an answer is running.

## Verify

```sh
npm test
npm run build
```

The test suite covers search ranking, malformed tool input, and both lookups in the actual SDK tool loop with a scripted provider. A live answer requires a connected account or an eligible free-answers session.

The project is an independent integration example. It was informed by the official React quickstart and the roadmap’s focus on making SDK examples and integration steps easier to follow. [React quickstart](https://tensorpass.app/docs/quickstart/react) · [AI Connect roadmap](https://github.com/orgs/tensorpass/projects/1)
