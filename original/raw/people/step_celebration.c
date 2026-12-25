#include "../original.h"

// 004e0af0
/* WARNING: Removing unreachable block (ram,0x004e243c) */
/* WARNING: Removing unreachable block (ram,0x004e0fbf) */
/* WARNING: Removing unreachable block (ram,0x004e10b3) */
/* WARNING: Removing unreachable block (ram,0x004e215c) */
/* WARNING: Removing unreachable block (ram,0x004e2152) */
/* WARNING: Removing unreachable block (ram,0x004e20b5) */
/* WARNING: Removing unreachable block (ram,0x004e1b8e) */
/* WARNING: Removing unreachable block (ram,0x004e1b84) */
/* WARNING: Removing unreachable block (ram,0x004e2446) */
/* WARNING: Removing unreachable block (ram,0x004e10bd) */
/* WARNING: Removing unreachable block (ram,0x004e0fc9) */
/* WARNING: Removing unreachable block (ram,0x004e20bf) */
/* State 41: celebrate a victory with dances, shots, circles and chains of people. */

uint step_celebration(T_person *person)

{
  short *psVar1;
  char cVar2;
  char cVar3;
  undefined4 uVar4;
  T_object *poVar5;
  T_person *ppVar6;
  ulonglong uVar7;
  bool bVar8;
  T_person *ppVar9;
  char cVar10;
  ushort uVar11;
  ushort uVar12;
  ushort uVar13;
  ushort uVar14;
  ushort uVar15;
  ushort uVar16;
  char cVar17;
  ushort uVar18;
  short sVar19;
  undefined1 *puVar20;
  uint extraout_EAX;
  int iVar21;
  undefined2 uVar24;
  uint extraout_EAX_00;
  uint extraout_EAX_01;
  uint uVar22;
  uint uVar23;
  byte bVar25;
  T_person *ppVar26;
  T_object *poVar27;
  int iVar28;
  int *piVar29;
  short *psVar30;
  uint uVar31;
  T_object *poVar32;
  bool bVar33;
  undefined2 local_ee;
  undefined2 local_ec;
  undefined2 local_ea;
  undefined2 local_e6;
  undefined2 local_e4;
  ushort local_e2;
  ushort local_e0;
  ushort local_de;
  uint local_dc;
  int local_d8;
  int local_d4;
  uint local_d0;
  uint local_cc;
  uint local_c8;
  uint local_c4;
  uint local_c0;
  uint local_b8;
  uint local_b4;
  uint local_b0;
  uint local_ac;
  undefined1 *local_a4;
  int local_9c;
  uint local_98;
  uint local_94;
  uint local_90;
  uint local_8c;
  uint local_88;
  uint local_84;
  uint local_80;
  int local_7c;
  int local_78;
  uint local_74;
  uint local_70;
  int local_6c;
  T_position local_64;
  ushort local_5c;
  ushort uStack_5a;
  short local_58;
  undefined4 local_54;
  int local_50 [3];
  ushort local_44;
  int local_40;
  ushort local_3c;
  int local_38;
  ushort local_34;
  int local_30;
  ushort local_2c;
  int local_28;
  ushort local_24;
  int local_20;
  ushort local_1c;
  int local_18;
  ushort local_14;
  int local_10;
  ushort local_c;
  int local_8;
  ushort local_4;

  local_d0 = (uint)person->substate;
  switch(local_d0) {
  case 0:
    local_d0 = person->flags2;
    if ((local_d0 & 0x40000000) != 0) {
      person->idle_turns = 0;
      iVar21 = (int)person->cargo;
      person->link = 0;
      person->target = 0;
      person->flags2 = local_d0 & 0xbfffffff;
      if (iVar21 != 0) {
        if (0 < iVar21) {
          do {
            poVar27 = create_object(5,0xb,0xff,(T_position *)&person->x);
            if (poVar27 == (T_object *)0x0) break;
            iVar21 = iVar21 + -100;
            play_sound(person,0xb,0);
          } while (0 < iVar21);
        }
        if (iVar21 < 0) {
          iVar21 = 0;
        }
        person->cargo = (short)iVar21;
      }
      person->speed = 0;
      uVar18 = (person->cargo == 0) - 1 & 4;
      if (((person->flags2 & 0x80000) != 0) && (uVar18 = 0xc, (person->flags4 & 0x400) == 0)) {
        uVar18 = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar18 * 9]);
      if ((person->flags2 & 0x800000) != 0) {
        local_e4 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
        leave_building_slot(object_by_id
                            [(&game_state.cells[0].building)
                             [((local_e4 & 0xfe) * 2 | local_e4 & 0xfe00) * 2] & 0x3ff],(int)person)
        ;
        person->flags2 = person->flags2 & 0xffffffef;
      }
      if (person->model == 7) {
        local_d0 = 8;
      }
      else {
        local_d0 = (-(uint)(person->vehicle == 0) & 0xfffffffa) + 7;
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->substate = (byte)local_d0;
    }
    break;
  case 1:
    bVar33 = false;
    bVar8 = false;
    local_d8 = 0;
    if ((person->flags2 & 0x40000000) != 0) {
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->timer = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->animation_mode = 0;
      person->order_aux = 0;
    }
    bVar25 = person->animation_mode;
    if (bVar25 == 0) {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        local_80 = uVar23 | uVar22 * 0x80000;
        bVar25 = ((byte)uVar23 & 7) + 8;
        game_state.random = local_80;
        person->order_phase = bVar25;
        person->timer = (short)(char)bVar25;
        set_person_animation(person,person_animation_rows[person->model + 0xe1]);
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        local_84 = uVar22 >> 0xd | uVar22 * 0x80000;
        sVar19 = (short)((int)movement_types[person->physics].speed + local_84 % uVar23);
        game_state.random = local_84;
        person->speed = sVar19;
        if ((person->flags3 & 0x80000) != 0) {
          person->speed = sVar19 * 2;
        }
        bVar8 = true;
      }
      bVar33 = true;
      bVar25 = person->order_phase - 1;
      person->order_phase = bVar25;
      if ((char)bVar25 < '\x01') {
        local_d8 = 1;
      }
    }
    else if (bVar25 == 1) {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        local_88 = uVar23 | uVar22 * 0x80000;
        game_state.random = local_88;
        person->order_phase = ((byte)uVar23 & 0xf) + 0x10;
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
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        local_8c = uVar22 >> 0xd | uVar22 * 0x80000;
        sVar19 = (short)((int)movement_types[person->physics].speed + local_8c % uVar23);
        game_state.random = local_8c;
        person->speed = sVar19;
        if ((person->flags3 & 0x80000) != 0) {
          person->speed = sVar19 * 2;
        }
        person->speed = person->speed / 3;
      }
      bVar33 = true;
      bVar25 = person->order_phase - 1;
      person->order_phase = bVar25;
      if ((char)bVar25 < '\x01') {
        local_d8 = 1;
      }
    }
    else if (bVar25 == 2) {
      if ((person->assignment & 0x10) != 0) {
        person->speed = 0;
        person->assignment = person->assignment & 0xffef;
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        uVar23 = uVar22 >> 0xd;
        local_90 = uVar23 | uVar22 * 0x80000;
        game_state.random = local_90;
        person->order_phase = ((byte)uVar23 & 0xf) + 0x10;
        set_person_animation(person,person_animation_rows[person->model + 0x1b]);
      }
      if (((person->counter & 3) == 0) &&
         (ppVar6 = game_state.tribes[person->tribe].shaman, ppVar6 != (T_person *)0x0)) {
        uVar23 = (uint)(ushort)(ppVar6->x - person->x);
        uVar22 = (uint)(ushort)(ppVar6->y - person->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        uVar18 = calc_angle(uVar23,-uVar22);
        release_route((T_object *)person);
        person->turn_x = uVar18 & 0x7ff;
        uVar23 = person->flags2;
        person->flags2 = uVar23 | 0x80;
        person->flags2 = uVar23 | 0x1080;
      }
      bVar25 = person->order_phase - 1;
      person->order_phase = bVar25;
      if ((char)bVar25 < '\x01') {
        local_d8 = 1;
      }
    }
    if (((bVar33) || (bVar8)) &&
       ((sVar19 = person->timer + -1, person->timer = sVar19, sVar19 < 1 || (bVar8)))) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      local_94 = uVar23 | uVar22 * 0x80000;
      game_state.random = local_94;
      person->timer = ((ushort)uVar23 & 0xf) + 6;
      uVar23 = (uint)(ushort)(person->anchor_x - person->x);
      uVar22 = (uint)(ushort)(person->anchor_y - person->y);
      if (0x7fff < uVar23) {
        uVar23 = uVar23 - 0x10000;
      }
      if (0x7fff < uVar22) {
        uVar22 = uVar22 - 0x10000;
      }
      uVar18 = calc_angle(uVar23,-uVar22);
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      uVar7 = (ulonglong)game_state.random;
      local_98 = game_state.random;
      release_route((T_object *)person);
      person->turn_x = (short)(uVar7 % 0x58e) + -0x2c7 + (uVar18 & 0x7ff) & 0x7ff;
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
    }
    iVar21 = 0;
    local_dc = (uint)person->animation_mode;
    if ((local_d8 == 0) && (local_dc == 1)) {
      local_e6 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      iVar28 = 0;
      ppVar9 = (T_person *)0x0;
      for (ppVar6 = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_e6 & 0xfe) * 2 | local_e6 & 0xfe00) * 2]];
          ppVar6 != (T_person *)0x0; ppVar6 = (T_person *)object_by_id[ppVar6->cell_next]) {
        ppVar26 = ppVar9;
        if ((((person != ppVar6) && (ppVar6->class == 1)) && (person->tribe == ppVar6->tribe)) &&
           (ppVar6->state == 0x29)) {
          bVar25 = ppVar6->substate;
          if (bVar25 == 1) {
            if ((ppVar6->animation_mode == 1) || (ppVar6->animation_mode == 0)) {
              iVar21 = iVar21 + 1;
            }
          }
          else {
            ppVar26 = ppVar6;
            if ((bVar25 != 3) && (ppVar26 = ppVar9, bVar25 == 4)) {
              iVar28 = iVar28 + 1;
            }
          }
        }
        ppVar9 = ppVar26;
      }
      if ((iVar28 < 7) && ((ppVar9 != (T_person *)0x0 || (2 < iVar21)))) {
        person->speed = 0;
        if (ppVar9 == (T_person *)0x0) {
          person->substate = 3;
        }
        else {
          person->substate = 4;
        }
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    local_d0 = 0;
    iVar21 = 0;
    if (local_d8 == 0) break;
    bVar25 = person->order_aux;
    local_9c = 0;
    local_a4 = (undefined1 *)0x0;
    person->order_aux = bVar25 + 1;
    puVar20 = (undefined1 *)0x0;
    if (bVar25 < 4) {
      local_e2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
      PART(local_ee,0,1) = (char)local_e2;
      cVar10 = (char)local_ee;
      PART(local_ee,1,1) = (char)(local_e2 >> 8);
      cVar17 = PART(local_ee,1,1);
      PART(local_ee,1,1) = PART(local_ee,1,1) + '\x02';
      local_ee = CONCAT11(PART(local_ee,1,1),(char)local_ee + -2);
      uVar18 = local_ee;
      local_44 = local_ee;
      local_ee = CONCAT11(PART(local_ee,1,1),cVar10);
      uVar11 = local_ee;
      local_3c = local_ee;
      cVar2 = cVar10 + '\x02';
      local_ee = CONCAT11(PART(local_ee,1,1),cVar2);
      uVar12 = local_ee;
      local_34 = local_ee;
      local_ee = CONCAT11(cVar17,cVar2);
      uVar13 = local_ee;
      local_2c = local_ee;
      cVar3 = cVar17 + -2;
      local_ee = CONCAT11(cVar3,cVar2);
      uVar14 = local_ee;
      local_24 = local_ee;
      local_ee = CONCAT11(cVar3,cVar10);
      uVar15 = local_ee;
      local_1c = local_ee;
      local_ee = CONCAT11(cVar3,cVar10 + -2);
      uVar16 = local_ee;
      local_14 = local_ee;
      local_ee = CONCAT11(cVar17,cVar10 + -2);
      local_c = local_ee;
      local_4 = local_e2;
      local_50[2] = ((uVar18 & 0xfe) * 2 | uVar18 & 0xfe00) * 4 + 0x8a03e4;
      local_40 = ((uVar11 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
      local_38 = ((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 4 + 0x8a03e4;
      local_30 = ((uVar13 & 0xfe) * 2 | uVar13 & 0xfe00) * 4 + 0x8a03e4;
      local_28 = ((uVar14 & 0xfe) * 2 | uVar14 & 0xfe00) * 4 + 0x8a03e4;
      local_20 = ((uVar15 & 0xfe) * 2 | uVar15 & 0xfe00) * 4 + 0x8a03e4;
      local_18 = ((uVar16 & 0xfe) * 2 | uVar16 & 0xfe00) * 4 + 0x8a03e4;
      local_10 = ((local_ee & 0xfe) * 2 | local_ee & 0xfe00) * 4 + 0x8a03e4;
      local_8 = ((local_e2 & 0xfe) * 2 | local_e2 & 0xfe00) * 4 + 0x8a03e4;
      local_54 = DAT_005d4858;
      local_50[0] = DAT_005d485c;
      piVar29 = local_50 + 2;
      local_50[1] = DAT_005d4860;
      do {
        for (ppVar6 = (T_person *)object_by_id[*(short *)(*piVar29 + 6)]; ppVar6 != (T_person *)0x0;
            ppVar6 = (T_person *)object_by_id[ppVar6->cell_next]) {
          if ((((person != ppVar6) && (ppVar6->class == 1)) && (person->tribe == ppVar6->tribe)) &&
             (((ppVar6->state == 0x29 && (ppVar6->substate == 1)) &&
              (iVar28 = calc_squared_distance_toroidal
                                  ((T_position *)&person->x,(T_position *)&ppVar6->x), iVar28 < 0x27101)
              ))) {
            iVar21 = iVar21 + 1;
            *(short *)(local_50 + (ppVar6->animation_mode - 1)) =
                 (short)local_50[ppVar6->animation_mode - 1] +
                 (short)*(char *)((int)local_50 + (uint)ppVar6->animation_mode * 4 + -1);
          }
        }
        piVar29 = piVar29 + 2;
      } while (piVar29 < &stack0x00000000);
      puVar20 = (undefined1 *)register0x00000010;
      if (iVar21 == 0) goto LAB_004e15d9;
      do {
        bVar33 = true;
        iVar21 = 2;
        psVar30 = (short *)&local_54;
        do {
          psVar1 = psVar30 + 2;
          if (*psVar1 < *psVar30) {
            uVar4 = *(undefined4 *)psVar1;
            *(undefined4 *)psVar1 = *(undefined4 *)psVar30;
            *(undefined4 *)psVar30 = uVar4;
            bVar33 = false;
          }
          iVar21 = iVar21 + -1;
          psVar30 = psVar1;
        } while (iVar21 != 0);
      } while (!bVar33);
      puVar20 = (undefined1 *)(local_54 >> 0x10 & 0xff);
      local_a4 = puVar20;
    }
    else {
LAB_004e15d9:
      local_9c = 1;
    }
    if ((local_9c != 0) && (person->order_aux = 0, local_dc == 0)) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      game_state.random = uVar23 | uVar22 * 0x80000;
      puVar20 = (undefined1 *)0x2;
      local_a4 = puVar20;
      if (((byte)uVar23 & 7) < 4) {
        puVar20 = (undefined1 *)0x1;
        local_a4 = puVar20;
      }
    }
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    local_d0 = CONCAT31((int3)((uint)puVar20 >> 8),(byte)local_a4);
    person->animation_mode = (byte)local_a4;
    if ((person->model == 6) &&
       (uVar22 = game_state.random * 0x24a1 + 0x24df, uVar23 = uVar22 >> 0xd,
       local_d0 = uVar23 | uVar22 * 0x80000, game_state.random = local_d0, (uVar23 & 3) == 0)) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 2:
    if ((person->flags2 & 0x40000000) != 0) {
      person->animation_mode = 1;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    local_d0 = (uint)person->animation_mode;
    if (local_d0 == 1) {
      uVar18 = person->assignment;
      local_d0 = (uint)uVar18;
      if ((uVar18 & 0x10) != 0) {
        person->speed = 0;
        person->assignment = uVar18 & 0xffef;
        sVar19 = 0xf;
        if (((person->flags2 & 0x80000) != 0) && (sVar19 = 0xc, (person->flags4 & 0x400) == 0)) {
          sVar19 = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + sVar19 * 9]);
        person->frame = 0;
        person->frame_time = 1;
        person->timer =
             (draw_types[person->draw_type].step + 1) *
             (ushort)vstart_related[(short)person->sprite].frame_count;
        local_64.x = person->x;
        local_64.y = person->y;
        local_64.height = person->height;
        move_by_angle(&local_64,person->heading,0x500);
        local_64.height = local_64.height + 0xc00;
        local_d0 = launch_firewarrior_volley(person,(T_object *)0x0,(uint)&local_64);
      }
      psVar30 = &person->timer;
      *psVar30 = *psVar30 + -1;
      if (*psVar30 == 0) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
    }
    else if (local_d0 == 2) {
      uVar18 = person->assignment;
      local_d0 = (uint)uVar18;
      if ((uVar18 & 0x10) != 0) {
        person->assignment = uVar18 & 0xffef;
        sVar19 = 0xf;
        if (((person->flags2 & 0x80000) != 0) && (sVar19 = 0xc, (person->flags4 & 0x400) == 0)) {
          sVar19 = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + sVar19 * 9]);
        person->frame_time = 1;
        person->frame = 0;
        person->frame = 0;
        *(byte *)&person->render_flags = (byte)person->render_flags | 2;
        person->frame_time = 1;
        person->timer = 0x10;
        local_d0 = extraout_EAX;
      }
      psVar30 = &person->timer;
      *psVar30 = *psVar30 + -1;
      if (*psVar30 == 0) {
        person->substate = 1;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    break;
  case 3:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      local_ac = uVar23 | uVar22 * 0x80000;
      game_state.random = local_ac;
      person->order_phase = ((byte)uVar23 & 0x1f) + 0x28;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      local_b0 = uVar23 | uVar22 * 0x80000;
      game_state.random = local_b0;
      person->timer = (ushort)uVar23 & 0x7ff;
      if (person->cargo == 0) {
        set_person_animation(person,(ushort)*(byte *)(person_animation_rows + person->model + 0x3f))
        ;
        person->frame = 0;
        person->frame_time = (short)draw_types[person->draw_type].frame_count;
      }
      else {
        set_person_animation(person,(ushort)*(byte *)(person_animation_rows + person->model + 0x24))
        ;
      }
      *(byte *)&person->assignment = (byte)person->assignment | 0x80;
      uVar23 = (int)movement_types[person->physics].speed >> 2;
      if (uVar23 == 0) {
        uVar23 = 1;
      }
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      local_b4 = uVar22 >> 0xd | uVar22 * 0x80000;
      sVar19 = movement_types[person->physics].speed + (short)(local_b4 % uVar23);
      game_state.random = local_b4;
      person->speed = sVar19;
      if ((person->flags3 & 0x80000) != 0) {
        person->speed = sVar19 * 2;
      }
    }
    uVar18 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    local_d4 = 0;
    uVar22 = (uVar18 & 0xfe) * 2 | uVar18 & 0xfe00;
    poVar27 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar22 * 2]];
    uVar23 = uVar22;
    while (poVar27 != (T_object *)0x0) {
      if ((((poVar27->class == 1) && (person->tribe == poVar27->tribe)) && (poVar27->state == 0x29))
         && ((poVar27->substate == 3 || (poVar27->substate == 4)))) {
        poVar27->flags3 = poVar27->flags3 | 0x10;
        local_d4 = local_d4 + 1;
      }
      uVar23 = (uint)poVar27->cell_next;
      poVar27 = object_by_id[uVar23];
    }
    if (local_d4 == 0) {
      person->order_phase = 0;
    }
    else {
      local_6c = (int)(0x800 / (longlong)local_d4);
      PART(uVar23,0,2) = person->x;
      PART(uVar23,2,2) = person->y;
      uVar31 = (uint)person->timer;
      local_64.height = person->height;
      local_5c = (short)(uVar23 & 0xfffffe00) + 0x100;
      uVar23 = CONCAT22((short)((uVar23 & 0xfffffe00) >> 0x10),PART(uVar23,2,2)) & 0xfffffe00;
      uStack_5a = (short)uVar23 + 0x100;
      uVar23 = CONCAT22((short)(uVar23 >> 0x10),uStack_5a);
      ppVar6 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar22 * 2]];
      while (ppVar6 != (T_person *)0x0) {
        local_58 = local_64.height;
        if ((ppVar6->flags3 & 0x10) != 0) {
          ppVar6->flags3 = ppVar6->flags3 & 0xffffffef;
          uVar23 = ppVar6->flags2;
          ppVar6->flags2 = uVar23 | 0x200;
          ppVar6->flags2 = uVar23 | 0x200200;
          local_64.x = local_5c;
          local_64.y = uStack_5a;
          move_by_angle(&local_64,(ushort)uVar31,0x80);
          local_e0 = local_64.x;
          local_de = local_64.y;
          uVar23 = (int)(short)local_64.x - (int)(short)ppVar6->x;
          uVar22 = (int)uVar23 >> 0x1f;
          if (((int)((uVar23 ^ uVar22) - uVar22) < 0xc) &&
             (uVar23 = (int)(short)local_64.y - (int)(short)ppVar6->y, uVar22 = (int)uVar23 >> 0x1f,
             (int)((uVar23 ^ uVar22) - uVar22) < 0xc)) {
            ppVar6->speed = 0;
            uVar23 = (uint)(ushort)(local_5c - ppVar6->x);
            uVar22 = (uint)(ushort)(uStack_5a - ppVar6->y);
            if (0x7fff < uVar23) {
              uVar23 = uVar23 - 0x10000;
            }
            if (0x7fff < uVar22) {
              uVar22 = uVar22 - 0x10000;
            }
            uVar18 = calc_angle(uVar23,-uVar22);
            uVar18 = uVar18 & 0x7ff;
            release_route((T_object *)ppVar6);
            uVar23 = ppVar6->flags2;
            ppVar6->flags2 = uVar23 | 0x80;
            ppVar6->flags2 = uVar23 | 0x1080;
            ppVar6->turn_x = uVar18;
            ppVar6->heading = uVar18;
            if ((ppVar6->flags2 & 0x8000) == 0) {
              ppVar6->angle = uVar18;
            }
            else {
              ppVar6->angle = uVar18 + 0x400 & 0x7ff;
            }
          }
          else {
            set_direct_person_destination(ppVar6,(uint *)&local_e0);
            if (ppVar6->speed == 0) {
              uVar23 = (int)movement_types[ppVar6->physics].speed >> 2;
              if (uVar23 == 0) {
                uVar23 = 1;
              }
              uVar22 = game_state.random * 0x24a1 + 0x24df;
              local_b8 = uVar22 >> 0xd | uVar22 * 0x80000;
              sVar19 = (short)((int)movement_types[ppVar6->physics].speed + local_b8 % uVar23);
              game_state.random = local_b8;
              ppVar6->speed = sVar19;
              if ((ppVar6->flags3 & 0x80000) != 0) {
                ppVar6->speed = sVar19 * 2;
              }
            }
          }
          uVar31 = uVar31 + local_6c & 0x7ff;
        }
        uVar23 = (uint)ppVar6->cell_next;
        local_64.height = local_58;
        ppVar6 = (T_person *)object_by_id[uVar23];
      }
      if (5 < local_d4) {
        person->substate = 5;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    if ((person->counter & 7) == 0) {
      uVar23 = CONCAT22((short)(uVar23 >> 0x10),person->timer + 0x5b) & 0xffff07ff;
      person->timer = (short)uVar23;
    }
    bVar25 = person->order_phase - 1;
    local_d0 = CONCAT31((int3)(uVar23 >> 8),bVar25);
    person->order_phase = bVar25;
    if ((char)bVar25 < '\x01') {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 4:
    local_ea = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    iVar21 = 0;
    poVar5 = (T_object *)0x0;
    for (poVar27 = object_by_id
                   [(short)(&game_state.cells[0].first_object)
                           [((local_ea & 0xfe) * 2 | local_ea & 0xfe00) * 2]];
        poVar27 != (T_object *)0x0; poVar27 = object_by_id[poVar27->cell_next]) {
      poVar32 = poVar5;
      if (((poVar27->class == 1) && (person->tribe == poVar27->tribe)) &&
         ((poVar27->state == 0x29 &&
          ((poVar32 = poVar27, poVar27->substate != 3 && (poVar32 = poVar5, poVar27->substate == 4))
          )))) {
        iVar21 = iVar21 + 1;
      }
      poVar5 = poVar32;
    }
    local_d0 = 0;
    if ((poVar5 == (T_object *)0x0) || (6 < iVar21)) {
      local_d0 = 1;
    }
    if (local_d0 == 0) {
      local_d0 = person->flags2;
      if ((local_d0 & 0x40000000) != 0) {
        person->flags2 = local_d0 & 0xbfffffff;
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
        uVar23 = (int)movement_types[person->physics].speed >> 2;
        if (uVar23 == 0) {
          uVar23 = 1;
        }
        uVar22 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar22 >> 0xd | uVar22 * 0x80000;
        local_d0 = (int)movement_types[person->physics].speed + game_state.random % uVar23;
        person->speed = (short)local_d0;
        if ((person->flags3 & 0x80000) != 0) {
          sVar19 = (short)local_d0 * 2;
          local_d0 = CONCAT22((short)(local_d0 >> 0x10),sVar19);
          person->speed = sVar19;
        }
        if (poVar5 != (T_object *)0x0) {
          local_d0 = CONCAT31((int3)(local_d0 >> 8),poVar5->frame);
          person->frame = poVar5->frame;
          person->frame_time = poVar5->frame_time;
        }
      }
    }
    else {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case 5:
    local_74 = 0;
    bVar33 = (person->flags2 & 0x40000000) != 0;
    if (bVar33) {
      person->flags2 = person->flags2 & 0xbfffffff;
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      local_c0 = uVar23 | uVar22 * 0x80000;
      game_state.random = local_c0;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->timer = ((ushort)uVar23 & 0xff) + 0x100;
      person->link = 0;
    }
    local_c8 = (uint)bVar33;
    local_dc = (uint)person->animation_mode;
    iVar21 = local_dc * 6;
    bVar33 = (person->assignment & 0x10) != 0;
    local_70 = (uint)celebration_chain_moves[iVar21 + 3];
    if (bVar33) {
      local_74 = (uint)celebration_chain_moves[iVar21 + 4];
      person->assignment = person->assignment & 0xffef;
      person->order_phase = celebration_chain_moves[iVar21];
    }
    bVar25 = person->order_phase - 1;
    person->order_phase = bVar25;
    if ((char)bVar25 < '\x01') {
      bVar25 = celebration_chain_moves[iVar21 + 2];
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->animation_mode = bVar25;
    }
    if (bVar33) {
      set_celebration_move(person,person->animation_mode);
    }
    if (local_74 != 0) {
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      uVar7 = (ulonglong)game_state.random;
      uVar18 = person->heading;
      local_c4 = game_state.random;
      release_route((T_object *)person);
      person->turn_x = (uVar18 + (short)(uVar7 % 0x471)) - 0x238 & 0x7ff;
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
    }
    local_78 = 1;
    iVar21 = (int)person->link;
    ppVar9 = (T_person *)object_by_id[iVar21];
    ppVar6 = person;
    while (ppVar26 = ppVar9, ppVar26 != (T_person *)0x0) {
      if ((ppVar26->state != 0x29) || (ppVar26->substate != 6)) {
        local_78 = 0;
        break;
      }
      if (bVar33) {
        set_celebration_move(ppVar26,(char)local_dc);
      }
      if (local_70 == 0) {
        uVar23 = (uint)(ushort)(ppVar6->x - ppVar26->x);
        uVar22 = (uint)(ushort)(ppVar6->y - ppVar26->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        uVar18 = calc_angle(uVar23,-uVar22);
        uVar18 = uVar18 & 0x7ff;
        release_route((T_object *)ppVar26);
        uVar23 = ppVar26->flags2;
        ppVar26->flags2 = uVar23 | 0x80;
        ppVar26->flags2 = uVar23 | 0x1080;
        ppVar26->turn_x = uVar18;
        ppVar26->heading = uVar18;
        if ((ppVar26->flags2 & 0x8000) != 0) {
          uVar18 = uVar18 + 0x400 & 0x7ff;
        }
        ppVar26->angle = uVar18;
      }
      else {
        uVar23 = ppVar26->flags2;
        ppVar26->flags2 = uVar23 | 0x200;
        ppVar26->flags2 = uVar23 | 0x200200;
        local_64.x = ppVar6->x;
        local_64.y = ppVar6->y;
        local_64.height = ppVar6->height;
        uVar23 = (uint)(ushort)(ppVar26->x - ppVar6->x);
        uVar22 = (uint)(ushort)(ppVar26->y - ppVar6->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        uVar18 = calc_angle(uVar23,-uVar22);
        move_by_angle(&local_64,uVar18 & 0x7ff,0x60);
        local_e0 = local_64.x;
        local_de = local_64.y;
        set_direct_person_destination(ppVar26,(uint *)&local_e0);
      }
      iVar21 = (int)ppVar26->link;
      ppVar6 = ppVar26;
      ppVar9 = (T_person *)object_by_id[iVar21];
    }
    uVar24 = (undefined2)((uint)iVar21 >> 0x10);
    if (local_78 == 0) {
      person->timer = 0;
    }
    else {
      if ((person->counter & 7) == 0) {
        local_c8 = 1;
      }
      if (local_c8 != 0) {
        local_7c = 0;
        ppVar6 = person;
        while (uVar24 = (undefined2)((uint)iVar21 >> 0x10), ppVar6 != (T_person *)0x0) {
          local_ec = CONCAT11((char)(ppVar6->y >> 8),(char)(ppVar6->x >> 8));
          uVar23 = (local_ec & 0xfe) * 2 | local_ec & 0xfe00;
          iVar21 = uVar23 * 4 + 0x8a03e4;
          if (local_7c != iVar21) {
            for (poVar27 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar23 * 2]];
                local_7c = iVar21, poVar27 != (T_object *)0x0;
                poVar27 = object_by_id[poVar27->cell_next]) {
              if ((((poVar27->class == 1) && (person->tribe == poVar27->tribe)) &&
                  (poVar27->state == 0x29)) &&
                 (((bVar25 = poVar27->substate, bVar25 == 1 || (bVar25 == 3)) ||
                  ((bVar25 == 4 || (bVar25 == 2)))))) {
                poVar27->substate = 6;
                poVar27->flags2 = poVar27->flags2 | 0x40000000;
                *(ushort *)&poVar27->field_0x72 = person->id;
                *(undefined2 *)&poVar27->field_0x74 = 0;
              }
            }
          }
          iVar21 = (int)ppVar6->link;
          ppVar6 = (T_person *)object_by_id[iVar21];
        }
      }
    }
    sVar19 = person->timer + -1;
    local_d0 = CONCAT22(uVar24,sVar19);
    person->timer = sVar19;
    if (sVar19 < 1) {
      person->flags2 = person->flags2 | 0x40000000;
      person->link = 0;
      person->substate = 1;
    }
    break;
  case 6:
    poVar27 = (T_object *)0x0;
    if (((person->target != 0) && (poVar5 = object_by_id[person->target], (poVar5->flags2 & 1) == 0)
        ) && (poVar5->class != 0)) {
      poVar27 = poVar5;
    }
    if ((poVar27 != (T_object *)0x0) && (poVar27->substate != 5)) {
      poVar27 = (T_object *)0x0;
    }
    local_d0 = person->flags2;
    if ((local_d0 & 0x40000000) == 0) {
LAB_004e23ac:
      if (poVar27 != (T_object *)0x0) break;
    }
    else {
      person->link = 0;
      local_d0 = local_d0 & 0xbfffffff;
      person->flags2 = local_d0;
      if (poVar27 != (T_object *)0x0) {
        if (*(short *)&poVar27->field_0x74 == 0) {
          local_d0 = CONCAT22((short)(local_d0 >> 0x10),person->id);
          *(ushort *)&poVar27->field_0x74 = person->id;
        }
        else {
          local_d0 = (uint)*(short *)&poVar27->field_0x74;
          ppVar6 = (T_person *)object_by_id[local_d0];
          while( true ) {
            if ((ppVar6 == (T_person *)0x0) || (person == ppVar6)) goto LAB_004e23ac;
            if (ppVar6->link == 0) break;
            local_d0 = (uint)ppVar6->link;
            ppVar6 = (T_person *)object_by_id[local_d0];
          }
          local_d0 = CONCAT22((short)(local_d0 >> 0x10),person->id);
          ppVar6->link = person->id;
        }
        goto LAB_004e23ac;
      }
    }
    person->link = 0;
    person->substate = 1;
    person->flags2 = person->flags2 | 0x40000000;
    person->target = 0;
    break;
  case 7:
    local_d0 = person->flags2;
    if ((local_d0 & 0x40000000) != 0) {
      person->flags2 = local_d0 & 0xbfffffff;
      set_person_animation(person,person_animation_rows[person->model + 0x1b]);
      local_d0 = extraout_EAX_00;
    }
    if ((person->counter & 3) == 0) {
      ppVar6 = game_state.tribes[person->tribe].shaman;
      local_d0 = 0;
      if (ppVar6 != (T_person *)0x0) {
        uVar23 = (uint)(ushort)(ppVar6->x - person->x);
        uVar22 = (uint)(ushort)(ppVar6->y - person->y);
        if (0x7fff < uVar23) {
          uVar23 = uVar23 - 0x10000;
        }
        if (0x7fff < uVar22) {
          uVar22 = uVar22 - 0x10000;
        }
        uVar18 = calc_angle(uVar23,-uVar22);
        release_route((T_object *)person);
        person->turn_x = uVar18 & 0x7ff;
        local_d0 = person->flags2;
        person->flags2 = local_d0 | 0x80;
        local_d0 = local_d0 | 0x1080;
        person->flags2 = local_d0;
      }
    }
    if (person->vehicle == 0) {
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
    break;
  case 8:
    uVar23 = person->flags2;
    if ((uVar23 & 0x40000000) != 0) {
      person->speed = 0;
      person->flags2 = uVar23 & 0xbfffffff;
      uVar18 = (person->cargo == 0) - 1 & 4;
      if (((person->flags2 & 0x80000) != 0) && (uVar18 = 0xc, (person->flags4 & 0x400) == 0)) {
        uVar18 = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar18 * 9]);
      person->timer = 0;
      uVar23 = extraout_EAX_01;
    }
    sVar19 = person->timer + -1;
    local_d0 = CONCAT22((short)(uVar23 >> 0x10),sVar19);
    person->timer = sVar19;
    if (sVar19 < 1) {
      uVar22 = game_state.random * 0x24a1 + 0x24df;
      uVar23 = uVar22 >> 0xd;
      local_cc = uVar23 | uVar22 * 0x80000;
      game_state.random = local_cc;
      person->timer = ((ushort)uVar23 & 0x1f) + 0x20;
      uVar23 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar23 >> 0xd | uVar23 * 0x80000;
      local_d0 = game_state.random;
      release_route((T_object *)person);
      uVar23 = person->flags2;
      person->flags2 = uVar23 | 0x80;
      person->flags2 = uVar23 | 0x1080;
      local_d0 = local_d0 & 0xffff07ff;
      person->turn_x = (ushort)local_d0;
    }
  }
  return local_d0 & 0xffffff00;
}
