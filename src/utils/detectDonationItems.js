// Sends a photo of a donation to Gemini and gets back one entry per distinct
// item it can see, so a donor can photograph a pile of clothes or a bag of
// groceries and get several listings at once instead of typing each one.
//
// This goes through Firebase AI Logic (firebase/ai) rather than calling the
// Gemini API directly, so no Gemini API key ships inside the app - requests
// are authorized by the Firebase project. Enable it once in the Firebase
// console: Build > AI Logic > Get started > "Gemini Developer API".
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'firebase/ai';
import { app } from '../../firebase.js';

const MODEL = process.env.EXPO_PUBLIC_GEMINI_MODEL || 'gemini-2.5-flash';

let ai;
function getModel(types, conditions) {
  ai = ai || getAI(app, { backend: new GoogleAIBackend() });
  return getGenerativeModel(ai, {
    model: MODEL,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: Schema.object({
        properties: {
          items: Schema.array({
            items: Schema.object({
              properties: {
                title: Schema.string({ description: 'Short listing title, e.g. "Blue denim jacket" or "Canned black beans"' }),
                type: Schema.enumString({ enum: types }),
                condition: Schema.enumString({ enum: conditions }),
                quantity: Schema.integer({ description: 'How many of this item are visible' }),
              },
            }),
          }),
        },
      }),
    },
  });
}

const PROMPTS = {
  clothing:
    'This photo shows clothing someone wants to donate. List each distinct clothing item or pair of shoes. ' +
    'Group identical items together and count them in quantity. Pick the closest type from the allowed list. ' +
    'Judge condition from visible wear, stains or damage (Good if it looks clean and intact).',
  food:
    'This photo shows food someone wants to donate. List each distinct food product. ' +
    'Group identical products together and count them in quantity. Pick the closest food group from the allowed list. ' +
    'Judge condition from packaging and freshness (Good if sealed or fresh).',
};

/**
 * @param {'clothing'|'food'} kind
 * @param {string} base64 JPEG/PNG image data without the data: prefix
 * @param {string} mimeType
 * @param {string[]} types allowed values for `type`
 * @param {string[]} conditions allowed values for `condition`
 * @returns {Promise<{title: string, type: string, condition: string, quantity: string}[]>}
 */
export async function detectDonationItems(kind, base64, mimeType, types, conditions) {
  const model = getModel(types, conditions);
  const result = await model.generateContent([
    PROMPTS[kind] + ' If nothing suitable for donation is visible, return an empty items list.',
    { inlineData: { data: base64, mimeType: mimeType || 'image/jpeg' } },
  ]);
  const parsed = JSON.parse(result.response.text());
  return (parsed.items || [])
    .filter((item) => item && item.title)
    .map((item) => ({
      title: String(item.title).trim(),
      type: types.includes(item.type) ? item.type : '',
      condition: conditions.includes(item.condition) ? item.condition : '',
      quantity: String(Math.max(1, Math.round(Number(item.quantity) || 1))),
    }));
}
