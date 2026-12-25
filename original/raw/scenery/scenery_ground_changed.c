#include "../original.h"

// 004a80b0
/* React to changed, burning or missing ground under scenery */

void scenery_ground_changed(T_object *param_1)

{
  uint uVar1;
  char cVar2;
  int iVar3;

  uVar1 = param_1->flags2;
  if ((uVar1 & 0x200c) == 0) {
    return;
  }
  if ((uVar1 & 4) != 0) {
    param_1->flags2 = uVar1 & 0xfffffffb;
    if ((unit_type_array_scenery[param_1->model].flags & 0x800) != 0) {
      cVar2 = fall_if_unsupported(param_1);
      if (cVar2 != '\0') {
        uVar1 = param_1->flags2;
        param_1->flags2 = uVar1 | 0x80000;
        if ((uVar1 & 0x100000) == 0) {
          empty_unit_function(param_1);
          param_1->state = 7;
          init_object_state(param_1);
        }
        goto LAB_004a813a;
      }
      param_1->flags2 = param_1->flags2 & 0xfff7ffff;
    }
    iVar3 = calc_point_height(param_1->x,param_1->y);
    param_1->flags4 = param_1->flags4 & 0xfffffbff;
    param_1->height = (short)iVar3;
  }
LAB_004a813a:
  uVar1 = param_1->flags2;
  if ((uVar1 & 8) != 0) {
    param_1->flags2 = uVar1 & 0xfffffff7;
    if (((unit_type_array_scenery[param_1->model].flags & 0x20) != 0) && (param_1->class == 5)) {
      if (param_1->model == 10) {
        param_1->field_0x90 = param_1->field_0x90 | 4;
        *(undefined2 *)&param_1->field_0x7c = 0;
      }
      else if (((param_1->field_0x90 & 4) == 0) && ((uVar1 & 0x100000) == 0)) {
        empty_unit_function(param_1);
        param_1->state = 5;
        init_object_state(param_1);
      }
    }
  }
  uVar1 = param_1->flags2;
  if ((uVar1 & 0x2000) != 0) {
    param_1->flags2 = uVar1 & 0xffffdfff;
    param_1->flags2 = uVar1 & 0xffffdfff | 0x80000;
    if ((uVar1 & 0x100000) == 0) {
      empty_unit_function(param_1);
      param_1->state = 7;
      init_object_state(param_1);
    }
  }
  if (((((param_1->flags4 & 0x400) == 0) &&
       ((unit_type_array_scenery[param_1->model].flags & 0x800000) == 0)) &&
      (cVar2 = terrain_supports_person(&param_1->x), cVar2 == '\0')) &&
     ((param_1->flags2 & 0x100000) == 0)) {
    empty_unit_function(param_1);
    param_1->state = 2;
    init_object_state(param_1);
  }
  return;
}
