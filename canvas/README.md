# streamUI whiteboard · 口述画布

本地入口：<http://127.0.0.1:5207/>。模式切换在左侧，与画布标题左边缘对齐，和绘图工具同排；底部 Live 持续听写。图形是可编辑的 Excalidraw 原生对象；源码已独立同步到 GitHub；未部署线上服务。

## 启动

需要 Node.js 22+、npm，语音建议使用 Chrome。解压源码包后进入 `canvas/`：

```sh
npm ci
npm run dev
```

首次会将依赖中的 Excalidraw 字体和父目录的八类 SVG 预览复制到 `public/`。端口固定为 5207，已占用时启动会报错。`npm run build && npm run preview` 可运行生产版本及相同的本地服务端接口。单独托管 `dist/` 不提供模型接口。

在 canvas 根目录创建不分发的 `.env.local`，只填写服务端配置：

```dotenv
OPENAI_KEY_FILE=/absolute/path/to/openai-key-file
CANVAS_KEY_FILE=/absolute/path/to/google-api-key
CANVAS_EXTRACT_MODEL=gemini-3.8-flash
CANVAS_EXTRACT_THINKING=LOW
```

也支持 `OPENAI_API_KEY`、`GOOGLE_API_KEY` 环境变量。OpenAI 文件可以是包含一个密钥的纯文本、Markdown 或 `.env`。Gemini 文件是原有 Web 精简版使用的纯文本密钥文件，也支持 `WORKBUDDY_DEMO_KEY_FILE`；原本机默认位置继续兼容。不要使用 `VITE_` 前缀存凭据。服务端读取密钥，浏览器、源码包和导出项目不包含密钥。`GET /api/canvas/status` 只报告配置是否可读取，不代表远端鉴权已验证。

## 实际链路

1. `BrowserDictation` 负责持续转写、断线反馈和自动续听。每个语句有稳定 ID、修订号和开始时所属模式。
2. 转写静止 500ms 后调度；持续变化时约每 1 秒调度最新窗口。同一模式在途请求继续处理可用的前缀，后续修订合并等待；开头被改写时取消旧请求。这里不做本地语义分句或预览卡片。
3. Gemini `streamGenerateContent` 只提取短标题、精确原话范围、主题文字和明确说出的任务字段。完整候选一出现即进入 Decisions，无需等整个数组结束。
4. 服务端实际请求 OpenAI `POST /v1/decisions`，使用 `gpt-6-luna` 判断完整性、操作、模块、关联对象、关系和主题。已有语句修订以及重复/编辑目标使用条件化的额外 Decisions 判断。自由文本仍来自提取模型。
5. 每个确认候选立即提交一个 NDJSON `transaction.commit`，内含 `block.upsert`、`edge.upsert`、`group.assign`、`source.attach`（明确删除时为 `block.remove`，关系改口时可移除同源 `edge.remove`）。另有 `metric`、`pending`、`done`、`error`。节点可先出现，后续关系确认后补线。

`POST /api/canvas/live` 输入 mode、boardId、sessionId、requestId、epoch、utterance(id/revision/text)、targetId、recentTranscript 和 objects（含 manualVersion）。输出事件绑定语句修订、原话范围、对象版本、稳定 ID 和事务 ID。客户端验证整个事务后才更新场景，每个事务是一个撤销单元。

不提供本地语义回退。模型不可用时已有图保留，未处理文字留在底部输入和口述记录，可以重试或编辑后发送。原始音频不录制、不保存。

## 两种模式

流程图沿用八类原生组件：步骤、判断、起止、角色、数据存储、容器、连接线、注释。连线绑定节点，拖动后跟随。明确目标优先，选中对象通过输入栏目标 chip 显示；取消 chip 可清除目标。目标不明的修改等待补充。

会议纪要采用主题容器和六类彩色纸张便签：正文居中，类型以 12px 小字标注在右下角。正文与标签是分离的原生文本，随便签移动；标签在缩放后保持右下角锚点。旧便签显示自动升级，保留手动编辑的文字、位置、尺寸和颜色。

六类语义保持不变：

| 类型 | 内容 |
| --- | --- |
| 观点 | 想法、建议和不同意见 |
| 事实 | 用户陈述的信息；不表示已外部核实 |
| 问题 | 疑问、待确认事项 |
| 风险 | 顾虑、限制和影响 |
| 决策 | 明确确定的选择，不把建议升级为共识 |
| 待办 | 明确任务，负责人和期限缺失时留空 |

重复观点追加来源；相反观点分别保留。新主题按内容出现，组内新增便签按网格排布。只有明确关系才画线。选中对象后点目标 chip 可展开原话、时间和转写修订。待办不会发送、分派或创建外部任务。

手动改字、移动和分组受保护；相关对象版本改变会拒绝迟到结果，其他独立新增内容仍可应用。撤销会使在途请求失效并记录已撤销对象；重做由原生历史恢复。两种模式分别保存场景和视角，切换不重启 Live，当前句仍归原模式。手动平移/缩放暂停自动镜头跟随，重新开启 Live 恢复。

## 保存、迁移和导出

本机键为 `voice-diagram-canvas:project:v3`。完整项目保存两份原生场景、语义对象、来源、修订、待处理文字、手动版本和撤销保护信息。v2 项目自动迁入 v3，旧 `voice-diagram-canvas:project:v2` 原值保留；最早的 `voice-diagram-canvas:scene:v1` 同样保留。旧便签不追溯分类。

更多菜单可导入/导出完整 `.canvas.json` 项目，以及 `.excalidraw` 和 SVG 导出。完整项目适合继续口述编辑；后两者用于通用绘图和分享。原生撤销栈属于当前页面会话，刷新后恢复场景、来源修订和保护信息，不恢复 Excalidraw 的完整内存撤销栈。

## 验证

```sh
npm run check             # 单元、模拟流式浏览器与语音/迁移边界
npm run check:sticky      # 布局、便签拖动/改字/缩放、迁移和导出
npm run check:ui          # Harmony 工具、键盘、图标和宽度回归
npm run build
npm run check:production  # 构建产物加载和导出
npm run check:model       # 真实 Gemini + Decisions，有 API 用量
npm run package          # 重建源码包，不包含配置或密钥
```

当前记录见 `qa/decisions-release.md`、`decisions-real.json`、`decisions-browser.json`、`decisions-edge.json` 和 `decisions-human-microphone.json`。真实模型、模拟语音和真人麦克风证据分别记录。历史 `live-*`、`incremental-*` 记录属于较早的批量模型/预览版本，不用于证明当前链路。

性能目标是稳定转写后约 2 秒首块；这是优化目标，当前实测分布见验证记录。复杂口述、网络和模型排队会增加延迟；不使用预览时间代替实际落图时间。当前 Decisions 每次参考最多250 个非连线候选对象（优先选中目标及最近对象）；超大图中未能明确匹配的目标会等待补充。

HarmonyOS Sans、HMSymbol 及自绘扩展图标的来源见 `THIRD-PARTY-NOTICES.md` 和 `public/harmony/icons.json`。当前是 Web 光影风格，不声称为 HarmonyOS 原生系统组件。
