#include "../original.h"

// 004e05e0
/* State 40 entry: throw the victim out of vehicle or building and lock him */

void init_seized_by_angel(T_person *person)

{
  uint uVar1;
  uint uVar2;
  T_object *poVar3;
  T_object *poVar4;
  undefined2 local_2;

  person->flags2 = person->flags2 | 0x100000;
  person->speed = 0;
  person->substate = 0;
  select_person_and_crew(person,'\0',0);
  uVar1 = person->flags4;
  uVar2 = person->flags2;
  person->flags4 = uVar1 | 0x80;
  person->flags2 = uVar2 | 0x4000;
  person->flags4 = uVar1 | 0x480;
  person->flags2 = uVar2 | 0x84000;
  if (person->vehicle != 0) {
    poVar3 = object_by_id[person->vehicle];
    poVar4 = (T_object *)0x0;
    if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
      poVar4 = poVar3;
    }
    if (poVar4 != (T_object *)0x0) {
      poVar3 = object_by_id[(short)person->target];
      poVar4->flags3 = poVar4->flags3 | 8;
      ground_velocity(&poVar4->push_x,(T_position *)&poVar4->x,0x28,(int)(short)poVar3->heading);
    }
    leave_vehicle(person,'\x01');
  }
  if ((person->flags2 & 0x800000) != 0) {
    local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    poVar3 = object_by_id[(short)person->target];
    poVar4 = object_by_id
             [(&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff
             ];
    leave_building_slot(poVar4,(int)person);
    poVar4->field_0xaf = poVar3->tribe;
    *(ushort *)&poVar4->field_0x9e = unit_type_array_building[poVar4->model].damage_per_log + 0x10;
    person->support_height = 0;
  }
  uVar1 = person->flags2;
  person->flags2 = uVar1 | 0x4000;
  person->flags2 = uVar1 | 0x84000;
  person->flags4 = person->flags4 | 0x400;
  person->velocity_x = 0;
  person->velocity_height = 0;
  person->velocity_y = 0;
  refresh_person_animation(person);
  return;
}
