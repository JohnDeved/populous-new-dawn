#include "../original.h"

// 00433a10
/* WARNING: Removing unreachable block (ram,0x00433f85) */
/* WARNING: Removing unreachable block (ram,0x00433f8f) */
/* Order 18: the Shaman's opening walk and wave */

char step_start_order(T_person *person,byte *param_2)

{
  ushort *puVar1;
  char cVar2;
  sbyte sVar3;
  undefined2 uVar4;
  T_object *poVar5;
  undefined2 uVar6;
  bool bVar7;
  T_tribe *ptVar8;
  char cVar9;
  short sVar10;
  ushort uVar11;
  int iVar12;
  uint uVar13;
  T_object *poVar14;
  uint uVar15;
  T_person *ppVar16;
  char local_1f;
  ushort local_1e;
  undefined4 local_1c;
  struct __attribute__((packed)) { T_position local_18; char gap_10[2]; undefined4 local_10; char tail[12]; } frame_18;

  sVar3 = person->tribe;
  local_1f = '\0';
  frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
  switch(person->substate) {
  case 0:
    uVar15 = person->flags2;
    if ((uVar15 & 0x40000000) != 0) {
      person->flags2 = uVar15 & 0xbfffffff;
      person->flags2 = uVar15 & 0xbfffbfff;
      start_walking(person);
      set_planned_person_destination(person,param_2 + 6);
      if ((level_number == 1) && (game_state.tribes[sVar3].index == 0)) {
        DAT_006841ec = human_reinc_start_delay;
      }
      else {
        DAT_006841ec = 0;
      }
    }
    if (DAT_006841ec != 0) {
      DAT_006841ec = DAT_006841ec + -1;
    }
    if ((order_types[*param_2].flags & 0x804) == 0) {
      local_1c = *(uint *)(param_2 + 6);
    }
    else if ((order_types[*param_2].flags & 4) == 0) {
      local_1e = *(ushort *)(param_2 + 6) & 0xfefe;
      local_1c = CONCAT22(((local_1e >> 8) + 1) * 0x100,
                          ((*(ushort *)(param_2 + 6) & 0xfe) + 1) * 0x100);
    }
    else {
      local_1e = *(ushort *)(param_2 + 8) & 0xfefe;
      local_1c = CONCAT22(((local_1e >> 8) + 1) * 0x100,
                          ((*(ushort *)(param_2 + 8) & 0xfe) + 1) * 0x100);
    }
    ppVar16 = person;
    if (person->vehicle != 0) {
      ppVar16 = (T_person *)object_by_id[person->vehicle];
    }
    uVar15 = (int)(short)ppVar16->x - (int)(short)local_1c;
    uVar13 = (int)uVar15 >> 0x1f;
    iVar12 = (uVar15 ^ uVar13) - uVar13;
    if (0x7fff < iVar12) {
      iVar12 = 0xffff - iVar12;
    }
    if (iVar12 < 0x78) {
      uVar15 = (int)(short)ppVar16->y - (int)(short)PART(local_1c,2,2);
      uVar13 = (int)uVar15 >> 0x1f;
      iVar12 = (uVar15 ^ uVar13) - uVar13;
      if (0x7fff < iVar12) {
        iVar12 = 0xffff - iVar12;
      }
      bVar7 = true;
      if (0x77 < iVar12) goto LAB_00433bbb;
    }
    else {
LAB_00433bbb:
      bVar7 = false;
    }
    frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
    if ((!bVar7) || (frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x), DAT_006841ec != 0))
    break;
    if ((game_state.tribes[sVar3].flags & 0x10000) == 0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
      break;
    }
    goto LAB_00434046;
  case 1:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      clear_push_velocity((T_object *)person);
      person->speed = 0;
      set_person_animation(person,0x5d);
      person->frame_time = 0;
      person->timer = 0xc;
      person->frame = 0;
    }
    if (person->timer != 0) {
      person->timer = person->timer + -1;
    }
    frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
    if ((person->timer == 0) &&
       (frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x), (person->flags2 & 0x80000) == 0))
    {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
    }
    break;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      uVar15 = person->flags2 & 0xbfffffff;
      person->timer = 10;
      person->flags2 = uVar15;
      person->flags2 = uVar15 | 0x4000;
      frame_18.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_18.local_10) + 1))->v,(char)((ushort)*(undefined2 *)(param_2 + 6) >> 8)) &
                 0xfffffffe;
      frame_18.local_10 = CONCAT22(PART(frame_18.local_10,2,2),
                          CONCAT11((char)((ushort)*(undefined2 *)(param_2 + 8) >> 8),
                                   (undefined1)frame_18.local_10)) & 0xfffffeff;
      PART(frame_18.local_18.x,0,1) = (char)frame_18.local_10;
      PART(frame_18.local_18.x,1,1) = (char)(frame_18.local_10 >> 8);
      cVar9 = (char)frame_18.local_18.x + -5;
      cVar2 = PART(frame_18.local_18.x,1,1) + -5;
      PART(frame_18.local_10,0,2) = CONCAT11(PART(frame_18.local_18.x,1,1) + '\x05',(char)frame_18.local_18.x + '\x05');
      PART(frame_18.local_18.x,0,1) = cVar9;
      PART(frame_18.local_18.x,1,1) = cVar2;
      wrapped_cell_rectangle(&frame_18.local_10,CONCAT22(frame_18.local_18.y,CONCAT11(cVar2,cVar9)),frame_18.local_10);
      sVar10 = average_height(&frame_18.local_10);
      game_state.tribes[sVar3].site_height = sVar10 + 10;
      cVar9 = person_reached_order(person,param_2);
      if (cVar9 != '\0') {
        frame_18.local_18.y = *(ushort *)(param_2 + 8);
        PART(frame_18.local_18.x,0,1) = (char)*(undefined2 *)(param_2 + 6);
        PART(frame_18.local_18.x,1,1) = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
        frame_18.local_18.height = 0;
        frame_18.local_18.height = round_ground_height((int)game_state.tribes[sVar3].site_height);
        poVar14 = create_object(7,8,person->tribe,&frame_18.local_18);
        if (poVar14 != (T_object *)0x0) {
          person->work_target = poVar14->id;
          wave_converts_wild(poVar14);
        }
      }
    }
    cVar9 = person_reached_order(person,param_2);
    if (cVar9 == '\0') {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
      frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
    }
    else {
      iVar12 = calc_point_height(person->x,person->y);
      person->height = (short)iVar12;
      if (person->timer != 0) {
        person->timer = person->timer + -1;
      }
      frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
      if (person->timer < 1) {
        poVar14 = (T_object *)0x0;
        if (((person->work_target != 0) &&
            (poVar5 = object_by_id[person->work_target], (poVar5->flags2 & 1) == 0)) &&
           (poVar5->class != 0)) {
          poVar14 = poVar5;
        }
        frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
        if (poVar14 == (T_object *)0x0) {
          person->substate = 3;
          person->flags2 = person->flags2 | 0x40000000;
          frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
        }
      }
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      ptVar8 = game_state.tribes + sVar3;
      puVar1 = &ptVar8->start_x;
      person->flags2 = person->flags2 & 0xbfffffff;
      mark_reincarnation_site(puVar1,0xffffffff,0);
      frame_18.local_18.y = *(ushort *)(param_2 + 8);
      PART(frame_18.local_18.x,0,1) = (char)*(undefined2 *)(param_2 + 6);
      PART(frame_18.local_18.x,1,1) = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
      frame_18.local_18.height = 0;
      *puVar1 = (*puVar1 & 0xfe00) + 0x100;
      game_state.tribes[sVar3].start_y = (game_state.tribes[sVar3].start_y & 0xfe00) + 0x100;
      frame_18.local_18.height = round_ground_height((int)game_state.tribes[sVar3].site_height);
      ptVar8->start_x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
      ptVar8->start_y = frame_18.local_18.y;
      game_state.tribes[sVar3].start_height = frame_18.local_18.height;
      mark_reincarnation_site(puVar1,person->tribe,1);
      person->timer = 8;
    }
    frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
    if ((person->substate != 3) ||
       (frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x), (person->counter & 1) != 0))
    break;
    if (person->timer != 0) {
      uVar4 = game_state.tribes[sVar3].start_x;
      uVar6 = game_state.tribes[sVar3].start_y;
      frame_18.local_18.height = game_state.tribes[sVar3].start_height;
      iVar12 = person->timer * 2;
      local_1c = (CONCAT11((char)((ushort)uVar6 >> 8),(char)((ushort)uVar4 >> 8)) & 0xfffe) &
                 0xfffffeff;
      local_1c = CONCAT11(PART(local_1c,1,1) + (&config_table[0x3b].flags)[iVar12],
                          (byte)local_1c + (&config_table[0x3b].kind)[iVar12]) & 0xfffffefe;
      frame_18.local_18.x = ((byte)local_1c + 1) * 0x100;
      frame_18.local_18.y = (PART(local_1c,1,1) + 1) * 0x100;
      iVar12 = calc_point_height(frame_18.local_18.x,frame_18.local_18.y);
      frame_18.local_18.height = (short)iVar12;
      uVar15 = (uint)(ushort)(frame_18.local_18.x - person->x);
      uVar13 = (uint)(ushort)(frame_18.local_18.y - person->y);
      if (0x7fff < uVar15) {
        uVar15 = uVar15 - 0x10000;
      }
      if (0x7fff < uVar13) {
        uVar13 = uVar13 - 0x10000;
      }
      uVar11 = calc_angle(uVar15,-uVar13);
      uVar11 = uVar11 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_to_x = uVar11;
      }
      person->heading = uVar11;
      if ((person->flags2 & 0x8000) != 0) {
        uVar11 = uVar11 + 0x400 & 0x7ff;
      }
      person->angle = uVar11;
      poVar14 = create_object(8,1,person->tribe,&frame_18.local_18);
      if (poVar14 != (T_object *)0x0) {
        uVar11 = person->y;
        *(ushort *)&poVar14->field_0x70 = person->x;
        *(ushort *)&poVar14->field_0x72 = uVar11;
        *(short *)&poVar14->field_0x74 = person->height;
        poVar14->field_0x7c = 7;
        poVar14->field_0x7d = 7;
        poVar14->field_0x7e = 3;
        *(short *)&poVar14->field_0x80 = person->timer + -1;
        *(ushort *)&poVar14->field_0x82 = frame_18.local_18.x;
        *(ushort *)&poVar14->field_0x84 = frame_18.local_18.y;
        poVar14->field_0x7f = 0;
      }
      person->timer = person->timer + -1;
      break;
    }
LAB_00434046:
    local_1f = '\x01';
    frame_18.local_18.x = CONCAT11(PART(frame_18.local_18.x,1,1),(char)frame_18.local_18.x);
  }
  if (local_1f != '\0') {
    person->flags2 = person->flags2 & 0xffffbfff;
    uVar15 = game_state.tribes[sVar3].flags;
    game_state.tribes[sVar3].flags = uVar15 | 2;
    if ((uVar15 & 0x80000) != 0) {
      delete_object(person);
    }
  }
  return local_1f;
}
