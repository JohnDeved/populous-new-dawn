#include "../original.h"

// 00495d70
/* Builder task 3: chop, burn or carry away scenery that is in the way. */

undefined1 step_builder_clear_scenery(T_person *person)

{
  T_object *poVar1;
  char cVar2;
  bool bVar3;
  short sVar4;
  uint uVar5;
  T_object *poVar6;
  int iVar7;
  uint uVar8;
  byte bVar9;
  T_object **ppoVar10;
  struct __attribute__((packed)) { int local_324; T_object * local_320[200]; } frame_324;

  bVar9 = 0;
  uVar5 = person->flags2;
  person->flags2 = uVar5 & 0xffff7fff;
  if ((uVar5 & 0x40000000) != 0) {
    person->animation_mode = 4;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->flags2 = uVar5 & 0xbfff7fff;
    person->order_phase = 0;
  }
  switch(person->animation_mode) {
  case 1:
    cVar2 = approach_building_site(person,0x38);
    if (cVar2 == '\0') {
      return 0;
    }
    drop_carried_timber(person,'\0');
    person->animation_mode = 4;
    break;
  default:
    goto sw_00495dcf_caseD_2;
  case 4:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x10;
      person->target = 0;
    }
    cVar2 = step_person_wait(person);
    if (cVar2 == '\0') {
      return 0;
    }
    person->animation_mode = 10;
    break;
  case 10:
    if ((person->counter & 7) != 0) {
      return 0;
    }
    poVar6 = object_by_id[person->work_target];
    footprint_cells(CONCAT22((short)((uint)poVar6 >> 0x10),(ushort)(byte)poVar6->field_0x9b),
                    *(undefined2 *)&poVar6->field_0x68,frame_324.local_320,&frame_324.local_324);
    iVar7 = 0;
    bVar3 = false;
    if (0 < frame_324.local_324) {
      ppoVar10 = frame_324.local_320;
      do {
        if (bVar3) goto LAB_00495edb;
        for (frame_324.local_320[0] = object_by_id[*(short *)((int)&(*ppoVar10)->next + 2)];
            frame_324.local_320[0] != (T_object *)0x0; frame_324.local_320[0] = object_by_id[frame_324.local_320[0]->cell_next]) {
          if (((frame_324.local_320[0]->class == 5) &&
              ((unit_type_array_scenery[frame_324.local_320[0]->model].flags & 0x40) != 0)) &&
             ((*(byte *)((int)person->orders + 5) & 4) == 0)) {
            bVar3 = true;
            break;
          }
        }
        ppoVar10 = ppoVar10 + 2;
        iVar7 = iVar7 + 1;
      } while (iVar7 < frame_324.local_324);
    }
    if (!bVar3) {
      return 2;
    }
LAB_00495edb:
    person->animation_mode = 0xb;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->target = frame_324.local_320[0]->id;
    return 0;
  case 0xb:
    cVar2 = approach_timber(person);
    if (cVar2 == '\x01') {
      bVar9 = 0x15;
    }
    else if (cVar2 == '\x02') {
      bVar9 = 4;
    }
    goto joined_r0x004961a5;
  case 0xd:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 5;
    }
    cVar2 = step_walk_backwards(person);
    if (cVar2 == '\0') {
      return 0;
    }
    person->animation_mode = 4;
    break;
  case 0x14:
    cVar2 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
    if (cVar2 == '\0') {
      bVar9 = 10;
    }
    else {
      poVar6 = (T_object *)0x0;
      if (((person->target != 0) &&
          (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar6 = poVar1;
      }
      if (poVar6 == (T_object *)0x0) {
        bVar9 = 4;
      }
      else {
        ignite_scenery(poVar6,'\0',0);
        bVar9 = 0xd;
      }
    }
    person->animation_mode = bVar9;
    break;
  case 0x15:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 6;
    }
    poVar6 = (T_object *)0x0;
    if (((person->target != 0) && (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0)
        ) && (poVar1->class != 0)) {
      poVar6 = poVar1;
    }
    if (poVar6 == (T_object *)0x0) {
      person->animation_mode = 4;
      person->assignment = person->assignment | 0x10;
      return 0;
    }
    cVar2 = step_person_wait_still(person);
    if (cVar2 == '\0') {
      return 0;
    }
    if ((unit_type_array_scenery[poVar6->model].flags & 0x80) == 0) {
      if ((unit_type_array_scenery[poVar6->model].flags & 0x10) == 0) {
        if (poVar6->model != 0xb) {
          return 0;
        }
        person->animation_mode = 0x1d;
      }
      else {
        person->animation_mode = 0x33;
      }
    }
    else {
      person->animation_mode = 0x14;
    }
    break;
  case 0x1d:
    cVar2 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
    if (cVar2 == '\0') {
      bVar9 = 10;
    }
    else {
      poVar6 = (T_object *)0x0;
      if (((person->target != 0) &&
          (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar6 = poVar1;
      }
      if (poVar6 == (T_object *)0x0) {
        bVar9 = 4;
      }
      else {
        if (person->cargo < (short)person_types[person->model].wood) {
          timber_transfer((int)poVar6,(T_object *)person,(int)(short)person_types[person->model].wood)
          ;
        }
        bVar9 = 1;
      }
    }
    person->animation_mode = bVar9;
    break;
  case 0x33:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      start_work_pose(person);
      play_sound(person,1,0x10);
      person->timer = (ushort)(byte)person_types[person->model].field_0x1d;
    }
    uVar5 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar8 = (int)uVar5 >> 0x1f;
    if ((0x6f < (int)((uVar5 ^ uVar8) - uVar8)) ||
       (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar8 = (int)uVar5 >> 0x1f,
       bVar3 = true, 0x6f < (int)((uVar5 ^ uVar8) - uVar8))) {
      bVar3 = false;
    }
    if (bVar3) {
      poVar6 = (T_object *)0x0;
      if (((person->target != 0) &&
          (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar6 = poVar1;
      }
      if (poVar6 == (T_object *)0x0) {
        bVar9 = 4;
      }
      else if (person->cargo < (short)person_types[person->model].wood) {
        sVar4 = person->timer + -1;
        person->timer = sVar4;
        if (sVar4 == 0) {
          bVar9 = 1;
          timber_transfer((int)poVar6,(T_object *)person,(int)(short)person_types[person->model].wood)
          ;
        }
      }
      else {
        bVar9 = 1;
      }
    }
    else {
      bVar9 = 10;
    }
joined_r0x004961a5:
    if (bVar9 == 0) {
      return 0;
    }
    person->animation_mode = bVar9;
  }
  *(byte *)&person->assignment = (byte)person->assignment | 0x10;
sw_00495dcf_caseD_2:
  return 0;
}
