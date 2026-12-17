import React, { useEffect, useState, useCallback, useRef } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import UploadPO from './pages/UploadPO';
import CalendarView from './pages/CalendarView';
import FactoryFloor from './pages/FactoryFloor';
import FactoryNG from './pages/FactoryNG';
import NGDashboard from './pages/NGDashboard';
import NGOrderPhone from './pages/NGOrderPhone';
import PaymentsLedger from './pages/PaymentsLedger';
import SettingsAdmin from './pages/SettingsAdmin';
import {
  fetchAllData,
  createPartner,
  uploadPOPdfFile,
  createPurchaseOrder,
  updatePurchaseOrder,
  approveFactoryItem,
  approveEntirePOFactory,
  adminDeletePO,
  recordPayment,
  updateAppSettings,
  savePackVariant,
  createNGOrder,
  updateNGItemLoaded,
  updateNGVehicleDetails,
  flagNGShortagePending,
  acceptNGShortage,
  adminDeleteNGOrder,
  cleanupOldRecords
} from './lib/dataService';

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const cleanupRanRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchAllData();
      setData(res);
      setError('');

      // Run silent auto-cleanup once per session if enabled (default 60 days)
      if (!cleanupRanRef.current && (res?.settings?.auto_cleanup_days ?? 60) > 0) {
        cleanupRanRef.current = true;
        cleanupOldRecords(res.settings.auto_cleanup_days).catch(() => {});
      }
    } catch (err) {
      setError(err.message || 'Could not load database. Check your Supabase connection.');
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-bold text-red-700">Connection Error</h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <button
            onClick={load}
            className="mt-4 rounded-xl bg-brand-600 px-5 py-2 text-sm font-bold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-semibold text-slate-500">
        Loading Warehouse PO Hub...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/factory"
          element={
            <FactoryFloor
              data={data}
              onApproveItem={approveFactoryItem}
              onApproveWholePO={approveEntirePOFactory}
              onRefresh={load}
            />
          }
        />
        <Route
          path="/factory/ng"
          element={
            <FactoryNG
              data={data}
              onUpdateNGItemLoaded={updateNGItemLoaded}
              onFlagNGShortage={flagNGShortagePending}
              onRefresh={load}
            />
          }
        />

        <Route
          path="/ng-order"
          element={
            <NGOrderPhone onCreateNGOrder={createNGOrder} onRefresh={load} />
          }
        />

        <Route
          path="*"
          element={
            <Layout>
              <Routes>
                <Route
                  path="/"
                  element={
                    <Dashboard
                      data={data}
                      onAddPartner={createPartner}
                      onUpdatePO={updatePurchaseOrder}
                      onAcceptNGShortage={acceptNGShortage}
                      onRefresh={load}
                    />
                  }
                />
                <Route path="/ng" element={<NGDashboard data={data} onAcceptNGShortage={acceptNGShortage} onUpdateNGVehicleDetails={updateNGVehicleDetails} onRefresh={load} />} />
                <Route
                  path="/upload"
                  element={
                    <UploadPO
                      data={data}
                      onCreatePO={createPurchaseOrder}
                      onUploadPdf={uploadPOPdfFile}
                      onRefresh={load}
                    />
                  }
                />
                <Route path="/calendar" element={<CalendarView data={data} />} />
                <Route
                  path="/payments"
                  element={
                    <PaymentsLedger
                      data={data}
                      onRecordPayment={recordPayment}
                      onRefresh={load}
                    />
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <SettingsAdmin
                      data={data}
                      onUpdateSettings={updateAppSettings}
                      onSaveVariant={savePackVariant}
                      onAdminDeletePO={adminDeletePO}
                      onAdminDeleteNGOrder={adminDeleteNGOrder}
                      onCleanupOldRecords={cleanupOldRecords}
                      onRefresh={load}
                    />
                  }
                />
              </Routes>
            </Layout>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
