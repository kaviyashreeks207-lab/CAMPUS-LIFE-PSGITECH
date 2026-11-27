import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FilePlus2,
  FolderKanban,
  Home,
  Info,
  LogIn,
  LogOut,
  Menu,
  MessageSquareHeart,
  QrCode,
  SearchCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const STUDENT_NAV: NavItem[] = [
  { path: '/', label: 'Home', icon: <Home className="w-4 h-4 shrink-0" /> },
  { path: '/submit', label: 'Submit Complaint', icon: <FilePlus2 className="w-4 h-4 shrink-0" /> },
  { path: '/track', label: 'Track Complaint', icon: <SearchCheck className="w-4 h-4 shrink-0" /> },
  { path: '/my-complaints', label: 'My Complaints', icon: <FolderKanban className="w-4 h-4 shrink-0" /> },
  { path: '/feedback', label: 'Give Feedback', icon: <MessageSquareHeart className="w-4 h-4 shrink-0" /> },
  { path: '/kiosk', label: 'Physical Kiosk QR', icon: <QrCode className="w-4 h-4 shrink-0" /> },
  { path: '/about', label: 'About Campus Voice', icon: <Info className="w-4 h-4 shrink-0" /> },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, adminProfile, logout, resendVerification } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const activePath = location.pathname;

  const isNavActive = (itemPath: string) => {
    if (itemPath === '/') return activePath === '/';
    return activePath.startsWith(itemPath);
  };

  const pageTitle = (() => {
    const matched = STUDENT_NAV.find((n) => isNavActive(n.path));
    if (matched) return matched.label;
    if (activePath.startsWith('/admin')) return 'Administrator Portal';
    if (activePath.startsWith('/login')) return 'Account Sign In';
    return 'CAMPUS VOICE 2.0';
  })();

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0F1E3D] text-white">
      <div className="px-5 py-5 border-b border-white/10">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="block focus:outline-none"
        >
          <span className="font-display text-base font-bold tracking-tight text-white block whitespace-nowrap">
            CAMPUS VOICE 2.0
          </span>
          <span className="text-xs text-slate-300 mt-0.5 block">
            PSG iTech · Coimbatore
          </span>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-400">
          Student Portal
        </p>
        {STUDENT_NAV.map((item) => {
          const active = isNavActive(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#6D28D9] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/10">
          <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-400">
            Administration
          </p>
          <Link
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activePath.startsWith('/admin')
                ? 'bg-[#6D28D9] text-white'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin Portal</span>
            </span>
            {isAdmin && (
              <span className="text-[11px] font-semibold text-purple-200">
                {adminProfile?.role === 'department_admin' ? 'Dept' : 'Active'}
              </span>
            )}
          </Link>
        </div>
      </nav>

      <div className="p-4 border-t border-white/10">
        {user ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {user.displayName || 'PSG iTech Student'}
              </p>
              <p className="text-xs text-slate-300 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                setMobileOpen(false);
                navigate('/');
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            onClick={() => setMobileOpen(false)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white text-[#0F1E3D] text-xs font-bold hover:bg-slate-100 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Register</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 sticky top-0 h-screen no-print">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                PSG iTech
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-[#0F1E3D] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/track"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <SearchCheck className="w-3.5 h-3.5" />
              <span>Track ID</span>
            </Link>
            <Link
              to="/submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Submit Complaint</span>
            </Link>
          </div>
        </header>

        {user && !user.emailVerified && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 no-print">
            <span>
              Your email ({user.email}) is not yet verified. Verify your inbox for full administrative or trusted account privileges.
            </span>
            <button
              type="button"
              disabled={verificationSent}
              onClick={async () => {
                await resendVerification();
                setVerificationSent(true);
              }}
              className="font-semibold underline hover:text-amber-950 disabled:opacity-60"
            >
              {verificationSent ? 'Verification email sent' : 'Resend verification email'}
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500 no-print">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>
              CAMPUS VOICE 2.0 · PSG Institute of Technology and Applied Research (PSG iTech), Neelambur, Coimbatore
            </p>
            <div className="flex items-center gap-4">
              <Link to="/about" className="hover:text-slate-900">About</Link>
              <Link to="/kiosk" className="hover:text-slate-900">Physical Kiosk</Link>
              <Link to="/track" className="hover:text-slate-900">Track Complaint</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
