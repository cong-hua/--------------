# Lark-MCP Claude 配置完整教程

## 文件列表
本教程包含以下文件：
- `claude_mcp_config.json` - Claude MCP 配置文件
- `set_env.bat` - Windows 环境变量设置脚本
- `LARK_MCP_SETUP_GUIDE.md` - 本教程文档

## 配置步骤

### 1. 安装 lark-mcp
首先确保已安装 lark-mcp：
```bash
npm install -g lark-mcp
```

### 2. 设置环境变量
运行批处理文件设置环境变量：
```cmd
set_env.bat
```
或者手动在系统中设置：
- `FEISHU_APP_ID=cli_a8f740f3986fd013`
- `FEISHU_APP_SECRET=sS3cLyaHZivPfjBAOSf8belscClgaxBI`

### 3. 配置 Claude
将 `claude_mcp_config.json` 配置到 Claude：

#### 方法一：全局配置
将配置文件复制到 Claude 全局配置目录：
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

#### 方法二：命令行配置
通过命令行指定配置文件：
```cmd
claude --config claude_mcp_config.json
```

### 4. 验证配置
重启 Claude 后，应该能看到 lark-mcp 服务器已连接。

## 配置文件说明

### claude_mcp_config.json
```json
{
  "mcpServers": {
    "lark-mcp": {
      "command": "lark-mcp",
      "args": [
        "mcp",
        "-a",
        "$FEISHU_APP_ID",
        "-s", 
        "$FEISHU_APP_SECRET",
        "--transport",
        "stdio"
      ],
      "env": {
        "FEISHU_APP_ID": "cli_a8f740f3986fd013",
        "FEISHU_APP_SECRET": "sS3cLyaHZivPfjBAOSf8belscClgaxBI"
      }
    }
  }
}
```

### 安全说明
- 环境变量方式更安全，避免敏感信息直接暴露在配置文件中
- 建议定期轮换 APP_SECRET
- 不要将包含敏感信息的配置文件提交到版本控制系统

## 故障排除

### 常见问题
1. **lark-mcp 命令未找到**
   - 确保已全局安装：`npm install -g lark-mcp`
   - 检查 PATH 环境变量

2. **环境变量未生效**
   - 重启命令提示符或 IDE
   - 验证环境变量：`echo %FEISHU_APP_ID%`

3. **Claude 无法连接 MCP 服务器**
   - 检查配置文件语法
   - 验证 APP_ID 和 APP_SECRET 正确性
   - 查看 Claude 日志文件

### 测试连接
在 Claude 中尝试使用 Lark 相关功能来验证配置是否成功。