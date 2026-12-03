import http from './http'

export const getPublications = (params = {}) => http.get('/publications', { params })
export const getPublication = id => http.get(`/publications/${id}`)
export const createPublication = data => http.post('/publications', data)
export const updatePublication = (id, data) => http.put(`/publications/${id}`, data)
export const deletePublication = id => http.delete(`/publications/${id}`)
export const uploadPublicationFile = (id, file) => {
  const body = new FormData()
  body.append('file', file)
  return http.post(`/publications/${id}/file`, body)
}
export const downloadPublicationFile = async (id, fileName) => {
  const response = await http.get(`/publications/${id}/file`, { responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName || 'publication-file'
  link.click()
  URL.revokeObjectURL(url)
}
