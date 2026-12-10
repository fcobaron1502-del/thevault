import { defineStorage } from '@aws-amplify/backend';

/**
 * S3 bucket for watch photos. Each user can only read and write files under
 * their own folder. Photos used to be stored inline in the database as data
 * URIs, which doesn't fit DynamoDB's 400 KB item limit.
 */
export const storage = defineStorage({
  name: 'vaultPhotos',
  access: (allow) => ({
    'watch-photos/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
