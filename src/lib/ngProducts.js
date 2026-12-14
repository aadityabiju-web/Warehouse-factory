// Exact NG Local Nursery Products, Vehicles & Monthly Demand/Completion Gradient Helpers

export const NG_PRODUCTS = [
  { name: '1kg Manure (30pcs)', category: 'Manure', unitLabel: 'bundles' },
  { name: '1kg Manure (25pcs)', category: 'Manure', unitLabel: 'bundles' },
  { name: '5kg Manure', category: 'Manure', unitLabel: 'bags' },
  { name: '10kg Manure', category: 'Manure', unitLabel: 'bags' },
  { name: '25kg Manure', category: 'Manure', unitLabel: 'bags' },
  { name: '1kg Cocopeat', category: 'Cocopeat', unitLabel: 'packs' },
  { name: '5kg Cocopeat', category: 'Cocopeat', unitLabel: 'bags' },
  { name: '10kg Cocopeat', category: 'Cocopeat', unitLabel: 'bags' },
  { name: '25kg Cocopeat', category: 'Cocopeat', unitLabel: 'bags' },
  { name: '10kg Potting mix', category: 'Potting Mix', unitLabel: 'bags' }
];

export const NG_VEHICLES = [
  { id: 'Fast', label: 'Fast Vehicle', color: '#0369A1', badgeCls: 'bg-sky-600 text-white' },
  { id: 'Super', label: 'Super Vehicle', color: '#02682F', badgeCls: 'bg-brand-600 text-white' },
  { id: 'Porter', label: 'Porter Vehicle', color: '#7C3AED', badgeCls: 'bg-violet-600 text-white' }
];

// Build day-by-day totals for a given YYYY-MM month across NG orders AND White-Label POs
export function buildMonthlyProductionLog(year, monthIndex, ngOrders = [], purchaseOrders = []) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    let ngOrdered = 0;
    let ngLoaded = 0;
    let fastOrdered = 0;
    let fastLoaded = 0;
    let superOrdered = 0;
    let superLoaded = 0;
    let porterOrdered = 0;
    let porterLoaded = 0;

    for (const o of ngOrders) {
      if ((o.order_date || '').slice(0, 10) !== dateKey) continue;
      for (const it of o.items || []) {
        const ord = Number(it.ordered_qty) || 0;
        const ld = Number(it.loaded_qty) || 0;
        ngOrdered += ord;
        ngLoaded += ld;
        if (o.vehicle_type === 'Fast') {
          fastOrdered += ord;
          fastLoaded += ld;
        } else if (o.vehicle_type === 'Porter') {
          porterOrdered += ord;
          porterLoaded += ld;
        } else {
          superOrdered += ord;
          superLoaded += ld;
        }
      }
    }

    // White-label factory load issued on that day vs packed on that day
    let wlGiven = 0;
    let wlMade = 0;
    for (const po of purchaseOrders) {
      const issuedKey = (po.issued_to_warehouse_at || po.received_at || '').slice(0, 10);
      if (issuedKey === dateKey) {
        wlGiven += (po.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0);
      }
      for (const it of po.items || []) {
        if (it.is_packed && (it.packed_at || po.packing_completed_at || '').slice(0, 10) === dateKey) {
          wlMade += Number(it.quantity) || 0;
        }
      }
    }

    const totalGiven = ngOrdered + wlGiven;
    const totalMade = ngLoaded + wlMade;
    const completionPct =
      totalGiven > 0 ? Math.min(100, Math.round((totalMade / totalGiven) * 100)) : totalMade > 0 ? 100 : null;

    days.push({
      day: d,
      dateKey,
      ngOrdered,
      ngLoaded,
      fastOrdered,
      fastLoaded,
      superOrdered,
      superLoaded,
      porterOrdered,
      porterLoaded,
      wlGiven,
      wlMade,
      totalGiven,
      totalMade,
      completionPct
    });
  }

  const maxDemand = Math.max(1, ...days.map((x) => x.totalGiven));
  return days.map((d) => ({
    ...d,
    demandRatio: d.totalGiven / maxDemand
  }));
}

// Smooth red -> amber -> yellow -> light green -> deep green gradient for completion %
export function getCompletionGradientStyle(pct, demandRatio = 0) {
  if (pct === null) {
    return { backgroundColor: '#f8fafc', color: '#94a3b8', borderColor: '#e2e8f0' };
  }
  // Map 0..100% to hue 0 (red) -> 42 (amber) -> 142 (green)
  const clamped = Math.max(0, Math.min(100, pct));
  const hue = Math.round((clamped / 100) * 142);
  // Higher demand makes the color richer/deeper
  const lightness = Math.round(92 - demandRatio * 22);
  const saturation = Math.round(62 + demandRatio * 20);
  const textColor = lightness < 74 ? '#0f172a' : '#1e293b';
  return {
    backgroundColor: `hsl(${hue}, ${saturation}%, ${lightness}%)`,
    color: textColor,
    borderColor: `hsl(${hue}, ${Math.min(90, saturation + 10)}%, ${Math.max(40, lightness - 18)}%)`
  };
}
