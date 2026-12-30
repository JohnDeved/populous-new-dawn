#include "../original.h"

// 004ba590
/* Restart the 1200 turns before repairs */

void reset_repair_wait(int param_1)

{
  *(short *)(param_1 + 0x94) = (short)sw_bldg_damage_delay;
  return;
}
