#include "../original.h"

// 0040b9c0
/* First person of a tribe that is attacking this building */

T_person * find_building_attacker(int param_1,int param_2)

{
  T_person *person;
  int iVar1;

  if (*(char *)(param_1 + 0x2f) == param_2) {
    return (T_person *)0x0;
  }
  if ((*(byte *)(param_1 + 0x9c) & 0x10) != 0) {
    for (person = game_state.tribes[param_2].people; person != (T_person *)0x0;
        person = (T_person *)person->next_in_list) {
      iVar1 = person_attacks_building(person,param_1);
      if (iVar1 != 0) {
        return person;
      }
    }
  }
  return (T_person *)0x0;
}
