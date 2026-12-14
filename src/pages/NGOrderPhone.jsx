import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Plus, Minus, Send, CheckCircle2, ArrowLeft } from 'lucide-react';
import { NG_PRODUCTS } from '../lib/ngProducts';

export default function NGOrderPhone({ onCreateNGOrder, onRefresh }) {
  const today = new Date().toISOString().slice(0, 10);
  const [vehicle, setVehicle] = useState('Fast');
  const [orderDate, setOrderDate] = useState(today);
  const [nurseryNote, setNurseryNote] = useState('');
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(NG_PRODUCTS.map((p) => [p.name, 0]))
  );
  const [saving, setSaving] = useState(false);
  const [submittedCode, setSubmittedCode] = useState('');
  const [error, setError] = useState('');

  const totalUnits = Object.values(quantities).reduce((s, v) => s + (Number(v) || 0), 0);
  const selectedCount = Object.values(quantities).filter((v) => Number(v) > 0).length;

  const adjust = (name, delta) => {
    setQuantities((prev) => ({
      ...prev,
      [name]: Math.max(0, (Number(prev[name]) || 0) + delta)
    }));
  };

  const setDirect = (name, val) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setQuantities((prev) => ({ ...prev, [name]: num }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (totalUnits <= 0) {
      setError('Add quantity for at least 1 product before sending.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const code = `NG-${orderDate.replace(/-/g, '')}-${vehicle.slice(0, 1).toUpperCase()}${String(
        Date.now()
      ).slice(-3)}`;
      const items = NG_PRODUCTS.filter((p) => Number(quantities[p.name]) > 0).map((p) => ({
        product_name: p.name,
        ordered_qty: Number(quantities[p.name]),
        loaded_qty: 0
      }));

      await onCreateNGOrder(
        {
          order_code: code,
          order_date: orderDate,
          vehicle_type: vehicle,
          nursery_note: nurseryNote.trim(),
          status: 'pending'
        },
        items
      );
      await onRefresh();
      setSubmittedCode(code);
      setQuantities(Object.fromEntries(NG_PRODUCTS.map((p) => [p.name, 0])));
      setNurseryNote('');
    } catch (err) {
      setError(err.message || 'Could not send order. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-28">
      {/* Compact Mobile Header */}
      <header className="sticky top-0 z-20 bg-brand-700 text-white shadow">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">NG Nursery Load Order</h1>
            <p className="text-xs text-brand-100">Add quantities & send straight to Factory</p>
          </div>
          <Link
            to="/ng"
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-4 space-y-4">
        {submittedCode && (
          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-emerald-900 flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold">Sent to Factory ({submittedCode})!</div>
              <p className="text-xs mt-0.5">
                Factory staff can now see this on the NG Vehicles screen and log loaded quantities.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Vehicle Selector: Fast vs Super */}
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-3">
            <label className="block text-xs font-extrabold uppercase tracking-wide text-slate-500">
              1. Select Vehicle
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {['Fast', 'Super', 'Porter'].map((v) => {
                const active = vehicle === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVehicle(v)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-4 font-extrabold transition active:scale-95 ${
                      active
                        ? v === 'Fast'
                          ? 'border-sky-600 bg-sky-600 text-white shadow'
                          : v === 'Porter'
                          ? 'border-violet-600 bg-violet-600 text-white shadow'
                          : 'border-brand-600 bg-brand-600 text-white shadow'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Truck className="h-6 w-6" />
                    <span className="text-base">{v.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-500">Delivery Date</label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500">
                  Nursery / Route Note
                </label>
                <input
                  type="text"
                  placeholder="Optional route"
                  value={nurseryNote}
                  onChange={(e) => setNurseryNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 10 NG Products Quantity Picker */}
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                2. Enter Product Quantities
              </label>
              <span className="text-xs font-bold text-brand-700">
                {selectedCount} items • {totalUnits} total
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {NG_PRODUCTS.map((prod) => {
                const qty = quantities[prod.name] || 0;
                return (
                  <div
                    key={prod.name}
                    className={`flex items-center justify-between gap-2 py-3 ${
                      qty > 0 ? 'bg-brand-50/40 -mx-2 px-2 rounded-xl' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900">{prod.name}</div>
                      <div className="text-[11px] text-slate-500">{prod.category}</div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjust(prod.name, -5)}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold active:scale-95"
                        aria-label="Decrease by 5"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={qty === 0 ? '' : qty}
                        placeholder="0"
                        onChange={(e) => setDirect(prod.name, e.target.value)}
                        className="h-10 w-16 rounded-xl border-2 border-slate-200 bg-white text-center text-base font-black text-slate-900 focus:border-brand-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => adjust(prod.name, 5)}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-800 font-bold active:scale-95"
                        aria-label="Increase by 5"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sticky Bottom Send Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white p-3 shadow-lg">
            <div className="mx-auto flex max-w-lg items-center gap-3">
              <div className="text-xs">
                <div className="font-extrabold text-slate-900">
                  {vehicle.toUpperCase()} • {totalUnits} units
                </div>
                <div className="text-slate-500">{selectedCount} product(s) selected</div>
              </div>
              <button
                type="submit"
                disabled={saving || totalUnits <= 0}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3.5 text-base font-extrabold text-white shadow active:scale-95 hover:bg-brand-700 disabled:opacity-40"
              >
                <Send className="h-5 w-5" />
                {saving ? 'Sending...' : 'Send PO to Factory'}
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
