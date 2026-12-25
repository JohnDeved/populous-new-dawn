#include "../original.h"

// 004340a0
/* Order 7: walk to a tree or log, harvest and carry */

char step_timber_harvest(T_person *person,int param_2)

{
  byte bVar1;
  ushort uVar2;
  T_object *poVar3;
  T_building *pbVar4;
  bool bVar5;
  bool bVar6;
  short sVar7;
  uint uVar8;
  int iVar9;
  T_object *poVar10;
  T_building *pbVar11;
  uint uVar12;
  ushort *puVar13;
  char local_d;
  ushort local_c [2];
  T_position local_8;

  local_d = '\0';
  if (person->substate == 0) {
    if ((person->flags2 & 0x40000000) == 0) {
      if ((person->counter & 1) != 0) goto LAB_00434122;
    }
    else {
      person->flags2 = person->flags2 & 0xbfffffff;
      start_walking(person);
    }
    uVar8 = (int)*(short *)(param_2 + 6) - (int)(short)person->x;
    uVar12 = (int)uVar8 >> 0x1f;
    if (((int)((uVar8 ^ uVar12) - uVar12) < 0x838) &&
       (uVar8 = (int)*(short *)(param_2 + 8) - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
       (int)((uVar8 ^ uVar12) - uVar12) < 0x838)) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
LAB_00434122:
  if (person->substate == 1) {
    iVar9 = 0;
    bVar1 = *(byte *)(param_2 + 1);
    if ((bVar1 & 4) == 0) {
      if ((bVar1 & 8) != 0) goto LAB_00434149;
    }
    else {
      if ((bVar1 & 8) == 0) {
        iVar9 = 1;
      }
      else {
LAB_00434149:
        if ((bVar1 & 4) != 0) goto LAB_00434160;
        iVar9 = 2;
      }
      iVar9 = search_timber_route(person,(ushort *)(param_2 + 6),0,8,iVar9);
    }
LAB_00434160:
    if ((iVar9 == 0) &&
       (iVar9 = search_timber_route(person,(ushort *)(param_2 + 6),0,8,0), iVar9 == 0)) {
      local_d = '\x01';
      person->target = 0;
    }
    else {
      uVar2 = *(ushort *)(iVar9 + 0x24);
      person->flags2 = person->flags2 | 0x40000000;
      person->target = uVar2;
      person->substate = 2;
    }
  }
  switch(person->substate - 2) {
  case 0:
    poVar10 = (T_object *)0x0;
    if (((person->target != 0) && (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)
        ) && (poVar3->class != 0)) {
      poVar10 = poVar3;
    }
    if (poVar10 == (T_object *)0x0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    else {
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        start_walking(person);
        set_planned_person_destination(person,&poVar10->x);
      }
      if ((person->counter & 1) == 0) {
        uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar12 = (int)uVar8 >> 0x1f;
        if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
           (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
           bVar5 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
          bVar5 = false;
        }
        if (bVar5) {
          person->substate = 3;
          person->flags2 = person->flags2 | 0x40000000;
        }
      }
    }
    break;
  case 1:
    poVar10 = (T_object *)0x0;
    if (((person->target != 0) && (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)
        ) && (poVar3->class != 0)) {
      poVar10 = poVar3;
    }
    if (poVar10 == (T_object *)0x0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      return local_d;
    }
    if ((person->flags2 & 0x40000000) != 0) {
      person->assignment = person->assignment & 0xfff7;
      person->flags2 = person->flags2 & 0xbfffffff;
      start_work_pose(person);
      play_sound(person,1,0x10);
      if (poVar10->model == 0xb) {
        person->timer = 3;
      }
      else {
        person->timer = (ushort)(byte)person_types[person->model].field_0x1d;
      }
    }
    iVar9 = 0;
    sVar7 = person->timer + -1;
    person->timer = sVar7;
    if (0 < sVar7) {
      if (poVar10->model != 0xb) {
        return local_d;
      }
      play_sound(person,10,0);
      return local_d;
    }
    timber_transfer((int)poVar10,(T_object *)person,(int)(short)person_types[person->model].wood);
    bVar5 = false;
    uVar8 = (uint)person->order_cursor;
    puVar13 = person->orders + uVar8 + 1;
    do {
      uVar8 = uVar8 + 1;
      if (7 < (int)uVar8) break;
      if ((*puVar13 != 0) && ((game_state.orders[*puVar13].flags & 1) == 0)) {
        bVar5 = true;
        break;
      }
      iVar9 = iVar9 + 1;
      puVar13 = puVar13 + 1;
    } while (iVar9 < 8);
    if (!bVar5) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
      return local_d;
    }
    goto LAB_004345e4;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      if (*(short *)(param_2 + 4) == 0) {
        local_8.height = 0;
        local_8.x = *(ushort *)(param_2 + 6);
        local_8.y = *(ushort *)(param_2 + 8);
        poVar10 = create_object(10,0x12,person->tribe,&local_8);
        if (poVar10 != (T_object *)0x0) {
          *(ushort *)(param_2 + 4) = poVar10->id;
        }
      }
      poVar10 = (T_object *)0x0;
      if (((*(ushort *)(param_2 + 4) != 0) &&
          (poVar3 = object_by_id[*(ushort *)(param_2 + 4)], (poVar3->flags2 & 1) == 0)) &&
         (poVar3->class != 0)) {
        poVar10 = poVar3;
      }
      if ((poVar10 == (T_object *)0x0) ||
         (pbVar11 = (T_building *)next_timber_recipient(poVar10,person), pbVar11 == (T_building *)0x0))
      {
        local_d = '\x01';
      }
      else {
        person->target = pbVar11->id;
        start_walking(person);
        if (pbVar11->class == 9) {
          building_plan_outside_point();
        }
        else {
          building_outside_point(pbVar11,(short *)local_c);
        }
        set_planned_person_destination(person,local_c);
      }
    }
    pbVar11 = (T_building *)0x0;
    if (local_d == '\0') {
      bVar5 = false;
      if (((person->target != 0) &&
          (pbVar4 = (T_building *)object_by_id[person->target], (pbVar4->flags2 & 1) == 0)) &&
         (pbVar4->class != 0)) {
        pbVar11 = pbVar4;
      }
      if (pbVar11 == (T_building *)0x0) {
        bVar5 = true;
      }
      else {
        if (((person->counter & 0xf) == 0) &&
           (iVar9 = missing_wood(pbVar11,(uint *)0x0,(int *)0x0,(int *)0x0,(byte *)0x0), iVar9 < 1))
        {
          bVar5 = true;
        }
        if ((person->counter & 1) == 0) {
          uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
          uVar12 = (int)uVar8 >> 0x1f;
          if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
             (uVar8 = (int)(short)person->goal_y - (int)(short)person->y,
             uVar12 = (int)uVar8 >> 0x1f, bVar6 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
            bVar6 = false;
          }
          if (bVar6) {
            person->substate = 5;
            person->flags2 = person->flags2 | 0x40000000;
          }
        }
      }
      if (bVar5) {
        poVar10 = (T_object *)0x0;
        if (((*(ushort *)(param_2 + 4) != 0) &&
            (poVar3 = object_by_id[*(ushort *)(param_2 + 4)], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar10 = poVar3;
        }
        if (poVar10 != (T_object *)0x0) {
          poVar10->motion_mode = 1;
        }
        person->substate = 4;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      drop_carried_timber(person,'\0');
      set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      pbVar11 = (T_building *)0x0;
      if (((person->target != 0) &&
          (pbVar4 = (T_building *)object_by_id[person->target], (pbVar4->flags2 & 1) == 0)) &&
         (pbVar4->class != 0)) {
        pbVar11 = pbVar4;
      }
      if (pbVar11 != (T_building *)0x0) {
        point_beyond_door(pbVar11,local_c);
        set_planned_person_destination(person,local_c);
      }
    }
    if ((person->counter & 1) != 0) {
      return local_d;
    }
    uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar12 = (int)uVar8 >> 0x1f;
    if ((0x6f < (int)((uVar8 ^ uVar12) - uVar12)) ||
       (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar12 = (int)uVar8 >> 0x1f,
       bVar5 = true, 0x6f < (int)((uVar8 ^ uVar12) - uVar12))) {
      bVar5 = false;
    }
    if (!bVar5) {
      return local_d;
    }
LAB_004345e4:
    local_d = '\x01';
  }
  return local_d;
}
