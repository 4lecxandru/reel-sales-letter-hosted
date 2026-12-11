export async function sendTransactionalEmail(to: string, subject: string, html: string) {
  const config = useRuntimeConfig()
  if (!config.resendApiKey) throw new Error('RESEND_API_KEY is required to send account email')
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: config.emailFrom, to: [to], subject, html }),
  })
  if (!response.ok) throw new Error(`Transactional email provider returned ${response.status}`)
}

export function authEmailHtml(message: string, url: string) {
  const escapedUrl = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  return `<main style="font:16px/1.5 Arial,sans-serif;color:#14231d"><h1>ReelSalesLetter</h1><p>${message}</p><p><a href="${escapedUrl}">Continuă în siguranță</a></p><p>Dacă nu ai cerut această acțiune, ignoră mesajul.</p></main>`
}
