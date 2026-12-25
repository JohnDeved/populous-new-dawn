#include "../original.h"

// 00408dd0
/* Whether a tribe may build a model: 0 no, 1 known, 2 second mask, 3 single use */

char building_permission(byte param_1,int param_2)

{
  uint uVar1;
  uint uVar2;

  uVar2 = 1 << (param_1 & 0x1f);
  uVar1 = game_state.profiles[param_2].buildings & uVar2;
  if ((uVar1 == 0) && ((game_state.profiles[param_2].buildings_extra & uVar2) == 0)) {
    if ((game_state.profiles[param_2].buildings_single_use & uVar2) == 0) {
      return '\0';
    }
  }
  else if ((game_state.profiles[param_2].buildings_single_use & uVar2) == 0) {
    return (uVar1 == 0) + '\x01';
  }
  return '\x03';
}
