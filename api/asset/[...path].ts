/**
 * Vercel Function: private Cloudflare R2 asset proxy
 *
 * Public route:
 *   GET /assets/items/<variant>/<sha256>.webp
 *
 * Internal route:
 *   GET /api/asset/<variant>/<sha256>.webp
 *
 * R2 credentials remain server-side only.
 *
 * The picture itself is the answer, not a signed R2 address. A signed address is
 * different every time, so Vercel could not keep the picture for the next visitor.
 */

import {
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

const ASSET_RE =
  /^(?:\/api\/asset\/|\/assets\/items\/)(thumbnails|cards|detail)\/([a-f0-9]{64}\.webp)$/
// File names carry a content hash, so a stored copy never goes out of date. The
// browser still drops it after a day, because a picture may have to be withdrawn.
const BROWSER_SECONDS = 86400
const CDN_SECONDS = 2592000

function assetKey(
  pathname: string,
): { variant: string; filename: string } | null {
  const match = ASSET_RE.exec(pathname)
  if (!match) return null
  return {
    variant: match[1],
    filename: match[2],
  }
}

let client: S3Client | undefined

/** One client per instance, so requests share open connections to R2. */
function getR2Client(): S3Client | null {
  const endpoint = process.env.R2_ENDPOINT
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null
  }

  client ??= new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  })
  return client
}

/** An answer that no cache may keep. */
function failure(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

function pictureHeaders(
  filename: string,
  object: { ContentLength?: number; ETag?: string },
): Headers {
  const headers = new Headers({
    'Content-Type': 'image/webp',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': `public, max-age=${BROWSER_SECONDS}`,
    'Vercel-CDN-Cache-Control': `public, max-age=${CDN_SECONDS}`,
    // To withdraw one picture, delete it from R2, then purge its own tag.
    'Vercel-Cache-Tag': `item-assets,item-asset-${filename.replace('.webp', '')}`,
  })
  if (object.ContentLength !== undefined) {
    headers.set('Content-Length', String(object.ContentLength))
  }
  if (object.ETag) headers.set('ETag', object.ETag)
  return headers
}

async function handler(
  req: Request,
): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET, HEAD',
      },
    })
  }

  const bucket = process.env.R2_BUCKET
  const r2 = getR2Client()

  if (!bucket || !r2) {
    console.error('[asset-r2] storage not configured')
    return failure(503, 'Storage not configured')
  }

  const url = new URL(req.url)
  const parsed = url.pathname === '/api/asset/[...path]'
    ? assetKey(`/api/asset/${url.searchParams.get('variant') ?? ''}/${url.searchParams.get('file') ?? ''}`)
    : assetKey(url.pathname)

  if (!parsed) return failure(404, 'Not Found')

  const key = `items/${parsed.variant}/${parsed.filename}`
  const object = { Bucket: bucket, Key: key }

  try {
    if (req.method === 'HEAD') {
      const head = await r2.send(new HeadObjectCommand(object))
      return new Response(null, {
        headers: pictureHeaders(parsed.filename, head),
      })
    }

    const result = await r2.send(new GetObjectCommand(object))
    if (!result.Body) throw new Error('R2 image body missing')
    // Read it whole first: a download that breaks off must not be stored.
    const body = await result.Body.transformToByteArray()
    return new Response(new Uint8Array(body), {
      headers: pictureHeaders(parsed.filename, result),
    })
  } catch (error: unknown) {
    const status =
      (error as { $metadata?: { httpStatusCode?: number } } | null)?.$metadata
        ?.httpStatusCode
    if (status === 404) return failure(404, 'Not Found')

    const message =
      error instanceof Error
        ? error.message
        : String(error)

    console.error(
      `[asset-r2] ${key}: ${message}`,
    )

    return failure(502, 'Storage unavailable')
  }
}

// A default function is a Node (req, res) handler on Vercel. Opt into Web APIs.
export default { fetch: handler }
