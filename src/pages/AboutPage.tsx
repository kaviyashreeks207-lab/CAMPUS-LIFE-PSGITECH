import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Cpu,
  FilePlus2,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { ASSIGNABLE_DEPARTMENTS, COMPLAINT_CATEGORIES, suggestDepartmentForCategory } from '../types/campus';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Campus Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="lg:col-span-5 relative min-h-[240px]">
          <img
            src="/images/psgitech-campus.jpg"
            alt="PSG Institute of Technology and Applied Research (PSG iTech) main building in Neelambur, Coimbatore"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-semibold text-[#6D28D9] uppercase tracking-wider">
            PSG Institute of Technology and Applied Research
          </p>
          <h2 className="text-2xl font-bold text-[#0F1E3D] mt-1">
            About CAMPUS VOICE 2.0
          </h2>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            Built for PSG iTech, Neelambur, Coimbatore, CAMPUS VOICE 2.0 bridges the communication gap between students and campus administration. By pairing granular building, hostel block, and room-number reporting with real-time Cloud Firestore tracking and QR-enabled corridor kiosks, every issue receives structured accountability from submission to verified resolution.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#5B21B6]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Report an Issue</span>
            </Link>
            <Link
              to="/kiosk"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Physical Kiosk QR</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Department Routing Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="w-5 h-5 text-[#0F1E3D]" />
          <h3 className="text-base font-bold text-[#0F1E3D]">
            Automated Department-Wise Routing
          </h3>
        </div>
        <p className="text-xs text-slate-600 mb-4">
          Every complaint category automatically routes to the responsible PSG iTech administrative unit while allowing administrators to reassign cases when cross-departmental support is needed.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {COMPLAINT_CATEGORIES.map((category) => (
            <div
              key={category}
              className="p-3.5 rounded-lg border border-slate-200 bg-slate-50"
            >
              <p className="text-xs font-bold text-[#0F1E3D]">{category}</p>
              <p className="text-xs text-slate-600 mt-1">
                {suggestDepartmentForCategory(category)}
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-4">
          Active units: {ASSIGNABLE_DEPARTMENTS.join(' · ')}
        </p>
      </section>

      {/* Security & AI Capabilities Transparency */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F1E3D]" />
            <h3 className="text-base font-bold text-[#0F1E3D]">
              Security & Privacy Architecture
            </h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Firebase Authentication & strict Firestore Security Rules isolate each student&apos;s private complaint records.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Public tracking projections strip student names, emails, UIDs, and private administrator identifiers.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Immutable complaint history logs record every status update and department reassignment.
              </span>
            </li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#6D28D9]" />
            <h3 className="text-base font-bold text-[#0F1E3D]">
              AI Capabilities & Roadmap
            </h3>
          </div>
          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <div>
              <p className="font-semibold text-[#0F1E3D]">Implemented Server-Side AI Features</p>
              <p className="mt-1">
                When a server Gemini API key is configured, CAMPUS VOICE 2.0 provides server-side complaint categorization, priority/sentiment triage, and administrator feedback theme summarization. Normal submission never blocks if AI is unavailable.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0F1E3D]">Rule-Based Operational Intelligence</p>
              <p className="mt-1">
                Repeated complaint detection groups real database records sharing the same category, building/hostel block, and room number.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-700">Future Roadmap</p>
              <p className="mt-1">
                Scheduled predictive maintenance forecasting across multi-semester facility logs is planned as a future phase once longitudinal campus datasets accumulate.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
