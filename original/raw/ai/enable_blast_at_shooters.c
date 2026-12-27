#include "../original.h"

// 004f2a60
/* Let the computer Shaman answer Firewarrior shots with Blast */

void enable_blast_at_shooters(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x2000;
  return;
}
