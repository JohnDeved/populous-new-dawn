#include "../original.h"

// 0043e3c0
/* Once per frame: put each computer tribe's order packet into its queue */

void queue_computer_packets(void)

{
  ushort uVar1;
  byte *pbVar2;
  int iVar3;
  T_order_packet_queue *poVar4;
  T_order_packet *poVar5;

  iVar3 = 0;
  if (game_state.tribe_count != 0) {
    poVar5 = temp_tribe_command_buffer;
    poVar4 = tribe_commands;
    pbVar2 = &game_state.tribes[0].player_type;
    do {
      if ((*pbVar2 == 1) && (poVar4->packet_waiting == 0)) {
        if ((DAT_008928fd != 0) && (frame_counter % ((int)DAT_008928fd + 1U) != 0)) {
          return;
        }
        poVar4->packet_waiting = 1;
        poVar5->turn = game_state.order_turn;
        uVar1 = poVar4->write_index;
        *(uint *)(&poVar4->field_0x6 + (short)uVar1 * 0xf) = poVar5->turn;
        *(uint *)(&poVar4->field_0xa + (short)uVar1 * 0xf) = poVar5->arg1;
        *(uint *)(&poVar4->field_0xe + (short)uVar1 * 0xf) = poVar5->arg2;
        *(undefined2 *)(&poVar4->field_0x12 + (short)uVar1 * 0xf) = *(undefined2 *)&poVar5->command;
        (&poVar4->field_0x14)[(short)uVar1 * 0xf] = poVar5->field_0xe;
        uVar1 = poVar4->write_index + 1;
        poVar4->write_index = uVar1;
        if (99 < (short)uVar1) {
          poVar4->write_index = 0;
        }
      }
      poVar5 = poVar5 + 1;
      poVar4 = poVar4 + 1;
      pbVar2 = pbVar2 + 0xc65;
      iVar3 = iVar3 + 1;
    } while (iVar3 < (int)(uint)game_state.tribe_count);
  }
  return;
}
