# FE R10 操作区布局补丁

本版本将“刷新”“创建注册批次”“新增配置”从页面全局顶部移入各自列表内容区域的工具栏。

- Agent 管理：Agent 主机 Tab 显示“刷新”；注册批次 Tab 显示“刷新”和“创建注册批次”。
- 配置管理：搜索和目标统计独立一行；配置列表工具栏显示“刷新”和“新增配置”。
- 简体中文刷新按钮使用 `common:btn.reload`，显示“刷新”，不再引用不存在的 `common:btn.refresh`。

只修改前端布局与文案，不需要重新编译 Nightingale 后端或 Categraf。应用后在 FE 根目录运行 `npm ci && npm run build`。
