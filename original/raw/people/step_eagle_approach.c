#include "../original.h"

// 00446fb0
/* State 20: fly to a target object; over it at the wanted height enter state 21 */

undefined4 step_eagle_approach(T_object *object)

{
  ushort uVar1;
  short sVar2;
  undefined4 in_EAX;
  uint uVar3;
  T_object *poVar4;
  uint uVar5;
  undefined1 uVar6;
  T_object *poVar7;

  uVar6 = 0;
  poVar7 = (T_object *)0x0;
  uVar1 = *(ushort *)&object->field_0x86;
  poVar4 = (T_object *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if (((uVar1 != 0) && (poVar4 = object_by_id[uVar1], (poVar4->flags2 & 1) == 0)) &&
     (poVar4->class != 0)) {
    poVar7 = poVar4;
  }
  if (poVar7 == (T_object *)0x0) {
    uVar6 = 0x13;
  }
  else {
    sVar2 = *(short *)&object->field_0x84 + -1;
    *(short *)&object->field_0x84 = sVar2;
    if (sVar2 < 1) {
      return CONCAT31((int3)(CONCAT22((short)((uint)poVar4 >> 0x10),sVar2) >> 8),0x13);
    }
    if ((object->counter & 7) == 0) {
      set_planned_person_destination(object,&poVar7->x);
    }
    uVar3 = (int)(short)poVar7->x - (int)(short)object->x;
    uVar5 = (int)uVar3 >> 0x1f;
    poVar4 = (T_object *)((uVar3 ^ uVar5) - uVar5);
    if ((((int)poVar4 < 0x14) &&
        (uVar3 = (int)(short)poVar7->y - (int)(short)object->y, uVar5 = (int)uVar3 >> 0x1f,
        poVar4 = (T_object *)((uVar3 ^ uVar5) - uVar5), (int)poVar4 < 0x14)) &&
       (poVar4 = (T_object *)CONCAT22((short)((uint)poVar4 >> 0x10),object->height),
       *(short *)&object->field_0x93 == object->height)) {
      return CONCAT31((int3)((uint)poVar4 >> 8),0x15);
    }
  }
  return CONCAT31((int3)((uint)poVar4 >> 8),uVar6);
}
