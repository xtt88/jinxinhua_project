import request from '../utils/request'

/**
 * 获取商品分类树
 * @returns {Promise<Array<{ id: number, parent_id: number, name: string, level: number, children?: array }>>}
 */
export function getCategoryTree() {
  return request.get('/api/products/categories/tree')
}

/**
 * 创建分类
 * @param {{ name: string, level: number, parent_id: number }} data
 */
// mock 版本，接口就绪后删除 mock 直接替换为真实请求
export async function createCategory(data) {
  // TODO: 接口就绪后替换为：return request.post('/api/products/categories', data)
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        code: 0,
        data: {
          id: Date.now(),
          name: data.name,
          level: data.level,
          parent_id: data.parent_id ?? 0,
        },
      })
    }, 300)
  })
}

/**
 * 更新分类名称
 * @param {number} id
 * @param {{ name: string }} data
 */
export function updateCategory(id, data) {
  return request.put(`/api/products/categories/${id}`, data)
}

/**
 * 删除分类
 * @param {number} id
 */
export function deleteCategory(id) {
  return request.delete(`/api/products/categories/${id}`)
}
