import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Loader2 } from 'lucide-react';
import {
  ADDITIONAL_SERVICE_OPTIONS,
  BUILDING_TYPE_OPTIONS,
  type AssessmentPhotoRecord,
  type AssessmentRecord,
  type ChecklistResponseMap,
  type ChecklistTemplateDefinition,
} from '../../shared/types';
import {
  RISK_IMPACT_OPTIONS,
  RISK_INTERPRETATION_TABLE,
  RISK_LIKELIHOOD_OPTIONS,
  computeRiskSummary,
  interpretRiskScore,
} from '../../shared/risk-assessment';
import { api } from '../lib/api';

function markBox(checked: boolean) {
  return checked ? '☑' : '☐';
}

export function OfficialReportPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [template, setTemplate] = useState<ChecklistTemplateDefinition | null>(null);
  const [photos, setPhotos] = useState<AssessmentPhotoRecord[]>([]);
  const [sourceMode, setSourceMode] = useState<'officer' | 'self'>('officer');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const res = await api.getOfficerAssessment(id);
        if (!active) return;
        setAssessment(res.assessment);
        setTemplate(res.template);
        setPhotos(res.photos);
        const hasOfficerData = Object.keys(res.assessment.officerResponses || {}).length > 0;
        setSourceMode(hasOfficerData ? 'officer' : 'self');
      } catch {
        navigate('/officer/login', { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, navigate]);

  if (loading || !assessment || !template) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8]">
        <Loader2 className="h-6 w-6 animate-spin text-[#00B14F]" />
      </div>
    );
  }

  const p1 = assessment.part1;
  const activeResponses: ChecklistResponseMap =
    sourceMode === 'officer' ? assessment.officerResponses : assessment.selfResponses;
  const activeRiskEntry =
    sourceMode === 'officer' && assessment.riskAssessment?.officer?.likelihoodScore
      ? assessment.riskAssessment.officer
      : assessment.riskAssessment?.self;
  const riskSummary = computeRiskSummary(activeRiskEntry);

  const photoCountByCat = new Map<string, number>();
  for (const ph of photos) {
    photoCountByCat.set(ph.sectionCode, (photoCountByCat.get(ph.sectionCode) ?? 0) + 1);
  }

  const coPracs =
    p1.coPractitioners.length >= 4
      ? p1.coPractitioners
      : [
          ...p1.coPractitioners,
          ...Array.from({ length: 4 - p1.coPractitioners.length }, () => ({
            name: '',
            licenseNo: '',
          })),
        ];

  const officerSigners = [
    assessment.signatures?.officers?.[0] || '',
    assessment.signatures?.officers?.[1] || '',
    assessment.signatures?.officers?.[2] || '',
    assessment.signatures?.officers?.[3] || '',
  ];

  const inspectionDateDisplay =
    assessment.signatures?.signedDate ||
    (assessment.inspectedAt
      ? new Date(assessment.inspectedAt).toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '........../............/.........');

  return (
    <div className="min-h-screen bg-[#E9ECEF] py-6 print:bg-white print:py-0">
      {/* Screen-only Action Toolbar */}
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBECEF] bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <Link
            to={`/officer/assessments/${assessment.id}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#1A1D1F] hover:bg-[#F5F6F8]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>กลับหน้าตรวจ</span>
          </Link>

          <div className="inline-flex rounded-xl bg-[#F5F6F8] p-1 text-xs">
            <button
              type="button"
              onClick={() => setSourceMode('officer')}
              className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                sourceMode === 'officer' ? 'bg-[#00B14F] text-white' : 'text-[#687076]'
              }`}
            >
              ผลตรวจเจ้าหน้าที่ (ถูกต้อง/ไม่ถูกต้อง)
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('self')}
              className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                sourceMode === 'self' ? 'bg-[#00B14F] text-white' : 'text-[#687076]'
              }`}
            >
              แบบผู้ประกอบการ R2 (มีบริการ/ไม่มีบริการ)
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#00B14F] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#009944] cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          <span>พิมพ์ / บันทึกเป็น PDF (A4 Sarabun)</span>
        </button>
      </div>

      {/* A4 Official Government Form Sheet (Sarabun Font) */}
      <article className="official-report-sheet mx-auto max-w-[210mm] bg-white px-[16mm] py-[14mm] shadow-lg print:shadow-none">
        {/* Top Meta Header */}
        <div className="mb-3 flex items-center justify-between text-[13px]">
          <span>
            ลำดับที่ <strong className="underline decoration-dotted px-2">{assessment.referenceCode}</strong>
          </span>
          <span>
            ว/ด/ปี ที่สำรวจ{' '}
            <strong className="underline decoration-dotted px-2">{inspectionDateDisplay}</strong>
          </span>
        </div>

        <div className="mb-4 text-center">
          <h1 className="text-[19px] font-bold">
            บันทึกการตรวจมาตรฐานคลินิกเวชกรรม ประจำปี {assessment.fiscalYear}
          </h1>
          <p className="text-[13px]">
            สำนักงานสาธารณสุขจังหวัดนครสวรรค์ (เกณฑ์ประเมิน R2)
            {assessment.inspectionType === 'SPECIAL_COMPLAINT' && ' • กรณีพิเศษ / เรื่องร้องเรียน'}
          </p>
        </div>

        {/* PART 1 */}
        <section className="mb-5 text-[14px] leading-[1.65]">
          <h2 className="mb-2 border-b border-black pb-1 text-[15px] font-bold">
            ส่วนที่ 1 บันทึกข้อมูลในช่องว่าง
          </h2>

          <p>
            1. ชื่อคลินิกตามใบอนุญาต{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.clinicName || '................................................................'}
            </span>
          </p>
          <p>
            2. ใบอนุญาตประกอบกิจการเลขที่{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.businessLicenseNo || '................................'}
            </span>
          </p>
          <p>
            3. ใบอนุญาตดำเนินการเลขที่{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.operatorLicenseNo || '................................'}
            </span>
          </p>
          <p>
            4. ชื่อผู้ประกอบกิจการ{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.ownerName || '................................................................'}
            </span>
          </p>
          <p>
            5. ชื่อผู้ดำเนินการสถานพยาบาล{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.operatorName || '................................................................'}
            </span>
          </p>
          <p>
            6. วัน เวลา เปิดทำการตามใบอนุญาต{' '}
            <span className="font-semibold underline decoration-dotted px-1">
              {p1.operatingHours || '................................................................'}
            </span>
          </p>

          <div className="mt-1">
            <p>7. ชื่อผู้ประกอบวิชาชีพร่วมที่พบ</p>
            <div className="pl-6">
              {coPracs.map((cp, idx) => (
                <div key={idx} className="flex flex-wrap gap-x-4">
                  <span className="min-w-[260px]">
                    {idx + 1}.{' '}
                    <span className="underline decoration-dotted px-1">
                      {cp.name || '.....................................................'}
                    </span>
                  </span>
                  <span>
                    เลขที่ใบอนุญาต{' '}
                    <span className="underline decoration-dotted px-1">
                      {cp.licenseNo || '...........................'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-1">
            <p>
              8. ตั้งอยู่เลขที่{' '}
              <span className="underline decoration-dotted px-1">{p1.address.houseNo || '.......'}</span>{' '}
              ซอย/ตรอก{' '}
              <span className="underline decoration-dotted px-1">{p1.address.soi || '..........'}</span>{' '}
              ถนน{' '}
              <span className="underline decoration-dotted px-1">{p1.address.road || '............'}</span>{' '}
              หมู่ที่{' '}
              <span className="underline decoration-dotted px-1">{p1.address.moo || '.....'}</span>
            </p>
            <p className="pl-4">
              ตำบล{' '}
              <span className="underline decoration-dotted px-1">{p1.address.subdistrict || '............'}</span>{' '}
              เขต/อำเภอ{' '}
              <span className="underline decoration-dotted px-1">{p1.address.district || '............'}</span>{' '}
              จังหวัด{' '}
              <span className="underline decoration-dotted px-1">{p1.address.province || 'นครสวรรค์'}</span>{' '}
              โทรศัพท์{' '}
              <span className="underline decoration-dotted px-1">{p1.address.phone || '............'}</span>
            </p>
          </div>

          <div className="mt-1">
            <p>9. ลักษณะอาคารที่ตั้งคลินิก</p>
            <div className="grid grid-cols-3 gap-x-3 pl-4 text-[13.5px]">
              {BUILDING_TYPE_OPTIONS.map((opt) => (
                <div key={opt}>
                  {markBox(p1.buildingType === opt)} {opt}
                  {opt === 'อาคารพาณิชย์' && p1.commercialFloors ? ` ${p1.commercialFloors} ชั้น` : ''}
                  {opt === 'อื่น ๆ' && p1.buildingTypeOther ? ` (${p1.buildingTypeOther})` : ''}
                </div>
              ))}
            </div>
            <p className="pl-4">
              ตั้งอยู่ชั้นที่{' '}
              <span className="underline decoration-dotted px-2">
                {p1.locatedOnFloor || '..................'}
              </span>
            </p>
          </div>

          <div className="mt-1">
            <p>10. พื้นที่ให้บริการประกอบดังนี้</p>
            <div className="pl-4 space-y-0.5 text-[13.5px]">
              {(['floor1', 'floor2', 'floor3', 'floor4', 'floor5'] as const).map((k, idx) => (
                <p key={k}>
                  ชั้น {idx + 1}{' '}
                  <span className="underline decoration-dotted px-1">
                    {p1.floorUsage[k] || '................................................................................................'}
                  </span>
                </p>
              ))}
            </div>
          </div>

          <div className="mt-1">
            <p>11. การบริการที่จัดให้มีเพิ่มเติม</p>
            <div className="grid grid-cols-3 gap-x-3 pl-4 text-[13.5px]">
              {ADDITIONAL_SERVICE_OPTIONS.map((svc) => (
                <div key={svc}>
                  {markBox(p1.additionalServices.includes(svc))} {svc}
                  {svc === 'อื่น ๆ' && p1.additionalServicesOther
                    ? ` (${p1.additionalServicesOther})`
                    : ''}
                </div>
              ))}
            </div>
            <p className="mt-0.5 pl-4 text-[13px]">
              ห้องหัตถการเฉพาะทาง: {markBox(p1.serviceFlags.hasXray)} เอกซเรย์ &nbsp;
              {markBox(p1.serviceFlags.hasTreatmentRoom)} ห้อง Treatment &nbsp;
              {markBox(p1.serviceFlags.hasPvRoom)} ห้อง PV &nbsp;
              {markBox(p1.serviceFlags.hasMinorOr)} ห้องผ่าตัดเล็ก
            </p>
          </div>

          <p className="mt-1">
            12. เครื่องมือพิเศษ ได้แก่{' '}
            <span className="underline decoration-dotted px-1">
              {p1.specialEquipment || '................................................................................................'}
            </span>
          </p>

          {assessment.complaintReason && (
            <p className="mt-1 font-semibold">
              ประเด็นกรณีพิเศษ / เรื่องร้องเรียน: {assessment.complaintReason}
            </p>
          )}
        </section>

        {/* PART 2 TABLE */}
        <section className="print-page-break">
          <h2 className="mb-1 text-[15px] font-bold">
            {sourceMode === 'self'
              ? 'ส่วนที่ 2 ประเมินลักษณะสถานพยาบาล โปรดเลือกการให้บริการ'
              : 'ส่วนที่ 2 การตรวจลักษณะสถานพยาบาล'}
          </h2>
          <p className="mb-3 text-[13px]">
            {sourceMode === 'self' ? (
              <>
                โปรดใส่เครื่องหมาย <strong>✓</strong> ในช่อง <strong>มีบริการ</strong> หรือ{' '}
                <strong>ไม่มีบริการ</strong> พร้อมแนบภาพประกอบตามหมวดหมู่
              </>
            ) : (
              <>
                โปรดใส่เครื่องหมาย <strong>✓</strong> ในช่องว่างเมื่อถูกต้อง และเครื่องหมาย{' '}
                <strong>×</strong> เมื่อไม่จัดให้มีหรือไม่ถูกต้อง กรณีไม่มีบริการที่เกี่ยวข้องใส่เครื่องหมาย{' '}
                <strong>–</strong>
              </>
            )}
          </p>

          <table className="official-table w-full border-collapse border border-black text-[12.5px]">
            <thead>
              <tr className="bg-[#F3F4F6] text-center font-bold">
                <th rowSpan={2} className="border border-black px-2 py-1.5 text-left">
                  รายการตรวจ
                </th>
                <th colSpan={2} className="border border-black px-2 py-1 w-[116px]">
                  ผลการตรวจ
                </th>
                <th rowSpan={2} className="border border-black px-2 py-1.5 w-[150px]">
                  {sourceMode === 'self' ? 'แนบภาพประกอบ / หมายเหตุ' : 'หมายเหตุ'}
                </th>
              </tr>
              <tr className="bg-[#F3F4F6] text-center font-bold">
                <th className="border border-black px-1 py-1 w-[58px]">
                  {sourceMode === 'self' ? 'มีบริการ' : 'ถูกต้อง'}
                </th>
                <th className="border border-black px-1 py-1 w-[58px]">
                  {sourceMode === 'self' ? 'ไม่มีบริการ' : 'ไม่ถูกต้อง'}
                </th>
              </tr>
            </thead>
            <tbody>
              {template.sections.map((section) => (
                <React.Fragment key={section.code}>
                  <tr className="bg-[#F9FAFB] font-bold">
                    <td colSpan={4} className="border border-black px-2 py-1.5">
                      {section.title}
                    </td>
                  </tr>
                  {section.items.map((item) => {
                    const resp = activeResponses[item.code];
                    const col1Mark =
                      sourceMode === 'self'
                        ? resp?.result === 'PASS'
                          ? '✓'
                          : ''
                        : resp?.result === 'PASS'
                        ? '✓'
                        : resp?.result === 'NA'
                        ? '–'
                        : '';
                    const col2Mark =
                      sourceMode === 'self'
                        ? resp?.result === 'NA'
                          ? '✓'
                          : ''
                        : resp?.result === 'FAIL'
                        ? '×'
                        : resp?.result === 'NA'
                        ? '–'
                        : '';
                    const photoCat = item.photoCategoryCode ?? section.defaultPhotoCategory;
                    const catCount = photoCat ? photoCountByCat.get(photoCat) ?? 0 : 0;

                    return (
                      <React.Fragment key={item.code}>
                        {item.groupTitle && (
                          <tr className="font-semibold">
                            <td colSpan={4} className="border border-black px-2 py-1 bg-[#FCFCFD]">
                              {item.groupTitle}
                            </td>
                          </tr>
                        )}
                        <tr>
                          <td className="border border-black px-2 py-1 align-top">{item.label}</td>
                          <td className="border border-black px-1 py-1 text-center align-top font-bold">
                            {col1Mark}
                          </td>
                          <td className="border border-black px-1 py-1 text-center align-top font-bold">
                            {col2Mark}
                          </td>
                          <td className="border border-black px-2 py-1 align-top text-[11.5px]">
                            {resp?.remark ||
                              (sourceMode === 'self' && catCount > 0
                                ? `แนบภาพหมวดนี้แล้ว (${catCount} ภาพ)`
                                : resp?.result === 'NA'
                                ? 'ไม่มีบริการ'
                                : '')}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </section>

        {/* PART 3: RISK ASSESSMENT 5x5 (NEW R2 SECTION) */}
        <section className="mt-6 print-avoid-break text-[13px] leading-[1.55]">
          <h2 className="mb-2 border-b border-black pb-1 text-[15px] font-bold">
            ส่วนประเมินความเสี่ยง (เกณฑ์ R2 • เมทริกซ์ 5×5)
          </h2>

          <div className="mb-3 grid grid-cols-2 gap-3 border border-black p-2.5 text-[12.5px]">
            <div>
              <p className="font-bold">1. โอกาสที่จะเกิดความเสี่ยง (คะแนน 1–5):</p>
              <p>
                {activeRiskEntry?.likelihoodScore
                  ? `คะแนน ${activeRiskEntry.likelihoodScore} (${
                      RISK_LIKELIHOOD_OPTIONS.find((o) => o.score === activeRiskEntry.likelihoodScore)
                        ?.levelLabel ?? ''
                    })`
                  : 'ยังไม่ระบุ'}
              </p>
            </div>
            <div>
              <p className="font-bold">2. ผลกระทบ (คะแนน 1–5):</p>
              <p>
                {activeRiskEntry?.impactScore
                  ? `คะแนน ${activeRiskEntry.impactScore} (${
                      RISK_IMPACT_OPTIONS.find((o) => o.score === activeRiskEntry.impactScore)
                        ?.levelLabel ?? ''
                    })`
                  : 'ยังไม่ระบุ'}
              </p>
            </div>
            <div className="col-span-2 border-t border-dotted border-black pt-1.5">
              <p className="font-bold">
                ผลคะแนนความเสี่ยงรวม (โอกาส × ผลกระทบ):{' '}
                {riskSummary
                  ? `${riskSummary.score} คะแนน — ${riskSummary.band.interpretation} (${riskSummary.band.managementAction})`
                  : 'ยังไม่มีผลคะแนนความเสี่ยง'}
              </p>
              {activeRiskEntry?.note && (
                <p className="mt-0.5">หมายเหตุความเสี่ยง: {activeRiskEntry.note}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-[200px_1fr] gap-4 items-start">
            {/* Compact 5x5 Matrix */}
            <div>
              <table className="w-full border-collapse border border-black text-center text-[11px] font-bold">
                <tbody>
                  {[5, 4, 3, 2, 1].map((impact) => (
                    <tr key={impact}>
                      <td className="border border-black bg-[#F3F4F6] px-1 py-1 w-6">{impact}</td>
                      {[1, 2, 3, 4, 5].map((likelihood) => {
                        const cellScore = likelihood * impact;
                        const band = interpretRiskScore(cellScore)!;
                        const active =
                          activeRiskEntry?.likelihoodScore === likelihood &&
                          activeRiskEntry?.impactScore === impact;
                        return (
                          <td
                            key={likelihood}
                            className="border border-black px-1 py-1"
                            style={{
                              backgroundColor: band.matrixBgHex,
                              color: band.matrixTextHex,
                              outline: active ? '2.5px solid #000000' : undefined,
                            }}
                          >
                            {active ? `[${cellScore}]` : cellScore}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-[#F3F4F6]">
                    <td className="border border-black text-[9px]">ผลฯ\โอกาส</td>
                    {[1, 2, 3, 4, 5].map((l) => (
                      <td key={l} className="border border-black px-1 py-0.5">
                        {l}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Interpretation Table */}
            <table className="w-full border-collapse border border-black text-[11.5px]">
              <thead>
                <tr className="bg-[#F3F4F6] font-bold">
                  <th className="border border-black px-2 py-1">คะแนน (โอกาส×ผลกระทบ)</th>
                  <th className="border border-black px-2 py-1">แปลผล</th>
                  <th className="border border-black px-2 py-1">การจัดการ</th>
                </tr>
              </thead>
              <tbody>
                {RISK_INTERPRETATION_TABLE.map((row) => (
                  <tr key={row.key}>
                    <td
                      className="border border-black px-2 py-1 text-center font-bold"
                      style={{ backgroundColor: row.matrixBgHex, color: row.matrixTextHex }}
                    >
                      {row.scoreRange}
                    </td>
                    <td className="border border-black px-2 py-1">{row.interpretation}</td>
                    <td className="border border-black px-2 py-1">{row.managementAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* OFFICER COMMENT & SIGNATURES */}
        <section className="mt-6 print-avoid-break text-[14px] leading-[1.65]">
          <div className="mb-4">
            <p className="font-bold">ความเห็นของพนักงานเจ้าหน้าที่</p>
            <div className="min-h-[64px] whitespace-pre-wrap border-b border-dotted border-black py-1.5">
              {assessment.officerComment ||
                '................................................................................................................................................'}
            </div>
          </div>

          {assessment.correctiveActionPlan && (
            <div className="mb-4">
              <p className="font-bold">
                แผนการแก้ไข / คำสั่งให้ปรับปรุง
                {assessment.correctiveDueDate && ` (กำหนดแล้วเสร็จภายใน ${assessment.correctiveDueDate})`}
              </p>
              <div className="whitespace-pre-wrap border-b border-dotted border-black py-1.5">
                {assessment.correctiveActionPlan}
              </div>
            </div>
          )}

          {/* 4 Officer Signature Lines */}
          <div className="my-6 grid grid-cols-2 gap-x-8 gap-y-6 text-center text-[13.5px]">
            {officerSigners.map((name, i) => (
              <div key={i}>
                <p>ลงชื่อ .................................................... พนักงานเจ้าหน้าที่</p>
                <p className="mt-1">
                  ({name || '....................................................'})
                </p>
              </div>
            ))}
          </div>

          {/* Exact Verbatim Acknowledgement Paragraph */}
          <p className="my-5 indent-8 text-[13.5px] leading-relaxed">
            ข้าพเจ้าได้อ่านและรับทราบผลการตรวจสถานพยาบาลนี้แล้วและจะปฏิบัติตามคำสั่งหรือคำแนะนำของพนักงานเจ้าหน้าที่อย่างเคร่งครัด
            ทั้งนี้พนักงานเจ้าหน้าที่ไม่ได้ทำการละเมิด ข่มขู่
            หรือทำให้ทรัพย์สินของสถานพยาบาลหรือบุคคลในสถานพยาบาลเสียหาย สูญหาย
            หรือเสื่อมค่าแต่ประการใด
          </p>

          {/* 3 Clinic Representative Signature Lines */}
          <div className="mx-auto mt-6 max-w-lg space-y-5 text-center text-[13.5px]">
            <div>
              <p>
                ลงชื่อ ............................................................ ผู้ขออนุญาตให้ประกอบกิจการสถานพยาบาล
              </p>
              <p className="mt-1">
                ({assessment.signatures?.ownerSigner || p1.ownerName || '....................................................'})
              </p>
            </div>
            <div>
              <p>
                ลงชื่อ ............................................................ ผู้ขออนุญาตให้ดำเนินการสถานพยาบาล
              </p>
              <p className="mt-1">
                ({assessment.signatures?.operatorSigner || p1.operatorName || '....................................................'})
              </p>
            </div>
            <div>
              <p>
                ลงชื่อ ............................................................ ผู้ปฏิบัติงานของสถานพยาบาล
              </p>
              <p className="mt-1">
                ({assessment.signatures?.staffSigner || '....................................................'})
              </p>
            </div>

            <p className="pt-2">
              วันที่{' '}
              <span className="underline decoration-dotted px-3">{inspectionDateDisplay}</span>
            </p>
          </div>
        </section>
      </article>
    </div>
  );
}
