import type { Schema } from '../../data/resource';

const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const SYSTEM_PROMPT = `You are a watch encyclopedia with access to real-time web search. Search for the exact watch and return ONLY valid JSON, no markdown, no preamble.
Required keys: brand, model, ref (or ""), year (or ""), dial, case_diameter, case_thickness, case_material, crystal, movement, power_reserve, water_resistance, lug_width, bracelet, description (2-3 sentences).
Use "—" for any value you cannot confirm from search results. JSON only.`;

type GeminiResponse = {
  error?: { message?: string };
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

export const handler: Schema['searchWatchSpecs']['functionHandler'] = async (event) => {
  const query = event.arguments.query.trim().slice(0, 200);
  if (!query) throw new Error('Please enter a watch name.');

  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY secret is not set for this backend.');

  const resp = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nFind specs for: ${query}` }] }],
      tools: [{ google_search: {} }],
    }),
  });

  const data = (await resp.json()) as GeminiResponse;
  if (data.error) throw new Error(`Gemini: ${data.error.message ?? 'request failed'}`);

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('') ?? '';
  if (!text) throw new Error('Empty response. Try again.');

  // Grounded responses sometimes add preamble despite instructions: extract the JSON object.
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Could not read watch data from the response. Try again.');
  return JSON.parse(match[0]);
};
