# @miorin/dsh-plugin-knobs-ui

DeepSeek Harness 插件在详情页绘制细粒度设置（knobs）时共用的 React 组件。

包名表明它不是 DSH 原生设置界面，调节的是模式、显隐、阈值这类细节。
本包提供工作区设置面板样式规范的布局，插件把 DSH 原生控件放进它的槽位。
定位、分发方式与不变量见 [DESIGN.md](DESIGN.md)。

**状态**：尚未发布到 npm，工作区插件以 `link:../../packages/dsh-plugin-knobs-ui` 引用。

## 用法

插件把本包列为 `devDependencies`，构建时内联进客户端产物，`react` 保持外置。

- `KnobsPanel`：根容器。样式按 `scope` 隔离，可选的节标题在聚合包内自动隐藏。
- `KnobRow`：一行设置，含图标、标题、状态点、描述、控件列和一条行内反馈。
- `useKnobSave`、`knobsFeedbackKey`、`knobsFeedbackTone`：保存状态与反馈文案的选择。
- `KNOBS_LABELS`、`withKnobsLabels`：八种语言的反馈文案，并入插件自己的文案表。
- `KNOBS_DANGER_CLASS`：危险操作按钮的样式类。

完整示例见 [README.md](README.md#usage)。
