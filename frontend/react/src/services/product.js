import request from '../utils/request'

const SKU_PLACEHOLDER_IMAGE = 'https://placehold.co/48x48/e8e8e8/999?text=SKU'

/**
 * 获取商品分类树
 * @returns {Promise<Array<{ id: number, parent_id: number, name: string, level: number, children?: array }>>}
 */
export function getCategoryTree() {
  return request.get('/api/products/categories/tree')
}

/**
 * 获取商品详情（含 SKU）
 * @param {number | string} id
 */
export function getProductById(id) {
  return request.get(`/api/products/${id}`)
}

/**
 * 创建商品
 * @param {{ category_id: number, brand_name: string, product_name: string, description?: string, main_images?: string[] }} data
 */
export function createProduct(data) {
  return request.post('/api/products', data)
}

/**
 * 更新商品基本信息
 * @param {number} id
 * @param {{ category_id: number, brand_name: string, product_name: string, description?: string, main_images?: string[] }} data
 */
export function updateProduct(id, data) {
  return request.put(`/api/products/${id}`, data)
}

/**
 * 更新商品上下架状态
 * @param {number} id
 * @param {0 | 1} status
 */
export function updateProductStatus(id, status) {
  return request.patch(`/api/products/${id}/status`, { status })
}

/**
 * 创建单个 SKU
 * @param {{ product_id: number, price: number, stock: number, attributes: object, sku_code?: string, images?: string[] }} data
 */
export function createSku(data) {
  return request.post('/api/skus', data)
}

/**
 * 更新 SKU（不可修改规格属性）
 * @param {number} id
 * @param {{ price: number, stock: number, sku_code?: string, is_default?: number, status?: number }} data
 */
export function updateSku(id, data) {
  return request.put(`/api/skus/${id}`, data)
}

/**
 * 删除 SKU
 * @param {number} id
 */
export function deleteSku(id) {
  return request.delete(`/api/skus/${id}`)
}

export const MOCK_SKUS = [
  {
    id: 1,
    sku_code: 'HW-9902-X-RED-L',
    product_id: 1,
    product_name: '工业级电动钻 GT-500',
    category_id: 3,
    category_name: '五金工具',
    parent_category_name: '工业设备',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 颜色: '红色', 尺寸: 'L' },
    price: 299.0,
    stock: 45,
    is_default: true,
    status: 1,
  },
  {
    id: 2,
    sku_code: 'HW-9902-X-BLUE-M',
    product_id: 1,
    product_name: '工业级电动钻 GT-500',
    category_id: 3,
    category_name: '五金工具',
    parent_category_name: '工业设备',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 颜色: '蓝色', 尺寸: 'M' },
    price: 299.0,
    stock: 75,
    is_default: false,
    status: 1,
  },
  {
    id: 3,
    sku_code: 'LG-7721-M-STD',
    product_id: 2,
    product_name: '重型搬运推车 300KG',
    category_id: 5,
    category_name: '物流设备',
    parent_category_name: '工业设备',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 规格: '标准款' },
    price: 850.0,
    stock: 0,
    is_default: true,
    status: 1,
  },
  {
    id: 4,
    sku_code: 'OF-1044-B-BLACK',
    product_id: 3,
    product_name: '人体工学办公椅 Pro',
    category_id: 7,
    category_name: '办公家具',
    parent_category_name: '办公用品',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 颜色: '黑色', 材质: '网布' },
    price: 1299.0,
    stock: 45,
    is_default: true,
    status: 1,
  },
  {
    id: 5,
    sku_code: 'EL-5520-L-100W',
    product_id: 4,
    product_name: '大功率户外LED投光灯',
    category_id: 9,
    category_name: '电气照明',
    parent_category_name: '工业设备',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 功率: '100W', 色温: '6500K' },
    price: 420.0,
    stock: 8,
    is_default: true,
    status: 0,
  },
  {
    id: 6,
    sku_code: 'PK-2288-S-50',
    product_id: 5,
    product_name: '加厚瓦楞纸箱 50型',
    category_id: 11,
    category_name: '包装材料',
    parent_category_name: '包装耗材',
    image: SKU_PLACEHOLDER_IMAGE,
    attributes: { 型号: '50型', 材质: '三层瓦楞' },
    price: 2.5,
    stock: 2500,
    is_default: true,
    status: 1,
  },
]
