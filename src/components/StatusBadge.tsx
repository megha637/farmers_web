import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { OrderStatus } from '../types/database';

interface StatusBadgeProps {
  status: OrderStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#E8F5EC] text-[#155733] border border-[#BBDDC6] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }

  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FCEAEA] text-[#9B2226] border border-[#F2C2C2] whitespace-nowrap shrink-0">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Cancelled
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF5E6] text-[#8A4B08] border border-[#F2D5A7] whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Pending
    </span>
  );
}
