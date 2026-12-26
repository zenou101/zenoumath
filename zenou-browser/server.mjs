import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { server as wisp, logging } from '@mercuryworkshop/wisp-js/server';
import { scramjetPath } from '@mercuryworkshop/scramjet/path';
import { controllerPath } from '@mercuryworkshop/scramjet-controller/path';

const here=dirname(fileURLToPath(import.meta.url));
export function makeServer({port=8088, hosts=['example.com','www.example.com','en.wikipedia.org','upload.wikimedia.org'], origin='http://127.0.0.1:'+port}={}) {
  const expected=new URL(origin);
  if(expected.protocol!=='http:' || expected.hostname!=='127.0.0.1' || expected.port!==String(port)) throw Error('This build is local-only. Public hosting requires access-gateway configuration and approval.');
  if(!hosts.length||hosts.some(h=>!/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(h))) throw Error('Use an exact DNS-host allowlist.');
  hosts=hosts.map(h=>h.toLowerCase());
  const allowed = hosts.map(h=>new RegExp('^'+h.replaceAll('.','\\.')+'$','i'));
  Object.assign(wisp.options,{hostname_whitelist:allowed,port_whitelist:[80,443],allow_udp_streams:false,allow_direct_ip:false,allow_private_ips:false,allow_loopback_ips:false,stream_limit_per_host:8,stream_limit_total:24,parse_real_ip:false});
  logging.set_level(logging.NONE);
  const roots={'/scramjet/':scramjetPath,'/controller/':controllerPath,'/utils/':resolve(here,'node_modules/@mercuryworkshop/scramjet-utils/dist'),'/libcurl/':resolve(here,'node_modules/@mercuryworkshop/libcurl-transport/dist'),'/':resolve(here,'public')};
  const mimes={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.wasm':'application/wasm','.json':'application/json; charset=utf-8','.map':'application/json; charset=utf-8'};
  const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':'no-store'};
  const server=http.createServer(async(req,res)=>{
    for(const [k,v] of Object.entries(headers))res.setHeader(k,v);
    const fail=(code,msg)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(msg)};
    if(req.headers.host!==expected.host)return fail(403,'Invalid host');
    if(!['GET','HEAD'].includes(req.method))return fail(405,'Method not allowed');
    let path;try{path=decodeURIComponent(new URL(req.url,expected).pathname)}catch{return fail(400,'Bad request')}
    if(path==='/config.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({hosts}))}
    const prefix=Object.keys(roots).find(p=>path.startsWith(p));
    const root=resolve(roots[prefix]); const file=resolve(root,path.slice(prefix.length)||'index.html');
    if(!file.startsWith(root+sep))return fail(403,'Forbidden');
    try{const data=await readFile(file);res.setHeader('Content-Type',mimes[extname(file)]||'application/octet-stream');res.end(req.method==='HEAD'?undefined:data)}catch{return fail(404,'Not found')}
  });
  let connections=0;
  server.on('upgrade',(req,socket,head)=>{
    const reject=(code)=>socket.end('HTTP/1.1 '+code+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if(req.url!=='/wisp/'||req.headers.host!==expected.host||req.headers.origin!==expected.origin)return reject('403 Forbidden');
    if(connections>=4)return reject('429 Too Many Requests');
    connections++;
    const timer=setTimeout(()=>socket.destroy(),30*60*1000);timer.unref();
    socket.once('close',()=>{clearTimeout(timer);connections--});
    try{wisp.routeRequest(req,socket,head)}catch{socket.destroy()}
  });
  return server;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||8088);
 const hosts=process.env.PROXY_HOSTS?.split(',').map(h=>h.trim()).filter(Boolean);
 makeServer({port,...(hosts?{hosts}:{})}).listen(port,'127.0.0.1',()=>console.log('Zenou Browser: http://127.0.0.1:'+port));
}
