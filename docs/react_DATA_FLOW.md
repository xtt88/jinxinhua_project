# React B 端数据流文档

> 扫描范围：`frontend/react/src/`  
> 生成依据：Store、Services、Pages 及路由/布局/鉴权相关组件  
> 最后更新：2026-06-27

---

## 一、状态管理层（Store）

项目使用 [Zustand](https://github.com/pmndrs/zustand) 管理全局状态，共 2 个 Store 文件。

### 1. `store/authStore.js`

| 类别 | 内容 |
|------|------|
| **存储状态** | `token`（JWT 凭证）、`adminInfo`（管理员信息：`phone`、`name`、`role` 等） |
| **持久化** | 登录时写入 `localStorage`（记住我）或 `sessionStorage`；键名 `auth_token`、`auth_admin_info` |
| **暴露方法** | `setAuth(token, adminInfo, remember?)` — 写入凭证与用户信息；`clearAuth()` — 清空 Store 与两端 Storage；`isAuthenticated()` — 判断是否有 token |
| **辅助导出** | `getAuthToken()` — 供 HTTP 层读取 token（优先 Store，其次 Storage） |

**被读取/调用的位置：**

| 消费者 | 读取/调用内容 |
|--------|----------------|
| `App.jsx`（`LoginGate`） | 读取 `token`，已登录则重定向 `/dashboard` |
| `pages/Login/index.jsx` | 调用 `setAuth` 写入登录结果 |
| `components/AuthGuard/index.jsx` | 读取 `token` 做路由鉴权（开发模式 `DEV` 跳过） |
| `components/PageLayout/index.jsx` | 读取 `adminInfo` 展示侧边栏头像、姓名、邮箱 |
| `utils/request.js` | `getAuthToken()` 注入 `Authorization` 头；401 类业务码时调用 `clearAuth()` 并跳转登录 |

---

### 2. `store/categoryStore.js`

| 类别 | 内容 |
|------|------|
| **存储状态** | `categoryTree`（二级分类树）、`flatCategories`（拍平列表，含 `parentName`）、`loading`（加载中） |
| **Mock 兜底** | 内置 `MOCK_CATEGORY_TREE`；接口空数据或请求失败时使用 |
| **暴露方法** | `loadCategories()` — 异步拉取分类树并写入 Store；`addCategory(item)` — 本地追加节点；`updateCategoryName(id, name)` — 本地改名；`removeCategory(id)` — 本地删除 |
| **辅助导出** | `flattenCategoryTree(tree)` — 树转拍平列表（Store 内部同步维护 `flatCategories`） |

**被读取/调用的位置：**

| 消费者 | 读取/调用内容 |
|--------|----------------|
| `pages/Products/index.jsx` | 读取 `categoryTree`、`flatCategories`；调用 `loadCategories()` |
| `pages/Products/index.jsx`（`ProductTab` 子组件） | 读取 `flatCategories` 作为类型筛选下拉 |
| `pages/Products/Categories/index.jsx` | 读取全部状态与方法；CRUD 后同步更新 Store |
| `pages/Products/AddProduct/index.jsx` | 读取 `categoryTree`、`loading`；调用 `loadCategories()`；Cascader 选项来自 `categoryTree` |

---

## 二、接口层（Services）

所有 Service 均通过 `utils/request.js`（Axios 封装）发起 HTTP 请求。响应约定：`code === 0` 时返回 `data` 字段；否则统一 `message.error` 并 reject。

### 1. `services/auth.js`

| 接口函数 | HTTP | 路径 | 调用方 | Mock / 真实 |
|----------|------|------|--------|-------------|
| `login(params)` | POST | `/api/auth/login` | `pages/Login` | **真实请求** |
| `getUserInfo()` | GET | `/api/auth/me` | `pages/Login`（登录成功后异步补全信息） | **真实请求** |

---

### 2. `services/category.js`

| 接口函数 | HTTP | 路径 | 调用方 | Mock / 真实 |
|----------|------|------|--------|-------------|
| `getCategoryTree()` | GET | `/api/products/categories/tree` | `store/categoryStore.loadCategories()` | **真实请求**（Store 层空/失败时 fallback Mock 树） |
| `createCategory(data)` | POST | `/api/products/categories`（未启用） | `pages/Products/Categories` | **Mock** — `setTimeout` 模拟，`id: Date.now()`；**TODO：接口就绪后改为 `request.post`** |
| `updateCategory(id, data)` | PUT | `/api/products/categories/:id` | `pages/Products/Categories` | **真实请求** |
| `deleteCategory(id)` | DELETE | `/api/products/categories/:id` | `pages/Products/Categories` | **真实请求** |

---

### 3. `services/product.js`

| 接口函数 | HTTP | 路径 | 调用方 | Mock / 真实 |
|----------|------|------|--------|-------------|
| `getCategoryTree()` | GET | `/api/products/categories/tree` | 无直接页面调用（与 `category.js` 重复定义，当前未被引用） | **真实请求** |
| `getProductById(id)` | GET | `/api/products/:id` | `pages/Products/AddProduct`（编辑模式） | **真实请求** |
| `createProduct(data)` | POST | `/api/products` | `pages/Products/AddProduct` | **真实请求** |
| `updateProduct(id, data)` | PUT | `/api/products/:id` | `pages/Products/AddProduct` | **真实请求** |
| `updateProductStatus(id, status)` | PATCH | `/api/products/:id/status` | `pages/Products/AddProduct` | **真实请求**（注意：`request.js` 当前未封装 `patch` 方法，需补齐） |
| `createSku(data)` | POST | `/api/skus` | `pages/Products/AddProduct` | **真实请求** |
| `updateSku(id, data)` | PUT | `/api/skus/:id` | `pages/Products/AddProduct` | **真实请求** |
| `deleteSku(id)` | DELETE | `/api/skus/:id` | `pages/Products/AddProduct` | **真实请求** |
| `MOCK_SKUS`（常量） | — | — | `pages/Products/index.jsx`（SKU Tab 初始数据） | **页面级 Mock 数据** |

---

### 4. `services/upload.js`

| 接口函数 | HTTP | 路径 | 调用方 | Mock / 真实 |
|----------|------|------|--------|-------------|
| `uploadImage(file)` | POST | `/api/upload/image`（`multipart/form-data`） | `pages/Products/AddProduct` | **真实请求** |

---

## 三、页面数据流汇总表

| 页面 | 路由 | 数据来源 | 调用的 Service | 使用的 Store | 数据流向（写入 Store 或传给子组件） |
|------|------|----------|----------------|--------------|-------------------------------------|
| **Login** | `/login` | 表单输入 | `auth.login`、`auth.getUserInfo` | `authStore` | 登录成功 → `authStore.setAuth(token, adminInfo)` → 跳转 `/dashboard` |
| **Dashboard** | `/dashboard` | 无 | 无 | 无 | 占位页，仅渲染 `PageLayout` |
| **Products** | `/products` | 页面内 `MOCK_PRODUCTS`；`MOCK_SKUS`；分类来自 Store | 无（仅 import `MOCK_SKUS`） | `categoryStore` | `loadCategories()` → 填充 `categoryTree` / `flatCategories`；`flatCategories` → `ProductTab` 类型筛选；`products` / `skus` 本地 state → 各自 Tab 表格 |
| **ProductCategories** | `/products/categories` | Store + 接口 | `category.createCategory`、`category.updateCategory`、`category.deleteCategory` | `categoryStore` | 挂载时 `loadCategories()`；增删改 API 成功后 → `addCategory` / `updateCategoryName` / `removeCategory` → 表格读 `flatCategories` |
| **AddProduct** | `/products/add`、`/products/edit/:id` | 表单 + 编辑时接口 | `product.*`、`upload.uploadImage` | `categoryStore` | `loadCategories()` → `categoryTree` → Cascader；编辑模式 `getProductById` → 本地 form / `mainImages` / `skus` state；保存 → `createProduct` / `updateProduct` / `updateProductStatus` → 跳转 `/products` |
| **OrdersDeliver** | `/orders/deliver` | 无 | 无 | 无 | 占位页 |
| **OrdersRefunds** | `/orders/refunds` | 无 | 无 | 无 | 占位页 |
| **Customers** | `/customers` | 无 | 无 | 无 | 占位页 |
| **Settings** | `/settings` | 无 | 无 | 无 | 占位页 |

**布局/路由层（非 Pages 目录，但参与数据流）：**

| 组件 | 使用的 Store | 作用 |
|------|--------------|------|
| `App.jsx`（`LoginGate`） | `authStore.token` | 已登录用户访问 `/login` 时重定向 |
| `AuthGuard` | `authStore.token` | 生产环境保护后台路由 |
| `PageLayout` | `authStore.adminInfo` | 侧边栏用户信息展示（所有后台页共用） |
| `utils/request.js` | `getAuthToken`、`clearAuth` | 全局请求鉴权与登出 |

---

## 四、页面间联动关系

### 分类数据（全局共享）

```
ProductCategories 首次进入
  → categoryStore.loadCategories()
  → services/category.getCategoryTree()（失败/空则用 MOCK_CATEGORY_TREE）
  → categoryTree + flatCategories 写入 Store

Products 首次进入（categoryTree 为空时）
  → 同上 loadCategories()
  → ProductTab 类型筛选下拉读取 flatCategories

AddProduct 首次进入（categoryTree 为空时）
  → 同上 loadCategories()
  → Cascader 选项由 categoryTree 转换
```

```
ProductCategories 新增分类
  → createCategory()（当前 Mock）
  → categoryStore.addCategory(created)
  → categoryTree / flatCategories 更新
  → Products 类型筛选、AddProduct 类型 Cascader 无需刷新即可同步（同一 Store）

ProductCategories 编辑分类名
  → updateCategory()（真实 API）
  → categoryStore.updateCategoryName(id, name)
  → 各页分类展示同步更新

ProductCategories 删除分类
  → deleteCategory()（真实 API）
  → categoryStore.removeCategory(id)
  → 各页分类展示同步更新
```

### 认证数据（全局共享）

```
Login 提交
  → auth.login() → authStore.setAuth()
  → 可选 auth.getUserInfo() 再次 setAuth 补全 adminInfo
  → PageLayout 侧边栏展示姓名/头像首字母
  → 后续所有 request 自动携带 Bearer token

Token 失效（业务码 1002）
  → request 拦截器 authStore.clearAuth()
  → 跳转 /login
```

### 产品数据（当前未打通）

```
Products 列表
  → 使用页面内 MOCK_PRODUCTS / MOCK_SKUS（本地 useState）
  → 删除操作仅更新本地 state，不调用 product Service

AddProduct 保存产品
  → createProduct / updateProduct / updateProductStatus（真实 API）
  → navigate('/products')
  → Products 列表仍为 Mock，不会自动展示刚保存的商品（数据未联动）

Products 点击编辑
  → navigate('/products/edit/:id')
  → AddProduct 通过 getProductById(id) 拉取真实商品数据
```

### 导航联动（无数据共享）

```
PageLayout 菜单
  → 产品详情 /products
  → 产品类型 /products/categories
  → 添加产品 /products/add（Products 页按钮）

ProductCategories 面包屑
  → 点击「产品」→ navigate('/products')
```

---

## 附录：Mock 与真实接口一览

| 数据域 | 当前实现 | 说明 |
|--------|----------|------|
| 登录 / 用户信息 | 真实 API | — |
| 分类树加载 | 真实 API + Store Mock 兜底 | 接口不可用时有内置分类树 |
| 分类创建 | **Mock** | `createCategory` 带 TODO |
| 分类更新 / 删除 | 真实 API + Store 同步 | — |
| 产品列表 / SKU 列表 | **页面 Mock** | 未对接列表接口 |
| 产品详情 / 增改 / 上下架 | 真实 API | 仅 AddProduct 编辑流 |
| SKU 增删改 | 真实 API | 在 AddProduct 内 |
| 图片上传 | 真实 API | — |
| 订单 / 顾客 / 设置 / 看板 | 未实现 | 占位文案 |

---

## 架构简图（文字）

```
┌─────────────┐     login/getUserInfo      ┌──────────────┐
│  Login 页   │ ─────────────────────────► │  authStore   │◄── PageLayout / AuthGuard / request
└─────────────┘                            └──────────────┘

┌──────────────────┐  getCategoryTree       ┌─────────────────┐
│ Categories 页    │ ─────────────────────► │ categoryStore   │◄── Products / AddProduct
│ (CRUD + Mock创建)│ ◄─ add/update/remove   └─────────────────┘
└──────────────────┘

┌─────────────┐   MOCK 本地 state          ┌──────────────┐
│ Products 页 │ ─（列表未接 API）────────► │  表格展示     │
└──────┬──────┘                            └──────────────┘
       │ navigate edit/:id
       ▼
┌─────────────┐  product/upload API       ┌──────────────┐
│ AddProduct  │ ─────────────────────────► │  后端 API     │
└─────────────┘                            └──────────────┘
```
