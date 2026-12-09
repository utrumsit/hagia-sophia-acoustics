/**
 * Widor, Symphony No. 5 in F minor, Op. 42 No. 1: V. Toccata, transcribed in two halves from
 * J. Hamelle's edition with the composer's 1918 revision (Paris, plate J. 1459 H., reissued
 * 1920; Sibley Music Library scan, pages 46-51) and joined here into one movement.
 */
import { joinFragments } from './notation.js';
import firstHalf from './widor-toccata-a.js';
import secondHalf from './widor-toccata-b.js';

export default joinFragments([firstHalf, secondHalf], { title: 'Toccata from Symphony No. 5' });
