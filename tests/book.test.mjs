import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const page = 'https://roroo0902.github.io/physician-payroll-portal/book/';
const root = new URL('../',import.meta.url);
const read = name => readFileSync(new URL(name,root),'utf8');

test('the monthly portal retains its controls and links to the new book',()=>{
  const old = read('index.html');
  for (const key of ['signin','refresh','doctor','month','source','portal']) assert(old.includes('id="'+key+'"'));
  assert.match(old,/href="\.\/book\/"/);
  assert.match(old,/src="\.\/app\.mjs"/);
});

test('public links lead to one Google deployment and include no user parameters',()=>{
  const html = read('book/index.html');
  assert.doesNotMatch(html,/href="https:\/\/script\.google\.com\//);
  const targets = Array.from(html.matchAll(/href="(https:\/\/accounts\.google\.com\/[^"]+)"/g),m=>{
    const url = new URL(m[1]);
    assert.equal(url.pathname,'/AccountChooser');
    assert.deepEqual([...url.searchParams.keys()],['continue']);
    assert.equal(url.hash,'');
    const target = new URL(url.searchParams.get('continue'));
    assert.equal(target.origin,'https://script.google.com');
    return target;
  });
  assert.equal(targets.length,2);
  assert.equal(new Set(targets.map(x=>x.pathname)).size,1);
  for(const u of targets){
    assert.match(u.pathname,/^\/macros\/s\/[\w-]+\/exec$/);
    assert.equal(u.hash,'');
    assert.deepEqual([...u.searchParams.keys()],['entry']);
  }
  assert.deepEqual(targets.map(u=>u.searchParams.get('entry')).sort(),['activate','book']);
  assert(html.includes('rel="canonical" href="'+page+'"'));
  assert.match(html,/name="referrer" content="no-referrer"/);
  assert.match(html,/href="\.\.\/"/);
  assert.doesNotMatch(html,/<(?:iframe|input|form|object|embed)\b/i);
  assert.doesNotMatch(html,/<script[^>]+src="https?:/i);
  assert(!read('book/home.js').includes('localStorage'));
});

test('login recovery shares the canonical address, never a Google return URL',()=>{
  const html = read('book/index.html');
  const js = read('book/home.js');
  assert(html.includes('href="#login-help"'));
  for(const id of ['login-help','rescue-copy','rescue-url','hide-help']) assert(html.includes('id="'+id+'"'));
  assert(js.includes('link[rel="canonical"]'));
  assert(js.includes("window.addEventListener('pageshow',checkReturn)"));
  assert.deepEqual([...js.matchAll(/clipboard\.writeText\(([^)]+)\)/g)].map(m=>m[1]),['portal']);
  assert.doesNotMatch(js,/location\.(?:search|href\s*[^=])|document\.(?:referrer|cookie)|(?:session|local)Storage|URLSearchParams/);
  assert.deepEqual([...js.matchAll(/history\.replaceState\(([^,]+),/g)].map(m=>m[1]).filter(x=>x!=='null'),['{payrollLaunch:true}']);
});

test('only approved presentation assets are public, with a content-addressed UI',()=>{
  const dir = new URL('book/',root);
  const files = readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile());
  let ui=0;
  for(const f of files) {
    assert.match(f.name,/^(?:index\.html|home\.js|book\.css|seal\.svg|scene\.webp|entry-qr\.png|ui-[a-f0-9]{16}\.js)$/);
    if (/\.(?:js|html|css)$/.test(f.name)){
      const text = readFileSync(f.parentPath+'/'+f.name,'utf8');
      assert.doesNotMatch(text.replaceAll('placeholder="name@gmail.com"',''),/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/i);
      assert.doesNotMatch(text,/SpreadsheetApp|MailApp|PropertiesService|__SIGNING_SECRET__|scriptId["':]|spreadsheets\/d\/[a-zA-Z0-9_-]{20,}|(?:refresh|access)_token|private_key|BEGIN PRIVATE KEY/);
      if (f.name.startsWith('ui-')){
        ui++;
        assert.equal(createHash('sha256').update(text).digest('hex').slice(0,16),f.name.slice(3,-3));
        assert(text.includes('function doctorSwitcher(')&&text.includes('function adminPage('));
      }
    }
  }
  assert(ui>0);
});
