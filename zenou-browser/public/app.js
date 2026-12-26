const $ = id => document.getElementById(id);
const status = msg => $('status').textContent = msg;
let frame, config, currentNavigation, failed = false;
const setEnabled = enabled => ['back','forward','reload','go','address'].forEach(id => $(id).disabled = !enabled);
setEnabled(false);
function normalize(value) {
  const v = value.trim();
  if (!v) throw Error('Enter an address or search term.');
  const url = /^[a-z][a-z\d+.-]*:/i.test(v) ? new URL(v) : /^[^\s/]+\.[^\s/]+/.test(v) ? new URL('https://' + v) : new URL('https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(v));
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password || (url.port && !['80','443'].includes(url.port))) throw Error('Only ordinary HTTP and HTTPS destinations are allowed.');
  if (!config.hosts.includes(url.hostname.toLowerCase())) throw Error('This destination is not on the approved host list.');
  return url.href;
}
function go(value) {
  try {
    const url = normalize(value); $('address').value = url; $('start').hidden = true; $('view').hidden = false;
    currentNavigation = url; failed = false; frame.go(url); status('Opening ' + new URL(url).hostname + '…');
  } catch (e) { status(e.message); }
}
$('bar').addEventListener('submit', e => {e.preventDefault();if(frame)go($('address').value)});
for(const name of ['back','forward','reload']) $(name).addEventListener('click',()=>frame?.[name]());
$('home').addEventListener('click',()=>{if(frame){$('view').src='about:blank';$('view').hidden=true;$('start').hidden=false;$('address').value='';status('Ready')}});
$('view').addEventListener('load',()=>{if(!$('view').hidden && !failed)status('Navigation finished')});
$('full').addEventListener('click',async()=>{try {if(document.fullscreenElement)await document.exitFullscreen();else await $('browser').requestFullscreen()}catch{status('Fullscreen unavailable')}});
document.addEventListener('fullscreenchange',()=>{$('full').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Fullscreen')});
async function waitForControl() {
  await navigator.serviceWorker.register('/sw.js');
  if (navigator.serviceWorker.controller) return navigator.serviceWorker.controller;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',change);reject(Error('Service worker timed out; reload the page.'))},12000);
    function change(){if(navigator.serviceWorker.controller){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',change);resolve(navigator.serviceWorker.controller)}}
    navigator.serviceWorker.addEventListener('controllerchange',change);change();
  });
}
try {
  config = await (await fetch('/config.json',{cache:'no-store'})).json();
  const serviceworker = await waitForControl();
  const transport = new LibcurlTransport.LibcurlClient({wisp:(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/wisp/',connections:[16,12,4]});
  const request = transport.request.bind(transport);
  transport.request = async (...args) => {
    try { return await request(...args); }
    catch (e) {
      if (String(args[0]) === currentNavigation || String(args[0]) === $('address').value) {
        failed = true; status('Could not load this website. Check the connection or destination.');
      }
      throw e;
    }
  };
  const controller = new $scramjetController.Controller({serviceworker,transport});
  await Promise.race([controller.wait(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Proxy initialization timed out')),15000))]);
  frame=controller.createFrame($('view'),{plugins:[new $scramjetUtils.UrlWatcherPlugin(url=>{if(!$('view').hidden){$('address').value=url;currentNavigation=url}})]});
  for(const host of config.hosts.slice(0,6)){const b=document.createElement('button');b.textContent=host;b.onclick=()=>go('https://'+host);$('shortcuts').append(b)}
  setEnabled(true);status('Ready'); 
} catch(e){console.error(e);status('Browser unavailable: '+e.message);$('hint').textContent='Check the local Wisp server and reload.'}
