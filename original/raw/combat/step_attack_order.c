#include "../original.h"

// 0051a2a0
/* WARNING: Removing unreachable block (ram,0x0051bdc1) */
/* WARNING: Removing unreachable block (ram,0x0051b601) */
/* WARNING: Removing unreachable block (ram,0x0051b60b) */
/* WARNING: Removing unreachable block (ram,0x0051b8e2) */
/* WARNING: Removing unreachable block (ram,0x0051b8d8) */
/* WARNING: Removing unreachable block (ram,0x0051ab41) */
/* WARNING: Removing unreachable block (ram,0x0051ab4b) */
/* WARNING: Removing unreachable block (ram,0x0051bdcb) */
/* Orders 19, 21 and 28: walk to the area, choose a target, chase, fight, hit a building or shoot */

undefined1 step_attack_order(T_person *person,char *param_2)

{
  short *psVar1;
  undefined1 uVar2;
  T_person *ppVar3;
  undefined4 uVar4;
  T_object *poVar5;
  uint uVar6;
  bool bVar7;
  char cVar8;
  undefined1 uVar9;
  ushort uVar10;
  short sVar11;
  uint uVar12;
  byte bVar13;
  byte *pbVar14;
  T_object *poVar15;
  int iVar16;
  T_person *person2;
  uint uVar17;
  bool bVar18;
  ushort angle;
  char local_7a;
  undefined1 local_78;
  struct __attribute__((packed)) { undefined4 local_77; char local_73; char local_72; char local_71; char local_70; char local_6f; char local_6e; char local_6d; char local_6c; char local_6b; byte local_6a; undefined4 local_69; undefined1 local_65; undefined2 local_64; undefined2 local_62; undefined2 local_60; undefined2 local_5e; undefined2 local_5c; undefined2 local_5a; undefined2 local_58; undefined2 local_56; ushort local_54; ushort local_52; ushort local_50; ushort local_4e; undefined8 local_4c; uint local_44; uint local_40; uint local_3c; uint local_38; uint local_34; undefined4 local_30; T_position local_2c; char gap_24[2]; T_order local_24; char gap_18[2]; T_order local_18; char gap_c[2]; T_order local_c; char tail[2]; } frame_77;

  bVar13 = (byte)frame_77.local_77;
  bVar7 = false;
  local_78 = 0;
  frame_77.local_73 = '\0';
  frame_77.local_6e = '\0';
  local_7a = '\0';
  frame_77.local_70 = '\0';
  frame_77.local_6c = '\0';
  frame_77.local_71 = '\0';
  bVar18 = false;
  frame_77.local_6b = '\x01';
  frame_77.local_6f = '\0';
  uVar17 = frame_77.local_69 >> 0x10;
  frame_77.local_72 = '\0';
  PART(frame_77.local_77,0,2) = (ushort)(byte)frame_77.local_77;
  frame_77.local_69 = frame_77.local_69 & 0xffff0000;
  if ((person->tribe == player_tribe) && (combat_mood == 0)) {
    combat_mood = 1;
  }
  if ((person->model == 6) && (bVar7 = true, *param_2 != '\x13')) {
    frame_77.local_6f = '\x01';
  }
  if (*param_2 == '\x1c') {
    frame_77.local_69 = CONCAT22((short)uVar17,0x100);
  }
  uVar10 = (ushort)frame_77.local_77;
  if (*param_2 == '\x15') {
    PART(frame_77.local_77,0,2) = CONCAT11(1,bVar13);
    uVar10 = (ushort)frame_77.local_77;
  }
  frame_77.local_77 = (uint)uVar10;
  uVar17 = frame_77.local_77;
  if (((bVar7) && (PART(frame_77.local_77,1,1) = (char)(uVar10 >> 8), PART(frame_77.local_77,1,1) != '\0')) &&
     (person->vehicle != 0)) {
    frame_77.local_69 = CONCAT31(((B3 *)((uint8_t *)&(frame_77.local_69) + 1))->v,1);
  }
  uVar12 = person->flags2;
  person->flags2 = uVar12 | 0x2000000;
  uVar6 = uVar12 & 0x40000000;
  if (uVar6 != 0) {
    person->flags4 = person->flags4 & 0xfffefff8;
    person->assignment = person->assignment & 0xfdff;
  }
  frame_77.local_77 = uVar17;
  if (person->substate == 0) {
    if (uVar6 != 0) {
      person->flags2 = uVar12 & 0xbfffffff | 0x2000000;
      bVar18 = true;
      cVar8 = find_combat_approach_point((T_object *)person,(byte *)param_2,(short *)&frame_77.local_4c);
      if (cVar8 == '\x02') {
        person->flags4 = person->flags4 | 0x80000;
      }
      else {
        person->flags4 = person->flags4 & 0xfff7ffff;
      }
      if (bVar7) {
        if (PART(frame_77.local_77,1,1) == '\0') {
          set_planned_person_destination(person,&frame_77.local_4c);
          cVar8 = direct_attack_ready(person,(T_order *)param_2);
          if (cVar8 == '\0') {
            uVar17 = (int)movement_types[person->physics].speed >> 2;
            if (uVar17 == 0) {
              uVar17 = 1;
            }
            uVar12 = game_state.random * 0x24a1 + 0x24df;
            frame_77.local_34 = uVar12 >> 0xd | uVar12 * 0x80000;
            sVar11 = (short)((int)movement_types[person->physics].speed + frame_77.local_34 % uVar17);
            game_state.random = frame_77.local_34;
            person->speed = sVar11;
            if ((person->flags3 & 0x80000) != 0) {
              person->speed = sVar11 * 2;
            }
          }
          if (person->vehicle == 0) {
            if (person->speed == 0) {
              uVar17 = (person->cargo == 0) - 1 & 4;
            }
            else {
              uVar17 = (-(uint)(person->cargo == 0) & 0xfffffffc) + 5;
            }
            set_person_animation_row(person,uVar17);
          }
        }
      }
      else {
        set_planned_person_destination(person,&frame_77.local_4c);
        cVar8 = direct_attack_ready(person,(T_order *)param_2);
        if (cVar8 == '\0') {
          start_walking(person);
        }
      }
    }
    *(byte *)&person->assignment = (byte)person->assignment | 8;
    if ((person->counter & 3) == 0) {
      bVar18 = true;
    }
    if (bVar18) {
      bVar7 = true;
      if (PART(frame_77.local_69,1,1) != '\0') {
        cVar8 = track_explicit_combat_target(person,param_2);
        if (cVar8 == '\x01') {
          bVar7 = false;
          local_78 = 1;
        }
        else if (cVar8 == '\x02') {
          bVar7 = false;
          person->substate = 0xc;
          person->flags2 = person->flags2 | 0x40000000;
        }
      }
      if (person->model != 6) {
        uVar17 = calc_distance_toroidal((short *)&person->turn_to_x,(short *)&person->x);
        iVar16 = 0;
        bVar18 = combat_march_count == 0;
        if (0 < combat_march_count) {
          pbVar14 = combat_marches + 3;
          do {
            if (*(int *)pbVar14 == *(int *)(param_2 + 6)) {
              if (person->march_cooldown == 0) {
                combat_marches[iVar16 * 0xb] = combat_marches[iVar16 * 0xb] + 1;
              }
              if (uVar17 < *(uint *)(combat_marches + iVar16 * 0xb + 7)) {
                *(uint *)(combat_marches + iVar16 * 0xb + 7) = uVar17;
              }
              person->march_cooldown = 0x10;
              break;
            }
            pbVar14 = pbVar14 + 0xb;
            iVar16 = iVar16 + 1;
          } while (iVar16 < combat_march_count);
          bVar18 = combat_march_count == iVar16;
        }
        if (((bVar18) && (0xa00 < (int)uVar17)) && (combat_march_count < 8)) {
          iVar16 = iVar16 * 0xb;
          combat_marches[iVar16] = 1;
          *(undefined4 *)(combat_marches + iVar16 + 3) = *(undefined4 *)(param_2 + 6);
          *(ushort *)(combat_marches + iVar16 + 1) = person->id;
          combat_march_count = combat_march_count + 1;
          *(uint *)(combat_marches + iVar16 + 7) = uVar17;
          person->march_cooldown = 0x10;
        }
      }
      if ((bVar7) && (cVar8 = direct_attack_ready(person,(T_order *)param_2), cVar8 != '\0')) {
        uVar10 = select_attack_target(person,param_2,&frame_77.local_77,frame_77.local_69);
        if (uVar10 == 0) {
          if (PART(frame_77.local_77,1,1) == '\0') {
            local_78 = 1;
          }
          else {
            uVar9 = engagement_range(person);
            frame_77.local_c.command = 0x15;
            frame_77.local_c.flags = 0;
            frame_77.local_c.references = 0;
            frame_77.local_c.b = CONCAT11(uVar9,uVar9) & 0xfefe;
            uVar10 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
            frame_77.local_4e = uVar10 & 0xfefe;
            PART(frame_77.local_c,4,4) = ((uVar10 & 0xfffe) & 0xfeff) << 0x10;
            uVar10 = select_attack_target(person,&frame_77.local_c,&frame_77.local_65,0);
            local_7a = '\0';
            if (uVar10 != 0) {
              bVar13 = 0;
              switch(frame_77.local_65) {
              case 1:
                bVar13 = 1;
                break;
              case 2:
                bVar13 = (-(person->model == 6) & 8U) + 2;
                break;
              case 3:
                bVar13 = (-(person->model == 6) & 8U) + 3;
                break;
              case 4:
                bVar13 = 4;
              }
              person->work_target = uVar10;
              person->substate = bVar13;
              person->flags2 = person->flags2 | 0x40000000;
              cVar8 = begin_combat_pursuit(person,&frame_77.local_c,(int)(short)uVar10);
              if (cVar8 != '\0') {
                local_7a = '\x01';
              }
            }
            if ((uVar10 == 0) || (local_7a != '\0')) {
              local_78 = 1;
            }
          }
        }
        else {
          bVar13 = 0;
          switch(frame_77.local_77 & 0xff) {
          case 1:
            bVar13 = 1;
            break;
          case 2:
            bVar13 = (-(person->model == 6) & 8U) + 2;
            break;
          case 3:
            bVar13 = (-(person->model == 6) & 8U) + 3;
            break;
          case 4:
            bVar13 = 4;
          }
          person->flags2 = person->flags2 | 0x40000000;
          person->work_target = uVar10;
          person->substate = bVar13;
          local_7a = begin_combat_pursuit(person,(T_order *)param_2,(uint)uVar10);
        }
      }
    }
  }
  else if (person->substate == 7) {
    if (uVar6 != 0) {
      person->timer = 0x10;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      uVar10 = person->render_flags;
      person->animation_mode = 4;
      person->flags2 = uVar12 & 0xbfffffff | 0x2000000;
      step_person_wait(person);
      person->render_flags = person->render_flags | uVar10 & 0x10;
    }
    cVar8 = step_person_wait(person);
    if (cVar8 != '\0') {
      person->substate = 0;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  bVar13 = person->substate;
  if (bVar13 == 0) {
    return local_78;
  }
  if (bVar13 == 7) {
    return local_78;
  }
  if (bVar13 == 0xc) {
    if ((person->flags2 & 0x40000000) != 0) {
      person->timer = 8;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      uVar10 = person->render_flags;
      person->animation_mode = 4;
      person->flags2 = person->flags2 & 0xbfffffff;
      step_person_wait_still(person);
      person->render_flags = person->render_flags | uVar10 & 0x10;
    }
    poVar15 = (T_object *)0x0;
    if (((*(ushort *)(param_2 + 6) != 0) &&
        (poVar5 = object_by_id[*(ushort *)(param_2 + 6)], (poVar5->flags2 & 1) == 0)) &&
       (poVar5->class != 0)) {
      poVar15 = poVar5;
    }
    if (((poVar15 != (T_object *)0x0) && (0 < *(short *)&poVar15->field_0x6e)) &&
       ((poVar15->flags4 & 0x400) != 0)) {
      if ((person->counter & 3) == 0) {
        uVar17 = (uint)(ushort)(poVar15->x - person->x);
        uVar12 = (uint)(ushort)(poVar15->y - person->y);
        if (0x7fff < uVar17) {
          uVar17 = uVar17 - 0x10000;
        }
        if (0x7fff < uVar12) {
          uVar12 = uVar12 - 0x10000;
        }
        uVar10 = calc_angle(uVar17,-uVar12);
        uVar10 = uVar10 & 0x7ff;
        if ((person->flags2 & 0x80) != 0) {
          person->turn_to_x = uVar10;
        }
        person->heading = uVar10;
        if ((person->flags2 & 0x8000) != 0) {
          uVar10 = uVar10 + 0x400 & 0x7ff;
        }
        person->angle = uVar10;
      }
      cVar8 = step_person_wait_still(person);
      if (cVar8 == '\0') {
        return local_78;
      }
    }
    person->substate = 0;
    goto LAB_0051be2d;
  }
  if ((PART(frame_77.local_77,1,1) != '\0') && ((person->counter & 3) == 0)) {
    frame_77.local_18.command = 0x15;
    frame_77.local_18.flags = 0;
    frame_77.local_18.references = 0;
    frame_77.local_18.b = 0;
    uVar10 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    frame_77.local_50 = uVar10 & 0xfefe;
    PART(frame_77.local_18,4,4) = ((uVar10 & 0xfffe) & 0xfeff) << 0x10;
    uVar10 = select_attack_target(person,&frame_77.local_18,(int)&frame_77.local_69 + 3,0);
    local_7a = '\0';
    if (uVar10 != 0) {
      bVar13 = 0;
      switch(frame_77.local_69 >> 0x18) {
      case 1:
        bVar13 = 1;
        break;
      case 2:
        bVar13 = (-(person->model == 6) & 8U) + 2;
        break;
      case 3:
        bVar13 = (-(person->model == 6) & 8U) + 3;
        break;
      case 4:
        bVar13 = 4;
      }
      person->work_target = uVar10;
      person->substate = bVar13;
      person->flags2 = person->flags2 | 0x40000000;
      cVar8 = begin_combat_pursuit(person,&frame_77.local_18,(int)(short)uVar10);
      if (cVar8 != '\0') {
        local_7a = '\x01';
      }
    }
  }
  uVar10 = person->work_target;
  person2 = (T_person *)0x0;
  if (((uVar10 != 0) && (ppVar3 = (T_person *)object_by_id[uVar10], (ppVar3->flags2 & 1) == 0)) &&
     (ppVar3->class != 0)) {
    person2 = ppVar3;
  }
  if (person2 == (T_person *)0x0) {
LAB_0051bb95:
    local_7a = '\x01';
  }
  else {
    bVar13 = person->substate;
    switch(bVar13) {
    case 1:
      if ((person->flags2 & 0x40000000) != 0) {
        person->target = uVar10;
        person->flags2 = person->flags2 & 0xbfffffff;
        uVar10 = person2->anchor_x;
        person->animation_mode = 0x22;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->order_phase = (byte)uVar10;
      }
      switch(person->animation_mode) {
      case 0x22:
        if ((person->assignment & 0x10) != 0) {
          person->timer = 0x40;
          person->order_phase = (byte)person2->anchor_x;
        }
        frame_77.local_6b = '\0';
        cVar8 = step_combat_pursuit(person,0xe0);
        if (cVar8 == '\0') {
          uVar17 = (int)(short)person->goal_x - (int)(short)person->x;
          uVar12 = (int)uVar17 >> 0x1f;
          if ((((int)((uVar17 ^ uVar12) - uVar12) < 0x1f8) &&
              (uVar17 = (int)(short)person->goal_y - (int)(short)person->y,
              uVar12 = (int)uVar17 >> 0x1f, (int)((uVar17 ^ uVar12) - uVar12) < 0x1f8)) &&
             (cVar8 = available_fight_slot((int)person2,(T_object *)person), cVar8 == '\0')) {
            person->animation_mode = 0x26;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
          if (((byte)person2->anchor_x != person->order_phase) &&
             (cVar8 = available_fight_slot((int)person2,(T_object *)person), cVar8 == '\0')) {
            local_7a = '\x01';
          }
        }
        else if (cVar8 == '\x01') {
          cVar8 = available_fight_slot((int)person2,(T_object *)person);
          if (cVar8 == '\0') goto LAB_0051ad10;
          frame_77.local_73 = '\x01';
        }
        else {
          local_7a = '\x01';
        }
        break;
      case 0x26:
        if ((person->assignment & 0x10) != 0) {
          person->timer = 0x40;
          step_combat_pursuit(person,0);
        }
        psVar1 = &person->timer;
        *psVar1 = *psVar1 + -1;
        if (*psVar1 == 0) {
          local_7a = '\x01';
        }
        else {
          fight_waiting_position((T_object *)person2,(T_object *)person,(ushort *)&frame_77.local_4c);
          set_direct_person_destination(person,(uint *)&frame_77.local_4c);
          uVar17 = (int)(short)(ushort)frame_77.local_4c - (int)(short)person->x;
          uVar12 = (int)uVar17 >> 0x1f;
          if ((0x6f < (int)((uVar17 ^ uVar12) - uVar12)) ||
             (uVar17 = (int)(short)PART(frame_77.local_4c,2,2) - (int)(short)person->y,
             uVar12 = (int)uVar17 >> 0x1f, bVar7 = true, 0x6f < (int)((uVar17 ^ uVar12) - uVar12)))
          {
            bVar7 = false;
          }
          if ((bVar7) && ((person->flags4 & 0x400) == 0)) {
            frame_77.local_2c.height = 0;
            frame_77.local_2c.x = (ushort)frame_77.local_4c;
            frame_77.local_2c.y = PART(frame_77.local_4c,2,2);
            iVar16 = calc_point_height((ushort)frame_77.local_4c,PART(frame_77.local_4c,2,2));
            frame_77.local_2c.height = (short)iVar16;
            move_object((T_object *)person,&frame_77.local_2c);
            stop_person_movement(person);
            person->animation_mode = 0x28;
LAB_0051ad17:
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
        break;
      case 0x27:
      case 0x28:
        if ((person->assignment & 0x10) != 0) {
          person->assignment = person->assignment & 0xffef;
          uVar17 = (uint)(ushort)(person2->x - person->x);
          uVar12 = (uint)(ushort)(person2->y - person->y);
          if (0x7fff < uVar17) {
            uVar17 = uVar17 - 0x10000;
          }
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          uVar10 = calc_angle(uVar17,-uVar12);
          uVar10 = uVar10 & 0x7ff;
          if (person->animation_mode == 0x27) {
            uVar10 = uVar10 + 0x400 & 0x7ff;
          }
          if ((person->flags2 & 0x80) != 0) {
            person->turn_to_x = uVar10;
          }
          person->heading = uVar10;
          if ((person->flags2 & 0x8000) != 0) {
            uVar10 = uVar10 + 0x400 & 0x7ff;
          }
          person->angle = uVar10;
          person->timer = 0x10;
          stop_person_movement(person);
        }
        if (person->animation_mode == 0x27) {
          frame_77.local_6a = 0x28;
          if ((person->counter & 3) == 0) {
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            game_state.random = uVar17 >> 0xd | uVar17 * 0x80000;
            uVar10 = (person->heading - 0x8e) + (short)((ulonglong)game_state.random % 0x11c);
            frame_77.local_38 = game_state.random;
            goto LAB_0051ac84;
          }
        }
        else if ((person->animation_mode == 0x28) && (frame_77.local_6a = 0x27, (person->counter & 1) == 0))
        {
          uVar17 = game_state.random * 0x24a1 + 0x24df;
          game_state.random = uVar17 >> 0xd | uVar17 * 0x80000;
          uVar10 = (person->heading - 0x38) + (short)((ulonglong)game_state.random % 0x71);
          frame_77.local_3c = game_state.random;
LAB_0051ac84:
          release_route((T_object *)person);
          person->turn_to_x = uVar10;
          uVar17 = person->flags2;
          person->flags2 = uVar17 | 0x80;
          person->flags2 = uVar17 | 0x1080;
        }
        step_person_idle_gesture(person,0x20);
        sVar11 = person->timer + -1;
        person->timer = sVar11;
        if (sVar11 == 0) {
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          person->animation_mode = frame_77.local_6a;
        }
        if ((person->counter & 7) == 0) {
          fight_waiting_position((T_object *)person2,(T_object *)person,(ushort *)&frame_77.local_4c);
          uVar17 = (int)(short)(ushort)frame_77.local_4c - (int)(short)person->x;
          uVar12 = (int)uVar17 >> 0x1f;
          if ((0x6f < (int)((uVar17 ^ uVar12) - uVar12)) ||
             (uVar17 = (int)(short)PART(frame_77.local_4c,2,2) - (int)(short)person->y,
             uVar12 = (int)uVar17 >> 0x1f, bVar7 = true, 0x6f < (int)((uVar17 ^ uVar12) - uVar12)))
          {
            bVar7 = false;
          }
          if (!bVar7) {
LAB_0051ad10:
            person->animation_mode = 0x26;
            goto LAB_0051ad17;
          }
        }
      }
      if ((frame_77.local_6b != '\0') && ((byte)person2->anchor_x != person->order_phase)) {
        person->animation_mode = 0x22;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      if (local_7a != '\0') {
        person2->flags4 = person2->flags4 & 0xffefffff;
        if (person2->attackers != 0) {
          person2->attackers = person2->attackers - 1;
        }
      }
      break;
    case 2:
    case 6:
    case 8:
      if (person2->tribe == person->tribe) goto LAB_0051bb95;
      if (bVar13 == 2) {
        if (person2->life < 1) goto LAB_0051bb95;
        if ((person->flags2 & 0x40000000) != 0) {
          person->target = uVar10;
          frame_77.local_70 = '\x01';
          person->timer = 0x40;
          person->flags2 = person->flags2 & 0xbfffffff;
        }
        if ((person->counter & 3) == 0) {
          frame_77.local_70 = '\x01';
        }
        if (frame_77.local_70 != '\0') {
          frame_77.local_56 = CONCAT11((char)(person2->y >> 8),(char)(person2->x >> 8));
          frame_77.local_6c = '\x01' - (((&game_state.cells[0].flags)
                                [(frame_77.local_56 & 0xfe) * 2 | frame_77.local_56 & 0xfe00] & 0x200) == 0);
        }
        if (frame_77.local_6c == '\0') {
          bVar7 = false;
          cVar8 = step_combat_pursuit(person,0xe0);
          if (cVar8 == '\0') {
            uVar17 = (int)(short)person->goal_x - (int)(short)person->x;
            uVar12 = (int)uVar17 >> 0x1f;
            if ((((int)((uVar17 ^ uVar12) - uVar12) < 0x118) &&
                (uVar17 = (int)(short)person->goal_y - (int)(short)person->y,
                uVar12 = (int)uVar17 >> 0x1f, (int)((uVar17 ^ uVar12) - uVar12) < 0x118)) &&
               (person2->fight != 0)) {
LAB_0051ae93:
              bVar7 = true;
            }
          }
          else if (cVar8 == '\x01') {
            if (person2->fight == 0) {
              ((B3 *)((uint8_t *)&(frame_77.local_77) + 0))->v = CONCAT12(1,(ushort)frame_77.local_77);
            }
            else {
              if (object_by_id[(short)person2->fight]->model == 9) goto LAB_0051ae93;
              local_7a = '\x01';
            }
          }
          else {
            local_7a = '\x01';
          }
          if (bVar7) {
            person->substate = 8;
            person->flags2 = person->flags2 | 0x40000000;
          }
        }
        else {
          frame_77.local_58 = CONCAT11((char)(person2->y >> 8),(char)(person2->x >> 8));
          uVar10 = (&game_state.cells[0].building)[((frame_77.local_58 & 0xfe) * 2 | frame_77.local_58 & 0xfe00) * 2];
          person->substate = 6;
          person->flags2 = person->flags2 | 0x40000000;
          person->target = uVar10 & 0x3ff;
        }
      }
      else if (bVar13 == 6) {
        if ((person2->life < 1) || (person2->fight != 0)) goto LAB_0051bb95;
        uVar10 = person->target;
        bVar7 = false;
        person->work_target = uVar10;
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          frame_77.local_5a = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
          if ((((&game_state.cells[0].building)[((frame_77.local_5a & 0xfe) * 2 | frame_77.local_5a & 0xfe00) * 2] &
               0x3ff) == (int)(short)uVar10) &&
             (frame_77.local_5c = CONCAT11((char)(person2->y >> 8),(char)(person2->x >> 8)),
             ((&game_state.cells[0].building)[((frame_77.local_5c & 0xfe) * 2 | frame_77.local_5c & 0xfe00) * 2] &
             0x3ff) == (int)(short)uVar10)) {
            bVar7 = true;
          }
          else {
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            person->timer = 0x40;
            person->animation_mode = 0x1e;
          }
        }
        if (bVar7) {
LAB_0051b054:
          ((B3 *)((uint8_t *)&(frame_77.local_77) + 0))->v = CONCAT12(1,(ushort)frame_77.local_77);
          frame_77.local_6e = '\x01';
        }
        else {
          sVar11 = person->timer + -1;
          person->timer = sVar11;
          bVar7 = false;
          if (sVar11 < 0) {
            local_7a = '\x01';
          }
          else {
            cVar8 = approach_building_door(person,0x38);
            if (cVar8 != '\0') {
              frame_77.local_5e = CONCAT11((char)(person2->y >> 8),(char)(person2->x >> 8));
              if (((&game_state.cells[0].building)[((frame_77.local_5e & 0xfe) * 2 | frame_77.local_5e & 0xfe00) * 2]
                  & 0x3ff) == (int)(short)person->target) {
                bVar7 = true;
              }
              else {
                person->substate = 2;
                person->flags2 = person->flags2 | 0x40000000;
              }
            }
          }
          if (bVar7) goto LAB_0051b054;
        }
        person->work_target = person2->id;
      }
      else if (bVar13 == 8) {
        if (person2->life < 1) goto LAB_0051bb95;
        if ((person->flags2 & 0x40000000) != 0) {
          person->timer = 8;
          person->assignment = person->assignment & 0xffef;
          person->speed = 0;
          person->flags2 = person->flags2 & 0xbfffffff;
        }
        step_person_idle_gesture(person,8);
        if ((person2->fight == 0) || (object_by_id[(short)person2->fight]->model != 9)) {
          frame_77.local_72 = '\x01';
        }
        cVar8 = step_person_wait(person);
        if (cVar8 != '\0') {
          frame_77.local_72 = '\x01';
        }
      }
      break;
    case 3:
      if ((person2->class != 2) || (person2->tribe == person->tribe)) goto LAB_0051bb95;
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        bVar13 = person2->model;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->animation_mode = (-(bVar13 == 0x13) & 0x16U) + 0x1e;
      }
      switch(person->animation_mode) {
      case 0x17:
        if ((person->assignment & 0x10) != 0) {
          building_inside_point((T_building *)person2,(short *)&frame_77.local_4c);
          uVar12 = game_state.random * 0x24a1 + 0x24df;
          uVar17 = uVar12 >> 0xd;
          game_state.random = uVar17 | uVar12 * 0x80000;
          uVar10 = (ushort)uVar17 & 0x7ff;
          frame_77.local_40 = game_state.random;
          if (person->model != 7) {
            move_by_angle((T_position *)&frame_77.local_4c,uVar10,
                          building_types[person2->model].site_radius);
          }
          set_direct_person_destination(person,(uint *)&frame_77.local_4c);
          if ((person->flags2 & 0x80) != 0) {
            person->turn_to_x = uVar10;
          }
          person->heading = uVar10;
          if ((person->flags2 & 0x8000) != 0) {
            uVar10 = uVar10 + 0x400 & 0x7ff;
          }
          person->angle = uVar10;
        }
        mark_building_attacked(person2);
        cVar8 = walk_to_goal(person);
        if (cVar8 != '\0') {
          person->animation_mode = 0x2e;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
        break;
      case 0x1e:
        if ((person->assignment & 0x10) != 0) {
          person->timer = 0x40;
        }
        psVar1 = &person->timer;
        *psVar1 = *psVar1 + -1;
        if (*psVar1 < 0) {
          local_7a = '\x01';
        }
        else {
          cVar8 = approach_building_door(person,0x38);
          if (cVar8 != '\0') {
            person->animation_mode = 0x1f;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
        break;
      case 0x1f:
        if ((person->assignment & 0x10) != 0) {
          lose_invisibility((T_object *)person);
          person->timer = 0x40;
        }
        person->flags2 = person->flags2 & 0xfdffffff;
        mark_building_attacked(person2);
        sVar11 = person->timer + -1;
        person->timer = sVar11;
        if (sVar11 < 0) {
          local_7a = '\x01';
        }
        else {
          cVar8 = approach_building_inside(person);
          if (cVar8 != '\0') {
            cVar8 = building_has_defenders(person,(T_building *)person2);
            if (cVar8 == '\0') {
              frame_77.local_71 = '\x01';
            }
            else if (person2->state == 1) {
              local_7a = '\x01';
            }
            else {
              person->animation_mode = 0x25;
              *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            }
          }
        }
        break;
      case 0x25:
        if ((person->assignment & 0x10) != 0) {
          person->timer = 0x10;
          person->assignment = person->assignment & 0xffef;
          start_work_pose(person);
        }
        shake_building((T_building *)person2,6);
        mark_building_attacked(person2);
        if (person->timer < 1) {
          cVar8 = building_has_defenders(person,(T_building *)person2);
          if (cVar8 == '\0') {
            frame_77.local_71 = '\x01';
          }
          else if ((person2->immediate_order & 0x400) != 0) {
            person2 = (T_person *)leave_building_slot((T_object *)person2,0);
            if (person2 == (T_person *)0x0) {
              local_7a = '\x01';
            }
            else {
              person2->flags2 = person2->flags2 & 0xffffffef;
              ((B3 *)((uint8_t *)&(frame_77.local_77) + 0))->v = CONCAT12(1,(ushort)frame_77.local_77);
              frame_77.local_77 = CONCAT13(1,(undefined3)frame_77.local_77);
            }
          }
        }
        else {
          person->timer = person->timer + -1;
        }
        break;
      case 0x2e:
        if ((person->assignment & 0x10) != 0) {
          person->assignment = person->assignment & 0xffef;
          start_work_pose(person);
          play_sound(person,1,0x10);
          person->render_flags = person->render_flags & 0xffef;
          uVar12 = game_state.random * 0x24a1 + 0x24df;
          uVar17 = uVar12 >> 0xd;
          frame_77.local_44 = uVar17 | uVar12 * 0x80000;
          game_state.random = frame_77.local_44;
          person->timer = ((ushort)uVar17 & 0xf) + 8;
        }
        shake_building((T_building *)person2,6);
        mark_building_attacked(person2);
        if ((person->flags4 & 0x800) == 0) {
          damage_building_by_person((T_building *)person2,(T_object *)person);
        }
        sVar11 = person->timer + -1;
        person->timer = sVar11;
        if (sVar11 < 1) {
          person->animation_mode = 0x17;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
        break;
      case 0x34:
        if ((person->assignment & 0x10) != 0) {
          frame_77.local_2c.height = 0;
          frame_77.local_2c.x = (person2->x & 0xfe00) + 0x100;
          frame_77.local_2c.y = (person2->y & 0xfe00) + 0x100;
          uVar12 = game_state.random * 0x24a1 + 0x24df;
          uVar17 = uVar12 >> 0xd;
          game_state.random = uVar17 | uVar12 * 0x80000;
          angle = (ushort)uVar17 & 0x7ff;
          PART(frame_77.local_4c,4,4) = game_state.random;
          move_by_angle(&frame_77.local_2c,angle,building_types[0x13].site_radius);
          frame_77.local_64 = CONCAT11((char)(frame_77.local_2c.y >> 8),(char)(frame_77.local_2c.x >> 8));
          uVar10 = (&game_state.cells[0].building)[((frame_77.local_64 & 0xfe) * 2 | frame_77.local_64 & 0xfe00) * 2];
          PART(frame_77.local_4c,0,2) = frame_77.local_2c.x;
          PART(frame_77.local_4c,2,2) = frame_77.local_2c.y;
          while (frame_77.local_2c.x = (ushort)frame_77.local_4c, frame_77.local_2c.y = PART(frame_77.local_4c,2,2), (uVar10 & 0x3ff) != 0)
          {
            move_by_angle(&frame_77.local_2c,angle,0x20);
            frame_77.local_64 = CONCAT11((char)(frame_77.local_2c.y >> 8),(char)(frame_77.local_2c.x >> 8));
            PART(frame_77.local_4c,0,2) = frame_77.local_2c.x;
            PART(frame_77.local_4c,2,2) = frame_77.local_2c.y;
            uVar10 = (&game_state.cells[0].building)
                     [((frame_77.local_64 & 0xfe) * 2 | frame_77.local_64 & 0xfe00) * 2];
          }
          set_planned_person_destination(person,&frame_77.local_4c);
          uVar4 = *(undefined4 *)&person2->x;
          person->anchor_x = (short)uVar4;
          person->anchor_y = (short)((uint)uVar4 >> 0x10);
          person->anchor_x = ((ushort)uVar4 & 0xfe00) + 0x100;
          person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
          person->resting_slot = person->resting_slot & 0xf0;
          person->resting_slot = 0;
        }
        cVar8 = walk_to_goal(person);
        if (cVar8 != '\0') {
          person->animation_mode = 0x35;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
        break;
      case 0x35:
        if ((person->assignment & 0x10) != 0) {
          person->assignment = person->assignment & 0xffef;
          start_work_pose(person);
          uVar17 = (uint)(ushort)(person2->x - person->x);
          uVar12 = (uint)(ushort)(person2->y - person->y);
          if (0x7fff < uVar17) {
            uVar17 = uVar17 - 0x10000;
          }
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          uVar10 = calc_angle(uVar17,-uVar12);
          release_route((T_object *)person);
          person->turn_to_x = uVar10 & 0x7ff;
          uVar17 = person->flags2;
          person->flags2 = uVar17 | 0x80;
          person->flags2 = uVar17 | 0x1080;
        }
        shake_building((T_building *)person2,6);
        mark_building_attacked(person2);
        if ((person->flags4 & 0x800) == 0) {
          damage_building_by_person((T_building *)person2,(T_object *)person);
        }
        if (person->model == 5) {
          drop_spy_disguise(person);
        }
      }
      if (frame_77.local_71 != '\0') {
        person->animation_mode = 0x17;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case 4:
    case 5:
      if ((person2->class != 9) ||
         ((*(ushort *)((int)person2->orders + 7) != 0 || (person2->tribe == person->tribe))))
      goto LAB_0051bb95;
      if (bVar13 == 4) {
        if ((person->flags2 & 0x40000000) != 0) {
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          person->timer = 0x40;
          person->animation_mode = 3;
          person->flags2 = person->flags2 & 0xbfffffff;
        }
        psVar1 = &person->timer;
        *psVar1 = *psVar1 + -1;
        if (*psVar1 < 0) goto LAB_0051bb95;
        cVar8 = approach_plan_inside(person);
        if (cVar8 != '\0') {
          person->substate = 5;
          person->flags2 = person->flags2 | 0x40000000;
        }
      }
      else if (bVar13 == 5) {
        if ((person->flags2 & 0x40000000) != 0) {
          person->speed = 0;
          person->flags2 = person->flags2 & 0xbfffffff;
          if (person->cargo == 0) {
            set_person_animation
                      (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x3f));
            person->frame = 0;
            person->frame_time = (short)draw_types[person->draw_type].frame_count;
          }
          else {
            set_person_animation
                      (person,(ushort)*(byte *)(person_animation_rows + person->model + 0x24));
          }
          *(byte *)&person->assignment = (byte)person->assignment | 0x80;
          person->timer = 0x12;
        }
        uVar9 = *(undefined1 *)((int)&person->x + 1);
        uVar2 = *(undefined1 *)((int)&person->y + 1);
        frame_77.local_60 = CONCAT11(uVar2,uVar9);
        if (((&game_state.cells[0].building)[((frame_77.local_60 & 0xfe) * 2 | frame_77.local_60 & 0xfe00) * 2] &
            0x3ff) != person2->id) goto LAB_0051bb95;
        sVar11 = person->timer + -1;
        person->timer = sVar11;
        if ((sVar11 < 1) && (local_7a = '\x01', (person->flags4 & 0x800) == 0)) {
          uVar10 = CONCAT11(uVar2,uVar9);
          frame_77.local_52 = uVar10 & 0xfefe;
          frame_77.local_30 = CONCAT22(PART(frame_77.local_30,2,2),uVar10) & 0xfffffefe;
          apply_plan_to_ground(frame_77.local_30,0,0,0,3);
        }
      }
      break;
    case 10:
    case 0xb:
      if (bVar13 == 10) {
        if (person2->life < 1) goto LAB_0051b85c;
      }
      else if ((bVar13 == 0xb) && ((person2->class != 2 || (person2->tribe == person->tribe)))) {
LAB_0051b85c:
        local_7a = '\x01';
      }
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        cVar8 = firewarrior_can_shoot(person,person2,0);
        if (cVar8 == '\0') {
          local_7a = '\x01';
        }
        else {
          bVar13 = 0x2d;
          if (person->disguise == 0) {
            if (person->vehicle == 0) {
              person->speed = 0;
            }
            else {
              stop_person_movement(person);
            }
            person->flags2 = person->flags2 | 0x80;
            uVar17 = (uint)(ushort)(person2->x - person->x);
            uVar12 = (uint)(ushort)(person2->y - person->y);
            if (0x7fff < uVar17) {
              uVar17 = uVar17 - 0x10000;
            }
            if (0x7fff < uVar12) {
              uVar12 = uVar12 - 0x10000;
            }
            uVar10 = calc_angle(uVar17,-uVar12);
            uVar10 = uVar10 & 0x7ff;
            if ((person->flags2 & 0x80) != 0) {
              person->turn_to_x = uVar10;
            }
            person->heading = uVar10;
            if ((person->flags2 & 0x8000) != 0) {
              uVar10 = uVar10 + 0x400 & 0x7ff;
            }
            person->angle = uVar10;
            bVar13 = 0x2c;
          }
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          person->animation_mode = bVar13;
        }
      }
      if (local_7a == '\0') {
        bVar13 = person->animation_mode;
        if (bVar13 == 0x28) {
          if ((person->assignment & 0x10) != 0) {
            person->assignment = person->assignment & 0xffef;
            set_person_animation_row(person,0xf);
            person->frame_time = 1;
            person->frame = 0;
            person->frame = 0;
            *(byte *)&person->render_flags = (byte)person->render_flags | 2;
            person->frame_time = 1;
            person->timer = 6;
          }
          poVar15 = (T_object *)0x0;
          if (((person->target != 0) &&
              (poVar5 = object_by_id[person->target], (poVar5->flags2 & 1) == 0)) &&
             (poVar5->class != 0)) {
            poVar15 = poVar5;
          }
          if (poVar15 == (T_object *)0x0) {
            person->target = 0;
          }
          if (person->timer != 0) {
            person->timer = person->timer + -1;
          }
          if ((person->target == 0) || (person->timer < 1)) {
            pose_after_shot(person);
            goto LAB_0051bb95;
          }
        }
        else if (bVar13 == 0x2c) {
          uVar10 = person->assignment;
          person->assignment = uVar10 | 0x200;
          if ((uVar10 & 0x10) != 0) {
            person->assignment = uVar10 & 0xffef | 0x200;
            set_person_animation_row(person,0xf);
            cVar8 = '\0';
            person->frame = 0;
            person->frame_time = 1;
            frame_77.local_62 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
            for (ppVar3 = (T_person *)
                          object_by_id
                          [(short)(&game_state.cells[0].first_object)
                                  [((frame_77.local_62 & 0xfe) * 2 | frame_77.local_62 & 0xfe00) * 2]];
                ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)object_by_id[ppVar3->cell_next]) {
              if ((((person != ppVar3) && (ppVar3->class == 1)) && (ppVar3->model == 6)) &&
                 (ppVar3->tribe == person->tribe)) {
                ppVar3->disguise = ppVar3->disguise - cVar8;
                cVar8 = cVar8 + '\x01';
              }
            }
            if ((person->vehicle == 0) || (bVar7 = true, (person->flags4 & 0x2000000) == 0)) {
              bVar7 = false;
            }
            if (bVar7) {
              person->speed = person->speed / 2;
            }
            else {
              person->speed = 0;
            }
            person->timer =
                 (draw_types[person->draw_type].step + 1) *
                 (ushort)animation_directions[(short)person->sprite].frame_count;
            uVar10 = launch_firewarrior_volley(person,(T_object *)person2,0);
            person->target = uVar10;
          }
          poVar15 = (T_object *)0x0;
          if (((person->target != 0) &&
              (poVar5 = object_by_id[person->target], (poVar5->flags2 & 1) == 0)) &&
             (poVar5->class != 0)) {
            poVar15 = poVar5;
          }
          if (poVar15 == (T_object *)0x0) {
            person->target = 0;
          }
          if ((person->timer != 0) &&
             (sVar11 = person->timer + -1, person->timer = sVar11, sVar11 == 0)) {
            person->animation_mode = 0x28;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
        else if (bVar13 == 0x2d) {
          if ((person->assignment & 0x10) != 0) {
            person->timer = 0x20;
            person->assignment = person->assignment & 0xffef;
          }
          sVar11 = person->timer + -1;
          person->timer = sVar11;
          if ((sVar11 < 1) || (person->disguise == 0)) goto LAB_0051bb95;
        }
      }
    }
  }
  bVar13 = 0;
  if (frame_77.local_72 != '\0') {
    uVar9 = engagement_range(person);
    frame_77.local_6d = '\0';
    frame_77.local_24.command = 0x15;
    frame_77.local_24.flags = 0;
    frame_77.local_24.references = 0;
    frame_77.local_24.b = CONCAT11(uVar9,uVar9) & 0xfefe;
    uVar10 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    frame_77.local_54 = uVar10 & 0xfefe;
    PART(frame_77.local_24,4,4) = ((uVar10 & 0xfffe) & 0xfeff) << 0x10;
    uVar10 = select_attack_target(person,&frame_77.local_24,(int)&frame_77.local_69 + 2,0);
    if (uVar10 != 0) {
      switch(frame_77.local_69 >> 0x10 & 0xff) {
      case 1:
        bVar13 = 1;
        break;
      case 2:
        bVar13 = (-(person->model == 6) & 8U) + 2;
        break;
      case 3:
        bVar13 = (-(person->model == 6) & 8U) + 3;
        break;
      case 4:
        bVar13 = 4;
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->work_target = uVar10;
      person->substate = bVar13;
      cVar8 = begin_combat_pursuit(person,&frame_77.local_24,(int)(short)uVar10);
      if (cVar8 != '\0') {
        frame_77.local_6d = '\x01';
      }
    }
    local_7a = frame_77.local_6d;
    if (uVar10 == 0) {
      local_7a = '\x01';
    }
  }
  uVar17 = frame_77.local_77;
  if (local_7a != '\0') {
    person->substate = 0;
    person->flags2 = person->flags2 | 0x40000000;
    if (frame_77.local_6f == '\0') {
      return local_78;
    }
    return 1;
  }
  if (frame_77.local_73 == '\0') {
    if (PART(frame_77.local_77,2,1) == '\0') {
      return local_78;
    }
    uVar12 = frame_77.local_77 >> 0x18;
    frame_77.local_77 = frame_77.local_77 & 0xffffff00;
    uVar6 = frame_77.local_77;
    ((B3 *)((uint8_t *)&(frame_77.local_77) + 1))->v = SUB43(uVar17,1);
    if ((char)uVar12 == '\0') {
      if (frame_77.local_6e != '\0') {
        frame_77.local_77 = CONCAT31(((B3 *)((uint8_t *)&(frame_77.local_77) + 1))->v,2);
        uVar6 = frame_77.local_77;
      }
    }
    else {
      frame_77.local_77 = CONCAT31(((B3 *)((uint8_t *)&(frame_77.local_77) + 1))->v,1);
      uVar6 = frame_77.local_77;
    }
    frame_77.local_77 = uVar6;
    start_meeting(person,person2,(byte)frame_77.local_77);
    return local_78;
  }
  cVar8 = join_melee_group(person,(int)person2);
  if (cVar8 != '\0') {
    return local_78;
  }
  person->substate = 7;
LAB_0051be2d:
  person->flags2 = person->flags2 | 0x40000000;
  return local_78;
}
