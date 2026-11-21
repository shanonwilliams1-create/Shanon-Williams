import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, MessageSquare, Calendar,
  Clock, Star, Share2, Settings, LogOut, Bell, Menu, X,
  BookOpen, ClipboardList, Film, Newspaper, Home, Award,
  Building2, Code2, GraduationCap, Feather, Hand, Globe,
  Music, ShoppingBag, Palette, Lock, BarChart3,
} from 'lucide-react';
import { usersAPI } from '../../services/api';

const navSections = [
  {
    label: 'BrantVale',
    items: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
      { to: '/dashboard/world-news', icon: Newspaper, label: 'World News' },
      { to: '/dashboard/groups', icon: Home, label: 'The House' },
      { to: '/dashboard/video-trailers', icon: Film, label: 'Book Trailers' },
      { to: '/dashboard/books', icon: ShoppingBag, label: 'Books & Store' },
      { to: '/dashboard/reading-rewards', icon: Award, label: 'Reading Rewards' },
    ],
  },
  {
    label: 'The Rooms',
    items: [
      { to: '/dashboard/music-room', icon: Music, label: 'Music Room' },
      { to: '/dashboard/latin-room', icon: Globe, label: 'Latin Room' },
      { to: '/dashboard/poetry-room', icon: Feather, label: 'Poetry Room' },
      { to: '/dashboard/sign-language', icon: Hand, label: 'Sign Language' },
    ],
  },
  {
    label: 'Departments',
    items: [
      { to: '/dashboard/book-covers', icon: Palette, label: 'Book Covers & More' },
      { to: '/dashboard/gov-contracting', icon: Building2, label: 'Gov Contracting' },
      { to: 'https://intakeai-production.up.railway.app/jax', icon: BarChart3, label: 'Brantvale Jax', external: true },
      { to: '/dashboard/software', icon: Code2, label: 'Software' },
      { to: '/dashboard/tutoring', icon: GraduationCap, label: 'Tutoring' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { to: '/dashboard/leads', icon: Users, label: 'Leads' },
      { to: '/dashboard/intake', icon: ClipboardList, label: 'Intake' },
      { to: '/dashboard/outreach', icon: MessageSquare, label: 'Outreach' },
      { to: '/dashboard/appointments', icon: Calendar, label: 'Appointments' },
      { to: '/dashboard/followups', icon: Clock, label: 'Follow-ups' },
      { to: '/dashboard/reviews', icon: Star, label: 'Reviews' },
      { to: '/dashboard/referrals', icon: Share2, label: 'Referrals' },
      { to: '/dashboard/operations', icon: BookOpen, label: 'How It Works' },
      { to: '/dashboard/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    usersAPI.getMe().then(r => setCurrentUser(r.data)).catch(() => {});
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    navigate('/auth/login');
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/30 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30 w-64 bg-gray-900 text-white
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        flex flex-col
      `}>
        {/* Logo */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-sm">
              BV
            </div>
            <span className="font-semibold text-lg">BrantVale</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {navSections.map((section) => (
            <div key={section.label} className="mb-4">
              <div className="px-3 pb-1 pt-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {section.label}
              </div>
              <div className="space-y-0.5">
                {section.items.map(({ to, icon: Icon, label, end, external }) => external ? (
                  <a key={to} href={to} onClick={() => setSidebarOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-gray-300 hover:bg-gray-800 hover:text-white">
                    <Icon size={16} />
                    {label}
                  </a>
                ) : (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={16} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Founder's Vault — only visible to admin */}
        {currentUser?.is_admin && (
          <div className="mb-4 mx-3 rounded-lg overflow-hidden" style={{ border: '1px solid rgba(245,158,11,0.25)', background: 'rgba(245,158,11,0.05)' }}>
            <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider" style={{ color: '#F59E0B' }}>
              Founder
            </div>
            <div className="pb-2 px-1">
              <NavLink
                to="/dashboard/founders-vault"
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-amber-400'
                      : 'text-amber-600 hover:text-amber-400'
                  }`
                }
              >
                <Lock size={16} />
                Founder's Vault
              </NavLink>
            </div>
          </div>
        )}

        {/* Logout */}
        <div className="px-3 py-4 border-t border-gray-700">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white w-full transition-colors"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 lg:px-6 py-3 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-500 hover:text-gray-700">
            <Menu size={24} />
          </button>
          <div className="text-sm font-medium text-gray-700">
            BrantVale
          </div>
          <button className="relative p-2 text-gray-400 hover:text-gray-600">
            <Bell size={20} />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
