# WeChat Layout Workbench（InkPress · 排版工作台）

[English](README.md) | [简体中文](README.zh-CN.md)

面向 **微信公众号** 与 **小红书** 的本地可视化排版工作台、内联 HTML 组件库与 CLI 渲染工具 —— **零 npm 依赖、零构建步骤、原生 Node.js 24+ ES Modules**。

---

## 核心特性

- **零依赖、零构建**：直接基于 Node.js 24+ 原生 ESM 与浏览器原生模块运行，克隆后无需 `npm install`，直接 `npm start` 启动。
- **61 个微信安全内联组件（9 大分类）**：涵盖标题开头、正文卡片、章节序号、分隔转场、引用金句、图文配图、关注结尾、贴纸表情与 SVG/SMIL 互动组件；全部采用纯内联样式（无 `class`、`<style>`、`<script>`、`on*`），适配微信公众号后台过滤机制与暗黑模式。
- **14 套整篇模板 + 4 套全局换肤 + 8 套一键排版**：基于 6 语义色槽（主色、浅底、边框、标题、正文、次字）实现智能换肤，自动保留用户手动改过的自定义颜色。
- **同构渲染引擎（浏览器 + CLI）**：前端画布与命令行工具（`app/cli.mjs`）共用同一份 `app/shared/engine.mjs`，输出经黄金快照逐字节锁定一致。
- **微信兼容体检（Linter）**：自动检查 HTML、Markdown 或文章 JSON 中的禁用标签、未内嵌的本机图片地址、对比度、SVG/SMIL 数量与字数限制。
- **抗移动素材注册表**：基于体积与首尾 SHA-1 采样指纹的两阶段素材登记（`app/lib/registry.mjs`），移动或重命名本地图片不丢失文章引用，并支持墓碑追踪。
- **Grove 双态工作台与完整编辑体验**：Bento 看板与近 6 个月写作统计、Shadow DOM 缩略图隔离、画布原位编辑、`Ctrl/Cmd + K` 命令面板、自动保存、回收站恢复与局域网只读手机预览服务。
- **233 项自动化测试**：基于 Node 内置 `node:test`，使用 `PORT=0` 与临时 `DATA_DIR`，2 秒内全量跑通，不污染本地数据。

---

## 快速开始

需要 **Node.js >= 24.0.0**，无需安装依赖：

```bash
git clone https://github.com/wudi0171-tech/wechat-layout-workbench.git
cd wechat-layout-workbench
npm start
```

默认仅监听本机 `http://127.0.0.1:5230`（不暴露到局域网），启动后自动打开默认浏览器。

### 常用命令

```bash
# 仅启动服务（不自动打开浏览器）
npm run server

# 启动局域网只读预览服务（便于手机扫码或同网段真机校样）
npm run preview

# 运行全部 233 项自动化测试
npm test
```

---

## CLI 使用示例

```bash
# 列出 61 个组件清单（JSON）
node app/cli.mjs components --json

# 列出 14 套内置模板
node app/cli.mjs themes --json

# 将 Markdown / 文章 JSON / 纯文本渲染为微信可用 HTML（自动内嵌本地图片为 data URI）
node app/cli.mjs render app/tests/fixtures/samples/sample-essay.md --theme liubai --mode wechat --out out.html --json

# 对 Markdown / JSON / HTML 进行微信兼容性体检
node app/cli.mjs lint app/tests/fixtures/samples/sample-essay.md --mode wechat --json
```

退出码约定：`0` 成功 / `1` 输入或参数错误 / `2` 文件读写失败 / `4` 内部异常。

---

## 目录结构

```text
wechat-layout-workbench/
├── launcher.mjs            # 跨平台启动器（启动服务并打开浏览器）
├── package.json            # 零依赖 ESM 项目清单
├── assets/samples/         # 内置 MIT 开源几何示例素材
├── app/
│   ├── server.mjs          # 本地主服务（默认仅 127.0.0.1）
│   ├── preview-server.mjs  # 局域网只读预览服务
│   ├── cli.mjs             # 命令行渲染与体检入口
│   ├── shared/             # 浏览器与 Node 共用的同构引擎、主题与一键排版
│   ├── lib/                # 61 个分类组件、14 套模板、原子存储与素材注册表
│   ├── features/           # Markdown/JSON 导入、体检规则与渲染管线
│   ├── server/             # HTTP 路由与 API 接口
│   ├── public/             # 零构建前端界面（HTML / CSS / JS）
│   └── tests/              # 233 项自动化测试、黄金快照与自包含测试夹具
└── tools/audit/            # 结构、布局、状态与压力审计脚本
```

---

## 本地数据说明

文稿、画布状态、上传素材和自定义模板保存在本地 `app/data/`（已在 `.gitignore` 中排除），不会上传到代码仓库。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。仓库内全部代码、组件模板与内置几何示例图均遵循 MIT 协议。
