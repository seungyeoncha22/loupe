'use client'
import { useSyncExternalStore } from 'react'
import type { PhotoAnalysis } from '@/app/components/fashion/payload'

/**
 * 사진으로 찾기의 브라우저 저장소. 사진 id마다 분석 결과와 작은 썸네일을 둔다 —
 * 대화 기록에는 "[사진:id]" 꼬리표만 남으므로, 새로고침해도 사용자 말풍선의 사진과 분석 카드를 다시 그리려면 여기서 찾는다.
 * 사진 원본(1024px)은 저장하지 않는다 (사진 서버가 id로 결과를 들고 있다).
 */
export interface StoredPhoto extends PhotoAnalysis {
  /** 말풍선용 썸네일 (긴 변 240px JPEG data URL). 브라우저가 못 여는 사진(HEIC 등)은 '' → 카메라 자리표시 */
  thumb: string
  at: number
}

const KEY = 'loupe:photos:v1'
const MAX = 20 // 썸네일이 장당 10~20KB라 최근 것만 둔다

let cache: Record<string, StoredPhoto> | null = null
const listeners = new Set<() => void>()

function load(): Record<string, StoredPhoto> {
  if (cache)
    return cache
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    cache = raw && typeof raw === 'object' ? raw : {}
  }
  catch {
    cache = {}
  }
  return cache!
}

export function savePhoto(p: StoredPhoto) {
  const all = { ...load(), [p.id]: p }
  const keep = Object.values(all).sort((a, b) => b.at - a.at).slice(0, MAX)
  cache = Object.fromEntries(keep.map(x => [x.id, x]))
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  }
  catch {} // 저장 공간이 차도 이번 화면에서는 cache로 보인다
  listeners.forEach(l => l())
}

const EMPTY: Record<string, StoredPhoto> = {}
export function usePhotos() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    load,
    () => EMPTY,
  )
}

/** 사진을 긴 변 maxSide로 줄여 JPEG data URL로 (사진 방향(EXIF)은 브라우저가 맞춰 그린다) */
async function toJpeg(src: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(src.width * scale)
  canvas.height = Math.round(src.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // 투명 PNG는 흰 바탕으로
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

/** 줄이지 못하고 원본을 보낼 때의 한도 (사진 서버와 같은 12MB) */
export const ORIGINAL_MAX_BYTES = 12 * 1024 * 1024
export class PhotoTooLargeError extends Error {}

const isHeif = (f: File) => /\.(heic|heif)$/i.test(f.name) || /image\/hei[cf]/.test(f.type)

/** 원본 파일을 data URL로. HEIC는 브라우저가 type을 비워 주기도 해서 확장자로 채운다 */
function originalDataUrl(file: File) {
  const mime = file.type && file.type !== 'application/octet-stream'
    ? file.type
    : /\.heif$/i.test(file.name) ? 'image/heif' : /\.heic$/i.test(file.name) ? 'image/heic' : 'image/jpeg'
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^;]*;base64,/, `data:${mime};base64,`))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * 올리기 전에 브라우저에서 줄인다: 분석용(긴 변 1024px)과 말풍선 썸네일(240px).
 * 브라우저가 디코딩하지 못하는 사진(아이폰 HEIC 등)은 줄이지 않고 원본을 그대로 보낸다 — 사진 서버가 연다.
 * 이때 미리보기는 만들 수 없어 thumb는 ''. 원본이 12MB를 넘으면 PhotoTooLargeError.
 */
export async function preparePhoto(file: File): Promise<{ image: string, thumb: string, original: boolean }> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  }
  catch (e) {
    console.info('[loupe] 브라우저가 열지 못하는 사진이라 원본을 그대로 보내요:', file.type || file.name, e)
    if (file.size > ORIGINAL_MAX_BYTES)
      throw new PhotoTooLargeError(`원본 ${(file.size / 1024 / 1024).toFixed(1)}MB > 12MB`)
    return { image: await originalDataUrl(file), thumb: '', original: true }
  }
  try {
    return { image: await toJpeg(bitmap, 1024, 0.86), thumb: await toJpeg(bitmap, 240, 0.8), original: false }
  }
  finally {
    bitmap.close()
  }
}

/** 끌어놓기·붙여넣기로 들어온 것 중 사진 파일 하나 */
export function imageFrom(list: DataTransferItemList | FileList | null | undefined): File | null {
  if (!list)
    return null
  for (const it of Array.from(list as ArrayLike<DataTransferItem | File>)) {
    const file = it instanceof File ? it : it.kind === 'file' ? it.getAsFile() : null
    if (file && (file.type.startsWith('image/') || isHeif(file)))
      return file
  }
  return null
}
