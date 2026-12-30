#include "../original.h"

// 004d6d70
/* State 16 entry: face the water, timer 50 to 99 */

void init_wild_at_shore(T_person *person)

{
  ushort uVar1;
  uint uVar2;
  undefined2 local_6;

  person->speed = 0;
  person->substate = 0x19;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  person->timer = (short)((ulonglong)game_state.random % 0x32) + 0x32;
  local_6 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
  uVar1 = terrain_categories
          [(&game_state.cells[0].category)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 4] & 0xf].
          shore_direction * 0x100;
  if ((person->flags2 & 0x80) != 0) {
    person->turn_to_x = uVar1;
  }
  person->heading = uVar1;
  if ((person->flags2 & 0x8000) != 0) {
    person->angle = uVar1 + 0x400 & 0x7ff;
    return;
  }
  person->angle = uVar1;
  return;
}
