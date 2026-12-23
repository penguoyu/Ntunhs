import { ReactElement, act } from 'react';
import { createRoot } from 'react-dom/client';

/** 畫面測試用的小工具：在 jsdom 裡渲染，再用使用者看得到的文字找元件、點按鈕 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

let unmountLast = () => {};

export const render = async (ui: ReactElement) => {
  unmountLast();
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  unmountLast = () => {
    act(() => root.unmount());
    container.remove();
    unmountLast = () => {};
  };
  await act(async () => root.render(ui));
  return container;
};

export const cleanup = () => unmountLast();

export const pageText = () => document.body.textContent ?? '';

/** 按鈕的名稱：aria-label 優先，否則是文字；圖示名稱（material-symbols 的英文字）不算 */
const nameOf = (el: Element) => {
  const label = el.getAttribute('aria-label');
  if (label) return label;
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('.material-symbols-outlined').forEach(icon => icon.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
};

/** 依名稱找按鈕；同名時取最後一個，也就是最上層視窗裡的那個 */
export const button = (name: string | RegExp, within: ParentNode = document) => {
  const match = (text: string) => (typeof name === 'string' ? text === name : name.test(text));
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].filter(b => match(nameOf(b)));
  if (!found.length) throw new Error(`找不到按鈕：${name}`);
  return found[found.length - 1];
};

export const click = (el: HTMLElement) => act(async () => el.click());

/** 填入欄位並觸發 React 的 onChange */
export const fill = (selector: string, value: string) =>
  act(async () => {
    const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
    if (!el) throw new Error(`找不到欄位：${selector}`);
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    setter?.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });

/** 等非同步的動作（例如計算密碼雜湊）完成、畫面出現指定文字 */
export const waitForText = async (text: string, timeout = 3000) => {
  const deadline = Date.now() + timeout;
  while (!pageText().includes(text)) {
    if (Date.now() > deadline) throw new Error(`等不到文字：${text}`);
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
  }
};

export const pressEscape = () =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });

export const dialogs = () => [...document.querySelectorAll('[role="dialog"]')];
