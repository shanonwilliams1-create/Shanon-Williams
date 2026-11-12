import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// Pages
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

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth/login" element={<LoginForm />} />
        <Route path="/auth/signup" element={<SignUpForm />} />
        <Route path="/auth/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<LeadList />} />
          <Route path="leads" element={<LeadList />} />
          <Route path="leads/:id" element={<LeadDetail />} />
          <Route path="operations" element={<OperationsGuide />} />
          <Route path="outreach" element={<OutreachHub />} />
          <Route path="appointments" element={<CalendarView />} />
          <Route path="followups" element={<FollowUpTimeline />} />
          <Route path="reviews" element={<ReviewManagement />} />
          <Route path="referrals" element={<ReferralProgram />} />
          <Route path="settings" element={<SettingsPanel />} />
          <Route path="intake" element={<IntakeLeads />} />
          <Route path="video-trailers" element={<VideoTrailers />} />
          <Route path="groups" element={<Groups />} />
          <Route path="world-news" element={<WorldNews />} />
        </Route>

        <Route path="/subscription" element={<SubscriptionManager />} />
      </Routes>
    </Router>
  );
}

export default App;
