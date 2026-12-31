import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import webpush from 'web-push';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
const origin = process.env.APP_ORIGIN;
const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
const mailer = smtpConfigured ? nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}}) : null;
const pushConfigured = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
if (pushConfigured) webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

if (production && !origin) throw new Error('APP_ORIGIN must be set in production.');

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(cors({ origin: origin || 'http://localhost:3000', credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(express.static('public'));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 90, standardHeaders: true, legacyHeaders: false });
app.use('/api', apiLimiter);
app.use('/api', (req,res,next) => {
  res.setHeader('Cache-Control','no-store');
  if (['POST','PUT','PATCH','DELETE'].includes(req.method) && req.path !== '/wallet/xendit-callback') {
    const requestOrigin = req.get('origin');
    if (requestOrigin && origin && requestOrigin !== origin) return res.status(403).json({error:'Origin tidak diizinkan.'});
  }
  next();
});

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const hashToken = (value) => crypto.createHash('sha256').update(value).digest('hex');
async function setSession(res, user) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await pool.query(
    'INSERT INTO user_sessions(user_id, token_hash, expires_at) VALUES($1,$2,$3)',
    [user.id, hashToken(token), expiresAt]
  );
  res.cookie('cgo_session', token, {
    httpOnly: true, secure: process.env.COOKIE_SECURE !== 'false',
    sameSite: 'strict', maxAge: SESSION_MS, path: '/'
  });
}
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies.cgo_session;
    if (!token) return res.status(401).json({ error: 'Silakan login.' });
    const result = await pool.query(
      `SELECT s.user_id, u.email, u.role
       FROM user_sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()`,
      [hashToken(token)]
    );
    if (!result.rowCount) return res.status(401).json({ error: 'Sesi tidak valid atau kedaluwarsa.' });
    req.userId = result.rows[0].user_id;
    req.userEmail = result.rows[0].email;
    req.userRole = result.rows[0].role;
    next();
  } catch {
    return res.status(401).json({ error: 'Sesi tidak valid atau kedaluwarsa.' });
  }
}
function requireAdmin(req, res, next) {
  if (req.userRole !== 'admin') return res.status(403).json({ error: 'Akses khusus administrator.' });
  next();
}
const AUTH_TOKEN_MS = 30 * 60 * 1000;
async function createAuthToken(userId,purpose) {
 const token=crypto.randomBytes(32).toString('base64url');
 await pool.query('INSERT INTO user_auth_tokens(user_id,token_hash,purpose,expires_at) VALUES($1,$2,$3,$4)',[userId,hashToken(token),purpose,new Date(Date.now()+AUTH_TOKEN_MS)]);
 return token;
}
async function sendAuthEmail(to,subject,html) {
 if(!mailer) throw new Error('SMTP_NOT_CONFIGURED');
 await mailer.sendMail({from:process.env.SMTP_FROM,to,subject,html});
}
function cleanText(value, max=2000) {
  return typeof value === 'string' ? value.trim().slice(0,max) : '';
}
function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

app.get('/api/health', async (_req,res) => {
  try { await pool.query('SELECT 1'); res.json({ ok:true, app:'CREATOR GOLD OS', database:'connected' }); }
  catch { res.status(503).json({ ok:false, app:'CREATOR GOLD OS', database:'unavailable' }); }
});

app.post('/api/auth/register', authLimiter, async (req,res) => {
 const email=cleanText(req.body?.email,254).toLowerCase();
 const password=typeof req.body?.password==='string'?req.body.password:'';
 const name=cleanText(req.body?.displayName,80);
 if(!validEmail(email)||password.length<12) return res.status(400).json({error:'Email tidak valid atau kata sandi kurang dari 12 karakter.'});
 if(!smtpConfigured) return res.status(503).json({error:'SMTP email belum dikonfigurasi oleh pengelola.'});
 try {
  const hash=await bcrypt.hash(password,12);
  const result=await pool.query('INSERT INTO users(email,password_hash,display_name) VALUES($1,$2,$3) RETURNING id,email,display_name',[email,hash,name]);
  const token=await createAuthToken(result.rows[0].id,'verify_email');
  const link=new URL('/?verify='+encodeURIComponent(token),origin||'http://localhost:'+port).toString();
  await sendAuthEmail(email,'Verifikasi email CREATOR GOLD OS','<p>Silakan verifikasi email Anda:</p><p><a href="'+link+'">Verifikasi email</a></p><p>Tautan berlaku 30 menit.</p>');
  res.status(201).json({message:'Pendaftaran berhasil. Periksa email untuk verifikasi sebelum masuk.'});
 } catch(e) {
  if(e.code==='23505') return res.status(409).json({error:'Email sudah terdaftar.'});
  console.error('Registration email delivery failed');
  res.status(500).json({error:'Akun mungkin sudah dibuat, tetapi email gagal dikirim. Gunakan Kirim Ulang Verifikasi.'});
 }
});

app.post('/api/auth/verify-email',authLimiter,async(req,res)=>{
 const token=cleanText(req.body?.token,200);
 if(!token) return res.status(400).json({error:'Token verifikasi wajib diisi.'});
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const found=await client.query("SELECT id,user_id FROM user_auth_tokens WHERE token_hash=$1 AND purpose='verify_email' AND consumed_at IS NULL AND expires_at>now() FOR UPDATE",[hashToken(token)]);
  if(!found.rowCount){await client.query('ROLLBACK');return res.status(400).json({error:'Tautan verifikasi tidak valid atau kedaluwarsa.'});}
  const userId=found.rows[0].user_id;
  await client.query('UPDATE users SET email_verified_at=COALESCE(email_verified_at,now()) WHERE id=$1',[userId]);
  await client.query("UPDATE user_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND purpose='verify_email' AND consumed_at IS NULL",[userId]);
  await client.query('COMMIT');
  res.json({ok:true,message:'Email berhasil diverifikasi. Silakan masuk.'});
 } catch {await client.query('ROLLBACK');res.status(500).json({error:'Verifikasi gagal diproses.'});}
 finally {client.release();}
});

app.post('/api/auth/resend-verification',authLimiter,async(req,res)=>{
 const email=cleanText(req.body?.email,254).toLowerCase();
 if(!validEmail(email)) return res.status(400).json({error:'Email tidak valid.'});
 if(!smtpConfigured) return res.status(503).json({error:'SMTP email belum dikonfigurasi.'});
 try {
  const found=await pool.query('SELECT id,email_verified_at FROM users WHERE email=$1',[email]);
  if(found.rowCount&&!found.rows[0].email_verified_at){
   const id=found.rows[0].id;
   await pool.query("UPDATE user_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND purpose='verify_email' AND consumed_at IS NULL",[id]);
   const token=await createAuthToken(id,'verify_email');
   const link=new URL('/?verify='+encodeURIComponent(token),origin||'http://localhost:'+port).toString();
   await sendAuthEmail(email,'Verifikasi email CREATOR GOLD OS','<p><a href="'+link+'">Verifikasi email</a></p><p>Tautan berlaku 30 menit.</p>');
  }
  res.json({message:'Jika akun memerlukan verifikasi, instruksi akan dikirim ke email tersebut.'});
 } catch {res.status(500).json({error:'Email verifikasi belum dapat dikirim.'});}
});

app.post('/api/auth/forgot-password',authLimiter,async(req,res)=>{
 const email=cleanText(req.body?.email,254).toLowerCase();
 if(!validEmail(email)) return res.status(400).json({error:'Email tidak valid.'});
 if(!smtpConfigured) return res.status(503).json({error:'SMTP email belum dikonfigurasi.'});
 try {
  const found=await pool.query('SELECT id FROM users WHERE email=$1 AND email_verified_at IS NOT NULL',[email]);
  if(found.rowCount){
   const id=found.rows[0].id;
   await pool.query("UPDATE user_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND purpose='reset_password' AND consumed_at IS NULL",[id]);
   const token=await createAuthToken(id,'reset_password');
   const link=new URL('/?reset='+encodeURIComponent(token),origin||'http://localhost:'+port).toString();
   await sendAuthEmail(email,'Atur ulang kata sandi CREATOR GOLD OS','<p><a href="'+link+'">Atur ulang kata sandi</a></p><p>Tautan berlaku 30 menit. Jika bukan Anda, abaikan email ini.</p>');
  }
  res.json({message:'Jika email terdaftar dan terverifikasi, tautan pemulihan akan dikirim.'});
 } catch {res.status(500).json({error:'Permintaan pemulihan belum dapat diproses.'});}
});

app.post('/api/auth/reset-password',authLimiter,async(req,res)=>{
 const token=cleanText(req.body?.token,200);
 const password=typeof req.body?.password==='string'?req.body.password:'';
 if(!token||password.length<12) return res.status(400).json({error:'Token wajib diisi dan kata sandi baru minimal 12 karakter.'});
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const found=await client.query("SELECT id,user_id FROM user_auth_tokens WHERE token_hash=$1 AND purpose='reset_password' AND consumed_at IS NULL AND expires_at>now() FOR UPDATE",[hashToken(token)]);
  if(!found.rowCount){await client.query('ROLLBACK');return res.status(400).json({error:'Tautan pemulihan tidak valid atau kedaluwarsa.'});}
  const userId=found.rows[0].user_id;
  const passwordHash=await bcrypt.hash(password,12);
  await client.query('UPDATE users SET password_hash=$1 WHERE id=$2',[passwordHash,userId]);
  await client.query('UPDATE user_auth_tokens SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL',[userId]);
  await client.query('UPDATE user_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL',[userId]);
  await client.query('COMMIT');
  res.json({ok:true,message:'Kata sandi berhasil diubah. Silakan masuk kembali.'});
 } catch {await client.query('ROLLBACK');res.status(500).json({error:'Kata sandi belum dapat diubah.'});}
 finally {client.release();}
});

app.post('/api/auth/login',authLimiter,async(req,res)=>{
 const email=cleanText(req.body?.email,254).toLowerCase();
 const password=typeof req.body?.password==='string'?req.body.password:'';
 const result=await pool.query('SELECT id,email,display_name,password_hash,email_verified_at FROM users WHERE email=$1',[email]);
 const user=result.rows[0];
 if(!user||!(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({error:'Email atau kata sandi salah.'});
 if(!user.email_verified_at) return res.status(403).json({error:'Email belum diverifikasi. Periksa email atau kirim ulang verifikasi.'});
 await setSession(res,user);
 res.json({user:{id:user.id,email:user.email,display_name:user.display_name}});
});
app.post('/api/auth/logout', async (req,res) => {
  const token = req.cookies.cgo_session;
  if (token) await pool.query('UPDATE user_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL',[hashToken(token)]);
  res.clearCookie('cgo_session',{path:'/'});
  res.setHeader('Cache-Control','no-store');
  res.json({ok:true});
});
app.get('/api/auth/me', requireAuth, async (req,res) => {
  const r = await pool.query('SELECT id,email,display_name,role,created_at FROM users WHERE id=$1',[req.userId]);
  if (!r.rowCount) return res.status(401).json({error:'Akun tidak ditemukan.'});
  res.json({user:r.rows[0]});
});

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req,res) => {
  const [members, projects, payments] = await Promise.all([
    pool.query('SELECT count(*)::int AS total FROM users'),
    pool.query('SELECT count(*)::int AS total FROM projects'),
    pool.query("SELECT count(*)::int AS total FROM payments WHERE status='PAID'")
  ]);
  res.setHeader('Cache-Control','no-store');
  res.json({ members:members.rows[0].total, projects:projects.rows[0].total, paidPayments:payments.rows[0].total });
});

app.get('/api/projects',requireAuth,async(req,res)=>{
  const r=await pool.query('SELECT id,name,status,created_at FROM projects WHERE user_id=$1 ORDER BY created_at DESC',[req.userId]);
  res.json({items:r.rows});
});
app.post('/api/projects',requireAuth,async(req,res)=>{
  const name=cleanText(req.body?.name,120), status=req.body?.status;
  if(!name || !['Rencana','Berjalan','Selesai'].includes(status)) return res.status(400).json({error:'Nama atau status proyek tidak valid.'});
  const r=await pool.query('INSERT INTO projects(user_id,name,status) VALUES($1,$2,$3) RETURNING *',[req.userId,name,status]);
  res.status(201).json({item:r.rows[0]});
});
app.get('/api/ideas',requireAuth,async(req,res)=>{
  const r=await pool.query('SELECT id,title,description,created_at FROM ideas WHERE user_id=$1 ORDER BY created_at DESC',[req.userId]);
  res.json({items:r.rows});
});
app.post('/api/ideas',requireAuth,async(req,res)=>{
  const title=cleanText(req.body?.title,160), description=cleanText(req.body?.description,3000);
  if(!title) return res.status(400).json({error:'Judul ide wajib diisi.'});
  const r=await pool.query('INSERT INTO ideas(user_id,title,description) VALUES($1,$2,$3) RETURNING *',[req.userId,title,description]);
  res.status(201).json({item:r.rows[0]});
});

/* GOLD AI: provider key stays on server, never in browser. */
app.post('/api/ai/assist',requireAuth,async(req,res)=>{
  const prompt=cleanText(req.body?.prompt,4000);
  if(!prompt) return res.status(400).json({error:'Tuliskan permintaan terlebih dahulu.'});
  if(!process.env.OPENAI_API_KEY) return res.status(503).json({error:'GOLD AI belum dikonfigurasi: API key belum tersedia di server.'});
  try {
    const response=await fetch('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{'Authorization':`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
      body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',input:prompt})
    });
    const data=await response.json();
    if(!response.ok) return res.status(502).json({error:'Penyedia AI menolak permintaan.'});
    const output=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
    res.json({answer:output});
  } catch { res.status(502).json({error:'Layanan AI tidak dapat dijangkau.'}); }
});

/* GOLD WALLET: invoice is created at Xendit; credits are posted only after callback-token verification.
   This is not a stored-value/e-money license or a payout feature. */
app.post('/api/wallet/invoice',requireAuth,async(req,res)=>{
  const amount=Number(req.body?.amount);
  if(!Number.isSafeInteger(amount)||amount<10000||amount>100000000) return res.status(400).json({error:'Nominal harus Rp10.000 sampai Rp100.000.000.'});
  if(!process.env.XENDIT_SECRET_KEY) return res.status(503).json({error:'Pembayaran belum dikonfigurasi di server.'});
  const externalId=`cgo_${req.userId}_${crypto.randomUUID()}`;
  try {
    const r=await fetch('https://api.xendit.co/v2/invoices',{
      method:'POST',
      headers:{'Authorization':'Basic '+Buffer.from(process.env.XENDIT_SECRET_KEY+':').toString('base64'),'Content-Type':'application/json'},
      body:JSON.stringify({external_id:externalId,amount,currency:process.env.XENDIT_CURRENCY||'IDR',description:'CREATOR GOLD OS wallet top-up',invoice_duration:86400})
    });
    const data=await r.json();
    if(!r.ok) return res.status(502).json({error:'Penyedia pembayaran gagal membuat invoice.'});
    await pool.query('INSERT INTO payments(user_id,external_id,provider_invoice_id,amount,currency,provider_payload) VALUES($1,$2,$3,$4,$5,$6)',[req.userId,externalId,data.id,amount,process.env.XENDIT_CURRENCY||'IDR',JSON.stringify({invoice_url:data.invoice_url})]);
    res.status(201).json({invoiceUrl:data.invoice_url,externalId,amount});
  } catch { res.status(502).json({error:'Tidak dapat menghubungi penyedia pembayaran.'}); }
});

app.post('/api/wallet/xendit-callback',async(req,res)=>{
  const supplied=req.get('x-callback-token')||'';
  const expected=process.env.XENDIT_CALLBACK_TOKEN||'';
  if(!expected || supplied.length!==expected.length || !crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))) return res.status(401).json({error:'Callback tidak terverifikasi.'});
  const {external_id,status,paid_amount,id}=req.body||{};
  if(!external_id) return res.status(400).json({error:'external_id wajib.'});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const p=await client.query('SELECT * FROM payments WHERE external_id=$1 FOR UPDATE',[external_id]);
    if(!p.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Invoice tidak ditemukan.'});}
    const payment=p.rows[0];
    if(status==='PAID' && Number(paid_amount)===Number(payment.amount) && payment.status!=='PAID'){
      await client.query("UPDATE payments SET status='PAID',paid_at=now(),provider_payload=provider_payload || $2::jsonb WHERE id=$1",[payment.id,JSON.stringify({provider_callback_id:id||null})]);
      await client.query("INSERT INTO wallet_ledger(user_id,payment_id,entry_type,amount,currency,description) VALUES($1,$2,'CREDIT',$3,$4,'Top up terverifikasi') ON CONFLICT(payment_id) DO NOTHING",[payment.user_id,payment.id,payment.amount,payment.currency]);
    } else if(status==='EXPIRED' && payment.status==='PENDING') {
      await client.query("UPDATE payments SET status='EXPIRED' WHERE id=$1",[payment.id]);
    }
    await client.query('COMMIT');
    res.json({ok:true});
  } catch { await client.query('ROLLBACK');res.status(500).json({error:'Callback gagal diproses.'}); }
  finally { client.release(); }
});

app.get('/api/wallet/ledger',requireAuth,async(req,res)=>{
  const r=await pool.query('SELECT id,entry_type,amount,currency,description,created_at FROM wallet_ledger WHERE user_id=$1 ORDER BY created_at DESC',[req.userId]);
  res.json({items:r.rows});
});

/* WEB PUSH NOTIFICATIONS: browser subscriptions are private and bound to the signed-in account. */
app.get('/api/push/status', requireAuth, async (_req,res) => {
  if (!pushConfigured) return res.status(503).json({ready:false,reason:'VAPID_NOT_CONFIGURED',message:'Kunci notifikasi belum dipasang di server.'});
  try {
    await pool.query('SELECT id FROM push_subscriptions LIMIT 1');
    return res.json({ready:true,message:'Konfigurasi notifikasi dan tabel database tersedia.'});
  } catch {
    return res.status(503).json({ready:false,reason:'PUSH_TABLE_NOT_READY',message:'Tabel notifikasi belum tersedia di database.'});
  }
});
app.get('/api/push/public-key', (_req,res) => {
  if (!pushConfigured) return res.status(503).json({error:'Notifikasi belum dikonfigurasi oleh pengelola.'});
  res.setHeader('Cache-Control','public, max-age=300');
  res.json({publicKey:process.env.VAPID_PUBLIC_KEY});
});
app.post('/api/push/subscribe', requireAuth, async (req,res) => {
  if (!pushConfigured) return res.status(503).json({error:'Notifikasi belum dikonfigurasi oleh pengelola.'});
  const s=req.body?.subscription;
  const endpoint=typeof s?.endpoint==='string'?s.endpoint:'';
  const p256dh=typeof s?.keys?.p256dh==='string'?s.keys.p256dh:'';
  const auth=typeof s?.keys?.auth==='string'?s.keys.auth:'';
  try {
    const parsed=new URL(endpoint);
    if(parsed.protocol!=='https:' || endpoint.length>2048 || p256dh.length>200 || auth.length>200) throw new Error('invalid');
  } catch { return res.status(400).json({error:'Data langganan notifikasi tidak valid.'}); }
  try {
    await pool.query(`INSERT INTO push_subscriptions(user_id,endpoint,p256dh,auth_key)
      VALUES($1,$2,$3,$4)
      ON CONFLICT(endpoint) DO UPDATE SET user_id=EXCLUDED.user_id,p256dh=EXCLUDED.p256dh,auth_key=EXCLUDED.auth_key,updated_at=now()`,
      [req.userId,endpoint,p256dh,auth]);
    res.status(201).json({ok:true,message:'Perangkat berhasil didaftarkan untuk menerima notifikasi.'});
  } catch { res.status(500).json({error:'Langganan notifikasi gagal disimpan.'}); }
});
app.delete('/api/push/subscribe', requireAuth, async (req,res) => {
  const endpoint=typeof req.body?.endpoint==='string'?req.body.endpoint:'';
  if(!endpoint || endpoint.length>2048) return res.status(400).json({error:'Endpoint tidak valid.'});
  await pool.query('DELETE FROM push_subscriptions WHERE user_id=$1 AND endpoint=$2',[req.userId,endpoint]);
  res.json({ok:true,message:'Langganan perangkat ini dinonaktifkan.'});
});
app.post('/api/push/broadcast', requireAuth, requireAdmin, async (req,res) => {
  if(!pushConfigured) return res.status(503).json({error:'Notifikasi belum dikonfigurasi oleh pengelola.'});
  const title=cleanText(req.body?.title,80);
  const body=cleanText(req.body?.body,180);
  const target=typeof req.body?.url==='string' && req.body.url.startsWith('/') && !req.body.url.startsWith('//') ? req.body.url : '/';
  if(!title || !body) return res.status(400).json({error:'Judul dan isi notifikasi wajib diisi.'});
  const subscriptions=await pool.query('SELECT id,endpoint,p256dh,auth_key FROM push_subscriptions');
  const payload=JSON.stringify({title,body,url:target});
  let sent=0,expired=0,failed=0;
  for(const row of subscriptions.rows){
    try {
      await webpush.sendNotification({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}},payload,{TTL:60*60});
      sent++;
    } catch(error) {
      if(error.statusCode===404 || error.statusCode===410){
        await pool.query('DELETE FROM push_subscriptions WHERE id=$1',[row.id]);
        expired++;
      } else failed++;
    }
  }
  res.json({ok:true,sent,expired,failed,total:subscriptions.rowCount});
});

app.use((err,_req,res,_next)=>{ console.error('Unhandled request error');res.status(500).json({error:'Terjadi kesalahan server.'}); });
app.listen(port,()=>console.log(`CREATOR GOLD OS listening on ${port}`));
