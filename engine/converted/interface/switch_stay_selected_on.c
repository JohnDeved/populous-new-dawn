#include "../original.h"

// 004999f0
void switch_stay_selected_on(void)

{
  level_flags = level_flags & 0xffefffff;
  return;
}
