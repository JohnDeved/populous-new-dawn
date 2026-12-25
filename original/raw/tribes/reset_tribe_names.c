#include "../original.h"

// 0042bf20
/* Set the four tribe names to the language texts Player, Dakini, Chumara and Matak */

void reset_tribe_names(void)

{
  _swprintf((wchar_t *)game_state.tribe_names,(wchar_t *)&DAT_00599970,landscape_string_src_1);
  _swprintf((wchar_t *)(game_state.tribe_names + 1),(wchar_t *)&DAT_00599970,landscape_string_src_2)
  ;
  _swprintf((wchar_t *)(game_state.tribe_names + 2),(wchar_t *)&DAT_00599970,landscape_string_src_3)
  ;
  _swprintf((wchar_t *)(game_state.tribe_names + 3),(wchar_t *)&DAT_00599970,landscape_string_src_4)
  ;
  return;
}
