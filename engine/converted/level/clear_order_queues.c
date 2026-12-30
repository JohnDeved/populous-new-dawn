#include "../original.h"

// 0042b910
/* Empty the order packet queues and restart order_turn */

void clear_order_queues(void)

{
  int iVar1;
  T_order_packet_queue *poVar2;

  poVar2 = tribe_commands;
  for (iVar1 = 0x5e2; iVar1 != 0; iVar1 = iVar1 + -1) {
    poVar2->write_index = 0;
    poVar2->read_index = 0;
    poVar2 = (T_order_packet_queue *)&poVar2->packet_waiting;
  }
  game_state.order_turn = 0;
  clear_staged_packets();
  return;
}
