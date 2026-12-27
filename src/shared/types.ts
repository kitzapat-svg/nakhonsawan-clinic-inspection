export type ChecklistResultValue = 'PASS' | 'FAIL' | 'NA';

export type AssessmentStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'IN_INSPECTION'
  | 'PASS'
  | 'NEED_ACTION'
  | 'FAIL';

export type InspectionType = 'ANNUAL' | 'SPECIAL_COMPLAINT';

export type ConditionKey =
  | 'hasXray'
  | 'hasTreatmentRoom'
  | 'hasPvRoom'
  | 'hasMinorOr';

export interface CoPractitioner {
  name: string;
  licenseNo: string;
}

export const BUILDING_TYPE_OPTIONS = [
  'อาคารสถานพยาบาลโดยเฉพาะ',
  'อาคารอยู่อาศัย',
  'ห้องแถว',
  'ตึกแถว',
  'บ้านแถว',
  'บ้านแฝด',
  'ศูนย์การค้า',
  'อาคารพาณิชย์',
  'คอนโดมิเนียมที่อยู่อาศัย',
  'คอนโดมิเนียมสำนักงาน',
  'อื่น ๆ',
] as const;

export const ADDITIONAL_SERVICE_OPTIONS = [
  'ศัลยกรรม',
  'ศัลยกรรมตกแต่ง',
  'ล้างไต',
  'ทรีตเม้นท์ผิวหน้า',
  'เอ็กซเรย์',
  'แล็บเบื้องต้น',
  'ฝังเข็ม',
  'อื่น ๆ',
] as const;

export const NAKHON_SAWAN_DISTRICTS = [
  'เมืองนครสวรรค์',
  'โกรกพระ',
  'ชุมแสง',
  'หนองบัว',
  'บรรพตพิสัย',
  'เก้าเลี้ยว',
  'ตาคลี',
  'ท่าตะโก',
  'ไพศาลี',
  'พยุหะคีรี',
  'ลาดยาว',
  'ตากฟ้า',
  'แม่วงก์',
  'แม่เปิน',
  'ชุมตาบง',
] as const;

export interface Part1Data {
  // 1-6
  clinicName: string;
  businessLicenseNo: string;
  operatorLicenseNo: string;
  ownerName: string;
  operatorName: string;
  operatingHours: string;
  // 7
  coPractitioners: CoPractitioner[];
  // 8
  address: {
    houseNo: string;
    soi: string;
    road: string;
    moo: string;
    subdistrict: string;
    district: string;
    province: string;
    phone: string;
  };
  // 9
  buildingType: string;
  commercialFloors: string;
  locatedOnFloor: string;
  buildingTypeOther: string;
  // 10
  floorUsage: {
    floor1: string;
    floor2: string;
    floor3: string;
    floor4: string;
    floor5: string;
  };
  // 11
  additionalServices: string[];
  additionalServicesOther: string;
  // Explicit conditional room flags driving Part 2 smart defaults
  serviceFlags: {
    hasXray: boolean;
    hasTreatmentRoom: boolean;
    hasPvRoom: boolean;
    hasMinorOr: boolean;
    /** Kept optional for backward compatibility with older saved records */
    hasMajorOr?: boolean;
  };
  // 12
  specialEquipment: string;
}

export interface ChecklistItemDefinition {
  code: string;
  sectionCode: string;
  groupTitle?: string;
  label: string;
  defaultNoteHint?: string;
  conditionKey?: ConditionKey;
  photoCategoryCode?: string;
  sortOrder: number;
}

export interface ChecklistSectionDefinition {
  code: string;
  shortTitle: string;
  title: string;
  description?: string;
  conditionKey?: ConditionKey;
  defaultPhotoCategory?: string;
  sortOrder: number;
  items: ChecklistItemDefinition[];
}

export interface ChecklistTemplateDefinition {
  id: string;
  clinicType: string;
  version: string;
  name: string;
  sections: ChecklistSectionDefinition[];
}

export interface ChecklistResponseEntry {
  /**
   * For Clinic Operator (R2 self-assessment):
   * - 'PASS' represents "มีบริการ"
   * - 'NA' represents "ไม่มีบริการ"
   * For Officer Inspection:
   * - 'PASS' = ถูกต้อง, 'FAIL' = ไม่ถูกต้อง, 'NA' = ไม่มีบริการ
   */
  result: ChecklistResultValue;
  remark?: string;
  autoFilled?: boolean;
}

export type ChecklistResponseMap = Record<string, ChecklistResponseEntry>;

export type RiskScoreValue = 1 | 2 | 3 | 4 | 5;

export interface RiskAssessmentEntry {
  likelihoodScore: RiskScoreValue | null; // ข้อ 1: โอกาสที่จะเกิดความเสี่ยง (1-5)
  impactScore: RiskScoreValue | null; // ข้อ 2: ผลกระทบ (1-5)
  note?: string;
}

export interface RiskAssessmentData {
  self: RiskAssessmentEntry;
  officer: RiskAssessmentEntry;
}

export const EMPTY_RISK_ASSESSMENT: RiskAssessmentData = {
  self: { likelihoodScore: null, impactScore: null },
  officer: { likelihoodScore: null, impactScore: null, note: '' },
};

export interface PhotoCategoryDefinition {
  code: string;
  title: string;
  description: string;
  recommendedCount: string;
  sectionRef: string;
  conditionKeys?: ConditionKey[];
}

export interface AssessmentPhotoRecord {
  id: string;
  assessmentId: string;
  sectionCode: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string | null;
  url: string;
  createdAt: string;
}

export interface OfficerSignatures {
  officers: string[]; // up to 4 officer full names
  ownerSigner: string;
  operatorSigner: string;
  staffSigner: string;
  signedDate: string;
}

export interface AssessmentRecord {
  id: string;
  referenceCode: string;
  clinicId: string;
  templateId: string;
  fiscalYear: number;
  inspectionType: InspectionType;
  complaintReason?: string | null;
  status: AssessmentStatus;
  part1: Part1Data;
  selfResponses: ChecklistResponseMap;
  officerResponses: ChecklistResponseMap;
  riskAssessment: RiskAssessmentData;
  officerComment: string;
  correctiveActionPlan: string;
  correctiveDueDate: string | null;
  signatures: OfficerSignatures;
  submittedAt: string | null;
  inspectedAt: string | null;
  inspectedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfficerUser {
  id: string;
  username: string;
  fullName: string;
  position: string;
  role: 'admin' | 'inspector';
}

export const EMPTY_PART1_DATA: Part1Data = {
  clinicName: '',
  businessLicenseNo: '',
  operatorLicenseNo: '',
  ownerName: '',
  operatorName: '',
  operatingHours: 'จันทร์ - ศุกร์ 17.00 - 20.00 น., เสาร์ - อาทิตย์ 09.00 - 17.00 น.',
  coPractitioners: [{ name: '', licenseNo: '' }],
  address: {
    houseNo: '',
    soi: '',
    road: '',
    moo: '',
    subdistrict: '',
    district: 'เมืองนครสวรรค์',
    province: 'นครสวรรค์',
    phone: '',
  },
  buildingType: 'อาคารพาณิชย์',
  commercialFloors: '3',
  locatedOnFloor: '1',
  buildingTypeOther: '',
  floorUsage: {
    floor1: 'จุดต้อนรับ พักคอย ห้องตรวจโรค 1 ห้อง ห้องจ่ายยา และห้องน้ำ',
    floor2: '',
    floor3: '',
    floor4: '',
    floor5: '',
  },
  additionalServices: [],
  additionalServicesOther: '',
  serviceFlags: {
    hasXray: false,
    hasTreatmentRoom: false,
    hasPvRoom: false,
    hasMinorOr: false,
  },
  specialEquipment: '',
};

export const PHOTO_CATEGORIES: PhotoCategoryDefinition[] = [
  {
    code: 'exterior_sign',
    title: 'ป้ายชื่อคลินิก ด้านหน้าอาคาร และทางเข้า-ออก',
    description:
      'ภาพมุมกว้างด้านหน้าอาคาร ป้ายชื่อคลินิกสีเขียวพื้นขาว (ขนาด 40×120 ซม.) ป้ายวันเวลาเปิดทำการ และประตูทางเข้า',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 1.1–1.4, 3.1–3.4',
  },
  {
    code: 'licenses_display',
    title: 'ใบอนุญาต ป้ายแพทย์ อัตราค่าบริการ และสิทธิผู้ป่วย',
    description:
      'ใบอนุญาตประกอบกิจการ (ส.พ.7) ใบอนุญาตดำเนินการ (ส.พ.19) ส.พ.12 ป้ายชื่อ-ภาพถ่ายแพทย์ อัตราค่าบริการ และคำประกาศสิทธิผู้ป่วย',
    recommendedCount: '4-5 ภาพ',
    sectionRef: 'หมวดผู้ดำเนินการ, หมวด 3.5–3.10',
  },
  {
    code: 'waiting_toilet',
    title: 'บริเวณที่นั่งพักคอย ห้องน้ำ และป้ายห้ามสูบบุหรี่',
    description:
      'เก้าอี้พักคอยมีพนักพิง (5-10 ที่นั่ง) ห้องน้ำที่ถูกสุขลักษณะ และป้ายเครื่องหมายห้ามสูบบุหรี่',
    recommendedCount: '2-3 ภาพ',
    sectionRef: 'หมวด 1.3, 1.6, 1.12',
  },
  {
    code: 'exam_room',
    title: 'ห้องตรวจโรค อุปกรณ์ตรวจ และอ่างฟอกมือ',
    description:
      'ประตูห้องตรวจมิดชิด โต๊ะ-เตียงตรวจโรคพร้อมบันไดขึ้นเตียง หูฟัง เครื่องวัดความดัน อ่างฟอกมือไม่ใช้มือเปิด-ปิดน้ำ',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 1.5, 2, 4.2, 4.3',
  },
  {
    code: 'medical_records',
    title: 'เวชระเบียนและทะเบียนผู้ป่วย',
    description:
      'ตู้/ชั้นเก็บเวชระเบียนที่มั่นคงปลอดภัย ตัวอย่างหน้าทะเบียนผู้ป่วย และแบบฟอร์มบัตรผู้ป่วย (ปกปิดข้อมูลส่วนบุคคล)',
    recommendedCount: '2-3 ภาพ',
    sectionRef: 'หมวด 4.1',
  },
  {
    code: 'waste_infection',
    title: 'การกำจัดมูลฝอยติดเชื้อและระบบควบคุมการติดเชื้อ',
    description:
      'ถังขยะติดเชื้อสีแดง-ทั่วไปสีดำแบบเท้าเหยียบ สัญญา/ใบเสร็จกำจัดขยะติดเชื้อเดือนปัจจุบัน Autoclave และป้ายขั้นตอนทำปราศจากเชื้อ',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 1.8, 1.9',
  },
  {
    code: 'fire_safety',
    title: 'เครื่องดับเพลิงและจุดติดตั้ง',
    description: 'เครื่องดับเพลิงขนาดไม่ต่ำกว่า 10 ปอนด์ พร้อมเกจวัดความดันและจุดติดตั้งทุกชั้น',
    recommendedCount: '1-2 ภาพ',
    sectionRef: 'หมวด 1.11',
  },
  {
    code: 'pharmacy',
    title: 'ห้องยา ตู้ยา ฉลากยา และตู้เย็นวัคซีน',
    description:
      'ตู้/ชั้นเก็บยา อุปกรณ์นับเม็ดยา 2 ชุด ตัวอย่างฉลากซองยา ตู้เย็นเก็บยาพร้อมปรอทและตารางบันทึกอุณหภูมิ',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 5',
  },
  {
    code: 'emergency_kit',
    title: 'ชุดช่วยชีวิตฉุกเฉินและแผนการส่งต่อผู้ป่วย',
    description:
      'กล่องยาฉุกเฉิน (Adrenaline, Steroid, CPM, 50% Glucose) Ambubag ถังออกซิเจน เสาแขวนน้ำเกลือ และแผนส่งต่อ/เบอร์ฉุกเฉิน',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 6',
  },
  {
    code: 'xray_room',
    title: 'ห้องเอกซเรย์และความปลอดภัยทางรังสี',
    description:
      'ห้องเอกซเรย์ ป้ายสัญลักษณ์เขตรังสี ป้ายเตือนหญิงตั้งครรภ์ เสื้อตะกั่ว ฉากกั้นรังสี และใบอนุญาต ปส.',
    recommendedCount: '2-3 ภาพ',
    sectionRef: 'หมวด 1.10',
    conditionKeys: ['hasXray'],
  },
  {
    code: 'treatment_pv',
    title: 'ห้องบำบัดรักษา (Treatment) / ห้องตรวจภายใน (PV)',
    description:
      'เตียงให้การรักษา อุปกรณ์ทำแผล-ฉีดยา เตียงตรวจภายใน ไฟส่องตรวจ และผ้าคลุมตัวผู้ป่วย',
    recommendedCount: '2-3 ภาพ',
    sectionRef: 'หมวด 7–8',
    conditionKeys: ['hasTreatmentRoom', 'hasPvRoom'],
  },
  {
    code: 'or_room',
    title: 'ห้องผ่าตัดเล็ก และอุปกรณ์ช่วยชีวิตในห้องผ่าตัด',
    description:
      'พื้นที่ห้องผ่าตัดเล็ก เตียงและโคมไฟผ่าตัด Autoclave ตู้เก็บเครื่องมือปราศจากเชื้อ และเครื่องกระตุกหัวใจ (Defibrilator)',
    recommendedCount: '3-4 ภาพ',
    sectionRef: 'หมวด 9 & ข้อ 6.1(14)',
    conditionKeys: ['hasMinorOr'],
  },
];
