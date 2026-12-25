#include "../original.h"

// 004e59a0
/* Producer: train people, one candidate type drawn at random */

undefined4 request_training(T_tribe *tribe,int task_index)

{
  int iVar1;
  int iVar2;
  uint uVar3;
  short *psVar4;
  uint choice;
  uint uVar6;
  short wanted [4];

  wanted[0] = 1;
  wanted[1] = 1;
  wanted[2] = 1;
  wanted[3] = 1;
  choice = 0;
  iVar1 = can_start_task(tribe,6,0);
  if (iVar1 != 0) {
    iVar1 = 0;
    do {
      iVar2 = building_permission((int)*(short *)((int)training_schools + iVar1),(int)tribe->index
                                 );
      if ((((iVar2 == 0) ||
           ((int)((uint)*(byte *)(tribe->index * 0x30 + 0x9607ea +
                                 (int)*(short *)((int)training_attributes + iVar1)) *
                 tribe->people_count) / 100 <=
            (int)(short)tribe->people_by_model[*(short *)((int)training_models + iVar1)])) ||
          ((short)tribe->completed_buildings_by_model[*(short *)((int)training_schools + iVar1)] <
           1)) || (iVar2 = find_finished_building
                                     (tribe,(int)*(short *)((int)training_schools + iVar1)),
                  iVar2 == 0)) {
        *(undefined2 *)((int)wanted + iVar1) = 0;
      }
      iVar1 = iVar1 + 2;
    } while (iVar1 < 8);
    psVar4 = wanted;
    do {
      if (*psVar4 != 0) {
        choice = choice + 1;
      }
      psVar4 = psVar4 + 1;
    } while (psVar4 < wanted + 4);
    if (0 < (int)choice) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      uVar3 = 0;
      choice = game_state.random % choice;
      psVar4 = wanted;
      do {
        uVar6 = choice;
        if ((*psVar4 != 0) && (uVar6 = choice - 1, choice = uVar3, uVar6 == 0xffffffff)) break;
        choice = uVar6;
        psVar4 = psVar4 + 1;
        uVar3 = uVar3 + 1;
      } while (psVar4 < wanted + 4);
      iVar1 = count_available_people(tribe);
      iVar2 = count_people_building(tribe);
      if (((int)(uint)unit_type_array_building[training_schools[choice]].slots <= iVar2 + iVar1) &&
         (choice = find_finished_building(tribe,(int)training_schools[choice]), choice != 0)) {
        set_task(tribe,task_index,6,choice,0,0,0);
        return 1;
      }
    }
  }
  return 0;
}
