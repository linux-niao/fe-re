# Agent 管理页面

## 页面入口

`/categraf-agents`

## 管理能力

- 查看 Agent 注册信息及生命周期状态。
- 审批或拒绝待注册 Agent。
- 退役 Agent。
- 创建和撤销 Enrollment Ticket。
- 查看 Machine Fingerprint、Identity Source。
- 查看 Credential 的非敏感元数据。

## Credential 展示边界

- Active 表示服务端 Credential 记录处于有效状态，不证明客户端当前仍持有凭据明文。
- Credential 明文和 Digest 均不应由 FE 展示。
- `last_used_at` 是最近一次成功认证时间，不是完整认证审计事件列表。
