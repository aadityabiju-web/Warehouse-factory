import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  Smartphone,
  Factory,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Copy,
  Check,
  AlertTriangle,
  FileSpreadsheet,
  Eraser
} from 'lucide-react';
import {
  buildMonthlyProductionLog,
  getCompletionGradientStyle
} from '../lib/ngProducts';
import { exportMonthlyExcel } from '../lib/excelExport';

const CLEARED_BOARD_KEY = 'ng_cleared_board_ids_v1';

function loadClearedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLEARED_BOARD_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

// Auto-reset threshold: 2:00 AM local time today
function getToday2AMTimestamp() {
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 2, 0, 0, 0);
  if (now < cutoff) {
    cutoff.setDate(cutoff.getDate() - 1);
  }
  return cutoff.getTime();
}

export default function NGDashboard({ data, onAcceptNGShortage, onUpdateNGVehicleDetails, onRefresh }) {
  const { ng_orders = [], purchase_orders = [], partners = [] } = data;
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [copiedKey, setCopiedKey] = useState('');
  const [clearedIds, setClearedIds] = useState(() => loadClearedIds());
  const [vehicleDrafts, setVehicleDrafts] = useState({});
  const [savedVehicleId, setSavedVehicleId] = useState('');

  const cutoff2AM = getToday2AMTimestamp();

  // Live board shows: all unresolved orders + today's (post-2AM) completed orders not manually cleared
  const visibleBoardOrders = useMemo(() => {
    return ng_orders.filter((o) => {
      const isDone = o.status === 'loaded' || o.status === 'dispatched_short';
      if (!isDone) return true;
      if (clearedIds.has(o.id)) return false;
      const ts = new Date(o.dispatched_at || o.updated_at || o.created_at || o.order_date).getTime();
      return ts >= cutoff2AM;
    });
  }, [ng_orders, clearedIds, cutoff2AM]);

  const fastOrders = useMemo(
    () => visibleBoardOrders.filter((o) => o.vehicle_type === 'Fast'),
    [visibleBoardOrders]
  );
  const superOrders = useMemo(
    () => visibleBoardOrders.filter((o) => o.vehicle_type === 'Super'),
    [visibleBoardOrders]
  );
  const porterOrders = useMemo(
    () => visibleBoardOrders.filter((o) => o.vehicle_type === 'Porter'),
    [visibleBoardOrders]
  );

  const completedOnBoardCount = visibleBoardOrders.filter(
    (o) => o.status === 'loaded' || o.status === 'dispatched_short'
  ).length;

  const handleClearCompletedBoard = () => {
    const next = new Set(clearedIds);
    for (const o of visibleBoardOrders) {
      if (o.status === 'loaded' || o.status === 'dispatched_short') {
        next.add(o.id);
      }
    }
    setClearedIds(next);
    localStorage.setItem(CLEARED_BOARD_KEY, JSON.stringify([...next]));
  };

  const monthlyDays = useMemo(
    () => buildMonthlyProductionLog(year, month, ng_orders, purchase_orders),
    [year, month, ng_orders, purchase_orders]
  );

  const monthTotals = useMemo(() => {
    const given = monthlyDays.reduce((s, d) => s + d.totalGiven, 0);
    const made = monthlyDays.reduce((s, d) => s + d.totalMade, 0);
    const ngGiven = monthlyDays.reduce((s, d) => s + d.ngOrdered, 0);
    const ngMade = monthlyDays.reduce((s, d) => s + d.ngLoaded, 0);
    const pct = given > 0 ? Math.min(100, Math.round((made / given) * 100)) : 0;
    return { given, made, ngGiven, ngMade, pct };
  }, [monthlyDays]);

  const monthLabel = new Date(year, month, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric'
  });

  const copyLink = (path, key) => {
    const url = `${window.location.origin}${path}`;
    navigator.clipboard?.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else setMonth((m) => m + 1);
  };

  const handleDownloadExcel = () => {
    exportMonthlyExcel({
      year,
      monthIndex: month,
      monthlyDays,
      ngOrders: ng_orders,
      purchaseOrders: purchase_orders,
      partners
    });
  };

  const renderVehicleColumn = (title, accentCls, orders) => (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className={`flex items-center justify-between px-5 py-3.5 text-white ${accentCls}`}>
        <div className="flex items-center gap-2 font-bold">
          <Truck className="h-5 w-5" />
          <span>{title}</span>
        </div>
        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
          {orders.length} order(s)
        </span>
      </div>

      <div className="divide-y divide-slate-100 p-4 space-y-3 max-h-[460px] overflow-y-auto">
        {orders.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No active orders for {title} right now.
          </p>
        ) : (
          orders.map((o) => {
            const ordSum = (o.items || []).reduce((s, i) => s + (Number(i.ordered_qty) || 0), 0);
            const ldSum = (o.items || []).reduce((s, i) => s + (Number(i.loaded_qty) || 0), 0);
            const shortage = Math.max(0, ordSum - ldSum);
            const pct = ordSum > 0 ? Math.min(100, Math.round((ldSum / ordSum) * 100)) : 0;
            const canAcceptShortage =
              shortage > 0 && o.status !== 'dispatched_short' && o.status !== 'loaded';

            return (
              <div key={o.id} className="pt-3 first:pt-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{o.order_code}</span>
                    <span className="ml-2 text-xs text-slate-500">{o.order_date}</span>
                    {o.nursery_note && (
                      <div className="text-xs text-slate-500">Route: {o.nursery_note}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {shortage > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-3 w-3" /> Short: -{shortage}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        o.status === 'loaded'
                          ? 'bg-emerald-100 text-emerald-800'
                          : o.status === 'dispatched_short'
                          ? 'bg-red-100 text-red-800'
                          : o.status === 'shortage_pending' || o.status === 'partial'
                          ? 'bg-yellow-200 text-slate-950'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {ldSum} / {ordSum} ({pct}%)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {(o.items || []).map((it) => {
                    const itemShort = Math.max(
                      0,
                      (Number(it.ordered_qty) || 0) - (Number(it.loaded_qty) || 0)
                    );
                    return (
                      <div
                        key={it.id}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs border ${
                          itemShort > 0 && it.loaded_qty > 0
                            ? 'bg-yellow-50 border-yellow-300'
                            : it.loaded_qty >= it.ordered_qty
                            ? 'bg-green-50 border-green-200'
                            : 'bg-slate-50 border-slate-200/70'
                        }`}
                      >
                        <span className="font-semibold text-slate-800 truncate pr-2">
                          {it.product_name}
                        </span>
                        <span
                          className={`font-extrabold whitespace-nowrap ${
                            it.loaded_qty >= it.ordered_qty
                              ? 'text-green-700'
                              : it.loaded_qty > 0
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {it.loaded_qty}/{it.ordered_qty}
                          {itemShort > 0 && (o.status === 'dispatched_short' || o.status === 'shortage_pending')
                            ? ` (-${itemShort})`
                            : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Vehicle No. & OTP (shows on Factory screen) */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                  <input
                    type="text"
                    placeholder="Vehicle No. (optional)"
                    value={
                      vehicleDrafts[o.id]?.vehicle_number !== undefined
                        ? vehicleDrafts[o.id].vehicle_number
                        : o.vehicle_number || ''
                    }
                    onChange={(e) =>
                      setVehicleDrafts((prev) => ({
                        ...prev,
                        [o.id]: {
                          vehicle_number: e.target.value,
                          dispatch_otp:
                            prev[o.id]?.dispatch_otp !== undefined
                              ? prev[o.id].dispatch_otp
                              : o.dispatch_otp || ''
                        }
                      }))
                    }
                    className="flex-1 min-w-[120px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold uppercase"
                  />
                  <input
                    type="text"
                    placeholder="OTP (optional)"
                    value={
                      vehicleDrafts[o.id]?.dispatch_otp !== undefined
                        ? vehicleDrafts[o.id].dispatch_otp
                        : o.dispatch_otp || ''
                    }
                    onChange={(e) =>
                      setVehicleDrafts((prev) => ({
                        ...prev,
                        [o.id]: {
                          vehicle_number:
                            prev[o.id]?.vehicle_number !== undefined
                              ? prev[o.id].vehicle_number
                              : o.vehicle_number || '',
                          dispatch_otp: e.target.value
                        }
                      }))
                    }
                    className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold tracking-wider"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const d = vehicleDrafts[o.id] || {
                        vehicle_number: o.vehicle_number || '',
                        dispatch_otp: o.dispatch_otp || ''
                      };
                      await onUpdateNGVehicleDetails(o.id, d);
                      setSavedVehicleId(o.id);
                      setTimeout(() => setSavedVehicleId(''), 1800);
                      await onRefresh();
                    }}
                    className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {savedVehicleId === o.id ? 'Saved ✓' : 'Save Details'}
                  </button>
                </div>

                {canAcceptShortage && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-yellow-300 bg-yellow-50 px-3 py-2">
                    <span className="text-xs font-bold text-slate-800">
                      {shortage} unit(s) short — accept to clear from Factory?
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await onAcceptNGShortage(o);
                        await onRefresh();
                      }}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 shadow-sm hover:bg-amber-400"
                    >
                      Accept Shortage & Clear
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {ng_orders
        .filter((o) => o.status === 'shortage_pending')
        .map((o) => {
          const ord = (o.items || []).reduce((s, i) => s + (Number(i.ordered_qty) || 0), 0);
          const ld = (o.items || []).reduce((s, i) => s + (Number(i.loaded_qty) || 0), 0);
          const shortQty = Math.max(0, ord - ld);
          return (
            <div
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-yellow-400 bg-yellow-50 px-4 py-3.5 text-sm text-slate-900 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-slate-950">
                    Shortage Warning: {o.order_code} ({o.vehicle_type} Vehicle) — {shortQty} unit(s) short
                  </div>
                  <div className="text-xs text-slate-700 mt-0.5">
                    Loaded {ld} of {ord}. Accept this shortage to clear the order from the factory screen.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onAcceptNGShortage(o);
                  await onRefresh();
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-400"
              >
                Accept Shortage & Clear Factory
              </button>
            </div>
          );
        })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            NG Local Nursery Vehicles & Monthly Output
          </h2>
          <p className="text-sm text-slate-500">
            Live board resets completed loads daily at 2:00 AM (monthly totals stay saved below).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {completedOnBoardCount > 0 && (
            <button
              type="button"
              onClick={handleClearCompletedBoard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              title="Clears completed loads from the Fast/Super cards while keeping Monthly history"
            >
              <Eraser className="h-4 w-4 text-slate-500" />
              Clear Completed ({completedOnBoardCount})
            </button>
          )}
          <Link
            to="/ng-order"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
          >
            <Smartphone className="h-4 w-4" /> Phone Order Form
          </Link>
          <button
            type="button"
            onClick={() => copyLink('/ng-order', 'phone')}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {copiedKey === 'phone' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            Copy Phone Link
          </button>
          <Link
            to="/factory/ng"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800"
          >
            <Factory className="h-4 w-4" /> Factory NG Screen
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {renderVehicleColumn('Fast Vehicle', 'bg-sky-600', fastOrders)}
        {renderVehicleColumn('Super Vehicle', 'bg-brand-600', superOrders)}
        {renderVehicleColumn('Porter Vehicle', 'bg-violet-600', porterOrders)}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-brand-600" />
              Monthly Load Given vs. Quantity Made ({monthLabel})
            </h3>
            <p className="text-xs text-slate-500">
              Color shifts from <strong className="text-red-600">Red (0%)</strong> →{' '}
              <strong className="text-amber-600">Amber (50%)</strong> →{' '}
              <strong className="text-emerald-700">Green (100% done)</strong>; deeper shade = higher
              daily demand.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Download Excel (.xlsx)
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={prevMonth}
                className="rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[130px] text-center text-sm font-bold text-slate-900">
                {monthLabel}
              </span>
              <button
                onClick={nextMonth}
                className="rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">Total Load Given</div>
            <div className="mt-1 text-2xl font-black text-slate-900">
              {monthTotals.given.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">Total Made / Loaded</div>
            <div className="mt-1 text-2xl font-black text-brand-700">
              {monthTotals.made.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">NG Vehicles (Loaded/Ord)</div>
            <div className="mt-1 text-2xl font-black text-sky-700">
              {monthTotals.ngMade} / {monthTotals.ngGiven}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">Month Completion</div>
            <div className="mt-1 text-2xl font-black text-emerald-700">{monthTotals.pct}%</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {monthlyDays.map((d) => {
            const style = getCompletionGradientStyle(d.completionPct, d.demandRatio);
            return (
              <div
                key={d.dateKey}
                style={style}
                className="rounded-xl border p-2.5 transition"
                title={`${d.dateKey}: Given ${d.totalGiven}, Made ${d.totalMade}`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>{d.day}</span>
                  <span>{d.completionPct !== null ? `${d.completionPct}%` : '—'}</span>
                </div>
                {d.totalGiven > 0 || d.totalMade > 0 ? (
                  <div className="mt-1.5 text-[11px] font-bold leading-tight">
                    <div>In: {d.totalGiven}</div>
                    <div>Done: {d.totalMade}</div>
                  </div>
                ) : (
                  <div className="mt-1.5 text-[10px] opacity-60">No load</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto border-t pt-4">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">Date</th>
                <th className="px-3 py-2 font-semibold text-right">Fast (Loaded/Ord)</th>
                <th className="px-3 py-2 font-semibold text-right">Super (Loaded/Ord)</th>
                <th className="px-3 py-2 font-semibold text-right">Porter (Loaded/Ord)</th>
                <th className="px-3 py-2 font-semibold text-right">White-Label (Done/Given)</th>
                <th className="px-3 py-2 font-semibold text-right">Total Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyDays
                .filter((d) => d.totalGiven > 0 || d.totalMade > 0)
                .map((d) => (
                  <tr key={d.dateKey} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-slate-900">{d.dateKey}</td>
                    <td className="px-3 py-2 text-right font-semibold text-sky-700">
                      {d.fastLoaded} / {d.fastOrdered}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-brand-700">
                      {d.superLoaded} / {d.superOrdered}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-violet-700">
                      {d.porterLoaded || 0} / {d.porterOrdered || 0}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-700">
                      {d.wlMade} / {d.wlGiven}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span
                        style={getCompletionGradientStyle(d.completionPct, d.demandRatio)}
                        className="inline-block rounded-full border px-2.5 py-0.5 font-extrabold"
                      >
                        {d.totalMade} / {d.totalGiven} ({d.completionPct}%)
                      </span>
                    </td>
                  </tr>
                ))}
              {monthlyDays.every((d) => d.totalGiven === 0 && d.totalMade === 0) && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                    No loads recorded in {monthLabel} yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
