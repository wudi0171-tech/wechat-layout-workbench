// InkPress · 排版工作台 — 事件入口
// 具体绑定按职责拆分在 ./events/：布局、素材、键盘、应用壳与 DOM 缓存。
export { cacheDom } from './events/dom-cache.js';

import { bindLayoutEvents } from './events/layout.js';
import { bindAssetEvents } from './events/assets.js';
import { bindKeyboardEvents } from './events/keyboard.js';
import { bindAppEvents } from './events/app.js';

export function bindEvents() {
  bindLayoutEvents();
  bindAssetEvents();
  bindKeyboardEvents();
  bindAppEvents();
}
