# @miorin/dsh-plugin-knobs-ui

DeepSeek Harness 插件在详情页绘制细粒度设置（knobs）时共用的 React 组件。

包名表明它不是 DSH 原生设置界面，调节的是模式、显隐、阈值这类细节。
组件组合 DSH 原生 UI 组件与主题 token；插件把本包列为 `devDependencies`，构建时内联进各自的客户端产物。

**状态**：设计阶段，尚未发布。定位、分发方式与不变量见 [DESIGN.md](DESIGN.md)。
