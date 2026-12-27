#include "../original.h"

// 004f3720
/* Send home everyone who guards or patrols one of two cells; sermons go on */

void recall_marker_guards(T_tribe *tribe,uint cell,int second_cell,uint *home)

{
  ushort uVar1;
  T_person *person;
  char cVar2;
  ushort local_8;
  undefined2 local_6;
  byte local_4;
  byte bStack_3;
  byte local_2;
  byte bStack_1;

  if (second_cell != -1) {
    local_6 = (undefined2)second_cell;
  }
  person = tribe->people;
  do {
    if (person == (T_person *)0x0) {
      return;
    }
    cVar2 = is_guarding(person);
    if (cVar2 != '\0') {
      uVar1 = person->orders[person->order_cursor];
      local_4 = (byte)cell;
      bStack_3 = (byte)(cell >> 8);
      if ((order_types[game_state.orders[uVar1].command].flags & 0x800) == 0) {
        if ((order_types[game_state.orders[uVar1].command].flags & 1) != 0) {
          local_8 = CONCAT11((char)(game_state.orders[uVar1].b >> 8),
                             (char)(game_state.orders[uVar1].a >> 8)) & 0xfefe;
          bStack_1 = (byte)(local_8 >> 8);
          if ((((local_4 ^ (byte)local_8) & 0xfe) == 0) && (((bStack_3 ^ bStack_1) & 0xfe) == 0))
          goto LAB_004f3857;
          if ((second_cell != -1) && ((((byte)local_8 ^ (byte)local_6) & 0xfe) == 0)) {
            bStack_3 = bStack_1 ^ PART(local_6,1,1);
            goto joined_r0x004f3855;
          }
        }
      }
      else {
        uVar1 = game_state.orders[uVar1].a;
        local_2 = (byte)uVar1;
        if (((local_4 ^ local_2) & 0xfe) == 0) {
          bStack_1 = (byte)(uVar1 >> 8);
          bStack_3 = bStack_3 ^ bStack_1;
joined_r0x004f3855:
          if ((bStack_3 & 0xfe) == 0) {
LAB_004f3857:
            order_walk_to(person,home);
          }
        }
      }
    }
    person = (T_person *)person->next_in_list;
  } while( true );
}
