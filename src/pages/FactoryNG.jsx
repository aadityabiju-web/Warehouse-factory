import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Check, RefreshCw, Package, AlertTriangle, Clock } from 'lucide-react';
import PinModal from '../components/PinModal';

export default function FactoryNG({
  data,
  onUpdateNGItemLoaded,
  onFlagNGShortage,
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

  const countFor = (v) =>
    ng_orders.filter(
      (o) =>
        o.vehicle_type === v &&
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
    } else if (act.type === 'flag_short') {
      await onFlagNGShortage(act.order);
    }
    await onRefresh();
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      <header className="sticky top-0 z-20 bg-slate-900 text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-600">
              <Truck className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">NG VEHICLE LOADING</h1>
              <p className="text-xs text-slate-300">Green = Full Loaded • Yellow = Shortage</p>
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

        {/* 3-Vehicle Switcher: FAST | SUPER | PORTER */}
        <div className="mx-auto grid max-w-4xl grid-cols-3 gap-2.5 px-4 pb-3">
          <button
            onClick={() => setSelectedVehicle('Fast')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-3.5 text-base sm:text-lg font-black transition ${
              selectedVehicle === 'Fast'
                ? 'bg-sky-500 text-white shadow-lg'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-5 w-5" />
            FAST ({countFor('Fast')})
          </button>
          <button
            onClick={() => setSelectedVehicle('Super')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-3.5 text-base sm:text-lg font-black transition ${
              selectedVehicle === 'Super'
                ? 'bg-green-600 text-white shadow-lg'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-5 w-5" />
            SUPER ({countFor('Super')})
          </button>
          <button
            onClick={() => setSelectedVehicle('Porter')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-3.5 text-base sm:text-lg font-black transition ${
              selectedVehicle === 'Porter'
                ? 'bg-violet-600 text-white shadow-lg'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Truck className="h-5 w-5" />
            PORTER ({countFor('Porter')})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-5">
        {activeVehicleOrders.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-sm border border-slate-200">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-200 text-green-700">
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
            const awaitingApproval = order.status === 'shortage_pending';

            const headerColor =
              selectedVehicle === 'Fast'
                ? 'bg-sky-600'
                : selectedVehicle === 'Porter'
                ? 'bg-violet-600'
                : 'bg-brand-600';

            return (
              <div
                key={order.id}
                className={`overflow-hidden rounded-3xl border-4 bg-white shadow-sm ${
                  awaitingApproval ? 'border-yellow-400' : 'border-slate-200'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-white ${headerColor}`}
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

                {/* Vehicle Number & OTP Display Box (Always shown; never blocks dispatch if blank) */}
                <div className="grid grid-cols-2 gap-3 bg-slate-900 px-5 py-3 text-white">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Vehicle Number
                    </div>
                    <div className="text-lg font-black tracking-wide">
                      {order.vehicle_number?.trim() || '— Not entered —'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Booking / Dispatch OTP
                    </div>
                    <div className="text-2xl font-black tracking-widest text-amber-300">
                      {order.dispatch_otp?.trim() || '—'}
                    </div>
                  </div>
                </div>

                {awaitingApproval && (
                  <div className="bg-yellow-300 px-5 py-3 text-sm font-black text-slate-950 flex items-center gap-2 border-b-2 border-yellow-500">
                    <Clock className="h-5 w-5 shrink-0" />
                    <span>
                      SHORTAGE SENT TO OFFICE — Waiting for Dashboard approval to clear this order.
                    </span>
                  </div>
                )}

                <div className="p-4 space-y-3">
                  {order.items.map((item) => {
                    const ordered = Number(item.ordered_qty) || 0;
                    const loaded = Number(item.loaded_qty) || 0;
                    const isComplete = loaded >= ordered && ordered > 0;
                    const isShort = !isComplete && (loaded > 0 || item.pin_verified);
                    const currentInput =
                      draftQty[item.id] !== undefined
                        ? draftQty[item.id]
                        : loaded > 0
                        ? loaded
                        : ordered;

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 transition ${
                          isComplete
                            ? 'bg-green-200 border-4 border-green-600 shadow-sm'
                            : isShort
                            ? 'bg-yellow-200 border-4 border-yellow-500 shadow-sm'
                            : 'bg-slate-50 border-2 border-slate-200'
                        }`}
                      >
                        <div className="min-w-[180px] flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xl font-black text-slate-950">
                              {item.product_name}
                            </span>
                            {isComplete && (
                              <span className="rounded-full bg-green-600 px-3 py-0.5 text-xs font-black text-white">
                                FULL LOADED ✓
                              </span>
                            )}
                            {isShort && (
                              <span className="rounded-full bg-yellow-500 px-3 py-0.5 text-xs font-black text-slate-950">
                                SHORTAGE (-{ordered - loaded})
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center gap-3 text-sm font-bold">
                            <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-white">
                              NEED: {ordered}
                            </span>
                            <span
                              className={
                                isComplete
                                  ? 'text-green-900 font-black'
                                  : isShort
                                  ? 'text-yellow-950 font-black'
                                  : 'text-slate-700'
                              }
                            >
                              LOADED: {loaded}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-center">
                            <label className="block text-[10px] font-extrabold uppercase text-slate-700">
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
                              className="mt-0.5 h-14 w-24 rounded-2xl border-2 border-slate-400 bg-white text-center text-2xl font-black text-slate-900"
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
                            className={`mt-4 flex h-14 items-center justify-center gap-1.5 rounded-2xl px-5 text-base font-black shadow active:scale-95 ${
                              isComplete
                                ? 'bg-green-700 text-white hover:bg-green-800'
                                : 'bg-green-600 text-white hover:bg-green-700'
                            }`}
                          >
                            <Check className="h-6 w-6 stroke-[3]" />
                            SAVE
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-600">
                    {awaitingApproval
                      ? 'Shortage reported. Office must accept on Dashboard before this clears.'
                      : hasShortage
                      ? `Vehicle taking fewer items (${totalOrdered - totalLoaded} short)? Send shortage warning to office.`
                      : 'All items loaded.'}
                  </div>
                  {!awaitingApproval && hasShortage && (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: 'flag_short', order })}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-yellow-400 border-2 border-yellow-600 px-5 py-3.5 text-base font-black text-slate-950 shadow active:scale-95 hover:bg-yellow-300"
                    >
                      <AlertTriangle className="h-5 w-5" />
                      MARK SHORTAGE (SEND TO OFFICE)
                    </button>
                  )}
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
          pendingAction?.type === 'flag_short'
            ? `Send ${selectedVehicle} shortage warning to office`
            : `Confirm ${pendingAction?.loadedQty ?? 0} loaded into ${selectedVehicle} vehicle`
        }
        expectedPin={settings?.factory_pin || '4321'}
        onSuccess={handlePinSuccess}
        onClose={() => setPendingAction(null)}
      />
    </div>
  );
}
