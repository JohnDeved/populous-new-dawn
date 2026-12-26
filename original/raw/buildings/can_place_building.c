#include "../original.h"

// 004b9a20
/* Full placement test for a cell, model, quarter turn and tribe */

byte can_place_building(undefined4 param_1,byte param_2,byte param_3,char param_4)

{
  int iVar1;
  int iVar2;
  char cVar3;
  undefined1 uVar4;
  uint uVar5;
  byte *pbVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  undefined4 local_2a;
  char local_26;
  char cStack_25;
  byte bStack_24;
  byte bStack_23;
  undefined2 uStack_22;
  T_shape_entry *local_20;
  struct __attribute__((packed)) { ushort local_1c; short local_1a; } place_1c;
  int local_14;
  uint local_10;
  int local_c;
  uint local_8;
  int local_4;

  local_2a = CONCAT22(PART(local_2a,2,2),0x100);
  local_4 = 1;
  iVar9 = 0;
  cVar3 = tribe_can_build_more(param_4);
  iVar2 = near_bldg_cells;
  if (cVar3 == '\0') {
    local_2a = (uint)PART(local_2a,2,2) << 0x10;
    goto LAB_004b9c13;
  }
  iVar7 = (int)param_4;
  local_14 = iVar7 * 0xc65;
  iVar8 = near_bldg_cells + 1;
  local_2a = CONCAT31(((B3 *)((uint8_t *)&(local_2a) + 1))->v,game_state.tribes[iVar7].player_type == 1);
  uVar5 = (uint)param_2;
  if (uVar5 == 4) {
LAB_004b9a93:
    iVar9 = 1;
  }
  else if (uVar5 == 10) {
    iVar9 = 1;
    local_4 = 0;
    param_3 = 0;
  }
  else if (uVar5 == 0xb) goto LAB_004b9a93;
  local_20 = shapes + objs0_mem[unit_type_array_building[uVar5].first_model].shapes[param_3];
  PART(local_2a,2,1) = (char)param_1;
  local_26 = PART(local_2a,2,1) - local_20->origin_x;
  PART(local_2a,3,1) = (char)((uint)param_1 >> 8);
  local_c = 0;
  pbVar6 = local_20->mask;
  cStack_25 = PART(local_2a,3,1) - local_20->origin_y;
  local_2a = CONCAT13(cStack_25,CONCAT12(local_26,(ushort)local_2a));
  local_10 = (uint)local_20->width;
  local_8 = (uint)local_20->depth;
  if (local_8 != 0) {
    do {
      if (PART(local_2a,1,1) == '\0') break;
      bStack_24 = 0;
      bStack_23 = 0;
      uStack_22 = 0;
      if (0 < (int)local_10) {
        do {
          if (PART(local_2a,1,1) == '\0') break;
          if ((*pbVar6 & 1) != 0) {
            uVar4 = building_cell_valid((T_tribe *)(game_state.tribes[0].tasks[0].shares +
                                                 local_14 + -0x7e),
                                        CONCAT13(bStack_23,
                                                 CONCAT12(bStack_24,CONCAT11(cStack_25,local_26))),
                                        *pbVar6 & 0xf8,param_2,0,(char)local_2a);
            PART(local_2a,0,2) = CONCAT11(uVar4,(char)local_2a);
            if (((iVar9 == 0) &&
                (iVar9 = own_ground_on_ring(CONCAT13(bStack_23,
                                                     CONCAT12(bStack_24,CONCAT11(cStack_25,local_26)
                                                             )),iVar7,iVar8), param_2 == 0xd)) &&
               (iVar9 == 0)) {
              iVar9 = own_ground_on_ring(CONCAT13(bStack_23,
                                                  CONCAT12(bStack_24,CONCAT11(cStack_25,local_26))),
                                         iVar7,iVar2 + 3);
            }
          }
          if (((*pbVar6 & 4) != 0) &&
             (cVar3 = cell_has_blocking_scenery
                                (CONCAT13(bStack_23,CONCAT12(bStack_24,CONCAT11(cStack_25,local_26))
                                         )), cVar3 != '\0')) {
            PART(local_2a,0,2) = (ushort)(byte)local_2a;
          }
          pbVar6 = pbVar6 + 1;
          iVar1 = CONCAT22(uStack_22,CONCAT11(bStack_23,bStack_24)) + 1;
          bStack_24 = (byte)iVar1;
          bStack_23 = (byte)((uint)iVar1 >> 8);
          uStack_22 = (undefined2)((uint)iVar1 >> 0x10);
          local_26 = local_26 + '\x02';
        } while (iVar1 < (int)local_10);
      }
      local_26 = PART(local_2a,2,1);
      local_c = local_c + 1;
      cStack_25 = cStack_25 + '\x02';
    } while (local_c < (int)local_8);
  }
LAB_004b9c13:
  if (local_4 != 0) {
    if (PART(local_2a,1,1) == '\0') {
      return 0;
    }
    if (iVar9 != 0) {
      bStack_24 = (byte)((uint)local_2a >> 0x10);
      bStack_23 = (byte)((uint)local_2a >> 0x18);
      place_1c.local_1c = (ushort)(bStack_24 & 0xfe) * 0x100 + local_20->outside_x * 0x40;
      place_1c.local_1a = (ushort)(bStack_23 & 0xfe) * 0x100 + local_20->outside_y * 0x40;
      cVar3 = standing_collision(&place_1c.local_1c,'\0');
      if (cVar3 != '\0') {
        local_2a = 0;
      }
    }
  }
  if ((PART(local_2a,1,1) != '\0') && (iVar9 != 0)) {
    return 1;
  }
  return 0;
}
