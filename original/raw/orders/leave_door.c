#include "../original.h"

// 00439740
/* Walk off T_building cells, turned up to 45 degrees at random, then 3 more turns */

bool leave_door(T_person *person)

{
  short *psVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_6;

  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar3 = uVar4 >> 0xd;
    game_state.random = uVar3 | uVar4 * 0x80000;
    uVar2 = person->heading;
    release_route((T_object *)person);
    uVar4 = person->flags2;
    person->turn_to_x = (uVar2 + ((ushort)uVar3 & 0x1ff)) - 0x100 & 0x7ff;
    person->flags2 = uVar4 | 0x80;
    person->flags2 = uVar4 | 0x1080;
    start_walking(person);
    person->timer = 3;
  }
  local_6 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
  if (((&game_state.cells[0].building)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2] & 0x3ff) != 0)
  {
    person->timer = 3;
    return false;
  }
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    start_walking(person);
  }
  psVar1 = &person->timer;
  *psVar1 = *psVar1 + -1;
  return *psVar1 == 0;
}
