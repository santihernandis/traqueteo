const test = require('node:test');
const assert = require('node:assert');
const MAPA = require('./mapa.js');
const J = require('./juego.js');

function azarCon(semilla) {
  return () => ((semilla = (semilla * 48271) % 2147483647) / 2147483647);
}

test('el mapa es coherente', () => {
  for (const r of MAPA.rutas) {
    assert.ok(MAPA.CIUDADES[r.a] && MAPA.CIUDADES[r.b], `${r.a}-${r.b}`);
    assert.ok(J.PUNTOS[r.largo]);
    assert.ok([...J.COLORES, 'x'].includes(r.color));
  }
  for (const b of MAPA.billetes) assert.ok(b.puntos > 0, `${b.a}-${b.b}`);
});

test('nadie ve las cartas de los demás', () => {
  const s = J.crear(['A', 'B'], azarCon(1));
  const v = J.vista(s, 0);
  assert.deepStrictEqual(v.mano, s.jugadores[0].mano);
  assert.strictEqual(v.jugadores[1].mano, undefined);
  assert.strictEqual(typeof v.mazo, 'number');
});

test('no se juega fuera de turno ni el comodín como segunda carta', () => {
  const s = J.crear(['A', 'B'], azarCon(2));
  J.saltar(s);
  const otro = 1 - s.turno;
  assert.ok(J.jugar(s, otro, { tipo: 'robar' }));
  assert.strictEqual(J.jugar(s, s.turno, { tipo: 'robar' }), null);
  s.mercado[0] = '*';
  assert.ok(J.jugar(s, s.turno, { tipo: 'robar', hueco: 0 }));
});

test('recorrido más largo', () => {
  const via = (id, a, b, largo) => ({ id, a, b, largo });
  assert.strictEqual(J.masLargo([via(0, 'a', 'b', 2), via(1, 'b', 'c', 3), via(2, 'b', 'd', 4)]), 7);
});

test('partidas enteras al azar terminan y no pierden cartas ni billetes', () => {
  for (let partida = 1; partida <= 60; partida++) {
    const azar = azarCon(partida * 977);
    const s = J.crear(['A', 'B', 'C', 'D', 'E'].slice(0, 2 + (partida % 4)), azar);
    let pasos = 0;
    while (s.fase !== 'fin') {
      assert.ok(++pasos < 5000, 'partida ' + partida + ' no termina');
      if (s.fase === 'inicio') { J.saltar(s); continue; }
      const i = s.turno;
      const j = s.jugadores[i];
      let accion;
      if (j.oferta) accion = { tipo: 'elegir', ids: j.oferta.slice(0, 1) };
      else {
        const posibles = MAPA.rutas.filter((r) => J.libre(s, i, r) && J.pagos(j.mano, r).length);
        if (!s.robadas && posibles.length) {
          const r = posibles.sort((a, b) => b.largo - a.largo)[0];
          accion = { tipo: 'ocupar', ruta: r.id, color: J.pagos(j.mano, r)[0].color };
        } else if (s.mazo.length + s.descartes.length) accion = { tipo: 'robar' };
        else if (s.mercado.some((c) => c && c !== '*')) accion = { tipo: 'robar', hueco: s.mercado.findIndex((c) => c && c !== '*') };
        else if (!s.robadas && s.billetes.length) accion = { tipo: 'pedir' };
        else accion = { tipo: 'pasar' };
      }
      assert.strictEqual(J.jugar(s, i, accion, azar), null, JSON.stringify(accion));
      const cartas = s.mazo.length + s.descartes.length + s.mercado.filter(Boolean).length +
        s.jugadores.reduce((t, o) => t + o.mano.length, 0);
      assert.strictEqual(cartas, 86);
    }
    const billetes = s.billetes.length + s.jugadores.reduce((t, o) => t + o.billetes.length + (o.oferta?.length || 0), 0);
    assert.strictEqual(billetes, MAPA.billetes.length);
    assert.strictEqual(s.final.length, s.jugadores.length);
  }
});
