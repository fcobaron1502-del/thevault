import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { watchSpecs } from './functions/watch-specs/resource';

defineBackend({
  auth,
  data,
  storage,
  watchSpecs,
});
