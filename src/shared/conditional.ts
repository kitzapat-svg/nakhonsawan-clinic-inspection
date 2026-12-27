import type {
  ChecklistItemDefinition,
  ChecklistResponseMap,
  ChecklistTemplateDefinition,
  ConditionKey,
  Part1Data,
} from './types';

/**
 * Evaluates whether a conditional checklist item/section is active based on Part 1 selections.
 */
export function isConditionActive(
  conditionKey: ConditionKey | undefined,
  part1: Part1Data
): boolean {
  if (!conditionKey) return true;
  const flags = part1.serviceFlags;
  switch (conditionKey) {
    case 'hasXray':
      return Boolean(flags.hasXray || part1.additionalServices.includes('เอ็กซเรย์'));
    case 'hasTreatmentRoom':
      return Boolean(flags.hasTreatmentRoom);
    case 'hasPvRoom':
      return Boolean(flags.hasPvRoom);
    case 'hasMinorOr':
      return Boolean(flags.hasMinorOr || flags.hasMajorOr);
    default:
      return true;
  }
}

/**
 * Applies smart conditional defaults to a response map:
 * - Items whose conditionKey is inactive automatically receive `NA` (`autoFilled: true`)
 *   UNLESS the user already manually overrode them (`autoFilled !== true`).
 * - If a condition becomes active again, previously auto-filled `NA` entries are cleared so the user can answer them.
 */
export function applySmartConditionalDefaults(
  template: ChecklistTemplateDefinition,
  part1: Part1Data,
  current: ChecklistResponseMap
): ChecklistResponseMap {
  const next: ChecklistResponseMap = { ...current };

  for (const section of template.sections) {
    for (const item of section.items) {
      if (!item.conditionKey) continue;
      const active = isConditionActive(item.conditionKey, part1);
      const existing = next[item.code];

      if (!active) {
        if (!existing || existing.autoFilled) {
          next[item.code] = {
            result: 'NA',
            remark: existing?.remark || '',
            autoFilled: true,
          };
        }
      } else {
        if (existing?.autoFilled && existing.result === 'NA') {
          delete next[item.code];
        }
      }
    }
  }

  return next;
}

export function getConditionLabel(conditionKey: ConditionKey): string {
  switch (conditionKey) {
    case 'hasXray':
      return 'บริการเอกซเรย์ (หมวด 1.10)';
    case 'hasTreatmentRoom':
      return 'ห้องบำบัดรักษา Treatment (หมวด 7)';
    case 'hasPvRoom':
      return 'ห้องตรวจภายใน PV (หมวด 8)';
    case 'hasMinorOr':
      return 'ห้องผ่าตัด / ห้องผ่าตัดเล็ก (หมวด 9 & ข้อ 6.1(14))';
  }
}

export function computeChecklistStats(
  items: ChecklistItemDefinition[],
  responses: ChecklistResponseMap
) {
  let answered = 0;
  let pass = 0;
  let fail = 0;
  let na = 0;

  for (const item of items) {
    const entry = responses[item.code];
    if (!entry) continue;
    answered++;
    if (entry.result === 'PASS') pass++;
    else if (entry.result === 'FAIL') fail++;
    else if (entry.result === 'NA') na++;
  }

  return {
    total: items.length,
    answered,
    unanswered: items.length - answered,
    pass,
    fail,
    na,
    percent: items.length > 0 ? Math.round((answered / items.length) * 100) : 0,
  };
}
