/* carrito.js — Carrito de pedido: el cliente elige productos y cantidades y envía el pedido por WhatsApp.
   Se usa en productos.html. Necesita config.js (opcional: sin él no muestra la promo).
   Si el producto tiene <p class="precio">S/ 45.00</p> se suma al total; si no, se cotiza por WhatsApp. */
(function () {
  'use strict';

  if (typeof HTMLDialogElement === 'undefined') return;

  var TELEFONO = '51930438700';
  var CLAVE = 'carritoVanidades';
  var CLAVE_DATOS = 'carritoDatosVanidades';
  var MAX_CANTIDAD = 20;
  var PROMO = window.PROMO || null;

  var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.producto'));
  if (!tarjetas.length) return;

  /* ---------- 1. Catálogo de la página ---------- */
  function idDe(t) {
    var img = t.querySelector('img');
    return img ? img.getAttribute('src').split('/').pop() : '';
  }
  function categoriaDe(t) {
    var sec = t.closest('.seccion-productos');
    return sec ? sec.id : '';
  }
  function precioDe(t) {
    var p = t.querySelector('.precio');
    if (!p) return null;
    var txt = p.textContent.replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.');
    var n = parseFloat(txt);
    return isNaN(n) ? null : n;
  }
  function moneda(n) { return 'S/ ' + n.toFixed(2); }

  var catalogo = {};
  tarjetas.forEach(function (t) {
    var id = idDe(t);
    var h3 = t.querySelector('h3');
    if (!id || !h3) return;
    var actual = catalogo[id];
    var precio = precioDe(t);
    if (!actual) {
      catalogo[id] = { id: id, nombre: h3.textContent.trim(), categoria: categoriaDe(t),
                       img: t.querySelector('img').getAttribute('src'), precio: precio };
    } else {
      if (actual.categoria === 'favoritos') actual.categoria = categoriaDe(t);   /* manda la categoría real */
      if (actual.precio === null && precio !== null) actual.precio = precio;
    }
  });

  /* ---------- 2. Carrito guardado en el navegador: { id: cantidad } ---------- */
  function leer() {
    try {
      var v = JSON.parse(localStorage.getItem(CLAVE) || '{}');
      var limpio = {};
      Object.keys(v || {}).forEach(function (id) {
        var n = parseInt(v[id], 10);
        if (catalogo[id] && n > 0) limpio[id] = Math.min(n, MAX_CANTIDAD);
      });
      return limpio;
    } catch (e) { return {}; }
  }
  var items = leer();
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(items)); } catch (e) {} }

  var datos = { nombre: '', pago: 'Aún no lo sé' };
  try { var d = JSON.parse(localStorage.getItem(CLAVE_DATOS) || '{}'); if (d) { datos.nombre = d.nombre || ''; datos.pago = d.pago || datos.pago; } } catch (e) {}
  function guardarDatos() { try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos)); } catch (e) {} }

  function ids() { return Object.keys(items); }
  function unidades() { return ids().reduce(function (s, id) { return s + items[id]; }, 0); }

  /* ---------- 3. Promo (la misma de la lista) ---------- */
  function promoVigente() { return !!PROMO && (!PROMO.fin || new Date() <= new Date(PROMO.fin)); }
  function juguetes() {
    return ids().reduce(function (s, id) { return s + (catalogo[id].categoria === PROMO.categoria ? items[id] : 0); }, 0);
  }
  function textoPromo() {
    if (!promoVigente()) return '';
    var n = juguetes(), faltan = PROMO.minimo - n;
    if (n >= PROMO.minimo) return '🎄 ¡Tu pedido califica para la promo de Navidad (' + PROMO.resumen + ')! Te la confirmamos por WhatsApp.';
    if (n > 0) return '🎄 Agrega ' + faltan + (faltan === 1 ? ' juguete más' : ' juguetes más') + ' y aprovecha la promo de Navidad (' + PROMO.resumen + ').';
    return '';
  }

  /* ---------- 4. Elementos que crea el script ---------- */
  var ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM1 2v2h2l3.6 7.6-1.35 2.45C5.1 14.37 5 14.68 5 15c0 1.1.9 2 2 2h12v-2H7.42a.25.25 0 0 1-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1z"/></svg>';

  var botones = [];
  tarjetas.forEach(function (t) {
    var id = idDe(t);
    var info = t.querySelector('.producto-info');
    if (!catalogo[id] || !info) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-rosa btn-carrito';
    b.setAttribute('data-id', id);
    b.innerHTML = ICONO + '<span class="btn-carrito-texto">Agregar al carrito</span>';
    b.addEventListener('click', function () { agregar(id, 1, b); });

    var wa = info.querySelector('.btn-wa');          /* los dos botones van juntos abajo de la tarjeta */
    var cont = document.createElement('div');
    cont.className = 'acciones-producto';
    if (wa) { info.insertBefore(cont, wa); cont.appendChild(b); cont.appendChild(wa); }
    else { info.appendChild(cont); cont.appendChild(b); }
    botones.push(b);
  });

  var flotante = document.createElement('button');
  flotante.type = 'button';
  flotante.className = 'carrito-flotante';
  flotante.hidden = true;
  flotante.setAttribute('aria-haspopup', 'dialog');
  flotante.innerHTML = ICONO + '<span>Carrito</span><span class="carrito-contador" aria-hidden="true">0</span>';
  document.body.appendChild(flotante);

  var panel = document.createElement('dialog');
  panel.className = 'carrito-panel';
  panel.setAttribute('aria-labelledby', 'carrito-titulo');
  panel.innerHTML =
    '<div class="carrito-interior">' +
      '<div class="carrito-cabecera">' +
        '<h2 id="carrito-titulo">Mi carrito</h2>' +
        '<button type="button" class="carrito-cerrar" aria-label="Cerrar carrito">✕</button>' +
      '</div>' +
      '<ul class="carrito-items"></ul>' +
      '<p class="carrito-vacio">Tu carrito está vacío. Toca «Agregar al carrito» en los productos que quieras pedir.</p>' +
      '<div class="carrito-resumen" hidden>' +
        '<p class="carrito-promo" hidden></p>' +
        '<p class="carrito-total"></p>' +
        '<p class="carrito-nota"></p>' +
        '<div class="carrito-datos">' +
          '<label>Tu nombre (opcional)<input type="text" class="carrito-nombre" maxlength="60" autocomplete="given-name"></label>' +
          '<label>Forma de pago<select class="carrito-pago">' +
            '<option>Aún no lo sé</option><option>Yape</option><option>Plin</option><option>Efectivo</option>' +
          '</select></label>' +
        '</div>' +
        '<a class="btn btn-wa carrito-enviar" target="_blank" rel="noopener">' +
          '<img src="Imagenes/icons8-whatsapp-48.png" alt="" width="22" height="22"> Enviar pedido por WhatsApp</a>' +
        '<button type="button" class="carrito-vaciar">Vaciar carrito</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(panel);

  var aviso = document.createElement('div');
  aviso.className = 'carrito-aviso';
  aviso.innerHTML = ICONO + '<span class="carrito-aviso-texto"></span><button type="button" class="carrito-aviso-ver">Ver carrito</button>';
  document.body.appendChild(aviso);

  var estado = document.createElement('p');          /* avisos para lectores de pantalla */
  estado.className = 'solo-lector';
  estado.setAttribute('aria-live', 'polite');
  document.body.appendChild(estado);

  var ul = panel.querySelector('.carrito-items');
  var vacio = panel.querySelector('.carrito-vacio');
  var resumen = panel.querySelector('.carrito-resumen');
  var promoEl = panel.querySelector('.carrito-promo');
  var totalEl = panel.querySelector('.carrito-total');
  var notaEl = panel.querySelector('.carrito-nota');
  var enviar = panel.querySelector('.carrito-enviar');
  var inNombre = panel.querySelector('.carrito-nombre');
  var inPago = panel.querySelector('.carrito-pago');
  inNombre.value = datos.nombre;
  inPago.value = datos.pago;
  if (inPago.value !== datos.pago) inPago.selectedIndex = 0;

  /* ---------- 5. Efectos ---------- */
  var REDUCIR = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function rebotar() {
    [flotante, flotante.querySelector('.carrito-contador')].forEach(function (el) {
      el.classList.remove('rebota');
      void el.offsetWidth;
      el.classList.add('rebota');
    });
  }

  function volar(boton, id) {
    if (REDUCIR || !boton.animate) { rebotar(); return; }
    var r = boton.getBoundingClientRect(), m = flotante.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (m.left + m.width / 2) - cx, dy = (m.top + m.height / 2) - cy;
    var f = document.createElement('div');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;z-index:95;pointer-events:none;width:56px;height:56px;border-radius:50%;' +
      'left:' + (cx - 28) + 'px;top:' + (cy - 28) + 'px;border:3px solid #fff;background:#fff center/cover no-repeat url("' + catalogo[id].img + '");' +
      'box-shadow:0 6px 16px rgba(42,20,32,.45);';
    document.body.appendChild(f);
    var a = f.animate([
      { transform: 'translate(0,0) scale(.6)', opacity: 1, offset: 0 },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 60) + 'px) scale(1.15)', opacity: 1, offset: 0.4 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.3)', opacity: .85, offset: 1 }
    ], { duration: 800, easing: 'ease-in-out', fill: 'both' });
    a.onfinish = function () { f.remove(); rebotar(); };
  }

  var avisoTimer;
  function avisar(texto, conVer) {
    var otro = document.querySelector('.lista-aviso');           /* el aviso de "Mi lista" no debe quedar debajo */
    if (otro) otro.classList.remove('visible');
    aviso.querySelector('.carrito-aviso-texto').textContent = texto;
    aviso.querySelector('.carrito-aviso-ver').hidden = !conVer;
    aviso.classList.add('visible');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { aviso.classList.remove('visible'); }, 3200);
  }

  /* ---------- 6. Acciones ---------- */
  function armarMensaje() {
    var l = ['Hola, quisiera hacer este pedido:', ''];
    var total = 0, hayPrecio = false;
    ids().forEach(function (id, i) {
      var p = catalogo[id], q = items[id];
      var linea = (i + 1) + '. ' + q + ' x ' + p.nombre;
      if (p.precio !== null) { linea += ' (' + moneda(p.precio) + ' c/u)'; total += p.precio * q; hayPrecio = true; }
      l.push(linea);
    });
    if (hayPrecio) l.push('', 'Total con precio publicado: ' + moneda(total));
    if (promoVigente() && juguetes() >= PROMO.minimo) l.push('', 'Quiero aprovechar la promo de Navidad (' + PROMO.resumen + ').');
    l.push('');
    if (datos.nombre.trim()) l.push('Mi nombre: ' + datos.nombre.trim());
    if (datos.pago && datos.pago !== 'Aún no lo sé') l.push('Forma de pago: ' + datos.pago);
    l.push('¿Me confirman disponibilidad, precio y entrega?');
    return l.join('\n');
  }

  function agregar(id, n, origen) {
    if (!catalogo[id]) return;
    var antes = items[id] || 0;
    items[id] = Math.min(antes + (n || 1), MAX_CANTIDAD);
    guardar();
    actualizar();
    if (items[id] === antes) { avisar('Máximo ' + MAX_CANTIDAD + ' unidades por producto', false); return; }
    if (origen) { volar(origen, id); avisar('Agregado al carrito', true); }
    estado.textContent = 'Agregado al carrito: ' + catalogo[id].nombre + '. Tienes ' + unidades() + (unidades() === 1 ? ' producto.' : ' productos.');
  }

  function cambiar(id, delta) {
    var n = (items[id] || 0) + delta;
    if (n < 1) return;
    items[id] = Math.min(n, MAX_CANTIDAD);
    guardar();
    actualizar();
  }
  function quitar(id) {
    delete items[id];
    guardar();
    actualizar();
    estado.textContent = 'Quitado del carrito: ' + catalogo[id].nombre + '.';
  }

  function dibujarPanel() {
    ul.innerHTML = '';
    ids().forEach(function (id) {
      var p = catalogo[id], q = items[id];
      var li = document.createElement('li');
      li.className = 'carrito-item';

      var foto = document.createElement('img');
      foto.src = p.img; foto.alt = ''; foto.width = 56; foto.height = 56;

      var texto = document.createElement('div');
      texto.className = 'carrito-item-texto';
      var nom = document.createElement('strong'); nom.textContent = p.nombre;
      var pre = document.createElement('span');
      pre.textContent = p.precio !== null ? moneda(p.precio) + ' c/u' : 'Precio por confirmar';
      texto.appendChild(nom); texto.appendChild(pre);

      var cant = document.createElement('div');
      cant.className = 'carrito-cant';
      cant.innerHTML =
        '<button type="button" class="carrito-menos" aria-label="Quitar una unidad de ' + p.nombre.replace(/"/g, '&quot;') + '"' + (q <= 1 ? ' disabled' : '') + '>−</button>' +
        '<span aria-live="polite">' + q + '</span>' +
        '<button type="button" class="carrito-mas" aria-label="Agregar una unidad de ' + p.nombre.replace(/"/g, '&quot;') + '"' + (q >= MAX_CANTIDAD ? ' disabled' : '') + '>+</button>';
      cant.querySelector('.carrito-menos').setAttribute('data-id', id);
      cant.querySelector('.carrito-mas').setAttribute('data-id', id);

      var x = document.createElement('button');
      x.type = 'button'; x.className = 'carrito-quitar'; x.setAttribute('data-id', id);
      x.setAttribute('aria-label', 'Quitar del carrito: ' + p.nombre); x.textContent = '✕';

      li.appendChild(foto); li.appendChild(texto); li.appendChild(cant); li.appendChild(x);
      ul.appendChild(li);
    });

    var hay = ids().length > 0;
    ul.hidden = !hay;
    vacio.hidden = hay;
    resumen.hidden = !hay;

    var total = 0, conPrecio = 0, sinPrecio = 0;
    ids().forEach(function (id) {
      if (catalogo[id].precio !== null) { total += catalogo[id].precio * items[id]; conPrecio++; } else sinPrecio++;
    });
    totalEl.hidden = !conPrecio;
    totalEl.textContent = conPrecio ? 'Total con precio publicado: ' + moneda(total) : '';
    notaEl.hidden = !hay;
    notaEl.textContent = sinPrecio
      ? (conPrecio ? 'Los demás productos' : 'Los precios') + ' te los confirmamos por WhatsApp junto con la disponibilidad y la entrega.'
      : 'Te confirmamos disponibilidad y entrega por WhatsApp.';
    var t = textoPromo();
    promoEl.textContent = t;
    promoEl.hidden = !t;
    enviar.href = 'https://wa.me/' + TELEFONO + '?text=' + encodeURIComponent(armarMensaje());
  }

  function actualizar() {
    botones.forEach(function (b) {
      var id = b.getAttribute('data-id'), q = items[id] || 0;
      b.classList.toggle('en-carrito', q > 0);
      b.querySelector('.btn-carrito-texto').textContent = q > 0 ? 'En el carrito (' + q + ')' : 'Agregar al carrito';
      b.setAttribute('aria-label', (q > 0 ? 'Agregar otra unidad al carrito, ya tienes ' + q + ': ' : 'Agregar al carrito: ') + catalogo[id].nombre);
    });
    var n = unidades();
    flotante.hidden = n === 0;
    flotante.querySelector('.carrito-contador').textContent = n;
    flotante.setAttribute('aria-label', 'Carrito, ' + n + (n === 1 ? ' producto' : ' productos'));
    dibujarPanel();
  }

  function abrir() {
    dibujarPanel();
    aviso.classList.remove('visible');
    if (!panel.open) panel.showModal();
  }

  flotante.addEventListener('click', abrir);
  aviso.querySelector('.carrito-aviso-ver').addEventListener('click', abrir);

  panel.addEventListener('click', function (e) {
    if (e.target === panel || e.target.closest('.carrito-cerrar')) { panel.close(); return; }
    var mas = e.target.closest('.carrito-mas');
    if (mas) { cambiar(mas.getAttribute('data-id'), 1); return; }
    var menos = e.target.closest('.carrito-menos');
    if (menos) { cambiar(menos.getAttribute('data-id'), -1); return; }
    var q = e.target.closest('.carrito-quitar');
    if (q) { quitar(q.getAttribute('data-id')); return; }
    if (e.target.closest('.carrito-vaciar')) {
      items = {};
      guardar();
      actualizar();
      estado.textContent = 'Tu carrito quedó vacío.';
    }
  });
  inNombre.addEventListener('input', function () { datos.nombre = inNombre.value; guardarDatos(); dibujarPanel(); });
  inPago.addEventListener('change', function () { datos.pago = inPago.value; guardarDatos(); dibujarPanel(); });

  /* Lo usa lista.js: «Pasar todo al carrito» */
  window.Carrito = {
    agregarVarios: function (lista) {
      var nuevos = 0;
      lista.forEach(function (id) { if (catalogo[id] && !items[id]) { items[id] = 1; nuevos++; } });
      guardar();
      actualizar();
      if (nuevos) { rebotar(); estado.textContent = nuevos + (nuevos === 1 ? ' producto pasó' : ' productos pasaron') + ' a tu carrito.'; }
      return nuevos;
    },
    abrir: abrir
  };

  actualizar();
})();
