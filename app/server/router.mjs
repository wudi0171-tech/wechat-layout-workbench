// 极简路由（A6）：按注册顺序匹配，第一个命中的处理器生效。
// pattern 为字符串时精确匹配 pathname；为 RegExp 时捕获组按顺序放进 params。
// method 为 '*' 时匹配任意方法。处理器签名：(req, res, { url, params, ctx })。
export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler) => { routes.push({ method, pattern, handler }); };
  return {
    add,
    get: (p, h) => add('GET', p, h),
    post: (p, h) => add('POST', p, h),
    patch: (p, h) => add('PATCH', p, h),
    delete: (p, h) => add('DELETE', p, h),
    /** 返回命中的 { handler, params }，或 null */
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== '*' && r.method !== method) continue;
        if (typeof r.pattern === 'string') {
          if (r.pattern === pathname) return { handler: r.handler, params: [] };
        } else {
          const m = pathname.match(r.pattern);
          if (m) return { handler: r.handler, params: m.slice(1) };
        }
      }
      return null;
    },
    get size() { return routes.length; },
  };
}
