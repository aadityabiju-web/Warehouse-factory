import React, { useState } from 'react';
import { X, Plus, Trash2, Save } from 'lucide-react';
import { isShortLeadTime } from '../lib/scheduling';

export default function EditPOModal({ po, packVariants, settings, onSave, onClose }) {
  const [form, setForm] = useState({
    po_number: po.po_number,
    po_date: po.po_date,
    expected_dispatch_date: po.expected_dispatch_date,
    destination_warehouse: po.destination_warehouse || '',
    total_amount: po.total_amount || 0,
    priority_rank: po.priority_rank || 50,
    notes: po.notes || ''
  });
  const [items, setItems] = useState(po.items.map((it) => ({ ...it })));
  const [saving, setSaving] = useState(false);

  const handleItemChange = (idx, field, val) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const updated = { ...it, [field]: val };
        if (field === 'quantity' || field === 'unit_price') {
          updated.line_total = +(
            (Number(updated.quantity) || 0) * (Number(updated.unit_price) || 0)
          ).toFixed(2);
        }
        return updated;
      })
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}`,
        sku_code: '',
        product_name: '',
        pack_variant: '1 kg',
        quantity: 10,
        unit_price: 0,
        line_total: 0,
        is_packed: false
      }
    ]);
  };

  const handleRemoveItem = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const computedTotal =
        Number(form.total_amount) ||
        items.reduce((s, it) => s + (Number(it.line_total) || 0), 0);
      await onSave(
        po.id,
        {
          ...form,
          total_amount: computedTotal,
          is_short_lead: isShortLeadTime(
            form.po_date,
            form.expected_dispatch_date,
            settings?.standard_lead_days || 7
          )
        },
        items
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Edit / Alter PO #{po.po_number}</h3>
            <p className="text-xs text-slate-500">
              POs cannot be cancelled here. Use this screen for quantity or date alterations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">PO Number</label>
            <input
              type="text"
              required
              value={form.po_number}
              onChange={(e) => setForm({ ...form, po_number: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">PO Date</label>
            <input
              type="date"
              required
              value={form.po_date}
              onChange={(e) => setForm({ ...form, po_date: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Target Dispatch Date</label>
            <input
              type="date"
              required
              value={form.expected_dispatch_date}
              onChange={(e) => setForm({ ...form, expected_dispatch_date: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600">Destination Warehouse</label>
            <input
              type="text"
              value={form.destination_warehouse}
              onChange={(e) => setForm({ ...form, destination_warehouse: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Total Amount (INR)</label>
            <input
              type="number"
              step="0.01"
              value={form.total_amount}
              onChange={(e) => setForm({ ...form, total_amount: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-bold text-slate-800">Products & Pack Sizes</h4>
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Product
            </button>
          </div>
          <div className="space-y-2">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50 p-2"
              >
                <input
                  type="text"
                  placeholder="Product Name"
                  required
                  value={it.product_name}
                  onChange={(e) => handleItemChange(idx, 'product_name', e.target.value)}
                  className="col-span-5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <select
                  value={it.pack_variant}
                  onChange={(e) => handleItemChange(idx, 'pack_variant', e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  {packVariants.map((v) => (
                    <option key={v.id || v.label} value={v.label}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  value={it.quantity}
                  onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value, 10) || 1)}
                  className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-right font-semibold"
                />
                <div className="col-span-2 flex justify-end">
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => handleRemoveItem(idx)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-600">Notes</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
