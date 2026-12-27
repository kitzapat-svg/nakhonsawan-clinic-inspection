import React, { useState } from 'react';
import { ShieldAlert, Check, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { RiskAssessmentEntry, RiskScoreValue } from '../../shared/types';
import {
  RISK_IMPACT_OPTIONS,
  RISK_INTERPRETATION_TABLE,
  RISK_LIKELIHOOD_OPTIONS,
  computeRiskSummary,
  interpretRiskScore,
} from '../../shared/risk-assessment';
import { Card, textareaBaseClass } from './ui';

interface RiskAssessmentSectionProps {
  value: RiskAssessmentEntry;
  onChange: (next: RiskAssessmentEntry) => void;
  /** Optional clinic self-assessment shown as reference when officer is grading */
  selfReference?: RiskAssessmentEntry | null;
  mode?: 'clinic' | 'officer';
  readOnly?: boolean;
}

export function RiskAssessmentSection({
  value,
  onChange,
  selfReference,
  mode = 'clinic',
  readOnly = false,
}: RiskAssessmentSectionProps) {
  const [showRubric, setShowRubric] = useState(mode === 'officer');

  const summary = computeRiskSummary(value);
  const selfSummary = computeRiskSummary(selfReference);

  const selectLikelihood = (score: RiskScoreValue) => {
    if (readOnly) return;
    onChange({ ...value, likelihoodScore: score });
  };

  const selectImpact = (score: RiskScoreValue) => {
    if (readOnly) return;
    onChange({ ...value, impactScore: score });
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#E8F8EE] px-3 py-1 text-xs font-bold text-[#009944]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>ส่วนประเมินความเสี่ยง (เกณฑ์ R2 • เมทริกซ์ 5×5)</span>
            </div>
            <h2 className="text-base font-bold text-[#1A1D1F]">
              {mode === 'officer'
                ? 'ประเมินความเสี่ยงสถานพยาบาล (พนักงานเจ้าหน้าที่)'
                : 'ส่วนที่ 3 ประเมินความเสี่ยงของสถานพยาบาล'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#687076]">
              พิจารณาข้อความทั้ง 2 ข้อ แล้วเลือกรูปแบบการให้บริการที่ตรงกับคลินิกมากที่สุด
              ระบบจะคำนวณคะแนนความเสี่ยง (โอกาส × ผลกระทบ) และแสดงระดับความเสี่ยงอัตโนมัติ
            </p>
          </div>

          {summary && (
            <div
              className={`shrink-0 rounded-2xl border px-4 py-3 text-right ${summary.band.badgeBg}`}
              style={{ borderColor: `${summary.band.borderHex}40` }}
            >
              <p className="text-[11px] font-semibold text-[#687076]">ผลคะแนนความเสี่ยงรวม</p>
              <p className={`text-2xl font-bold ${summary.band.badgeText}`}>
                {summary.score}{' '}
                <span className="text-xs font-semibold">
                  ({summary.likelihoodScore} × {summary.impactScore})
                </span>
              </p>
              <p className={`text-xs font-bold ${summary.band.badgeText}`}>
                {summary.band.managementAction}
              </p>
            </div>
          )}
        </div>

        {/* Officer Mode: Show what clinic self-selected */}
        {mode === 'officer' && selfSummary && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBECEF] bg-[#F5F6F8] px-4 py-3 text-xs">
            <div>
              <span className="font-bold text-[#1A1D1F]">ผลประเมินความเสี่ยงที่คลินิกตอบมา: </span>
              <span className="text-[#687076]">
                โอกาส = {selfSummary.likelihoodScore}, ผลกระทบ = {selfSummary.impactScore} → รวม{' '}
                <strong>{selfSummary.score} คะแนน</strong> ({selfSummary.band.managementAction})
              </span>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    likelihoodScore: selfSummary.likelihoodScore,
                    impactScore: selfSummary.impactScore,
                  })
                }
                className="rounded-lg bg-white border border-[#EBECEF] px-3 py-1.5 text-xs font-bold text-[#009944] hover:border-[#00B14F] cursor-pointer"
              >
                คัดลอกคะแนนจากคลินิก
              </button>
            )}
          </div>
        )}
      </Card>

      {/* Question 1: Likelihood (โอกาสที่จะเกิดความเสี่ยง) */}
      <Card>
        <div className="mb-3">
          <h3 className="text-sm font-bold text-[#1A1D1F]">
            1. โอกาสที่จะเกิดความเสี่ยง — ให้ท่านพิจารณาข้อความพร้อมเลือกการบริการที่ตรงกับคลินิกของท่านมากที่สุด
            <span className="ml-1 text-[#E53935]">*</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#687076]">
            เลือก 1 ตัวเลือกที่ตรงกับลักษณะการให้บริการและชั่วโมงปฏิบัติงานแพทย์ของคลินิกมากที่สุด (คะแนน 1–5)
          </p>
        </div>

        <div className="space-y-2.5">
          {RISK_LIKELIHOOD_OPTIONS.map((opt) => {
            const selected = value.likelihoodScore === opt.score;
            const clinicPicked = mode === 'officer' && selfReference?.likelihoodScore === opt.score;
            return (
              <button
                key={opt.score}
                type="button"
                disabled={readOnly}
                onClick={() => selectLikelihood(opt.score)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  selected
                    ? 'border-[#00B14F] bg-[#E8F8EE]/60 ring-2 ring-[#00B14F]/15'
                    : 'border-[#EBECEF] bg-white hover:border-[#00B14F]/40 hover:bg-[#F5F6F8]/60'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? 'border-[#00B14F] bg-[#00B14F] text-white'
                      : 'border-[#9BA1A6] bg-white'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        selected
                          ? 'bg-[#00B14F] text-white'
                          : 'bg-[#F1F3F5] text-[#1A1D1F]'
                      }`}
                    >
                      คะแนน {opt.score}
                    </span>
                    <span className="text-xs font-semibold text-[#687076]">
                      ระดับ{opt.levelLabel} ({opt.frequencyOrLossLabel})
                    </span>
                    {clinicPicked && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#D97706]">
                        คลินิกเลือกข้อนี้
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#1A1D1F] sm:text-sm">
                    {opt.scenarioLines[0]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Question 2: Impact (ผลกระทบ) */}
      <Card>
        <div className="mb-3">
          <h3 className="text-sm font-bold text-[#1A1D1F]">
            2. ผลกระทบ — ให้ท่านพิจารณาข้อความพร้อมเลือกการบริการที่ตรงกับคลินิกของท่านมากที่สุด
            <span className="ml-1 text-[#E53935]">*</span>
          </h3>
          <p className="mt-0.5 text-xs text-[#687076]">
            เลือก 1 ตัวเลือกที่ตรงกับแนวทางการใช้ยาและผลิตภัณฑ์สุขภาพของคลินิกมากที่สุด (คะแนน 1–5)
          </p>
        </div>

        <div className="space-y-2.5">
          {RISK_IMPACT_OPTIONS.map((opt) => {
            const selected = value.impactScore === opt.score;
            const clinicPicked = mode === 'officer' && selfReference?.impactScore === opt.score;
            return (
              <button
                key={opt.score}
                type="button"
                disabled={readOnly}
                onClick={() => selectImpact(opt.score)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  selected
                    ? 'border-[#00B14F] bg-[#E8F8EE]/60 ring-2 ring-[#00B14F]/15'
                    : 'border-[#EBECEF] bg-white hover:border-[#00B14F]/40 hover:bg-[#F5F6F8]/60'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? 'border-[#00B14F] bg-[#00B14F] text-white'
                      : 'border-[#9BA1A6] bg-white'
                  }`}
                >
                  {selected && <Check className="h-3 w-3" />}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        selected
                          ? 'bg-[#00B14F] text-white'
                          : 'bg-[#F1F3F5] text-[#1A1D1F]'
                      }`}
                    >
                      คะแนน {opt.score}
                    </span>
                    <span className="text-xs font-semibold text-[#687076]">
                      ระดับ{opt.levelLabel}
                    </span>
                    {clinicPicked && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#D97706]">
                        คลินิกเลือกข้อนี้
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1 text-xs leading-relaxed text-[#1A1D1F] sm:text-sm">
                    {opt.scenarioLines.map((line, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 text-[#687076]">•</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Live 5x5 Risk Matrix & Interpretation Table */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1A1D1F]">
              ตารางเมทริกซ์ประเมินความเสี่ยง 5×5 และเกณฑ์การแปลผล
            </h3>
            <p className="text-xs text-[#687076]">
              ผลคะแนนจากการคูณ = โอกาสที่จะเกิดความเสี่ยง (แนวนอน 1–5) × ผลกระทบ (แนวตั้ง 1–5)
            </p>
          </div>
          {summary && (
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${summary.band.badgeBg} ${summary.band.badgeText}`}
            >
              คะแนน {summary.score}: {summary.band.interpretation}
            </span>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(280px,360px)_1fr] lg:items-start">
          {/* 5x5 Color-Coded Matrix */}
          <div>
            <div className="flex items-center gap-2">
              <div className="w-6 shrink-0 -rotate-90 whitespace-nowrap text-center text-[11px] font-bold text-[#687076]">
                ผลกระทบ (1–5)
              </div>
              <div className="flex-1 overflow-x-auto">
                <table className="w-full border-collapse text-center text-xs font-bold">
                  <tbody>
                    {[5, 4, 3, 2, 1].map((impact) => (
                      <tr key={impact}>
                        <td className="w-7 pr-1.5 text-right text-[11px] text-[#687076]">
                          {impact}
                        </td>
                        {[1, 2, 3, 4, 5].map((likelihood) => {
                          const cellScore = likelihood * impact;
                          const band = interpretRiskScore(cellScore)!;
                          const isSelected =
                            value.likelihoodScore === likelihood &&
                            value.impactScore === impact;
                          return (
                            <td key={likelihood} className="p-0.5">
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() =>
                                  onChange({
                                    ...value,
                                    likelihoodScore: likelihood as RiskScoreValue,
                                    impactScore: impact as RiskScoreValue,
                                  })
                                }
                                title={`โอกาส ${likelihood} × ผลกระทบ ${impact} = ${cellScore} (${band.managementAction})`}
                                className={`flex h-10 w-full items-center justify-center rounded-lg border text-xs font-bold transition cursor-pointer ${
                                  isSelected
                                    ? 'ring-2 ring-[#1A1D1F] ring-offset-1 scale-105 shadow-md'
                                    : 'border-black/10 opacity-90 hover:opacity-100'
                                }`}
                                style={{
                                  backgroundColor: band.matrixBgHex,
                                  color: band.matrixTextHex,
                                }}
                              >
                                {cellScore}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr>
                      <td />
                      {[1, 2, 3, 4, 5].map((l) => (
                        <td key={l} className="pt-1 text-[11px] text-[#687076]">
                          {l}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
                <p className="mt-1 text-center text-[11px] font-bold text-[#687076]">
                  โอกาสที่จะเกิดความเสี่ยง (1–5)
                </p>
              </div>
            </div>
          </div>

          {/* Interpretation Legend Table */}
          <div className="overflow-hidden rounded-xl border border-[#EBECEF]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F6F8] text-[#687076]">
                <tr>
                  <th className="px-3 py-2 font-bold">คะแนน</th>
                  <th className="px-3 py-2 font-bold">แปลผล</th>
                  <th className="px-3 py-2 font-bold">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBECEF]">
                {RISK_INTERPRETATION_TABLE.map((row) => {
                  const isCurrent = summary?.band.key === row.key;
                  return (
                    <tr
                      key={row.key}
                      className={isCurrent ? 'bg-[#E8F8EE]/50 font-bold' : 'bg-white'}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className="inline-flex min-w-[44px] justify-center rounded-md px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: row.matrixBgHex,
                            color: row.matrixTextHex,
                          }}
                        >
                          {row.scoreRange}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#1A1D1F]">{row.interpretation}</td>
                      <td className="px-3 py-2 text-[#1A1D1F]">{row.managementAction}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Officer optional note & detailed rubric toggle */}
        {mode === 'officer' && (
          <div className="mt-4 space-y-3 border-t border-[#EBECEF] pt-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1A1D1F]">
                หมายเหตุการประเมินความเสี่ยง (สำหรับพนักงานเจ้าหน้าที่)
              </label>
              <textarea
                rows={2}
                disabled={readOnly}
                value={value.note ?? ''}
                onChange={(e) => onChange({ ...value, note: e.target.value })}
                placeholder="บันทึกเหตุผลการปรับคะแนนความเสี่ยงหรือแผนการเฝ้าระวังเพิ่มเติม..."
                className={textareaBaseClass}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowRubric((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#009944] hover:underline cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              <span>
                {showRubric
                  ? 'ซ่อนตารางเกณฑ์ปัจจัยความเสี่ยงและผลกระทบ'
                  : 'แสดงตารางเกณฑ์ปัจจัยความเสี่ยงและผลกระทบ (ฉบับเต็ม)'}
              </span>
              {showRubric ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showRubric && (
              <div className="grid gap-3 pt-1 md:grid-cols-2">
                <div className="rounded-xl border border-[#EBECEF] p-3 text-xs">
                  <p className="mb-2 font-bold text-[#1A1D1F]">เกณฑ์โอกาสที่จะเกิดความเสี่ยง (1–5)</p>
                  <div className="space-y-1.5">
                    {RISK_LIKELIHOOD_OPTIONS.map((o) => (
                      <div key={o.score} className="rounded-lg bg-[#F5F6F8] p-2">
                        <p className="font-bold text-[#1A1D1F]">
                          ระดับ {o.score} ({o.levelLabel}) — {o.frequencyOrLossLabel}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#687076]">
                          {o.rubricBullets.join(' • ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[#EBECEF] p-3 text-xs">
                  <p className="mb-2 font-bold text-[#1A1D1F]">เกณฑ์ผลกระทบ / ความสูญเสีย (1–5)</p>
                  <div className="space-y-1.5">
                    {RISK_IMPACT_OPTIONS.map((o) => (
                      <div key={o.score} className="rounded-lg bg-[#F5F6F8] p-2">
                        <p className="font-bold text-[#1A1D1F]">
                          ระดับ {o.score} ({o.levelLabel})
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#687076]">{o.frequencyOrLossLabel}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
