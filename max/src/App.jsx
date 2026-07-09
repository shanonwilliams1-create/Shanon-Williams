import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import MaxDashboard from './pages/MaxDashboard.jsx';

export default function App() {
  return (
    <BrowserRouter basename="/m">
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*"      element={<MaxDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}
