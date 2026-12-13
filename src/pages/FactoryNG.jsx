import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Check, RefreshCw, Package, AlertTriangle } from 'lucide-react';
import PinModal from '../components/PinModal';

export default function FactoryNG({
  data,
  onUpdateNGItemLoaded,
  onCloseNGShortage,
  onRefresh
}) {
  const { ng_orders = [], settings } = data;
  const [selectedVehicle, setSelectedVehicle] = useState('Fast');
  const [draftQty, setDraftQty] = useState({});
  const [pendingAction, setPendingAction] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const activeVehicleOrders = useMemo(
    () =>
      ng_orders
        .filter(
          (o) =>
            o.vehicle_type === selectedVehicle &&
            o.status !== 'loaded' &&
            o.status !== 'dispatched_short'
        )
        .sort((a, b) => new Date(a.order_date) - new Date(b.order_date)),
    [ng_orders, selectedVehicle]
  );

  const fastCount = ng_orders.filter(
    (o) =>
      o.vehicle_type === 'Fast' &&
      o.status !== 'loaded' &&
      o.status !== 'dispatched_short'
  ).length;
  const superCount = ng_orders.filter(
    (o) =>
      o.vehicle_type === 'Super' &&
      o.status !== 'loaded' &&
      o.status !== 'dispatched_short'
  ).length;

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
      await onUpdateNGItemLoaded(act.order, act.itemId, act.loadedQty);
    } else if (act.type === 'close_short') {
      await onCloseNGShortage(act.order);
    }
    await onRefresh();
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      <header className="sticky top-0 z-20 bg-slate-900 text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600">
              <Truck className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">NG VEHICLE LOADING</h1>
              <p className="text-xs text-slate-300">Enter loaded qty & confirm with PIN</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/factory"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <Package className="h-4 w-4" />
              White-Label POs
            </Link>
            <button
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-xs font-bold text-white active:scale-95"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 px-4 pb-3">
          <button
            onClick={() => setSelectedVehicle('Fast')}
            className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-lg font-black transition ${
              selectedVehicle === 'Fast'
                ? 'bg-sky-500 text-white shadow-lg'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-6 w-6" />
            FAST ({fastCount})
          </button>
          <button
            onClick={() => setSelectedVehicle('Super')}
            className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 text-lg font-black transition ${
              selectedVehicle === 'Super'
                ? 'bg-brand-600 text-white shadow-lg'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-6 w-6" />
            SUPER ({superCount})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-5">
        {activeVehicleOrders.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-sm border border-slate-200">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="h-12 w-12 stroke-[3]" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-slate-900">
              {selectedVehicle.toUpperCase()} VEHICLE LOADED!
            </h2>
            <p className="mt-1 text-base text-slate-500">
              No pending NG loads for {selectedVehicle} right now.
            </p>
          </div>
        ) : (
          activeVehicleOrders.map((order) => {
            const totalOrdered = order.items.reduce((s, i) => s + (Number(i.ordered_qty) || 0), 0);
            const totalLoaded = order.items.reduce((s, i) => s + (Number(i.loaded_qty) || 0), 0);
            const hasShortage = totalLoaded < totalOrdered;

            return (
              <div
                key={order.id}
                className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm"
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-white ${
                    selectedVehicle === 'Fast' ? 'bg-sky-600' : 'bg-brand-600'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold uppercase opacity-90">
                      {order.vehicle_type} VEHICLE • {order.order_date}
                    </div>
                    <div className="text-2xl font-black">{order.order_code}</div>
                    {order.nursery_note && (
                      <div className="text-xs font-semibold opacity-95 mt-0.5">
                        Route: {order.nursery_note}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl bg-black/20 px-4 py-2 text-right">
                    <div className="text-xl font-black">
                      {totalLoaded} / {totalOrdered}
                    </div>
                    <div className="text-[11px] font-bold uppercase">LOADED</div>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 p-4 space-y-3">
                  {order.items.map((item) => {
                    const isComplete = Number(item.loaded_qty) >= Number(item.ordered_qty);
                    const currentInput =
                      draftQty[item.id] !== undefined
                        ? draftQty[item.id]
                        : item.loaded_qty > 0
                        ? item.loaded_qty
                        : item.ordered_qty;

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 border-2 ${
                          isComplete
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-[180px] flex-1">
                          <div className="text-xl font-black text-slate-900">
                            {item.product_name}
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-sm font-bold">
                            <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-white">
                              NEED: {item.ordered_qty}
                            </span>
                            <span className="text-emerald-700">
                              LOADED: {item.loaded_qty}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-center">
                            <label className="block text-[10px] font-extrabold uppercase text-slate-500">
                              Loaded Qty
                            </label>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="0"
                              value={currentInput}
                              onChange={(e) =>
                                setDraftQty((prev) => ({
                                  ...prev,
                                  [item.id]: Math.max(0, parseInt(e.target.value, 10) || 0)
                                }))
                              }
                              className="mt-0.5 h-14 w-24 rounded-2xl border-2 border-slate-300 bg-white text-center text-2xl font-black text-slate-900"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({
                                type: 'item',
                                order,
                                itemId: item.id,
                                loadedQty: Number(currentInput) || 0
                              })
                            }
                            className="mt-4 flex h-14 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 text-base font-black text-white shadow active:scale-95 hover:bg-emerald-700"
                          >
                            <Check className="h-6 w-6 stroke-[3]" />
                            SAVE
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Allow closing/dispatching vehicle even when loaded quantity is lower */}
                <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-600">
                    {hasShortage
                      ? `Vehicle taking fewer items (${totalOrdered - totalLoaded} short)? Tap below once loaded.`
                      : 'All items saved.'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'close_short', order })}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3.5 text-base font-black text-slate-950 shadow active:scale-95 hover:bg-amber-400"
                  >
                    <AlertTriangle className="h-5 w-5" />
                    VEHICLE LEFT (MARK SHORTAGE)
                  </button>
                </div>
              </div>
            );
          })
        )}
      </main>

      <PinModal
        open={Boolean(pendingAction)}
        title="Factory Loading PIN"
        subtitle={
          pendingAction?.type === 'close_short'
            ? `Dispatch ${selectedVehicle} vehicle with recorded quantities`
            : `Confirm ${pendingAction?.loadedQty ?? 0} loaded into ${selectedVehicle} vehicle`
        }
        expectedPin={settings?.factory_pin || '4321'}
        onSuccess={handlePinSuccess}
        onClose={() => setPendingAction(null)}
      />
    </div>
  );
}
