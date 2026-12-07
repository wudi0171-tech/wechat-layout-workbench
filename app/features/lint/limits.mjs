// 微信公众平台数值上限（查证日期：2026-11-25）
//
// 出处 1：《上传永久素材》最后编辑 2025-07-09
//   https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_addmaterial.html
//   原文：「图片（image）: 10M，支持bmp/png/jpeg/jpg/gif格式」
//   同页说明：草稿正文图片需先经「上传图文消息内的图片获取 URL」接口，仅支持 jpg/png 且小于 1MB。
//
// 出处 2：《新增草稿》最后编辑 2026-11-02
//   https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_add.html
//   原文：content「图文消息的具体内容，支持HTML标签，必须少于2万字符，小于1M」，且会去除 JS、过滤外部图片链接。
//
// 未查证：编辑器粘贴路径下 GIF 的单独上限、正文图片总体积上限。据此只报 warn，不报 error。

export const WECHAT_IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 官方素材库上限 → error
export const WECHAT_DRAFT_IMAGE_MAX_BYTES = 1 * 1024 * 1024; // 草稿正文 uploadimg 接口上限，B5 接入时使用
export const WECHAT_CONTENT_MAX_CHARS = 20000; // 草稿 content 字段上限（按字符计，含标签）
export const WECHAT_CONTENT_MAX_BYTES = 1024 * 1024; // 草稿 content 字段上限 1M

export const GIF_MAX_BYTES = WECHAT_IMAGE_MAX_BYTES; // GIF 属图片格式，同 10M；编辑器侧未查证 → warn
export const TOTAL_IMAGE_MAX_BYTES = 3 * 1024 * 1024; // 未查证：沿用 devlog 2026-11-14 的内部压缩目标 → warn
export const DARK_CONTRAST_MIN = 3; // 反色后 WCAG 大字号 AA 阈值，渐变兜底判定用