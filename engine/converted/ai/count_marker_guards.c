#include "../original.h"

// 004f3880
/* Count own people who guard or patrol one of two cells */

int count_marker_guards(T_tribe *tribe,uint cell,int second_cell)

{
  ushort uVar1;
  T_person *person;
  char cVar2;
  int iVar3;
  ushort local_8;
  undefined2 local_6;
  byte local_4;
  byte bStack_3;
  byte local_2;
  byte bStack_1;

  iVar3 = 0;
  if (second_cell != -1) {
    local_6 = (undefined2)second_cell;
  }
  person = tribe->people;
  do {
    if (person == (T_person *)0x0) {
      return iVar3;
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
          goto LAB_004f39ae;
          if ((second_cell != -1) && ((((byte)local_6 ^ (byte)local_8) & 0xfe) == 0)) {
            bStack_3 = PART(local_6,1,1) ^ bStack_1;
            goto joined_r0x004f39ac;
          }
        }
      }
      else {
        uVar1 = game_state.orders[uVar1].a;
        local_2 = (byte)uVar1;
        if (((local_4 ^ local_2) & 0xfe) == 0) {
          bStack_1 = (byte)(uVar1 >> 8);
          bStack_3 = bStack_3 ^ bStack_1;
joined_r0x004f39ac:
          if ((bStack_3 & 0xfe) == 0) {
LAB_004f39ae:
            iVar3 = iVar3 + 1;
          }
        }
      }
    }
    person = (T_person *)person->next_in_list;
  } while( true );
}
