const express = require('express');
const path = require('path');
const crypto = require('crypto');
const VCARD_PHOTO = require('./vcard-photo');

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

// Contact card for the business-card QR code (/connect/).
// The phone number is never in the repository: it comes from the CONNECT_PHONE
// environment variable and is added only when the request carries the key
// printed in the QR code (CONNECT_KEY). Without the key the card has no phone.
function keyMatches(given) {
  const key = process.env.CONNECT_KEY || '';
  if (!key || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// vCard 3.0 lines are folded at 75 octets: CRLF followed by one space.
function fold(line) {
  const out = [];
  for (let i = 0; i < line.length; i += i === 0 ? 75 : 74) {
    out.push((i === 0 ? '' : ' ') + line.slice(i, i === 0 ? 75 : i + 74));
  }
  return out.join('\r\n');
}

app.get('/connect/danilo-buonpensiero.vcf', (req, res) => {
  const phone = (process.env.CONNECT_PHONE || '').replace(/[^+\d]/g, '');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Buonpensiero;Danilo;;;',
    'FN:Danilo Buonpensiero',
    'TITLE:Communication & PR Specialist',
    'EMAIL;TYPE=INTERNET,PREF:dbuonpensiero@gmail.com',
  ];
  if (phone && keyMatches(req.query.k)) lines.push('TEL;TYPE=CELL,VOICE:' + phone);
  lines.push(
    'URL:https://www.danilobuonpensiero.com/',
    'item1.URL:https://www.linkedin.com/in/danilo-buonpensiero/',
    'item1.X-ABLabel:LinkedIn',
    'X-SOCIALPROFILE;TYPE=linkedin:https://www.linkedin.com/in/danilo-buonpensiero/',
    'PHOTO;ENCODING=b;TYPE=JPEG:' + VCARD_PHOTO,
    'END:VCARD'
  );
  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="danilo-buonpensiero.vcf"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.send(lines.map(fold).join('\r\n') + '\r\n');
});

app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
