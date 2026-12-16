/*
 * Draws the Today card (Live Activity) artwork: one sky, sun/moon and hills
 * layer per part of the day. Run: node scripts/generate-activity-art.js
 * (needs Playwright with Chromium, a dev-only tool, not an app dependency).
 *
 * Every layer is a 250×190 pt canvas at 2x, faded out on the left so the
 * card's own colour shows behind the text. The sun/moon is its own layer so
 * the card can move it (rising in the morning, setting in the evening).
 */
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'assets', 'images', 'activity');
const W = 250;
const H = 190;

const SKY = {
  morning: [['#7FB8E0', 0], ['#F7C89B', 0.75], ['#FFE2B8', 1]],
  afternoon: [['#3E95D6', 0], ['#8CC8EE', 0.7], ['#CFEAF8', 1]],
  evening: [['#3A2C5E', 0], ['#C5566A', 0.5], ['#F39A5B', 0.85], ['#FFC27A', 1]],
  night: [['#0B1830', 0], ['#16294A', 0.7], ['#22395E', 1]],
};
const HILLS = { morning: ['#7DB585', '#4F8E5C'], afternoon: ['#86C27F', '#5A9A63'], evening: ['#5A4660', '#33293F'], night: ['#1E3A3A', '#122626'] };

// Fades, so the picture has no edges of its own: smoothly in from the left
// (clear under the text, solid on the right; an eased curve, so no visible
// band where the fade starts or stops) and softly in from the top (the card
// can be taller than the picture).
const ease = (x) => x * x * (3 - 2 * x);
const STOPS = Array.from({ length: 15 }, (_, i) => i / 14);
const H_FADE = STOPS.map((k) => `<stop offset="${(0.08 + k * 0.62).toFixed(3)}" stop-color="#fff" stop-opacity="${ease(k).toFixed(3)}"/>`).join('');
const V_FADE = STOPS.map((k) => `<stop offset="${(k * 0.3).toFixed(3)}" stop-color="#000" stop-opacity="${(1 - ease(k)).toFixed(3)}"/>`).join('');
const FADE = `<linearGradient id="fade" x1="0" x2="1" y1="0" y2="0">${H_FADE}</linearGradient><linearGradient id="top" x1="0" x2="0" y1="0" y2="1">${V_FADE}</linearGradient><mask id="m"><rect width="${W}" height="${H}" fill="url(#fade)"/><rect width="${W}" height="${H}" fill="url(#top)"/></mask>`;
const halo = (id, color, a) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

function sky(part) {
  const stops = SKY[part].map(([c, o]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  let extra = '';
  if (part === 'night') {
    const stars = [[120, 62, 1.2], [215, 105, 1.3], [186, 80, 1.4], [160, 98, 1], [105, 100, 1.1], [205, 20, 1.1], [238, 70, 1.2], [132, 30, 1]];
    extra += stars.map(([x, y, s], i) => `<circle cx="${x}" cy="${y}" r="${s}" fill="#FFF6E8" opacity="${0.55 + (i % 3) * 0.2}"/>`).join('');
    extra += '<path d="M200 128 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#FFF6E8"/>';
  }
  if (part === 'evening') {
    extra += '<g stroke="#FFD1A1" stroke-width="2.5" stroke-linecap="round" opacity=".55"><line x1="110" y1="92" x2="150" y2="92"/><line x1="190" y1="102" x2="238" y2="102"/></g>';
  }
  if (part === 'afternoon') {
    const cloud = (x, y, s) => `<g fill="#fff" opacity=".92"><ellipse cx="${x}" cy="${y}" rx="${22 * s}" ry="${10 * s}"/><circle cx="${x - 8 * s}" cy="${y - 6 * s}" r="${10 * s}"/><circle cx="${x + 7 * s}" cy="${y - 9 * s}" r="${12 * s}"/></g>`;
    extra += cloud(198, 112, 0.9) + cloud(106, 118, 0.7);
  }
  return `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>${FADE}</defs><g mask="url(#m)"><rect width="${W}" height="${H}" fill="url(#s)"/>${extra}</g>`;
}

// The sun/moon at its highest spot; the card moves it down with an offset.
function body(part) {
  if (part === 'morning') {
    const [cx, cy, r] = [162, 103, 22];
    let rays = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + 0.4;
      rays += `<line x1="${cx + Math.cos(a) * (r + 7)}" y1="${cy + Math.sin(a) * (r + 7)}" x2="${cx + Math.cos(a) * (r + 15)}" y2="${cy + Math.sin(a) * (r + 15)}" stroke="#FFB347" stroke-width="4" stroke-linecap="round" opacity=".9"/>`;
    }
    return `<defs>${halo('h', '#FFD27A', 0.55)}${FADE}</defs><g mask="url(#m)"><circle cx="${cx}" cy="${cy}" r="${r * 2.6}" fill="url(#h)"/>${rays}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFAA3B"/></g>`;
  }
  if (part === 'afternoon') {
    const [cx, cy, r] = [148, 78, 21];
    return `<defs>${halo('h', '#FFD27A', 0.55)}${FADE}</defs><g mask="url(#m)"><circle cx="${cx}" cy="${cy}" r="${r * 2.8}" fill="url(#h)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFD24A"/></g>`;
  }
  if (part === 'evening') {
    const [cx, cy, r] = [160, 128, 32];
    return `<defs>${halo('h', '#FF9A5A', 0.55)}${FADE}</defs><g mask="url(#m)"><circle cx="${cx}" cy="${cy}" r="${r * 2.4}" fill="url(#h)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#FF7A45"/></g>`;
  }
  const [cx, cy, r] = [156, 100, 22];
  return `<defs>${halo('h', '#FFF3DC', 0.25)}${FADE}<mask id="c"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${cx + 11}" cy="${cy - 8}" r="${r * 0.92}" fill="#000"/></mask></defs><g mask="url(#m)"><circle cx="${cx}" cy="${cy}" r="${r * 2.6}" fill="url(#h)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFF3DC" mask="url(#c)"/></g>`;
}

function hills(part) {
  const [a, b] = HILLS[part];
  return `<defs>${FADE}</defs><g mask="url(#m)"><path d="M0 190 L0 150 Q60 120 120 142 T250 128 L250 190Z" fill="${a}"/><path d="M40 190 Q110 150 170 166 T250 158 L250 190Z" fill="${b}"/></g>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  for (const part of Object.keys(SKY)) {
    for (const [layer, draw] of [['sky', sky], ['body', body], ['hills', hills]]) {
      await page.setContent(`<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${draw(part)}</svg></body></html>`);
      await page.screenshot({ path: path.join(OUT, `${part}-${layer}.png`), omitBackground: true });
    }
  }
  await browser.close();
})();
