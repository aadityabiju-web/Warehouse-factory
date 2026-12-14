import * as XLSX from 'xlsx';

export function exportMonthlyExcel({
  year,
  monthIndex,
  monthlyDays,
  ngOrders = [],
  purchaseOrders = [],
  partners = []
}) {
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthName = new Date(year, monthIndex, 1).toLocaleString('en-IN', {
    month: 'short',
    year: 'numeric'
  });
  const partnerMap = new Map(partners.map((p) => [p.id, p.name]));

  // Sheet 1: Daily Production Summary
  const summaryRows = monthlyDays
    .filter((d) => d.totalGiven > 0 || d.totalMade > 0)
    .map((d) => ({
      Date: d.dateKey,
      'Fast Ordered': d.fastOrdered,
      'Fast Loaded': d.fastLoaded,
      'Super Ordered': d.superOrdered,
      'Super Loaded': d.superLoaded,
      'Porter Ordered': d.porterOrdered || 0,
      'Porter Loaded': d.porterLoaded || 0,
      'White-Label Given': d.wlGiven,
      'White-Label Packed': d.wlMade,
      'Total Load Given': d.totalGiven,
      'Total Made / Loaded': d.totalMade,
      'Completion %': d.completionPct !== null ? `${d.completionPct}%` : '0%'
    }));

  // Sheet 2: NG Vehicle Loads & Shortages
  const ngRows = [];
  for (const o of ngOrders) {
    if (!(o.order_date || '').startsWith(monthPrefix)) continue;
    for (const it of o.items || []) {
      const ord = Number(it.ordered_qty) || 0;
      const ld = Number(it.loaded_qty) || 0;
      const shortage = Math.max(0, ord - ld);
      ngRows.push({
        Date: o.order_date,
        'Order Code': o.order_code,
        Vehicle: o.vehicle_type,
        'Vehicle No': o.vehicle_number || '',
        OTP: o.dispatch_otp || '',
        Status: o.status,
        'Route / Note': o.nursery_note || '',
        Product: it.product_name,
        'Ordered Qty': ord,
        'Loaded Qty': ld,
        'Shortage Qty': shortage
      });
    }
  }

  // Sheet 3: White-Label POs
  const poRows = [];
  for (const po of purchaseOrders) {
    if (!(po.po_date || '').startsWith(monthPrefix) && !(po.received_at || '').startsWith(monthPrefix)) {
      continue;
    }
    const partnerName = partnerMap.get(po.partner_id) || 'Partner';
    for (const it of po.items || []) {
      poRows.push({
        'PO Date': po.po_date,
        'PO Number': po.po_number,
        Partner: partnerName,
        Status: po.status,
        'Expected Dispatch': po.expected_dispatch_date,
        'Actual Dispatch': po.dispatched_at ? po.dispatched_at.slice(0, 10) : '',
        Product: it.product_name,
        'Pack Variant': it.pack_variant,
        Quantity: it.quantity,
        'Line Total (INR)': it.line_total || 0,
        Packed: it.is_packed ? 'Yes' : 'No'
      });
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryRows.length ? summaryRows : [{ Message: 'No records for this month' }]),
    'Daily Summary'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(ngRows.length ? ngRows : [{ Message: 'No NG vehicle orders for this month' }]),
    'NG Vehicles & Shortages'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(poRows.length ? poRows : [{ Message: 'No White-Label POs for this month' }]),
    'White-Label POs'
  );

  XLSX.writeFile(wb, `Warehouse_Monthly_Report_${monthName.replace(/\s+/g, '_')}.xlsx`);
}
