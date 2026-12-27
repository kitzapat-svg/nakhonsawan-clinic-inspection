import { and, desc, eq, like, or } from 'drizzle-orm';
import type { AppDb } from '../db';
import { clinics } from '../db/schema';
import type { Part1Data } from '../../shared/types';

export function normalizeLicenseNo(value: string): string {
  return value.trim().replace(/\s+/g, '');
}

export function normalizePhone(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

export class ClinicRepository {
  constructor(private readonly db: AppDb) {}

  async findById(id: string) {
    const rows = await this.db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
    return rows[0] ?? null;
  }

  /**
   * 3-field returning clinic verification:
   * 1) businessLicenseNo
   * 2) operatorLicenseNo
   * 3) registeredPhone
   */
  async lookupReturningClinic(params: {
    businessLicenseNo: string;
    operatorLicenseNo: string;
    phone: string;
  }) {
    const bLic = normalizeLicenseNo(params.businessLicenseNo);
    const oLic = normalizeLicenseNo(params.operatorLicenseNo);
    const phone = normalizePhone(params.phone);

    const rows = await this.db
      .select()
      .from(clinics)
      .where(
        and(
          eq(clinics.businessLicenseNo, bLic),
          eq(clinics.operatorLicenseNo, oLic),
          eq(clinics.registeredPhone, phone)
        )
      )
      .limit(1);

    return rows[0] ?? null;
  }

  async findByLicenses(businessLicenseNo: string, operatorLicenseNo: string) {
    const rows = await this.db
      .select()
      .from(clinics)
      .where(
        and(
          eq(clinics.businessLicenseNo, normalizeLicenseNo(businessLicenseNo)),
          eq(clinics.operatorLicenseNo, normalizeLicenseNo(operatorLicenseNo))
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertFromPart1(part1: Part1Data, existingClinicId?: string) {
    const now = new Date().toISOString();
    const bLic = normalizeLicenseNo(part1.businessLicenseNo);
    const oLic = normalizeLicenseNo(part1.operatorLicenseNo);
    const phone = normalizePhone(part1.address.phone);

    const existing = existingClinicId
      ? await this.findById(existingClinicId)
      : await this.findByLicenses(bLic, oLic);

    if (existing) {
      await this.db
        .update(clinics)
        .set({
          clinicName: part1.clinicName.trim(),
          businessLicenseNo: bLic,
          operatorLicenseNo: oLic,
          registeredPhone: phone || existing.registeredPhone,
          ownerName: part1.ownerName.trim(),
          operatorName: part1.operatorName.trim(),
          district: part1.address.district.trim() || 'เมืองนครสวรรค์',
          province: part1.address.province.trim() || 'นครสวรรค์',
          latestPart1Json: JSON.stringify(part1),
          updatedAt: now,
        })
        .where(eq(clinics.id, existing.id));

      return (await this.findById(existing.id))!;
    }

    const id = `cln_${crypto.randomUUID().slice(0, 12)}`;
    await this.db.insert(clinics).values({
      id,
      clinicType: 'medical_clinic',
      clinicName: part1.clinicName.trim(),
      businessLicenseNo: bLic,
      operatorLicenseNo: oLic,
      registeredPhone: phone,
      ownerName: part1.ownerName.trim(),
      operatorName: part1.operatorName.trim(),
      district: part1.address.district.trim() || 'เมืองนครสวรรค์',
      province: part1.address.province.trim() || 'นครสวรรค์',
      latestPart1Json: JSON.stringify(part1),
      createdAt: now,
      updatedAt: now,
    });

    return (await this.findById(id))!;
  }

  async listAll(search?: string) {
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      return this.db
        .select()
        .from(clinics)
        .where(
          or(
            like(clinics.clinicName, q),
            like(clinics.businessLicenseNo, q),
            like(clinics.operatorLicenseNo, q),
            like(clinics.district, q)
          )
        )
        .orderBy(desc(clinics.updatedAt));
    }
    return this.db.select().from(clinics).orderBy(desc(clinics.updatedAt));
  }
}
