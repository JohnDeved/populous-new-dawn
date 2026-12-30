#include "../original.h"

// 00499a00
void switch_stay_selected_off(void)

{
  level_flags = level_flags | 0x100000;
  return;
}
