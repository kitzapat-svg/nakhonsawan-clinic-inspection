import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Check, X, Minus } from 'lucide-react';
import type { AssessmentStatus, ChecklistResultValue } from '../../shared/types';

export function StatusBadge({ status }: { status: AssessmentStatus | ChecklistResultValue }) {
  const map: Record<string, { label: string; bg: string; text: string }> = {
    PASS: { label: 'ผ่านมาตรฐาน', bg: 'bg-[#E8F8EE]', text: 'text-[#00B14F]' },
    FAIL: { label: 'ไม่ผ่าน / ไม่ถูกต้อง', bg: 'bg-[#FFEBEE]', text: 'text-[#E53935]' },
    NEED_ACTION: { label: 'ต้องแก้ไข', bg: 'bg-[#FEF3C7]', text: 'text-[#D97706]' },
    NA: { label: 'ไม่มีบริการ', bg: 'bg-[#F1F3F5]', text: 'text-[#687076]' },
    SUBMITTED: { label: 'รอตรวจเอกสาร', bg: 'bg-[#E8F8EE]', text: 'text-[#00B14F]' },
    IN_INSPECTION: { label: 'กำลังออกตรวจ', bg: 'bg-[#FEF3C7]', text: 'text-[#D97706]' },
    DRAFT: { label: 'ฉบับร่าง', bg: 'bg-[#F1F3F5]', text: 'text-[#687076]' },
  };
  const style = map[status] ?? { label: status, bg: 'bg-[#F1F3F5]', text: 'text-[#687076]' };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${style.bg} ${style.text}`}
    >
      {style.label}
    </span>
  );
}

export function ResultPillBadge({
  result,
  prefix,
  mode = 'officer',
}: {
  result?: ChecklistResultValue;
  prefix?: string;
  mode?: 'officer' | 'clinic';
}) {
  if (!result) {
    return (
      <span className="inline-flex items-center rounded-full bg-[#F1F3F5] px-2.5 py-0.5 text-xs font-medium text-[#9BA1A6]">
        {prefix ? `${prefix}: ` : ''}ยังไม่ระบุ
      </span>
    );
  }
  const styles: Record<ChecklistResultValue, { label: string; cls: string }> =
    mode === 'clinic'
      ? {
          PASS: { label: 'มีบริการ', cls: 'bg-[#E8F8EE] text-[#00B14F]' },
          FAIL: { label: 'ไม่ถูกต้อง', cls: 'bg-[#FFEBEE] text-[#E53935]' },
          NA: { label: 'ไม่มีบริการ', cls: 'bg-[#F1F3F5] text-[#687076]' },
        }
      : {
          PASS: { label: 'ถูกต้อง', cls: 'bg-[#E8F8EE] text-[#00B14F]' },
          FAIL: { label: 'ไม่ถูกต้อง', cls: 'bg-[#FFEBEE] text-[#E53935]' },
          NA: { label: 'ไม่มีบริการ', cls: 'bg-[#F1F3F5] text-[#687076]' },
        };
  const s = styles[result];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      {prefix ? `${prefix}: ` : ''}
      {s.label}
    </span>
  );
}

/**
 * R2 Clinic Operator 2-way toggle: มีบริการ (PASS) / ไม่มีบริการ (NA)
 */
export function ServiceAvailabilityToggle({
  value,
  onChange,
  disabled,
}: {
  value?: ChecklistResultValue;
  onChange: (val: ChecklistResultValue) => void;
  disabled?: boolean;
}) {
  const isHasService = value === 'PASS';
  const isNoService = value === 'NA';

  return (
    <div
      className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F5F6F8] p-1 border border-[#EBECEF]"
      role="radiogroup"
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('PASS')}
        className={`flex h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
          isHasService
            ? 'bg-[#00B14F] text-white shadow-sm'
            : 'text-[#687076] hover:bg-white/70'
        }`}
      >
        <Check className="h-4 w-4 shrink-0" />
        <span>มีบริการ</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('NA')}
        className={`flex h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
          isNoService
            ? 'bg-[#687076] text-white shadow-sm'
            : 'text-[#687076] hover:bg-white/70'
        }`}
      >
        <Minus className="h-4 w-4 shrink-0" />
        <span>ไม่มีบริการ</span>
      </button>
    </div>
  );
}

export function RiskScoreBadge({
  score,
  shortAction,
  source,
}: {
  score: number | null | undefined;
  shortAction?: string | null;
  source?: 'officer' | 'self' | null;
}) {
  if (!score) return null;
  const style =
    score <= 5
      ? 'bg-[#E8F8EE] text-[#00B14F]'
      : score <= 10
      ? 'bg-[#FDF2FA] text-[#A21CAF]'
      : score <= 15
      ? 'bg-[#FEF3C7] text-[#B45309]'
      : score <= 20
      ? 'bg-[#FFEDD5] text-[#C2410C]'
      : 'bg-[#FFEBEE] text-[#E53935]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style}`}
    >
      <span>
        ความเสี่ยง {score} คะแนน
        {shortAction ? ` • ${shortAction}` : ''}
      </span>
      {source === 'self' && <span className="opacity-75">(คลินิกประเมิน)</span>}
    </span>
  );
}

export function ChecklistSegmentedToggle({
  value,
  onChange,
  disabled,
  size = 'md',
}: {
  value?: ChecklistResultValue;
  onChange: (val: ChecklistResultValue) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}) {
  const heightCls = size === 'sm' ? 'h-9 text-xs' : 'h-11 text-sm';

  return (
    <div
      className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F5F6F8] p-1 border border-[#EBECEF]"
      role="radiogroup"
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('PASS')}
        className={`flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer ${heightCls} ${
          value === 'PASS'
            ? 'bg-[#00B14F] text-white shadow-sm'
            : 'text-[#687076] hover:bg-white/70'
        }`}
      >
        <Check className="h-4 w-4 shrink-0" />
        <span>ถูกต้อง</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('FAIL')}
        className={`flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer ${heightCls} ${
          value === 'FAIL'
            ? 'bg-[#E53935] text-white shadow-sm'
            : 'text-[#687076] hover:bg-white/70'
        }`}
      >
        <X className="h-4 w-4 shrink-0" />
        <span>ไม่ถูกต้อง</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange('NA')}
        className={`flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer ${heightCls} ${
          value === 'NA'
            ? 'bg-[#687076] text-white shadow-sm'
            : 'text-[#687076] hover:bg-white/70'
        }`}
      >
        <Minus className="h-4 w-4 shrink-0" />
        <span>ไม่มีบริการ</span>
      </button>
    </div>
  );
}

export function AppHeader({
  rightSlot,
  subtitle = 'สำนักงานสาธารณสุขจังหวัดนครสวรรค์',
}: {
  rightSlot?: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#EBECEF] bg-white/95 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#1A1D1F] leading-tight">
              ระบบตรวจมาตรฐานคลินิกเวชกรรม
            </p>
            <p className="truncate text-xs text-[#687076]">{subtitle}</p>
          </div>
        </Link>
        {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#EBECEF] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] ${className}`}
    >
      {children}
    </div>
  );
}

export function FieldLabel({
  children,
  required,
  htmlFor,
}: {
  children: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-[#1A1D1F]">
      {children}
      {required && <span className="ml-1 text-[#E53935]">*</span>}
    </label>
  );
}

export const inputBaseClass =
  'h-11 w-full rounded-xl border border-[#EBECEF] bg-white px-3.5 text-sm text-[#1A1D1F] placeholder:text-[#9BA1A6] transition-colors focus:border-[#00B14F] focus:outline-none focus:ring-2 focus:ring-[#00B14F]/15';

export const textareaBaseClass =
  'w-full rounded-xl border border-[#EBECEF] bg-white px-3.5 py-2.5 text-sm text-[#1A1D1F] placeholder:text-[#9BA1A6] transition-colors focus:border-[#00B14F] focus:outline-none focus:ring-2 focus:ring-[#00B14F]/15';

export const primaryButtonClass =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#00B14F] px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#009944] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export const secondaryButtonClass =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#EBECEF] bg-white px-5 text-sm font-semibold text-[#1A1D1F] transition-all hover:bg-[#F5F6F8] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
