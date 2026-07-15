# 金新华后端 API 接口文档

> 扫描范围：`backend/src` 全部路由与 Controller  
> 全局前缀：`/api`（见 `app.js`）  
> 路由分流：按 Host 区分 C 端 / B 端（见 `routes/index.js`）  
> 文档更新日期：2026-07-15（新增更新地址 `PUT /api/user/addresses/:id`）

| 端 | 域名 / 标识 | 说明 |
|---|---|---|
| **C 端（小程序）** | `api.jinxinhua.cn` | 用户侧接口 |
| **B 端（管理后台）** | `admin.jinxinhua.cn` 或请求头 `X-Admin-Host: 1` | 员工侧接口 |

**已排除：**

- 无独立测试路由（如 `/test`）
- 无注释/废弃路由
- 健康检查接口（`/health`、`/health/db`）归入文末「运维接口」，不计入业务接口统计

**统计：** C 端业务接口 **19** 个，B 端业务接口 **23** 个，合计 **42** 个（不含运维 2 个）

---

## 一、通用约定

### 1.1 统一响应格式

**成功（绝大多数接口）：**

```json
{
  "code": 0,
  "msg": "success",
  "data": {}
}
```

**失败：**

```json
{
  "code": 10001,
  "msg": "错误描述",
  "data": null
}
```

**例外 — 图片上传成功**（`upload.controller.js` 未走 `success()`）：

```json
{
  "code": 0,
  "data": { "fileUrl": "https://..." },
  "message": "ok"
}
```

### 1.2 鉴权

| 标识 | 说明 |
|---|---|
| 无 | 公开接口 |
| JWT | Header：`Authorization: Bearer <token>` |
| JWT + Admin | B 端需 JWT 且 `role` 为员工角色（`adminMiddleware`） |

### 1.3 订单状态枚举

| 值 | 含义 |
|---|---|
| 0 | 待付款 |
| 1 | 已付款 |
| 2 | 已发货 |
| 3 | 已完成 |
| 4 | 已取消 |
| 5 | 退款中 |
| 6 | 已退款 |

### 1.4 规格相关字段（categories / products / skus）

三类对象通过「分类规格模板 → 商品规格维度 → SKU 规格值」串联：

| 层级 | 表 / 对象 | 字段 | 说明 |
|---|---|---|---|
| 分类 | `categories` | `attribute_schema` | 规格模板，JSON，格式 `{ "keys": ["克重", "规格"] }`；**仅二级分类可设置**，一级恒为 `null` |
| 商品 | `products` | `attribute_keys` | 该商品实际使用的规格维度名称数组；创建商品时从分类 `attribute_schema.keys` 预填；创建 SKU 时与传入 `attributes` 的 key 取并集回写 |
| SKU | `skus` | `attributes` | 规格键值对 JSON，如 `{ "克重": "80G", "规格": "A4" }` |
| SKU | `skus` | `attributes_hash` | 按 `attributes` 全部 key 字母序拼接 value（`\|` 分隔）后 SHA256；库内字段，**接口不返回**；用于 `(product_id, attributes_hash)` 唯一约束 |

**`POST /api/skus` 校验依据分类模板，而非商品 `attribute_keys`：** 通过 `product_id` → 商品 `category_id` → 分类 `attribute_schema.keys` 判断是否必填；允许传入模板外的扩展属性。

---

## 二、C 端业务接口（19）

### 2.1 认证模块

#### POST `/api/auth/wx-login`

微信小程序 code 换取 JWT。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `code` | string | 是 | 微信 `wx.login` 返回的 code |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `token` | string | JWT |
| `expiresIn` | string | 过期时间，默认 `7d` |

**归属：** `controllers/client/auth.controller.js` → `wxLogin`

---

#### GET `/api/auth/me`

获取当前登录用户信息（需 JWT）。

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 用户 ID |
| `openid` | string | 微信 openid |

**归属：** `controllers/client/auth.controller.js` → `getMe`

---

### 2.2 商品模块

#### GET `/api/products/categories/tree`

获取商品分类树（公开）。

**出参 `data`：** `CategoryTreeNode[]`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 分类 ID |
| `parent_id` | number | 父分类 ID，一级为 0 |
| `name` | string | 分类名 |
| `level` | number | 1=一级，2=二级 |
| `attribute_schema` | object \| null | 规格模板；一级为 `null`，二级可能有 `{ "keys": string[] }` |
| `children` | array | 子分类（仅一级节点有，子节点字段同上） |

**归属：** `controllers/client/product.controller.js` → `getCategoryTree`

---

#### GET `/api/products`

商品列表（公开，默认只查上架 `status=1`）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Query | `category_id` | number | 否 | 分类筛选 |
| Query | `status` | number | 否 | 0=下架，1=上架；默认 1 |
| Query | `keyword` | string | 否 | 品牌名或商品名模糊搜索 |
| Query | `page` | number | 否 | 页码，默认 1 |
| Query | `pageSize` | number | 否 | 每页条数，默认 20，最大 100 |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `list` | Product[] | 商品列表 |
| `total` | number | 总数 |
| `page` | number | 当前页 |
| `pageSize` | number | 每页条数 |

**Product 核心字段：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 商品 ID |
| `category_id` | number | 分类 ID |
| `brand_name` | string | 品牌名（如 `"Apple"`） |
| `product_name` | string | 商品名（如 `"iPhone 16 Pro"`） |
| `description` | string \| null | 描述 |
| `min_price` | number | 最低价（分） |
| `sales_count` | number | 销量 |
| `main_images` | string[] | 主图 URL 数组 |
| `attribute_keys` | string[] | 规格维度名称数组（来自分类模板 + SKU 创建时的并集），如 `["克重", "规格", "颜色"]` |
| `status` | number | 0=下架，1=上架 |
| `created_at` | string | 创建时间 |
| `updated_at` | string | 更新时间 |

**归属：** `controllers/client/product.controller.js` → `getList`

---

#### GET `/api/products/:id`

商品详情（含 SKU，公开）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 商品 ID |

**出参 `data`：** Product + `skus: Sku[]`

**Sku 核心字段（详情内嵌 `skus` 数组）：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | SKU ID |
| `price` | number | 价格（分） |
| `stock` | number | 库存 |
| `images` | string[] | SKU 图片 URL 数组 |
| `attributes` | object | 规格键值对 JSON |

> C 端详情接口不返回 `product_id`、`sku_code`、`is_default`、`status`、`attributes_hash`。

**归属：** `controllers/client/product.controller.js` → `getDetail`

---

### 2.3 购物车模块（均需 JWT）

#### GET `/api/cart`

购物车列表。

**出参 `data`：** `CartItem[]`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 购物车项 ID |
| `user_id` | number | 用户 ID |
| `product_id` | number | 商品 ID |
| `quantity` | number | 数量 |
| `brand_name` | string | 品牌名 |
| `product_name` | string | 商品名 |
| `min_price` | number | 商品最低价（分） |
| `main_images` | string | 主图（DB 原始值） |
| `product_status` | number | 商品状态 |
| `created_at` | string | 创建时间 |
| `updated_at` | string | 更新时间 |

**归属：** `controllers/client/cart.controller.js` → `getList`

---

#### POST `/api/cart`

加入购物车（已存在则累加数量）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `product_id` | number | 是 | 商品 ID |
| Body | `quantity` | number | 否 | 数量，默认 1，须为正整数 |

**出参 `data`：** CartItem（`id, user_id, product_id, quantity`）

**归属：** `controllers/client/cart.controller.js` → `addItem`

---

#### PUT `/api/cart/:id`

更新购物车数量。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 购物车项 ID |
| Body | `quantity` | number | 是 | 正整数 |

**出参 `data`：** CartItem

**归属：** `controllers/client/cart.controller.js` → `updateItem`

---

#### DELETE `/api/cart/:id`

删除购物车项。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 购物车项 ID |

**出参 `data`：** `null`

**归属：** `controllers/client/cart.controller.js` → `removeItem`

---

### 2.4 收货地址模块

#### GET `/api/user/addresses`

获取当前用户收货地址列表（需 JWT）。按 `updated_at` 倒序，最近修改的在前。

**出参 `data`：** `Address[]`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 地址 ID |
| `name` | string | 收货人姓名 |
| `phone` | string | 手机号（列表接口已脱敏，如 `138****1234`） |
| `province` | string | 省 |
| `city` | string | 市 |
| `district` | string | 区/县 |
| `detail` | string | 详细地址 |
| `is_default` | boolean | 是否默认地址 |

**归属：** `controllers/client/address.controller.js` → `getList`

---

#### POST `/api/user/addresses`

新增收货地址（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `name` | string | 是 | 收货人姓名 |
| Body | `phone` | string | 是 | 11 位数字手机号 |
| Body | `province` | string | 是 | 省 |
| Body | `city` | string | 是 | 市 |
| Body | `district` | string | 是 | 区/县 |
| Body | `detail` | string | 是 | 详细地址 |
| Body | `is_default` | boolean | 否 | 是否设为默认；用户首条地址强制为默认 |

**业务规则：**

- 入库前对所有字符串字段 `trim()`
- 若 `is_default=true`，先将该用户其他地址全部置为非默认，再插入新地址（事务）
- 若是用户第一条地址，忽略入参，强制 `is_default=true`

**出参 `data`：** 新建 `Address` 对象（手机号不脱敏）

**错误码：**

| code | 说明 |
|---|---|
| `1001` | 必填项缺失（`msg` 含具体字段提示） |
| `47001` | 手机号格式不正确 |

**归属：** `controllers/client/address.controller.js` → `create`

---

#### PUT `/api/user/addresses/:id`

更新收货地址（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 地址 ID |
| Body | `name` | string | 是 | 收货人姓名 |
| Body | `phone` | string | 是 | 11 位数字手机号 |
| Body | `province` | string | 是 | 省 |
| Body | `city` | string | 是 | 市 |
| Body | `district` | string | 是 | 区/县 |
| Body | `detail` | string | 是 | 详细地址 |
| Body | `is_default` | boolean | 否 | 是否设为默认 |

**业务规则：**

- `user_id` 仅从 JWT 解析，不接受前端传参
- 地址必须属于当前用户，否则返回不存在
- 入库前对所有字符串字段 `trim()`
- 若 `is_default=true`，事务内先将该用户其他地址置为非默认，再更新目标地址
- 保证同一用户下最多只有一条默认地址

**出参 `data`：** 更新后的 `Address` 对象（手机号不脱敏）

**错误码：**

| code | 说明 |
|---|---|
| `1001` | 地址 id 无效 / 必填项缺失（`msg` 含具体字段提示） |
| `47001` | 手机号格式不正确 |
| `40405` | 地址不存在或不属于当前用户 |

**归属：** `controllers/client/address.controller.js` → `update`

---

#### PUT `/api/user/addresses/:id/default`

将指定地址设为当前用户的默认地址（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 地址 ID |

**业务规则：**

- `user_id` 仅从 JWT 解析，不接受前端传参
- 地址必须属于当前用户，否则返回不存在
- 事务内先将该用户其他地址 `is_default` 置为 `0`，再将目标地址置为 `1`
- 保证同一用户下最多只有一条默认地址

**出参 `data`：** 更新后的 `Address` 对象（手机号不脱敏）

**错误码：**

| code | 说明 |
|---|---|
| `1001` | 地址 id 无效 |
| `40405` | 地址不存在或不属于当前用户 |

**归属：** `controllers/client/address.controller.js` → `setDefault`

---

### 2.5 订单模块

#### POST `/api/orders/pay-notify`

微信支付回调（公开，微信服务器调用）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `out_trade_no` | string | 是 | 商户订单号 |
| Body | `transaction_id` | string | 否 | 微信支付单号 |

**出参（非标准格式）：**

```json
{ "code": "SUCCESS", "message": "成功" }
```

**归属：** `controllers/client/order.controller.js` → `payNotify`

---

#### GET `/api/orders`

我的订单列表（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Query | `page` | number | 否 | 默认 1 |
| Query | `pageSize` | number | 否 | 默认 20 |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `list` | OrderSummary[] | 订单列表 |
| `total` | number | 总数 |
| `page` | number | 当前页 |
| `pageSize` | number | 每页条数 |

**OrderSummary：** `id, order_no, user_id, total_amount, pay_amount, status, pay_time, created_at, updated_at`

**归属：** `controllers/client/order.controller.js` → `getList`

---

#### POST `/api/orders`

创建订单（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `items` | array | 是 | 非空订单明细 |
| Body | `items[].product_id` | number | 是 | 商品 ID |
| Body | `items[].quantity` | number | 是 | 正整数 |
| Body | `items[].sku_id` | number | 否 | SKU ID（有则预扣库存） |
| Body | `address_id` | number | 否 | 收货地址 ID |
| Body | `address_snap` | object | 否 | 地址快照 |
| Body | `remark` | string | 否 | 备注 |

**出参 `data`：** Order 完整对象

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 订单 ID |
| `order_no` | string | 订单号（格式 `JX{timestamp}{rand}`） |
| `user_id` | number | 用户 ID |
| `address_id` | number \| null | 地址 ID |
| `address_snap` | object \| null | 地址快照 |
| `total_amount` | number | 商品总额（分） |
| `freight` | number | 运费（分，当前固定 0） |
| `pay_amount` | number | 应付金额（分） |
| `status` | number | 初始为 0（待付款） |
| `pay_time` | string \| null | 支付时间 |
| `wx_pay_no` | string \| null | 微信支付单号 |
| `remark` | string \| null | 备注 |
| `created_at` | string | 创建时间 |
| `updated_at` | string | 更新时间 |

**归属：** `controllers/client/order.controller.js` → `createOrder`

---

#### GET `/api/orders/:id`

订单详情（需 JWT，仅本人）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**出参 `data`：** Order + `items: OrderItem[]`

**OrderItem：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 明细 ID |
| `order_id` | number | 订单 ID |
| `product_id` | number | 商品 ID |
| `product_snap` | object | 下单时商品快照，见下表 |
| `quantity` | number | 数量 |
| `unit_price` | number | 单价（分） |
| `subtotal` | number | 小计（分） |

**ProductSnap 字段：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 商品 ID |
| `brand_name` | string | 品牌名 |
| `product_name` | string | 商品名 |
| `min_price` | number | 最低价（分） |
| `main_images` | string[] | 主图 URL 数组 |

> 历史订单快照可能仍含旧字段 `name`，前端读取时建议兼容。

**归属：** `controllers/client/order.controller.js` → `getDetail`

---

#### POST `/api/orders/:id/cancel`

取消待付款订单（需 JWT）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**出参 `data`：** 更新后的 Order（`status=4`）

**归属：** `controllers/client/order.controller.js` → `cancelOrder`

---

### 2.5 上传模块

#### POST `/api/upload/image`

上传单张商品图片（需 JWT，`multipart/form-data`）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Form | `file` | File | 是 | jpg/jpeg/png/webp，最大 5MB |

**出参：**

```json
{ "code": 0, "data": { "fileUrl": "string" }, "message": "ok" }
```

**归属：** `controllers/upload.controller.js` → `uploadImage`

---

## 三、B 端业务接口（23）

> 除登录外，均需 **JWT + Admin 员工角色**  
> 路由注册：`routes/admin/index.js`

### 3.1 认证模块

#### POST `/api/auth/login`

管理员手机号密码登录（公开）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `phone` | string | 是 | 手机号 |
| Body | `password` | string | 是 | 密码 |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `token` | string | JWT |
| `expiresIn` | string | 过期时间 |
| `phone` | string | 手机号 |
| `name` | string | 姓名 |
| `role` | string | 员工角色 |

**归属：** `controllers/admin/auth.controller.js` → `login`

---

#### GET `/api/auth/me`

当前管理员信息（JWT + Admin）。

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `name` | string \| null | 姓名 |
| `phone` | string | 手机号 |
| `role` | string | 角色 |

**归属：** `controllers/admin/auth.controller.js` → `getMe`  
**路由注册：** `routes/admin/index.js`（非 `auth.routes.js`）

---

### 3.2 分类模块

> **规格模板规则：** `attribute_schema` 仅允许在**二级分类**（`level=2`）上设置。一级分类创建/更新时若 body 含 `attribute_schema` 字段，返回 **400**：`一级分类不支持设置规格模板`。

**Category 对象字段：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 分类 ID |
| `parent_id` | number | 父分类 ID |
| `name` | string | 分类名 |
| `level` | number | 1=一级，2=二级 |
| `attribute_schema` | object \| null | 规格模板，格式 `{ "keys": string[] }`；一级恒为 `null` |

#### GET `/api/products/categories/tree`

分类树（结构同 C 端，含 `attribute_schema`）。

**出参 `data`：** `CategoryTreeNode[]`（见 §1.4、C 端分类树字段说明）

**归属：** `controllers/admin/product.controller.js` → `getCategoryTree`

---

#### POST `/api/products/categories`

创建分类。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `name` | string | 是 | 分类名，≤50 字符 |
| Body | `level` | number | 是 | 1=一级，2=二级 |
| Body | `parent_id` | number | 是 | 一级填 0；二级填有效一级分类 ID |
| Body | `attribute_schema` | object | 否 | 规格模板，**仅 `level=2` 时可传**；格式 `{ "keys": ["克重", "规格"] }`，`keys` 为字符串数组 |

**校验规则：**

1. `level=1` 且 body 含 `attribute_schema` → **400**：`一级分类不支持设置规格模板`
2. `level=2` 时，`attribute_schema` 可选；传入则须为 JSON 对象，且 `keys`（若存在）须为字符串数组
3. 一级 `parent_id` 须为 0；二级 `parent_id` 须为有效一级分类

**出参 `data`：** 完整 Category 对象（含 `attribute_schema`）

**归属：** `controllers/admin/product.controller.js` → `createCategory`

---

#### PUT `/api/products/categories/:id`

更新分类（名称 + 可选规格模板）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 分类 ID |
| Body | `name` | string | 是 | 新名称 |
| Body | `attribute_schema` | object \| null | 否 | 规格模板；**仅当该分类为二级时可传**；传 `null` 表示清空模板 |

**校验规则：**

1. 若当前分类为一级（`level=1`）且 body 含 `attribute_schema` → **400**：`一级分类不支持设置规格模板`
2. 二级分类传入 `attribute_schema` 时，格式校验同创建接口

**出参 `data`：** 更新后的 Category 对象

**归属：** `controllers/admin/product.controller.js` → `updateCategory`

---

#### DELETE `/api/products/categories/:id`

删除分类（无商品、无子分类时可删）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 分类 ID |

**出参 `data`：** `null`

**归属：** `controllers/admin/product.controller.js` → `deleteCategory`

---

### 3.3 商品模块

#### GET `/api/products`

商品列表（B 端默认不过滤 status）。

Query 参数同 C 端 `GET /api/products`。

**归属：** `controllers/admin/product.controller.js` → `getList`

---

#### POST `/api/products`

创建商品（初始 `status=0` 下架，`min_price=0`）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `category_id` | number | 是 | 有效分类 ID |
| Body | `brand_name` | string | 是 | 品牌名 |
| Body | `product_name` | string | 是 | 商品名 |
| Body | `description` | string | 否 | 描述 |
| Body | `main_images` | string[] | 否 | 主图 URL 数组，默认 `[]` |

**后端自动处理（无需前端传入）：**

| 字段 | 规则 |
|---|---|
| `min_price` | 固定为 0；创建 SKU 后自动回写为 `MIN(skus.price)` |
| `attribute_keys` | 读取所选分类的 `attribute_schema.keys` 写入；分类无模板或 `keys` 为空时写入 `[]` |
| `status` | 固定为 0（下架） |

> 创建 SKU（`POST /api/skus`）成功后，`attribute_keys` 会与本次 `attributes` 的全部 key **取并集**回写（不删除已有 key）。

**出参 `data`：** Product 对象（含 `attribute_keys`）

**归属：** `controllers/admin/product.controller.js` → `createProduct`

---

#### GET `/api/products/:id`

商品详情（含有效 SKU）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 商品 ID |

**出参 `data`：** Product + `skus: ProductDetailSku[]`

规则与 C 端 `GET /api/products/:id` 相同：`skus` 仅含 `status=1`，按 `id` 升序，无有效 SKU 时返回 `[]`，不返回 `attributes_hash`。

**ProductDetailSku 字段：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | SKU ID |
| `price` | number | 价格（分） |
| `stock` | number | 库存 |
| `images` | string[] | SKU 图片 URL 数组 |
| `attributes` | object | 规格键值对 |

**归属：** `controllers/admin/product.controller.js` → `getDetail`

---

#### PUT `/api/products/:id`

更新商品基本信息（不含 SKU，不修改 `min_price`、`attribute_keys`）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 商品 ID |
| Body | `category_id` | number | 是 | 分类 ID |
| Body | `brand_name` | string | 是 | 品牌名 |
| Body | `product_name` | string | 是 | 商品名 |
| Body | `description` | string | 否 | 描述 |
| Body | `main_images` | string[] | 否 | 主图 URL 数组 |

> 切换 `category_id` 不会自动重算 `attribute_keys`；`attribute_keys` 仅由创建商品（预填）与 `POST /api/skus`（并集回写）变更。

**出参 `data`：** 更新后的 Product

**归属：** `controllers/admin/product.controller.js` → `updateProduct`

---

#### PATCH `/api/products/:id/status`

更新商品上下架状态。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 商品 ID |
| Body | `status` | number | 是 | 0=下架，1=上架 |

**出参 `data`：** 更新后的 Product

**归属：** `controllers/admin/product.controller.js` → `updateProductStatus`

---

#### DELETE `/api/products/:id`

删除商品（级联删除 SKU）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 商品 ID |

**出参 `data`：** `null`

**归属：** `controllers/admin/product.controller.js` → `deleteProduct`

---

### 3.4 SKU 模块

> SKU 创建、更新、删除后，后端自动将 `products.min_price` 回写为 `MIN(skus.price)`（无 SKU 时为 0）。

#### 规格与去重（`POST /api/skus`）

**校验流程：**

1. 通过 `product_id` 查商品，再查商品所属分类的 `attribute_schema.keys`
2. 若分类 `attribute_schema` 为 `null` 或 `keys` 为空数组 → **跳过必填校验**（仅要求 `attributes` 为 JSON 对象）
3. 若 `keys` 有值 → 校验 `attributes` **包含**所有 schema key 且对应 value 非空；**允许**传入额外扩展属性（不报错）
4. 校验失败返回 **400**，`msg` 示例：`缺少规格: 克重` 或 `规格值不能为空: 规格`

**`attributes_hash` 计算（仅 `POST /api/skus`）：**

```
sortedKeys = Object.keys(attributes).sort()   // 字母序（Unicode）
hashInput  = sortedKeys.map(k => attributes[k]).join("|")
attributes_hash = SHA256(hashInput)
```

示例：`{ "克重": "80G", "规格": "A4", "颜色": "大红" }` → keys 排序后为 `克重、规格、颜色` → hash 输入 `"80G|A4|大红"`

**创建成功后副作用：**

- 将本次 `attributes` 的全部 key 与商品现有 `attribute_keys` **取并集**回写
- 同一商品下相同规格组合由 `(product_id, attributes_hash)` 唯一索引保证；冲突返回 **400**：`该规格组合已存在`

**Sku 完整字段（B 端列表 / 创建 / 更新接口）：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | SKU ID |
| `product_id` | number | 商品 ID |
| `attributes` | object | 规格键值对 JSON |
| `price` | number | 价格（分） |
| `stock` | number | 库存 |
| `sku_code` | string \| null | SKU 编码 |
| `images` | string[] | SKU 图片 URL 数组 |
| `is_default` | number | 0/1 是否默认 |
| `status` | number | 0/1 启用状态 |
---
> `attributes_hash` 仅存库，所有接口均不返回。

#### GET `/api/products/:productId/skus`

某商品下 SKU 列表。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `productId` | number | 是 | 商品 ID |

**出参 `data`：** `Sku[]`

**归属：** `controllers/admin/product.controller.js` → `listSkusByProduct`

---

#### POST `/api/products/:productId/skus`

批量创建 SKU（**旧逻辑，暂未改造**）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `productId` | number | 是 | 商品 ID |
| Body | `skus` | array | 是 | 非空 SKU 数组 |
| Body | `skus[].attributes` | object | 否 | 规格属性，默认 `{}`；**不校验分类 schema** |
| Body | `skus[].price` | number | 是 | 非负整数（分） |
| Body | `skus[].stock` | number | 是 | 非负整数 |
| Body | `skus[].sku_code` | string | 否 | SKU 编码 |
| Body | `skus[].is_default` | number | 否 | 0/1，同一商品最多 1 个默认 |
| Body | `skus[].status` | number | 否 | 0/1，默认 1 |

**与 `POST /api/skus` 的差异：**

- 不校验分类 `attribute_schema`
- 不写入 `attributes_hash`、`images`
- 不回写商品 `attribute_keys`

**出参 `data`：** 创建的 `Sku[]`（含 `images: []`）

**归属：** `controllers/admin/product.controller.js` → `batchCreateSkus`

---

#### POST `/api/skus`

创建单个 SKU（**推荐**）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `product_id` | number | 是 | 商品 ID |
| Body | `price` | number | 是 | 非负整数（分） |
| Body | `stock` | number | 是 | 非负整数 |
| Body | `attributes` | object | 是 | 规格键值对；须满足分类 `attribute_schema` 约束（见上文） |
| Body | `sku_code` | string | 否 | SKU 编码 |
| Body | `images` | string[] | 否 | SKU 图片 URL 数组，默认 `[]` |

**校验与写入规则：**

1. 查商品 → 查分类 → 取 `attribute_schema.keys` 做 schema 校验（见 §3.4 规格与去重）
2. 按全部 `attributes` key 字母序生成 `attributes_hash` 后插入
3. 成功后合并回写 `products.attribute_keys`
4. `(product_id, attributes_hash)` 唯一冲突 → **400**：`该规格组合已存在`

**成功：** HTTP **201**，body 同统一响应格式，`data` 为新创建的完整 Sku（含 `id`，不含 `attributes_hash`）

**归属：** `controllers/admin/product.controller.js` → `createSku`  
**路由：** `routes/admin/sku.routes.js`

---

#### PUT `/api/skus/:id`

更新 SKU（不可修改规格属性）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | SKU ID |
| Body | `price` | number | 是 | 非负整数（分） |
| Body | `stock` | number | 是 | 非负整数 |
| Body | `sku_code` | string | 否 | SKU 编码 |
| Body | `is_default` | number | 否 | 0/1 |
| Body | `status` | number | 是 | 0/1 |

**限制：**

- 请求 body 中**不得**包含 `attributes` 字段；若包含，直接返回 **400**：

```json
{ "error": "规格属性不可修改，请删除后重新创建" }
```

- 更新逻辑不修改 `attributes`、`attributes_hash`；需变更规格请删除后通过 `POST /api/skus` 重新创建

**出参 `data`：** 更新后的 Sku（`attributes` 保持原值）

**归属：** `controllers/admin/product.controller.js` → `updateSku`  
**路由：** `routes/admin/sku.routes.js`

---

#### DELETE `/api/skus/:id`

删除 SKU（商品唯一规格时禁止删除）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | SKU ID |

**出参 `data`：** `null`

**归属：** `controllers/admin/product.controller.js` → `deleteSku`  
**路由：** `routes/admin/sku.routes.js`

---

### 3.5 订单模块

#### GET `/api/orders`

订单列表（B 端）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Query | `status` | number | 否 | 订单状态筛选 |
| Query | `order_no` | string | 否 | 订单号精确匹配 |
| Query | `page` | number | 否 | 默认 1 |
| Query | `pageSize` | number | 否 | 默认 20，最大 100 |

**出参 `data`：** `{ list, total, page, pageSize }`  
**list 项额外字段：** `wx_pay_no`

**归属：** `controllers/admin/order.controller.js` → `getList`

---

#### GET `/api/orders/:id`

订单详情（含明细，不限用户）。

**出参结构同 C 端订单详情。**

**归属：** `controllers/admin/order.controller.js` → `getDetail`

---

#### PATCH `/api/orders/:id/status`

更新订单状态（遵循状态机，不可跨级跳转）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |
| Body | `status` | number | 是 | 0~6 合法状态值 |

**状态流转规则：**

| 当前状态 | 可流转至 |
|---|---|
| 0 待付款 | 1 已付款、4 已取消 |
| 1 已付款 | 2 已发货、5 退款中 |
| 2 已发货 | 3 已完成 |
| 5 退款中 | 6 已退款 |
| 3/4/6 | 不可再流转 |

**出参 `data`：** 更新后的 Order

**归属：** `controllers/admin/order.controller.js` → `updateStatus`

---

### 3.6 导出模块

#### GET `/api/export/products`

导出商品列表（JSON，最多 10000 条，前端转 Excel）。

Query 参数同 `GET /api/products`（`category_id`、`status`、`keyword` 等）。

**出参 `data`：** `Product[]`（无分页包装，字段同 Product 核心字段，含 `brand_name`、`product_name`）

**归属：** `controllers/admin/export.controller.js` → `exportProducts`

---

#### GET `/api/export/orders`

导出订单列表（JSON，最多 10000 条）。

Query 参数同 B 端 `GET /api/orders`。

**出参 `data`：** OrderSummary[]

**归属：** `controllers/admin/export.controller.js` → `exportOrders`

---

### 3.7 上传模块

#### POST `/api/upload/image`

与 C 端相同（需 JWT + Admin）。

**归属：** `controllers/upload.controller.js` → `uploadImage`

---

## 四、运维接口（非业务，已排除统计）

| 方法 | 路由 | 功能 | Controller |
|---|---|---|---|
| GET | `/api/health` | 服务存活检查 | `health.controller.js` → `getHealth` |
| GET | `/api/health/db` | 数据库连通检查 | `health.controller.js` → `getDbHealth` |

**出参示例：**

- `/health`：`{ status: "ok", uptime: number }`
- `/health/db`：`{ status: "ok", database: { ok: 1 } }`

---

## 五、接口索引速查

### C 端（19）

| 方法 | 路由 | 鉴权 | Controller 方法 |
|---|---|---|---|
| POST | `/api/auth/wx-login` | 无 | `client/auth.controller` → `wxLogin` |
| GET | `/api/auth/me` | JWT | `client/auth.controller` → `getMe` |
| GET | `/api/products/categories/tree` | 无 | `client/product.controller` → `getCategoryTree` |
| GET | `/api/products` | 无 | `client/product.controller` → `getList` |
| GET | `/api/products/:id` | 无 | `client/product.controller` → `getDetail` |
| GET | `/api/cart` | JWT | `client/cart.controller` → `getList` |
| POST | `/api/cart` | JWT | `client/cart.controller` → `addItem` |
| PUT | `/api/cart/:id` | JWT | `client/cart.controller` → `updateItem` |
| DELETE | `/api/cart/:id` | JWT | `client/cart.controller` → `removeItem` |
| GET | `/api/user/addresses` | JWT | `client/address.controller` → `getList` |
| POST | `/api/user/addresses` | JWT | `client/address.controller` → `create` |
| PUT | `/api/user/addresses/:id` | JWT | `client/address.controller` → `update` |
| PUT | `/api/user/addresses/:id/default` | JWT | `client/address.controller` → `setDefault` |
| POST | `/api/orders/pay-notify` | 无 | `client/order.controller` → `payNotify` |
| GET | `/api/orders` | JWT | `client/order.controller` → `getList` |
| POST | `/api/orders` | JWT | `client/order.controller` → `createOrder` |
| GET | `/api/orders/:id` | JWT | `client/order.controller` → `getDetail` |
| POST | `/api/orders/:id/cancel` | JWT | `client/order.controller` → `cancelOrder` |
| POST | `/api/upload/image` | JWT | `upload.controller` → `uploadImage` |

### B 端（23）

| 方法 | 路由 | 鉴权 | Controller 方法 |
|---|---|---|---|
| POST | `/api/auth/login` | 无 | `admin/auth.controller` → `login` |
| GET | `/api/auth/me` | JWT+Admin | `admin/auth.controller` → `getMe` |
| GET | `/api/products/categories/tree` | JWT+Admin | `admin/product.controller` → `getCategoryTree` |
| POST | `/api/products/categories` | JWT+Admin | `admin/product.controller` → `createCategory` |
| PUT | `/api/products/categories/:id` | JWT+Admin | `admin/product.controller` → `updateCategory` |
| DELETE | `/api/products/categories/:id` | JWT+Admin | `admin/product.controller` → `deleteCategory` |
| GET | `/api/products` | JWT+Admin | `admin/product.controller` → `getList` |
| POST | `/api/products` | JWT+Admin | `admin/product.controller` → `createProduct` |
| GET | `/api/products/:id` | JWT+Admin | `admin/product.controller` → `getDetail` |
| PUT | `/api/products/:id` | JWT+Admin | `admin/product.controller` → `updateProduct` |
| PATCH | `/api/products/:id/status` | JWT+Admin | `admin/product.controller` → `updateProductStatus` |
| DELETE | `/api/products/:id` | JWT+Admin | `admin/product.controller` → `deleteProduct` |
| GET | `/api/products/:productId/skus` | JWT+Admin | `admin/product.controller` → `listSkusByProduct` |
| POST | `/api/products/:productId/skus` | JWT+Admin | `admin/product.controller` → `batchCreateSkus` |
| POST | `/api/skus` | JWT+Admin | `admin/product.controller` → `createSku` |
| PUT | `/api/skus/:id` | JWT+Admin | `admin/product.controller` → `updateSku` |
| DELETE | `/api/skus/:id` | JWT+Admin | `admin/product.controller` → `deleteSku` |
| GET | `/api/orders` | JWT+Admin | `admin/order.controller` → `getList` |
| GET | `/api/orders/:id` | JWT+Admin | `admin/order.controller` → `getDetail` |
| PATCH | `/api/orders/:id/status` | JWT+Admin | `admin/order.controller` → `updateStatus` |
| GET | `/api/export/products` | JWT+Admin | `admin/export.controller` → `exportProducts` |
| GET | `/api/export/orders` | JWT+Admin | `admin/export.controller` → `exportOrders` |
| POST | `/api/upload/image` | JWT+Admin | `upload.controller` → `uploadImage` |

---

## 六、路由文件对照

| 路由文件 | 挂载路径 | 适用端 |
|---|---|---|
| `routes/health.routes.js` | `/api` | C 端 / B 端 |
| `routes/client/auth.routes.js` | `/api/auth` | C 端 |
| `routes/client/product.routes.js` | `/api/products` | C 端 |
| `routes/client/cart.routes.js` | `/api/cart` | C 端 |
| `routes/client/order.routes.js` | `/api/orders` | C 端 |
| `routes/upload.routes.js` | `/api/upload` | C 端 / B 端 |
| `routes/admin/auth.routes.js` | `/api/auth` | B 端 |
| `routes/admin/index.js` | `/api` | B 端（含 `/auth/me`） |
| `routes/admin/product.routes.js` | `/api/products` | B 端 |
| `routes/admin/sku.routes.js` | `/api/skus` | B 端 |
| `routes/admin/order.routes.js` | `/api/orders` | B 端 |
| `routes/admin/export.routes.js` | `/api/export` | B 端 |

---

## 七、数据模型（categories / products / skus）

> 与当前 MySQL 表结构及 Model 层字段对齐，供联调与 Postman 测试参考。

### 7.1 `categories`

| 字段 | 类型 | 可空 | 说明 |
|---|---|---|---|
| `id` | int | 否 | 主键，自增 |
| `parent_id` | int | 否 | 父分类 ID；一级为 0 |
| `name` | varchar(50) | 否 | 分类名 |
| `level` | tinyint | 否 | 1=一级，2=二级 |
| `attribute_schema` | json | 是 | 规格模板 `{ "keys": string[] }`；**仅二级分类使用** |

### 7.2 `products`

| 字段 | 类型 | 可空 | 说明 |
|---|---|---|---|
| `id` | int | 否 | 主键，自增 |
| `category_id` | int | 否 | 所属分类 ID |
| `brand_name` | varchar(100) | 否 | 品牌名 |
| `product_name` | varchar(200) | 否 | 商品名 |
| `description` | text | 是 | 描述 |
| `min_price` | decimal(10,2) | 否 | 最低价（分），冗余字段，由 SKU 自动回写 |
| `sales_count` | int | 否 | 销量 |
| `attribute_keys` | json | 是 | 规格维度数组；创建时从分类模板预填，SKU 创建时并集回写 |
| `main_images` | json | 是 | 主图 URL 数组 |
| `status` | tinyint | 否 | 0=下架，1=上架 |
| `created_at` | datetime | 否 | 创建时间 |
| `updated_at` | datetime | 否 | 更新时间 |

### 7.3 `skus`

| 字段 | 类型 | 可空 | 说明 |
|---|---|---|---|
| `id` | int | 否 | 主键，自增 |
| `product_id` | int | 否 | 所属商品 ID |
| `attributes` | json | 是 | 规格键值对 |
| `attributes_hash` | varchar(64) | 是 | SHA256 十六进制；按 `attributes` 全部 key 字母序拼接 value 生成 |
| `price` | decimal(10,2) | 否 | 价格（分） |
| `stock` | int | 否 | 库存 |
| `sku_code` | varchar(50) | 是 | SKU 编码，全局唯一（UNI） |
| `images` | json | 是 | SKU 图片 URL 数组 |
| `is_default` | tinyint | 否 | 0/1 是否默认 SKU |
| `status` | tinyint | 否 | 0/1 启用状态 |

**索引：** `(product_id, attributes_hash)` 唯一，保证同商品下规格组合不重复。

### 7.4 `addresses`

| 字段 | 类型 | 可空 | 说明 |
|---|---|---|---|
| `id` | bigint | 否 | 主键，自增 |
| `user_id` | bigint | 否 | 用户 ID，关联 `users.id` |
| `name` | varchar | 否 | 收货人姓名 |
| `phone` | varchar | 否 | 手机号 |
| `province` | varchar | 否 | 省 |
| `city` | varchar | 否 | 市 |
| `district` | varchar | 否 | 区/县 |
| `detail` | varchar | 否 | 详细地址 |
| `is_default` | tinyint | 否 | 0/1 是否默认地址 |
| `created_at` | datetime | 否 | 创建时间 |
| `updated_at` | datetime | 否 | 更新时间 |

**索引：** `user_id`

### 7.5 业务流程速览

```
二级分类.attribute_schema.keys
        ↓ 创建商品时预填
products.attribute_keys
        ↓ POST /api/skus 校验 schema + 写入 attributes
skus.attributes  →  skus.attributes_hash（去重）
        ↓ 创建成功后并集回写
products.attribute_keys（含扩展规格维度）
```

**Postman 本地测试提醒：** B 端请求须加 Header `X-Admin-Host: 1`。
