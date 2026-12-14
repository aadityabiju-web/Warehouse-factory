import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Package, RefreshCw, Layers, ClipboardList, Truck } from 'lucide-react';
import PinModal from '../components/PinModal';
import { buildDailyPackingTally } from '../lib/scheduling';

export default function FactoryFloor({
  data,
  onApproveItem,
  onApproveWholePO,
  onRefresh
}) {
  const { purchase_orders, partners, pack_variants, settings } = data;
  const [viewMode, setViewMode] = useState('orders'); // 'orders' | 'tally'
  const [pendingAction, setPendingAction] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.id, p])), [partners]);

  const activePOs = useMemo(
    () =>
      purchase_orders
        .filter((po) => po.status === 'ready_for_factory' || po.status === 'packing')
        .sort((a, b) => new Date(a.expected_dispatch_date) - new Date(b.expected_dispatch_date)),
    [purchase_orders]
  );

  const dailyTally = useMemo(
    () => buildDailyPackingTally(activePOs, pack_variants),
    [activePOs, pack_variants]
  );

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePinSuccess = async () => {
    const act = pendingAction;
    setPendingAction(null);
    if (!act) return;
    if (act.type === 'item') {
      await onApproveItem(act.po, act.itemId);
    } else if (act.type === 'po') {
      await onApproveWholePO(act.po);
    }
    await onRefresh();
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Ultra-Simple Top Header for Packaging Unit */}
      <header className="sticky top-0 z-20 bg-brand-700 text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <Package className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">PACKING FLOOR</h1>
              <p className="text-xs text-brand-100">
                {activePOs.length} Active Order(s) to Pack
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/factory/ng"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2.5 text-sm font-black text-slate-900 shadow active:scale-95"
            >
              <Truck className="h-4 w-4" />
              <span>NG Vehicles</span>
            </Link>
            <button
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-sm font-bold text-white active:scale-95 hover:bg-white/25"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Giant 2-Tab Switcher */}
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-2 px-4 pb-3">
          <button
            onClick={() => setViewMode('orders')}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-base font-extrabold transition ${
              viewMode === 'orders'
                ? 'bg-white text-brand-800 shadow'
                : 'bg-brand-800/50 text-brand-100'
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            ORDERS ({activePOs.length})
          </button>
          <button
            onClick={() => setViewMode('tally')}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-base font-extrabold transition ${
              viewMode === 'tally'
                ? 'bg-white text-brand-800 shadow'
                : 'bg-brand-800/50 text-brand-100'
            }`}
          >
            <Layers className="h-5 w-5" />
            DAILY TOTAL
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-5">
        {activePOs.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-sm border border-slate-200">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="h-12 w-12 stroke-[3]" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-slate-900">ALL PACKING DONE!</h2>
            <p className="mt-1 text-base text-slate-500">No pending orders right now.</p>
          </div>
        ) : viewMode === 'tally' ? (
          /* Giant Visual Daily Tally by Weight Variant */
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {dailyTally.byVariant.map((v) => (
                <div
                  key={v.variant}
                  className="rounded-2xl border-2 border-brand-600/20 bg-white p-5 text-center shadow-sm"
                >
                  <span className="inline-block rounded-full bg-brand-600 px-4 py-1 text-sm font-extrabold uppercase text-white">
                    {v.variant}
                  </span>
                  <div className="mt-3 text-5xl font-black text-slate-900">
                    {v.totalQty}
                  </div>
                  <div className="mt-1 text-xs font-bold uppercase text-slate-500">
                    TOTAL PACKS
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200 space-y-3">
              <h3 className="text-lg font-extrabold text-slate-900">PRODUCT TOTALS TODAY</h3>
              {dailyTally.byProduct.map((p, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200"
                >
                  <div>
                    <span className="inline-block rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900 uppercase">
                      {p.pack_variant}
                    </span>
                    <div className="mt-1 text-base font-bold text-slate-900">
                      {p.product_name}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-black text-brand-700">{p.totalQty}</div>
                    <div className="text-[11px] font-bold text-slate-500">PACKS</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Order-by-Order One-Tap Green Tick Cards */
          activePOs.map((po) => {
            const partner = partnerMap.get(po.partner_id);
            const packedCount = po.items.filter((i) => i.is_packed).length;
            const totalCount = po.items.length;

            return (
              <div
                key={po.id}
                className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm"
              >
                {/* Card Header */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-white"
                  style={{ backgroundColor: partner?.color_hex || '#02682F' }}
                >
                  <div>
                    <div className="text-xs font-bold uppercase opacity-90">
                      {partner?.name || 'PARTNER'}
                    </div>
                    <div className="text-2xl font-black tracking-tight">
                      PO #{po.po_number}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="rounded-xl bg-black/20 px-3 py-1.5 text-sm font-extrabold">
                      {packedCount} / {totalCount} DONE
                    </div>
                    <div className="mt-1 text-xs font-semibold opacity-90">
                      Ship: {po.expected_dispatch_date}
                    </div>
                  </div>
                </div>

                {/* Items List with Giant Green Tick Buttons */}
                <div className="divide-y divide-slate-200 p-4 space-y-3">
                  {po.items.map((item) => (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 transition ${
                        item.is_packed
                          ? 'bg-green-200 border-4 border-green-600 shadow-sm'
                          : 'bg-slate-50 border-2 border-slate-200'
                      }`}
                    >
                      <div className="flex-1 min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-slate-900 px-3 py-1 text-sm font-black uppercase text-white">
                            {item.pack_variant}
                          </span>
                          <span className="text-3xl font-black text-brand-700">
                            × {item.quantity}
                          </span>
                        </div>
                        <div
                          className={`mt-2 text-lg font-bold ${
                            item.is_packed ? 'text-emerald-800 line-through' : 'text-slate-900'
                          }`}
                        >
                          {item.product_name}
                        </div>
                      </div>

                      {item.is_packed ? (
                        <div className="flex h-16 w-36 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-black text-white">
                          <Check className="h-7 w-7 stroke-[3]" />
                          DONE
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({ type: 'item', po, itemId: item.id })
                          }
                          className="flex h-16 w-36 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-lg font-black text-white shadow-md active:scale-95 hover:bg-emerald-700"
                        >
                          <Check className="h-7 w-7 stroke-[3]" />
                          TICK
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* One-Tap Approve Entire Order Footer */}
                <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'po', po })}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 py-4 text-lg font-black text-white shadow active:scale-95 hover:bg-brand-700"
                  >
                    <Check className="h-6 w-6 stroke-[3]" />
                    ALL ITEMS PACKED ✓
                  </button>
                </div>
              </div>
            );
          })
        )}
      </main>

      <PinModal
        open={Boolean(pendingAction)}
        title="Factory Approval PIN"
        subtitle="Enter 4-digit PIN to tick as packed"
        expectedPin={settings?.factory_pin || '4321'}
        onSuccess={handlePinSuccess}
        onClose={() => setPendingAction(null)}
      />
    </div>
  );
}
