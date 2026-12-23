// Mapa de Traqueteo: ciudades, vías y billetes.
(function (g) {
  // nombre, longitud, latitud (algo desplazadas para que se lean bien), lado de la etiqueta
  const CIUDADES = {
    cor: ['A Coruña', -8.4, 43.35, 'n'],
    vig: ['Vigo', -8.7, 42.15, 'o'],
    opo: ['Oporto', -8.6, 41.1, 'o'],
    lis: ['Lisboa', -9.15, 38.75, 'o'],
    far: ['Faro', -8.0, 37.05, 's'],
    ovi: ['Oviedo', -5.85, 43.4, 'n'],
    san: ['Santander', -3.95, 43.4, 'n'],
    bil: ['Bilbao', -2.55, 43.25, 'n'],
    leo: ['León', -5.55, 42.55, 'o'],
    bur: ['Burgos', -3.65, 42.3, 's'],
    pam: ['Pamplona', -1.55, 42.75, 'n'],
    vll: ['Valladolid', -4.7, 41.65, 's'],
    sal: ['Salamanca', -5.95, 40.95, 's'],
    zar: ['Zaragoza', -0.9, 41.6, 's'],
    and: ['Andorra', 1.45, 42.55, 'n'],
    bcn: ['Barcelona', 2.2, 41.4, 'e'],
    mad: ['Madrid', -3.7, 40.45, 'n'],
    ter: ['Teruel', -1.15, 40.35, 'e'],
    cac: ['Cáceres', -6.35, 39.5, 'o'],
    cre: ['Ciudad Real', -3.95, 39.05, 's'],
    val: ['Valencia', -0.4, 39.45, 'e'],
    bad: ['Badajoz', -6.9, 38.75, 's'],
    cob: ['Córdoba', -4.8, 37.95, 'n'],
    sev: ['Sevilla', -6.0, 37.4, 's'],
    cad: ['Cádiz', -6.15, 36.3, 's'],
    mal: ['Málaga', -4.45, 36.55, 's'],
    gra: ['Granada', -3.35, 37.25, 's'],
    alm: ['Almería', -2.15, 36.85, 's'],
    mur: ['Murcia', -1.25, 38.0, 'e'],
    ali: ['Alicante', -0.35, 38.4, 'e'],
  };

  // Colores: r rojo, a azul, v verde, m amarillo, n negro, j naranja, x cualquiera.
  // "r/a" es vía doble.
  const VIAS = `
    cor-vig 2 x
    cor-ovi 3 a
    cor-leo 4 n
    vig-opo 2 r/m
    vig-leo 4 j
    opo-lis 4 v/j
    opo-sal 4 a
    lis-far 3 n
    lis-bad 3 r/a
    lis-cac 4 m
    far-sev 3 m
    ovi-san 2 x
    ovi-leo 2 r
    san-bil 1 x/x
    san-bur 2 v
    bil-bur 2 m
    bil-pam 2 n
    leo-vll 2 a
    leo-bur 3 m
    leo-sal 3 v
    bur-vll 2 x
    bur-pam 3 r
    bur-mad 3 j/n
    bur-zar 4 a
    pam-zar 2 x/x
    pam-and 4 v
    zar-and 4 m
    zar-bcn 4 r/n
    and-bcn 2 x
    zar-ter 2 j
    zar-mad 4 v/m
    bcn-ter 4 v
    bcn-val 5 j/a
    vll-sal 2 r
    vll-mad 2 v/a
    sal-mad 3 m
    sal-cac 3 n
    mad-cac 4 r
    mad-cre 2 x/x
    mad-ter 3 n
    mad-val 5 r/j
    ter-val 2 x
    cac-bad 1 x
    cac-cre 3 a
    bad-sev 3 j
    bad-cob 3 v
    cre-cob 2 n
    cre-val 4 m
    cre-mur 4 r
    val-ali 2 x/x
    val-mur 3 n
    ali-mur 1 x
    cob-sev 2 x
    cob-mal 2 r
    cob-gra 2 a
    sev-cad 2 v/r
    sev-mal 3 n
    cad-mal 3 a
    mal-gra 2 m
    gra-alm 2 j
    gra-mur 4 v
    alm-mur 3 a
  `;

  const rutas = [];
  VIAS.trim().split('\n').forEach((linea) => {
    const [par, largo, colores] = linea.trim().split(/\s+/);
    const [a, b] = par.split('-');
    const cs = colores.split('/');
    cs.forEach((color, i) => {
      rutas.push({ id: rutas.length, a, b, largo: +largo, color, doble: cs.length > 1 ? i : -1 });
    });
  });

  const PARES = `
    cor-mad cor-bcn cor-sev cor-pam vig-bil vig-zar vig-val opo-mad opo-zar opo-mur
    lis-bcn lis-val lis-bil lis-gra far-mad far-zar far-val cad-mad cad-bil cad-val
    mal-bcn mal-ovi mal-bur gra-san gra-bcn alm-leo alm-vll alm-zar ovi-val ovi-mur
    san-ali san-sev bil-sev bil-val and-mad and-sev and-val bcn-sev bcn-sal ali-sal
    leo-bcn pam-cob mur-vll sev-zar
    cor-bil vig-sal opo-bad lis-sev mad-bcn mad-ali mad-pam val-bur zar-cre cac-val
  `.trim().split(/\s+/);

  function distancia(desde, hasta) {
    const d = { [desde]: 0 };
    const pendientes = new Set(Object.keys(CIUDADES));
    while (pendientes.size) {
      let u = null;
      for (const c of pendientes) if (d[c] !== undefined && (u === null || d[c] < d[u])) u = c;
      if (u === null) break;
      pendientes.delete(u);
      for (const r of rutas) {
        const v = r.a === u ? r.b : r.b === u ? r.a : null;
        if (v && (d[v] === undefined || d[u] + r.largo < d[v])) d[v] = d[u] + r.largo;
      }
    }
    return d[hasta];
  }

  const billetes = PARES.map((par, id) => {
    const [a, b] = par.split('-');
    return { id, a, b, puntos: distancia(a, b) };
  });

  g.MAPA = { CIUDADES, rutas, billetes, distancia };
  if (typeof module !== 'undefined') module.exports = g.MAPA;
})(typeof window !== 'undefined' ? window : globalThis);
