import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { formatDuration } from '../lib/scheduling';

const EVENT_STYLES = {
  received: { label: 'Received', cls: 'bg-slate-200 text-slate-800' },
  issued: { label: 'To Factory', cls: 'bg-blue-100 text-blue-800' },
  packed: { label: 'Packed', cls: 'bg-emerald-100 text-emerald-800' },
  dispatch: { label: 'Dispatch', cls: 'bg-amber-100 text-amber-900' }
};

export default function CalendarView({ data }) {
  const { purchase_orders, partners } = data;
  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.id, p])), [partners]);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(now.toISOString().slice(0, 10));

  const eventsByDate = useMemo(() => {
    const map = {};
    const add = (isoDate, ev) => {
      if (!isoDate) return;
      const key = isoDate.slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    };

    for (const po of purchase_orders) {
      const partnerName = partnerMap.get(po.partner_id)?.name || 'Partner';
      add(po.received_at || po.po_date, { type: 'received', po, partnerName });
      if (po.issued_to_warehouse_at) {
        add(po.issued_to_warehouse_at, { type: 'issued', po, partnerName });
      }
      if (po.packing_completed_at) {
        add(po.packing_completed_at, { type: 'packed', po, partnerName });
      }
      add(po.dispatched_at || po.expected_dispatch_date, {
        type: 'dispatch',
        po,
        partnerName,
        isActual: Boolean(po.dispatched_at)
      });
    }
    return map;
  }, [purchase_orders, partnerMap]);

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = firstDay.getDay();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateKey });
  }

  const monthLabel = firstDay.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  const selectedEvents = eventsByDate[selectedDate] || [];

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-brand-600" />
            PO Lifecycle Calendar
          </h2>
          <p className="text-sm text-slate-500">
            Track when each PO arrived, went to the warehouse, finished packing, and dispatched.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={prevMonth}
            className="rounded-lg border border-slate-200 bg-white p-2 hover:bg-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[150px] text-center text-sm font-bold text-slate-900">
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

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {Object.entries(EVENT_STYLES).map(([k, v]) => (
          <span key={k} className={`rounded-full px-3 py-1 ${v.cls}`}>
            {v.label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Calendar Grid */}
        <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-bold text-slate-500 py-2.5">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {cells.map((cell, idx) => {
              if (!cell) return <div key={idx} className="min-h-[92px] bg-slate-50/40" />;
              const dayEvents = eventsByDate[cell.dateKey] || [];
              const isSelected = selectedDate === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`min-h-[92px] p-1.5 text-left align-top transition hover:bg-brand-50/40 ${
                    isSelected ? 'ring-2 ring-inset ring-brand-600 bg-brand-50/30' : ''
                  }`}
                >
                  <div className="text-xs font-bold text-slate-700">{cell.day}</div>
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 3).map((ev, i) => (
                      <div
                        key={i}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          EVENT_STYLES[ev.type].cls
                        }`}
                      >
                        {EVENT_STYLES[ev.type].label}: {ev.po.po_number}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] font-semibold text-slate-500">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900">
            Timeline for {selectedDate}
          </h3>
          {selectedEvents.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No PO milestones on this date.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {selectedEvents.map((ev, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        EVENT_STYLES[ev.type].cls
                      }`}
                    >
                      {ev.type === 'dispatch' && !ev.isActual
                        ? 'Target Dispatch'
                        : EVENT_STYLES[ev.type].label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {ev.partnerName}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">PO #{ev.po.po_number}</div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>Received: {(ev.po.received_at || ev.po.po_date).slice(0, 10)}</div>
                    <div>
                      Issued to Factory:{' '}
                      {ev.po.issued_to_warehouse_at
                        ? ev.po.issued_to_warehouse_at.slice(0, 10)
                        : 'Still in 24h Buffer'}
                    </div>
                    <div>
                      Packing Time:{' '}
                      <strong>
                        {formatDuration(
                          ev.po.packing_started_at || ev.po.issued_to_warehouse_at,
                          ev.po.packing_completed_at
                        )}
                      </strong>
                    </div>
                    <div>
                      Dispatch:{' '}
                      {ev.po.dispatched_at
                        ? `${ev.po.dispatched_at.slice(0, 10)} (Shipped)`
                        : `${ev.po.expected_dispatch_date} (Planned)`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
