#include "../original.h"

// 004ef180
/* Remove an object with the cleanup of its class */

uint32_t delete_object(T_person *param_1)

{
  char cVar1;
  byte bVar2;
  T_object *poVar3;
  sbyte sVar4;
  ushort uVar5;
  int iVar6;
  T_object *poVar7;
  ushort local_4 [2];

  switch(param_1->class) {
  case 0:
    return;
  case 1:
    remove_person(param_1);
    return;
  case 2:
    destroy_building((T_building *)param_1);
    return;
  case 3:
    remove_creature((T_object *)param_1);
    return;
  case 4:
    find_vehicle_exit((T_object *)param_1,local_4);
    cVar1 = *(char *)((int)&param_1->fight + 1);
    while (cVar1 != '\0') {
      launch_vehicle_person(param_1,0,local_4);
      cVar1 = *(char *)((int)&param_1->fight + 1);
    }
    if ((param_1->flags2 & 0x20000) != 0) {
      remove_object_from_cell((T_object *)param_1);
    }
    param_1->class = 0;
    param_1->flags2 = param_1->flags2 | 1;
    unlink_object((T_object *)param_1);
    param_1->counter = 3;
    remove_object_light((T_object *)param_1);
    return;
  case 5:
    remove_scenery(param_1);
    return;
  case 6:
    break;
  case 7:
    switch(param_1->model) {
    case 3:
    case 0x33:
    case 0x3d:
    case 0x41:
    case 0x4a:
    case 0x4b:
      if ((first_secondary_object <= param_1) && (param_1 <= unit_array_ptr_end_2)) {
        if ((param_1->flags2 & 0x20000) != 0) {
          remove_object_from_cell((T_object *)param_1);
        }
        secondary_object_count = secondary_object_count + -1;
        param_1->class = 0;
        free_secondary_record(param_1);
        remove_object_light((T_object *)param_1);
        return;
      }
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    default:
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    case 0xb:
      remove_spark_sphere(param_1);
      return;
    case 0x12:
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    case 0x15:
      remove_swarm(param_1);
      return;
    case 0x1b:
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    case 0x20:
      if ((param_1->sprite == 0x21) || (param_1->sprite == 0x551)) {
        pal0_mem_2_size = 0x10;
        level_flags_1 = level_flags_1 | 8;
      }
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    case 0x4f:
      goto sw_004ef474_caseD_4f;
    }
  default:
    if ((param_1->flags2 & 0x20000) != 0) {
      remove_object_from_cell((T_object *)param_1);
    }
    param_1->class = 0;
    param_1->flags2 = param_1->flags2 | 1;
    unlink_object((T_object *)param_1);
    param_1->counter = 3;
    remove_object_light((T_object *)param_1);
    return;
  case 9:
    remove_building_plan((T_building *)param_1);
    return;
  case 10:
    switch(param_1->model) {
    case 2:
      remove_beacon((T_object *)param_1);
      return;
    case 3:
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      secondary_object_count = secondary_object_count + -1;
      param_1->class = 0;
      free_secondary_record(param_1);
      remove_object_light((T_object *)param_1);
      return;
    default:
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      break;
    case 8:
      end_fight(param_1);
      return;
    case 0x10:
      free_guard_post((T_object *)param_1);
      return;
    }
    param_1->class = 0;
    param_1->flags2 = param_1->flags2 | 1;
    unlink_object((T_object *)param_1);
    param_1->counter = 3;
    remove_object_light((T_object *)param_1);
    return;
  }
  bVar2 = param_1->model;
  poVar7 = objects_active;
  if (bVar2 != 2) {
    if (bVar2 == 6) {
      if (interface_state != '\x03') {
        while (iVar6 = find_stone_head_in_cell((T_object *)param_1,0), iVar6 != 0) {
          remove_scenery(iVar6);
        }
      }
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    }
    if (bVar2 != 10) {
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    }
    poVar7 = (T_object *)0x0;
    if (((param_1->cargo != 0) &&
        (poVar3 = object_by_id[(ushort)param_1->cargo], (poVar3->flags2 & 1) == 0)) &&
       (poVar3->class != 0)) {
      poVar7 = poVar3;
    }
    if (poVar7 != (T_object *)0x0) {
      if ((poVar7->flags2 & 0x20000) != 0) {
        remove_object_from_cell(poVar7);
      }
      poVar7->class = 0;
      poVar7->flags2 = poVar7->flags2 | 1;
      unlink_object(poVar7);
      poVar7->counter = 3;
      remove_object_light(poVar7);
    }
    if ((param_1->flags2 & 0x20000) != 0) {
      remove_object_from_cell((T_object *)param_1);
    }
    param_1->class = 0;
    param_1->flags2 = param_1->flags2 | 1;
    unlink_object((T_object *)param_1);
    param_1->counter = 3;
    remove_object_light((T_object *)param_1);
    return;
  }
  do {
    if (poVar7 == (T_object *)0x0) {
LAB_004ef2fb:
      poVar7 = (T_object *)0x0;
      if (((param_1->cargo != 0) &&
          (poVar3 = object_by_id[(ushort)param_1->cargo], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar7 = poVar3;
      }
      if (poVar7 != (T_object *)0x0) {
        if ((poVar7->flags2 & 0x20000) != 0) {
          remove_object_from_cell(poVar7);
        }
        poVar7->class = 0;
        poVar7->flags2 = poVar7->flags2 | 1;
        unlink_object(poVar7);
        poVar7->counter = 3;
        remove_object_light(poVar7);
      }
      if ((param_1->flags2 & 0x20000) != 0) {
        remove_object_from_cell((T_object *)param_1);
      }
      param_1->class = 0;
      param_1->flags2 = param_1->flags2 | 1;
      unlink_object((T_object *)param_1);
      param_1->counter = 3;
      remove_object_light((T_object *)param_1);
      return;
    }
    if (((poVar7->class == 6) && (poVar7->model == 10)) &&
       ((poVar7->field_0x7a == param_1->water_delay &&
        (PART(iVar6,0,2) = param_1->link, PART(iVar6,2,2) = param_1->assignment,
        *(int *)&poVar7->field_0x74 == iVar6)))) {
      delete_object(poVar7);
      goto LAB_004ef2fb;
    }
    poVar7 = poVar7->next;
  } while( true );
sw_004ef474_caseD_4f:
  param_1->draw_type = 0x28;
  param_1->morph = 0;
  param_1->max_life = 0x10;
  param_1->sprite = 0x559;
  uVar5 = draw_types[0x28].render_flags;
  param_1->render_flags = draw_types[0x28].render_flags;
  sVar4 = draw_types[0x28].palette;
  param_1->render_flags = uVar5 | 0x100;
  param_1->palette = sVar4;
  if (draw_types[0x28].frame_count * 4 <= (int)(uint)(ushort)param_1->frame_time) {
    param_1->frame_time = 0;
  }
  if (draw_types[0x28].restart != 0) {
    param_1->frame_time = 0;
    return;
  }
  return;
}
