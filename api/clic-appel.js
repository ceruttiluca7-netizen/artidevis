// Comptage des clics sur le numéro de téléphone des sites clients.
// Le plan gratuit de Vercel Web Analytics ne compte pas les événements
// personnalisés : chaque clic sur un lien tel: envoie ici une ligne, qui part
// dans le même journal Gmail que les demandes du formulaire ([LEAD]).
// IMPORTANT : métadonnées SEULEMENT (site, page, date). Aucune donnée du visiteur.
const { Resend } = require('resend');
const resend = new Resend(process.env.RESEND_API_KEY);

const LEDGER_TO = process.env.LEDGER_EMAIL || 'cerutti.luca7+leads@gmail.com';

// Sites autorisés : origine du navigateur → nom affiché dans le journal.
const SITES = {
  'https://asdebatiment.fr': 'AS de Bâtiment',
  'https://www.asdebatiment.fr': 'AS de Bâtiment',
  'https://technibois-agencement.fr': 'Technibois',
  'https://www.technibois-agencement.fr': 'Technibois',
  'https://lespaysagesdemandin.fr': 'Les Paysages de Mandin',
  'https://www.lespaysagesdemandin.fr': 'Les Paysages de Mandin',
  'https://maisonlaserbardy.fr': 'Maison Laser Bardy',
  'https://www.maisonlaserbardy.fr': 'Maison Laser Bardy',
  'https://gites-des-prelats.fr': 'Gîtes des Prélats',
  'https://www.gites-des-prelats.fr': 'Gîtes des Prélats',
  'https://gites-des-maff.fr': 'Gîtes des Maff',
  'https://www.gites-des-maff.fr': 'Gîtes des Maff',
  'https://luca-crtt.com': 'CRTT',
  'https://www.luca-crtt.com': 'CRTT',
};

// Anti-rafale : 3 clics par adresse IP et par heure au plus (instance chaude).
const RL = new Map();
function rateLimited(ip, max = 3, windowMs = 60 * 60 * 1000) {
  const now = Date.now();
  const hits = (RL.get(ip) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  RL.set(ip, hits);
  return hits.length > max;
}

function lirePage(body) {
  try {
    const data = typeof body === 'string' ? JSON.parse(body) : body || {};
    const page = String(data.page || '/').slice(0, 120);
    return /^\/[\w\-\/.]*$/.test(page) ? page : '/';
  } catch {
    return '/';
  }
}

module.exports = async (req, res) => {
  const origin = req.headers.origin || '';
  const nom = SITES[origin];
  if (nom) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).end();
  if (!nom) return res.status(403).end();

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnue';
  if (rateLimited(ip)) return res.status(204).end();

  const page = lirePage(req.body);
  try {
    const r = await resend.emails.send({
      from: 'Journal CRTT <notifications@luca-crtt.com>',
      to: LEDGER_TO,
      subject: `[APPEL] ${nom} · clic sur le numéro`,
      text: [
        `Client   : ${nom}`,
        `Date     : ${new Date().toISOString()}`,
        `Page     : ${page}`,
        '',
        'Clic sur le numéro de téléphone du site (ouvre l\'appel sur mobile).',
        'Un clic n\'est pas forcément un appel abouti.',
        'Journal automatique. Aucune donnee du visiteur n\'est conservee ici.',
      ].join('\n'),
    });
    if (r?.error) console.error('Appel ledger error:', JSON.stringify(r.error));
  } catch (e) {
    console.error('Appel ledger exception:', e);
  }
  return res.status(204).end();
};
