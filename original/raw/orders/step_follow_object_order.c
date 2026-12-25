#include "../original.h"

// 00433800
/* Order 4: walk after a person or object, or to the door of the building it is in */

byte step_follow_object_order(T_person *person)

{
  ushort *point;
  ushort uVar1;
  undefined4 in_EAX;
  T_building *building;
  uint uVar2;
  T_object *poVar3;
  uint uVar4;
  T_object *object;
  bool bVar5;
  undefined1 local_7;
  ushort local_6;
  short local_4 [2];

  object = (T_object *)0x0;
  uVar1 = person->target;
  poVar3 = (T_object *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  local_7 = 0;
  if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
     (poVar3->class != 0)) {
    object = poVar3;
  }
  if (object == (T_object *)0x0) {
    local_7 = 1;
  }
  else {
    poVar3 = (T_object *)person->flags2;
    bVar5 = ((uint)poVar3 & 0x40000000) != 0;
    if (bVar5) {
      person->flags2 = (uint)poVar3 & 0xbfffffff;
      person->flags2 = (uint)poVar3 & 0xbfdfffff;
      start_walking(person);
      person->work_target = 1;
    }
    else if ((person->counter & 3) != 0) goto LAB_004339fc;
    building = (T_building *)building_at_person(object,'\0');
    if (building == (T_building *)0x0) {
      point = &object->x;
      poVar3 = (T_object *)((byte)(object->y >> 8) & 0xfffffffe);
      local_6 = CONCAT11((char)poVar3,(char)(*point >> 8)) & 0xfffe;
      if (person->work_target == local_6) {
        if ((bVar5) || ((person->counter & 7) == 0)) {
          uVar2 = set_planned_person_destination(person,point);
          return uVar2 & 0xffffff00;
        }
      }
      else {
        person->work_target = local_6;
        uVar2 = (int)(short)*point - (int)(short)person->x;
        uVar4 = (int)uVar2 >> 0x1f;
        poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4);
        if (((int)poVar3 < 0x438) &&
           (uVar2 = (int)(short)object->y - (int)(short)person->y, uVar4 = (int)uVar2 >> 0x1f,
           poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4), (int)poVar3 < 0x438)) {
          if ((bVar5) || ((person->counter & 3) == 0)) {
            uVar2 = set_direct_person_destination(person,(uint *)point);
            return uVar2 & 0xffffff00;
          }
        }
        else if ((bVar5) || ((person->counter & 0xf) == 0)) {
          uVar2 = set_planned_person_destination(person,point);
          return uVar2 & 0xffffff00;
        }
      }
    }
    else {
      if (person->work_target == 1) {
        person->work_target = 3;
        building_outside_point(building,local_4);
        set_planned_person_destination(person,local_4);
      }
      uVar2 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar4 = (int)uVar2 >> 0x1f;
      poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4);
      if (((int)poVar3 < 0x1b8) &&
         (uVar2 = (int)(short)person->goal_y - (int)(short)person->y, uVar4 = (int)uVar2 >> 0x1f,
         poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4), (int)poVar3 < 0x1b8)) {
        person->flags3 = person->flags3 | 0x800;
        automatic_combat_scanner(person);
        uVar2 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar4 = (int)uVar2 >> 0x1f;
        poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4);
        if (((int)poVar3 < 0x138) &&
           (uVar2 = (int)(short)person->goal_y - (int)(short)person->y, uVar4 = (int)uVar2 >> 0x1f,
           poVar3 = (T_object *)((uVar2 ^ uVar4) - uVar4), (int)poVar3 < 0x138)) {
          return CONCAT31((int3)((uint)poVar3 >> 8),1);
        }
      }
    }
  }
LAB_004339fc:
  return CONCAT31((int3)((uint)poVar3 >> 8),local_7);
}
