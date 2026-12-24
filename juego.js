// Reglas de Traqueteo. Sin DOM ni red: el móvil del anfitrión ejecuta esto.
(function (g) {
  const MAPAS = typeof module !== 'undefined' ? require('./mapa.js') : g.MAPAS;
  const mapaDe = (s) => MAPAS[s.mapa] || MAPAS.iberia;
  const COLORES = ['r', 'a', 'v', 'm', 'n', 'j'];
  const PUNTOS = { 1: 1, 2: 3, 3: 5, 4: 8, 5: 11, 6: 15 };
  const PREMIO_LARGO = 10;

  function barajar(lista, azar) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  function crear(nombres, azar = Math.random, idMapa = 'iberia') {
    if (nombres.length < 2 || nombres.length > 5) throw new Error('De 2 a 5 jugadores');
    const mazo = [];
    COLORES.forEach((c) => { for (let i = 0; i < 12; i++) mazo.push(c); });
    for (let i = 0; i < 14; i++) mazo.push('*');
    barajar(mazo, azar);
    const MAPA = MAPAS[idMapa];
    const s = {
      v: 1,
      mapa: idMapa,
      fase: 'inicio', // inicio | juego | fin
      turno: Math.floor(azar() * nombres.length),
      robadas: 0, // cartas robadas en este turno
      mazo,
      descartes: [],
      mercado: [],
      billetes: barajar(MAPA.billetes.map((b) => b.id), azar),
      duenos: {}, // ruta -> jugador
      ultima: null, // turnos que quedan en la ronda final
      diario: [],
      jugadores: nombres.map((nombre) => ({
        nombre, vagones: MAPA.vagones, puntos: 0, mano: [], billetes: [], oferta: null, minimo: 0,
      })),
    };
    for (const j of s.jugadores) {
      for (let i = 0; i < 4; i++) j.mano.push(s.mazo.pop());
      j.oferta = s.billetes.splice(0, 4);
      j.minimo = 2;
    }
    reponer(s, azar);
    return s;
  }

  function sacar(s, azar) {
    if (!s.mazo.length) {
      s.mazo = barajar(s.descartes, azar);
      s.descartes = [];
    }
    return s.mazo.length ? s.mazo.pop() : null;
  }

  function reponer(s, azar) {
    for (let intento = 0; intento < 4; intento++) {
      for (let i = 0; i < 5; i++) if (!s.mercado[i]) s.mercado[i] = sacar(s, azar);
      const locos = s.mercado.filter((c) => c === '*').length;
      const normales = [...s.mazo, ...s.descartes, ...s.mercado].filter((c) => c && c !== '*').length;
      if (locos < 3 || normales < 3) return;
      s.descartes.push(...s.mercado.filter(Boolean));
      s.mercado = [];
    }
  }

  // Maneras de pagar una ruta con esta mano: [{color, normales, comodines}]
  function pagos(mano, ruta) {
    const cuenta = {};
    mano.forEach((c) => { cuenta[c] = (cuenta[c] || 0) + 1; });
    const comodines = cuenta['*'] || 0;
    const opciones = [];
    for (const color of ruta.color === 'x' ? COLORES : [ruta.color]) {
      const hay = Math.min(cuenta[color] || 0, ruta.largo);
      if (hay > 0 && hay + comodines >= ruta.largo) {
        opciones.push({ color, normales: hay, comodines: ruta.largo - hay });
      }
    }
    if (comodines >= ruta.largo) opciones.push({ color: '*', normales: 0, comodines: ruta.largo });
    return opciones;
  }

  // ¿Puede el jugador ocupar la ruta, sin mirar las cartas?
  function libre(s, i, ruta) {
    if (s.duenos[ruta.id] !== undefined) return false;
    if (s.jugadores[i].vagones < ruta.largo) return false;
    if (ruta.doble >= 0) {
      const gemela = mapaDe(s).rutas.find((r) => r.id !== ruta.id && r.a === ruta.a && r.b === ruta.b);
      // Cada vía de una doble puede ser de un jugador distinto, pero no las dos del mismo.
      if (s.duenos[gemela.id] === i) return false;
    }
    return true;
  }

  function puedeRobar(s) {
    return s.mazo.length + s.descartes.length > 0 || s.mercado.some((c) => c && (s.robadas === 0 || c !== '*'));
  }

  function puedeHacerAlgo(s, i) {
    return puedeRobar(s) || s.billetes.length > 0 ||
      mapaDe(s).rutas.some((r) => libre(s, i, r) && pagos(s.jugadores[i].mano, r).length);
  }

  function apuntar(s, texto) {
    s.diario.push(texto);
    if (s.diario.length > 30) s.diario.shift();
  }

  function pasarTurno(s) {
    s.robadas = 0;
    const j = s.jugadores[s.turno];
    if (s.ultima !== null) {
      s.ultima--;
      if (s.ultima <= 0) return terminar(s);
    } else if (j.vagones <= 2) {
      s.ultima = s.jugadores.length;
      apuntar(s, `🚨 A ${j.nombre} le quedan ${j.vagones} vagones: ¡última ronda!`);
    }
    s.turno = (s.turno + 1) % s.jugadores.length;
  }

  // Aplica una jugada del jugador i. Devuelve un mensaje de error o null.
  function jugar(s, i, accion, azar = Math.random) {
    const j = s.jugadores[i];
    if (!j || !accion) return 'Jugador desconocido';
    if (s.fase === 'fin') return 'La partida ha terminado';

    if (accion.tipo === 'elegir') {
      if (!j.oferta) return 'No tienes billetes que elegir';
      const quedados = [...new Set(accion.ids)].filter((id) => j.oferta.includes(id));
      if (quedados.length < j.minimo) return `Quédate al menos ${j.minimo}`;
      j.billetes.push(...quedados);
      s.billetes.push(...j.oferta.filter((id) => !quedados.includes(id)));
      j.oferta = null;
      apuntar(s, `🎫 ${j.nombre} se queda ${quedados.length} billete(s)`);
      if (s.fase === 'inicio') {
        if (s.jugadores.every((o) => !o.oferta)) s.fase = 'juego';
      } else pasarTurno(s);
      s.v++;
      return null;
    }

    if (s.fase !== 'juego') return 'Aún se están eligiendo billetes';
    if (i !== s.turno) return 'No es tu turno';
    if (j.oferta) return 'Elige primero tus billetes';

    if (accion.tipo === 'robar') {
      let carta;
      if (accion.hueco === undefined || accion.hueco === null) {
        carta = sacar(s, azar);
        if (!carta) return 'No quedan cartas en el mazo';
        apuntar(s, `🂠 ${j.nombre} roba del mazo`);
      } else {
        carta = s.mercado[accion.hueco];
        if (!carta) return 'Ahí no hay carta';
        if (carta === '*' && s.robadas) return 'El comodín no puede ser tu segunda carta';
        s.mercado[accion.hueco] = null;
        apuntar(s, `👐 ${j.nombre} coge una carta de la mesa`);
      }
      j.mano.push(carta);
      reponer(s, azar);
      s.robadas++;
      const comodinVisto = accion.hueco !== undefined && accion.hueco !== null && carta === '*';
      if (s.robadas >= 2 || comodinVisto || !puedeRobar(s)) pasarTurno(s);
    } else if (s.robadas) {
      return 'Ya has robado una carta: roba la segunda';
    } else if (accion.tipo === 'ocupar') {
      const ruta = mapaDe(s).rutas[accion.ruta];
      if (!ruta || !libre(s, i, ruta)) return 'No puedes ocupar esa vía';
      const pago = pagos(j.mano, ruta).find((p) => p.color === accion.color);
      if (!pago) return 'No tienes cartas suficientes';
      const gastar = (color, n) => {
        for (let k = 0; k < n; k++) s.descartes.push(j.mano.splice(j.mano.indexOf(color), 1)[0]);
      };
      gastar(pago.color, pago.normales);
      gastar('*', pago.comodines);
      s.duenos[ruta.id] = i;
      j.vagones -= ruta.largo;
      j.puntos += PUNTOS[ruta.largo];
      reponer(s, azar);
      apuntar(s, `🚂 ${j.nombre} tiende ${mapaDe(s).ciudades[ruta.a][0]} – ${mapaDe(s).ciudades[ruta.b][0]} (+${PUNTOS[ruta.largo]})`);
      pasarTurno(s);
    } else if (accion.tipo === 'pedir') {
      if (!s.billetes.length) return 'No quedan billetes';
      j.oferta = s.billetes.splice(0, 3);
      j.minimo = 1;
    } else if (accion.tipo === 'pasar') {
      if (puedeHacerAlgo(s, i)) return 'Todavía puedes jugar';
      apuntar(s, `⏭️ ${j.nombre} pasa`);
      pasarTurno(s);
    } else return 'Jugada desconocida';

    s.v++;
    return null;
  }

  // El anfitrión salta a quien no responde.
  function saltar(s) {
    if (s.fase === 'inicio') {
      s.jugadores.forEach((j, i) => {
        if (j.oferta) jugar(s, i, { tipo: 'elegir', ids: j.oferta.slice(0, j.minimo) });
      });
      return;
    }
    if (s.fase !== 'juego') return;
    const j = s.jugadores[s.turno];
    if (j.oferta) {
      s.billetes.push(...j.oferta);
      j.oferta = null;
    }
    apuntar(s, `⏭️ Se salta el turno de ${j.nombre}`);
    pasarTurno(s);
    s.v++;
  }

  function redDe(s, i) {
    return mapaDe(s).rutas.filter((r) => s.duenos[r.id] === i);
  }

  function conectadas(rutas, a, b) {
    const visto = new Set([a]);
    const cola = [a];
    while (cola.length) {
      const u = cola.pop();
      for (const r of rutas) {
        const v = r.a === u ? r.b : r.b === u ? r.a : null;
        if (v && !visto.has(v)) { visto.add(v); cola.push(v); }
      }
    }
    return visto.has(b);
  }

  // Recorrido más largo sin repetir vía (se pueden repetir ciudades).
  function masLargo(rutas) {
    const usadas = new Set();
    let mejor = 0;
    const andar = (ciudad, total) => {
      if (total > mejor) mejor = total;
      for (const r of rutas) {
        if (usadas.has(r.id) || (r.a !== ciudad && r.b !== ciudad)) continue;
        usadas.add(r.id);
        andar(r.a === ciudad ? r.b : r.a, total + r.largo);
        usadas.delete(r.id);
      }
    };
    new Set(rutas.flatMap((r) => [r.a, r.b])).forEach((c) => andar(c, 0));
    return mejor;
  }

  function terminar(s) {
    s.fase = 'fin';
    const largos = s.jugadores.map((_, i) => masLargo(redDe(s, i)));
    const record = Math.max(...largos);
    s.final = s.jugadores.map((j, i) => {
      const red = redDe(s, i);
      const billetes = j.billetes.map((id) => {
        const b = mapaDe(s).billetes[id];
        return { id, hecho: conectadas(red, b.a, b.b) };
      });
      const porBilletes = billetes.reduce((t, b) => t + (b.hecho ? 1 : -1) * mapaDe(s).billetes[b.id].puntos, 0);
      const premio = record > 0 && largos[i] === record ? PREMIO_LARGO : 0;
      return {
        i, nombre: j.nombre, vias: j.puntos, billetes, porBilletes, largo: largos[i], premio,
        total: j.puntos + porBilletes + premio,
      };
    }).sort((a, b) => b.total - a.total ||
      b.billetes.filter((x) => x.hecho).length - a.billetes.filter((x) => x.hecho).length);
    apuntar(s, `🏁 Fin de la partida: gana ${s.final[0].nombre}`);
  }

  // Lo que puede ver cualquiera en la mesa (también la tele): sin manos, billetes ni mazo.
  function publica(s) {
    return {
      v: s.v, mapa: s.mapa, fase: s.fase, turno: s.turno, mercado: s.mercado,
      mazo: s.mazo.length + s.descartes.length, duenos: s.duenos, ultima: s.ultima,
      diario: s.diario.slice(-8), final: s.final,
      jugadores: s.jugadores.map((j) => ({
        nombre: j.nombre, vagones: j.vagones, puntos: j.puntos,
        cartas: j.mano.length, billetes: j.billetes.length, eligiendo: !!j.oferta,
      })),
    };
  }

  // Lo que puede ver el jugador i: lo público y sus propias cartas.
  function vista(s, i) {
    const yo = s.jugadores[i];
    const red = redDe(s, i);
    return {
      ...publica(s), robadas: s.robadas, yo: i, pilaBilletes: s.billetes.length,
      puedeHacerAlgo: s.fase === 'juego' && s.turno === i ? puedeHacerAlgo(s, i) : true,
      mano: yo.mano,
      billetes: yo.billetes.map((id) => ({ id, hecho: conectadas(red, mapaDe(s).billetes[id].a, mapaDe(s).billetes[id].b) })),
      oferta: yo.oferta,
      minimo: yo.minimo,
    };
  }

  g.JUEGO = { COLORES, PUNTOS, PREMIO_LARGO, crear, jugar, saltar, vista, publica, pagos, libre, conectadas, masLargo, terminar };
  if (typeof module !== 'undefined') module.exports = g.JUEGO;
})(typeof window !== 'undefined' ? window : globalThis);
