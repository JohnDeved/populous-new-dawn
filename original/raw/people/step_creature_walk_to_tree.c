#include "../original.h"

// 00446790
/* WARNING: Removing unreachable block (ram,0x0044688f) */
/* State 6: walk to a tree, take wood from it and refill the food counter */

undefined1 step_creature_walk_to_tree(T_object *object)

{
  T_object *poVar1;
  short sVar2;
  uint uVar3;
  uint uVar4;
  undefined1 uVar5;
  T_object *object_00;

  uVar5 = 0;
  object_00 = (T_object *)0x0;
  if (((*(ushort *)&object->field_0x86 != 0) &&
      (poVar1 = object_by_id[*(ushort *)&object->field_0x86], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    object_00 = poVar1;
  }
  if ((object_00 == (T_object *)0x0) || (*(short *)&object_00->field_0x84 < 1)) {
    uVar5 = 2;
  }
  else {
    sVar2 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar2;
    if (sVar2 < 1) {
      return 2;
    }
    if ((object->counter & 7) == 0) {
      set_planned_person_destination(object,&object_00->x);
    }
    uVar3 = (int)(short)object_00->x - (int)(short)object->x;
    uVar4 = (int)uVar3 >> 0x1f;
    if (((int)((uVar3 ^ uVar4) - uVar4) < 0x42) &&
       (uVar3 = (int)(short)object_00->y - (int)(short)object->y, uVar4 = (int)uVar3 >> 0x1f,
       (int)((uVar3 ^ uVar4) - uVar4) < 0x42)) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      *(ushort *)&object->field_0x8a =
           *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa +
           (short)(game_state.random %
                  (uint)((int)(uint)*(ushort *)
                                     &unit_type_creature_ARRAY_005a7848[object->model].field_0xa >>
                        1));
      take_timber(object_00,
                  (uint)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x14 * -4,-1);
      if (0 < *(short *)&object_00->field_0x84) {
        *(undefined2 *)&object->field_0x86 = 0;
      }
      return 7;
    }
  }
  return uVar5;
}
