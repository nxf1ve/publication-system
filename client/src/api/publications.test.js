import { describe, expect, it, vi } from 'vitest'
import http from './http'
import { createPublication, updatePublication, deletePublication, getPublication, getPublications } from './publications'

vi.mock('./http', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

describe('publication API', () => {
  it('calls the expected endpoints', async () => {
    await getPublications({ page: 0, size: 6, q: 'data' })
    await getPublication(4)
    await createPublication({ title: 'Test' })
    await updatePublication(4, { title: 'Updated' })
    await deletePublication(4)
    expect(http.get).toHaveBeenNthCalledWith(1, '/publications', { params: { page: 0, size: 6, q: 'data' } })
    expect(http.get).toHaveBeenNthCalledWith(2, '/publications/4')
    expect(http.post).toHaveBeenCalledWith('/publications', { title: 'Test' })
    expect(http.put).toHaveBeenCalledWith('/publications/4', { title: 'Updated' })
    expect(http.delete).toHaveBeenCalledWith('/publications/4')
  })
})
