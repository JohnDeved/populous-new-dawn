#include "../original.h"

// 004eee50
/* WARNING: Removing unreachable block (ram,0x004eeec9) */
/* WARNING: Removing unreachable block (ram,0x004eeed3) */
/* Turn a person toward the local player's camera at once */

void face_player_camera(T_object *object)

{
  ushort uVar1;
  int iVar2;
  uint uVar3;
  uint uVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar2 = (int)player_tribe;
  frame_8.local_8.x = game_state.tribes[iVar2].camera_x;
  frame_8.local_8.y = game_state.tribes[iVar2].camera_y;
  frame_8.local_8.height = *(short *)&game_state.tribes[iVar2].field_0x28;
  move_by_angle(&frame_8.local_8,game_state.tribes[iVar2].camera_angle + 0x400 & 0x7ff,0x4000);
  uVar4 = (uint)(ushort)(frame_8.local_8.x - object->x);
  uVar3 = (uint)(ushort)(frame_8.local_8.y - object->y);
  if (0x7fff < uVar4) {
    uVar4 = uVar4 - 0x10000;
  }
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  uVar1 = calc_angle(uVar4,-uVar3);
  uVar1 = uVar1 & 0x7ff;
  if ((((byte)session_flags & 8) == 0) && (((byte)demo_flags & 0x10) == 0)) {
    if ((object->flags2 & 0x80) != 0) {
      object->turn_to_x = uVar1;
    }
    object->heading = uVar1;
    if ((object->flags2 & 0x8000) == 0) {
      object->angle = uVar1;
      return;
    }
    object->angle = uVar1 + 0x400 & 0x7ff;
    return;
  }
  object->angle = uVar1;
  return;
}
