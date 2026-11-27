import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Printer,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { fetchKioskConfig } from '../lib/apiClient';
import { COMPLAINT_CATEGORIES, PRODUCTION_KIOSK_URL } from '../types/campus';

export function KioskQrPage() {
  const [targetUrl, setTargetUrl] = useState(PRODUCTION_KIOSK_URL);
  const [urlInput, setUrlInput] = useState(PRODUCTION_KIOSK_URL);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [decodedVerification, setDecodedVerification] = useState<{
    verified: boolean;
    decodedText: string | null;
    error?: string;
  }>({ verified: false, decodedText: null });
  const [urlWarning, setUrlWarning] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    void fetchKioskConfig().then((cfg) => {
      if (cfg.productionUrl && !cfg.productionUrl.includes('localhost')) {
        setTargetUrl(cfg.productionUrl);
        setUrlInput(cfg.productionUrl);
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function renderAndVerify() {
      if (!canvasRef.current || !targetUrl) return;
      try {
        await QRCode.toCanvas(canvasRef.current, targetUrl, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#0F1E3D',
            light: '#FFFFFF',
          },
        });

        const dataUrl = canvasRef.current.toDataURL('image/png');
        if (!active) return;
        setQrDataUrl(dataUrl);

        // Decode pixel buffer using jsQR to verify exact destination URL
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const { width, height } = canvasRef.current;
          const imageData = ctx.getImageData(0, 0, width, height);
          const decoded = jsQR(imageData.data, width, height);
          if (decoded && decoded.data === targetUrl) {
            setDecodedVerification({ verified: true, decodedText: decoded.data });
          } else {
            setDecodedVerification({
              verified: false,
              decodedText: decoded?.data ?? null,
              error: 'Decoded QR content did not match destination URL.',
            });
          }
        }
      } catch (err) {
        if (!active) return;
        setDecodedVerification({
          verified: false,
          decodedText: null,
          error: err instanceof Error ? err.message : 'Failed to generate QR code.',
        });
      }
    }
    void renderAndVerify();
    return () => {
      active = false;
    };
  }, [targetUrl]);

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (trimmed.includes('localhost') || trimmed.includes('127.0.0.1')) {
      setUrlWarning('Localhost URLs cannot be scanned by student phones. Using production URL instead.');
      setUrlInput(PRODUCTION_KIOSK_URL);
      setTargetUrl(PRODUCTION_KIOSK_URL);
      return;
    }
    setUrlWarning(null);
    setTargetUrl(trimmed);
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'campus-voice-psgitech-kiosk-qr.png';
    link.click();
  };

  const handlePrintPoster = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Screen Interactive Controls */}
      <div className="no-print space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#0F1E3D]">
              Physical Complaint Kiosk & QR Station
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Deploy scannable QR posters across PSG iTech academic corridors, labs, and hostels.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Download QR PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPoster}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Poster</span>
            </button>
          </div>
        </div>

        {/* Production URL Config & Verification */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <form onSubmit={handleApplyUrl} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label htmlFor="kiosk-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Production Destination URL (Scanned by Smartphone Cameras)
              </label>
              <input
                id="kiosk-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold hover:bg-[#162b56] min-h-[40px] whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Update QR</span>
              </button>
              <a
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 min-h-[40px] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Test Link</span>
              </a>
            </div>
          </form>

          {urlWarning && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {urlWarning}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-2">
              {decodedVerification.verified ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-emerald-800">
                    QR Image Verified via Pixel Decode:
                  </span>
                  <span className="font-mono text-slate-600 break-all">
                    {decodedVerification.decodedText}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="text-amber-800">
                    {decodedVerification.error || 'Verifying QR encoding...'}
                  </span>
                </>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Printable A4 Kiosk Poster (Visible on screen as preview AND formatted cleanly for A4 Print) */}
      <section className="print-only-poster bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="relative h-44 sm:h-52 bg-[#0F1E3D] overflow-hidden">
          <img
            src="/images/psgitech-campus.jpg"
            alt="PSG Institute of Technology and Applied Research campus entrance"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(10, 20, 40, 0.92) 0%, rgba(15, 30, 61, 0.80) 60%, rgba(91, 33, 182, 0.72) 100%)',
            }}
          />
          <div className="relative z-10 h-full px-6 sm:px-8 flex flex-col justify-center text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-200">
              PSG Institute of Technology and Applied Research · Coimbatore
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
              CAMPUS VOICE 2.0
            </h3>
            <p className="text-sm font-semibold text-purple-100 mt-1">
              Your Campus. Your Voice. Your Change.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5 flex flex-col items-center text-center p-6 rounded-xl border border-slate-200 bg-slate-50">
            <canvas
              ref={canvasRef}
              className="rounded-lg border border-slate-200 bg-white p-2 max-w-full h-auto"
              aria-label="QR Code to open CAMPUS VOICE 2.0 Complaint Form"
            />
            <p className="mt-3 text-sm font-bold text-[#0F1E3D]">
              Scan to Submit a Complaint
            </p>
            <p className="mt-1 text-[11px] font-mono text-slate-500 break-all">
              {targetUrl}
            </p>
          </div>

          <div className="md:col-span-7 space-y-6">
            <div>
              <h4 className="text-base font-bold text-[#0F1E3D]">
                How to Report an Issue in 5 Steps
              </h4>
              <ol className="mt-3 space-y-2 text-sm text-slate-700 list-decimal list-inside">
                <li>Scan the QR code using any smartphone camera.</li>
                <li>Select the complaint category.</li>
                <li>Enter the college building or hostel block and exact room number.</li>
                <li>Submit the complaint (named or anonymously).</li>
                <li>Save your unique complaint ID (e.g., CV0001) to track live progress.</li>
              </ol>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                <p className="font-bold text-[#0F1E3D]">College Location Guide</p>
                <p className="text-slate-600 mt-1">
                  Include Building Name, Department, Floor, and Classroom or Lab Room Number (e.g., Academic Block A · Room 204).
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                <p className="font-bold text-[#0F1E3D]">Hostel Location Guide</p>
                <p className="text-slate-600 mt-1">
                  Include Hostel Name, Block, Floor, and Hostel Room Number (e.g., Girls Hostel · Block B · Room 306).
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#0F1E3D] mb-2">Supported Categories</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {COMPLAINT_CATEGORIES.join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Cardboard Kiosk Assembly Guide */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0F1E3D]">
          Physical Cardboard Kiosk Assembly Instructions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600 leading-relaxed">
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50">
            <p className="font-bold text-[#0F1E3D] mb-1">01. Print & Laminate</p>
            <p>
              Click &quot;Print A4 Poster&quot; above to output the A4 poster at 100% scale on 200gsm cardstock or standard paper with matte lamination to avoid glare under corridor lights.
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50">
            <p className="font-bold text-[#0F1E3D] mb-1">02. Cut & Fold Standee</p>
            <p>
              Mount onto corrugated cardboard (32cm x 23cm) with a 15-degree rear easel fold or wall-mount acrylic sleeve at eye level (~1.4m height) near notice boards.
            </p>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50">
            <p className="font-bold text-[#0F1E3D] mb-1">03. Verify Scan Distance</p>
            <p>
              Place in well-lit Academic Block entrances, Hostel Block B/A lobbies, Canteen counters, and Central Library exits. Test scanning from 30cm–60cm distance.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
