#include "../original.h"

// 00404c80
/* WARNING: Type propagation algorithm not settling */
/* Count down to the next birth and create the new Brave */

void step_hut_birth(T_building *building)

{
  byte *pbVar1;
  sbyte sVar2;
  char cVar3;
  short sVar4;
  int iVar5;
  T_object *poVar6;
  int iVar7;
  T_object *poVar8;
  undefined4 local_14;
  undefined4 local_10;
  undefined2 local_c;
  T_position local_8;

  cVar3 = '\0';
  if ((unit_type_array_building[building->model].flags & 0x400) != 0) {
    if ((building->counter & 3) == 0) {
      cVar3 = birth_allowed(building->tribe,0);
      if (cVar3 == '\0') {
        building->progress = 0;
      }
      else {
        iVar7 = birth_work_needed(building->tribe,building->model);
        iVar5 = (building->inside + 1) * 0x200;
        sVar4 = (short)(iVar5 + (iVar5 >> 0x1f & 0xffU) >> 8) + building->progress;
        building->progress = sVar4;
        if (iVar7 <= sVar4) {
          pbVar1 = (byte *)((int)&building->building_flags + 1);
          *pbVar1 = *pbVar1 | 0x40;
          building->progress = (short)iVar7;
        }
      }
    }
    if ((building->building_flags & 0x4000) != 0) {
      building->building_flags = building->building_flags & 0xbfff;
      if (cVar3 == '\0') {
        building->progress = 0;
      }
      else {
        building->progress = 0;
        sVar2 = objs0_mem[(short)building->sprite].shapes
                [(short)((int)((int)(short)building->angle +
                              ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
        local_8.x = building->anchor_x + (ushort)shapes[sVar2].origin_x * -0x100 +
                    shapes[sVar2].inside_x * 0x40;
        local_8.y = building->anchor_y + (ushort)shapes[sVar2].origin_y * -0x100 +
                    shapes[sVar2].inside_y * 0x40;
        local_14 = CONCAT22(local_8.y,local_8.x);
        local_8.height = 0;
        *(int *)creation_args_top = (int)(short)local_8.x;
        *(int *)&creation_args_top->field_0x4 = (int)(short)local_8.y;
        creation_args_top->unit_ptr = (T_object *)(int)(short)building->angle;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        poVar6 = create_object(1,2,building->tribe,&local_8);
        if (poVar6 != (T_object *)0x0) {
          if (building->tribe == player_tribe) {
            play_sound(poVar6,0x28,0);
          }
          poVar8 = wild_people;
          if ((wild_people != (T_object *)0x0) && (pbVar1 = &wild_people->state, *pbVar1 != 0x20)) {
            iVar7 = wild_person_protected(wild_people);
            if ((iVar7 == 0) && ((poVar8->flags2 & 0x100000) == 0)) {
              poVar8->field_0x7d = *pbVar1;
              empty_unit_function(poVar8);
              *pbVar1 = 3;
              init_object_state(poVar8);
            }
          }
          sVar2 = objs0_mem[(short)building->sprite].shapes
                  [(short)((int)((int)(short)building->angle +
                                ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
          local_8.x = building->anchor_x + (ushort)shapes[sVar2].origin_x * -0x100 +
                      shapes[sVar2].outside_x * 0x40;
          local_8.height = 0;
          local_8.y = building->anchor_y + (ushort)shapes[sVar2].origin_y * -0x100 +
                      shapes[sVar2].outside_y * 0x40;
          local_14 = CONCAT22(local_8.y,local_8.x);
          poVar8 = create_object(7,0x3c,building->tribe,&local_8);
          if (poVar8 != (T_object *)0x0) {
            *(undefined2 *)&poVar8->field_0x6c = 0x10;
            set_object_model(&poVar8->sprite,0x29,0x5a1);
          }
          if (building->class == 9) {
            building_plan_outside_point();
          }
          else {
            building_outside_point(building,(short *)&local_14);
          }
          PART(local_10,0,2) = (undefined2)local_14;
          PART(local_10,2,2) = PART(local_14,2,2);
          local_c = 0;
          move_by_angle((T_position *)&local_10,building->angle + 0x200 & 0x7ff,0x200);
          local_14 = CONCAT22(PART(local_10,2,2),(undefined2)local_10);
          local_10 = local_14;
          iVar7 = cell_at_point(&local_10);
          if ((*(byte *)(iVar7 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[*(ushort *)(iVar7 + 8) & 0x3ff],(short *)&local_10);
          }
          *(undefined4 *)&poVar6->field_0x68 = local_10;
          center_in_cell(&poVar6->field_0x68);
          poVar6->field_0x82 = poVar6->field_0x82 & 0xf0;
          poVar6->field_0x82 = 0;
          return;
        }
      }
    }
  }
  return;
}
