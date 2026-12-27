import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  Save,
  CheckCircle2,
  AlertTriangle,
  CopyCheck,
  Camera,
  FileText,
  ClipboardCheck,
  PenTool,
  Loader2,
  History,
  ShieldAlert,
} from 'lucide-react';
import {
  PHOTO_CATEGORIES,
  type AssessmentPhotoRecord,
  type AssessmentRecord,
  type ChecklistResponseMap,
  type ChecklistResultValue,
  type ChecklistTemplateDefinition,
  type OfficerSignatures,
  type Part1Data,
  type RiskAssessmentEntry,
} from '../../shared/types';
import { computeChecklistStats, isConditionActive } from '../../shared/conditional';
import { computeRiskSummary } from '../../shared/risk-assessment';
import { api } from '../lib/api';
import {
  AppHeader,
  Card,
  ChecklistSegmentedToggle,
  FieldLabel,
  ResultPillBadge,
  RiskScoreBadge,
  StatusBadge,
  inputBaseClass,
  primaryButtonClass,
  secondaryButtonClass,
  textareaBaseClass,
} from '../components/ui';
import { Part1Form } from '../components/Part1Form';
import { PhotoUploader } from '../components/PhotoUploader';
import { RiskAssessmentSection } from '../components/RiskAssessmentSection';

type WorkspaceTab = 'checklist' | 'risk' | 'part1' | 'photos' | 'summary';

export function OfficerInspectionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [previousAssessment, setPreviousAssessment] = useState<AssessmentRecord | null>(null);
  const [template, setTemplate] = useState<ChecklistTemplateDefinition | null>(null);
  const [photos, setPhotos] = useState<AssessmentPhotoRecord[]>([]);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('checklist');
  const [activeSectionCode, setActiveSectionCode] = useState<string>('OP');
  const [onlyPriorFails, setOnlyPriorFails] = useState(false);

  // Editable inspection state
  const [part1, setPart1] = useState<Part1Data | null>(null);
  const [officerResponses, setOfficerResponses] = useState<ChecklistResponseMap>({});
  const [officerRisk, setOfficerRisk] = useState<RiskAssessmentEntry>({
    likelihoodScore: null,
    impactScore: null,
    note: '',
  });
  const [officerComment, setOfficerComment] = useState('');
  const [correctiveActionPlan, setCorrectiveActionPlan] = useState('');
  const [correctiveDueDate, setCorrectiveDueDate] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState<'IN_INSPECTION' | 'PASS' | 'NEED_ACTION' | 'FAIL'>(
    'IN_INSPECTION'
  );
  const [signatures, setSignatures] = useState<OfficerSignatures>({
    officers: ['', '', '', ''],
    ownerSigner: '',
    operatorSigner: '',
    staffSigner: '',
    signedDate: '',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const res = await api.getOfficerAssessment(id);
        if (!active) return;
        setAssessment(res.assessment);
        setPreviousAssessment(res.previousAssessment);
        setTemplate(res.template);
        setPhotos(res.photos);
        setPart1(res.assessment.part1);
        setOfficerResponses(res.assessment.officerResponses || {});
        setOfficerRisk(
          res.assessment.riskAssessment?.officer?.likelihoodScore
            ? res.assessment.riskAssessment.officer
            : {
                likelihoodScore: res.assessment.riskAssessment?.self?.likelihoodScore ?? null,
                impactScore: res.assessment.riskAssessment?.self?.impactScore ?? null,
                note: res.assessment.riskAssessment?.officer?.note ?? '',
              }
        );
        setOfficerComment(res.assessment.officerComment || '');
        setCorrectiveActionPlan(res.assessment.correctiveActionPlan || '');
        setCorrectiveDueDate(res.assessment.correctiveDueDate || '');
        setOutcomeStatus(
          res.assessment.status === 'PASS' ||
            res.assessment.status === 'NEED_ACTION' ||
            res.assessment.status === 'FAIL'
            ? res.assessment.status
            : 'IN_INSPECTION'
        );
        const sigs = res.assessment.signatures;
        setSignatures({
          officers: [
            sigs?.officers?.[0] || '',
            sigs?.officers?.[1] || '',
            sigs?.officers?.[2] || '',
            sigs?.officers?.[3] || '',
          ],
          ownerSigner: sigs?.ownerSigner || res.assessment.part1.ownerName || '',
          operatorSigner: sigs?.operatorSigner || res.assessment.part1.operatorName || '',
          staffSigner: sigs?.staffSigner || '',
          signedDate: sigs?.signedDate || '',
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof Error && err.message.includes('เข้าสู่ระบบ')) {
          navigate('/officer/login', { replace: true });
          return;
        }
        setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, navigate]);

  const allItems = useMemo(() => template?.sections.flatMap((s) => s.items) ?? [], [template]);

  const priorFailItems = useMemo(() => {
    if (!previousAssessment) return [];
    const prevMap = previousAssessment.officerResponses || {};
    return allItems.filter((item) => prevMap[item.code]?.result === 'FAIL');
  }, [previousAssessment, allItems]);

  const officerStats = useMemo(
    () => computeChecklistStats(allItems, officerResponses),
    [allItems, officerResponses]
  );

  const activeSection = useMemo(
    () => template?.sections.find((s) => s.code === activeSectionCode) ?? template?.sections[0],
    [template, activeSectionCode]
  );

  const setItemResult = (code: string, result: ChecklistResultValue) => {
    setOfficerResponses((prev) => ({
      ...prev,
      [code]: {
        result,
        remark: prev[code]?.remark ?? '',
      },
    }));
  };

  const setItemRemark = (code: string, remark: string) => {
    setOfficerResponses((prev) => ({
      ...prev,
      [code]: {
        result: prev[code]?.result ?? 'PASS',
        remark,
      },
    }));
  };

  const copyFromSelfAssessment = () => {
    if (!assessment) return;
    setOfficerResponses({ ...assessment.selfResponses });
    setSavedToast('คัดลอกผลประเมินตนเองเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSave = async (finalize = false) => {
    if (!id || !part1) return;
    setSaving(true);
    setError(null);
    setSavedToast(null);

    const effectiveStatus =
      finalize && outcomeStatus === 'IN_INSPECTION'
        ? officerStats.fail > 0
          ? 'NEED_ACTION'
          : 'PASS'
        : outcomeStatus;

    try {
      const { assessment: updated } = await api.saveOfficerInspection(id, {
        part1,
        officerResponses,
        officerRisk,
        officerComment,
        correctiveActionPlan,
        correctiveDueDate: correctiveDueDate || null,
        signatures,
        status: effectiveStatus,
        finalize,
      });
      setAssessment(updated);
      setOutcomeStatus(effectiveStatus);
      setSavedToast(
        finalize ? 'บันทึกและยืนยันผลการตรวจมาตรฐานเรียบร้อยแล้ว' : 'บันทึกร่างผลการตรวจแล้ว'
      );
      setTimeout(() => setSavedToast(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const effectiveRiskSummary = computeRiskSummary(officerRisk) ??
    computeRiskSummary(assessment?.riskAssessment?.self);

  if (loading || !assessment || !template || !part1) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8]">
        <Loader2 className="h-6 w-6 animate-spin text-[#00B14F]" />
      </div>
    );
  }

  const displayedItems = onlyPriorFails
    ? priorFailItems
    : activeSection?.items ?? [];

  return (
    <div className="min-h-screen bg-[#F5F6F8] pb-28">
      <AppHeader
        subtitle={`${part1.clinicName} • ${assessment.referenceCode}`}
        rightSlot={
          <div className="flex items-center gap-2">
            <Link
              to={`/officer/assessments/${assessment.id}/print`}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#00B14F]/30 bg-[#E8F8EE] px-3.5 text-xs font-bold text-[#009944] hover:bg-[#00B14F] hover:text-white transition"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">พิมพ์รายงาน PDF</span>
            </Link>
            <Link
              to="/officer"
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>กลับ</span>
            </Link>
          </div>
        }
      />

      {/* Clinic Overview Strip */}
      <div className="border-b border-[#EBECEF] bg-white">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#F5F6F8] px-2 py-0.5 text-xs font-bold text-[#1A1D1F]">
                  ปีงบประมาณ {assessment.fiscalYear}
                </span>
                {assessment.inspectionType === 'SPECIAL_COMPLAINT' && (
                  <span className="rounded-full bg-[#FFEBEE] px-2.5 py-0.5 text-xs font-bold text-[#E53935]">
                    ตรวจกรณีพิเศษ / ร้องเรียน
                  </span>
                )}
                <StatusBadge status={assessment.status} />
                {effectiveRiskSummary && (
                  <RiskScoreBadge
                    score={effectiveRiskSummary.score}
                    shortAction={effectiveRiskSummary.band.shortAction}
                  />
                )}
              </div>
              <h1 className="mt-1.5 text-lg font-bold text-[#1A1D1F]">{part1.clinicName}</h1>
              <p className="text-xs text-[#687076]">
                ใบอนุญาตประกอบกิจการ: {part1.businessLicenseNo} • ดำเนินการ:{' '}
                {part1.operatorLicenseNo} • ผู้ดำเนินการ: {part1.operatorName}
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#F5F6F8] px-3.5 py-2 text-xs font-bold">
              <span className="text-[#00B14F]">ผ่าน {officerStats.pass}</span>
              <span className="text-[#EBECEF]">|</span>
              <span className="text-[#E53935]">ไม่ผ่าน {officerStats.fail}</span>
              <span className="text-[#EBECEF]">|</span>
              <span className="text-[#687076]">NA {officerStats.na}</span>
              <span className="text-[#EBECEF]">|</span>
              <span className="text-[#1A1D1F]">
                ตรวจแล้ว {officerStats.answered}/{officerStats.total}
              </span>
            </div>
          </div>

          {assessment.complaintReason && (
            <div className="mt-3 rounded-xl border border-[#E53935]/20 bg-[#FFEBEE] px-4 py-2.5 text-xs font-medium text-[#E53935]">
              <strong>ประเด็นร้องเรียน / เหตุผลออกตรวจพิเศษ:</strong> {assessment.complaintReason}
            </div>
          )}

          {/* Workspace Sub-tabs */}
          <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'checklist', label: 'ตรวจมาตรฐาน & เทียบปีก่อน (YoY)', icon: ClipboardCheck },
                {
                  id: 'risk',
                  label: effectiveRiskSummary
                    ? `ประเมินความเสี่ยง (${effectiveRiskSummary.score} คะแนน)`
                    : 'ประเมินความเสี่ยง (5×5)',
                  icon: ShieldAlert,
                },
                { id: 'part1', label: 'ส่วนที่ 1 ข้อมูลคลินิก', icon: FileText },
                { id: 'photos', label: `ภาพถ่ายประกอบ (${photos.length})`, icon: Camera },
                { id: 'summary', label: 'ความเห็น แผนแก้ไข & ลงนาม', icon: PenTool },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = workspaceTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWorkspaceTab(t.id)}
                  className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#00B14F] text-white'
                      : 'bg-[#F5F6F8] text-[#687076] hover:bg-[#E8F8EE] hover:text-[#009944]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 py-5">
        {savedToast && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl bg-[#E8F8EE] px-4 py-3 text-sm font-bold text-[#009944] border border-[#00B14F]/30">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{savedToast}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-2xl bg-[#FFEBEE] px-4 py-3 text-sm font-semibold text-[#E53935]">
            {error}
          </div>
        )}

        {/* TAB 1: Side-by-Side YoY Comparison & Official Inspection */}
        {workspaceTab === 'checklist' && (
          <div className="space-y-4">
            {/* Prior Year FAIL Highlight Banner */}
            {previousAssessment ? (
              <div
                className={`rounded-2xl border p-4 ${
                  priorFailItems.length > 0
                    ? 'border-[#D97706]/40 bg-[#FEF3C7]/60'
                    : 'border-[#00B14F]/30 bg-[#E8F8EE]/60'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    {priorFailItems.length > 0 ? (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
                    ) : (
                      <History className="mt-0.5 h-5 w-5 shrink-0 text-[#00B14F]" />
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#1A1D1F]">
                        เปรียบเทียบผลตรวจปีงบประมาณก่อนหน้า (พ.ศ. {previousAssessment.fiscalYear} •{' '}
                        {previousAssessment.referenceCode})
                      </p>
                      <p className="mt-0.5 text-xs text-[#687076]">
                        {priorFailItems.length > 0
                          ? `พบข้อบกพร่องจากปีก่อนจำนวน ${priorFailItems.length} รายการ — ระบบไฮไลต์สีแดง/เหลืองให้ตรวจสอบซ้ำเป็นพิเศษ`
                          : 'ปีก่อนหน้าไม่พบข้อบกพร่อง (ผ่านมาตรฐานทั้งหมด)'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {priorFailItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setOnlyPriorFails((v) => !v)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer transition ${
                          onlyPriorFails
                            ? 'bg-[#E53935] text-white'
                            : 'bg-white text-[#D97706] border border-[#D97706]/30 hover:bg-[#FEF3C7]'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>
                          {onlyPriorFails
                            ? 'แสดงทั้งหมดตามหมวด'
                            : `กรองเฉพาะจุดไม่ผ่านปีก่อน (${priorFailItems.length})`}
                        </span>
                      </button>
                    )}
                    {Object.keys(assessment.selfResponses || {}).length > 0 && (
                      <button
                        type="button"
                        onClick={copyFromSelfAssessment}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-bold text-[#1A1D1F] hover:border-[#00B14F] hover:text-[#009944] cursor-pointer"
                      >
                        <CopyCheck className="h-3.5 w-3.5 text-[#00B14F]" />
                        <span>คัดลอกผลประเมินตนเองมาตั้งต้น</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EBECEF] bg-white px-4 py-3 text-xs text-[#687076]">
                <span>ยังไม่มีประวัติการตรวจในปีงบประมาณก่อนหน้าสำหรับคลินิกนี้</span>
                {Object.keys(assessment.selfResponses || {}).length > 0 && (
                  <button
                    type="button"
                    onClick={copyFromSelfAssessment}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#E8F8EE] px-3 text-xs font-bold text-[#009944] hover:bg-[#00B14F] hover:text-white cursor-pointer"
                  >
                    <CopyCheck className="h-3.5 w-3.5" />
                    <span>คัดลอกผลประเมินตนเองมาตั้งต้น</span>
                  </button>
                )}
              </div>
            )}

            {/* Section Pills */}
            {!onlyPriorFails && (
              <div className="sticky top-16 z-20 -mx-4 border-y border-[#EBECEF] bg-white/95 px-4 py-2.5 backdrop-blur-md">
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {template.sections.map((sec) => {
                    const secPriorFails = previousAssessment
                      ? sec.items.filter(
                          (it) => previousAssessment.officerResponses?.[it.code]?.result === 'FAIL'
                        ).length
                      : 0;
                    const secStats = computeChecklistStats(sec.items, officerResponses);
                    const isSelected = sec.code === activeSection?.code;
                    const inactive =
                      sec.conditionKey && !isConditionActive(sec.conditionKey, part1);

                    return (
                      <button
                        key={sec.code}
                        type="button"
                        onClick={() => setActiveSectionCode(sec.code)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                          isSelected
                            ? 'border-[#00B14F] bg-[#00B14F] text-white'
                            : secPriorFails > 0
                            ? 'border-[#D97706]/50 bg-[#FEF3C7] text-[#D97706]'
                            : inactive
                            ? 'border-[#EBECEF] bg-[#F1F3F5] text-[#9BA1A6]'
                            : 'border-[#EBECEF] bg-white text-[#1A1D1F] hover:bg-[#F5F6F8]'
                        }`}
                      >
                        <span>{sec.shortTitle}</span>
                        {secPriorFails > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-[#E53935] text-white'
                            }`}
                          >
                            ปีก่อน! {secPriorFails}
                          </span>
                        )}
                        <span className="text-[10px] opacity-80">
                          {secStats.answered}/{secStats.total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Checklist Items Side-by-Side Comparison */}
            <div className="space-y-3">
              {displayedItems.map((item) => {
                const prevEntry = previousAssessment?.officerResponses?.[item.code];
                const selfEntry = assessment.selfResponses?.[item.code];
                const offEntry = officerResponses[item.code];
                const wasPriorFail = prevEntry?.result === 'FAIL';

                return (
                  <div key={item.code} className="space-y-2">
                    {!onlyPriorFails && item.groupTitle && (
                      <div className="rounded-xl bg-[#E8F8EE]/60 px-4 py-2 text-xs font-bold text-[#009944]">
                        {item.groupTitle}
                      </div>
                    )}

                    <div
                      className={`rounded-2xl border bg-white p-4 transition ${
                        wasPriorFail
                          ? 'border-[#D97706] ring-2 ring-[#FEF3C7]'
                          : offEntry?.result === 'FAIL'
                          ? 'border-[#E53935]/50'
                          : 'border-[#EBECEF]'
                      }`}
                    >
                      {/* Top: Item text + YoY & Self Badges */}
                      <div className="mb-3">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-bold text-[#687076]">
                            ข้อ {item.code}
                          </span>
                          {previousAssessment && (
                            <ResultPillBadge
                              result={prevEntry?.result}
                              prefix={`ปี ${previousAssessment.fiscalYear}`}
                            />
                          )}
                          <ResultPillBadge
                            result={selfEntry?.result}
                            prefix="คลินิกแจ้ง"
                            mode="clinic"
                          />
                          {wasPriorFail && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E53935] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              <AlertTriangle className="h-3 w-3" />
                              ต้องตรวจติดตามจากปีก่อน
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium leading-relaxed text-[#1A1D1F]">
                          {item.label}
                        </p>
                      </div>

                      {/* Side-by-Side Context Box (Previous Year & Self-Assessment Remarks) */}
                      {(prevEntry?.remark || selfEntry?.remark) && (
                        <div className="mb-3 grid gap-2 sm:grid-cols-2">
                          {prevEntry?.remark && (
                            <div
                              className={`rounded-xl p-2.5 text-xs ${
                                wasPriorFail
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#F5F6F8] text-[#687076]'
                              }`}
                            >
                              <p className="font-bold">
                                หมายเหตุปี {previousAssessment?.fiscalYear}:
                              </p>
                              <p className="mt-0.5">{prevEntry.remark}</p>
                            </div>
                          )}
                          {selfEntry?.remark && (
                            <div className="rounded-xl bg-[#F5F6F8] p-2.5 text-xs text-[#687076]">
                              <p className="font-bold text-[#1A1D1F]">หมายเหตุจากคลินิก:</p>
                              <p className="mt-0.5">{selfEntry.remark}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Officer Inspection Controls */}
                      <div className="grid gap-3 md:grid-cols-[290px_1fr] md:items-center">
                        <ChecklistSegmentedToggle
                          size="sm"
                          value={offEntry?.result}
                          onChange={(val) => setItemResult(item.code, val)}
                        />
                        <input
                          type="text"
                          value={offEntry?.remark ?? ''}
                          onChange={(e) => setItemRemark(item.code, e.target.value)}
                          placeholder={
                            item.defaultNoteHint
                              ? `บันทึกเจ้าหน้าที่ (${item.defaultNoteHint})`
                              : 'บันทึกหมายเหตุพนักงานเจ้าหน้าที่...'
                          }
                          className={`h-9 w-full rounded-xl border px-3 text-xs text-[#1A1D1F] placeholder:text-[#9BA1A6] focus:outline-none ${
                            offEntry?.result === 'FAIL'
                              ? 'border-[#E53935]/40 bg-[#FFEBEE]/30 focus:border-[#E53935]'
                              : 'border-[#EBECEF] bg-[#F5F6F8] focus:border-[#00B14F] focus:bg-white'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: R2 Risk Assessment (5x5 Matrix) */}
        {workspaceTab === 'risk' && (
          <RiskAssessmentSection
            value={officerRisk}
            onChange={setOfficerRisk}
            selfReference={assessment.riskAssessment?.self}
            mode="officer"
          />
        )}

        {/* TAB 3: Part 1 Clinic Info */}
        {workspaceTab === 'part1' && <Part1Form value={part1} onChange={setPart1} />}

        {/* TAB 3: Photos Gallery + Officer Field Photo Upload */}
        {workspaceTab === 'photos' && (
          <div className="space-y-4">
            <Card>
              <h2 className="text-base font-bold text-[#1A1D1F]">
                ภาพถ่ายประกอบการประเมิน ({photos.length} ภาพ)
              </h2>
              <p className="mt-1 text-xs text-[#687076]">
                ตรวจสอบภาพถ่ายที่คลินิกอัปโหลด หรือถ่ายภาพเพิ่มเติมระหว่างออกตรวจหน้างานได้ทันที
              </p>
            </Card>
            {PHOTO_CATEGORIES.map((cat) => (
              <PhotoUploader
                key={cat.code}
                assessmentId={assessment.id}
                category={cat}
                photos={photos.filter((p) => p.sectionCode === cat.code)}
                onUploaded={(photo) => setPhotos((prev) => [photo, ...prev])}
                onDeleted={(photoId) => setPhotos((prev) => prev.filter((p) => p.id !== photoId))}
              />
            ))}
          </div>
        )}

        {/* TAB 4: Officer Comments, Corrective Action Plan, Outcome & Signatures */}
        {workspaceTab === 'summary' && (
          <div className="space-y-4">
            <Card>
              <h2 className="mb-4 text-base font-bold text-[#1A1D1F]">
                สรุปผลการตรวจและความเห็นของพนักงานเจ้าหน้าที่
              </h2>

              <div className="mb-4">
                <FieldLabel required>สรุปสถานะผลการตรวจ</FieldLabel>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { val: 'PASS', label: 'ผ่านมาตรฐาน', cls: 'border-[#00B14F] bg-[#E8F8EE] text-[#00B14F]' },
                      { val: 'NEED_ACTION', label: 'ต้องแก้ไข', cls: 'border-[#D97706] bg-[#FEF3C7] text-[#D97706]' },
                      { val: 'FAIL', label: 'ไม่ผ่านมาตรฐาน', cls: 'border-[#E53935] bg-[#FFEBEE] text-[#E53935]' },
                      { val: 'IN_INSPECTION', label: 'กำลังออกตรวจ', cls: 'border-[#687076] bg-[#F1F3F5] text-[#687076]' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setOutcomeStatus(opt.val)}
                      className={`h-11 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        outcomeStatus === opt.val
                          ? opt.cls
                          : 'border-[#EBECEF] bg-white text-[#687076] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <FieldLabel htmlFor="officerComment">ความเห็นของพนักงานเจ้าหน้าที่</FieldLabel>
                  <textarea
                    id="officerComment"
                    rows={4}
                    value={officerComment}
                    onChange={(e) => setOfficerComment(e.target.value)}
                    placeholder="บันทึกความเห็นและข้อเสนอแนะของพนักงานเจ้าหน้าที่ (จะแสดงในรายงานทางการ PDF)"
                    className={textareaBaseClass}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="correctiveActionPlan">
                    แผนการแก้ไข / คำสั่งให้ปรับปรุง (Corrective Action Plan)
                  </FieldLabel>
                  <textarea
                    id="correctiveActionPlan"
                    rows={3}
                    value={correctiveActionPlan}
                    onChange={(e) => setCorrectiveActionPlan(e.target.value)}
                    placeholder="ระบุรายการที่คลินิกต้องแก้ไขปรับปรุงและหลักฐานที่ต้องส่งให้ สสจ. ตรวจสอบ"
                    className={textareaBaseClass}
                  />
                </div>

                <div className="sm:max-w-xs">
                  <FieldLabel htmlFor="correctiveDueDate">กำหนดระยะเวลาแก้ไขภายในวันที่</FieldLabel>
                  <input
                    id="correctiveDueDate"
                    type="date"
                    value={correctiveDueDate}
                    onChange={(e) => setCorrectiveDueDate(e.target.value)}
                    className={inputBaseClass}
                  />
                </div>
              </div>
            </Card>

            <Card>
              <h2 className="mb-1 text-base font-bold text-[#1A1D1F]">
                รายชื่อผู้ลงนามในรายงานบันทึกการตรวจมาตรฐาน
              </h2>
              <p className="mb-4 text-xs text-[#687076]">
                รายชื่อเหล่านี้จะถูกพิมพ์ลงในช่องลงนามของแบบฟอร์มราชการ (Sarabun A4)
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx}>
                    <FieldLabel>พนักงานเจ้าหน้าที่ผู้ตรวจคนที่ {idx + 1}</FieldLabel>
                    <input
                      value={signatures.officers[idx] ?? ''}
                      onChange={(e) => {
                        const next = [...signatures.officers];
                        next[idx] = e.target.value;
                        setSignatures({ ...signatures, officers: next });
                      }}
                      placeholder={`ชื่อ-นามสกุล พนักงานเจ้าหน้าที่ ${idx + 1}`}
                      className={inputBaseClass}
                    />
                  </div>
                ))}

                <div>
                  <FieldLabel>ผู้ขออนุญาตให้ประกอบกิจการสถานพยาบาล</FieldLabel>
                  <input
                    value={signatures.ownerSigner}
                    onChange={(e) => setSignatures({ ...signatures, ownerSigner: e.target.value })}
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <FieldLabel>ผู้ขออนุญาตให้ดำเนินการสถานพยาบาล</FieldLabel>
                  <input
                    value={signatures.operatorSigner}
                    onChange={(e) =>
                      setSignatures({ ...signatures, operatorSigner: e.target.value })
                    }
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <FieldLabel>ผู้ปฏิบัติงานของสถานพยาบาล</FieldLabel>
                  <input
                    value={signatures.staffSigner}
                    onChange={(e) => setSignatures({ ...signatures, staffSigner: e.target.value })}
                    placeholder="ชื่อผู้ปฏิบัติงานที่รับทราบผลการตรวจ (ถ้ามี)"
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <FieldLabel>วันที่ออกตรวจ (เช่น 15 มกราคม 2569)</FieldLabel>
                  <input
                    value={signatures.signedDate}
                    onChange={(e) => setSignatures({ ...signatures, signedDate: e.target.value })}
                    placeholder="เช่น 15 มกราคม 2569"
                    className={inputBaseClass}
                  />
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#EBECEF] bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.05)] no-print">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className={`${secondaryButtonClass} flex-1 sm:flex-none sm:min-w-[170px]`}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>บันทึกร่าง</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className={`${primaryButtonClass} flex-[2] sm:flex-none sm:min-w-[230px]`}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            <span>บันทึกและยืนยันผลการตรวจ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
