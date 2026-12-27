import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FilePlus2,
  History,
  ChevronRight,
  ShieldCheck,
  Camera,
  ClipboardCheck,
  Building2,
  Lock,
} from 'lucide-react';
import { AppHeader } from '../components/ui';

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col">
      <AppHeader
        rightSlot={
          <Link
            to="/officer/login"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3.5 text-xs font-bold text-[#1A1D1F] transition hover:border-[#00B14F]/40 hover:bg-[#E8F8EE]/50 hover:text-[#009944]"
          >
            <Lock className="h-3.5 w-3.5 text-[#00B14F]" />
            <span>สำหรับเจ้าหน้าที่</span>
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-10">
        {/* Hero Banner Card */}
        <section className="mb-6 rounded-2xl border border-[#EBECEF] bg-white p-6 shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E8F8EE] px-3 py-1 text-xs font-bold text-[#009944]">
            <Building2 className="h-3.5 w-3.5" />
            <span>ปีงบประมาณ พ.ศ. 2569 • คลินิกเวชกรรม จ.นครสวรรค์</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1D1F] sm:text-[26px] leading-snug">
            แบบประเมินตนเองและตรวจมาตรฐานคลินิกเวชกรรม ประจำปี
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#687076]">
            กลุ่มงานคุ้มครองผู้บริโภคและเภสัชสาธารณสุข สำนักงานสาธารณสุขจังหวัดนครสวรรค์
            ผู้ประกอบกิจการสามารถส่งแบบประเมินตนเองและภาพถ่ายประกอบได้ทันทีโดยไม่ต้องสร้างบัญชีผู้ใช้
          </p>
        </section>

        {/* Primary Service Tiles (LINE MAN Inspired) */}
        <section className="space-y-3.5" aria-label="เลือกประเภทผู้ใช้งานคลินิก">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[#687076]">
            เริ่มต้นประเมินมาตรฐานคลินิก
          </h2>

          {/* Tile 1: New Clinic / First-time */}
          <button
            type="button"
            onClick={() => navigate('/assess/new')}
            className="group flex w-full items-center gap-4 rounded-2xl border border-[#EBECEF] bg-white p-5 text-left shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-all hover:border-[#00B14F] hover:shadow-[0_6px_20px_rgba(0,177,79,0.10)] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F] transition-transform group-hover:scale-105">
              <FilePlus2 className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-base font-bold text-[#1A1D1F]">
                  ผู้ขอใหม่ / ประเมินครั้งแรก
                </p>
                <span className="rounded-full bg-[#E8F8EE] px-2 py-0.5 text-[11px] font-bold text-[#00B14F]">
                  เริ่มใหม่
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#687076]">
                กรอกข้อมูลสถานพยาบาล (ส่วนที่ 1) ทำแบบประเมินตนเอง (ส่วนที่ 2) และอัปโหลดภาพถ่ายประกอบแยกตามหมวดหมู่
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#9BA1A6] transition-transform group-hover:translate-x-0.5 group-hover:text-[#00B14F]" />
          </button>

          {/* Tile 2: Returning Clinic */}
          <button
            type="button"
            onClick={() => navigate('/returning')}
            className="group flex w-full items-center gap-4 rounded-2xl border border-[#EBECEF] bg-white p-5 text-left shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-all hover:border-[#00B14F] hover:shadow-[0_6px_20px_rgba(0,177,79,0.10)] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F] transition-transform group-hover:scale-105">
              <History className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-base font-bold text-[#1A1D1F]">
                  เคยประเมินผ่านระบบแล้ว
                </p>
                <span className="rounded-full bg-[#F1F3F5] px-2 py-0.5 text-[11px] font-semibold text-[#687076]">
                  ดึงข้อมูลเดิม
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#687076]">
                ยืนยันตัวตนด้วยเลขใบอนุญาต 2 ฉบับ และเบอร์โทรศัพท์ เพื่อดึงข้อมูลส่วนที่ 1 เดิมมาทบทวนและอัปเดตประจำปี
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#9BA1A6] transition-transform group-hover:translate-x-0.5 group-hover:text-[#00B14F]" />
          </button>
        </section>

        {/* How it works compact steps */}
        <section className="mt-7 rounded-2xl border border-[#EBECEF] bg-white p-5">
          <h3 className="mb-4 text-sm font-bold text-[#1A1D1F]">ขั้นตอนการส่งแบบประเมินตนเอง</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-start gap-3 sm:flex-col sm:gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
                <ClipboardCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#1A1D1F]">1. ส่วนที่ 1 &amp; 2 (มีบริการ/ไม่มีบริการ)</p>
                <p className="mt-0.5 text-xs text-[#687076]">
                  กรอกข้อมูลคลินิกและลักษณะสถานพยาบาล พร้อมระบบเปิด-ปิดหมวดเฉพาะทางอัตโนมัติ
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 sm:flex-col sm:gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
                <Camera className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#1A1D1F]">2. ประเมินความเสี่ยง 5×5 &amp; แนบภาพ</p>
                <p className="mt-0.5 text-xs text-[#687076]">
                  ประเมินโอกาส × ผลกระทบ และแนบภาพถ่ายที่บีบอัดอัตโนมัติบนมือถือ
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 sm:flex-col sm:gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#1A1D1F]">3. เจ้าหน้าที่ สสจ. ตรวจสอบ</p>
                <p className="mt-0.5 text-xs text-[#687076]">
                  รับรหัสอ้างอิงทันทีหลังส่ง เพื่อจัดแผนเฝ้าระวังและตรวจมาตรฐานตามระดับความเสี่ยง
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#EBECEF] bg-white py-4 text-center text-xs text-[#9BA1A6]">
        สำนักงานสาธารณสุขจังหวัดนครสวรรค์ • ระบบต้นแบบตรวจมาตรฐานคลินิกเวชกรรม
      </footer>
    </div>
  );
}
