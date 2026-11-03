// Controllo degli spazi del prototipo. Si incolla nella console del browser (o in javascript_tool) con /app-demo/ aperta.
// Trova: card attaccate ad altre card, titoli attaccati alla card sopra o sotto.
// Uso: window.__spazi(document.getElementById('studio-root'), 'etichetta') oppure con #screen per l'app degli allievi.
// Soglie: titolo sotto una card almeno 14 px, titolo sopra una card almeno 10 px, card vicine almeno 12 px.
// Nell'app vera (cartella app/) le schede si chiamano .scheda: il controllo le conosce già.
// Attenzione: dopo ogni cambio di scheda la barra si ridisegna, quindi cerca i pulsanti di nuovo (non riusare l'elenco preso prima).
window.__spazi = (root, et) => {
  const bad = [];
  const vis = el => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  const isBox = el => { const c = getComputedStyle(el); return (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || parseFloat(c.borderTopWidth) > 0.5 || c.boxShadow !== 'none'; };
  const prevV = el => { let p = el.previousElementSibling; while (p && !vis(p)) p = p.previousElementSibling; return p; };
  const nextV = el => { let n = el.nextElementSibling; while (n && !vis(n)) n = n.nextElementSibling; return n; };
  const BOX = '.card, .scheda, section, .cash, .pc-c, .pl-evd, .bform, .req, .group, details, .wrapst, .sc-miss, .shared';
  const lastBox = el => { let x = el; for (let i = 0; i < 4; i++) { if (isBox(x) && x.matches(BOX)) return x; const c = [...x.children].filter(vis); if (!c.length) break; x = c[c.length - 1]; } return el; };
  for (const h of [...root.querySelectorAll('h1,h2,h3,h4,.eyebrow,.hello,.hi')].filter(vis)) {
    if (h.closest('.card, .scheda, .pl-evd, .bform, .pc-c, .group, .sheet-card, .smodal-card, details, .req, .cash-r')) continue;
    let top = h; while (top.parentElement && top.parentElement !== root && !prevV(top) && !top.matches('section, .card')) top = top.parentElement;
    const p = prevV(top), r = h.getBoundingClientRect();
    if (p) { const pb = lastBox(p); if (isBox(pb)) { const g = r.top - pb.getBoundingClientRect().bottom; if (g >= -1 && g < 14) bad.push(et + ' | titolo sotto una card ' + Math.round(g) + 'px | ' + h.innerText.slice(0, 26).replace(/\n/g, ' ')); } }
    const n = nextV(h); if (n && isBox(n) && !n.matches('button, a, .btn, .chip, .seg, .chips')) { const g = n.getBoundingClientRect().top - r.bottom; if (g >= -1 && g < 10) bad.push(et + ' | titolo sopra una card ' + Math.round(g) + 'px | ' + h.innerText.slice(0, 26).replace(/\n/g, ' ')); }
  }
  const boxes = [...root.querySelectorAll('.card, .scheda, .cash, .pc-c, .pl-evd, .bform, .req, .group')].filter(e => vis(e) && !e.parentElement.closest('.card, .scheda, .scheda, .pl-evd, .bform, .req, .group'));
  for (const b of boxes) { const p = prevV(b); if (p && boxes.includes(p)) { const g = b.getBoundingClientRect().top - p.getBoundingClientRect().bottom; if (g >= -1 && g < 12) bad.push(et + ' | card attaccata alla card sopra ' + Math.round(g) + 'px | ' + b.innerText.slice(0, 22).replace(/\n/g, ' ')); } }
  return bad;
};
