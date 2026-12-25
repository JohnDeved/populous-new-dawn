#include "../original.h"

// 0051ddc0
/* Take a place in a fight, send out a replaced fighter and enter the fight state */

undefined4 join_melee_group(T_person *person,int param_2)

{
  ushort *puVar1;
  ushort uVar2;
  char cVar3;
  undefined4 uVar4;
  undefined3 uVar5;
  undefined3 extraout_var;
  undefined1 local_1;

  local_1 = 0;
  uVar4 = available_fight_slot(param_2,(T_object *)person);
  uVar5 = (undefined3)((uint)uVar4 >> 8);
  cVar3 = (char)uVar4 + -1;
  if (-1 < cVar3) {
    puVar1 = (ushort *)(param_2 + 0x70 + cVar3 * 2);
    uVar2 = *puVar1;
    if (uVar2 == 0) {
      *(char *)(param_2 + 0x68) = *(char *)(param_2 + 0x68) + '\x01';
    }
    else {
      leave_fight(object_by_id[uVar2]);
    }
    local_1 = 1;
    if ((person->flags2 & 0x100000) == 0) {
      person->previous_state = person->state;
      empty_unit_function(person);
      person->state = 0x19;
      init_object_state((T_object *)person);
    }
    *puVar1 = person->id;
    person->fight = *(ushort *)(param_2 + 0x24);
    split_melee_group(param_2);
    uVar5 = extraout_var;
  }
  return CONCAT31(uVar5,local_1);
}
