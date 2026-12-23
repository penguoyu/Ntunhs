import React, { useState } from 'react';
import { DEPARTMENTS_BY_COLLEGE, GENERAL_EDUCATION, collegeLabel, collegeOf } from '../data/departments';
import { SEMESTER_CODE } from '../data/semester';
import { buildingLabel, floorLabel, offCampusOf, parseRoom } from '../lib/campus';
import { extraSlotsToText, parseExtraSlots, parsePeriods, periodsText } from '../lib/courseCsv';
import { mergeCourse } from '../lib/courseImport';
import { DEFAULT_CAPACITY, createCourse } from '../lib/createCourse';
import { formatPrerequisite, prerequisiteFields } from '../lib/prerequisite';
import { DAY_LABELS } from '../lib/schedule';
import { useEscape } from './useEscape';
import { COURSE_CATEGORIES, Course, CourseCategory } from '../types';
import { Field } from './Field';

const INPUT = 'w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm disabled:bg-surface-container-low disabled:text-text-muted';

/** 沿用學校的課號格式（學期-流水號），接在目前最大的號碼後面 */
const nextCode = (courses: Course[]) => {
  const semester = SEMESTER_CODE.replace('-', '');
  const used = courses.map(c => new RegExp(`^${semester}-(\\d+)$`).exec(c.code)?.[1]).map(Number);
  const next = Math.max(0, ...used.filter(Number.isFinite)) + 1;
  return `${semester}-${String(next).padStart(4, '0')}`;
};

const formOf = (course: Course | undefined, courses: Course[]) => {
  const code = course?.code ?? nextCode(courses);
  return {
    id: course?.id ?? code.replace('-', ''),
    code,
    name: course?.name ?? '',
    englishName: course?.englishName ?? '',
    credits: String(course?.credits ?? 2),
    category: course?.category ?? ('專業選修' as CourseCategory),
    department: course?.department ?? DEPARTMENTS_BY_COLLEGE[0][1][0],
    teacher: course?.teacher ?? '',
    teacherTitle: course?.teacherTitle ?? '',
    room: course?.room ?? '',
    day: course?.day ?? 1,
    periods: periodsText(course?.periods),
    extraSlots: extraSlotsToText(course?.extraSlots),
    capacity: String(course?.capacity ?? DEFAULT_CAPACITY),
    isEMI: !!course?.isEMI,
    prerequisite: formatPrerequisite(course?.requires),
    description: course?.description ?? '',
    tags: (course?.tags ?? []).join('、'),
  };
};

/** 教室代碼對應到哪一棟、幾樓，填錯時馬上看得出來 */
const roomHint = (room: string) => {
  if (!room.trim() || room === '未排') return '還沒排教室可以留空';
  const info = parseRoom(room);
  if (info) return `${buildingLabel(info.building)}${floorLabel(info.floor)}`;
  return offCampusOf(room) ?? '校園地圖上找不到這間教室';
};

interface CourseFormModalProps {
  /** 要編輯的課程；沒有傳入就是新增 */
  course?: Course;
  courses: Course[];
  onSave: (course: Course) => void;
  onClose: () => void;
}

/** 直接打字的欄位（其餘是選單和勾選） */
type TextField = Exclude<keyof ReturnType<typeof formOf>, 'department' | 'category' | 'day' | 'isEMI'>;

/** FR-ADM-02／04：新增或編輯一門課，包含先修（擋修）條件 */
export const CourseFormModal: React.FC<CourseFormModalProps> = ({ course, courses, onSave, onClose }) => {
  const [initial] = useState(() => formOf(course, courses));
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const isDirty = Object.keys(form).some(k => form[k as keyof typeof form] !== initial[k as keyof typeof form]);
  // 填到一半按到 Esc 不要把內容丟掉，改用「取消」關閉
  useEscape(() => {
    if (!isDirty) onClose();
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setError('');
  };
  /** 文字欄位的 onChange */
  const typed = (key: TextField) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value);

  const knownDepartment = collegeOf(form.department) !== undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = form.id.trim();
    const code = form.code.trim();
    if (!course && courses.some(c => c.id === id)) return setError(`課程代碼 ${id} 已經有人使用，請換一個`);
    if (courses.some(c => c.code === code && c.id !== course?.id)) return setError(`課號 ${code} 已經有人使用，請換一個`);
    if (!form.name.trim() || !form.teacher.trim()) return setError('請填寫課程名稱和授課教師');
    const periods = form.day ? parsePeriods(form.periods) : [];
    if (!periods) return setError('節次請填 1～14 節，例如 2-4 或 3,4,6,7');
    const extraSlots = parseExtraSlots(form.extraSlots);
    if (!extraSlots) return setError('其他時段請寫成「四 1-2 F301；五 3-4 F302」');

    const fields: Partial<Course> = {
      code,
      name: form.name.trim(),
      englishName: form.englishName.trim(),
      credits: Number(form.credits),
      category: form.category,
      department: form.department,
      college: collegeOf(form.department) ?? course?.college,
      teacher: form.teacher.trim(),
      teacherTitle: form.teacherTitle.trim(),
      room: form.room.trim(),
      day: periods.length ? form.day : 0,
      periods,
      extraSlots: extraSlots.length ? extraSlots : undefined,
      capacity: Number(form.capacity),
      isEMI: form.isEMI,
      ...prerequisiteFields(form.prerequisite, course),
      description: form.description.trim(),
      tags: form.tags.split(/[、,，]/).map(t => t.trim()).filter(Boolean),
    };
    onSave(course ? mergeCourse(course, fields) : createCourse({ ...fields, id } as Parameters<typeof createCourse>[0]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-form-title"
        className="relative w-full max-w-2xl bg-surface-card rounded-3xl shadow-2xl border border-border-subtle overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="p-5 bg-primary text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[1.5rem]">{course ? 'edit_note' : 'add_box'}</span>
            <h2 id="course-form-title" className="font-semibold text-lg truncate">
              {course ? `編輯課程：${course.name}` : '新增課程'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
          >
            <span className="material-symbols-outlined text-[1.125rem]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="p-6 overflow-y-auto space-y-4 flex-1">
            <div className="grid grid-cols-2 gap-4">
              <Field label="課程代碼" hint={course && '建立後不能修改'}>
                <input type="text" required disabled={!!course} value={form.id} onChange={typed('id')} className={`${INPUT} font-mono`} />
              </Field>
              <Field label="課號">
                <input type="text" required value={form.code} onChange={typed('code')} className={`${INPUT} font-mono`} />
              </Field>
              <Field label="課程名稱">
                <input type="text" required value={form.name} onChange={typed('name')} className={INPUT} />
              </Field>
              <Field label="英文名稱">
                <input type="text" value={form.englishName} onChange={typed('englishName')} className={INPUT} />
              </Field>
              <Field label="開課系所">
                <select value={form.department} onChange={e => set('department', e.target.value)} className={INPUT}>
                  {DEPARTMENTS_BY_COLLEGE.map(([college, departments]) => (
                    <optgroup key={college} label={collegeLabel(college)}>
                      {departments.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </optgroup>
                  ))}
                  <option value={GENERAL_EDUCATION}>{GENERAL_EDUCATION}</option>
                  {!knownDepartment && <option value={form.department}>{form.department}</option>}
                </select>
              </Field>
              <Field label="類別">
                <select
                  value={form.category}
                  onChange={e => set('category', e.target.value as CourseCategory)}
                  className={INPUT}
                >
                  {COURSE_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="授課教師" hint="多位教師用「、」分開">
                <input type="text" required value={form.teacher} onChange={typed('teacher')} className={INPUT} />
              </Field>
              <Field label="教師職稱（可留空）">
                <input type="text" value={form.teacherTitle} onChange={typed('teacherTitle')} className={INPUT} />
              </Field>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="學分">
                <input type="number" required step="0.5" min="0" max="20" value={form.credits} onChange={typed('credits')} className={INPUT} />
              </Field>
              <Field label="名額">
                <input type="number" required step="1" min="1" max="999" value={form.capacity} onChange={typed('capacity')} className={INPUT} />
              </Field>
              <Field label="星期">
                <select value={form.day} onChange={e => set('day', Number(e.target.value))} className={INPUT}>
                  {DAY_LABELS.map((d, i) => (
                    <option key={d} value={i + 1}>週{d}</option>
                  ))}
                  <option value={0}>時間未定</option>
                </select>
              </Field>
              <Field label="節次">
                <input
                  type="text"
                  required={form.day > 0}
                  disabled={!form.day}
                  value={form.periods}
                  onChange={typed('periods')}
                  placeholder="2-4 或 3,4,6,7"
                  className={`${INPUT} font-mono`}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="教室" hint={roomHint(form.room)}>
                <input type="text" value={form.room} onChange={typed('room')} placeholder="例如 G303" className={`${INPUT} font-mono`} />
              </Field>
              <Field label="其他時段（一週上多次課才填）">
                <input
                  type="text"
                  value={form.extraSlots}
                  onChange={typed('extraSlots')}
                  placeholder="四 1-2 F301；五 3-4 F302"
                  className={`${INPUT} font-mono`}
                />
              </Field>
            </div>

            <Field label="先修科目" hint="用「、」分開；擇一時用「或」，例如：資料結構、程式設計或計算機概論。留空就是不擋修">
              <input type="text" value={form.prerequisite} onChange={typed('prerequisite')} className={INPUT} />
            </Field>

            <Field label="課程簡介">
              <textarea rows={3} value={form.description} onChange={typed('description')} className={INPUT} />
            </Field>

            <Field label="標籤（用「、」分開）">
              <input type="text" value={form.tags} onChange={typed('tags')} className={INPUT} />
            </Field>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-on-surface w-fit">
              <input
                type="checkbox"
                checked={form.isEMI}
                onChange={e => set('isEMI', e.target.checked)}
                className="rounded accent-primary w-4 h-4"
              />
              <span>全英語授課（EMI）</span>
            </label>
          </div>

          <div className="px-6 py-4 flex items-center justify-end gap-3 border-t border-border-subtle">
            <p role="alert" className="flex-1 text-xs text-rose-700">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-border-subtle text-xs font-medium hover:bg-surface-container shrink-0"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[1.125rem]">check</span>
              <span>{course ? '儲存變更' : '新增課程'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
