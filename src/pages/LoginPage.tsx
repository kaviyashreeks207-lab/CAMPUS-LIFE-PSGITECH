import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthGatePanel } from '../components/AuthGatePanel';

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-6">
      <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 min-h-[340px] bg-[#0F1E3D]">
        <img
          src="/images/psgitech-campus.jpg"
          alt="PSG iTech Campus Building, Coimbatore"
          className="absolute inset-0 w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, rgba(10, 20, 40, 0.92) 0%, rgba(15, 30, 61, 0.85) 55%, rgba(91, 33, 182, 0.75) 100%)',
          }}
        />
        <div className="relative z-10 p-8 flex flex-col justify-end h-full min-h-[340px] text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-purple-200">
            PSG iTech · Coimbatore
          </p>
          <h2 className="font-display text-3xl font-extrabold mt-2">
            CAMPUS VOICE 2.0
          </h2>
          <p className="text-sm text-slate-200 mt-2 leading-relaxed">
            Sign in with Google or your student email to submit complaints, track live status changes, and submit post-resolution feedback.
          </p>
        </div>
      </div>

      <div className="lg:col-span-6">
        <AuthGatePanel />
      </div>
    </div>
  );
}
