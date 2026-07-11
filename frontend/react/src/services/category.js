import useCategoryStore from '../store/categoryStore'

// import request from '../utils/request'

const MOCK_DELAY_MS = 500

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))
}

function toServiceError(error) {
  const err = error instanceof Error ? error : new Error('操作失败')
  return {
    response: { data: { msg: err.message } },
    message: err.message,
  }
}

/**
 * 获取商品分类树
 * @returns {Promise<{ code: number, data: array }>}
 */
export async function getCategoryTree() {
  // TODO: 后端就绪后替换为真实请求
  // return request.get('/api/products/categories/tree')
  await mockDelay()
  return {
    code: 0,
    data: useCategoryStore.getState().getCategoryTree(),
  }
}

/**
 * 创建分类
 * @param {{ name: string, level: number, parent_id: number, attribute_schema?: { keys: string[] } }} data
 */
export async function createCategory(data) {
  // TODO: 后端就绪后替换为真实请求
  // return request.post('/api/products/categories', data)
  await mockDelay()
  try {
    return {
      code: 0,
      msg: 'success',
      data: useCategoryStore.getState().addCategory(data),
    }
  } catch (error) {
    throw toServiceError(error)
  }
}

/**
 * 更新分类
 * @param {number} id
 * @param {{ name: string, attribute_schema?: { keys: string[] } | null }} data
 */
export async function updateCategory(id, data) {
  // TODO: 后端就绪后替换为真实请求
  // return request.put(`/api/products/categories/${id}`, data)
  await mockDelay()
  try {
    return {
      code: 0,
      msg: 'success',
      data: useCategoryStore.getState().updateCategory(id, data),
    }
  } catch (error) {
    throw toServiceError(error)
  }
}

/**
 * 删除分类
 * @param {number} id
 */
export async function deleteCategory(id) {
  // TODO: 后端就绪后替换为真实请求
  // return request.delete(`/api/products/categories/${id}`)
  await mockDelay()
  try {
    useCategoryStore.getState().deleteCategory(id)
    return { code: 0, msg: 'success', data: null }
  } catch (error) {
    throw toServiceError(error)
  }
}
