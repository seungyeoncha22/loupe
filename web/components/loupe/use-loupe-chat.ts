'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { sendChatMessage } from '@/service'
import { APP_ID } from '@/config'

/**
 * Dify 대화 상태. 서버 API 라우트(/api/chat-messages, /api/messages)를 거치므로 API 키는 브라우저에 없다.
 * conversation_id를 브라우저에 저장해 두고 그대로 보내서, 워크플로의 대화 변수(평가, 보여준 상품 등)가 이어진다.
 */
export interface LoupeMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  pending?: boolean
  /** 답을 못 받음 (Dify 오류 이벤트, HTTP 오류, 빈 답변, 60초 무응답). 화면은 안내 말풍선 + 다시 보내기 */
  error?: boolean
}

const STORAGE_KEY = `loupe:conversation:${APP_ID}`
const HISTORY_PAGE = 100
const HISTORY_MAX_PAGES = 10

const noop = () => {}
/** 이 시간 동안 스트림에서 아무 이벤트도 오지 않으면 실패로 본다 (노드 진행 이벤트가 오면 다시 잰다) */
const IDLE_TIMEOUT_MS = 60_000

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  }
  catch {
    return null
  }
}
function writeStored(id: string | null) {
  try {
    if (id)
      localStorage.setItem(STORAGE_KEY, id)
    else
      localStorage.removeItem(STORAGE_KEY)
  }
  catch {}
}

/** 대화 기록 전체 (오래된 → 최신). 지도 복원에 예전 답변이 필요해서 페이지를 넘겨 다 불러온다 */
async function loadHistory(conversationId: string): Promise<LoupeMessage[] | null> {
  const pages: any[][] = []
  let firstId = ''
  for (let i = 0; i < HISTORY_MAX_PAGES; i++) {
    const res = await fetch(`/api/messages?conversation_id=${encodeURIComponent(conversationId)}&limit=${HISTORY_PAGE}&first_id=${firstId}`)
    if (!res.ok)
      return null
    const body = await res.json()
    const data: any[] = body?.data ?? []
    pages.unshift(data)
    if (!body?.has_more || !data.length)
      break
    firstId = data[0].id
  }
  return pages.flat().flatMap(m => [
    { id: `q-${m.id}`, role: 'user' as const, text: m.query ?? '' },
    { id: m.id, role: 'assistant' as const, text: m.answer ?? '' },
  ])
}

/**
 * getInputs: 새 대화의 첫 메시지에 붙일 Dify 입력 (저장된 취향 taste). 이어지는 대화에서는 보내지 않는다 —
 * Dify는 대화 첫 메시지의 입력만 쓰고, 그 뒤 취향은 대화 변수로 이어진다.
 */
export function useLoupeChat(getInputs?: () => Record<string, string>) {
  const inputsRef = useRef(getInputs)
  inputsRef.current = getInputs
  // 답변 중에 눌린 숨은 메시지(브랜드 저장 등)는 기다렸다 차례로 보낸다
  const queueRef = useRef<string[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<LoupeMessage[]>([])
  const [responding, setResponding] = useState(false)
  const [restoring, setRestoring] = useState(true)
  const convRef = useRef<string | null>(null)
  const respondingRef = useRef(false)

  useEffect(() => {
    const stored = readStored()
    if (!stored) {
      setRestoring(false)
      return
    }
    loadHistory(stored).then((history) => {
      if (history) {
        convRef.current = stored
        setConversationId(stored)
        setMessages(history)
      }
      else {
        writeStored(null) // 지워진 대화
      }
      setRestoring(false)
    })
  }, [])

  const send = useCallback((query: string, { queue = false } = {}) => {
    const text = query.trim()
    if (!text)
      return
    if (respondingRef.current) {
      if (queue)
        queueRef.current.push(text)
      return
    }
    respondingRef.current = true
    setResponding(true)
    const stamp = Date.now()
    const answerId = `a-${stamp}`
    setMessages(prev => [...prev, { id: `q-${stamp}`, role: 'user', text }, { id: answerId, role: 'assistant', text: '', pending: true }])
    // 상태 갱신 함수는 순수해야 한다 (개발 모드 StrictMode는 두 번 실행한다). 메시지는 끝까지 로컬 id(answerId)로 찾는다
    // 끝내기(완료·실패)는 한 번만: 오류 뒤에 완료 콜백이 또 오거나, 시간 초과 뒤 늦게 온 응답은 무시한다
    let settled = false
    let received = ''
    let abort: AbortController | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const release = () => {
      clearTimeout(timer)
      respondingRef.current = false
      setResponding(false)
      const next = queueRef.current.shift()
      if (next)
        setTimeout(() => sendRef.current(next, { queue: true }), 0)
    }
    const fail = (reason: string, code?: string) => {
      if (settled)
        return
      settled = true
      abort?.abort()
      console.error('[loupe] 답변을 받지 못했어요:', reason, code ? `(${code})` : '', { query: text, conversationId: convRef.current })
      setMessages(prev => prev.map(m => m.id === answerId ? { ...m, pending: false, error: true } : m))
      release()
      // 저장된 대화가 Dify에 더 없으면(지워짐 등) 다음 메시지는 새 대화로 시작한다
      const cid = convRef.current
      if (cid) {
        fetch(`/api/messages?conversation_id=${encodeURIComponent(cid)}&limit=1`).then((res) => {
          if (!res.ok && convRef.current === cid) {
            convRef.current = null
            writeStored(null)
            setConversationId(null)
          }
        }).catch(noop)
      }
    }
    const finish = () => {
      if (settled)
        return
      if (!received.trim()) {
        fail('응답 스트림이 답변 없이 끝났어요')
        return
      }
      settled = true
      setMessages(prev => prev.map(m => m.id === answerId ? { ...m, pending: false } : m))
      release()
    }
    const alive = () => {
      if (settled)
        return
      clearTimeout(timer)
      timer = setTimeout(() => fail(`${IDLE_TIMEOUT_MS / 1000}초 동안 응답이 없어요`), IDLE_TIMEOUT_MS)
    }
    alive()
    const inputs = convRef.current ? {} : (inputsRef.current?.() ?? {})
    sendChatMessage({ inputs, query: text, conversation_id: convRef.current }, {
      silent: true, // 원래 오류는 콘솔로, 화면은 loupe 말풍선으로
      getAbortController: (c) => { abort = c },
      onData: (chunk, _first, { conversationId: cid }) => {
        if (settled)
          return
        alive()
        if (cid && cid !== convRef.current) {
          convRef.current = cid
          setConversationId(cid)
          writeStored(cid)
        }
        received += chunk
        setMessages(prev => prev.map(m => m.id === answerId ? { ...m, text: m.text + chunk } : m))
      },
      onCompleted: finish,
      onError: fail,
      onMessageEnd: alive,
      onMessageReplace: noop,
      onThought: alive,
      onFile: noop,
      onWorkflowStarted: alive,
      onNodeStarted: alive,
      onNodeFinished: alive,
      onWorkflowFinished: alive,
    })
  }, [])
  const sendRef = useRef(send)
  sendRef.current = send

  /** 실패한 답변의 질문을 다시 보낸다: 실패한 질문·답변 한 쌍을 지우고 같은 질문으로 새로 보낸다 */
  const retry = useCallback((answerId: string) => {
    if (respondingRef.current)
      return
    const i = messagesRef.current.findIndex(m => m.id === answerId)
    const q = messagesRef.current[i - 1]
    if (i < 1 || q?.role !== 'user')
      return
    setMessages(prev => prev.filter(m => m.id !== answerId && m.id !== q.id))
    sendRef.current(q.text)
  }, [])
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  const reset = useCallback(() => {
    if (respondingRef.current)
      return
    queueRef.current = []
    convRef.current = null
    writeStored(null)
    setConversationId(null)
    setMessages([])
  }, [])

  return { conversationId, messages, responding, restoring, send, retry, reset }
}
