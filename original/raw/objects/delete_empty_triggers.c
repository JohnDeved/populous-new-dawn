#include "../original.h"

// 004fc020
/* Drop links to dead objects; a trigger without links is deleted */

void delete_empty_triggers(void)

{
  T_object *poVar1;
  T_object *poVar2;
  T_object *poVar3;
  int iVar4;
  ushort *puVar5;
  int iVar6;
  T_object *poVar7;

  poVar1 = triggers;
  while (poVar3 = poVar1, poVar3 != (T_object *)0x0) {
    poVar1 = poVar3->next_in_list;
    iVar6 = 0;
    puVar5 = (ushort *)&poVar3->field_0x72;
    iVar4 = 10;
    do {
      if (*puVar5 != 0) {
        poVar2 = object_by_id[*puVar5];
        poVar7 = (T_object *)0x0;
        if (((poVar2->flags2 & 1) == 0) && (poVar2->class != 0)) {
          poVar7 = poVar2;
        }
        if (poVar7 == (T_object *)0x0) {
          *puVar5 = 0;
        }
        else {
          iVar6 = iVar6 + 1;
        }
      }
      puVar5 = puVar5 + 1;
      iVar4 = iVar4 + -1;
    } while (iVar4 != 0);
    if (iVar6 == 0) {
      delete_object(poVar3);
    }
  }
  return;
}
