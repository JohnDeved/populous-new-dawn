#include "../original.h"

// 0043e8e0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Carry out one packet (large switch over command numbers) */

void process_tribe_cmd(T_tribe *tribe,T_order_packet *param_2)

{
  T_building *pbVar1;
  T_person *ppVar2;
  bool bVar3;
  undefined3 uVar4;
  undefined2 uVar5;
  byte bVar6;
  char cVar7;
  byte bVar8;
  ushort uVar9;
  undefined2 extraout_var_03;
  int3 extraout_var;
  undefined3 extraout_var_00;
  T_person *ppVar10;
  T_vehicle *pvVar11;
  int iVar12;
  int3 extraout_var_01;
  undefined3 extraout_var_02;
  T_object *poVar13;
  ushort *puVar14;
  T_object *poVar15;
  T_person *ppVar16;
  T_person *ppVar17;
  undefined2 *puVar18;
  int iVar19;
  T_building *building;
  T_object *poVar20;
  uint uVar21;
  T_spell_type *psVar22;
  uint uVar23;
  uint uVar24;
  int iVar25;
  T_position *ppVar26;
  wchar_t *_Format;
  undefined4 uVar27;
  char local_3cd;
  T_position local_3c8;
  T_person *local_3c0;
  undefined4 local_3bc;
  undefined8 local_3b8;
  undefined4 local_3b0;
  ushort local_370;
  ushort uStack_36e;
  undefined2 uStack_36c;
  T_person *local_368;
  T_position local_364;
  T_position local_35c [42];
  int local_25c [16];
  T_position local_21c [90];

  bVar6 = tribe->index;
  iVar19 = 0;
  local_3c0 = (T_person *)0x0;
  PART(local_3b8,4,4) = 0;
  switch(param_2->command) {
  case 0xc:
  case 0x1c:
    switch(param_2->arg1) {
    case 1:
      if ((session_flags & 8) == 0) {
        if ((int)player_tribe == (uint)bVar6) {
          DAT_00895d8f = 3;
          iVar19 = 0xee;
        }
      }
      else {
        iVar19 = 0xed;
        if ((int)player_tribe == (uint)bVar6) {
          session_flags = session_flags & 0xf7ffffff;
          DAT_00895d8f = 2;
        }
      }
      if (DAT_00895d8f != 0) {
        PART(DAT_00895d97,0,1) = param_2->command;
      }
      FUN_0047aaa0();
      _swprintf((wchar_t *)local_21c,u__s_____0059cca4,(&texts)[iVar19]);
      ppVar26 = local_21c;
      uVar9 = 0x18;
      goto LAB_0044228c;
    case 3:
      DAT_0059dee0 = 1;
      level_number_1b = (undefined1)level_number;
      if (interface_state == '\x02') {
        screen_resolution_index = screen_resolution_index_current;
      }
      interface_state_2 = 7;
      interface_state_3 = 5;
      interface_state_4 = 0;
      DAT_0089569d = 0;
      break;
    case 4:
      FUN_0047aaa0();
      _swprintf((wchar_t *)local_21c,u__s_____0059cc94,DAT_00973350);
      show_status_text((wchar16 *)local_21c,0x18,bVar6,0);
      if ((PART(level_flags_1,3,1) & 0x80) != 0) {
        FUN_00458710();
      }
    case 2:
      if ((int)player_tribe == (uint)bVar6) {
        clear_tribe_session(1);
      }
      else if (game_state.tribes[bVar6].active != 0) {
        game_state.tribes_in_level = game_state.tribes_in_level - 1;
        FUN_0047aaa0();
        remove_tribe(bVar6);
      }
    }
    break;
  case 0xe:
    uVar21 = param_2->arg2;
    uVar24 = param_2->arg1;
    PART(local_35c[0].x,0,1) = (byte)uVar24;
    PART(local_35c[0].x,1,1) = (byte)(uVar24 >> 8);
    cVar7 = can_place_building(uVar21,CONCAT22(local_35c[0].y,(short)uVar24),
                               CONCAT13((undefined1)local_35c[0].height,
                                        CONCAT21(local_35c[0].y,PART(local_35c[0].x,1,1))),bVar6);
    if (cVar7 != '\0') {
      apply_plan_to_ground
                (uVar21,CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))
                 ,CONCAT13((undefined1)local_35c[0].height,
                           CONCAT21(local_35c[0].y,PART(local_35c[0].x,1,1))),bVar6,2);
    }
    break;
  case 0x11:
    poVar13 = (T_object *)0x0;
    local_3b0 = (T_person *)param_2->arg2;
    uVar9 = (&game_state.cells[0].building)
            [(((uint)local_3b0 & 0xfe) * 2 | (uint)local_3b0 & 0xfe00) * 2] & 0x3ff;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      release_builders(poVar13);
      apply_plan_to_ground(local_3b0,0,0,bVar6,3);
    }
    break;
  case 0x12:
    local_3b0 = (T_person *)param_2->arg2;
    PART(local_21c[0].x,0,1) = (byte)local_3b0;
    PART(local_21c[0].x,1,1) = (byte)((uint)local_3b0 >> 8);
    uVar21 = (uint)bVar6;
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    *(ushort *)&game_state.tribes[uVar21].field_0x8a1 = (ushort)(byte)local_21c[0].x << 8;
    *(ushort *)&game_state.tribes[uVar21].field_0x8a3 = (ushort)PART(local_21c[0].x,1,1) << 8;
    set_flag_on_tribe_people(CONCAT31((int3)(uVar21 * 0xc65 >> 8),bVar6),0x10);
    break;
  case 0x14:
    FUN_00415990(tribe);
    break;
  case 0x15:
    extra_turns = extra_turns + (char)param_2->arg1;
    if ((session_flags & 0x8000) == 0) {
      if (extra_turns < 0) {
        extra_turns = 0;
      }
      if (4 < extra_turns) {
        extra_turns = 4;
      }
    }
    else {
      if (extra_turns < 0) {
        extra_turns = 0;
      }
      if (0x20 < extra_turns) {
        extra_turns = 0x20;
      }
    }
    _swprintf((wchar_t *)local_21c,u__s____d_0059cc84,DAT_00972f48,extra_turns + 1);
    ppVar26 = local_21c;
    uVar9 = 0x10;
    goto LAB_0044228c;
  case 0x17:
    FUN_00443520(param_2,tribe);
    break;
  case 0x1b:
    if (level_number == -1) {
      clear_tribe_session(1);
    }
    else {
      _swprintf((wchar_t *)local_21c,u__s_____0059ccb4,DAT_00972f64);
      show_status_text((wchar16 *)local_21c,10,-1,0);
      session_flags = session_flags | 0x8000000;
      FUN_004154a0();
      if ((int)player_tribe == (uint)bVar6) {
        load_network_level_header((int)level_number);
        init_level_from_lobby();
        start_level((uint)level_header.landscape_bank,(uint)level_header.object_bank,
                    level_header.flags);
        game_state.order_turn = 1;
        empty_42b930();
        layout_statistics();
        apply_view_preset();
      }
      reset_tribe_camera(tribe);
      FUN_00415580();
      mldplay_func_1();
      if (game_state.tribes_in_level != 1) {
        FUN_00415610(0);
      }
    }
    break;
  case 0x1d:
    change_display_setting(5,bVar6,0);
    break;
  case 0x1e:
  case 0x26:
  case 0x27:
  case 0x37:
  case 0x38:
  case 0x39:
  case 0x3a:
  case 0x3b:
  case 0x3c:
  case 0x3d:
  case 0x3e:
  case 0x57:
  case 0x58:
  case 0x59:
  case 0x5a:
  case 0x5b:
  case 0x5c:
  case 0x5d:
  case 0x5e:
    carry_out_order_packet(tribe,(int)param_2);
    break;
  case 0x1f:
    change_display_setting(10,bVar6,0);
    PART(DAT_00895d97,0,1) = 0x20;
    break;
  case 0x20:
    change_display_setting(10,bVar6,1);
    break;
  case 0x28:
    cVar7 = write_gamnt_dat_ver(param_2->arg1,game_state.order_turn);
    if (cVar7 == '\0') {
      _Format = u__s___s_0059cc2c;
      uVar27 = DAT_00972f38;
    }
    else {
      _Format = u__s___s_0059cc3c;
      uVar27 = DAT_00972f34;
    }
    _swprintf((wchar_t *)local_21c,_Format,DAT_00972f78,uVar27);
    ppVar26 = local_21c;
    uVar9 = 0x10;
    goto LAB_0044228c;
  case 0x29:
    DAT_0089ce44 = (byte)param_2->arg2;
    if (4 < DAT_0089ce44) {
      level_flags_2 = level_flags_2 & 0xfffffffd;
      FUN_0041c9b0(1);
      session_flags_2 = session_flags_2 | 0x200;
    }
    cVar7 = load_network_save(param_2->arg1);
    if (cVar7 == '\0') {
      _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00973e8c);
      clear_tribe_session(0);
    }
    else {
      session_flags = session_flags & 0xfffffdff;
      _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00973e88);
    }
    show_status_text((wchar16 *)local_21c,0x40,bVar6,0);
    mldplay_func_1();
    if (game_state.tribes_in_level != 1) {
      FUN_00415610(0);
    }
    break;
  case 0x2a:
    ppVar10 = (T_person *)0x0;
    DAT_00895e9c = 1;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (ppVar17 = (T_person *)object_by_id[uVar9], (ppVar17->flags2 & 1) == 0)) &&
       (ppVar17->class != 0)) {
      ppVar10 = ppVar17;
    }
    if (ppVar10 != (T_person *)0x0) {
      if ((ppVar10->selection_flags & 0x80) == 0) {
        cVar7 = person_selectable(ppVar10,1);
        if (cVar7 != '\0') {
          uVar21 = param_2->arg1;
          ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
          uVar24 = uVar21 & 4;
          if (uVar24 == 0) {
            ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
          }
          else {
            ppVar10->flags3 = ppVar10->flags3 | 0x10000000;
          }
          if ((ppVar10->tribe == player_tribe) && (game_state.portrait_person != ppVar10->id)) {
            PART(game_state,838940,1) = 0;
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            game_state.portrait_person = ppVar10->id;
          }
          if (((uVar21 & 2) == 0) && (ppVar10->vehicle != 0)) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                  ppVar17->selection_flags = ppVar17->selection_flags | 0x80;
                  if (uVar24 == 0) {
                    ppVar17->flags3 = ppVar17->flags3 & 0xefffffff;
                  }
                  else {
                    ppVar17->flags3 = ppVar17->flags3 | 0x10000000;
                  }
                  if (ppVar17->tribe == player_tribe) {
                    set_portrait_person(ppVar17);
                  }
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
          PART(local_3b8,4,4) = 1;
          local_3c0 = ppVar10;
        }
      }
      else {
        ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
        ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
        if (ppVar10->vehicle != 0) {
          poVar13 = object_by_id[ppVar10->vehicle];
          poVar15 = (T_object *)0x0;
          if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
            poVar15 = poVar13;
          }
          if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
             (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
            puVar14 = (ushort *)&poVar15->field_0x7a;
            do {
              ppVar17 = (T_person *)0x0;
              if (((*puVar14 != 0) &&
                  (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                 (ppVar16->class != 0)) {
                ppVar17 = ppVar16;
              }
              if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                ppVar17->flags3 = ppVar17->flags3 & 0xffffff7f;
                ppVar17->selection_flags = ppVar17->selection_flags & 0x7f;
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x2b:
    leave_building_slot(object_by_id[param_2->arg1],0);
    break;
  case 0x2c:
    game_state.random = 0x23cece7;
    break;
  case 0x31:
    _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00972cac);
    show_status_text((wchar16 *)local_21c,0x10,bVar6,0);
    add_mana(tribe,param_2->arg2);
    break;
  case 0x3f:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      if (((((ppVar10->selection_flags & 0x80) != 0) && ((uint)ppVar10->model == param_2->arg1)) &&
          (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
          cVar7 != '\0')) &&
         (cancel_obstacle_steering((T_object *)ppVar10), (ppVar10->flags2 & 0x100000) == 0)) {
        ppVar10->previous_state = ppVar10->state;
        if ((game_state.game_flags & 2) == 0) {
          bVar6 = ppVar10->model;
LAB_0043f334:
          bVar6 = person_types[bVar6].default_state;
        }
        else {
          bVar6 = ppVar10->model;
          if (bVar6 != 7) goto LAB_0043f334;
          bVar6 = 0x27;
        }
        empty_unit_function(ppVar10);
        ppVar10->state = bVar6;
        init_object_state((T_object *)ppVar10);
      }
    }
    break;
  case 0x40:
    building = (T_building *)0x0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (pbVar1 = (T_building *)object_by_id[uVar9], (pbVar1->flags2 & 1) == 0)) &&
       (pbVar1->class != 0)) {
      building = pbVar1;
    }
    if (((building != (T_building *)0x0) &&
        (set_dismantling(building,(char)param_2->arg1), param_2->arg1 != 0)) &&
       (building->tribe == player_tribe)) {
      show_hint(0x2000,0x252);
    }
    break;
  case 0x41:
    _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00972cbc);
    show_status_text((wchar16 *)local_21c,0x10,bVar6,0);
    tribe->flags = tribe->flags | 8;
    break;
  case 0x43:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    leave_building_slot(object_by_id[param_2->arg1],(int)poVar13);
    break;
  case 0x44:
    _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00972cc0);
    bVar8 = 1;
    psVar22 = spell_table + 1;
    show_status_text((wchar16 *)local_21c,0x10,bVar6,0);
    do {
      if (psVar22->kind == 1) {
        enable_spell(bVar8,(uint)bVar6);
      }
      psVar22 = psVar22 + 1;
      bVar8 = bVar8 + 1;
    } while (psVar22 < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
    break;
  case 0x45:
    _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00972cc4);
    show_status_text((wchar16 *)local_21c,0x10,bVar6,0);
    iVar19 = 1;
    do {
      iVar25 = iVar19 + 1;
      allow_building(iVar19,bVar6);
      iVar19 = iVar25;
    } while (iVar25 < 0x14);
    break;
  case 0x46:
    uVar21 = param_2->arg1;
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      bVar6 = ppVar10->selection_flags;
      bVar8 = (byte)(1 << ((byte)uVar21 & 0x1f));
      if ((bVar6 & 0x80) == 0) {
        bVar8 = ~bVar8 & bVar6;
      }
      else {
        bVar8 = bVar8 | bVar6 | 1;
        ppVar10->selection_flags = bVar6 | 1;
      }
      ppVar10->selection_flags = bVar8;
    }
    break;
  case 0x47:
    bVar3 = false;
    local_3b0 = tribe->people;
    local_25c[0] = 0;
    iVar19 = 1 << ((byte)param_2->arg1 & 0x1f);
    PART(local_35c[0].x,0,1) = (byte)iVar19;
    PART(local_35c[0].x,1,1) = (byte)((uint)iVar19 >> 8);
    local_35c[0].y = (ushort)((uint)iVar19 >> 0x10);
    for (; local_3b0 != (T_person *)0x0; local_3b0 = (T_person *)local_3b0->next_in_list) {
      if ((((byte)local_35c[0].x & local_3b0->selection_flags) != 0) &&
         (cVar7 = person_selectable(local_3b0,1), cVar7 != '\0')) {
        if ((!bVar3) && (bVar3 = true, param_2->arg2 != 0)) {
          for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
              ppVar10 = (T_person *)ppVar10->next_in_list) {
            mark_person_selected(ppVar10,0,0);
            if (ppVar10->vehicle != 0) {
              poVar13 = object_by_id[ppVar10->vehicle];
              poVar15 = (T_object *)0x0;
              if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                poVar15 = poVar13;
              }
              if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                 (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                puVar14 = (ushort *)&poVar15->field_0x7a;
                do {
                  ppVar17 = (T_person *)0x0;
                  if (((*puVar14 != 0) &&
                      (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                     (ppVar16->class != 0)) {
                    ppVar17 = ppVar16;
                  }
                  if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                    mark_person_selected(ppVar17,0,0);
                  }
                  puVar14 = puVar14 + 1;
                  iVar19 = iVar19 + -1;
                } while (iVar19 != 0);
              }
            }
          }
        }
        mark_person_selected(local_3b0,1,0);
        if (local_3b0->vehicle != 0) {
          poVar13 = object_by_id[local_3b0->vehicle];
          poVar15 = (T_object *)0x0;
          if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
            poVar15 = poVar13;
          }
          if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
             (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
            puVar14 = (ushort *)&poVar15->field_0x7a;
            do {
              ppVar10 = (T_person *)0x0;
              if (((*puVar14 != 0) &&
                  (ppVar17 = (T_person *)object_by_id[*puVar14], (ppVar17->flags2 & 1) == 0)) &&
                 (ppVar17->class != 0)) {
                ppVar10 = ppVar17;
              }
              if ((ppVar10 != (T_person *)0x0) && (local_3b0 != ppVar10)) {
                mark_person_selected(ppVar10,1,0);
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
        local_25c[0] = local_25c[0] + 1;
        local_3c0 = local_3b0;
      }
    }
    if ((local_25c[0] != 0) && ((int)player_tribe == (uint)bVar6)) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x48:
    if ((param_2->arg1 == 0) && ((tribe->flags & 0x80) != 0)) {
      param_2->arg1 = 1;
    }
    uVar21 = param_2->arg1;
    if (uVar21 == 0) {
      ppVar10 = tribe->people;
      local_25c[0] = 0;
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if ((ppVar10->model != 7) && (cVar7 = person_selectable(ppVar10,1), cVar7 != '\0')) {
          mark_person_selected(ppVar10,1,0);
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                  mark_person_selected(ppVar17,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
          local_25c[0] = local_25c[0] + 1;
          local_3c0 = ppVar10;
        }
      }
    }
    else if (uVar21 == 1) {
      ppVar10 = tribe->people;
      local_25c[0] = 0;
      PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
      PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
      PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
      PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
      PART(local_3b8,0,4) =
           CONCAT22((PART(local_21c[0].x,1,1) + 1) * 0x100,((byte)local_21c[0].x + 1) * 0x100);
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        iVar19 = calc_squared_distance_toroidal((T_position *)&ppVar10->x,(T_position *)&local_3b8);
        if (((iVar19 < 0x2400000) && (ppVar10->model != 7)) &&
           (cVar7 = person_selectable(ppVar10,1), cVar7 != '\0')) {
          mark_person_selected(ppVar10,1,0);
          if (((ppVar10->vehicle != 0) &&
              (iVar19 = live_object(CONCAT22(extraout_var_03,ppVar10->vehicle)), iVar19 != 0)) &&
             ((*(char *)(iVar19 + 0x9e) != '\0' &&
              (iVar25 = (int)unit_type_array_vehicle[*(byte *)(iVar19 + 0x2b)].seats, 0 < iVar25))))
          {
            puVar18 = (undefined2 *)(iVar19 + 0x7a);
            do {
              ppVar17 = (T_person *)live_object(*puVar18);
              if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                mark_person_selected(ppVar17,1,0);
              }
              puVar18 = puVar18 + 1;
              iVar25 = iVar25 + -1;
            } while (iVar25 != 0);
          }
          local_25c[0] = local_25c[0] + 1;
          local_3c0 = ppVar10;
        }
      }
    }
    else if (uVar21 == 2) {
      ppVar10 = tribe->people;
      local_25c[0] = 0;
      PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
      PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
      PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
      PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
      PART(local_3b8,0,4) =
           CONCAT22((PART(local_21c[0].x,1,1) + 1) * 0x100,((byte)local_21c[0].x + 1) * 0x100);
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if (((((*(uint *)&person_state_types[ppVar10->state].flags & 8) != 0) &&
             ((ppVar10->flags2 & 0x800000) == 0)) &&
            (iVar19 = calc_squared_distance_toroidal((T_position *)&ppVar10->x,(T_position *)&local_3b8)
            , iVar19 < 0x2400000)) &&
           ((ppVar10->model != 7 && (cVar7 = person_selectable(ppVar10,1), cVar7 != '\0')))) {
          select_person_and_crew(ppVar10,'\x01',0);
          local_25c[0] = local_25c[0] + 1;
          local_3c0 = ppVar10;
        }
      }
    }
    if ((local_25c[0] != 0) && ((int)player_tribe == (uint)bVar6)) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x49:
    if (((bVar6 == 0xff) || (bVar8 = (byte)param_2->arg1, bVar8 == 0xff)) || (bVar8 == bVar6)) {
      bVar8 = 1;
    }
    else {
      bVar8 = game_state.alliances[(char)bVar6] & '\x01' << (bVar8 & 0x1f);
    }
    if (bVar8 == 0) {
      set_tribe_flag_1(bVar6,param_2->arg1);
    }
    else {
      reset_tribe_flag_1();
    }
    break;
  case 0x4a:
    start_campaign_level(param_2->arg1);
    break;
  case 0x4e:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      drop_spy_disguise(poVar13);
    }
    break;
  case 0x4f:
  case 0x50:
  case 0x51:
    PART(local_3b8,0,4) = param_2->arg2;
    local_3bc = (uint)local_3b8;
    if (tribe->cast_cooldown == 0) {
      local_3c8.x = (ushort)(uint)local_3b8;
      PART(local_3bc,2,2) = (ushort)((uint)local_3b8 >> 0x10);
      uVar9 = PART(local_3bc,2,2);
      local_3c8.y = PART(local_3bc,2,2);
      iVar19 = calc_point_height(local_3c8.x,uVar9);
      local_3c8.height = (short)iVar19;
      uVar21 = param_2->arg1;
      PART(local_35c[0].x,0,1) = (byte)uVar21;
      PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 8);
      local_35c[0].y = (ushort)(uVar21 >> 0x10);
      bVar3 = true;
      tribe->cast_cell = (ushort)uVar21;
      uVar23 = (uint)local_35c[0].y;
      uVar24 = (uint)(local_35c[0].y >> 0xb);
      if (((param_2->command == 0x51) && (tribe->player_type == 2)) &&
         (bVar8 = get_spell_stock((uint)bVar6,uVar24),
         CONCAT31(extraout_var,bVar8) == 0 || extraout_var < 0)) {
        bVar3 = false;
      }
      if (bVar3) {
        iVar19 = 0;
        if (param_2->command != 0x51) {
          iVar19 = spell_table[uVar24].cost;
        }
        *(int *)creation_args_top = iVar19;
        *(uint *)&creation_args_top->field_0x4 = uVar23 & 0x7ff;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        create_object(0xb,(byte)(uVar21 >> 0x1b),bVar6,&local_3c8);
        if (param_2->command == 0x51) {
          uVar21 = (uint)bVar6;
          bVar6 = get_spell_stock(uVar21,uVar24);
          if (CONCAT31(extraout_var_00,bVar6) != 0) {
            set_spell_stock(uVar21,uVar24,CONCAT31(extraout_var_00,bVar6) + -1);
            use_gift_count(uVar21,uVar24);
          }
        }
      }
    }
    break;
  case 0x53:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    uVar21 = param_2->arg1;
    PART(local_35c[0].x,0,1) = (byte)(uVar21 >> 0x10);
    PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 0x18);
    local_35c[0].y = (ushort)((int)uVar21 >> 0x1f);
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      ppVar17 = local_3c0;
      if ((((uint)ppVar10->model ==
            CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))) &&
          (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
          ppVar17 = local_3c0, cVar7 != '\0')) &&
         (cVar7 = person_selectable(ppVar10,1), ppVar17 = local_3c0, cVar7 != '\0')) {
        ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
        ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
        if (ppVar10->tribe == player_tribe) {
          set_portrait_person(ppVar10);
        }
        ppVar17 = ppVar10;
        if (ppVar10->vehicle != 0) {
          poVar13 = object_by_id[ppVar10->vehicle];
          poVar15 = (T_object *)0x0;
          if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
            poVar15 = poVar13;
          }
          if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
             (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
            puVar14 = (ushort *)&poVar15->field_0x7a;
            do {
              ppVar16 = (T_person *)0x0;
              if (((*puVar14 != 0) &&
                  (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                 (ppVar2->class != 0)) {
                ppVar16 = ppVar2;
              }
              if ((ppVar16 != (T_person *)0x0) && (ppVar10 != ppVar16)) {
                mark_person_selected(ppVar16,1,0);
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
      }
      local_3c0 = ppVar17;
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x54:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    local_3b0 = (T_person *)(param_2->arg1 & 0xffff);
    ppVar10 = tribe->people;
    if (local_3b0 == (T_person *)0x1) {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if (((ppVar10->model != 7) && ((ppVar10->selection_flags & 0x80) != 0)) &&
           (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
           cVar7 != '\0')) {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                  mark_person_selected(ppVar17,0,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
        }
      }
    }
    else {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        ppVar17 = local_3c0;
        if ((((ppVar10->model != 7) &&
             (ppVar16 = (T_person *)classify_follower_task(ppVar10), ppVar17 = local_3c0,
             ppVar16 == local_3b0)) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
            ppVar17 = local_3c0, cVar7 != '\0')) &&
           (cVar7 = person_selectable(ppVar10,1), ppVar17 = local_3c0, cVar7 != '\0')) {
          ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
          ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
          if (ppVar10->tribe == player_tribe) {
            set_portrait_person(ppVar10);
          }
          ppVar17 = ppVar10;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar16 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                   (ppVar2->class != 0)) {
                  ppVar16 = ppVar2;
                }
                if ((ppVar16 != (T_person *)0x0) && (ppVar10 != ppVar16)) {
                  mark_person_selected(ppVar16,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
        }
        local_3c0 = ppVar17;
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x55:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    uVar21 = param_2->arg1;
    local_3b0 = (T_person *)(uVar21 & 0xffff);
    PART(local_35c[0].x,0,1) = (byte)(uVar21 >> 0x10);
    PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 0x18);
    local_35c[0].y = (ushort)((int)uVar21 >> 0x1f);
    ppVar10 = tribe->people;
    if (local_3b0 == (T_person *)0x1) {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if ((((uint)ppVar10->model ==
              CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
            cVar7 != '\0')) && ((ppVar10->selection_flags & 0x80) != 0)) {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                  mark_person_selected(ppVar17,0,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
        }
      }
    }
    else {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        ppVar17 = local_3c0;
        if (((((uint)ppVar10->model ==
               CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))) &&
             (ppVar16 = (T_person *)classify_follower_task(ppVar10), ppVar17 = local_3c0,
             ppVar16 == local_3b0)) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&local_3c8.x,tribe->flags & 0x80),
            ppVar17 = local_3c0, cVar7 != '\0')) &&
           (cVar7 = person_selectable(ppVar10,1), ppVar17 = local_3c0, cVar7 != '\0')) {
          ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
          ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
          if (ppVar10->tribe == player_tribe) {
            set_portrait_person(ppVar10);
          }
          ppVar17 = ppVar10;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar16 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                   (ppVar2->class != 0)) {
                  ppVar16 = ppVar2;
                }
                if ((ppVar16 != (T_person *)0x0) && (ppVar16 != ppVar10)) {
                  mark_person_selected(ppVar16,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
        }
        local_3c0 = ppVar17;
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x56:
    if (param_2->arg2 == 0) {
      pause_spell(bVar6,param_2->arg1);
    }
    else {
      resume_spell(bVar6,param_2->arg1);
    }
    tribe->charge_focus = tribe->charge_focus & 0xfffffffe;
    break;
  case 0x5f:
    if (param_2->arg1 == 0) {
      tribe->flags = tribe->flags & 0xffffff7f;
    }
    else {
      tribe->flags = tribe->flags | 0x80;
    }
    break;
  case 0x60:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)param_2->arg1;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      if (param_2->arg2 == 0) {
        iVar19 = 1;
      }
      else {
        iVar19 = (int)unit_type_array_vehicle[poVar13->model].seats;
      }
      if (0 < iVar19) {
        do {
          if (poVar13->field_0x9e != '\0') {
            ppVar10 = (T_person *)0x0;
            if (((*(ushort *)&poVar13->field_0x7a != 0) &&
                (ppVar17 = (T_person *)object_by_id[*(ushort *)&poVar13->field_0x7a],
                (ppVar17->flags2 & 1) == 0)) && (ppVar17->class != 0)) {
              ppVar10 = ppVar17;
            }
            if (ppVar10 != (T_person *)0x0) {
              ppVar10->saved_vehicle = 0;
              clear_person_orders(ppVar10);
              leave_vehicle(ppVar10,'\0');
            }
          }
          iVar19 = iVar19 + -1;
        } while (iVar19 != 0);
      }
    }
    break;
  case 0x61:
  case 0x67:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      iVar19 = 0;
      bVar6 = poVar13->class;
      if (bVar6 == 2) {
        iVar19 = 6;
        local_3b0 = (T_person *)&poVar13->field_0x86;
      }
      else if (bVar6 == 4) {
        iVar19 = (int)(char)poVar13->field_0x9e;
        local_3b0 = (T_person *)&poVar13->field_0x7a;
      }
      else if (bVar6 == 9) {
        iVar19 = 0x14;
        local_3b0 = (T_person *)&poVar13->field_0x6a;
      }
      if (0 < iVar19) {
        PART(local_35c[0].x,0,1) = (byte)iVar19;
        PART(local_35c[0].x,1,1) = (byte)((uint)iVar19 >> 8);
        local_35c[0].y = (ushort)((uint)iVar19 >> 0x10);
        do {
          ppVar10 = (T_person *)0x0;
          if (((*(ushort *)&local_3b0->previous != 0) &&
              (ppVar17 = (T_person *)object_by_id[*(ushort *)&local_3b0->previous],
              (ppVar17->flags2 & 1) == 0)) && (ppVar17->class != 0)) {
            ppVar10 = ppVar17;
          }
          ppVar17 = local_3c0;
          if (ppVar10 != (T_person *)0x0) {
            if (param_2->arg1 == 0) {
              ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
              ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
              if (ppVar10->vehicle != 0) {
                poVar13 = object_by_id[ppVar10->vehicle];
                poVar15 = (T_object *)0x0;
                if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                  poVar15 = poVar13;
                }
                if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                   (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                  puVar14 = (ushort *)&poVar15->field_0x7a;
                  do {
                    ppVar17 = (T_person *)0x0;
                    if (((*puVar14 != 0) &&
                        (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                       (ppVar16->class != 0)) {
                      ppVar17 = ppVar16;
                    }
                    if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                      mark_person_selected(ppVar17,0,0);
                    }
                    puVar14 = puVar14 + 1;
                    iVar19 = iVar19 + -1;
                    ppVar17 = local_3c0;
                  } while (iVar19 != 0);
                }
              }
            }
            else {
              cVar7 = person_selectable(ppVar10,1);
              ppVar17 = local_3c0;
              if (cVar7 != '\0') {
                ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
                ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
                if ((ppVar10->tribe == player_tribe) && (game_state.portrait_person != ppVar10->id))
                {
                  PART(game_state,838940,1) = 0;
                  PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
                  game_state.portrait_person = ppVar10->id;
                }
                ppVar17 = ppVar10;
                if (ppVar10->vehicle != 0) {
                  poVar13 = object_by_id[ppVar10->vehicle];
                  poVar15 = (T_object *)0x0;
                  if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                    poVar15 = poVar13;
                  }
                  if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                     (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                    puVar14 = (ushort *)&poVar15->field_0x7a;
                    do {
                      ppVar16 = (T_person *)0x0;
                      if (((*puVar14 != 0) &&
                          (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                         (ppVar2->class != 0)) {
                        ppVar16 = ppVar2;
                      }
                      if ((ppVar16 != (T_person *)0x0) && (ppVar16 != ppVar10)) {
                        mark_person_selected(ppVar16,1,0);
                      }
                      puVar14 = puVar14 + 1;
                      iVar19 = iVar19 + -1;
                    } while (iVar19 != 0);
                  }
                }
              }
            }
          }
          local_3c0 = ppVar17;
          local_3b0 = (T_person *)((int)&local_3b0->previous + 2);
          iVar19 = CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) + -1
          ;
          PART(local_35c[0].x,0,1) = (byte)iVar19;
          PART(local_35c[0].x,1,1) = (byte)((uint)iVar19 >> 8);
          local_35c[0].y = (ushort)((uint)iVar19 >> 0x10);
        } while (iVar19 != 0);
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x62:
    ppVar10 = (T_person *)param_2->arg2;
    local_3b0 = ppVar10;
    cVar7 = guard_post_allowed(ppVar10,bVar6,1);
    if (cVar7 != '\0') {
      order_selected_to_site(tribe,'\x01',(T_object *)0x0,(ushort)local_3b0);
    }
    for (poVar13 = object_by_id
                   [(short)(&game_state.cells[0].first_object)
                           [(((uint)local_3b0 & 0xfe) * 2 | (uint)local_3b0 & 0xfe00) * 2]];
        poVar13 != (T_object *)0x0; poVar13 = object_by_id[poVar13->cell_next]) {
      if ((((poVar13->class == 1) && ((int)poVar13->tribe == (uint)bVar6)) &&
          ((poVar13->field_0x7a & 0x80) == 0)) &&
         (((*(uint *)&person_state_types[poVar13->state].flags & 8) != 0 &&
          ((poVar13->flags2 & 0x100000) == 0)))) {
        poVar13->field_0x7d = poVar13->state;
        empty_unit_function(poVar13);
        poVar13->state = 0x2b;
        init_object_state(poVar13);
      }
    }
    if (((int)player_tribe == (uint)bVar6) &&
       (cVar7 = guard_post_allowed(ppVar10,bVar6,0), cVar7 != '\0')) {
      local_3b0 = (T_person *)((uint)local_3b0 & 0xfffffefe);
      PART(local_35c[0].x,0,1) = 0;
      PART(local_35c[0].x,1,1) = (byte)local_3b0;
      local_35c[0].y = (ushort)PART(local_3b0,1,1) << 8;
      iVar19 = calc_point_height((ushort)(byte)local_3b0 << 8,
                                 CONCAT11((undefined1)local_35c[0].height,PART(local_3b0,1,1)) << 8);
      PART(local_35c[0].height,0,1) = (undefined1)iVar19;
      PART(local_35c[0].height,1,1) = (undefined1)((uint)iVar19 >> 8);
      cVar7 = secondary_pool_has_room(10,0x10);
      if (cVar7 != '\0') {
        create_secondary_object(10,0x10,player_tribe,local_35c);
      }
    }
    break;
  case 99:
  case 100:
  case 0x65:
    uVar21 = param_2->arg2;
    PART(local_35c[0].x,0,1) = (byte)uVar21;
    PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 8);
    local_35c[0].y = (ushort)(uVar21 >> 0x10);
    cVar7 = FUN_0047bf00(bVar6,uVar21,1);
    if ((cVar7 != '\0') && (raise_lower_cost <= tribe->mana)) {
      PART(local_35c[0].x,0,1) = (byte)local_35c[0].x & 0xfe;
      uVar9 = (ushort)PART(local_35c[0].x,1,1);
      PART(local_35c[0].x,1,1) = PART(local_35c[0].x,1,1) & 0xfe;
      calc_point_height((ushort)(byte)local_35c[0].x << 8,(uVar9 & 0xfffe) << 8);
    }
    break;
  case 0x66:
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      cVar7 = person_guards_cell(ppVar10,param_2->arg2);
      ppVar17 = local_3c0;
      if (cVar7 != '\0') {
        if (param_2->arg1 == 0) {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                  mark_person_selected(ppVar17,0,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
                ppVar17 = local_3c0;
              } while (iVar19 != 0);
            }
          }
        }
        else {
          cVar7 = person_selectable(ppVar10,1);
          ppVar17 = local_3c0;
          if (cVar7 != '\0') {
            ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
            ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
            if ((ppVar10->tribe == player_tribe) && (game_state.portrait_person != ppVar10->id)) {
              PART(game_state,838940,1) = 0;
              PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
              game_state.portrait_person = ppVar10->id;
            }
            ppVar17 = ppVar10;
            if (ppVar10->vehicle != 0) {
              poVar13 = object_by_id[ppVar10->vehicle];
              poVar15 = (T_object *)0x0;
              if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                poVar15 = poVar13;
              }
              if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                 (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                puVar14 = (ushort *)&poVar15->field_0x7a;
                do {
                  ppVar16 = (T_person *)0x0;
                  if (((*puVar14 != 0) &&
                      (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                     (ppVar2->class != 0)) {
                    ppVar16 = ppVar2;
                  }
                  if ((ppVar16 != (T_person *)0x0) && (ppVar16 != ppVar10)) {
                    mark_person_selected(ppVar16,1,0);
                  }
                  puVar14 = puVar14 + 1;
                  iVar19 = iVar19 + -1;
                } while (iVar19 != 0);
              }
            }
          }
        }
      }
      local_3c0 = ppVar17;
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x68:
    stop_guards_and_patrols(bVar6);
    break;
  case 0x69:
    uVar21 = param_2->arg1;
    PART(local_21c[0].x,0,1) = (byte)uVar21;
    PART(local_21c[0].x,1,1) = (byte)(uVar21 >> 8);
    local_3b0 = (T_person *)param_2->arg2;
    cancel_plans_in_way(local_3b0,CONCAT22(local_21c[0].y,(short)uVar21),
                        CONCAT13((undefined1)local_21c[0].height,
                                 CONCAT21(local_21c[0].y,PART(local_21c[0].x,1,1))),
                        CONCAT31((int3)(uVar21 >> 8),bVar6),0);
    break;
  case 0x6d:
  case 0x79:
    select_people_in_box(tribe,(int)param_2);
    break;
  case 0x6e:
    ppVar10 = tribe->shaman;
    if ((ppVar10 != (T_person *)0x0) && ((ppVar10->flags4 & 0x80) == 0)) {
      uVar5 = *(undefined2 *)((int)&param_2->arg2 + 2);
      ppVar10->goal_x = *(undefined2 *)&param_2->arg2;
      ppVar10->goal_y = uVar5;
      tribe->shaman->animation_mode = (byte)param_2->arg1;
      ppVar10 = tribe->shaman;
      if ((ppVar10->flags2 & 0x100000) == 0) {
        ppVar10->previous_state = ppVar10->state;
        empty_unit_function(ppVar10);
        ppVar10->state = 0x26;
        init_object_state((T_object *)ppVar10);
      }
    }
    break;
  case 0x70:
    if ((game_state.game_flags & 2) == 0) {
      PART(local_21c[0].x,0,1) = (byte)param_2->arg1;
      PART(local_21c[0].x,1,1) = (byte)(param_2->arg1 >> 8);
      PART(local_35c[0].x,1,1) = (byte)local_21c[0].x & 0xfe;
      PART(local_35c[0].x,0,1) = 0;
      local_35c[0].y = (ushort)(PART(local_21c[0].x,1,1) & 0xfe) << 8;
      uVar9 = CONCAT11((undefined1)local_35c[0].height,PART(local_21c[0].x,1,1));
      uVar4 = CONCAT21(local_35c[0].y,(byte)local_21c[0].x);
      PART(local_21c[0].x,0,1) = PART(local_35c[0].x,1,1);
      PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
      iVar19 = calc_point_height(((ushort)uVar4 & 0xfe) << 8,(uVar9 & 0xfffe) << 8);
      PART(local_35c[0].height,0,1) = (undefined1)iVar19;
      PART(local_35c[0].height,1,1) = (undefined1)((uint)iVar19 >> 8);
      *(uint *)creation_args_top = param_2->arg2;
      *(undefined4 *)&creation_args_top->field_0x4 = 0;
      creation_args_top->unit_ptr = (T_object *)0x0;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      create_object(7,0x56,bVar6,local_35c);
    }
    break;
  case 0x71:
    local_3b0 = (T_person *)0x0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (ppVar10 = (T_person *)object_by_id[uVar9], (ppVar10->flags2 & 1) == 0)) &&
       (ppVar10->class != 0)) {
      local_3b0 = ppVar10;
    }
    if (local_3b0 != (T_person *)0x0) {
      PART(local_35c[0].x,0,1) = 0;
      PART(local_35c[0].x,1,1) = 0;
      local_35c[0].y = 0;
      while (ppVar10 = (T_person *)next_worshipper((T_object *)local_3b0,(int *)local_35c,bVar6),
            ppVar10 != (T_person *)0x0) {
        if (param_2->arg1 == 0) {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          ppVar17 = local_3c0;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                  mark_person_selected(ppVar17,0,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
                ppVar17 = local_3c0;
              } while (iVar19 != 0);
            }
          }
        }
        else {
          cVar7 = person_selectable(ppVar10,1);
          ppVar17 = local_3c0;
          if (cVar7 != '\0') {
            ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
            ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
            if ((ppVar10->tribe == player_tribe) && (game_state.portrait_person != ppVar10->id)) {
              PART(game_state,838940,1) = 0;
              PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
              game_state.portrait_person = ppVar10->id;
            }
            ppVar17 = ppVar10;
            if (ppVar10->vehicle != 0) {
              poVar13 = object_by_id[ppVar10->vehicle];
              poVar15 = (T_object *)0x0;
              if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                poVar15 = poVar13;
              }
              if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                 (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                puVar14 = (ushort *)&poVar15->field_0x7a;
                do {
                  ppVar16 = (T_person *)0x0;
                  if (((*puVar14 != 0) &&
                      (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                     (ppVar2->class != 0)) {
                    ppVar16 = ppVar2;
                  }
                  if ((ppVar16 != (T_person *)0x0) && (ppVar10 != ppVar16)) {
                    mark_person_selected(ppVar16,1,0);
                  }
                  puVar14 = puVar14 + 1;
                  iVar19 = iVar19 + -1;
                } while (iVar19 != 0);
              }
            }
          }
        }
        local_3c0 = ppVar17;
        iVar19 = CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) + 1;
        PART(local_35c[0].x,0,1) = (byte)iVar19;
        PART(local_35c[0].x,1,1) = (byte)((uint)iVar19 >> 8);
        local_35c[0].y = (ushort)((uint)iVar19 >> 0x10);
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x72:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    uVar21 = param_2->arg1;
    local_3b0 = (T_person *)(uVar21 & 0xffff);
    local_3cd = '\0';
    PART(local_35c[0].x,0,1) = (byte)(uVar21 >> 0x10);
    PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 0x18);
    local_35c[0].y = (ushort)((int)uVar21 >> 0x1f);
    local_25c[0] = 0;
    if (0 < select_batch) {
      do {
        poVar13 = (T_object *)
                  next_follower(bVar6,CONCAT22(local_35c[0].y,
                                               CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)),
                                local_3b0,&local_3c8);
        if (poVar13 != (T_object *)0x0) {
          poVar13->field_0x7a = poVar13->field_0x7a | 0x80;
          poVar13->flags3 = poVar13->flags3 & 0xefffffff;
          if (poVar13->tribe == player_tribe) {
            set_portrait_person(poVar13);
          }
          if (*(ushort *)&poVar13->field_0x9f != 0) {
            poVar15 = object_by_id[*(ushort *)&poVar13->field_0x9f];
            poVar20 = (T_object *)0x0;
            if (((poVar15->flags2 & 1) == 0) && (poVar15->class != 0)) {
              poVar20 = poVar15;
            }
            if (((poVar20 != (T_object *)0x0) && (poVar20->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar20->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar20->field_0x7a;
              do {
                poVar15 = (T_object *)0x0;
                if (((*puVar14 != 0) &&
                    (poVar20 = object_by_id[*puVar14], (poVar20->flags2 & 1) == 0)) &&
                   (poVar20->class != 0)) {
                  poVar15 = poVar20;
                }
                if ((poVar15 != (T_object *)0x0) && (poVar13 != poVar15)) {
                  mark_person_selected(poVar15,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
          local_3cd = local_3cd + '\x01';
        }
        local_25c[0] = local_25c[0] + 1;
      } while (local_25c[0] < select_batch);
    }
    if (local_3cd != '\0') {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x73:
    game_state.profiles[bVar6].field_0x36 = (char)param_2->arg1;
    break;
  case 0x74:
    iVar19 = 0;
    do {
      if ((game_state.profiles[bVar6].spells & 1 << ((byte)iVar19 & 0x1f)) != 0) {
        if (param_2->arg2 == 0) {
          pause_spell((uint)bVar6,iVar19);
        }
        else {
          resume_spell();
        }
      }
      iVar19 = iVar19 + 1;
    } while (iVar19 < 0x20);
    tribe->charge_focus = tribe->charge_focus & 0xfffffffe;
    break;
  case 0x75:
    if (((uint)tribe->focused_spell != param_2->arg1) ||
       (bVar3 = true, (tribe->charge_focus & 1) == 0)) {
      bVar3 = false;
    }
    if (bVar3) {
      iVar19 = 0;
      do {
        uVar21 = 1 << ((byte)iVar19 & 0x1f);
        if ((game_state.profiles[bVar6].spells & uVar21) != 0) {
          if ((tribe->charge_focus & uVar21) == 0) {
            pause_spell((uint)bVar6,iVar19);
          }
          else {
            resume_spell();
          }
        }
        iVar19 = iVar19 + 1;
      } while (iVar19 < 0x20);
      tribe->charge_focus = tribe->charge_focus & 0xfffffffe;
      tribe->focused_spell = 0;
    }
    else {
      iVar19 = 0;
      tribe->charge_focus = 0;
      uVar21 = (uint)bVar6;
      do {
        uVar24 = 1 << ((byte)iVar19 & 0x1f);
        if (((game_state.profiles[uVar21].spells & uVar24) != 0) &&
           (iVar25 = spell_is_unpaused(uVar21,iVar19), iVar25 != 0)) {
          tribe->charge_focus = tribe->charge_focus | uVar24;
          pause_spell(uVar21,iVar19);
        }
        iVar19 = iVar19 + 1;
      } while (iVar19 < 0x20);
      resume_spell(uVar21,param_2->arg1);
      tribe->focused_spell = (byte)param_2->arg1;
      tribe->charge_focus = tribe->charge_focus | 1;
    }
    break;
  case 0x76:
    _swprintf((wchar_t *)local_21c,(wchar_t *)&DAT_00599970,DAT_00972cb0);
    show_status_text((wchar16 *)local_21c,0x10,bVar6,0);
    fill_spells(tribe);
    break;
  case 0x77:
    uVar21 = (param_2->arg2 & 0xfe) * 2 | param_2->arg2 & 0xfe00;
    if ((((*(byte *)((int)&game_state.cells[0].flags + uVar21 * 4 + 1) & 2) != 0) &&
        (local_3b0 = (T_person *)object_by_id[(&game_state.cells[0].building)[uVar21 * 2] & 0x3ff],
        local_3b0 != (T_person *)0x0)) && (local_3b0->class == 2)) {
      for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
          ppVar10 = (T_person *)ppVar10->next_in_list) {
        iVar19 = person_attacks_building(ppVar10,(int)local_3b0);
        ppVar17 = local_3c0;
        if (iVar19 != 0) {
          if (param_2->arg1 == 0) {
            ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
            ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
            if (ppVar10->vehicle != 0) {
              poVar13 = object_by_id[ppVar10->vehicle];
              poVar15 = (T_object *)0x0;
              if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                poVar15 = poVar13;
              }
              if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                 (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                puVar14 = (ushort *)&poVar15->field_0x7a;
                do {
                  ppVar17 = (T_person *)0x0;
                  if (((*puVar14 != 0) &&
                      (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                     (ppVar16->class != 0)) {
                    ppVar17 = ppVar16;
                  }
                  if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                    mark_person_selected(ppVar17,0,0);
                  }
                  puVar14 = puVar14 + 1;
                  iVar19 = iVar19 + -1;
                  ppVar17 = local_3c0;
                } while (iVar19 != 0);
              }
            }
          }
          else {
            cVar7 = person_selectable(ppVar10,1);
            ppVar17 = local_3c0;
            if (cVar7 != '\0') {
              ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
              ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
              if ((ppVar10->tribe == player_tribe) && (game_state.portrait_person != ppVar10->id)) {
                PART(game_state,838940,1) = 0;
                PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
                game_state.portrait_person = ppVar10->id;
              }
              ppVar17 = ppVar10;
              if (ppVar10->vehicle != 0) {
                poVar13 = object_by_id[ppVar10->vehicle];
                poVar15 = (T_object *)0x0;
                if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                  poVar15 = poVar13;
                }
                if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                   (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                  puVar14 = (ushort *)&poVar15->field_0x7a;
                  do {
                    ppVar16 = (T_person *)0x0;
                    if (((*puVar14 != 0) &&
                        (ppVar2 = (T_person *)object_by_id[*puVar14], (ppVar2->flags2 & 1) == 0)) &&
                       (ppVar2->class != 0)) {
                      ppVar16 = ppVar2;
                    }
                    if ((ppVar16 != (T_person *)0x0) && (ppVar16 != ppVar10)) {
                      mark_person_selected(ppVar16,1,0);
                    }
                    puVar14 = puVar14 + 1;
                    iVar19 = iVar19 + -1;
                  } while (iVar19 != 0);
                }
              }
            }
          }
        }
        local_3c0 = ppVar17;
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x78:
    local_3b0 = (T_person *)param_2->arg2;
    iVar19 = owned_swamp_at(local_3b0,bVar6);
    if (iVar19 != 0) {
      *(undefined2 *)(iVar19 + 0x6c) = 0;
    }
    break;
  case 0x7a:
    tribe->guard_post_chain = 0;
    break;
  case 0x7b:
    DAT_00895e9c = 1;
    PART(local_35c[0].x,0,1) = 0;
    PART(local_35c[0].x,1,1) = 0;
    local_35c[0].y = 0;
    uVar9 = (ushort)param_2->arg2;
    if (((uVar9 != 0) && (poVar13 = object_by_id[uVar9], (poVar13->flags2 & 1) == 0)) &&
       (poVar13->class != 0)) {
      PART(local_35c[0].x,0,1) = (byte)poVar13;
      PART(local_35c[0].x,1,1) = (byte)((uint)poVar13 >> 8);
      local_35c[0].y = (ushort)((uint)poVar13 >> 0x10);
    }
    if (CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) != 0) {
      iVar19 = CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x));
      if ((*(byte *)(iVar19 + 0x7a) & 0x80) == 0) {
        cVar7 = person_selectable(iVar19,1);
        if (cVar7 != '\0') {
          if (param_2->arg1 == 0) {
            for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
                ppVar10 = (T_person *)ppVar10->next_in_list) {
              ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
              ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
              if (ppVar10->vehicle != 0) {
                poVar13 = object_by_id[ppVar10->vehicle];
                poVar15 = (T_object *)0x0;
                if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                  poVar15 = poVar13;
                }
                if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                   (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                  puVar14 = (ushort *)&poVar15->field_0x7a;
                  do {
                    ppVar17 = (T_person *)0x0;
                    if (((*puVar14 != 0) &&
                        (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                       (ppVar16->class != 0)) {
                      ppVar17 = ppVar16;
                    }
                    if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                      mark_person_selected(ppVar17,0,0);
                    }
                    puVar14 = puVar14 + 1;
                    iVar19 = iVar19 + -1;
                  } while (iVar19 != 0);
                }
              }
            }
          }
          iVar19 = CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x));
          *(byte *)(iVar19 + 0x7a) = *(byte *)(iVar19 + 0x7a) | 0x80;
          *(uint *)(iVar19 + 0x14) = *(uint *)(iVar19 + 0x14) & 0xefffffff;
          if ((*(sbyte *)(iVar19 + 0x2f) == player_tribe) &&
             (game_state.portrait_person != *(ushort *)(iVar19 + 0x24))) {
            PART(game_state,838940,1) = 0;
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            game_state.portrait_person = *(ushort *)(iVar19 + 0x24);
          }
          uVar9 = *(ushort *)
                   (CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) +
                   0x9f);
          if (uVar9 != 0) {
            poVar13 = object_by_id[uVar9];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                poVar13 = (T_object *)0x0;
                if (((*puVar14 != 0) &&
                    (poVar15 = object_by_id[*puVar14], (poVar15->flags2 & 1) == 0)) &&
                   (poVar15->class != 0)) {
                  poVar13 = poVar15;
                }
                if ((poVar13 != (T_object *)0x0) &&
                   ((T_object *)
                    CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) !=
                    poVar13)) {
                  mark_person_selected(poVar13,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
          PART(local_3b8,4,4) = 1;
          local_3c0 = (T_person *)
                      CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x));
        }
      }
      else if (param_2->arg1 != 0) {
        iVar19 = CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x));
        *(uint *)(iVar19 + 0x14) = *(uint *)(iVar19 + 0x14) & 0xffffff7f;
        *(byte *)(iVar19 + 0x7a) = *(byte *)(iVar19 + 0x7a) & 0x7f;
        if (*(ushort *)(iVar19 + 0x9f) != 0) {
          poVar13 = object_by_id[*(ushort *)(iVar19 + 0x9f)];
          poVar15 = (T_object *)0x0;
          if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
            poVar15 = poVar13;
          }
          if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
             (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
            puVar14 = (ushort *)&poVar15->field_0x7a;
            do {
              poVar13 = (T_object *)0x0;
              if (((*puVar14 != 0) && (poVar15 = object_by_id[*puVar14], (poVar15->flags2 & 1) == 0)
                  ) && (poVar15->class != 0)) {
                poVar13 = poVar15;
              }
              if ((poVar13 != (T_object *)0x0) &&
                 ((T_object *)
                  CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x)) !=
                  poVar13)) {
                mark_person_selected(poVar13,0,0);
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x7c:
    building_counterattack(bVar6);
    break;
  case 0x7d:
    DAT_00895e9c = 1;
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    iVar19 = (int)param_2->arg1 >> 0x10;
    if (iVar19 == 7) {
      ppVar10 = tribe->shaman;
      if ((ppVar10 != (T_person *)0x0) && (cVar7 = person_selectable(ppVar10,0), cVar7 != '\0')) {
        ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
        ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
        if (ppVar10->tribe == player_tribe) {
          set_portrait_person(ppVar10);
        }
        if (ppVar10->vehicle != 0) {
          poVar13 = object_by_id[ppVar10->vehicle];
          poVar15 = (T_object *)0x0;
          if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
            poVar15 = poVar13;
          }
          if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
             (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
            puVar14 = (ushort *)&poVar15->field_0x7a;
            do {
              ppVar17 = (T_person *)0x0;
              if (((*puVar14 != 0) &&
                  (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                 (ppVar16->class != 0)) {
                ppVar17 = ppVar16;
              }
              if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                mark_person_selected(ppVar17,1,0);
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
LAB_00441c43:
        local_3c0 = ppVar10;
        PART(local_3b8,4,4) = 1;
      }
    }
    else {
      ppVar10 = (T_person *)next_follower((int)tribe->index,iVar19,param_2->arg1 & 0xffff,&local_3c8);
      if (ppVar10 != (T_person *)0x0) {
        if ((ppVar10->selection_flags & 0x80) == 0) {
          cVar7 = person_selectable(ppVar10,0);
          if (cVar7 != '\0') {
            ppVar10->selection_flags = ppVar10->selection_flags | 0x80;
            ppVar10->flags3 = ppVar10->flags3 & 0xefffffff;
            if (ppVar10->tribe == player_tribe) {
              set_portrait_person(ppVar10);
            }
            if (ppVar10->vehicle != 0) {
              poVar13 = object_by_id[ppVar10->vehicle];
              poVar15 = (T_object *)0x0;
              if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
                poVar15 = poVar13;
              }
              if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
                 (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
                puVar14 = (ushort *)&poVar15->field_0x7a;
                do {
                  ppVar17 = (T_person *)0x0;
                  if (((*puVar14 != 0) &&
                      (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                     (ppVar16->class != 0)) {
                    ppVar17 = ppVar16;
                  }
                  if ((ppVar17 != (T_person *)0x0) && (ppVar17 != ppVar10)) {
                    mark_person_selected(ppVar17,1,0);
                  }
                  puVar14 = puVar14 + 1;
                  iVar19 = iVar19 + -1;
                } while (iVar19 != 0);
              }
            }
            goto LAB_00441c43;
          }
        }
        else {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          if (ppVar10->vehicle != 0) {
            poVar13 = object_by_id[ppVar10->vehicle];
            poVar15 = (T_object *)0x0;
            if (((poVar13->flags2 & 1) == 0) && (poVar13->class != 0)) {
              poVar15 = poVar13;
            }
            if (((poVar15 != (T_object *)0x0) && (poVar15->field_0x9e != '\0')) &&
               (iVar19 = (int)unit_type_array_vehicle[poVar15->model].seats, 0 < iVar19)) {
              puVar14 = (ushort *)&poVar15->field_0x7a;
              do {
                ppVar17 = (T_person *)0x0;
                if (((*puVar14 != 0) &&
                    (ppVar16 = (T_person *)object_by_id[*puVar14], (ppVar16->flags2 & 1) == 0)) &&
                   (ppVar16->class != 0)) {
                  ppVar17 = ppVar16;
                }
                if ((ppVar17 != (T_person *)0x0) && (ppVar10 != ppVar17)) {
                  mark_person_selected(ppVar17,0,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
        }
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x7e:
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      if (((((ppVar10->selection_flags & 0x80) != 0) && (ppVar10->vehicle == 0)) &&
          ((ppVar10->flags2 & 0x800000) == 0)) &&
         (((bVar6 = ppVar10->state, bVar6 != 0x19 && (bVar6 != 0x1d)) &&
          ((ppVar10->flags2 & 0x100000) == 0)))) {
        ppVar10->previous_state = bVar6;
        empty_unit_function(ppVar10);
        ppVar10->state = 0x2b;
        init_object_state((T_object *)ppVar10);
      }
    }
    break;
  case 0x7f:
    uVar21 = param_2->arg1;
    local_3b0 = (T_person *)(uVar21 & 0xffff);
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    pvVar11 = (T_vehicle *)boats;
    if ((unit_type_array_vehicle[(int)uVar21 >> 0x10].flags & 1) != 0) {
      pvVar11 = (T_vehicle *)balloons;
    }
    if (pvVar11 != (T_vehicle *)0x0) {
      do {
        if ((((int)pvVar11->tribe == (uint)bVar6) && (pvVar11->passenger_count != 0)) &&
           (cVar7 = within_nearby_radius((T_object *)pvVar11,&local_3c8.x,tribe->flags & 0x80),
           cVar7 != '\0')) {
          PART(local_35c[0].x,0,1) = 1;
          if (local_3b0 != (T_person *)0x0) {
            iVar19 = 0;
            bVar3 = false;
            if (0 < unit_type_array_vehicle[pvVar11->model].seats) {
              puVar14 = pvVar11->seats;
              do {
                if (bVar3) goto LAB_00441e3b;
                poVar13 = (T_object *)0x0;
                if (((*puVar14 != 0) &&
                    (poVar15 = object_by_id[*puVar14], (poVar15->flags2 & 1) == 0)) &&
                   (poVar15->class != 0)) {
                  poVar13 = poVar15;
                }
                if ((poVar13 != (T_object *)0x0) && ((T_person *)(uint)poVar13->model == local_3b0)) {
                  bVar3 = true;
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + 1;
              } while (iVar19 < unit_type_array_vehicle[pvVar11->model].seats);
            }
            if (!bVar3) {
              PART(local_35c[0].x,0,1) = 0;
            }
          }
LAB_00441e3b:
          if (((byte)local_35c[0].x != 0) &&
             (iVar19 = select_transport_passengers(pvVar11,'\x01',&local_368), iVar19 != 0)) {
            local_3c0 = local_368;
          }
        }
        pvVar11 = (T_vehicle *)pvVar11->next_in_list;
      } while (pvVar11 != (T_vehicle *)0x0);
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x80:
  case 0x81:
    uVar21 = param_2->arg1;
    local_3b0 = (T_person *)(uVar21 & 0xffff);
    PART(local_21c[0].x,0,1) = (byte)param_2->arg2;
    PART(local_21c[0].x,1,1) = (byte)(param_2->arg2 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    local_3c8.x = ((byte)local_21c[0].x + 1) * 0x100;
    local_3c8.y = (PART(local_21c[0].x,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(local_3c8.x,local_3c8.y);
    local_3c8.height = (short)iVar19;
    if (param_2->command == 0x80) {
      PART(local_35c[0].x,0,1) = (byte)select_batch;
      PART(local_35c[0].x,1,1) = (byte)((uint)select_batch >> 8);
      local_35c[0].y = (ushort)((uint)select_batch >> 0x10);
    }
    else {
      PART(local_35c[0].x,0,1) = 1;
      PART(local_35c[0].x,1,1) = 0;
      local_35c[0].y = 0;
    }
    iVar19 = 0;
    iVar25 = 0;
    local_3c0 = (T_person *)0x0;
    if (0 < CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))) {
      do {
        pvVar11 = (T_vehicle *)
                  nearest_crewed_vehicle(bVar6,(int)uVar21 >> 0x10,local_3b0,&local_3c8,0);
        if (pvVar11 == (T_vehicle *)0x0) break;
        iVar12 = select_transport_passengers(pvVar11,'\x01',&local_368);
        if ((iVar12 != 0) && (iVar19 = iVar19 + 1, local_3c0 == (T_person *)0x0)) {
          local_3c0 = local_368;
        }
        iVar25 = iVar25 + 1;
      } while (iVar25 < CONCAT22(local_35c[0].y,CONCAT11(PART(local_35c[0].x,1,1),(byte)local_35c[0].x))
              );
    }
    if (iVar19 != 0) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x82:
    order_shaman_guard(CONCAT31((int3)(param_2->command - 0xc >> 8),bVar6),param_2->arg1);
    break;
  case 0x83:
    if ((game_state.game_flags & 0x20) == 0) {
      begin_land_shaping();
    }
    else {
      end_land_shaping();
    }
    break;
  case 0x84:
    if (tribe->cast_cooldown == 0) {
      uVar21 = param_2->arg2;
      PART(local_3bc,2,2) = (ushort)(uVar21 >> 0x10);
      uVar9 = PART(local_3bc,2,2);
      local_3c8.x = (ushort)uVar21;
      local_3c8.y = PART(local_3bc,2,2);
      local_3c8.height = 0;
      local_3bc = uVar21;
      iVar19 = calc_point_height(local_3c8.x,uVar9);
      local_3c8.height = (short)iVar19;
      uVar21 = param_2->arg1;
      PART(local_35c[0].x,0,1) = (byte)uVar21;
      PART(local_35c[0].x,1,1) = (byte)(uVar21 >> 8);
      local_35c[0].y = (ushort)(uVar21 >> 0x10);
      local_3b0 = (T_person *)CONCAT22(PART(local_3b0,2,2),(short)uVar21);
      local_3b0 = (T_person *)(CONCAT31(((B3 *)((uint8_t *)&(local_3b0) + 1))->v,(byte)local_35c[0].x) & 0xfffffefe);
      local_370 = ((byte)local_3b0 + 1) * 0x100;
      uStack_36e = (PART(local_3b0,1,1) + 1) * 0x100;
      iVar19 = calc_point_height(local_370,uStack_36e);
      uStack_36c = (undefined2)iVar19;
      bVar3 = true;
      uVar21 = (uint)(local_35c[0].y >> 0xb);
      if ((tribe->player_type == 2) &&
         (bVar8 = get_spell_stock((uint)bVar6,uVar21),
         CONCAT31(extraout_var_01,bVar8) == 0 || extraout_var_01 < 0)) {
        bVar3 = false;
      }
      if (bVar3) {
        create_spell_effects(uVar21,bVar6,&local_3c8,&local_3c8,&local_370);
        announce_enemy_spell(bVar6,uVar21,&local_3bc);
        bVar8 = get_spell_stock((uint)bVar6,uVar21);
        if (CONCAT31(extraout_var_02,bVar8) != 0) {
          set_spell_stock((uint)bVar6,uVar21,CONCAT31(extraout_var_02,bVar8) + -1);
        }
        if ((((byte)demo_flags & 0x10) == 0) && (tribe->player_type == 2)) {
          tribe->cast_cooldown = 0xc;
        }
      }
    }
    break;
  case 0x85:
    local_3b0 = (T_person *)param_2->arg2;
    uVar21 = param_2->arg1;
    PART(local_21c[0].x,0,1) = (byte)local_3b0;
    PART(local_21c[0].x,1,1) = (byte)((uint)local_3b0 >> 8);
    PART(local_21c[0].x,0,1) = (byte)local_21c[0].x & 0xfe;
    local_3c8.x = (ushort)(byte)local_21c[0].x << 8;
    local_3c8.y = (ushort)(PART(local_21c[0].x,1,1) & 0xfe) << 8;
    uVar4 = CONCAT21(local_3c8.height,PART(local_21c[0].x,1,1));
    PART(local_21c[0].x,1,1) = PART(local_21c[0].x,1,1) & 0xfe;
    iVar19 = calc_point_height(local_3c8.x,((ushort)uVar4 & 0xfffe) << 8);
    local_3c8.height = (short)iVar19;
    create_object(7,(uVar21 == 0) + 0x2c,bVar6,&local_3c8);
    break;
  case 0x86:
    uVar21 = param_2->arg2;
    PART(local_21c[0].x,0,1) = (byte)uVar21;
    PART(local_21c[0].x,1,1) = (byte)(uVar21 >> 8);
    local_21c[0].y = (ushort)(uVar21 >> 0x10);
    local_364.x = (ushort)uVar21;
    local_364.y = local_21c[0].y;
    iVar19 = calc_point_height(local_364.x,local_21c[0].y);
    local_364.height = (short)iVar19;
    uVar21 = param_2->arg1;
    poVar13 = create_object((byte)(uVar21 >> 0x10),(byte)(uVar21 & 0xffff),bVar6,&local_364);
    if (poVar13 == (T_object *)0x0) break;
    clear_outcome();
    (*(uint32_t *)&unit_land_array_end) = poVar13;
    get_unit_name((ushort)(uVar21 >> 0x10),(ushort)uVar21,(wchar16 *)local_25c,(wchar16 *)&local_3b0
                 );
    _swprintf((wchar_t *)local_35c,u_CHEAT_THING___s___s___d__d__0059cc4c,local_25c,&local_3b0,
              (int)uVar21 >> 0x10,uVar21 & 0xffff);
    ppVar26 = local_35c;
    uVar9 = 0x10;
LAB_0044228c:
    show_status_text((wchar16 *)ppVar26,uVar9,bVar6,0);
  }
  if (local_3c0 != (T_person *)0x0) {
    selection_voices(tribe,(T_object *)local_3c0,PART(local_3b8,4,4));
  }
  return;
}
