const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3000;

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  next();
});

// CVs for the business-card QR code (/connect/).
// The repository is public, so the PDFs are stored encrypted (private/cv-*.js,
// made by scripts/encrypt-cv.js) and decrypted here with CV_SECRET, only for
// requests carrying the key printed in the QR code (CONNECT_KEY). Any other
// request gets the ordinary 404 page.
const CV_FILES = {
  it: { data: require('./private/cv-it'), name: 'CV_Danilo_Ciro_Buonpensiero_IT.pdf' },
  en: { data: require('./private/cv-en'), name: 'CV_Danilo_Ciro_Buonpensiero_EN.pdf' },
};

function keyMatches(given) {
  const key = process.env.CONNECT_KEY || '';
  if (!key || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function decryptCv(blob) {
  const key = Buffer.from(process.env.CV_SECRET || '', 'base64');
  if (key.length !== 32) throw new Error('CV_SECRET not set');
  const raw = Buffer.from(blob, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

app.get('/connect/cv/:lang.pdf', (req, res, next) => {
  const cv = CV_FILES[req.params.lang];
  if (!cv || !keyMatches(req.query.k)) return next();
  let pdf;
  try {
    pdf = decryptCv(cv.data);
  } catch (err) {
    console.error('CV decrypt failed:', err.message);
    return next();
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="' + cv.name + '"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.send(pdf);
});

app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
