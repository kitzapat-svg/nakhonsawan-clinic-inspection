import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Portable Drizzle ORM schema (SQLite / Cloudflare D1).
 * All queries live in src/server/repositories/ so switching to PostgreSQL/MySQL
 * or local better-sqlite3 on-premise only requires swapping the Drizzle driver.
 */

export const officers = sqliteTable(
  'officers',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(), // pbkdf2$<iterations>$<saltHex>$<hashHex>
    fullName: text('full_name').notNull(),
    position: text('position').notNull().default('นักวิชาการสาธารณสุขชำนาญการ'),
    role: text('role', { enum: ['admin', 'inspector'] }).notNull().default('inspector'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [uniqueIndex('idx_officers_username').on(table.username)]
);

export const checklistTemplates = sqliteTable(
  'checklist_templates',
  {
    id: text('id').primaryKey(),
    clinicType: text('clinic_type').notNull(), // e.g., 'medical_clinic', future: 'dental_clinic', 'thai_med'
    version: text('version').notNull(),
    name: text('name').notNull(),
    sectionsJson: text('sections_json').notNull(), // Full template structure stored as JSON
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_templates_type_active').on(table.clinicType, table.isActive)]
);

/**
 * Master clinic records — preserved across 2-year data retention purges.
 */
export const clinics = sqliteTable(
  'clinics',
  {
    id: text('id').primaryKey(),
    clinicType: text('clinic_type').notNull().default('medical_clinic'),
    clinicName: text('clinic_name').notNull(),
    businessLicenseNo: text('business_license_no').notNull(),
    operatorLicenseNo: text('operator_license_no').notNull(),
    registeredPhone: text('registered_phone').notNull(), // normalized digits for 3-field returning lookup
    ownerName: text('owner_name').notNull(),
    operatorName: text('operator_name').notNull(),
    district: text('district').notNull().default('เมืองนครสวรรค์'),
    province: text('province').notNull().default('นครสวรรค์'),
    latestPart1Json: text('latest_part1_json').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_clinics_licenses').on(table.businessLicenseNo, table.operatorLicenseNo),
    index('idx_clinics_district').on(table.district),
    index('idx_clinics_phone').on(table.registeredPhone),
  ]
);

/**
 * Annual self-assessments & officer inspections (subject to 2-year fiscal retention purge).
 */
export const assessments = sqliteTable(
  'assessments',
  {
    id: text('id').primaryKey(),
    referenceCode: text('reference_code').notNull(),
    clinicId: text('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    templateId: text('template_id')
      .notNull()
      .references(() => checklistTemplates.id),
    fiscalYear: integer('fiscal_year').notNull(), // Buddhist Era e.g. 2569
    inspectionType: text('inspection_type', { enum: ['ANNUAL', 'SPECIAL_COMPLAINT'] })
      .notNull()
      .default('ANNUAL'),
    complaintReason: text('complaint_reason'),
    status: text('status', {
      enum: ['DRAFT', 'SUBMITTED', 'IN_INSPECTION', 'PASS', 'NEED_ACTION', 'FAIL'],
    })
      .notNull()
      .default('DRAFT'),
    part1Json: text('part1_json').notNull(),
    selfResponsesJson: text('self_responses_json').notNull().default('{}'),
    officerResponsesJson: text('officer_responses_json').notNull().default('{}'),
    riskAssessmentJson: text('risk_assessment_json').notNull().default('{}'),
    officerComment: text('officer_comment').notNull().default(''),
    correctiveActionPlan: text('corrective_action_plan').notNull().default(''),
    correctiveDueDate: text('corrective_due_date'),
    signaturesJson: text('signatures_json').notNull().default('{}'),
    submittedAt: text('submitted_at'),
    inspectedAt: text('inspected_at'),
    inspectedById: text('inspected_by_id').references(() => officers.id),
    inspectedByName: text('inspected_by_name'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_assessments_ref').on(table.referenceCode),
    index('idx_assessments_clinic_fy').on(table.clinicId, table.fiscalYear),
    index('idx_assessments_status_type').on(table.status, table.inspectionType),
    index('idx_assessments_fy').on(table.fiscalYear),
  ]
);

/**
 * Photos linked to assessments and stored in Backblaze B2 (or on-premise MinIO/local FS via StorageService).
 */
export const assessmentPhotos = sqliteTable(
  'assessment_photos',
  {
    id: text('id').primaryKey(),
    assessmentId: text('assessment_id')
      .notNull()
      .references(() => assessments.id, { onDelete: 'cascade' }),
    sectionCode: text('section_code').notNull(),
    storageKey: text('storage_key').notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    caption: text('caption'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_photos_assessment').on(table.assessmentId)]
);

/**
 * Lightweight persistent rate limiting table for public endpoints (3-field clinic lookup, login).
 */
export const rateLimits = sqliteTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  resetAt: integer('reset_at').notNull(), // epoch ms
});

/**
 * Audit trail for retention purge executions (Cron or Admin manual trigger).
 */
export const retentionLogs = sqliteTable('retention_logs', {
  id: text('id').primaryKey(),
  triggeredBy: text('triggered_by').notNull(), // 'cron' or officer username
  cutoffFiscalYear: integer('cutoff_fiscal_year').notNull(),
  deletedAssessments: integer('deleted_assessments').notNull().default(0),
  deletedPhotos: integer('deleted_photos').notNull().default(0),
  freedBytes: integer('freed_bytes').notNull().default(0),
  executedAt: text('executed_at').notNull(),
});
