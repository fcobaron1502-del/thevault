import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { watchSpecs } from '../functions/watch-specs/resource';

const schema = a.schema({
  // Replaces the Supabase `watches` table. `allow.owner()` replaces the
  // row-level-security policy: each user can only see and change their own rows.
  Watch: a
    .model({
      // Declared so the client can choose the id (imports keep theirs, so a re-import
      // updates instead of duplicating). The field rule on `owner` makes the owner rule
      // list each field it covers, and the implicit id isn't listed: creates that pass
      // an id fail "Unauthorized on [id]" unless id is declared here.
      id: a.id().required(),
      brand: a.string().required(),
      model: a.string().required(),
      ref: a.string(),
      year: a.string(),
      dial: a.string(),
      list: a.string().required(), // 'collection' | 'wishlist'
      image: a.string(), // https URL, or an S3 path under watch-photos/
      notes: a.string(),
      specs: a.json(),
      ts: a.float().required(), // added-at timestamp (ms)
      // Owners can't hand their rows to someone else.
      owner: a.string().authorization((allow) => [allow.owner().to(['read', 'delete'])]),
    })
    .authorization((allow) => [allow.owner()]),

  // Grounded Gemini search, run server-side so the API key never reaches the browser.
  searchWatchSpecs: a
    .query()
    .arguments({ query: a.string().required() })
    .returns(a.json())
    .authorization((allow) => [allow.group('gemini')])
    .handler(a.handler.function(watchSpecs)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
