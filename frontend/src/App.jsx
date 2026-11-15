import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

import LandingPage from './pages/LandingPage';
import LoginForm from './pages/auth/LoginForm';
import SignUpForm from './pages/auth/SignUpForm';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import DashboardLayout from './pages/dashboard/DashboardLayout';
import LeadList from './pages/dashboard/LeadList';
import LeadDetail from './pages/dashboard/LeadDetail';
import OutreachHub from './pages/dashboard/OutreachHub';
import OperationsGuide from './pages/dashboard/OperationsGuide';
import CalendarView from './pages/dashboard/CalendarView';
import FollowUpTimeline from './pages/dashboard/FollowUpTimeline';
import ReviewManagement from './pages/dashboard/ReviewManagement';
import ReferralProgram from './pages/dashboard/ReferralProgram';
import SettingsPanel from './pages/dashboard/SettingsPanel';
import SubscriptionManager from './pages/SubscriptionManager';
import IntakeLeads from './pages/dashboard/IntakeLeads';
import VideoTrailers from './pages/dashboard/VideoTrailers';
import Groups from './pages/dashboard/Groups';
import WorldNews from './pages/dashboard/WorldNews';
import DataRevenue from './pages/DataRevenue';
import ConsentForm from './pages/ConsentForm';

import BookCovers from './pages/dashboard/BookCovers';
import ReadingRewards from './pages/dashboard/ReadingRewards';
import GovContracting from './pages/dashboard/GovContracting';
import SoftwareHub from './pages/dashboard/SoftwareHub';
import TutoringRoom from './pages/dashboard/TutoringRoom';
import MusicRoom from './pages/dashboard/MusicRoom';
import LatinRoom from './pages/dashboard/LatinRoom';
import PoetryRoom from './pages/dashboard/PoetryRoom';
import SignLanguageRoom from './pages/dashboard/SignLanguageRoom';
import BooksStore from './pages/dashboard/BooksStore';
import FoundersVault from './pages/dashboard/FoundersVault';
import NewsArticle from './pages/NewsArticle';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/news/:slug" element={<NewsArticle />} />
        <Route path="/data-revenue" element={<DataRevenue />} />
        <Route path="/consent" element={<ConsentForm />} />
        <Route path="/auth/login" element={<LoginForm />} />
        <Route path="/auth/signup" element={<SignUpForm />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />

        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<LeadList />} />
          <Route path="world-news" element={<WorldNews />} />
          <Route path="groups" element={<Groups />} />
          <Route path="video-trailers" element={<VideoTrailers />} />
          <Route path="books" element={<BooksStore />} />
          <Route path="reading-rewards" element={<ReadingRewards />} />
          <Route path="music-room" element={<MusicRoom />} />
          <Route path="latin-room" element={<LatinRoom />} />
          <Route path="poetry-room" element={<PoetryRoom />} />
          <Route path="sign-language" element={<SignLanguageRoom />} />
          <Route path="book-covers" element={<BookCovers />} />
          <Route path="gov-contracting" element={<GovContracting />} />
          <Route path="software" element={<SoftwareHub />} />
          <Route path="tutoring" element={<TutoringRoom />} />
          <Route path="leads" element={<LeadList />} />
          <Route path="leads/:id" element={<LeadDetail />} />
          <Route path="operations" element={<OperationsGuide />} />
          <Route path="outreach" element={<OutreachHub />} />
          <Route path="appointments" element={<CalendarView />} />
          <Route path="followups" element={<FollowUpTimeline />} />
          <Route path="reviews" element={<ReviewManagement />} />
          <Route path="referrals" element={<ReferralProgram />} />
          <Route path="intake" element={<IntakeLeads />} />
          <Route path="settings" element={<SettingsPanel />} />
          <Route path="founders-vault" element={<FoundersVault />} />
        </Route>

        <Route path="/subscription" element={<SubscriptionManager />} />
      </Routes>
    </Router>
  );
}

export default App;
