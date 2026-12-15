import { Course } from '../../types';

/** 測試用課程：只填必要欄位，其餘用合理預設值 */
export const makeCourse = (over: Partial<Course> & { id: string }): Course => ({
  code: over.id,
  name: `課程${over.id}`,
  englishName: '',
  credits: 3,
  category: '專業選修',
  department: '資訊管理系',
  college: '健康科技學院',
  teacher: '王老師',
  location: '',
  building: 'G',
  room: 'G303',
  day: 2,
  periods: [3, 4],
  timeStr: '',
  enrolled: 10,
  capacity: 50,
  description: '',
  rating: 0,
  ratingCount: 0,
  tags: [],
  accentColor: 'primary',
  ...over,
});
