import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const read=file=>readFileSync(new URL('../book/'+file,import.meta.url),'utf8').replaceAll('\r\n','\n')
const home=read('index.html'),login=read('signin/portal.js'),html=read('month-end/index.html'),app=read('month-end/close.js'),reader=read('month-end/reader.js')
test('the blank month-end checklist is available on both sides of sign-in and versioned by content',()=>{
 const nav=html.match(/<nav>([\s\S]+?)<\/nav>/)?.[1]||''
 const link=nav.match(/href="checklist\.pdf\?v=([0-9a-f]{12})"[^>]+download="[^"]+\.pdf"/)
 assert(link&&nav.includes('月底檢查表'))
 const pdf=readFileSync(new URL('../book/month-end/checklist.pdf',import.meta.url))
 assert.equal(createHash('sha256').update(pdf).digest('hex').slice(0,12),link[1])
 assert.equal(pdf.slice(0,5).toString(),'%PDF-')
 const data=pdf.toString('latin1')
 assert(!/\/JavaScript|\/SubmitForm|\/Launch|\/EmbeddedFile|docs\.google\.com|@gmail|\/OpenAction/.test(data))
 assert(data.includes('https://roroo0902.github.io/physician-payroll-portal/book/month-end/'))
})
test('the administrative workspace is linked, versioned and uses the existing sign-in service',()=>{
 assert.match(home,/href="month-end\/"/)
 for(const part of ['門診時刻表','就診月報','卡序與科別','醫師醫令清單','管理者','原始檔留在本機'])assert(html.includes(part))
 assert(!html.includes('type="file"'))
 const service=login.match(/const api='([^']+)'/)[1],client=login.match(/const clientId='([^']+)'/)[1]
 assert(html.includes(service)&&app.includes(service)&&app.includes(client))
 assert.match(html,/default-src 'none'/)
 assert.match(html,/worker-src 'self'/)
 assert.doesNotMatch(html,/unsafe-eval/)
 for(const name of ['close.css','close.js','reader.js']){
  const version=createHash('sha256').update(read('month-end/'+name)).digest('hex').slice(0,12)
  assert((html+app).includes(name+'?v='+version))
 }
})
test('the local report reader is isolated from network, account and publishing operations',()=>{
 assert.match(reader,/importScripts\("sheet-core-0\.20\.3\.js"\)/)
 assert.doesNotMatch(reader,/fetch\(|XMLHttpRequest|sendBeacon\(|https?:\/\/|localStorage|sessionStorage|credential|clientKey/)
 assert.doesNotMatch(app+html,/console\.log|document\.cookie|sessionStorage|localStorage|indexedDB|\.putObject\(|__SERVICE__|OFFLINE_TEST_ONLY/)
 assert.match(app,/referrerPolicy: "no-referrer"/)
 assert.match(app,/credentials: "omit"/)
 assert.match(app,/op: "monthClose"/)
 assert.match(app,/confirmed: true/)
 assert.doesNotMatch(app,/op: "(?:publish|invite|draft|remind|rule)"/)
 assert.match(read('month-end/LICENSE-SheetJS.txt'),/Apache License/)
})
