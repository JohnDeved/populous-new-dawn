#include "../original.h"

// 00466e90
/* Set the poses of all passengers */

void refresh_passenger_poses(int param_1)

{
  T_person *ppVar1;
  T_person *person;
  int iVar2;
  ushort *puVar3;

  iVar2 = (int)unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats;
  if ((*(char *)(param_1 + 0x9e) != '\0') && (0 < iVar2)) {
    puVar3 = (ushort *)(param_1 + 0x7a);
    do {
      person = (T_person *)0x0;
      if (((*puVar3 != 0) && (ppVar1 = (T_person *)object_by_id[*puVar3], (ppVar1->flags2 & 1) == 0))
         && (ppVar1->class != 0)) {
        person = ppVar1;
      }
      if (person != (T_person *)0x0) {
        refresh_person_animation(person);
      }
      puVar3 = puVar3 + 1;
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
  }
  return;
}
