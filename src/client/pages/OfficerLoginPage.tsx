import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Loader2, AlertCircle, ArrowLeft, Sparkles } from 'lucide-react';
import {
  AppHeader,
  Card,
  FieldLabel,
  inputBaseClass,
  primaryButtonClass,
} from '../components/ui';
import { api } from '../lib/api';

export function OfficerLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.login(username, password);
      navigate('/officer', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8]">
      <AppHeader
        rightSlot={
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#EBECEF] bg-white px-3 text-xs font-semibold text-[#687076] hover:bg-[#F5F6F8]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>หน้าหลักคลินิก</span>
          </Link>
        }
      />

      <main className="mx-auto max-w-md px-4 py-10">
        <Card>
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F8EE] text-[#00B14F]">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold text-[#1A1D1F]">
              เข้าสู่ระบบเจ้าหน้าที่ สสจ.นครสวรรค์
            </h1>
            <p className="mt-1 text-xs text-[#687076]">
              กลุ่มงานคุ้มครองผู้บริโภคและเภสัชสาธารณสุข (JWT HttpOnly Cookie)
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <FieldLabel htmlFor="username" required>
                ชื่อผู้ใช้ (Username)
              </FieldLabel>
              <input
                id="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้"
                className={inputBaseClass}
              />
            </div>

            <div>
              <FieldLabel htmlFor="password" required>
                รหัสผ่าน (Password)
              </FieldLabel>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className={inputBaseClass}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-[#FFEBEE] p-3 text-xs font-medium text-[#E53935]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className={`${primaryButtonClass} w-full`}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังตรวจสอบสิทธิ์...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>เข้าสู่ระบบ</span>
                </>
              )}
            </button>
          </form>

          {/* Prototype quick credentials */}
          <div className="mt-6 border-t border-[#EBECEF] pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#687076]">
              <Sparkles className="h-3.5 w-3.5 text-[#00B14F]" />
              <span>บัญชีทดสอบสำหรับระบบต้นแบบ:</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setUsername('admin');
                  setPassword('ssj2569!');
                }}
                className="rounded-xl border border-[#EBECEF] bg-[#F5F6F8] p-2.5 text-left text-xs hover:border-[#00B14F]/40 hover:bg-[#E8F8EE]/60 cursor-pointer"
              >
                <p className="font-bold text-[#1A1D1F]">ผู้ดูแลระบบ (Admin)</p>
                <p className="text-[11px] text-[#687076]">admin / ssj2569!</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUsername('inspector1');
                  setPassword('ssj2569!');
                }}
                className="rounded-xl border border-[#EBECEF] bg-[#F5F6F8] p-2.5 text-left text-xs hover:border-[#00B14F]/40 hover:bg-[#E8F8EE]/60 cursor-pointer"
              >
                <p className="font-bold text-[#1A1D1F]">พนักงานเจ้าหน้าที่</p>
                <p className="text-[11px] text-[#687076]">inspector1 / ssj2569!</p>
              </button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
