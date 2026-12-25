#include "../original.h"

// 00498140
/* Get or make the plan of a damaged building and put it into state 1 */

void ensure_repair_plan(T_building *building)

{
  T_object *poVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  undefined2 local_a;
  struct __attribute__((packed)) { T_position pStack_8; char tail[2]; } frame_8;

  if (building->plan != 0) {
    poVar1 = object_by_id[building->plan];
    poVar2 = (T_object *)0x0;
    if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
      poVar2 = poVar1;
    }
    if (poVar2 != (T_object *)0x0) goto LAB_004982a8;
  }
  building->plan = 0;
  iVar4 = (int)(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
  iVar3 = (int)objs0_mem[(short)building->sprite].shapes[iVar4];
  frame_8.pStack_8.x = building->anchor_x;
  frame_8.pStack_8.y = building->anchor_y;
  local_a = CONCAT11((char)(frame_8.pStack_8.y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
  local_a = CONCAT11((char)(local_a >> 8) - shapes[iVar3].origin_y,
                     (char)local_a - shapes[iVar3].origin_x);
  *(int *)creation_args_top = iVar3;
  *(uint *)&creation_args_top->field_0x4 = (uint)local_a;
  creation_args_top->unit_ptr = (T_object *)(uint)building->model;
  *(int *)&creation_args_top->field_0xc = iVar4;
  *(undefined4 *)&creation_args_top->field_0x10 = 0;
  creation_args_top = creation_args_top + 1;
  has_creation_args = 1;
  poVar1 = create_object(9,1,building->tribe,&frame_8.pStack_8);
  if (poVar1 != (T_object *)0x0) {
    building->plan = poVar1->id;
    *(ushort *)&poVar1->field_0x92 = building->id;
    *(ushort *)&poVar1->field_0x96 = unit_type_array_building[building->model].wood_cost;
    if ((poVar1->flags2 & 0x100000) == 0) {
      empty_unit_function(poVar1);
      poVar1->state = 2;
    }
  }
LAB_004982a8:
  if (((building->plan != 0) && (building->state == 2)) && ((building->flags2 & 0x100000) == 0)) {
    empty_unit_function(building);
    building->state = 1;
    init_object_state((T_object *)building);
  }
  return;
}
