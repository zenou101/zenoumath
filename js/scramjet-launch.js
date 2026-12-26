// Set to the approved, isolated HTTPS browser origin AFTER deployment approval.
const approvedOrigin = '';
const local = ['localhost','127.0.0.1'].includes(location.hostname);
const target = local ? 'http://127.0.0.1:8088' : approvedOrigin;
if (target) {
  const url = new URL(target);
  if (url.origin !== location.origin && (url.protocol === 'https:' || local)) {
    document.getElementById('scramjetOpen').href = url.origin + '/';
    document.getElementById('scramjetLaunch').hidden = false;
  }
}
