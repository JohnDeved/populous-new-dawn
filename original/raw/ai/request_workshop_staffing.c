#include "../original.h"

// 004e5ca0
/* Producer: crew a Boat House or Balloon Hut */

undefined4 request_workshop_staffing(T_tribe *param_1,int param_2)

{
  byte bVar1;
  T_building *building;
  bool bVar2;
  char cVar3;
  int iVar4;
  int iVar5;
  uint uVar6;
  short *psVar7;
  uint *puVar8;
  uint uVar9;
  uint uVar10;
  uint uStack_10;
  short asStack_8 [4];

  asStack_8[0] = 1;
  asStack_8[1] = 1;
  asStack_8[2] = 1;
  asStack_8[3] = 1;
  uVar9 = 0;
  iVar4 = can_start_task(param_1,0x10,0);
  if (iVar4 != 0) {
    iVar4 = 0;
    do {
      iVar5 = building_permission((int)*(short *)((int)workshop_models + iVar4),(int)param_1->index)
      ;
      if ((iVar5 == 0) ||
         (iVar5 = count_vehicle_workshops(param_1,(int)*(short *)((int)workshop_vehicles + iVar4)),
         iVar5 == 0)) {
LAB_004e5d54:
        *(undefined2 *)((int)asStack_8 + iVar4) = 0;
      }
      else {
        iVar5 = param_1->index * 0x30;
        if ((*(char *)(*(short *)((int)workshop_attributes + iVar4) + 0x9607ea + iVar5) == '\0') ||
           (bVar1 = *(byte *)(iVar5 + 0x9607ea + (int)*(short *)((int)workshop_attributes + iVar4)),
           uVar6 = param_1->people_count,
           iVar5 = count_vehicles(param_1,(int)*(short *)((int)workshop_vehicles + iVar4)),
           (int)uVar6 / (int)(uint)bVar1 < iVar5)) goto LAB_004e5d54;
      }
      iVar4 = iVar4 + 2;
    } while (iVar4 < 8);
    psVar7 = asStack_8;
    do {
      if (*psVar7 != 0) {
        uVar9 = uVar9 + 1;
      }
      psVar7 = psVar7 + 1;
    } while (psVar7 < &stack0x00000000);
    if (0 < (int)uVar9) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
      uVar6 = 0;
      uVar9 = game_state.random % uVar9;
      psVar7 = asStack_8;
      do {
        uVar10 = uVar9;
        if ((*psVar7 != 0) && (uVar10 = uVar9 - 1, uVar9 = uVar6, uVar10 == 0xffffffff)) break;
        uVar9 = uVar10;
        psVar7 = psVar7 + 1;
        uVar6 = uVar6 + 1;
      } while (psVar7 < &stack0x00000000);
      iVar4 = count_available_people(param_1);
      if ((int)(uint)unit_type_array_building[workshop_models[uVar9]].slots <= iVar4) {
        uStack_10 = 0xffffffff;
        for (building = param_1->buildings; building != (T_building *)0x0;
            building = (T_building *)building->next_in_list) {
          if ((ushort)building->model == workshop_models[uVar9]) {
            bVar2 = false;
            iVar4 = 0;
            puVar8 = &param_1->tasks[0].flags;
            do {
              if ((((*puVar8 & 1) != 0) && (*(byte *)((int)puVar8 + 0x11) == 0x10)) &&
                 ((uint)building->id == puVar8[-3])) {
                bVar2 = true;
                break;
              }
              puVar8 = (uint *)((int)puVar8 + 0x52);
              iVar4 = iVar4 + 1;
            } while (iVar4 < 10);
            if (((building->state != 2) || (cVar3 = building_is_full(building), cVar3 != '\0')) ||
               (building->inside != 0)) {
              bVar2 = true;
            }
            if (!bVar2) {
              uStack_10 = (uint)building->id;
              break;
            }
          }
        }
        if (uStack_10 != 0xffffffff) {
          set_task(param_1,param_2,0x10,uStack_10,0,0,0);
          return 1;
        }
      }
    }
  }
  return 0;
}
