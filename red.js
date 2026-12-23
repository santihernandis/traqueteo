// Salas entre móviles a través de un servidor público de mensajes (MQTT sobre WebSocket).
// El móvil del anfitrión guarda la partida; los demás le mandan jugadas y reciben su vista.
(function (g) {
  // La primera letra del código dice qué servidor usa la sala.
  const SERVIDORES = {
    E: 'wss://broker.emqx.io:8084/mqtt',
    H: 'wss://broker.hivemq.com:8884/mqtt',
  };
  // Solo para pruebas en local: ?servidor=ws://localhost:1234
  const prueba = new URLSearchParams(location.search).get('servidor');
  if (prueba && /^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(prueba)) {
    for (const k in SERVIDORES) SERVIDORES[k] = prueba;
  }

  const raiz = (sala) => `traqueteo-juego/v1/${sala}`;

  function abrir(letra, temas, alRecibir, alEstado) {
    return new Promise((ok, mal) => {
      const c = mqtt.connect(SERVIDORES[letra], {
        clientId: 'tq_' + Math.random().toString(16).slice(2, 12),
        keepalive: 30, reconnectPeriod: 2000, connectTimeout: 7000,
      });
      let listo = false;
      const espera = setTimeout(() => { c.end(true); mal(new Error('sin conexión')); }, 8000);
      c.on('connect', () => {
        c.subscribe(temas, { qos: 1 }, (err) => {
          if (err) return;
          clearTimeout(espera);
          alEstado(true);
          if (!listo) { listo = true; ok(api); } else api.alVolver?.();
        });
      });
      c.on('close', () => alEstado(false));
      c.on('error', () => {});
      c.on('message', (tema, datos) => {
        let m;
        try { m = JSON.parse(datos.toString()); } catch { return; }
        if (m) alRecibir(tema, m);
      });
      const api = {
        enviar: (tema, m) => c.publish(tema, JSON.stringify(m), { qos: 1 }),
        cerrar: () => c.end(true),
        reconectar: () => { if (!c.connected) c.reconnect(); },
        alVolver: null,
      };
    });
  }

  function codigoNuevo(letra) {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const azar = crypto.getRandomValues(new Uint32Array(4));
    return letra + [...azar].map((n) => letras[n % letras.length]).join('');
  }

  async function anfitrion(sala, alRecibir, alEstado) {
    const letras = sala ? [sala[0]] : Object.keys(SERVIDORES);
    for (const letra of letras) {
      const codigo = sala || codigoNuevo(letra);
      try {
        const con = await abrir(letra, [`${raiz(codigo)}/anfitrion`], (_, m) => alRecibir(m), alEstado);
        return {
          codigo,
          a: (id, m) => con.enviar(`${raiz(codigo)}/para/${id}`, m),
          cerrar: con.cerrar,
          reconectar: con.reconectar,
          set alVolver(f) { con.alVolver = f; },
        };
      } catch (e) {
        if (letra === letras[letras.length - 1]) throw e;
      }
    }
  }

  async function invitado(sala, id, alRecibir, alEstado) {
    if (!SERVIDORES[sala[0]]) throw new Error('código no válido');
    const con = await abrir(sala[0], [`${raiz(sala)}/para/${id}`], (_, m) => alRecibir(m), alEstado);
    return {
      codigo: sala,
      enviar: (m) => con.enviar(`${raiz(sala)}/anfitrion`, { ...m, id }),
      cerrar: con.cerrar,
      reconectar: con.reconectar,
      set alVolver(f) { con.alVolver = f; },
    };
  }

  g.RED = { anfitrion, invitado };
})(window);
