#include "../original.h"

// 004904d0
/* Command 1152: move the camera to a marker */

void script_look_at_marker(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  byte bStack_5;
  short local_4;
  short local_2;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  if (draw_mode == 2) {
    process_cmd(0x15,0,0);
  }
  bStack_5 = (byte)(level_header.markers[uVar2] >> 8) & 0xfe;
  local_4 = ((level_header.markers[uVar2] & 0xfe) + 1) * 0x100;
  local_2 = (bStack_5 + 1) * 0x100;
  if ((PART(level_flags_1,3,1) & 1) == 0) {
    request_camera_focus(&local_4,0xffffffff,0);
  }
  return;
}
