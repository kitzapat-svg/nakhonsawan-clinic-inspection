import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';
import { createD1Db } from './db';
import { OfficerRepository } from './repositories/officer.repository';
import { TemplateRepository } from './repositories/template.repository';
import { ClinicRepository } from './repositories/clinic.repository';
import { AssessmentRepository } from './repositories/assessment.repository';
import { RateLimitRepository } from './repositories/rate-limit.repository';
import {
  AUTH_COOKIE_NAME,
  buildAuthCookieHeader,
  buildClearAuthCookieHeader,
  signOfficerJwt,
  verifyOfficerJwt,
  verifyPassword,
} from './services/auth';
import {
  buildPhotoStorageKey,
  createStorageService,
  type StorageService,
} from './services/storage';
import { RetentionService } from './services/retention';
import {
  EMPTY_RISK_ASSESSMENT,
  type AssessmentPhotoRecord,
  type AssessmentRecord,
  type ChecklistResponseMap,
  type OfficerSignatures,
  type OfficerUser,
  type Part1Data,
  type RiskAssessmentData,
  type RiskAssessmentEntry,
} from '../shared/types';
import { computeRiskSummary } from '../shared/risk-assessment';

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  JWT_SECRET: string;
  CURRENT_FISCAL_YEAR: string;
  APP_ENV?: string;
  // Backblaze B2 (S3-compatible) / On-Premise MinIO settings
  B2_ENDPOINT?: string;
  B2_REGION?: string;
  B2_BUCKET_NAME?: string;
  B2_KEY_ID?: string;
  B2_APPLICATION_KEY?: string;
}

type Variables = {
  officer: OfficerUser;
};

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

function getCurrentFiscalYear(env: Env): number {
  const parsed = parseInt(env.CURRENT_FISCAL_YEAR || '2569', 10);
  return Number.isFinite(parsed) ? parsed : 2569;
}

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

function parseRiskAssessment(jsonStr?: string | null): RiskAssessmentData {
  try {
    const parsed = JSON.parse(jsonStr || '{}') as Partial<RiskAssessmentData>;
    return {
      self: {
        likelihoodScore: parsed.self?.likelihoodScore ?? null,
        impactScore: parsed.self?.impactScore ?? null,
        note: parsed.self?.note,
      },
      officer: {
        likelihoodScore: parsed.officer?.likelihoodScore ?? null,
        impactScore: parsed.officer?.impactScore ?? null,
        note: parsed.officer?.note ?? '',
      },
    };
  } catch {
    return { ...EMPTY_RISK_ASSESSMENT };
  }
}

function serializeAssessment(row: typeof import('./db/schema').assessments.$inferSelect): AssessmentRecord {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    clinicId: row.clinicId,
    templateId: row.templateId,
    fiscalYear: row.fiscalYear,
    inspectionType: row.inspectionType,
    complaintReason: row.complaintReason,
    status: row.status,
    part1: JSON.parse(row.part1Json) as Part1Data,
    selfResponses: JSON.parse(row.selfResponsesJson || '{}') as ChecklistResponseMap,
    officerResponses: JSON.parse(row.officerResponsesJson || '{}') as ChecklistResponseMap,
    riskAssessment: parseRiskAssessment(row.riskAssessmentJson),
    officerComment: row.officerComment,
    correctiveActionPlan: row.correctiveActionPlan,
    correctiveDueDate: row.correctiveDueDate,
    signatures: JSON.parse(row.signaturesJson || '{}') as OfficerSignatures,
    submittedAt: row.submittedAt,
    inspectedAt: row.inspectedAt,
    inspectedByName: row.inspectedByName,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function serializePhoto(
  row: typeof import('./db/schema').assessmentPhotos.$inferSelect,
  storage: StorageService
): Promise<AssessmentPhotoRecord> {
  const signedUrl = await storage.getSignedUrl(row.storageKey, 3600);
  return {
    id: row.id,
    assessmentId: row.assessmentId,
    sectionCode: row.sectionCode,
    storageKey: row.storageKey,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    caption: row.caption,
    url: signedUrl,
    createdAt: row.createdAt,
  };
}

async function serializePhotos(
  rows: Array<typeof import('./db/schema').assessmentPhotos.$inferSelect>,
  storage: StorageService
): Promise<AssessmentPhotoRecord[]> {
  return Promise.all(rows.map((row) => serializePhoto(row, storage)));
}

// ---------- Health & Public Config ----------
app.get('/api/health', (c) => {
  const storage = createStorageService(c.env);
  return c.json({
    ok: true,
    service: 'nakhonsawan-clinic-inspection',
    storageProvider: storage.providerName,
    fiscalYear: getCurrentFiscalYear(c.env),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/templates/:clinicType', async (c) => {
  const db = createD1Db(c.env.DB);
  const templateRepo = new TemplateRepository(db);
  const template = await templateRepo.getActiveTemplate(c.req.param('clinicType') || 'medical_clinic');
  return c.json({
    template,
    currentFiscalYear: getCurrentFiscalYear(c.env),
  });
});

// ---------- Public Clinic Operator Workflows ----------

const lookupSchema = z.object({
  businessLicenseNo: z.string().min(3, 'กรุณากรอกเลขใบอนุญาตประกอบกิจการ'),
  operatorLicenseNo: z.string().min(3, 'กรุณากรอกเลขใบอนุญาตดำเนินการ'),
  phone: z.string().min(8, 'กรุณากรอกเบอร์โทรศัพท์ที่ใช้ในการประเมินครั้งแรก'),
});

app.post('/api/clinics/lookup', async (c) => {
  const db = createD1Db(c.env.DB);
  const rateRepo = new RateLimitRepository(db);
  const ip = getClientIp(c.req.raw);

  // Rate limit: max 10 lookup attempts per IP per 15 minutes
  const rl = await rateRepo.checkAndIncrement(`lookup:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    const retryAfterSec = Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000));
    return c.json(
      {
        error: 'มีการค้นหาข้อมูลบ่อยเกินกำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        retryAfterSec,
      },
      429
    );
  }

  const body = await c.req.json().catch(() => null);
  const parsed = lookupSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'ข้อมูลไม่ครบถ้วน' }, 400);
  }

  const clinicRepo = new ClinicRepository(db);
  const clinic = await clinicRepo.lookupReturningClinic(parsed.data);

  if (!clinic) {
    return c.json(
      {
        error:
          'ไม่พบข้อมูลคลินิกที่ตรงกับเลขใบอนุญาตทั้ง 2 ฉบับและเบอร์โทรศัพท์ กรุณาตรวจสอบข้อมูลอีกครั้ง หรือเลือก "ผู้ขอใหม่ / ประเมินครั้งแรก"',
        remainingAttempts: rl.remaining,
      },
      404
    );
  }

  const assessmentRepo = new AssessmentRepository(db);
  const history = await assessmentRepo.listForClinic(clinic.id);
  const currentFy = getCurrentFiscalYear(c.env);
  const existingCurrentDraft = history.find(
    (a) => a.fiscalYear === currentFy && a.inspectionType === 'ANNUAL' && a.status === 'DRAFT'
  );
  const latestPrevious = history.find((a) => a.fiscalYear < currentFy);

  return c.json({
    clinic: {
      id: clinic.id,
      clinicName: clinic.clinicName,
      businessLicenseNo: clinic.businessLicenseNo,
      operatorLicenseNo: clinic.operatorLicenseNo,
      district: clinic.district,
      province: clinic.province,
      part1: JSON.parse(clinic.latestPart1Json) as Part1Data,
      updatedAt: clinic.updatedAt,
    },
    currentFiscalYear: currentFy,
    existingDraftId: existingCurrentDraft?.id ?? null,
    previousSummary: latestPrevious
      ? {
          fiscalYear: latestPrevious.fiscalYear,
          status: latestPrevious.status,
          inspectedAt: latestPrevious.inspectedAt,
          referenceCode: latestPrevious.referenceCode,
        }
      : null,
  });
});

// Create or initialize an assessment draft (for new or returning clinic)
app.post('/api/assessments/draft', async (c) => {
  const db = createD1Db(c.env.DB);
  const body = (await c.req.json().catch(() => null)) as {
    clinicId?: string;
    part1?: Part1Data;
    selfResponses?: ChecklistResponseMap;
    selfRisk?: RiskAssessmentEntry;
  } | null;

  if (!body?.part1?.clinicName || !body.part1.businessLicenseNo || !body.part1.operatorLicenseNo) {
    return c.json(
      { error: 'กรุณากรอกชื่อคลินิก เลขใบอนุญาตประกอบกิจการ และเลขใบอนุญาตดำเนินการให้ครบถ้วน' },
      400
    );
  }

  const clinicRepo = new ClinicRepository(db);
  const templateRepo = new TemplateRepository(db);
  const assessmentRepo = new AssessmentRepository(db);

  const clinic = await clinicRepo.upsertFromPart1(body.part1, body.clinicId);
  const template = await templateRepo.getActiveTemplate('medical_clinic');
  const fiscalYear = getCurrentFiscalYear(c.env);

  const assessment = await assessmentRepo.create({
    clinicId: clinic.id,
    templateId: template.id,
    fiscalYear,
    inspectionType: 'ANNUAL',
    status: 'DRAFT',
    part1: body.part1,
    selfResponses: body.selfResponses ?? {},
    riskAssessment: body.selfRisk
      ? { self: body.selfRisk, officer: { likelihoodScore: null, impactScore: null, note: '' } }
      : EMPTY_RISK_ASSESSMENT,
  });

  return c.json({
    assessment: serializeAssessment(assessment),
    clinicId: clinic.id,
  });
});

// Get assessment details for resuming self-assessment
app.get('/api/assessments/:id', async (c) => {
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const assessmentRepo = new AssessmentRepository(db);
  const templateRepo = new TemplateRepository(db);

  const row = await assessmentRepo.findById(c.req.param('id'));
  if (!row) return c.json({ error: 'ไม่พบแบบประเมินที่ระบุ' }, 404);

  const photos = await assessmentRepo.listPhotos(row.id);
  const template =
    (await templateRepo.findById(row.templateId)) ??
    (await templateRepo.getActiveTemplate('medical_clinic'));

  return c.json({
    assessment: serializeAssessment(row),
    photos: await serializePhotos(photos, storage),
    template,
  });
});

// Save or submit self-assessment (Part 1 + Part 2 + Part 3 Risk)
app.put('/api/assessments/:id/self', async (c) => {
  const db = createD1Db(c.env.DB);
  const assessmentRepo = new AssessmentRepository(db);
  const clinicRepo = new ClinicRepository(db);

  const id = c.req.param('id');
  const existing = await assessmentRepo.findById(id);
  if (!existing) return c.json({ error: 'ไม่พบแบบประเมินที่ระบุ' }, 404);

  const body = (await c.req.json().catch(() => null)) as {
    part1?: Part1Data;
    selfResponses?: ChecklistResponseMap;
    selfRisk?: RiskAssessmentEntry;
    submit?: boolean;
  } | null;

  if (!body) return c.json({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);

  if (body.part1) {
    await clinicRepo.upsertFromPart1(body.part1, existing.clinicId);
  }

  const nextStatus = body.submit ? 'SUBMITTED' : existing.status;
  const submittedAt = body.submit ? new Date().toISOString() : existing.submittedAt;

  const updated = await assessmentRepo.updateSelfAssessment(id, {
    part1: body.part1,
    selfResponses: body.selfResponses,
    selfRisk: body.selfRisk,
    status: nextStatus,
    submittedAt,
  });

  return c.json({
    assessment: serializeAssessment(updated!),
  });
});

// ---------- Photo Upload / Presigned URL / Delete (Backblaze B2 via StorageService) ----------
app.post('/api/photos/upload', async (c) => {
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const assessmentRepo = new AssessmentRepository(db);

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'ไม่สามารถอ่านไฟล์อัปโหลดได้' }, 400);

  const file = formData.get('file');
  const assessmentId = String(formData.get('assessmentId') || '');
  const sectionCode = String(formData.get('sectionCode') || 'general');
  const caption = formData.get('caption') ? String(formData.get('caption')) : null;

  if (!(file instanceof File)) {
    return c.json({ error: 'ไม่พบไฟล์รูปภาพ' }, 400);
  }
  if (!assessmentId) {
    return c.json({ error: 'กรุณาระบุ assessmentId' }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: 'ขนาดไฟล์เกิน 5 MB กรุณาบีบอัดรูปภาพก่อนอัปโหลด' }, 400);
  }

  const assessment = await assessmentRepo.findById(assessmentId);
  if (!assessment) {
    return c.json({ error: 'ไม่พบแบบประเมินสำหรับแนบภาพถ่าย' }, 404);
  }

  const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg';
  const storageKey = buildPhotoStorageKey({
    fiscalYear: assessment.fiscalYear,
    clinicId: assessment.clinicId,
    assessmentId: assessment.id,
    sectionCode,
    extension: ext,
  });

  const arrayBuffer = await file.arrayBuffer();
  const uploaded = await storage.upload({
    key: storageKey,
    body: arrayBuffer,
    contentType: file.type || 'image/webp',
    customMetadata: {
      assessmentId: assessment.id,
      sectionCode,
      fiscalYear: String(assessment.fiscalYear),
    },
  });

  const saved = await assessmentRepo.addPhoto({
    assessmentId: assessment.id,
    sectionCode,
    storageKey: uploaded.key,
    fileName: file.name || `photo.${ext}`,
    mimeType: file.type || 'image/webp',
    sizeBytes: uploaded.size,
    caption,
  });

  return c.json({ photo: await serializePhoto(saved, storage) }, 201);
});

app.get('/api/photos/file/*', async (c) => {
  const storage = createStorageService(c.env);
  const rawKey = c.req.path.replace(/^\/api\/photos\/file\//, '');
  const key = decodeURIComponent(rawKey);
  if (!key || key.includes('..')) {
    return c.json({ error: 'Invalid photo key' }, 400);
  }

  const obj = await storage.getStream(key);
  if (!obj) {
    return c.json({ error: 'Photo not found' }, 404);
  }

  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
});

app.delete('/api/photos/:photoId', async (c) => {
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const assessmentRepo = new AssessmentRepository(db);

  const photo = await assessmentRepo.findPhotoById(c.req.param('photoId'));
  if (!photo) return c.json({ error: 'ไม่พบภาพถ่าย' }, 404);

  await storage.delete(photo.storageKey);
  await assessmentRepo.deletePhoto(photo.id);
  return c.json({ deleted: true, id: photo.id });
});

// ---------- Officer Authentication (JWT in HttpOnly Cookie) ----------

const loginSchema = z.object({
  username: z.string().min(1, 'กรุณากรอกชื่อผู้ใช้'),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน'),
});

app.post('/api/auth/login', async (c) => {
  const db = createD1Db(c.env.DB);
  const rateRepo = new RateLimitRepository(db);
  const ip = getClientIp(c.req.raw);

  const rl = await rateRepo.checkAndIncrement(`login:${ip}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return c.json({ error: 'เข้าสู่ระบบผิดพลาดหลายครั้ง กรุณารอ 15 นาที' }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || 'ข้อมูลไม่ครบถ้วน' }, 400);
  }

  const officerRepo = new OfficerRepository(db);
  const officer = await officerRepo.findByUsername(parsed.data.username);
  if (!officer || !officer.isActive) {
    return c.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, 401);
  }

  const ok = await verifyPassword(parsed.data.password, officer.passwordHash);
  if (!ok) {
    return c.json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, 401);
  }

  const user: OfficerUser = {
    id: officer.id,
    username: officer.username,
    fullName: officer.fullName,
    position: officer.position,
    role: officer.role,
  };

  const token = await signOfficerJwt(user, c.env.JWT_SECRET);
  const isSecure = new URL(c.req.url).protocol === 'https:';
  c.header('Set-Cookie', buildAuthCookieHeader(token, isSecure));

  return c.json({ officer: user });
});

app.post('/api/auth/logout', (c) => {
  const isSecure = new URL(c.req.url).protocol === 'https:';
  c.header('Set-Cookie', buildClearAuthCookieHeader(isSecure));
  return c.json({ ok: true });
});

app.get('/api/auth/me', async (c) => {
  const token = getCookie(c, AUTH_COOKIE_NAME);
  if (!token) return c.json({ officer: null }, 200);
  const user = await verifyOfficerJwt(token, c.env.JWT_SECRET);
  return c.json({ officer: user }, 200);
});

// ---------- Officer Protected Routes ----------
app.use('/api/officer/*', async (c, next) => {
  const token = getCookie(c, AUTH_COOKIE_NAME);
  if (!token) {
    return c.json({ error: 'กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนดำเนินการ' }, 401);
  }
  const officer = await verifyOfficerJwt(token, c.env.JWT_SECRET);
  if (!officer) {
    return c.json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' }, 401);
  }
  c.set('officer', officer);
  await next();
});

app.get('/api/officer/dashboard', async (c) => {
  const db = createD1Db(c.env.DB);
  const assessmentRepo = new AssessmentRepository(db);
  const clinicRepo = new ClinicRepository(db);
  const officerRepo = new OfficerRepository(db);

  const currentFiscalYear = getCurrentFiscalYear(c.env);
  const fyParam = c.req.query('fiscalYear');
  const fiscalYear = fyParam && fyParam !== 'all' ? parseInt(fyParam, 10) : undefined;

  const [rows, allClinics, officersList] = await Promise.all([
    assessmentRepo.listDashboard({ fiscalYear }),
    clinicRepo.listAll(),
    officerRepo.listActive(),
  ]);

  const items = rows.map(({ assessment, clinic, photoCount }) => {
    const selfMap = JSON.parse(assessment.selfResponsesJson || '{}') as ChecklistResponseMap;
    const offMap = JSON.parse(assessment.officerResponsesJson || '{}') as ChecklistResponseMap;
    const riskData = parseRiskAssessment(assessment.riskAssessmentJson);
    const officerRiskSummary = computeRiskSummary(riskData.officer);
    const selfRiskSummary = computeRiskSummary(riskData.self);
    const effectiveRisk = officerRiskSummary ?? selfRiskSummary;
    const selfFailCount = Object.values(selfMap).filter((v) => v.result === 'FAIL').length;
    const officerFailCount = Object.values(offMap).filter((v) => v.result === 'FAIL').length;

    return {
      id: assessment.id,
      referenceCode: assessment.referenceCode,
      clinicId: clinic.id,
      clinicName: clinic.clinicName,
      businessLicenseNo: clinic.businessLicenseNo,
      operatorLicenseNo: clinic.operatorLicenseNo,
      operatorName: clinic.operatorName,
      district: clinic.district,
      fiscalYear: assessment.fiscalYear,
      inspectionType: assessment.inspectionType,
      complaintReason: assessment.complaintReason,
      status: assessment.status,
      photoCount,
      selfFailCount,
      officerFailCount,
      riskScore: effectiveRisk?.score ?? null,
      riskSource: officerRiskSummary ? 'officer' : selfRiskSummary ? 'self' : null,
      riskShortAction: effectiveRisk?.band.shortAction ?? null,
      submittedAt: assessment.submittedAt,
      inspectedAt: assessment.inspectedAt,
      inspectedByName: assessment.inspectedByName,
      updatedAt: assessment.updatedAt,
    };
  });

  const currentYearItems = items.filter((i) => i.fiscalYear === currentFiscalYear);

  return c.json({
    currentFiscalYear,
    stats: {
      totalClinics: allClinics.length,
      pendingReview: currentYearItems.filter(
        (i) => i.inspectionType === 'ANNUAL' && i.status === 'SUBMITTED'
      ).length,
      annualActiveOrDone: currentYearItems.filter(
        (i) => i.inspectionType === 'ANNUAL' && i.status !== 'DRAFT'
      ).length,
      specialComplaints: currentYearItems.filter((i) => i.inspectionType === 'SPECIAL_COMPLAINT')
        .length,
      needAction: currentYearItems.filter(
        (i) => i.status === 'NEED_ACTION' || i.status === 'FAIL'
      ).length,
    },
    assessments: items,
    clinics: allClinics.map((cl) => ({
      id: cl.id,
      clinicName: cl.clinicName,
      businessLicenseNo: cl.businessLicenseNo,
      operatorLicenseNo: cl.operatorLicenseNo,
      district: cl.district,
      operatorName: cl.operatorName,
    })),
    officers: officersList,
  });
});

app.get('/api/officer/assessments/:id', async (c) => {
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const assessmentRepo = new AssessmentRepository(db);
  const clinicRepo = new ClinicRepository(db);
  const templateRepo = new TemplateRepository(db);

  const row = await assessmentRepo.findById(c.req.param('id'));
  if (!row) return c.json({ error: 'ไม่พบบันทึกการตรวจที่ระบุ' }, 404);

  const [clinic, photos, template, prevRow] = await Promise.all([
    clinicRepo.findById(row.clinicId),
    assessmentRepo.listPhotos(row.id),
    templateRepo.findById(row.templateId),
    assessmentRepo.findPreviousFiscalYearAssessment(row.clinicId, row.fiscalYear),
  ]);

  const resolvedTemplate = template ?? (await templateRepo.getActiveTemplate('medical_clinic'));

  return c.json({
    assessment: serializeAssessment(row),
    previousAssessment: prevRow ? serializeAssessment(prevRow) : null,
    clinic: clinic
      ? {
          id: clinic.id,
          clinicName: clinic.clinicName,
          businessLicenseNo: clinic.businessLicenseNo,
          operatorLicenseNo: clinic.operatorLicenseNo,
          district: clinic.district,
          province: clinic.province,
        }
      : null,
    photos: await serializePhotos(photos, storage),
    template: resolvedTemplate,
  });
});

app.put('/api/officer/assessments/:id', async (c) => {
  const db = createD1Db(c.env.DB);
  const assessmentRepo = new AssessmentRepository(db);
  const clinicRepo = new ClinicRepository(db);
  const officer = c.get('officer');

  const id = c.req.param('id');
  const existing = await assessmentRepo.findById(id);
  if (!existing) return c.json({ error: 'ไม่พบบันทึกการตรวจที่ระบุ' }, 404);

  const body = (await c.req.json().catch(() => null)) as {
    part1?: Part1Data;
    officerResponses: ChecklistResponseMap;
    officerRisk?: RiskAssessmentEntry;
    officerComment: string;
    correctiveActionPlan: string;
    correctiveDueDate: string | null;
    signatures: OfficerSignatures;
    status: 'IN_INSPECTION' | 'PASS' | 'NEED_ACTION' | 'FAIL';
    finalize?: boolean;
  } | null;

  if (!body || !body.officerResponses) {
    return c.json({ error: 'ข้อมูลผลการตรวจไม่ครบถ้วน' }, 400);
  }

  if (body.part1) {
    await clinicRepo.upsertFromPart1(body.part1, existing.clinicId);
  }

  const updated = await assessmentRepo.updateOfficerInspection(id, {
    part1: body.part1,
    officerResponses: body.officerResponses,
    officerRisk: body.officerRisk,
    officerComment: body.officerComment ?? '',
    correctiveActionPlan: body.correctiveActionPlan ?? '',
    correctiveDueDate: body.correctiveDueDate || null,
    signatures: body.signatures ?? {
      officers: [officer.fullName, '', '', ''],
      ownerSigner: '',
      operatorSigner: '',
      staffSigner: '',
      signedDate: '',
    },
    status: body.status,
    inspectedById: officer.id,
    inspectedByName: officer.fullName,
    finalize: body.finalize,
  });

  return c.json({ assessment: serializeAssessment(updated!) });
});

app.post('/api/officer/assessments/special', async (c) => {
  const db = createD1Db(c.env.DB);
  const clinicRepo = new ClinicRepository(db);
  const templateRepo = new TemplateRepository(db);
  const assessmentRepo = new AssessmentRepository(db);

  const body = (await c.req.json().catch(() => null)) as {
    clinicId?: string;
    inspectionType?: 'ANNUAL' | 'SPECIAL_COMPLAINT';
    complaintReason?: string;
  } | null;

  if (!body?.clinicId) {
    return c.json({ error: 'กรุณาเลือกคลินิก' }, 400);
  }

  const clinic = await clinicRepo.findById(body.clinicId);
  if (!clinic) return c.json({ error: 'ไม่พบข้อมูลคลินิก' }, 404);

  const template = await templateRepo.getActiveTemplate('medical_clinic');
  const fiscalYear = getCurrentFiscalYear(c.env);
  const part1 = JSON.parse(clinic.latestPart1Json) as Part1Data;

  const created = await assessmentRepo.create({
    clinicId: clinic.id,
    templateId: template.id,
    fiscalYear,
    inspectionType: body.inspectionType ?? 'SPECIAL_COMPLAINT',
    complaintReason: body.complaintReason?.trim() || null,
    status: 'IN_INSPECTION',
    part1,
  });

  return c.json({ assessment: serializeAssessment(created) }, 201);
});

// ---------- Admin 2-Year Data Retention Endpoints ----------
app.get('/api/officer/retention/preview', async (c) => {
  const officer = c.get('officer');
  if (officer.role !== 'admin') {
    return c.json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' }, 403);
  }
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const service = new RetentionService(db, storage);
  const currentFiscalYear = getCurrentFiscalYear(c.env);

  const [preview, logs] = await Promise.all([
    service.preview(currentFiscalYear),
    service.listLogs(),
  ]);

  return c.json({ preview, logs });
});

app.post('/api/officer/retention/purge', async (c) => {
  const officer = c.get('officer');
  if (officer.role !== 'admin') {
    return c.json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น' }, 403);
  }
  const db = createD1Db(c.env.DB);
  const storage = createStorageService(c.env);
  const service = new RetentionService(db, storage);
  const currentFiscalYear = getCurrentFiscalYear(c.env);

  const result = await service.purge(currentFiscalYear, officer.username);
  const logs = await service.listLogs();
  return c.json({ result, logs });
});

// Fallback for non-API paths when ASSETS binding is present
app.all('*', async (c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'API route not found' }, 404);
  }
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Not Found', 404);
});

export default {
  fetch: app.fetch,
  /**
   * Cloudflare Cron Trigger handler (configured in wrangler.jsonc: Oct 1 annually).
   * Automatically purges assessments and Backblaze B2 photos older than 2 fiscal years while
   * preserving master `clinics` records.
   */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const db = createD1Db(env.DB);
    const storage = createStorageService(env);
    const service = new RetentionService(db, storage);
    const currentFiscalYear = getCurrentFiscalYear(env);
    ctx.waitUntil(service.purge(currentFiscalYear, 'cron'));
  },
};
