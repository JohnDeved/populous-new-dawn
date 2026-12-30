#include "../original.h"

// 004e2770
/* State 42 entry */

void init_imprisoned_shaman(T_person *person)

{
  uint uVar1;
  T_building *building;
  undefined2 local_2;

  uVar1 = person->flags2;
  person->flags2 = uVar1 | 0x100000;
  person->flags2 = uVar1 | 0x300000;
  person->flags2 = uVar1 | 0x300200;
  person->flags2 = uVar1 | 0x310200;
  select_person_and_crew(person,'\0',0);
  uVar1 = person->flags4;
  person->substate = 0;
  person->flags4 = uVar1 | 0x80;
  person->flags2 = person->flags2 | 0x40000000;
  person->flags4 = uVar1 | 0x180;
  person->flags4 = uVar1 & 0xfffefff8 | 0x180;
  local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
  person->flags4 = uVar1 & 0xfffefff8 | 0x184;
  person->work_target =
       (&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff;
  building = (T_building *)building_at_person((T_object *)person,'\x13');
  if (building != (T_building *)0x0) {
    enter_building(person,building);
    person->flags2 = person->flags2 & 0xffffbfff;
    local_2 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8)) & 0xfefe;
    person->target = local_2;
  }
  return;
}
