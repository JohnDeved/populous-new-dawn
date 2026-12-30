#include "../original.h"

// 0043d510
/* Take a person out of a building unless the current order works from inside it */

void leave_building_for_order(T_person *person)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  uint uVar4;
  T_object *poVar5;
  int iVar6;

  bVar2 = true;
  if ((person->flags2 & 0x800000) == 0) {
    return;
  }
  switch(person->order_state) {
  case 8:
    iVar6 = 0;
    uVar4 = (uint)person->immediate_order;
    if ((uVar4 != 0) || (uVar4 = (uint)person->orders[person->order_cursor], uVar4 != 0)) {
      iVar6 = uVar4 * 10 + 0x938830;
    }
    if (((iVar6 == 0) ||
        (poVar5 = building_at_person((T_object *)person,'\0'), poVar5 == (T_object *)0x0)) ||
       (*(ushort *)(iVar6 + 6) != poVar5->id)) goto sw_0043d53f_caseD_9;
    break;
  default:
    goto sw_0043d53f_caseD_9;
  case 0x15:
    if ((person->model != 6) ||
       (poVar5 = building_at_person((T_object *)person,'\x04'), poVar5 == (T_object *)0x0))
    goto sw_0043d53f_caseD_9;
    break;
  case 0x1c:
    if ((person->model != 6) ||
       (poVar5 = building_at_person((T_object *)person,'\x04'), poVar5 == (T_object *)0x0))
    goto sw_0043d53f_caseD_9;
    iVar6 = 0;
    uVar4 = (uint)person->immediate_order;
    if ((uVar4 != 0) || (uVar4 = (uint)person->orders[person->order_cursor], uVar4 != 0)) {
      iVar6 = uVar4 * 10 + 0x938830;
    }
    if (iVar6 == 0) goto sw_0043d53f_caseD_9;
    poVar5 = (T_object *)0x0;
    if (((*(ushort *)(iVar6 + 6) != 0) &&
        (poVar1 = object_by_id[*(ushort *)(iVar6 + 6)], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar5 = poVar1;
    }
    if ((poVar5 == (T_object *)0x0) ||
       (cVar3 = in_firewarrior_range((T_object *)person,poVar5), cVar3 == '\0'))
    goto sw_0043d53f_caseD_9;
    break;
  case 0x1f:
    break;
  }
  bVar2 = false;
sw_0043d53f_caseD_9:
  if (bVar2) {
    leave_building((T_object *)person);
    person->flags2 = person->flags2 & 0xffffffef;
  }
  return;
}
