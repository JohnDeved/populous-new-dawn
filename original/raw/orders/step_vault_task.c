#include "../original.h"

// 0043c7a0
/* All phases of praying at a Vault of Knowledge */

char step_vault_task(T_person *person)

{
  T_building *pbVar1;
  T_object *poVar2;
  bool bVar3;
  short sVar4;
  uint uVar5;
  int iVar6;
  T_object *poVar7;
  uint uVar8;
  char cVar9;
  T_building *building;
  ushort anim_index_1;
  ushort anim_index_2;
  undefined2 local_12;
  struct __attribute__((packed)) { undefined4 local_10; undefined4 local_c; T_position local_8; char tail[2]; } frame_10;

  cVar9 = '\0';
  if (person->substate == 0) {
    person->substate = 1;
    person->work_target = person->target;
  }
  building = (T_building *)0x0;
  if (((person->work_target != 0) &&
      (pbVar1 = (T_building *)object_by_id[person->work_target], (pbVar1->flags2 & 1) == 0)) &&
     (pbVar1->class != 0)) {
    building = pbVar1;
  }
  if (building == (T_building *)0x0) goto LAB_0043cf6f;
  if (person->substate == 1) {
    if ((person->flags2 & 0x40000000) != 0) {
      uVar5 = person->flags2 & 0xbfffffff;
      person->flags2 = uVar5;
      person->flags2 = uVar5 | 0x200000;
      building_outside_point(building,(short *)&frame_10.local_c);
      set_planned_person_destination(person,&frame_10.local_c);
      start_walking(person);
      frame_10.local_10 = frame_10.local_c;
      local_12 = CONCAT11((char)(frame_10.local_c >> 0x18),(char)(frame_10.local_c >> 8));
      uVar5 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar5 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar5 * 2] & 0x3ff],
                   (short *)&frame_10.local_10);
      }
      person->anchor_x = (undefined2)frame_10.local_10;
      person->anchor_y = PART(frame_10.local_10,2,2);
      person->anchor_x = ((ushort)frame_10.local_10 & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      iVar6 = vault_trigger((T_object *)building);
      if (iVar6 != 0) {
        building->progress = *(short *)(iVar6 + 0x24);
      }
      frame_10.local_10 = frame_10.local_10 & 0xffffff00;
      poVar7 = building_at_person((T_object *)person,'\x12');
      if (poVar7 == (T_object *)0x0) {
        if (iVar6 == 0) {
          cVar9 = '\x01';
        }
      }
      else if (iVar6 == 0) {
        frame_10.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v,7);
      }
      else if (*(int *)(iVar6 + 0x9a) <= *(int *)(iVar6 + 0x96)) {
        frame_10.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v,4);
      }
      if ((byte)frame_10.local_10 != 0) {
        person->substate = (byte)frame_10.local_10;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    if (person->substate == 1) {
      uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar8 = (int)uVar5 >> 0x1f;
      if ((0xb < (int)((uVar5 ^ uVar8) - uVar8)) ||
         (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
         bVar3 = true, 0xb < (int)((uVar5 ^ uVar8) - uVar8))) {
        bVar3 = false;
      }
      if (bVar3) {
        if ((building->morph_to == 0) || (building->morph_to != 0x99)) {
          person->substate = 2;
        }
        else {
          person->substate = 4;
        }
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
  }
  if ((person->substate < 4) || (8 < person->substate)) {
    uVar5 = person->flags4 & 0xffffff7f;
    person->flags4 = uVar5;
    person->flags2 = person->flags2 & 0xfffeffff;
    person->flags4 = uVar5 | 0x100;
  }
  else {
    person->flags4 = person->flags4 | 0x80;
    mark_person_selected(person,0,0);
    person->flags2 = person->flags2 | 0x10000;
    person->flags4 = person->flags4 & 0xfffffeff;
  }
  switch(person->substate) {
  case 1:
  case 2:
  case 8:
  case 9:
    if ((building->morph_to != 0) && (building->morph_to == 0x99)) {
      anim_index_2 = 0x9b;
      anim_index_1 = 0x99;
LAB_0043ca36:
      start_model_morph((T_object *)building,0x98,anim_index_1,anim_index_2,0x28);
    }
    break;
  default:
    if ((building->morph_to != 0) && (building->morph_to == 0x9b)) {
      anim_index_2 = 0x99;
      anim_index_1 = 0x9b;
      goto LAB_0043ca36;
    }
  }
  if (cVar9 != '\0') goto LAB_0043cf79;
  switch(person->substate) {
  case 2:
  case 3:
  case 4:
  case 5:
    poVar7 = (T_object *)0x0;
    if (((building->progress != 0) &&
        (poVar2 = object_by_id[(ushort)building->progress], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar7 = poVar2;
    }
    if (poVar7 == (T_object *)0x0) {
LAB_0043cf6f:
      cVar9 = '\x01';
    }
    else {
      switch(person->substate) {
      case 2:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          person->speed = 0;
          face_building_inside((T_object *)person,building);
        }
        set_person_animation(person,person_animation_rows[person->model + 0x1b]);
        uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar8 = (int)uVar5 >> 0x1f;
        if ((0xb < (int)((uVar5 ^ uVar8) - uVar8)) ||
           (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
           bVar3 = true, 0xb < (int)((uVar5 ^ uVar8) - uVar8))) {
          bVar3 = false;
        }
        if (bVar3) {
          if (*(int *)&poVar7->field_0x9a <= *(int *)&poVar7->field_0x96) {
            person->substate = 3;
            person->flags2 = person->flags2 | 0x40000000;
          }
        }
        else {
          person->substate = 1;
          person->flags2 = person->flags2 | 0x40000000;
        }
        break;
      case 3:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          person->timer = 0x28;
          play_sound(building,0x9f,0);
          start_model_morph((T_object *)building,0x98,0x9a,0x99,0x28);
        }
        sVar4 = person->timer + -1;
        person->timer = sVar4;
        if (sVar4 < 1) {
          person->substate = 4;
          person->flags2 = person->flags2 | 0x40000000;
          set_object_model(&building->sprite,
                           (byte)*(undefined2 *)&unit_type_array_building[building->model].draw_type
                           ,0x99);
        }
        break;
      case 4:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          building_inside_point(building,(short *)&frame_10.local_c);
          uVar5 = person->flags4 & 0xfffefff8;
          person->flags4 = uVar5;
          person->flags4 = uVar5 | 2;
          set_direct_person_destination(person,&frame_10.local_c);
          start_walking(person);
        }
        uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar8 = (int)uVar5 >> 0x1f;
        if ((0xb < (int)((uVar5 ^ uVar8) - uVar8)) ||
           (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
           bVar3 = true, 0xb < (int)((uVar5 ^ uVar8) - uVar8))) {
          bVar3 = false;
        }
        if (bVar3) {
          person->substate = 5;
          person->flags2 = person->flags2 | 0x40000000;
        }
        break;
      case 5:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          person->timer = 0x18;
        }
        sVar4 = person->timer + -1;
        person->timer = sVar4;
        if (sVar4 < 1) {
          frame_10.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v,(char)(building->x >> 8)) & 0xfffffffe;
          frame_10.local_10 = CONCAT22(PART(frame_10.local_10,2,2),CONCAT11((char)(building->y >> 8),(byte)frame_10.local_10)) &
                     0xfffffeff;
          force_trigger((ushort)frame_10.local_10);
          person->substate = 6;
          person->flags2 = person->flags2 | 0x40000000;
        }
      }
    }
    break;
  case 6:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      person->timer = 0x18;
    }
    sVar4 = person->timer + -1;
    person->timer = sVar4;
    if (sVar4 < 1) {
      person->substate = 7;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 7:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      building_outside_point(building,(short *)&frame_10.local_c);
      person->flags4 = person->flags4 & 0xfffefff8;
      set_direct_person_destination(person,&frame_10.local_c);
      start_walking(person);
    }
    uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar8 = (int)uVar5 >> 0x1f;
    if ((0xb < (int)((uVar5 ^ uVar8) - uVar8)) ||
       (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
       bVar3 = true, 0xb < (int)((uVar5 ^ uVar8) - uVar8))) {
      bVar3 = false;
    }
    if (bVar3) {
      person->substate = 8;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 8:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      stop_person_movement(person);
      face_building_inside((T_object *)person,building);
      person->timer = 0x28;
      play_sound(building,0x9f,0);
      building->flags2 = building->flags2 & 0xffefffff;
      empty_unit_function(building);
      building->state = 5;
      init_object_state((T_object *)building);
      start_model_morph((T_object *)building,0x98,0x99,0x9b,0x28);
      building->phase_timer = 0x28;
    }
    sVar4 = person->timer + -1;
    person->timer = sVar4;
    if (sVar4 < 1) {
      person->substate = 9;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 9:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      start_walking(person);
      building_outside_point(building,(short *)&frame_10.local_c);
      frame_10.local_8.height = 0;
      frame_10.local_8.x = (ushort)frame_10.local_c;
      frame_10.local_8.y = PART(frame_10.local_c,2,2);
      move_by_angle(&frame_10.local_8,building->angle + 0x400 & 0x7ff,0x400);
      frame_10.local_c = CONCAT22(frame_10.local_8.y,frame_10.local_8.x);
      frame_10.local_10 = frame_10.local_c;
      local_12 = CONCAT11((char)(frame_10.local_8.y >> 8),(char)(frame_10.local_8.x >> 8));
      uVar5 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar5 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar5 * 2] & 0x3ff],
                   (short *)&frame_10.local_10);
      }
      person->anchor_x = (undefined2)frame_10.local_10;
      person->anchor_y = PART(frame_10.local_10,2,2);
      person->anchor_x = ((ushort)frame_10.local_10 & 0xfe00) + 0x100;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      set_direct_person_destination(person,&frame_10.local_c);
    }
    uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar8 = (int)uVar5 >> 0x1f;
    if ((0xb < (int)((uVar5 ^ uVar8) - uVar8)) ||
       (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
       bVar3 = true, 0xb < (int)((uVar5 ^ uVar8) - uVar8))) {
      bVar3 = false;
    }
    if (bVar3) goto LAB_0043cf6f;
  }
  if (cVar9 == '\0') {
    return '\0';
  }
LAB_0043cf79:
  uVar5 = person->flags4 & 0xffffff7f;
  person->flags4 = uVar5;
  person->flags2 = person->flags2 & 0xfffeffff;
  person->flags4 = uVar5 | 0x100;
  if (building != (T_building *)0x0) {
    iVar6 = vault_trigger((T_object *)building);
    if (((iVar6 == 0) && (building->state != 5)) && (building->state != 3)) {
      building->flags2 = building->flags2 & 0xffefffff;
      empty_unit_function(building);
      building->state = 5;
      init_object_state((T_object *)building);
    }
    if (building->sprite != 0x9b) {
      start_model_morph((T_object *)building,0x98,0x99,0x9b,0x28);
    }
  }
  return cVar9;
}
