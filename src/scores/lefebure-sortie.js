/**
 * Lefébure-Wély, Sortie in B-flat (L'Organiste moderne, 8e livraison), transcribed in two halves
 * (printed pages 1–4 and 5–9 of the Richault edition, plate 15200, Costallat reissue) joined here.
 */
import { joinFragments } from './notation.js';
import firstHalf from './lefebure-sortie-a.js';
import secondHalf from './lefebure-sortie-b.js';

export default joinFragments([firstHalf, secondHalf], { title: 'Sortie in B-flat' });
