# 金新华后端 API 接口文档

> 扫描范围：`backend/src` 全部路由与 Controller  
> 全局前缀：`/api`（见 `app.js`）  
> 路由分流：按 Host 区分 C 端 / B 端（见 `routes/index.js`）；物流路由（`/api/logistics/*`）在 Host 分流之前挂载，两端均可达
> 文档更新日期：2026-07-17（发货模块：自行配送 `ship_time` 选填、`PATCH /ship-time` 排期、`POST /unship` 撤销发货）

| 端 | 域名 / 标识 | 说明 |
|---|---|---|
| **C 端（小程序）** | `api.jinxinhua.cn` | 用户侧接口 |
| **B 端（管理后台）** | `admin.jinxinhua.cn` 或请求头 `X-Admin-Host: 1` | 员工侧接口 |

**已排除：**

- 无独立测试路由（如 `/test`）
- 无注释/废弃路由
- 健康检查接口（`/health`、`/health/db`）归入文末「运维接口」，不计入业务接口统计

**统计：** C 端业务接口 **21** 个，B 端业务接口 **27** 个，跨端公开 **1** 个，跨端鉴权 **1** 个，合计 **50** 个（不含运维 2 个）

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

**例外 — 微信支付回调 / 快递鸟回调**：分别返回微信、快递鸟约定体，见各接口说明（非 `code/msg/data`）。

### 1.2 鉴权

| 标识 | 说明 |
|---|---|
| 无 | 公开接口 |
| JWT | Header：`Authorization: Bearer <token>` |
| JWT + Admin | B 端需 JWT 且 `role` 为员工角色（`adminMiddleware`） |

### 1.3 订单状态与配送方式

#### 订单状态（`orders.status`，string enum）

与 `backend/src/constants/orderStatus.js` 一致：

| 值 | 含义 |
|---|---|
| `pending_pay` | 待付款 |
| `pending_ship` | 待发货（支付成功后进入此状态） |
| `pending_receive` | 待收货（发货/排期后进入此状态） |
| `completed` | 已完成 |
| `cancelled` | 已取消 |
| `refunding` | 退款中 |
| `refunded` | 已退款 |

**旧数字 status 迁移对照（仅供历史数据参考）：**

| 旧值 | 新值 |
|---|---|
| 0 | `pending_pay` |
| 1 | `pending_ship` |
| 2 | `pending_receive` |
| 3 | `completed` |
| 4 | `cancelled` |
| 5 | `refunding` |
| 6 | `refunded` |

**通用状态流转（`PATCH /api/orders/:id/status`，不含发货 / 确认配送 / 撤销发货）：**

| 当前状态 | 可流转至 |
|---|---|
| `pending_pay` | `pending_ship`（支付回调）、`cancelled`（用户取消） |
| `pending_ship` | `refunding`（退款流程，接口待实现） |
| `pending_receive` | —（`updateStatus` 不可直接流转；→ `completed` 走专用接口；自行配送可 `POST /unship` 回退 `pending_ship`，见下方发货模块） |
| `refunding` | `refunded` |
| `completed` / `cancelled` / `refunded` | 不可再流转 |

**发货相关状态跳转（专用接口，不走 PATCH）：**

| 场景 | 接口 | 状态变化 |
|---|---|---|
| 快递发货 / 自行配送发货 | `POST /api/orders/:id/ship` | `pending_ship` → `pending_receive` |
| 自行配送填写 / 修改排期 | `PATCH /api/orders/:id/ship-time` | 不变（`pending_receive`） |
| 自行配送撤销发货 | `POST /api/orders/:id/unship` | `pending_receive` → `pending_ship` |
| 自行配送确认完成 | `POST /api/orders/:id/confirm-delivery` | `pending_receive` → `completed` |
| 快递签收完成 | 快递鸟在途监控回调 / 即时查询兜底刷新（签收态） | `pending_receive` → `completed` |

#### 配送方式（`orders.express_way` / `products.express_way`）

| 值 | 含义 |
|---|---|
| `NULL` | 未发货或已撤销发货（`POST /unship` 清空）；待发货状态下由下次 `POST /ship` 重新指定 |
| 0 | 快递发货 |
| 1 | 自行配送 |

**生命周期：**

- **下单（`POST /api/orders`）**：`orders.express_way` 由订单内商品 `products.express_way` 聚合写入（须一致，否则 `44005`）；创建时为**预估值**，待发货前可被 B 端覆盖。
- **发货（`POST /api/orders/:id/ship`）**：Body **必填** `express_way`，由管理员在发货时手动指定；成功后**回写** `orders.express_way`，并以本次选择决定走快递分支或自行配送分支（不再读取创建时的旧值）。自行配送时 `ship_time` **选填**。
- **排期（`PATCH /api/orders/:id/ship-time`）**：仅自行配送且 `pending_receive` 时可补填 / 修改 `ship_time`。
- **撤销发货（`POST /api/orders/:id/unship`）**：仅自行配送且 `pending_receive` 时可回退至 `pending_ship`；**清空** `express_way`、`ship_time` 及快递履约字段，便于改选配送方式后重新发货。

> 历史商品 `products.express_way` 为 `NULL` 时，创建订单校验按 **0（快递发货）** 处理。数据修复 SQL：`backend/scripts/fix_products_express_way_null.sql`

#### 物流简化状态（`order_logistics_tracks.state`）

与 `backend/src/constants/logisticsState.js` 一致。业务判断用简化 `state`；快递鸟原始 `State` 存 `raw_state`，不作为业务依据。

| 值 | `state_label` | 含义 | 快递鸟原始 State 映射 |
|---|---|---|---|
| 0 | 无轨迹 | 尚无有效轨迹 | 0 |
| 1 | 已揽收 | 已揽收 | 1 |
| 2 | 运输中 | 运输中 | 2；未识别的原始值默认归入此项 |
| 3 | 已签收 | 已签收 | 3 |
| 4 | 问题件 | 问题件 / 疑难 | 4 / 5 / 6 |

**快递发货履约链路概要：**

1. B 端 `POST /ship`（Body `express_way=0`）成功后：回写 `orders.express_way`，镜像写入 `order_logistics_tracks`，并订阅快递鸟在途监控（失败不回滚发货）
2. 快递鸟推送 `POST /api/logistics/kdn-callback`：验签后更新轨迹；若简化态为已签收，则将订单 `pending_receive` → `completed`
3. C 端 `GET /api/orders/:id/logistics`（及详情内嵌 `logistics`）：**仅读取** `tracks_json` 展示轨迹，不查询/不依赖轨迹表其他字段，不做即时查询兜底
4. B 端 `GET /api/orders/:id/logistics`：读库内轨迹缓存；缓存过期时可能触发快递鸟即时查询兜底刷新（同样可在签收时完成订单）

> **C 端红线：** 订单页相关接口除 `tracks_json`（出参映射为 `tracks`）外，绝对不读取 `order_logistics_tracks` 的 `state` / `last_update_time` / 单号镜像等字段。快递单号等履约展示以 `orders` 表为准。

> 轨迹条目在库内保留快递鸟字段名（`AcceptTime` / `AcceptStation`）；接口出参映射为 `time` / `station`，字段名为 `tracks`（不是原始 `Traces`）。

#### 订单相关错误码（44xxx 节选）

| code | 常量 | 场景 |
|---|---|---|
| 44005 | `ORDER_EXPRESS_WAY_MISMATCH` | 下单 items 配送方式不一致 |
| 44006 | `ORDER_SHIP_INVALID` | 非 `pending_ship` 调用发货 |
| 44007 | `ORDER_SHIP_PARAMS_INVALID` | 发货参数缺失、格式错误或字段互斥（含缺失/非法 `express_way` → msg「配送方式无效」） |
| 44008 | `ORDER_SHIPPER_NAME_REQUIRED` | 顺丰（SF）、中通（ZTO）、跨越（KYSY）等需 `customer_name`（寄件人尾号）的快递公司缺该字段 |
| 44009 | `ORDER_CONFIRM_NOT_SELF` | 非自行配送订单误调确认配送 / 填写排期 / 撤销发货 |
| 44010 | `ORDER_SHIP_TIME_REQUIRED` | 未排期就确认配送 |
| 44011 | `ORDER_CONFIRM_STATUS_INVALID` | 非 `pending_receive` 调用确认配送 |
| 44012 | `ORDER_SHIP_TIME_STATUS_INVALID` | 非 `pending_receive` 调用填写 / 修改排期 |
| 44014 | `ORDER_UNSHIP_STATUS_INVALID` | 非 `pending_receive` 调用撤销发货 |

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

## 二、C 端业务接口（21）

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
| `id` | number | 分类 ID（对应表 `categories.id`，int 自增） |
| `parent_id` | number | 父分类 ID；一级为 `0`，二级为对应一级分类 ID（对应表 `categories.parent_id`，int，默认 `0`） |
| `name` | string | 分类名（对应表 `categories.name`，varchar(50)） |
| `level` | number | 1=一级，2=二级（对应表 `categories.level`，tinyint，默认 `1`） |
| `attribute_schema` | object \| null | 规格模板（对应表 `categories.attribute_schema`，json）；一级为 `null`，二级可能有 `{ "keys": string[] }` |
| `children` | array | 子分类（仅一级节点有；**接口组装字段，非数据库列**） |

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

支付成功后将订单状态更新为 `pending_ship`，并写入 `wx_pay_no`、`pay_time`（不涉及发货字段）。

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

**OrderSummary：** `id, order_no, user_id, total_amount, pay_amount, status, express_way, tracking_no, ship_time, pay_time, created_at, updated_at`

> C 端列表/详情/创建/取消响应 **不返回** `shipper_code`、`customer_name`（均为 B 端履约内部字段）。买家可见配送字段：`express_way`、`tracking_no`、`ship_time`。

**归属：** `controllers/client/order.controller.js` → `getList`

---

#### POST `/api/orders`

创建订单（需 JWT）。同一订单内所有商品的 `express_way` 必须一致（`NULL` 按 0 处理），否则返回 `44005`。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `items` | array | 是 | 非空订单明细 |
| Body | `items[].product_id` | number | 是 | 商品 ID |
| Body | `items[].quantity` | number | 是 | 正整数 |
| Body | `items[].sku_id` | number | 否 | SKU ID（有则预扣库存） |
| Body | `address_id` | number | 否* | 收货地址 ID；与 `address_snap` 至少解析出一份有效地址（现网 `orders.address_id` / `address_snap` 均非空） |
| Body | `address_snap` | object | 否* | 地址快照；无 `address_id` 时须传完整快照 |
| Body | `remark` | string | 否 | 备注 |

**错误 `44005` 出参 `data` 示例：**

```json
{
  "groups": {
    "0": [101, 102],
    "1": [203]
  }
}
```

key 为 `express_way`，value 为对应 `product_id` 数组。
商品 ID 为 101 和 102 的商品，它们的 express_way 是 0（普通快递）。
商品 ID 为 203 的商品，它的 express_way 是 1（线下配送）。
“您的订单中包含多种配送方式（商品101、102为普通快递，商品203为同城闪送），请拆单或统一选择配送方式”

**出参 `data`：** Order 对象（不含 `shipper_code` / `customer_name`）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | number | 订单 ID |
| `order_no` | string | 订单号（格式 `JX{timestamp}{rand}`） |
| `user_id` | number | 用户 ID |
| `address_id` | number | 地址 ID（现网 `orders.address_id` 非空） |
| `address_snap` | object | 地址快照（现网 `orders.address_snap` 非空） |
| `total_amount` | number | 商品总额 |
| `freight` | number | 运费（当前固定 0） |
| `pay_amount` | number | 应付金额 |
| `status` | string | 初始为 `pending_pay` |
| `express_way` | number | 0=快递发货，1=自行配送（创建时取自商品聚合；发货前为预估值，最终以 B 端发货回写为准） |
| `tracking_no` | string \| null | 快递单号 |
| `ship_time` | string \| null | 预计送达日（`YYYY-MM-DD`，自行配送） |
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

**出参 `data`：** Order + `items: OrderItem[]` + `logistics`（Order 字段同 POST 创建出参；不含 `customer_name` / `shipper_code`）

已发货（`pending_receive` / `completed`）时 `logistics` 来自 `order_logistics_tracks.tracks_json`；未发货返回空占位。结构同下方 `GET /api/orders/:id/logistics`（仅 `tracks` / `no_tracking`，可选 `hint`）。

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

取消待付款订单（需 JWT）。仅 `status=pending_pay` 可取消。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**出参 `data`：** 更新后的 Order（`status=cancelled`，不含 `shipper_code` / `customer_name`）

**归属：** `controllers/client/order.controller.js` → `cancelOrder`

> 取消成功后会尝试取消该订单的快递鸟在途订阅（若有）。

---

#### GET `/api/orders/:id/logistics`

查询订单物流轨迹（需 JWT，仅本人）。**仅读取** `order_logistics_tracks.tracks_json` 并映射为 `tracks`；不查询、不依赖、不返回该表其他字段（如 `state` / `last_update_time`）；不做快递鸟即时查询兜底。轨迹由订阅推送回写。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `tracks` | `{ time: string, station: string }[]` | 轨迹列表（由快递鸟 `Traces` 映射；`time`←`AcceptTime`，`station`←`AcceptStation`） |
| `no_tracking` | boolean | `express_way≠0`（自行配送等）或未发货占位时为 `true` |
| `hint` | string | 可选；未发货时为「商家尚未发货」 |

**自行配送 / 未发货示例：**

```json
{
  "tracks": [],
  "no_tracking": true,
  "hint": "商家尚未发货"
}
```

**错误码：** `44001`（无效 id）、`404` + 订单不存在（非本人或无此单）

> 不返回 `state` / `state_label` / `last_update_time` / `error_message` 等字段。

**归属：** `controllers/client/order.controller.js` → `getLogistics`  
**服务：** `services/logistics.service.js` → `getTracksForClient`

---

#### GET `/api/shippers`

支持的快递公司列表（公开，无需 JWT）。C/B 两端均可访问；B 端发货表单必用。C 端订单接口本身不返回 `shipper_code`，本列表主要用于 B 端编码↔名称映射与 `requireCustomerName` 校验提示。

**出参 `data`：** `Shipper[]`

| 字段 | 类型 | 说明 |
|---|---|---|
| `code` | string | 快递鸟 ShipperCode（提交用） |
| `name` | string | 中文名称（展示用） |
| `requireCustomerName` | boolean | 发货时是否需填 `customer_name`（寄件人尾号；发货校验在 B 端） |

**归属：** `controllers/shippers.controller.js` → `getList`  
**路由：** `routes/shippers.routes.js`

---

### 2.6 上传模块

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

## 三、B 端业务接口（26）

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

**`categories` 表结构（共 5 列）：**

| 字段 | 类型 | 非空 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | int | 是 | — | 主键，自增 |
| `parent_id` | int | 否 | `0` | 父分类 ID；一级为 `0`，二级为一级分类 `id` |
| `name` | varchar(50) | 是 | — | 分类名称 |
| `level` | tinyint | 是 | `1` | 1=一级，2=二级 |
| `attribute_schema` | json | 否 | `null` | 规格模板，格式 `{ "keys": string[] }`；**仅二级分类使用** |

> 分类仅支持 **两级**（一级 + 二级），无 `created_at`、`sort` 等扩展字段。

> **规格模板规则：** `attribute_schema` 仅允许在**二级分类**（`level=2`）上设置。一级分类创建/更新时若 body 含 `attribute_schema` 字段，返回 **400**：`一级分类不支持设置规格模板`。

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
| Body | `parent_id` | number | 是 | 一级填 `0`；二级填有效一级分类 ID（写入表 `parent_id` 列） |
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
| Body | `name` | string | 是 | 新名称，≤50 字符 |
| Body | `attribute_schema` | object \| null | 否 | 规格模板；**仅当该分类为二级时可传**；传 `null` 表示清空模板 |

**校验规则：**

1. 若当前分类为一级（`level=1`）且 body 含 `attribute_schema` → **400**：`一级分类不支持设置规格模板`
2. 二级分类传入 `attribute_schema` 时，格式校验同创建接口

**出参 `data`：** 更新后的 Category 对象（含 `attribute_schema`）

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
| Query | `status` | string | 否 | 订单状态筛选（enum 字符串，见 §1.3） |
| Query | `order_no` | string | 否 | 订单号精确匹配 |
| Query | `page` | number | 否 | 默认 1 |
| Query | `pageSize` | number | 否 | 默认 20，最大 100 |

**出参 `data`：** `{ list, total, page, pageSize }`  
**list 项字段：** `id, order_no, user_id, total_amount, pay_amount, status, express_way, tracking_no, shipper_code, customer_name, ship_time, pay_time, wx_pay_no, created_at, updated_at`

**归属：** `controllers/admin/order.controller.js` → `getList`

---

#### GET `/api/orders/:id`

订单详情（含明细，不限用户）。

**出参 `data`：** Order + `items: OrderItem[]` + `logistics`（**含** `shipper_code` / `customer_name` 等完整履约字段，与 C 端裁剪策略不同；`logistics` 结构同下方 B 端物流接口）

**归属：** `controllers/admin/order.controller.js` → `getDetail`

---

#### POST `/api/orders/:id/ship`

B 端发货（需 JWT + Admin）。仅 `status=pending_ship` 可调用；成功后 `status` → `pending_receive`，并触发订单通知占位（`shipped`）。自行配送时 `ship_time` 可选，不传则写入 `null`。

配送方式由请求 Body 的 `express_way` 指定（管理员发货时手动选择），**不**再依据订单创建时写入的旧值分支；发货成功后会将 `orders.express_way` 更新为本次提交的值。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**Body（公共 + 按 `express_way` 分支，互斥）：**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `express_way` | number | 是 | 配送方式：`0`=快递发货，`1`=自行配送；缺失或非 `0`/`1` → `44007`（msg「配送方式无效」） |

| `express_way` | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| 0 快递发货 | `shipper_code` | string | 是 | 快递鸟 ShipperCode |
| 0 快递发货 | `tracking_no` | string | 是 | 快递单号 |
| 0 快递发货 | `customer_name` | string | 条件 | `requireCustomerName=true` 的快递公司必填（当前为 SF / ZTO / KYSY，见 `GET /api/shippers`）；对应快递鸟 `CustomerName`（寄件人尾号，一般为手机后 4 位） |
| 0 快递发货 | `ship_time` | — | 禁止 | 传了 → `44007`（快递发货无需 `ship_time`） |
| 1 自行配送 | `ship_time` | string | 否 | 预计送达日，`YYYY-MM-DD`；不传或传空则写入 `null`，可后续通过 `PATCH /ship-time` 补填 |
| 1 自行配送 | `shipper_code` / `tracking_no` / `customer_name` 等 | — | 禁止 | 传了快递字段 → `44007` |

**错误码：** `44006`（状态不符）、`44007`（参数/互斥字段/配送方式无效）、`44008`（缺 customer_name）

**出参 `data`：** 更新后的 Order（完整字段，含本次回写的 `express_way`）

**副作用（Body `express_way=0`）：** 发货成功后调用 `logisticsService.subscribeAfterShip`——向 `order_logistics_tracks` 镜像写入单号/公司编码，并订阅快递鸟在途监控（订阅失败仅打日志，**不回滚**发货）。

**归属：** `controllers/admin/order.controller.js` → `shipOrder`  
**服务 / 模型：** `services/order.service.js` → `shipOrder`；`models/order.model.js` → `shipOrder`

---

#### PATCH `/api/orders/:id/ship-time`

B 端填写 / 修改自行配送订单的排期时间（需 JWT + Admin）。填写与修改共用同一接口，已有 `ship_time` 也可覆盖更新。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**Body：**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ship_time` | string | 是 | 预计送达日，`YYYY-MM-DD`；缺失或格式非法 → `44007` |

**前置条件：**

- `express_way` 必须为 `1`（自行配送），否则 → `44009`（msg「该订单非自行配送，无法填写排期时间」）
- `status` 必须为 `pending_receive`（已发货、未完成），否则 → `44012`（msg「仅待收货订单可填写或修改排期时间」）

> 未发货（`pending_ship`）应走 `POST /ship` 正常发货流程；已完成（`completed`）等终态不可再改排期。

**错误码：** `44007`（参数缺失 / 格式错误）、`44009`（非自行配送）、`44012`（状态非 `pending_receive`）

**出参 `data`：** 更新后的 Order（完整字段）

**归属：** `controllers/admin/order.controller.js` → `updateShipTime`  
**模型：** `models/order.model.js` → `updateShipTime`

---

#### POST `/api/orders/:id/unship`

B 端撤销自行配送发货（需 JWT + Admin）。仅 `express_way=1` 且 `status=pending_receive` 时可调用；成功后订单回退至 `pending_ship`，清空本次发货写入的履约字段，便于管理员重新走 `POST /ship`（例如改选快递发货）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**Body：** 无

**前置条件：**

- `express_way` 必须为 `1`（自行配送），否则 → `44009`（msg「该订单非自行配送，无法撤销发货」）
- `status` 必须为 `pending_receive`，否则 → `44014`（msg「仅待收货订单可撤销发货」）

> 快递发货（`express_way=0`）一旦录入运单号可能已产生真实物流动作，**不提供**撤销发货。已完成（`completed`）等终态亦不可撤销。

**成功后写入：**

| 字段 | 值 |
|---|---|
| `status` | `pending_ship` |
| `express_way` | `NULL` |
| `ship_time` | `NULL` |
| `shipper_code` / `tracking_no` / `customer_name` | `NULL` |

**错误码：** `44009`（非自行配送）、`44014`（状态非 `pending_receive`）

**出参 `data`：** 更新后的 Order（完整字段）

**归属：** `controllers/admin/order.controller.js` → `unshipOrder`  
**模型：** `models/order.model.js` → `unshipOrder`

---

#### POST `/api/orders/:id/confirm-delivery`

B 端确认自行配送完成（需 JWT + Admin）。仅 `express_way=1` 且已排期、状态为 `pending_receive` 时可调用；成功后 `status` → `completed`，并触发订单通知占位（`delivered`）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**Body：** 无

**错误码：** `44009`（非自行配送）、`44010`（未排期）、`44011`（状态非 pending_receive）

**出参 `data`：** 更新后的 Order（完整字段）

**归属：** `controllers/admin/order.controller.js` → `confirmDelivery`

> 快递发货订单的「签收 → completed」由快递鸟回调或查询兜底刷新驱动（见 §1.3、§四），**不提供**手动完成接口。确认配送成功后会尝试取消在途订阅（若有）。

---

#### GET `/api/orders/:id/logistics`

查询订单物流轨迹（需 JWT + Admin，不限下单用户）。读库内轨迹缓存；缓存过期时可兜底即时查询。出参含 `state` / `state_label` / `last_update_time` 及订阅监控字段（与 C 端精简结构不同）。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Path | `id` | number | 是 | 订单 ID |

**出参 `data`：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `state` | number \| null | 简化物流状态，见 §1.3；自行配送时为 `null` |
| `state_label` | string \| null | 状态中文标签；自行配送时为 `null` |
| `tracks` | `{ time: string, station: string }[]` | 轨迹列表 |
| `last_update_time` | string \| null | 最近一次成功写入/刷新时间 |
| `delayed` | boolean | 本次兜底刷新失败时为 `true` |
| `delay_hint` | string \| null | `delayed=true` 时的提示文案 |
| `no_tracking` | boolean | 自行配送等无可查物流时为 `true` |
| `api_request_count` | number | 即时查询累计次数（来自 `order_logistics_tracks.api_request_count`，用于计费/调用量监控） |
| `is_subscribed` | number | 是否开启在途监控订阅：`0`=否，`1`=是（来自 `order_logistics_tracks.is_subscribed`） |
| `subscribe_time` | string \| null | 订阅成功时间（来自 `order_logistics_tracks.subscribe_time`）；未订阅或未发货时为 `null` |

**错误码：** `44001`（无效 id）、`404` + 订单不存在

**归属：** `controllers/admin/order.controller.js` → `getLogistics`  
**服务：** `services/logistics.service.js` → `getLogisticsForOrder`

---

#### GET `/api/shippers`

支持的快递公司列表（需 JWT + Admin）。B 端发货表单下拉框：展示 `name`，提交 `code`；`requireCustomerName` 用于控制是否展示/必填寄件人尾号输入框（当前 SF、ZTO、KYSY 为 `true`）。

**出参 `data`：** 同 C 端 `GET /api/shippers`（`Shipper[]`）

**归属：** `controllers/shippers.controller.js` → `getList`  
**路由：** `routes/shippers.routes.js`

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

**出参 `data`：** 订单数组（字段同 B 端 `GET /api/orders` 的 list 项，含 `shipper_code` / `customer_name` / `wx_pay_no`；无分页包装，最多 10000 条）

**归属：** `controllers/admin/export.controller.js` → `exportOrders`

---

### 3.7 上传模块

#### POST `/api/upload/image`

与 C 端相同（需 JWT + Admin）。

**归属：** `controllers/upload.controller.js` → `uploadImage`

---

## 四、跨端接口（2）

> 挂载于 Host 分流之前（`routes/index.js`），C/B 域名均可访问；不计入 C/B 分项统计。  
> `GET /api/logistics/track` 需 JWT；`POST /api/logistics/kdn-callback` 公开（DataSign 验签）。

### 4.1 物流查询（需 JWT）

#### GET `/api/logistics/track`

按订单号查询物流（需 JWT）。普通用户仅可查本人订单；员工角色可查任意订单。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Query | `order_no` | string | 是 | 系统订单号 |

**行为差异：**

| 调用方 | 物流数据来源 | 出参物流字段 |
|---|---|---|
| 普通用户（C） | 仅读 `order_logistics_tracks.tracks_json` | 同 C 端 `GET /api/orders/:id/logistics`（`tracks` / `no_tracking`，可选 `hint`） |
| 员工（B） | 缓存 + 可选即时查询兜底 | 同 B 端 `GET /api/orders/:id/logistics`（含 `state` / `state_label` / `api_request_count` / `is_subscribed` / `subscribe_time` 等）；额外返回 `shipper_code` |

**出参 `data` 公共字段：**

| 字段 | 类型 | 说明 |
|---|---|---|
| `order_no` | string | 订单号 |
| `order_id` | number | 订单 ID |
| `tracking_no` | string \| null | 快递单号（来自 `orders.tracking_no`） |
| … | | 其余字段按上表 C/B 差异展开 |

未发货（非 `pending_receive` / `completed`）时不查轨迹表，返回对应端的空占位，并仍带上 `order_no` / `order_id` / `tracking_no`。

**错误码：** `1001`（缺 `order_no`）、`404` + 订单不存在（含非本人）

**归属：** `controllers/logistics.controller.js` → `trackByOrderNo`  
**路由：** `routes/logistics.routes.js`

---

### 4.2 物流回调模块（公开）

#### POST `/api/logistics/kdn-callback`

快递鸟在途监控推送回调（公开，无 JWT）。用 `AppKey` 校验 `DataSign`；成功则更新 `order_logistics_tracks`；若轨迹变为已签收（简化 `state=3`），则将对应订单在 `pending_receive` 时乐观更新为 `completed` 并触发完成通知、取消订阅。

| 类型 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| Body | `RequestData` | string \| object | 是 | 快递鸟推送的业务数据（亦可小写 `requestData`）；多为 URL 编码 JSON |
| Body | `DataSign` | string | 是 | 签名：`Base64(MD5(RequestData + AppKey))`（亦可小写 `dataSign`） |

**`RequestData` 解析后结构（节选）：**

```json
{
  "Data": [
    {
      "LogisticCode": "SF001",
      "State": "3",
      "Traces": [
        { "AcceptTime": "2026-07-15 12:00:00", "AcceptStation": "【杭州市】已签收" }
      ]
    }
  ]
}
```

**出参（非统一 `code/msg/data` 格式，按快递鸟约定）：**

成功：

```json
{
  "EBusinessID": "<配置的商户ID>",
  "UpdateTime": "2026-07-15T12:00:00.000Z",
  "Success": true,
  "Reason": ""
}
```

验签失败或数据无效（HTTP 400）：

```json
{
  "EBusinessID": "<配置的商户ID>",
  "UpdateTime": "2026-07-15T12:00:00.000Z",
  "Success": false,
  "Reason": "DataSign 校验失败"
}
```

> 未知运单号、订单已不存在等：仍返回 `Success: true`（避免快递鸟反复重推），仅服务端打日志。  
> 相关配置：`KDNIAO_EBUSINESS_ID` / `KDNIAO_APP_KEY` / `KDNIAO_CALLBACK_URL` 等，见 `config/kdniao.js`。

**归属：** `controllers/logistics.controller.js` → `kdnCallback`  
**服务：** `services/logistics.service.js` → `handleCallback`  
**路由：** `routes/logistics.routes.js`

---

## 五、运维接口（非业务，已排除统计）

| 方法 | 路由 | 功能 | Controller |
|---|---|---|---|
| GET | `/api/health` | 服务存活检查 | `health.controller.js` → `getHealth` |
| GET | `/api/health/db` | 数据库连通检查 | `health.controller.js` → `getDbHealth` |

**出参示例：**

- `/health`：`{ status: "ok", uptime: number }`
- `/health/db`：`{ status: "ok", database: { ok: 1 } }`

---

## 六、接口索引速查

### C 端（21）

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
| GET | `/api/orders/:id/logistics` | JWT | `client/order.controller` → `getLogistics` |
| GET | `/api/orders/:id` | JWT | `client/order.controller` → `getDetail` |
| POST | `/api/orders/:id/cancel` | JWT | `client/order.controller` → `cancelOrder` |
| GET | `/api/shippers` | 无 | `shippers.controller` → `getList` |
| POST | `/api/upload/image` | JWT | `upload.controller` → `uploadImage` |

### B 端（26）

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
| POST | `/api/orders/:id/ship` | JWT+Admin | `admin/order.controller` → `shipOrder` |
| PATCH | `/api/orders/:id/ship-time` | JWT+Admin | `admin/order.controller` → `updateShipTime` |
| POST | `/api/orders/:id/unship` | JWT+Admin | `admin/order.controller` → `unshipOrder` |
| POST | `/api/orders/:id/confirm-delivery` | JWT+Admin | `admin/order.controller` → `confirmDelivery` |
| GET | `/api/orders/:id/logistics` | JWT+Admin | `admin/order.controller` → `getLogistics` |
| GET | `/api/shippers` | JWT+Admin | `shippers.controller` → `getList` |
| GET | `/api/export/products` | JWT+Admin | `admin/export.controller` → `exportProducts` |
| GET | `/api/export/orders` | JWT+Admin | `admin/export.controller` → `exportOrders` |
| POST | `/api/upload/image` | JWT+Admin | `upload.controller` → `uploadImage` |

### 跨端（2）

| 方法 | 路由 | 鉴权 | Controller 方法 |
|---|---|---|---|
| GET | `/api/logistics/track` | JWT（员工可查任意单） | `logistics.controller` → `trackByOrderNo` |
| POST | `/api/logistics/kdn-callback` | 无（DataSign 验签） | `logistics.controller` → `kdnCallback` |

---

## 七、路由文件对照

| 路由文件 | 挂载路径 | 适用端 |
|---|---|---|
| `routes/health.routes.js` | `/api` | C 端 / B 端 |
| `routes/logistics.routes.js` | `/api/logistics` | 跨端（`track` 需 JWT；`kdn-callback` 公开） |
| `routes/client/auth.routes.js` | `/api/auth` | C 端 |
| `routes/client/product.routes.js` | `/api/products` | C 端 |
| `routes/client/cart.routes.js` | `/api/cart` | C 端 |
| `routes/client/order.routes.js` | `/api/orders` | C 端 |
| `routes/client/address.routes.js` | `/api/user/addresses` | C 端 |
| `routes/shippers.routes.js` | `/api/shippers` | C 端 / B 端 |
| `routes/upload.routes.js` | `/api/upload` | C 端 / B 端 |
| `routes/admin/auth.routes.js` | `/api/auth` | B 端 |
| `routes/admin/index.js` | `/api` | B 端（含 `/auth/me`） |
| `routes/admin/product.routes.js` | `/api/products` | B 端 |
| `routes/admin/sku.routes.js` | `/api/skus` | B 端 |
| `routes/admin/order.routes.js` | `/api/orders` | B 端 |
| `routes/admin/export.routes.js` | `/api/export` | B 端 |

---

## 八、数据模型（categories / products / skus / addresses / orders / logistics）

> 与当前 MySQL 表结构及 Model 层字段对齐，供联调与 Postman 测试参考。

### 8.1 `categories`

| 字段 | 类型 | 可空 | 说明 |
|---|---|---|---|
| `id` | int | 否 | 主键，自增 |
| `parent_id` | int | 否 | 父分类 ID；一级为 0 |
| `name` | varchar(50) | 否 | 分类名 |
| `level` | tinyint | 否 | 1=一级，2=二级 |
| `attribute_schema` | json | 是 | 规格模板 `{ "keys": string[] }`；**仅二级分类使用** |

### 8.2 `products`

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
| `express_way` | tinyint | 是 | 0=快递发货，1=自行配送；历史 NULL 按 0 处理 |
| `created_at` | datetime | 否 | 创建时间 |
| `updated_at` | datetime | 否 | 更新时间 |

### 8.3 `skus`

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

### 8.4 `addresses`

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

### 8.5 `orders`

> 列顺序与现网 MySQL 一致（履约字段在 `express_way` 之前）。

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | int | 否 | — | 主键，自增 |
| `order_no` | varchar(32) | 否 | — | 订单号（唯一） |
| `user_id` | int | 否 | — | 用户 ID |
| `address_id` | int | 否 | — | 收货地址 ID |
| `address_snap` | json | 否 | — | 下单时地址快照 |
| `total_amount` | decimal(10,2) | 否 | — | 商品总额 |
| `freight` | decimal(10,2) | 是 | `0.00` | 运费 |
| `pay_amount` | decimal(10,2) | 否 | — | 实付金额 |
| `status` | enum | 是 | `pending_pay` | 见 §1.3 |
| `tracking_no` | varchar(100) | 是 | — | 快递单号 |
| `shipper_code` | varchar(20) | 是 | — | 快递鸟 ShipperCode |
| `customer_name` | varchar(20) | 是 | — | 寄件人尾号（B 端履约字段，对应快递鸟 `CustomerName`；C 端接口不返回） |
| `express_way` | tinyint | 是 | `0` | 0=快递发货，1=自行配送，`NULL`=未发货或已撤销；创建时由商品聚合写入，**发货时由 `POST /ship` 回写**；**撤销发货（`POST /unship`）时清空为 `NULL`** |
| `pay_time` | datetime | 是 | — | 支付时间 |
| `ship_time` | date | 是 | — | 预计送达日（自行配送） |
| `wx_pay_no` | varchar(64) | 是 | — | 微信支付单号 |
| `remark` | varchar(255) | 是 | — | 用户备注 |
| `created_at` | datetime | 是 | `CURRENT_TIMESTAMP` | 创建时间 |
| `updated_at` | datetime | 是 | `CURRENT_TIMESTAMP ON UPDATE` | 更新时间 |

**索引：** `PRIMARY(id)`；`order_no` 唯一；`idx_user_id(user_id)`；`idx_order_no(order_no)`；`address_id`

> `address_id` / `address_snap` 现网为 **NOT NULL**：下单须解析出有效地址后写入。  
> C 端订单接口 **不返回** `shipper_code`、`customer_name`（见 `CLIENT_ORDER_SELECT_FIELDS` / `sanitizeOrderForClient`）；快递公司编码以 B 端履约与轨迹表镜像为准。

### 8.6 `order_logistics_tracks`

> 建表脚本：`backend/scripts/create_order_logistics_tracks.sql`。`logistic_code` / `shipper_code` 为发货时自 `orders.tracking_no` / `orders.shipper_code` 镜像，权威来源仍是 `orders`。

| 字段 | 类型 | 可空 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | int | 否 | — | 主键，自增 |
| `order_no` | varchar(32) | 否 | — | 关联 `orders.order_no`（唯一，一单一条） |
| `logistic_code` | varchar(50) | 否 | — | 快递单号（对应 `orders.tracking_no`） |
| `shipper_code` | varchar(20) | 是 | — | 快递公司编码镜像（如 SF、YTO） |
| `state` | tinyint | 否 | `0` | 简化物流状态，见 §1.3 |
| `raw_state` | int | 是 | — | 快递鸟原始 State |
| `last_update_time` | datetime | 是 | — | 最近一次成功获取数据时间 |
| `tracks_json` | json | 是 | — | 完整轨迹 `[{ "AcceptTime", "AcceptStation" }]` |
| `api_request_count` | int | 否 | `0` | 即时查询累计次数（计费监控） |
| `is_subscribed` | tinyint | 否 | `0` | 是否开启在途监控订阅：0=否，1=是 |
| `subscribe_time` | datetime | 是 | — | 订阅成功时间 |
| `error_message` | text | 是 | — | 最近一次 API 报错（**禁止透传前端**） |
| `created_at` | datetime | 是 | `CURRENT_TIMESTAMP` | 创建时间 |
| `updated_at` | datetime | 是 | `CURRENT_TIMESTAMP ON UPDATE` | 更新时间 |

**索引：** `PRIMARY(id)`；`uk_order_no(order_no)` 唯一；`idx_logistic_code(logistic_code)`；`idx_last_update(last_update_time)`

### 8.7 业务流程速览

```
二级分类.attribute_schema.keys
        ↓ 创建商品时预填
products.attribute_keys
        ↓ POST /api/skus 校验 schema + 写入 attributes
skus.attributes  →  skus.attributes_hash（去重）
        ↓ 创建成功后并集回写
products.attribute_keys（含扩展规格维度）
```

**快递履约：**

```
POST /ship（Body 必填 express_way，管理员指定 0 或 1）
        ↓ 写 orders.express_way + 对应履约字段 + pending_receive
express_way=0 → tracking_no / shipper_code / customer_name；express_way=1 → ship_time（选填，可后续 PATCH /ship-time 补填）
subscribeAfterShip → order_logistics_tracks（镜像 logistic_code / shipper_code）+ 快递鸟订阅(8008)（仅 express_way=0）
        ↓ 推送 kdn-callback / B 端查询兜底
tracks_json / state 更新；签收(state=3) → orders.completed
GET /orders/:id/logistics（C）或 GET /logistics/track（用户）→ 仅 tracks_json → tracks[{ time, station }]
GET /orders/:id/logistics（B）或 GET /logistics/track（员工）→ 缓存 + 可选即时查询 → 含 state / tracks
```

**自行配送履约：**

```
POST /ship（express_way=1，ship_time 选填）→ pending_receive
        ↓ 可选
PATCH /ship-time（补填 / 修改 ship_time，仍 pending_receive）
        ↓ 可选（改选快递等场景）
POST /unship → pending_ship，express_way / ship_time / 快递字段清空为 NULL
        ↓ 重新
POST /ship（可改选 express_way=0 或 1）
        ↓
POST /confirm-delivery（须已有 ship_time）→ completed
```

**Postman 本地测试提醒：** B 端请求须加 Header `X-Admin-Host: 1`。
