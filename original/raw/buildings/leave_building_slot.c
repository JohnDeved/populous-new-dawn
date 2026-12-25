#include "../original.h"

// 00407490
/* WARNING: Removing unreachable block (ram,0x0040772a) */
/* WARNING: Removing unreachable block (ram,0x00407734) */
/* Put an occupant back on the ground outside the door */

T_object * leave_building_slot(T_object *object,int location)

{
  T_object *poVar1;
  ushort uVar2;
  short *psVar3;
  int iVar4;
  T_object *poVar5;
  uint uVar6;
  T_person *person;
  ushort *puVar7;
  uint uVar8;
  undefined4 local_c;
  T_position local_8;

  person = (T_person *)0x0;
  if (object == (T_object *)0x0) {
    if (location != 0) {
      leave_building((T_object *)location);
    }
  }
  else if ('\0' < (char)object->field_0xa6) {
    if (location == 0) {
      iVar4 = 0;
      psVar3 = (short *)&object->field_0x86;
      do {
        if (*psVar3 != 0) break;
        psVar3 = psVar3 + 1;
        iVar4 = iVar4 + 1;
      } while (iVar4 < 6);
    }
    else {
      iVar4 = 0;
      psVar3 = (short *)&object->field_0x86;
      do {
        if ((int)*psVar3 == (uint)*(ushort *)(location + 0x24)) break;
        psVar3 = psVar3 + 1;
        iVar4 = iVar4 + 1;
      } while (iVar4 < 6);
    }
    puVar7 = (ushort *)&object->field_0x86;
    if (iVar4 < 6) {
      person = (T_person *)object_by_id[*(short *)(&object->field_0x86 + iVar4 * 2)];
      object->field_0xa6 = object->field_0xa6 + -1;
      *(short *)(&object->field_0x86 + iVar4 * 2) = 0;
      *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xfffb;
      set_person_occupancy(person,'\x01');
      if (object->model == 4) {
        game_state.tower_coverage_dirty =
             game_state.tower_coverage_dirty | '\x01' << (object->tribe & 0x1fU);
      }
      if ((unit_type_array_building[object->model].flags & 1) != 0) {
        object->flags3 = object->flags3 & 0xffffefff;
        *(undefined2 *)&object->field_0x9a = 0;
        iVar4 = training_occupant_weight((T_building *)object);
        if (iVar4 == 0) {
          iVar4 = 0;
          *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xff7f;
          if (unit_type_array_building[object->model].slots != 0) {
            do {
              poVar5 = (T_object *)0x0;
              if (((*puVar7 != 0) && (poVar1 = object_by_id[*puVar7], (poVar1->flags2 & 1) == 0)) &&
                 (poVar1->class != 0)) {
                poVar5 = poVar1;
              }
              if ((poVar5 != (T_object *)0x0) && (poVar5->tribe == object->tribe)) {
                *(ushort *)&poVar5->field_0x76 = *(ushort *)&poVar5->field_0x76 & 0xfffb;
              }
              puVar7 = puVar7 + 1;
              iVar4 = iVar4 + 1;
            } while (iVar4 < (int)(uint)unit_type_array_building[object->model].slots);
          }
        }
        else {
          object->field_0x9c = object->field_0x9c | 0x80;
          reprice_training((T_building *)object);
          local_8.x = 0;
          local_8.y = 0;
          if (unit_type_array_building[object->model].slots != 0) {
            do {
              iVar4 = live_object(*puVar7);
              if ((iVar4 != 0) && (*(sbyte *)(iVar4 + 0x2f) == object->tribe)) {
                *(byte *)(iVar4 + 0x76) = *(byte *)(iVar4 + 0x76) | 4;
              }
              puVar7 = puVar7 + 1;
              PART(local_8,0,4) = PART(local_8,0,4) + 1;
            } while ((int)PART(local_8,0,4) < (int)(uint)unit_type_array_building[object->model].slots);
          }
        }
      }
      update_occupancy_smoke((T_building *)object);
      if (object->class == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point((T_building *)object,(short *)&local_c);
      }
      local_8.x = (ushort)local_c;
      local_8.y = PART(local_c,2,2);
      local_8.height = 0;
      move_by_angle(&local_8,object->angle + 0x200 & 0x7ff,0x200);
      local_c = CONCAT22(local_8.y,local_8.x);
      person->anchor_x = local_8.x;
      person->anchor_y = local_8.y;
      person->anchor_x = (local_8.x & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      uVar8 = (uint)(ushort)(local_8.x - person->x);
      uVar6 = (uint)(ushort)(local_8.y - person->y);
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      if (0x7fff < uVar6) {
        uVar6 = uVar6 - 0x10000;
      }
      uVar2 = calc_angle(uVar8,-uVar6);
      uVar2 = uVar2 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar2;
      }
      person->heading = uVar2;
      if ((person->flags2 & 0x8000) != 0) {
        uVar2 = uVar2 + 0x400 & 0x7ff;
      }
      person->angle = uVar2;
      person->flags2 = person->flags2 | 0x10;
      object->field_0xab = 0xc;
      *(ushort *)&object->field_0x9c = *(ushort *)&object->field_0x9c & 0xfbff;
      if ((unit_type_array_building[object->model].flags & 0x20) != 0) {
        *(uint *)&object->field_0x7e = game_state.turn;
        return (T_object *)person;
      }
    }
  }
  return (T_object *)person;
}
