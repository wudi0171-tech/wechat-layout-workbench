// 前端功能扩展聚合入口。
// app.js 在启动完成后以动态 import 加载本文件并调用 install(app)；这里抛错只会在控制台告警，不影响工作台。
// app（featureApi v1）：getDoc / renderBlocks / renderArticle / getAssetsById / addToolbarAction /
//                       onBeforeCopy / onDocChange / selectBlock / toast / confirm
import { installLint } from './lint/index.mjs';
import { installTemplates } from './templates/index.mjs';

export function install(app) {
  installLint(app);
  installTemplates(app);
}