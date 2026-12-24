// Interfaz de Traqueteo.
(function () {
  let CIUDADES, rutas, BILLETES, MAPA;
  const usarMapa = (id) => {
    MAPA = MAPAS[id] || MAPAS.iberia;
    ({ ciudades: CIUDADES, rutas, billetes: BILLETES } = MAPA);
  };
  usarMapa('iberia');
  const $app = document.getElementById('app');
  const NOMBRE_COLOR = { r: 'Rojo', a: 'Azul', v: 'Verde', m: 'Amarillo', n: 'Negro', j: 'Naranja', '*': 'Comodín', x: 'Cualquiera' };
  const SIMBOLO = { r: '●', a: '◆', v: '▲', m: '★', n: '■', j: '✚', '*': '🌈', x: '' };
  const TINTA = ['#e64980', '#0c8599', '#7048e8', '#8d5524', '#5c940d']; // color de cada jugador
  const FICHA = ['1', '2', '3', '4', '5'];

  const guardado = {
    leer: (k) => { try { return JSON.parse(localStorage.getItem('tq.' + k)); } catch { return null; } },
    poner: (k, v) => { try { localStorage.setItem('tq.' + k, JSON.stringify(v)); } catch {} },
    quitar: (k) => { try { localStorage.removeItem('tq.' + k); } catch {} },
  };
  let miId = guardado.leer('id');
  if (!miId) {
    miId = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    guardado.poner('id', miId);
  }

  let con = null;        // conexión
  let sala = null;       // {codigo, anfitrion, gente:[{id,nombre}], estado}
  let vista = null;      // vista de la partida
  let mapaSala = 'iberia';
  let gente = [];        // [{nombre, visto}] para pintar la sala
  let enLinea = false;
  let panel = null;      // ventana emergente abierta
  let marcados = new Set(); // billetes marcados al elegir
  let resaltado = null;  // billete resaltado en el mapa
  let zoom = null;       // {x, y, w} del mapa
  let latido = null;
  let esperandoRespuesta = false;

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const ciudad = (c) => CIUDADES[c][0];

  function avisar(texto) {
    const a = document.getElementById('aviso');
    a.textContent = texto;
    a.classList.add('ver');
    clearTimeout(a.t);
    a.t = setTimeout(() => a.classList.remove('ver'), 2600);
  }

  function estadoRed(si) {
    enLinea = si;
    document.body.classList.toggle('sin-red', !si);
  }

  // ---------- Anfitrión ----------
  const vistos = {};
  const teles = new Map(); // pantallas que solo miran: id -> última señal

  function mensajeTele() {
    return {
      t: 'estado',
      mapa: sala.mapa || 'iberia',
      gente: sala.gente.map((p) => ({ nombre: p.nombre, aqui: conectado(p.id) })),
      vista: sala.estado ? JUEGO.publica(sala.estado) : null,
    };
  }

  function guardarSala() {
    if (sala?.anfitrion) guardado.poner('sala', sala);
  }

  function conectado(id) {
    return id === miId || Date.now() - (vistos[id] || 0) < 15000;
  }

  function mensajePara(id) {
    const i = sala.gente.findIndex((p) => p.id === id);
    return {
      t: 'estado',
      mapa: sala.mapa || 'iberia',
      gente: sala.gente.map((p) => ({ nombre: p.nombre, aqui: conectado(p.id) })),
      vista: sala.estado && i >= 0 ? JUEGO.vista(sala.estado, i) : null,
    };
  }

  function difundir() {
    guardarSala();
    for (const p of sala.gente) if (p.id !== miId) con.a(p.id, mensajePara(p.id));
    for (const [id, cuando] of teles) {
      if (Date.now() - cuando > 30000) teles.delete(id);
      else con.a(id, mensajeTele());
    }
    recibirEstado(mensajePara(miId));
  }

  function alAnfitrion(m) {
    if (!sala || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || m.id === miId) return;
    if (m.t === 'mirar') {
      if (teles.size >= 4 && !teles.has(m.id)) return;
      teles.set(m.id, Date.now());
      return con.a(m.id, mensajeTele());
    }
    const i = sala.gente.findIndex((p) => p.id === m.id);
    const volvia = i >= 0 && !conectado(m.id);
    vistos[m.id] = Date.now();
    if (m.t === 'hola') {
      if (i < 0) {
        if (sala.estado) return con.a(m.id, { t: 'no', motivo: 'La partida ya ha empezado' });
        if (sala.gente.length >= 5) return con.a(m.id, { t: 'no', motivo: 'La sala está llena (5)' });
        sala.gente.push({ id: m.id, nombre: nombreUnico(m.nombre) });
        difundir();
      } else {
        con.a(m.id, mensajePara(m.id));
        if (volvia) difundir();
      }
    } else if (i < 0) {
      return;
    } else if (m.t === 'latido') {
      if (volvia) difundir();
      else if (sala.estado && m.v !== sala.estado.v) con.a(m.id, mensajePara(m.id));
    } else if (m.t === 'jugada' && sala.estado) {
      if (m.v !== sala.estado.v) return con.a(m.id, mensajePara(m.id));
      const error = JUEGO.jugar(sala.estado, i, m.accion);
      if (error) { con.a(m.id, { t: 'error', texto: error }); con.a(m.id, mensajePara(m.id)); }
      else difundir();
    } else if (m.t === 'adios' && !sala.estado) {
      sala.gente.splice(i, 1);
      difundir();
    }
  }

  function nombreUnico(n) {
    const base = String(n || 'Viajero').trim().slice(0, 12) || 'Viajero';
    let nombre = base;
    for (let k = 2; sala.gente.some((p) => p.nombre === nombre); k++) nombre = `${base} ${k}`;
    return nombre;
  }

  async function abrirSala(anterior, nombre) {
    pintarEspera('Conectando…');
    try {
      con = await RED.anfitrion(anterior?.codigo, alAnfitrion, estadoRed);
    } catch {
      avisar('No se ha podido conectar. Revisa tu internet.');
      return pintarInicio();
    }
    sala = anterior || { codigo: con.codigo, anfitrion: true, gente: [], estado: null };
    if (!anterior) sala.gente.push({ id: miId, nombre: nombreUnico(nombre) });
    con.alVolver = difundir;
    clearInterval(latido);
    let antes = '';
    latido = setInterval(() => {
      const ahora = sala.gente.map((p) => conectado(p.id)).join();
      if (ahora !== antes) { antes = ahora; difundir(); }
    }, 4000);
    difundir();
  }

  // ---------- Invitado ----------
  async function entrar(codigo, nombre) {
    pintarEspera('Buscando la sala ' + codigo + '…');
    try {
      con = await RED.invitado(codigo, miId, alInvitado, estadoRed);
    } catch {
      avisar('No encuentro esa sala. Revisa el código.');
      return pintarInicio();
    }
    sala = { codigo, anfitrion: false };
    guardado.poner('sala', { codigo, anfitrion: false, nombre });
    const hola = () => con.enviar({ t: 'hola', nombre });
    con.alVolver = hola;
    hola();
    let intentos = 0;
    clearInterval(latido);
    latido = setInterval(() => {
      if (!gente.length) {
        hola();
        if (++intentos === 2) pintarEspera(`La sala ${codigo} no contesta. Comprueba el código y que el anfitrión tenga el juego abierto en pantalla.`);
      } else con.enviar({ t: 'latido', v: vista ? vista.v : 0 });
    }, 4000);
  }

  function alInvitado(m) {
    if (m.t === 'estado') recibirEstado(m);
    else if (m.t === 'error') { esperandoRespuesta = false; avisar(m.texto); }
    else if (m.t === 'no') { avisar(m.motivo); salir(false); }
  }

  // ---------- Tele ----------
  let ultimaSenal = 0;

  async function ponerTele(codigo) {
    pintarEspera('Conectando la tele a la sala ' + codigo + '…');
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    try {
      con = await RED.invitado(codigo, id, (m) => {
        if (m.t !== 'estado') return;
        ultimaSenal = Date.now();
        recibirEstado(m);
      }, estadoRed);
    } catch {
      avisar('No encuentro esa sala. Revisa el código.');
      return pintarInicio();
    }
    sala = { codigo, tele: true };
    history.replaceState(null, '', '#tele-' + codigo);
    const mirar = () => {
      con.enviar({ t: 'mirar' });
      document.body.classList.toggle('sin-anfitrion', Date.now() - ultimaSenal > 13000);
    };
    ultimaSenal = Date.now();
    con.alVolver = mirar;
    mirar();
    clearInterval(latido);
    latido = setInterval(mirar, 4000);
    pintarEspera(`Esperando al móvil del anfitrión de la sala ${codigo}…`);
    // Que la pantalla no se apague, si el navegador lo permite.
    navigator.wakeLock?.request('screen').catch(() => {});
  }

  function pintarTele() {
    const v = vista;
    const qr = qrcode(0, 'M');
    qr.addData(enlace());
    qr.make();
    let lateral;
    if (!v) {
      lateral = `<p>Entrad con el móvil</p><h1 class="codigo">${sala.codigo}</h1>
        <div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
        <p>Mapa: <b>${MAPA.nombre}</b></p>
        <ul class="lista">${gente.map((p, i) => `<li><b style="background:${TINTA[i]}">${FICHA[i]}</b> ${esc(p.nombre)}</li>`).join('')}</ul>`;
    } else if (v.fase === 'fin') {
      lateral = `<h2>🏆 Gana ${esc(v.final[0].nombre)}</h2>${v.final.map((f, p) => `<div class="resultado" style="--c:${TINTA[f.i]}">
        <h3>${p + 1}. ${esc(f.nombre)} <b>${f.total}</b></h3>
        <p>Vías ${f.vias} · Billetes ${f.porBilletes} · Recorrido ${f.largo}${f.premio ? ` (+${f.premio})` : ''}</p></div>`).join('')}`;
    } else {
      lateral = `<h2>${v.ultima !== null ? '🚨 Última ronda<br>' : ''}${v.fase === 'inicio' ? 'Eligiendo billetes…' : `Turno de ${esc(v.jugadores[v.turno].nombre)}`}</h2>
        ${v.jugadores.map((j, i) => `<div class="jugador ${v.fase === 'juego' && v.turno === i ? 'activo' : ''} ${gente[i]?.aqui ? '' : 'fuera'}" style="--c:${TINTA[i]}">
          <b>${FICHA[i]} ${esc(j.nombre)}</b><span>⭐${j.puntos} 🚃${j.vagones} 🂠${j.cartas} 🎫${j.billetes}</span></div>`).join('')}
        <div class="mesa">${v.mercado.map((c) => (c ? carta(c, '', 'disabled') : '<span class="carta vacia"></span>')).join('')}</div>
        <div class="cronica">${v.diario.slice().reverse().map((t) => `<p>${esc(t)}</p>`).join('')}</div>
        <small>Sala ${sala.codigo}</small>`;
    }
    $app.innerHTML = `<section class="tele">
      <div class="lienzo">${svgMapa()}</div>
      <aside>${lateral}<button data-a="quitarTele" class="suave">Salir del modo tele</button></aside>
    </section>`;
  }

  // ---------- Común ----------
  function recibirEstado(m) {
    const antes = vista;
    const cambio = JSON.stringify([m.mapa, m.gente, m.vista]) !== JSON.stringify([mapaSala, gente, vista]);
    mapaSala = m.mapa || 'iberia';
    gente = m.gente;
    vista = m.vista;
    esperandoRespuesta = false;
    if (sala.tele) {
      usarMapa(vista ? vista.mapa : mapaSala);
      if (cambio || !document.querySelector('.tele')) pintarTele();
      return;
    }
    if (!cambio) return;
    if (vista && vista.turno === vista.yo && vista.fase === 'juego' && (!antes || antes.turno !== antes.yo || antes.fase !== 'juego')) {
      navigator.vibrate?.(200);
      avisar('¡Te toca!');
    }
    if (vista && antes && antes.mapa !== vista.mapa) zoom = resaltado = null;
    usarMapa(vista ? vista.mapa : mapaSala);
    if (antes && vista && antes.v !== vista.v) panel = panel === 'diario' || panel === 'billetes' ? panel : null;
    pintar();
  }

  function jugada(accion) {
    if (!enLinea) return avisar('Sin conexión, espera un momento');
    panel = null;
    if (sala.anfitrion) {
      const error = JUEGO.jugar(sala.estado, 0, accion);
      if (error) avisar(error); else difundir();
      pintar();
    } else {
      if (esperandoRespuesta) return;
      esperandoRespuesta = true;
      setTimeout(() => { esperandoRespuesta = false; }, 4000);
      con.enviar({ t: 'jugada', v: vista.v, accion });
      pintar();
    }
  }

  function salir(avisando = true) {
    if (avisando && sala && !sala.anfitrion && !vista) con?.enviar({ t: 'adios' });
    clearInterval(latido);
    const c = con;
    setTimeout(() => c?.cerrar(), 300);
    con = sala = vista = panel = zoom = resaltado = null;
    gente = [];
    mapaSala = 'iberia';
    marcados = new Set();
    guardado.quitar('sala');
    history.replaceState(null, '', location.pathname + location.search);
    pintarInicio();
  }

  // ---------- Pantallas ----------
  function pintarEspera(texto) {
    $app.innerHTML = `<section class="portada"><div class="loco">🚂</div><p>${esc(texto)}</p>
      <button data-a="salir" class="suave">Volver</button></section>`;
  }

  function pintarInicio() {
    const invitacion = (location.hash.slice(1) || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    $app.innerHTML = `<section class="portada">
      <div class="loco">🚂</div><h1>Traqueteo</h1>
      <p>Tiende tus vías por España y Portugal o por el metro de Madrid. De 2 a 5 jugadores, cada uno con su móvil.</p>
      <input id="nombre" maxlength="12" placeholder="Tu nombre" autocomplete="nickname" value="${esc(guardado.leer('nombre') || '')}">
      ${invitacion ? `<button data-a="unirse">Entrar en la sala ${invitacion}</button>` : '<button data-a="crear">Crear sala</button>'}
      <div class="fila"><input id="codigo" maxlength="5" placeholder="CÓDIGO" autocapitalize="characters" autocomplete="off" value="${invitacion}">
      <button data-a="unirse" class="suave">Unirme</button></div>
      ${invitacion ? '<button data-a="crear" class="suave">Crear otra sala</button>' : ''}
      <button data-a="tele" class="suave">📺 Usar esta pantalla como tele</button>
      <button data-a="ayuda" class="suave">Cómo se juega</button>
    </section>${panel === 'ayuda' ? htmlAyuda() : ''}`;
  }

  function enlace() {
    return location.href.split('#')[0] + '#' + sala.codigo;
  }

  function pintarSala() {
    const qr = qrcode(0, 'M');
    qr.addData(enlace());
    qr.make();
    $app.innerHTML = `<section class="portada">
      <p>Código de la sala</p><h1 class="codigo">${sala.codigo}</h1>
      <div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
      <button data-a="compartir" class="suave">Enviar invitación</button>
      <button data-a="infoTele" class="suave">📺 Poner el mapa en la tele</button>
      ${sala.anfitrion
        ? `<div class="fila">${Object.entries(MAPAS).map(([id, m]) => `<button data-a="mapa" data-mapa="${id}" class="${id === mapaSala ? '' : 'suave'}">${m.nombre}</button>`).join('')}</div>`
        : `<p>Mapa: <b>${MAPAS[mapaSala].nombre}</b></p>`}
      <ul class="lista">${gente.map((p, i) => `<li><b style="background:${TINTA[i]}">${FICHA[i]}</b> ${esc(p.nombre)} ${p.aqui ? '' : '<small>(sin conexión)</small>'}</li>`).join('')}</ul>
      ${sala.anfitrion
        ? `<button data-a="empezar" ${gente.length < 2 ? 'disabled' : ''}>${gente.length < 2 ? 'Esperando jugadores…' : `Empezar (${gente.length})`}</button>
           <small>Tu móvil guarda la partida: no cierres esta página.</small>`
        : '<p>Esperando a que el anfitrión empiece…</p>'}
      <button data-a="salir" class="suave">Salir</button>
    </section>${panel === 'tele' ? htmlInfoTele() : ''}`;
  }

  // ---------- Mapa ----------
  const punto = (c) => [CIUDADES[c][1], CIUDADES[c][2]];
  const completo = () => ({ x: 0, y: -10, w: MAPA.ancho, h: MAPA.alto });

  function svgMapa() {
    const b = resaltado !== null ? BILLETES[resaltado] : null;
    let s = MAPA.costa ? `<polygon class="tierra" points="${MAPA.costa}"/>` : '';
    for (const [cx, cy, rx, ry] of MAPA.islas || []) s += `<ellipse class="tierra" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
    if (MAPA.recuadro) {
      const [x, y, w, h, titulo] = MAPA.recuadro;
      s += `<rect class="recuadro" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text class="rotulo" x="${x + w - 14}" y="${y + h - 14}" text-anchor="end">${titulo}</text>`;
    }
    for (const r of rutas) {
      const [x1, y1] = punto(r.a);
      const [x2, y2] = punto(r.b);
      const d = Math.hypot(x2 - x1, y2 - y1);
      const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      const lado = r.doble < 0 ? 0 : r.doble === 0 ? -9 : 9;
      const util = d - 24;
      const paso = util / r.largo;
      const dueno = vista?.duenos[r.id];
      let g = `<g transform="translate(${x1.toFixed(1)},${y1.toFixed(1)}) rotate(${ang.toFixed(1)}) translate(0,${lado})">`;
      for (let k = 0; k < r.largo; k++) {
        const x = 12 + k * paso + 2;
        if (dueno === undefined) {
          g += `<rect class="hueco c-${r.color}" x="${x.toFixed(1)}" y="-7.5" width="${(paso - 4).toFixed(1)}" height="15" rx="3"/>`;
          if (r.color !== 'x') g += `<text class="marca ${r.color === 'm' ? 'oscura' : ''}" transform="translate(${(x + (paso - 4) / 2).toFixed(1)},0) rotate(${(-ang).toFixed(1)})">${SIMBOLO[r.color]}</text>`;
        } else {
          g += `<rect class="vagon" fill="${TINTA[dueno]}" x="${x.toFixed(1)}" y="-11" width="${(paso - 4).toFixed(1)}" height="22" rx="7"/>` +
            `<g transform="translate(${(x + (paso - 4) / 2).toFixed(1)},0) rotate(${(-ang).toFixed(1)})"><circle class="chapa" r="8"/><text class="numero">${FICHA[dueno]}</text></g>`;
        }
      }
      g += `<rect class="toque" data-ruta="${r.id}" x="12" y="${r.doble < 0 ? -16 : r.doble === 0 ? -14 : -4}" width="${util.toFixed(1)}" height="${r.doble < 0 ? 32 : 18}"/></g>`;
      s += g;
    }
    for (const c in CIUDADES) {
      const [x, y] = punto(c);
      const lado = CIUDADES[c][3];
      const [dx, dy, ancla] = { n: [0, -16, 'middle'], s: [0, 30, 'middle'], e: [15, 7, 'start'], o: [-15, 7, 'end'] }[lado];
      const marcada = b && (b.a === c || b.b === c);
      s += `<circle class="ciudad ${marcada ? 'marcada' : ''}" cx="${x}" cy="${y}" r="${marcada ? 17 : 10}"/>` +
        `<text class="rotulo ${marcada ? 'marcada' : ''}" x="${x + dx}" y="${y + dy}" text-anchor="${ancla}">${ciudad(c)}</text>`;
    }
    const z = zoom || completo();
    return `<svg id="mapa" class="${vista ? vista.mapa : mapaSala}" viewBox="${z.x} ${z.y} ${z.w} ${z.w * MAPA.alto / MAPA.ancho}">${s}</svg>`;
  }

  function gestosMapa() {
    const svg = document.getElementById('mapa');
    if (!svg) return;
    const MAPA_COMPLETO = completo();
    const dedos = new Map();
    let movido = 0;
    let ruta = null;
    const aplicar = () => {
      const z = zoom;
      z.w = Math.min(MAPA_COMPLETO.w, Math.max(300, z.w));
      const h = z.w * MAPA_COMPLETO.h / MAPA_COMPLETO.w;
      z.x = Math.min(MAPA_COMPLETO.x + MAPA_COMPLETO.w - z.w, Math.max(MAPA_COMPLETO.x, z.x));
      z.y = Math.min(MAPA_COMPLETO.y + MAPA_COMPLETO.h - h, Math.max(MAPA_COMPLETO.y, z.y));
      svg.setAttribute('viewBox', `${z.x} ${z.y} ${z.w} ${h}`);
    };
    const aMapa = (x, y) => {
      const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse());
      return [p.x, p.y];
    };
    const centro = () => {
      const l = [...dedos.values()];
      const x = l.reduce((t, p) => t + p[0], 0) / l.length;
      const y = l.reduce((t, p) => t + p[1], 0) / l.length;
      return { x, y, d: l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0 };
    };
    svg.addEventListener('pointerdown', (e) => {
      if (!dedos.size) { movido = 0; ruta = e.target.dataset.ruta ?? null; }
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      try { svg.setPointerCapture(e.pointerId); } catch {}
    });
    svg.addEventListener('pointermove', (e) => {
      if (!dedos.has(e.pointerId)) return;
      const antes = centro();
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      const ahora = centro();
      movido += Math.hypot(ahora.x - antes.x, ahora.y - antes.y) + Math.abs(ahora.d - antes.d);
      zoom = zoom || { x: MAPA_COMPLETO.x, y: MAPA_COMPLETO.y, w: MAPA_COMPLETO.w };
      const [ax, ay] = aMapa(antes.x, antes.y);
      const f = antes.d && ahora.d ? antes.d / ahora.d : 1;
      const w = Math.min(MAPA_COMPLETO.w, Math.max(300, zoom.w * f));
      const real = w / zoom.w;
      zoom.x = ax - (ax - zoom.x) * real;
      zoom.y = ay - (ay - zoom.y) * real;
      zoom.w = w;
      aplicar();
      const [bx, by] = aMapa(ahora.x, ahora.y);
      zoom.x -= bx - ax;
      zoom.y -= by - ay;
      aplicar();
    });
    const soltar = (e) => {
      if (!dedos.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && !dedos.size && movido < 12 && ruta !== null) {
        panel = { ruta: +ruta };
        pintar();
      }
    };
    svg.addEventListener('pointerup', soltar);
    svg.addEventListener('pointercancel', soltar);
  }

  // ---------- Partida ----------
  const carta = (c, extra = '', datos = '') =>
    `<button class="carta c-${c}" ${datos} aria-label="${NOMBRE_COLOR[c]}"><span>${SIMBOLO[c]}</span>${extra}</button>`;

  function textoBillete(id) {
    const b = BILLETES[id];
    return `${ciudad(b.a)} – ${ciudad(b.b)} <b>${b.puntos}</b>`;
  }

  function htmlPartida() {
    const v = vista;
    const miTurno = v.fase === 'juego' && v.turno === v.yo;
    const jugadores = v.jugadores.map((j, i) =>
      `<div class="jugador ${v.fase === 'juego' && v.turno === i ? 'activo' : ''} ${gente[i]?.aqui ? '' : 'fuera'}" style="--c:${TINTA[i]}">
        <b>${FICHA[i]} ${esc(j.nombre)}</b><span>⭐${j.puntos} 🚃${j.vagones} 🂠${j.cartas} 🎫${j.billetes}</span></div>`).join('');

    let guia;
    if (v.fase === 'inicio') guia = v.oferta ? 'Elige tus billetes' : 'Esperando a que los demás elijan billetes…';
    else if (!miTurno) guia = `Turno de ${esc(v.jugadores[v.turno].nombre)}`;
    else if (v.robadas) guia = '¡Te toca! Roba tu segunda carta';
    else guia = '¡Te toca! Roba cartas, toca una vía o pide billetes';
    if (v.ultima !== null) guia = '🚨 Última ronda · ' + guia;

    const cuenta = {};
    v.mano.forEach((c) => { cuenta[c] = (cuenta[c] || 0) + 1; });
    const mano = [...JUEGO.COLORES, '*'].filter((c) => cuenta[c]).map((c) => carta(c, `<i>${cuenta[c]}</i>`, 'disabled')).join('');

    const mercado = v.mercado.map((c, i) => c
      ? carta(c, '', `data-a="robar" data-hueco="${i}" ${miTurno && !(v.robadas && c === '*') ? '' : 'disabled'}`)
      : '<span class="carta vacia"></span>').join('');

    const hechos = v.billetes.filter((b) => b.hecho).length;
    return `<section class="partida">
      <header>${jugadores}</header>
      <div class="lienzo">${svgMapa()}
        <button class="flotante" data-a="centrar" aria-label="Ver todo el mapa">⤢</button></div>
      <footer>
        <div class="guia ${miTurno ? 'mia' : ''}" data-a="diario">${guia}<small>${esc(v.diario.at(-1) || '')}</small></div>
        <div class="mesa">${mercado}<button class="carta mazo" data-a="robar" aria-label="Robar del mazo" ${miTurno && v.mazo ? '' : 'disabled'}><span>Mazo</span><i>${v.mazo}</i></button></div>
        <div class="mano">${mano || '<small>Sin cartas</small>'}</div>
        <div class="fila">
          <button class="suave" data-a="billetes">🎫 Mis billetes ${hechos}/${v.billetes.length}</button>
          ${miTurno && !v.puedeHacerAlgo ? '<button data-a="pasar">Pasar</button>' : `<button class="suave" data-a="pedir" ${miTurno && !v.robadas && v.pilaBilletes ? '' : 'disabled'}>+ Billetes</button>`}
          <button class="suave menu" data-a="menu" aria-label="Menú">☰</button>
        </div>
      </footer>
    </section>`;
  }

  const ventana = (contenido, cerrable = true) =>
    `<div class="velo" ${cerrable ? 'data-a="cerrar"' : ''}><div class="ventana">${contenido}${cerrable ? '<button class="suave" data-a="cerrar">Cerrar</button>' : ''}</div></div>`;

  function htmlAyuda() {
    return ventana(`<h2>Cómo se juega</h2>
      <p>En tu turno haz <b>una</b> de estas cosas:</p>
      <ul><li><b>Robar 2 cartas</b> de la mesa o del mazo. Un comodín cogido de la mesa cuenta como las dos.</li>
      <li><b>Ocupar una vía</b>: tócala en el mapa y paga tantas cartas de su color como tramos tiene. Las grises admiten cualquier color (pero solo uno). El comodín vale por todos.</li>
      <li><b>Pedir billetes</b>: te salen 3 y te quedas al menos 1.</li></ul>
      <p>Puntos por vía según su largo: ${Object.entries(JUEGO.PUNTOS).slice(0, 5).map(([l, p]) => `${l}→${p}`).join(', ')}.</p>
      <p>Cada billete pide unir dos ciudades con tus vías: si lo logras sumas sus puntos; si no, los restas.</p>
      <p>Cuando a alguien le quedan 2 vagones o menos, hay una última ronda. El recorrido continuo más largo suma ${JUEGO.PREMIO_LARGO}.</p>
      <p>Las vías dobles pueden ser de dos jugadores distintos, una cada uno.</p>`);
  }

  function htmlInfoTele() {
    return ventana(`<h2>📺 El mapa en la tele</h2>
      <p>En un ordenador conectado a la tele, o en el navegador de la propia tele, abre:</p>
      <p><b>${esc(location.host + location.pathname)}</b></p>
      <p>Pulsa <b>Usar esta pantalla como tele</b> y escribe el código <b>${sala.codigo}</b>.</p>
      <p>No dupliques en la tele la pantalla del móvil con el que juegas: se verían tus billetes.</p>
      <button data-a="enlaceTele">Enviar enlace de la tele</button>`);
  }

  function htmlPanel() {
    const v = vista;
    if (v.fase === 'fin') {
      return ventana(`<h2>🏆 Gana ${esc(v.final[0].nombre)}</h2>
        ${v.final.map((f, p) => `<div class="resultado" style="--c:${TINTA[f.i]}">
          <h3>${p + 1}. ${esc(f.nombre)} <b>${f.total}</b></h3>
          <p>Vías ${f.vias} · Billetes ${f.porBilletes} · Recorrido ${f.largo}${f.premio ? ` (+${f.premio})` : ''}</p>
          <p class="mini">${f.billetes.map((b) => `${b.hecho ? '✅' : '❌'} ${textoBillete(b.id)}`).join('<br>')}</p></div>`).join('')}
        ${sala.anfitrion ? Object.entries(MAPAS).map(([id, m]) => `<button data-a="revancha" data-mapa="${id}">Otra partida: ${m.nombre}</button>`).join('') : '<p>El anfitrión puede empezar otra.</p>'}
        <button class="suave" data-a="mirar">Ver el mapa</button><button class="suave" data-a="salir">Salir</button>`, false);
    }
    if (v.oferta) {
      return ventana(`<h2>Elige billetes</h2><p>Quédate al menos ${v.minimo}. Los que no cumplas, restan.</p>
        ${v.oferta.map((id) => `<button class="billete ${marcados.has(id) ? 'si' : ''}" data-a="marcar" data-id="${id}">${marcados.has(id) ? '✅' : '⬜'} ${textoBillete(id)}</button>`).join('')}
        <button data-a="elegir" ${marcados.size < v.minimo ? 'disabled' : ''}>Confirmar</button>
        <button class="suave" data-a="ojear">Ver el mapa</button>`, false);
    }
    if (panel === 'billetes') {
      return ventana(`<h2>Mis billetes</h2><p>Toca uno para verlo en el mapa.</p>
        ${v.billetes.map((b) => `<button class="billete" data-a="resaltar" data-id="${b.id}">${b.hecho ? '✅' : '🚧'} ${textoBillete(b.id)}</button>`).join('')}`);
    }
    if (panel === 'diario') return ventana(`<h2>Lo último</h2>${v.diario.slice().reverse().map((t) => `<p>${esc(t)}</p>`).join('')}`);
    if (panel === 'ayuda') return htmlAyuda();
    if (panel === 'tele') return htmlInfoTele();
    if (panel === 'menu') {
      return ventana(`<h2>Sala ${sala.codigo}</h2>
        <button class="suave" data-a="ayuda">Cómo se juega</button>
        <button class="suave" data-a="compartir">Enviar enlace (para volver a entrar)</button>
        <button class="suave" data-a="infoTele">📺 Poner el mapa en la tele</button>
        ${sala.anfitrion ? '<button class="suave" data-a="saltar">Saltar el turno actual</button>' : ''}
        <button class="suave" data-a="abandonar">Abandonar la partida</button>`);
    }
    if (panel && panel.ruta !== undefined) {
      const r = rutas[panel.ruta];
      const dueno = v.duenos[r.id];
      let cuerpo;
      if (dueno !== undefined) cuerpo = `<p>Ya es de ${esc(v.jugadores[dueno].nombre)}.</p>`;
      else if (v.fase !== 'juego' || v.turno !== v.yo) cuerpo = '<p>Podrás ocuparla en tu turno.</p>';
      else if (v.robadas) cuerpo = '<p>Ya has robado una carta este turno.</p>';
      else if (!JUEGO.libre({ mapa: v.mapa, duenos: v.duenos, jugadores: v.jugadores }, v.yo, r)) cuerpo = '<p>No puedes ocuparla (ya tienes la otra vía de la doble o te faltan vagones).</p>';
      else {
        const op = JUEGO.pagos(v.mano, r);
        cuerpo = op.length
          ? op.map((p) => `<button data-a="ocupar" data-color="${p.color}" class="pago">Pagar ${[
            p.normales ? `${p.normales} ${SIMBOLO[p.color]} ${NOMBRE_COLOR[p.color]}` : '',
            p.comodines ? `${p.comodines} 🌈` : ''].filter(Boolean).join(' + ')}</button>`).join('')
          : '<p>No te llegan las cartas.</p>';
      }
      return ventana(`<h2>${ciudad(r.a)} – ${ciudad(r.b)}</h2>
        <p>${r.largo} tramo(s) · ${r.color === 'x' ? 'cualquier color' : `${SIMBOLO[r.color]} ${NOMBRE_COLOR[r.color]}`} · ${JUEGO.PUNTOS[r.largo]} punto(s)</p>${cuerpo}`);
    }
    return '';
  }

  let oculto = false; // para mirar el mapa con una ventana obligatoria detrás

  function pintar() {
    if (!sala) return pintarInicio();
    if (sala.tele) return pintarTele();
    if (!vista) return pintarSala();
    const obligatorio = vista.fase === 'fin' || vista.oferta;
    if (!obligatorio) oculto = false;
    const emergente = oculto && !panel
      ? '<button class="volver" data-a="mostrar">Volver</button>'
      : oculto && obligatorio && !['menu', 'ayuda'].includes(panel) ? '' : htmlPanel();
    const desplazado = document.querySelector('.ventana')?.scrollTop || 0;
    $app.innerHTML = htmlPartida() + emergente;
    const w = document.querySelector('.ventana');
    if (w) w.scrollTop = desplazado;
    gestosMapa();
  }

  const nombreEscrito = () => {
    const n = document.getElementById('nombre').value.trim();
    if (n) guardado.poner('nombre', n);
    else avisar('Escribe tu nombre');
    return n;
  };

  const ACCIONES = {
    tele: () => {
      const c = document.getElementById('codigo').value.toUpperCase().replace(/[^A-Z]/g, '');
      if (c.length !== 5) return avisar('Escribe arriba el código de la sala (5 letras)');
      ponerTele(c);
    },
    quitarTele: () => { history.replaceState(null, '', location.pathname + location.search); location.reload(); },
    infoTele: () => { panel = 'tele'; pintar(); },
    enlaceTele: async () => {
      const url = location.href.split('#')[0] + '#tele-' + sala.codigo;
      try {
        if (navigator.share) await navigator.share({ title: 'Traqueteo en la tele', url });
        else { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); }
      } catch {}
    },
    crear: () => { const n = nombreEscrito(); if (n) abrirSala(null, n); },
    unirse: () => {
      const n = nombreEscrito();
      const c = document.getElementById('codigo').value.toUpperCase().replace(/[^A-Z]/g, '');
      if (!n) return;
      if (c.length !== 5) return avisar('El código tiene 5 letras');
      entrar(c, n);
    },
    compartir: async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Traqueteo', text: `Juega conmigo a Traqueteo (sala ${sala.codigo})`, url: enlace() });
        else { await navigator.clipboard.writeText(enlace()); avisar('Enlace copiado'); }
      } catch {}
    },
    empezar: () => {
      sala.estado = JUEGO.crear(sala.gente.map((p) => p.nombre), Math.random, sala.mapa);
      difundir();
    },
    mapa: (el) => { sala.mapa = el.dataset.mapa; difundir(); },
    revancha: (el) => {
      sala.mapa = el.dataset.mapa;
      const v = sala.estado.v;
      sala.estado = JUEGO.crear(sala.gente.map((p) => p.nombre), Math.random, sala.mapa);
      sala.estado.v = v + 1;
      zoom = resaltado = null;
      oculto = false;
      marcados = new Set();
      difundir();
    },
    salir: () => salir(),
    abandonar: () => {
      if (confirm(sala.anfitrion ? 'Eres el anfitrión: la partida se cierra para todos. ¿Salir?' : '¿Salir de la partida?')) salir();
    },
    saltar: () => {
      if (!confirm('¿Saltar el turno de quien está jugando?')) return;
      panel = null;
      JUEGO.saltar(sala.estado);
      difundir();
      pintar();
    },
    robar: (el) => jugada({ tipo: 'robar', hueco: el.dataset.hueco === undefined ? null : +el.dataset.hueco }),
    ocupar: (el) => jugada({ tipo: 'ocupar', ruta: panel.ruta, color: el.dataset.color }),
    pedir: () => jugada({ tipo: 'pedir' }),
    pasar: () => jugada({ tipo: 'pasar' }),
    marcar: (el) => {
      const id = +el.dataset.id;
      marcados.has(id) ? marcados.delete(id) : marcados.add(id);
      resaltado = id;
      pintar();
    },
    elegir: () => {
      const ids = [...marcados];
      marcados = new Set();
      resaltado = null;
      jugada({ tipo: 'elegir', ids });
    },
    resaltar: (el) => { resaltado = +el.dataset.id; panel = null; zoom = null; pintar(); },
    ojear: () => { oculto = true; panel = null; pintar(); },
    mirar: () => { oculto = true; panel = null; pintar(); },
    mostrar: () => { oculto = false; pintar(); },
    centrar: () => { zoom = null; resaltado = null; pintar(); },
    billetes: () => { panel = 'billetes'; pintar(); },
    diario: () => { panel = 'diario'; pintar(); },
    menu: () => { panel = 'menu'; pintar(); },
    ayuda: () => { panel = 'ayuda'; sala ? pintar() : pintarInicio(); },
    cerrar: () => { panel = null; sala ? pintar() : pintarInicio(); },
  };

  // Al tocar una vía, el móvil lanza después un clic sobre la ventana recién abierta:
  // solo cuentan los clics que empezaron en el mismo botón.
  let apoyado = null;
  document.addEventListener('pointerdown', (e) => { apoyado = e.target; }, true);

  $app.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (e.detail && !el.contains(apoyado)) return; // detail 0 = teclado
    // Tocar dentro de la ventana no la cierra.
    if (el.classList.contains('velo') && e.target !== el) return;
    ACCIONES[el.dataset.a]?.(el);
  });

  // Los móviles cortan la conexión en segundo plano.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !con) return;
    con.reconectar();
    if (sala?.anfitrion) difundir();
    else if (sala?.tele) con.enviar({ t: 'mirar' });
    else if (sala) con.enviar({ t: 'latido', v: vista ? vista.v : 0 });
  });

  // Volver a la partida tras recargar.
  const previa = guardado.leer('sala');
  const hash = location.hash.slice(1).toUpperCase();
  const enTele = /^TELE-([A-Z]{5})$/.exec(hash);
  if (enTele) ponerTele(enTele[1]);
  else if (previa && (!hash || hash === previa.codigo)) {
    if (previa.anfitrion) abrirSala(previa);
    else entrar(previa.codigo, previa.nombre);
  } else pintarInicio();
})();
