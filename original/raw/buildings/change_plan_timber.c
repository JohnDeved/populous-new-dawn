#include "../original.h"

// 004ba2c0
/* Add wood to a plan or take it, and update the T_building stage; finishes it when full. */

undefined1 change_plan_timber(T_building_plan *plan,int amount)

{
  sbyte sVar1;
  T_building *pbVar2;
  T_object *poVar3;
  bool bVar4;
  sbyte sVar5;
  T_object *poVar6;
  short sVar7;
  T_building *object;
  undefined1 local_1;

  object = (T_building *)0x0;
  local_1 = 0;
  bVar4 = false;
  if (amount != 0) {
    sVar7 = plan->timber + (short)amount;
    plan->timber = sVar7;
    if (((plan->building != 0) &&
        (pbVar2 = (T_building *)object_by_id[plan->building], (pbVar2->flags2 & 1) == 0)) &&
       (pbVar2->class != 0)) {
      object = pbVar2;
    }
    if (object != (T_building *)0x0) {
      sVar1 = object->stage;
      if ((int)sVar7 < (int)(uint)unit_type_array_building[object->model].wood_cost) {
        if (sVar7 < 1) {
          bVar4 = true;
          object->stage = 0;
        }
        else {
          sVar5 = (sbyte)((sVar7 * 4 + -1) /
                         (int)(unit_type_array_building[object->model].wood_cost - 1));
          object->stage = sVar5;
          if (sVar5 < 0) {
            object->stage = 0;
          }
          if (3 < object->stage) {
            object->stage = 3;
          }
        }
        if (object->stage != sVar1) {
          register_building_footprint(object,'\x01');
        }
      }
      else {
        object->stage = 4;
        if ((object->flags2 & 0x100000) == 0) {
          empty_unit_function(object);
          object->state = 2;
          init_object_state((T_object *)object);
        }
      }
      if ((bVar4) || (object->stage != sVar1)) {
        poVar6 = (T_object *)0x0;
        local_1 = 1;
        if ((object->annex != 0) &&
           ((poVar3 = object_by_id[object->annex], (poVar3->flags2 & 1) == 0 && (poVar3->class != 0)
            ))) {
          poVar6 = poVar3;
        }
        if (poVar6 != (T_object *)0x0) {
          poVar6->draw_stage = object->stage;
        }
      }
      if (0 < amount) {
        plan->attacker = 0xff;
        object->attacker = 0xff;
      }
    }
  }
  return local_1;
}
