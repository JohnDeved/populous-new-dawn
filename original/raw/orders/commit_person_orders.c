#include "../original.h"

// 004359b0
/* Replace the orders of the selected people by all staged orders; optional filter of three models
    */

int commit_person_orders(T_tribe *tribe,uint param_2,uint param_3,uint param_4)

{
  T_person *person;
  bool bVar1;
  uint uVar2;
  char cVar3;
  int iVar4;
  int iVar5;
  byte slot;
  uint *puVar6;
  T_order *poVar7;
  int iVar8;
  short *psVar9;
  int local_34;
  int local_2c;
  uint *local_24;
  uint local_20 [8];

  iVar8 = 0;
  local_2c = 1;
  iVar4 = (int)tribe->staged_total;
  if (0 < iVar4) {
    puVar6 = local_20;
    do {
      if (local_2c == 0) break;
      bVar1 = false;
      iVar5 = 0;
      uVar2 = 0;
      poVar7 = game_state.orders + (short)game_state.order_cursor;
      do {
        if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar7) {
          poVar7 = game_state.orders + 1;
        }
        if (poVar7->references == 0) {
          bVar1 = true;
          break;
        }
        iVar5 = iVar5 + 1;
        poVar7 = poVar7 + 1;
      } while (iVar5 < 800);
      if (bVar1) {
        poVar7->flags = 0;
        poVar7->command = 0;
        uVar2 = ((int)(poVar7 + -0xec0d2) + 4) / 10;
        poVar7->object = 0;
        game_state.order_cursor = (short)uVar2 + 1;
        if (799 < (short)game_state.order_cursor) {
          game_state.order_cursor = 1;
        }
      }
      *puVar6 = uVar2 & 0xffff;
      if ((uVar2 & 0xffff) == 0) {
        local_2c = 0;
      }
      puVar6 = puVar6 + 1;
      iVar8 = iVar8 + 1;
    } while (iVar8 < iVar4);
  }
  if (local_2c != 0) {
    for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
      if (((person->selection_flags & 0x80) != 0) &&
         ((((param_2 == 0xffffffff || (uVar2 = (uint)person->model, param_2 == uVar2)) ||
           (param_3 == uVar2)) || (param_4 == uVar2)))) {
        iVar8 = 0;
        person->order_cursor = 0;
        do {
          if (person->orders[iVar8] != 0) {
            remove_person_order(person,(char)iVar8);
          }
          iVar8 = iVar8 + 1;
        } while (iVar8 < 8);
        if (person->immediate_order != 0) {
          remove_person_order(person,-1);
        }
        person->flags2 = person->flags2 & 0xf7ffffff;
        person->flags4 = person->flags4 & 0xfffffdff;
        poVar7 = tribe->staged_orders;
        slot = person->order_cursor;
        if (0 < iVar4) {
          local_24 = local_20;
          local_34 = iVar4;
          do {
            if ((poVar7->flags & 1) == 0) {
              cVar3 = '\0';
              if ((person->flags4 & 0x800) == 0) {
                cVar3 = '\x01' - ((order_types[poVar7->command].people & 1 << (person->model & 0x1f)
                                  ) == 0);
              }
              else if ((order_types[poVar7->command].flags & 0x4000000) != 0) {
                cVar3 = '\x01';
              }
              if (cVar3 != '\0') {
                uVar2 = *local_24;
                fill_order((ushort)uVar2,poVar7->command,(uint *)&poVar7->a,0);
                attach_person_order(person,(ushort)uVar2,slot);
              }
            }
            slot = slot + 1;
            if (7 < slot) {
              slot = 0;
            }
            poVar7 = poVar7 + 1;
            local_24 = local_24 + 1;
            local_34 = local_34 + -1;
          } while (local_34 != 0);
        }
      }
    }
  }
  psVar9 = (short *)&tribe->staged_total;
  for (iVar4 = 0x14; iVar4 != 0; iVar4 = iVar4 + -1) {
    *(undefined4 *)psVar9 = 0;
    psVar9 = psVar9 + 2;
  }
  *psVar9 = 0;
  return local_2c;
}
