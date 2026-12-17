export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured in Vercel Environment Variables.',
    });
  }

  try {
    const {
      fileBase64,
      mimeType,
      partnerNames = [],
      packVariants = ['1 kg', '5 kg', '10 kg', '25 kg'],
    } = req.body || {};

    if (!fileBase64 || !mimeType) {
      return res.status(400).json({ error: 'Missing fileBase64 or mimeType.' });
    }

    const prompt = `You are a Purchase Order (PO) parser for a gardening & horticulture factory (Naturally Green / eNGe).
Extract the PO header details and ALL product line items from this Purchase Order PDF or image (Blinkit, Zepto, Kyari, TrustBasket, or other partners).

STRICT RULES:
1. "detectedPartnerName": Match to one of these partner names if applicable: ${JSON.stringify(partnerNames)}. (Note: Blinkit / Blink Commerce POs for Kyari products should match "Kyari" if "Kyari" is in the list, otherwise pick the closest match or buyer name.)
2. "po_number": Exact PO / R.O. number string.
3. "po_date": PO date formatted strictly as YYYY-MM-DD (or "" if missing).
4. "expected_dispatch_date": Delivery / dispatch date formatted strictly as YYYY-MM-DD (or "" if missing).
5. "destination_warehouse": Delivery warehouse / feeder name & city (e.g. "BCPL Chennai C6 - Feeder" or "Zepto Warehouse").
6. "total_amount": Grand total / Net amount in INR as a number (e.g. 25036.5).
7. "items": Array of EVERY product row in the table. Ignore summary rows, totals, GST summaries, terms, and headers. For each item:
   - "sku_code": Item code / SKU / EAN / UPC if present, else "".
   - "product_name": Clean full product name (join multi-line wrapped descriptions into one clean line).
   - "pack_variant": Pick the closest matching pack weight from ${JSON.stringify(packVariants)} based on the product description (default to "${packVariants[0] || '1 kg'}" if unclear or if it's a small pack/packet/1 unit).
   - "quantity": Integer quantity ordered (from Qty column — NEVER price, MRP, rate, HSN, or margin).
   - "unit_price": Landing rate or basic cost price per unit as a number (0 if not shown).
   - "line_total": Total amount for that line as a number (or quantity * unit_price).

Return ONLY valid JSON matching this exact structure:
{
  "detectedPartnerName": "Kyari",
  "po_number": "52336010018046",
  "po_date": "2026-11-28",
  "expected_dispatch_date": "2026-11-29",
  "destination_warehouse": "BCPL Chennai C6 - Feeder",
  "total_amount": 25036.5,
  "items": [
    {
      "sku_code": "10188077",
      "product_name": "Kyari Premium Potting Soil Mix (Pack) (1 unit)",
      "pack_variant": "1 kg",
      "quantity": 210,
      "unit_price": 42,
      "line_total": 8820
    }
  ]
}`;

    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    let lastError = 'Unknown Gemini API error';

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: fileBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        lastError = data?.error?.message || `HTTP ${response.status} from ${model}`;
        continue;
      }

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        lastError = `Empty response from ${model}`;
        continue;
      }

      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanedJson);
      const validVariants = new Set(packVariants);
      const defaultVariant = packVariants[0] || '1 kg';

      const items = (Array.isArray(parsed.items) ? parsed.items : [])
        .map((it) => {
          const qty = Math.max(0, parseInt(it.quantity, 10) || 0);
          const unitPrice = Number(it.unit_price) || 0;
          const lineTotal =
            Number(it.line_total) || +(qty * unitPrice).toFixed(2);
          const pv = validVariants.has(it.pack_variant)
            ? it.pack_variant
            : defaultVariant;
          return {
            sku_code: String(it.sku_code || '').trim(),
            product_name: String(it.product_name || '').trim(),
            pack_variant: pv,
            quantity: qty,
            unit_price: unitPrice,
            line_total: lineTotal,
          };
        })
        .filter((it) => it.product_name && it.quantity > 0);

      return res.status(200).json({
        detectedPartnerName: String(parsed.detectedPartnerName || '').trim(),
        po_number: String(parsed.po_number || '').trim(),
        po_date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.po_date || '') ? parsed.po_date : '',
        expected_dispatch_date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.expected_dispatch_date || '')
          ? parsed.expected_dispatch_date
          : '',
        destination_warehouse: String(parsed.destination_warehouse || '').trim(),
        total_amount: Number(parsed.total_amount) || 0,
        items,
        modelUsed: model,
      });
    }

    return res.status(502).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse PO document.' });
  }
}
