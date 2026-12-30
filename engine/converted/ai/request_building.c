#include "../original.h"

// 004e5580
/* Computer producer: build a hut, camp or tower */

undefined4 request_building(T_tribe *tribe,uint param_2)

{
  byte bVar1;
  bool bVar2;
  undefined2 uVar3;
  int iVar4;
  int iVar5;
  uint *puVar6;
  undefined4 unaff_ESI;
  uint cell;

  uVar3 = computer_base_cell(tribe);
  cell = CONCAT22((short)((uint)unaff_ESI >> 0x10),uVar3);
  bVar1 = game_state.computer_attributes[tribe->index][9];
  iVar4 = count_tasks_of_type(tribe,0);
  if ((int)(uint)bVar1 <= iVar4) {
    return 0;
  }
  iVar4 = builds_towers(tribe);
  if (iVar4 != 0) {
    if (tribe->completed_buildings_by_model[4] == 0) {
      iVar4 = count_buildings_and_requests(tribe,4);
      if (iVar4 == 0) {
        iVar4 = start_build_task(tribe,4,param_2,cell);
        if (iVar4 != 0) {
          return 1;
        }
        goto LAB_004e565c;
      }
    }
    bVar2 = false;
    if (tribe->base_set == 0) {
      puVar6 = &tribe->tasks[0].flags;
      iVar4 = 10;
      do {
        if ((((*puVar6 & 1) != 0) && (*(byte *)((int)puVar6 + 0x11) == 0)) && (puVar6[-3] == 4)) {
          bVar2 = true;
        }
        puVar6 = (uint *)((int)puVar6 + 0x52);
        iVar4 = iVar4 + -1;
      } while (iVar4 != 0);
      if (!bVar2) {
        iVar4 = start_build_task(tribe,4,param_2,cell);
        if (iVar4 != 0) {
          return 1;
        }
      }
    }
  }
LAB_004e565c:
  if (school_build_order[0] != -1) {
    iVar4 = 0;
    do {
      iVar5 = building_permission((int)*(short *)((int)school_build_order + iVar4),(int)tribe->index
                                 );
      if (iVar5 != 0) {
        bVar1 = *(byte *)(tribe->index * 0x30 + 0x9607ea +
                         (int)*(short *)((int)school_build_attributes + iVar4));
        iVar5 = count_buildings_and_requests(tribe,(int)*(short *)((int)school_build_order + iVar4))
        ;
        if (iVar5 < (int)(uint)bVar1) {
          iVar5 = start_build_task(tribe,(int)*(short *)((int)school_build_order + iVar4),param_2,
                                   cell);
          if (iVar5 != 0) {
            return 1;
          }
        }
      }
      iVar5 = iVar4 + 2;
      iVar4 = iVar4 + 2;
    } while (*(short *)((int)school_build_order + iVar5) != -1);
  }
  iVar4 = building_permission(0xd,(int)tribe->index);
  if (iVar4 == 0) {
    iVar4 = building_permission(0xe,(int)tribe->index);
    if (iVar4 != 0) goto LAB_004e570a;
  }
  else {
LAB_004e570a:
    bVar1 = game_state.computer_attributes[tribe->index][0x23];
    iVar4 = count_buildings_and_requests(tribe,0xd);
    if (iVar4 < (int)(uint)bVar1) {
      iVar4 = start_build_task(tribe,0xd,param_2,cell);
      if (iVar4 != 0) {
        return 1;
      }
    }
  }
  iVar4 = building_permission(0xf,(int)tribe->index);
  if (iVar4 == 0) {
    iVar4 = building_permission(0x10,(int)tribe->index);
    if (iVar4 == 0) goto LAB_004e57c2;
  }
  bVar1 = game_state.computer_attributes[tribe->index][0x24];
  iVar4 = count_buildings_and_requests(tribe,0xf);
  if (iVar4 < (int)(uint)bVar1) {
    iVar4 = start_build_task(tribe,0xf,param_2,cell);
    if (iVar4 != 0) {
      return 1;
    }
  }
LAB_004e57c2:
  bVar1 = game_state.computer_attributes[tribe->index][10];
  if (bVar1 != 0) {
    iVar4 = count_housing_places(tribe);
    if (iVar4 < (int)(uint)bVar1) {
      iVar4 = start_hut_task(tribe,param_2,cell);
      if (iVar4 != 0) {
        return 1;
      }
    }
  }
  return 0;
}
