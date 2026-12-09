/**
 * Boëllmann, Suite gothique, Op. 25: IV. Toccata, transcribed in two halves (first edition
 * pages 13–17 and 18–22) that are joined here into one movement.
 */
import { joinFragments } from './notation.js';
import firstHalf from './gothique-4-toccata-a.js';
import secondHalf from './gothique-4-toccata-b.js';

export default joinFragments([firstHalf, secondHalf], { title: 'Suite gothique: IV. Toccata' });
