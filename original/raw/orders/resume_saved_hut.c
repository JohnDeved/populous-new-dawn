#include "../original.h"

// 0043d0e0
/* Return to the hut a follower came from */

undefined1 resume_saved_hut(T_person *person)

{
  bool bVar1;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  uint uVar5;
  T_object *poVar6;
  uint uVar7;
  int iVar8;
  T_object *poVar9;
  T_order *poVar10;
  undefined1 local_7;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  local_7 = 0;
  if (person->order_cell == 0) {
    return 0;
  }
  uVar5 = (int)(short)person->order_cell - 1;
  uVar5 = (uVar5 & 0xfe) * 2 | uVar5 & 0xfe00;
  uVar4 = (&game_state.cells[0].building)[uVar5 * 2] & 0x3ff;
  if (uVar4 == 0) goto LAB_0043d2c8;
  poVar6 = object_by_id[uVar4];
  poVar9 = (T_object *)0x0;
  if (((poVar6->flags2 & 1) == 0) && (poVar6->class != 0)) {
    poVar9 = poVar6;
  }
  if ((poVar9 == (T_object *)0x0) || (poVar9->tribe != person->tribe)) goto LAB_0043d2c8;
  if ((person->flags2 & 0x800000) == 0) {
LAB_0043d171:
    bVar2 = true;
  }
  else {
    poVar6 = building_at_person((T_object *)person,'\0');
    bVar2 = false;
    if (poVar6 != poVar9) goto LAB_0043d171;
  }
  bVar1 = false;
  if (bVar2) {
    iVar8 = 0;
    uVar7 = 0;
    poVar10 = game_state.orders + (short)game_state.order_cursor;
    do {
      if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar10) {
        poVar10 = game_state.orders + 1;
      }
      if (poVar10->references == 0) {
        bVar1 = true;
        break;
      }
      iVar8 = iVar8 + 1;
      poVar10 = poVar10 + 1;
    } while (iVar8 < 800);
    if (bVar1) {
      poVar10->flags = 0;
      poVar10->command = 0;
      uVar7 = ((int)(poVar10 + -0xec0d2) + 4) / 10;
      poVar10->object = 0;
      game_state.order_cursor = (short)uVar7 + 1;
      if (799 < (short)game_state.order_cursor) {
        game_state.order_cursor = 1;
      }
    }
    if ((uVar7 & 0xffff) != 0) {
      if (((*(byte *)((int)&game_state.cells[0].flags + uVar5 * 4 + 1) & 2) == 0) ||
         (poVar9->state != 2)) {
        local_4 = poVar9->id;
        iVar8 = 6;
        local_6 = CONCAT11((char)(poVar9->y >> 8),(char)(poVar9->x >> 8)) & 0xfefe;
        local_2 = local_6;
      }
      else {
        local_4 = poVar9->id;
        iVar8 = 8;
      }
      cVar3 = '\0';
      if ((person->flags4 & 0x800) == 0) {
        cVar3 = '\x01' - ((order_types[iVar8].people & 1 << (person->model & 0x1f)) == 0);
      }
      else if ((order_types[iVar8].flags & 0x4000000) != 0) {
        cVar3 = '\x01';
      }
      if (cVar3 != '\0') {
        local_7 = 1;
        person->order_cursor = 0;
        fill_order((ushort)uVar7,(byte)iVar8,(uint *)&local_4,0x20);
        attach_person_order(person,(ushort)uVar7,person->order_cursor);
      }
    }
  }
LAB_0043d2c8:
  person->flags3 = person->flags3 & 0xfdffffff;
  person->order_cell = 0;
  return local_7;
}
