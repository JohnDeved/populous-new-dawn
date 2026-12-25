#include "flights.h"

// 0041c050
/* After a win, in about half of all frames */
void cheer_for_winner(void)
{
  if (session_flags & 0x2000000 && (cosmetic() & 15) >= 8) play_sound(0, 0x30, 1);
}
