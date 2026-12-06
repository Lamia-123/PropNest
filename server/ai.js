// AI assistance: property description drafts and rental-finance summaries.
// Uses Claude via the official SDK when it is installed and credentials are available
// (ANTHROPIC_API_KEY or an `ant auth login` profile). Otherwise a deterministic
// template is returned and clearly labelled as such — never presented as AI output.

const MODEL = 'claude-opus-5-5';
let clientPromise = null;

async function getClient() {
  if (process.env.PROPNEST_AI === 'off') return null;
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk')
      .then(({ default: Anthropic }) => new Anthropic())
      .catch(() => null);
  }
  return clientPromise;
}

async function ask(system, prompt) {
  const client = await getClient();
  if (!client) return null;
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    if (res.stop_reason === 'refusal') return null;
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    return text || null;
  } catch (err) {
    console.warn('[ai] request failed, using template:', err?.status || '', err?.message || err);
    return null;
  }
}

const taka = (n) => '৳' + Number(n || 0).toLocaleString('en-IN');

export async function draftDescription(f) {
  const facts = [
    `Purpose: ${f.purpose === 'sale' ? 'for sale' : 'for rent'}`,
    `Type: ${f.type}`, `Location: ${[f.area, f.city].filter(Boolean).join(', ')}`,
    f.size_sqft && `Size: ${f.size_sqft} sq ft`, f.beds && `Bedrooms: ${f.beds}`, f.baths && `Bathrooms: ${f.baths}`,
    f.furnishing && `Furnishing: ${f.furnishing}`, f.price && `Price: ${taka(f.price)}${f.purpose === 'rent' ? ' per month' : ''}`,
    f.available_from && `Available from: ${f.available_from}`,
    f.facilities?.length && `Facilities: ${f.facilities.join(', ')}`,
    f.notes && `Owner notes: ${f.notes}`,
  ].filter(Boolean).join('\n');

  const text = await ask(
    'You write property listing descriptions for PropNest, a property marketplace in Bangladesh. ' +
    'Write 2 short paragraphs (90–140 words total) in plain, specific English. Use only the facts provided; ' +
    'do not invent features, distances, landmarks, legal status or ownership claims. No headings, no emojis, no exclamation marks.',
    `Property facts supplied by the owner/agent:\n${facts}`);
  if (text) return { source: 'ai', text };

  // Template fallback
  const what = `${f.beds ? `${f.beds}-bedroom ` : ''}${(f.type || 'property').toLowerCase()}`;
  const p1 = `A ${f.furnishing && f.furnishing !== 'unfurnished' ? f.furnishing + ' ' : ''}${what} ${f.purpose === 'sale' ? 'for sale' : 'for rent'} in ${[f.area, f.city].filter(Boolean).join(', ')}` +
    `${f.size_sqft ? `, with approximately ${Number(f.size_sqft).toLocaleString('en-IN')} sq ft of space` : ''}` +
    `${f.baths ? ` and ${f.baths} bathroom${f.baths > 1 ? 's' : ''}` : ''}.`;
  const p2 = f.facilities?.length ? ` Facilities include ${f.facilities.slice(0, -1).join(', ')}${f.facilities.length > 1 ? ' and ' : ''}${f.facilities.at(-1)}.` : '';
  const p3 = f.available_from ? ` Available from ${f.available_from}.` : '';
  const p4 = f.notes ? `\n\n${f.notes.trim()}` : '';
  return { source: 'template', text: (p1 + p2 + p3 + p4).replace(/\s+\./g, '.') };
}

export async function summarizeFinances(report) {
  const { period, income, expenses, net, outstanding, byProperty, byCategory, collectionRate } = report;
  const data = JSON.stringify({ period, income, expenses, net, outstanding, collectionRate, byProperty, byCategory });
  const text = await ask(
    'You summarise recorded rental income and expense data for a landlord using PropNest (Bangladesh, amounts in BDT). ' +
    'Write 3–5 short bullet points in plain English using only the numbers given. Do not estimate, forecast, ' +
    'give tax/legal/investment advice, or introduce figures that are not in the data. Use the ৳ symbol.',
    `Recorded data for the reporting period:\n${data}`);
  if (text) return { source: 'ai', text };

  const lines = [
    `Recorded rent received from ${period.from} to ${period.to}: ${taka(income)}.`,
    `Recorded expenses in the same period: ${taka(expenses)}, leaving ${taka(net)} net of recorded expenses.`,
  ];
  if (collectionRate != null) lines.push(`${collectionRate}% of rent charged with due dates in this period has been received.`);
  if (outstanding > 0) lines.push(`${taka(outstanding)} of overdue rent is currently outstanding.`);
  const topCat = [...(byCategory || [])].sort((a, b) => b.amount - a.amount)[0];
  if (topCat) lines.push(`The largest expense category was ${topCat.category} (${taka(topCat.amount)}).`);
  return { source: 'template', text: lines.map((l) => '• ' + l).join('\n') };
}

export async function aiStatus() {
  return { available: Boolean(await getClient()) && process.env.PROPNEST_AI !== 'off', model: MODEL };
}
