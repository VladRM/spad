/** Reads the speech of a fight aloud, for children who cannot read yet and for everybody who stands far away. Uses only voices that live on this computer
 *  (some of the browser's own send the text away); without one for the language it stays silent and the words on screen are all there is. */
import { SPOKEN } from '../../ui/voices.ts';
import type { Text } from '../types.ts';

/** Clear voices first: a Mac also has joke voices, and they come early in the alphabet. */
const GOOD = /ioana|andrei|samantha|daniel|zira|david/i;
/** A test browser would talk through the speakers of whoever runs it. */
const synth = () => (navigator.webdriver ? undefined : window.speechSynthesis);

export function pickVoice<V extends Pick<SpeechSynthesisVoice, 'lang' | 'localService' | 'name' | 'default'>>(all: V[], lang: string): V | null {
  const own = all.filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
  return own.find((v) => GOOD.test(v.name)) ?? own.find((v) => v.default) ?? own[0] ?? null;
}
export class Voice {
  /** The list comes late: ask for it early. */
  constructor(private readonly on: () => boolean) { if (SPOKEN) synth()?.getVoices(); }
  say(who: 'helper' | 'enemy', text: Text, lang: 'ro' | 'en') {
    const s = synth(), voice = s && pickVoice(s.getVoices(), lang);
    this.stop();
    if (!SPOKEN || !s || !voice || !this.on()) return;
    const u = new SpeechSynthesisUtterance(text[lang]);
    u.voice = voice; u.lang = voice.lang; u.pitch = who === 'helper' ? 1.35 : 0.7; u.rate = 1.05;
    s.speak(u);
  }
  stop() { synth()?.cancel(); }
}
