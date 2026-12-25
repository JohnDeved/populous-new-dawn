#include "../original.h"

// 0044f2f0
/* Tell objects in a cell that the ground changed */

uint32_t notify_terrain_objects(byte param_1,undefined4 param_2,undefined4 param_3,sbyte param_4)

{
  T_object *poVar1;
  uint *puVar2;
  char cVar3;
  byte bVar4;
  ushort uVar5;
  short sVar6;
  uint uVar7;
  uint uVar8;
  int iVar9;
  int iVar10;
  uint uVar11;
  int iVar12;
  uint *puVar13;
  char local_3e;
  char cStack_3d;
  undefined2 local_3c;
  undefined2 local_3a;
  int local_2c;
  uint local_20;
  ushort local_1c;
  int local_18;
  ushort local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  uVar11 = 0;
  bVar4 = param_1 & 1;
  if (bVar4 != 0) {
    uVar11 = 4;
    request_minimap_land_repaint();
  }
  param_1 = param_1 & 2;
  if (param_1 != 0) {
    uVar11 = uVar11 | 8;
  }
  local_3e = (char)param_2;
  cStack_3d = (char)((uint)param_2 >> 8);
  cStack_3d = cStack_3d + (char)param_3 * -2;
  iVar10 = (short)param_3 * 2 + 1;
  for (iVar12 = iVar10; local_3c = CONCAT11(cStack_3d,local_3e + (char)param_3 * -2),
      local_2c = iVar10, iVar12 != 0; iVar12 = iVar12 + -1) {
    for (; local_2c != 0; local_2c = local_2c + -1) {
      uVar8 = (local_3c & 0xfe) * 2 | local_3c & 0xfe00;
      for (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
          poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
        uVar7 = poVar1->flags2 | uVar11;
        poVar1->flags2 = uVar7;
        if ((param_1 != 0) && (poVar1->class == 1)) {
          if ((poVar1->model == 7) && (poVar1->tribe == param_4)) {
            poVar1->flags2 = uVar7 & 0xfffffff7;
          }
          else {
            note_attacker_tribe(poVar1,param_4);
          }
        }
      }
      PART(local_3a,0,1) = (char)local_3c;
      cVar3 = (char)local_3a;
      local_3a = CONCAT11(PART(local_3c,1,1) + -2,(char)local_3a);
      local_14 = local_3a;
      local_1c = local_3c;
      PART(local_3a,0,1) = (char)local_3a + -2;
      local_3a = CONCAT11(PART(local_3c,1,1) + -2,(char)local_3a);
      uVar5 = local_3a;
      local_c = local_3a;
      local_3a = CONCAT11(PART(local_3c,1,1),(char)local_3a);
      local_4 = local_3a;
      local_20 = uVar8 * 4 + 0x8a03e4;
      local_18 = ((local_14 & 0xfe) * 2 | local_14 & 0xfe00) * 4 + 0x8a03e4;
      local_10 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4 + 0x8a03e4;
      puVar13 = &local_20;
      local_8 = ((local_3a & 0xfe) * 2 | local_3a & 0xfe00) * 4 + 0x8a03e4;
      do {
        puVar2 = (uint *)*puVar13;
        uVar5 = (ushort)puVar2[2] & 0x3ff;
        if (uVar5 != 0) {
          poVar1 = object_by_id[uVar5];
          if ((*puVar2 & 0x200) != 0) {
            if (bVar4 != 0) {
              *puVar2 = *puVar2 | 0x20000;
            }
            if (param_1 != 0) {
              record_building_attacker(poVar1,param_4);
            }
          }
          puVar2 = &poVar1->flags2;
          *puVar2 = *puVar2 | uVar11;
        }
        puVar13 = puVar13 + 2;
      } while (puVar13 < &stack0x00000000);
      local_3c = CONCAT11(PART(local_3c,1,1),cVar3 + '\x02');
    }
    cStack_3d = PART(local_3c,1,1) + '\x02';
  }
  if (bVar4 != 0) {
    iVar12 = 0x89d1c8;
    update_walk_masks(param_2,param_3);
    uVar5 = (ushort)param_2;
    PART(local_20,0,2) = uVar5 & 0xfefe;
    iVar10 = 0;
    sVar6 = (((ushort)local_20 >> 8) + 1) * 0x100;
    local_20 = CONCAT22(sVar6,uVar5) & 0xfffffefe;
    do {
      if ((((*(char *)(iVar12 + 0xc20) != '\0') && (*(int *)(iVar12 + 0x949) == 0)) &&
          (uVar11 = (int)(short)(((uVar5 & 0xfe) + 1) * 0x100) - (int)*(short *)(iVar12 + 0x911),
          uVar8 = (int)uVar11 >> 0x1f, iVar9 = ((short)param_3 + 6) * 0x200,
          (int)((uVar11 ^ uVar8) - uVar8) < iVar9)) &&
         (uVar11 = (int)sVar6 - (int)*(short *)(iVar12 + 0x913), uVar8 = (int)uVar11 >> 0x1f,
         (int)((uVar11 ^ uVar8) - uVar8) < iVar9)) {
        game_state.start_ground_changed[iVar10] = 1;
      }
      iVar10 = iVar10 + 1;
      iVar12 = iVar12 + 0xc65;
    } while (iVar10 < 4);
    invalidate_timber_routes(param_2,param_3);
  }
  return;
}
