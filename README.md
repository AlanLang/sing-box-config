# sing-box 配置生成工具

一个基于 Web 的 sing-box 配置文件生成工具，支持模板管理、订阅管理和配置生成。

## 功能特性

- **模板管理**: 创建、编辑和删除 sing-box 配置模板，支持实时 JSON 验证
- **订阅管理**: 支持多种格式的代理订阅链接，自动解析和缓存节点信息
- **配置生成**: 根据模板和订阅动态生成配置文件，实时生成无需保存
- **Web 界面**: 现代化的 React 前端界面，使用 shadcn/ui 组件库
- **文件存储**: 基于文件系统的轻量级数据存储

## 技术栈

- **后端**: Rust + Axum
- **前端**: React 19 + TypeScript + Tailwind CSS + shadcn/ui
- **构建工具**: Rsbuild (前端) + Cargo (后端)
- **包管理**: Bun (前端) + Cargo (后端)

## 项目结构

```
sing-box-config/
├── src/                    # Rust 后端源码
│   ├── main.rs            # 主程序入口
│   ├── api.rs             # API 路由和处理器
│   ├── models.rs          # 数据模型定义
│   ├── storage.rs         # 文件存储逻辑
│   ├── subscription.rs    # 订阅解析服务
│   ├── config_generator.rs # 配置生成器
│   └── frontend/          # React 前端源码
│       ├── components/    # React 组件
│       │   └── ui/       # shadcn/ui 组件
│       ├── lib/          # 工具库和 API 客户端
│       └── styles.css    # 样式文件
├── data/                  # 数据存储目录
│   ├── templates/        # 模板文件
│   ├── subscriptions/    # 订阅缓存
│   └── configs/          # 配置元数据
├── components.json        # shadcn/ui 配置
└── web/                  # 构建输出目录
```

## 快速开始

### 环境要求

- Rust 1.70+
- Node.js 18+
- Bun 1.0+

### 安装依赖

```bash
# 安装前端依赖（自动设置 Git hooks）
bun install

# 构建前端
bun run build
```

**注意**: `bun install` 会自动通过 husky 设置 Git pre-commit hooks，确保代码提交前的质量检查。

### 运行项目

```bash
# 启动开发服务器
cargo run
```

访问 http://localhost:3005 即可使用。

## 使用说明

### 1. 模板管理

在"配置模板"页面可以：
- **创建模板**: 输入模板名称、描述和 JSON 配置，支持实时语法验证和格式化
- **编辑模板**: 修改现有模板的配置，保存时自动更新模板元数据
- **删除模板**: 安全删除模板，包含确认对话框防止误操作
- **预览模板**: 只读模式查看模板的完整配置内容

模板中需要包含一个名为 "Select" 的 selector outbound，生成配置时会保留原有内容并添加新的订阅组。

### 2. 订阅管理

在"订阅管理"页面可以：
- 添加代理订阅链接
- 刷新订阅获取最新节点信息
- 查看订阅的节点列表和详细信息

支持的订阅格式：
- ss:// (Shadowsocks)
- vmess:// (V2Ray)
- trojan:// (Trojan)
- sing-box 格式订阅

### 3. 配置生成

在"配置生成"页面可以：
- **创建配置**: 选择模板和订阅源，创建配置任务
- **下载配置**: 直接下载配置文件，每次下载都会实时生成最新配置
- **管理配置**: 查看和删除现有的配置任务

**重要特性**:
- 配置文件在下载时实时生成，无需手动触发生成过程
- 每次下载都会获取最新的订阅数据和模板配置
- 不保存生成的配置文件，确保始终使用最新数据

## 配置生成逻辑

### 模板处理
- 保留模板中 Select selector 的原有 outbounds 内容
- 将新的订阅组名追加到现有列表中
- 不清空原有的出站规则配置

### 订阅组创建
- 每个订阅创建独立的 selector 组
- 组名直接使用订阅名称（不添加后缀）
- 每个组包含该订阅的所有代理节点

### 配置示例

**模板结构**:
```json
{
  "outbounds": [
    {
      "type": "selector",
      "tag": "Select",
      "outbounds": ["direct", "my-custom-proxy"],
      "interrupt_exist_connections": true
    },
    {
      "type": "direct",
      "tag": "direct"
    }
  ]
}
```

**生成后的配置**:
```json
{
  "outbounds": [
    {
      "type": "selector", 
      "tag": "Select",
      "outbounds": ["direct", "my-custom-proxy", "订阅名称1", "订阅名称2"],
      "interrupt_exist_connections": true
    },
    {
      "type": "direct",
      "tag": "direct"
    },
    {
      "type": "selector",
      "tag": "订阅名称1", 
      "outbounds": ["节点1", "节点2"],
      "interrupt_exist_connections": true
    },
    // ... 代理节点配置
  ]
}
```

## 开发

### 代码质量

项目配置了自动化的代码质量检查，在每次 `git commit` 前会自动运行：
- **Biome**: 前端代码格式化和 lint 检查
- **TypeScript**: 类型检查
- **Cargo**: Rust 代码编译检查

只有所有检查通过才能成功提交代码。

### 后端开发

```bash
# 运行后端（自动重启）
cargo watch -x run

# 手动检查 Rust 代码
cargo check
cargo fmt
```

### 前端开发

```bash
# 开发模式（热重载）
bun run dev

# 手动检查前端代码
bun run check
bun run format
```

### 添加 UI 组件

```bash
# 使用 shadcn/ui CLI 添加组件
bunx --bun shadcn@latest add [component-name]
```

### 构建生产版本

```bash
# 构建前端
bun run build

# 构建后端
cargo build --release
```

## API 文档

### 模板 API
- `GET /api/templates` - 获取模板列表
- `POST /api/templates` - 创建新模板
- `GET /api/templates/{id}` - 获取模板详情
- `PUT /api/templates/{id}` - 更新模板
- `DELETE /api/templates/{id}` - 删除模板

### 订阅 API
- `GET /api/subscriptions` - 获取订阅列表
- `POST /api/subscriptions` - 添加新订阅
- `GET /api/subscriptions/{id}` - 获取订阅详情
- `POST /api/subscriptions/{id}/refresh` - 刷新订阅

### 配置 API
- `GET /api/configs` - 获取配置列表
- `POST /api/configs` - 创建新配置
- `GET /api/configs/{id}` - 获取配置详情
- `GET /download/{token}` - 下载配置文件（实时生成）

## 许可证

MIT License