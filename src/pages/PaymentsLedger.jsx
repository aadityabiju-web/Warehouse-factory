import React, { useMemo, useState } from 'react';
import { IndianRupee, Plus, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { computePartnerPaymentLedger, formatINR } from '../lib/scheduling';

export default function PaymentsLedger({ data, onRecordPayment, onRefresh }) {
  const { partners, purchase_orders, payments, settings } = data;
  const [selectedPartnerId, setSelectedPartnerId] = useState(partners[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [refNote, setRefNote] = useState('');
  const [saving, setSaving] = useState(false);

  const ledgers = useMemo(() => {
    return partners.map((partner) =>
      computePartnerPaymentLedger(
        partner,
        purchase_orders.filter((po) => po.partner_id === partner.id),
        payments.filter((p) => p.partner_id === partner.id),
        settings?.payment_reminder_days || 11
      )
    );
  }, [partners, purchase_orders, payments, settings]);

  const activeLedger =
    ledgers.find((l) => l.partner.id === selectedPartnerId) || ledgers[0];

  const activePartnerPayments = useMemo(
    () =>
      payments.filter(
        (p) => p.partner_id === (activeLedger?.partner?.id || selectedPartnerId)
      ),
    [payments, activeLedger, selectedPartnerId]
  );

  const handleRecord = async (e) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!numeric || numeric <= 0 || !activeLedger) return;
    setSaving(true);
    try {
      await onRecordPayment({
        partner_id: activeLedger.partner.id,
        payment_date: paymentDate,
        amount: numeric,
        reference_note: refNote.trim()
      });
      setAmount('');
      setRefNote('');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <IndianRupee className="h-6 w-6 text-brand-600" />
          Payment Reminders & Lump-Sum Ledger
        </h2>
        <p className="text-sm text-slate-500">
          Partners pay random lump sums. Every payment automatically clears their oldest dispatched
          POs first (FIFO) and carries leftover credit forward.
        </p>
      </div>

      {/* Partner Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ledgers.map((l) => {
          const isSelected = activeLedger?.partner?.id === l.partner.id;
          return (
            <button
              key={l.partner.id}
              type="button"
              onClick={() => setSelectedPartnerId(l.partner.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? 'border-brand-600 bg-brand-50/40 ring-2 ring-brand-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{l.partner.name}</span>
                {l.overdueCount > 0 ? (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                    {l.overdueCount} Overdue
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    Clear
                  </span>
                )}
              </div>
              <div className="mt-3 text-2xl font-extrabold text-slate-900">
                {formatINR(l.totalPending)}
              </div>
              <div className="text-xs text-slate-500">
                Pending of {formatINR(l.totalBilled)} dispatched
              </div>
              {l.unallocatedCredit > 0 && (
                <div className="mt-1 text-xs font-bold text-emerald-700">
                  +{formatINR(l.unallocatedCredit)} advance credit
                </div>
              )}
            </button>
          );
        })}
      </div>

      {activeLedger && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Record Lump-Sum Payment Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Record Payment from {activeLedger.partner.name}
            </h3>
            <form onSubmit={handleRecord} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Amount Received (INR)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  placeholder="e.g. 50000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Payment Date</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  UTR / Reference Note
                </label>
                <input
                  type="text"
                  placeholder="NEFT / RTGS ref or remarks"
                  value={refNote}
                  onChange={(e) => setRefNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> {saving ? 'Saving...' : 'Add Lump-Sum Payment'}
              </button>
            </form>

            {/* Recent Payments History */}
            <div className="border-t pt-4">
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Payments Received ({activePartnerPayments.length})
              </h4>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {activePartnerPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{formatINR(p.amount)}</div>
                      <div className="text-slate-500">{p.reference_note || 'Bank transfer'}</div>
                    </div>
                    <div className="font-semibold text-slate-600">{p.payment_date}</div>
                  </div>
                ))}
                {activePartnerPayments.length === 0 && (
                  <p className="text-xs text-slate-400">No payments logged yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Automatic FIFO PO Allocation Table */}
          <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeLedger.partner.name} — Automatic PO-by-PO Tally
                </h3>
                <p className="text-xs text-slate-500">
                  Reminder triggers at <strong>{activeLedger.reminderDays} days</strong> after dispatch
                </p>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-emerald-700">
                  Collected: {formatINR(activeLedger.totalCollected)}
                </div>
                {activeLedger.unallocatedCredit > 0 && (
                  <div className="font-bold text-blue-700">
                    Leftover Credit: {formatINR(activeLedger.unallocatedCredit)}
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Dispatched PO</th>
                    <th className="px-4 py-3 font-semibold text-right">PO Amount</th>
                    <th className="px-4 py-3 font-semibold text-right">Covered</th>
                    <th className="px-4 py-3 font-semibold text-right">Balance Due</th>
                    <th className="px-4 py-3 font-semibold">Collection Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeLedger.poBreakdown.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{po.po_number}</div>
                        <div className="text-xs text-slate-500">
                          Shipped: {(po.dispatched_at || po.po_date).slice(0, 10)} ({po.daysSinceDispatch}d ago)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatINR(po.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {formatINR(po.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(po.balanceDue)}
                      </td>
                      <td className="px-4 py-3">
                        {po.paymentStatus === 'paid' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Paid
                          </span>
                        ) : po.isOverdue ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                            <AlertTriangle className="h-3.5 w-3.5" /> Overdue ({po.daysSinceDispatch}d)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> Due in {Math.max(0, po.dueInDays)}d
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {activeLedger.poBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                        No dispatched POs for {activeLedger.partner.name} yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
