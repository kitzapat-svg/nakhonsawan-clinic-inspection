import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Camera,
  FileText,
  Send,
  Loader2,
  AlertCircle,
  CheckCheck,
  MessageSquarePlus,
  Sparkles,
  Home,
  ShieldAlert,
} from 'lucide-react';
import {
  EMPTY_PART1_DATA,
  PHOTO_CATEGORIES,
  type AssessmentPhotoRecord,
  type AssessmentRecord,
  type ChecklistResponseMap,
  type ChecklistResultValue,
  type ChecklistTemplateDefinition,
  type Part1Data,
  type RiskAssessmentEntry,
} from '../../shared/types';
import { MEDICAL_CLINIC_TEMPLATE } from '../../shared/checklist-medical';
import {
  applySmartConditionalDefaults,
  computeChecklistStats,
  isConditionActive,
} from '../../shared/conditional';
import { computeRiskSummary } from '../../shared/risk-assessment';
import { api } from '../lib/api';
import {
  AppHeader,
  Card,
  RiskScoreBadge,
  ServiceAvailabilityToggle,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';
import { Part1Form } from '../components/Part1Form';
import { PhotoUploader } from '../components/PhotoUploader';
import { RiskAssessmentSection } from '../components/RiskAssessmentSection';

const STEPS = [
  { id: 1, label: 'ส่วนที่ 1 ข้อมูลคลินิก', shortLabel: '1. ข้อมูลคลินิก', icon: FileText },
  { id: 2, label: 'ส่วนที่ 2 ประเมินสถานพยาบาล', shortLabel: '2. สถานพยาบาล', icon: ClipboardList },
  { id: 3, label: 'ส่วนที่ 3 ประเมินความเสี่ยง', shortLabel: '3. ความเสี่ยง', icon: ShieldAlert },
  { id: 4, label: 'แนบภาพถ่ายประกอบ', shortLabel: '4. ภาพถ่าย', icon: Camera },
  { id: 5, label: 'ยืนยันส่งแบบประเมิน', shortLabel: '5. ยืนยันส่ง', icon: Send },
] as const;

export function ClinicAssessmentPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialStep = Math.min(5, Math.max(1, Number(searchParams.get('step') || '1')));
  const [step, setStep] = useState<number>(initialStep);
  const [loading, setLoading] = useState<boolean>(Boolean(id && id !== 'new'));
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [assessmentId, setAssessmentId] = useState<string | null>(id && id !== 'new' ? id : null);
  const [assessmentMeta, setAssessmentMeta] = useState<AssessmentRecord | null>(null);
  const [template, setTemplate] = useState<ChecklistTemplateDefinition>(MEDICAL_CLINIC_TEMPLATE);
  const [part1, setPart1] = useState<Part1Data>(EMPTY_PART1_DATA);
  const [responses, setResponses] = useState<ChecklistResponseMap>(() =>
    applySmartConditionalDefaults(MEDICAL_CLINIC_TEMPLATE, EMPTY_PART1_DATA, {})
  );
  const [selfRisk, setSelfRisk] = useState<RiskAssessmentEntry>({
    likelihoodScore: null,
    impactScore: null,
  });
  const [photos, setPhotos] = useState<AssessmentPhotoRecord[]>([]);
  const [activeSectionCode, setActiveSectionCode] = useState<string>('OP');
  const [expandedRemarks, setExpandedRemarks] = useState<Record<string, boolean>>({});
  const [showAllPhotoCategories, setShowAllPhotoCategories] = useState<boolean>(false);
  const [confirmedDeclaration, setConfirmedDeclaration] = useState<boolean>(false);
  const [submittedRecord, setSubmittedRecord] = useState<AssessmentRecord | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        if (id && id !== 'new') {
          const data = await api.getAssessment(id);
          if (!active) return;
          setAssessmentId(data.assessment.id);
          setAssessmentMeta(data.assessment);
          setTemplate(data.template);
          setPart1(data.assessment.part1);
          setResponses(
            applySmartConditionalDefaults(
              data.template,
              data.assessment.part1,
              data.assessment.selfResponses
            )
          );
          setSelfRisk(
            data.assessment.riskAssessment?.self ?? {
              likelihoodScore: null,
              impactScore: null,
            }
          );
          setPhotos(data.photos);
        } else {
          const tplData = await api.getTemplate('medical_clinic');
          if (!active) return;
          setTemplate(tplData.template);
          setResponses((prev) => applySmartConditionalDefaults(tplData.template, part1, prev));
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลแบบประเมินได้');
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [id]);

  const handlePart1Change = (nextPart1: Part1Data) => {
    setPart1(nextPart1);
    setResponses((prev) => applySmartConditionalDefaults(template, nextPart1, prev));
  };

  const allItems = useMemo(() => template.sections.flatMap((s) => s.items), [template]);
  const stats = useMemo(() => computeChecklistStats(allItems, responses), [allItems, responses]);
  const riskSummary = useMemo(() => computeRiskSummary(selfRisk), [selfRisk]);

  const activeSection = useMemo(
    () => template.sections.find((s) => s.code === activeSectionCode) ?? template.sections[0],
    [template, activeSectionCode]
  );

  const visiblePhotoCategories = useMemo(() => {
    if (showAllPhotoCategories) return PHOTO_CATEGORIES;
    return PHOTO_CATEGORIES.filter((cat) => {
      if (!cat.conditionKeys || cat.conditionKeys.length === 0) return true;
      return cat.conditionKeys.some((k) => isConditionActive(k, part1));
    });
  }, [part1, showAllPhotoCategories]);

  const photoCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of photos) {
      map.set(p.sectionCode, (map.get(p.sectionCode) ?? 0) + 1);
    }
    return map;
  }, [photos]);

  const setItemResult = (code: string, result: ChecklistResultValue) => {
    setResponses((prev) => ({
      ...prev,
      [code]: {
        result,
        remark: prev[code]?.remark ?? '',
        autoFilled: false,
      },
    }));
  };

  const setItemRemark = (code: string, remark: string) => {
    setResponses((prev) => ({
      ...prev,
      [code]: {
        result: prev[code]?.result ?? 'PASS',
        remark,
        autoFilled: false,
      },
    }));
  };

  const markSectionAllHasService = (sectionCode: string) => {
    const sec = template.sections.find((s) => s.code === sectionCode);
    if (!sec) return;
    setResponses((prev) => {
      const next = { ...prev };
      for (const item of sec.items) {
        if (item.conditionKey && !isConditionActive(item.conditionKey, part1)) {
          continue;
        }
        next[item.code] = {
          result: 'PASS',
          remark: prev[item.code]?.remark ?? '',
          autoFilled: false,
        };
      }
      return next;
    });
  };

  const validatePart1 = (): string | null => {
    if (!part1.clinicName.trim()) return 'กรุณากรอกชื่อคลินิกตามใบอนุญาต';
    if (!part1.businessLicenseNo.trim()) return 'กรุณากรอกเลขใบอนุญาตประกอบกิจการสถานพยาบาล';
    if (!part1.operatorLicenseNo.trim()) return 'กรุณากรอกเลขใบอนุญาตดำเนินการสถานพยาบาล';
    if (!part1.ownerName.trim()) return 'กรุณากรอกชื่อผู้ประกอบกิจการ';
    if (!part1.operatorName.trim()) return 'กรุณากรอกชื่อผู้ดำเนินการสถานพยาบาล';
    if (!part1.address.phone.trim()) return 'กรุณากรอกเบอร์โทรศัพท์ติดต่อคลินิก';
    return null;
  };

  const persistDraft = async (nextStepForUrl?: number): Promise<string | null> => {
    const validationErr = validatePart1();
    if (validationErr) {
      setError(validationErr);
      return null;
    }

    setSaving(true);
    setError(null);
    try {
      if (!assessmentId) {
        const created = await api.createDraft({
          part1,
          selfResponses: responses,
          selfRisk,
        });
        setAssessmentId(created.assessment.id);
        setAssessmentMeta(created.assessment);
        navigate(`/assess/${created.assessment.id}?step=${nextStepForUrl ?? step + 1}`, {
          replace: true,
        });
        return created.assessment.id;
      } else {
        const updated = await api.saveSelfAssessment(assessmentId, {
          part1,
          selfResponses: responses,
          selfRisk,
          submit: false,
        });
        setAssessmentMeta(updated.assessment);
        return updated.assessment.id;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลไม่สำเร็จ');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const goToStep = async (targetStep: number) => {
    setError(null);
    if (targetStep > step) {
      if (step === 3 && (!selfRisk.likelihoodScore || !selfRisk.impactScore)) {
        setError('กรุณาเลือกคำตอบส่วนประเมินความเสี่ยงให้ครบทั้ง 2 ข้อก่อนดำเนินการต่อ');
        return;
      }
      const savedId = await persistDraft(targetStep);
      if (!savedId) return;
    }
    setStep(targetStep);
    setSearchParams({ step: String(targetStep) }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToPhotoCategory = async (categoryCode?: string) => {
    const savedId = assessmentId ?? (await persistDraft(4));
    if (!savedId) return;
    setStep(4);
    setSearchParams({ step: '4' }, { replace: true });
    if (categoryCode) {
      setTimeout(() => {
        document.getElementById(`photo-cat-${categoryCode}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 120);
    }
  };

  const handleFinalSubmit = async () => {
    if (!selfRisk.likelihoodScore || !selfRisk.impactScore) {
      setError('กรุณากรอกส่วนประเมินความเสี่ยง (ขั้นตอนที่ 3) ให้ครบทั้ง 2 ข้อก่อนส่งแบบประเมิน');
      return;
    }
    if (!confirmedDeclaration) {
      setError('กรุณาติ๊กยืนยันความถูกต้องของข้อมูลก่อนส่งแบบประเมิน');
      return;
    }
    const savedId = assessmentId ?? (await persistDraft(5));
    if (!savedId) return;

    setSaving(true);
    setError(null);
    try {
      const { assessment } = await api.saveSelfAssessment(savedId, {
        part1,
        selfResponses: responses,
        selfRisk,
        submit: true,
      });
      setSubmittedRecord(assessment);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งแบบประเมินไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8]">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-4 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#00B14F]" />
          <span className="text-sm font-semibold text-[#1A1D1F]">กำลังโหลดแบบประเมิน...</span>
        </div>
      </div>
    );
  }

  if (submittedRecord) {
    return (
      <div className="min-h-screen bg-[#F5F6F8]">
        <AppHeader />
        <main className="mx-auto max-w-lg px-4 py-10">
          <Card className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="text-xl font-bold text-[#1A1D1F]">
              ส่งแบบประเมินตนเองเรียบร้อยแล้ว
            </h1>
            <p className="mt-1.5 text-sm text-[#687076]">
              ข้อมูลถูกส่งไปยังสำนักงานสาธารณสุขจังหวัดนครสวรรค์เพื่อรอตรวจเอกสารและวางแผนการออกตรวจมาตรฐาน
            </p>

            <div className="my-6 rounded-2xl border border-[#00B14F]/25 bg-[#E8F8EE]/60 p-4">
              <p className="text-xs font-semibold text-[#009944]">รหัสอ้างอิงการส่งแบบประเมิน</p>
              <p className="mt-1 text-2xl font-bold tracking-wider text-[#1A1D1F]">
                {submittedRecord.referenceCode}
              </p>
              <p className="mt-1 text-xs text-[#687076]">
                {submittedRecord.part1.clinicName} • ปีงบประมาณ {submittedRecord.fiscalYear}
              </p>
              {riskSummary && (
                <div className="mt-2.5 flex justify-center">
                  <RiskScoreBadge
                    score={riskSummary.score}
                    shortAction={riskSummary.band.managementAction}
                  />
                </div>
              )}
            </div>

            <div className="mb-6 grid grid-cols-3 gap-2 rounded-xl bg-[#F5F6F8] p-3 text-center">
              <div>
                <p className="text-lg font-bold text-[#00B14F]">{stats.pass}</p>
                <p className="text-[11px] text-[#687076]">มีบริการ</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#687076]">{stats.na}</p>
                <p className="text-[11px] text-[#687076]">ไม่มีบริการ</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#1A1D1F]">{photos.length}</p>
                <p className="text-[11px] text-[#687076]">ภาพถ่ายแนบ</p>
              </div>
            </div>

            <Link to="/" className={`${primaryButtonClass} w-full`}>
              <Home className="h-4 w-4" />
              <span>กลับสู่หน้าหลัก</span>
            </Link>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] pb-28">
      <AppHeader
        subtitle={
          part1.clinicName
            ? `${part1.clinicName} • ปีงบประมาณ ${assessmentMeta?.fiscalYear ?? 2569}`
            : 'แบบประเมินตนเองคลินิกเวชกรรม (เกณฑ์ R2) • ปีงบประมาณ 2569'
        }
        rightSlot={
          <Link
            to="/"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ออก</span>
          </Link>
        }
      />

      {/* Top Multi-Step Bar (5 Steps for R2) */}
      <div className="border-b border-[#EBECEF] bg-white">
        <div className="mx-auto max-w-4xl px-4 py-3">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 sm:gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.id;
              const isDone = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id <= step || assessmentId) goToStep(s.id);
                  }}
                  className={`flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[#00B14F] text-white shadow-xs'
                      : isDone
                      ? 'bg-[#E8F8EE] text-[#009944]'
                      : 'bg-[#F5F6F8] text-[#9BA1A6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{s.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Step 2 Sticky Checklist Progress & Section Pills */}
      {step === 2 && (
        <div className="sticky top-16 z-20 border-b border-[#EBECEF] bg-white/95 backdrop-blur-md shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
          <div className="mx-auto max-w-4xl px-4 py-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-[#1A1D1F]">
                ประเมินสถานพยาบาล: {stats.answered} / {stats.total} รายการ ({stats.percent}%)
              </span>
              <div className="flex items-center gap-3 font-semibold">
                <span className="text-[#00B14F]">มีบริการ {stats.pass}</span>
                <span className="text-[#687076]">ไม่มีบริการ {stats.na}</span>
              </div>
            </div>
            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-[#EBECEF]">
              <div
                className="h-full rounded-full bg-[#00B14F] transition-all duration-300"
                style={{ width: `${stats.percent}%` }}
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {template.sections.map((sec) => {
                const secStats = computeChecklistStats(sec.items, responses);
                const inactive = sec.conditionKey && !isConditionActive(sec.conditionKey, part1);
                const isSelected = sec.code === activeSection.code;
                return (
                  <button
                    key={sec.code}
                    type="button"
                    onClick={() => setActiveSectionCode(sec.code)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'border-[#00B14F] bg-[#00B14F] text-white'
                        : inactive
                        ? 'border-[#EBECEF] bg-[#F1F3F5] text-[#9BA1A6]'
                        : secStats.unanswered === 0
                        ? 'border-[#00B14F]/30 bg-[#E8F8EE] text-[#009944]'
                        : 'border-[#EBECEF] bg-white text-[#1A1D1F] hover:bg-[#F5F6F8]'
                    }`}
                  >
                    <span>{sec.shortTitle}</span>
                    <span className="text-[10px] opacity-85">
                      {inactive ? 'ข้าม' : `${secStats.answered}/${secStats.total}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-4xl px-4 py-5">
        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[#E53935]/20 bg-[#FFEBEE] p-4 text-sm font-medium text-[#E53935]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: Part 1 Clinic Info */}
        {step === 1 && <Part1Form value={part1} onChange={handlePart1Change} />}

        {/* STEP 2: Part 2 R2 Service Availability Checklist (มีบริการ / ไม่มีบริการ + แนบภาพประกอบ) */}
        {step === 2 && activeSection && (
          <div className="space-y-4">
            <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-bold text-[#009944]">
                  ส่วนที่ 2 ประเมินลักษณะสถานพยาบาล — โปรดเลือกการให้บริการ (มีบริการ / ไม่มีบริการ)
                </p>
                <h2 className="mt-0.5 text-base font-bold text-[#1A1D1F]">{activeSection.title}</h2>
                {activeSection.description && (
                  <p className="mt-0.5 text-xs text-[#687076]">{activeSection.description}</p>
                )}
              </div>
              {!(
                activeSection.conditionKey && !isConditionActive(activeSection.conditionKey, part1)
              ) && (
                <button
                  type="button"
                  onClick={() => markSectionAllHasService(activeSection.code)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E8F8EE] px-3.5 text-xs font-bold text-[#009944] hover:bg-[#00B14F] hover:text-white transition cursor-pointer"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>ตั้งค่าหมวดนี้เป็น &ldquo;มีบริการ&rdquo; ทั้งหมด</span>
                </button>
              )}
            </Card>

            {activeSection.conditionKey && !isConditionActive(activeSection.conditionKey, part1) && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#EBECEF] bg-[#F1F3F5] p-4 text-xs text-[#687076]">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#00B14F]" />
                <div>
                  <p className="font-bold text-[#1A1D1F]">
                    หมวดนี้ถูกตั้งค่าเริ่มต้นเป็น &ldquo;ไม่มีบริการ&rdquo; โดยอัตโนมัติตามข้อมูลส่วนที่ 1
                  </p>
                  <p className="mt-0.5">
                    หากคลินิกมีบริการในหมวดนี้ สามารถกดเลือก &ldquo;มีบริการ&rdquo; รายข้อด้านล่างได้ทันที หรือกลับไปเปิดในส่วนที่ 1 ข้อ 11
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {activeSection.items.map((item) => {
                const entry = responses[item.code];
                const isInactiveCond =
                  item.conditionKey && !isConditionActive(item.conditionKey, part1);
                const photoCat = item.photoCategoryCode ?? activeSection.defaultPhotoCategory;
                const catPhotoCount = photoCat ? photoCountByCategory.get(photoCat) ?? 0 : 0;
                const showRemarkBox =
                  Boolean(entry?.remark) ||
                  Boolean(expandedRemarks[item.code]) ||
                  Boolean(item.defaultNoteHint);

                return (
                  <div key={item.code} className="space-y-2">
                    {item.groupTitle && (
                      <div className="rounded-xl bg-[#E8F8EE]/60 px-4 py-2.5 text-xs font-bold text-[#009944]">
                        {item.groupTitle}
                      </div>
                    )}

                    <div
                      className={`rounded-2xl border bg-white p-4 transition ${
                        isInactiveCond && entry?.result === 'NA'
                          ? 'border-[#EBECEF] opacity-80'
                          : 'border-[#EBECEF]'
                      }`}
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-relaxed text-[#1A1D1F]">
                          {item.label}
                        </p>
                        {entry?.autoFilled && (
                          <span className="shrink-0 rounded-full bg-[#F1F3F5] px-2 py-0.5 text-[10px] font-semibold text-[#687076]">
                            อัตโนมัติ
                          </span>
                        )}
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-[1fr_auto] sm:items-center">
                        <ServiceAvailabilityToggle
                          value={entry?.result}
                          onChange={(val) => setItemResult(item.code, val)}
                        />

                        {photoCat && (
                          <button
                            type="button"
                            onClick={() => jumpToPhotoCategory(photoCat)}
                            className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition cursor-pointer ${
                              catPhotoCount > 0
                                ? 'border-[#00B14F]/35 bg-[#E8F8EE] text-[#009944]'
                                : 'border-dashed border-[#00B14F]/50 bg-white text-[#00B14F] hover:bg-[#E8F8EE]/50'
                            }`}
                          >
                            <Camera className="h-3.5 w-3.5" />
                            <span>
                              {catPhotoCount > 0
                                ? `แนบภาพแล้ว (${catPhotoCount})`
                                : 'แนบภาพประกอบ'}
                            </span>
                          </button>
                        )}
                      </div>

                      {!showRemarkBox && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRemarks((prev) => ({ ...prev, [item.code]: true }))
                          }
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#687076] hover:text-[#00B14F] cursor-pointer"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          <span>เพิ่มหมายเหตุเพิ่มเติม</span>
                        </button>
                      )}

                      {showRemarkBox && (
                        <div className="mt-3">
                          <input
                            type="text"
                            value={entry?.remark ?? ''}
                            onChange={(e) => setItemRemark(item.code, e.target.value)}
                            placeholder={
                              item.defaultNoteHint
                                ? `หมายเหตุ (${item.defaultNoteHint})`
                                : 'หมายเหตุเพิ่มเติม (ถ้ามี)'
                            }
                            className="h-10 w-full rounded-xl border border-[#EBECEF] bg-[#F5F6F8] px-3 text-xs text-[#1A1D1F] placeholder:text-[#9BA1A6] focus:border-[#00B14F] focus:bg-white focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Section Next/Prev Quick Navigation */}
            <div className="flex items-center justify-between pt-2">
              {(() => {
                const idx = template.sections.findIndex((s) => s.code === activeSection.code);
                const prevSec = idx > 0 ? template.sections[idx - 1] : null;
                const nextSec =
                  idx < template.sections.length - 1 ? template.sections[idx + 1] : null;
                return (
                  <>
                    {prevSec ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionCode(prevSec.code);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3.5 text-xs font-semibold text-[#1A1D1F] hover:bg-[#F5F6F8] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{prevSec.shortTitle}</span>
                      </button>
                    ) : (
                      <div />
                    )}
                    {nextSec && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionCode(nextSec.code);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#E8F8EE] px-3.5 text-xs font-bold text-[#009944] hover:bg-[#00B14F] hover:text-white transition cursor-pointer"
                      >
                        <span>หมวดถัดไป: {nextSec.shortTitle}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* STEP 3: NEW Part 3 Risk Assessment (5x5 Matrix) */}
        {step === 3 && (
          <RiskAssessmentSection
            value={selfRisk}
            onChange={setSelfRisk}
            mode="clinic"
          />
        )}

        {/* STEP 4: Photo Upload (Backblaze B2 via StorageService) */}
        {step === 4 && assessmentId && (
          <div className="space-y-4">
            <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1A1D1F]">
                  อัปโหลดภาพถ่ายประกอบการประเมิน (แนะนำ ~25–30 ภาพ)
                </h2>
                <p className="mt-1 text-xs text-[#687076]">
                  ระบบจะบีบอัดภาพเป็น WebP/JPEG (สูงสุด 1600px, คุณภาพ 78%) บนอุปกรณ์อัตโนมัติก่อนเก็บใน Backblaze B2
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="rounded-full bg-[#E8F8EE] px-3 py-1.5 text-xs font-bold text-[#00B14F]">
                  อัปโหลดแล้ว {photos.length} ภาพ
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllPhotoCategories((v) => !v)}
                  className="rounded-xl border border-[#EBECEF] bg-white px-3 py-1.5 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8] cursor-pointer"
                >
                  {showAllPhotoCategories ? 'ซ่อนหมวดที่ไม่เกี่ยวข้อง' : 'แสดงทุกหมวด'}
                </button>
              </div>
            </Card>

            {visiblePhotoCategories.map((cat) => (
              <div key={cat.code} id={`photo-cat-${cat.code}`} className="scroll-mt-24">
                <PhotoUploader
                  assessmentId={assessmentId}
                  category={cat}
                  photos={photos.filter((p) => p.sectionCode === cat.code)}
                  onUploaded={(photo) => setPhotos((prev) => [photo, ...prev])}
                  onDeleted={(photoId) => setPhotos((prev) => prev.filter((p) => p.id !== photoId))}
                />
              </div>
            ))}
          </div>
        )}

        {/* STEP 5: Review & Confirm Submit */}
        {step === 5 && (
          <div className="space-y-4">
            <Card>
              <h2 className="mb-3 text-base font-bold text-[#1A1D1F]">
                สรุปข้อมูลก่อนส่งแบบประเมินตนเอง (เกณฑ์ R2)
              </h2>
              <div className="grid gap-3 rounded-xl bg-[#F5F6F8] p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-[#687076]">ชื่อคลินิก</p>
                  <p className="font-bold text-[#1A1D1F]">{part1.clinicName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#687076]">เลขใบอนุญาตประกอบกิจการ / ดำเนินการ</p>
                  <p className="font-semibold text-[#1A1D1F]">
                    {part1.businessLicenseNo} / {part1.operatorLicenseNo}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#687076]">ผู้ดำเนินการสถานพยาบาล</p>
                  <p className="font-semibold text-[#1A1D1F]">{part1.operatorName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#687076]">อำเภอ / โทรศัพท์</p>
                  <p className="font-semibold text-[#1A1D1F]">
                    อ.{part1.address.district} • {part1.address.phone}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-[#E8F8EE] p-3 text-center">
                  <p className="text-xl font-bold text-[#00B14F]">{stats.pass}</p>
                  <p className="text-xs font-semibold text-[#009944]">มีบริการ</p>
                </div>
                <div className="rounded-xl bg-[#F1F3F5] p-3 text-center">
                  <p className="text-xl font-bold text-[#687076]">{stats.na}</p>
                  <p className="text-xs font-semibold text-[#687076]">ไม่มีบริการ</p>
                </div>
                <div className="rounded-xl bg-[#F5F6F8] p-3 text-center border border-[#EBECEF]">
                  <p className="text-xl font-bold text-[#1A1D1F]">
                    {riskSummary ? riskSummary.score : '-'}
                  </p>
                  <p className="text-xs font-semibold text-[#687076]">คะแนนความเสี่ยง (5×5)</p>
                </div>
                <div className="rounded-xl bg-[#F5F6F8] p-3 text-center border border-[#EBECEF]">
                  <p className="text-xl font-bold text-[#1A1D1F]">{photos.length}</p>
                  <p className="text-xs font-semibold text-[#687076]">ภาพถ่ายแนบ</p>
                </div>
              </div>

              {riskSummary ? (
                <div
                  className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 text-xs ${riskSummary.band.badgeBg}`}
                  style={{ borderColor: `${riskSummary.band.borderHex}40` }}
                >
                  <div>
                    <p className={`font-bold ${riskSummary.band.badgeText}`}>
                      ผลประเมินความเสี่ยง: {riskSummary.score} คะแนน (โอกาส {riskSummary.likelihoodScore} × ผลกระทบ {riskSummary.impactScore})
                    </p>
                    <p className="mt-0.5 text-[#1A1D1F]">
                      {riskSummary.band.interpretation} — แนวทางการจัดการ: <strong>{riskSummary.band.managementAction}</strong>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#FFEBEE] p-3.5 text-xs font-semibold text-[#E53935]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>ยังไม่ได้ทำส่วนประเมินความเสี่ยง (ขั้นตอนที่ 3) กรุณาย้อนกลับไปเลือกให้ครบทั้ง 2 ข้อ</span>
                </div>
              )}

              {stats.unanswered > 0 && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#FEF3C7] p-3.5 text-xs font-semibold text-[#D97706]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    ยังมีรายการส่วนที่ 2 ที่ยังไม่ได้เลือกคำตอบ {stats.unanswered} รายการ
                  </span>
                </div>
              )}
            </Card>

            <Card>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedDeclaration}
                  onChange={(e) => setConfirmedDeclaration(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-[#EBECEF] accent-[#00B14F]"
                />
                <span className="text-sm leading-relaxed text-[#1A1D1F]">
                  ข้าพเจ้าขอรับรองว่าข้อมูลส่วนที่ 1 การประเมินลักษณะสถานพยาบาลส่วนที่ 2 การประเมินความเสี่ยงส่วนที่ 3 และภาพถ่ายประกอบทั้งหมดเป็นความจริงและตรงตามสภาพปัจจุบันของสถานพยาบาลทุกประการ
                </span>
              </label>
            </Card>
          </div>
        )}
      </main>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#EBECEF] bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.05)] no-print">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => goToStep(step - 1)}
              className={`${secondaryButtonClass} flex-1 sm:flex-none sm:min-w-[140px]`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>ย้อนกลับ</span>
            </button>
          ) : (
            <Link
              to="/"
              className={`${secondaryButtonClass} flex-1 sm:flex-none sm:min-w-[140px]`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>หน้าหลัก</span>
            </Link>
          )}

          {step < 5 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => goToStep(step + 1)}
              className={`${primaryButtonClass} flex-[2] sm:flex-none sm:min-w-[210px]`}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <>
                  <span>บันทึกและถัดไป</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving || !confirmedDeclaration || !riskSummary}
              onClick={handleFinalSubmit}
              className={`${primaryButtonClass} flex-[2] sm:flex-none sm:min-w-[230px]`}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังส่งแบบประเมิน...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>ยืนยันส่งแบบประเมิน</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
