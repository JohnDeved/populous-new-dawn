#include "../original.h"

// 00449ae0
/* Plan the camera zoom to a flyby zoom level */

void start_flyby_zoom(int param_1)

{
  short sVar1;

  sVar1 = *(short *)(param_1 + 2) << 6;
  *(short *)(param_1 + 2) = sVar1;
  plan_flyby_axis((int)sVar1 - (int)*(short *)&game_state.tribes[player_tribe].field_0x34,
                  (int)(short)PART(game_state,838520,2),0x969d52,0x969d66);
  return;
}
