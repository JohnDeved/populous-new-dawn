#include "../original.h"

// 004a79f0
/* Change the wood of a tree or log; remove it below 100 and plan its return */

void take_timber(T_object *object,int param_2,int param_3)

{
  bool bVar1;
  bool bVar2;
  uint uVar3;
  int iVar4;
  T_object *poVar5;
  int iVar6;

  bVar1 = false;
  bVar2 = false;
  iVar6 = param_2 + *(short *)&object->field_0x84;
  if (iVar6 < 0) {
    iVar6 = 0;
  }
  uVar3 = (uint)object->model;
  if (unit_type_array_scenery[uVar3].wood < iVar6) {
    iVar6 = (int)unit_type_array_scenery[uVar3].wood;
  }
  *(short *)&object->field_0x84 = (short)iVar6;
  if (param_2 < 0) {
    object->flags4 = object->flags4 & 0xffefffff;
    if (object->reaction_timer != 0) {
      object->reaction_timer = object->reaction_timer - 1;
    }
  }
  if (iVar6 < 100) {
    if ((uVar3 != 0xb) && (unit_type_array_scenery[uVar3].return_turns != 0)) {
      bVar1 = true;
    }
    bVar2 = true;
  }
  if (bVar1) {
    poVar5 = (T_object *)(int)unit_type_array_scenery[uVar3].return_turns;
    if ((param_3 != -1) && (game_state.tribes[param_3].player_type == 1)) {
      poVar5 = (T_object *)(((uint)poVar5 >> 1) + ((uint)poVar5 >> 3));
    }
    *(uint *)creation_args_top = (uint)object->class;
    *(uint *)&creation_args_top->field_0x4 = (uint)object->model;
    creation_args_top->unit_ptr = poVar5;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    create_object(5,0x11,object->tribe,(T_position *)&object->x);
  }
  if (!bVar2) {
    iVar4 = (int)objs0_mem[(short)object->sprite].scale / 6;
    *(int *)&object->field_0x68 =
         (int)((objs0_mem[(short)object->sprite].scale - iVar4) * iVar6) /
         (int)unit_type_array_scenery[object->model].wood + iVar4;
    return;
  }
  delete_object(object);
  return;
}
