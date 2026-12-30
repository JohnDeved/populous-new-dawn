#include "../original.h"

// 004d9580
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* State 33: stop because the route is blocked; in the final battle set life to 0. */

void initialize_route_recovery(T_person *person)

{
  ushort uVar1;
  undefined4 uVar2;

  person->speed = 0;
  person->timer = 0;
  uVar1 = (person->cargo == 0) - 1 & 4;
  if (((person->flags2 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
    uVar1 = 2;
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
  person->substate = 0;
  person->flags2 = person->flags2 | 0x40000000;
  release_route((T_object *)person);
  if (((byte)game_state.game_flags & 2) == 0) {
    if ((person->tribe == player_tribe) && (game_state.order_turn - _DAT_0089bc22 < 3)) {
      if (person->model == 7) {
        uVar2 = 0xe2;
      }
      else {
        uVar2 = 0xe1;
      }
      play_sound(0,uVar2,1);
      show_hint(0x200000,0x25b);
      return;
    }
  }
  else {
    person->life = 0;
  }
  return;
}
