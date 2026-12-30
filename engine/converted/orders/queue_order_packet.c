#include "../original.h"

// 0043e320
/* Put the local player's order packet into its 100-entry queue, once per turn */

void queue_order_packet(void)

{
  T_order_packet_queue *poVar1;
  ushort uVar2;
  int iVar3;

  iVar3 = (int)player_tribe;
  poVar1 = tribe_commands + iVar3;
  if (tribe_commands[iVar3].packet_waiting == 0) {
    tribe_commands[iVar3].packet_waiting = 1;
    temp_tribe_command_buffer[player_tribe].turn = game_state.order_turn;
    iVar3 = (int)player_tribe;
    uVar2 = poVar1->write_index;
    *(uint *)(&poVar1->field_0x6 + (short)uVar2 * 0xf) = temp_tribe_command_buffer[iVar3].turn;
    *(uint *)(&poVar1->field_0xa + (short)uVar2 * 0xf) = temp_tribe_command_buffer[iVar3].arg1;
    *(uint *)(&poVar1->field_0xe + (short)uVar2 * 0xf) = temp_tribe_command_buffer[iVar3].arg2;
    *(undefined2 *)(&poVar1->field_0x12 + (short)uVar2 * 0xf) =
         *(undefined2 *)&temp_tribe_command_buffer[iVar3].command;
    (&poVar1->field_0x14)[(short)uVar2 * 0xf] = temp_tribe_command_buffer[iVar3].field_0xe;
    uVar2 = poVar1->write_index + 1;
    poVar1->write_index = uVar2;
    if (99 < (short)uVar2) {
      poVar1->write_index = 0;
    }
  }
  return;
}
