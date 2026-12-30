#include "../original.h"

// 00416db0
void init_vconfig_struct_array(void)

{
  int preset;

  for (preset = 0; preset < 50; preset = preset + 1) {
    init_vconfig_struct(vconfig_dat_mem + preset);
  }
  return;
}
