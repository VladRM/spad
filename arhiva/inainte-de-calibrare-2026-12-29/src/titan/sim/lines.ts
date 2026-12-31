/** What is said on the way, each line once at most. Short, warm, never in the way. `helper` = Șurubel, `enemy` = the giant, who has hardly noticed. */
import type { Text } from '../types.ts';
export type LineId = 'hello' | 'three' | 'steal' | 'flea' | 'tilt' | 'tail' | 'low' | 'edge' | 'half' | 'lurch' | 'wild' | 'retry' | 'bye';
type Line = { who: 'helper' | 'enemy'; ms: number; /** may talk over another line */ now?: boolean; text: Text };
export const LINES: Record<LineId, Line> = {
  hello: { who: 'helper', ms: 2400, now: true, text: { ro: 'Suntem pe spatele lui! Nu-l gâdila prea tare.', en: 'We are on his back! Try not to tickle him.' } },
  three: { who: 'helper', ms: 2000, text: { ro: 'Trei fulgere! Mi s-a zburlit antena!', en: 'Three bolts! My antenna is standing up!' } },
  steal: { who: 'helper', ms: 2000, text: { ro: 'I-ai furat fulgerul! Ce obraznic!', en: 'You stole his lightning! How cheeky!' } },
  flea: { who: 'helper', ms: 2100, text: { ro: 'Are purici! Purici cu baterii!', en: 'He has fleas! Fleas with batteries!' } },
  tilt: { who: 'enemy', ms: 2200, text: { ro: 'Mă mănâncă spatele… ia să mă întind puțin.', en: 'My back itches… let me stretch a little.' } },
  tail: { who: 'enemy', ms: 2000, text: { ro: 'Stai așa, dau eu cu mătura!', en: 'Hold on, let me sweep up there!' } },
  low: { who: 'helper', ms: 2000, text: { ro: 'Respiră. Auriul vine, albastrul e al tău.', en: 'Breathe. Gold is coming, blue is yours.' } },
  edge: { who: 'helper', ms: 2000, text: { ro: 'Te-am prins! Podeaua e în partea cealaltă.', en: 'Got you! The floor is over there.' } },
  half: { who: 'enemy', ms: 2100, text: { ro: 'Au! Ăla era catargul meu de duminică!', en: 'Ow! That was my Sunday mast!' } },
  lurch: { who: 'enemy', ms: 2200, now: true, text: { ro: 'Hap… hap… HAPCIU!', en: 'Ah… ah… ACHOO!' } },
  wild: { who: 'enemy', ms: 2000, text: { ro: 'Bine, bine, m-am trezit!', en: 'All right, all right, I’m awake!' } },
  retry: { who: 'helper', ms: 2000, now: true, text: { ro: 'Încă o dată! Acum știi cum se scarpină.', en: 'Once more! Now you know how he scratches.' } },
  bye: { who: 'enemy', ms: 3000, now: true, text: { ro: 'Aaah… chiar acolo mă mânca. Mulțumesc!', en: 'Aaah… that was the itchy spot. Thank you!' } },
};
