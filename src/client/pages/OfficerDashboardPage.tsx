import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  FileSearch,
  AlertTriangle,
  Building2,
  Search,
  Plus,
  LogOut,
  Trash2,
  Printer,
  ChevronRight,
  Loader2,
  Database,
  CheckCircle2,
  X,
  Camera,
} from 'lucide-react';
import {
  api,
  type DashboardAssessmentSummary,
  type OfficerDashboardResponse,
  type RetentionLogEntry,
  type RetentionPreview,
} from '../lib/api';
import type { InspectionType, OfficerUser } from '../../shared/types';
import {
  AppHeader,
  Card,
  FieldLabel,
  RiskScoreBadge,
  StatusBadge,
  inputBaseClass,
  primaryButtonClass,
  secondaryButtonClass,
  textareaBaseClass,
} from '../components/ui';
import { formatBytes } from '../lib/imageCompression';

type DashboardTab = 'pending_doc' | 'annual' | 'special' | 'retention';

export function OfficerDashboardPage() {
  const navigate = useNavigate();
  const [officer, setOfficer] = useState<OfficerUser | null>(null);
  const [data, setData] = useState<OfficerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DashboardTab>('pending_doc');
  const [search, setSearch] = useState('');
  const [fiscalYearFilter, setFiscalYearFilter] = useState<string>('2569');

  // Special / Annual modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newClinicId, setNewClinicId] = useState('');
  const [newType, setNewType] = useState<InspectionType>('SPECIAL_COMPLAINT');
  const [complaintReason, setComplaintReason] = useState('');
  const [creating, setCreating] = useState(false);

  // Admin 2-Year Retention state
  const [retentionPreview, setRetentionPreview] = useState<RetentionPreview | null>(null);
  const [retentionLogs, setRetentionLogs] = useState<RetentionLogEntry[]>([]);
  const [retentionLoading, setRetentionLoading] = useState(false);
  const [purging, setPurging] = useState(false);
  const [purgeSuccessMsg, setPurgeSuccessMsg] = useState<string | null>(null);

  const loadDashboard = async (fy = fiscalYearFilter) => {
    const res = await api.getOfficerDashboard(fy);
    setData(res);
    if (!newClinicId && res.clinics[0]) {
      setNewClinicId(res.clinics[0].id);
    }
  };

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const meRes = await api.me();
        if (!active) return;
        if (!meRes.officer) {
          navigate('/officer/login', { replace: true });
          return;
        }
        setOfficer(meRes.officer);
        await loadDashboard('2569');
      } catch {
        navigate('/officer/login', { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleYearChange = async (fy: string) => {
    setFiscalYearFilter(fy);
    await loadDashboard(fy);
  };

  const handleLogout = async () => {
    await api.logout();
    navigate('/officer/login', { replace: true });
  };

  const loadRetentionPreview = async () => {
    setRetentionLoading(true);
    setPurgeSuccessMsg(null);
    try {
      const res = await api.getRetentionPreview();
      setRetentionPreview(res.preview);
      setRetentionLogs(res.logs);
    } finally {
      setRetentionLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'retention' && officer?.role === 'admin' && !retentionPreview) {
      loadRetentionPreview();
    }
  }, [tab, officer]);

  const handlePurge = async () => {
    if (!retentionPreview || retentionPreview.assessmentsToDelete === 0) return;
    if (
      !window.confirm(
        `ยืนยันการลบแบบประเมิน ${retentionPreview.assessmentsToDelete} รายการ และภาพถ่าย ${retentionPreview.photosToDelete} ภาพ (ปีงบประมาณ ≤ ${retentionPreview.cutoffFiscalYear})?\nข้อมูลทะเบียนหลักคลินิกจะยังคงอยู่ครบถ้วน`
      )
    ) {
      return;
    }
    setPurging(true);
    try {
      const res = await api.purgeOldRetentionData();
      setPurgeSuccessMsg(
        `ล้างข้อมูลเรียบร้อยแล้ว: ลบแบบประเมิน ${res.result.assessmentsToDelete} รายการ และภาพถ่าย ${res.result.photosToDelete} ภาพ (ข้อมูลคลินิกหลัก ${res.result.preservedClinicsCount} แห่งยังคงอยู่ครบถ้วน)`
      );
      setRetentionLogs(res.logs);
      await loadRetentionPreview();
      await loadDashboard(fiscalYearFilter);
    } finally {
      setPurging(false);
    }
  };

  const handleCreateInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClinicId) return;
    setCreating(true);
    try {
      const { assessment } = await api.createSpecialInspection({
        clinicId: newClinicId,
        inspectionType: newType,
        complaintReason: newType === 'SPECIAL_COMPLAINT' ? complaintReason : undefined,
      });
      setShowNewModal(false);
      setComplaintReason('');
      navigate(`/officer/assessments/${assessment.id}`);
    } finally {
      setCreating(false);
    }
  };

  const filteredAssessments = useMemo(() => {
    const list = data?.assessments ?? [];
    const q = search.trim().toLowerCase();

    return list.filter((item) => {
      if (tab === 'pending_doc') {
        if (!(item.inspectionType === 'ANNUAL' && item.status === 'SUBMITTED')) return false;
      } else if (tab === 'annual') {
        if (item.inspectionType !== 'ANNUAL') return false;
      } else if (tab === 'special') {
        if (item.inspectionType !== 'SPECIAL_COMPLAINT') return false;
      }

      if (!q) return true;
      return (
        item.clinicName.toLowerCase().includes(q) ||
        item.referenceCode.toLowerCase().includes(q) ||
        item.businessLicenseNo.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q)
      );
    });
  }, [data, tab, search]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8]">
        <Loader2 className="h-6 w-6 animate-spin text-[#00B14F]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] pb-16">
      <AppHeader
        subtitle={officer ? `${officer.fullName} (${officer.role === 'admin' ? 'Admin' : 'เจ้าหน้าที่ตรวจ'})` : undefined}
        rightSlot={
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#FFEBEE] hover:text-[#E53935] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Header Row */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#1A1D1F]">
              แดชบอร์ดพนักงานเจ้าหน้าที่ สสจ.นครสวรรค์
            </h1>
            <p className="text-xs text-[#687076]">
              ตรวจเอกสารประเมินตนเอง เปรียบเทียบผลย้อนหลัง และบันทึกการออกตรวจมาตรฐานคลินิกเวชกรรม
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className={primaryButtonClass}
          >
            <Plus className="h-4 w-4" />
            <span>สร้างบันทึกออกตรวจใหม่ / ร้องเรียน</span>
          </button>
        </div>

        {/* KPI Cards */}
        {data && (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#687076]">คลินิกในฐานข้อมูล</span>
                <Building2 className="h-4 w-4 text-[#00B14F]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1A1D1F]">{data.stats.totalClinics}</p>
              <p className="text-[11px] text-[#9BA1A6]">ทะเบียนคลินิกเวชกรรม</p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#687076]">รอตรวจเอกสาร</span>
                <FileSearch className="h-4 w-4 text-[#00B14F]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#00B14F]">{data.stats.pendingReview}</p>
              <p className="text-[11px] text-[#9BA1A6]">ปีงบประมาณ {data.currentFiscalYear}</p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#687076]">ออกตรวจประจำปี</span>
                <ClipboardCheck className="h-4 w-4 text-[#D97706]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#1A1D1F]">
                {data.stats.annualActiveOrDone}
              </p>
              <p className="text-[11px] text-[#9BA1A6]">ต้องแก้ไข {data.stats.needAction} แห่ง</p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#687076]">กรณีพิเศษ / ร้องเรียน</span>
                <AlertTriangle className="h-4 w-4 text-[#E53935]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#E53935]">
                {data.stats.specialComplaints}
              </p>
              <p className="text-[11px] text-[#9BA1A6]">ปีงบประมาณ {data.currentFiscalYear}</p>
            </Card>
          </div>
        )}

        {/* Dashboard Tabs */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { id: 'pending_doc', label: 'รอตรวจเอกสาร', icon: FileSearch },
              { id: 'annual', label: 'การออกตรวจประจำปี', icon: ClipboardCheck },
              { id: 'special', label: 'กรณีพิเศษ / เรื่องร้องเรียน', icon: AlertTriangle },
              ...(officer?.role === 'admin'
                ? [{ id: 'retention', label: 'จัดการข้อมูล 2 ปี (Admin)', icon: Database }]
                : []),
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as DashboardTab)}
                className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#00B14F] text-white shadow-sm'
                    : 'border border-[#EBECEF] bg-white text-[#687076] hover:bg-[#E8F8EE]/50 hover:text-[#009944]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Assessment Tabs Content */}
        {tab !== 'retention' && (
          <>
            {/* Filter bar */}
            <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA1A6]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อคลินิก, เลขใบอนุญาต, รหัสอ้างอิง หรืออำเภอ..."
                  className={`${inputBaseClass} pl-10`}
                />
              </div>
              <select
                value={fiscalYearFilter}
                onChange={(e) => handleYearChange(e.target.value)}
                className={`${inputBaseClass} sm:w-44`}
              >
                <option value="2569">ปีงบประมาณ 2569</option>
                <option value="2568">ปีงบประมาณ 2568</option>
                <option value="2567">ปีงบประมาณ 2567</option>
                <option value="all">ทุกปีงบประมาณ</option>
              </select>
            </div>

            {/* Assessment Cards List */}
            <div className="space-y-3">
              {filteredAssessments.length === 0 ? (
                <Card className="py-12 text-center">
                  <p className="text-sm font-semibold text-[#687076]">
                    ไม่พบรายการตรวจในหมวดนี้
                  </p>
                  <p className="mt-1 text-xs text-[#9BA1A6]">
                    ลองเปลี่ยนตัวกรองปีงบประมาณ หรือคลิกปุ่มสร้างบันทึกออกตรวจใหม่ด้านบน
                  </p>
                </Card>
              ) : (
                filteredAssessments.map((item: DashboardAssessmentSummary) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#EBECEF] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition hover:border-[#00B14F]/50"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-bold text-[#1A1D1F]">
                            {item.referenceCode}
                          </span>
                          <span className="rounded-md bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-semibold text-[#687076]">
                            ปีงบฯ {item.fiscalYear}
                          </span>
                          {item.inspectionType === 'SPECIAL_COMPLAINT' && (
                            <span className="rounded-full bg-[#FFEBEE] px-2.5 py-0.5 text-[11px] font-bold text-[#E53935]">
                              กรณีพิเศษ/ร้องเรียน
                            </span>
                          )}
                          <StatusBadge status={item.status} />
                          <RiskScoreBadge
                            score={item.riskScore}
                            shortAction={item.riskShortAction}
                            source={item.riskSource}
                          />
                        </div>

                        <h2 className="text-base font-bold text-[#1A1D1F]">{item.clinicName}</h2>
                        <p className="mt-0.5 text-xs text-[#687076]">
                          อ.{item.district} • ผู้ดำเนินการ: {item.operatorName} • ใบอนุญาต:{' '}
                          {item.businessLicenseNo}
                        </p>

                        {item.complaintReason && (
                          <p className="mt-2 rounded-xl bg-[#FFEBEE]/60 px-3 py-2 text-xs text-[#E53935]">
                            ประเด็นร้องเรียน: {item.complaintReason}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#687076]">
                          <span className="inline-flex items-center gap-1">
                            <Camera className="h-3.5 w-3.5 text-[#9BA1A6]" />
                            ภาพถ่าย {item.photoCount} ภาพ
                          </span>
                          {item.selfFailCount > 0 && (
                            <span className="font-semibold text-[#D97706]">
                              ประเมินตนเองไม่ผ่าน {item.selfFailCount} ข้อ
                            </span>
                          )}
                          {item.officerFailCount > 0 && (
                            <span className="font-semibold text-[#E53935]">
                              เจ้าหน้าที่พบไม่ถูกต้อง {item.officerFailCount} ข้อ
                            </span>
                          )}
                          {item.inspectedByName && (
                            <span>ผู้ตรวจ: {item.inspectedByName}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          to={`/officer/assessments/${item.id}/print`}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8] hover:text-[#1A1D1F]"
                        >
                          <Printer className="h-4 w-4" />
                          <span>พิมพ์รายงาน</span>
                        </Link>
                        <Link
                          to={`/officer/assessments/${item.id}`}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#00B14F] px-4 text-xs font-bold text-white hover:bg-[#009944]"
                        >
                          <span>เปิดตรวจ &amp; เทียบปีก่อน</span>
                          <ChevronRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* Admin-only 2-Year Data Retention Tab */}
        {tab === 'retention' && officer?.role === 'admin' && (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F8EE] px-3 py-1 text-xs font-bold text-[#009944]">
                    <Database className="h-3.5 w-3.5" />
                    นโยบายจัดเก็บข้อมูล 2 ปีงบประมาณ (2-Year Data Retention)
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-[#1A1D1F]">
                    ล้างข้อมูลแบบประเมินและภาพถ่าย Backblaze B2 ที่เก่ากว่า 2 ปีงบประมาณ
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#687076]">
                    ระบบจะเก็บรักษาปีงบประมาณปัจจุบันและปีงบประมาณก่อนหน้าไว้เพื่อเปรียบเทียบ YoY
                    และลบเฉพาะบันทึกการตรวจ + ภาพถ่ายใน Backblaze B2 ที่เก่ากว่ากำหนด
                    โดย<strong>เก็บรักษาทะเบียนคลินิกหลัก (Master Clinics) ไว้ครบถ้วนทั้งหมด</strong>
                    (ทำงานอัตโนมัติผ่าน Cloudflare Cron Trigger ทุกวันที่ 1 ตุลาคม หรือกดสั่งงานด้วยตนเองที่นี่)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={retentionLoading}
                  onClick={loadRetentionPreview}
                  className={`${secondaryButtonClass} shrink-0 whitespace-nowrap`}
                >
                  {retentionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileSearch className="h-4 w-4 text-[#00B14F]" />
                  )}
                  <span>รีเฟรช Dry-Run Preview</span>
                </button>
              </div>

              {purgeSuccessMsg && (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#E8F8EE] p-3.5 text-xs font-semibold text-[#009944]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{purgeSuccessMsg}</span>
                </div>
              )}

              {retentionPreview && (
                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl bg-[#E8F8EE] p-3.5">
                      <p className="text-[11px] font-semibold text-[#009944]">ปีที่เก็บรักษาไว้</p>
                      <p className="mt-1 text-lg font-bold text-[#1A1D1F]">
                        {retentionPreview.retainedFiscalYears.join(' , ')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FFEBEE] p-3.5">
                      <p className="text-[11px] font-semibold text-[#E53935]">
                        แบบประเมินที่จะลบ (≤ {retentionPreview.cutoffFiscalYear})
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#E53935]">
                        {retentionPreview.assessmentsToDelete} รายการ
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FEF3C7] p-3.5">
                      <p className="text-[11px] font-semibold text-[#D97706]">
                        ภาพถ่าย Backblaze B2 ที่จะลบ
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#D97706]">
                        {retentionPreview.photosToDelete} ภาพ (
                        {formatBytes(retentionPreview.estimatedFreedBytes)})
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F5F6F8] p-3.5 border border-[#EBECEF]">
                      <p className="text-[11px] font-semibold text-[#687076]">
                        ทะเบียนคลินิกที่คงอยู่
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#1A1D1F]">
                        {retentionPreview.preservedClinicsCount} แห่ง
                      </p>
                    </div>
                  </div>

                  {retentionPreview.sampleAssessments.length > 0 ? (
                    <div className="rounded-xl border border-[#EBECEF] overflow-hidden">
                      <div className="bg-[#F5F6F8] px-4 py-2.5 text-xs font-bold text-[#1A1D1F]">
                        รายการที่จะถูกลบ (Dry-Run Preview)
                      </div>
                      <div className="divide-y divide-[#EBECEF] bg-white">
                        {retentionPreview.sampleAssessments.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between px-4 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold text-[#1A1D1F]">{s.clinicName}</span>
                              <span className="ml-2 text-[#687076]">({s.referenceCode})</span>
                            </div>
                            <div className="flex items-center gap-3 text-[#687076]">
                              <span>ปีงบฯ {s.fiscalYear}</span>
                              <span>{s.photoCount} ภาพ</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F5F6F8] p-4 text-center text-xs font-semibold text-[#687076]">
                      ไม่มีข้อมูลแบบประเมินหรือภาพถ่ายที่เก่ากว่าปีงบประมาณ{' '}
                      {retentionPreview.cutoffFiscalYear + 1} ให้ล้างในขณะนี้
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={purging || retentionPreview.assessmentsToDelete === 0}
                      onClick={handlePurge}
                      className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#E53935] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#C62828] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {purging ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      <span>Purge Old Year Data (ล้างข้อมูลปีเก่า)</span>
                    </button>
                  </div>
                </div>
              )}
            </Card>

            {/* Audit Logs */}
            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#1A1D1F]">
                ประวัติการล้างข้อมูลตามนโยบาย (Audit Log)
              </h3>
              {retentionLogs.length === 0 ? (
                <p className="text-xs text-[#9BA1A6]">ยังไม่มีประวัติการล้างข้อมูล</p>
              ) : (
                <div className="space-y-2">
                  {retentionLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F6F8] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#1A1D1F]">
                          สั่งงานโดย: {log.triggeredBy}
                        </span>
                        <span className="ml-2 text-[#687076]">
                          (ลบปีงบฯ ≤ {log.cutoffFiscalYear})
                        </span>
                      </div>
                      <div className="text-[#687076]">
                        ลบ {log.deletedAssessments} แบบประเมิน, {log.deletedPhotos} ภาพ (
                        {formatBytes(log.freedBytes)}) •{' '}
                        {new Date(log.executedAt).toLocaleString('th-TH')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </main>

      {/* Create New / Special Inspection Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1A1D1F]">
                สร้างบันทึกการออกตรวจใหม่
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F5F6F8] cursor-pointer"
              >
                <X className="h-4 w-4 text-[#687076]" />
              </button>
            </div>

            <form onSubmit={handleCreateInspection} className="space-y-4">
              <div>
                <FieldLabel htmlFor="modalClinic" required>
                  เลือกคลินิกเวชกรรม
                </FieldLabel>
                <select
                  id="modalClinic"
                  value={newClinicId}
                  onChange={(e) => setNewClinicId(e.target.value)}
                  className={inputBaseClass}
                  required
                >
                  {(data?.clinics ?? []).map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      {cl.clinicName} (อ.{cl.district})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <FieldLabel required>ประเภทการออกตรวจ</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewType('SPECIAL_COMPLAINT')}
                    className={`h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                      newType === 'SPECIAL_COMPLAINT'
                        ? 'border-[#E53935] bg-[#FFEBEE] text-[#E53935]'
                        : 'border-[#EBECEF] bg-white text-[#687076]'
                    }`}
                  >
                    กรณีพิเศษ / เรื่องร้องเรียน
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewType('ANNUAL')}
                    className={`h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                      newType === 'ANNUAL'
                        ? 'border-[#00B14F] bg-[#E8F8EE] text-[#009944]'
                        : 'border-[#EBECEF] bg-white text-[#687076]'
                    }`}
                  >
                    ออกตรวจประจำปี
                  </button>
                </div>
              </div>

              {newType === 'SPECIAL_COMPLAINT' && (
                <div>
                  <FieldLabel htmlFor="complaintReason" required>
                    รายละเอียดเรื่องร้องเรียน / เหตุผลกรณีพิเศษ
                  </FieldLabel>
                  <textarea
                    id="complaintReason"
                    rows={3}
                    required
                    value={complaintReason}
                    onChange={(e) => setComplaintReason(e.target.value)}
                    placeholder="ระบุประเด็นเรื่องร้องเรียน หรือเหตุที่ต้องออกตรวจเฉพาะกิจ..."
                    className={textareaBaseClass}
                  />
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className={`${secondaryButtonClass} flex-1`}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className={`${primaryButtonClass} flex-1`}
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'เริ่มบันทึกตรวจ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
