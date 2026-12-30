#include "../original.h"

// 00519c90
/* Free all fighters, count the battle won and remove the fight */

void end_fight(T_person *person)

{
  byte bVar1;
  T_object *poVar2;
  T_object *poVar3;
  ushort *puVar4;
  int iVar5;

  iVar5 = (int)(char)person->anchor_x;
  if (0 < iVar5) {
    puVar4 = (ushort *)&person->timer;
    do {
      poVar3 = (T_object *)0x0;
      if (((*puVar4 != 0) && (poVar2 = object_by_id[*puVar4], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        poVar3 = poVar2;
      }
      if (poVar3 != (T_object *)0x0) {
        *(undefined2 *)&poVar3->field_0x9d = 0;
      }
      puVar4 = puVar4 + 1;
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
  }
  bVar1 = *(byte *)((int)&person->anchor_y + 1);
  if (bVar1 != 0xffffffff) {
    add_tribe_statistic(bVar1,0,1);
  }
  remove_object((T_object *)person);
  return;
}
