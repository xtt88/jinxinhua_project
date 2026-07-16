import { USE_MOCK } from '../config/api'
import request from '../utils/request'
import useCategoryStore from '../store/categoryStore'

const MOCK_DELAY_MS = 400

const STORAGE_KEY_PRODUCTS = 'mock_products'
const STORAGE_KEY_SKUS = 'mock_skus'

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function loadMockProducts() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_PRODUCTS)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveMockProducts(products) {
  localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products))
}

function loadMockSkus() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_SKUS)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveMockSkus(skus) {
  localStorage.setItem(STORAGE_KEY_SKUS, JSON.stringify(skus))
}

function getNextProductId(products) {
  if (products.length === 0) {
    return Date.now()
  }
  return Math.max(...products.map((item) => Number(item.id)), 9998) + 1
}

function getNextSkuId(skus) {
  if (skus.length === 0) {
    return 90001
  }
  return Math.max(...skus.map((item) => Number(item.id)), 90000) + 1
}

function getMockProduct(id) {
  const products = loadMockProducts()
  const product = products.find((item) => item.id === Number(id))
  if (!product) {
    throw new Error('商品不存在')
  }
  const skus = loadMockSkus().filter((sku) => sku.product_id === product.id)
  return clone({ ...product, skus })
}

function resolveCategoryName(categoryId) {
  const flat = useCategoryStore.getState().flatCategories
  const found = flat.find((item) => item.id === categoryId)
  return found?.name || '—'
}

/**
 * 根据 category_id 拼接「一级 › 二级」面包屑
 * @param {number | null | undefined} categoryId
 * @param {Array | null | undefined} tree
 */
export function resolveCategoryBreadcrumb(categoryId, tree) {
  if (!categoryId) return '—'
  const sourceTree = tree ?? useCategoryStore.getState().categoryTree
  for (const parent of sourceTree || []) {
    if (parent.id === categoryId) {
      return parent.name
    }
    for (const child of parent.children || []) {
      if (child.id === categoryId) {
        return `${parent.name} › ${child.name}`
      }
    }
  }
  return '—'
}

/**
 * 获取分类筛选 ID 列表：二级精确匹配，一级返回其下全部二级 ID
 * @param {number} categoryId
 * @param {Array | null | undefined} tree
 */
export function getCategoryFilterIds(categoryId, tree) {
  const sourceTree = tree ?? useCategoryStore.getState().categoryTree
  for (const parent of sourceTree || []) {
    if (parent.id === categoryId) {
      const childIds = (parent.children || []).map((child) => child.id)
      return childIds.length > 0 ? childIds : [categoryId]
    }
    for (const child of parent.children || []) {
      if (child.id === categoryId) {
        return [categoryId]
      }
    }
  }
  return [categoryId]
}

function mapProductStatus(status) {
  if (status === 1 || status === 'active') return 'active'
  if (status === 'delisted') return 'delisted'
  return 'pending'
}

function mockProductToListItem(product, allSkus, tree) {
  const skus = allSkus.filter((sku) => sku.product_id === product.id)
  const totalStock = skus.reduce((sum, sku) => sum + (sku.stock || 0), 0)
  const prices = skus.map((sku) => sku.price)
  const minPriceFen = prices.length ? Math.min(...prices) : null
  const maxPriceFen = prices.length ? Math.max(...prices) : null

  return {
    id: product.id,
    brand_name: product.brand_name,
    product_name: product.product_name,
    name: formatProductDisplayName(product.brand_name, product.product_name),
    thumbnail: product.main_images?.[0],
    category_id: product.category_id,
    categoryPath: resolveCategoryBreadcrumb(product.category_id, tree),
    status: mapProductStatus(product.status),
    inventory: totalStock,
    minPriceFen,
    maxPriceFen,
    price: minPriceFen != null ? minPriceFen / 100 : 0,
    priceLabel: formatProductPriceRange(minPriceFen, maxPriceFen),
    type: resolveCategoryName(product.category_id),
    supplier: product.brand_name || '—',
    sku: skus[0]?.sku_code || '—',
  }
}

function normalizeProductListItem(product, tree) {
  const minPriceFen =
    product.minPriceFen ??
    (product.min_price != null ? Math.round(Number(product.min_price)) : null)
  const maxPriceFen = product.maxPriceFen ?? minPriceFen

  return {
    id: product.id,
    brand_name: product.brand_name,
    product_name: product.product_name,
    name: product.name ?? formatProductDisplayName(product.brand_name, product.product_name),
    thumbnail: product.thumbnail ?? product.main_images?.[0],
    category_id: product.category_id,
    categoryPath:
      product.categoryPath ?? resolveCategoryBreadcrumb(product.category_id, tree),
    status: mapProductStatus(product.status),
    inventory: product.inventory ?? 0,
    minPriceFen,
    maxPriceFen,
    price: product.price ?? (minPriceFen != null ? minPriceFen / 100 : 0),
    priceLabel:
      product.priceLabel ?? formatProductPriceRange(minPriceFen, maxPriceFen),
    type: product.type ?? resolveCategoryName(product.category_id),
    supplier: product.supplier ?? product.brand_name ?? '—',
    sku: product.sku ?? '—',
  }
}

function filterMockProducts(params = {}) {
  const tree = useCategoryStore.getState().categoryTree
  const allSkus = loadMockSkus()
  let allItems = loadMockProducts()
    .sort((a, b) => b.id - a.id)
    .map((product) => mockProductToListItem(product, allSkus, tree))

  const keyword = params.keyword?.trim?.()?.toLowerCase?.()
  if (keyword) {
    allItems = allItems.filter((item) => {
      const displayName = formatProductDisplayName(item.brand_name, item.product_name)
      return (
        displayName.toLowerCase().includes(keyword) ||
        item.name?.toLowerCase().includes(keyword) ||
        item.sku?.toLowerCase().includes(keyword) ||
        item.supplier?.toLowerCase().includes(keyword)
      )
    })
  }

  if (params.status !== undefined && params.status !== null && params.status !== '') {
    if (params.status === 'delisted') {
      allItems = allItems.filter((item) => item.status === 'delisted')
    } else {
      const statusNum = Number(params.status)
      allItems = allItems.filter((item) => {
        if (statusNum === 1) return item.status === 'active'
        if (statusNum === 0) return item.status === 'pending'
        return true
      })
    }
  }

  if (params.category_id != null && params.category_id !== '') {
    const categoryId = Number(params.category_id)
    const filterIds = getCategoryFilterIds(categoryId, tree)
    allItems = allItems.filter((item) => filterIds.includes(item.category_id))
  }

  return allItems
}

export function formatProductDisplayName(brandName, productName) {
  const brand = brandName?.trim?.() || ''
  const product = productName?.trim?.() || ''
  if (brand && product) return `${brand}${product}`
  return brand || product || '—'
}

function formatPriceYuan(yuan) {
  return `¥${Number(yuan).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/** @param {number | null | undefined} minPriceFen SKU 最低价（分） */
/** @param {number | null | undefined} maxPriceFen SKU 最高价（分） */
export function formatProductPriceRange(minPriceFen, maxPriceFen) {
  if (minPriceFen == null || maxPriceFen == null) {
    return '—'
  }
  const minYuan = Number(minPriceFen) / 100
  const maxYuan = Number(maxPriceFen) / 100
  if (minYuan === maxYuan) {
    return formatPriceYuan(minYuan)
  }
  return `${formatPriceYuan(minYuan)}~${formatPriceYuan(maxYuan)}`
}
export function resetMockData() {
  localStorage.removeItem(STORAGE_KEY_PRODUCTS)
  localStorage.removeItem(STORAGE_KEY_SKUS)
  console.log('Mock 数据已清空，请刷新页面')
}

if (import.meta.env.DEV) {
  window.resetMockData = resetMockData
}

/**
 * 获取商品分类树
 * @returns {Promise<Array<{ id: number, parent_id: number, name: string, level: number, children?: array }>>}
 */
export async function getCategoryTree() {
  if (USE_MOCK) {
    await mockDelay()
    return useCategoryStore.getState().getCategoryTree()
  }
  return request.get('/api/products/categories/tree')
}

/**
 * 获取商品详情（含 SKU）
 * @param {number | string} id
 */
export async function getProductById(id) {
  if (USE_MOCK) {
    await mockDelay()
    return getMockProduct(id)
  }
  return request.get(`/api/products/${id}`)
}

/**
 * 获取商品列表
 * @param {{ category_id?: number, status?: number | string, keyword?: string, page?: number, pageSize?: number }} params
 */
export async function getProductList(params = {}) {
  if (USE_MOCK) {
    await mockDelay()
    const page = Number(params.page) || 1
    const pageSize = Number(params.pageSize) || 20
    const tree = useCategoryStore.getState().categoryTree
    const allItems = filterMockProducts(params)
    const start = (page - 1) * pageSize
    const list = allItems.slice(start, start + pageSize)
    return { list, total: allItems.length, page, pageSize }
  }

  const data = await request.get('/api/products', { params })
  const tree = useCategoryStore.getState().categoryTree
  const list = (data?.list ?? []).map((item) => normalizeProductListItem(item, tree))
  return {
    list,
    total: data?.total ?? list.length,
    page: data?.page ?? params.page ?? 1,
    pageSize: data?.pageSize ?? params.pageSize ?? 20,
  }
}

/**
 * 创建商品
 * @param {{ category_id: number, brand_name: string, product_name: string, description?: string, main_images?: string[] }} data
 */
export async function createProduct(data) {
  if (USE_MOCK) {
    await mockDelay()
    const products = loadMockProducts()
    const now = new Date().toISOString()
    const product = {
      id: getNextProductId(products),
      status: 1,
      min_price: 0,
      attribute_keys: [],
      ...data,
      main_images: Array.isArray(data.main_images) ? data.main_images : [],
      created_at: now,
      updated_at: now,
    }
    products.push(product)
    saveMockProducts(products)
    return clone(product)
  }
  return request.post('/api/products', data)
}

/**
 * 更新商品基本信息
 * @param {number} id
 * @param {{ category_id: number, brand_name: string, product_name: string, description?: string, main_images?: string[] }} data
 */
export async function updateProduct(id, data) {
  if (USE_MOCK) {
    await mockDelay()
    const products = loadMockProducts()
    const index = products.findIndex((item) => item.id === Number(id))
    if (index === -1) {
      throw new Error('商品不存在')
    }
    const updated = {
      ...products[index],
      ...data,
      main_images: Array.isArray(data.main_images)
        ? data.main_images
        : products[index].main_images || [],
      updated_at: new Date().toISOString(),
    }
    products[index] = updated
    saveMockProducts(products)
    return clone(updated)
  }
  return request.put(`/api/products/${id}`, data)
}

/**
 * 更新商品上下架状态
 * @param {number} id
 * @param {0 | 1} status
 */
export async function updateProductStatus(id, status) {
  if (USE_MOCK) {
    await mockDelay()
    const products = loadMockProducts()
    const index = products.findIndex((item) => item.id === Number(id))
    if (index === -1) {
      throw new Error('商品不存在')
    }
    products[index] = {
      ...products[index],
      status,
      updated_at: new Date().toISOString(),
    }
    saveMockProducts(products)
    return clone(products[index])
  }
  return request.patch(`/api/products/${id}/status`, { status })
}

/**
 * 删除商品（同时删除其下所有 SKU）
 * @param {number | string} id
 */
export async function deleteProduct(id) {
  if (USE_MOCK) {
    await mockDelay()
    const productId = Number(id)
    const products = loadMockProducts()
    if (!products.some((item) => item.id === productId)) {
      throw new Error('商品不存在')
    }
    saveMockProducts(products.filter((item) => item.id !== productId))
    saveMockSkus(loadMockSkus().filter((item) => item.product_id !== productId))
    return null
  }
  return request.delete(`/api/products/${id}`)
}

function isSameSkuAttributes(a, b) {
  const left = a || {}
  const right = b || {}
  const leftKeys = Object.keys(left).sort()
  const rightKeys = Object.keys(right).sort()
  if (leftKeys.length !== rightKeys.length) return false
  return leftKeys.every(
    (key, index) =>
      key === rightKeys[index] && String(left[key]) === String(right[key]),
  )
}

/**
 * 创建单个 SKU
 * @param {{ product_id: number, price: number, stock: number, attributes: object, sku_code?: string, images?: string[] }} data
 */
export async function createSku(data) {
  if (USE_MOCK) {
    await mockDelay()
    const skus = loadMockSkus()
    const productId = Number(data.product_id)
    const duplicate = skus.some(
      (item) =>
        item.product_id === productId &&
        isSameSkuAttributes(item.attributes, data.attributes),
    )
    if (duplicate) {
      throw new Error('该规格组合已存在，请修改规格后再添加')
    }
    const nextSkuId = getNextSkuId(skus)
    const sku = {
      id: nextSkuId,
      sku_code: data.sku_code || `MOCK-SKU-${nextSkuId}`,
      status: 1,
      is_default: 0,
      images: data.images || [],
      ...data,
    }
    skus.push(sku)
    saveMockSkus(skus)

    const products = loadMockProducts()
    const productIndex = products.findIndex((item) => item.id === Number(data.product_id))
    if (productIndex !== -1) {
      const keys = Object.keys(data.attributes || {})
      products[productIndex] = {
        ...products[productIndex],
        attribute_keys: [...new Set([...(products[productIndex].attribute_keys || []), ...keys])],
        min_price:
          skus
            .filter((item) => item.product_id === Number(data.product_id))
            .reduce((min, item) => Math.min(min, item.price), sku.price),
        updated_at: new Date().toISOString(),
      }
      saveMockProducts(products)
    }

    return clone(sku)
  }
  return request.post('/api/skus', data)
}

/**
 * 更新 SKU（不可修改规格属性）
 * @param {number} id
 * @param {{ price: number, stock: number, sku_code?: string, is_default?: number, status?: number }} data
 */
export async function updateSku(id, data) {
  if (USE_MOCK) {
    await mockDelay()
    const skus = loadMockSkus()
    const index = skus.findIndex((item) => item.id === Number(id))
    if (index === -1) {
      throw new Error('SKU 不存在')
    }
    skus[index] = { ...skus[index], ...data }
    saveMockSkus(skus)
    return clone(skus[index])
  }
  return request.put(`/api/skus/${id}`, data)
}

/**
 * 删除 SKU
 * @param {number} id
 */
export async function deleteSku(id) {
  if (USE_MOCK) {
    await mockDelay()
    const skus = loadMockSkus().filter((item) => item.id !== Number(id))
    saveMockSkus(skus)
    return null
  }
  return request.delete(`/api/skus/${id}`)
}

// [已清空] 后端接口已就绪，请替换为真实请求
// 真实接口：GET /api/products/:productId/skus
export const MOCK_SKUS = []

/**
 * 获取某商品下的 SKU 列表
 * @param {number | string} productId
 */
export async function listSkusByProduct(productId) {
  if (USE_MOCK) {
    await mockDelay()
    return loadMockSkus().filter((item) => item.product_id === Number(productId))
  }
  return request.get(`/api/products/${productId}/skus`)
}

/**
 * B 端 SKU 分页列表
 * @param {{ keyword?: string, status?: number|string, product_id?: number, page?: number, pageSize?: number }} params
 */
export async function getSkuList(params = {}) {
  if (USE_MOCK) {
    await mockDelay()
    let list = loadMockSkus()
    if (params.keyword) {
      const kw = String(params.keyword).trim().toLowerCase()
      list = list.filter(
        (item) =>
          String(item.sku_code || '').toLowerCase().includes(kw) ||
          String(item.product_name || '').toLowerCase().includes(kw),
      )
    }
    if (params.status !== undefined && params.status !== '') {
      list = list.filter((item) => Number(item.status) === Number(params.status))
    }
    const page = Number(params.page) || 1
    const pageSize = Number(params.pageSize) || 20
    const start = (page - 1) * pageSize
    return {
      list: list.slice(start, start + pageSize),
      total: list.length,
      page,
      pageSize,
    }
  }
  return request.get('/api/skus', { params })
}

/**
 * 批量删除商品
 * @param {{ ids: number[], cascade?: boolean }} payload
 */
export async function batchDeleteProducts(payload) {
  if (USE_MOCK) {
    await mockDelay()
    const ids = new Set((payload.ids || []).map(Number))
    const products = loadMockProducts().filter((item) => !ids.has(item.id))
    saveMockProducts(products)
    return { successIds: [...ids], failed: [] }
  }
  return request.post('/api/products/batch-delete', payload)
}

/**
 * 下载批量导入模板
 * @param {number} categoryId
 */
export async function downloadImportTemplate(categoryId) {
  return request.get('/api/products/batch-import/template', {
    params: { category_id: categoryId },
    responseType: 'blob',
  })
}

/**
 * 批量导入商品
 * @param {{ categoryId: number, file: File }} payload
 */
export async function batchImportProducts({ categoryId, file }) {
  const formData = new FormData()
  formData.append('category_id', String(categoryId))
  formData.append('file', file)
  return request.post('/api/products/batch-import', formData)
}
