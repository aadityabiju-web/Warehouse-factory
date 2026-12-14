import { supabase, isSupabaseConfigured } from './supabase';

const DEMO_STORAGE_KEY = 'warehouse_po_hub_demo_v1';

function buildInitialDemoState() {
  const now = new Date();
  const iso = (daysOffset, hoursOffset = 0) => {
    const d = new Date(now.getTime() + daysOffset * 86400000 + hoursOffset * 3600000);
    return d.toISOString();
  };
  const dateOnly = (daysOffset) => iso(daysOffset).slice(0, 10);

  return {
    settings: {
      id: 1,
      factory_pin: '4321',
      admin_pin: '9999',
      standard_lead_days: 7,
      buffer_hours: 24,
      daily_capacity_minutes: 2400,
      payment_reminder_days: 11,
      auto_cleanup_days: 60
    },
    partners: [
      { id: 'p-kyari', name: 'Kyari', code: 'KYARI', color_hex: '#02682F', payment_terms_days: 11, default_lead_days: 7 },
      { id: 'p-tb', name: 'TrustBasket', code: 'TB', color_hex: '#0369A1', payment_terms_days: 11, default_lead_days: 7 },
      { id: 'p-blinkit', name: 'Blinkit', code: 'BLINKIT', color_hex: '#CA8A04', payment_terms_days: 11, default_lead_days: 7 }
    ],
    pack_variants: [
      { id: 'v-250ml', label: '250 ml', sealing_type: 'Bottle / Seal', minutes_per_unit: 1.2, sort_order: 1 },
      { id: 'v-450gm', label: '450 gm', sealing_type: 'Heat Seal', minutes_per_unit: 1.8, sort_order: 2 },
      { id: 'v-1kg', label: '1 kg', sealing_type: 'Heat Seal (Slowest)', minutes_per_unit: 2.5, sort_order: 3 },
      { id: 'v-2kg', label: '2 kg', sealing_type: 'Heat Seal', minutes_per_unit: 2.0, sort_order: 4 },
      { id: 'v-5kg', label: '5 kg', sealing_type: 'Stitched Bag', minutes_per_unit: 1.5, sort_order: 5 },
      { id: 'v-10kg', label: '10 kg', sealing_type: 'Stitched Bag', minutes_per_unit: 1.2, sort_order: 6 },
      { id: 'v-25kg', label: '25 kg', sealing_type: 'Stitched Bag', minutes_per_unit: 1.4, sort_order: 7 },
      { id: 'v-pcs', label: 'Pieces / Box', sealing_type: 'Manual / Box', minutes_per_unit: 1.0, sort_order: 8 }
    ],
    purchase_orders: [
      {
        id: 'po-demo-1',
        partner_id: 'p-blinkit',
        po_number: '49990010165373',
        po_date: dateOnly(-1),
        received_at: iso(-1, -4),
        release_after_at: iso(0, -4),
        issued_to_warehouse_at: iso(0, -2),
        expected_dispatch_date: dateOnly(6),
        packing_started_at: iso(0, -1),
        packing_completed_at: null,
        dispatched_at: null,
        destination_warehouse: 'BCPL - Bengaluru B5 Feeder Warehouse',
        total_amount: 163470,
        status: 'ready_for_factory',
        is_short_lead: false,
        priority_rank: 10,
        pdf_url: '',
        notes: 'Sample Blinkit RO pre-loaded for preview',
        items: [
          { id: 'i-1', po_id: 'po-demo-1', sku_code: '10350176', product_name: 'Naturally Green Cocopeat (10 kg)', pack_variant: '10 kg', quantity: 136, unit_price: 549, line_total: 74664, is_packed: false, packed_at: null, packed_by_pin: false },
          { id: 'i-2', po_id: 'po-demo-1', sku_code: '10350767', product_name: 'Naturally Green Potting Soil Mix (10 kg)', pack_variant: '10 kg', quantity: 97, unit_price: 498, line_total: 48306, is_packed: false, packed_at: null, packed_by_pin: false },
          { id: 'i-3', po_id: 'po-demo-1', sku_code: '10352268', product_name: 'Naturally Green Plant Pot with Plates (6 pcs)', pack_variant: 'Pieces / Box', quantity: 75, unit_price: 540, line_total: 40500, is_packed: false, packed_at: null, packed_by_pin: false }
        ]
      },
      {
        id: 'po-demo-2',
        partner_id: 'p-kyari',
        po_number: 'P5828389',
        po_date: dateOnly(0),
        received_at: iso(0, -3),
        release_after_at: iso(1, -3),
        issued_to_warehouse_at: null,
        expected_dispatch_date: dateOnly(3),
        packing_started_at: null,
        packing_completed_at: null,
        dispatched_at: null,
        destination_warehouse: 'Zepto BLR-SS-MH-SUMADHURA (BLR135M)',
        total_amount: 90020,
        status: 'queued_buffer',
        is_short_lead: true,
        priority_rank: 20,
        pdf_url: '',
        notes: 'Short lead time (<7 days) — review workload before releasing early',
        items: [
          { id: 'i-4', po_id: 'po-demo-2', sku_code: '1036914', product_name: 'Kyari LECA Clay Balls (2 Kg)', pack_variant: '2 kg', quantity: 80, unit_price: 165.25, line_total: 15600, is_packed: false, packed_at: null, packed_by_pin: false },
          { id: 'i-5', po_id: 'po-demo-2', sku_code: '68975062', product_name: 'Kyari Neem Cake Powder (1 kg)', pack_variant: '1 kg', quantity: 30, unit_price: 66.67, line_total: 2100, is_packed: false, packed_at: null, packed_by_pin: false },
          { id: 'i-6', po_id: 'po-demo-2', sku_code: '1035175', product_name: 'Kyari Nutrix Slow Release Fertilizer (1 kg)', pack_variant: '1 kg', quantity: 80, unit_price: 117.8, line_total: 11120, is_packed: false, packed_at: null, packed_by_pin: false },
          { id: 'i-7', po_id: 'po-demo-2', sku_code: '1036912', product_name: 'Kyari Mealy Bug Control Solution (250 ml)', pack_variant: '250 ml', quantity: 80, unit_price: 165.71, line_total: 13920, is_packed: false, packed_at: null, packed_by_pin: false }
        ]
      },
      {
        id: 'po-demo-3',
        partner_id: 'p-tb',
        po_number: 'TB/OHO/TTK/1226-01',
        po_date: dateOnly(-20),
        received_at: iso(-20),
        release_after_at: iso(-19),
        issued_to_warehouse_at: iso(-19),
        expected_dispatch_date: dateOnly(-13),
        packing_started_at: iso(-19),
        packing_completed_at: iso(-18, 5),
        dispatched_at: iso(-13),
        destination_warehouse: 'Mensa Brand Technologies, Dasanapura',
        total_amount: 88200,
        status: 'dispatched',
        is_short_lead: false,
        priority_rank: 30,
        pdf_url: '',
        notes: 'Dispatched 13 days ago — triggers 11-day payment reminder',
        items: [
          { id: 'i-8', po_id: 'po-demo-3', sku_code: 'T1879', product_name: 'Neem Powder - 450 gm', pack_variant: '450 gm', quantity: 3000, unit_price: 28, line_total: 88200, is_packed: true, packed_at: iso(-18, 5), packed_by_pin: true }
        ]
      }
    ],
    payments: [
      { id: 'pay-demo-1', partner_id: 'p-tb', payment_date: dateOnly(-4), amount: 50000, reference_note: 'NEFT partial lump-sum transfer' }
    ],
    ng_orders: [
      {
        id: 'ng-demo-1',
        order_code: `NG-${dateOnly(0).replace(/-/g, '')}-F01`,
        order_date: dateOnly(0),
        vehicle_type: 'Fast',
        nursery_note: 'Sarjapur Nursery Route',
        status: 'partial',
        items: [
          { id: 'ngi-1', ng_order_id: 'ng-demo-1', product_name: '1kg Manure (30pcs)', ordered_qty: 20, loaded_qty: 20, loaded_at: iso(0), pin_verified: true },
          { id: 'ngi-2', ng_order_id: 'ng-demo-1', product_name: '10kg Cocopeat', ordered_qty: 30, loaded_qty: 15, loaded_at: iso(0), pin_verified: true }
        ]
      }
    ]
  };
}

function loadDemo() {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) {
    const initial = buildInitialDemoState();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  return JSON.parse(raw);
}

function saveDemo(state) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
}

export async function fetchAllData() {
  if (!isSupabaseConfigured) {
    return loadDemo();
  }

  const [
    { data: settingsData, error: sErr },
    { data: partners, error: pErr },
    { data: pack_variants, error: vErr },
    { data: pos, error: poErr },
    { data: items, error: iErr },
    { data: payments, error: payErr }
  ] = await Promise.all([
    supabase.from('app_settings').select('*').eq('id', 1).single(),
    supabase.from('partners').select('*').order('created_at', { ascending: true }),
    supabase.from('pack_variants').select('*').order('sort_order', { ascending: true }),
    supabase.from('purchase_orders').select('*').order('received_at', { ascending: false }),
    supabase.from('po_items').select('*'),
    supabase.from('payments').select('*').order('payment_date', { ascending: false })
  ]);

  if (sErr || pErr || vErr || poErr || iErr || payErr) {
    throw new Error(
      (sErr || pErr || vErr || poErr || iErr || payErr).message
    );
  }

  const itemsByPo = {};
  for (const it of items || []) {
    if (!itemsByPo[it.po_id]) itemsByPo[it.po_id] = [];
    itemsByPo[it.po_id].push(it);
  }

  const purchase_orders = (pos || []).map((po) => ({
    ...po,
    items: itemsByPo[po.id] || []
  }));

  // Fetch NG orders gracefully (won't break dashboard if ng_upgrade.sql isn't run yet)
  let ng_orders = [];
  try {
    const [{ data: ngOrd, error: ngErr }, { data: ngItems, error: ngiErr }] = await Promise.all([
      supabase.from('ng_orders').select('*').order('order_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('ng_order_items').select('*')
    ]);
    if (!ngErr && !ngiErr) {
      const ngItemsByOrd = {};
      for (const it of ngItems || []) {
        if (!ngItemsByOrd[it.ng_order_id]) ngItemsByOrd[it.ng_order_id] = [];
        ngItemsByOrd[it.ng_order_id].push(it);
      }
      ng_orders = (ngOrd || []).map((o) => ({ ...o, items: ngItemsByOrd[o.id] || [] }));
    }
  } catch {
    ng_orders = [];
  }

  return {
    settings: settingsData,
    partners: partners || [],
    pack_variants: pack_variants || [],
    purchase_orders,
    payments: payments || [],
    ng_orders
  };
}

export async function createPartner(partner) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    const row = { id: `p-${Date.now()}`, ...partner };
    state.partners.push(row);
    saveDemo(state);
    return row;
  }
  const { data, error } = await supabase.from('partners').insert(partner).select().single();
  if (error) throw error;
  return data;
}

export async function uploadPOPdfFile(file, poNumber) {
  if (!isSupabaseConfigured || !file) return '';
  const safeName = `${Date.now()}_${(poNumber || 'po').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  const { error } = await supabase.storage.from('po-pdfs').upload(safeName, file, {
    contentType: 'application/pdf',
    upsert: true
  });
  if (error) return '';
  const { data } = supabase.storage.from('po-pdfs').getPublicUrl(safeName);
  return data?.publicUrl || '';
}

export async function createPurchaseOrder(poPayload, itemsPayload) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    const id = `po-${Date.now()}`;
    const newPo = {
      id,
      ...poPayload,
      items: itemsPayload.map((it, idx) => ({
        id: `item-${Date.now()}-${idx}`,
        po_id: id,
        ...it,
        is_packed: false,
        packed_at: null,
        packed_by_pin: false
      }))
    };
    state.purchase_orders.unshift(newPo);
    saveDemo(state);
    return newPo;
  }

  const { data: po, error: poErr } = await supabase
    .from('purchase_orders')
    .insert(poPayload)
    .select()
    .single();
  if (poErr) throw poErr;

  const rows = itemsPayload.map((it) => ({
    po_id: po.id,
    sku_code: it.sku_code || '',
    product_name: it.product_name,
    pack_variant: it.pack_variant || '1 kg',
    quantity: Number(it.quantity) || 1,
    unit_price: Number(it.unit_price) || 0,
    line_total: Number(it.line_total) || 0
  }));

  const { data: insertedItems, error: iErr } = await supabase
    .from('po_items')
    .insert(rows)
    .select();
  if (iErr) throw iErr;

  return { ...po, items: insertedItems || [] };
}

export async function updatePurchaseOrder(poId, updates, updatedItems = null) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.purchase_orders = state.purchase_orders.map((po) => {
      if (po.id !== poId) return po;
      return {
        ...po,
        ...updates,
        updated_at: new Date().toISOString(),
        items: updatedItems ? updatedItems : po.items
      };
    });
    saveDemo(state);
    return;
  }

  const { error } = await supabase
    .from('purchase_orders')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', poId);
  if (error) throw error;

  if (updatedItems) {
    await supabase.from('po_items').delete().eq('po_id', poId);
    const rows = updatedItems.map((it) => ({
      po_id: poId,
      sku_code: it.sku_code || '',
      product_name: it.product_name,
      pack_variant: it.pack_variant || '1 kg',
      quantity: Number(it.quantity) || 1,
      unit_price: Number(it.unit_price) || 0,
      line_total: Number(it.line_total) || 0,
      is_packed: Boolean(it.is_packed),
      packed_at: it.packed_at || null,
      packed_by_pin: Boolean(it.packed_by_pin)
    }));
    const { error: iErr } = await supabase.from('po_items').insert(rows);
    if (iErr) throw iErr;
  }
}

export async function approveFactoryItem(po, itemId) {
  const now = new Date().toISOString();
  const nextItems = po.items.map((it) =>
    it.id === itemId ? { ...it, is_packed: true, packed_at: now, packed_by_pin: true } : it
  );
  const allPacked = nextItems.every((it) => it.is_packed);

  const poUpdates = {
    packing_started_at: po.packing_started_at || now,
    status: allPacked ? 'packed' : 'packing',
    packing_completed_at: allPacked ? now : null
  };

  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.purchase_orders = state.purchase_orders.map((p) =>
      p.id === po.id ? { ...p, ...poUpdates, items: nextItems } : p
    );
    saveDemo(state);
    return;
  }

  const { error: itemErr } = await supabase
    .from('po_items')
    .update({ is_packed: true, packed_at: now, packed_by_pin: true })
    .eq('id', itemId);
  if (itemErr) throw itemErr;

  const { error: poErr } = await supabase
    .from('purchase_orders')
    .update({ ...poUpdates, updated_at: now })
    .eq('id', po.id);
  if (poErr) throw poErr;
}

export async function approveEntirePOFactory(po) {
  const now = new Date().toISOString();
  const poUpdates = {
    packing_started_at: po.packing_started_at || now,
    packing_completed_at: now,
    status: 'packed'
  };

  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.purchase_orders = state.purchase_orders.map((p) =>
      p.id === po.id
        ? {
            ...p,
            ...poUpdates,
            items: p.items.map((it) => ({ ...it, is_packed: true, packed_at: it.packed_at || now, packed_by_pin: true }))
          }
        : p
    );
    saveDemo(state);
    return;
  }

  await supabase
    .from('po_items')
    .update({ is_packed: true, packed_at: now, packed_by_pin: true })
    .eq('po_id', po.id);
  await supabase
    .from('purchase_orders')
    .update({ ...poUpdates, updated_at: now })
    .eq('id', po.id);
}

export async function adminDeletePO(poId) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.purchase_orders = state.purchase_orders.filter((p) => p.id !== poId);
    saveDemo(state);
    return;
  }
  const { error } = await supabase.from('purchase_orders').delete().eq('id', poId);
  if (error) throw error;
}

export async function recordPayment(payment) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.payments.unshift({ id: `pay-${Date.now()}`, ...payment, created_at: new Date().toISOString() });
    saveDemo(state);
    return;
  }
  const { error } = await supabase.from('payments').insert(payment);
  if (error) throw error;
}

export async function updateAppSettings(updates) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.settings = { ...state.settings, ...updates };
    saveDemo(state);
    return;
  }
  const { error } = await supabase
    .from('app_settings')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', 1);
  if (error) throw error;
}

export async function savePackVariant(variant) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    if (variant.id) {
      state.pack_variants = state.pack_variants.map((v) => (v.id === variant.id ? { ...v, ...variant } : v));
    } else {
      state.pack_variants.push({ id: `v-${Date.now()}`, ...variant });
    }
    saveDemo(state);
    return;
  }

  if (variant.id) {
    const { error } = await supabase
      .from('pack_variants')
      .update({
        label: variant.label,
        sealing_type: variant.sealing_type,
        minutes_per_unit: Number(variant.minutes_per_unit)
      })
      .eq('id', variant.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('pack_variants').insert({
      label: variant.label,
      sealing_type: variant.sealing_type,
      minutes_per_unit: Number(variant.minutes_per_unit),
      sort_order: Number(variant.sort_order) || 99
    });
    if (error) throw error;
  }
}

export async function createNGOrder(orderPayload, itemsPayload) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    if (!state.ng_orders) state.ng_orders = [];
    const id = `ng-${Date.now()}`;
    const newOrder = {
      id,
      ...orderPayload,
      created_at: new Date().toISOString(),
      items: itemsPayload.map((it, idx) => ({
        id: `ngi-${Date.now()}-${idx}`,
        ng_order_id: id,
        ...it,
        loaded_qty: 0,
        loaded_at: null,
        pin_verified: false
      }))
    };
    state.ng_orders.unshift(newOrder);
    saveDemo(state);
    return newOrder;
  }

  const { data: ord, error: ordErr } = await supabase
    .from('ng_orders')
    .insert(orderPayload)
    .select()
    .single();
  if (ordErr) throw ordErr;

  const rows = itemsPayload.map((it) => ({
    ng_order_id: ord.id,
    product_name: it.product_name,
    ordered_qty: Number(it.ordered_qty) || 0,
    loaded_qty: 0
  }));

  const { data: insertedItems, error: iErr } = await supabase
    .from('ng_order_items')
    .insert(rows)
    .select();
  if (iErr) throw iErr;

  return { ...ord, items: insertedItems || [] };
}

export async function updateNGItemLoaded(order, itemId, loadedQty) {
  const now = new Date().toISOString();
  const nextItems = (order.items || []).map((it) =>
    it.id === itemId
      ? { ...it, loaded_qty: Number(loadedQty) || 0, loaded_at: now, pin_verified: true }
      : it
  );
  const allLoaded = nextItems.every((it) => Number(it.loaded_qty) >= Number(it.ordered_qty));
  const anyLoaded = nextItems.some((it) => Number(it.loaded_qty) > 0);
  const nextStatus = allLoaded ? 'loaded' : anyLoaded ? 'partial' : 'pending';

  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.ng_orders = (state.ng_orders || []).map((o) =>
      o.id === order.id ? { ...o, status: nextStatus, updated_at: now, items: nextItems } : o
    );
    saveDemo(state);
    return;
  }

  const { error: iErr } = await supabase
    .from('ng_order_items')
    .update({ loaded_qty: Number(loadedQty) || 0, loaded_at: now, pin_verified: true })
    .eq('id', itemId);
  if (iErr) throw iErr;

  const { error: oErr } = await supabase
    .from('ng_orders')
    .update({ status: nextStatus, updated_at: now })
    .eq('id', order.id);
  if (oErr) throw oErr;
}

export async function flagNGShortagePending(order) {
  const now = new Date().toISOString();
  const totalOrdered = (order.items || []).reduce((s, i) => s + (Number(i.ordered_qty) || 0), 0);
  const totalLoaded = (order.items || []).reduce((s, i) => s + (Number(i.loaded_qty) || 0), 0);
  const nextStatus = totalLoaded >= totalOrdered ? 'loaded' : 'shortage_pending';

  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.ng_orders = (state.ng_orders || []).map((o) =>
      o.id === order.id
        ? { ...o, status: nextStatus, dispatched_at: nextStatus === 'loaded' ? now : null, updated_at: now }
        : o
    );
    saveDemo(state);
    return;
  }

  const { error } = await supabase
    .from('ng_orders')
    .update({
      status: nextStatus,
      dispatched_at: nextStatus === 'loaded' ? now : null,
      updated_at: now
    })
    .eq('id', order.id);
  if (error) throw error;
}

export async function acceptNGShortage(order) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.ng_orders = (state.ng_orders || []).map((o) =>
      o.id === order.id ? { ...o, status: 'dispatched_short', dispatched_at: now, updated_at: now } : o
    );
    saveDemo(state);
    return;
  }

  const { error } = await supabase
    .from('ng_orders')
    .update({ status: 'dispatched_short', dispatched_at: now, updated_at: now })
    .eq('id', order.id);
  if (error) throw error;
}

export async function adminDeleteNGOrder(ngOrderId) {
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.ng_orders = (state.ng_orders || []).filter((o) => o.id !== ngOrderId);
    saveDemo(state);
    return;
  }
  const { error } = await supabase.from('ng_orders').delete().eq('id', ngOrderId);
  if (error) throw error;
}

export async function cleanupOldRecords(retentionDays = 60) {
  const days = Number(retentionDays);
  if (!days || days <= 0) return { deletedPOs: 0, deletedNG: 0 };

  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const cutoffDate = cutoff.slice(0, 10);

  if (!isSupabaseConfigured) {
    const state = loadDemo();
    const beforePO = state.purchase_orders.length;
    const beforeNG = (state.ng_orders || []).length;
    state.purchase_orders = state.purchase_orders.filter(
      (po) => !(po.status === 'dispatched' && (po.dispatched_at || po.po_date) < cutoffDate)
    );
    state.ng_orders = (state.ng_orders || []).filter(
      (o) => !((o.status === 'loaded' || o.status === 'dispatched_short') && o.order_date < cutoffDate)
    );
    saveDemo(state);
    return {
      deletedPOs: beforePO - state.purchase_orders.length,
      deletedNG: beforeNG - state.ng_orders.length
    };
  }

  const [{ data: delPO }, { data: delNG }] = await Promise.all([
    supabase
      .from('purchase_orders')
      .delete()
      .eq('status', 'dispatched')
      .lt('po_date', cutoffDate)
      .select('id'),
    supabase
      .from('ng_orders')
      .delete()
      .in('status', ['loaded', 'dispatched_short'])
      .lt('order_date', cutoffDate)
      .select('id')
  ]);

  return {
    deletedPOs: (delPO || []).length,
    deletedNG: (delNG || []).length
  };
}

export async function updateNGVehicleDetails(orderId, { vehicle_number, dispatch_otp }) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured) {
    const state = loadDemo();
    state.ng_orders = (state.ng_orders || []).map((o) =>
      o.id === orderId
        ? { ...o, vehicle_number: vehicle_number || '', dispatch_otp: dispatch_otp || '', updated_at: now }
        : o
    );
    saveDemo(state);
    return;
  }

  const { error } = await supabase
    .from('ng_orders')
    .update({
      vehicle_number: vehicle_number || '',
      dispatch_otp: dispatch_otp || '',
      updated_at: now
    })
    .eq('id', orderId);
  if (error) throw error;
}
