import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuthPage } from "./pages/AuthPage";
import { BenchmarkingPage } from "./pages/BenchmarkingPage";
import { CreateExperimentPage } from "./pages/CreateExperimentPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DatasetsPage } from "./pages/DatasetsPage";
import { LandingPage } from "./pages/LandingPage";
import { LiveMonitorPage } from "./pages/LiveMonitorPage";
import { NetworkPage } from "./pages/NetworkPage";
import { PerformancePage } from "./pages/PerformancePage";
import { PrivacyCenterPage } from "./pages/PrivacyCenterPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex items-center justify-center text-sm text-slate-400">
        Loading Clinifed AI Workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/network" element={<NetworkPage />} />
            <Route path="/datasets" element={<DatasetsPage />} />
            <Route path="/experiments/new" element={<CreateExperimentPage />} />
            <Route path="/experiments/:id" element={<LiveMonitorPage />} />
            <Route path="/performance" element={<PerformancePage />} />
            <Route path="/privacy" element={<PrivacyCenterPage />} />
            <Route path="/benchmarking" element={<BenchmarkingPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
