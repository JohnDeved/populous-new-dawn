#include "../original.h"

// 0040b320
/* Create smoke at a random fire point of a damaged building. */

T_object * create_damage_smoke(T_building *building)

{
  sbyte sVar1;
  byte *pbVar2;
  uint uVar3;
  int iVar4;
  uint uVar5;
  T_object *local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  uVar5 = 0;
  local_c = (T_object *)0x0;
  sVar1 = objs0_mem[(short)building->sprite].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  pbVar2 = shapes[sVar1].fire_points + 2;
  do {
    if (*pbVar2 == 0) break;
    pbVar2 = pbVar2 + 3;
    uVar5 = uVar5 + 1;
  } while ((int)uVar5 < 6);
  if (uVar5 != 0) {
    if (6 < (int)uVar5) {
      uVar5 = 6;
    }
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
    iVar4 = (game_state.random % uVar5) * 3;
    frame_8.local_8.x = (ushort)shapes[sVar1].fire_points[iVar4] * 0x20 +
                building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
    frame_8.local_8.y = (ushort)shapes[sVar1].fire_points[iVar4 + 2] * 0x20 +
                building->anchor_y + (ushort)shapes[sVar1].origin_y * -0x100;
    iVar4 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
    frame_8.local_8.height = (short)iVar4;
    local_c = create_object(7,0x4c,building->tribe,&frame_8.local_8);
  }
  return local_c;
}
