/**
 * middleware/authMiddleware.js
 * Vérifie les tokens Firebase ID Token sur les routes protégées.
 * FIX : correction syntaxe ADMIN_EMAILS + vérification signature via firebase-admin
 */

const admin = require('firebase-admin');

const ADMIN_EMAILS = [
  'samyfoot51@gmail.com',
  'luciecardona311@gmail.com',
  'leskripter@gmail.com',
];

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.status(401).json({ message: 'Non autorisé. Token manquant.' });
  }

  try {
    // Vérification RÉELLE de la signature Firebase (pas juste un décodage manuel)
    const decoded = await admin.auth().verifyIdToken(token);

    if (!decoded.email) {
      return res.status(401).json({ message: 'Token invalide : email manquant.' });
    }

    const email = decoded.email.toLowerCase();
    if (!ADMIN_EMAILS.includes(email)) {
      return res.status(403).json({ message: 'Accès refusé.' });
    }

    req.admin = {
      email:    decoded.email,
      username: decoded.name || email.split('@')[0],
      uid:      decoded.uid,
    };

    next();
  } catch (err) {
    // Token expiré ou invalide
    if (err.code === 'auth/id-token-expired') {
      return res.status(401).json({ message: 'Session expirée. Reconnecte-toi.' });
    }
    return res.status(401).json({ message: 'Token invalide.' });
  }
};

module.exports = { protect };
