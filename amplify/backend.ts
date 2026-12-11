import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { watchSpecs } from './functions/watch-specs/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
  watchSpecs,
});

// A user pool group with a role makes the identity pool hand its members that
// role instead of the signed-in one, and the gemini role has no permissions, so
// members lose access to their own photos. Membership is only needed for the
// AI search check, which reads the group from the user pool token, not from
// IAM. Without a role, members keep the signed-in role and its per-user S3 rules.
backend.auth.resources.groups['gemini'].cfnUserGroup.roleArn = undefined;
