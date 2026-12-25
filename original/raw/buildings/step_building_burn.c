#include "../original.h"

// 00408ab0
/* Burning building: throw people out, then lose one stage */

void step_building_burn(T_building *building)

{
  T_object *poVar1;
  T_building_plan *pbVar2;
  uint uVar3;
  sbyte sVar4;
  char cVar5;
  uint uVar6;
  int iVar7;
  T_object *poVar8;
  T_building_plan *plan;
  ushort *puVar9;

  sVar4 = building->phase_timer + -1;
  building->phase_timer = sVar4;
  if (sVar4 < 1) {
    if ((building->flags2 & 0x100000) == 0) {
      empty_unit_function(building);
      building->state = 1;
      init_object_state((T_object *)building);
    }
  }
  else {
    if ((sVar4 == 0x77) && (building->inside != 0)) {
      puVar9 = building->occupants;
      iVar7 = 6;
      do {
        poVar8 = (T_object *)0x0;
        if (((*puVar9 != 0) && (poVar1 = object_by_id[*puVar9], (poVar1->flags2 & 1) == 0)) &&
           (poVar1->class != 0)) {
          poVar8 = poVar1;
        }
        if (poVar8 != (T_object *)0x0) {
          leave_building_slot((T_object *)building,(int)poVar8);
          poVar8->flags2 = poVar8->flags2 & 0xffffffef;
          poVar8->field_0xa4 = 0x18;
          if ((poVar8->flags2 & 0x100000) == 0) {
            poVar8->field_0x7d = poVar8->state;
            empty_unit_function(poVar8);
            poVar8->state = 0x1a;
            init_object_state(poVar8);
          }
        }
        puVar9 = puVar9 + 1;
        iVar7 = iVar7 + -1;
      } while (iVar7 != 0);
    }
    if (building->phase_timer < 0x50) {
      if (building->phase_timer == 0x4f) {
        plan = (T_building_plan *)0x0;
        stop_object_sound(0x53,building);
        ensure_repair_plan(building);
        if (((building->plan != 0) &&
            (pbVar2 = (T_building_plan *)object_by_id[building->plan], (pbVar2->flags2 & 1) == 0)) &&
           (pbVar2->class != 0)) {
          plan = pbVar2;
        }
        if (plan != (T_building_plan *)0x0) {
          cVar5 = change_plan_timber(plan,-100);
          if (cVar5 != '\0') {
            poVar8 = create_damage_smoke(building);
            if (poVar8 != (T_object *)0x0) {
              uVar6 = game_state.random * 0x24a1 + 0x24df;
              uVar3 = uVar6 >> 0xd;
              game_state.random = uVar3 | uVar6 * 0x80000;
              *(ushort *)&poVar8->field_0x6c = ((ushort)uVar3 & 0xff) + (short)dme_restore_time;
            }
          }
          reset_repair_wait(plan);
          record_plan_attacker(plan,building->attacker);
          if (plan->timber < 1) {
            if (plan != (T_building_plan *)0x0) {
              mark_ruined_ground(plan);
              delete_object(plan);
            }
            if (building != (T_building *)0x0) {
              add_tribe_statistic(building->tribe,7,1);
              delete_object(building);
              return;
            }
          }
        }
      }
    }
    else if ((building->flags4 & 0x10) == 0) {
      play_sound(building,0x53,0x40);
      return;
    }
  }
  return;
}
