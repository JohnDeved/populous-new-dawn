#include "../original.h"

// 004996b0
/* A tribe left the game: kill its people and clear its order packets. For the local player only set
   session flag 0x800000 */

void remove_tribe(char tribe_num)

{
  T_person *person;
  uint uVar1;
  int iVar2;
  T_order_packet *poVar3;
  T_order_packet_queue *poVar4;

  iVar2 = (int)tribe_num;
  if (player_tribe == tribe_num) {
    session_flags = session_flags | 0x800000;
  }
  else {
    for (person = game_state.tribes[iVar2].people; person != (T_person *)0x0;
        person = (T_person *)person->next_in_list) {
      uVar1 = person->flags3;
      person->flags3 = uVar1 & 0xffff7fff;
      person->flags3 = uVar1 & 0xfff77fff;
      damage_person(person,-1,(int)person->life,'\x01');
    }
    game_state.tribes[iVar2].active = 0;
  }
  game_state.tribes[iVar2].field_0xc21 = 0;
  game_state.order_packets[iVar2].turn = 0;
  game_state.order_packets[iVar2].arg1 = 0;
  game_state.order_packets[iVar2].arg2 = 0;
  uVar1 = session_flags & 8;
  *(undefined2 *)&game_state.order_packets[iVar2].command = 0;
  game_state.order_packets[iVar2].field_0xe = 0;
  if (uVar1 == 0) {
    clear_staged_packets();
    poVar3 = game_state.order_packets;
    for (iVar2 = 0xf; iVar2 != 0; iVar2 = iVar2 + -1) {
      poVar3->turn = 0;
      poVar3 = (T_order_packet *)&poVar3->arg1;
    }
    poVar4 = tribe_commands;
    for (iVar2 = 0x5e2; iVar2 != 0; iVar2 = iVar2 + -1) {
      poVar4->write_index = 0;
      poVar4->read_index = 0;
      poVar4 = (T_order_packet_queue *)&poVar4->packet_waiting;
    }
    game_state.order_turn = 0;
  }
  return;
}
