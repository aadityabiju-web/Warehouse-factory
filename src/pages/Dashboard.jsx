import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Truck,
  Plus,
  Send,
  Pencil,
  Package,
  IndianRupee,
  FileUp
} from 'lucide-react';
import {
  getBufferStatus,
  calculatePOPackingMinutes,
  buildDailyPackingTally,
  computePartnerPaymentLedger,
  formatINR,
  formatDuration
} from '../lib/scheduling';
import EditPOModal from '../components/EditPOModal';

const STATUS_BADGES = {
  queued_buffer: { label: '24h Buffer', cls: 'bg-amber-100 text-amber-800' },
  ready_for_factory: { label: 'At Factory', cls: 'bg-blue-100 text-blue-800' },
  packing: { label: 'Packing Now', cls: 'bg-indigo-100 text-indigo-800' },
  packed: { label: 'Packed ✓', cls: 'bg-emerald-100 text-emerald-800' },
  dispatched: { label: 'Dispatched', cls: 'bg-slate-200 text-slate-700' }
};

export default function Dashboard({
  data,
  onAddPartner,
  onUpdatePO,
  onAcceptNGShortage,
  onRefresh
}) {
  const { partners, pack_variants, purchase_orders, payments, settings, ng_orders = [] } = data;
  const [selectedPartnerId, setSelectedPartnerId] = useState('ALL');
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [newPartnerName, setNewPartnerName] = useState('');
  const [editingPO, setEditingPO] = useState(null);

  const partnerMap = useMemo(
    () => new Map(partners.map((p) => [p.id, p])),
    [partners]
  );

  // Payment overdue notifications across all partners
  const overdueLedgers = useMemo(() => {
    return partners
      .map((partner) =>
        computePartnerPaymentLedger(
          partner,
          purchase_orders.filter((po) => po.partner_id === partner.id),
          payments.filter((pay) => pay.partner_id === partner.id),
          settings?.payment_reminder_days || 11
        )
      )
      .filter((l) => l.overdueCount > 0);
  }, [partners, purchase_orders, payments, settings]);

  const filteredPOs = useMemo(() => {
    const list =
      selectedPartnerId === 'ALL'
        ? purchase_orders
        : purchase_orders.filter((po) => po.partner_id === selectedPartnerId);
    // Queue order: active first, then by expected dispatch date & PO number
    const orderRank = {
      ready_for_factory: 1,
      packing: 1,
      queued_buffer: 2,
      packed: 3,
      dispatched: 4
    };
    return [...list].sort((a, b) => {
      const rDiff = (orderRank[a.status] || 9) - (orderRank[b.status] || 9);
      if (rDiff !== 0) return rDiff;
      return new Date(a.expected_dispatch_date) - new Date(b.expected_dispatch_date);
    });
  }, [purchase_orders, selectedPartnerId]);

  const shortLeadCount = purchase_orders.filter(
    (po) => po.is_short_lead && po.status !== 'dispatched'
  ).length;

  const bufferReadyCount = purchase_orders.filter(
    (po) => getBufferStatus(po).readyToAutoRelease
  ).length;

  const dailyTally = useMemo(
    () => buildDailyPackingTally(filteredPOs, pack_variants),
    [filteredPOs, pack_variants]
  );

  const totalPendingFactoryMinutes = dailyTally.byVariant.reduce(
    (s, v) => s + v.estMinutes,
    0
  );
  const dailyCapacityMins = Number(settings?.daily_capacity_minutes) || 2400;
  const capacityPct = Math.min(
    150,
    Math.round((totalPendingFactoryMinutes / dailyCapacityMins) * 100)
  );

  const handleReleaseToFactory = async (po) => {
    const now = new Date().toISOString();
    await onUpdatePO(po.id, {
      status: 'ready_for_factory',
      issued_to_warehouse_at: now
    });
    await onRefresh();
  };

  const handleMarkDispatched = async (po) => {
    const now = new Date().toISOString();
    await onUpdatePO(po.id, {
      status: 'dispatched',
      dispatched_at: now
    });
    await onRefresh();
  };

  const handleCreatePartner = async (e) => {
    e.preventDefault();
    if (!newPartnerName.trim()) return;
    const colors = ['#02682F', '#0369A1', '#CA8A04', '#7C3AED', '#BE123C', '#0F766E'];
    await onAddPartner({
      name: newPartnerName.trim(),
      code: newPartnerName.trim().slice(0, 6).toUpperCase().replace(/\s+/g, ''),
      color_hex: colors[partners.length % colors.length],
      payment_terms_days: settings?.payment_reminder_days || 11,
      default_lead_days: settings?.standard_lead_days || 7
    });
    setNewPartnerName('');
    setShowAddPartner(false);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Alert Strip: NG Shortages, Payments, Short Lead Time, 24h Buffer */}
      <div className="space-y-2.5">
        {ng_orders.filter((o) => o.status === 'shortage_pending').map((o) => {
          const ord = (o.items || []).reduce((s, i) => s + (Number(i.ordered_qty) || 0), 0);
          const ld = (o.items || []).reduce((s, i) => s + (Number(i.loaded_qty) || 0), 0);
          return (
            <div
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-yellow-400 bg-yellow-50 px-4 py-3 text-sm text-slate-900"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                <span>
                  <strong>NG Vehicle Shortage ({o.order_code} • {o.vehicle_type}):</strong> Loaded{' '}
                  <strong>{ld}</strong> of <strong>{ord}</strong>. Accept shortage to clear from factory.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/ng"
                  className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-amber-100"
                >
                  View NG
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await onAcceptNGShortage(o);
                    await onRefresh();
                  }}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400"
                >
                  Accept Shortage
                </button>
              </div>
            </div>
          );
        })}
        {overdueLedgers.map((ledger) => (
          <div
            key={ledger.partner.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <IndianRupee className="h-5 w-5 text-red-600 shrink-0" />
              <span>
                <strong>Payment Overdue ({ledger.partner.name}):</strong> {ledger.overdueCount}{' '}
                dispatched PO(s) crossed {ledger.reminderDays} days —{' '}
                <strong>{formatINR(ledger.overdueAmount)}</strong> pending collection.
              </span>
            </div>
            <Link
              to="/payments"
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              Open Payment Ledger
            </Link>
          </div>
        ))}

        {shortLeadCount > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            <span>
              <strong>{shortLeadCount} PO(s)</strong> have less than{' '}
              {settings?.standard_lead_days || 7} days lead time. Check factory workload before
              releasing early.
            </span>
          </div>
        )}

        {bufferReadyCount > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <Clock className="h-5 w-5 text-blue-600 shrink-0" />
            <span>
              <strong>{bufferReadyCount} PO(s)</strong> completed the 24-hour buffer and are ready
              to release to the factory floor.
            </span>
          </div>
        )}
      </div>

      {/* Partner Tabs + Add Partner + Upload PO */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedPartnerId('ALL')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              selectedPartnerId === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            All Partners ({purchase_orders.length})
          </button>
          {partners.map((partner) => {
            const count = purchase_orders.filter((po) => po.partner_id === partner.id).length;
            const active = selectedPartnerId === partner.id;
            return (
              <button
                key={partner.id}
                onClick={() => setSelectedPartnerId(partner.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: active ? '#ffffff' : partner.color_hex }}
                />
                {partner.name} ({count})
              </button>
            );
          })}
          <button
            onClick={() => setShowAddPartner(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-600 hover:border-brand-600 hover:text-brand-700"
          >
            <Plus className="h-4 w-4" /> Add Partner
          </button>
        </div>

        <Link
          to="/upload"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          <FileUp className="h-4 w-4" /> Upload PO PDF
        </Link>
      </div>

      {/* Add Partner Inline Box */}
      {showAddPartner && (
        <form
          onSubmit={handleCreatePartner}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-brand-50 p-3"
        >
          <input
            type="text"
            placeholder="New partner company name (e.g., Ugaoo)"
            value={newPartnerName}
            onChange={(e) => setNewPartnerName(e.target.value)}
            className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            autoFocus
          />
          <button
            type="submit"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Save Partner
          </button>
          <button
            type="button"
            onClick={() => setShowAddPartner(false)}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Daily Packing Tally + Capacity Meter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="h-5 w-5 text-brand-600" />
              Active Factory Packing Tally (By Weight Variant)
            </h2>
            <p className="text-xs text-slate-500">
              Combined pending units currently released to the packaging floor
            </p>
          </div>
          <div className="w-full sm:w-64">
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Workload: {(totalPendingFactoryMinutes / 60).toFixed(1)} hrs</span>
              <span>Daily Cap: {(dailyCapacityMins / 60).toFixed(0)} hrs ({capacityPct}%)</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  capacityPct > 100
                    ? 'bg-red-500'
                    : capacityPct > 75
                    ? 'bg-amber-500'
                    : 'bg-brand-600'
                }`}
                style={{ width: `${Math.min(100, capacityPct)}%` }}
              />
            </div>
          </div>
        </div>

        {dailyTally.byVariant.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
            No pending packs on the factory floor right now. Release a queued PO below to start.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {dailyTally.byVariant.map((v) => (
              <div
                key={v.variant}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="text-xs font-bold uppercase tracking-wide text-brand-700">
                  {v.variant}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  {v.totalQty.toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  ~{(v.estMinutes / 60).toFixed(1)} hrs • {v.sealingType}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Queued POs Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Purchase Order Queue</h2>
          <span className="text-xs text-slate-500">
            Multiple small POs stay tracked separately by destination
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">PO # & Partner</th>
                <th className="px-4 py-3 font-semibold">Products & Pack Sizes</th>
                <th className="px-4 py-3 font-semibold">Dispatch / Lead</th>
                <th className="px-4 py-3 font-semibold">Status & Timing</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPOs.map((po) => {
                const partner = partnerMap.get(po.partner_id);
                const buf = getBufferStatus(po);
                const estMins = calculatePOPackingMinutes(po.items, pack_variants);
                const packedCount = (po.items || []).filter((i) => i.is_packed).length;
                const totalItems = (po.items || []).length;
                const badge = STATUS_BADGES[po.status] || STATUS_BADGES.queued_buffer;

                return (
                  <tr key={po.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: partner?.color_hex || '#02682F' }}
                        />
                        <span className="font-bold text-slate-900">{po.po_number}</span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-slate-600">
                        {partner?.name || 'Partner'} • {formatINR(po.total_amount)}
                      </div>
                      {po.destination_warehouse && (
                        <div className="mt-0.5 text-[11px] text-slate-500 max-w-[220px] truncate">
                          To: {po.destination_warehouse}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {(po.items || []).map((it) => (
                          <span
                            key={it.id}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                              it.is_packed
                                ? 'bg-emerald-50 text-emerald-800 line-through'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            <strong>{it.quantity}×</strong> {it.pack_variant}
                            <span className="text-slate-500 max-w-[140px] truncate">
                              ({it.product_name})
                            </span>
                          </span>
                        ))}
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        Est. packing: <strong>{(estMins / 60).toFixed(1)} hrs</strong> •{' '}
                        {packedCount}/{totalItems} items ticked
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {po.expected_dispatch_date}
                      </div>
                      <div className="text-[11px] text-slate-500">PO Date: {po.po_date}</div>
                      {po.is_short_lead && po.status !== 'dispatched' && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                          <AlertTriangle className="h-3 w-3" /> &lt;7d Lead
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {buf.inBuffer && (
                        <div className="mt-1 text-[11px] text-amber-700 font-medium">
                          {buf.readyToAutoRelease
                            ? '24h buffer complete'
                            : `${buf.hoursRemaining}h left in 24h buffer`}
                        </div>
                      )}
                      {po.packing_completed_at && (
                        <div className="mt-1 text-[11px] text-emerald-700">
                          Packed in {formatDuration(po.packing_started_at || po.issued_to_warehouse_at, po.packing_completed_at)}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap space-x-1.5">
                      {po.status === 'queued_buffer' && (
                        <button
                          onClick={() => handleReleaseToFactory(po)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Send className="h-3.5 w-3.5" /> Release Now
                        </button>
                      )}
                      {po.status === 'packed' && (
                        <button
                          onClick={() => handleMarkDispatched(po)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Truck className="h-3.5 w-3.5" /> Mark Dispatched
                        </button>
                      )}
                      {po.status !== 'dispatched' && (
                        <button
                          onClick={() => setEditingPO(po)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                      )}
                      {po.status === 'dispatched' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" /> Shipped
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredPOs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                    No POs found for this partner yet. Click <strong>Upload PO PDF</strong> to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingPO && (
        <EditPOModal
          po={editingPO}
          packVariants={pack_variants}
          settings={settings}
          onSave={async (id, updates, items) => {
            await onUpdatePO(id, updates, items);
            await onRefresh();
          }}
          onClose={() => setEditingPO(null)}
        />
      )}
    </div>
  );
}
