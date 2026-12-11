import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'

import { createRankRun } from './rank-checker.api'
import {
  APP_MESSAGE_SOURCE,
  EXTENSION_DETECT_TIMEOUT_MS,
  ExtensionStatusEnum,
  RankRowStatusEnum,
  type ExtensionStatusEnumType,
  type RankRowStatusEnumType,
} from './rank-checker.constants'
import { parseExtensionMessage } from './rank-checker.parsers'
import { createPendingRows, isSiteHealthy } from './rank-checker.service'
import { loadStoredRun, saveStoredRun } from './rank-checker.storage'
import type {
  CheckProgressInterface,
  ExtensionMessageType,
  LastRunInterface,
  RankRowInterface,
  SiteHealthInterface,
  StartCheckRequestInterface,
} from './rank-checker.types'

import { queryKeys } from '@/core/query-client'
import { notify, type NotifyOptionsInterface } from '@/lib/notify'

export interface UseRankCheckerResultInterface {
  extensionStatus: ExtensionStatusEnumType
  rows: RankRowInterface[]
  /** Tình trạng truy cập từng domain của lượt gần nhất */
  siteHealth: SiteHealthInterface[]
  progress: CheckProgressInterface | null
  lastRun: LastRunInterface | null
  isRunning: boolean
  isAwaitingVerification: boolean
  jobError: string | null
  detectExtension: () => void
  startCheck: (request: StartCheckRequestInterface) => void
  stopCheck: () => void
}

type AppMessageType =
  | { type: 'PING' }
  | { type: 'STOP' }
  | { type: 'START'; payload: Omit<StartCheckRequestInterface, 'sets'> }

function postToExtension(message: AppMessageType): void {
  window.postMessage(
    { source: APP_MESSAGE_SOURCE, ...message },
    window.location.origin,
  )
}

/** "Đã quét xong 12 keyword · 8 cặp lọt top · 2 site có vấn đề" + chuông. */
function getFinishedNotice(
  rows: readonly RankRowInterface[],
  siteHealth: readonly SiteHealthInterface[],
  isCancelled: boolean,
): NotifyOptionsInterface {
  if (isCancelled) return { message: 'Đã dừng kiểm tra.', tone: 'info' }
  const keywordCount = new Set(rows.map((row) => row.keyword)).size
  const rankedCount = rows.filter((row) => row.position !== null).length
  const errorCount = rows.filter(
    (row) => row.status === RankRowStatusEnum.ERROR,
  ).length
  const badSiteCount = siteHealth.filter(
    (health) => !isSiteHealthy(health),
  ).length
  const details = [
    `${rankedCount} cặp lọt top`,
    errorCount > 0 ? `${errorCount} dòng lỗi` : null,
    badSiteCount > 0 ? `${badSiteCount} site bị chặn/lỗi` : null,
  ].filter(Boolean)
  return {
    message: `Đã quét xong ${keywordCount} keyword · ${details.join(' · ')}.`,
    tone: errorCount > 0 || badSiteCount > 0 ? 'danger' : 'success',
    sound: true,
  }
}

function updateKeywordRows(
  rows: RankRowInterface[],
  keywordIndex: number,
  status: RankRowStatusEnumType,
  errorMessage?: string,
): RankRowInterface[] {
  return rows.map((row) =>
    row.keywordIndex === keywordIndex ? { ...row, status, errorMessage } : row,
  )
}

/** State + giao tiếp extension; chỉ gọi 1 lần trong `RankCheckerProvider`. */
export function useRankCheckerController(): UseRankCheckerResultInterface {
  const queryClient = useQueryClient()
  const [extensionStatus, setExtensionStatus] =
    useState<ExtensionStatusEnumType>(ExtensionStatusEnum.DETECTING)
  const [storedRun] = useState(loadStoredRun)
  const [rows, setRows] = useState<RankRowInterface[]>(
    () => storedRun?.rows ?? [],
  )
  const [siteHealth, setSiteHealth] = useState<SiteHealthInterface[]>(
    () => storedRun?.siteHealth ?? [],
  )
  const [progress, setProgress] = useState<CheckProgressInterface | null>(null)
  const [lastRun, setLastRun] = useState<LastRunInterface | null>(
    () => storedRun?.lastRun ?? null,
  )
  const [isRunning, setIsRunning] = useState(false)
  const [isAwaitingVerification, setIsAwaitingVerification] = useState(false)
  const [jobError, setJobError] = useState<string | null>(null)
  const isRunningRef = useRef(false)
  /** Bản sao đồng bộ của `rows` để đọc ngay trong handler (lưu lịch sử). */
  const rowsRef = useRef<RankRowInterface[]>(rows)
  const siteHealthRef = useRef<SiteHealthInterface[]>(siteHealth)
  const activeRequestRef = useRef<{
    request: StartCheckRequestInterface
    startedAt: Date
  } | null>(null)

  const commitRows = useCallback(
    (getNextRows: (current: RankRowInterface[]) => RankRowInterface[]) => {
      const nextRows = getNextRows(rowsRef.current)
      rowsRef.current = nextRows
      setRows(nextRows)
    },
    [],
  )

  const commitSiteHealth = useCallback((health: SiteHealthInterface) => {
    const nextHealth = [
      ...siteHealthRef.current.filter((item) => item.domain !== health.domain),
      health,
    ]
    siteHealthRef.current = nextHealth
    setSiteHealth(nextHealth)
  }, [])

  const saveRunToHistory = useCallback(
    async (isCancelled: boolean): Promise<void> => {
      const activeRequest = activeRequestRef.current
      activeRequestRef.current = null
      const doneRows = rowsRef.current.filter(
        (row) => row.status === RankRowStatusEnum.DONE,
      )
      if (!activeRequest || doneRows.length === 0) return
      const { request, startedAt } = activeRequest
      try {
        await createRankRun({
          depth: request.depth,
          hl: request.hl,
          gl: request.gl,
          isCancelled,
          startedAt: startedAt.toISOString(),
          keywords: request.keywords,
          domains: request.domains,
          results: doneRows.map((row) => ({
            keyword: row.keyword,
            domain: row.domain,
            position: row.position,
            url: row.url,
          })),
          siteHealth: siteHealthRef.current,
        })
        // Trang Phân tích (lịch sử) hiện ngay lượt vừa lưu
        void queryClient.invalidateQueries({ queryKey: queryKeys.rankRuns.all })
        void queryClient.invalidateQueries({
          queryKey: queryKeys.analytics.all,
        })
      } catch (error) {
        // Đã báo lỗi qua `notify` trong rank-checker.api
        console.error('Save rank run failed', error)
      }
    },
    [queryClient],
  )

  const finishRun = useCallback(() => {
    isRunningRef.current = false
    setIsRunning(false)
    setIsAwaitingVerification(false)
    setProgress((current) =>
      current ? { ...current, currentKeyword: null } : current,
    )
  }, [])

  const handleExtensionMessage = useCallback(
    (message: ExtensionMessageType) => {
      switch (message.type) {
        case 'PONG':
          setExtensionStatus(ExtensionStatusEnum.READY)
          return
        case 'STARTED':
          setProgress((current) =>
            current
              ? { ...current, totalKeywords: message.totalKeywords }
              : current,
          )
          return
        case 'PROGRESS':
          commitRows((current) =>
            updateKeywordRows(
              current,
              message.keywordIndex,
              RankRowStatusEnum.CHECKING,
            ),
          )
          setProgress((current) =>
            current
              ? {
                  ...current,
                  currentKeyword: message.keyword,
                  currentPage: message.page,
                }
              : current,
          )
          return
        case 'KEYWORD_RESULT': {
          const rankingByDomain = new Map(
            message.rankings.map((ranking) => [ranking.domain, ranking]),
          )
          commitRows((current) =>
            current.map((row) => {
              if (row.keywordIndex !== message.keywordIndex) return row
              const ranking = rankingByDomain.get(row.domain)
              return {
                ...row,
                position: ranking?.position ?? null,
                url: ranking?.url ?? null,
                status: RankRowStatusEnum.DONE,
              }
            }),
          )
          setProgress((current) =>
            current
              ? { ...current, completedKeywords: current.completedKeywords + 1 }
              : current,
          )
          return
        }
        case 'KEYWORD_ERROR':
          commitRows((current) =>
            updateKeywordRows(
              current,
              message.keywordIndex,
              RankRowStatusEnum.ERROR,
              message.message,
            ),
          )
          setProgress((current) =>
            current
              ? { ...current, completedKeywords: current.completedKeywords + 1 }
              : current,
          )
          return
        case 'SITE_STATUS': {
          const { type: _type, ...health } = message
          commitSiteHealth(health)
          return
        }
        case 'VERIFICATION_REQUIRED':
          setIsAwaitingVerification(true)
          notify({
            message: 'Google yêu cầu xác minh. Hãy giải captcha ở cửa sổ mới.',
            tone: 'danger',
            sound: true,
          })
          return
        case 'VERIFICATION_RESOLVED':
          setIsAwaitingVerification(false)
          notify({ message: 'Đã xác minh, tiếp tục kiểm tra…', tone: 'info' })
          return
        case 'FINISHED':
          if (!isRunningRef.current) return
          finishRun()
          void saveRunToHistory(message.isCancelled)
          notify(
            getFinishedNotice(
              rowsRef.current,
              siteHealthRef.current,
              message.isCancelled,
            ),
          )
          return
        case 'ERROR':
          setJobError(message.message || 'Extension gặp lỗi khi kiểm tra.')
          notify({
            message: message.message || 'Extension gặp lỗi khi kiểm tra.',
            tone: 'danger',
          })
          if (isRunningRef.current) {
            finishRun()
            // Giữ các keyword đã kiểm tra xong trong lịch sử (lượt "đã dừng")
            void saveRunToHistory(true)
          }
          return
        case 'DISCONNECTED':
          if (!isRunningRef.current) return
          setJobError(
            'Mất kết nối với extension. Hãy tải lại trang rồi chạy lại.',
          )
          notify({ message: 'Mất kết nối với extension.', tone: 'danger' })
          finishRun()
          void saveRunToHistory(true)
          return
      }
    },
    [commitRows, commitSiteHealth, finishRun, saveRunToHistory],
  )

  useEffect(() => {
    function handleWindowMessage(event: MessageEvent): void {
      if (event.source !== window) return
      const message = parseExtensionMessage(event.data)
      if (message) handleExtensionMessage(message)
    }
    window.addEventListener('message', handleWindowMessage)
    return () => window.removeEventListener('message', handleWindowMessage)
  }, [handleExtensionMessage])

  useEffect(() => {
    if (!isRunning && lastRun) saveStoredRun({ lastRun, rows, siteHealth })
  }, [isRunning, lastRun, rows, siteHealth])

  const detectExtension = useCallback(() => {
    postToExtension({ type: 'PING' })
  }, [])

  useEffect(() => {
    postToExtension({ type: 'PING' })
    const timer = window.setTimeout(() => {
      setExtensionStatus((current) =>
        current === ExtensionStatusEnum.DETECTING
          ? ExtensionStatusEnum.MISSING
          : current,
      )
    }, EXTENSION_DETECT_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [])

  const startCheck = useCallback(
    (request: StartCheckRequestInterface) => {
      isRunningRef.current = true
      activeRequestRef.current = { request, startedAt: new Date() }
      setIsRunning(true)
      setIsAwaitingVerification(false)
      setJobError(null)
      commitRows(() =>
        createPendingRows(request.keywords, request.domains, request.sets),
      )
      siteHealthRef.current = []
      setSiteHealth([])
      setProgress({
        totalKeywords: request.keywords.length,
        completedKeywords: 0,
        currentKeyword: null,
        currentPage: 0,
      })
      setLastRun({ depth: request.depth, checkedAt: new Date() })
      const { keywords, domains, depth, hl, gl } = request
      notify({
        message: `Bắt đầu kiểm tra ${keywords.length} keyword × ${domains.length} domain…`,
        tone: 'info',
      })
      postToExtension({
        type: 'START',
        payload: { keywords, domains, depth, hl, gl },
      })
    },
    [commitRows],
  )

  const stopCheck = useCallback(() => {
    notify({ message: 'Đang dừng kiểm tra…', tone: 'info' })
    postToExtension({ type: 'STOP' })
  }, [])

  return {
    extensionStatus,
    rows,
    siteHealth,
    progress,
    lastRun,
    isRunning,
    isAwaitingVerification,
    jobError,
    detectExtension,
    startCheck,
    stopCheck,
  }
}
