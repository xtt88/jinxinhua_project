import request from '../utils/request'
import { USE_MOCK } from '../config/api'
import useCategoryStore from '../store/categoryStore'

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
 * @returns {Promise<array>}
 */
export async function getCategoryTree() {
  if (USE_MOCK) {
    await mockDelay()
    return useCategoryStore.getState().getCategoryTree()
  }
  return request.get('/api/products/categories/tree')
}

/**
 * 创建分类
 * @param {{ name: string, level: number, parent_id: number, attribute_schema?: { keys: string[] } }} data
 */
export async function createCategory(data) {
  if (USE_MOCK) {
    await mockDelay()
    try {
      return useCategoryStore.getState().addCategory(data)
    } catch (error) {
      throw toServiceError(error)
    }
  }
  return request.post('/api/products/categories', data)
}

/**
 * 更新分类
 * @param {number} id
 * @param {{ name: string, attribute_schema?: { keys: string[] } | null }} data
 */
export async function updateCategory(id, data) {
  if (USE_MOCK) {
    await mockDelay()
    try {
      return useCategoryStore.getState().updateCategory(id, data)
    } catch (error) {
      throw toServiceError(error)
    }
  }
  return request.put(`/api/products/categories/${id}`, data)
}

/**
 * 删除分类
 * @param {number} id
 */
export async function deleteCategory(id) {
  if (USE_MOCK) {
    await mockDelay()
    try {
      useCategoryStore.getState().deleteCategory(id)
      return null
    } catch (error) {
      throw toServiceError(error)
    }
  }
  return request.delete(`/api/products/categories/${id}`)
}
