#include "../original.h"

// 00435cb0
/* Give one staged order to all selected people whose model may carry it out */

undefined1 give_staged_order(T_tribe *tribe,byte slot)

{
  T_order *poVar1;
  T_person *person;
  bool bVar2;
  char cVar3;
  uint uVar4;
  uint uVar5;
  char slot_00;
  int iVar6;
  int iVar7;
  T_order *poVar8;
  int *piVar9;
  undefined1 local_29;
  T_person *local_28;
  int local_24 [9];

  iVar7 = 0;
  poVar1 = tribe->staged_orders + slot;
  local_28 = (T_person *)0x0;
  local_29 = 1;
  if ((order_types[poVar1->command].flags & 0x2000000) == 0) {
    uVar4 = 0;
    bVar2 = false;
    poVar8 = game_state.orders + (short)game_state.order_cursor;
    do {
      if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar8) {
        poVar8 = game_state.orders + 1;
      }
      if (poVar8->references == 0) {
        bVar2 = true;
        break;
      }
      iVar7 = iVar7 + 1;
      poVar8 = poVar8 + 1;
    } while (iVar7 < 800);
    if (bVar2) {
      poVar8->flags = 0;
      poVar8->command = 0;
      uVar4 = ((int)(poVar8 + -0xec0d2) + 4) / 10;
      poVar8->object = 0;
      game_state.order_cursor = (short)uVar4 + 1;
      if (799 < (short)game_state.order_cursor) {
        game_state.order_cursor = 1;
      }
    }
    if ((uVar4 & 0xffff) == 0) {
      local_29 = 0;
    }
    else {
      iVar7 = (int)player_tribe;
      piVar9 = local_24;
      for (iVar6 = 9; iVar6 != 0; iVar6 = iVar6 + -1) {
        *piVar9 = 0;
        piVar9 = piVar9 + 1;
      }
      for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list)
      {
        if ((person->selection_flags & 0x80) != 0) {
          slot_00 = -1;
          iVar6 = 0;
          uVar5 = (uint)person->order_cursor;
          do {
            if (7 < (int)uVar5) {
              uVar5 = 0;
            }
            if (person->orders[uVar5] == 0) {
              slot_00 = (char)uVar5;
              break;
            }
            iVar6 = iVar6 + 1;
            uVar5 = uVar5 + 1;
          } while (iVar6 < 8);
          cVar3 = '\0';
          if ((person->flags4 & 0x800) == 0) {
            cVar3 = '\x01' - ((order_types[poVar1->command].people & 1 << (person->model & 0x1f)) ==
                             0);
          }
          else if ((order_types[poVar1->command].flags & 0x4000000) != 0) {
            cVar3 = '\x01';
          }
          if (cVar3 != '\0') {
            fill_order((ushort)uVar4,poVar1->command,(uint *)&poVar1->a,poVar1->flags);
            attach_person_order(person,(ushort)uVar4,slot_00);
            if ((game_state.tribes + iVar7 == tribe) && (game_state.portrait_person != person->id))
            {
              PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
              PART(game_state,838940,1) = 0;
              game_state.portrait_person = person->id;
            }
            if (local_28 == (T_person *)0x0) {
              local_28 = person;
            }
            local_24[person->model] = local_24[person->model] + 1;
          }
        }
      }
      play_order_replies((T_object *)local_28,(int)local_24);
    }
  }
  else if (poVar1->command == 0x22) {
    local_29 = order_people_to_building_kind(tribe,(byte)poVar1->a);
  }
  return local_29;
}
