#include "../original.h"

// 004a3960
/* Count a kill by killer and victim tribe and start the victim's 40-turn loss timer */

void count_kill(int param_1,T_object *object)

{
  short *psVar1;

  if (object->tribe != -1) {
    if (player_tribe == param_1) {
      game_state.player_kills[object->tribe] = game_state.player_kills[object->tribe] + 1;
    }
    psVar1 = (short *)(param_1 * 0xc65 + 0x89dbe7 + object->tribe * 2);
    *psVar1 = *psVar1 + 1;
    game_state.tribes[object->tribe].loss_timer = 0x28;
  }
  return;
}
