#include "../original.h"

// 0050eb00
/* Replace a person by a copy of the caster's tribe; remove ghosts */

void apply_hypnotise(byte param_1,T_building *building)

{
  undefined1 uVar1;
  char cVar2;
  sbyte sVar3;
  T_object *poVar4;
  undefined2 unaff_retaddr;

  if ((building->flags4 & 0x800) != 0) {
    delete_object(building);
    return;
  }
  if (building->tribe == param_1) {
    if (((building->flags4 & 0x4000) != 0) && (building->queue_from == 0)) {
      *(int *)creation_args_top = (int)(short)building->x;
      *(int *)&creation_args_top->field_0x4 = (int)(short)building->y;
      creation_args_top->unit_ptr = (T_object *)(int)(short)building->heading;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      poVar4 = create_object(1,building->model,param_1,(T_position *)&building->x);
      if (poVar4 != (T_object *)0x0) {
        *(short *)&poVar4->field_0x6e = building->roll;
        *(short *)&poVar4->field_0x6c = building->tilt;
        uVar1 = building->field_0x79;
        poVar4->draw_stage = building->stage;
        poVar4->field_0x79 = uVar1;
        building->flags3 = building->flags3 | 0x40;
      }
    }
  }
  else {
    *(int *)creation_args_top = (int)(short)building->x;
    *(int *)&creation_args_top->field_0x4 = (int)(short)building->y;
    creation_args_top->unit_ptr = (T_object *)(int)(short)building->heading;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    poVar4 = create_object(1,building->model,param_1,(T_position *)&building->x);
    if (poVar4 != (T_object *)0x0) {
      if ((((byte)level_flags & 4) != 0) && (poVar4->tribe == player_tribe)) {
        cVar2 = is_unexplored_ahead(poVar4);
        if (cVar2 != '\0') {
          reveal_cells(2,CONCAT22(unaff_retaddr,
                                  CONCAT11((char)(poVar4->y >> 8),(char)(poVar4->x >> 8))) &
                         0xfffffefe);
        }
      }
      poVar4->flags4 = poVar4->flags4 | 0x4000;
      poVar4->field_0xac = (undefined1)hypnotise_time_x8;
      if (building->queue_from == 0) {
        sVar3 = building->tribe;
      }
      else {
        sVar3 = building->entering;
      }
      poVar4->field_0xad = sVar3;
      *(short *)&poVar4->field_0x6e = building->roll;
      *(short *)&poVar4->field_0x6c = building->tilt;
      uVar1 = building->field_0x79;
      poVar4->draw_stage = building->stage;
      poVar4->field_0x79 = uVar1;
      building->flags3 = building->flags3 | 0x40;
      return;
    }
  }
  return;
}
