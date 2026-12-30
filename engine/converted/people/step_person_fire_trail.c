#include "../original.h"

// 004d9200
/* Leave smoke, and fireballs at first, behind a person until his burn trail ends. */

void step_person_fire_trail(T_person *person)

{
  short sVar1;
  T_object *poVar2;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  frame_8.local_8.x = person->x;
  frame_8.local_8.y = person->y;
  frame_8.local_8.height = person->height + 0x10;
  poVar2 = create_object(7,3,0xff,&frame_8.local_8);
  if (poVar2 != (T_object *)0x0) {
    poVar2->flags2 = poVar2->flags2 | 0x4000;
    poVar2->flags3 = poVar2->flags3 | 0x100;
    sVar1 = person->velocity_y;
    poVar2->velocity_x = person->velocity_x;
    poVar2->velocity_y = sVar1;
    poVar2->velocity_height = person->velocity_height;
  }
  if (8 < person->burn_trail) {
    poVar2 = create_object(7,10,0xff,&frame_8.local_8);
    if (poVar2 != (T_object *)0x0) {
      poVar2->flags2 = poVar2->flags2 | 0x4000;
      poVar2->flags3 = poVar2->flags3 | 0x100;
      sVar1 = person->velocity_y;
      poVar2->velocity_x = person->velocity_x;
      poVar2->velocity_y = sVar1;
      poVar2->velocity_height = person->velocity_height;
    }
  }
  person->burn_trail = person->burn_trail - 1;
  return;
}
