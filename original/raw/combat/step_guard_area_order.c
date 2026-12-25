#include "../original.h"

// 00519f10
/* WARNING: Removing unreachable block (ram,0x0051a0b4) */
/* WARNING: Removing unreachable block (ram,0x0051a0be) */
/* Order 11: attack enemies in the area, else stand in the guard circle; attack again when the post
   reports enemies */

uint step_guard_area_order(T_person *person,int param_2)

{
  byte *pbVar1;
  T_object *poVar2;
  byte bVar3;
  char cVar4;
  short sVar5;
  ushort uVar6;
  T_object *poVar7;
  uint uVar8;
  int iVar9;
  uint uVar10;

  uVar6 = person->assignment;
  person->assignment = uVar6 | 8;
  if (person->order_aux == 0) {
    if ((uVar6 & 0x100) != 0) {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
      person->assignment = uVar6 & 0xfeff | 8;
    }
    uVar10 = step_attack_order(person,(char *)param_2);
    if ((char)uVar10 == '\0') goto LAB_0051a287;
LAB_0051a27c:
    person->order_aux = 1;
  }
  else {
    person->assignment = uVar6 & 0xfff7;
    if (*(short *)(param_2 + 4) == 0) {
      *(uint *)creation_args_top = (uint)*(ushort *)(param_2 + 6);
      *(uint *)&creation_args_top->field_0x4 = (uint)*(byte *)(param_2 + 8);
      creation_args_top->unit_ptr = (T_object *)(uint)*(byte *)(param_2 + 9);
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      poVar7 = create_object(10,10,person->tribe,(T_position *)&person->x);
      if (poVar7 != (T_object *)0x0) {
        *(ushort *)(param_2 + 4) = poVar7->id;
      }
    }
    poVar7 = (T_object *)0x0;
    if (((*(ushort *)(param_2 + 4) != 0) &&
        (poVar2 = object_by_id[*(ushort *)(param_2 + 4)], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar7 = poVar2;
    }
    if (poVar7 == (T_object *)0x0) {
      uVar10 = stop_person_movement(person);
      goto LAB_0051a27c;
    }
    if ((poVar7->draw_stage != 0) && ((person->model != 6 || (person->disguise == 0)))) {
      person->order_aux = 0;
      pbVar1 = (byte *)((int)&person->assignment + 1);
      *pbVar1 = *pbVar1 | 1;
    }
    uVar10 = (uint)person->order_aux;
    if (uVar10 != 1) {
      if (uVar10 == 2) {
        if ((person->assignment & 0x100) != 0) {
          person->assignment = person->assignment & 0xfeff;
          stop_person_movement(person);
          uVar10 = (uint)(ushort)(poVar7->x - person->x);
          uVar8 = (uint)(ushort)(poVar7->y - person->y);
          if (0x7fff < uVar10) {
            uVar10 = uVar10 - 0x10000;
          }
          if (0x7fff < uVar8) {
            uVar8 = uVar8 - 0x10000;
          }
          sVar5 = calc_angle(uVar10,-uVar8);
          uVar6 = sVar5 - 0x200U & 0x7ff;
          if ((person->flags2 & 0x80) != 0) {
            person->turn_x = uVar6;
          }
          person->heading = uVar6;
          if ((person->flags2 & 0x8000) != 0) {
            uVar6 = uVar6 + 0x400 & 0x7ff;
          }
          person->angle = uVar6;
        }
        if ((person->counter & 0xf) == 0) {
          cVar4 = poVar7->field_0x76;
          iVar9 = calc_distance_toroidal((short *)&person->x,(short *)&poVar7->x);
          if ((cVar4 + 2) * 0x100 < iVar9) {
            set_planned_person_destination(person,&poVar7->x);
            person->order_aux = 1;
            pbVar1 = (byte *)((int)&person->assignment + 1);
            *pbVar1 = *pbVar1 | 1;
          }
        }
        uVar10 = points_within_box(&person->x,6,&person->goal_x,6);
        cVar4 = (char)uVar10;
      }
      else {
        if (uVar10 != 3) goto LAB_0051a287;
        if ((person->assignment & 0x100) != 0) {
          person->assignment = person->assignment & 0xfeff;
          if (person->cargo == 0) {
            bVar3 = *(byte *)(person_animation_rows + person->model + 0x3f);
            set_person_animation(person,(ushort)bVar3);
            person->frame = 0;
            person->frame_time = (short)draw_types[person->draw_type].frame_count;
          }
          else {
            bVar3 = *(byte *)(person_animation_rows + person->model + 0x24);
            set_person_animation(person,(ushort)bVar3);
          }
          *(byte *)&person->assignment = (byte)person->assignment | 0x80;
          person->order_phase =
               vstart_related[(short)person_animations[(uint)bVar3 * 2]].frame_count *
               (draw_types[person->draw_type].step + 1);
        }
        bVar3 = person->order_phase - 1;
        person->order_phase = bVar3;
        if ((char)bVar3 < '\x01') {
          person->order_aux = 2;
          pbVar1 = (byte *)((int)&person->assignment + 1);
          *pbVar1 = *pbVar1 | 1;
        }
        uVar10 = points_within_box(&person->x,6,&person->goal_x,6);
        cVar4 = (char)uVar10;
      }
      if (cVar4 != '\0') goto LAB_0051a287;
      goto LAB_0051a27c;
    }
    if ((person->assignment & 0x100) != 0) {
      person->assignment = person->assignment & 0xfeff;
      start_walking(person);
    }
    uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar10 = (int)uVar8 >> 0x1f;
    uVar10 = (uVar8 ^ uVar10) - uVar10;
    if ((0xb < (int)uVar10) ||
       (uVar10 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar10 >> 0x1f,
       iVar9 = (uVar10 ^ uVar8) - uVar8, uVar10 = CONCAT31((int3)((uint)iVar9 >> 8),1), 0xb < iVar9)
       ) {
      uVar10 = uVar10 & 0xffffff00;
    }
    if ((char)uVar10 == '\0') goto LAB_0051a287;
    person->order_aux = 2;
    person->speed = 0;
  }
  pbVar1 = (byte *)((int)&person->assignment + 1);
  *pbVar1 = *pbVar1 | 1;
LAB_0051a287:
  if (person->counter == 0) {
    uVar10 = refresh_guard_post(param_2);
  }
  return uVar10 & 0xffffff00;
}
