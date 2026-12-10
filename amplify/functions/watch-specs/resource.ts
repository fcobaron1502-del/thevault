import { defineFunction, secret } from '@aws-amplify/backend';

export const watchSpecs = defineFunction({
  name: 'watch-specs',
  entry: './handler.ts',
  runtime: 22,
  // AppSync gives a resolver 30 seconds at most; grounded searches usually take 5–15.
  timeoutSeconds: 30,
  environment: {
    // Set with `npx ampx sandbox secret set GEMINI_API_KEY` (sandbox) or in the
    // Amplify console under Hosting → Secrets (deployed branches).
    GEMINI_API_KEY: secret('GEMINI_API_KEY'),
  },
});
