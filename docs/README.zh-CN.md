# dsh-mcp-connector 中文文档

[English](../README.md) | 简体中文

DeepSeek Harness（DSH）插件：在设置页面中配置 MCP（Model Context Protocol）
服务器——填写地址与可选的 Bearer 密钥（以凭据引用方式安全存储），插件通过内置
MCP 管理器挂载服务器，其工具以 `mcp__<服务器名>__<工具名>` 的形式提供给 Agent
使用。

## 功能特性

- **配置页面**：在 *插件 → MCP 连接器* 下添加、编辑、启用、停用与删除 MCP 服务器。
- **Streamable HTTP 传输**，支持可选的 Bearer 密钥。
- **密钥可为空**：未配置密钥时按匿名方式连接。
- **密钥不落入配置文件**：令牌通过 DSH 凭据服务存储，在管理器注册中以
  `${credential:REF}` 模板引用，与 MCP 管理器的原生机制一致。
- **兼容常见配置形态**：对应 `[mcp_servers.<name>]`（url + bearer_token_env_var）
  的常见 MCP 客户端配置风格，以受管服务器列表的形式呈现。

## 工作原理

```
┌────────────────────────────┐        ┌──────────────────────────┐
│  配置页面（client.js）      │        │  Host 侧（index.js）      │
│  服务器列表 + 编辑表单      │        │  对账 `servers` 配置      │
└──────────────┬─────────────┘        └────────────┬─────────────┘
               │ 写入 settings 表单                │ 注册 / 移除
               ▼                                   ▼
┌────────────────────────────┐        ┌──────────────────────────┐
│  volatile `servers` 配置   │        │  @deepseek-ai/           │
│  （profile 配置）           │◄───────│  dsh-mcp-manager         │──► 连接并注册
└────────────────────────────┘        │  （内置 MCP 管理器）      │    mcp__<name>__<tool>
                                      └──────────────────────────┘
```

1. Client 侧渲染设置分区：列出全部已配置服务器，并提供名称 / 地址 / 密钥的
   编辑表单；通过共享 settings 表单写入本插件的 volatile `servers` 配置分区。
2. Host 侧把该分区与内置 MCP 管理器对账：每个启用的条目成为管理器的一条注册
   条目，由管理器负责连接、重连与工具注册；变更、停用或移除的条目会被注销并
   重建。
3. 页面中填写的令牌存储为 DSH 凭据 `MCP_<服务器名>_TOKEN`，管理器注册中以
   `Bearer ${credential:MCP_<服务器名>_TOKEN}` 引用。原始令牌不会出现在
   profile 配置中。

## 配置模型

每个服务器条目对应常见的 MCP 客户端配置风格：

```toml
[mcp_servers.halo]
url = "https://example.com/mcp"
bearer_token_env_var = "HALO_MCP_TOKEN"   # 可选，可为空
```

在本插件中对应的设置条目：

| 字段   | 含义                                                     |
|--------|----------------------------------------------------------|
| `name` | 服务器标识，`[A-Za-z0-9_-]{1,32}`，同时是工具命名空间      |
| `url`  | Streamable HTTP 端点地址                                  |
| `token`| Bearer 令牌值；**可选，可为空**                            |

配置令牌时，其值存储为凭据 `MCP_<名称>_TOKEN` 并在管理器注册中引用；留空时
不附加 `Authorization` 头。

## 安装

从本仓库安装：

1. 在 DSH Web 界面打开 **插件（Plugins）**。
2. **添加插件（Add plugin）** → 选择本目录（或发布后从市场安装）。
3. 启用 **MCP 连接器（MCP Connector）** 插件。

本地检出安装：

```
插件 → 添加插件 → 选择 dsh-mcp-connector 文件夹
```

插件依赖 DSH 内置的 `@deepseek-ai/dsh-mcp-manager` 与凭据服务。若管理器不可用，
Host 侧保持静默；设置页面会在 profile 不接受写入时说明原因。

## 使用

1. 打开 **插件 → MCP 连接器**（设置分区）。
2. 点击 **添加服务器**，填写名称、MCP 服务器地址，以及可选的 Bearer 令牌。
3. 保存。服务器通过 MCP 管理器连接，其工具以 `mcp__<名称>__<工具>` 出现在
   Agent 会话中。
4. 用行内开关停用服务器而不删除；用 **移除** 删除条目及其存储的令牌。

## 开发

```
dsh-mcp-connector/
├── package.json        # bundle 清单（dsh.bundle.patch + dsh.client）
├── cordis.patch.yml    # 插入 Host 行 `dsh-mcp-connector`
├── index.js            # Host 侧：对账 `servers` 与 MCP 管理器
├── client.js           # Client 侧：设置页面 UI
├── locale/             # en.json / zh.json（meta + 界面文案）
├── docs/               # DETAIL.md、README.zh-CN.md
└── icon.svg
```

- `index.js` 导出 `apply(ctx, config)` 与 volatile `Config.servers` schema；
  对账时读取 `ctx.mcpManager`，管理器未挂载时保持静默。
- `client.js` 通过 `window.__ModuleLoader__` 注册到 `settings.section` 插槽，
  经共享 settings 表单（`ctx.configForms`）写入，无需跨插件模块导入。
- 除 DSH 本身外无运行时依赖；无需构建步骤。

## 许可证

[MIT](../LICENSE)
