import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileUp,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Clock,
  IndianRupee,
  Lock
} from 'lucide-react';
import { extractAndParsePOPdf } from '../lib/poParser';
import {
  isShortLeadTime,
  calculatePOPackingMinutes,
  assessWorkloadFeasibility,
  computePartnerPaymentLedger,
  formatINR
} from '../lib/scheduling';


function compressImageToBase64(file, maxWidth = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => resolve(String(reader.result || '').split(',')[1]);
    reader.readAsDataURL(file);
  });
}

const UPLOAD_PIN = import.meta.env.VITE_APP_PIN || '4321';

export default function UploadPO({ data, onCreatePO, onUploadPdf, onRefresh }) {
  const navigate = useNavigate();
  const { partners, pack_variants, purchase_orders, payments, settings } = data;

  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [parseMessage, setParseMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const plus7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [partnerId, setPartnerId] = useState(partners[0]?.id || '');
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(today);
  const [dispatchDate, setDispatchDate] = useState(plus7);
  const [destination, setDestination] = useState('');
  const [totalAmount, setTotalAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [releaseImmediately, setReleaseImmediately] = useState(false);
  const [items, setItems] = useState([
    { sku_code: '', product_name: '', pack_variant: '1 kg', quantity: 50, unit_price: 0, line_total: 0 }
  ]);

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const isImage = selected.type.startsWith('image/');
    const isPdf = selected.type === 'application/pdf' || selected.name.toLowerCase().endsWith('.pdf');
    if (!isImage && !isPdf) {
      setError('Please upload a PDF or an image (JPG/PNG).');
      return;
    }

    setFile(selected);
    setParsing(true);
    setError('');
    setParseMessage('');

    let parsed = null;
    let usedAI = false;

    // 1. For PDFs, always try the local browser PDF reader first
    if (isPdf) {
      try {
        const localParsed = await extractAndParsePOPdf(selected);
        if (localParsed && localParsed.items && localParsed.items.length > 0) {
          parsed = localParsed;
        }
      } catch (localErr) {
        // Local reader failed; will fall back to AI Vision below
      }
    }

    // 2. Resort to AI Vision ONLY if it's an image OR local PDF reader found 0 items / failed
    if (!parsed) {
      try {
        let base64 = '';
        let mimeType = selected.type;
        if (isImage) {
          const compressed = await compressImageToBase64(selected);
          base64 = compressed.base64;
          mimeType = compressed.mimeType;
        } else {
          base64 = await fileToBase64(selected);
          mimeType = 'application/pdf';
        }

        const resp = await fetch('/api/parse-po', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileBase64: base64,
            mimeType,
            partnerNames: partners.map((p) => p.name),
            packVariants: (pack_variants || []).map((v) => v.label || v.name || v),
          }),
        });

        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'AI Vision failed');
        parsed = data;
        usedAI = true;
      } catch (aiErr) {
        setError(
          `Could not read ${isImage ? 'image' : 'PDF'} automatically (${aiErr.message}). You can still fill in the details below.`
        );
      }
    }

    if (parsed) {
      const matchedPartner = partners.find(
        (p) => p.name.toLowerCase() === (parsed.detectedPartnerName || '').toLowerCase()
      );
      if (matchedPartner) setPartnerId(matchedPartner.id);
      if (parsed.po_number) setPoNumber(parsed.po_number);
      if (parsed.po_date) setPoDate(parsed.po_date);
      if (parsed.expected_dispatch_date) setDispatchDate(parsed.expected_dispatch_date);
      if (parsed.destination_warehouse) setDestination(parsed.destination_warehouse);
      if (parsed.total_amount) setTotalAmount(parsed.total_amount);
      if (parsed.items?.length) setItems(parsed.items);

      setParseMessage(
        `${usedAI ? 'AI Vision (fallback) read' : 'Local reader extracted'} ${parsed.items?.length || 0} product(s) from ${selected.name}${
          parsed.detectedPartnerName ? ` (Detected: ${parsed.detectedPartnerName})` : ''
        }. Review below before saving.`
      );
    }

    setParsing(false);
  };

  const standardLead = settings?.standard_lead_days || 7;
  const shortLead = isShortLeadTime(poDate, dispatchDate, standardLead);
  const newPoMinutes = calculatePOPackingMinutes(items, pack_variants);
  const feasibility = useMemo(
    () => assessWorkloadFeasibility(newPoMinutes, purchase_orders, pack_variants, settings),
    [newPoMinutes, purchase_orders, pack_variants, settings]
  );

  // Soft bill-on-bill payment warning for selected partner
  const selectedPartner = partners.find((p) => p.id === partnerId);
  const partnerLedger = useMemo(() => {
    if (!selectedPartner) return null;
    return computePartnerPaymentLedger(
      selectedPartner,
      purchase_orders.filter((po) => po.partner_id === selectedPartner.id),
      payments.filter((pay) => pay.partner_id === selectedPartner.id),
      settings?.payment_reminder_days || 11
    );
  }, [selectedPartner, purchase_orders, payments, settings]);

  const handleItemChange = (idx, field, val) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = { ...it, [field]: val };
        if (field === 'quantity' || field === 'unit_price') {
          next.line_total = +((Number(next.quantity) || 0) * (Number(next.unit_price) || 0)).toFixed(2);
        }
        return next;
      })
    );
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!poNumber.trim() || !partnerId) {
      setError('Please select a partner and enter a PO Number.');
      return;
    }
    setError('');
    setCodeInput('');
    setCodeError('');
    setShowCodeModal(true);
  };

  const confirmAndSavePO = async (e) => {
    e.preventDefault();
    if (codeInput.trim() !== UPLOAD_PIN) {
      setCodeError('Incorrect confirmation code. Try again.');
      setCodeInput('');
      return;
    }
    setShowCodeModal(false);
    setCodeInput('');
    setCodeError('');
    setSaving(true);
    setError('');
    try {
      const pdfUrl = file ? await onUploadPdf(file, poNumber.trim()) : '';
      const now = new Date();
      const bufferHours = Number(settings?.buffer_hours) || 24;
      const releaseAfter = new Date(now.getTime() + bufferHours * 3600000).toISOString();

      const computedTotal =
        Number(totalAmount) || items.reduce((s, it) => s + (Number(it.line_total) || 0), 0);

      await onCreatePO(
        {
          partner_id: partnerId,
          po_number: poNumber.trim(),
          po_date: poDate,
          received_at: now.toISOString(),
          release_after_at: releaseImmediately ? now.toISOString() : releaseAfter,
          issued_to_warehouse_at: releaseImmediately ? now.toISOString() : null,
          expected_dispatch_date: dispatchDate,
          destination_warehouse: destination.trim(),
          total_amount: computedTotal,
          status: releaseImmediately ? 'ready_for_factory' : 'queued_buffer',
          is_short_lead: shortLead,
          priority_rank: shortLead ? 10 : 50,
          pdf_url: pdfUrl,
          notes: notes.trim()
        },
        items.filter((it) => it.product_name.trim())
      );
      await onRefresh();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not save PO. Check if PO Number already exists.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Upload Purchase Order (PDF)</h2>
        <p className="text-sm text-slate-500">
          Reads Kyari/Zepto, TrustBasket, and Blinkit PDFs directly in your browser (100% free & private).
        </p>
      </div>

      {/* PDF Dropzone */}
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-600/40 bg-brand-50/40 p-8 text-center transition hover:bg-brand-50">
        <FileUp className="h-10 w-10 text-brand-600" />
        <span className="mt-2 text-base font-bold text-slate-900">
          {parsing ? 'Reading PDF...' : file ? file.name : 'Click to upload PO (PDF or Photo)'}
        </span>
        <span className="mt-1 text-xs text-slate-500">
          Supports Blinkit/Zepto/Kyari PDFs & PO photos via AI Vision — edit any field before saving
        </span>
        <input
          type="file"
          accept="application/pdf,image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>

      {parseMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{parseMessage}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error}
        </div>
      )}

      {/* Soft Warnings: Overdue Payment, Short Lead Time, Factory Capacity */}
      <div className="space-y-2.5">
        {partnerLedger && partnerLedger.overdueCount > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <IndianRupee className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <strong>Bill-on-Bill Payment Alert ({selectedPartner?.name}):</strong>{' '}
              {partnerLedger.overdueCount} older dispatched PO(s) are still unpaid (
              <strong>{formatINR(partnerLedger.overdueAmount)}</strong> overdue). You can still
              accept this PO, but please follow up on collection.
            </div>
          </div>
        )}

        {shortLead && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Short Lead Time Warning:</strong> Dispatch date is under {standardLead} days
              from PO date. Suggested feasible date based on current workload:{' '}
              <button
                type="button"
                onClick={() => setDispatchDate(feasibility.suggestedDispatchDate)}
                className="underline font-bold text-amber-950"
              >
                {feasibility.suggestedDispatchDate} (Click to use)
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-600" />
            <span>
              This PO needs ~<strong>{feasibility.newPoHours} hrs</strong> packing • Current floor
              queue: <strong>{feasibility.existingHours} hrs</strong> • Daily capacity:{' '}
              <strong>{feasibility.dailyCapacityHours} hrs</strong>
            </span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              feasibility.fitsCurrentDay
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {feasibility.fitsCurrentDay
              ? 'Fits Current Workload'
              : `Busy — Needs ~${feasibility.daysRequired} Day(s)`}
          </span>
        </div>
      </div>

      {/* Review & Confirm Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Partner Company</label>
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">PO / R.O. Number</label>
            <input
              type="text"
              required
              placeholder="e.g. P5828389"
              value={poNumber}
              onChange={(e) => setPoNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">Total Amount (INR)</label>
            <input
              type="number"
              step="0.01"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">PO Date</label>
            <input
              type="date"
              required
              value={poDate}
              onChange={(e) => setPoDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Expected Dispatch Date
            </label>
            <input
              type="date"
              required
              value={dispatchDate}
              onChange={(e) => setDispatchDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Destination Warehouse
            </label>
            <input
              type="text"
              placeholder="Warehouse / city"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Extracted Products Table */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Products & Pack Weight Variants ({items.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  { sku_code: '', product_name: '', pack_variant: '1 kg', quantity: 10, unit_price: 0, line_total: 0 }
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>

          <div className="space-y-2">
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50 p-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Product Description"
                  value={it.product_name}
                  onChange={(e) => handleItemChange(idx, 'product_name', e.target.value)}
                  className="col-span-6 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
                <select
                  value={it.pack_variant}
                  onChange={(e) => handleItemChange(idx, 'pack_variant', e.target.value)}
                  className="col-span-3 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold"
                >
                  {pack_variants.map((v) => (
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
                  onChange={(e) =>
                    handleItemChange(idx, 'quantity', parseInt(e.target.value, 10) || 1)
                  }
                  className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-right font-bold"
                />
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 24-Hour Buffer Option */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200">
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={releaseImmediately}
              onChange={(e) => setReleaseImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            <span>
              <strong>Skip 24-hour buffer</strong> — send to factory floor immediately (use when
              workload is light)
            </span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600">Internal Notes</label>
          <input
            type="text"
            placeholder="Optional packing instructions or transport note"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? 'Saving PO...' : 'Save & Queue PO'}
          </button>
        </div>
      </form>
      {showCodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={confirmAndSavePO}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Confirm PO Upload</h3>
            <p className="mt-1 mb-4 text-xs text-slate-500">
              Enter the 4-digit confirmation code to save PO <strong>{poNumber}</strong>.
            </p>
            <input
              type="password"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter Code"
              className="mb-2 w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-center text-xl font-bold tracking-[0.5em] text-slate-900 focus:border-emerald-600 focus:outline-none"
              autoFocus
            />
            {codeError && (
              <p className="mb-3 text-xs font-medium text-red-600">{codeError}</p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                className="flex-1 rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Confirm &amp; Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

