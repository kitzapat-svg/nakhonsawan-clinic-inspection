import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { ReturningLookupPage } from './pages/ReturningLookupPage';
import { ClinicAssessmentPage } from './pages/ClinicAssessmentPage';
import { OfficerLoginPage } from './pages/OfficerLoginPage';
import { OfficerDashboardPage } from './pages/OfficerDashboardPage';
import { OfficerInspectionPage } from './pages/OfficerInspectionPage';
import { OfficialReportPrintPage } from './pages/OfficialReportPrintPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Clinic Operator Public Routes (No Login Required) */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/returning" element={<ReturningLookupPage />} />
        <Route path="/assess/:id" element={<ClinicAssessmentPage />} />

        {/* Officer / Inspector Protected Routes */}
        <Route path="/officer/login" element={<OfficerLoginPage />} />
        <Route path="/officer" element={<OfficerDashboardPage />} />
        <Route path="/officer/assessments/:id" element={<OfficerInspectionPage />} />
        <Route path="/officer/assessments/:id/print" element={<OfficialReportPrintPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
