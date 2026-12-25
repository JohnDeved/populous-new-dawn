#include "../original.h"

// 005122e0
/* Set up Convert Wild: 18 turns, computer 22 */

void init_convert_wild(T_object *param_1)

{
  int iVar1;

  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x3c;
    init_object_state(param_1);
  }
  *(undefined2 *)&param_1->field_0x6c = 0x12;
  if (game_state.tribes[param_1->tribe].player_type == 1) {
    *(undefined2 *)&param_1->field_0x6c = 0x16;
  }
  iVar1 = play_sound(param_1,0xb4,0);
  if (iVar1 != 0) {
    FUN_0048a810(iVar1,0);
  }
  return;
}
