#include "../original.h"

// 00501c00
/* WARNING: Removing unreachable block (ram,0x00501c57) */
/* WARNING: Removing unreachable block (ram,0x00501c4d) */
/* WARNING: Removing unreachable block (ram,0x00501db9) */
/* WARNING: Removing unreachable block (ram,0x00501dc3) */
/* Mark nearby people marching the same way; return the one nearest to his waypoint. */

T_object * find_marching_leader(T_object *object)

{
  sbyte sVar1;
  T_object *poVar2;
  byte index;
  char cVar3;
  ushort uVar4;
  ushort uVar5;
  short sVar6;
  int iVar7;
  uint uVar8;
  uint uVar9;
  int iVar10;
  undefined2 local_1c;
  undefined2 local_1a;
  struct __attribute__((packed)) { uint local_14; uint local_10; int local_c; T_object * local_8; uint local_4; } frame_14;

  iVar10 = 0;
  frame_14.local_8 = (T_object *)0x0;
  frame_14.local_10 = 0;
  frame_14.local_14 = 0;
  frame_14.local_4 = (uint)object->model;
  sVar1 = object->tribe;
  frame_14.local_c = 0xfffffff;
  uVar9 = (uint)(ushort)(object->waypoint_x - object->x);
  uVar8 = (uint)(ushort)(object->waypoint_y - object->y);
  if (0x7fff < uVar9) {
    uVar9 = uVar9 - 0x10000;
  }
  if (0x7fff < uVar8) {
    uVar8 = uVar8 - 0x10000;
  }
  uVar4 = calc_angle(uVar9,-uVar8);
  index = start_cell_search('\x02',0,0,3);
  if (index != 0) {
    local_1c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    cVar3 = next_search_cell(index,&frame_14.local_10,&frame_14.local_14);
    while (cVar3 != '\0') {
      local_1a = CONCAT11((char)frame_14.local_14 * '\x02' + PART(local_1c,1,1),
                          (char)frame_14.local_10 * '\x02' + (char)local_1c);
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_1a & 0xfe) * 2 | local_1a & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((((poVar2->class == 1) && (poVar2->tribe == sVar1)) && (poVar2->model == frame_14.local_4)) &&
           (((poVar2->state == 10 &&
             (*(short *)(&poVar2->field_0x8b + (uint)(byte)poVar2->field_0xa6 * 2) != 0)) &&
            (((*(ushort *)&poVar2->field_0x76 & 0x20) == 0 &&
             ((*(ushort *)&poVar2->field_0x76 & 8) != 0)))))) {
          uVar9 = (uint)(ushort)(poVar2->waypoint_x - poVar2->x);
          uVar8 = (uint)(ushort)(poVar2->waypoint_y - poVar2->y);
          if (0x7fff < uVar9) {
            uVar9 = uVar9 - 0x10000;
          }
          if (0x7fff < uVar8) {
            uVar8 = uVar8 - 0x10000;
          }
          uVar5 = calc_angle(uVar9,-uVar8);
          sVar6 = angle_distance(uVar5 & 0x7ff,uVar4 & 0x7ff);
          if (sVar6 < 0x71) {
            iVar10 = iVar10 + 1;
            poVar2->flags3 = poVar2->flags3 | 0x10;
            iVar7 = calc_distance_toroidal((short *)&poVar2->x,(short *)&poVar2->waypoint_x);
            if (iVar7 < frame_14.local_c) {
              frame_14.local_c = iVar7;
              frame_14.local_8 = poVar2;
            }
          }
        }
      }
      cVar3 = next_search_cell(index,&frame_14.local_10,&frame_14.local_14);
    }
    end_cell_search(index);
  }
  if (iVar10 < 2) {
    frame_14.local_8 = (T_object *)0x0;
  }
  return frame_14.local_8;
}
