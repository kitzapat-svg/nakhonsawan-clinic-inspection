import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  CheckCircle2,
  Edit3,
  ArrowRight,
  AlertCircle,
  Loader2,
  Sparkles,
  Building2,
} from 'lucide-react';
import {
  AppHeader,
  Card,
  FieldLabel,
  StatusBadge,
  inputBaseClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';
import { api, type ClinicLookupResponse } from '../lib/api';
import { MEDICAL_CLINIC_TEMPLATE } from '../../shared/checklist-medical';
import { applySmartConditionalDefaults } from '../../shared/conditional';

export function ReturningLookupPage() {
  const navigate = useNavigate();
  const [businessLicenseNo, setBusinessLicenseNo] = useState('');
  const [operatorLicenseNo, setOperatorLicenseNo] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClinicLookupResponse | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const data = await api.lookupClinic({
        businessLicenseNo,
        operatorLicenseNo,
        phone,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ค้นหาข้อมูลไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  const handleProceed = async (skipToStep2: boolean) => {
    if (!result) return;
    setCreating(true);
    setError(null);
    try {
      if (result.existingDraftId) {
        navigate(`/assess/${result.existingDraftId}?step=${skipToStep2 ? 2 : 1}`);
        return;
      }

      const initialResponses = applySmartConditionalDefaults(
        MEDICAL_CLINIC_TEMPLATE,
        result.clinic.part1,
        {}
      );
      const { assessment } = await api.createDraft({
        clinicId: result.clinic.id,
        part1: result.clinic.part1,
        selfResponses: initialResponses,
      });
      navigate(`/assess/${assessment.id}?step=${skipToStep2 ? 2 : 1}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างแบบประเมินได้');
    } finally {
      setCreating(false);
    }
  };

  const fillDemo = (b: string, o: string, p: string) => {
    setBusinessLicenseNo(b);
    setOperatorLicenseNo(o);
    setPhone(p);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] pb-16">
      <AppHeader
        rightSlot={
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>หน้าหลัก</span>
          </Link>
        }
      />

      <main className="mx-auto max-w-xl px-4 py-6">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-[#1A1D1F]">
            ค้นหาข้อมูลคลินิกที่เคยประเมินผ่านระบบแล้ว
          </h1>
          <p className="mt-1 text-sm text-[#687076]">
            กรุณากรอกข้อมูลยืนยันตัวตนทั้ง 3 รายการให้ตรงกับที่ลงทะเบียนไว้ในการประเมินครั้งแรก
          </p>
        </div>

        <Card className="mb-5">
          <form onSubmit={handleLookup} className="space-y-4">
            <div>
              <FieldLabel htmlFor="businessLicenseNo" required>
                1. เลขใบอนุญาตประกอบกิจการสถานพยาบาล
              </FieldLabel>
              <input
                id="businessLicenseNo"
                type="text"
                required
                value={businessLicenseNo}
                onChange={(e) => setBusinessLicenseNo(e.target.value)}
                placeholder="เช่น 60101000367"
                className={inputBaseClass}
              />
            </div>

            <div>
              <FieldLabel htmlFor="operatorLicenseNo" required>
                2. เลขใบอนุญาตดำเนินการสถานพยาบาล
              </FieldLabel>
              <input
                id="operatorLicenseNo"
                type="text"
                required
                value={operatorLicenseNo}
                onChange={(e) => setOperatorLicenseNo(e.target.value)}
                placeholder="เช่น 60102000367"
                className={inputBaseClass}
              />
            </div>

            <div>
              <FieldLabel htmlFor="phone" required>
                3. เบอร์โทรศัพท์ที่ใช้ในการประเมินครั้งแรก
              </FieldLabel>
              <input
                id="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="เช่น 0864400303"
                className={inputBaseClass}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FFEBEE] p-3.5 text-xs font-medium text-[#E53935]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className={`${primaryButtonClass} w-full`}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังตรวจสอบข้อมูล...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>ตรวจสอบและดึงข้อมูลคลินิก</span>
                </>
              )}
            </button>
          </form>

          {/* Prototype quick-test helper */}
          <div className="mt-5 border-t border-[#EBECEF] pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#687076]">
              <Sparkles className="h-3.5 w-3.5 text-[#00B14F]" />
              <span>ข้อมูลตัวอย่างสำหรับทดสอบระบบต้นแบบ:</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('60101000367', '60102000367', '0864400303')}
                className="rounded-lg bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#1A1D1F] hover:bg-[#E8F8EE] hover:text-[#009944] cursor-pointer"
              >
                คลินิกเวชกรรมตาคลีเฮลท์แคร์
              </button>
              <button
                type="button"
                onClick={() => fillDemo('60101000165', '60102000165', '0815330101')}
                className="rounded-lg bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#1A1D1F] hover:bg-[#E8F8EE] hover:text-[#009944] cursor-pointer"
              >
                คลินิกเวชกรรมปากน้ำโพการแพทย์
              </button>
            </div>
          </div>
        </Card>

        {/* Match Result Card */}
        {result && (
          <Card className="border-[#00B14F]/40 bg-white">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8EE] px-2.5 py-0.5 text-[11px] font-bold text-[#00B14F]">
                    <CheckCircle2 className="h-3 w-3" />
                    พบข้อมูลในระบบ
                  </span>
                  {result.previousSummary && (
                    <StatusBadge status={result.previousSummary.status as never} />
                  )}
                </div>
                <h2 className="mt-1 text-base font-bold text-[#1A1D1F]">
                  {result.clinic.clinicName}
                </h2>
                <p className="text-xs text-[#687076]">
                  อ.{result.clinic.district} จ.{result.clinic.province}
                </p>
              </div>
            </div>

            <div className="mb-5 space-y-2 rounded-xl bg-[#F5F6F8] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#687076]">ผู้ประกอบกิจการ</span>
                <span className="font-semibold text-[#1A1D1F] text-right">
                  {result.clinic.part1.ownerName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#687076]">ผู้ดำเนินการสถานพยาบาล</span>
                <span className="font-semibold text-[#1A1D1F] text-right">
                  {result.clinic.part1.operatorName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#687076]">วัน-เวลาเปิดทำการ</span>
                <span className="font-semibold text-[#1A1D1F] text-right">
                  {result.clinic.part1.operatingHours}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#687076]">ลักษณะอาคาร</span>
                <span className="font-semibold text-[#1A1D1F] text-right">
                  {result.clinic.part1.buildingType}
                </span>
              </div>
              {result.previousSummary && (
                <div className="flex justify-between gap-2 border-t border-[#EBECEF] pt-2">
                  <span className="text-[#687076]">การประเมินครั้งล่าสุด</span>
                  <span className="font-semibold text-[#1A1D1F]">
                    ปีงบประมาณ {result.previousSummary.fiscalYear} ({result.previousSummary.referenceCode})
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={creating}
                onClick={() => handleProceed(true)}
                className={`${primaryButtonClass} w-full`}
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                <span>ข้อมูลเดิมไม่เปลี่ยนแปลง — ไปประเมินส่วนที่ 2 เลย</span>
              </button>

              <button
                type="button"
                disabled={creating}
                onClick={() => handleProceed(false)}
                className={`${secondaryButtonClass} w-full`}
              >
                <Edit3 className="h-4 w-4 text-[#00B14F]" />
                <span>ทบทวน / แก้ไขข้อมูลส่วนที่ 1 ก่อนประเมิน</span>
              </button>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
