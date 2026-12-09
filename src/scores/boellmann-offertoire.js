/**
 * Boëllmann, Offertoire sur des Noëls, transcribed in two parts (printed pages 2–4 and 5–7 of
 * the Durand edition, plate D. & F. 5351; Sibley Music Library scan) joined here.
 */
import { joinFragments } from './notation.js';
import firstPart from './boellmann-offertoire-a.js';
import secondPart from './boellmann-offertoire-b.js';

export default joinFragments([firstPart, secondPart], { title: 'Offertoire sur des Noëls' });
