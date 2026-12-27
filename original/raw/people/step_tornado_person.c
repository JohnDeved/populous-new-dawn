#include "../original.h"

// 004d8e40
/* State 24: whirl inside a Tornado, then get thrown out. */

byte step_tornado_person(T_person *person)

{
  T_object *poVar1;
  uint uVar2;
  bool bVar3;
  byte bVar4;
  uint uVar5;
  byte bVar6;
  T_object *object;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar6 = 0;
  object = (T_object *)0x0;
  bVar3 = false;
  if (((person->work_target != 0) &&
      (poVar1 = object_by_id[person->work_target], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    object = poVar1;
  }
  if (object != (T_object *)0x0) {
    bVar4 = person->substate + 1;
    person->substate = bVar4;
    if ((bVar4 < 0x13) && (object->substate == 0)) {
      frame_8.local_8.x = person->x;
      frame_8.local_8.y = person->y;
      person->flags2 = person->flags2 | 0x4000;
      frame_8.local_8.height = person->height;
      place_in_tornado(object,(short *)&frame_8.local_8,(uint)bVar4);
      move_object((T_object *)person,&frame_8.local_8);
      goto LAB_004d8ece;
    }
  }
  bVar3 = true;
LAB_004d8ece:
  if (bVar3) {
    person->flags4 = person->flags4 | 0x400;
    uVar2 = person->flags2;
    person->flags2 = uVar2 | 0x2000;
    person->flags2 = uVar2 | 0x82000;
    person->flags2 = uVar2 & 0xffffbfff | 0x82000;
    uVar5 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar5 >> 0xd;
    game_state.random = uVar2 | uVar5 * 0x80000;
    person->push_x = 0;
    person->push_y = 0;
    ground_velocity(&person->push_x,(T_position *)&person->x,0xc0,uVar2 & 0x7ff);
    person->push_height = 0xe6;
    if (object != (T_object *)0x0) {
      person->damage_attacker = object->tribe;
    }
    if (((byte)game_state.game_flags & 2) != 0) {
      if (person->model == 7) {
        return 0x27;
      }
      return person_types[person->model].default_state;
    }
    bVar6 = person_types[person->model].default_state;
  }
  return bVar6;
}
