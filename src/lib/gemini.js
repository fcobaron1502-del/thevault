import { client } from './amplify'

// Grounded watch data search: real-time Google Search for specs on any watch,
// including recently released models. Runs in the `watch-specs` Lambda so the
// Gemini key stays on the server.
export async function searchWatchDataGrounded(query) {
  const { data, errors } = await client.queries.searchWatchSpecs({ query })
  if (errors?.length) {
    const msg = errors[0].message || 'Search failed. Try again.'
    if (/not authorized|unauthorized/i.test(msg)) {
      throw new Error('AI search isn’t enabled for your account. Add yourself to the "gemini" group in the Amplify console, then sign out and back in.')
    }
    throw new Error(msg)
  }
  let info = data
  for (let i = 0; i < 2 && typeof info === 'string'; i++) info = JSON.parse(info)
  if (!info || typeof info !== 'object') throw new Error('Empty response. Try again.')
  return info
}

// Normalize raw Gemini output into the specs shape stored on a watch row.
export function normalizeSpecs(data) {
  return {
    case_diameter:    data.case_diameter    || '—',
    case_thickness:   data.case_thickness   || '—',
    case_material:    data.case_material    || '—',
    crystal:          data.crystal          || '—',
    movement:         data.movement         || '—',
    power_reserve:    data.power_reserve    || '—',
    water_resistance: data.water_resistance || '—',
    lug_width:        data.lug_width        || '—',
    dial:             data.dial             || '—',
    bracelet:         data.bracelet         || '—',
    description:      data.description      || '',
  }
}
