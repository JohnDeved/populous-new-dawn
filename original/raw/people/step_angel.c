#include "../original.h"

// 004db980
/* Angel of Death: fly, choose a target and strike */

uint step_angel(T_person *person)

{
  short *psVar1;
  byte *pbVar2;
  byte bVar3;
  undefined2 uVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar8;
  undefined2 uVar9;
  T_person *ppVar7;
  undefined2 uVar10;
  bool bVar11;
  bool bVar12;
  bool bVar13;
  bool bVar14;
  bool bVar15;
  bool bVar16;
  bool bVar17;
  undefined1 uVar18;
  T_objs0_struct *poVar19;
  char cVar20;
  byte bVar21;
  ushort uVar22;
  short sVar23;
  T_person *ppVar24;
  undefined4 uVar25;
  T_person *extraout_EAX;
  int iVar26;
  uint extraout_EAX_00;
  undefined3 uVar30;
  undefined2 uVar31;
  undefined2 extraout_var;
  undefined2 extraout_var_00;
  uint uVar27;
  T_person *extraout_EAX_01;
  T_object *poVar28;
  T_person *extraout_EAX_02;
  int iVar29;
  ushort *puVar32;
  uint uVar33;
  byte bVar34;
  T_person *ppVar35;
  T_object *poVar36;
  ushort uVar37;
  bool bVar38;
  bool bVar39;
  undefined2 local_52;
  T_person *local_50;
  T_person *local_4c;
  T_person *local_38;
  undefined4 local_34;
  uint local_30;
  uint local_2c;
  uint local_28;
  uint local_24;
  uint local_20;
  T_person *local_1c;
  T_person *local_18;
  uint local_14;
  T_position local_10;
  T_coords_short_3 local_8;

  bVar15 = true;
  uVar4 = person->x;
  uVar8 = person->y;
  local_10.height = person->height;
  local_50 = (T_person *)0x0;
  uVar22 = person->work_target;
  ppVar24 = (T_person *)CONCAT22((short)((uint)&person->x >> 0x10),uVar22);
  bVar16 = false;
  bVar17 = false;
  bVar14 = false;
  if (((uVar22 != 0) && (ppVar24 = (T_person *)object_by_id[uVar22], (ppVar24->flags2 & 1) == 0)) &&
     (ppVar24->class != 0)) {
    local_50 = ppVar24;
  }
  local_10.x = uVar4;
  local_10.y = uVar8;
  if (local_50 == (T_person *)0x0) {
    person->work_target = 0;
    local_50 = (T_person *)create_object(6,8,person->tribe,(T_position *)&person->x);
    ppVar24 = (T_person *)0x0;
    if (local_50 != (T_person *)0x0) {
      request_angel_model(local_50,0x45,'\x01');
      person->work_target = local_50->id;
      uVar33 = local_50->flags3;
      local_50->flags3 = uVar33 | 0x100000;
      ppVar24 = (T_person *)(uVar33 | 0x100100);
      local_50->flags3 = (uint)ppVar24;
    }
  }
  if (person->frame_time == 0) {
    ppVar24 = (T_person *)play_sound(person,0xdb,0);
  }
  if (local_50 == (T_person *)0x0) goto LAB_004dd66d;
  bVar21 = person->substate;
  if (((bVar21 == 0) || (bVar21 == 10)) || (bVar21 == 0xd)) {
    person->flags2 = person->flags2 & 0xfdffffff;
    person->speed = 0;
    person->order_aux = 0;
    person->substate = bVar21 + 1;
  }
  person->flags2 = person->flags2 & 0xfffffffb;
  psVar1 = &person->life;
  if (person->water_delay == 0) {
    if (*psVar1 < 3) {
      *(byte *)(person->orders + 4) = (byte)person->orders[4] | 1;
    }
  }
  else {
    *psVar1 = 16000;
  }
  if (person->route == 0) {
    if (person->orders[6] != 0) {
      person->orders[6] = person->orders[6] - 1;
    }
  }
  else {
    *psVar1 = 16000;
  }
  bVar39 = person->orders[5] != 0;
  if (bVar39) {
    play_sound(person,0xdc,0);
    person->orders[5] = person->orders[5] - 1;
  }
  if ((person->orders[4] & 2) != 0) {
    bVar21 = person->substate;
    person->orders[4] = person->orders[4] & 0xfffd;
    if (((bVar21 != 1) && (bVar21 != 0xb)) &&
       ((bVar21 != 0xc &&
        ((((bVar21 != 0xe && (bVar21 != 0x10)) && (bVar21 != 7)) && (bVar21 != 8)))))) {
      bVar11 = true;
      if ((bVar21 == 6) && (person->animation_mode != 0)) {
        bVar11 = false;
      }
      if (bVar11) {
        person->substate = 0x10;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
  }
  if ((person->flags2 & 0x2000) == 0) {
    if ((person->tree_delay != 0) && ((person->counter & 7) == 0)) {
      person->tree_delay = person->tree_delay - 1;
    }
  }
  else {
    bVar21 = person->substate;
    if ((((bVar21 != 1) && (bVar21 != 6)) && (bVar21 != 0xb)) &&
       (((bVar21 != 0xc && (bVar21 != 0xe)) &&
        ((bVar21 != 0x10 && ((bVar21 != 7 && (bVar21 != 8)))))))) {
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  if (((person->flags2 & 0x40000000) != 0) || ((person->assignment & 0x10) != 0)) {
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  ppVar24 = (T_person *)(person->substate - 1);
  switch(ppVar24) {
  case (T_person *)0x0:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      iVar29 = calc_point_height(person->x,person->y);
      if (person->height < (short)iVar29) {
        person->height = (short)iVar29;
      }
      person->height = person->height + 100;
      local_50->anchor_x = 0;
      local_50->anchor_y = 0;
      pbVar2 = (byte *)((int)&local_50->render_flags + 1);
      *pbVar2 = *pbVar2 | 2;
      play_sound(person,0xb2,0);
    }
    iVar29 = 2;
    do {
      uVar5 = person->x;
      uVar9 = person->y;
      local_10.height = person->height;
      uVar27 = game_state.random * 0x24a1 + 0x24df;
      uVar33 = uVar27 >> 0xd;
      local_20 = uVar33 | uVar27 * 0x80000;
      uVar27 = local_20 * 0x24a1 + 0x24df;
      game_state.random = uVar27 >> 0xd | uVar27 * 0x80000;
      local_24 = game_state.random;
      local_10.x = uVar5;
      local_10.y = uVar9;
      move_by_angle(&local_10,(ushort)uVar33 & 0x7ff,(short)(game_state.random % 0x280));
      iVar26 = calc_point_height(local_10.x,local_10.y);
      local_10.height = (short)iVar26;
      poVar28 = create_object(7,3,person->tribe,&local_10);
      if (poVar28 != (T_object *)0x0) {
        poVar28->height = poVar28->height + -0x28;
        *(undefined2 *)&poVar28->field_0x6c = 0x12;
        set_object_model(&poVar28->sprite,0x2b,0x4ba);
      }
      iVar29 = iVar29 + -1;
    } while (iVar29 != 0);
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      uVar33 = uVar33 & 0xbfffffff;
      person->order_aux = 0;
      person->route_step = 1;
      person->timer = 0x24;
      person->orders[7] = 8;
      person->order_cell = 600;
      person->flags2 = uVar33;
    }
    sVar23 = person->timer + -1;
    ppVar24 = (T_person *)CONCAT22((short)(uVar33 >> 0x10),sVar23);
    person->timer = sVar23;
    if (sVar23 < 1) {
      local_50->render_flags = local_50->render_flags & 0xfdff;
      if ((((byte)session_flags & 8) == 0) && (((byte)demo_flags & 0x10) == 0)) {
        person->substate = 9;
        person->flags2 = person->flags2 | 0x40000000;
      }
      else {
        person->substate = 4;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    else {
      ppVar24 = (T_person *)(int)sVar23;
      iVar29 = 0x22 - (int)ppVar24;
      if (iVar29 < 0x18) {
        if (0 < iVar29) {
          ppVar24 = (T_person *)((int)(objs0_mem[(short)local_50->sprite].scale * iVar29) / 0x18);
          *(T_person **)&local_50->anchor_x = ppVar24;
        }
      }
      else {
        local_50->render_flags = local_50->render_flags & 0xfdff;
      }
    }
    break;
  case (T_person *)0x1:
    if ((person->flags2 & 0x40000000) != 0) {
      person->order_phase = 0;
    }
    bVar21 = person->order_phase - 1;
    person->order_phase = bVar21;
    if ((char)bVar21 < '\x01') {
      uVar27 = game_state.random * 0x24a1 + 0x24df;
      uVar33 = uVar27 >> 0xd;
      local_28 = uVar33 | uVar27 * 0x80000;
      game_state.random = local_28;
      person->order_phase = ((byte)uVar33 & 7) + 8;
      uVar27 = game_state.random * 0x24a1 + 0x24df;
      uVar33 = uVar27 >> 0xd;
      local_2c = uVar33 | uVar27 * 0x80000;
      game_state.random = local_2c;
      person->heading = (ushort)uVar33 & 0x7ff;
    }
    bVar14 = true;
    uVar27 = game_state.random * 0x24a1 + 0x24df;
    uVar33 = uVar27 >> 0xd;
    local_30 = uVar33 | uVar27 * 0x80000;
    game_state.random = local_30;
    if (((byte)uVar33 & 0x3f) == 1) {
      person->orders[5] = 3;
    }
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      uVar33 = uVar33 & 0xbfffffff;
      person->order_aux = 0;
      person->route_step = 1;
      person->timer = 0x28;
      person->orders[7] = 0x10;
      person->order_cell = 600;
      person->flags2 = uVar33;
    }
    sVar23 = person->timer + -1;
    ppVar24 = (T_person *)CONCAT22((short)(uVar33 >> 0x10),sVar23);
    person->timer = sVar23;
    if (sVar23 < 1) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case (T_person *)0x3:
    iVar29 = 0;
    if (person->route == 0) {
      puVar32 = game_state.tribes[0].people_by_model + 8;
      bVar14 = true;
      person->route_step = 1;
      bVar11 = false;
      local_4c = (T_person *)0x0;
      do {
        if (bVar11) goto LAB_004dbf6d;
        if ((person->tribe != iVar29) && (*puVar32 != 0)) {
          bVar11 = true;
        }
        puVar32 = (ushort *)((int)puVar32 + 0xc65);
        iVar29 = iVar29 + 1;
      } while (puVar32 < &game_state.cells[0x9a].territory);
      if (bVar11) {
LAB_004dbf6d:
        PART(local_34,0,2) = person->x;
        PART(local_34,2,2) = person->y;
        iVar29 = 0xfffffff;
        local_4c = (T_person *)0x0;
        for (ppVar24 = (T_person *)objects_active; ppVar24 != (T_person *)0x0;
            ppVar24 = (T_person *)ppVar24->next) {
          if ((((ppVar24->class == 1) && (ppVar24->model == 8)) && (ppVar24->tribe != person->tribe)
              ) && (iVar26 = calc_distance_toroidal((short *)&local_34,(short *)&ppVar24->x),
                   iVar26 < iVar29)) {
            iVar29 = iVar26;
            local_4c = ppVar24;
          }
        }
      }
      if (local_4c == (T_person *)0x0) {
        PART(local_34,0,2) = person->x;
        PART(local_34,2,2) = person->y;
        ppVar35 = (T_person *)0xfffffff;
        local_18 = (T_person *)0x0;
        local_4c = (T_person *)0x0;
        local_38 = (T_person *)&game_state.tribes[0].people;
        do {
          ppVar24 = (T_person *)(int)person->tribe;
          if (ppVar24 != local_18) {
            ppVar24 = local_38;
            for (ppVar7 = (T_person *)local_38->previous; ppVar7 != (T_person *)0x0;
                ppVar7 = (T_person *)ppVar7->next_in_list) {
              if ((ppVar7->class == 1) && (ppVar7->state != 0x17)) {
                bVar11 = true;
                if ((ppVar7->life < 1) || (((uint)ppVar7->flags2 & 0x10000) != 0)) {
LAB_004dc07f:
                  bVar11 = false;
                }
                else {
                  bVar21 = person->tribe;
                  ppVar24 = (T_person *)CONCAT31((int3)((uint)ppVar24 >> 8),bVar21);
                  if (((bVar21 == 0xff) || (bVar34 = ppVar7->tribe, bVar34 == 0xff)) ||
                     (bVar34 == bVar21)) {
                    bVar34 = 1;
                  }
                  else {
                    bVar34 = game_state.alliances[(char)bVar21] & '\x01' << (bVar34 & 0x1f);
                  }
                  if (((bVar34 != 0) || (bVar34 = ppVar7->tribe, bVar34 == bVar21)) ||
                     (bVar34 == 0xff)) goto LAB_004dc07f;
                  bVar3 = ppVar7->model;
                  if (bVar3 == 5) {
                    if ((ppVar7->disguise & 0x3f) == 0) {
                      local_14 = (uint)(ppVar7->disguise >> 6);
                      if (local_14 != (int)(char)bVar21) goto LAB_004dc0e8;
                    }
                    else if (bVar34 != bVar21) goto LAB_004dc0e8;
                    goto LAB_004dc07f;
                  }
LAB_004dc0e8:
                  if (person->model == 5) {
                    if ((person->disguise & 0x3f) == 0) {
                      ppVar24 = (T_person *)(uint)(person->disguise >> 6);
                      if (ppVar24 != (T_person *)(int)(char)bVar34) goto LAB_004dc114;
                    }
                    else if (bVar34 != bVar21) goto LAB_004dc114;
                    goto LAB_004dc07f;
                  }
LAB_004dc114:
                  if ((ppVar7->flags4 & 0x1000) != 0) goto LAB_004dc07f;
                  if (person->model == 4) {
                    if ((((game_state.game_flags & 2) != 0) || (bVar3 == 4)) || (bVar3 == 7))
                    goto LAB_004dc084;
                    goto LAB_004dc07f;
                  }
                  if (person->model == 6) {
                    if (((game_state.game_flags & 2) != 0) && (bVar3 == 7)) goto LAB_004dc07f;
                  }
                  else if ((person->model != 8) && (bVar3 == 8)) goto LAB_004dc07f;
                }
LAB_004dc084:
                if ((bVar11) &&
                   (ppVar24 = (T_person *)
                              calc_distance_toroidal((short *)&local_34,(short *)&ppVar7->x),
                   (int)ppVar24 < (int)ppVar35)) {
                  ppVar35 = ppVar24;
                  local_4c = ppVar7;
                }
              }
            }
          }
          local_38 = (T_person *)&local_38[0x11].resting_slot;
          local_18 = (T_person *)((int)&local_18->previous + 1);
        } while (local_38 < (undefined1 *)((int)&game_state.cells[0x7f].building + 1));
        goto LAB_004dc1a4;
      }
LAB_004dc1ab:
      uVar22 = local_4c->y;
      ppVar24 = (T_person *)CONCAT31((int3)((uint)local_4c >> 8),5);
      person->goal_x = local_4c->x;
      person->goal_y = uVar22;
    }
    else {
      ppVar24 = *(T_person **)((int)&game_state + (uint)(person->tribe == 1) * -0xc65 + 0x1552);
      local_4c = ppVar24;
LAB_004dc1a4:
      if (local_4c != (T_person *)0x0) goto LAB_004dc1ab;
      ppVar24 = (T_person *)CONCAT31((int3)((uint)ppVar24 >> 8),2);
    }
    person->flags2 = person->flags2 | 0x40000000;
    person->substate = (byte)ppVar24;
    break;
  case (T_person *)0x4:
    bVar14 = true;
    if ((person->flags2 & 0x40000000) != 0) {
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->order_cell = 600;
      person->animation_mode = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    ppVar24 = (T_person *)(uint)person->animation_mode;
    if (ppVar24 == (T_person *)0x0) {
      ppVar24 = (T_person *)step_angel_travel(person);
      if ((char)ppVar24 != '\0') {
        person->animation_mode = 1;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
    }
    else if ((ppVar24 == (T_person *)0x1) &&
            (ppVar24 = (T_person *)step_angel_look_around(person), (char)ppVar24 != '\0')) {
      uVar27 = game_state.random * 0x24a1 + 0x24df;
      uVar33 = uVar27 >> 0xd;
      game_state.random = uVar33 | uVar27 * 0x80000;
      if (((byte)uVar33 & 0x3f) == 1) {
        person->orders[5] = 3;
      }
      uVar25 = angel_find_target_in_reach((T_building *)person);
      person->target = (ushort)uVar25;
      if ((ushort)uVar25 == 0) {
        uVar33 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar27 = (int)uVar33 >> 0x1f;
        iVar29 = (uVar33 ^ uVar27) - uVar27;
        if ((iVar29 < 0x438) &&
           (uVar33 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar27 = (int)uVar33 >> 0x1f, iVar29 = (uVar33 ^ uVar27) - uVar27, iVar29 < 0x438)) {
          ppVar24 = (T_person *)CONCAT31((int3)((uint)iVar29 >> 8),2);
        }
        else {
          ppVar24 = (T_person *)CONCAT31((int3)((uint)iVar29 >> 8),5);
        }
      }
      else {
        ppVar24 = (T_person *)CONCAT31((int3)((uint)uVar25 >> 8),6);
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->substate = (byte)ppVar24;
    }
    break;
  case (T_person *)0x5:
    uVar22 = person->target;
    ppVar24 = (T_person *)CONCAT22((short)((uint)ppVar24 >> 0x10),uVar22);
    ppVar35 = (T_person *)0x0;
    bVar11 = false;
    bVar15 = false;
    if (((uVar22 != 0) && (ppVar24 = (T_person *)object_by_id[uVar22], (ppVar24->flags2 & 1) == 0)) &&
       (ppVar24->class != 0)) {
      ppVar35 = ppVar24;
    }
    local_1c = ppVar35;
    if (ppVar35 == (T_person *)0x0) {
LAB_004dc7bc:
      bVar11 = true;
    }
    else {
      bVar38 = ppVar35->model == 8;
      poVar28 = building_at_person((T_object *)ppVar35,'\0');
      if (((ppVar35->flags2 & 0x800000) != 0) && (ppVar24 = (T_person *)0x0, poVar28 == (T_object *)0x0)
         ) goto LAB_004dc7bc;
      if ((person->flags2 & 0x40000000) != 0) {
        person->animation_mode = 0;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->flags2 = person->flags2 & 0xbfffffff;
      }
      if ((poVar28 == (T_object *)0x0) || (bVar13 = true, ppVar35->speed != 0)) {
        bVar13 = false;
      }
      ppVar24 = (T_person *)(uint)person->animation_mode;
      if (ppVar24 == (T_person *)0x0) {
        bVar14 = true;
        bVar15 = true;
        uVar27 = game_state.random * 0x24a1 + 0x24df;
        uVar33 = uVar27 >> 0xd;
        game_state.random = uVar33 | uVar27 * 0x80000;
        if (((byte)uVar33 & 0x3f) == 1) {
          person->orders[5] = 3;
        }
        ppVar24 = (T_person *)angel_circle_target(person,ppVar35);
        if ((char)ppVar24 == '\0') {
          if (6 < person->tree_delay) {
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
            person->orders[5] = 8;
            person->tree_delay = 0;
            person->animation_mode = 1;
          }
        }
        else {
          person->animation_mode = 1;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
      }
      else if (ppVar24 == (T_person *)0x1) {
        uVar22 = person->assignment;
        if ((uVar22 & 0x10) != 0) {
          person->route_step = 2;
          person->timer = 2;
          person->orders[7] = 0x400;
          person->assignment = uVar22 & 0xffef;
          if (bVar38) {
LAB_004dc4bb:
            person->anchor_x = 200;
          }
          else {
            bVar12 = false;
            if ((ppVar35->flags2 & 0x800000) != 0) {
              local_52 = CONCAT11((char)(ppVar35->y >> 8),(char)(ppVar35->x >> 8));
              uVar33 = (local_52 & 0xfe) * 2 | local_52 & 0xfe00;
              if ((((*(byte *)((int)&game_state.cells[0].flags + uVar33 * 4 + 1) & 2) != 0) &&
                  (object_by_id[(&game_state.cells[0].building)[uVar33 * 2] & 0x3ff]->model == 4))
                 && (object_by_id[(&game_state.cells[0].building)[uVar33 * 2] & 0x3ff]->state == 2))
              {
                bVar12 = true;
              }
            }
            if ((bVar12) || (bVar13)) goto LAB_004dc4bb;
            person->anchor_x = 0xa0;
          }
          person->speed = (short)person->anchor_x / 2;
        }
        if ((person->timer != 0) &&
           (sVar23 = person->timer + -1, person->timer = sVar23, sVar23 == 0)) {
          if ((!bVar38) && (ppVar35->vehicle == 0)) {
            angel_scare_neighbours((T_object *)person,(T_object *)ppVar35);
          }
          person->route_step = 3;
        }
        uVar33 = person->flags2;
        if ((uVar33 & 0x2000) != 0) {
          person->flags2 = uVar33 & 0xffffdfff;
          person->flags2 = uVar33 & 0xfff7dfff;
          clear_push_velocity((T_object *)person);
        }
        person->tree_delay = 0;
        person->anchor_y = ppVar35->support_height + ppVar35->height;
        uVar22 = ppVar35->y;
        person->waypoint_x = ppVar35->x;
        person->waypoint_y = uVar22;
        set_formation_destination(person,&ppVar35->x);
        iVar29 = (int)(short)ppVar35->x;
        if (bVar38) {
          uVar33 = iVar29 - (short)person->x;
          uVar27 = (int)uVar33 >> 0x1f;
          ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27);
          if (((int)ppVar24 < 0x138) &&
             (uVar33 = (int)(short)ppVar35->y - (int)(short)person->y, uVar27 = (int)uVar33 >> 0x1f,
             ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27), (int)ppVar24 < 0x138)) {
            bVar15 = true;
            person->speed = person->speed << 1;
            ppVar24 = (T_person *)angels_collide(person,ppVar35);
            person->animation_mode = 2;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
        else {
          uVar33 = iVar29 - (short)person->x;
          uVar27 = (int)uVar33 >> 0x1f;
          ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27);
          if (((int)ppVar24 < 0x1f8) &&
             (uVar33 = (int)(short)ppVar35->y - (int)(short)person->y, uVar27 = (int)uVar33 >> 0x1f,
             ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27), (int)ppVar24 < 0x1f8)) {
            ppVar24 = (T_person *)CONCAT22((short)((uint)ppVar24 >> 0x10),person->id);
            person->speed = person->speed << 1;
            ppVar35->target = person->id;
            if ((ppVar35->flags2 & 0x100000) == 0) {
              ppVar35->previous_state = ppVar35->state;
              empty_unit_function(ppVar35);
              ppVar35->state = 0x28;
              init_object_state((T_object *)ppVar35);
              ppVar24 = extraout_EAX;
            }
            person->animation_mode = 2;
            *(byte *)&person->assignment = (byte)person->assignment | 0x10;
          }
        }
      }
      else if (ppVar24 == (T_person *)0x2) {
        uVar22 = person->assignment;
        uVar33 = 0;
        if ((uVar22 & 0x10) != 0) {
          person->timer = 0x1c;
          person->orders[7] = 0x30;
          person->assignment = uVar22 & 0xffef;
          person->anchor_y = person->height + 800;
          sVar23 = person->speed / 2;
          person->speed = sVar23;
          iVar29 = sVar23 * 0x1e;
          person->speed = (short)((int)(iVar29 + (iVar29 >> 0x1f & 0x1fU)) >> 5);
          cVar20 = angel_climb_clear((T_object *)person,person->heading);
          if (cVar20 == '\0') {
            person->flags2 = person->flags2 | 0x8000;
            person->route_step = 0;
            uVar22 = person->heading + 0x400 & 0x7ff;
            person->anchor_x = 0;
          }
          else {
            person->route_step = 4;
            uVar22 = person->heading;
            person->anchor_x = person->speed / 2;
          }
          release_route((T_object *)person);
          person->turn_x = uVar22;
          uVar33 = person->flags2;
          person->flags2 = uVar33 | 0x80;
          uVar33 = uVar33 | 0x1080;
          person->flags2 = uVar33;
        }
        if ((person->flags2 & 0x8000) == 0) {
          if ((ppVar35->id & 1) == 0) {
            uVar22 = person->heading - 0x16;
          }
          else {
            uVar22 = person->heading + 0x16;
          }
          uVar33 = angel_climb_clear((T_object *)person,uVar22 & 0x7ff);
          if ((char)uVar33 != '\0') {
            release_route((T_object *)person);
            person->turn_x = uVar22 & 0x7ff;
            uVar33 = person->flags2;
            person->flags2 = uVar33 | 0x80;
            uVar33 = uVar33 | 0x1080;
            person->flags2 = uVar33;
          }
        }
        sVar23 = person->timer + -1;
        ppVar24 = (T_person *)CONCAT22((short)(uVar33 >> 0x10),sVar23);
        person->tree_delay = 0;
        person->timer = sVar23;
        if ((!bVar38) && (bVar16 = true, sVar23 < 9)) {
          ppVar24 = (T_person *)(int)sVar23;
          if (ppVar24 == (T_person *)0x7) {
            person->orders[5] = 4;
            person->anchor_x = 0;
            bVar16 = false;
            uVar33 = person->flags2;
            person->flags2 = uVar33 | 0x2000;
            person->flags2 = uVar33 | 0x82000;
            ppVar24 = (T_person *)
                      add_velocity(&person->push_x,0x100,(int)(short)person->angle + 0x400U & 0x7ff)
            ;
            person->flags2 = person->flags2 & 0xffff7fff;
          }
          else if (ppVar24 == (T_person *)0x8) {
            ppVar35->substate = 1;
            ppVar24 = (T_person *)angel_strike_person((int)person,ppVar35);
            bVar17 = true;
          }
          else {
            bVar16 = false;
          }
        }
        if (person->timer < 1) {
          person->flags2 = person->flags2 & 0xffff7fff;
          goto LAB_004dc7bc;
        }
      }
    }
    if (bVar11) {
      bVar15 = true;
      uVar22 = angel_find_target_in_reach((T_building *)person);
      person->target = uVar22;
      uVar33 = person->flags2 & 0xffff7fff;
      person->flags2 = uVar33;
      ppVar24 = (T_person *)(uVar33 | 0x40000000);
      person->substate = (-(uVar22 == 0) & 0xfcU) + 6;
      person->flags2 = (uint)ppVar24;
    }
    break;
  case (T_person *)0x6:
    bVar15 = false;
    if ((person->flags2 & 0x40000000) != 0) {
      person->speed = 0;
      person->anchor_x = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->route_step = 1;
      person->order_cell = 500;
      person->orders[7] = 0xc;
      person->timer = 0x10;
      pbVar2 = (byte *)((int)&local_50->render_flags + 1);
      *pbVar2 = *pbVar2 | 2;
    }
    iVar29 = objs0_mem[(short)local_50->sprite].scale * (int)person->timer;
    iVar29 = iVar29 + (iVar29 >> 0x1f & 0xfU);
    iVar26 = iVar29 >> 4;
    local_50->anchor_x = (short)iVar26;
    local_50->anchor_y = (short)((uint)iVar26 >> 0x10);
    sVar23 = person->timer + -1;
    ppVar24 = (T_person *)CONCAT22((short)(iVar29 >> 0x14),sVar23);
    person->timer = sVar23;
    if (sVar23 == 0) {
      person->substate = 8;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case (T_person *)0x7:
    bVar15 = false;
    if ((person->flags2 & 0x40000000) != 0) {
      person->anchor_x = 0;
      person->flags2 = person->flags2 & 0xbfffffff;
      person->route_step = 0;
    }
    play_sound(0,0xb2,0);
    if ((person->orders[4] & 1) == 0) {
      *(undefined4 *)creation_args_top = 0x28;
      *(undefined4 *)&creation_args_top->field_0x4 = 6;
      creation_args_top->unit_ptr = (T_object *)0x40;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 1;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      create_object(7,9,person->tribe,(T_position *)&person->x);
    }
    ppVar24 = (T_person *)delete_object(person);
    break;
  case (T_person *)0x8:
    if ((person->flags2 & 0x40000000) != 0) {
      person->animation_mode = 0;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->flags2 = person->flags2 & 0xbfffffff;
    }
    ppVar24 = (T_person *)(uint)person->animation_mode;
    switch(ppVar24) {
    case (T_person *)0x0:
      if ((person->assignment & 0x10) != 0) {
        person->order_phase = 0x78;
        person->speed = 0x38;
        person->assignment = person->assignment & 0xffef;
        local_50->goal_x = game_state.tribes[player_tribe].camera_x;
        local_50->goal_y = game_state.tribes[player_tribe].camera_y;
        local_50->speed = game_state.tribes[player_tribe].camera_angle;
        local_10.x = local_50->goal_x;
        local_10.y = local_50->goal_y;
        local_10.height = 0;
        move_by_angle(&local_10,local_50->speed + 0x400U & 0x7ff,0x1a00);
        person->waypoint_x = local_10.x;
        person->waypoint_y = local_10.y;
        set_formation_destination(person,&person->waypoint_x);
        person->route_step = 6;
        person->anchor_x = 0xa0;
        person->anchor_y = 0xb00;
        person->orders[7] = 0x1c;
      }
      person->order_phase = person->order_phase - 1;
      ppVar24 = (T_person *)calc_distance_toroidal((short *)&person->x,(short *)&person->waypoint_x);
      bVar11 = false;
      if (((char)person->order_phase < '\x01') || (0x3000 < (int)ppVar24)) {
LAB_004dcadb:
        bVar11 = true;
      }
      else {
        iVar29 = (int)player_tribe;
        sVar23 = (short)(player_tribe >> 7);
        ppVar24 = (T_person *)CONCAT22(sVar23,local_50->goal_x);
        if ((game_state.tribes[iVar29].camera_x != local_50->goal_x) ||
           ((ppVar24 = (T_person *)CONCAT22(sVar23,local_50->goal_y),
            game_state.tribes[iVar29].camera_y != local_50->goal_y ||
            (ppVar24 = (T_person *)CONCAT22(sVar23,local_50->speed),
            game_state.tribes[iVar29].camera_angle != local_50->speed)))) goto LAB_004dcadb;
      }
      if (bVar11) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      else {
        uVar33 = (int)(short)person->waypoint_x - (int)(short)person->x;
        uVar27 = (int)uVar33 >> 0x1f;
        ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27);
        if (((int)ppVar24 < 0x238) &&
           (uVar33 = (int)(short)person->waypoint_y - (int)(short)person->y,
           uVar27 = (int)uVar33 >> 0x1f, ppVar24 = (T_person *)((uVar33 ^ uVar27) - uVar27),
           (int)ppVar24 < 0x238)) {
          person->animation_mode = 1;
          *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        }
      }
      break;
    case (T_person *)0x1:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        iVar29 = calc_point_height(person->x,person->y);
        person->route_step = 1;
        person->timer = 0x20;
        person->order_cell = 0xb00 - (short)iVar29;
        person->anchor_x = 0;
        person->order_aux = 0;
        person->orders[7] = 0x18;
      }
      sVar23 = person->timer;
      if ((sVar23 < 0x13) && (9 < sVar23)) {
        person->orders[5] = 4;
      }
      if (sVar23 != 0) {
        person->timer = sVar23 + -1;
      }
      if ((person->timer == 0) &&
         (uVar33 = (int)person->height - (int)(short)person->anchor_y, uVar27 = (int)uVar33 >> 0x1f,
         (int)((uVar33 ^ uVar27) - uVar27) < 0x21)) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      person->route_step = 5;
      uVar22 = tribe_camera_heading(player_tribe,(T_position *)&person->x);
      release_route((T_object *)person);
      person->turn_x = uVar22;
      uVar33 = person->flags2;
      person->flags2 = uVar33 | 0x80;
      ppVar24 = (T_person *)(uVar33 | 0x1080);
      person->flags2 = (uint)ppVar24;
      break;
    case (T_person *)0x2:
      uVar22 = person->assignment;
      ppVar24 = (T_person *)(uint)uVar22;
      if ((uVar22 & 0x10) != 0) {
        person->order_phase = 0x20;
        person->route_step = 6;
        person->orders[5] = 0;
        person->speed = 0x20;
        person->anchor_x = 0xa0;
        uVar37 = person->angle;
        person->anchor_y = 0x300;
        bVar21 = person->counter;
        person->orders[7] = 0x24;
        person->assignment = uVar22 & 0xffef;
        if ((bVar21 & 1) == 0) {
          uVar37 = uVar37 + 0x2ab;
        }
        else {
          uVar37 = uVar37 + 0x555;
        }
        release_route((T_object *)person);
        person->turn_x = uVar37 & 0x7ff;
        uVar33 = person->flags2;
        person->flags2 = uVar33 | 0x80;
        ppVar24 = (T_person *)(uVar33 | 0x1080);
        person->flags2 = (uint)ppVar24;
      }
      pbVar2 = &person->order_phase;
      *pbVar2 = *pbVar2 - 1;
      if (*pbVar2 == 0) {
        person->animation_mode = 3;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case (T_person *)0x3:
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    break;
  case (T_person *)0xa:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->flags2 = uVar33 & 0xbfffffff;
      iVar29 = calc_point_height(person->x,person->y);
      person->height = (short)iVar29;
      person->flags4 = person->flags4 & 0xfffffbff;
      uVar22 = (short)iVar29 + 600;
      person->animation_mode = 5;
      person->height = uVar22;
      person->anchor_y = uVar22;
      person->route_step = 7;
      person->anchor_x = 0;
      request_angel_model(local_50,0x45,'\x01');
      start_one_off_morph((T_object *)local_50,0x4a,0x4a,1);
      pbVar2 = (byte *)((int)&person->render_flags + 1);
      *pbVar2 = *pbVar2 | 4;
      uVar33 = extraout_EAX_00;
    }
    bVar21 = person->animation_mode;
    uVar30 = (undefined3)(uVar33 >> 8);
    ppVar24 = (T_person *)CONCAT31(uVar30,bVar21);
    uVar31 = (undefined2)(uVar33 >> 0x10);
    switch(bVar21) {
    case 1:
      uVar22 = person->assignment;
      if ((uVar22 & 0x10) != 0) {
        person->order_aux = 0;
        person->route_step = 1;
        person->timer = 0x12;
        person->orders[7] = 4;
        person->order_cell = 600;
        person->assignment = uVar22 & 0xffef;
      }
      sVar23 = person->timer + -1;
      ppVar24 = (T_person *)CONCAT22(uVar31,sVar23);
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->substate = 0xc;
        person->flags2 = person->flags2 | 0x40000000;
      }
      break;
    case 2:
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      ppVar24 = (T_person *)CONCAT31(uVar30,bVar21 - 1);
      person->animation_mode = bVar21 - 1;
      break;
    case 3:
      uVar22 = person->orders[7] >> 2;
      person->orders[7] = uVar22;
      if (uVar22 < 4) {
        person->orders[7] = 4;
      }
      ppVar24 = (T_person *)CONCAT22(uVar31,person->orders[7]);
      person->height = person->height + person->orders[7];
      break;
    case 4:
      puVar32 = &local_50->sprite;
      person->animation_mode = bVar21 - 1;
      set_object_model(puVar32,4,0x45);
      local_50->target = 0x198;
      local_50->assignment = 0x4a;
      local_50->frame_time = 0x20;
      uVar22 = local_50->render_flags;
      local_50->render_flags = uVar22 & 0xefff;
      local_50->render_flags = uVar22 & 0xebff;
      poVar19 = objs0_mem;
      local_50->morph = objs0_mem[(short)*puVar32].morph_index;
      uVar22 = local_50->render_flags;
      uVar33 = CONCAT22((short)((uint)poVar19 >> 0x10),uVar22) | 0x8000;
      local_50->render_flags = (ushort)uVar33;
      ppVar24 = (T_person *)(CONCAT31((int3)(uVar33 >> 8),(char)uVar22) | 0x80);
      local_50->render_flags = (ushort)ppVar24;
      uVar18 = *(undefined1 *)((int)puVar32 + 1);
      local_50->selection_flags = *(undefined1 *)puVar32;
      local_50->tree_delay = uVar18;
      local_50->water_delay = 0;
      person->height = person->height + 0x40;
      person->orders[7] = 0x20;
    }
    break;
  case (T_person *)0xb:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->order_aux = 0;
      person->route_step = 1;
      person->water_delay = 1;
      person->animation_mode = 0;
      person->timer = 10;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      person->orders[7] = 4;
      person->order_cell = 600;
      person->flags2 = uVar33 & 0xbfffffff;
      game_state.game_flags = game_state.game_flags & 0xffffff7f;
    }
    ppVar24 = (T_person *)(uint)person->animation_mode;
    uVar31 = 0;
    switch(ppVar24) {
    case (T_person *)0x0:
    case (T_person *)0x3:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 0x10;
        person->assignment = person->assignment & 0xffef;
      }
      uVar22 = person->timer - 1;
      ppVar24 = (T_person *)(uint)uVar22;
      person->timer = uVar22;
      if ((short)uVar22 < 1) {
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        uVar33 = CONCAT11((char)(uVar22 >> 8),-(person->animation_mode == 0)) & 0xfffffffd;
        bVar21 = (char)uVar33 + 4;
        ppVar24 = (T_person *)CONCAT31((int3)(uVar33 >> 8),bVar21);
        person->animation_mode = bVar21;
      }
      break;
    case (T_person *)0x1:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        person->timer = 8;
        create_angel(person,2);
        create_angel(person,3);
        uVar31 = extraout_var;
      }
      sVar23 = person->timer + -1;
      ppVar24 = (T_person *)CONCAT22(uVar31,sVar23);
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case (T_person *)0x2:
    case (T_person *)0x5:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 8;
        person->assignment = person->assignment & 0xffef;
      }
      iVar29 = 0;
      do {
        uVar33 = -(uint)(person->animation_mode == 2) & 0xfffffffe;
        iVar26 = uVar33 + 4;
        for (poVar28 = objects_active;
            (poVar36 = (T_object *)0x0, poVar28 != (T_object *)0x0 &&
            ((((poVar28->class != 1 || (poVar28->model != 8)) ||
              (uVar33 = (uint)poVar28->tribe, uVar33 != (int)person->tribe)) ||
             (uVar33 = (uint)(byte)poVar28->field_0x7c, poVar36 = poVar28, uVar33 != iVar26 + iVar29
             )))); poVar28 = poVar28->next) {
        }
        uVar31 = (undefined2)(uVar33 >> 0x10);
        if (poVar36 != (T_object *)0x0) {
          uVar6 = poVar36->x;
          uVar10 = poVar36->y;
          local_10.height = poVar36->height;
          local_10.x = uVar6;
          local_10.y = uVar10;
          move_by_angle(&local_10,poVar36->angle + (-(ushort)(iVar29 == 0) & 0xfc00) + 0x200 & 0x7ff
                        ,0x74);
          uVar33 = move_object(poVar36,&local_10);
          uVar31 = (undefined2)(uVar33 >> 0x10);
        }
        iVar29 = iVar29 + 1;
      } while (iVar29 < 2);
      sVar23 = person->timer + -1;
      ppVar24 = (T_person *)CONCAT22(uVar31,sVar23);
      person->timer = sVar23;
      if (sVar23 < 1) {
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        uVar33 = CONCAT31((int3)((uint)ppVar24 >> 8),-(person->animation_mode == 2)) & 0xfffffffd;
        bVar21 = (char)uVar33 + 6;
        ppVar24 = (T_person *)CONCAT31((int3)(uVar33 >> 8),bVar21);
        person->animation_mode = bVar21;
      }
      break;
    case (T_person *)0x4:
      uVar31 = 0;
      if ((person->assignment & 0x10) != 0) {
        person->timer = 8;
        person->assignment = person->assignment & 0xffef;
        for (ppVar24 = (T_person *)objects_active;
            (ppVar35 = (T_person *)0x0, ppVar24 != (T_person *)0x0 &&
            (((ppVar24->class != 1 || (ppVar24->model != 8)) ||
             ((ppVar24->tribe != person->tribe || (ppVar35 = ppVar24, ppVar24->water_delay != 2)))))
            ); ppVar24 = (T_person *)ppVar24->next) {
        }
        if (ppVar35 != (T_person *)0x0) {
          create_angel(ppVar35,4);
        }
        for (ppVar24 = (T_person *)objects_active;
            (ppVar35 = (T_person *)0x0, ppVar24 != (T_person *)0x0 &&
            (((ppVar24->class != 1 || (ppVar24->model != 8)) ||
             ((ppVar24->tribe != person->tribe || (ppVar35 = ppVar24, ppVar24->water_delay != 3)))))
            ); ppVar24 = (T_person *)ppVar24->next) {
        }
        uVar31 = (undefined2)((uint)ppVar24 >> 0x10);
        if (ppVar35 != (T_person *)0x0) {
          create_angel(ppVar35,5);
          uVar31 = extraout_var_00;
        }
      }
      sVar23 = person->timer + -1;
      ppVar24 = (T_person *)CONCAT22(uVar31,sVar23);
      person->timer = sVar23;
      if (sVar23 < 1) {
        person->animation_mode = 5;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      }
      break;
    case (T_person *)0x6:
      if ((person->assignment & 0x10) != 0) {
        person->timer = 0x10;
        person->assignment = person->assignment & 0xffef;
      }
      uVar22 = person->timer - 1;
      ppVar24 = (T_person *)(uint)uVar22;
      person->timer = uVar22;
      if (uVar22 == 8) {
        iVar29 = 0;
        do {
          ppVar24 = (T_person *)(int)person->tribe;
          poVar28 = objects_active;
          while ((poVar36 = (T_object *)0x0, poVar28 != (T_object *)0x0 &&
                 ((((poVar28->class != 1 || (poVar28->model != 8)) ||
                   ((T_person *)(int)poVar28->tribe != ppVar24)) ||
                  (poVar36 = poVar28, (uint)(byte)poVar28->field_0x7c - iVar29 != 2))))) {
            poVar28 = poVar28->next;
          }
          if (poVar36 != (T_object *)0x0) {
            poVar36->substate = 0x11;
            poVar36->flags2 = poVar36->flags2 | 0x40000000;
          }
          iVar29 = iVar29 + 1;
        } while (iVar29 < 4);
      }
      else if ((short)uVar22 < 1) {
        uVar22 = person->angle;
        release_route((T_object *)person);
        person->turn_x = uVar22 + 0x200 & 0x7ff;
        person->substate = 4;
        uVar33 = person->flags2;
        person->flags2 = uVar33 | 0x80;
        person->flags2 = uVar33 | 0x1080;
        ppVar24 = (T_person *)(uVar33 | 0x40001080);
        person->flags2 = (uint)ppVar24;
      }
    }
    break;
  case (T_person *)0xf:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->route_step = 8;
      person->anchor_y = 0x600;
      person->orders[7] = 0x40;
      person->flags2 = uVar33 & 0xbfffffff;
      uVar27 = game_state.random * 0x24a1 + 0x24df;
      uVar33 = uVar27 >> 0xd;
      game_state.random = uVar33 | uVar27 * 0x80000;
      add_velocity(&person->push_x,0xa00,uVar33 & 0x7ff);
      person->order_phase = 0x10;
      uVar33 = person->flags2 & 0xffff7fff;
      person->flags2 = uVar33;
      uVar33 = uVar33 | 0x80000;
      person->flags2 = uVar33;
    }
    bVar21 = person->order_phase - 1;
    ppVar24 = (T_person *)CONCAT31((int3)(uVar33 >> 8),bVar21);
    person->order_phase = bVar21;
    if ((char)bVar21 < '\x01') {
      uVar33 = person->flags2;
      person->flags2 = uVar33 & 0xfff7ffff;
      person->flags2 = uVar33 & 0xfff77fff;
      clear_push_velocity((T_object *)person);
      person->substate = 2;
      person->flags2 = person->flags2 | 0x40000000;
      ppVar24 = extraout_EAX_01;
    }
    break;
  case (T_person *)0x10:
    uVar33 = person->flags2;
    if ((uVar33 & 0x40000000) != 0) {
      person->flags2 = uVar33 & 0xbfffffff;
      sVar23 = (ushort)person->water_delay << 4;
      uVar33 = CONCAT22((short)((uVar33 & 0xbfffffff) >> 0x10),sVar23);
      person->timer = sVar23;
    }
    sVar23 = person->timer + -1;
    ppVar24 = (T_person *)CONCAT22((short)(uVar33 >> 0x10),sVar23);
    person->timer = sVar23;
    if (sVar23 < 1) {
      uVar33 = game_state.random * 0x24a1 + 0x24df;
      uVar27 = uVar33 >> 0xd;
      game_state.random = uVar27 | uVar33 * 0x80000;
      release_route((T_object *)person);
      uVar33 = person->flags2;
      person->turn_x = (ushort)uVar27 & 0x7ff;
      person->substate = 4;
      person->flags2 = uVar33 | 0x80;
      person->flags2 = uVar33 | 0x1080;
      ppVar24 = (T_person *)(uVar33 | 0x40001080);
      person->flags2 = (uint)ppVar24;
    }
  }
  if ((bVar14) && (person->water_delay == 1)) {
    if ((PART(session_flags,3,1) & 6) == 0) {
      if (person->route == 0) {
        person->route = 1;
        ppVar24 = (T_person *)lock_input(2);
        if (PART(game_state,838940,1) == '\0') {
          set_follow_camera_mode(0,0,0);
          if (game_state.portrait_person != person->id) {
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            PART(game_state,838940,1) = 0;
            game_state.portrait_person = person->id;
          }
          ppVar24 = (T_person *)start_portrait_follow(0);
        }
      }
    }
    else {
      person->water_delay = 6;
      person->route = 0;
    }
  }
  if ((bVar15) && (person->water_delay == 0)) {
    if ((person->orders[6] == 0) ||
       (ppVar24 = (T_person *)(uint)person->disguise, angel_kill_limit <= (int)ppVar24)) {
      person->substate = 7;
    }
    else {
      if ((person->orders[4] & 1) == 0) goto LAB_004dd482;
      collapse_building_faces
                (object_by_id[person->work_target],0,0,0xffffffff,0,0,0xffffffff,0xffffffff,0);
      poVar28 = create_object(7,1,person->tribe,(T_position *)&person->x);
      ppVar24 = (T_person *)0x0;
      if (poVar28 != (T_object *)0x0) {
        ppVar24 = (T_person *)set_blast_parameters(poVar28,3,2,5,0x62,0x8c,1,0);
      }
      person->substate = 8;
    }
    person->flags2 = person->flags2 | 0x40000000;
  }
LAB_004dd482:
  if ((person->class != 0) &&
     (((ppVar24 = (T_person *)fly_angel(person), bVar16 || (bVar39)) || (bVar17)))) {
    trans_obj_vertex_to_world_space((T_object *)local_50,&local_8,6);
    ppVar24 = extraout_EAX_02;
    if (bVar39) {
      local_10.x = local_8.x;
      local_10.y = local_8.y;
      local_10.height = local_8.z + -0x2e;
      move_by_angle(&local_10,local_50->angle,0x80);
      poVar28 = create_object(7,3,person->tribe,&local_10);
      ppVar24 = (T_person *)0x0;
      if (poVar28 != (T_object *)0x0) {
        poVar28->speed = person->speed + 0x28;
        sVar23 = local_50->max_life;
        poVar28->turn_x = person->angle;
        poVar28->turn_y = sVar23 + 0x293U & 0x7ff;
        uVar33 = poVar28->flags2;
        poVar28->flags2 = uVar33 | 0x1000;
        poVar28->flags2 = uVar33 | 0x1080;
        *(undefined2 *)&poVar28->field_0x6c = 0xc;
        poVar28->flags4 = poVar28->flags4 | 0x200;
        set_object_model(&poVar28->sprite,0x1f,0x454);
        uVar33 = poVar28->flags3;
        poVar28->flags3 = uVar33 | 0x100;
        poVar28->flags3 = uVar33 | 0x40100;
        sVar23 = person->velocity_y;
        poVar28->velocity_x = person->velocity_x;
        poVar28->velocity_y = sVar23;
        ppVar24 = (T_person *)
                  CONCAT22((short)((uint)&person->velocity_x >> 0x10),person->velocity_height);
        poVar28->velocity_height = person->velocity_height;
      }
    }
    if (bVar16) {
      local_10.x = local_8.x;
      local_10.y = local_8.y;
      local_10.height = local_8.z + -0x2e;
      iVar29 = calc_point_height(local_10.x,local_10.y);
      if (local_10.height < (short)iVar29) {
        local_10.height = (short)iVar29;
      }
      move_object((T_object *)local_1c,&local_10);
      sVar23 = person->velocity_y;
      local_1c->velocity_x = person->velocity_x;
      local_1c->velocity_y = sVar23;
      ppVar24 = (T_person *)
                CONCAT22((short)((uint)&person->velocity_x >> 0x10),person->velocity_height);
      local_1c->velocity_height = person->velocity_height;
    }
    if ((bVar17) && (((byte)session_flags & 8) == 0)) {
      local_10.x = local_8.x;
      local_10.y = local_8.y;
      local_10.height = local_8.z + -0x2e;
      ppVar24 = (T_person *)create_object(7,0x27,person->tribe,&local_10);
      if (ppVar24 != (T_person *)0x0) {
        ppVar24->height = local_10.height;
      }
    }
  }
LAB_004dd66d:
  return (uint)ppVar24 & 0xffffff00;
}
