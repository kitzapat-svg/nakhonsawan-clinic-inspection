import { desc, eq, inArray, lte, sql } from 'drizzle-orm';
import type { AppDb } from '../db';
import { assessmentPhotos, assessments, clinics, retentionLogs } from '../db/schema';

export class RetentionRepository {
  constructor(private readonly db: AppDb) {}

  async getPurgeCandidates(cutoffFiscalYear: number) {
    const oldAssessments = await this.db
      .select({
        id: assessments.id,
        referenceCode: assessments.referenceCode,
        fiscalYear: assessments.fiscalYear,
        clinicId: assessments.clinicId,
        clinicName: clinics.clinicName,
      })
      .from(assessments)
      .innerJoin(clinics, eq(assessments.clinicId, clinics.id))
      .where(lte(assessments.fiscalYear, cutoffFiscalYear));

    const assessmentIds = oldAssessments.map((a) => a.id);

    const oldPhotos =
      assessmentIds.length > 0
        ? await this.db
            .select()
            .from(assessmentPhotos)
            .where(inArray(assessmentPhotos.assessmentId, assessmentIds))
        : [];

    const photoCountByAssessment = new Map<string, number>();
    let totalPhotoBytes = 0;
    for (const p of oldPhotos) {
      photoCountByAssessment.set(p.assessmentId, (photoCountByAssessment.get(p.assessmentId) ?? 0) + 1);
      totalPhotoBytes += p.sizeBytes;
    }

    const clinicCountResult = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(clinics);

    return {
      assessments: oldAssessments,
      photos: oldPhotos,
      photoCountByAssessment,
      totalPhotoBytes,
      totalClinicsCount: Number(clinicCountResult[0]?.count ?? 0),
    };
  }

  async deleteAssessmentsAndPhotos(assessmentIds: string[]) {
    if (assessmentIds.length === 0) return;
    await this.db
      .delete(assessmentPhotos)
      .where(inArray(assessmentPhotos.assessmentId, assessmentIds));
    await this.db
      .delete(assessments)
      .where(inArray(assessments.id, assessmentIds));
  }

  async recordPurgeLog(entry: {
    id: string;
    triggeredBy: string;
    cutoffFiscalYear: number;
    deletedAssessments: number;
    deletedPhotos: number;
    freedBytes: number;
    executedAt: string;
  }) {
    await this.db.insert(retentionLogs).values(entry);
  }

  async listRecentLogs() {
    return this.db
      .select()
      .from(retentionLogs)
      .orderBy(desc(retentionLogs.executedAt))
      .limit(20);
  }
}
