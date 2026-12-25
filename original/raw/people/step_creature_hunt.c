#include "../original.h"

// 00446d20
/* WARNING: Removing unreachable block (ram,0x00446e11) */
/* State 16: chase the prey; within 120 units refill the food counter and attack */

undefined4 step_creature_hunt(T_object *object)

{
  ushort uVar1;
  ulonglong uVar2;
  short sVar3;
  undefined4 in_EAX;
  uint uVar4;
  T_object *poVar5;
  uint uVar6;
  undefined1 uVar7;
  T_object *poVar8;

  uVar7 = 0;
  poVar8 = (T_object *)0x0;
  uVar1 = *(ushort *)&object->field_0x86;
  poVar5 = (T_object *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if (((uVar1 != 0) && (poVar5 = object_by_id[uVar1], (poVar5->flags2 & 1) == 0)) &&
     (poVar5->class != 0)) {
    poVar8 = poVar5;
  }
  if (poVar8 == (T_object *)0x0) {
    uVar7 = 2;
  }
  else {
    sVar3 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar3;
    if (sVar3 < 1) {
      return CONCAT31((int3)(CONCAT22((short)((uint)poVar5 >> 0x10),sVar3) >> 8),2);
    }
    if ((object->counter & 7) == 0) {
      set_planned_person_destination(object,&poVar8->x);
    }
    uVar4 = (int)(short)poVar8->x - (int)(short)object->x;
    uVar6 = (int)uVar4 >> 0x1f;
    poVar5 = (T_object *)((uVar4 ^ uVar6) - uVar6);
    if (((int)poVar5 < 0x78) &&
       (uVar4 = (int)(short)poVar8->y - (int)(short)object->y, uVar6 = (int)uVar4 >> 0x1f,
       poVar5 = (T_object *)((uVar4 ^ uVar6) - uVar6), (int)poVar5 < 0x78)) {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
      uVar4 = (int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa >> 1
      ;
      uVar2 = (ulonglong)game_state.random;
      *(ushort *)&object->field_0x8a =
           *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa +
           (short)(game_state.random % uVar4);
      return CONCAT31((int3)(uVar2 / uVar4 >> 8),0x11);
    }
  }
  return CONCAT31((int3)((uint)poVar5 >> 8),uVar7);
}
