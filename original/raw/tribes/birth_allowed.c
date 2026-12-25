#include "../original.h"

// 0041b240
/* Housing limit before a birth: people + 1 must be below the smaller of 200 and the room in the
   huts */

byte birth_allowed(char param_1,char param_2)

{
  int iVar1;
  int iVar2;
  uint uVar3;
  int iVar4;
  int iVar5;

  iVar2 = (int)param_1;
  uVar3 = iVar2 * 0xb & 0xffffff00;
  iVar5 = 200;
  if ((game_state.tribes[iVar2].flags2 & 0x40) == 0) {
    iVar4 = (int)(short)game_state.tribes[iVar2].people_by_model[3] *
            (int)(short)person_types[3].population_value;
    iVar1 = (int)(short)game_state.tribes[iVar2].people_by_model[5] *
            (int)(short)person_types[5].population_value +
            (int)(short)game_state.tribes[iVar2].people_by_model[6] *
            (int)(short)person_types[6].population_value +
            (int)(short)game_state.tribes[iVar2].people_by_model[4] *
            (int)(short)person_types[4].population_value +
            (int)(short)game_state.tribes[iVar2].people_by_model[2] *
            (int)(short)person_types[2].population_value + 1 + iVar4;
    if (param_2 == '\0') {
      iVar4 = (int)(short)game_state.tribes[iVar2].completed_buildings_by_model[3] *
              (int)(short)unit_type_array_building[3].population;
      iVar5 = (int)(short)game_state.tribes[iVar2].completed_buildings_by_model[1] *
              (int)(short)unit_type_array_building[1].population +
              (int)(short)game_state.tribes[iVar2].completed_buildings_by_model[2] *
              (int)(short)unit_type_array_building[2].population + iVar4 +
              game_state.tribes[iVar2].base_housing;
      if (200 < iVar5) {
        iVar5 = 200;
      }
    }
    uVar3 = CONCAT31((int3)((uint)iVar4 >> 8),iVar1 < iVar5);
  }
  return uVar3;
}
