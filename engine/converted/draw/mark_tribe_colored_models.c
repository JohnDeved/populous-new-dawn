#include "../original.h"

// 00418de0
/* Set flag 1 (T_tribe tiles) on models 0x1e, 0x3e, 0x45, 0x8f and 0x90 */

void mark_tribe_colored_models(void)

{
  *(byte *)&models[0x1e].flags = (byte)models[0x1e].flags | 1;
  *(byte *)&models[0x8f].flags = (byte)models[0x8f].flags | 1;
  *(byte *)&models[0x90].flags = (byte)models[0x90].flags | 1;
  *(byte *)&models[0x90].flags = (byte)models[0x90].flags | 1;
  *(byte *)&models[0x3e].flags = (byte)models[0x3e].flags | 1;
  *(byte *)&models[0x45].flags = (byte)models[0x45].flags | 1;
  return;
}
