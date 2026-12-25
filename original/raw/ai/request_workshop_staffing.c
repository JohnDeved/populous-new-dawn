#include "../original.h"

// 004e5ca0
/* Producer: crew a Boat House or Balloon Hut */

undefined4 request_workshop_staffing(T_tribe *tribe,int task_index)

{
  byte bVar1;
  T_building *building;
  bool unusable;
  char cVar3;
  int iVar4;
  int iVar5;
  uint uVar6;
  short *psVar7;
  uint *puVar8;
  uint choice;
  uint uVar10;
  uint building_id;
  short wanted [4];

  wanted[0] = 1;
  wanted[1] = 1;
  wanted[2] = 1;
  wanted[3] = 1;
  choice = 0;
  iVar4 = can_start_task(tribe,0x10,0);
  if (iVar4 != 0) {
    iVar4 = 0;
    do {
      iVar5 = building_permission((int)*(short *)((int)workshop_models + iVar4),(int)tribe->index)
      ;
      if ((iVar5 == 0) ||
         (iVar5 = count_vehicle_workshops(tribe,(int)*(short *)((int)workshop_vehicles + iVar4)),
         iVar5 == 0)) {
LAB_004e5d54:
        *(undefined2 *)((int)wanted + iVar4) = 0;
      }
      else {
        iVar5 = tribe->index * 0x30;
        if ((*(char *)(*(short *)((int)workshop_attributes + iVar4) + 0x9607ea + iVar5) == '\0') ||
           (bVar1 = *(byte *)(iVar5 + 0x9607ea + (int)*(short *)((int)workshop_attributes + iVar4)),
           uVar6 = tribe->people_count,
           iVar5 = count_vehicles(tribe,(int)*(short *)((int)workshop_vehicles + iVar4)),
           (int)uVar6 / (int)(uint)bVar1 < iVar5)) goto LAB_004e5d54;
      }
      iVar4 = iVar4 + 2;
    } while (iVar4 < 8);
    psVar7 = wanted;
    do {
      if (*psVar7 != 0) {
        choice = choice + 1;
      }
      psVar7 = psVar7 + 1;
    } while (psVar7 < wanted + 4);
    if (0 < (int)choice) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
      uVar6 = 0;
      choice = game_state.random % choice;
      psVar7 = wanted;
      do {
        uVar10 = choice;
        if ((*psVar7 != 0) && (uVar10 = choice - 1, choice = uVar6, uVar10 == 0xffffffff)) break;
        choice = uVar10;
        psVar7 = psVar7 + 1;
        uVar6 = uVar6 + 1;
      } while (psVar7 < wanted + 4);
      iVar4 = count_available_people(tribe);
      if ((int)(uint)unit_type_array_building[workshop_models[choice]].slots <= iVar4) {
        building_id = 0xffffffff;
        for (building = tribe->buildings; building != (T_building *)0x0;
            building = (T_building *)building->next_in_list) {
          if ((ushort)building->model == workshop_models[choice]) {
            unusable = false;
            iVar4 = 0;
            puVar8 = &tribe->tasks[0].flags;
            do {
              if ((((*puVar8 & 1) != 0) && (*(byte *)((int)puVar8 + 0x11) == 0x10)) &&
                 ((uint)building->id == puVar8[-3])) {
                unusable = true;
                break;
              }
              puVar8 = (uint *)((int)puVar8 + 0x52);
              iVar4 = iVar4 + 1;
            } while (iVar4 < 10);
            if (((building->state != 2) || (cVar3 = building_is_full(building), cVar3 != '\0')) ||
               (building->inside != 0)) {
              unusable = true;
            }
            if (!unusable) {
              building_id = (uint)building->id;
              break;
            }
          }
        }
        if (building_id != 0xffffffff) {
          set_task(tribe,task_index,0x10,building_id,0,0,0);
          return 1;
        }
      }
    }
  }
  return 0;
}
