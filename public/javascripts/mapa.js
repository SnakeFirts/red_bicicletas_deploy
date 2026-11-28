// Mapa de bicicletas. Los datos llegan desde /bicicletas/datos (ruta protegida por sesión).
(function () {
  var HEX = {
    rojo: '#ef4444', azul: '#3b82f6', verde: '#22c55e', negro: '#111827', blanco: '#f3f4f6',
    amarillo: '#facc15', naranja: '#fb923c', morado: '#a855f7', gris: '#9ca3af', rosa: '#f472b6'
  };
  var TEGUCIGALPA = [14.0723, -87.1921];
  var csrf = document.querySelector('meta[name="csrf-token"]').content;

  var mapa = L.map('main_map').setView(TEGUCIGALPA, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapa);

  var lista = document.getElementById('lista_bicis');
  var contador = document.getElementById('contador');
  var vacio = document.getElementById('vacio');
  var buscar = document.getElementById('buscar');
  var bicis = []; // { datos, marcador, item }
  var seleccion = null;

  function colorDe(nombre) { return HEX[String(nombre).toLowerCase()] || '#f5a524'; }

  function agregar(b) {
    var marcador = L.circleMarker(b.ubicacion, {
      radius: 9, weight: 3, color: '#ffffff', fillColor: colorDe(b.color), fillOpacity: 1
    }).addTo(mapa);

    var popup = document.createElement('div');
    var titulo = document.createElement('strong');
    titulo.textContent = 'Bici #' + b.code;
    var detalle = document.createElement('div');
    detalle.textContent = b.color + ' · ' + b.modelo;
    popup.appendChild(titulo);
    popup.appendChild(detalle);
    marcador.bindPopup(popup);

    var item = document.createElement('li');
    item.tabIndex = 0;
    var punto = document.createElement('span');
    punto.className = 'punto';
    punto.style.background = colorDe(b.color);
    var texto = document.createElement('div');
    var cod = document.createElement('div');
    cod.className = 'item-codigo';
    cod.textContent = '#' + b.code;
    var det = document.createElement('div');
    det.className = 'item-detalle';
    det.textContent = b.color + ' · ' + b.modelo;
    texto.appendChild(cod);
    texto.appendChild(det);
    item.appendChild(punto);
    item.appendChild(texto);

    function ir() { mapa.flyTo(b.ubicacion, 16); marcador.openPopup(); }
    item.addEventListener('click', ir);
    item.addEventListener('keydown', function (e) { if (e.key === 'Enter') ir(); });

    lista.appendChild(item);
    bicis.push({ datos: b, marcador: marcador, item: item });
    refrescar();
  }

  function refrescar() {
    var q = buscar.value.trim().toLowerCase();
    var visibles = 0;
    bicis.forEach(function (x) {
      var d = x.datos;
      var coincide = !q || ('#' + d.code + ' ' + d.color + ' ' + d.modelo).toLowerCase().indexOf(q) !== -1;
      x.item.hidden = !coincide;
      if (coincide) { x.marcador.addTo(mapa); visibles++; } else { x.marcador.remove(); }
    });
    contador.textContent = String(visibles);
    vacio.hidden = bicis.length > 0;
  }
  buscar.addEventListener('input', refrescar);

  // Carga inicial
  fetch('/bicicletas/datos', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
    .then(function (res) {
      if (res.status === 401) { window.location = '/login'; throw new Error('sin sesión'); }
      return res.json();
    })
    .then(function (data) { data.bicicletas.forEach(agregar); })
    .catch(function (err) { console.error(err); });

  // Elegir ubicación con un clic para la bici nueva
  var fLat = document.getElementById('f_lat');
  var fLng = document.getElementById('f_lng');
  mapa.on('click', function (e) {
    fLat.value = e.latlng.lat.toFixed(6);
    fLng.value = e.latlng.lng.toFixed(6);
    if (seleccion) seleccion.setLatLng(e.latlng);
    else seleccion = L.circleMarker(e.latlng, { radius: 8, weight: 2, dashArray: '3 4', color: '#f5a524', fillOpacity: 0.15 }).addTo(mapa);
  });

  var form = document.getElementById('form_bici');
  var msg = document.getElementById('msg_form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!fLat.value) { msg.textContent = 'Primero haz clic en el mapa para elegir la ubicación.'; return; }
    fetch('/bicicletas', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-csrf-token': csrf },
      body: JSON.stringify({
        color: document.getElementById('f_color').value,
        modelo: document.getElementById('f_modelo').value,
        lat: fLat.value, lng: fLng.value
      })
    })
      .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, d: d }; }); })
      .then(function (r) {
        if (!r.ok) { msg.textContent = r.d.message || 'No se pudo guardar.'; return; }
        agregar(r.d.bicicleta);
        msg.textContent = 'Bicicleta #' + r.d.bicicleta.code + ' guardada.';
        fLat.value = ''; fLng.value = '';
        if (seleccion) { seleccion.remove(); seleccion = null; }
      })
      .catch(function () { msg.textContent = 'Error de red.'; });
  });
})();
