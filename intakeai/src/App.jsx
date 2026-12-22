import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import LandingPage from './pages/LandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import BrantValeSoftwarePage from './pages/BrantValeSoftwarePage.jsx';
import PhoneSystemPage from './pages/PhoneSystemPage.jsx';
import GovernmentContractingPage from './pages/GovernmentContractingPage.jsx';
import HouseCoversPage from './pages/HouseCoversPage.jsx';
import CoverCheckerPage from './pages/CoverCheckerPage.jsx';
import CoverOrderPage from './pages/CoverOrderPage.jsx';
import CoverVotePage from './pages/CoverVotePage.jsx';
import BrowseSavePage from './pages/BrowseSavePage.jsx';
import ReferralPage from './pages/ReferralPage.jsx';
import MembershipPage from './pages/MembershipPage.jsx';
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
import IntakeFormPage from './pages/IntakeFormPage.jsx';
import BusinessCardPage from './pages/BusinessCardPage.jsx';
import StickerStorePage from './pages/StickerStorePage.jsx';
import MaxPage from './pages/MaxPage.jsx';
import PracticeAreaPage from './pages/PracticeAreaPage.jsx';
import SpecialtySourcingPage from './pages/SpecialtySourcingPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import WorldNewsPage from './pages/WorldNewsPage.jsx';
import WorldNewsAdminPage from './pages/WorldNewsAdminPage.jsx';
import CarePackagePage from './pages/CarePackagePage.jsx';
import AdvertisePage from './pages/AdvertisePage.jsx';
import JaxPage from './pages/JaxPage.jsx';
import JaxFamilyPage from './pages/JaxFamilyPage.jsx';
import JaxVerifyPage from './pages/JaxVerifyPage.jsx';
import JaxOwnerPage from './pages/JaxOwnerPage.jsx';
import JaxWhyHealthPage from './pages/JaxWhyHealthPage.jsx';
import MusicRoomPage from './pages/MusicRoomPage.jsx';
import TutoringPage from './pages/TutoringPage.jsx';
import BookTrailersPage from './pages/BookTrailersPage.jsx';
import BookStorePage from './pages/BookStorePage.jsx';
import ReadingGroupsPage from './pages/ReadingGroupsPage.jsx';
import HowBrantvaleWorksPage from './pages/HowBrantvaleWorksPage.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
        <Route path="/auth/signup"    element={<LandingPage />} />
        <Route path="/auth/login"     element={<Navigate to="/world-news" replace />} />
        <Route path="/dashboard"      element={<DashboardPage />} />
        <Route path="/dashboard/*"    element={<DashboardPage />} />
        <Route path="/max"                        element={<MaxPage />} />
        <Route path="/stickers"                  element={<StickerStorePage />} />
        <Route path="/card/:attorney_token"      element={<BusinessCardPage />} />
        <Route path="/intake/:clientToken/:slug" element={<IntakeFormPage />} />
        {/* Brantvale divisions */}
        <Route path="/software"       element={<BrantValeSoftwarePage />} />
        <Route path="/phone-system"   element={<PhoneSystemPage />} />
        <Route path="/government"     element={<GovernmentContractingPage />} />
        <Route path="/house-covers"   element={<HouseCoversPage />} />
        <Route path="/cover-checker"  element={<CoverCheckerPage />} />
        <Route path="/cover-vote"     element={<CoverVotePage />} />
        <Route path="/browse-save"    element={<BrowseSavePage />} />
        <Route path="/membership"      element={<MembershipPage />} />
        <Route path="/world-news"      element={<WorldNewsPage />} />
        <Route path="/world-news-admin" element={<WorldNewsAdminPage />} />
        <Route path="/care-package/:slug" element={<CarePackagePage />} />
        <Route path="/music-room"      element={<MusicRoomPage />} />
        <Route path="/tutoring"        element={<TutoringPage />} />
        <Route path="/book-trailers"   element={<BookTrailersPage />} />
        <Route path="/book-store"      element={<BookStorePage />} />
        <Route path="/reading-groups"  element={<ReadingGroupsPage />} />
        <Route path="/how-it-works-brantvale" element={<HowBrantvaleWorksPage />} />
        <Route path="/jax"            element={<JaxPage />} />
        <Route path="/jax/family"     element={<JaxFamilyPage />} />
        <Route path="/jax/admin/verify" element={<JaxVerifyPage />} />
        <Route path="/jax/admin/members" element={<JaxOwnerPage />} />
        <Route path="/jax/why-health" element={<JaxWhyHealthPage />} />
        <Route path="/advertise"       element={<AdvertisePage />} />
        <Route path="/refer"          element={<ReferralPage />} />
        <Route path="/order-cover"    element={<CoverOrderPage />} />
        {/* Legacy Brantvale pages */}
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
        <Route path="/"               element={<LandingPage />} />
        <Route path="*"               element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
