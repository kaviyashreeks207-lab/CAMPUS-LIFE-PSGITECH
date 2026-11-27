import {
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  Minus,
} from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '../types/campus';

export function StatusIndicator({ status }: { status: ComplaintStatus }) {
  const config: Record<
    ComplaintStatus,
    { color: string; icon: React.ReactNode; label: string }
  > = {
    Submitted: {
      color: 'text-slate-700',
      icon: <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
      label: 'Submitted',
    },
    'Under Review': {
      color: 'text-amber-700',
      icon: <Eye className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      label: 'Under Review',
    },
    'In Progress': {
      color: 'text-purple-700',
      icon: <Loader2 className="w-3.5 h-3.5 text-purple-600 shrink-0" />,
      label: 'In Progress',
    },
    Resolved: {
      color: 'text-emerald-700',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      label: 'Resolved',
    },
    Rejected: {
      color: 'text-red-700',
      icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
      label: 'Rejected',
    },
  };

  const item = config[status] ?? config.Submitted;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${item.color}`}>
      {item.icon}
      <span>{item.label}</span>
    </span>
  );
}

export function PriorityIndicator({ priority }: { priority: ComplaintPriority }) {
  const config: Record<
    ComplaintPriority,
    { color: string; icon: React.ReactNode }
  > = {
    Low: {
      color: 'text-slate-600',
      icon: <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
    },
    Medium: {
      color: 'text-sky-700',
      icon: <ArrowUpRight className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
    },
    High: {
      color: 'text-amber-700',
      icon: <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
    },
    Urgent: {
      color: 'text-red-700',
      icon: <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
    },
  };

  const item = config[priority] ?? config.Medium;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${item.color}`}>
      {item.icon}
      <span>{priority}</span>
    </span>
  );
}
