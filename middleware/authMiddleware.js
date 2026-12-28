/** Vérifie la signature des tokens Firebase (RS256, certificats Google). */
const crypto = require('crypto');
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'narvalo-blog';
const ALLOWED_EMAILS = [
  'samyfoot51@gmail.com',
  'luciecardona311@gmail.com',
  'leskripter@gmail.com',
];
const ADMIN_EMAILS = ALLOWED_EMAILS;
const isAdminEmail = email => ALLOWED_EMAILS.includes(String(email || '').toLowerCase());
let certCache = { at: 0, certs: null };
async function getCerts() {
  if (certCache.certs && Date.now() - certCache.at < 3600000) return certCache.certs;
  const res = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('certs');
  certCache = { at: Date.now(), certs: await res.json() };
  return certCache.certs;
}
const b64 = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
async function verifyFirebaseToken(token) {
  const parts = token.split('.'); if (parts.length !== 3) return null;
  const header = b64(parts[0]), payload = b64(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) return null;
  if (payload.aud !== PROJECT_ID || payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) return null;
  if (!payload.exp || payload.exp < Date.now() / 1000 || !payload.email) return null;
  const cert = (await getCerts())[header.kid]; if (!cert) return null;
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]),
    crypto.createPublicKey(cert), Buffer.from(parts[2], 'base64url'));
  return ok ? payload : null;
}
async function authenticate(req) {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  if (!token) return null;
  try { return await verifyFirebaseToken(token); } catch { return null; }
}
function buildUser(decoded) {
  const email = decoded.email.toLowerCase();
  const isAdmin = isAdminEmail(email);
  return { email, username: email.split('@')[0], name: decoded.name || email.split('@')[0], avatar: decoded.picture || null, uid: decoded.user_id || decoded.sub, isAdmin, role: isAdmin ? 'admin' : 'member', isSuperAdmin: isAdmin };
}
/* Membre : tout compte Firebase vérifié peut se connecter et commenter. */
const protectUser = async (req, res, next) => {
  const decoded = await authenticate(req);
  if (!decoded) return res.status(401).json({ message: 'Connecte-toi pour continuer.' });
  req.user = buildUser(decoded);
  next();
};
/* Admin : réservé aux 3 comptes de la liste blanche. */
const protect = async (req, res, next) => {
  const decoded = await authenticate(req);
  if (!decoded) return res.status(401).json({ message: 'Non autorisé.' });
  const user = buildUser(decoded);
  if (!user.isAdmin) return res.status(403).json({ message: "Accès refusé. Cette action est réservée aux admins Narvalo." });
  req.user = user;
  req.admin = user;
  next();
};
module.exports = { protect, protectUser, verifyFirebaseToken, ALLOWED_EMAILS, isAdminEmail };
