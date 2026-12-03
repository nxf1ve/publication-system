import http from './http'

export const getUsers = () => http.get('/admin/users')
export const createUser = data => http.post('/admin/users', data)
export const updateUser = (id, data) => http.put(`/admin/users/${id}`, data)
export const deleteUser = id => http.delete(`/admin/users/${id}`)
