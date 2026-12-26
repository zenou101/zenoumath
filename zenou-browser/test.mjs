import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeServer } from './server.mjs';
import { server as wisp } from '@mercuryworkshop/wisp-js/server';
const port=18088, base='http://127.0.0.1:'+port;
test('local browser endpoint, package assets and Wisp restrictions', async()=>{
 const server=makeServer({port});
 await new Promise(r=>server.listen(port,'127.0.0.1',r));
 try {
  for(const path of ['/','/app.js','/sw.js','/scramjet/scramjet.wasm','/controller/controller.sw.js','/libcurl/index.js','/utils/scramjet-utils.js']){
   const r=await fetch(base+path);assert.equal(r.status,200,path);
   assert.equal(r.headers.get('cross-origin-opener-policy'),'same-origin');
   await r.arrayBuffer();
  }
  assert.equal((await fetch(base+'/config.json').then(r=>r.json())).hosts.includes('example.com'),true);
  assert.equal((await fetch(base+'/missing')).status,404);
  assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
  const handshake=(origin,host= '127.0.0.1:'+port)=>new Promise((resolve,reject)=>{
   const req=http.request(base+'/wisp/',{headers:{Host:host,Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==','Sec-WebSocket-Version':'13',Origin:origin}});
   req.on('response',res=>{res.resume();resolve(res.statusCode)});
   req.on('upgrade',(res,socket)=>{socket.destroy();resolve(res.statusCode)});
   req.on('error',reject);req.end();
  });
  assert.equal(await handshake('https://unapproved.example'),403);
  assert.equal(await handshake(base,'evil.example'),403);
  assert.equal(await handshake(base),101);
  assert.equal(wisp.options.allow_direct_ip,false);
  assert.equal(wisp.options.allow_private_ips,false);
  assert.equal(wisp.options.allow_loopback_ips,false);
  assert.equal(wisp.options.allow_udp_streams,false);
  assert.deepEqual(wisp.options.port_whitelist,[80,443]);
  assert.equal(wisp.options.hostname_whitelist.some(r=>r.test('example.com')),true);
  assert.equal(wisp.options.hostname_whitelist.some(r=>r.test('example.com.evil.test')),false);
  assert.throws(()=>makeServer({port,origin:'https://proxy.example.com'}),/local-only/);
 } finally {server.closeAllConnections(); await new Promise(r=>server.close(r))}
});
