#include "../original.h"

// 004d8fc0
/* State 31 entry: timer 70, speed 110. Deletes a ghost */

void init_burning_panic(T_person *person)

{
  uint uVar1;
  uint uVar2;

  if ((person->flags4 & 0x800) != 0) {
    delete_object(person);
    return;
  }
  set_person_animation(person,person_animation_rows[person->model + 0xe1]);
  person->flags4 = person->flags4 | 0x80;
  person->speed = 0x6e;
  select_person_and_crew(person,'\0',0);
  person->timer = 0x46;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  release_route((T_object *)person);
  uVar2 = person->flags2;
  person->flags2 = uVar2 | 0x80;
  person->flags2 = uVar2 | 0x1080;
  person->turn_to_x = (ushort)uVar1 & 0x7ff;
  return;
}
