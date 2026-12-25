#include "../original.h"

// 00417270
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void set_view_size(byte param_1,char param_2)

{
  int iVar1;

  if (((((byte)session_flags & 4) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) && (param_2 != '\0')
     ) {
    iVar1 = update_hud_width();
  }
  else {
    iVar1 = 0;
  }
  if (((int)((uint)param_1 * 0x10) < (short)screen_width - iVar1) &&
     ((int)((uint)param_1 * 0x10) < (int)(short)screen_height)) {
    vconfig_struct_0088f004.view_x = (short)iVar1 + (ushort)param_1 * 8;
    _DAT_0089c6c3 = (ushort)param_1;
    vconfig_struct_0088f004.view_width =
         (short)((short)screen_width - iVar1) + (ushort)param_1 * -0x10;
    vconfig_struct_0088f004.view_height = screen_height + (ushort)param_1 * -0x10;
    vconfig_struct_0088f004.view_y = (ushort)param_1 * 8;
  }
  return;
}
