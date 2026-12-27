import React, { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { ToastContainer, type ToastItem } from './components/ui';
import { BookAppointmentModal } from './components/BookAppointmentModal';
import { AuthPage } from './pages/AuthPage';
import { OnboardingWizard } from './pages/OnboardingWizard';
import { OverviewPage } from './pages/OverviewPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CalendarPage } from './pages/CalendarPage';
import { PatientsPage } from './pages/PatientsPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { WaitlistPage } from './pages/WaitlistPage';
import { AiReceptionistPage } from './pages/AiReceptionistPage';
import { ConversationsPage } from './pages/ConversationsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { BillingPage, BranchesPage, SettingsPage, StaffPage, SuperAdminPage } from './pages/AdminPages';

function AppShell() {
  const { isAuthenticated, user, clinic } = useAuth();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookDate, setBookDate] = useState<string | undefined>(undefined);
  const [bookDoctorId, setBookDoctorId] = useState<string | undefined>(undefined);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerRefresh = useCallback(() => setRefreshTick((n) => n + 1), []);

  const openBookModal = useCallback((date?: string, doctorId?: string) => {
    setBookDate(date);
    setBookDoctorId(doctorId);
    setBookOpen(true);
  }, []);

  if (!isAuthenticated || !user) {
    return (
      <>
        <AuthPage onNotify={notify} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (user.role === 'clinic_owner' && clinic && !clinic.onboardingCompleted) {
    return (
      <>
        <OnboardingWizard onComplete={triggerRefresh} onNotify={notify} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const canBook = user.role === 'clinic_owner' || user.role === 'receptionist';

  return (
    <>
      <Layout
        onPrimaryAction={canBook ? () => openBookModal() : undefined}
        primaryActionLabel={canBook ? 'Book appointment' : undefined}
      >
        <Routes>
          {user.role === 'super_admin' ? (
            <>
              <Route path="/platform" element={<SuperAdminPage onNotify={notify} />} />
              <Route path="/analytics" element={<AnalyticsPage onNotify={notify} />} />
              <Route path="*" element={<Navigate to="/platform" replace />} />
            </>
          ) : (
            <>
              <Route
                path="/"
                element={<OverviewPage refreshTick={refreshTick} onBookNew={() => openBookModal()} onNotify={notify} />}
              />
              <Route
                path="/appointments"
                element={<AppointmentsPage refreshTick={refreshTick} onBookNew={() => openBookModal()} onNotify={notify} />}
              />
              <Route
                path="/calendar"
                element={<CalendarPage refreshTick={refreshTick} onBookAtDate={(d, docId) => openBookModal(d, docId)} onNotify={notify} />}
              />
              <Route path="/patients" element={<PatientsPage onNotify={notify} />} />
              <Route path="/doctors" element={<DoctorsPage onNotify={notify} />} />
              {canBook && (
                <>
                  <Route path="/waitlist" element={<WaitlistPage onChanged={triggerRefresh} onNotify={notify} />} />
                  <Route
                    path="/ai-receptionist"
                    element={<AiReceptionistPage onBookedOrUpdated={triggerRefresh} onNotify={notify} />}
                  />
                  <Route path="/conversations" element={<ConversationsPage onNotify={notify} />} />
                </>
              )}
              {user.role === 'clinic_owner' && (
                <>
                  <Route path="/branches" element={<BranchesPage onNotify={notify} />} />
                  <Route path="/analytics" element={<AnalyticsPage onNotify={notify} />} />
                  <Route path="/integrations" element={<IntegrationsPage onNotify={notify} />} />
                  <Route path="/staff" element={<StaffPage onNotify={notify} />} />
                  <Route path="/settings" element={<SettingsPage onNotify={notify} />} />
                  <Route path="/billing" element={<BillingPage onNotify={notify} />} />
                </>
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Routes>
      </Layout>

      {canBook && (
        <BookAppointmentModal
          open={bookOpen}
          onClose={() => setBookOpen(false)}
          onBooked={triggerRefresh}
          onNotify={notify}
          initialDate={bookDate}
          initialDoctorId={bookDoctorId}
        />
      )}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
