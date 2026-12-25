#include "../original.h"

// 004e59a0
/* Producer: train people, one candidate type drawn at random */

undefined4 request_training(T_tribe *param_1,int param_2)

{
  int iVar1;
  int iVar2;
  uint uVar3;
  short *psVar4;
  uint uVar5;
  uint uVar6;
  short local_8 [4];

  local_8[0] = 1;
  local_8[1] = 1;
  local_8[2] = 1;
  local_8[3] = 1;
  uVar5 = 0;
  iVar1 = can_start_task(param_1,6,0);
  if (iVar1 != 0) {
    iVar1 = 0;
    do {
      iVar2 = building_permission((int)*(short *)((int)training_schools + iVar1),(int)param_1->index
                                 );
      if ((((iVar2 == 0) ||
           ((int)((uint)*(byte *)(param_1->index * 0x30 + 0x9607ea +
                                 (int)*(short *)((int)training_attributes + iVar1)) *
                 param_1->people_count) / 100 <=
            (int)(short)param_1->people_by_model[*(short *)((int)training_models + iVar1)])) ||
          ((short)param_1->completed_buildings_by_model[*(short *)((int)training_schools + iVar1)] <
           1)) || (iVar2 = find_finished_building
                                     (param_1,(int)*(short *)((int)training_schools + iVar1)),
                  iVar2 == 0)) {
        *(undefined2 *)((int)local_8 + iVar1) = 0;
      }
      iVar1 = iVar1 + 2;
    } while (iVar1 < 8);
    psVar4 = local_8;
    do {
      if (*psVar4 != 0) {
        uVar5 = uVar5 + 1;
      }
      psVar4 = psVar4 + 1;
    } while (psVar4 < &stack0x00000000);
    if (0 < (int)uVar5) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      uVar3 = 0;
      uVar5 = game_state.random % uVar5;
      psVar4 = local_8;
      do {
        uVar6 = uVar5;
        if ((*psVar4 != 0) && (uVar6 = uVar5 - 1, uVar5 = uVar3, uVar6 == 0xffffffff)) break;
        uVar5 = uVar6;
        psVar4 = psVar4 + 1;
        uVar3 = uVar3 + 1;
      } while (psVar4 < &stack0x00000000);
      iVar1 = count_available_people(param_1);
      iVar2 = count_people_building(param_1);
      if (((int)(uint)unit_type_array_building[training_schools[uVar5]].slots <= iVar2 + iVar1) &&
         (uVar5 = find_finished_building(param_1,(int)training_schools[uVar5]), uVar5 != 0)) {
        set_task(param_1,param_2,6,uVar5,0,0,0);
        return 1;
      }
    }
  }
  return 0;
}
