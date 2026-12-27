import { and, desc, eq, lt } from 'drizzle-orm';
import type { AppDb } from '../db';
import { assessmentPhotos, assessments, clinics } from '../db/schema';
import {
  EMPTY_RISK_ASSESSMENT,
  type AssessmentStatus,
  type ChecklistResponseMap,
  type InspectionType,
  type OfficerSignatures,
  type Part1Data,
  type RiskAssessmentData,
  type RiskAssessmentEntry,
} from '../../shared/types';

export class AssessmentRepository {
  constructor(private readonly db: AppDb) {}

  async findById(id: string) {
    const rows = await this.db
      .select()
      .from(assessments)
      .where(eq(assessments.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findByReferenceCode(referenceCode: string) {
    const rows = await this.db
      .select()
      .from(assessments)
      .where(eq(assessments.referenceCode, referenceCode.trim().toUpperCase()))
      .limit(1);
    return rows[0] ?? null;
  }

  async create(params: {
    clinicId: string;
    templateId: string;
    fiscalYear: number;
    inspectionType?: InspectionType;
    complaintReason?: string | null;
    status?: AssessmentStatus;
    part1: Part1Data;
    selfResponses?: ChecklistResponseMap;
    officerResponses?: ChecklistResponseMap;
    riskAssessment?: RiskAssessmentData;
    submittedAt?: string | null;
  }) {
    const now = new Date().toISOString();
    const id = `asm_${crypto.randomUUID().slice(0, 12)}`;
    const prefix = params.inspectionType === 'SPECIAL_COMPLAINT' ? 'SP' : 'NS';
    const referenceCode = `${prefix}${params.fiscalYear}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    await this.db.insert(assessments).values({
      id,
      referenceCode,
      clinicId: params.clinicId,
      templateId: params.templateId,
      fiscalYear: params.fiscalYear,
      inspectionType: params.inspectionType ?? 'ANNUAL',
      complaintReason: params.complaintReason ?? null,
      status: params.status ?? 'DRAFT',
      part1Json: JSON.stringify(params.part1),
      selfResponsesJson: JSON.stringify(params.selfResponses ?? {}),
      officerResponsesJson: JSON.stringify(params.officerResponses ?? {}),
      riskAssessmentJson: JSON.stringify(params.riskAssessment ?? EMPTY_RISK_ASSESSMENT),
      officerComment: '',
      correctiveActionPlan: '',
      correctiveDueDate: null,
      signaturesJson: JSON.stringify({
        officers: ['', '', '', ''],
        ownerSigner: params.part1.ownerName || '',
        operatorSigner: params.part1.operatorName || '',
        staffSigner: '',
        signedDate: '',
      }),
      submittedAt: params.submittedAt ?? null,
      inspectedAt: null,
      inspectedById: null,
      inspectedByName: null,
      createdAt: now,
      updatedAt: now,
    });

    return (await this.findById(id))!;
  }

  async updateSelfAssessment(
    id: string,
    params: {
      part1?: Part1Data;
      selfResponses?: ChecklistResponseMap;
      selfRisk?: RiskAssessmentEntry;
      status?: AssessmentStatus;
      submittedAt?: string | null;
    }
  ) {
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { updatedAt: now };
    if (params.part1 !== undefined) patch.part1Json = JSON.stringify(params.part1);
    if (params.selfResponses !== undefined) patch.selfResponsesJson = JSON.stringify(params.selfResponses);
    if (params.selfRisk !== undefined) {
      const existing = await this.findById(id);
      const currentRisk: RiskAssessmentData = existing?.riskAssessmentJson
        ? { ...EMPTY_RISK_ASSESSMENT, ...JSON.parse(existing.riskAssessmentJson) }
        : { ...EMPTY_RISK_ASSESSMENT };
      patch.riskAssessmentJson = JSON.stringify({
        ...currentRisk,
        self: params.selfRisk,
      });
    }
    if (params.status !== undefined) patch.status = params.status;
    if (params.submittedAt !== undefined) patch.submittedAt = params.submittedAt;

    await this.db.update(assessments).set(patch).where(eq(assessments.id, id));
    return this.findById(id);
  }

  async updateOfficerInspection(
    id: string,
    params: {
      part1?: Part1Data;
      officerResponses: ChecklistResponseMap;
      officerRisk?: RiskAssessmentEntry;
      officerComment: string;
      correctiveActionPlan: string;
      correctiveDueDate: string | null;
      signatures: OfficerSignatures;
      status: AssessmentStatus;
      inspectedById: string;
      inspectedByName: string;
      finalize?: boolean;
    }
  ) {
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {
      officerResponsesJson: JSON.stringify(params.officerResponses),
      officerComment: params.officerComment,
      correctiveActionPlan: params.correctiveActionPlan,
      correctiveDueDate: params.correctiveDueDate,
      signaturesJson: JSON.stringify(params.signatures),
      status: params.status,
      inspectedById: params.inspectedById,
      inspectedByName: params.inspectedByName,
      updatedAt: now,
    };
    if (params.officerRisk !== undefined) {
      const existing = await this.findById(id);
      const currentRisk: RiskAssessmentData = existing?.riskAssessmentJson
        ? { ...EMPTY_RISK_ASSESSMENT, ...JSON.parse(existing.riskAssessmentJson) }
        : { ...EMPTY_RISK_ASSESSMENT };
      patch.riskAssessmentJson = JSON.stringify({
        ...currentRisk,
        officer: params.officerRisk,
      });
    }
    if (params.part1) {
      patch.part1Json = JSON.stringify(params.part1);
    }
    if (params.finalize) {
      patch.inspectedAt = now;
    }

    await this.db.update(assessments).set(patch).where(eq(assessments.id, id));
    return this.findById(id);
  }

  /**
   * Finds the most recent prior fiscal year assessment for a clinic (for YoY comparison).
   */
  async findPreviousFiscalYearAssessment(clinicId: string, currentFiscalYear: number) {
    const rows = await this.db
      .select()
      .from(assessments)
      .where(
        and(
          eq(assessments.clinicId, clinicId),
          lt(assessments.fiscalYear, currentFiscalYear)
        )
      )
      .orderBy(desc(assessments.fiscalYear), desc(assessments.inspectedAt))
      .limit(1);
    return rows[0] ?? null;
  }

  async listForClinic(clinicId: string) {
    return this.db
      .select()
      .from(assessments)
      .where(eq(assessments.clinicId, clinicId))
      .orderBy(desc(assessments.fiscalYear), desc(assessments.createdAt));
  }

  async listDashboard(filters?: {
    fiscalYear?: number;
    inspectionType?: InspectionType;
    status?: AssessmentStatus;
  }) {
    const rows = await this.db
      .select({
        assessment: assessments,
        clinic: clinics,
      })
      .from(assessments)
      .innerJoin(clinics, eq(assessments.clinicId, clinics.id))
      .orderBy(desc(assessments.updatedAt));

    const allPhotos = await this.db
      .select({
        assessmentId: assessmentPhotos.assessmentId,
      })
      .from(assessmentPhotos);

    const photoCounts = new Map<string, number>();
    for (const p of allPhotos) {
      photoCounts.set(p.assessmentId, (photoCounts.get(p.assessmentId) ?? 0) + 1);
    }

    return rows
      .filter(({ assessment }) => {
        if (filters?.fiscalYear && assessment.fiscalYear !== filters.fiscalYear) return false;
        if (filters?.inspectionType && assessment.inspectionType !== filters.inspectionType) return false;
        if (filters?.status && assessment.status !== filters.status) return false;
        return true;
      })
      .map(({ assessment, clinic }) => ({
        assessment,
        clinic,
        photoCount: photoCounts.get(assessment.id) ?? 0,
      }));
  }

  async listPhotos(assessmentId: string) {
    return this.db
      .select()
      .from(assessmentPhotos)
      .where(eq(assessmentPhotos.assessmentId, assessmentId))
      .orderBy(desc(assessmentPhotos.createdAt));
  }

  async addPhoto(params: {
    assessmentId: string;
    sectionCode: string;
    storageKey: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    caption?: string | null;
  }) {
    const id = `pho_${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();
    await this.db.insert(assessmentPhotos).values({
      id,
      assessmentId: params.assessmentId,
      sectionCode: params.sectionCode,
      storageKey: params.storageKey,
      fileName: params.fileName,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      caption: params.caption ?? null,
      createdAt: now,
    });
    const rows = await this.db
      .select()
      .from(assessmentPhotos)
      .where(eq(assessmentPhotos.id, id))
      .limit(1);
    return rows[0]!;
  }

  async findPhotoById(photoId: string) {
    const rows = await this.db
      .select()
      .from(assessmentPhotos)
      .where(eq(assessmentPhotos.id, photoId))
      .limit(1);
    return rows[0] ?? null;
  }

  async deletePhoto(photoId: string) {
    await this.db.delete(assessmentPhotos).where(eq(assessmentPhotos.id, photoId));
  }
}
