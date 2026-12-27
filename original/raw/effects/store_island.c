#include "../original.h"

// 00478c60
/* Copy 25 x 25 ground corners and up to 50 objects, then flatten the source to sea level */

void store_island(T_object *object)

{
  ushort uVar1;
  char cVar2;
  char cVar3;
  short sVar4;
  uint uVar5;
  int iVar6;
  byte *pbVar7;
  byte *pbVar8;
  byte *pbVar9;
  T_object *poVar10;
  ushort local_12;
  undefined2 local_10;
  undefined4 local_e;
  undefined2 local_a;
  undefined4 local_8;
  int local_4;

  pbVar9 = game_state.island_heights;
  for (iVar6 = 0xe7; iVar6 != 0; iVar6 = iVar6 + -1) {
    pbVar9[0] = 0;
    pbVar9[1] = 0;
    pbVar9[2] = 0;
    pbVar9[3] = 0;
    pbVar9 = pbVar9 + 4;
  }
  *pbVar9 = 0;
  uVar1 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  PART(local_e,0,2) = uVar1 & 0xfefe;
  cVar2 = (char)(ushort)local_e + -0x18;
  pbVar9 = game_state.island_heights;
  iVar6 = 0;
  local_4 = 0x19;
  PART(local_8,1,1) = (char)((ushort)local_e >> 8);
  cVar3 = PART(local_8,1,1) + -0x18;
  local_e = CONCAT13(cVar3,CONCAT12(cVar2,uVar1)) & 0xfffffefe;
  local_a = PART(local_e,2,2);
  do {
    for (local_8 = 0x19; local_8 != 0; local_8 = local_8 + -1) {
      uVar5 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
      sVar4 = (&game_state.cells[0].height)[uVar5 * 2];
      *pbVar9 = (byte)sVar4;
      if (0xfe < sVar4) {
        *pbVar9 = 0xfe;
      }
      if ((iVar6 < 0x32) &&
         (poVar10 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]],
         poVar10 != (T_object *)0x0)) {
        pbVar7 = game_state.island_objects + iVar6 * 6;
        do {
          pbVar8 = pbVar7;
          if (((object_class_info[poVar10->class].flags & 0x20) == 0) &&
             ((poVar10->flags4 & 0x40000000) == 0)) {
            *pbVar7 = poVar10->class;
            pbVar8 = pbVar7 + 6;
            iVar6 = iVar6 + 1;
            pbVar7[1] = poVar10->model;
            pbVar7[5] = (byte)((int)((int)(short)poVar10->angle +
                                    ((int)(short)poVar10->angle >> 0x1f & 0xfU)) >> 4);
            if (poVar10->class == 2) {
              local_12 = CONCAT11((char)((ushort)*(undefined2 *)&poVar10->field_0x7c >> 8),
                                  (char)((ushort)*(undefined2 *)&poVar10->field_0x7a >> 8)) & 0xfefe
              ;
              local_10 = local_12;
            }
            else {
              local_10 = local_a;
            }
            pbVar7[2] = (char)local_10 - cVar2;
            pbVar7[4] = PART(local_10,1,1) - cVar3;
            sVar4 = poVar10->height;
            if (0xfd < sVar4) {
              sVar4 = 0xfe;
            }
            pbVar7[3] = (byte)sVar4;
          }
          poVar10 = object_by_id[poVar10->cell_next];
          pbVar7 = pbVar8;
        } while (poVar10 != (T_object *)0x0);
      }
      pbVar9 = pbVar9 + 1;
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    local_4 = local_4 + -1;
    local_a = CONCAT11(PART(local_a,1,1) + '\x02',cVar2);
  } while (local_4 != 0);
  local_4 = 0x19;
  local_a = PART(local_e,2,2);
  do {
    for (iVar6 = 0x19; iVar6 != 0; iVar6 = iVar6 + -1) {
      uVar5 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
      (&game_state.cells[0].height)[uVar5 * 2] = 0;
      for (poVar10 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
          poVar10 != (T_object *)0x0; poVar10 = object_by_id[poVar10->cell_next]) {
        if ((poVar10->flags4 & 0x40000000) == 0) {
          delete_object(poVar10);
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    local_4 = local_4 + -1;
    local_a = CONCAT11(PART(local_a,1,1) + '\x02',PART(local_e,2,1));
  } while (local_4 != 0);
  queue_terrain_update(local_e,0xd,1);
  remove_object(object);
  return;
}
