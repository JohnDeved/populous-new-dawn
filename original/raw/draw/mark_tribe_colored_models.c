#include "../original.h"

// 00418de0
/* Set flag 1 (T_tribe tiles) on models 0x1e, 0x3e, 0x45, 0x8f and 0x90 */

void mark_tribe_colored_models(void)

{
  *(byte *)&objs0_mem[0x1e].flags = (byte)objs0_mem[0x1e].flags | 1;
  *(byte *)&objs0_mem[0x8f].flags = (byte)objs0_mem[0x8f].flags | 1;
  *(byte *)&objs0_mem[0x90].flags = (byte)objs0_mem[0x90].flags | 1;
  *(byte *)&objs0_mem[0x90].flags = (byte)objs0_mem[0x90].flags | 1;
  *(byte *)&objs0_mem[0x3e].flags = (byte)objs0_mem[0x3e].flags | 1;
  *(byte *)&objs0_mem[0x45].flags = (byte)objs0_mem[0x45].flags | 1;
  return;
}
