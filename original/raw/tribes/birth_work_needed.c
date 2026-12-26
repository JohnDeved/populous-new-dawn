#include "../original.h"

// 0041b3f0
/* Work until the next birth: birth work of the hut model times a factor for the number of
   followers, one step per 10 */

int birth_work_needed(char param_1,char param_2)

{
  int iVar1;

  iVar1 = (int)param_1;
  iVar1 = ((((int)(short)game_state.tribes[iVar1].people_by_model[5] *
             (int)(short)person_types[5].population_value +
             (int)(short)game_state.tribes[iVar1].people_by_model[6] *
             (int)(short)person_types[6].population_value +
             (int)(short)game_state.tribes[iVar1].people_by_model[4] *
             (int)(short)person_types[4].population_value +
             (int)(short)game_state.tribes[iVar1].people_by_model[2] *
             (int)(short)person_types[2].population_value +
            (int)(short)game_state.tribes[iVar1].people_by_model[3] *
            (int)(short)person_types[3].population_value) * 4 + 4) * 5) / 200;
  if (iVar1 < 0) {
    iVar1 = 0;
  }
  if (0x13 < iVar1) {
    iVar1 = 0x13;
  }
  iVar1 = birth_work_bands[iVar1] * (int)(short)unit_type_array_building[param_2].birth_work;
  return (int)(iVar1 + (iVar1 >> 0x1f & 0xffU)) >> 8;
}
