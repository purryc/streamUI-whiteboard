# streamUI whiteboard

边说边画的可编辑白板：持续转写、逐块识别、生成流程和整理会议观点。基于 Excalidraw，界面支持流程图与会议纪要两种模式。

![streamUI whiteboard](canvas/qa/sticky-1440.png)

## 功能

- 底部 Live 连续语音输入；顶部模式切换和原生绘图工具。
- Gemini 流式提取短文本，OpenAI Decisions 判断模块和关系，确认后逐块落图。
- 八类原生流程组件，节点、分支、绑定连线可编辑。
- 主题＋观点、事实、问题、风险、决策、待办六类便签；类型标在右下角。
- 原话与修订追溯、手动编辑保护、撤销、模式独立保存。
- 完整项目、Excalidraw 和 SVG 导出；没有本地伪造语义节点的回退。

## 本地启动

需要 Node.js 22+、npm；语音建议 Chrome。

```sh
git clone https://github.com/purryc/streamUI-whiteboard.git
cd streamUI-whiteboard/canvas
npm ci
cp .env.example .env.local
# 在 .env.local 填写本机密钥文件路径
npm run dev
```

打开 http://127.0.0.1:5207/。密钥只由本地服务端读取，不会发送到浏览器，也不包含在仓库内。没有配置模型凭据时仍可手动绘图；语音自动生成需要两家模型服务。

```sh
npm run check
npm run check:sticky
npm run build
npm run check:production
```

浏览器检查使用已安装的 Google Chrome；开发浏览器测试需先启动 `npm run dev`。`npm run check:model` 会调用真实模型并产生 API 用量。

## 目录与说明

- [详细启动、配置与数据格式](canvas/README.md)
- [Decisions 链路验证](canvas/qa/decisions-release.md)
- [便签和布局验证](canvas/qa/sticky-release.md)
- [第三方字体与图标声明](canvas/THIRD-PARTY-NOTICES.md)

此仓库是本地应用源码，不包含线上部署。历史验证报告保留其原始日期；不代表每次克隆都重新完成真人麦克风验收。
