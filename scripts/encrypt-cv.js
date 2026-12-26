// Encrypts a CV PDF for the /connect/ page.
//
//   node scripts/encrypt-cv.js it /path/to/CV_IT.pdf
//   node scripts/encrypt-cv.js en /path/to/CV_EN.pdf
//
// The repository is public, so the PDF itself is never committed. This writes
// private/cv-<lang>.js with the file encrypted (AES-256-GCM) using CV_SECRET
// from the gitignored .env file. The same CV_SECRET is set on Vercel, where
// server.js decrypts the file only for requests that carry CONNECT_KEY.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [lang, pdfPath] = process.argv.slice(2);
if (!['it', 'en'].includes(lang) || !pdfPath) {
  console.error('Usage: node scripts/encrypt-cv.js <it|en> <file.pdf>');
  process.exit(1);
}

const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
const secret = (env.match(/^CV_SECRET=(.+)$/m) || [])[1];
if (!secret) {
  console.error('CV_SECRET missing from .env');
  process.exit(1);
}
const key = Buffer.from(secret.trim(), 'base64');
if (key.length !== 32) {
  console.error('CV_SECRET must be 32 bytes, base64-encoded');
  process.exit(1);
}

const pdf = fs.readFileSync(pdfPath);
if (pdf.subarray(0, 5).toString() !== '%PDF-') {
  console.error('Not a PDF: ' + pdfPath);
  process.exit(1);
}

const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const body = Buffer.concat([cipher.update(pdf), cipher.final()]);
const blob = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');

const out = path.join(__dirname, '..', 'private', 'cv-' + lang + '.js');
fs.writeFileSync(
  out,
  '// Encrypted CV (' + lang + '), made by scripts/encrypt-cv.js. Unreadable without CV_SECRET.\n' +
    "module.exports = '" + blob + "';\n"
);
console.log('Wrote ' + path.relative(process.cwd(), out) + ' (' + pdf.length + ' bytes of PDF)');
