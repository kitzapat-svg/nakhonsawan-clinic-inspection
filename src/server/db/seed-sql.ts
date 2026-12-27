import fs from 'node:fs';
import path from 'node:path';
import { MEDICAL_CLINIC_TEMPLATE, ALL_MEDICAL_CHECKLIST_ITEMS } from '../../shared/checklist-medical';
import { applySmartConditionalDefaults } from '../../shared/conditional';
import type { ChecklistResponseMap, Part1Data, RiskAssessmentData } from '../../shared/types';
import { hashPassword } from '../services/auth';

function esc(val: string | number | boolean | null): string {
  if (val === null) return 'NULL';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${val.replace(/'/g, "''")}'`;
}

function buildBaselineResponses(
  part1: Part1Data,
  failOverrides: Record<string, string> = {}
): ChecklistResponseMap {
  const map: ChecklistResponseMap = applySmartConditionalDefaults(MEDICAL_CLINIC_TEMPLATE, part1, {});
  for (const item of ALL_MEDICAL_CHECKLIST_ITEMS) {
    if (!map[item.code]) {
      map[item.code] = { result: 'PASS', remark: '' };
    }
  }
  for (const [code, remark] of Object.entries(failOverrides)) {
    map[code] = { result: 'FAIL', remark };
  }
  return map;
}

async function main() {
  const now = '2026-01-15T09:00:00.000Z';
  const adminHash = await hashPassword('ssj2569!', 'a1b2c3d4e5f60718293a4b5c6d7e8f90');
  const inspectorHash = await hashPassword('ssj2569!', '102132435465768798a9bacbdcedfe0f');

  const lines: string[] = [
    '-- Auto-generated seed data for สสจ.นครสวรรค์ Clinic Inspection Prototype (R2 Criteria)',
    'DELETE FROM assessment_photos;',
    'DELETE FROM assessments;',
    'DELETE FROM clinics;',
    'DELETE FROM checklist_templates;',
    'DELETE FROM officers;',
    'DELETE FROM retention_logs;',
    '',
  ];

  // 1. Officers
  lines.push(
    `INSERT INTO officers (id, username, password_hash, full_name, position, role, is_active, created_at, updated_at) VALUES (${esc('off_admin')}, ${esc('admin')}, ${esc(adminHash)}, ${esc('นางสาวสุภาพร รักษ์สาธารณสุข')}, ${esc('หัวหน้ากลุ่มงานคุ้มครองผู้บริโภคและเภสัชสาธารณสุข')}, ${esc('admin')}, 1, ${esc(now)}, ${esc(now)});`,
    `INSERT INTO officers (id, username, password_hash, full_name, position, role, is_active, created_at, updated_at) VALUES (${esc('off_insp1')}, ${esc('inspector1')}, ${esc(inspectorHash)}, ${esc('นายธนพล มั่นคงดี')}, ${esc('นักวิชาการสาธารณสุขชำนาญการ')}, ${esc('inspector')}, 1, ${esc(now)}, ${esc(now)});`,
    `INSERT INTO officers (id, username, password_hash, full_name, position, role, is_active, created_at, updated_at) VALUES (${esc('off_insp2')}, ${esc('inspector2')}, ${esc(inspectorHash)}, ${esc('นางสาวกมลชนก เภสัชกิจ')}, ${esc('เภสัชกรชำนาญการ')}, ${esc('inspector')}, 1, ${esc(now)}, ${esc(now)});`,
    ''
  );

  // 2. Checklist Template (R2)
  lines.push(
    `INSERT INTO checklist_templates (id, clinic_type, version, name, sections_json, is_active, created_at, updated_at) VALUES (${esc(MEDICAL_CLINIC_TEMPLATE.id)}, ${esc(MEDICAL_CLINIC_TEMPLATE.clinicType)}, ${esc(MEDICAL_CLINIC_TEMPLATE.version)}, ${esc(MEDICAL_CLINIC_TEMPLATE.name)}, ${esc(JSON.stringify(MEDICAL_CLINIC_TEMPLATE.sections))}, 1, ${esc(now)}, ${esc(now)});`,
    ''
  );

  // 3. Clinics
  const clinic1Part1: Part1Data = {
    clinicName: 'คลินิกเวชกรรมปากน้ำโพการแพทย์',
    businessLicenseNo: '60101000165',
    operatorLicenseNo: '60102000165',
    ownerName: 'นพ.สมชาย วัฒนากูล',
    operatorName: 'นพ.สมชาย วัฒนากูล',
    operatingHours: 'จันทร์ - ศุกร์ 17.00 - 20.00 น., เสาร์ - อาทิตย์ 09.00 - 16.00 น.',
    coPractitioners: [{ name: 'พญ.ณัฐธิดา ศรีนคร', licenseNo: 'ว.54128' }],
    address: {
      houseNo: '128/4',
      soi: 'สวรรค์วิถี 12',
      road: 'สวรรค์วิถี',
      moo: '-',
      subdistrict: 'ปากน้ำโพ',
      district: 'เมืองนครสวรรค์',
      province: 'นครสวรรค์',
      phone: '0815330101',
    },
    buildingType: 'อาคารพาณิชย์',
    commercialFloors: '3',
    locatedOnFloor: '1',
    buildingTypeOther: '',
    floorUsage: {
      floor1: 'โถงพักคอยผู้ป่วย เคาน์เตอร์เวชระเบียน ห้องตรวจโรค 1 ห้อง ห้องจ่ายยา และห้องน้ำ',
      floor2: 'ห้องเก็บเวชภัณฑ์และเอกสาร (ไม่เปิดรับบริการผู้ป่วย)',
      floor3: 'พื้นที่พักอาศัย',
      floor4: '',
      floor5: '',
    },
    additionalServices: ['แล็บเบื้องต้น'],
    additionalServicesOther: '',
    serviceFlags: {
      hasXray: false,
      hasTreatmentRoom: true,
      hasPvRoom: false,
      hasMinorOr: false,
    },
    specialEquipment: 'เครื่องตรวจคลื่นไฟฟ้าหัวใจ (EKG), เครื่องพ่นยาขยายหลอดลม, เครื่องวัดน้ำตาลปลายนิ้ว',
  };

  const clinic2Part1: Part1Data = {
    clinicName: 'คลินิกเวชกรรมเฉพาะทางศัลยกรรมสวรรค์วิถี',
    businessLicenseNo: '60101000266',
    operatorLicenseNo: '60102000266',
    ownerName: 'บริษัท สวรรค์วิถี เมดิคอล จำกัด',
    operatorName: 'นพ.เกรียงไกร เจริญสุข',
    operatingHours: 'อังคาร - อาทิตย์ 10.00 - 19.00 น. (หยุดวันจันทร์)',
    coPractitioners: [
      { name: 'นพ.ปิยะพงษ์ สุขสวัสดิ์', licenseNo: 'ว.48921' },
      { name: 'พว.อรุณี ใจดี', licenseNo: 'พย.61094' },
    ],
    address: {
      houseNo: '459/9',
      soi: '-',
      road: 'พหลโยธิน',
      moo: '2',
      subdistrict: 'นครสวรรค์ตก',
      district: 'เมืองนครสวรรค์',
      province: 'นครสวรรค์',
      phone: '0898510202',
    },
    buildingType: 'อาคารสถานพยาบาลโดยเฉพาะ',
    commercialFloors: '2',
    locatedOnFloor: '1-2',
    buildingTypeOther: '',
    floorUsage: {
      floor1: 'เคาน์เตอร์ต้อนรับ พักคอย 12 ที่นั่ง ห้องตรวจโรค 2 ห้อง ห้องเอกซเรย์ ห้องยา',
      floor2: 'ห้องบำบัดรักษา (Treatment) ห้องผ่าตัดเล็ก (16 ตร.ม.) และบริเวณทำให้ปราศจากเชื้อ',
      floor3: '',
      floor4: '',
      floor5: '',
    },
    additionalServices: ['ศัลยกรรม', 'เอ็กซเรย์'],
    additionalServicesOther: '',
    serviceFlags: {
      hasXray: true,
      hasTreatmentRoom: true,
      hasPvRoom: false,
      hasMinorOr: true,
    },
    specialEquipment:
      'เครื่องเอกซเรย์ดิจิทัล, หม้อนึ่ง Autoclave 24L, เครื่องจี้ไฟฟ้า (Electrocautery), เครื่องกระตุกหัวใจ (Defibrilator)',
  };

  const clinic3Part1: Part1Data = {
    clinicName: 'คลินิกเวชกรรมตาคลีเฮลท์แคร์',
    businessLicenseNo: '60101000367',
    operatorLicenseNo: '60102000367',
    ownerName: 'พญ.วิภาวรรณ พงษ์ไพศาล',
    operatorName: 'พญ.วิภาวรรณ พงษ์ไพศาล',
    operatingHours: 'จันทร์ - เสาร์ 08.30 - 19.00 น.',
    coPractitioners: [],
    address: {
      houseNo: '88/12',
      soi: 'ตลาดตาคลี',
      road: 'ตาคลีพัฒนา',
      moo: '1',
      subdistrict: 'ตาคลี',
      district: 'ตาคลี',
      province: 'นครสวรรค์',
      phone: '0864400303',
    },
    buildingType: 'ตึกแถว',
    commercialFloors: '2',
    locatedOnFloor: '1',
    buildingTypeOther: '',
    floorUsage: {
      floor1: 'พื้นที่พักคอย ห้องตรวจโรค ห้องตรวจภายใน (PV) ห้องบำบัดรักษา และห้องจ่ายยา',
      floor2: 'ห้องประชุมและเก็บเอกสาร',
      floor3: '',
      floor4: '',
      floor5: '',
    },
    additionalServices: ['แล็บเบื้องต้น'],
    additionalServicesOther: 'ฝากครรภ์และตรวจมะเร็งปากมดลูก',
    serviceFlags: {
      hasXray: false,
      hasTreatmentRoom: true,
      hasPvRoom: true,
      hasMinorOr: false,
    },
    specialEquipment: 'เครื่องอัลตราซาวด์ตรวจครรภ์, เครื่องฟังเสียงหัวใจทารก (Fetal Doppler), ชุดตรวจภายใน',
  };

  const clinic4Part1: Part1Data = {
    clinicName: 'คลินิกเวชกรรมความงามบึงบอระเพ็ด',
    businessLicenseNo: '60101000468',
    operatorLicenseNo: '60102000468',
    ownerName: 'นางสาวแพรวา ศิริโชติ',
    operatorName: 'นพ.ธีรภัทร อัครเดช',
    operatingHours: 'ทุกวัน 11.00 - 20.00 น.',
    coPractitioners: [],
    address: {
      houseNo: '99/18',
      soi: '-',
      road: 'มาตุลี',
      moo: '-',
      subdistrict: 'ปากน้ำโพ',
      district: 'เมืองนครสวรรค์',
      province: 'นครสวรรค์',
      phone: '0829900404',
    },
    buildingType: 'ศูนย์การค้า',
    commercialFloors: '3',
    locatedOnFloor: '2',
    buildingTypeOther: '',
    floorUsage: {
      floor1: '',
      floor2: 'จุดต้อนรับ ห้องตรวจแพทย์ ห้องทรีตเม้นท์ผิวหน้า 2 ห้อง ห้องเก็บยา',
      floor3: '',
      floor4: '',
      floor5: '',
    },
    additionalServices: ['ทรีตเม้นท์ผิวหน้า'],
    additionalServicesOther: 'เลเซอร์ผิวหนังและหัตถการความงาม',
    serviceFlags: {
      hasXray: false,
      hasTreatmentRoom: true,
      hasPvRoom: false,
      hasMinorOr: false,
    },
    specialEquipment: 'เครื่องเลเซอร์ Q-Switched Nd:YAG, เครื่อง HIFU',
  };

  const clinicRows = [
    { id: 'cln_paknampo', p1: clinic1Part1 },
    { id: 'cln_sawanvithi', p1: clinic2Part1 },
    { id: 'cln_takhli', p1: clinic3Part1 },
    { id: 'cln_buengboraphet', p1: clinic4Part1 },
  ];

  for (const c of clinicRows) {
    lines.push(
      `INSERT INTO clinics (id, clinic_type, clinic_name, business_license_no, operator_license_no, registered_phone, owner_name, operator_name, district, province, latest_part1_json, created_at, updated_at) VALUES (${esc(c.id)}, 'medical_clinic', ${esc(c.p1.clinicName)}, ${esc(c.p1.businessLicenseNo)}, ${esc(c.p1.operatorLicenseNo)}, ${esc(c.p1.address.phone)}, ${esc(c.p1.ownerName)}, ${esc(c.p1.operatorName)}, ${esc(c.p1.address.district)}, ${esc(c.p1.address.province)}, ${esc(JSON.stringify(c.p1))}, ${esc(now)}, ${esc(now)});`
    );
  }
  lines.push('');

  const rLow: RiskAssessmentData = {
    self: { likelihoodScore: 1, impactScore: 1 },
    officer: { likelihoodScore: 1, impactScore: 1, note: 'ผู้ประกอบกิจการและผู้ดำเนินการเป็นบุคคลเดียวกัน ไม่พบประวัติฝ่าฝืน' },
  };
  const rMidSelfOnly: RiskAssessmentData = {
    self: { likelihoodScore: 2, impactScore: 1 },
    officer: { likelihoodScore: null, impactScore: null, note: '' },
  };
  const rMidTol: RiskAssessmentData = {
    self: { likelihoodScore: 3, impactScore: 2 },
    officer: { likelihoodScore: 3, impactScore: 3, note: 'ผู้รับอนุญาตและผู้ดำเนินการคนละบุคคล มีหัตถการผ่าตัดเล็ก' },
  };
  const rHighBeauty: RiskAssessmentData = {
    self: { likelihoodScore: 4, impactScore: 3 },
    officer: {
      likelihoodScore: 4,
      impactScore: 5,
      note: 'คลินิกความงาม ผู้รับอนุญาต-ผู้ดำเนินการคนละบุคคล ไม่พบแพทย์ในเวลาทำการ และพบผลิตภัณฑ์ไม่ขึ้นทะเบียน อย.',
    },
  };

  // 4a. Clinic 1 - FY 2567 (OLD record -> Retention Purge Demo)
  const c1Fy2567Resp = buildBaselineResponses(clinic1Part1, {
    '3.6': 'ยังไม่ติดแสดงใบเสร็จ ส.พ.12 ปีปัจจุบันบริเวณทางเข้า',
  });
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c1_2567')}, ${esc('NS2567-A00101')}, ${esc('cln_paknampo')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2567, 'ANNUAL', NULL, 'PASS', ${esc(JSON.stringify(clinic1Part1))}, ${esc(JSON.stringify(c1Fy2567Resp))}, ${esc(JSON.stringify(c1Fy2567Resp))}, ${esc(JSON.stringify(rLow))}, ${esc('ผ่านมาตรฐานประจำปี 2567 แนะนำให้ติด ส.พ.12 บริเวณทางเข้าให้ชัดเจน')}, ${esc('ดำเนินการติดป้าย ส.พ.12 เรียบร้อยแล้ว')}, NULL, ${esc(JSON.stringify({ officers: ['นายธนพล มั่นคงดี', 'นางสาวกมลชนก เภสัชกิจ', '', ''], ownerSigner: 'นพ.สมชาย วัฒนากูล', operatorSigner: 'นพ.สมชาย วัฒนากูล', staffSigner: '', signedDate: '2567-05-14' }))}, '2024-04-10T08:30:00.000Z', '2024-05-14T10:15:00.000Z', 'off_insp1', ${esc('นายธนพล มั่นคงดี')}, '2024-04-10T08:30:00.000Z', '2024-05-14T10:15:00.000Z');`
  );

  // 4b. Clinic 1 - FY 2568 (Previous Year Inspection with 4 FAIL items for YoY Comparison)
  const c1Fy2568Officer = buildBaselineResponses(clinic1Part1, {
    '1.8.2': 'สัญญาจ้างกำจัดขยะติดเชื้อหมดอายุเมื่อเดือน ก.พ. 2568 ยังไม่มีใบเสร็จเดือนปัจจุบัน',
    '1.11.1': 'พบถังดับเพลิงขนาด 5 ปอนด์ ไม่เป็นไปตามเกณฑ์ไม่ต่ำกว่า 10 ปอนด์',
    '5.6': 'ตู้เย็นเก็บวัคซีนไม่มีใบบันทึกอุณหภูมิประจำวัน',
    '6.1.1': 'ยาฉีด Adrenaline 1:1000 หมดอายุ 2 หลอด ต้องเปลี่ยนใหม่ทันที',
  });
  const c1Fy2568Self = buildBaselineResponses(clinic1Part1);
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c1_2568')}, ${esc('NS2568-B00102')}, ${esc('cln_paknampo')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2568, 'ANNUAL', NULL, 'NEED_ACTION', ${esc(JSON.stringify(clinic1Part1))}, ${esc(JSON.stringify(c1Fy2568Self))}, ${esc(JSON.stringify(c1Fy2568Officer))}, ${esc(JSON.stringify(rLow))}, ${esc('พบข้อบกพร่อง 4 รายการ โดยเฉพาะยาฉีด Adrenaline หมดอายุและสัญญาขยะติดเชื้อ ให้ดำเนินการแก้ไขและส่งหลักฐานภายใน 15 วัน')}, ${esc('1. เปลี่ยนยา Adrenaline ล็อตใหม่\n2. ต่อสัญญาบริษัทกำจัดขยะติดเชื้อ\n3. เปลี่ยนถังดับเพลิงขนาด 10 ปอนด์\n4. จัดทำตารางบันทึกอุณหภูมิตู้เย็นเช้า-เย็น')}, '2025-06-15', ${esc(JSON.stringify({ officers: ['นายธนพล มั่นคงดี', 'นางสาวกมลชนก เภสัชกิจ', '', ''], ownerSigner: 'นพ.สมชาย วัฒนากูล', operatorSigner: 'นพ.สมชาย วัฒนากูล', staffSigner: 'น.ส.มาลี ช่วยงาน', signedDate: '2568-05-20' }))}, '2025-04-12T07:00:00.000Z', '2025-05-20T14:20:00.000Z', 'off_insp1', ${esc('นายธนพล มั่นคงดี')}, '2025-04-12T07:00:00.000Z', '2025-05-20T14:20:00.000Z');`
  );

  // 4c. Clinic 1 - FY 2569 (SUBMITTED self-assessment awaiting document review!)
  const c1Fy2569Self = buildBaselineResponses(clinic1Part1);
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c1_2569')}, ${esc('NS2569-C00103')}, ${esc('cln_paknampo')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2569, 'ANNUAL', NULL, 'SUBMITTED', ${esc(JSON.stringify(clinic1Part1))}, ${esc(JSON.stringify(c1Fy2569Self))}, '{}', ${esc(JSON.stringify(rMidSelfOnly))}, '', '', NULL, ${esc(JSON.stringify({ officers: ['', '', '', ''], ownerSigner: 'นพ.สมชาย วัฒนากูล', operatorSigner: 'นพ.สมชาย วัฒนากูล', staffSigner: '', signedDate: '' }))}, '2026-01-12T04:15:00.000Z', NULL, NULL, NULL, '2026-01-12T04:15:00.000Z', '2026-01-12T04:15:00.000Z');`
  );

  // 4d. Clinic 2 - FY 2568
  const c2Fy2568Officer = buildBaselineResponses(clinic2Part1, {
    '1.10.6': 'ใบรับรองมาตรฐานเครื่องเอกซเรย์จากกรมวิทยาศาสตร์การแพทย์รอต่ออายุ',
    '9.2.2': 'ตู้เก็บเครื่องมือผ่าตัดเล็กไม่ได้ติดสติกเกอร์ระบุวันเดือนปีที่นึ่งและวันหมดอายุ',
  });
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c2_2568')}, ${esc('NS2568-B00201')}, ${esc('cln_sawanvithi')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2568, 'ANNUAL', NULL, 'NEED_ACTION', ${esc(JSON.stringify(clinic2Part1))}, ${esc(JSON.stringify(buildBaselineResponses(clinic2Part1)))}, ${esc(JSON.stringify(c2Fy2568Officer))}, ${esc(JSON.stringify(rMidTol))}, ${esc('ห้องผ่าตัดเล็กได้มาตรฐานขนาดพื้นที่ แต่ต้องปรับปรุงการติดป้ายวันหมดอายุเครื่องมือปราศจากเชื้อและแนบหนังสือรับรองรังสีฉบับใหม่')}, ${esc('ส่งสำเนาหนังสือรับรองกรมวิทย์ฯ และติดเทปอินดิเคเตอร์ระบุวันนึ่งทุกชุด')}, '2025-07-01', ${esc(JSON.stringify({ officers: ['นางสาวสุภาพร รักษ์สาธารณสุข', 'นายธนพล มั่นคงดี', '', ''], ownerSigner: 'นพ.เกรียงไกร เจริญสุข', operatorSigner: 'นพ.เกรียงไกร เจริญสุข', staffSigner: '', signedDate: '2568-06-05' }))}, '2025-05-01T09:00:00.000Z', '2025-06-05T11:30:00.000Z', 'off_admin', ${esc('นางสาวสุภาพร รักษ์สาธารณสุข')}, '2025-05-01T09:00:00.000Z', '2025-06-05T11:30:00.000Z');`
  );

  // 4e. Clinic 2 - FY 2569 (IN_INSPECTION)
  const c2Fy2569Self = buildBaselineResponses(clinic2Part1);
  const c2Fy2569Officer = buildBaselineResponses(clinic2Part1, {
    '9.2.2': 'บางซองยังไม่ได้ระบุวันหมดอายุชัดเจน ให้เจ้าหน้าที่ห้องผ่าตัดแก้ไข',
  });
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c2_2569')}, ${esc('NS2569-C00202')}, ${esc('cln_sawanvithi')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2569, 'ANNUAL', NULL, 'IN_INSPECTION', ${esc(JSON.stringify(clinic2Part1))}, ${esc(JSON.stringify(c2Fy2569Self))}, ${esc(JSON.stringify(c2Fy2569Officer))}, ${esc(JSON.stringify(rMidTol))}, ${esc('ตรวจสอบใบรับรองรังสีฉบับใหม่เรียบร้อยแล้ว เหลือตรวจซ้ำการติดฉลากอุปกรณ์ปราศจากเชื้อในห้องผ่าตัดเล็ก')}, ${esc('ให้เจ้าหน้าที่ติดสติกเกอร์วันที่นึ่งและวันหมดอายุให้ครบทุกซอง')}, '2026-02-01', ${esc(JSON.stringify({ officers: ['นายธนพล มั่นคงดี', 'นางสาวกมลชนก เภสัชกิจ', '', ''], ownerSigner: 'นพ.เกรียงไกร เจริญสุข', operatorSigner: 'นพ.เกรียงไกร เจริญสุข', staffSigner: 'พว.อรุณี ใจดี', signedDate: '2569-01-14' }))}, '2026-01-05T03:00:00.000Z', NULL, 'off_insp1', ${esc('นายธนพล มั่นคงดี')}, '2026-01-05T03:00:00.000Z', '2026-01-14T15:00:00.000Z');`
  );

  // 4f. Clinic 3 - FY 2568 (PASS — Returning Clinic Demo)
  const c3Fy2568Resp = buildBaselineResponses(clinic3Part1);
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c3_2568')}, ${esc('NS2568-B00301')}, ${esc('cln_takhli')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2568, 'ANNUAL', NULL, 'PASS', ${esc(JSON.stringify(clinic3Part1))}, ${esc(JSON.stringify(c3Fy2568Resp))}, ${esc(JSON.stringify(c3Fy2568Resp))}, ${esc(JSON.stringify(rLow))}, ${esc('สถานพยาบาลสะอาด เป็นระเบียบ ห้องตรวจภายใน (PV) และอุปกรณ์ครบถ้วนตามเกณฑ์มาตรฐาน')}, '', NULL, ${esc(JSON.stringify({ officers: ['นายธนพล มั่นคงดี', '', '', ''], ownerSigner: 'พญ.วิภาวรรณ พงษ์ไพศาล', operatorSigner: 'พญ.วิภาวรรณ พงษ์ไพศาล', staffSigner: '', signedDate: '2568-06-18' }))}, '2025-05-15T06:00:00.000Z', '2025-06-18T09:45:00.000Z', 'off_insp1', ${esc('นายธนพล มั่นคงดี')}, '2025-05-15T06:00:00.000Z', '2025-06-18T09:45:00.000Z');`
  );

  // 4g. Clinic 4 - FY 2567 (OLD record) + FY 2569 SPECIAL_COMPLAINT (High Risk Score 20!)
  const c4Fy2567Resp = buildBaselineResponses(clinic4Part1);
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c4_2567')}, ${esc('NS2567-A00401')}, ${esc('cln_buengboraphet')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2567, 'ANNUAL', NULL, 'PASS', ${esc(JSON.stringify(clinic4Part1))}, ${esc(JSON.stringify(c4Fy2567Resp))}, ${esc(JSON.stringify(c4Fy2567Resp))}, ${esc(JSON.stringify(rMidTol))}, ${esc('ผ่านมาตรฐานประจำปี 2567')}, '', NULL, ${esc(JSON.stringify({ officers: ['นางสาวกมลชนก เภสัชกิจ', '', '', ''], ownerSigner: 'นางสาวแพรวา ศิริโชติ', operatorSigner: 'นพ.ธีรภัทร อัครเดช', staffSigner: '', signedDate: '2567-07-10' }))}, '2024-06-01T08:00:00.000Z', '2024-07-10T10:00:00.000Z', 'off_insp2', ${esc('นางสาวกมลชนก เภสัชกิจ')}, '2024-06-01T08:00:00.000Z', '2024-07-10T10:00:00.000Z');`
  );

  const c4Fy2569Complaint = buildBaselineResponses(clinic4Part1, {
    'OP.1': 'ไม่พบ นพ.ธีรภัทร อัครเดช ผู้ดำเนินการในเวลาเปิดทำการ พบเพียงพนักงานต้อนรับ',
    '3.11': 'พบการโฆษณาโปรโมชันรีวิวผลลัพธ์เกินจริงบนเพจ Facebook โดยไม่ได้รับอนุญาต (ฆสพ.)',
    '5.8': 'พบผลิตภัณฑ์วิตามินฉีดผิวที่ไม่มีเลขทะเบียนตำรับยา 3 กล่อง',
  });
  lines.push(
    `INSERT INTO assessments (id, reference_code, clinic_id, template_id, fiscal_year, inspection_type, complaint_reason, status, part1_json, self_responses_json, officer_responses_json, risk_assessment_json, officer_comment, corrective_action_plan, corrective_due_date, signatures_json, submitted_at, inspected_at, inspected_by_id, inspected_by_name, created_at, updated_at) VALUES (${esc('asm_c4_2569_sp')}, ${esc('SP2569-900402')}, ${esc('cln_buengboraphet')}, ${esc(MEDICAL_CLINIC_TEMPLATE.id)}, 2569, 'SPECIAL_COMPLAINT', ${esc('รับเรื่องร้องเรียนผ่านสายด่วน สสจ. กรณีโฆษณาเกินจริงทางโซเชียลมีเดียและสงสัยว่าไม่มีแพทย์อยู่ปฏิบัติงาน')}, 'NEED_ACTION', ${esc(JSON.stringify(clinic4Part1))}, '{}', ${esc(JSON.stringify(c4Fy2569Complaint))}, ${esc(JSON.stringify(rHighBeauty))}, ${esc('ออกตรวจเฉพาะกิจตามเรื่องร้องเรียน พบไม่พบผู้ดำเนินการในเวลาเปิดทำการ โฆษณาไม่ได้รับอนุญาต และพบยาไม่ขึ้นทะเบียน ดำเนินการบันทึกถ้อยคำและสั่งให้ระงับการโฆษณาทันที')}, ${esc('1. ลบสื่อโฆษณาที่ไม่ได้รับอนุญาตภายใน 24 ชั่วโมง\n2. ให้นพ.ผู้ดำเนินการเข้าชี้แจงต่อ สสจ.นครสวรรค์ ภายใน 7 วัน\n3. อายัดและตรวจสอบที่มาของผลิตภัณฑ์ที่ไม่มีทะเบียนยา')}, '2026-01-25', ${esc(JSON.stringify({ officers: ['นางสาวสุภาพร รักษ์สาธารณสุข', 'นายธนพล มั่นคงดี', 'นางสาวกมลชนก เภสัชกิจ', ''], ownerSigner: 'นางสาวแพรวา ศิริโชติ', operatorSigner: '', staffSigner: 'น.ส.กานดา พนักงานต้อนรับ', signedDate: '2569-01-13' }))}, NULL, '2026-01-13T16:10:00.000Z', 'off_admin', ${esc('นางสาวสุภาพร รักษ์สาธารณสุข')}, '2026-01-13T14:00:00.000Z', '2026-01-13T16:10:00.000Z');`
  );

  // Sample legacy FY 2567 photo rows
  lines.push(
    `INSERT INTO assessment_photos (id, assessment_id, section_code, storage_key, file_name, mime_type, size_bytes, caption, created_at) VALUES ('pho_old_2567_1', 'asm_c1_2567', 'exterior_sign', 'fy2567/cln_paknampo/asm_c1_2567/exterior_sign/front.webp', 'front.webp', 'image/webp', 184320, 'ป้ายหน้าคลินิก ปี 2567', '2024-04-10T08:30:00.000Z');`,
    `INSERT INTO assessment_photos (id, assessment_id, section_code, storage_key, file_name, mime_type, size_bytes, caption, created_at) VALUES ('pho_old_2567_2', 'asm_c1_2567', 'exam_room', 'fy2567/cln_paknampo/asm_c1_2567/exam_room/room1.webp', 'room1.webp', 'image/webp', 215040, 'ห้องตรวจ ปี 2567', '2024-04-10T08:31:00.000Z');`,
    `INSERT INTO assessment_photos (id, assessment_id, section_code, storage_key, file_name, mime_type, size_bytes, caption, created_at) VALUES ('pho_old_2567_3', 'asm_c4_2567', 'exterior_sign', 'fy2567/cln_buengboraphet/asm_c4_2567/exterior_sign/shopfront.webp', 'shopfront.webp', 'image/webp', 196608, 'หน้าร้านศูนย์การค้า ปี 2567', '2024-06-01T08:00:00.000Z');`,
    ''
  );

  const outDir = path.resolve(process.cwd(), 'seed');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'seed.sql');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf-8');
  console.log(`Generated ${outPath} (${lines.length} statements)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
