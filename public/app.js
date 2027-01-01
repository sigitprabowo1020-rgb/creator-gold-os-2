const $=id=>document.getElementById(id);
async function api(path,opts={}){const r=await fetch('/api'+path,{...opts,credentials:'same-origin',headers:{'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||d.message||'Permintaan gagal');return d}
function showNotice(msg){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>t.classList.add('hidden'),4200)}
function navigate(id){document.querySelectorAll('.page').forEach(x=>x.classList.add('hidden'));const p=$('page-'+id);if(p)p.classList.remove('hidden');document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===id));document.querySelectorAll('.bottom-nav button').forEach(x=>x.classList.toggle('active',x.dataset.mobile===id));if(id==='wallet')loadLedger();if(id==='admin')loadAdmin();window.scrollTo({top:0,behavior:'smooth'})}
async function auth(mode){$('authMsg').textContent='Memproses…';try{const d=await api('/auth/'+mode,{method:'POST',body:JSON.stringify({email:$('email').value,password:$('password').value,displayName:$('name').value})});$('authMsg').textContent=d.message||'Berhasil';if(d.user)showUser(d.user)}catch(e){$('authMsg').textContent=e.message}}
async function resendVerification(){try{$('authMsg').textContent=(await api('/auth/resend-verification',{method:'POST',body:JSON.stringify({email:$('email').value})})).message}catch(e){$('authMsg').textContent=e.message}}
async function forgotPassword(){try{$('authMsg').textContent=(await api('/auth/forgot-password',{method:'POST',body:JSON.stringify({email:$('email').value})})).message}catch(e){$('authMsg').textContent=e.message}}
async function resetPassword(){try{const d=await api('/auth/reset-password',{method:'POST',body:JSON.stringify({token:new URLSearchParams(location.search).get('reset'),password:$('newPassword').value})});$('authMsg').textContent=d.message;history.replaceState({},'',location.pathname)}catch(e){$('authMsg').textContent=e.message}}
async function handleAuthLink(){const q=new URLSearchParams(location.search);if(q.get('verify')){try{$('authMsg').textContent=(await api('/auth/verify-email',{method:'POST',body:JSON.stringify({token:q.get('verify')})})).message;history.replaceState({},'',location.pathname)}catch(e){$('authMsg').textContent=e.message}}if(q.get('reset')){$('resetBox').classList.remove('hidden');$('authMsg').textContent='Masukkan kata sandi baru.'}}
function showUser(u){$('auth').classList.add('hidden');$('app').classList.remove('hidden');const name=u.display_name||u.email||'Anggota Gold';$('topUser').textContent=name;$('profileName').textContent=name;$('profileEmail').textContent=u.email||'';const initials=name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();$('topAvatar').textContent=initials;$('profileAvatar').textContent=initials;window.currentUser=u;navigate('home');if(u.role==='admin'){const b=document.createElement('button');b.className='nav-item';b.dataset.page='admin';b.innerHTML='<span class="ico">♛</span>Panel Admin';b.onclick=()=>navigate('admin');document.querySelector('.sidebar').insertBefore(b,document.querySelector('.side-wallet'))}}
async function boot(){try{const h=await api('/health');$('health').textContent='Server dan database: '+h.database;const m=await api('/auth/me');showUser(m.user)}catch(e){$('health').textContent='Status layanan: '+e.message}}
async function logout(){try{await api('/auth/logout',{method:'POST'})}finally{location.reload()}}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function invoice(){try{const d=await api('/wallet/invoice',{method:'POST',body:JSON.stringify({amount:Number($('amount').value)})});$('invoiceResult').innerHTML='<p>Invoice dibuat. <a href="'+esc(d.invoiceUrl)+'" target="_blank" rel="noopener">Buka pembayaran</a></p>'}catch(e){$('invoiceResult').textContent=e.message}}
async function loadLedger(){try{const d=await api('/wallet/ledger');$('ledger').innerHTML=d.items.map(x=>'<p>'+esc(x.entry_type)+' Rp '+Number(x.amount).toLocaleString('id-ID')+' — '+esc(x.description)+'</p>').join('')||'<p>Belum ada transaksi terverifikasi.</p>'}catch(e){$('ledger').textContent=e.message}}
async function loadAdmin(){try{const d=await api('/admin/overview');$('adminData').textContent=JSON.stringify(d,null,2)}catch(e){$('adminData').textContent=e.message}}
async function enablePush(){const status=$('pushStatus'),button=$('pushButton');try{if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('Browser belum mendukung notifikasi web. Pada iPhone gunakan Safari dan tambahkan situs ke Layar Utama.');if(!window.isSecureContext)throw Error('Notifikasi memerlukan HTTPS.');const ready=await api('/push/status');if(!ready.ready)throw Error(ready.message||'Layanan notifikasi belum siap.');const key=await api('/push/public-key');const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Izin notifikasi tidak diberikan.');const reg=await navigator.serviceWorker.register('/sw.js');const old=await reg.pushManager.getSubscription();const sub=old||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64ToBytes(key.publicKey)});await api('/push/subscribe',{method:'POST',body:JSON.stringify({subscription:sub.toJSON()})});status.textContent='Perangkat ini sudah terdaftar. Pengiriman perlu diuji setelah server siap.';button.textContent='Notifikasi terdaftar'}catch(e){status.textContent=e.message}}
function base64ToBytes(v){const p='='.repeat((4-v.length%4)%4);return Uint8Array.from(atob((v+p).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>{});
$('globalSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){navigate('explore');$('exploreSearch').value=e.target.value}});
handleAuthLink();boot();

// Secure delegated actions: no inline JavaScript or eval.
const cgoActions = new Map([
  ["0", () => navigate("notifications")],
  ["1", () => auth("login")],
  ["2", () => auth("register")],
  ["3", () => resendVerification()],
  ["4", () => forgotPassword()],
  ["5", () => resetPassword()],
  ["6", () => navigate("home")],
  ["7", () => navigate("explore")],
  ["8", () => navigate("stories")],
  ["9", () => navigate("live")],
  ["10", () => navigate("community")],
  ["11", () => navigate("messages")],
  ["12", () => navigate("create")],
  ["13", () => navigate("shop")],
  ["14", () => navigate("wallet")],
  ["15", () => navigate("profile")],
  ["16", () => navigate("settings")],
  ["17", () => logout()],
  ["18", () => showNotice("Studio LIVE masih berupa tampilan. Server streaming belum terhubung.")],
  ["19", () => showNotice("Jadwal siaran akan tersedia setelah layanan LIVE diaktifkan.")],
  ["20", () => showNotice("Fitur gabung komunitas akan diaktifkan setelah API komunitas tersedia.")],
  ["21", () => showNotice("Fitur komunitas sedang disiapkan.")],
  ["22", () => enablePush()],
  ["23", () => showNotice("Penyimpanan media belum dihubungkan.")],
  ["24", () => showNotice("Penyimpanan media dan pemrosesan video belum dihubungkan.")],
  ["25", () => invoice()],
  ["26", () => loadLedger()],
  ["27", () => showNotice("Pengaturan sesi dan perangkat akan dilengkapi pada tahap keamanan akun.")],
  ["28", () => showNotice("Panel pengaturan privasi sedang disiapkan.")],
  ["29", () => loadAdmin()]
]);
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cgo-action]');
  if (!button) return;
  const action = cgoActions.get(button.dataset.cgoAction);
  if (action) action();
});
