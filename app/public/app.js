/**
 * InkPress · 排版工作台 — 前端主应用（原生 ES Modules）
 * 严格遵循后端 API 契约：/api/bootstrap, /api/folders, /api/assets, /api/state, /media/*
 */
//
// A7（2026-11-25）：按原 14 段拆成 public/js/*.js 原生 ES 模块（逻辑逐字未改，只加了 import/export）：
//   core（状态/工具/网络）· clipboard（复制导出）· library（左栏组件库）· canvas（画布/检查器）
//   assets（右栏素材库与弹窗）· persistence（保存/模板/换肤/启动 bootstrap）· events（DOM 绑定）
//   views（视图切换/总览）· autoformat-view（一键排版视图）· archive（存档）· features-api（扩展接口）
// 本文件只保留启动入口；渲染引擎、主题、一键排版解析在 /shared/*.mjs（浏览器与 Node 共用）。
import { cacheDom, bindEvents } from './js/events.js';
import { bootstrap } from './js/persistence.js';
import { initRouter } from './js/views.js';

// 启动入口：先绑定 DOM，再拉取数据；数据就绪后按 hash 落地首页 / 文稿 / 编辑器
cacheDom();
bindEvents();
bootstrap().finally(() => initRouter());
