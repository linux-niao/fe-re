# Nightingale FE 开源增强版

基于 [Nightingale FE](https://github.com/n9e/fe) 9.4.0 进行二次开发(大部分是GPT)，增加 Categraf Agent 管理、远程配置管理、模板管理和 Credential 状态展示能力。

> FE 是独立前端仓库。gRPC 连接和配置推送由 N9E 后端与 Categraf Agent 完成，FE 通过 HTTP API 管理配置并展示管理状态。

## 主要功能

### Agent Management

- Agent 列表、注册审批、拒绝和退役。
- Enrollment Ticket 创建与撤销。
- Machine Fingerprint、Identity Source 展示。
- Credential 状态及非敏感元数据展示。
- 支持按 ident、Agent ID、Fingerprint 搜索（以当前后端/前端实现为准）。

### Remote Config Management

- 远程配置查询、新增、编辑、启用、禁用和删除。
- 配置与 Agent/业务组作用范围管理。
- 服务端主动推送由 N9E gRPC 控制面执行；FE 不直接建立 gRPC 连接。

### Template Management

- 内置模板、自定义模板和主机绑定模板管理。
- 模板分类展示与多模板选择。
- 中英文界面文案。

## 页面入口

| 页面 | 路由 |
|---|---|
| Agent Management | `/categraf-agents` |
| Remote Config Management | `/categraf-configs` |
| Template Management | `/categraf-templates` |

实际菜单权限和路由以当前分支源码为准。

## 安全说明

- FE 不展示 Credential 明文。
- FE 不展示 Credential Digest。
- Credential 状态表示服务端记录状态，不代表客户端当前仍持有明文凭据。
- 最近成功认证时间不应被描述为完整审计日志。

## Documentation

- [Agent 管理](docs/agent-management.md)
- [远程配置管理](docs/remote-config-management.md)
- [模板管理](docs/template-management.md)

## Changelog

- [上游原版变更记录](CHANGELOG-UPSTREAM.md)
- [本项目自定义变更记录](CHANGELOG.md)

## Upstream

https://github.com/n9e/fe
