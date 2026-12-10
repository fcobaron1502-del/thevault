# The Vault — Watch Collection

A personal watch-collection tracker. Catalogue your timepieces, keep a wishlist, and let AI fetch full technical specifications for any watch — including brand-new releases — via Google-grounded search.

Built with **React 18 + Vite** on **AWS Amplify Gen 2**:

| Piece    | AWS service                         | Defined in                          |
|----------|-------------------------------------|-------------------------------------|
| Hosting  | Amplify Hosting (CI/CD + CDN)       | `amplify.yml`                       |
| Auth     | Cognito (email + password, or a one-time code by email) | `amplify/auth/resource.ts` |
| Database | DynamoDB via AppSync (`Watch` model) | `amplify/data/resource.ts`         |
| Photos   | S3, private per user                | `amplify/storage/resource.ts`       |
| AI specs | Lambda calling Gemini (key kept server-side) | `amplify/functions/watch-specs/` |

Nothing pauses when idle: everything is pay-per-use, and a personal collection
should stay within AWS's free tier or cost cents a month.

## First deploy

You need an AWS account and a Gemini API key.

1. **Connect the repo.** In the [Amplify console](https://console.aws.amazon.com/amplify/), choose
   *Create new app → GitHub*, pick this repo and branch. Amplify reads `amplify.yml`, so
   accept the detected build settings.
2. **Add the Gemini key.** Before (or right after) the first build, open the app in the console →
   *Hosting → Secrets → Manage secrets* and add `GEMINI_API_KEY`. If the first build ran
   without it, redeploy once it's set.
3. **Create your account** on the deployed site (Create Account → enter the 6-digit code from the email).
4. **Turn on AI search for yourself.** Console → *Authentication → User management → Groups →
   `gemini` → Add users*, add your account, then sign out and back in on the site. Only members
   of `gemini` can run spec searches, so strangers who sign up can't spend your Gemini quota.
5. **Bring your data over.** In the *old* Supabase/Vercel site: Settings → Export. In the new
   site: Settings → Import. Photos stored inline by the old version are uploaded to S3 during import.

## Local development

Needs AWS credentials on your machine (`aws configure` or `aws sso login`;
see [Amplify's setup guide](https://docs.amplify.aws/react/start/account-setup/)).

```sh
npm install
npx ampx sandbox secret set GEMINI_API_KEY   # once per sandbox
npx ampx sandbox                             # deploys a personal cloud backend, writes amplify_outputs.json, watches for changes
npm run dev                                  # in a second terminal
```

`amplify_outputs.json` is generated and gitignored; the app won't build without it.
Remember to add your sandbox user to the `gemini` group too (the sandbox has its own user pool).

```sh
npm run build    # production build
npm run lint     # ESLint
```

## Data model

`Watch` (one row per watch, visible only to its owner):

| field   | type    | notes                                         |
|---------|---------|-----------------------------------------------|
| `id`    | ID      | client-generated                              |
| `brand` | String  |                                               |
| `model` | String  |                                               |
| `ref`   | String  | reference number                              |
| `year`  | String  |                                               |
| `dial`  | String  |                                               |
| `list`  | String  | `'collection'` or `'wishlist'`                |
| `image` | String  | `https://…` URL, or an S3 path under `watch-photos/` |
| `notes` | String  |                                               |
| `specs` | JSON    | technical specifications                      |
| `ts`    | Float   | added-at timestamp (ms)                       |

## Features

- **Add a watch** — type brand + model; grounded Gemini search fills in the specs.
- **Collection & Wishlist** — two lists, with one-click move from wishlist to collection.
- **Photos** — upload from device (compressed client-side, stored in S3) or paste an image URL.
- **Notes** — personal notes per watch.
- **Export / Import** — JSON backup and restore in Settings. Exported photo paths only
  work in the same Amplify backend; pasted URLs work anywhere.
