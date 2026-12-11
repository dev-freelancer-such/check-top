// Chạy job kiểm tra thứ hạng: mỗi keyword mở Google (phiên của chính trình duyệt),
// đọc lần lượt các trang kết quả (10 kết quả/trang) và đánh số kết quả organic.

const PORT_NAME = 'check-top'
const GOOGLE_SEARCH_URL = 'https://www.google.com/search'
const RESULTS_PER_PAGE = 10
const ALLOWED_DEPTHS = [10, 20, 30, 50, 100]
const MAX_KEYWORDS = 1000
const MAX_DOMAINS = 500
const PAGE_DELAY_MIN_MS = 2500
const PAGE_DELAY_MAX_MS = 5500
const PAGE_LOAD_TIMEOUT_MS = 30000
const VERIFICATION_TIMEOUT_MS = 10 * 60 * 1000
const VERIFICATION_POLL_MS = 1500
const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
// Luôn search Google Việt Nam, vị trí cấp quốc gia (không theo tỉnh/thành của IP)
const SEARCH_HL = 'vi'
const SEARCH_GL = 'vn'
// uule = "w+CAIQICI" + ký tự độ dài (base64) + base64("Vietnam")
const SEARCH_UULE = 'w+CAIQICIHVmlldG5hbQ'
const SITE_CHECK_TIMEOUT_MS = 15000
const SITE_CHECK_CONCURRENCY = 4
const SITE_BODY_SNIFF_LIMIT = 200000
const REDIRECT_RESOLVE_TIMEOUT_MS = 8000

let activeJob = null

// ---------------------------------------------------------------------------
// Kiểm tra tình trạng site (bị chặn / lỗi) — chạy bằng mạng của chính máy này.

/** host → mã lỗi mạng gần nhất (net::ERR_…) từ các request của extension. */
const recentNetErrors = new Map()
const EXTENSION_ORIGIN = `chrome-extension://${chrome.runtime.id}`

chrome.webRequest.onErrorOccurred.addListener(
  (details) => {
    if (details.tabId !== -1) return
    if (details.initiator && details.initiator !== EXTENSION_ORIGIN) return
    if (details.error === 'net::ERR_ABORTED') return
    try {
      const host = new URL(details.url).hostname.toLowerCase()
      recentNetErrors.set(host, details.error)
    } catch {
      // bỏ qua URL lạ
    }
  },
  { urls: ['http://*/*', 'https://*/*'] },
)

const SiteStatus = {
  OK: 'ok',
  REDIRECT: 'redirect',
  BLOCKED: 'blocked',
  HTTP_ERROR: 'http_error',
  DNS_ERROR: 'dns_error',
  SSL_ERROR: 'ssl_error',
  TIMEOUT: 'timeout',
  UNREACHABLE: 'unreachable',
}

const CHALLENGE_MARKERS = [
  'cf-chl-',
  'challenge-platform',
  'just a moment...',
  'attention required! | cloudflare',
  'ddos-guard',
  'sucuri website firewall',
  'access denied</title>',
  'request unsuccessful. incapsula',
]

function takeNetError(domain) {
  for (const host of [domain, `www.${domain}`]) {
    const error = recentNetErrors.get(host)
    if (error) {
      recentNetErrors.delete(host)
      return error
    }
  }
  return null
}

function classifyNetError(netError, isTimeout) {
  if (isTimeout || /TIMED_OUT/.test(netError || '')) {
    return {
      status: SiteStatus.TIMEOUT,
      message: `Site không phản hồi sau ${SITE_CHECK_TIMEOUT_MS / 1000}s.`,
    }
  }
  const code = netError || 'net::ERR_FAILED'
  if (/NAME_NOT_RESOLVED|NAME_RESOLUTION_FAILED/.test(code)) {
    return {
      status: SiteStatus.DNS_ERROR,
      message:
        'Không phân giải được tên miền: domain hết hạn, chưa trỏ DNS hoặc bị chặn DNS.',
    }
  }
  if (/CERT|SSL/.test(code)) {
    return {
      status: SiteStatus.SSL_ERROR,
      message: `Chứng chỉ SSL/HTTPS lỗi (${code}).`,
    }
  }
  if (
    /CONNECTION_RESET|CONNECTION_CLOSED|EMPTY_RESPONSE|BLOCKED_BY_ADMINISTRATOR|NETWORK_ACCESS_DENIED/.test(
      code,
    )
  ) {
    return {
      status: SiteStatus.BLOCKED,
      message: `Kết nối bị ngắt giữa chừng, nhiều khả năng bị nhà mạng/tường lửa chặn (${code}).`,
    }
  }
  if (/BLOCKED_BY_CLIENT/.test(code)) {
    return {
      status: SiteStatus.UNREACHABLE,
      message:
        'Một extension khác (adblock…) trên máy này đang chặn site. Tắt nó rồi kiểm tra lại.',
    }
  }
  return {
    status: SiteStatus.UNREACHABLE,
    message: `Không kết nối được tới site (${code}).`,
  }
}

function classifyHttpStatus(httpStatus, isChallenge) {
  if (isChallenge) {
    return {
      status: SiteStatus.BLOCKED,
      message: `Bị tường lửa chống bot (Cloudflare…) chặn, trả về trang xác minh (HTTP ${httpStatus}).`,
    }
  }
  if (httpStatus === 451) {
    return {
      status: SiteStatus.BLOCKED,
      message: 'Bị chặn vì lý do pháp lý (HTTP 451).',
    }
  }
  if (httpStatus === 403) {
    return {
      status: SiteStatus.BLOCKED,
      message: 'Server từ chối truy cập (HTTP 403 Forbidden).',
    }
  }
  if (httpStatus === 429) {
    return {
      status: SiteStatus.BLOCKED,
      message: 'Bị giới hạn truy cập (HTTP 429 Too Many Requests).',
    }
  }
  if (httpStatus >= 500) {
    return {
      status: SiteStatus.HTTP_ERROR,
      message: `Lỗi máy chủ (HTTP ${httpStatus}).`,
    }
  }
  if (httpStatus >= 400) {
    return {
      status: SiteStatus.HTTP_ERROR,
      message:
        httpStatus === 404 || httpStatus === 410
          ? `Trang chủ không tồn tại (HTTP ${httpStatus}).`
          : `Lỗi truy cập (HTTP ${httpStatus}).`,
    }
  }
  return {
    status: SiteStatus.OK,
    message: `Hoạt động bình thường (HTTP ${httpStatus}).`,
  }
}

async function readBodySnippet(response) {
  try {
    const text = await response.text()
    return text.slice(0, SITE_BODY_SNIFF_LIMIT).toLowerCase()
  } catch {
    return ''
  }
}

/** 1 lần truy cập `url`; trả kết quả HTTP hoặc lỗi mạng. */
async function probeUrl(url, domain, job) {
  const controller = new AbortController()
  let isTimeout = false
  const timer = setTimeout(() => {
    isTimeout = true
    controller.abort()
  }, SITE_CHECK_TIMEOUT_MS)
  const cancelWatcher = setInterval(() => {
    if (job.isCancelled) controller.abort()
  }, 500)

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    })
    const body = await readBodySnippet(response)
    const isChallenge =
      response.headers.get('cf-mitigated') === 'challenge' ||
      CHALLENGE_MARKERS.some((marker) => body.includes(marker))
    return {
      ok: true,
      httpStatus: response.status,
      finalUrl: response.url || url,
      isChallenge,
    }
  } catch {
    // Đợi webRequest.onErrorOccurred kịp ghi mã lỗi.
    await sleep(50)
    return { ok: false, netError: takeNetError(domain), isTimeout }
  } finally {
    clearTimeout(timer)
    clearInterval(cancelWatcher)
  }
}

async function checkSiteHealth(domain, job) {
  const checkedAt = new Date().toISOString()
  let probe = await probeUrl(`https://${domain}/`, domain, job)
  let usedHttpFallback = false

  // HTTPS hỏng nhưng không phải lỗi DNS/SSL → thử http://
  if (!probe.ok && !job.isCancelled) {
    const httpsError = classifyNetError(probe.netError, probe.isTimeout)
    if (
      httpsError.status !== SiteStatus.DNS_ERROR &&
      httpsError.status !== SiteStatus.SSL_ERROR
    ) {
      const httpProbe = await probeUrl(`http://${domain}/`, domain, job)
      if (httpProbe.ok) {
        probe = httpProbe
        usedHttpFallback = true
      }
    }
  }

  if (!probe.ok) {
    const { status, message } = classifyNetError(
      probe.netError,
      probe.isTimeout,
    )
    return {
      domain,
      status,
      httpStatus: null,
      finalUrl: null,
      message,
      checkedAt,
    }
  }

  let { status, message } = classifyHttpStatus(
    probe.httpStatus,
    probe.isChallenge,
  )
  let finalHost = ''
  try {
    finalHost = new URL(probe.finalUrl).hostname
      .toLowerCase()
      .replace(/^www\./, '')
  } catch {
    finalHost = ''
  }
  if (finalHost && !hostMatchesDomain(finalHost, domain)) {
    status = status === SiteStatus.OK ? SiteStatus.REDIRECT : status
    message = `Chuyển hướng sang ${finalHost}${
      status === SiteStatus.REDIRECT ? '' : ` · ${message}`
    }`
  }
  if (usedHttpFallback) {
    message = `${message} Chỉ truy cập được qua http (https lỗi).`
  }
  return {
    domain,
    status,
    httpStatus: probe.httpStatus,
    finalUrl: probe.finalUrl,
    message,
    checkedAt,
  }
}

async function runSiteChecks(job) {
  const queue = [...job.options.domains]
  async function worker() {
    while (queue.length > 0 && !job.isCancelled) {
      const domain = queue.shift()
      try {
        const result = await checkSiteHealth(domain, job)
        if (!job.isCancelled) job.post('SITE_STATUS', result)
      } catch (error) {
        console.warn('Check Top: site check failed', domain, error)
      }
    }
  }
  await Promise.all(
    Array.from({ length: SITE_CHECK_CONCURRENCY }, () => worker()),
  )
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getRandomDelay() {
  return (
    PAGE_DELAY_MIN_MS +
    Math.floor(Math.random() * (PAGE_DELAY_MAX_MS - PAGE_DELAY_MIN_MS))
  )
}

function parseStartPayload(payload) {
  if (!payload || typeof payload !== 'object') return null
  const { keywords, domains, depth } = payload
  if (!Array.isArray(keywords) || !Array.isArray(domains)) return null

  const cleanKeywords = [
    ...new Set(
      keywords
        .filter((keyword) => typeof keyword === 'string')
        .map((keyword) => keyword.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_KEYWORDS)
  const cleanDomains = [
    ...new Set(
      domains
        .filter((domain) => typeof domain === 'string')
        .map((domain) => domain.trim().toLowerCase())
        .filter((domain) => DOMAIN_PATTERN.test(domain)),
    ),
  ].slice(0, MAX_DOMAINS)

  if (cleanKeywords.length === 0 || cleanDomains.length === 0) return null
  if (!ALLOWED_DEPTHS.includes(depth)) return null
  return {
    keywords: cleanKeywords,
    domains: cleanDomains,
    depth,
    hl: SEARCH_HL,
    gl: SEARCH_GL,
  }
}

function buildSearchUrl(keyword, start, hl, gl) {
  const url = new URL(GOOGLE_SEARCH_URL)
  url.searchParams.set('q', keyword)
  url.searchParams.set('hl', hl)
  url.searchParams.set('gl', gl)
  url.searchParams.set('uule', SEARCH_UULE)
  url.searchParams.set('pws', '0')
  if (start > 0) url.searchParams.set('start', String(start))
  return url.toString()
}

function isVerificationUrl(rawUrl) {
  if (!rawUrl) return false
  try {
    const url = new URL(rawUrl)
    return (
      url.hostname.startsWith('consent.') || url.pathname.startsWith('/sorry')
    )
  } catch {
    return false
  }
}

function hostMatchesDomain(host, domain) {
  if (!host) return false
  return host === domain || host.endsWith(`.${domain}`)
}

/** Đi theo link chuyển hướng của Google (/goto) để lấy URL đích thật. */
async function resolveRedirectUrl(redirectUrl) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REDIRECT_RESOLVE_TIMEOUT_MS)
  try {
    const response = await fetch(redirectUrl, {
      redirect: 'follow',
      credentials: 'include',
      signal: controller.signal,
    })
    const finalUrl = new URL(response.url)
    controller.abort()
    if (/(^|\.)google\./.test(finalUrl.hostname)) return null
    return finalUrl
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fillResultFromRedirect(result) {
  if (!result.redirectUrl) return
  const finalUrl = await resolveRedirectUrl(result.redirectUrl)
  result.redirectUrl = null
  if (!finalUrl) return
  result.url = finalUrl.href
  result.host = finalUrl.hostname.toLowerCase().replace(/^www\./, '')
}

/** Chạy trong trang Google: trả về danh sách kết quả organic theo thứ tự hiển thị. */
function extractOrganicResults() {
  const isCaptcha =
    Boolean(document.querySelector('#captcha-form')) ||
    location.pathname.startsWith('/sorry')
  if (isCaptcha) return { isCaptcha: true, results: [] }

  const root =
    document.querySelector('#rso') ||
    document.querySelector('#search') ||
    document.body
  const excludedContainers = [
    '#tads',
    '#tadsb',
    '#bottomads',
    '[data-text-ad]',
    'g-scrolling-carousel',
    'related-question-pair',
    '[jsname="N760b"]',
    '[role="complementary"]',
    'g-accordion-expander',
  ].join(',')

  const isGoogleHost = (hostname) => /(^|\.)google\./.test(hostname)
  const toHost = (hostname) => hostname.toLowerCase().replace(/^www\./, '')
  const parseHttpUrl = (value) => {
    try {
      const url = new URL(value)
      return /^https?:$/.test(url.protocol) ? url : null
    } catch {
      return null
    }
  }
  // Dòng URL hiển thị dạng "https://example.com › path"
  const readCiteUrl = (anchor) => {
    const cite = anchor.querySelector('cite')
    const match = cite && cite.textContent.trim().match(/^(https?:\/\/[^\s›]+)/)
    return match ? parseHttpUrl(match[1]) : null
  }

  const results = []
  const seenKeys = new Set()
  for (const anchor of root.querySelectorAll('a[href]')) {
    const heading = anchor.querySelector('h3')
    if (!heading) continue
    if (anchor.closest(excludedContainers)) continue
    const href = parseHttpUrl(anchor.href)
    if (!href) continue

    let url = href
    let redirectUrl = null
    if (isGoogleHost(href.hostname)) {
      // Google bọc link thành /goto?url=<token mã hoá> hoặc /url?q=<url thật>
      const target = parseHttpUrl(
        href.searchParams.get('q') || href.searchParams.get('url') || '',
      )
      if (target) {
        url = target
      } else if (href.pathname === '/goto' || href.pathname === '/url') {
        redirectUrl = href.href
        url = readCiteUrl(anchor)
      } else {
        continue
      }
    }
    if (url && isGoogleHost(url.hostname)) continue

    const key = redirectUrl || url.href
    if (seenKeys.has(key)) continue
    seenKeys.add(key)
    results.push({
      key,
      url: url ? url.href : null,
      host: url ? toHost(url.hostname) : null,
      redirectUrl,
      title: heading.textContent.trim(),
    })
  }
  return { isCaptcha: false, results }
}

function waitForTabComplete(tabId) {
  return new Promise((resolve, reject) => {
    let hasStartedLoading = false
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('Google tải quá lâu (timeout).'))
    }, PAGE_LOAD_TIMEOUT_MS)

    function handleUpdated(updatedTabId, changeInfo) {
      if (updatedTabId !== tabId) return
      if (changeInfo.status === 'loading') hasStartedLoading = true
      if (changeInfo.status === 'complete' && hasStartedLoading) {
        cleanup()
        resolve()
      }
    }

    function handleRemoved(removedTabId) {
      if (removedTabId !== tabId) return
      cleanup()
      reject(new Error('Cửa sổ kiểm tra đã bị đóng.'))
    }

    function cleanup() {
      clearTimeout(timer)
      chrome.tabs.onUpdated.removeListener(handleUpdated)
      chrome.tabs.onRemoved.removeListener(handleRemoved)
    }

    chrome.tabs.onUpdated.addListener(handleUpdated)
    chrome.tabs.onRemoved.addListener(handleRemoved)
  })
}

async function navigate(job, url) {
  const loaded = waitForTabComplete(job.tabId)
  await chrome.tabs.update(job.tabId, { url })
  await loaded
}

async function waitForUserVerification(job) {
  job.post('VERIFICATION_REQUIRED', {})
  await chrome.windows.update(job.windowId, {
    state: 'normal',
    focused: true,
    width: 960,
    height: 820,
  })

  const deadline = Date.now() + VERIFICATION_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (job.isCancelled) return
    await sleep(VERIFICATION_POLL_MS)
    const tab = await chrome.tabs.get(job.tabId)
    if (tab.status === 'complete' && !isVerificationUrl(tab.url)) {
      await chrome.windows.update(job.windowId, { state: 'minimized' })
      job.post('VERIFICATION_RESOLVED', {})
      return
    }
  }
  throw new Error('Hết thời gian chờ xác minh Google (captcha).')
}

async function readCurrentPage(job) {
  for (;;) {
    const tab = await chrome.tabs.get(job.tabId)
    if (isVerificationUrl(tab.url)) {
      await waitForUserVerification(job)
      if (job.isCancelled) return []
      continue
    }
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: job.tabId },
      func: extractOrganicResults,
    })
    const pageData = injection && injection.result
    if (!pageData) return []
    if (pageData.isCaptcha) {
      await waitForUserVerification(job)
      if (job.isCancelled) return []
      continue
    }
    return pageData.results
  }
}

async function checkKeyword(job, keyword, keywordIndex) {
  const { domains, depth, hl, gl } = job.options
  const organicResults = []
  const seenUrls = new Set()
  const rankings = new Map()

  for (let start = 0; start < depth; start += RESULTS_PER_PAGE) {
    if (job.isCancelled) break
    job.post('PROGRESS', {
      keyword,
      keywordIndex,
      page: start / RESULTS_PER_PAGE + 1,
      scanned: organicResults.length,
    })

    await navigate(job, buildSearchUrl(keyword, start, hl, gl))
    const pageResults = await readCurrentPage(job)
    await Promise.all(
      pageResults.filter((r) => !r.host).map(fillResultFromRedirect),
    )

    let newCount = 0
    for (const result of pageResults) {
      if (organicResults.length >= depth) break
      if (seenUrls.has(result.key)) continue
      seenUrls.add(result.key)
      organicResults.push(result)
      newCount += 1
      const position = organicResults.length
      const matched = domains.filter(
        (domain) =>
          !rankings.has(domain) && hostMatchesDomain(result.host, domain),
      )
      if (matched.length === 0) continue
      // URL lấy từ dòng hiển thị chỉ là gần đúng — lấy URL thật khi khớp domain
      await fillResultFromRedirect(result)
      for (const domain of matched) {
        rankings.set(domain, { position, url: result.url })
      }
    }

    const isAllFound = rankings.size === domains.length
    if (newCount === 0 || isAllFound || organicResults.length >= depth) break
    await sleep(getRandomDelay())
  }

  return {
    keyword,
    keywordIndex,
    scanned: organicResults.length,
    rankings: domains.map((domain) => {
      const found = rankings.get(domain)
      return {
        domain,
        position: found ? found.position : null,
        url: found ? found.url : null,
      }
    }),
  }
}

async function runJob(job) {
  const { keywords } = job.options
  job.post('STARTED', { totalKeywords: keywords.length })
  // Kiểm tra site chạy song song với việc dò Google.
  const siteChecks = runSiteChecks(job).catch((error) => {
    console.warn('Check Top: site checks failed', error)
  })

  try {
    const checkWindow = await chrome.windows.create({
      url: 'about:blank',
      focused: false,
      state: 'minimized',
    })
    job.windowId = checkWindow.id
    job.tabId = checkWindow.tabs[0].id

    for (let index = 0; index < keywords.length; index += 1) {
      if (job.isCancelled) break
      const keyword = keywords[index]
      try {
        const result = await checkKeyword(job, keyword, index)
        if (job.isCancelled) break
        job.post('KEYWORD_RESULT', result)
      } catch (error) {
        if (job.isCancelled) break
        job.post('KEYWORD_ERROR', {
          keyword,
          keywordIndex: index,
          message: error instanceof Error ? error.message : String(error),
        })
        if (error instanceof Error && error.message.includes('đã bị đóng')) {
          throw error
        }
      }
      if (index < keywords.length - 1) await sleep(getRandomDelay())
    }
    await siteChecks
    job.post('FINISHED', { isCancelled: job.isCancelled })
  } catch (error) {
    job.isCancelled = true
    await siteChecks
    job.post('ERROR', {
      message: error instanceof Error ? error.message : String(error),
    })
  } finally {
    if (job.windowId !== null) {
      chrome.windows.remove(job.windowId).catch(() => undefined)
    }
    if (activeJob === job) activeJob = null
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PORT_NAME) return
  let portJob = null

  function post(type, payload) {
    try {
      port.postMessage({ type, payload })
    } catch (error) {
      console.warn('Check Top: cannot post to page', error)
    }
  }

  port.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') return

    if (message.type === 'START') {
      if (activeJob) {
        post('ERROR', { message: 'Đang có một lượt kiểm tra khác chạy.' })
        return
      }
      const options = parseStartPayload(message.payload)
      if (!options) {
        post('ERROR', { message: 'Dữ liệu domain/keyword không hợp lệ.' })
        return
      }
      portJob = {
        options,
        post,
        isCancelled: false,
        windowId: null,
        tabId: null,
      }
      activeJob = portJob
      void runJob(portJob)
      return
    }

    if (message.type === 'STOP' && portJob) {
      portJob.isCancelled = true
    }
  })

  port.onDisconnect.addListener(() => {
    if (portJob) portJob.isCancelled = true
  })
})
