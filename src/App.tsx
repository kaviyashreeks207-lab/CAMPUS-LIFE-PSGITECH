import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { SubmitComplaintPage } from './pages/SubmitComplaintPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { AboutPage } from './pages/AboutPage';
import { KioskQrPage } from './pages/KioskQrPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { LoginPage } from './pages/LoginPage';

function QueryPageRedirector() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname !== '/') return;
    const params = new URLSearchParams(location.search);
    const page = params.get('page');
    if (!page) return;

    const id = params.get('id');
    const idQuery = id ? `?id=${encodeURIComponent(id)}` : '';

    const routeMap: Record<string, string> = {
      submit: '/submit',
      track: `/track${idQuery}`,
      'my-complaints': '/my-complaints',
      feedback: `/feedback${idQuery}`,
      about: '/about',
      kiosk: '/kiosk',
      admin: '/admin',
      login: '/login',
    };

    const target = routeMap[page.toLowerCase()];
    if (target) {
      navigate(target, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <QueryPageRedirector />
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/submit" element={<SubmitComplaintPage />} />
              <Route path="/track" element={<TrackComplaintPage />} />
              <Route path="/my-complaints" element={<MyComplaintsPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/kiosk" element={<KioskQrPage />} />
              <Route path="/admin" element={<AdminPortalPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
