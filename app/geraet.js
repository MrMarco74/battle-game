// Prüft vor dem Start, ob das Gerät 3D zeichnen kann. Fehlt WebGL 2, gilt der Stil „Retro 2D“, statt dass das Bild schwarz bleibt (app/grafikstil.js).
// Auf sehr schwachen Grafikchips ist „Retro 2D“ nur die Voreinstellung, solange niemand selbst wählt.
// Gemessen 31.12.2026 auf Adreno 330 (Handy von 2014), Bilder je Sekunde in der ersten Mission / auf der Messkarte mit 96 Einheiten:
//   Voxel 12 / 6 · Voxel sparsam 32 / 11 · Retro 2D 43 / 38. Eine kleinere Auflösung (bis 0,5) ändert bei Voxel nichts.
// Läuft als gewöhnliches Skript vor app.js und ist bewusst in sehr altem JavaScript geschrieben, damit auch alte Browser die Meldung zeigen.
(function () {
  var TEXTE = {
    de: ['<h2>Battle konnte nicht starten</h2><p>Entweder ist dieser Browser zu alt, oder eine Datei wurde nicht geladen.</p><p>Lade die Seite neu. Hilft das nicht, aktualisiere den Browser oder nimm ein neueres Gerät.</p>', 'Neu laden'],
    en: ['<h2>Battle could not start</h2><p>Either this browser is too old, or a file did not load.</p><p>Reload the page. If that does not help, update the browser or use a newer device.</p>', 'Reload']
  };
  // Gemessen ist nur Adreno 330. Die übrigen Chips sind nach Bauart und Herstellerangaben ähnlich schnell oder langsamer
  var SCHWACH = /Adreno[^\d]*(?:[23]\d\d|405|50[456])\b|Mali-(?:4\d\d|T6\d\d|T720|T8[23]0)\b/i;
  function kann() {
    try {
      var g = document.createElement('canvas').getContext('webgl2'); if (!g) return false;
      var name = String(g.getParameter(g.RENDERER)), mehr = /WebKit/.test(name) && g.getExtension('WEBGL_debug_renderer_info'); if (mehr) name = String(g.getParameter(mehr.UNMASKED_RENDERER_WEBGL));
      if (SCHWACH.test(name)) self.battleSchwach = true;
      var frei = g.getExtension('WEBGL_lose_context'); if (frei) frei.loseContext(); // der Browser erlaubt nur wenige gleichzeitig
      return true;
    } catch (e) { return false; }
  }
  function melde() {
    var w = /[?&]sprache=(de|en)\b/.exec(location.search || ''), T = TEXTE[w ? w[1] : /^de/i.test(navigator.language || 'de') ? 'de' : 'en'];
    var b = document.getElementById('blatt'), d = document.createElement('div'), k = document.createElement('button');
    self.battleGeraet = 'start'; d.innerHTML = T[0]; k.className = 'haupt'; k.appendChild(document.createTextNode(T[1])); k.onclick = function () { location.reload(); };
    d.appendChild(k); b.className = 'offen'; b.innerHTML = ''; b.appendChild(d);
  }
  if (!kann()) self.battleOhne3d = true;
  // Bricht app.js ab, bevor es läuft, bliebe die Seite leer. Bilder und Filme zählen hier nicht.
  addEventListener('error', function (e) { if (!self.battle && !self.battleGeraet && (e.target === self || e.target.tagName === 'SCRIPT')) melde(); }, true);
})();
