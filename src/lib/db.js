import { client } from './amplify'

// Fields the Watch model accepts on create/update. Records coming back also carry
// owner/createdAt/updatedAt, and old Supabase exports carry user_id: never send those.
const FIELDS = ['id', 'brand', 'model', 'ref', 'year', 'dial', 'list', 'image', 'notes', 'specs', 'ts']

function toInput(watch) {
  const input = {}
  for (const f of FIELDS) if (watch[f] !== undefined) input[f] = watch[f]
  // a.json() fields travel as JSON strings
  if (input.specs != null && typeof input.specs !== 'string') input.specs = JSON.stringify(input.specs)
  return input
}

function parseJson(value) {
  let v = value
  for (let i = 0; i < 2 && typeof v === 'string'; i++) {
    try { v = JSON.parse(v) } catch { return null }
  }
  return v ?? null
}

function fromRecord(r) {
  return {
    id:    r.id,
    brand: r.brand,
    model: r.model,
    ref:   r.ref   || '',
    year:  r.year  || '',
    dial:  r.dial  || '',
    list:  r.list,
    image: r.image || '',
    notes: r.notes || '',
    specs: parseJson(r.specs),
    ts:    r.ts,
  }
}

function unwrap({ data, errors }) {
  if (errors?.length) throw new Error(errors.map(e => e.message).join('; '))
  return data
}

export async function listWatches() {
  const all = []
  let nextToken = null
  do {
    const res = await client.models.Watch.list({ limit: 1000, nextToken })
    all.push(...unwrap(res))
    nextToken = res.nextToken
  } while (nextToken)
  return all.map(fromRecord).sort((a, b) => b.ts - a.ts)
}

export async function createWatch(watch) {
  return fromRecord(unwrap(await client.models.Watch.create(toInput(watch))))
}

export async function updateWatch(watch) {
  return fromRecord(unwrap(await client.models.Watch.update(toInput(watch))))
}

export async function deleteWatch(id) {
  unwrap(await client.models.Watch.delete({ id }))
}

export async function upsertWatch(watch) {
  const existing = unwrap(await client.models.Watch.get({ id: watch.id }))
  return existing ? updateWatch(watch) : createWatch(watch)
}
