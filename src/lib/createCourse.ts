import { COLLEGES, collegeOf } from '../data/departments';
import { Course, CourseCategory } from '../types';
import { formatCourseTime } from './schedule';
import { inferSdgs } from './sdgs';

/** 新課程沒有填名額時的預設值，畫面會標示「為推估」 */
export const DEFAULT_CAPACITY = 40;

export const accentColorOf = (category: CourseCategory) =>
  category === '博雅通識' ? 'general-sky' : category.includes('必修') ? 'primary' : 'secondary';

/** 「F405」→「F 棟」；沒有教室代碼就留空（未定或校外） */
export const buildingOfRoom = (room: string) => {
  const letter = /[A-Z](?=B?\d{2,})/i.exec(room)?.[0];
  return letter ? `${letter.toUpperCase()} 棟` : '';
};

type RequiredFields = Pick<Course, 'id' | 'name' | 'teacher' | 'credits' | 'department'>;

/**
 * 補齊一門新課程的欄位（管理者新增、批次匯入共用）。
 * 新課程還沒有人修過，所以評價是 0，也沒有平均分數和及格率。
 */
export const createCourse = (fields: RequiredFields & Partial<Course>): Course => {
  const category = fields.category ?? '專業選修';
  const filled = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined && value !== ''));
  const course: Course = {
    code: fields.id,
    englishName: '',
    category,
    college: collegeOf(fields.department) ?? COLLEGES[0],
    location: fields.room || '未排教室',
    building: buildingOfRoom(fields.room ?? ''),
    room: '未排',
    day: 0,
    periods: [],
    timeStr: '',
    enrolled: 0,
    capacity: DEFAULT_CAPACITY,
    capacityEstimated: fields.capacity === undefined || undefined,
    description: '',
    rating: 0,
    ratingCount: 0,
    tags: [fields.className, fields.program].filter((t): t is string => !!t),
    accentColor: accentColorOf(category),
    ...(filled as RequiredFields),
  };
  course.timeStr ||= formatCourseTime(course);
  if (!course.sdgs?.length) {
    course.sdgs = inferSdgs(course);
    course.sdgsAuto = true;
  }
  return course;
};
