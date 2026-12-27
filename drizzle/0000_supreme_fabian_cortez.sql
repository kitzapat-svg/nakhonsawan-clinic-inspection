CREATE TABLE `assessment_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`assessment_id` text NOT NULL,
	`section_code` text NOT NULL,
	`storage_key` text NOT NULL,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`caption` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`assessment_id`) REFERENCES `assessments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_photos_assessment` ON `assessment_photos` (`assessment_id`);--> statement-breakpoint
CREATE TABLE `assessments` (
	`id` text PRIMARY KEY NOT NULL,
	`reference_code` text NOT NULL,
	`clinic_id` text NOT NULL,
	`template_id` text NOT NULL,
	`fiscal_year` integer NOT NULL,
	`inspection_type` text DEFAULT 'ANNUAL' NOT NULL,
	`complaint_reason` text,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`part1_json` text NOT NULL,
	`self_responses_json` text DEFAULT '{}' NOT NULL,
	`officer_responses_json` text DEFAULT '{}' NOT NULL,
	`officer_comment` text DEFAULT '' NOT NULL,
	`corrective_action_plan` text DEFAULT '' NOT NULL,
	`corrective_due_date` text,
	`signatures_json` text DEFAULT '{}' NOT NULL,
	`submitted_at` text,
	`inspected_at` text,
	`inspected_by_id` text,
	`inspected_by_name` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `checklist_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`inspected_by_id`) REFERENCES `officers`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_assessments_ref` ON `assessments` (`reference_code`);--> statement-breakpoint
CREATE INDEX `idx_assessments_clinic_fy` ON `assessments` (`clinic_id`,`fiscal_year`);--> statement-breakpoint
CREATE INDEX `idx_assessments_status_type` ON `assessments` (`status`,`inspection_type`);--> statement-breakpoint
CREATE INDEX `idx_assessments_fy` ON `assessments` (`fiscal_year`);--> statement-breakpoint
CREATE TABLE `checklist_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`clinic_type` text NOT NULL,
	`version` text NOT NULL,
	`name` text NOT NULL,
	`sections_json` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_templates_type_active` ON `checklist_templates` (`clinic_type`,`is_active`);--> statement-breakpoint
CREATE TABLE `clinics` (
	`id` text PRIMARY KEY NOT NULL,
	`clinic_type` text DEFAULT 'medical_clinic' NOT NULL,
	`clinic_name` text NOT NULL,
	`business_license_no` text NOT NULL,
	`operator_license_no` text NOT NULL,
	`registered_phone` text NOT NULL,
	`owner_name` text NOT NULL,
	`operator_name` text NOT NULL,
	`district` text DEFAULT 'เมืองนครสวรรค์' NOT NULL,
	`province` text DEFAULT 'นครสวรรค์' NOT NULL,
	`latest_part1_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_clinics_licenses` ON `clinics` (`business_license_no`,`operator_license_no`);--> statement-breakpoint
CREATE INDEX `idx_clinics_district` ON `clinics` (`district`);--> statement-breakpoint
CREATE INDEX `idx_clinics_phone` ON `clinics` (`registered_phone`);--> statement-breakpoint
CREATE TABLE `officers` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`full_name` text NOT NULL,
	`position` text DEFAULT 'นักวิชาการสาธารณสุขชำนาญการ' NOT NULL,
	`role` text DEFAULT 'inspector' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_officers_username` ON `officers` (`username`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`reset_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `retention_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`triggered_by` text NOT NULL,
	`cutoff_fiscal_year` integer NOT NULL,
	`deleted_assessments` integer DEFAULT 0 NOT NULL,
	`deleted_photos` integer DEFAULT 0 NOT NULL,
	`freed_bytes` integer DEFAULT 0 NOT NULL,
	`executed_at` text NOT NULL
);
