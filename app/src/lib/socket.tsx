import { io } from 'socket.io-client'

/** @brief creates a socket.io client routed through nginx (or port 3001 in direct port 3000 dev) */
export function createSocket() {
  const url =
    process.env.NEXT_PUBLIC_WS_URL ||
    (window.location.port === '3000'
      ? `${window.location.protocol}//${window.location.hostname}:3001`
      : window.location.origin)
  return io(url, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
  })
}