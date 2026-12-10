import { defineAuth } from '@aws-amplify/backend';

/**
 * Cognito user pool: email + password sign-in, plus passwordless sign-in
 * with a one-time code sent by email (replaces Supabase's magic link).
 *
 * Only members of the "gemini" group can run AI spec searches, which spend
 * the app's Gemini quota. Add yourself in the Amplify console:
 * Authentication → User management → Groups → gemini → Add users.
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'Your Vault verification code',
      verificationEmailBody: (code) => `Your Vault verification code is ${code()}`,
      otpLogin: true,
    },
  },
  groups: ['gemini'],
});
