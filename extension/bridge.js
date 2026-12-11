// Cầu nối giữa web app (window.postMessage) và service worker (chrome.runtime port).
const APP_SOURCE = 'check-top-app'
const EXTENSION_SOURCE = 'check-top-extension'
const PORT_NAME = 'check-top'

let port = null

function postToPage(type, payload) {
  window.postMessage(
    { source: EXTENSION_SOURCE, type, payload },
    window.location.origin,
  )
}

function getPort() {
  if (port) return port
  port = chrome.runtime.connect({ name: PORT_NAME })
  port.onMessage.addListener((message) => {
    postToPage(message.type, message.payload)
  })
  port.onDisconnect.addListener(() => {
    port = null
    postToPage('DISCONNECTED', {})
  })
  return port
}

function announceReady() {
  postToPage('PONG', { version: chrome.runtime.getManifest().version })
}

window.addEventListener('message', (event) => {
  if (event.source !== window) return
  const message = event.data
  if (!message || message.source !== APP_SOURCE) return

  if (message.type === 'PING') {
    announceReady()
    return
  }

  try {
    getPort().postMessage({ type: message.type, payload: message.payload })
  } catch (error) {
    port = null
    console.error('Check Top bridge error', error)
    postToPage('ERROR', {
      message: 'Extension vừa được cập nhật/tải lại. Hãy tải lại trang này.',
    })
  }
})

announceReady()
