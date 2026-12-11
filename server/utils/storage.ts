import { S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'

let client: S3Client | undefined
let browserClient: S3Client | undefined
function makeClient(endpoint: string) {
  const config = useRuntimeConfig()
  if (!config.s3Endpoint || !config.s3Bucket || !config.s3AccessKeyId || !config.s3SecretAccessKey) {
    throw createError({ statusCode: 503, statusMessage: 'Object storage nu este configurat' })
  }
  return new S3Client({
    endpoint,
    region: config.s3Region,
    forcePathStyle: true,
    credentials: { accessKeyId: config.s3AccessKeyId, secretAccessKey: config.s3SecretAccessKey },
  })
}
export function getStorage() {
  if (client) return client
  const config = useRuntimeConfig()
  client = makeClient(config.s3Endpoint)
  return client
}

function getBrowserStorage() {
  if (browserClient) return browserClient
  const config = useRuntimeConfig()
  browserClient = makeClient(config.s3PublicEndpoint || config.s3Endpoint)
  return browserClient
}

export async function signUpload(key: string, contentType: string, maxSize: number) {
  const { s3Bucket } = useRuntimeConfig()
  return createPresignedPost(getBrowserStorage(), {
    Bucket: s3Bucket,
    Key: key,
    Fields: { 'Content-Type': contentType },
    Conditions: [['content-length-range', 1, maxSize], ['eq', '$Content-Type', contentType]],
    Expires: 300,
  })
}

export async function inspectObject(key: string) {
  const { s3Bucket } = useRuntimeConfig()
  return getStorage().send(new HeadObjectCommand({ Bucket: s3Bucket, Key: key }))
}

export async function sniffObjectType(key: string) {
  const { s3Bucket } = useRuntimeConfig()
  const response = await getStorage().send(new GetObjectCommand({ Bucket: s3Bucket, Key: key, Range: 'bytes=0-15' }))
  if (!response.Body) return null
  const bytes = Buffer.from(await response.Body.transformToByteArray())
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  if (bytes.length >= 8 && bytes.toString('ascii', 4, 8) === 'ftyp') return 'video/mp4'
  return null
}

export async function signRead(key: string) {
  const { s3Bucket } = useRuntimeConfig()
  return getSignedUrl(getBrowserStorage(), new GetObjectCommand({ Bucket: s3Bucket, Key: key }), { expiresIn: 3600 })
}
