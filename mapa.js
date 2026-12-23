// Mapas de Traqueteo: paradas, vías y billetes.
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
    val-ibz 3 r
    ali-ibz 3 m
    ibz-pal 2 x/x
    pal-mah 2 x
    bcn-pal 4 v/n
    bcn-mah 4 j
    far-lpm 6 a
    cad-tfe 6 m
    cad-ace 5 r
    lpm-tfe 2 v
    tfe-lpg 2 x/x
    lpg-ace 3 j
  `;

  const PARES = `
    cor-mad cor-bcn cor-sev cor-pam vig-bil vig-zar vig-val opo-mad opo-zar opo-mur
    lis-bcn lis-val lis-bil lis-gra far-mad far-zar far-val cad-mad cad-bil cad-val
    mal-bcn mal-ovi mal-bur gra-san gra-bcn alm-leo alm-vll alm-zar ovi-val ovi-mur
    san-ali san-sev bil-sev bil-val and-mad and-sev and-val bcn-sev bcn-sal ali-sal
    leo-bcn pam-cob mur-vll sev-zar
    cor-bil vig-sal opo-bad lis-sev mad-bcn mad-ali mad-pam val-bur zar-cre cac-val
    mad-tfe bcn-lpg sev-ace lis-lpg cor-lpm bil-pal mad-mah zar-ibz mad-pal sev-ibz val-mah
  `.trim().split(/\s+/);

  // Metro de Madrid, muy resumido: nombre, x, y, lado de la etiqueta (esquema propio).
  const METRO = {
    pit: ['Pitis', 170, 90, 'n'],
    cha: ['Chamartín', 560, 90, 'n'],
    aer: ['Aeropuerto', 960, 70, 'n'],
    mar: ['Mar de Cristal', 820, 200, 'e'],
    pca: ['Pza. Castilla', 560, 220, 'o'],
    uni: ['C. Universitaria', 190, 270, 's'],
    cuc: ['Cuatro Caminos', 390, 290, 'n'],
    nmi: ['N. Ministerios', 560, 350, 'o'],
    ame: ['Av. América', 700, 390, 'n'],
    cil: ['Ciudad Lineal', 870, 340, 'n'],
    mus: ['Las Musas', 990, 450, 'n'],
    mon: ['Moncloa', 230, 420, 'o'],
    arg: ['Argüelles', 290, 520, 'o'],
    alm: ['Alonso Martínez', 500, 470, 'n'],
    ven: ['Ventas', 840, 500, 's'],
    goy: ['Goya', 700, 530, 's'],
    cam: ['Casa de Campo', 100, 560, 'n'],
    pes: ['Pza. España', 330, 610, 'n'],
    gvi: ['Gran Vía', 480, 590, 'n'],
    pri: ['Príncipe Pío', 170, 690, 's'],
    ope: ['Ópera', 340, 720, 's'],
    sol: ['Sol', 480, 700, 'e'],
    ret: ['Retiro', 620, 640, 'n'],
    sai: ['Sainz de Baranda', 750, 650, 's'],
    pav: ['Pavones', 950, 650, 's'],
    ato: ['Atocha', 600, 790, 'n'],
    emb: ['Embajadores', 430, 830, 'n'],
    pac: ['Pacífico', 730, 780, 'n'],
    pda: ['Pta. Arganda', 950, 810, 's'],
    alu: ['Aluche', 80, 860, 's'],
    opo: ['Oporto', 240, 900, 'n'],
    pva: ['Pte. Vallecas', 800, 920, 's'],
    eli: ['Pza. Elíptica', 330, 990, 'o'],
    leg: ['Legazpi', 540, 960, 's'],
    vil: ['Villaverde Alto', 420, 1100, 's'],
  };

  const VIAS_METRO = `
    pit-cha 3 n
    pit-uni 2 v
    pit-cuc 3 j
    cha-pca 1 x/x
    cha-mar 3 r
    cha-aer 4 a
    aer-mar 2 m
    mar-pca 2 j
    mar-cil 2 n
    mar-ame 2 x
    pca-cuc 2 a
    pca-nmi 1 x
    pca-ame 2 v
    uni-cuc 2 r
    uni-mon 1 x
    cuc-mon 2 m
    cuc-nmi 2 r/n
    cuc-alm 2 a
    nmi-ame 1 x/x
    nmi-alm 1 j
    mon-arg 1 x/x
    mon-cam 2 v
    arg-cam 2 n
    arg-pes 1 m
    arg-alm 2 j
    alm-gvi 1 v
    alm-ame 2 m
    alm-goy 2 r
    ame-cil 2 a/r
    ame-goy 1 x
    ame-ven 2 m
    cil-mus 1 x
    cil-ven 1 x
    mus-ven 2 n
    mus-pav 2 j
    ven-goy 1 x/x
    ven-pav 2 a
    ven-sai 2 v
    goy-gvi 2 a
    goy-ret 1 j
    goy-sai 1 n
    cam-pri 1 x
    cam-alu 3 m
    pes-pri 2 r
    pes-ope 1 x
    pes-gvi 1 x/x
    pri-ope 2 x/x
    pri-alu 2 a
    pri-opo 2 n
    gvi-sol 1 x/x
    ope-sol 1 x/x
    ope-emb 1 v
    sol-ret 1 m
    sol-emb 1 x
    sol-ato 2 a/j
    ret-sai 1 r
    ret-ato 2 v
    sai-pav 2 m
    sai-pac 1 j
    pav-pda 2 r
    emb-ato 2 x
    emb-opo 2 r
    emb-leg 1 m
    ato-pac 1 x/x
    ato-leg 2 n
    pac-pda 2 a
    pac-pva 1 x
    pva-pda 2 n
    pva-leg 3 j
    alu-opo 2 v/m
    alu-vil 4 n
    opo-eli 1 x
    eli-vil 1 j
    eli-leg 2 a
    leg-vil 2 r
  `;

  const PARES_METRO = `
    pit-ato pit-sol pit-pva pit-mus aer-sol aer-pri aer-leg aer-alu cha-vil cha-opo
    cha-emb mar-opo mar-ato mar-pri mus-mon mus-alu mus-eli pda-mon pda-cuc pda-pri
    vil-ame vil-ven vil-mon alu-goy alu-cil alu-pca uni-pac uni-leg uni-ven cam-pva
    cam-sai cam-nmi eli-nmi eli-goy pva-cuc pav-arg pav-sol cil-pes mon-ret pca-emb
    aer-cha pit-mon sol-goy opo-ret pri-ame cuc-ato
  `.trim().split(/\s+/);

  function montar(nombre, vagones, ancho, alto, ciudades, vias, pares, extra) {
    const rutas = [];
    vias.trim().split('\n').forEach((linea) => {
      const [par, largo, colores] = linea.trim().split(/\s+/);
      const [a, b] = par.split('-');
      const cs = colores.split('/');
      cs.forEach((color, i) => {
        rutas.push({ id: rutas.length, a, b, largo: +largo, color, doble: cs.length > 1 ? i : -1 });
      });
    });
    const distancia = (desde, hasta) => {
      const d = { [desde]: 0 };
      const pendientes = new Set(Object.keys(ciudades));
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
    };
    const billetes = pares.map((par, id) => {
      const [a, b] = par.split('-');
      return { id, a, b, puntos: distancia(a, b) };
    });
    return { nombre, vagones, ancho, alto, ciudades, rutas, billetes, ...extra };
  }

  // La península se coloca a partir de longitud y latitud.
  const xy = (lon, lat) => [(lon + 10.3) * 82, (44.2 - lat) * 112];
  const iberia = {};
  for (const c in CIUDADES) {
    const [nombre, lon, lat, lado] = CIUDADES[c];
    iberia[c] = [nombre, ...xy(lon, lat), lado];
  }
  // Baleares y Canarias (estas en un recuadro, más cerca de lo que están).
  Object.assign(iberia, {
    ibz: ['Ibiza', 975, 600, 's'],
    pal: ['Palma', 1070, 515, 's'],
    mah: ['Mahón', 1190, 465, 'n'],
    lpm: ['La Palma', 75, 1045, 's'],
    tfe: ['Tenerife', 215, 1085, 's'],
    lpg: ['Gran Canaria', 370, 1105, 's'],
    ace: ['Lanzarote', 520, 1025, 's'],
  });
  const ISLAS = [ // centro x, centro y, radio x, radio y
    [975, 600, 34, 26], [1075, 510, 62, 44], [1190, 465, 42, 20],
    [75, 1045, 28, 38], [215, 1085, 55, 30], [370, 1105, 40, 38], [525, 1020, 30, 50],
  ];
  const COSTA = [
    [-9.6, 43.6], [-7.6, 44.0], [-5.8, 43.8], [-3.5, 43.75], [-1.7, 43.6], [-0.3, 43.1], [1.4, 43.0], [3.4, 42.6],
    [3.4, 41.9], [2.3, 41.1], [1.0, 40.85], [0.0, 39.8], [0.2, 38.7], [-0.4, 38.0], [-0.7, 37.5], [-1.7, 37.2],
    [-2.1, 36.5], [-4.4, 36.3], [-5.5, 35.9], [-6.5, 36.3], [-6.5, 36.9], [-7.4, 36.9], [-9.2, 36.7], [-9.2, 38.3],
    [-9.7, 38.6], [-9.2, 39.6], [-9.0, 40.9], [-9.2, 42.0], [-9.5, 42.9],
  ].map(([lon, lat]) => xy(lon, lat).map(Math.round).join(',')).join(' ');

  const MAPAS = {
    iberia: montar('España y Portugal', 35, 1270, 1170, iberia, VIAS, PARES,
      { costa: COSTA, islas: ISLAS, recuadro: [15, 965, 570, 190, 'Canarias'] }),
    metro: montar('Metro de Madrid', 30, 1120, 1170, METRO, VIAS_METRO, PARES_METRO, {}),
  };

  g.MAPAS = MAPAS;
  if (typeof module !== 'undefined') module.exports = MAPAS;
})(typeof window !== 'undefined' ? window : globalThis);
