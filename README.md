# Service Panel · 本地服务管理面板

一个桌面小工具，把你本机所有开发服务和中间件（Python / Node / Go / Java / Rust 进程，MySQL / Redis，Docker 容器）集中到一个面板里，一键启动 / 停止 / 重启，看实时日志，崩溃自动拉起。**解决"每次开机要一个个手动开服务"的麻烦。**

---

## 效果预览



![预览](docs/preview.jpg) 
![预览](docs/preview_2.jpg) 

界面：卡片式服务列表（状态灯 + CPU/内存）、右侧实时日志栏、分组标签栏与依赖图、系统托盘菜单。

---

## 快速开始

### 第 0 步：装环境依赖

需要三样东西：**Rust 工具链（rustup，≥1.77）**、**Node.js 18+**、**平台 C++ 构建工具**。装完**重开一个终端**再执行下面的验证命令。

**Windows（PowerShell）**

```powershell
# 1) Visual Studio Build Tools（必须勾选 C++ 工作负载，rustc 的 MSVC 后端和 rusqlite 都依赖 link.exe/cl.exe）
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --quiet --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"

# 2) Rust 工具链（默认 host=x86_64-pc-windows-msvc，别装 GNU 版）
winget install Rustlang.Rustup

# 3) Node.js LTS
winget install OpenJS.NodeJS.LTS

# 4) WebView2 运行时（Win11 和较新的 Win10 已随 Edge 内置；缺了才需要装）
winget install Microsoft.EdgeWebView2Runtime
```

> 第 1 步若 winget 的 `--override` 不生效（公司网/已装过），就打开"Visual Studio Installer → 修改 → 单个组件/工作负载"，手动勾选**「使用 C++ 的桌面开发」**，至少包含 MSVC v143 生成工具 + Windows 10/11 SDK。

**macOS**

```bash
xcode-select --install                                  # clang + 系统框架
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh   # Rust
brew install node                                       # Node.js
# 然后重开终端，或执行：source "$HOME/.cargo/env"
```

**Linux（Debian / Ubuntu）**

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
                    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
# Node.js 建议用 nvm：https://github.com/nvm-sh/nvm
nvm install --lts
```

其它发行版（Fedora/Arch）按 Tauri 官方依赖清单安装，关键字：`webkit2gtk-4.1`、`libappindicator`、`libxdo`、`openssl-devel`。

**国内网络加速（可选，卡在下载时才需要）**

```bash
# crates.io 换镜像（写入 ~/.cargo/config.toml，全局生效）
mkdir -p ~/.cargo
cat >> ~/.cargo/config.toml <<'EOF'
[source.crates-io]
replace-with = 'rsproxy-sparse'
[source.rsproxy-sparse]
registry = "sparse+https://rsproxy.cn/index/"
EOF

# rustup 自身下载源换镜像（PowerShell 用 $env: 语法）
export RUSTUP_DIST_SERVER="https://rsproxy.cn"
export RUSTUP_UPDATE_ROOT="https://rsproxy.cn/rustup"
```

**验证环境（四行都要有输出再进下一步）**

```bash
rustc -V && cargo -V && node -v && npm -v
```

### 第 1~3 步：装依赖、运行、打包

```bash
cd service-panel

# 1) 安装前端依赖（国内网络建议用镜像源）
npm install --registry=https://registry.npmmirror.com

# 2) 开发运行（首次会编译全部 Rust 依赖，5~15 分钟属正常，之后增量很快）
npm run tauri dev

# 2) 开发运行（首次会编译全部 Rust 依赖，5~15 分钟属正常，之后增量很快）
npm run tauri dev

# 2b) dev 端口(5273)被其它服务占用？换个端口启动（自动区分 identifier，可多实例并存）
npm run tauri:dev -- 6000

# 3) 打包安装包（产物在 src-tauri/target/release/bundle/）
npm run tauri build
```

> 说明：**打包版（tauri build 的安装包）不监听任何端口**，前端内嵌进 exe；端口冲突只存在于
> dev 模式（要起 vite 开发服务器）。`tauri:dev` 脚本还会按端口区分 identifier，
> 不同端口的实例各有独立数据目录，互不干扰。

**同时跑测试实例（不和正式实例抢端口/数据）**：正式实例默认占 vite 端口 5273。
想另开一个测试实例，用：

```bash
npm run tauri:dev:test
```

它会用端口 **5274**、并把 identifier 换成 `com.local.servicepanel.test`——于是测试实例有
**独立的 `%APPDATA%` 数据目录、独立的单实例锁**，既不和正式实例抢端口，也不会共用同一个
SQLite 库互相污染。端口/identifier 在 `src-tauri/tauri.test.conf.json` 里改。
（正式实例仍用 `npm run tauri dev`，端口可用环境变量 `TAURI_DEV_PORT` 覆盖。）

要管 Windows 系统服务需管理员权限：开发时用**管理员终端**跑 `npm run tauri dev`。

**只想看界面 / 调样式**（不编译 Rust、不起壳）：`npm run dev` 后浏览器打开 `http://localhost:5273`。
`src/lib/api.ts` 在「DEV 构建 + 窗口没有 `__TAURI_INTERNALS__`」时自动切到 `src/lib/devPreview.ts`
的假后端样本（含取不到指标、不健康、配置损坏等边界卡片），启停按钮与轮询照常生效。
真壳与打包版两个条件都不成立，不会带进产品。

---

## 功能特性

- **三类服务统一管理**：命令行进程、系统服务（Windows 服务 / systemd / launchd）、Docker 容器，一套界面。
- **可靠启停**：停止时回收整棵进程树（Windows 用 Job Object，Linux/macOS 用进程组），不留孤儿进程占端口；面板自身崩溃时，Linux/macOS 由随服务拉起的轻量看门狗进程补刀回收。
- **健康检查 + 崩溃自愈**：TCP/HTTP/命令探活，异常按指数退避自动重启，用户手动停止不会被误拉起。
- **依赖拓扑一键启停**：给服务设依赖，分组按拓扑顺序"起一个、等它健康再起下一个"，停止逆序，并有 SVG 依赖图可视化。
- **开机自启 + 托盘常驻**：登录后台自启、按依赖拉起勾选的服务；关闭窗口收进托盘。
- **实时日志与观测**：stdout/stderr/Docker/文件尾随统一展示，支持关键字过滤、自动剥离 ANSI 颜色转义（构建器彩色输出不再显示成 `[32m` 乱文本）、自动编码（UTF-8/GBK）、事件时间线、资源占用（按整棵进程树统计；系统服务与容器同样可测，仅当一个进程承载了多个服务时（如 Windows 的 svchost）无法拆分，显示「—」而不是把别家的占用算到它头上）。
- **崩溃可见性**：服务异常退出时崩溃原因直接写入它的日志流；自动重启回 Running 后卡片仍显示「⚠ 崩溃 N 次 · 原因 · 时间」徽章（手动启动才清零）；面板重启后选中服务也能从磁盘读回历史日志。
- **日志不撑爆磁盘**：单文件 20MB 滚动之外，还有**单服务目录总量上限 500MB**——崩溃循环的服务（每 13 秒重启、每次写满 20MB）一天能堆出 2.6GB，没有这道闸磁盘很快见底；超限时从最老的分片开始删，保留期 3 天，每 30 分钟清理一次。
- **一次性任务运行器**：把常用构建/命令（`npx tauri android build`、`cargo build`、跑测试等）存成任务、绑定目录一键跑，实时看输出、留运行历史；支持变体（debug/release）+ 运行时追加参数、**分组标签栏与「运行本组」（各按上次变体）**、**可配并发数（1=串行，调大即并行，持久化）**、按运行精确取消（含取消排队项）、依赖服务检查、**可选超时**、**失败系统通知**、**卡片上次结果徽章 + 历史按任务筛选/重跑 + 回看历史日志**、一键打开终端/资源管理器、目录书签。
- **自动端口**：命令型服务可开「端口被占时自动换空闲端口」——启动前探测首选端口，被占就往上找，选定端口通过 `{port}` 占位符（命令/参数/健康检查目标）与端口环境变量注入，卡片显示实际端口。
- **端口冲突看得见、也处置得了**：端口被占时**启动前就拦下来**（不再让进程起来撞墙、然后反复崩溃），卡片上直接摆出占用者的 PID / 进程名 / 命令行，并给三个一键处置：**换端口启动**、**等端口释放**、**结束占用者**（会弹确认框）。启动后才发现的冲突也会被归因成"端口冲突"而不是普通崩溃——这类确定性失败不再进重试循环，不会再攒出一串「崩溃 N 次」。**三平台都支持**：Windows 走 `GetExtendedTcpTable` 直接问内核要监听表；macOS 用 `lsof`；Linux 用 `ss`（装不上就退回 `/proc/net/tcp` + inode 反查 PID）。

---

## 使用示例

在面板「+ 添加服务」里按下表填（类型都是"命令行进程"）：

| 场景 | 启动命令 | 参数 | 工作目录 | 健康检查 |
|---|---|---|---|---|
| Node 前端 | `npm` | `run dev` | 前端项目根 | HTTP `http://localhost:5173` |
| Java jar | `java` | `-jar target/app.jar` | jar 上级目录 | TCP `127.0.0.1:8080` |
| Python (conda) | `C:\...\envs\myenv\python.exe` | `-m uvicorn app.main:app --port 8000` | 项目根 | TCP `127.0.0.1:8000` |
| Rust 编译产物 | `D:\path\target\release\myapp.exe` | （空） | exe 目录 | 按需 |
| Docker 容器 | 类型选 Docker | 容器名 `mysql-dev` | — | 自动 |

要点：conda 环境**别用 `conda activate`**，直接用该环境的 `python.exe` 绝对路径；`npm`/`java` 这类在 Windows 上是 `.cmd`，面板会自动回退 `cmd /C` 执行。

---

## 技术栈

| 层 | 选型 |
|---|---|
| 桌面框架 | Tauri 2（Rust 后端 + 系统 WebView） |
| 前端 | React 18 + TypeScript + Vite 5 |
| 存储 | SQLite（`rusqlite`，bundled） |
| 进程/系统 | 原生 `std::process` + Windows Job Object / unix 进程组；`sysinfo` 采资源，外部服务的宿主进程号走 `QueryServiceStatusEx` / `systemctl show -p MainPID` / `launchctl print`，容器指标走 `docker stats` |
| 关键库 | `chrono` `uuid` `encoding_rs` `base64`；插件 `autostart` `single-instance` `dialog` |

配置与数据存放：Tauri 的 `app_data_dir`，即 Windows `%APPDATA%\com.local.servicepanel\`、macOS `~/Library/Application Support/com.local.servicepanel/`、Linux `~/.local/share/com.local.servicepanel/`；下面是 `data/panel.db` 与 `logs/<服务id>/*.log`。

---

## 目录结构

```
service-panel/
  src/                 React 前端
    App.tsx            主布局 + 事件订阅 + 轮询
    types.ts           与 Rust 对齐的类型
    lib/               api（invoke/事件）、deps（拓扑）
    components/        ServiceCard / LogConsole / AddServiceDialog
                       GroupManagerDialog / SettingsDialog / DependencyGraph / EventsDialog
                       TasksView / TaskDialog（一次性任务）
  src-tauri/src/       Rust 后端
    drivers/           command / winservice(systemd·launchd·sc) / docker
    manager.rs         启停编排 + 生命周期互斥锁
    task.rs            一次性任务：串行队列 worker + 运行编排
    guard.rs           unix 看门狗：面板崩溃后由它 kill(-pgid) 兜底
    supervisor.rs      监督线程：崩溃检测、健康、重启退避、资源采样
    group.rs           分组拓扑排序（Kahn）+ 按序启停
    health.rs          TCP / HTTP / 命令 健康检查
    logs.rs / logsrc.rs 日志管线与外部服务日志接入
    secrets.rs         配置加密（Windows DPAPI，其它平台明文）
    winjob.rs / elevate.rs  Windows 专属：Job Object、提权探测
    commands.rs / lib.rs   Tauri 命令与装配
  scripts/gen_icons.mjs  生成占位图标
  docs/PUBLISH.md      发布与 Git 工作流教程
```

---

## 配置说明

**每个服务（spec）**：`driver`（command/windows_service/docker）、`command` + `args` + `cwd` + `env`、`encoding`（auto/utf-8/gbk）、`stopTimeoutSecs`（优雅停止超时）、`healthcheck`（kind + target + interval + 失败阈值）、`restartPolicy`（never/on_failure/always + 最大重试 + 退避基数）、`after`（依赖的服务 id）、`logPath`（尾随的外部日志文件）。

**端口相关（spec）**：`port`（显式声明监听端口，0=自动推断，用于启动前预检）、`autoPort` + `defaultPort` + `portEnvKey`（自动换端口）、`portConflict`（端口被占时的策略：`fail` 报错停下 / `switch_port` 自动换端口 / `wait` 等端口释放）、`portWaitSecs`（wait 策略的等待上限）。端口推断顺序：显式 `port` → 本机健康检查 target → 命令行里的 `--port`/`-p`/`--server.port`。

**全局**：开机自启（设置里开关）；前端 dev 端口固定 `5273`（`vite.config.ts` 与 `tauri.conf.json` 两处，改端口要同时改）；日志保留 3 天、单文件 20MB 滚动、**单服务日志目录总量上限 500MB**（超了从最老的分片开始删，每 30 分钟清理一次）；事件表保留 7 天 / 上限 5000 行。

---

## 常见问题 FAQ

- **端口 5173/5273 被占用**：本项目用 5273；仍冲突就同时改 `vite.config.ts` 的 `port` 和 `tauri.conf.json` 的 `devUrl`。
- **服务起不来，提示端口被占**：卡片上会直接显示占用者的 PID / 进程名 / 命令行，三个按钮选一个——
  **换端口启动**（要求命令里用了 `{port}` 占位符或服务读 `PORT` 环境变量）、**等端口释放**（多半是上一次的实例还没退干净）、**结束占用者**（会弹确认框，可能干掉别人的服务）。
  注意：命令里把端口**写死**成 `--port 3000` 时，"自动换端口"对它无效（面板换了端口、服务还绑 3000），
  表单里会当场黄字提示；把命令里的端口改成 `{port}`，或让服务读 `PORT` 环境变量，才是真的可换。
- **`npm install` 卡住 / esbuild 报错**：用镜像源 `--registry=https://registry.npmmirror.com`；esbuild 被拦时 `npm install-scripts approve esbuild && npm rebuild esbuild`。
- **Tauri 版本 mismatch**：`@tauri-apps/api`/`cli` 的 minor 必须和 Rust `tauri` crate 一致，别只升一边。
- **管 Windows 服务报权限错误码 5**：需管理员。开发模式用**管理员终端**跑 `npm run tauri dev`（别点应用内"以管理员重启"，那是给打包版用的）；详见 `docs/PUBLISH.md` 与设置面板提示。
- **工作目录带空格导致 `os error 267`**：已自动 trim 命令/参数/目录首尾空格。
- **Python 日志中文乱码**：输出编码选"自动"，或给服务加环境变量 `PYTHONUTF8=1`。
- **conda 服务起不来**：不要用 `conda activate`，直接用环境里的 `python.exe` 绝对路径。
- **偶尔突然退出（exit code 0xe0000008）**：崩溃现场已写入 `%APPDATA%\com.local.servicepanel\panic.log`，看它定位真因。
- **想确认「停止有没有等够宽限期」「服务是谁自己起来的」**：进程型服务的日志会自证 ——
  `[panel] 优雅停止：请求进程退出，最多等待 N 秒` 后必跟 `进程已退出，用时 X.X 秒`
  或 `N 秒内进程未退出，已强杀`；被面板拉起时一定署名 `[panel] 自动重启：退避到期（第 N 次…）`
  或 `[panel] 面板启动自启`。两行都没有，就不是面板干的（三平台同一条日志路径，见上）。
- **优雅停止超时对哪些服务真生效**：只有「进程」型完整生效；「系统服务」下限被抬到 30 秒且
  超时只报错不补杀（macOS 的实际宽限由 plist `ExitTimeOut` 决定）；Docker 容器目前没把秒数
  传给 `docker stop -t`，仍按 Docker 默认 10 秒。
- **健康检查「间隔(秒)」**：按填的值排期（填 0 兜底 1 秒），判定不健康需要 `间隔 × 连续失败阈值` 秒。
- **跨平台**：核心功能三平台可用；Windows 为完整支持目标，Linux/macOS 的进程树回收与服务驱动为跨平台实现（首次请在真机 `cargo build` 验证）。
- **端口占用检测的平台差异**：Windows 直接问内核（`GetExtendedTcpTable`），拿到的就是「端口 → PID」的权威映射；macOS 依赖系统自带的 `lsof`、Linux 依赖 `ss`（`iproute2`），两者都是各平台的标配，一般无需额外安装——Linux 上若 `ss` 缺失会自动退回读 `/proc/net/tcp`。若某台机器上这些命令不可用，端口冲突检测会退化为"只报错、不显示占用者"，其余功能不受影响。

---

## 许可

本项目采用 **GNU Affero General Public License v3.0**（[AGPL-3.0](./LICENSE)）。

AGPL v3 是 GPL v3 的超集，核心区别在于：**通过网络向用户提供本项目服务的一方，也必须向用户开放其修改后的完整源代码**。

- 若你仅在内部使用（不对外提供网络服务），义务与 GPL v3 相同。
- 若你将本项目（或其修改版）作为网络服务（SaaS / 托管 / API）对外提供，必须确保终端用户能够获取该服务所运行的完整源代码及你的修改。

完整条款见 [`LICENSE`](./LICENSE) 文件。
