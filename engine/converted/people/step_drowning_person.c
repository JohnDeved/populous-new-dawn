#include "../original.h"

// 004d5b60
/* State 2: drift and sink in water; die at the depth limit, recover on land. */

byte step_drowning_person(T_person *person)

{
  short sVar1;
  uint uVar2;
  uint extraout_EAX;
  byte bVar3;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar3 = 0;
  face_tribe_camera(person);
  frame_8.local_8.x = person->x;
  frame_8.local_8.y = person->y;
  frame_8.local_8.height = person->height;
  sVar1 = coast_heading(&person->x,CONCAT22((short)((uint)&frame_8.local_8 >> 0x10),person->turn_to_x));
  move_by_angle(&frame_8.local_8,sVar1 + 0x400U & 0x7ff,0x28);
  move_object((T_object *)person,&frame_8.local_8);
  uVar2 = sink_step((T_object *)person,person_types[person->model].sink_speed,
                    (int)person_types[person->model].drown_height);
  if ((uVar2 & 0xff) == 1) {
    if (((byte)game_state.game_flags & 2) == 0) {
      uVar2 = (uint)person->model;
      bVar3 = person_types[uVar2].default_state;
    }
    else {
      bVar3 = person->model;
      uVar2 = CONCAT31((int3)(uVar2 >> 8),bVar3);
      if (bVar3 == 7) {
        bVar3 = 0x27;
      }
      else {
        uVar2 = (uint)bVar3 * 5;
        bVar3 = person_types[bVar3].default_state;
      }
    }
  }
  else if ((uVar2 & 0xff) == 2) {
    bVar3 = 3;
  }
  if (bVar3 != 0) {
    person->flags2 = person->flags2 & 0xffefffff;
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = bVar3;
    init_object_state((T_object *)person);
    person->flags2 = person->flags2 & 0xfffffffd;
    uVar2 = extraout_EAX;
  }
  return uVar2 & 0xffffff00;
}
