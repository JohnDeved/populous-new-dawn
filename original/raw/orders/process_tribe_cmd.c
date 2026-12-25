#include "../original.h"

// 0043e8e0
/* Carry out one packet (large switch over command numbers) */

void process_tribe_cmd(T_tribe *tribe,T_order_packet *packet)

{
  T_building *pbVar1;
  T_person *ppVar2;
  bool bVar3;
  undefined2 uVar5;
  byte tribe_index;
  byte bVar6;
  char cVar7;
  byte bVar8;
  ushort uVar9;
  T_person *ppVar10;
  T_vehicle *pvVar11;
  int iVar12;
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
  wchar_t *_Format;
  undefined4 uVar27;
  char added;                 // people selected by order 0x72
  T_position place;
  T_position position;
  T_person *speaker;          // the person who answers, if any
  int one_person;
  uint cast_point;
  uint cells;
  ushort cell;                // x and y as bytes
  uint centre;                // x and y of a point
  int number;
  int count;
  uint wanted;
  ushort *seat;
  T_person *person;
  T_person *passenger;
  T_object *head;
  T_object *target;
  wchar_t *message;
  wchar_t class_name [32];
  wchar_t type_name [32];
  wchar_t text [270];

  tribe_index = tribe->index;
  iVar19 = 0;
  speaker = (T_person *)0x0;
  one_person = 0;
  switch(packet->command) {
  case 0xc:
  case 0x1c:
    switch(packet->arg1) {
    case 1:
      if ((session_flags & 8) == 0) {
        if ((int)player_tribe == (uint)tribe_index) {
          DAT_00895d8f = 3;
          iVar19 = 0xee;
        }
      }
      else {
        iVar19 = 0xed;
        if ((int)player_tribe == (uint)tribe_index) {
          session_flags = session_flags & 0xf7ffffff;
          DAT_00895d8f = 2;
        }
      }
      if (DAT_00895d8f != 0) {
        PART(DAT_00895d97,0,1) = packet->command;
      }
      clear_pause_text();
      _swprintf(text,u__s_____0059cca4,(&texts)[iVar19]);
      message = text;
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
      clear_pause_text();
      _swprintf(text,u__s_____0059cc94,DAT_00973350);
      show_status_text(text,0x18,tribe_index,0);
      if ((PART(level_flags_1,3,1) & 0x80) != 0) {
        leave_pause_menu();
      }
    case 2:
      if ((int)player_tribe == (uint)tribe_index) {
        clear_tribe_session(1);
      }
      else if (game_state.tribes[tribe_index].active != 0) {
        game_state.tribes_in_level = game_state.tribes_in_level - 1;
        clear_pause_text();
        remove_tribe(tribe_index);
      }
    }
    break;
  case 0xe:
    uVar21 = packet->arg2;
    uVar24 = packet->arg1;
    cVar7 = can_place_building(uVar21,(byte)uVar24,(byte)(uVar24 >> 8),tribe_index);
    if (cVar7 != '\0') {
      apply_plan_to_ground(uVar21,uVar24 & 0xffff,(byte)(uVar24 >> 8),tribe_index,2);
    }
    break;
  case 0x11:
    poVar13 = (T_object *)0x0;
    cells = packet->arg2;
    uVar9 = (&game_state.cells[0].building)
            [((cells & 0xfe) * 2 | cells & 0xfe00) * 2] & 0x3ff;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      release_builders(poVar13);
      apply_plan_to_ground(cells,0,0,tribe_index,3);
    }
    break;
  case 0x12:
    cells = packet->arg2;
    PART(cell,0,1) = (byte)cells;
    PART(cell,1,1) = (byte)(cells >> 8);
    uVar21 = (uint)tribe_index;
    PART(cell,0,1) = (byte)cell & 0xfe;
    PART(cell,1,1) = PART(cell,1,1) & 0xfe;
    *(ushort *)&game_state.tribes[uVar21].field_0x8a1 = (ushort)(byte)cell << 8;
    *(ushort *)&game_state.tribes[uVar21].field_0x8a3 = (ushort)PART(cell,1,1) << 8;
    set_flag_on_tribe_people(tribe_index,0x10);
    break;
  case 0x14:
    FUN_00415990();
    break;
  case 0x15:
    extra_turns = extra_turns + (char)packet->arg1;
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
    _swprintf(text,u__s____d_0059cc84,DAT_00972f48,extra_turns + 1);
    message = text;
    uVar9 = 0x10;
    goto LAB_0044228c;
  case 0x17:
    change_setting_row(packet,tribe);
    break;
  case 0x1b:
    if (level_number == -1) {
      clear_tribe_session(1);
    }
    else {
      _swprintf(text,u__s_____0059ccb4,DAT_00972f64);
      show_status_text(text,10,-1,0);
      session_flags = session_flags | 0x8000000;
      FUN_004154a0();
      if ((int)player_tribe == (uint)tribe_index) {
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
    change_display_setting(5,tribe_index,0);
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
    carry_out_order_packet(tribe,(int)packet);
    break;
  case 0x1f:
    change_display_setting(10,tribe_index,0);
    PART(DAT_00895d97,0,1) = 0x20;
    break;
  case 0x20:
    change_display_setting(10,tribe_index,1);
    break;
  case 0x28:
    cVar7 = write_gamnt_dat_ver(packet->arg1,game_state.order_turn);
    if (cVar7 == '\0') {
      _Format = u__s___s_0059cc2c;
      uVar27 = DAT_00972f38;
    }
    else {
      _Format = u__s___s_0059cc3c;
      uVar27 = DAT_00972f34;
    }
    _swprintf(text,_Format,DAT_00972f78,uVar27);
    message = text;
    uVar9 = 0x10;
    goto LAB_0044228c;
  case 0x29:
    DAT_0089ce44 = (byte)packet->arg2;
    if (4 < DAT_0089ce44) {
      level_flags_2 = level_flags_2 & 0xfffffffd;
      set_player_result(1);
      session_flags_2 = session_flags_2 | 0x200;
    }
    cVar7 = load_network_save(packet->arg1);
    if (cVar7 == '\0') {
      _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00973e8c);
      clear_tribe_session(0);
    }
    else {
      session_flags = session_flags & 0xfffffdff;
      _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00973e88);
    }
    show_status_text(text,0x40,tribe_index,0);
    mldplay_func_1();
    if (game_state.tribes_in_level != 1) {
      FUN_00415610(0);
    }
    break;
  case 0x2a:
    ppVar10 = (T_person *)0x0;
    DAT_00895e9c = 1;
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (ppVar17 = (T_person *)object_by_id[uVar9], (ppVar17->flags2 & 1) == 0)) &&
       (ppVar17->class != 0)) {
      ppVar10 = ppVar17;
    }
    if (ppVar10 != (T_person *)0x0) {
      if ((ppVar10->selection_flags & 0x80) == 0) {
        cVar7 = person_selectable(ppVar10,1);
        if (cVar7 != '\0') {
          uVar21 = packet->arg1;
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
          one_person = 1;
          speaker = ppVar10;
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
    leave_building_slot(object_by_id[packet->arg1],0);
    break;
  case 0x2c:
    game_state.random = 0x23cece7;
    break;
  case 0x31:
    _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00972cac);
    show_status_text(text,0x10,tribe_index,0);
    add_mana(tribe,packet->arg2);
    break;
  case 0x3f:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      if (((((ppVar10->selection_flags & 0x80) != 0) && ((uint)ppVar10->model == packet->arg1)) &&
          (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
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
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (pbVar1 = (T_building *)object_by_id[uVar9], (pbVar1->flags2 & 1) == 0)) &&
       (pbVar1->class != 0)) {
      building = pbVar1;
    }
    if (((building != (T_building *)0x0) &&
        (set_dismantling(building,(char)packet->arg1), packet->arg1 != 0)) &&
       (building->tribe == player_tribe)) {
      show_hint(0x2000,0x252);
    }
    break;
  case 0x41:
    _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00972cbc);
    show_status_text(text,0x10,tribe_index,0);
    tribe->flags = tribe->flags | 8;
    break;
  case 0x43:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    leave_building_slot(object_by_id[packet->arg1],(int)poVar13);
    break;
  case 0x44:
    _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00972cc0);
    bVar8 = 1;
    psVar22 = spell_table + 1;
    show_status_text(text,0x10,tribe_index,0);
    do {
      if (psVar22->kind == 1) {
        enable_spell(bVar8,(uint)tribe_index);
      }
      psVar22 = psVar22 + 1;
      bVar8 = bVar8 + 1;
    } while (psVar22 < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
    break;
  case 0x45:
    _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00972cc4);
    show_status_text(text,0x10,tribe_index,0);
    iVar19 = 1;
    do {
      iVar25 = iVar19 + 1;
      allow_building(iVar19,tribe_index);
      iVar19 = iVar25;
    } while (iVar25 < 0x14);
    break;
  case 0x46:
    uVar21 = packet->arg1;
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
    person = tribe->people;
    count = 0;
    iVar19 = 1 << ((byte)packet->arg1 & 0x1f);
    number = iVar19;
    for (; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
      if (((number & person->selection_flags) != 0) &&
         (cVar7 = person_selectable(person,1), cVar7 != '\0')) {
        if ((!bVar3) && (bVar3 = true, packet->arg2 != 0)) {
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
        mark_person_selected(person,1,0);
        if (person->vehicle != 0) {
          poVar13 = object_by_id[person->vehicle];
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
              if ((ppVar10 != (T_person *)0x0) && (person != ppVar10)) {
                mark_person_selected(ppVar10,1,0);
              }
              puVar14 = puVar14 + 1;
              iVar19 = iVar19 + -1;
            } while (iVar19 != 0);
          }
        }
        count = count + 1;
        speaker = person;
      }
    }
    if ((count != 0) && ((int)player_tribe == (uint)tribe_index)) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x48:
    if ((packet->arg1 == 0) && ((tribe->flags & 0x80) != 0)) {
      packet->arg1 = 1;
    }
    uVar21 = packet->arg1;
    if (uVar21 == 0) {
      ppVar10 = tribe->people;
      count = 0;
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
          count = count + 1;
          speaker = ppVar10;
        }
      }
    }
    else if (uVar21 == 1) {
      ppVar10 = tribe->people;
      count = 0;
      cell = (ushort)packet->arg2 & 0xfefe;
      centre = CONCAT22((PART(cell,1,1) + 1) * 0x100,((byte)cell + 1) * 0x100);
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        iVar19 = calc_squared_distance_toroidal((T_position *)&ppVar10->x,(T_position *)&centre);
        if (((iVar19 < 0x2400000) && (ppVar10->model != 7)) &&
           (cVar7 = person_selectable(ppVar10,1), cVar7 != '\0')) {
          mark_person_selected(ppVar10,1,0);
          if (((ppVar10->vehicle != 0) &&
              (iVar19 = live_object(ppVar10->vehicle), iVar19 != 0)) &&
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
          count = count + 1;
          speaker = ppVar10;
        }
      }
    }
    else if (uVar21 == 2) {
      ppVar10 = tribe->people;
      count = 0;
      cell = (ushort)packet->arg2 & 0xfefe;
      centre = CONCAT22((PART(cell,1,1) + 1) * 0x100,((byte)cell + 1) * 0x100);
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if (((((*(uint *)&person_state_types[ppVar10->state].flags & 8) != 0) &&
             ((ppVar10->flags2 & 0x800000) == 0)) &&
            (iVar19 = calc_squared_distance_toroidal((T_position *)&ppVar10->x,(T_position *)&centre)
            , iVar19 < 0x2400000)) &&
           ((ppVar10->model != 7 && (cVar7 = person_selectable(ppVar10,1), cVar7 != '\0')))) {
          select_person_and_crew(ppVar10,'\x01',0);
          count = count + 1;
          speaker = ppVar10;
        }
      }
    }
    if ((count != 0) && ((int)player_tribe == (uint)tribe_index)) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x49:
    if (((tribe_index == 0xff) || (bVar8 = (byte)packet->arg1, bVar8 == 0xff)) || (bVar8 == tribe_index)) {
      bVar8 = 1;
    }
    else {
      bVar8 = game_state.alliances[(char)tribe_index] & '\x01' << (bVar8 & 0x1f);
    }
    if (bVar8 == 0) {
      set_tribe_flag_1(tribe_index,packet->arg1);
    }
    else {
      reset_tribe_flag_1(tribe_index,packet->arg1);
    }
    break;
  case 0x4a:
    start_campaign_level(packet->arg1);
    break;
  case 0x4e:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)packet->arg2;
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
    if (tribe->cast_cooldown == 0) {
      uVar21 = packet->arg2;
      place.x = (ushort)uVar21;
      place.y = (ushort)(uVar21 >> 0x10);
      iVar19 = calc_point_height(place.x,place.y);
      place.height = (short)iVar19;
      uVar21 = packet->arg1;
      bVar3 = true;
      tribe->cast_cell = (ushort)uVar21;
      uVar23 = uVar21 >> 0x10;
      uVar24 = uVar21 >> 0x1b;
      if (((packet->command == 0x51) && (tribe->player_type == 2)) &&
         (bVar8 = get_spell_stock((uint)tribe_index,uVar24), bVar8 == 0)) {
        bVar3 = false;
      }
      if (bVar3) {
        iVar19 = 0;
        if (packet->command != 0x51) {
          iVar19 = spell_table[uVar24].cost;
        }
        *(int *)creation_args_top = iVar19;
        *(uint *)&creation_args_top->field_0x4 = uVar23 & 0x7ff;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        create_object(0xb,(byte)(uVar21 >> 0x1b),tribe_index,&place);
        if (packet->command == 0x51) {
          uVar21 = (uint)tribe_index;
          bVar6 = get_spell_stock(uVar21,uVar24);
          if (bVar6 != 0) {
            set_spell_stock(uVar21,uVar24,bVar6 + -1);
            use_gift_count(uVar21,uVar24);
          }
        }
      }
    }
    break;
  case 0x53:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    uVar21 = packet->arg1;
    number = (int)uVar21 >> 0x10;
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      ppVar17 = speaker;
      if ((((uint)ppVar10->model == number) &&
          (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
          ppVar17 = speaker, cVar7 != '\0')) &&
         (cVar7 = person_selectable(ppVar10,1), ppVar17 = speaker, cVar7 != '\0')) {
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
      speaker = ppVar17;
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x54:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    wanted = packet->arg1 & 0xffff;
    ppVar10 = tribe->people;
    if (wanted == 1) {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if (((ppVar10->model != 7) && ((ppVar10->selection_flags & 0x80) != 0)) &&
           (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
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
        ppVar17 = speaker;
        if ((((ppVar10->model != 7) &&
             (iVar19 = classify_follower_task(ppVar10), ppVar17 = speaker,
             iVar19 == wanted)) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
            ppVar17 = speaker, cVar7 != '\0')) &&
           (cVar7 = person_selectable(ppVar10,1), ppVar17 = speaker, cVar7 != '\0')) {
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
        speaker = ppVar17;
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x55:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    uVar21 = packet->arg1;
    wanted = uVar21 & 0xffff;
    number = (int)uVar21 >> 0x10;
    ppVar10 = tribe->people;
    if (wanted == 1) {
      for (; ppVar10 != (T_person *)0x0; ppVar10 = (T_person *)ppVar10->next_in_list) {
        if ((((uint)ppVar10->model == number) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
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
        ppVar17 = speaker;
        if (((((uint)ppVar10->model == number) &&
             (iVar19 = classify_follower_task(ppVar10), ppVar17 = speaker,
             iVar19 == wanted)) &&
            (cVar7 = within_nearby_radius((T_object *)ppVar10,&place.x,tribe->flags & 0x80),
            ppVar17 = speaker, cVar7 != '\0')) &&
           (cVar7 = person_selectable(ppVar10,1), ppVar17 = speaker, cVar7 != '\0')) {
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
        speaker = ppVar17;
      }
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x56:
    if (packet->arg2 == 0) {
      pause_spell(tribe_index,packet->arg1);
    }
    else {
      resume_spell(tribe_index,packet->arg1);
    }
    tribe->charge_focus = tribe->charge_focus & 0xfffffffe;
    break;
  case 0x5f:
    if (packet->arg1 == 0) {
      tribe->flags = tribe->flags & 0xffffff7f;
    }
    else {
      tribe->flags = tribe->flags | 0x80;
    }
    break;
  case 0x60:
    poVar13 = (T_object *)0x0;
    uVar9 = (ushort)packet->arg1;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      if (packet->arg2 == 0) {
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
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (poVar15 = object_by_id[uVar9], (poVar15->flags2 & 1) == 0)) &&
       (poVar15->class != 0)) {
      poVar13 = poVar15;
    }
    if (poVar13 != (T_object *)0x0) {
      iVar19 = 0;
      bVar6 = poVar13->class;
      if (bVar6 == 2) {
        iVar19 = 6;
        seat = (ushort *)&poVar13->field_0x86;
      }
      else if (bVar6 == 4) {
        iVar19 = (int)(char)poVar13->field_0x9e;
        seat = (ushort *)&poVar13->field_0x7a;
      }
      else if (bVar6 == 9) {
        iVar19 = 0x14;
        seat = (ushort *)&poVar13->field_0x6a;
      }
      if (0 < iVar19) {
        number = iVar19;
        do {
          ppVar10 = (T_person *)0x0;
          if (((*seat != 0) &&
              (ppVar17 = (T_person *)object_by_id[*seat],
              (ppVar17->flags2 & 1) == 0)) && (ppVar17->class != 0)) {
            ppVar10 = ppVar17;
          }
          ppVar17 = speaker;
          if (ppVar10 != (T_person *)0x0) {
            if (packet->arg1 == 0) {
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
                    ppVar17 = speaker;
                  } while (iVar19 != 0);
                }
              }
            }
            else {
              cVar7 = person_selectable(ppVar10,1);
              ppVar17 = speaker;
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
          speaker = ppVar17;
          seat = seat + 1;
          number = number + -1;
        } while (number != 0);
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x62:
    cells = packet->arg2;
    cVar7 = guard_post_allowed(cells,tribe_index,1);
    if (cVar7 != '\0') {
      order_selected_to_site(tribe,'\x01',(T_object *)0x0,(ushort)cells);
    }
    for (poVar13 = object_by_id
                   [(short)(&game_state.cells[0].first_object)
                           [((cells & 0xfe) * 2 | cells & 0xfe00) * 2]];
        poVar13 != (T_object *)0x0; poVar13 = object_by_id[poVar13->cell_next]) {
      if ((((poVar13->class == 1) && ((int)poVar13->tribe == (uint)tribe_index)) &&
          ((poVar13->field_0x7a & 0x80) == 0)) &&
         (((*(uint *)&person_state_types[poVar13->state].flags & 8) != 0 &&
          ((poVar13->flags2 & 0x100000) == 0)))) {
        poVar13->field_0x7d = poVar13->state;
        empty_unit_function(poVar13);
        poVar13->state = 0x2b;
        init_object_state(poVar13);
      }
    }
    if (((int)player_tribe == (uint)tribe_index) &&
       (cVar7 = guard_post_allowed(cells,tribe_index,0), cVar7 != '\0')) {
      cell = (ushort)cells & 0xfefe;
      position.x = (ushort)(byte)cell << 8;
      position.y = (ushort)PART(cell,1,1) << 8;
      iVar19 = calc_point_height(position.x,position.y);
      position.height = (short)iVar19;
      cVar7 = secondary_pool_has_room(10,0x10);
      if (cVar7 != '\0') {
        create_secondary_object(10,0x10,player_tribe,&position);
      }
    }
    break;
  case 99:
  case 100:
  case 0x65:
    uVar21 = packet->arg2;
    cVar7 = may_shape_land(tribe_index,uVar21,1);
    if ((cVar7 != '\0') && (raise_lower_cost <= tribe->mana)) {
      cell = (ushort)uVar21 & 0xfefe;
      calc_point_height((ushort)(byte)cell << 8,(ushort)PART(cell,1,1) << 8);
    }
    break;
  case 0x66:
    for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
        ppVar10 = (T_person *)ppVar10->next_in_list) {
      cVar7 = person_guards_cell(ppVar10,packet->arg2);
      ppVar17 = speaker;
      if (cVar7 != '\0') {
        if (packet->arg1 == 0) {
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
                ppVar17 = speaker;
              } while (iVar19 != 0);
            }
          }
        }
        else {
          cVar7 = person_selectable(ppVar10,1);
          ppVar17 = speaker;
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
      speaker = ppVar17;
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x68:
    stop_guards_and_patrols(tribe_index);
    break;
  case 0x69:
    uVar21 = packet->arg1;
    cancel_plans_in_way(packet->arg2,(byte)uVar21,(byte)(uVar21 >> 8),tribe_index,0);
    break;
  case 0x6d:
  case 0x79:
    select_people_in_box(tribe,(int)packet);
    break;
  case 0x6e:
    ppVar10 = tribe->shaman;
    if ((ppVar10 != (T_person *)0x0) && ((ppVar10->flags4 & 0x80) == 0)) {
      uVar5 = *(undefined2 *)((int)&packet->arg2 + 2);
      ppVar10->goal_x = *(undefined2 *)&packet->arg2;
      ppVar10->goal_y = uVar5;
      tribe->shaman->animation_mode = (byte)packet->arg1;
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
      cell = (ushort)packet->arg1 & 0xfefe;
      position.x = (ushort)(byte)cell << 8;
      position.y = (ushort)PART(cell,1,1) << 8;
      iVar19 = calc_point_height(position.x,position.y);
      position.height = (short)iVar19;
      *(uint *)creation_args_top = packet->arg2;
      *(undefined4 *)&creation_args_top->field_0x4 = 0;
      creation_args_top->unit_ptr = (T_object *)0x0;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      create_object(7,0x56,tribe_index,&position);
    }
    break;
  case 0x71:
    head = (T_object *)0x0;
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (ppVar10 = (T_person *)object_by_id[uVar9], (ppVar10->flags2 & 1) == 0)) &&
       (ppVar10->class != 0)) {
      head = (T_object *)ppVar10;
    }
    if (head != (T_object *)0x0) {
      number = 0;
      while (ppVar10 = (T_person *)next_worshipper(head,&number,tribe_index),
            ppVar10 != (T_person *)0x0) {
        if (packet->arg1 == 0) {
          ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
          ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
          ppVar17 = speaker;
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
                ppVar17 = speaker;
              } while (iVar19 != 0);
            }
          }
        }
        else {
          cVar7 = person_selectable(ppVar10,1);
          ppVar17 = speaker;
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
        speaker = ppVar17;
        number = number + 1;
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x72:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    uVar21 = packet->arg1;
    wanted = uVar21 & 0xffff;
    added = '\0';
    number = (int)uVar21 >> 0x10;
    count = 0;
    if (0 < select_batch) {
      do {
        poVar13 = (T_object *)
                  next_follower(tribe_index,number,wanted,&place);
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
          added = added + '\x01';
        }
        count = count + 1;
      } while (count < select_batch);
    }
    if (added != '\0') {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x73:
    game_state.profiles[tribe_index].field_0x36 = (char)packet->arg1;
    break;
  case 0x74:
    iVar19 = 0;
    do {
      if ((game_state.profiles[tribe_index].spells & 1 << ((byte)iVar19 & 0x1f)) != 0) {
        if (packet->arg2 == 0) {
          pause_spell((uint)tribe_index,iVar19);
        }
        else {
          resume_spell((uint)tribe_index,iVar19);
        }
      }
      iVar19 = iVar19 + 1;
    } while (iVar19 < 0x20);
    tribe->charge_focus = tribe->charge_focus & 0xfffffffe;
    break;
  case 0x75:
    if (((uint)tribe->focused_spell != packet->arg1) ||
       (bVar3 = true, (tribe->charge_focus & 1) == 0)) {
      bVar3 = false;
    }
    if (bVar3) {
      iVar19 = 0;
      do {
        uVar21 = 1 << ((byte)iVar19 & 0x1f);
        if ((game_state.profiles[tribe_index].spells & uVar21) != 0) {
          if ((tribe->charge_focus & uVar21) == 0) {
            pause_spell((uint)tribe_index,iVar19);
          }
          else {
            resume_spell((uint)tribe_index,iVar19);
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
      uVar21 = (uint)tribe_index;
      do {
        uVar24 = 1 << ((byte)iVar19 & 0x1f);
        if (((game_state.profiles[uVar21].spells & uVar24) != 0) &&
           (iVar25 = spell_is_unpaused(uVar21,iVar19), iVar25 != 0)) {
          tribe->charge_focus = tribe->charge_focus | uVar24;
          pause_spell(uVar21,iVar19);
        }
        iVar19 = iVar19 + 1;
      } while (iVar19 < 0x20);
      resume_spell(uVar21,packet->arg1);
      tribe->focused_spell = (byte)packet->arg1;
      tribe->charge_focus = tribe->charge_focus | 1;
    }
    break;
  case 0x76:
    _swprintf(text,(wchar_t *)&DAT_00599970,DAT_00972cb0);
    show_status_text(text,0x10,tribe_index,0);
    fill_spells(tribe);
    break;
  case 0x77:
    uVar21 = (packet->arg2 & 0xfe) * 2 | packet->arg2 & 0xfe00;
    if ((((*(byte *)((int)&game_state.cells[0].flags + uVar21 * 4 + 1) & 2) != 0) &&
        (target = object_by_id[(&game_state.cells[0].building)[uVar21 * 2] & 0x3ff],
        target != (T_object *)0x0)) && (target->class == 2)) {
      for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
          ppVar10 = (T_person *)ppVar10->next_in_list) {
        iVar19 = person_attacks_building(ppVar10,(int)target);
        ppVar17 = speaker;
        if (iVar19 != 0) {
          if (packet->arg1 == 0) {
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
                  ppVar17 = speaker;
                } while (iVar19 != 0);
              }
            }
          }
          else {
            cVar7 = person_selectable(ppVar10,1);
            ppVar17 = speaker;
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
        speaker = ppVar17;
      }
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x78:
    cells = packet->arg2;
    iVar19 = owned_swamp_at(cells,tribe_index);
    if (iVar19 != 0) {
      *(undefined2 *)(iVar19 + 0x6c) = 0;
    }
    break;
  case 0x7a:
    tribe->guard_post_chain = 0;
    break;
  case 0x7b:
    DAT_00895e9c = 1;
    number = 0;
    uVar9 = (ushort)packet->arg2;
    if (((uVar9 != 0) && (poVar13 = object_by_id[uVar9], (poVar13->flags2 & 1) == 0)) &&
       (poVar13->class != 0)) {
      number = (int)poVar13;
    }
    if (number != 0) {
      iVar19 = number;
      if ((*(byte *)(iVar19 + 0x7a) & 0x80) == 0) {
        cVar7 = person_selectable(iVar19,1);
        if (cVar7 != '\0') {
          if (packet->arg1 == 0) {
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
          iVar19 = number;
          *(byte *)(iVar19 + 0x7a) = *(byte *)(iVar19 + 0x7a) | 0x80;
          *(uint *)(iVar19 + 0x14) = *(uint *)(iVar19 + 0x14) & 0xefffffff;
          if ((*(sbyte *)(iVar19 + 0x2f) == player_tribe) &&
             (game_state.portrait_person != *(ushort *)(iVar19 + 0x24))) {
            PART(game_state,838940,1) = 0;
            PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
            game_state.portrait_person = *(ushort *)(iVar19 + 0x24);
          }
          uVar9 = *(ushort *)(number + 0x9f);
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
                   ((T_object *)number != poVar13)) {
                  mark_person_selected(poVar13,1,0);
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + -1;
              } while (iVar19 != 0);
            }
          }
          one_person = 1;
          speaker = (T_person *)number;
        }
      }
      else if (packet->arg1 != 0) {
        iVar19 = number;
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
                 ((T_object *)number != poVar13)) {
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
    building_counterattack(tribe_index);
    break;
  case 0x7d:
    DAT_00895e9c = 1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    iVar19 = (int)packet->arg1 >> 0x10;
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
        speaker = ppVar10;
        one_person = 1;
      }
    }
    else {
      ppVar10 = (T_person *)next_follower((int)tribe->index,iVar19,packet->arg1 & 0xffff,&place);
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
    uVar21 = packet->arg1;
    wanted = uVar21 & 0xffff;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    pvVar11 = (T_vehicle *)boats;
    if ((unit_type_array_vehicle[(int)uVar21 >> 0x10].flags & 1) != 0) {
      pvVar11 = (T_vehicle *)balloons;
    }
    if (pvVar11 != (T_vehicle *)0x0) {
      do {
        if ((((int)pvVar11->tribe == (uint)tribe_index) && (pvVar11->passenger_count != 0)) &&
           (cVar7 = within_nearby_radius((T_object *)pvVar11,&place.x,tribe->flags & 0x80),
           cVar7 != '\0')) {
          bVar8 = 1;
          if (wanted != 0) {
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
                if ((poVar13 != (T_object *)0x0) && (poVar13->model == wanted)) {
                  bVar3 = true;
                }
                puVar14 = puVar14 + 1;
                iVar19 = iVar19 + 1;
              } while (iVar19 < unit_type_array_vehicle[pvVar11->model].seats);
            }
            if (!bVar3) {
              bVar8 = 0;
            }
          }
LAB_00441e3b:
          if ((bVar8 != 0) &&
             (iVar19 = select_transport_passengers(pvVar11,'\x01',&passenger), iVar19 != 0)) {
            speaker = passenger;
          }
        }
        pvVar11 = (T_vehicle *)pvVar11->next_in_list;
      } while (pvVar11 != (T_vehicle *)0x0);
    }
    set_pointer_tool(0xc,tribe);
    break;
  case 0x80:
  case 0x81:
    uVar21 = packet->arg1;
    wanted = uVar21 & 0xffff;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = ((byte)cell + 1) * 0x100;
    place.y = (PART(cell,1,1) + 1) * 0x100;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    if (packet->command == 0x80) {
      number = (int)select_batch;
    }
    else {
      number = 1;
    }
    iVar19 = 0;
    iVar25 = 0;
    speaker = (T_person *)0x0;
    if (0 < number) {
      do {
        pvVar11 = (T_vehicle *)
                  nearest_crewed_vehicle(tribe_index,(int)uVar21 >> 0x10,wanted,&place,0);
        if (pvVar11 == (T_vehicle *)0x0) break;
        iVar12 = select_transport_passengers(pvVar11,'\x01',&passenger);
        if ((iVar12 != 0) && (iVar19 = iVar19 + 1, speaker == (T_person *)0x0)) {
          speaker = passenger;
        }
        iVar25 = iVar25 + 1;
      } while (iVar25 < number);
    }
    if (iVar19 != 0) {
      set_pointer_tool(0xc,tribe);
    }
    break;
  case 0x82:
    order_shaman_guard(tribe_index,packet->arg1);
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
      uVar21 = packet->arg2;
      place.x = (ushort)uVar21;
      place.y = (ushort)(uVar21 >> 0x10);
      place.height = 0;
      cast_point = uVar21;
      iVar19 = calc_point_height(place.x,place.y);
      place.height = (short)iVar19;
      uVar21 = packet->arg1;
      cell = (ushort)uVar21 & 0xfefe;
      position.x = ((byte)cell + 1) * 0x100;
      position.y = (PART(cell,1,1) + 1) * 0x100;
      iVar19 = calc_point_height(position.x,position.y);
      position.height = (short)iVar19;
      bVar3 = true;
      uVar21 = uVar21 >> 0x1b;
      if ((tribe->player_type == 2) &&
         (bVar8 = get_spell_stock((uint)tribe_index,uVar21), bVar8 == 0)) {
        bVar3 = false;
      }
      if (bVar3) {
        create_spell_effects(uVar21,tribe_index,&place,&place,&position);
        announce_enemy_spell(tribe_index,uVar21,&cast_point);
        bVar8 = get_spell_stock((uint)tribe_index,uVar21);
        if (bVar8 != 0) {
          set_spell_stock((uint)tribe_index,uVar21,bVar8 + -1);
        }
        if ((((byte)demo_flags & 0x10) == 0) && (tribe->player_type == 2)) {
          tribe->cast_cooldown = 0xc;
        }
      }
    }
    break;
  case 0x85:
    uVar21 = packet->arg1;
    cell = (ushort)packet->arg2 & 0xfefe;
    place.x = (ushort)(byte)cell << 8;
    place.y = (ushort)PART(cell,1,1) << 8;
    iVar19 = calc_point_height(place.x,place.y);
    place.height = (short)iVar19;
    create_object(7,(uVar21 == 0) + 0x2c,tribe_index,&place);
    break;
  case 0x86:
    uVar21 = packet->arg2;
    position.x = (ushort)uVar21;
    position.y = (ushort)(uVar21 >> 0x10);
    iVar19 = calc_point_height(position.x,position.y);
    position.height = (short)iVar19;
    uVar21 = packet->arg1;
    poVar13 = create_object((byte)(uVar21 >> 0x10),(byte)(uVar21 & 0xffff),tribe_index,&position);
    if (poVar13 == (T_object *)0x0) break;
    clear_outcome();
    (*(uint32_t *)&unit_land_array_end) = poVar13;
    get_unit_name((ushort)(uVar21 >> 0x10),(ushort)uVar21,class_name,type_name);
    _swprintf(text,u_CHEAT_THING___s___s___d__d__0059cc4c,class_name,type_name,(int)uVar21 >> 0x10,
              uVar21 & 0xffff);
    message = text;
    uVar9 = 0x10;
LAB_0044228c:
    show_status_text(message,uVar9,tribe_index,0);
  }
  if (speaker != (T_person *)0x0) {
    selection_voices(tribe,(T_object *)speaker,one_person);
  }
  return;
}
