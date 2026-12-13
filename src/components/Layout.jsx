import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FileUp,
  Truck,
  CalendarDays,
  IndianRupee,
  Settings,
  Factory,
  Database
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/ng', label: 'NG', icon: Truck },
  { to: '/upload', label: 'Upload PO', icon: FileUp },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/payments', label: 'Payments', icon: IndianRupee },
  { to: '/settings', label: 'Settings', icon: Settings }
];

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-slate-50">
      {!isSupabaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900 flex items-center justify-center gap-2">
          <Database className="h-3.5 w-3.5 text-amber-600" />
          <span>
            <strong>Preview / Local Mode:</strong> Data is saved in this browser. Add your Supabase keys in Vercel Environment Variables to sync live across devices.
          </span>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white font-bold shadow-sm">
              W
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                Warehouse PO Hub
              </h1>
              <p className="text-[11px] text-slate-500">White-Label & NG Dispatch</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <Link
            to="/factory"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Factory className="h-4 w-4" />
            <span>Factory Screen</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
