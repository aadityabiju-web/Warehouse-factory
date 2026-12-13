// Scheduling, 7-day lead-time check, 24h buffer, factory capacity & FIFO payment allocation

export function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return 0;
  const a = new Date(dateStrA);
  const b = new Date(dateStrB);
  const diffMs = b.getTime() - a.getTime();
  return Math.floor(diffMs / 86400000);
}

export function isShortLeadTime(poDate, expectedDispatchDate, standardLeadDays = 7) {
  return daysBetween(poDate, expectedDispatchDate) < standardLeadDays;
}

export function getBufferStatus(po) {
  if (po.status !== 'queued_buffer') {
    return { inBuffer: false, hoursRemaining: 0, readyToAutoRelease: false };
  }
  const now = Date.now();
  const releaseAt = new Date(po.release_after_at).getTime();
  const diffMs = releaseAt - now;
  if (diffMs <= 0) {
    return { inBuffer: true, hoursRemaining: 0, readyToAutoRelease: true };
  }
  return {
    inBuffer: true,
    hoursRemaining: Math.ceil(diffMs / 3600000),
    readyToAutoRelease: false
  };
}

export function calculatePOPackingMinutes(items = [], packVariants = []) {
  const variantMap = new Map(
    packVariants.map((v) => [v.label.toLowerCase(), Number(v.minutes_per_unit) || 1.5])
  );
  return items.reduce((sum, item) => {
    const rate = variantMap.get((item.pack_variant || '').toLowerCase()) || 1.5;
    return sum + (Number(item.quantity) || 0) * rate;
  }, 0);
}

export function assessWorkloadFeasibility(
  newPoMinutes,
  activePOs = [],
  packVariants = [],
  settings = {}
) {
  const dailyCapacity = Number(settings.daily_capacity_minutes) || 2400;
  const existingMinutes = activePOs
    .filter((po) => po.status === 'ready_for_factory' || po.status === 'packing')
    .reduce((sum, po) => sum + calculatePOPackingMinutes(po.items, packVariants), 0);

  const totalMinutes = existingMinutes + newPoMinutes;
  const daysRequired = Math.max(1, Math.ceil(totalMinutes / dailyCapacity));
  const utilizationPct = Math.round((totalMinutes / dailyCapacity) * 100);

  const suggestedDate = new Date();
  // Account for 24h buffer + production days
  suggestedDate.setDate(suggestedDate.getDate() + 1 + daysRequired);

  return {
    existingHours: +(existingMinutes / 60).toFixed(1),
    newPoHours: +(newPoMinutes / 60).toFixed(1),
    dailyCapacityHours: +(dailyCapacity / 60).toFixed(1),
    utilizationPct,
    daysRequired,
    fitsCurrentDay: totalMinutes <= dailyCapacity,
    suggestedDispatchDate: suggestedDate.toISOString().slice(0, 10)
  };
}

export function buildDailyPackingTally(pos = [], packVariants = []) {
  const activePOs = pos.filter(
    (po) => po.status === 'ready_for_factory' || po.status === 'packing'
  );
  const variantMap = new Map(
    packVariants.map((v) => [v.label.toLowerCase(), v])
  );

  const byVariant = {};
  const byProduct = {};

  for (const po of activePOs) {
    for (const item of po.items || []) {
      if (item.is_packed) continue;
      const variantLabel = item.pack_variant || '1 kg';
      const vInfo = variantMap.get(variantLabel.toLowerCase());
      const minsPerUnit = vInfo ? Number(vInfo.minutes_per_unit) : 1.5;

      if (!byVariant[variantLabel]) {
        byVariant[variantLabel] = {
          variant: variantLabel,
          sealingType: vInfo?.sealing_type || 'Standard',
          totalQty: 0,
          estMinutes: 0,
          poCount: new Set()
        };
      }
      byVariant[variantLabel].totalQty += Number(item.quantity) || 0;
      byVariant[variantLabel].estMinutes += (Number(item.quantity) || 0) * minsPerUnit;
      byVariant[variantLabel].poCount.add(po.po_number);

      const prodKey = `${item.product_name}__${variantLabel}`;
      if (!byProduct[prodKey]) {
        byProduct[prodKey] = {
          product_name: item.product_name,
          pack_variant: variantLabel,
          totalQty: 0,
          estMinutes: 0,
          pos: []
        };
      }
      byProduct[prodKey].totalQty += Number(item.quantity) || 0;
      byProduct[prodKey].estMinutes += (Number(item.quantity) || 0) * minsPerUnit;
      byProduct[prodKey].pos.push({ po_number: po.po_number, qty: item.quantity, destination: po.destination_warehouse });
    }
  }

  return {
    byVariant: Object.values(byVariant).map((v) => ({ ...v, poCount: v.poCount.size })),
    byProduct: Object.values(byProduct).sort((a, b) => b.totalQty - a.totalQty)
  };
}

// FIFO Lump-Sum Payment Allocation Ledger
// Partners pay random lump sums rather than per-PO; allocate oldest dispatched POs first
export function computePartnerPaymentLedger(partner, partnerPOs = [], partnerPayments = [], defaultReminderDays = 11) {
  const reminderDays = Number(partner?.payment_terms_days) || Number(defaultReminderDays) || 11;
  const totalCollected = partnerPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  // Order POs oldest first (dispatched POs first by dispatched_at, then remaining POs by po_date)
  const billablePOs = [...partnerPOs]
    .filter((po) => po.status === 'dispatched')
    .sort((a, b) => new Date(a.dispatched_at || a.po_date) - new Date(b.dispatched_at || b.po_date));

  let remainingPool = totalCollected;
  const today = new Date();
  const poBreakdown = [];
  let totalBilled = 0;
  let overdueAmount = 0;
  let overdueCount = 0;

  for (const po of billablePOs) {
    const amount = Number(po.total_amount) || 0;
    totalBilled += amount;
    const paidForThisPO = Math.min(amount, remainingPool);
    remainingPool = Math.max(0, +(remainingPool - paidForThisPO).toFixed(2));
    const balanceDue = +(amount - paidForThisPO).toFixed(2);

    const dispatchDate = new Date(po.dispatched_at || po.expected_dispatch_date || po.po_date);
    const daysSinceDispatch = Math.floor((today.getTime() - dispatchDate.getTime()) / 86400000);
    const isOverdue = balanceDue > 0.5 && daysSinceDispatch >= reminderDays;

    if (isOverdue) {
      overdueAmount += balanceDue;
      overdueCount += 1;
    }

    poBreakdown.push({
      ...po,
      paidAmount: +paidForThisPO.toFixed(2),
      balanceDue,
      paymentStatus: balanceDue <= 0.5 ? 'paid' : paidForThisPO > 0 ? 'partial' : 'unpaid',
      daysSinceDispatch,
      dueInDays: reminderDays - daysSinceDispatch,
      isOverdue
    });
  }

  return {
    partner,
    totalBilled: +totalBilled.toFixed(2),
    totalCollected: +totalCollected.toFixed(2),
    totalPending: +Math.max(0, totalBilled - totalCollected).toFixed(2),
    unallocatedCredit: +remainingPool.toFixed(2),
    overdueAmount: +overdueAmount.toFixed(2),
    overdueCount,
    reminderDays,
    poBreakdown
  };
}

export function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

export function formatDuration(startIso, endIso) {
  if (!startIso || !endIso) return '—';
  const mins = Math.max(1, Math.round((new Date(endIso) - new Date(startIso)) / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}
