// Sceglie icona, nome e colore dello studio prima che parta l'app (era dentro index.html; fuori, la politica di sicurezza non ammette script scritti nella pagina).
(function () {
  var studio = 'tribu';
  try {
    var link = new URLSearchParams(location.search).get('studio');
    var salvato = localStorage.getItem('studio-app');
    if (link === 'tribu' || link === 'pozzo') studio = link;
    else if (location.hostname.indexOf('pozzo') !== -1) studio = 'pozzo';
    else if (salvato === 'tribu' || salvato === 'pozzo') studio = salvato;
  } catch (e) {}
  var p = studio === 'pozzo';
  var testa = document.head;
  function aggiungi(rel, href, tipo) { var l = document.createElement('link'); l.rel = rel; l.href = href; if (tipo) l.type = tipo; testa.appendChild(l); }
  aggiungi('manifest', '/manifest-' + studio + '.webmanifest');
  document.querySelector('link[rel="apple-touch-icon"]').href = p ? '/icons/pozzo-apple-touch-icon.png' : '/icons/apple-touch-icon.png';
  document.querySelector('link[rel="icon"]').href = p ? '/icons/pozzo-icon-192.png' : '/icons/icon-192.png';
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = p ? "Pozzo dell'Eternità" : 'Yoga Tribù';
  document.querySelector('meta[name="theme-color"]').content = p ? '#eef1f0' : '#f9f5f0';
  document.title = p ? "Pozzo dell'Eternità · App" : 'Yoga Tribù · App';
})();
