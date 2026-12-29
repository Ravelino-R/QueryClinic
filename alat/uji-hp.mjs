// Sementara: menyajikan dist/ di Wi-Fi rumah untuk uji HP, dan mencatat hasilnya ke hasil-hp.jsonl.
import { appendFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const [alamat = '127.0.0.1', port = '4190'] = process.argv.slice(2)
const TIPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
createServer(async (minta, jawab) => {
  if (minta.method === 'POST' && minta.url === '/lapor') {
    let isi = ''
    for await (const p of minta) if ((isi += p).length > 4000) return jawab.writeHead(413).end()
    try { appendFileSync('hasil-hp.jsonl', JSON.stringify({ jam: new Date().toLocaleTimeString('id'), ...JSON.parse(isi) }) + '\n') } catch { return jawab.writeHead(400).end() }
    return jawab.writeHead(204).end()
  }
  const jalur = normalize(decodeURIComponent(new URL(minta.url, 'http://x').pathname)).replaceAll('\\', '/')
  if (jalur === '/') return jawab.writeHead(302, { location: '/QueryClinic/uji-hp.html' }).end()
  try {
    if (!jalur.startsWith('/QueryClinic/') || jalur.includes('..')) throw 0
    const isi = await readFile(join('dist', jalur.slice('/QueryClinic/'.length)))
    jawab.writeHead(200, { 'content-type': TIPE[extname(jalur)] ?? 'application/octet-stream', 'content-length': isi.length, 'cache-control': 'no-store' }).end(isi)
  } catch { jawab.writeHead(404).end() }
}).listen(Number(port), alamat, () => console.log(`http://${alamat}:${port}/`))
