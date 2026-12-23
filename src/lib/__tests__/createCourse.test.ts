import { describe, expect, it } from 'vitest';
import { DEFAULT_CAPACITY, buildingOfRoom, createCourse } from '../createCourse';

const required = { id: 'IM900', name: '智慧醫療資料視覺化', teacher: '王小明', credits: 3, department: '資訊管理系' };

describe('新增課程', () => {
  it('依系所帶入學院，沒填的欄位用中性的預設值，不編造評價', () => {
    const course = createCourse(required);
    expect(course).toMatchObject({
      code: 'IM900',
      college: '健康科技學院',
      category: '專業選修',
      room: '未排',
      timeStr: '時間未定',
      enrolled: 0,
      rating: 0,
      ratingCount: 0,
      description: '',
    });
    expect(course.averageScore).toBeUndefined();
    expect(course.passRate).toBeUndefined();
  });

  it('沒填名額才標示為推估', () => {
    expect(createCourse(required)).toMatchObject({ capacity: DEFAULT_CAPACITY, capacityEstimated: true });
    expect(createCourse({ ...required, capacity: 60 }).capacityEstimated).toBeUndefined();
  });

  it('依教室代碼判斷大樓', () => {
    expect(['F405', 'IB01', 'G303', '未排', '校外'].map(buildingOfRoom)).toEqual(['F 棟', 'I 棟', 'G 棟', '', '']);
  });
});
