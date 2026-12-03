# ESB Test Tool

一个多协议接口联调测试台。做 ESB / 数据集成时，用来在浏览器里直接发 HTTP、TCP、SOAP、MQ 和数据库请求，同时把服务端模拟和请求日志放在一个界面里。

技术栈：Spring Boot 3.2（Java 21）+ React 18 + Vite + Tailwind CSS。

## 支持的能力

| 模块 | 后端接口 | 说明 |
|---|---|---|
| HTTP 客户端 | `POST /api/http/send` | 自定义 method / headers / body |
| HTTP 服务端模拟 | `/api/http-server/*` | 启停模拟服务、查看收到的请求 |
| TCP 客户端 / 服务端 | `/api/tcp/*`、`/api/tcp-server/*` | 报文收发与请求回放 |
| WebService / SOAP | `/api/webservice/*` | WSDL 解析、报文模板生成、SOAP 发送 |
| WebService 服务端 | `/api/webservice-server/*` | 启停与请求记录 |
| MQ 发布 / 消费 | `/api/mq/publish`、`/api/mq-consumer/*` | Kafka、RabbitMQ、MQTT、AMQP 1.0 |
| 数据库 | `POST /api/database/execute` | MySQL / PostgreSQL / Oracle / SQL Server |
| 日志与持久化 | `/api/log`、`/api/storage/*` | 请求日志、本地配置存储 |

## 本地运行

后端：

```bash
cd backend
mvn spring-boot:run
```

默认端口 `8101`，上下文路径 `/api`。

前端：

```bash
cd frontend
npm install
npm run dev
```

## 安全说明

- 这是一个**本地联调工具**，不是生产网关。默认 `application.yml` 中 CORS 为 `*` 仅便于本地开发，部署到共享环境前必须收紧。
- 连接串、账号和密码在请求体中临时传入，不写入源码，也不随仓库提交。
- 仓库中不包含任何真实业务数据、患者信息、生产地址或凭据。
- 不要把它直接暴露到公网。

## 目录结构

```
backend/   Spring Boot 后端：controller / service / dto / model / util
frontend/  React 前端：按协议划分的组件模块
```

## 相关项目

- [esb-protocol-mcp](https://github.com/wangweifei-504/esb-protocol-mcp) — 把本项目的协议能力封装成 MCP 工具，供 Agent 调用。

## 许可证

MIT © 2026 wangweifei-504
