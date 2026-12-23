// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { STORAGE_KEYS, readJSON } from '../lib/storage';
import type { UserAccount } from '../types';
import { button, cleanup, click, dialogs, fill, pageText, pressEscape, render, waitForText } from './dom';

const SEARCH = 'input[aria-label="搜尋課程"]';

const loginAs = async (name: RegExp) => {
  await click(button('快速角色體驗'));
  await click(button(name));
};

describe('整個網站的操作流程', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(cleanup);

  it('登出後重新整理仍是訪客，不會自動登入示範學生', async () => {
    await render(<App />);
    expect(pageText()).toContain('彭國瑜');
    await click(button('登出'));
    await render(<App />);
    expect(pageText()).toContain('訪客');
    expect(pageText()).not.toContain('彭國瑜');
  });

  it('訪客送出登記時要先登入，登入後預選的課會帶進自己的清單', async () => {
    await render(<App />);
    await click(button('登出'));
    await fill(SEARCH, '護理');
    await click(button('預選'));
    await click(button(/送出登記/));
    expect(dialogs()).toHaveLength(1);
    expect(pageText()).toContain('登入學生帳號後才能送出登記');

    await loginAs(/葛欣妤/);
    expect(dialogs()).toHaveLength(0);
    expect(pageText()).toContain('剛才預選的 1 門課已經帶進來');
  });

  it.each(['沒有這個帳號', '11124026'])('登入失敗（%s）只說帳號或密碼錯誤，不透露帳號是否存在', async account => {
    await render(<App />);
    await click(button('登出'));
    await click(button('登入'));
    await click(button('帳號密碼登入'));
    await fill('[autocomplete="username"]', account);
    await fill('[autocomplete="current-password"]', 'wrong-password');
    await click(button('驗證並登入系統'));
    await waitForText('帳號或密碼錯誤，請確認後再試一次');
    expect(dialogs()).toHaveLength(1);
  });

  it('本系找不到時提示其他系所有幾門，按下去改查全部系所', async () => {
    await render(<App />);
    await fill(SEARCH, '助產');
    expect(pageText()).toContain('查無符合條件的課程');
    await click(button(/改查全部系所/));
    expect(pageText()).not.toContain('查無符合條件的課程');

    await fill(SEARCH, '完全不存在的課');
    await click(button('重設篩選條件'));
    expect(pageText()).toContain('共 771 門課程');
  });

  it('Esc 一次只關掉最上面的視窗', async () => {
    await render(<App />);
    await click(button(/一鍵自動排課/));
    expect(dialogs()).toHaveLength(1);
    await click(button(/系統分析與設計/, dialogs()[0]));
    expect(dialogs()).toHaveLength(2);
    await pressEscape();
    expect(dialogs()).toHaveLength(1);
    expect(dialogs()[0].textContent).toContain('自動排課');
    await pressEscape();
    expect(dialogs()).toHaveLength(0);
  });
});

describe('課程管理者', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await render(<App />);
    await click(button('管理端'));
  });
  afterEach(cleanup);

  it('匯入的檔案有錯誤時列出失敗明細表，整份都不寫入', async () => {
    await click(button('匯入課查'));
    await fill('#import-content', '課程代碼,課程名稱,授課教師,學分,系所\nT1,測試課,王老師,3,資訊管理系\nT2,,王老師,三,資訊管理系');
    expect(pageText()).toContain('匯入失敗明細表（1 列）');
    expect(pageText()).toContain('缺少課程名稱');
    expect(button('請先修正下方的資料').disabled).toBe(true);

    await fill('#import-content', '課程代碼,課程名稱,授課教師,學分,系所\nT1,測試課,王老師,3,資訊管理系');
    await click(button('確認匯入 1 門課程'));
    expect(pageText()).toContain('匯入完成：新增 1 門');
  });

  it('重設密碼後顯示一次臨時密碼，只保存加鹽雜湊', async () => {
    const account = () => readJSON<UserAccount[]>(STORAGE_KEYS.users, []).find(u => u.name === '林季蓁');
    await click(button('帳號管理'));
    expect(account()?.passwordHash).toBeUndefined();
    await click(button('重設 林季蓁 的密碼'));
    await click(button('產生臨時密碼'));
    await waitForText('林季蓁 的臨時密碼');

    const shown = dialogs()[0].querySelector('p')!.textContent!;
    expect(shown.length).toBeGreaterThanOrEqual(10);
    expect(account()?.passwordHash).toMatch(/^pbkdf2\$/);
    expect(JSON.stringify(localStorage)).not.toContain(shown);
  });

  it('查看課程詳情時不顯示預選與收藏', async () => {
    await click(button('選課監控'));
    await click(button(/^1/));
    expect(dialogs()).toHaveLength(1);
    expect(dialogs()[0].textContent).not.toContain('加入預選');
    expect(() => button('收藏', dialogs()[0])).toThrow();
  });
});
