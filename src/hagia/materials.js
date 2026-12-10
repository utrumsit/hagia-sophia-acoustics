/**
 * 6th-century surface proxies for Hagia Sophia.
 *
 * Absorption is α per octave band [125, 250, 500, 1000, 2000, 4000] Hz.
 * Scattering s is the diffuse fraction used by the ray tracer.
 *
 * Almost every row is a stand-in. There is no measured absorption for
 * gold-glass tesserae, 6th-century mortar, or silver. Where a row is used,
 * call it a proxy. Sources and labels match docs/research.md §2.3.
 * Sü Gül's MDPI table and Autio 2021 are CC BY 4.0; reused with attribution.
 */

export const HAGIA_MATERIALS = {
  marble_revetment: {
    name: 'Marble floor and wall revetment',
    proxy: false,
    note: 'Sü Gül 2019 Acoustics Table 1 "Marble slabs" = ODEON #2001. Calibrated 0.01 at mid/low bands in Sü Gül 2021 JASA p. 325. Estimated.',
    absorption: [0.01, 0.01, 0.01, 0.01, 0.02, 0.02],
    scattering: 0.05,
  },
  ornamented_stone: {
    name: 'Ornamented stone (piers, columns, capitals, arches)',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1, tuned for the Süleymaniye Mosque, used here as a proxy. Estimated.',
    absorption: [0.05, 0.05, 0.06, 0.09, 0.11, 0.11],
    scattering: 0.2,
  },
  mosaic_plaster_proxy: {
    name: 'Mosaic and plastered vault (gold-tessera proxy)',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1 "Current plasters on brick", used as the hard-surface stand-in for gold-glass tesserae. No tessera measurement exists. Estimated.',
    absorption: [0.13, 0.09, 0.07, 0.05, 0.03, 0.04],
    scattering: 0.1,
  },
  mosaic_plaster_absorptive: {
    name: 'Absorptive upper bound for vault surfaces',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1 "Historical plasters tested in 30% humidity". Not assigned to any surface unless a T30 run is too long, and any such swap is written down. Estimated.',
    absorption: [0.1, 0.17, 0.23, 0.29, 0.32, 0.32],
    scattering: 0.1,
  },
  glass: {
    name: 'Glass windows',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1 "Large pane of glass" = ODEON #10005. What actually glazed the windows in 562 is unknown. Estimated.',
    absorption: [0.18, 0.06, 0.04, 0.03, 0.02, 0.02],
    scattering: 0.05,
  },
  wood: {
    name: 'Wooden doors and furniture',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1. Estimated. The tracer does not pass sound through a solid, so the portals are left open (see geometry) and this row has little area until door leaves are added.',
    absorption: [0.1, 0.07, 0.05, 0.04, 0.04, 0.04],
    scattering: 0.1,
  },
  silver_proxy: {
    name: 'Silver-sheathed screen (metal stand-in)',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1 "Copper decorative elements" standing in for silver. No silver absorption was found. Estimated.',
    absorption: [0.12, 0.08, 0.02, 0.01, 0.01, 0.01],
    scattering: 0.5,
  },
  silk: {
    name: 'Silk hangings',
    proxy: true,
    note: 'Autio 2021 Table A1 "Thin silk textile, freely suspended" (CC BY 4.0). Whether the 6th-century church hung silk, and where, is unknown. Not assigned by default. Estimated.',
    absorption: [0.05, 0.06, 0.39, 0.63, 0.7, 0.73],
    scattering: 0.01,
  },
  congregation: {
    name: 'Standing congregation (dense)',
    proxy: true,
    note: 'ODEON #11008 (Beranek & Hidaka 1998), same figures as Autio 2021 "People". Per square metre of floor occupied. Scattering was left blank in the source table; 0.70 is our estimate for a standing crowd. Estimated.',
    absorption: [0.62, 0.72, 0.8, 0.83, 0.84, 0.85],
    scattering: 0.7,
  },
  carpet_ottoman: {
    name: 'Ottoman carpet (museum/mosque check only)',
    proxy: true,
    note: 'Sü Gül 2019 Acoustics Table 1 "Current carpet" (CAHRISMA). Not a 6th-century surface. Validation of the empty museum uses bare marble, not this row. Estimated.',
    absorption: [0.02, 0.12, 0.25, 0.38, 0.55, 0.58],
    scattering: 0.1,
  },
};
