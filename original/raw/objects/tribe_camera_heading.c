#include "../original.h"

// 004eebc0
/* WARNING: Removing unreachable block (ram,0x004eec35) */
/* WARNING: Removing unreachable block (ram,0x004eec3f) */
/* Angle from a point to the place 0x4000 behind a tribe's camera */

ushort tribe_camera_heading(sbyte tribe,T_position *pos)

{
  int iVar1;
  uint uVar2;
  uint uVar3;
  T_position local_8;

  iVar1 = (int)tribe;
  local_8.x = game_state.tribes[iVar1].camera_x;
  local_8.y = game_state.tribes[iVar1].camera_y;
  local_8.height = *(short *)&game_state.tribes[iVar1].field_0x28;
  move_by_angle(&local_8,game_state.tribes[iVar1].camera_angle + 0x400 & 0x7ff,0x4000);
  uVar3 = (uint)(ushort)(local_8.x - pos->x);
  uVar2 = (uint)(ushort)(local_8.y - pos->y);
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  if (0x7fff < uVar2) {
    uVar2 = uVar2 - 0x10000;
  }
  uVar3 = calc_angle(uVar3,-uVar2);
  return uVar3 & 0xffff07ff;
}
