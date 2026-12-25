#include "../original.h"

// 0051de60
/* Turn a meeting of two people into a fight; the second one becomes its centre */

undefined1 start_fight(T_person *person,T_person *person2)

{
  T_object *poVar1;
  uint uVar2;
  undefined1 local_5;

  local_5 = 0;
  if (person2->fight == 0) {
    poVar1 = create_object(10,8,0xff,(T_position *)&person2->x);
    if (poVar1 != (T_object *)0x0) {
      local_5 = 1;
      poVar1->field_0x68 = 2;
      poVar1->field_0x69 = person2->tribe;
      poVar1->field_0x6a = person->tribe;
      *(ushort *)&poVar1->field_0x70 = person2->id;
      *(ushort *)&poVar1->field_0x72 = person->id;
      *(undefined2 *)&poVar1->field_0x6c = *(undefined2 *)&poVar1->field_0x70;
      if ((person->flags2 & 0x100000) == 0) {
        person->previous_state = person->state;
        empty_unit_function(person);
        person->state = 0x19;
        init_object_state((T_object *)person);
      }
      if ((person2->flags2 & 0x100000) == 0) {
        person2->previous_state = person2->state;
        empty_unit_function(person2);
        person2->state = 0x19;
        init_object_state((T_object *)person2);
      }
      person->fight = poVar1->id;
      person2->fight = poVar1->id;
      uVar2 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
      poVar1->angle = (ushort)((ulonglong)game_state.random % 0x168);
      relocate_fight(poVar1,1);
      add_alert(poVar1,poVar1->field_0x69,poVar1->field_0x6a,1);
    }
  }
  return local_5;
}
