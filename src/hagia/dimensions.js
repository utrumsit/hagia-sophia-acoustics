/**
 * Dimensions for the acoustic solid of Hagia Sophia (Justinianic church).
 *
 * Engine metres are Y-up, matching the ray tracer:
 *   X = north (liturgical +y)
 *   Y = up
 *   Z = east (liturgical +x, toward the apse)
 * A listener facing east looks toward +Z. That is yaw 0 in the tracer's
 * stereo decode (see evaluateFoaStereoDecodePower).
 *
 * Labels: measured / estimated / reconstructed, as in docs/research.md.
 * The volume is computed from these parts. It is not adjusted to match a
 * published room volume.
 */

/** Survey figures quoted by Sü Gül from the architectural literature. */
export const MEASURED = {
  naosLength: 73.5, // east-west, excluding narthex and apse. [SuGul2019JASA] p. 2704
  naosWidth: 69.5, // north-south, same exclusion
  domeDiameterA: 31.25, // elliptical plan, axes not assigned by the source
  domeDiameterB: 32.8,
  crown: 55, // above the pavement
};

/**
 * Choices for the gaps in research.md §1.2 and §6.
 * Each one is estimated. The note says why this value, not another.
 */
export const ESTIMATED = {
  // The source pair is 31.25 × 32.80 with no axis named. The larger axis is
  // assigned north-south: the north and south arches are the ones filled by
  // tympana, and the east and west arches are braced by semidomes. This is a
  // hypothesis, not a survey. Swapping the axes changes the volume by a
  // fraction of a percent (the dome formula uses the product).
  domeNS: MEASURED.domeDiameterB,
  domeEW: MEASURED.domeDiameterA,

  // Paul calls the dome a half-sphere. Mean radius of the two measured axes
  // is (31.25+32.80)/4 = 16.0125 m. The rise used here is 16.0 m so that the
  // arch spring, the semidome and the dome spring meet on one circle:
  //   arch spring = 55 - 16 - 16 = 23 m
  //   dome spring = 23 + 16 = 39 m
  //   crown       = 39 + 16 = 55 m (the measured crown)
  hemisphereRise: 16,

  // Gallery floor. research.md §4.2 read FFH = 14 drawing units off the DTU
  // script and got about 13.4 m. That reading is flagged unverified there,
  // and the script's geometry is not copied. 13.4 m is the only figure we
  // have, so it is the estimate. It does not change the enclosed air (the
  // slab thickness does); it changes where a gallery listener stands.
  galleryFloor: 13.4,
  slabThickness: 0.4,

  // Paul: the narthex is as long as the church is broad (the measured width).
  // Depth is not in the sources. The researcher's coordinate guess was
  // x ≈ −37 to −45, i.e. 8 m west of the naos wall at −36.75. Height is a
  // hall under the narthex gallery, not the full nave.
  narthexDepth: 8,
  narthexHeight: 14,

  // Apse radius is not in the sources. 10 m is smaller than the great-arch
  // radius (16 m) and larger than a niche, and it sits outside the measured
  // naos, which is what "excluding the apse" requires.
  apseRadius: 10,

  // Pier plan. Not measured here. Four piers at the dome-bay corners, each
  // 7.5 m north-south and 6 m east-west, rising to the arch spring. Large
  // enough to read as the main piers, small enough to leave an aisle.
  pierNS: 7.5,
  pierEW: 6,

  // Clear span of the central nave, set equal to the north-south dome axis
  // so the side arches land on the colonnade line.
  // (Same number as domeNS; named separately so the mesh reads clearly.)
};

export function derivedDimensions(measured = MEASURED, estimated = ESTIMATED) {
  const archSpring = measured.crown - 2 * estimated.hemisphereRise;
  const domeSpring = archSpring + estimated.hemisphereRise;
  const naveNS = estimated.domeNS;
  const halfNaveNS = naveNS / 2;
  const halfDomeEW = estimated.domeEW / 2;
  const aisleWidth = (measured.naosWidth - naveNS) / 2;
  const halfNaosLength = measured.naosLength / 2;
  const halfNaosWidth = measured.naosWidth / 2;
  const semiReach = estimated.hemisphereRise; // how far the semidome runs east of the arch
  return {
    ...measured,
    ...estimated,
    archSpring,
    domeSpring,
    naveNS,
    halfNaveNS,
    halfDomeEW,
    aisleWidth,
    halfNaosLength,
    halfNaosWidth,
    semiReach,
    semiRX: halfNaveNS,
    semiRY: estimated.hemisphereRise,
    semiRZ: estimated.hemisphereRise,
    domeRX: halfNaveNS,
    domeRY: estimated.hemisphereRise,
    domeRZ: halfDomeEW,
  };
}

/**
 * Enclosed air of this model, in m³, as the sum of non-overlapping parts.
 * Curved pieces use the ellipsoid formulas that match the roof mesh
 * (quarter-ellipsoid semidomes, half-ellipsoid dome, half-cylinder apse).
 */
export function volumeLedger(dims = derivedDimensions()) {
  const d = dims;
  const centralLower = d.naveNS * d.naosLength * d.archSpring;
  const bayUpper = d.naveNS * d.domeEW * d.hemisphereRise;
  const oneSemidome = (1 / 3) * Math.PI * d.semiRX * d.semiRY * d.semiRZ;
  const twoSemidomes = 2 * oneSemidome;
  const dome = (2 / 3) * Math.PI * d.domeRX * d.domeRY * d.domeRZ;

  const aisleGross = 2 * d.aisleWidth * d.naosLength * d.archSpring;
  const slab = 2 * d.aisleWidth * d.naosLength * d.slabThickness;
  const pier = 4 * d.pierNS * d.pierEW * d.archSpring;
  // The slab subtraction and the pier subtraction both remove the bit of
  // slab that passes through a pier. Add that intersection back once.
  const pierSlab = 4 * d.pierNS * d.pierEW * d.slabThickness;
  const aisles = aisleGross - slab - pier + pierSlab;

  const narthex = d.naosWidth * d.narthexDepth * d.narthexHeight;
  const apseLower = 0.5 * Math.PI * d.apseRadius * d.apseRadius * d.archSpring;
  const apseCap = (1 / 3) * Math.PI * d.apseRadius ** 3;

  const naos = centralLower + bayUpper + twoSemidomes + dome + aisles;
  const total = naos + narthex + apseLower + apseCap;

  return {
    centralLower,
    bayUpper,
    oneSemidome,
    twoSemidomes,
    dome,
    aisleGross,
    slab,
    pier,
    pierSlab,
    aisles,
    narthex,
    apseLower,
    apseCap,
    naos,
    total,
  };
}

/**
 * Published model volumes, for the write-up only.
 * None of these is a target the geometry is allowed to chase.
 */
export const PUBLISHED_VOLUMES = {
  suGul2019JasaTableI: { m3: 145020, cite: '[SuGul2019JASA] Table I, p. 2706' },
  weitze2002Table1: { m3: 255800, cite: '[Weitze2002] Table 1' },
  suGul2019AcousticsAbout: { m3: 150000, cite: '[SuGul2019Acoustics], page unverified' },
  thesisAbout: { m3: 200000, cite: '[SuGul2015Thesis], page unverified' },
};

/** Liturgical (east, north, up) → engine [north, up, east]. */
export function liturgicalToEngine(east, north, up) {
  return [north, up, east];
}

export function engineToLiturgical(x, y, z) {
  return { east: z, north: x, up: y };
}
