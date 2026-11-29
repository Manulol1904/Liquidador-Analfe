export function comercialSintetico(overrides = {}) {
  return {
    nombre: "Comercial A",
    nombreFacturacion: "Comercial A",
    activoDesde: "2026-10",
    basico: 2_000_000,
    oportunidad: 1_000_000,
    baseSocialInicial: 100,
    ingresos: 0,
    retiros: 0,
    cartones: 0,
    tieneEsquemaAnterior: true,
    metas: {
      "2026-10": { eduAt: 10_000_000, mision: 1_000_000, congreso: 0, cultural: 0 },
      "2026-11": { eduAt: 0, mision: 0, congreso: 0, cultural: 0 },
      "2026-12": { eduAt: 0, mision: 0, congreso: 0, cultural: 0 },
    },
    anteriorMes: {
      "2026-10": { meta: 10_000_000, produccionManual: null },
      "2026-11": { meta: 0, produccionManual: null },
      "2026-12": { meta: 0, produccionManual: null },
    },
    satisfaccion: 80,
    serfiscal: 100,
    ofertasAprobadas: 0,
    primerasVentas: 0,
    innovacionAcumuladaTrimestre: 0,
    ...overrides,
  };
}

export function directorSintetico(overrides = {}) {
  return {
    nombre: "Director X",
    nombreCorto: "Director X",
    basico: 4_000_000,
    oportunidad: 2_000_000,
    ...overrides,
  };
}
