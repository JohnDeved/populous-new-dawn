#include "../original.h"

// 004eec80
/* WARNING: Removing unreachable block (ram,0x004eee01) */
/* WARNING: Removing unreachable block (ram,0x004eed28) */
/* WARNING: Removing unreachable block (ram,0x004eee0b) */
/* WARNING: Removing unreachable block (ram,0x004eed1e) */
/* Turn a person toward the camera of its own tribe */

void face_tribe_camera(T_person *person)

{
  sbyte sVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if ((((byte)session_flags & 8) == 0) && (((byte)demo_flags & 0x10) == 0)) {
    uVar2 = person->angle;
    sVar1 = person->tribe;
    if (sVar1 != -1) {
      frame_8.local_8.x = game_state.tribes[sVar1].camera_x;
      frame_8.local_8.y = game_state.tribes[sVar1].camera_y;
      frame_8.local_8.height = *(short *)&game_state.tribes[sVar1].field_0x28;
      move_by_angle(&frame_8.local_8,game_state.tribes[sVar1].camera_angle + 0x400 & 0x7ff,0x4000);
      uVar4 = (uint)(ushort)(frame_8.local_8.x - person->x);
      uVar3 = (uint)(ushort)(frame_8.local_8.y - person->y);
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      if (0x7fff < uVar3) {
        uVar3 = uVar3 - 0x10000;
      }
      uVar2 = calc_angle(uVar4,-uVar3);
      uVar2 = uVar2 & 0x7ff;
    }
    release_route((T_object *)person);
    person->turn_to_x = uVar2;
    uVar4 = person->flags2;
    person->flags2 = uVar4 | 0x80;
    person->flags2 = uVar4 | 0x1080;
    return;
  }
  uVar2 = person->angle;
  sVar1 = person->tribe;
  if (sVar1 != -1) {
    frame_8.local_8.x = game_state.tribes[sVar1].camera_x;
    frame_8.local_8.y = game_state.tribes[sVar1].camera_y;
    frame_8.local_8.height = *(short *)&game_state.tribes[sVar1].field_0x28;
    move_by_angle(&frame_8.local_8,game_state.tribes[sVar1].camera_angle + 0x400 & 0x7ff,0x4000);
    uVar4 = (uint)(ushort)(frame_8.local_8.x - person->x);
    uVar3 = (uint)(ushort)(frame_8.local_8.y - person->y);
    if (0x7fff < uVar4) {
      uVar4 = uVar4 - 0x10000;
    }
    if (0x7fff < uVar3) {
      uVar3 = uVar3 - 0x10000;
    }
    uVar2 = calc_angle(uVar4,-uVar3);
    uVar2 = uVar2 & 0x7ff;
  }
  person->angle = uVar2;
  return;
}
