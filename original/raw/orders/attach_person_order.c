#include "../original.h"

// 00436d00
/* Put an order record into a queue slot, or make it the immediate order (-1) */

uint32_t attach_person_order(T_person *person,ushort order_index,char slot)

{
  short *psVar1;
  ushort local_2;

  psVar1 = &game_state.orders[order_index].references;
  if (*psVar1 == 0) {
    game_state.order_count = game_state.order_count + 1;
  }
  *psVar1 = *psVar1 + 1;
  if (-1 < slot) {
    person->flags3 = person->flags3 & 0xfdffffff;
    person->order_cell = 0;
    person->orders[slot] = order_index;
    merge_guards_into_patrol(person);
    return;
  }
  if (person->immediate_order != 0) {
    remove_person_order(person,-1);
  }
  person->immediate_order = order_index;
  if ((person->flags3 & 0x2000000) == 0) {
    local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
    person->order_cell = local_2 + 1;
  }
  return;
}
