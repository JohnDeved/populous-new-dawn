#include "../original.h"

// 00516e10
void reset_tribe_flag_1(char param_1,byte param_2)

{
  wchar16 local_200 [256];

  if ((((byte)session_flags & 8) != 0) && (1 < game_state.turn)) {
    printf_internal(local_200,DAT_0097303c,struct_g1_ARRAY_00894da6 + param_1,
                    struct_g1_ARRAY_00894da6 + (char)param_2);
    set_tribe_str(game_state.tribes + param_1,local_200);
  }
  game_state.alliances[param_1] = game_state.alliances[param_1] & ~('\x01' << (param_2 & 0x1f));
  return;
}
