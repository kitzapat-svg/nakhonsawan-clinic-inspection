import React from 'react';
import { Plus, Trash2, Sparkles, Check } from 'lucide-react';
import {
  ADDITIONAL_SERVICE_OPTIONS,
  BUILDING_TYPE_OPTIONS,
  NAKHON_SAWAN_DISTRICTS,
  type Part1Data,
} from '../../shared/types';
import { Card, FieldLabel, inputBaseClass, textareaBaseClass } from './ui';

interface Part1FormProps {
  value: Part1Data;
  onChange: (next: Part1Data) => void;
  readOnly?: boolean;
}

export function Part1Form({ value, onChange, readOnly = false }: Part1FormProps) {
  const update = <K extends keyof Part1Data>(key: K, val: Part1Data[K]) => {
    onChange({ ...value, [key]: val });
  };

  const updateAddress = (key: keyof Part1Data['address'], val: string) => {
    onChange({ ...value, address: { ...value.address, [key]: val } });
  };

  const updateFloor = (key: keyof Part1Data['floorUsage'], val: string) => {
    onChange({ ...value, floorUsage: { ...value.floorUsage, [key]: val } });
  };

  const toggleService = (service: string) => {
    if (readOnly) return;
    const exists = value.additionalServices.includes(service);
    const nextServices = exists
      ? value.additionalServices.filter((s) => s !== service)
      : [...value.additionalServices, service];

    const nextFlags = { ...value.serviceFlags };
    if (service === 'เอ็กซเรย์') {
      nextFlags.hasXray = !exists;
    }
    if ((service === 'ศัลยกรรม' || service === 'ศัลยกรรมตกแต่ง') && !exists && !nextFlags.hasMinorOr && !nextFlags.hasMajorOr) {
      nextFlags.hasMinorOr = true;
    }

    onChange({
      ...value,
      additionalServices: nextServices,
      serviceFlags: nextFlags,
    });
  };

  const toggleFlag = (flagKey: keyof Part1Data['serviceFlags']) => {
    if (readOnly) return;
    const nextVal = !value.serviceFlags[flagKey];
    let nextServices = value.additionalServices;
    if (flagKey === 'hasXray') {
      if (nextVal && !nextServices.includes('เอ็กซเรย์')) {
        nextServices = [...nextServices, 'เอ็กซเรย์'];
      } else if (!nextVal && nextServices.includes('เอ็กซเรย์')) {
        nextServices = nextServices.filter((s) => s !== 'เอ็กซเรย์');
      }
    }
    onChange({
      ...value,
      additionalServices: nextServices,
      serviceFlags: {
        ...value.serviceFlags,
        [flagKey]: nextVal,
      },
    });
  };

  const addCoPractitioner = () => {
    onChange({
      ...value,
      coPractitioners: [...value.coPractitioners, { name: '', licenseNo: '' }],
    });
  };

  const updateCoPractitioner = (idx: number, field: 'name' | 'licenseNo', val: string) => {
    const next = value.coPractitioners.map((cp, i) => (i === idx ? { ...cp, [field]: val } : cp));
    onChange({ ...value, coPractitioners: next });
  };

  const removeCoPractitioner = (idx: number) => {
    onChange({
      ...value,
      coPractitioners: value.coPractitioners.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      {/* Sections 1-6: Core Clinic & License Info */}
      <Card>
        <h2 className="mb-4 text-base font-bold text-[#1A1D1F]">
          ข้อมูลสถานพยาบาลและใบอนุญาต (ข้อ 1–6)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="clinicName" required>
              1. ชื่อคลินิกตามใบอนุญาต
            </FieldLabel>
            <input
              id="clinicName"
              disabled={readOnly}
              value={value.clinicName}
              onChange={(e) => update('clinicName', e.target.value)}
              placeholder="เช่น คลินิกเวชกรรมปากน้ำโพการแพทย์"
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="businessLicenseNo" required>
              2. ใบอนุญาตประกอบกิจการเลขที่
            </FieldLabel>
            <input
              id="businessLicenseNo"
              disabled={readOnly}
              value={value.businessLicenseNo}
              onChange={(e) => update('businessLicenseNo', e.target.value)}
              placeholder="เช่น 60101000165"
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="operatorLicenseNo" required>
              3. ใบอนุญาตดำเนินการเลขที่
            </FieldLabel>
            <input
              id="operatorLicenseNo"
              disabled={readOnly}
              value={value.operatorLicenseNo}
              onChange={(e) => update('operatorLicenseNo', e.target.value)}
              placeholder="เช่น 60102000165"
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="ownerName" required>
              4. ชื่อผู้ประกอบกิจการ
            </FieldLabel>
            <input
              id="ownerName"
              disabled={readOnly}
              value={value.ownerName}
              onChange={(e) => update('ownerName', e.target.value)}
              placeholder="ชื่อ-นามสกุล หรือ ชื่อนิติบุคคล"
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="operatorName" required>
              5. ชื่อผู้ดำเนินการสถานพยาบาล
            </FieldLabel>
            <input
              id="operatorName"
              disabled={readOnly}
              value={value.operatorName}
              onChange={(e) => update('operatorName', e.target.value)}
              placeholder="เช่น นพ./พญ. ..."
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-2">
            <FieldLabel htmlFor="operatingHours" required>
              6. วัน เวลา เปิดทำการตามใบอนุญาต
            </FieldLabel>
            <input
              id="operatingHours"
              disabled={readOnly}
              value={value.operatingHours}
              onChange={(e) => update('operatingHours', e.target.value)}
              placeholder="เช่น จันทร์ - ศุกร์ 17.00 - 20.00 น., เสาร์ - อาทิตย์ 09.00 - 16.00 น."
              className={inputBaseClass}
            />
          </div>
        </div>
      </Card>

      {/* Section 7: Co-practitioners */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#1A1D1F]">
              7. ชื่อผู้ประกอบวิชาชีพร่วมที่พบ
            </h2>
            <p className="text-xs text-[#687076]">
              ระบุผู้ประกอบวิชาชีพเวชกรรมหรือวิชาชีพอื่นที่ปฏิบัติงานร่วม (ถ้ามี)
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={addCoPractitioner}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#E8F8EE] px-3 text-xs font-bold text-[#009944] hover:bg-[#00B14F] hover:text-white transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มรายชื่อ</span>
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {value.coPractitioners.length === 0 && (
            <p className="rounded-xl bg-[#F5F6F8] px-3.5 py-3 text-xs text-[#9BA1A6]">
              ยังไม่มีผู้ประกอบวิชาชีพร่วม
            </p>
          )}
          {value.coPractitioners.map((cp, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_180px_auto] items-center">
              <input
                disabled={readOnly}
                value={cp.name}
                onChange={(e) => updateCoPractitioner(idx, 'name', e.target.value)}
                placeholder={`${idx + 1}. ชื่อ-นามสกุลผู้ประกอบวิชาชีพร่วม`}
                className={inputBaseClass}
              />
              <input
                disabled={readOnly}
                value={cp.licenseNo}
                onChange={(e) => updateCoPractitioner(idx, 'licenseNo', e.target.value)}
                placeholder="เลขที่ใบอนุญาต (เช่น ว.xxxxx)"
                className={inputBaseClass}
              />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => removeCoPractitioner(idx)}
                  aria-label="ลบรายชื่อ"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#EBECEF] text-[#9BA1A6] hover:border-[#E53935]/40 hover:bg-[#FFEBEE] hover:text-[#E53935] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Section 8: Address & Phone */}
      <Card>
        <h2 className="mb-4 text-base font-bold text-[#1A1D1F]">
          8. ที่ตั้งสถานพยาบาลและหมายเลขโทรศัพท์
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="houseNo" required>
              ตั้งอยู่เลขที่
            </FieldLabel>
            <input
              id="houseNo"
              disabled={readOnly}
              value={value.address.houseNo}
              onChange={(e) => updateAddress('houseNo', e.target.value)}
              placeholder="เช่น 128/4"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="moo">หมู่ที่</FieldLabel>
            <input
              id="moo"
              disabled={readOnly}
              value={value.address.moo}
              onChange={(e) => updateAddress('moo', e.target.value)}
              placeholder="เช่น 2 หรือ -"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="soi">ซอย/ตรอก</FieldLabel>
            <input
              id="soi"
              disabled={readOnly}
              value={value.address.soi}
              onChange={(e) => updateAddress('soi', e.target.value)}
              placeholder="ซอย/ตรอก"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="road">ถนน</FieldLabel>
            <input
              id="road"
              disabled={readOnly}
              value={value.address.road}
              onChange={(e) => updateAddress('road', e.target.value)}
              placeholder="เช่น สวรรค์วิถี"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="subdistrict" required>
              ตำบล
            </FieldLabel>
            <input
              id="subdistrict"
              disabled={readOnly}
              value={value.address.subdistrict}
              onChange={(e) => updateAddress('subdistrict', e.target.value)}
              placeholder="เช่น ปากน้ำโพ"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="district" required>
              เขต/อำเภอ
            </FieldLabel>
            <select
              id="district"
              disabled={readOnly}
              value={value.address.district}
              onChange={(e) => updateAddress('district', e.target.value)}
              className={inputBaseClass}
            >
              {NAKHON_SAWAN_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="province">จังหวัด</FieldLabel>
            <input
              id="province"
              disabled={readOnly}
              value={value.address.province}
              onChange={(e) => updateAddress('province', e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="clinicPhone" required>
              โทรศัพท์ (ใช้ยืนยันตัวตนในการประเมินครั้งถัดไป)
            </FieldLabel>
            <input
              id="clinicPhone"
              type="tel"
              disabled={readOnly}
              value={value.address.phone}
              onChange={(e) => updateAddress('phone', e.target.value)}
              placeholder="เช่น 0815330101"
              className={inputBaseClass}
            />
          </div>
        </div>
      </Card>

      {/* Section 9: Building Type */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-[#1A1D1F]">
          9. ลักษณะอาคารที่ตั้งคลินิก
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {BUILDING_TYPE_OPTIONS.map((opt) => {
            const active = value.buildingType === opt;
            return (
              <button
                key={opt}
                type="button"
                disabled={readOnly}
                onClick={() => update('buildingType', opt)}
                className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border-[#00B14F] bg-[#E8F8EE] text-[#009944]'
                    : 'border-[#EBECEF] bg-white text-[#1A1D1F] hover:bg-[#F5F6F8]'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    active ? 'border-[#00B14F] bg-[#00B14F] text-white' : 'border-[#9BA1A6]'
                  }`}
                >
                  {active && <Check className="h-2.5 w-2.5" />}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="commercialFloors">จำนวนชั้นทั้งหมดของอาคาร</FieldLabel>
            <input
              id="commercialFloors"
              disabled={readOnly}
              value={value.commercialFloors}
              onChange={(e) => update('commercialFloors', e.target.value)}
              placeholder="เช่น 3"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="locatedOnFloor">คลินิกตั้งอยู่ชั้นที่</FieldLabel>
            <input
              id="locatedOnFloor"
              disabled={readOnly}
              value={value.locatedOnFloor}
              onChange={(e) => update('locatedOnFloor', e.target.value)}
              placeholder="เช่น 1 หรือ 1-2"
              className={inputBaseClass}
            />
          </div>
          {value.buildingType === 'อื่น ๆ' && (
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="buildingTypeOther">ระบุลักษณะอาคารอื่น ๆ</FieldLabel>
              <input
                id="buildingTypeOther"
                disabled={readOnly}
                value={value.buildingTypeOther}
                onChange={(e) => update('buildingTypeOther', e.target.value)}
                placeholder="โปรดระบุ"
                className={inputBaseClass}
              />
            </div>
          )}
        </div>
      </Card>

      {/* Section 10: Floor Usage (Floors 1-5) */}
      <Card>
        <h2 className="mb-1 text-base font-bold text-[#1A1D1F]">
          10. พื้นที่ให้บริการประกอบดังนี้
        </h2>
        <p className="mb-4 text-xs text-[#687076]">
          ระบุรายละเอียดการจัดแบ่งห้องหรือพื้นที่ใช้สอยในแต่ละชั้น (เว้นว่างในชั้นที่ไม่ได้ใช้งาน)
        </p>
        <div className="space-y-3">
          {(['floor1', 'floor2', 'floor3', 'floor4', 'floor5'] as const).map((key, idx) => (
            <div key={key} className="grid gap-1.5 sm:grid-cols-[72px_1fr] sm:items-center">
              <span className="text-sm font-bold text-[#1A1D1F]">ชั้น {idx + 1}</span>
              <input
                disabled={readOnly}
                value={value.floorUsage[key]}
                onChange={(e) => updateFloor(key, e.target.value)}
                placeholder={`ระบุพื้นที่ให้บริการชั้น ${idx + 1} (ถ้ามี)`}
                className={inputBaseClass}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Section 11: Additional Services + Smart Conditional Toggles */}
      <Card>
        <h2 className="mb-1 text-base font-bold text-[#1A1D1F]">
          11. การบริการที่จัดให้มีเพิ่มเติม และห้องเฉพาะทาง
        </h2>
        <p className="mb-4 text-xs text-[#687076]">
          เลือกบริการเพิ่มเติมและห้องหัตถการที่มีในคลินิก เพื่อเปิด-ปิดหมวดตรวจในส่วนที่ 2 อัตโนมัติ
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          {ADDITIONAL_SERVICE_OPTIONS.map((service) => {
            const active = value.additionalServices.includes(service);
            return (
              <button
                key={service}
                type="button"
                disabled={readOnly}
                onClick={() => toggleService(service)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border-[#00B14F] bg-[#00B14F] text-white'
                    : 'border-[#EBECEF] bg-white text-[#1A1D1F] hover:bg-[#F5F6F8]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                <span>{service}</span>
              </button>
            );
          })}
        </div>

        {value.additionalServices.includes('อื่น ๆ') && (
          <div className="mb-4">
            <FieldLabel htmlFor="additionalServicesOther">ระบุบริการเพิ่มเติมอื่น ๆ</FieldLabel>
            <input
              id="additionalServicesOther"
              disabled={readOnly}
              value={value.additionalServicesOther}
              onChange={(e) => update('additionalServicesOther', e.target.value)}
              placeholder="โปรดระบุบริการเพิ่มเติม"
              className={inputBaseClass}
            />
          </div>
        )}

        {/* Smart Conditional Room Toggles */}
        <div className="rounded-2xl border border-[#00B14F]/25 bg-[#E8F8EE]/55 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#009944]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              ระบบเปิด-ปิดหมวดตรวจอัตโนมัติ (Smart Conditional Checklist)
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                {
                  key: 'hasXray',
                  label: 'มีบริการเอกซเรย์',
                  ref: 'เปิดหมวด 1.10 ความปลอดภัยทางรังสี',
                },
                {
                  key: 'hasTreatmentRoom',
                  label: 'มีห้องบำบัดรักษา (Treatment)',
                  ref: 'เปิดหมวด 7 ห้องบำบัดรักษา',
                },
                {
                  key: 'hasPvRoom',
                  label: 'มีห้องตรวจภายใน (PV)',
                  ref: 'เปิดหมวด 8 ห้องตรวจภายใน',
                },
                {
                  key: 'hasMinorOr',
                  label: 'มีห้องผ่าตัด / ห้องผ่าตัดเล็ก',
                  ref: 'เปิดหมวด 9 ห้องผ่าตัดเล็ก & ข้อ 6.1(14) เครื่องกระตุกหัวใจ',
                },
              ] as const
            ).map((item) => {
              const checked = Boolean(value.serviceFlags[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={readOnly}
                  onClick={() => toggleFlag(item.key)}
                  className={`flex items-center justify-between gap-3 rounded-xl border bg-white p-3 text-left transition cursor-pointer ${
                    checked ? 'border-[#00B14F] ring-1 ring-[#00B14F]/25' : 'border-[#EBECEF]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#1A1D1F]">{item.label}</p>
                    <p className="text-[11px] text-[#687076]">{item.ref}</p>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      checked ? 'bg-[#00B14F]' : 'bg-[#D6D9DE]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        checked ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11px] text-[#687076]">
            * หมวดที่ไม่ได้เปิดใช้งานจะถูกตั้งค่าเริ่มต้นเป็น &ldquo;ไม่มีบริการ&rdquo; อัตโนมัติ แต่ยังสามารถปรับแก้รายข้อได้ในส่วนที่ 2
          </p>
        </div>
      </Card>

      {/* Section 12: Special Equipment */}
      <Card>
        <FieldLabel htmlFor="specialEquipment">
          12. เครื่องมือพิเศษ ได้แก่
        </FieldLabel>
        <textarea
          id="specialEquipment"
          rows={3}
          disabled={readOnly}
          value={value.specialEquipment}
          onChange={(e) => update('specialEquipment', e.target.value)}
          placeholder="ระบุเครื่องมือแพทย์พิเศษที่มีในคลินิก เช่น เครื่อง EKG, เครื่องอัลตราซาวด์, เครื่องเลเซอร์, Autoclave ฯลฯ"
          className={textareaBaseClass}
        />
      </Card>
    </div>
  );
}
