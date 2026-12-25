#include "../original.h"

// 004d4da0
/* Play one of the three idle gestures (rows 21 to 23) at random */

uint step_person_idle_gesture(T_person *person,uint param_2)

{
  short index_obj_indexes_table;
  ushort uVar1;
  uint extraout_EAX;
  uint uVar2;

  uVar1 = person->sprite;
  if (((uVar1 != 0x30) && (uVar1 != 0x50)) && (uVar1 != 0xd0)) {
    uVar1 = (person->cargo == 0) - 1 & 4;
    if (((person->flags2 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
      uVar1 = 2;
      person->flags2 = person->flags2 & 0xffff7fff;
    }
    set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
    return extraout_EAX;
  }
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  uVar2 = game_state.random / param_2;
  if (game_state.random % param_2 == 0) {
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
    index_obj_indexes_table =
         person_animation_rows[(uint)person->model + (game_state.random % 3) * 9 + 0xbd];
    set_person_animation(person,index_obj_indexes_table);
    uVar1 = (short)(char)vstart_related[(short)person_animations[index_obj_indexes_table * 2]].
                         frame_count * (short)(char)(draw_types[person->draw_type].step + 1);
    uVar2 = (uint)uVar1;
    person->animation_turns = (sbyte)uVar1;
  }
  return uVar2;
}
