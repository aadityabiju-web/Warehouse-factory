import React, { useState } from 'react';
import { Settings, Save, Plus, Trash2, ShieldAlert } from 'lucide-react';
import PinModal from '../components/PinModal';

export default function SettingsAdmin({
  data,
  onUpdateSettings,
  onSaveVariant,
  onAdminDeletePO,
  onRefresh
}) {
  const { settings, pack_variants, purchase_orders, partners } = data;
  const partnerMap = new Map(partners.map((p) => [p.id, p.name]));

  const [form, setForm] = useState({
    factory_pin: settings?.factory_pin || '4321',
    admin_pin: settings?.admin_pin || '9999',
    standard_lead_days: settings?.standard_lead_days || 7,
    buffer_hours: settings?.buffer_hours || 24,
    daily_capacity_hours: +(((settings?.daily_capacity_minutes || 2400) / 60).toFixed(1)),
    payment_reminder_days: settings?.payment_reminder_days || 11
  });
  const [savedMsg, setSavedMsg] = useState('');

  const [newVariant, setNewVariant] = useState({
    label: '',
    sealing_type: 'Heat Seal',
    minutes_per_unit: 1.5
  });

  const [deleteTargetPO, setDeleteTargetPO] = useState(null);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await onUpdateSettings({
      factory_pin: String(form.factory_pin).slice(0, 4),
      admin_pin: String(form.admin_pin).slice(0, 4),
      standard_lead_days: Number(form.standard_lead_days) || 7,
      buffer_hours: Number(form.buffer_hours) || 24,
      daily_capacity_minutes: Math.round((Number(form.daily_capacity_hours) || 40) * 60),
      payment_reminder_days: Number(form.payment_reminder_days) || 11
    });
    await onRefresh();
    setSavedMsg('Settings updated!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleAddVariant = async (e) => {
    e.preventDefault();
    if (!newVariant.label.trim()) return;
    await onSaveVariant({
      label: newVariant.label.trim(),
      sealing_type: newVariant.sealing_type,
      minutes_per_unit: Number(newVariant.minutes_per_unit) || 1.5,
      sort_order: pack_variants.length + 1
    });
    setNewVariant({ label: '', sealing_type: 'Heat Seal', minutes_per_unit: 1.5 });
    await onRefresh();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="h-6 w-6 text-brand-600" />
          Factory Rules, Capacity & Admin Settings
        </h2>
        <p className="text-sm text-slate-500">
          Update your packing times, daily capacity, 4-digit PINs, and lead-time rules anytime.
        </p>
      </div>

      {/* Global Rules Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Standard Protocols & PINs</h3>
          {savedMsg && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              {savedMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Factory 4-Digit Approval PIN
            </label>
            <input
              type="text"
              maxLength={4}
              value={form.factory_pin}
              onChange={(e) => setForm({ ...form, factory_pin: e.target.value.replace(/\D/g, '') })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold tracking-widest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Admin 4-Digit Delete PIN
            </label>
            <input
              type="text"
              maxLength={4}
              value={form.admin_pin}
              onChange={(e) => setForm({ ...form, admin_pin: e.target.value.replace(/\D/g, '') })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold tracking-widest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Daily Factory Capacity (Total Worker Hours/Day)
            </label>
            <input
              type="number"
              step="0.5"
              value={form.daily_capacity_hours}
              onChange={(e) => setForm({ ...form, daily_capacity_hours: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Minimum Lead Time (Days)
            </label>
            <input
              type="number"
              value={form.standard_lead_days}
              onChange={(e) => setForm({ ...form, standard_lead_days: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Warehouse Buffer (Hours)
            </label>
            <input
              type="number"
              value={form.buffer_hours}
              onChange={(e) => setForm({ ...form, buffer_hours: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Payment Reminder (Days Post-Dispatch)
            </label>
            <input
              type="number"
              value={form.payment_reminder_days}
              onChange={(e) => setForm({ ...form, payment_reminder_days: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
          >
            <Save className="h-4 w-4" /> Save Rules
          </button>
        </div>
      </form>

      {/* Pack Variants & Time Per Unit */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Pack Variants & Packing Time (Minutes per Pack)
          </h3>
          <p className="text-xs text-slate-500">
            Adjust these once you measure exact factory packing speeds (e.g. 1 kg heat-seal vs. 10 kg stitched).
          </p>
        </div>

        <div className="space-y-2">
          {pack_variants.map((v) => (
            <div
              key={v.id}
              className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <div className="col-span-3 font-bold text-slate-900">{v.label}</div>
              <div className="col-span-5 text-xs text-slate-600">{v.sealing_type}</div>
              <div className="col-span-4 flex items-center justify-end gap-2">
                <input
                  type="number"
                  step="0.1"
                  defaultValue={v.minutes_per_unit}
                  onBlur={async (e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val) && val > 0 && val !== Number(v.minutes_per_unit)) {
                      await onSaveVariant({ ...v, minutes_per_unit: val });
                      await onRefresh();
                    }
                  }}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right text-sm font-bold"
                />
                <span className="text-xs text-slate-500">min/pack</span>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddVariant} className="grid grid-cols-12 gap-2 pt-2">
          <input
            type="text"
            placeholder="New size (e.g. 500 gm)"
            value={newVariant.label}
            onChange={(e) => setNewVariant({ ...newVariant, label: e.target.value })}
            className="col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Method (Heat Seal / Stitched)"
            value={newVariant.sealing_type}
            onChange={(e) => setNewVariant({ ...newVariant, sealing_type: e.target.value })}
            className="col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            step="0.1"
            value={newVariant.minutes_per_unit}
            onChange={(e) => setNewVariant({ ...newVariant, minutes_per_unit: e.target.value })}
            className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 text-sm text-right"
          />
          <button
            type="submit"
            className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </form>
      </div>

      {/* Admin-Only Manual PO Deletion (No Auto-Delete, No Main-Screen Cancel) */}
      <div className="rounded-2xl border border-red-200 bg-red-50/40 p-6 space-y-3">
        <div className="flex items-center gap-2 text-red-900">
          <ShieldAlert className="h-5 w-5 text-red-600" />
          <h3 className="text-base font-bold">Admin Backend — Manual PO Delete</h3>
        </div>
        <p className="text-xs text-red-800">
          POs are never auto-deleted and cannot be cancelled from the dashboard. Only an admin with
          the 4-digit Admin PIN can permanently remove a mistaken PO here.
        </p>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {purchase_orders.map((po) => (
            <div
              key={po.id}
              className="flex items-center justify-between rounded-xl border border-red-100 bg-white px-4 py-2.5 text-sm"
            >
              <div>
                <span className="font-bold text-slate-900">{po.po_number}</span>{' '}
                <span className="text-xs text-slate-500">
                  ({partnerMap.get(po.partner_id) || 'Partner'} • {po.status})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTargetPO(po)}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      <PinModal
        open={Boolean(deleteTargetPO)}
        title="Admin PIN Required"
        subtitle={`Permanently delete PO #${deleteTargetPO?.po_number || ''}?`}
        expectedPin={settings?.admin_pin || '9999'}
        onSuccess={async () => {
          const target = deleteTargetPO;
          setDeleteTargetPO(null);
          if (target) {
            await onAdminDeletePO(target.id);
            await onRefresh();
          }
        }}
        onClose={() => setDeleteTargetPO(null)}
      />
    </div>
  );
}
