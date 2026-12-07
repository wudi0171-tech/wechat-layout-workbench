// 后端功能扩展聚合入口。
// server.mjs 在核心路由之后、「未知接口」兜底之前调用 register，因此这里注册的路由不会覆盖核心接口。
// 约定：功能接口统一放在 /api/features/<name>/... 下。
import { registerStatic } from './static.mjs';
import { registerTemplates } from './templates.mjs';
import { registerHomeSummary } from './home-summary.mjs';
import { registerHomeMetrics } from './home-metrics.mjs';
import { registerTrash } from './trash.mjs';

export function register(router, ctx = {}) {
  registerStatic(router);
  registerTemplates(router, ctx);
  registerHomeSummary(router, ctx);
  registerHomeMetrics(router, ctx);
  registerTrash(router, ctx);
}