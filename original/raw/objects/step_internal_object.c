#include "../original.h"

// 00500ec0
/* Turn of a class 10 object: body, debris, guard post, wood helper, sinking building, menu figure.
    */

void step_internal_object(T_person *object)

{
  ushort uVar1;
  T_object *poVar2;
  ushort uVar3;
  short sVar4;
  int iVar5;
  ushort *puVar6;
  T_object *poVar7;

  switch(object->state) {
  case 5:
    break;
  default:
    return;
  case 7:
    step_building_debris((T_object *)object);
    return;
  case 0xc:
    step_body(object);
    return;
  case 0xf:
    step_guard_post((T_object *)object);
    return;
  case 0x11:
    if (object->motion_mode != 0) {
      object->motion_mode = 0;
      plan_timber_deliveries(object);
    }
    puVar6 = &object->anchor_x;
    iVar5 = 0x10;
    do {
      if (*puVar6 != 0) {
        poVar2 = object_by_id[*puVar6];
        poVar7 = (T_object *)0x0;
        if (((poVar2->flags2 & 1) == 0) && (poVar2->class != 0)) {
          poVar7 = poVar2;
        }
        if (poVar7 == (T_object *)0x0) {
          *puVar6 = 0;
        }
      }
      puVar6 = puVar6 + 2;
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
    return;
  case 0x12:
    step_sinking_building(object);
    return;
  }
  uVar1 = object->angle;
  uVar3 = uVar1 + 0x138 & 0x7ff;
  object->angle = uVar3;
  sVar4 = uVar3 - uVar1;
  *(short *)&object->field_0x28 = sVar4;
  if (sVar4 < 0x401) {
    if (-0x401 < sVar4) goto LAB_00500f1f;
    sVar4 = sVar4 + 0x800;
  }
  else {
    sVar4 = sVar4 + -0x800;
  }
  *(short *)&object->field_0x28 = sVar4;
LAB_00500f1f:
  iVar5 = calc_point_height(object->x,object->y);
  object->height = (short)iVar5;
  object->flags4 = object->flags4 & 0xfffffbff;
  return;
}
