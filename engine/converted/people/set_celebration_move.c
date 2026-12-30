#include "../original.h"

// 004e2610
/* Pose and speed of one celebration move */

void set_celebration_move(T_person *person,char param_2)

{
  ushort uVar1;
  short sVar2;

  switch(param_2) {
  case '\0':
    person->speed = (-(ushort)(person->substate == 5) & 0xffd8) + 0x50;
    sVar2 = (-(ushort)(person->cargo == 0) & 0xfffc) + 5;
    if (((person->flags2 & 0x80000) != 0) && (sVar2 = 0xc, (person->flags4 & 0x400) == 0)) {
      sVar2 = 2;
      person->flags2 = person->flags2 & 0xffff7fff;
    }
    set_person_animation(person,person_animation_rows[(uint)person->model + sVar2 * 9]);
    person->frame = 0;
    person->frame_time = 1;
    return;
  case '\x01':
    person->speed = 0;
    uVar1 = (person->cargo == 0) - 1 & 4;
    if (((person->flags2 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
      uVar1 = 2;
      person->flags2 = person->flags2 & 0xffff7fff;
    }
    set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
    person->frame = 0;
    person->frame_time = 1;
    return;
  case '\x02':
  case '\x03':
    person->speed = 0;
    set_object_model(&person->sprite,
                     (byte)person_animations[person_animation_rows[person->model + 0x3f] * 2 + 1],
                     person_animations[person_animation_rows[person->model + 0x3f] * 2]);
    person->frame = 0;
    if (param_2 != '\x02') {
      person->frame = 1;
    }
    *(byte *)&person->render_flags = (byte)person->render_flags | 2;
    person->frame_time = 0;
  }
  return;
}
