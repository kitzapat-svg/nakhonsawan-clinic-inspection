import { and, eq } from 'drizzle-orm';
import type { AppDb } from '../db';
import { checklistTemplates } from '../db/schema';
import type { ChecklistSectionDefinition, ChecklistTemplateDefinition } from '../../shared/types';
import { MEDICAL_CLINIC_TEMPLATE } from '../../shared/checklist-medical';

export class TemplateRepository {
  constructor(private readonly db: AppDb) {}

  async getActiveTemplate(clinicType = 'medical_clinic'): Promise<ChecklistTemplateDefinition> {
    const rows = await this.db
      .select()
      .from(checklistTemplates)
      .where(and(eq(checklistTemplates.clinicType, clinicType), eq(checklistTemplates.isActive, true)))
      .limit(1);

    if (rows[0]) {
      return {
        id: rows[0].id,
        clinicType: rows[0].clinicType,
        version: rows[0].version,
        name: rows[0].name,
        sections: JSON.parse(rows[0].sectionsJson) as ChecklistSectionDefinition[],
      };
    }

    // Auto-seed fallback if DB wasn't seeded yet
    const now = new Date().toISOString();
    await this.db
      .insert(checklistTemplates)
      .values({
        id: MEDICAL_CLINIC_TEMPLATE.id,
        clinicType: MEDICAL_CLINIC_TEMPLATE.clinicType,
        version: MEDICAL_CLINIC_TEMPLATE.version,
        name: MEDICAL_CLINIC_TEMPLATE.name,
        sectionsJson: JSON.stringify(MEDICAL_CLINIC_TEMPLATE.sections),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();

    return MEDICAL_CLINIC_TEMPLATE;
  }

  async findById(id: string): Promise<ChecklistTemplateDefinition | null> {
    const rows = await this.db
      .select()
      .from(checklistTemplates)
      .where(eq(checklistTemplates.id, id))
      .limit(1);
    if (!rows[0]) return null;
    return {
      id: rows[0].id,
      clinicType: rows[0].clinicType,
      version: rows[0].version,
      name: rows[0].name,
      sections: JSON.parse(rows[0].sectionsJson) as ChecklistSectionDefinition[],
    };
  }
}
