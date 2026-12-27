import type {
  AssessmentPhotoRecord,
  AssessmentRecord,
  ChecklistResponseMap,
  ChecklistTemplateDefinition,
  InspectionType,
  OfficerSignatures,
  OfficerUser,
  Part1Data,
  RiskAssessmentEntry,
} from '../../shared/types';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly data?: Record<string, unknown>
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `เกิดข้อผิดพลาด (${res.status})`,
      res.status,
      data
    );
  }
  return data as T;
}

export interface ClinicLookupResponse {
  clinic: {
    id: string;
    clinicName: string;
    businessLicenseNo: string;
    operatorLicenseNo: string;
    district: string;
    province: string;
    part1: Part1Data;
    updatedAt: string;
  };
  currentFiscalYear: number;
  existingDraftId: string | null;
  previousSummary: {
    fiscalYear: number;
    status: string;
    inspectedAt: string | null;
    referenceCode: string;
  } | null;
}

export interface DashboardAssessmentSummary {
  id: string;
  referenceCode: string;
  clinicId: string;
  clinicName: string;
  businessLicenseNo: string;
  operatorLicenseNo: string;
  operatorName: string;
  district: string;
  fiscalYear: number;
  inspectionType: InspectionType;
  complaintReason: string | null;
  status: AssessmentRecord['status'];
  photoCount: number;
  selfFailCount: number;
  officerFailCount: number;
  riskScore: number | null;
  riskSource: 'officer' | 'self' | null;
  riskShortAction: string | null;
  submittedAt: string | null;
  inspectedAt: string | null;
  inspectedByName: string | null;
  updatedAt: string;
}

export interface OfficerDashboardResponse {
  currentFiscalYear: number;
  stats: {
    totalClinics: number;
    pendingReview: number;
    annualActiveOrDone: number;
    specialComplaints: number;
    needAction: number;
  };
  assessments: DashboardAssessmentSummary[];
  clinics: Array<{
    id: string;
    clinicName: string;
    businessLicenseNo: string;
    operatorLicenseNo: string;
    district: string;
    operatorName: string;
  }>;
  officers: OfficerUser[];
}

export interface OfficerAssessmentDetailResponse {
  assessment: AssessmentRecord;
  previousAssessment: AssessmentRecord | null;
  clinic: {
    id: string;
    clinicName: string;
    businessLicenseNo: string;
    operatorLicenseNo: string;
    district: string;
    province: string;
  } | null;
  photos: AssessmentPhotoRecord[];
  template: ChecklistTemplateDefinition;
}

export interface RetentionPreview {
  currentFiscalYear: number;
  retainedFiscalYears: number[];
  cutoffFiscalYear: number;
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

export interface RetentionLogEntry {
  id: string;
  triggeredBy: string;
  cutoffFiscalYear: number;
  deletedAssessments: number;
  deletedPhotos: number;
  freedBytes: number;
  executedAt: string;
}

export const api = {
  getTemplate(clinicType = 'medical_clinic') {
    return request<{ template: ChecklistTemplateDefinition; currentFiscalYear: number }>(
      `/api/templates/${clinicType}`
    );
  },

  lookupClinic(payload: {
    businessLicenseNo: string;
    operatorLicenseNo: string;
    phone: string;
  }) {
    return request<ClinicLookupResponse>('/api/clinics/lookup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createDraft(payload: {
    clinicId?: string;
    part1: Part1Data;
    selfResponses?: ChecklistResponseMap;
    selfRisk?: RiskAssessmentEntry;
  }) {
    return request<{ assessment: AssessmentRecord; clinicId: string }>('/api/assessments/draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAssessment(id: string) {
    return request<{
      assessment: AssessmentRecord;
      photos: AssessmentPhotoRecord[];
      template: ChecklistTemplateDefinition;
    }>(`/api/assessments/${id}`);
  },

  saveSelfAssessment(
    id: string,
    payload: {
      part1?: Part1Data;
      selfResponses?: ChecklistResponseMap;
      selfRisk?: RiskAssessmentEntry;
      submit?: boolean;
    }
  ) {
    return request<{ assessment: AssessmentRecord }>(`/api/assessments/${id}/self`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  uploadPhoto(params: {
    file: File;
    assessmentId: string;
    sectionCode: string;
    caption?: string;
  }) {
    const fd = new FormData();
    fd.append('file', params.file);
    fd.append('assessmentId', params.assessmentId);
    fd.append('sectionCode', params.sectionCode);
    if (params.caption) fd.append('caption', params.caption);
    return request<{ photo: AssessmentPhotoRecord }>('/api/photos/upload', {
      method: 'POST',
      body: fd,
    });
  },

  deletePhoto(photoId: string) {
    return request<{ deleted: boolean; id: string }>(`/api/photos/${photoId}`, {
      method: 'DELETE',
    });
  },

  // Officer Auth
  login(username: string, password: string) {
    return request<{ officer: OfficerUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  me() {
    return request<{ officer: OfficerUser | null }>('/api/auth/me');
  },

  // Officer Dashboard & Inspections
  getOfficerDashboard(fiscalYear?: string) {
    const qs = fiscalYear ? `?fiscalYear=${encodeURIComponent(fiscalYear)}` : '';
    return request<OfficerDashboardResponse>(`/api/officer/dashboard${qs}`);
  },

  getOfficerAssessment(id: string) {
    return request<OfficerAssessmentDetailResponse>(`/api/officer/assessments/${id}`);
  },

  saveOfficerInspection(
    id: string,
    payload: {
      part1?: Part1Data;
      officerResponses: ChecklistResponseMap;
      officerRisk?: RiskAssessmentEntry;
      officerComment: string;
      correctiveActionPlan: string;
      correctiveDueDate: string | null;
      signatures: OfficerSignatures;
      status: 'IN_INSPECTION' | 'PASS' | 'NEED_ACTION' | 'FAIL';
      finalize?: boolean;
    }
  ) {
    return request<{ assessment: AssessmentRecord }>(`/api/officer/assessments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  createSpecialInspection(payload: {
    clinicId: string;
    inspectionType: InspectionType;
    complaintReason?: string;
  }) {
    return request<{ assessment: AssessmentRecord }>('/api/officer/assessments/special', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Admin 2-Year Retention
  getRetentionPreview() {
    return request<{ preview: RetentionPreview; logs: RetentionLogEntry[] }>(
      '/api/officer/retention/preview'
    );
  },

  purgeOldRetentionData() {
    return request<{
      result: RetentionPreview & {
        purgedAt: string;
        triggeredBy: string;
        deletedStorageObjects: number;
      };
      logs: RetentionLogEntry[];
    }>('/api/officer/retention/purge', { method: 'POST' });
  },
};
