#include "../original.h"

// 004a7860
/* Move wood between person, tree, log, plan and workshop */

uint32_t timber_transfer(int param_1,T_object *object,int param_3)

{
  char cVar1;
  byte bVar2;
  uint uVar3;
  short sVar4;
  int amount;
  int local_4;

  uVar3 = 0;
  amount = 0;
  cVar1 = *(char *)(param_1 + 0x2a);
  local_4 = 0;
  if (cVar1 == '\x01') {
    amount = (int)*(short *)(param_1 + 0x78);
  }
  else if (cVar1 == '\x05') {
    amount = (int)*(short *)(param_1 + 0x84);
  }
  else if (cVar1 == '\t') {
    amount = (int)*(short *)(param_1 + 0x96);
  }
  if (param_3 < amount) {
    amount = param_3;
  }
  bVar2 = object->class;
  if (bVar2 == 1) {
    sVar4 = *(short *)&object->draw_stage;
    uVar3 = (uint)(short)person_types[object->model].wood;
  }
  else {
    if (bVar2 == 2) {
      if ((unit_type_array_building[object->model].flags & 0x40) != 0) {
        local_4 = (int)*(short *)&object->field_0xa4;
        uVar3 = (uint)(short)unit_type_array_vehicle
                             [unit_type_array_building[object->model].product].wood;
      }
      goto LAB_004a7950;
    }
    if (bVar2 != 9) goto LAB_004a7950;
    uVar3 = (uint)unit_type_array_building[(byte)object->field_0x9e].wood_cost;
    sVar4 = *(short *)&object->field_0x96;
  }
  local_4 = (int)sVar4;
LAB_004a7950:
  if ((int)(uVar3 - local_4) < amount) {
    amount = uVar3 - local_4;
  }
  if (0 < amount) {
    sVar4 = (short)amount;
    if (cVar1 == '\x01') {
      *(short *)(param_1 + 0x78) = *(short *)(param_1 + 0x78) - sVar4;
    }
    else if (cVar1 == '\x05') {
      take_timber((T_object *)param_1,-amount,(int)object->tribe);
    }
    else if (cVar1 == '\t') {
      change_plan_timber((T_building_plan *)param_1,-amount);
    }
    bVar2 = object->class;
    if (bVar2 == 1) {
      *(short *)&object->draw_stage = *(short *)&object->draw_stage + sVar4;
      return;
    }
    if (bVar2 == 2) {
      *(short *)&object->field_0xa4 = *(short *)&object->field_0xa4 + sVar4;
      return;
    }
    if (bVar2 != 9) {
      return;
    }
    change_plan_timber((T_building_plan *)object,amount);
  }
  return;
}
