#include "../original.h"

// 00407150
/* Put a person into the first empty building slot */

void enter_building(T_person *person,T_building *building)

{
  ushort uVar1;
  T_object *poVar2;
  bool bVar3;
  byte bVar4;
  ushort *puVar5;
  uint uVar6;
  int iVar7;
  T_object *poVar8;
  ushort *puVar9;
  undefined1 local_11;
  struct __attribute__((packed)) { uint local_10; int local_c; int local_8; int local_4; } frame_10;

  bVar3 = true;
  local_11 = 0;
  bVar4 = building->model;
  if (((person->tribe == building->tribe) ||
      ((unit_type_array_building[bVar4].flags & 0x100000) != 0)) &&
     ((building->building_flags & 8) != 0)) {
    if ((int)(uint)unit_type_array_building[bVar4].slots <= (int)building->inside) {
      if (person->model == 7) {
        leave_building_slot((T_object *)building,0);
      }
      else {
        bVar3 = false;
      }
    }
    if (bVar3) {
      iVar7 = 0;
      puVar9 = building->occupants;
      puVar5 = puVar9;
      do {
        if (*puVar5 == 0) break;
        puVar5 = puVar5 + 1;
        iVar7 = iVar7 + 1;
      } while (iVar7 < 6);
      if (iVar7 < 6) {
        local_11 = 1;
        if ((unit_type_array_building[bVar4].flags & 0x40) == 0) {
          bVar4 = ((unit_type_array_building[bVar4].flags & 1) == 0) - 1U & 3;
        }
        else {
          bVar4 = 3;
        }
        building->inside = building->inside + 1;
        building->occupants[iVar7] = person->id;
        set_person_occupancy(person,bVar4);
        if (building->model == 4) {
          game_state.tower_coverage_dirty =
               game_state.tower_coverage_dirty | '\x01' << (building->tribe & 0x1fU);
        }
        uVar6 = (uint)building->model;
        frame_10.local_c = uVar6 * 0x4c;
        if ((unit_type_array_building[uVar6].flags & 1) != 0) {
          building->flags3 = building->flags3 & 0xffffefff;
          building->training_timer = 0;
          frame_10.local_4 = 0;
          frame_10.local_8 = 0;
          if (building->inside != 0) {
            if (unit_type_array_building[uVar6].slots != 0) {
              frame_10.local_10 = (uint)unit_type_array_building[uVar6].slots;
              puVar5 = puVar9;
              do {
                poVar8 = (T_object *)0x0;
                if (((*puVar5 != 0) && (poVar2 = object_by_id[*puVar5], (poVar2->flags2 & 1) == 0))
                   && (poVar2->class != 0)) {
                  poVar8 = poVar2;
                }
                if ((poVar8 != (T_object *)0x0) &&
                   (unit_type_array_building[uVar6].product != poVar8->model)) {
                  frame_10.local_8 = frame_10.local_8 + (short)person_types[poVar8->model].population_value;
                }
                puVar5 = puVar5 + 1;
                frame_10.local_10 = frame_10.local_10 - 1;
              } while (frame_10.local_10 != 0);
            }
            if ((short)person_types[unit_type_array_building[uVar6].product].population_value <=
                frame_10.local_8) {
              frame_10.local_4 = frame_10.local_8;
            }
          }
          if (frame_10.local_4 == 0) {
            iVar7 = 0;
            building->building_flags = building->building_flags & 0xff7f;
            if (unit_type_array_building[uVar6].slots != 0) {
              do {
                poVar8 = (T_object *)0x0;
                if (((*puVar9 != 0) && (poVar2 = object_by_id[*puVar9], (poVar2->flags2 & 1) == 0))
                   && (poVar2->class != 0)) {
                  poVar8 = poVar2;
                }
                if ((poVar8 != (T_object *)0x0) && (poVar8->tribe == building->tribe)) {
                  *(ushort *)&poVar8->field_0x76 = *(ushort *)&poVar8->field_0x76 & 0xfffb;
                }
                puVar9 = puVar9 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < (int)(uint)unit_type_array_building[building->model].slots);
            }
          }
          else {
            *(byte *)&building->building_flags = (byte)building->building_flags | 0x80;
            frame_10.local_10 = 0;
            uVar1 = person_types[unit_type_array_building[uVar6].product].population_value;
            iVar7 = training_occupant_weight(building);
            training_cost(building,&frame_10.local_10,unit_type_array_building[uVar6].product,
                          iVar7 / (int)(short)uVar1);
            if (0xffff < (int)frame_10.local_10) {
              frame_10.local_10 = 0xffff;
            }
            iVar7 = 0;
            building->training_cost = (ushort)frame_10.local_10;
            if (unit_type_array_building[building->model].slots != 0) {
              do {
                poVar8 = (T_object *)0x0;
                if (((*puVar9 != 0) && (poVar2 = object_by_id[*puVar9], (poVar2->flags2 & 1) == 0))
                   && (poVar2->class != 0)) {
                  poVar8 = poVar2;
                }
                if ((poVar8 != (T_object *)0x0) && (poVar8->tribe == building->tribe)) {
                  poVar8->field_0x76 = poVar8->field_0x76 | 4;
                }
                puVar9 = puVar9 + 1;
                iVar7 = iVar7 + 1;
              } while (iVar7 < (int)(uint)unit_type_array_building[building->model].slots);
            }
          }
        }
        update_occupancy_smoke(building);
        building->building_flags = building->building_flags & 0xfbff;
        person->order_cell = 0;
      }
    }
  }
  return;
}
