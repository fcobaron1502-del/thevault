import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'
// Written by `npx ampx sandbox` locally, and by the Amplify Hosting build when deployed.
import outputs from '../../amplify_outputs.json'

Amplify.configure(outputs)

export const client = generateClient()
