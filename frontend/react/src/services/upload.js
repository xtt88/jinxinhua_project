import { USE_MOCK } from '../config/api'
import request from '../utils/request'

const MOCK_DELAY_MS = 400

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

/**
 * 统一上传响应中的图片 URL 字段
 * @param {unknown} result
 * @returns {string | null}
 */
export function resolveUploadFileUrl(result) {
  if (!result) return null
  if (typeof result === 'string') return result
  if (typeof result === 'object') {
    return result.fileUrl || result.url || null
  }
  return null
}

/**
 * 上传单张商品图片
 * @param {File} file
 * @returns {Promise<{ fileUrl: string }>}
 */
export async function uploadImage(file) {
  if (USE_MOCK) {
    await mockDelay()
    const fileUrl = await readFileAsDataUrl(file)
    return { fileUrl }
  }

  const formData = new FormData()
  formData.append('file', file)
  const result = await request.post('/api/upload/image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  const fileUrl = resolveUploadFileUrl(result)
  if (!fileUrl) {
    throw new Error('上传成功但未返回图片地址')
  }
  return { fileUrl }
}
