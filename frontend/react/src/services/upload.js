import request from '../utils/request'

/**
 * 上传单张商品图片
 * @param {File} file
 * @returns {Promise<{ fileUrl: string }>}
 */
export function uploadImage(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post('/api/upload/image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}
