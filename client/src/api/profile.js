import http from './http'

export const getProfile = () => http.get('/profile')
export const updateProfile = data => http.put('/profile', data)

export const uploadAvatar = file => {
  const body = new FormData()
  body.append('file', file)
  return http.post('/profile/avatar', body)
}

export const deleteAvatar = () => http.delete('/profile/avatar')

export async function fetchAvatarObjectUrl() {
  const response = await http.get('/profile/avatar', { responseType: 'blob' })
  return URL.createObjectURL(response.data)
}
