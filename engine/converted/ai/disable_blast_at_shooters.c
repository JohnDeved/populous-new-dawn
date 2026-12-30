#include "../original.h"

// 004f2a70
/* Stop the computer Shaman from answering Firewarrior shots with Blast */

void disable_blast_at_shooters(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xffffdfff;
  return;
}
