#include "../original.h"

// 0050c260
/* Smoke of a full hut now and then adds a puff; the one puff of a partly full hut hides and returns
    */

void step_hut_smoke(T_object *object)

{
  uint uVar1;
  char cVar2;
  short sVar3;
  T_object *poVar4;
  uint uVar5;

  if (object->model == 0x4a) {
    if (((((object->counter & 7) == 0) &&
         (uVar5 = cosmetic_random * 0x24a1 + 0x24df, uVar1 = uVar5 >> 0xd,
         cosmetic_random = uVar1 | uVar5 * 0x80000, ((byte)uVar1 & 0x1f) < 2)) &&
        (cVar2 = secondary_pool_has_room(7,0x4b), cVar2 != '\0')) &&
       (poVar4 = create_secondary_object(7,0x4b,object->tribe,(T_position *)&object->x),
       poVar4 != (T_object *)0x0)) {
      poVar4->substate = 1;
    }
  }
  else if (((object->model == 0x4b) && (object->substate == 0)) &&
          (((object->render_flags & 0x10) != 0 &&
           (uVar5 = cosmetic_random * 0x24a1 + 0x24df, uVar1 = uVar5 >> 0xd,
           cosmetic_random = uVar1 | uVar5 * 0x80000, ((byte)uVar1 & 0xf) < 3)))) {
    *(undefined2 *)&object->field_0x6c = 0x10;
    object->render_flags = object->render_flags & 0xffef;
    object->frame_time = 0;
    object->frame = 0;
  }
  if ((0 < *(short *)&object->field_0x6c) &&
     (sVar3 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar3, sVar3 == 0)
     ) {
    if (object->substate == 0) {
      *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
      return;
    }
    delete_object(object);
  }
  return;
}
