/**
 * Băm mật khẩu bằng PBKDF2-SHA256 (WebCrypto — chạy được trên Workers, không cần bcrypt native).
 * Workers giới hạn PBKDF2 tối đa 100.000 vòng.
 */
const ALGORITHM = 'pbkdf2-sha256'
const ITERATIONS = 100_000
const SALT_BYTES = 16
const KEY_BITS = 256

const encoder = new TextEncoder()

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
}

async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    KEY_BITS,
  )
  return new Uint8Array(bits)
}

/** So sánh thời gian không đổi — tránh lộ thông tin qua thời gian phản hồi. */
function timingSafeEqual(first: Uint8Array, second: Uint8Array): boolean {
  if (first.length !== second.length) return false
  let diff = 0
  for (let index = 0; index < first.length; index += 1) {
    diff |= (first[index] ?? 0) ^ (second[index] ?? 0)
  }
  return diff === 0
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, ITERATIONS)
  return [ALGORITHM, ITERATIONS, toBase64(salt), toBase64(hash)].join('$')
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [algorithm, iterationsText, saltText, hashText] = storedHash.split('$')
  const iterations = Number(iterationsText)
  if (
    algorithm !== ALGORITHM ||
    !Number.isInteger(iterations) ||
    !saltText ||
    !hashText
  ) {
    return false
  }
  const actual = await derive(password, fromBase64(saltText), iterations)
  return timingSafeEqual(actual, fromBase64(hashText))
}

/** Hash giả để vẫn tốn thời gian như thật khi username không tồn tại. */
export const DUMMY_PASSWORD_HASH = `${ALGORITHM}$${ITERATIONS}$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=`
