# Custom Changelog

本文件只记录本项目相对 Nightingale FE 上游的定制变更。上游原版变更记录请查看 [CHANGELOG-UPSTREAM.md](CHANGELOG-UPSTREAM.md)。

## Agent Credential Inspection

- Agent 列表增加 Credential 状态展示：Active、Missing、Revoked、Expired 等服务端记录状态。
- 展示 Credential 非敏感标识、Scope、创建/过期/撤销时间及最近成功认证时间（字段是否可见以当前 API/FE 实现为准）。
- Agent 详情展示完整 Machine Fingerprint 和 Identity Source。
- 支持复制 Fingerprint。
- 不向前端返回 Credential 明文或 Digest。

## Agent Management

- 新增 Agent 管理页面及 `/categraf-agents` 路由。
- 支持 Agent 注册审批、拒绝和退役。
- 支持 Enrollment Ticket 创建与撤销。
- 支持中英文界面文案。

## Remote Config Management

- 新增远程配置管理页面及 `/categraf-configs` 路由。
- 支持配置查询、新增、编辑、启用、禁用和删除。
- 支持关联 Agent、业务组及配置作用范围。
- gRPC 主动配置推送由后端服务完成；FE 通过管理 API 操作配置，不直接持有 gRPC 长连接。

## Template Management

- 新增模板管理页面及 `/categraf-templates` 路由。
- 支持内置模板、自定义模板和主机绑定模板展示。
- 支持按模板类别分组选择及多模板选择。
- 增加中英文语言资源。

## 版本记录说明

R9～R15 为项目内部开发迭代编号，不代表 Nightingale FE 官方版本号。请以 Git 提交历史和实际 Tag 为准。
