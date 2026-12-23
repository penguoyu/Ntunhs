import { Course } from '../types';

/**
 * 先修條件的文字寫法：「、」分開的每一科都要修過，「或」連接的只要修過其中一科。
 * 例如「資料結構、程式設計或計算機概論」＝修過資料結構，而且修過程式設計或計算機概論其中一科。
 */

/** 沒有先修限制的各種寫法 */
const NONE = /^(無|沒有|不限|無先修(限制|條件|科目)?)$/;

export const parsePrerequisite = (text: string): string[][] | undefined => {
  const t = text.trim().replace(/^先修(科目|條件)?[：:]/, '');
  if (!t || NONE.test(t)) return undefined;
  const groups = t
    .split(/[、，,；;]/)
    .map(group => group.split('或').map(name => name.trim()).filter(Boolean))
    .filter(group => group.length > 0);
  return groups.length ? groups : undefined;
};

export const formatPrerequisite = (requires?: string[][]): string =>
  (requires ?? []).map(group => group.join('或')).join('、');

/** 依輸入文字產生課程的先修欄位；條件沒有改變時保留原本的說明文字 */
export const prerequisiteFields = (
  text: string,
  previous?: Pick<Course, 'prerequisite' | 'requires'>
): Pick<Course, 'prerequisite' | 'requires'> => {
  const requires = parsePrerequisite(text);
  const label = formatPrerequisite(requires);
  if (previous && label === formatPrerequisite(previous.requires)) {
    return { prerequisite: previous.prerequisite, requires: previous.requires };
  }
  return { prerequisite: requires ? `先修：${label}` : undefined, requires };
};
