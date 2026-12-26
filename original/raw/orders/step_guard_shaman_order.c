#include "../original.h"

// 0043daa0
/* Order 30: follow and guard a Shaman */

byte step_guard_shaman_order(T_person *person)

{
  T_object *poVar1;
  bool bVar2;
  bool bVar3;
  T_building *building;
  uint uVar4;
  uint uVar5;
  undefined4 uVar6;
  T_object *object;
  undefined4 local_4;

  bVar2 = false;
  uVar6 = 0;
  object = (T_object *)0x0;
  bVar3 = false;
  if (((person->target != 0) && (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0))
     && (poVar1->class != 0)) {
    object = poVar1;
  }
  if (object == (T_object *)0x0) {
    uVar6 = 1;
  }
  else {
    if (*(short *)&object->field_0x9f != 0) {
      return 1;
    }
    if (person->substate == 0) {
      bVar2 = true;
      bVar3 = true;
      person->substate = 1;
    }
    else if ((person->counter & 3) == 0) {
      bVar2 = true;
    }
    if (bVar2) {
      person->flags2 = person->flags2 | 0x2000000;
      person->assignment = person->assignment & 0xfff7;
      building = (T_building *)building_at_person(object,'\0');
      if (building == (T_building *)0x0) {
        PART(local_4,0,2) = object->x;
        PART(local_4,2,2) = object->y;
      }
      else {
        building_outside_point(building,(short *)&local_4);
      }
      if (bVar3) {
        start_walking(person);
        set_planned_person_destination(person,&local_4);
        return 0;
      }
      uVar4 = (int)(short)local_4 - (int)(short)person->x;
      uVar5 = (int)uVar4 >> 0x1f;
      if (((int)((uVar4 ^ uVar5) - uVar5) < 0x338) &&
         (uVar4 = (int)(short)PART(local_4,2,2) - (int)(short)person->y, uVar5 = (int)uVar4 >> 0x1f,
         (int)((uVar4 ^ uVar5) - uVar5) < 0x338)) {
        person->flags2 = person->flags2 & 0xfdffffff;
        return 0;
      }
      *(byte *)&person->assignment = (byte)person->assignment | 8;
      uVar4 = (int)(short)person->goal_x - (int)(short)local_4;
      uVar5 = (int)uVar4 >> 0x1f;
      if ((0x1b7 < (int)((uVar4 ^ uVar5) - uVar5)) ||
         (uVar4 = (int)(short)person->goal_y - (int)(short)PART(local_4,2,2), uVar5 = (int)uVar4 >> 0x1f,
         0x1b7 < (int)((uVar4 ^ uVar5) - uVar5))) {
        set_planned_person_destination(person,&local_4);
      }
      if (person->speed == 0) {
        start_walking(person);
        return 0;
      }
    }
  }
  return uVar6;
}
