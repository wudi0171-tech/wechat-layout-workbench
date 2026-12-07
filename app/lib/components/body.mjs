// 组件分类：正文卡片（body）· 15 个
// A3（2026-11-25）：从 lib/ai-components.js 原文逐字搬出，未改任何字段；组件总顺序由 ai-components.js 的 COMPONENT_ORDER 决定。

export const components = [
  {
    id: 'body-paragraph',
    name: '长文段落',
    categoryId: 'body',
    layer: 'content',
    description: '跟随全局阅读密度的长文正文；用 ==文字== 标记重点，三种暗黑安全高亮（荧光笔/虚线批注/浅底胶囊）',
    params: [
      { key: 'content', label: '正文内容（==重点== 可高亮）', type: 'textarea', default: '很多值得记住的瞬间，往往发生在一天的边缘。煮水等待沸腾的三分钟、傍晚阳台斜进来的半格光影，或者翻旧书时掉出来的一张车票。\n\n排版也是如此，==克制的留白和舒适的行距==，能让文字自己呼吸。' },
      { key: 'fontSize', label: '字号 (0=跟随全局)', type: 'number', default: 0, globalFallback: 'bodySize' },
      { key: 'align', label: '对齐方式', type: 'select', default: 'left', options: ['left', 'justify', 'center'] },
      { key: 'textColor', label: '文字颜色', type: 'color', default: '#30332e' },
      { key: 'highlight', label: '重点高亮样式', type: 'select', default: 'line', options: [
        { value: 'line', label: '底边虚线批注（微信检测全稳）' },
        { value: 'pen', label: '半透明荧光笔（微信暗黑提示风险）' },
        { value: 'capsule', label: '温润浅底胶囊（暗黑安全）' },
        { value: 'none', label: '不高亮' }
      ] },
      { key: 'highlightColor', label: '高亮主色', type: 'color', default: '#8C6239' }
    ],
    template: `
<section style="margin: 0 0 {{gPG}}px; box-sizing: border-box;">
  <p style="margin: 0; font-size: {{fontSize}}px; line-height: {{gLH}}; letter-spacing: {{gLS}}px; color: {{textColor}}; text-align: {{align}};">{{content}}</p>
</section>`.trim()
  },
  {
    id: 'step-card',
    name: '签条步骤卡',
    categoryId: 'body',
    layer: 'content',
    description: '索引卡式步骤说明，编号标签搭配细线分割，适配多种栏目情绪',
    params: [
      { key: 'stepNo', label: '步骤编号', type: 'text', default: 'STEP 01' },
      { key: 'title', label: '步骤标题', type: 'text', default: '先确定文章的呼吸节奏' },
      { key: 'desc', label: '步骤说明', type: 'textarea', default: '把长段落拆成三到四行一组，每隔两段留出一次视觉停顿，让手机屏幕上的阅读不至于压迫。' },
      { key: 'accentColor', label: '标签主色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#fbfaf6' },
      { key: 'badgeBg', label: '签条底色', type: 'color', default: '#eef4e8' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#e2ddd0' },
      { key: 'titleColor', label: '标题颜色', type: 'color', default: '#30332e' },
      { key: 'textColor', label: '正文颜色', type: 'color', default: '#5c6057' },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          stepNo: 'NOTE 01',
          accentColor: '#262626',
          bgColor: '#ffffff',
          badgeBg: '#f3f3f1',
          borderColor: '#e5e5e3',
          titleColor: '#1d1d1f',
          textColor: '#666668',
          radius: 2
        }
      },
      {
        id: 'night-reading',
        name: '夜读叙事',
        params: {
          stepNo: 'CHAPTER 01',
          accentColor: '#c8b89a',
          bgColor: '#222524',
          badgeBg: '#303432',
          borderColor: '#363a38',
          titleColor: '#f3efe6',
          textColor: '#c5c1b6',
          radius: 8
        }
      },
      {
        id: 'urban-documentary',
        name: '城市纪实',
        params: {
          stepNo: 'STOP 01',
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          badgeBg: '#efe0d4',
          borderColor: '#e0d1c5',
          titleColor: '#362923',
          textColor: '#6b5549',
          radius: 4
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          stepNo: 'INDEX 01',
          accentColor: '#3a6b88',
          bgColor: '#f3f7f9',
          badgeBg: '#e1edf3',
          borderColor: '#cfe0e9',
          titleColor: '#20333f',
          textColor: '#4d6473',
          radius: 4
        }
      },
      {
        id: 'easy-living',
        name: '轻松生活',
        params: {
          stepNo: 'STEP 01',
          accentColor: '#5e8e3e',
          bgColor: '#fbfaf6',
          badgeBg: '#eef4e8',
          borderColor: '#e2ddd0',
          titleColor: '#30332e',
          textColor: '#5c6057',
          radius: 10
        }
      }
    ],
    template: `
<section style="margin: 20px 0; padding: 18px 20px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px; box-sizing: border-box;">
  <section style="display: flex; align-items: center; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid {{borderColor}};">
    <span style="display: inline-block; padding: 3px 10px; border-radius: 4px; background-color: {{badgeBg}}; color: {{accentColor}}; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; margin-right: 10px; flex-shrink: 0;">{{stepNo}}</span>
    <span style="font-size: 15px; font-weight: 700; color: {{titleColor}}; line-height: 1.45; letter-spacing: 0.04em;">{{title}}</span>
  </section>
  <p style="margin: 0; font-size: 14px; line-height: 1.85; color: {{textColor}}; letter-spacing: 0.05em;">{{desc}}</p>
</section>`.trim()
  },
  {
    id: 'timeline-item',
    name: '手账时间轴',
    categoryId: 'body',
    layer: 'content',
    description: '时间锚点配便签正文，适合城市步行纪实、夜读片段与旅行时间线',
    params: [
      { key: 'time', label: '时间节点', type: 'text', default: '17:30 · 傍晚散步' },
      { key: 'heading', label: '事件小标题', type: 'text', default: '拐进巷口那家刚亮灯的面包房' },
      { key: 'detail', label: '细节记录', type: 'textarea', default: '刚出炉的碱水包带着麦香，店主在黑板上写下今日限定口味。顺手拍了一张门头的暖光。' },
      { key: 'accentColor', label: '节点圆点色', type: 'color', default: '#5e8e3e' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#f5f2ea' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#e6e1d3' },
      { key: 'lineColor', label: '轴线颜色', type: 'color', default: '#e2ddd0' },
      { key: 'titleColor', label: '标题颜色', type: 'color', default: '#30332e' },
      { key: 'textColor', label: '正文颜色', type: 'color', default: '#5c6057' },
      { key: 'radius', label: '圆角 (px)', type: 'number', default: 8 }
    ],
    variants: [
      {
        id: 'minimal-editorial',
        name: '留白编辑',
        params: {
          time: '17:30 · 傍晚散步',
          accentColor: '#262626',
          bgColor: '#ffffff',
          borderColor: '#e5e5e3',
          lineColor: '#e5e5e3',
          titleColor: '#1d1d1f',
          textColor: '#666668',
          radius: 2
        }
      },
      {
        id: 'night-reading',
        name: '夜读叙事',
        params: {
          time: '23:15 · 深夜电台',
          accentColor: '#c8b89a',
          bgColor: '#222524',
          borderColor: '#363a38',
          lineColor: '#3f4340',
          titleColor: '#f3efe6',
          textColor: '#c5c1b6',
          radius: 8
        }
      },
      {
        id: 'urban-documentary',
        name: '城市纪实',
        params: {
          time: '16:40 · 西街巷口',
          accentColor: '#a6563c',
          bgColor: '#f8f2ec',
          borderColor: '#e0d1c5',
          lineColor: '#dcc7b7',
          titleColor: '#362923',
          textColor: '#6b5549',
          radius: 4
        }
      },
      {
        id: 'geo-humanities',
        name: '地理人文',
        params: {
          time: 'DAY 02 · 山谷渡口',
          accentColor: '#3a6b88',
          bgColor: '#f3f7f9',
          borderColor: '#cfe0e9',
          lineColor: '#c6d9e3',
          titleColor: '#20333f',
          textColor: '#4d6473',
          radius: 4
        }
      },
      {
        id: 'easy-living',
        name: '轻松生活',
        params: {
          time: '17:30 · 傍晚散步',
          accentColor: '#5e8e3e',
          bgColor: '#f5f2ea',
          borderColor: '#e6e1d3',
          lineColor: '#e2ddd0',
          titleColor: '#30332e',
          textColor: '#5c6057',
          radius: 10
        }
      }
    ],
    template: `
<section style="margin: 20px 0; box-sizing: border-box;">
  <section style="display: flex; align-items: center; margin-bottom: 10px;">
    <span style="display: inline-block; width: 8px; height: 8px; border-radius: 99px; background-color: {{accentColor}}; margin-right: 10px; flex-shrink: 0;"></span>
    <span style="font-size: 12px; font-weight: 700; color: {{accentColor}}; letter-spacing: 0.1em; margin-right: 12px; flex-shrink: 0;">{{time}}</span>
    <section style="flex: 1; height: 1px; background-color: {{lineColor}};"></section>
  </section>
  <section style="margin-left: 16px; padding: 15px 18px; background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: {{radius}}px;">
    {{#if heading}}
    <p style="margin: 0 0 7px; font-size: 15px; font-weight: 700; color: {{titleColor}}; line-height: 1.5; letter-spacing: 0.04em;">{{heading}}</p>
    {{/if}}
    <p style="margin: 0; font-size: 14px; line-height: 1.85; color: {{textColor}}; letter-spacing: 0.05em;">{{detail}}</p>
  </section>
</section>`.trim()
  },
  {
    id: 'info-card',
    name: '档案信息卡',
    categoryId: 'body',
    layer: 'content',
    description: '带抬头眉栏的清单与备忘卡，适合参数、贴士、书影推荐汇总',
    params: [
      { key: 'tag', label: '眉栏标签', type: 'text', default: '本期备忘 · NOTE' },
      { key: 'title', label: '卡片标题', type: 'text', default: '拍摄与排版小贴士' },
      { key: 'items', label: '条目内容（换行分隔）', type: 'textarea', default: '器材：随身卡片机 / 35mm 焦段\n色调：暖纸底 + 低饱和自然光\n建议：单张图片宽度控制在 1080px 以内' },
      { key: 'bgColor', label: '底纸颜色', type: 'color', default: '#f5f2ea' },
      { key: 'accentColor', label: '眉栏主色', type: 'color', default: '#5e8e3e' },
      { key: 'borderStyle', label: '外框线型', type: 'select', default: 'solid', options: [
        { value: 'solid', label: '实线模块化' },
        { value: 'dashed', label: '虚线手账风' }
      ] }
    ],
    template: `
<section style="margin: 22px 0; background-color: {{bgColor}}; border: 1px {{borderStyle}} #e2ddd0; border-radius: 8px; overflow: hidden; box-sizing: border-box;">
  <section style="padding: 11px 18px; background-color: #fbfaf6; border-bottom: 1px solid #e2ddd0; display: flex; align-items: center; justify-content: space-between;">
    <span style="font-size: 13px; font-weight: 700; color: #30332e; letter-spacing: 0.06em;">{{title}}</span>
    {{#if tag}}
    <span style="font-size: 10.5px; color: {{accentColor}}; letter-spacing: 0.14em; font-weight: 600;">{{tag}}</span>
    {{/if}}
  </section>
  <section style="padding: 15px 18px;">
    <p style="margin: 0; font-size: 14px; line-height: 1.92; color: #474b44; letter-spacing: 0.04em;">{{items}}</p>
  </section>
</section>`.trim()
  },
  {
    id: 'margin-note',
    name: '页边批注',
    categoryId: 'body',
    layer: 'content',
    description: '留白版式小巧思：右对齐页边批注，细左线，文艺呼吸感',
    params: [
      { key: 'text', label: '批注', type: 'textarea', default: '留白不是空，是给读者留的座位。' },
      { key: 'accentColor', label: '线色', type: 'color', default: '#5e8e3e' }
    ],
    template: `
<section style="margin: 18px 0; display: flex; justify-content: flex-end; box-sizing: border-box;">
  <section style="max-width: 70%; border-left: 2px solid {{accentColor}}; padding-left: 12px; text-align: left;">
    <p style="margin: 0; font-size: 12px; line-height: 1.8; color: #8a8e84; letter-spacing: 0.06em;">{{text}}</p>
  </section>
</section>`.trim()
  },
  {
    id: 'geo-coord',
    name: '地理坐标签',
    categoryId: 'body',
    layer: 'content',
    description: '地理人文小巧思：等宽坐标 + 海拔签',
    params: [
      { key: 'coord', label: '坐标', type: 'text', default: 'N30°15′ E120°09′' },
      { key: 'alt', label: '海拔/备注', type: 'text', default: '海拔 12m · 湖岸' },
      { key: 'accentColor', label: '签色', type: 'color', default: '#527789' }
    ],
    template: `
<section style="margin: 14px 0; box-sizing: border-box;">
  <span style="display: inline-block; padding: 4px 10px; background-color: #eef2f4; border-radius: 4px; font-size: 11px; color: {{accentColor}}; letter-spacing: 0.08em; font-family: 'SF Mono', Consolas, monospace;">⌖ {{coord}} · {{alt}}</span>
</section>`.trim()
  },
  {
    id: 'city-transit',
    name: '城市交通签',
    categoryId: 'body',
    layer: 'content',
    description: '城市纪实小巧思：等宽时间/线路/天气签',
    params: [
      { key: 'time', label: '时间', type: 'text', default: '18:40' },
      { key: 'line', label: '线路/地点', type: 'text', default: '地铁 2 号线' },
      { key: 'weather', label: '天气', type: 'text', default: '晴' },
      { key: 'accentColor', label: '签色', type: 'color', default: '#a6634b' }
    ],
    template: `
<section style="margin: 14px 0; box-sizing: border-box;">
  <span style="display: inline-block; padding: 4px 10px; border: 1px solid #e2ddd0; border-radius: 4px; font-size: 11px; color: {{accentColor}}; letter-spacing: 0.08em; font-family: 'SF Mono', Consolas, monospace;">{{time}} · {{line}} · {{weather}}</span>
</section>`.trim()
  },
  {
    id: 'recommend-card',
    name: '好物私藏推荐卡',
    categoryId: 'body',
    layer: 'content',
    description: '单品推荐：名称 + 推荐指数胶囊 + 描述 + 适用场景',
    params: [
      { key: 'name', label: '好物名称', type: 'text', default: '🕯️ 手工大豆蜡木芯香薰蜡烛' },
      { key: 'rating', label: '推荐指数', type: 'text', default: '私藏爱用 ★★★★★' },
      { key: 'desc', label: '推荐描述', type: 'textarea', default: '木质烛芯点燃时会有轻微的壁炉柴火噼啪声，前调是清冽的佛手柑，后调慢慢沉入温暖的雪松与檀木，非常适合雨天夜读时点亮。' },
      { key: 'scene', label: '适用场景', type: 'text', default: '💡 适用场景：睡前阅读 / 居家办公 / 冬日独处' },
      { key: 'accentColor', label: '主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '指数色', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '边框细线', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '描述字色', type: 'color', default: '#5C4F42' },
      { key: 'mutedColor', label: '场景字色', type: 'color', default: '#8A7E72' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 10px; padding: 18px 20px; margin: 26px 0; box-sizing: border-box;">
  <section style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed {{borderColor}}; padding-bottom: 10px; margin-bottom: 12px;">
    <span style="font-size: 15px; font-weight: 600; color: {{accentColor}};">{{name}}</span>
    <span style="background-color: #FFFDF9; border: 1px solid {{borderColor}}; color: {{secondaryColor}}; font-size: 11.5px; padding: 2px 8px; border-radius: 12px;">{{rating}}</span>
  </section>
  <p style="margin: 0 0 10px 0; font-size: 13.5px; color: {{textColor}}; line-height: 1.8; text-align: justify;">{{desc}}</p>
  <p style="margin: 0; font-size: 12px; color: {{mutedColor}};">{{scene}}</p>
</section>`.trim()
  },
  {
    id: 'spec-card',
    name: '两栏参数卡',
    categoryId: 'body',
    layer: 'content',
    description: '左名右值虚线对齐清单，食谱 / 手冲 / 探店 / 配方参数适用',
    params: [
      { key: 'title', label: '参数卡标题', type: 'text', default: '☕ 今日手冲记录 · 埃塞俄比亚日晒耶加' },
      { key: 'rows', label: '参数行（名称：值，换行分隔）', type: 'pairs', default: '粉水比例：15g 粉 : 225ml 水 (1:15)\n冲煮水温：91°C（浅中烘）\n风味主调：柑橘 · 茉莉花香 · 蜂蜜尾韵' },
      { key: 'accentColor', label: '标题主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#FAF6F0' },
      { key: 'borderColor', label: '虚线颜色', type: 'color', default: '#EADFD2' },
      { key: 'mutedColor', label: '名称字色', type: 'color', default: '#8A7E72' },
      { key: 'textColor', label: '数值字色', type: 'color', default: '#3E362E' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border-radius: 10px; padding: 16px 20px; margin: 26px 0; font-size: 13.5px; color: {{textColor}}; box-sizing: border-box;">
  <p style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: {{accentColor}};">{{title}}</p>
  {{rows}}
</section>`.trim()
  },
  {
    id: 'qa-bubbles',
    name: '问答对话气泡',
    categoryId: 'body',
    layer: 'content',
    description: 'Q/A 圆徽 + 异色气泡，读者来信与内心问答适用',
    params: [
      { key: 'question', label: '提问内容', type: 'textarea', default: '总是觉得下班回家后时间过得飞快，怎么才能拥有充实的夜晚？' },
      { key: 'answer', label: '回答内容', type: 'textarea', default: '先从“进门后半小时不坐进沙发刷手机”开始。冲个热水澡、换上舒服的家居服，把工作与生活的界限先用仪式感切开。' },
      { key: 'accentColor', label: '答主色', type: 'color', default: '#8C6239' },
      { key: 'bgColor', label: '问气泡底', type: 'color', default: '#FAF6F0' },
      { key: 'paperColor', label: '答气泡底', type: 'color', default: '#FFFDF9' },
      { key: 'borderColor', label: '问边框色', type: 'color', default: '#EADFD2' },
      { key: 'textColor', label: '答字色', type: 'color', default: '#3E362E' },
      { key: 'softColor', label: '问字色', type: 'color', default: '#5C4F42' }
    ],
    template: `
<section style="margin: 26px 0;">
  <section style="display: flex; align-items: flex-start; margin-bottom: 14px;">
    <span style="display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%; background-color: {{borderColor}}; color: {{accentColor}}; font-size: 12px; font-weight: 600; margin-right: 10px; flex-shrink: 0;">Q</span>
    <section style="background-color: {{bgColor}}; border: 1px solid {{borderColor}}; border-radius: 0 12px 12px 12px; padding: 12px 16px; font-size: 13.5px; color: {{softColor}}; line-height: 1.75;">{{question}}</section>
  </section>
  <section style="display: flex; align-items: flex-start;">
    <span style="display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%; background-color: {{accentColor}}; color: #FFFDF9; font-size: 12px; font-weight: 600; margin-right: 10px; flex-shrink: 0;">A</span>
    <section style="background-color: {{paperColor}}; border: 1px solid {{accentColor}}; border-radius: 0 12px 12px 12px; padding: 12px 16px; font-size: 13.5px; color: {{textColor}}; line-height: 1.75;">{{answer}}</section>
  </section>
</section>`.trim()
  },
  {
    id: 'before-after',
    name: '温柔蜕变对照卡',
    categoryId: 'body',
    layer: 'content',
    description: '旧状态灰调 vs 新习惯暖调，直观传达改变方法',
    params: [
      { key: 'beforeLabel', label: '过去标签', type: 'text', default: '✕ 过去的周末' },
      { key: 'afterLabel', label: '现在标签', type: 'text', default: '✓ 现在的周末' },
      { key: 'before', label: '过去状态', type: 'textarea', default: '报复性熬夜到凌晨两点，第二天中午醒来头昏脑胀，在自责中度过周日下午。' },
      { key: 'after', label: '现在状态', type: 'textarea', default: '周六早上九点去逛早市买鲜花，下午留出两小时泡茶看书，周一清晨依然神清气爽。' },
      { key: 'accentColor', label: '现在主色', type: 'color', default: '#8C6239' },
      { key: 'oldColor', label: '过去线色', type: 'color', default: '#B8ACA0' },
      { key: 'oldBg', label: '过去底色', type: 'color', default: '#F7F3EE' },
      { key: 'oldText', label: '过去字色', type: 'color', default: '#7A6F64' },
      { key: 'bgColor', label: '现在底色', type: 'color', default: '#FAF6F0' },
      { key: 'textColor', label: '现在字色', type: 'color', default: '#3E362E' }
    ],
    template: `
<section style="margin: 26px 0;">
  <section style="background-color: {{oldBg}}; border-left: 3px solid {{oldColor}}; border-radius: 0 8px 8px 0; padding: 12px 16px; margin-bottom: 10px; font-size: 13.5px; color: {{oldText}}; line-height: 1.8; box-sizing: border-box;">
    <strong style="color: {{oldText}};">{{beforeLabel}}：</strong>{{before}}
  </section>
  <section style="background-color: {{bgColor}}; border-left: 3px solid {{accentColor}}; border-radius: 0 8px 8px 0; padding: 12px 16px; font-size: 13.5px; color: {{textColor}}; line-height: 1.8; box-sizing: border-box;">
    <strong style="color: {{accentColor}};">{{afterLabel}}：</strong>{{after}}
  </section>
</section>`.trim()
  },
  {
    id: 'routine-timeline',
    name: '日常时间轴卡',
    categoryId: 'body',
    layer: 'content',
    description: '虚线竖轨 + 多时刻记录，晨间 / 晚间 Routine 适用',
    params: [
      { key: 'title', label: '时间轴标题', type: 'text', default: '🕰️ 我的晚间松弛时间轴（21:00 - 23:00）' },
      { key: 'entries', label: '时刻行（时间｜内容，换行分隔）', type: 'timeline', default: '21:00｜调暗客厅主灯，只留一盏 2700K 暖黄落地灯。\n21:30｜将手机放在客厅充电，带一本纸质书进卧室。\n22:30｜涂护手霜，听着白噪音雨声安然入睡。' },
      { key: 'accentColor', label: '时刻主色', type: 'color', default: '#8C6239' },
      { key: 'secondaryColor', label: '竖轨虚线', type: 'color', default: '#D9A773' },
      { key: 'bgColor', label: '卡片底色', type: 'color', default: '#FAF6F0' },
      { key: 'textColor', label: '内容字色', type: 'color', default: '#3E362E' }
    ],
    template: `
<section style="background-color: {{bgColor}}; border-radius: 10px; padding: 18px 20px; margin: 26px 0; box-sizing: border-box;">
  <p style="margin: 0 0 14px 0; font-size: 14px; font-weight: 600; color: {{accentColor}};">{{title}}</p>
  <section style="border-left: 1.5px dashed {{secondaryColor}}; padding-left: 14px; margin-left: 6px;">
    {{entries}}
  </section>
</section>`.trim()
  },
  {
    id: 'trio-card',
    name: '三栏节点卡',
    categoryId: 'body',
    layer: 'content',
    description: '三栏并列节点/元信息卡（inline-block 非 flex）：物候三候、三原则、三步骤等并列语义适用',
    params: [
      { key: 'label', label: '卡眉', type: 'text', default: '— 霜降三候 —' },
      { key: 'node1', label: '节点一', type: 'text', default: '一候豺乃祭兽' },
      { key: 'node2', label: '节点二', type: 'text', default: '二候草木黄落' },
      { key: 'node3', label: '节点三', type: 'text', default: '三候蛰虫咸俯' },
      { key: 'accentColor', label: '卡眉色', type: 'color', default: '#B69156' },
      { key: 'bgColor', label: '卡底', type: 'color', default: '#F9F5EE' },
      { key: 'borderColor', label: '卡框', type: 'color', default: '#E3D6C3' },
      { key: 'textColor', label: '节点字色', type: 'color', default: '#2E2723' }
    ],
    template: `<section style="border: 1px solid {{borderColor}}; background-color: {{bgColor}}; padding: 16px 12px; margin: 0 0 26px 0; text-align: center;"><p style="margin: 0 0 10px 0; font-size: 12px; color: {{accentColor}}; letter-spacing: 2px;">{{label}}</p><p style="margin: 0; font-size: 13.5px; color: {{textColor}}; font-weight: 600; line-height: 1.8;"><span style="display: inline-block; width: 32%; vertical-align: top;">{{node1}}</span><span style="display: inline-block; width: 32%; vertical-align: top;">{{node2}}</span><span style="display: inline-block; width: 32%; vertical-align: top;">{{node3}}</span></p></section>`.trim()
  },
  {
    id: 'digest-entry',
    name: '精选条目卡',
    categoryId: 'body',
    layer: 'content',
    description: '周刊/合集条目卡：类型标签可选（缺省不渲染，无带货感）+ 标题 + 推荐理由',
    params: [
      { key: 'tag', label: '类型标签（可选）', type: 'text', default: '', optional: true },
      { key: 'title', label: '条目标题', type: 'text', default: '《如何建立个人的数字花园与长期知识复利》' },
      { key: 'reason', label: '推荐理由', type: 'textarea', default: '摒弃传统的文件夹层级分类，用双向链接与主题地图让零散笔记在三年后依然能产生连接。' },
      { key: 'accentColor', label: '主色', type: 'color', default: '#3730A3' },
      { key: 'secondaryColor', label: '标签色', type: 'color', default: '#0D9488' },
      { key: 'bgColor', label: '卡底', type: 'color', default: '#FAFAFA' },
      { key: 'borderColor', label: '卡框', type: 'color', default: '#E5E7EB' },
      { key: 'textColor', label: '标题字色', type: 'color', default: '#111827' },
      { key: 'mutedColor', label: '理由字色', type: 'color', default: '#4B5563' }
    ],
    template: `<section style="border: 1px solid {{borderColor}}; border-radius: 10px; padding: 16px 18px; margin: 0 0 18px 0; background-color: {{bgColor}};">{{#if tag}}<section style="margin: 0 0 8px 0;"><span style="display: inline-block; background-color: {{bgColor}}; border: 1px solid {{secondaryColor}}; color: {{secondaryColor}}; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 4px;">{{tag}}</span></section>{{/if}}<p style="margin: 0 0 8px 0; font-size: 15.5px; font-weight: 700; color: {{textColor}};">{{title}}</p><p style="margin: 0; font-size: 13.5px; color: {{mutedColor}}; line-height: 1.8;">{{reason}}</p></section>`.trim()
  },
  {
    id: 'linen-card',
    name: '亚麻留白卡',
    categoryId: 'body',
    layer: 'content',
    description: '亚麻底无边框留白卡 + 顶部细虚线：强留白呼吸，原则、按语、辑末小结适用',
    params: [
      { key: 'title', label: '卡眉（可选）', type: 'text', default: '' },
      { key: 'content', label: '卡文', type: 'textarea', default: '少一点物，多一点空。收纳不是把东西藏起来，是给每件物留一个固定的家。' },
      { key: 'bgColor', label: '亚麻底', type: 'color', default: '#F7F6F2' },
      { key: 'borderColor', label: '顶部虚线', type: 'color', default: '#E5E2DC' },
      { key: 'textColor', label: '卡文字色', type: 'color', default: '#33312E' },
      { key: 'mutedColor', label: '卡眉字色', type: 'color', default: '#8C867E' }
    ],
    template: `<section style="background-color: {{bgColor}}; border-top: 1px dashed {{borderColor}}; padding: 22px 20px; margin: 0 0 26px 0;">{{#if title}}<p style="margin: 0 0 10px 0; font-size: 12px; color: {{mutedColor}}; letter-spacing: 2px;">{{title}}</p>{{/if}}<p style="margin: 0; font-size: 15px; color: {{textColor}}; line-height: 2;">{{content}}</p></section>`.trim()
  }
];
