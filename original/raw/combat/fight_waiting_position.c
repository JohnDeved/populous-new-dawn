#include "../original.h"

// 0051f750
/* WARNING: Removing unreachable block (ram,0x0051f7a2) */
/* WARNING: Removing unreachable block (ram,0x0051f7ac) */
/* Find a free waiting place around a fight, first on the person's own side */

void fight_waiting_position(T_object *object,T_object *object2,ushort *param_3)

{
  undefined2 uVar1;
  undefined2 uVar2;
  undefined2 uVar4;
  T_object *poVar3;
  undefined2 uVar5;
  bool bVar6;
  bool bVar7;
  char cVar8;
  ushort uVar9;
  uint uVar10;
  int iVar11;
  short sVar12;
  uint uVar13;
  int iVar14;
  undefined2 local_1a;
  int local_18;
  uint local_10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  local_18 = 0;
  bVar7 = false;
  do {
    if (bVar7) goto LAB_0051f964;
    if (local_18 == 0) {
      uVar13 = (uint)(ushort)(object2->x - object->x);
      uVar10 = (uint)(ushort)(object2->y - object->y);
      if (0x7fff < uVar13) {
        uVar13 = uVar13 - 0x10000;
      }
      if (0x7fff < uVar10) {
        uVar10 = uVar10 - 0x10000;
      }
      uVar9 = calc_angle(uVar13,-uVar10);
      local_10 = uVar9 & 0x7ff;
    }
    else if (local_18 == 1) {
      uVar10 = game_state.random * 0x24a1 + 0x24df;
      uVar13 = uVar10 >> 0xd;
      game_state.random = uVar13 | uVar10 * 0x80000;
      local_10 = (uVar13 & 0x1f) << 6;
    }
    iVar14 = 0;
    sVar12 = -1;
    local_10 = local_10 & 0xffffffc0;
    do {
      iVar14 = iVar14 + 1;
      uVar1 = object->x;
      uVar4 = object->y;
      frame_8.local_8.height = object->height;
      frame_8.local_8.x = uVar1;
      frame_8.local_8.y = uVar4;
      move_by_angle(&frame_8.local_8,(short)(iVar14 / 2) * sVar12 * 0x40 + (short)local_10 & 0x7ff,0x1c0);
      iVar11 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
      frame_8.local_8.height = (short)iVar11;
      cVar8 = person_step_collision((T_person *)object2,&frame_8.local_8);
      if (cVar8 == '\0') {
        bVar6 = false;
        if (local_18 == 0) {
          local_1a = CONCAT11((char)(frame_8.local_8.y >> 8),(char)(frame_8.local_8.x >> 8));
          for (poVar3 = object_by_id
                        [(short)(&game_state.cells[0].first_object)
                                [((local_1a & 0xfe) * 2 | local_1a & 0xfe00) * 2]];
              poVar3 != (T_object *)0x0; poVar3 = object_by_id[poVar3->cell_next]) {
            if (((object2 != poVar3) && (poVar3->x == frame_8.local_8.x)) && (poVar3->y == frame_8.local_8.y)) {
              bVar6 = true;
              break;
            }
          }
        }
        if (!bVar6) {
          bVar7 = true;
          break;
        }
      }
      sVar12 = -sVar12;
    } while (iVar14 < 0x20);
    local_18 = local_18 + 1;
  } while (local_18 < 2);
  if (!bVar7) {
    uVar2 = object->x;
    uVar5 = object->y;
    frame_8.local_8.x = uVar2;
    frame_8.local_8.y = uVar5;
  }
LAB_0051f964:
  *param_3 = frame_8.local_8.x;
  param_3[1] = frame_8.local_8.y;
  return;
}
