#include "../original.h"

// 0051ff60
/* Range in cells across at which a person looks for enemies; Firewarriors with height and tower
   bonus */

uint engagement_range(T_person *person)

{
  int iVar1;
  uint uVar2;
  T_object *poVar3;
  uint uVar4;
  byte bVar5;
  T_order *poVar6;

  uVar4 = 0;
  bVar5 = 1;
  uVar2 = (uint)person->model;
  if (uVar2 == 6) {
    if (person->state == 10) {
      bVar5 = order_types[person->order_state].range_kind;
    }
    if (bVar5 == 1) {
      uVar4 = (uint)person_types[6].idle_range;
    }
    else if (bVar5 == 2) {
      uVar4 = (uint)person_types[6].ordered_range;
    }
    else if (bVar5 == 3) {
      uVar4 = person_types[6].ordered_range + 2;
    }
    iVar1 = (int)(short)((int)((int)person->height + ((int)person->height >> 0x1f & 0x7fU)) >> 7);
    if (iVar1 < 0) {
      iVar1 = 0;
    }
    if (7 < iVar1) {
      iVar1 = 7;
    }
    uVar2 = (int)(range_height_factors[iVar1] * uVar4 +
                 ((int)(range_height_factors[iVar1] * uVar4) >> 0x1f & 0xffU)) >> 8;
    poVar3 = building_at_person((T_object *)person,'\x04');
    if (poVar3 != (T_object *)0x0) {
      uVar2 = uVar2 + 4;
    }
    return uVar2 | 1;
  }
  if (person->state == 10) {
    poVar6 = (T_order *)0x0;
    uVar4 = (uint)person->immediate_order;
    if ((uVar4 != 0) || (uVar4 = (uint)person->orders[person->order_cursor], uVar4 != 0)) {
      poVar6 = game_state.orders + uVar4;
    }
    if ((poVar6 != (T_order *)0x0) && ((poVar6->flags & 0x20) == 0)) {
      bVar5 = order_types[poVar6->command].range_kind;
    }
  }
  if (bVar5 == 1) {
    return (uint)person_types[uVar2].idle_range;
  }
  if (bVar5 == 2) {
    return (uint)person_types[uVar2].ordered_range;
  }
  if (bVar5 == 3) {
    return person_types[uVar2].ordered_range + 2;
  }
  return 0;
}
