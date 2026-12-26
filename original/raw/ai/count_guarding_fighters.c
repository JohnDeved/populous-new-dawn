#include "../original.h"

// 004f3ff0
/* Count a tribe's Warriors and Firewarriors who guard or patrol */

int count_guarding_fighters(T_tribe *tribe)

{
  T_person *person;
  char cVar1;
  int iVar2;

  iVar2 = 0;
  for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
    if (((person->model == 3) || (person->model == 6)) &&
       (cVar1 = is_guarding(person), cVar1 != '\0')) {
      iVar2 = iVar2 + 1;
    }
  }
  return iVar2;
}
