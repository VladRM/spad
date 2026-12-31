/** garzi.html: the duels (play.ts), or with ?simplu the plain prototype they grew from (main.ts). */
import { absNow } from '../track/types.ts';
void absNow; // the clock of all inputs starts with the page
if (new URLSearchParams(location.search).has('simplu')) void import('./main.ts'); else void import('./play.ts');
export {};
