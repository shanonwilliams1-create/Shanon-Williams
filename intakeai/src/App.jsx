import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import LandingPage from './pages/LandingPage.jsx';
import PricingPage from './pages/PricingPage.jsx';
import WhyWeWinPage from './pages/WhyWeWinPage.jsx';
import HowItWorksPage from './pages/HowItWorksPage.jsx';
import FeaturesPage from './pages/FeaturesPage.jsx';
import EvidencePage from './pages/EvidencePage.jsx';
import StatsPage from './pages/StatsPage.jsx';
import DemoPage from './pages/DemoPage.jsx';
import ProspectTracker from './pages/ProspectTracker.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import AttorneyLogin from './pages/attorney/AttorneyLogin.jsx';
import AttorneyVerify from './pages/attorney/AttorneyVerify.jsx';
import AttorneyDashboard from './pages/attorney/AttorneyDashboard.jsx';
import SetPassword from './pages/attorney/SetPassword.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import QuoteCalculator from './pages/QuoteCalculator.jsx';
import WidgetSignupPage from './pages/WidgetSignupPage.jsx';
import IntakeFormPage from './pages/IntakeFormPage.jsx';
import BusinessCardPage from './pages/BusinessCardPage.jsx';
import StickerStorePage from './pages/StickerStorePage.jsx';
import MaxPage from './pages/MaxPage.jsx';
import PracticeAreaPage from './pages/PracticeAreaPage.jsx';
import SpecialtySourcingPage from './pages/SpecialtySourcingPage.jsx';
import ContactPage from './pages/ContactPage.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
        <Route path="/max"                        element={<MaxPage />} />
        <Route path="/stickers"                  element={<StickerStorePage />} />
        <Route path="/card/:attorney_token"      element={<BusinessCardPage />} />
        <Route path="/intake/:clientToken/:slug" element={<IntakeFormPage />} />
        <Route path="/pricing"        element={<PricingPage />} />
        <Route path="/why-we-win"     element={<WhyWeWinPage />} />
        <Route path="/how-it-works"   element={<HowItWorksPage />} />
        <Route path="/features"       element={<FeaturesPage />} />
        <Route path="/evidence"       element={<EvidencePage />} />
        <Route path="/stats"          element={<StatsPage />} />
        <Route path="/demo"           element={<DemoPage />} />
        <Route path="/personal-injury"  element={<PracticeAreaPage slug="personal-injury" />} />
        <Route path="/criminal-defense" element={<PracticeAreaPage slug="criminal-defense" />} />
        <Route path="/family-law"       element={<PracticeAreaPage slug="family-law" />} />
        <Route path="/immigration"      element={<PracticeAreaPage slug="immigration" />} />
        <Route path="/real-estate"      element={<PracticeAreaPage slug="real-estate" />} />
        <Route path="/employment"       element={<PracticeAreaPage slug="employment" />} />
        <Route path="/bankruptcy"       element={<PracticeAreaPage slug="bankruptcy" />} />
        <Route path="/specialty-sourcing" element={<SpecialtySourcingPage />} />
        <Route path="/contact"        element={<ContactPage />} />
        <Route path="/admin"         element={<ProspectTracker />} />
        <Route path="/onboarding"     element={<OnboardingPage />} />
        <Route path="/schedule"       element={<SchedulePage />} />
        <Route path="/attorney/login"        element={<AttorneyLogin />} />
        <Route path="/attorney/verify"       element={<AttorneyVerify />} />
        <Route path="/attorney/dashboard"    element={<AttorneyDashboard />} />
        <Route path="/attorney/set-password" element={<SetPassword />} />
        <Route path="/quote"          element={<QuoteCalculator />} />
        <Route path="/get-widget"     element={<WidgetSignupPage />} />
        <Route path="*"               element={<LandingPage />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
