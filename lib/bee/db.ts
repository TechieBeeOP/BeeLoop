import { clear, del, get, set } from 'idb-keyval'

export const saveAudio = (id: string, blob: Blob) => set(`audio:${id}`, blob)
export const saveCover = (id: string, blob: Blob) => set(`cover:${id}`, blob)
export const getAudio = (id: string) => get<Blob>(`audio:${id}`)
export const getCover = (id: string) => get<Blob>(`cover:${id}`)
export async function removeSongFiles(id: string) {
  await Promise.all([del(`audio:${id}`), del(`cover:${id}`)])
}
export const clearDb = () => clear()
