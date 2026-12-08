# Decisions 逐块画布验证 · 2026-12-07

当前版本 0.3.0；入口 http://127.0.0.1:5207/。本轮没有 Git push 或部署。

## 交付内容

- 实际链路：BrowserDictation → Gemini 流式原话提取 → OpenAI /v1/decisions（gpt-6-luna）→ 原生可编辑节点及绑定连线。删除本地分句预览，旧 analyze 接口不再注册。
- 模式/会话/语句修订归属、500ms 静止调度、连续变化合并、每候选事务与逐块撤销、对象手动版本、去重、撤销墓碑、迟到和乱序修订保护。
- 会议主题＋观点/事实/问题/风险/决策/待办；来源和修订展开，重复追加来源，相反意见分别保留，任务缺失字段保持空值。
- v3 保存语义和原生场景；v2 原存储保留，旧便签不猜分类；完整项目、Excalidraw、SVG 导出。
- 凭据只在服务端读取；当前本机使用用户指定的 OpenAI 文件。源码包采用显式清单，排除 .env.local 和凭据。

## 验证分层

| 证据 | 结果 | 文件 |
| --- | --- | --- |
| 单元与结构校验 | 20 项通过：JSON/SSE、版本迁移、引用/原话、部分流式输出、拒绝/失败、修订/删除保护、关系更正 | decisions-unit.log |
| 模拟模型流 + 模拟语音 | 10 项通过：首块先于响应结束、无预览、ASR 改口、跨模式、拖动绑定、无关手改、失败重试、撤销迟到、导入恢复、桌面/平板 | decisions-browser.json |
| 语音和原生编辑边界 | 8 项通过：权限拒绝、网络错误、自动续听、离页保存、v2 原值备份、八类组件、原生改字、SVG/Excalidraw 导出 | decisions-edge.json |
| Harmony UI | 13 项原生工具/图标/键盘/尺寸检查＋3 项补充回归通过 | harmony-validation.json / harmony-review-validation.json |
| 真实模型及浏览器 | 8 项通过；包含实际 Gemini 和 Decisions，当前轮事务带 OpenAI request ID | decisions-real.json |
| 真人麦克风 | 用户确认首个节点先出现、后续节点和连线正常；未提供精确秒数 | decisions-human-microphone.json |
| 生产构建 | 通过；保留 Excalidraw 上游大 chunk 提示 | decisions-build.log |
| 生产加载与导出 | 通过；无开发 QA helper、无浏览器异常 | production-validation.json |

真实模型覆盖：
- Actual Gemini extraction + gpt-6-luna Decisions creates three editable nodes before ASR final
- Continuous actual model forms decision and two bound branches
- Actual provider corrects same ASR utterance without duplicate node
- Actual meeting classifies six types, topic and explicitly stated task fields
- Repeated idea attaches source without duplicating
- Opposing opinion preserved separately
- Task with absent owner/date keeps them empty
- New topic creates a separate container without moving earlier notes

## 实测延迟

本轮 10 个真实服务请求；语音事件由测试注入，麦克风传输时间不在此测量内。节点时间检查原生 Excalidraw 场景及对应来源修订，连线时间检查原生边对象；没有用预览代替。每行单位为秒。P95 是本小样本的经验分位，不能当作服务承诺。

| 阶段 | 样本数 | 最小 | 中位数 | P95 |
| --- | ---: | ---: | ---: | ---: |
| 最后一次转写更新→提交 | 10 | 0.50 | 0.50 | 0.50 |
| 请求提交→首个完整候选 | 10 | 1.67 | 1.94 | 4.61 |
| 每候选 Decisions（含必要的目标/修订再判断） | 18 | 0.27 | 0.38 | 0.82 |
| 请求提交→首块原生场景应用 | 9 | 2.08 | 2.32 | 5.33 |
| 转写更新→首块原生场景应用 | 9 | 2.59 | 2.82 | 5.83 |
| 请求提交→本请求最后一条连线应用 | 3 | 2.67 | 3.58 | 4.07 |

约 2 秒首块目标尚未稳定达到。当前延迟主要在短文本提取；候选完成后即决策和落图，多候选按顺序立即发出，不等整个口述结束。逐请求记录含每个 candidate、决策分类、关系/对象 ID、事件和耗时。

## 边界与证据限制

- 真人只确认了当前流程图链路的顺序出现和连接；当前六类会议便签及 ASR 改口的真人验证未另行完成，已有真实模型＋模拟 ASR 检查。真人具体等待秒数没有推定。
- 模型不确定或手动保护冲突的结果保留为待处理，输入栏可编辑重试；不伪造节点、不猜删除。
- 最多 250 个非连线候选对象进入 Decisions 选择，选中对象优先。更大画布需进一步检索优化。
- 刷新保存场景、原话修订和保护记录；Excalidraw 内存撤销栈只在当前页面和模式切换中保持。
- 旧 live-* / incremental-* 记录及早期失败诊断留在本机，不计入本次通过证据。
