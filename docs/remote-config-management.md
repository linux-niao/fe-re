# Remote Config 管理

## 页面入口

`/categraf-configs`

## 功能

- 查询远程采集配置。
- 创建、修改、启用、禁用和删除配置。
- 选择配置作用范围及目标 Agent/业务组。
- 由 N9E 后端将配置变更交给 gRPC 控制面推送给在线 Categraf。

## 职责边界

FE 通过 N9E HTTP 管理 API 操作配置，不直接连接 Agent 的 gRPC Stream。实际配置应用、落盘和 ACK 由 Categraf 与 N9E 后端协议完成。
