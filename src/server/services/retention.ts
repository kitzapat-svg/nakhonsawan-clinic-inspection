import type { AppDb } from '../db';
import type { StorageService } from './storage';
import { RetentionRepository } from '../repositories/retention.repository';

export interface RetentionPreviewResult {
  currentFiscalYear: number;
  retainedFiscalYears: number[];
  cutoffFiscalYear: number; // Anything <= cutoffFiscalYear will be purged
  assessmentsToDelete: number;
  photosToDelete: number;
  estimatedFreedBytes: number;
  preservedClinicsCount: number;
  affectedYears: number[];
  sampleAssessments: Array<{
    id: string;
    referenceCode: string;
    clinicName: string;
    fiscalYear: number;
    photoCount: number;
  }>;
}

export interface RetentionPurgeResult extends RetentionPreviewResult {
  purgedAt: string;
  triggeredBy: string;
  deletedStorageObjects: number;
}

/**
 * 2-Year Data Retention Policy Service:
 * Keeps current fiscal year (e.g. 2569) and previous fiscal year (e.g. 2568) for YoY comparison.
 * Purges assessment records and Backblaze B2 photos for fiscalYear <= currentFiscalYear - 2 (e.g. <= 2567),
 * while strictly preserving master `clinics` records.
 */
export class RetentionService {
  private readonly repo: RetentionRepository;

  constructor(
    db: AppDb,
    private readonly storage: StorageService
  ) {
    this.repo = new RetentionRepository(db);
  }

  async preview(currentFiscalYear: number): Promise<RetentionPreviewResult> {
    const cutoffFiscalYear = currentFiscalYear - 2;
    const summary = await this.repo.getPurgeCandidates(cutoffFiscalYear);
    return {
      currentFiscalYear,
      retainedFiscalYears: [currentFiscalYear - 1, currentFiscalYear],
      cutoffFiscalYear,
      assessmentsToDelete: summary.assessments.length,
      photosToDelete: summary.photos.length,
      estimatedFreedBytes: summary.totalPhotoBytes,
      preservedClinicsCount: summary.totalClinicsCount,
      affectedYears: Array.from(new Set(summary.assessments.map((a) => a.fiscalYear))).sort(),
      sampleAssessments: summary.assessments.slice(0, 15).map((a) => ({
        id: a.id,
        referenceCode: a.referenceCode,
        clinicName: a.clinicName,
        fiscalYear: a.fiscalYear,
        photoCount: summary.photoCountByAssessment.get(a.id) ?? 0,
      })),
    };
  }

  async purge(currentFiscalYear: number, triggeredBy: string): Promise<RetentionPurgeResult> {
    const cutoffFiscalYear = currentFiscalYear - 2;
    const preview = await this.preview(currentFiscalYear);
    const candidates = await this.repo.getPurgeCandidates(cutoffFiscalYear);

    const storageKeys = candidates.photos.map((p) => p.storageKey);
    const deletedStorageObjects = await this.storage.deleteMany(storageKeys);

    const assessmentIds = candidates.assessments.map((a) => a.id);
    if (assessmentIds.length > 0) {
      await this.repo.deleteAssessmentsAndPhotos(assessmentIds);
    }

    const purgedAt = new Date().toISOString();
    await this.repo.recordPurgeLog({
      id: `ret_${crypto.randomUUID().slice(0, 12)}`,
      triggeredBy,
      cutoffFiscalYear,
      deletedAssessments: assessmentIds.length,
      deletedPhotos: candidates.photos.length,
      freedBytes: candidates.totalPhotoBytes,
      executedAt: purgedAt,
    });

    return {
      ...preview,
      purgedAt,
      triggeredBy,
      deletedStorageObjects,
    };
  }

  async listLogs() {
    return this.repo.listRecentLogs();
  }
}
