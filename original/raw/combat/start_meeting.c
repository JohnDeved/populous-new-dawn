#include "../original.h"

// 0051e150
/* Start a meeting (class 10 model 9): 0 in the open, 1 pull the defender out of a building, 2
   inside a building */

undefined1 start_meeting(T_person *person,T_person *person2,byte param_3)

{
  uint uVar1;
  uint uVar2;
  byte bVar3;
  T_object *encounter;
  undefined2 local_4;

  if (person2->fight != 0) {
    return 0;
  }
  encounter = create_object(10,9,0xff,(T_position *)&person2->x);
  if (encounter == (T_object *)0x0) {
    return 0;
  }
  *(ushort *)&encounter->field_0x6a = person->id;
  *(ushort *)&encounter->field_0x6c = person2->id;
  encounter->field_0x6e = person->tribe;
  encounter->field_0x6f = person2->tribe;
  uVar1 = person2->flags4;
  uVar2 = person->flags4;
  if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 0x1d;
    init_object_state((T_object *)person);
  }
  if ((person2->flags2 & 0x100000) == 0) {
    person2->previous_state = person2->state;
    empty_unit_function(person2);
    person2->state = 0x1d;
    init_object_state((T_object *)person2);
  }
  person->flags4 = person->flags4 | uVar2 & 0x10007;
  person2->flags4 = person2->flags4 | uVar1 & 0x10007;
  person->fight = encounter->id;
  person2->fight = encounter->id;
  if (param_3 == 0) {
    person->substate = 5;
    person->flags2 = person->flags2 | 0x40000000;
    person2->substate = 4;
    person2->flags2 = person2->flags2 | 0x40000000;
    stop_person_movement(person2);
  }
  else {
    if (param_3 == 1) {
      bVar3 = 3;
    }
    else {
      if (param_3 != 2) goto LAB_0051e282;
      bVar3 = 1;
    }
    person->flags2 = person->flags2 | 0x40000000;
    person->substate = bVar3;
    person2->flags2 = person2->flags2 | 0x40000000;
    person2->substate = bVar3;
  }
LAB_0051e282:
  if ((param_3 != 0) && (param_3 < 3)) {
    local_4 = CONCAT11((char)(person2->y >> 8),(char)(person2->x >> 8));
    *(ushort *)&encounter->field_0x68 =
         (&game_state.cells[0].building)[((local_4 & 0xfe) * 2 | local_4 & 0xfe00) * 2] & 0x3ff;
  }
  step_melee_encounter((T_melee_encounter *)encounter);
  add_alert(encounter,encounter->field_0x6e,encounter->field_0x6f,1);
  return 1;
}
