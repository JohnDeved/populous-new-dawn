#include "../original.h"

// 004171f0
/* Number of the resolution in the table of view presets, or of the one that seems nearest */

int get_vconfig_index(uint width,int height)

{
  uint uVar1;
  uint uVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  T_vconfig_struct *pvVar7;
  int local_4;

  local_4 = 0xfffffff;
  iVar6 = 0;
  pvVar7 = vconfig_dat_mem;
  iVar3 = -1;
  do {
    uVar1 = (uint)(short)pvVar7->screen_width;
    if ((width == uVar1) && (iVar4 = iVar6, (short)pvVar7->screen_height == height)) break;
    uVar2 = (int)(short)pvVar7->screen_height >> 0x1f;
    iVar5 = ((((int)(short)pvVar7->screen_height ^ uVar2) - uVar2) - height) *
            (((uVar1 ^ (int)uVar1 >> 0x1f) - ((int)uVar1 >> 0x1f)) - width);
    iVar4 = iVar3;
    if (iVar5 < local_4) {
      iVar4 = iVar6;
      local_4 = iVar5;
    }
    pvVar7 = pvVar7 + 5;
    iVar6 = iVar6 + 1;
    iVar3 = iVar4;
  } while (pvVar7 < &free_objects_high);
  if (iVar4 < 0) {
    iVar4 = 0;
  }
  return iVar4;
}
