# @miorin/dsh-plugin-knobs-ui

DeepSeek Harness 插件在详情页绘制细粒度设置（knobs）时共用的 React 组件。

包名表明它不是 DSH 原生设置界面，调节的是模式、显隐、阈值这类细节。
本包提供工作区设置面板样式规范的布局，插件把 DSH 原生控件放进它的槽位。
一行设置代表一组开关时，可以用本包的三态开关显示「部分开启」，DSH 没有这种控件。
定位、分发方式与不变量见 [DESIGN.md](DESIGN.md)。

## 安装与用法

插件把本包列为 `devDependencies`，构建时内联进客户端产物，`react` 与 `@deepseek-ai/*` 保持外置。

```sh
pnpm add -D @miorin/dsh-plugin-knobs-ui
```

- `KnobsPanel`：根容器。样式按 `scope` 隔离（可附带 `styles`），支持标题右侧操作（`headingAction`）、
  聚合包内保留子节标题（`keepHeadingInAggregate`）、标题下的整节说明（`note`）、
  面板级反馈（`feedback`）与列表后插槽（`after`）。
- `KnobRow`：一行设置，含图标、标题、状态点、描述、`extraCopy`、控件列、对齐（`align`，
  传 `below` 时默认 `start`）、行下全宽内容槽（`below`）、窄容器折行（`wrap`）和行内反馈。
- `KnobTextarea`、`KNOBS_TEXTAREA_CLASS`：对齐原生 `Input` 边框、
  焦点环与触控字号的多行 `<textarea>`（`tall` 设为 `132px` 最小高度）。
- `useKnobConfigForm`、`useKnobField`、`useKnobNumberDraft`：分别封装 `ConfigForm` 订阅（`useSyncExternalStore`）、
  单行乐观保存与 `rowFeedback(t, id?)`、以及基于 `useKnobTextDraft` 的数字草稿校验、
  `cancel()` 与重置（支持可选 `onResetValue`）。
- `useKnobTextDraft`：管理文本草稿、失焦时同步外部 `value` 变更（并保留未通过提交的草稿）、
  单行 `Enter` / 多行 `Meta`/`Ctrl`+`Enter` 提交、`Escape` 回退，以及重置按钮防 `blur` 竞态。
- `KnobItem`：用于把定制行纳入列表分隔线和首末行距。
- `useKnobSave`、`knobsFeedbackKey`、`knobsFeedbackTone`：保存状态与反馈文案的选择。
- `KNOBS_LABELS`、`KNOBS_LOCALES`、`withKnobsLabels`：八种语言的反馈文案与 `localOnly` 说明，并入插件自己的文案表。
  设置只存在浏览器存储里时，给 `KnobsPanel` 传 `note={t('localOnly')}`，说明其他浏览器和设备需另行设置。
- `KNOBS_DANGER_CLASS`、`KNOBS_LINK_BUTTON_CLASS`、`KNOBS_PREVIEW_CLASS`、`KNOBS_INPUT_GROUP_CLASS`：
  危险按钮、外链按钮、实时预览与单行输入重置组合的样式类。
- `knobResetButtonProps(label, subject?)`：展开到原生 `Button` 上，得到只显示图标的重置按钮（`32×32`，图标 `14px`）。
  `label` 用作悬停提示和读屏名称；`label` 没有点明重置哪一项时，用 `subject` 传入行标题。
  图标由插件传入原生 `IconRefreshOutlineRegular`，保留文字的情形见[设计记录](DESIGN.md#重置按钮)。
- `knobsCss`、`knobsScopeSelector`：作用域样式表与选择器构建函数。
- `KnobTriSwitch`、`knobTriSwitchCss`：三态开关及其样式，也可以在 `KnobsPanel` 之外使用。
  `state` 取 `off`、`mixed` 或 `on`，用户选择的一端经 `onTarget` 传回。
  请求进行中传 `pendingTarget`，开关停在目标位置并保留焦点。
  放在 `<summary>` 等可点击元素里时，用 `onDragEnd` 给出的截止时间忽略拖动带来的误点。

- `@miorin/dsh-plugin-knobs-ui/host`：零 `react`、零 `@deepseek-ai/*`、零 `zod` 的宿主端辅助子路径，
  提供 `disableAutoSettingsForm`、`readVolatile`、`defineZodLikeSchema`、`createSerialWriteQueue` 与 `softAttachStorageDomain`。

完整示例见 [README.md](README.md#usage)。
