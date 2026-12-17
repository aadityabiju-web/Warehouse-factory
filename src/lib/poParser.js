// 100% Free, Private Client-Side PDF PO Parser
// Tailored for Blinkit (PO & R.O.), Kyari/Zepto, and TrustBasket/Mensa + Generic Fallback

export function detectPackVariant(description = '') {
  const d = description.toLowerCase();
  if (/\b25\s*kg\b/.test(d)) return '25 kg';
  if (/\b10\s*kg\b/.test(d)) return '10 kg';
  if (/\b5\s*kg\b/.test(d)) return '5 kg';
  if (/\b2\s*kg\b/.test(d)) return '2 kg';
  if (/\b1\s*kg\b/.test(d)) return '1 kg';
  if (/\b(450|500)\s*(gm|g|grams?)\b/.test(d)) return '450 gm';
  if (/\b(250|200|500)\s*ml\b/.test(d)) return '250 ml';
  if (/\b(\d+)\s*(pcs?|pc|pieces?|pack)\b/.test(d)) return 'Pieces / Box';
  return '1 kg';
}

function normalizeDateToISO(str) {
  if (!str) return '';
  const cleaned = str.trim().replace(/\s+/g, ' ');

  // YYYY-MM-DD
  const isoMatch = cleaned.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = cleaned.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    const dd = dmyMatch[1].padStart(2, '0');
    const mm = dmyMatch[2].padStart(2, '0');
    const yyyy = dmyMatch[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  // Month name format: Dec. 12, 2026 or Nov. 28, 2026
  const months = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };
  const mdyMatch = cleaned.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (mdyMatch) {
    const mm = months[mdyMatch[1].toLowerCase()];
    if (mm) return `${mdyMatch[3]}-${mm}-${mdyMatch[2].padStart(2, '0')}`;
  }

  return '';
}

function addDaysISO(isoDate, days) {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function cleanWrappedNumber(val) {
  return parseFloat(String(val || '').replace(/\s+/g, ''));
}

function cleanWrappedDesc(raw) {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/Pac\s+ket/gi, 'Packet')
    .replace(/Pa\s+ck/gi, 'Pack')
    .replace(/P\s+ack/gi, 'Pack')
    .replace(/Vermicom\s+post/gi, 'Vermicompost')
    .replace(/(\d+)-\s+in-(\d+)/gi, '$1-in-$2')
    .replace(/([a-z])\s+([a-z]{1,2}\))/gi, '$1$2')
    .trim();
}

function parseZeptoKyari(text) {
  const poNo = (text.match(/PO\s*No:\s*([A-Z0-9\-\/]+)/i) || [])[1] || '';
  const poDate = normalizeDateToISO((text.match(/PO\s*Date:\s*([0-9\-/]+)/i) || [])[1]);
  const expectedDelivery = normalizeDateToISO(
    (text.match(/Expected\s*Delivery\s*Date:\s*([0-9\-/]+)/i) || [])[1]
  );
  const grandTotal = parseFloat(
    ((text.match(/Grand\s*Total\s*Amount\s*\(INR\)\s*([0-9,]+\.?\d*)/i) || [])[1] || '0').replace(/,/g, '')
  );

  const destMatch = text.match(/BLR-[A-Z0-9\-]+(?:\s*\([A-Z0-9]+\))?/i);
  const destination = destMatch ? `Zepto ${destMatch[0]}` : 'Zepto Warehouse';

  // Flatten line breaks inside table section for reliable row extraction
  const tableStart = text.indexOf('Sr.');
  const tableEnd = text.indexOf('Total Taxable Amount');
  const tableText =
    tableStart >= 0
      ? text.slice(tableStart, tableEnd > tableStart ? tableEnd : text.length).replace(/\s+/g, ' ')
      : text.replace(/\s+/g, ' ');

  // Each Zepto/Kyari row: <sr> <materialCode 6-9 digits> <desc> <uuid> <hsn 8 digits> <ean 12-14 digits> <qty> <mrp> <unitCost> <taxable> ... <total>
  const rowRegex =
    /\b(\d{1,2})\s+(\d{6,9})\s+(.*?)\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-\s*[0-9a-f]{4}-[0-9a-f]{12})\s+(\d{6,8})\s+(\d{10,14})\s+(\d+)\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s+(?:[0-9.]+%\s+[0-9.]+\s+){3}[0-9.]+%\s+[0-9.]+\s+[0-9.]+\s+([0-9.]+)/gi;

  const items = [];
  let m;
  while ((m = rowRegex.exec(tableText)) !== null) {
    const desc = m[3].replace(/\s+/g, ' ').trim();
    const qty = parseInt(m[7], 10);
    const unitPrice = parseFloat(m[9]);
    const lineTotal = parseFloat(m[11]);
    items.push({
      sku_code: m[2],
      product_name: desc,
      pack_variant: detectPackVariant(desc),
      quantity: qty,
      unit_price: Number.isNaN(unitPrice) ? 0 : unitPrice,
      line_total: Number.isNaN(lineTotal) ? 0 : lineTotal
    });
  }

  return {
    detectedPartnerName: 'Kyari',
    po_number: poNo,
    po_date: poDate || new Date().toISOString().slice(0, 10),
    expected_dispatch_date: expectedDelivery || addDaysISO(poDate, 7),
    destination_warehouse: destination,
    total_amount: grandTotal || items.reduce((s, i) => s + i.line_total, 0),
    items
  };
}

function parseTrustBasket(text) {
  const poNo = (text.match(/PO\s*#:\s*([A-Z0-9\-\/]+)/i) || [])[1] || '';
  const poDate = normalizeDateToISO((text.match(/PO\s*Date:\s*([0-9\/\-]+)/i) || [])[1]);
  const grandTotal = parseFloat(
    ((text.match(/Grand\s*Total\s*\(INR\):\s*([0-9,]+\.?\d*)/i) || [])[1] || '0').replace(/,/g, '')
  );

  const shipMatch = text.match(/Ship\s*To:\s*([^\n]+(?:\n[^\n]+)?)/i);
  const destination = shipMatch
    ? shipMatch[1].replace(/\s+/g, ' ').trim().slice(0, 90)
    : 'Mensa / TrustBasket Warehouse';

  const flatFull = text.replace(/\s+/g, ' ');
  const tStart = flatFull.search(/Total\s*\(Plus\s*Taxes\)\s*\(INR\)/i);
  const tEnd = flatFull.search(/Total\s*Quantity:/i);
  const flat =
    tStart >= 0
      ? flatFull.slice(tStart + 24, tEnd > tStart ? tEnd : flatFull.length).trim()
      : flatFull;
  const items = [];

  // Row pattern: <SKU e.g. T1879> <HSN 6-8 digits possibly split> <Description> <Category> <StyleID> <Color> <Pack of N> <Qty> <MRP> <BasePrice> <Taxable> ... <Total>
  const tbRegex =
    /\b([A-Z0-9]{4,12})\s+(\d{4,6}\s*\d{0,4})\s+(.*?)\s+(?:Garden\s+Accessories|Planters|Fertilizers|Gardening|Seeds|Tools|Home\s*&?\s*Garden)\s+([A-Z0-9\-]+)\s+([A-Za-z\s]+?)\s+Pack\s+of\s+\d+\s+(\d+)\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s+[0-9.]+\s+[0-9.]+\s+[0-9.]+\s+[0-9.]+\s+[0-9.]+\s+\.?[0-9.]+\s+[0-9.]+\s+([0-9.]+)/gi;

  let m;
  while ((m = tbRegex.exec(flat)) !== null) {
    const desc = m[3].replace(/\s+/g, ' ').trim();
    const qty = parseInt(m[6], 10);
    const unitPrice = parseFloat(m[8]);
    const lineTotal = parseFloat(m[10]);
    items.push({
      sku_code: m[1],
      product_name: desc,
      pack_variant: detectPackVariant(desc),
      quantity: qty,
      unit_price: Number.isNaN(unitPrice) ? 0 : unitPrice,
      line_total: Number.isNaN(lineTotal) ? 0 : lineTotal
    });
  }

  // Fallback if category name differs on another TrustBasket PO
  if (items.length === 0) {
    const fallbackMatch = flat.match(
      /Total\s*\(Plus\s*Taxes\)\s*\(INR\)\s+([A-Z0-9]+)\s+[\d\s]+?\s+(.*?)\s+Pack\s+of\s+\d+\s+(\d+)\s+([0-9.]+)\s+([0-9.]+).*?([0-9]+\.\d{2})\s+Total\s+Quantity/i
    );
    if (fallbackMatch) {
      const desc = fallbackMatch[2].replace(/\s+/g, ' ').trim();
      items.push({
        sku_code: fallbackMatch[1],
        product_name: desc,
        pack_variant: detectPackVariant(desc),
        quantity: parseInt(fallbackMatch[3], 10),
        unit_price: parseFloat(fallbackMatch[5]) || 0,
        line_total: parseFloat(fallbackMatch[6]) || grandTotal
      });
    }
  }

  return {
    detectedPartnerName: 'TrustBasket',
    po_number: poNo,
    po_date: poDate || new Date().toISOString().slice(0, 10),
    expected_dispatch_date: addDaysISO(poDate || new Date().toISOString().slice(0, 10), 7),
    destination_warehouse: destination,
    total_amount: grandTotal || items.reduce((s, i) => s + i.line_total, 0),
    items
  };
}

function parseBlinkit(text) {
  const poNo =
    (text.match(/(?:P\.?O\.?|R\.?O\.?)\s*Number\s*:?\s*([A-Z0-9\-]+)/i) || [])[1] || '';
  const dateMatch = text.match(/Date\s*:\s*([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i);
  const poDate = normalizeDateToISO(dateMatch ? dateMatch[1] : '');
  const deliveryMatch = text.match(
    /PO\s*delivery\s*date\s*:\s*([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i
  );
  const expectedDelivery = normalizeDateToISO(deliveryMatch ? deliveryMatch[1] : '');
  const netAmtMatch =
    text.match(/Net\s*amount\s*([0-9,]+\.?\d*)/i) ||
    text.match(/Total\s*Amount\s*([0-9,]+\.?\d*)/i);
  const grandTotal = parseFloat(((netAmtMatch && netAmtMatch[1]) || '0').replace(/,/g, ''));

  const whMatch = text.match(/(BCPL\s*-\s*[^\n]+)/i);
  const destination = whMatch ? whMatch[1].trim() : 'Blinkit Feeder Warehouse';

  // Extract table between "Total Amt" header and "Total Quantity:"
  const startIdx = text.search(/Total\s*\n?\s*Amt/i);
  const endIdx = text.search(/Total\s*Quantity:/i);
  const tableFlat =
    startIdx >= 0
      ? text.slice(startIdx, endIdx > startIdx ? endIdx : text.length).replace(/\s+/g, ' ')
      : text.replace(/\s+/g, ' ');

  const items = [];

  // Format A: Blinkit Purchase Order (15 columns: # ItemCode HSN UPC Desc BasicCost IGST% CESS% AddtCess TaxAmt LandingRate Qty MRP Margin% TotalAmt)
  const poRowRegex =
    /\b(\d{1,3})\s+(\d{5,8}\s*\d{0,3})\s+(\d{4,6}\s*\d{2,4})\s+(\d{5,8}\s*\d{4,7}(?:\s*\d{1,3})?)\s+(.*?)\s+(\d+\.\d{1,2})\s+(\d+\.\d{1,2}|\d+\.\d\s+\d)\s+(\d+\.\d{1,2})\s+(\d\s*\.\s*\d\s*\d|\d+\.\d{1,2})\s+(\d+\.\d{1,2}|\d+\.\d\s+\d)\s+(\d+\.\d{1,2}|\d+\.\d\s+\d)\s+(\d+)\s+(\d+\.\d{1,2})\s+(\d+\.\d{1,2})\s+(\d+\.\d{1,2})/g;

  let m;
  while ((m = poRowRegex.exec(tableFlat)) !== null) {
    const sku = m[2].replace(/\s+/g, '');
    const desc = cleanWrappedDesc(m[5]);
    const landingRate = cleanWrappedNumber(m[11]);
    const qty = parseInt(m[12], 10);
    const lineTotal = cleanWrappedNumber(m[15]);
    items.push({
      sku_code: sku,
      product_name: desc,
      pack_variant: detectPackVariant(desc),
      quantity: qty,
      unit_price: Number.isNaN(landingRate) ? 0 : landingRate,
      line_total: Number.isNaN(lineTotal) ? 0 : lineTotal
    });
  }

  // Format B: Blinkit R.O. (14 columns: # ItemCode HSN UPC Desc CGST% SGST% CESS% AddtCess TaxAmt LandingRate Qty MRP TotalAmt)
  if (items.length === 0) {
    const roRowRegex =
      /\b(\d{1,3})\s+(\d{5,8}\s*\d{0,3})\s+(\d{4,6}\s*\d{2,4})\s+(\d{6,8}\s*\d{5,7}(?:\s*\d{1,3})?)\s+(.*?)\s+(\d+\.\d{2})\s+(\d+\.\d{2})\s+(\d+\.\d{2})\s+(\d\s*\.\s*\d\s*\d|\d+\.\d{2})\s+(\d+\.\d{1,2})\s+(\d+\.\d{1,2}|\d+\.\d\s+\d)\s+(\d+)\s+(\d+\.\d{2})\s+(\d+\.\d{2})/g;

    while ((m = roRowRegex.exec(tableFlat)) !== null) {
      const sku = m[2].replace(/\s+/g, '');
      const desc = cleanWrappedDesc(m[5]);
      const landingRate = cleanWrappedNumber(m[11]);
      const qty = parseInt(m[12], 10);
      const lineTotal = cleanWrappedNumber(m[14]);
      items.push({
        sku_code: sku,
        product_name: desc,
        pack_variant: detectPackVariant(desc),
        quantity: qty,
        unit_price: Number.isNaN(landingRate) ? 0 : landingRate,
        line_total: Number.isNaN(lineTotal) ? 0 : lineTotal
      });
    }
  }

  return {
    detectedPartnerName: 'Blinkit',
    po_number: poNo,
    po_date: poDate || new Date().toISOString().slice(0, 10),
    expected_dispatch_date:
      expectedDelivery || addDaysISO(poDate || new Date().toISOString().slice(0, 10), 7),
    destination_warehouse: destination,
    total_amount: grandTotal || items.reduce((s, i) => s + i.line_total, 0),
    items
  };
}

function parseGeneric(text, fileName = '') {
  const poNo =
    (text.match(/(?:PO\s*(?:No\.?|#|Number)|R\.?O\.?\s*Number|Order\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-\/]+)/i) || [])[1] ||
    fileName.replace(/\.pdf$/i, '').slice(0, 24);
  const poDateMatch = text.match(/(?:PO\s*Date|Order\s*Date|Date)\s*[:\-]?\s*([0-9\/\-]{8,10}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i);
  const poDate = normalizeDateToISO(poDateMatch ? poDateMatch[1] : '') || new Date().toISOString().slice(0, 10);
  const totalMatch = text.match(/(?:Grand\s*Total|Net\s*Amount|Total\s*Amount)[^0-9]*([0-9,]+\.\d{2})/i);
  const totalAmount = parseFloat(((totalMatch && totalMatch[1]) || '0').replace(/,/g, ''));

  return {
    detectedPartnerName: 'Other Partner',
    po_number: poNo,
    po_date: poDate,
    expected_dispatch_date: addDaysISO(poDate, 7),
    destination_warehouse: '',
    total_amount: totalAmount || 0,
    items: [
      {
        sku_code: '',
        product_name: 'Review & enter product from PDF',
        pack_variant: '1 kg',
        quantity: 1,
        unit_price: totalAmount || 0,
        line_total: totalAmount || 0
      }
    ]
  };
}

export function parsePOText(rawText, fileName = '') {
  const upper = (rawText || '').toUpperCase();
  // Check Blinkit first because Blinkit POs for Kyari contain "Select Brands International" / "Kyari"
  if (
    upper.includes('BLINK COMMERCE') ||
    upper.includes('BLINKIT') ||
    upper.includes('RECOMMENDED QUANTITY ORDER')
  ) {
    return parseBlinkit(rawText);
  }
  if (upper.includes('TRUSTBASKET') || upper.includes('MENSA BRAND TECHNOLOGIES')) {
    return parseTrustBasket(rawText);
  }
  if (upper.includes('ZEPTO') || upper.includes('SELECT BRANDS INTERNATIONAL') || upper.includes('KYARI')) {
    return parseZeptoKyari(rawText);
  }
  return parseGeneric(rawText, fileName);
}

export async function extractAndParsePOPdf(file) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    let lastY = null;
    let pageText = '';
    for (const item of content.items) {
      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 4) {
        pageText += '\n';
      } else if (pageText.length > 0 && !pageText.endsWith(' ') && !pageText.endsWith('\n')) {
        pageText += ' ';
      }
      pageText += item.str;
      lastY = item.transform[5];
    }
    fullText += pageText + '\n';
  }

  return parsePOText(fullText, file.name);
}
