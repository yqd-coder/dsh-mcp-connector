# dsh-mcp-connector

DeepSeek Harness 插件：在设置页面中配置 MCP 服务器（地址 + 可选 Bearer 密钥，
密钥可为空），并通过内置 MCP 管理器连接。

## 功能

- 设置页面（插件 → MCP 连接器）：添加、编辑、启用、停用、移除 MCP 服务器。
- Streamable HTTP 传输，Bearer 令牌可选，留空即匿名连接。
- 令牌经 DSH 凭据服务存储（`MCP_<名称>_TOKEN`），管理器注册中以
  `Bearer ${credential:...}` 模板引用，明文不落入 profile 配置。
- 对应常见 `[mcp_servers.<name>]`（url + bearer_token_env_var）配置风格。

## 安装

Web 界面 **插件 → 添加插件** 选择本目录，然后启用 **MCP 连接器**。
依赖 DSH 内置的 `@deepseek-ai/dsh-mcp-manager`。

## 使用

1. 打开 **插件 → MCP 连接器**。
2. **添加服务器**：名称、地址、可选密钥。
3. 保存后服务器即连接，工具以 `mcp__<名称>__<工具>` 提供给 Agent。

完整文档见 [README.md](./README.md) 与 [docs/](./docs/)。

## 许可证

[MIT](./LICENSE)
