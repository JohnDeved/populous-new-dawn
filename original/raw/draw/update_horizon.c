#include "../original.h"

// 00429f90
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Clamp the horizon row of the view to the screen */

void update_horizon(void)

{
  int iVar1;

  if (draw_mode == 2 || (draw_mode == 1 || _DAT_0089c6c3 != 0)) {
    iVar1 = (int)(short)surface_mem_height;
  }
  else {
    iVar1 = (int)vconfig_struct_0088f004.horizon_row;
    if (iVar1 < 0) {
      iVar1 = 0;
    }
    if ((short)surface_mem_height < iVar1) {
      iVar1 = (int)(short)surface_mem_height;
    }
  }
  surface_mem_offset = (short)surface_mem_index * iVar1;
  return;
}
