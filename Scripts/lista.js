/* lista.js — Lista de consulta: el cliente guarda productos y los envía por WhatsApp.
   Se usa en productos.html. Necesita config.js (opcional: sin él no muestra la promo). */
(function () {
  'use strict';

  if (typeof HTMLDialogElement === 'undefined') return;

  var TELEFONO = '51930438700';
  var CLAVE = 'listaConsultaVanidades';
  var PROMO = window.PROMO || null;

  var tarjetas = Array.prototype.slice.call(document.querySelectorAll('.producto'));
  if (!tarjetas.length) return;

  /* ---------- 1. Catálogo de la página: id (nombre de la imagen) -> datos ---------- */
  function idDe(tarjeta) {
    var img = tarjeta.querySelector('img');
    var src = img ? img.getAttribute('src') : '';
    return src.split('/').pop();
  }
  function categoriaDe(tarjeta) {
    var sec = tarjeta.closest('.seccion-productos');
    return sec ? sec.id : '';
  }

  var catalogo = {};
  tarjetas.forEach(function (t) {
    var id = idDe(t);
    var titulo = t.querySelector('h3');
    if (!id || !titulo) return;
    var actual = catalogo[id];
    /* Si un producto sale en "Favoritos" y en su categoría, manda la categoría real */
    if (!actual || actual.categoria === 'favoritos') {
      catalogo[id] = { id: id, nombre: titulo.textContent.trim(), categoria: categoriaDe(t) };
    }
  });

  /* ---------- 2. Lista guardada en el navegador ---------- */
  function leer() {
    try {
      var v = JSON.parse(localStorage.getItem(CLAVE) || '[]');
      return Array.isArray(v) ? v.filter(function (id) { return catalogo[id]; }) : [];
    } catch (e) { return []; }
  }
  var lista = leer();
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch (e) {}
  }

  /* ---------- 3. Promo ---------- */
  function promoVigente() {
    return !!PROMO && (!PROMO.fin || new Date() <= new Date(PROMO.fin));
  }
  function juguetesEnLista(ids) {
    return (ids || lista).filter(function (id) { return catalogo[id].categoria === PROMO.categoria; }).length;
  }

  /* ---------- 4. Elementos que crea el script ---------- */
  var CORAZON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

  var botones = [];
  tarjetas.forEach(function (t) {
    var id = idDe(t);
    if (!catalogo[id]) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-lista';
    b.setAttribute('data-id', id);
    b.innerHTML = CORAZON;
    b.addEventListener('click', function () { alternar(id, b); });
    t.appendChild(b);
    botones.push(b);
  });

  var flotante = document.createElement('button');
  flotante.type = 'button';
  flotante.className = 'lista-flotante';
  flotante.hidden = true;
  flotante.setAttribute('aria-haspopup', 'dialog');
  flotante.innerHTML = CORAZON + '<span>Mi lista</span><span class="lista-contador" aria-hidden="true">0</span>';
  document.body.appendChild(flotante);

  var panel = document.createElement('dialog');
  panel.className = 'lista-panel';
  panel.setAttribute('aria-labelledby', 'lista-titulo');
  panel.innerHTML =
    '<div class="lista-interior">' +
      '<div class="lista-cabecera">' +
        '<h2 id="lista-titulo">Mi lista de consulta</h2>' +
        '<button type="button" class="lista-cerrar" aria-label="Cerrar lista">✕</button>' +
      '</div>' +
      '<p class="lista-ayuda">Guarda lo que te interesa y consúltalo todo junto por WhatsApp.</p>' +
      '<ul class="lista-items"></ul>' +
      '<p class="lista-vacia">Aún no guardaste productos. Toca el corazón en cada producto para agregarlo.</p>' +
      '<p class="lista-promo" hidden></p>' +
      '<div class="lista-acciones">' +
        '<a class="btn btn-wa lista-enviar" target="_blank" rel="noopener">' +
          '<img src="Imagenes/icons8-whatsapp-48.png" alt="" width="22" height="22"> Enviar lista por WhatsApp</a>' +
        '<button type="button" class="lista-al-carrito">🛒 Pasar todo al carrito</button>' +
        '<button type="button" class="lista-compartir">🎁 Compartir mi lista con alguien</button>' +
        '<button type="button" class="lista-vaciar">Vaciar lista</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(panel);

  var estado = document.createElement('p');          /* avisos para lectores de pantalla */
  estado.className = 'solo-lector';
  estado.setAttribute('aria-live', 'polite');
  document.body.appendChild(estado);

  var ul = panel.querySelector('.lista-items');
  var vacia = panel.querySelector('.lista-vacia');
  var promo = panel.querySelector('.lista-promo');
  var acciones = panel.querySelector('.lista-acciones');
  var enviar = panel.querySelector('.lista-enviar');


  /* ---------- 4b. Efectos: latido, chispas, corazón volador y aviso ---------- */
  var REDUCIR = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var COLORES = ['#C93565', '#E8C070', '#FF8FB1', '#A72A52'];

  function capa(estilo) {
    var d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;pointer-events:none;z-index:90;' + estilo;
    document.body.appendChild(d);
    return d;
  }
  function limpiar(el, anim) { anim.onfinish = function () { el.remove(); }; }

  function rebotarFlotante() {
    [flotante, flotante.querySelector('.lista-contador')].forEach(function (el) {
      el.classList.remove('rebota');
      void el.offsetWidth;
      el.classList.add('rebota');
    });
  }

  function celebrar(b) {
    b.classList.remove('latido');
    void b.offsetWidth;
    b.classList.add('latido');
    if (REDUCIR || !b.animate) { rebotarFlotante(); return; }

    var r = b.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;

    /* onda que se expande */
    var anillo = capa('left:' + (cx - 22) + 'px;top:' + (cy - 22) + 'px;width:44px;height:44px;border-radius:50%;border:3px solid #C93565;');
    limpiar(anillo, anillo.animate(
      [{ transform: 'scale(.7)', opacity: .9 }, { transform: 'scale(2.6)', opacity: 0 }],
      { duration: 650, easing: 'ease-out' }));

    /* mini corazones que salen disparados */
    for (var n = 0; n < 10; n++) {
      var ang = (n / 10) * Math.PI * 2 + Math.random() * 0.5;
      var dist = 38 + Math.random() * 30;
      var chispa = capa('left:' + cx + 'px;top:' + cy + 'px;line-height:1;font-size:' + (12 + Math.random() * 10) +
                        'px;color:' + COLORES[n % COLORES.length] + ';');
      chispa.textContent = '♥';
      limpiar(chispa, chispa.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + Math.sin(ang) * dist + 'px)) scale(1.1) rotate(' + (Math.random() * 60 - 30) + 'deg)', opacity: 0 }
      ], { duration: 750 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)' }));
    }

    /* corazón grande que vuela hasta "Mi lista" */
    var meta = flotante.getBoundingClientRect();
    var dx = (meta.left + meta.width / 2) - cx, dy = (meta.top + meta.height / 2) - cy;
    var volador = capa('left:' + (cx - 16) + 'px;top:' + (cy - 16) + 'px;width:32px;height:32px;z-index:95;filter:drop-shadow(0 3px 6px rgba(42,20,32,.4));');
    volador.innerHTML = CORAZON;
    var sv = volador.firstChild;
    sv.style.cssText = 'width:100%;height:100%;fill:#C93565;stroke:#fff;stroke-width:1.5;';
    var vuelo = volador.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0 },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 70) + 'px) scale(1.5)', opacity: 1, offset: 0.45 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: .9, offset: 1 }
    ], { duration: 800, delay: 220, easing: 'ease-in-out', fill: 'both' });
    vuelo.onfinish = function () { volador.remove(); rebotarFlotante(); };
  }

  var aviso = document.createElement('div');
  aviso.className = 'lista-aviso';
  aviso.innerHTML = CORAZON + '<span class="lista-aviso-texto"></span><button type="button" class="lista-aviso-ver">Ver lista</button>';
  document.body.appendChild(aviso);
  var avisoTimer;
  function avisar(texto, conVer) {
    aviso.querySelector('.lista-aviso-texto').textContent = texto;
    aviso.querySelector('.lista-aviso-ver').hidden = !conVer;
    aviso.classList.add('visible');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(function () { aviso.classList.remove('visible'); }, 3200);
  }
  aviso.querySelector('.lista-aviso-ver').addEventListener('click', function () {
    aviso.classList.remove('visible');
    dibujarPanel();
    panel.showModal();
  });

  /* ---------- 4c. Compartir la lista con un enlace ---------- */
  function enlaceLista(ids) {
    var base = location.href.split('#')[0].split('?')[0];
    return base + '?lista=' + encodeURIComponent(ids.join(','));
  }

  function compartir(boton) {
    var url = enlaceLista(lista);
    var texto = 'Mira mi lista de regalos en C&R Vanidades Store 🎁';
    function listo(msg) {
      var original = boton.getAttribute('data-texto') || boton.textContent;
      boton.setAttribute('data-texto', original);
      boton.textContent = msg;
      estado.textContent = msg;
      setTimeout(function () { boton.textContent = original; }, 2500);
    }
    if (navigator.share) {
      navigator.share({ title: 'Mi lista - C&R Vanidades Store', text: texto, url: url }).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { listo('✓ Enlace copiado'); },
                                              function () { window.prompt('Copia este enlace:', url); });
    } else {
      window.prompt('Copia este enlace:', url);
    }
  }

  /* Si alguien abre un enlace compartido (?lista=...), mostramos esa lista */
  function mostrarCompartida() {
    var param = '';
    try { param = new URLSearchParams(location.search).get('lista') || ''; } catch (e) {}
    var ids = param.split(',').filter(function (id, i, a) { return catalogo[id] && a.indexOf(id) === i; });
    if (!ids.length) return;

    var d = document.createElement('dialog');
    d.className = 'lista-panel';
    d.setAttribute('aria-labelledby', 'compartida-titulo');
    d.innerHTML =
      '<div class="lista-interior">' +
        '<div class="lista-cabecera"><h2 id="compartida-titulo">🎁 Te compartieron una lista</h2>' +
        '<button type="button" class="lista-cerrar" aria-label="Cerrar">✕</button></div>' +
        '<p class="lista-ayuda">Estos son los productos que le gustaron a esa persona. Puedes guardarlos en tu lista o consultarlos por WhatsApp.</p>' +
        '<ul class="lista-items solo-lectura"></ul>' +
        '<div class="lista-acciones">' +
          '<button type="button" class="btn lista-guardar-compartida">Guardar en mi lista</button>' +
          '<a class="btn btn-wa" target="_blank" rel="noopener">' +
            '<img src="Imagenes/icons8-whatsapp-48.png" alt="" width="22" height="22"> Consultar por WhatsApp</a>' +
        '</div>' +
      '</div>';
    var u = d.querySelector('.lista-items');
    ids.forEach(function (id) {
      var li = document.createElement('li');
      li.textContent = catalogo[id].nombre;
      u.appendChild(li);
    });
    d.querySelector('.btn-wa').href = 'https://wa.me/' + TELEFONO + '?text=' + encodeURIComponent(armarMensaje(ids));
    document.body.appendChild(d);

    function cerrar() {
      d.close();
      try { history.replaceState(null, '', location.href.split('?')[0].split('#')[0]); } catch (e) {}
    }
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('.lista-cerrar')) { cerrar(); return; }
      if (e.target.closest('.lista-guardar-compartida')) {
        var nuevos = 0;
        ids.forEach(function (id) { if (lista.indexOf(id) === -1) { lista.push(id); nuevos++; } });
        guardar();
        actualizar();
        cerrar();
        avisar(nuevos ? nuevos + (nuevos === 1 ? ' producto guardado' : ' productos guardados') + ' en tu lista' : 'Ya los tenías en tu lista', nuevos > 0);
        if (nuevos) rebotarFlotante();
      }
    });
    setTimeout(function () { d.showModal(); }, 500);
  }

  /* ---------- 5. Acciones ---------- */
  function alternar(id, origen) {
    var i = lista.indexOf(id);
    if (i > -1) lista.splice(i, 1); else lista.push(id);
    guardar();
    actualizar();
    if (origen) {                         /* vino del corazón de una tarjeta (no del panel) */
      if (i === -1) { celebrar(origen); avisar('Agregado a tu lista', true); }
      else avisar('Quitado de tu lista', false);
    }
    estado.textContent = (i > -1 ? 'Quitado de tu lista: ' : 'Agregado a tu lista: ') + catalogo[id].nombre +
      '. Tu lista tiene ' + lista.length + (lista.length === 1 ? ' producto.' : ' productos.');
  }

  function armarMensaje(ids) {
    ids = ids || lista;
    var l = ['Hola, quisiera consultar por estos productos:', ''];
    ids.forEach(function (id, i) { l.push((i + 1) + '. ' + catalogo[id].nombre); });
    if (promoVigente() && juguetesEnLista(ids) >= PROMO.minimo) {
      l.push('', 'Quiero aprovechar la promo de Navidad (' + PROMO.resumen + ').');
    }
    l.push('', '¿Me confirman disponibilidad y precio?');
    return l.join('\n');
  }

  function textoPromo() {
    if (!promoVigente()) return '';
    var n = juguetesEnLista();
    var faltan = PROMO.minimo - n;
    if (n >= PROMO.minimo) {
      return '🎄 ¡Tu lista califica para la promo de Navidad (' + PROMO.resumen + ')! Te la confirmamos por WhatsApp.';
    }
    if (n > 0) {
      return '🎄 Agrega ' + faltan + (faltan === 1 ? ' juguete más' : ' juguetes más') +
        ' y aprovecha la promo de Navidad (' + PROMO.resumen + ').';
    }
    return '';
  }

  function dibujarPanel() {
    ul.innerHTML = '';
    lista.forEach(function (id) {
      var li = document.createElement('li');
      var nombre = document.createElement('span');
      nombre.textContent = catalogo[id].nombre;
      var q = document.createElement('button');
      q.type = 'button';
      q.className = 'lista-quitar';
      q.setAttribute('data-id', id);
      q.setAttribute('aria-label', 'Quitar de la lista: ' + catalogo[id].nombre);
      q.textContent = '✕';
      li.appendChild(nombre);
      li.appendChild(q);
      ul.appendChild(li);
    });
    var hay = lista.length > 0;
    ul.hidden = !hay;
    vacia.hidden = hay;
    acciones.hidden = !hay;
    panel.querySelector('.lista-al-carrito').hidden = !window.Carrito;   /* solo si existe carrito.js */
    enviar.href = 'https://wa.me/' + TELEFONO + '?text=' + encodeURIComponent(armarMensaje());
    var t = textoPromo();
    promo.textContent = t;
    promo.hidden = !t;
  }

  function actualizar() {
    botones.forEach(function (b) {
      var id = b.getAttribute('data-id');
      var activo = lista.indexOf(id) > -1;
      b.classList.toggle('activo', activo);
      b.setAttribute('aria-pressed', activo ? 'true' : 'false');
      b.setAttribute('aria-label', (activo ? 'Quitar de mi lista: ' : 'Agregar a mi lista: ') + catalogo[id].nombre);
    });
    flotante.hidden = lista.length === 0;
    flotante.querySelector('.lista-contador').textContent = lista.length;
    flotante.setAttribute('aria-label', 'Mi lista, ' + lista.length + (lista.length === 1 ? ' producto' : ' productos'));
    dibujarPanel();
  }

  flotante.addEventListener('click', function () { dibujarPanel(); panel.showModal(); });

  panel.addEventListener('click', function (e) {
    if (e.target === panel) { panel.close(); return; }          /* clic fuera de la tarjeta */
    if (e.target.closest('.lista-cerrar')) { panel.close(); return; }
    var q = e.target.closest('.lista-quitar');
    if (q) { alternar(q.getAttribute('data-id')); return; }
    if (e.target.closest('.lista-al-carrito')) {
      if (window.Carrito) { window.Carrito.agregarVarios(lista); panel.close(); window.Carrito.abrir(); }
      return;
    }
    var c = e.target.closest('.lista-compartir');
    if (c) { compartir(c); return; }
    if (e.target.closest('.lista-vaciar')) {
      lista = [];
      guardar();
      actualizar();
      estado.textContent = 'Tu lista quedó vacía.';
    }
  });

  actualizar();
  mostrarCompartida();
})();