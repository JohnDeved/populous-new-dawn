#include "../original.h"

// 004092a0
/* Apply collected damage: lose stages, create repair work, destroy */

void process_building_damage(T_building *building)

{
  byte bVar1;
  sbyte sVar2;
  sbyte sVar3;
  T_building_plan *pbVar4;
  T_person *person;
  uint uVar5;
  char cVar6;
  T_object *poVar7;
  int iVar8;
  uint uVar9;
  byte bVar10;
  int iVar11;
  T_building_plan *local_c;

  if ((building->flags3 & 0x80) == 0) {
    bVar1 = building->model;
    if (((building->counter & 3) == 0) && (building->damage != 0)) {
      building->damage = building->damage + -1;
    }
    if (unit_type_array_building[bVar1].damage_per_log <= (ushort)building->damage) {
      sVar2 = building->stage;
      ensure_repair_plan(building);
      local_c = (T_building_plan *)0x0;
      if (((building->plan != 0) &&
          (pbVar4 = (T_building_plan *)object_by_id[building->plan], (pbVar4->flags2 & 1) == 0)) &&
         (pbVar4->class != 0)) {
        local_c = pbVar4;
      }
      if (local_c != (T_building_plan *)0x0) {
        if ((unit_type_array_building[bVar1].flags & 0x80000) != 0) {
          local_c->timber = 0;
        }
        cVar6 = change_plan_timber(local_c,-100);
        if (cVar6 != '\0') {
          if (2 < sVar2) {
            sVar3 = building->inside;
            while (sVar3 != 0) {
              leave_building_slot((T_object *)building,0);
              sVar3 = building->inside;
            }
          }
          poVar7 = create_damage_smoke(building);
          if (poVar7 != (T_object *)0x0) {
            uVar9 = game_state.random * 0x24a1 + 0x24df;
            uVar5 = uVar9 >> 0xd;
            game_state.random = uVar5 | uVar9 * 0x80000;
            *(ushort *)&poVar7->field_0x6c = ((ushort)uVar5 & 0xff) + (short)dme_restore_time;
          }
          collapse_building_faces(building,0,1,(int)sVar2,0,1,0xffffffff,0xffffffff,0);
        }
        reset_repair_wait(local_c);
        bVar10 = 0;
        iVar11 = 0x89d1c8;
        record_plan_attacker(local_c,building->attacker);
        if (game_state.tribes_in_level != 0) {
          do {
            if (*(char *)(iVar11 + 0xc1f) == '\x01') {
              for (person = *(T_person **)(iVar11 + 0x881); person != (T_person *)0x0;
                  person = (T_person *)person->next_in_list) {
                iVar8 = person_task(person);
                if ((iVar8 != 0) &&
                   (iVar8 = person_attacks_building(person,(int)building), iVar8 != 0)) {
                  add_attack_damage(person,1);
                  break;
                }
              }
            }
            bVar10 = bVar10 + 1;
            iVar11 = iVar11 + 0xc65;
          } while (bVar10 < game_state.tribes_in_level);
        }
        building->damage = building->damage - unit_type_array_building[bVar1].damage_per_log;
        if (local_c->timber < 1) {
          if (local_c != (T_building_plan *)0x0) {
            mark_ruined_ground(local_c);
            delete_object(local_c);
          }
          if (building != (T_building *)0x0) {
            add_tribe_statistic(building->tribe,7,1);
            delete_object(building);
          }
        }
        if (0 < building->stage) {
          play_sound(building,0x34,0);
        }
      }
    }
  }
  return;
}
