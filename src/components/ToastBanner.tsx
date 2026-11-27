import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface NoticeMessage {
  type: 'success' | 'error' | 'info';
  title?: string;
  message: string;
}

export function ToastBanner({
  notice,
  onClose,
}: {
  notice: NoticeMessage | null;
  onClose?: () => void;
}) {
  if (!notice) return null;

  const styles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    error: 'bg-red-50 border-red-200 text-red-900',
    info: 'bg-slate-100 border-slate-200 text-slate-800',
  }[notice.type];

  const icon = {
    success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
    error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />,
    info: <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />,
  }[notice.type];

  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${styles}`}
    >
      <div className="flex items-start gap-2.5">
        {icon}
        <div>
          {notice.title && <p className="font-semibold">{notice.title}</p>}
          <p className="leading-snug">{notice.message}</p>
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="p-1 rounded hover:bg-black/5 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
