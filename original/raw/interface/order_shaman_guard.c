#include "../original.h"

// 00443b40
/* Packet 0x82: give the selected people order 30; with none selected clear the orders of people
   whose current order is 30 */

void order_shaman_guard(char param_1,char param_2)

{
  ushort uVar1;
  T_person *ppVar2;
  T_object *poVar3;
  T_person *ppVar4;
  ushort order_index;
  T_person *ppVar5;
  uint uVar6;
  int iVar7;
  T_object *poVar8;
  ushort *puVar9;
  T_order *order;
  T_person *person;
  ushort local_4 [2];

  ppVar2 = game_state.tribes[param_1].shaman;
  if (ppVar2 != (T_person *)0x0) {
    uVar1 = ppVar2->id;
    iVar7 = 0;
    person = game_state.tribes[param_1].people;
    for (ppVar5 = person; ppVar5 != (T_person *)0x0; ppVar5 = (T_person *)ppVar5->next_in_list) {
      if (((ppVar5->selection_flags & 0x80) != 0) && (ppVar2 != ppVar5)) {
        iVar7 = iVar7 + 1;
      }
    }
    if (iVar7 == 0) {
      for (; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
        if ((person->state == 10) && (person->order_state == 0x1e)) {
          order = (T_order *)0x0;
          uVar6 = (uint)person->immediate_order;
          if ((uVar6 != 0) || (uVar6 = (uint)person->orders[person->order_cursor], uVar6 != 0)) {
            order = game_state.orders + uVar6;
          }
          anchor_person_order(person,order);
          clear_person_orders(person);
        }
      }
    }
    else {
      order_index = 0;
      if (person != (T_person *)0x0) {
        do {
          if (((person->selection_flags & 0x80) != 0) && (ppVar2 != person)) {
            if ((order_index == 0) && (order_index = allocate_person_order(), order_index != 0)) {
              local_4[0] = uVar1;
              fill_order(order_index,0x1e,(uint *)local_4,0);
            }
            person->flags2 = person->flags2 | 0x10;
            clear_person_orders(person);
            attach_person_order(person,order_index,'\0');
            if (param_2 == '\0') {
              person->flags3 = person->flags3 & 0xffffff7f;
              person->selection_flags = person->selection_flags & 0x7f;
              if (person->vehicle != 0) {
                poVar3 = object_by_id[person->vehicle];
                poVar8 = (T_object *)0x0;
                if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
                  poVar8 = poVar3;
                }
                if (((poVar8 != (T_object *)0x0) && (poVar8->field_0x9e != '\0')) &&
                   (iVar7 = (int)unit_type_array_vehicle[poVar8->model].seats, 0 < iVar7)) {
                  puVar9 = (ushort *)&poVar8->field_0x7a;
                  do {
                    ppVar5 = (T_person *)0x0;
                    if (((*puVar9 != 0) &&
                        (ppVar4 = (T_person *)object_by_id[*puVar9], (ppVar4->flags2 & 1) == 0)) &&
                       (ppVar4->class != 0)) {
                      ppVar5 = ppVar4;
                    }
                    if ((ppVar5 != (T_person *)0x0) && (person != ppVar5)) {
                      ppVar5->flags3 = ppVar5->flags3 & 0xffffff7f;
                      ppVar5->selection_flags = ppVar5->selection_flags & 0x7f;
                    }
                    puVar9 = puVar9 + 1;
                    iVar7 = iVar7 + -1;
                  } while (iVar7 != 0);
                }
              }
            }
          }
          person = (T_person *)person->next_in_list;
        } while (person != (T_person *)0x0);
        return;
      }
    }
  }
  return;
}
