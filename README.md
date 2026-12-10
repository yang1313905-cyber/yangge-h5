# 新大洲本田 2027 羊年「羊格」趣味测试 H5（前后台独立分离版）

本项目已将 **C 端 H5 活动应用** 与 **管理员独立运营后台** 从源码目录、打包入口、样式系统、API 客户端到构建产物 **彻底物理分离**，方便后续对 C 端视觉与内容进行大改而不影响运营后台与留资数据管理。

## 目录结构（前后台解耦）

```text
├── apps/
│   ├── h5/               # C 端活动 H5（独立入口 -> dist/h5，零后台代码/路由）
│   └── admin/            # 管理员专属运营后台（独立入口 -> dist/admin，登录门禁 + 核销 + 漏斗）
├── shared/               # 共享数据契约、活动配置与 4,096 答卷等概率计分引擎
├── server/               # Node API（管理员鉴权、限流、分页、核销、防超卖 SQLite、双目录托管）
├── public/images/        # H5 视觉插画资源
├── vite.h5.config.ts     # C 端 H5 独立 Vite 构建配置
├── vite.admin.config.ts  # 管理员后台独立 Vite 构建配置
└── tests/                # 计分均衡测试 + 后端鉴权/核销/并发边界测试 + 前后台隔离守卫测试
```

## 独立访问入口

- **开发环境（三端联动：`npm run dev`）**：
  - C 端 H5：`http://127.0.0.1:5173/#/home`（推文引流演示：`#/article`）
  - 管理员独立后台：`http://127.0.0.1:5174/`
  - 后端 API：`http://127.0.0.1:3001/api/*`
- **生产单机模式（`npm run build && npm start`）**：
  - C 端 H5：`http://127.0.0.1:3001/`
  - 管理员独立后台：`http://127.0.0.1:3001/admin/`
- **GitHub Pages 公网预览**：
  - C 端 H5：`https://yang1313905-cyber.github.io/yangge-h5/#/home`
  - 管理员独立入口：`https://yang1313905-cyber.github.io/yangge-h5/admin/`

## 管理员账号与安全配置

生产环境请务必通过环境变量覆盖默认管理员凭证：

```bash
export ADMIN_USERNAME="admin"
export ADMIN_PASSWORD="请替换为高强度随机口令"
export ADMIN_TOKEN_SECRET="请替换为至少32位随机十六进制密钥"
export COOKIE_SECURE="true"   # HTTPS 线上环境开启
```

- 本地开发及纯静态演示环境默认演示账号：`admin` / 口令：`Honda2027!Admin`（仅限演示，正式上线必须通过环境变量替换）。
- 全部 `/api/admin/*` 接口强制校验 HttpOnly Cookie 或 Bearer Token，未登录返回 `401`；同一 IP 15 分钟内连续登录失败超过 10 次返回 `429` 限流拦截。

## 常用命令

```bash
npm install           # 安装依赖
npm run dev           # 启动 API(:3001) + H5(:5173) + Admin(:5174)
npm run typecheck     # 前后端严格 TypeScript 检查
npm run build         # 独立构建 dist/h5、dist/admin 与 dist/server
npm test              # 计分均衡 + 后端鉴权/核销/防超卖 + 前后台物理隔离守卫测试
npm start             # 启动生产服务（同时独立托管 / 与 /admin/）
```
