#include "../original.h"

// 004369f0
/* List commands and icon numbers of a person's immediate and queued orders. Gives how many */

int person_order_icons(T_person *person,byte *commands,uint *icons)

{
  ushort uVar1;
  T_object *poVar2;
  char cVar3;
  char cVar4;
  uint uVar5;
  uint uVar6;
  T_object *poVar7;
  int iVar8;
  uint uVar9;

  cVar3 = '\0';
  uVar1 = person->immediate_order;
  iVar8 = 8;
  if (uVar1 != 0) {
    if ((game_state.orders[uVar1].flags & 1) == 0) {
      *commands = game_state.orders[uVar1].command;
      uVar6 = (uint)game_state.orders[uVar1].command;
      uVar5 = (uint)order_types[uVar6].icon;
      if (uVar6 == 7) {
        if ((game_state.orders[uVar1].flags & 8) != 0) {
          uVar5 = 0x25;
        }
      }
      else if (uVar6 == 0x16) {
        uVar1 = game_state.orders[uVar1].a;
        poVar7 = (T_object *)0x0;
        if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar7 = poVar2;
        }
        if (((poVar7 != (T_object *)0x0) && (poVar7->class == 4)) &&
           ((poVar7->model == 1 || (poVar7->model == 2)))) {
          uVar5 = 0x20;
        }
      }
      cVar3 = '\x01';
      iVar8 = 7;
      *icons = uVar5;
    }
  }
  uVar6 = (uint)person->order_cursor;
  for (; iVar8 != 0; iVar8 = iVar8 + -1) {
    if (7 < (int)uVar6) {
      uVar6 = 0;
    }
    uVar1 = person->orders[uVar6];
    cVar4 = cVar3;
    if (uVar1 != 0) {
      if ((game_state.orders[uVar1].flags & 1) == 0) {
        commands[cVar3] = game_state.orders[uVar1].command;
        uVar5 = (uint)game_state.orders[uVar1].command;
        uVar9 = (uint)order_types[uVar5].icon;
        if (uVar5 == 7) {
          if ((game_state.orders[uVar1].flags & 8) != 0) {
            uVar9 = 0x25;
          }
        }
        else if (uVar5 == 0x16) {
          uVar1 = game_state.orders[uVar1].a;
          poVar7 = (T_object *)0x0;
          if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
             (poVar2->class != 0)) {
            poVar7 = poVar2;
          }
          if (((poVar7 != (T_object *)0x0) && (poVar7->class == 4)) &&
             ((poVar7->model == 1 || (poVar7->model == 2)))) {
            uVar9 = 0x20;
          }
        }
        cVar4 = cVar3 + '\x01';
        icons[cVar3] = uVar9;
      }
    }
    uVar6 = uVar6 + 1;
    cVar3 = cVar4;
  }
  return cVar3;
}
