#include "../original.h"

// 0048cc60
/* Carry out one script command (large switch over command numbers) */

uint run_script_command(T_tribe *tribe,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  T_object *poVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  byte bVar8;
  undefined4 uVar9;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  iVar7 = uVar1 - 0x404;
  switch(iVar7) {
  case 0:
  case 1:
  case 2:
  case 3:
  case 4:
  case 5:
  case 6:
  case 7:
  case 8:
  case 9:
  case 0xb:
  case 0xc:
  case 0xd:
  case 0xe:
  case 0xf:
  case 0x10:
  case 0x11:
  case 0x12:
  case 0x13:
  case 0x14:
  case 0x16:
  case 0x17:
    bVar8 = (char)uVar1 - 4;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      tribe->task_types_allowed = tribe->task_types_allowed | 1 << (bVar8 & 0x1f);
    }
    else if (uVar1 == 0x3ff) {
      tribe->task_types_allowed = tribe->task_types_allowed & ~(1 << (bVar8 & 0x1f));
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 10:
    script_shaman_defense_post(tribe,param_2);
    return 1;
  case 0x1f:
    script_attack(tribe,param_2);
    return 1;
  case 0x24:
    script_shaman_spell(tribe,param_2);
    return 1;
  case 0x25:
    param_2->code_position = puVar2 + 2;
    clear_defense_marker(tribe);
    return 1;
  case 0x26:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    set_defense_marker(tribe,(byte)uVar6);
    return 1;
  case 0x27:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    set_defense_marker_radius(tribe,uVar6);
    return 1;
  case 0x28:
    script_count_people_near_marker(tribe,param_2);
    return 1;
  case 0x29:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    set_tower_cell(tribe,(byte)uVar6,(byte)uVar5);
    return 1;
  case 0x2d:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    set_convert_marker(tribe,uVar6);
    return 1;
  case 0x2e:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_preacher_task(tribe,uVar6);
    return 1;
  case 0x2f:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_ghost_task(tribe,uVar6);
    return 1;
  case 0x30:
    script_times_cast(tribe,param_2);
    return 1;
  case 0x31:
    script_spell_shots(tribe,param_2);
    return 1;
  case 0x35:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    tribe->attack_result_variable = (ushort)param_2->field_base[uVar1].value;
    return 1;
  case 0x36:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_tower_at(tribe,uVar6,uVar5);
    return 1;
  case 0x37:
    script_guard_markers(tribe,param_2,1);
    return 1;
  case 0x38:
    script_guard_markers(tribe,param_2,2);
    return 1;
  case 0x39:
    script_marker_height(tribe,param_2);
    return 1;
  case 0x3a:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_gather(tribe,uVar6);
    return 1;
  case 0x3d:
    param_2->code_position = puVar2 + 2;
    return 1;
  case 0x3e:
    param_2->code_position = puVar2 + 2;
    script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x3f:
    script_set_guard_entry(tribe,param_2);
    return 1;
  case 0x40:
    script_start_guard_entries(tribe,param_2);
    return 1;
  case 0x41:
    script_recall_guards(tribe,param_2);
    return 1;
  case 0x42:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    set_build_side(tribe,uVar6);
    return 1;
  case 0x43:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_training_now(tribe,uVar6,uVar5);
    return 1;
  case 0x44:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_worship(tribe,uVar6,uVar5);
    return 1;
  case 0x45:
    script_staff_tower(tribe,param_2);
    return 1;
  case 0x46:
    script_knows(tribe,param_2);
    return 1;
  case 0x49:
    script_vehicle_patrol(tribe,param_2);
    return 1;
  case 0x4a:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    request_shaman_guard(tribe,uVar6);
    return 1;
  case 0x4b:
    param_2->code_position = puVar2 + 2;
    send_shaman_guards_home(tribe);
    return 1;
  case 0x4e:
    script_find_building(tribe,param_2);
    return 1;
  case 0x4f:
    script_build_at(tribe,param_2);
    return 1;
  case 0x50:
    script_set_spell_entry(tribe,param_2);
    return 1;
  case 0x51:
    param_2->code_position = puVar2 + 2;
    disable_automatic_towers(tribe);
    return 1;
  case 0x52:
    param_2->code_position = puVar2 + 2;
    enable_automatic_towers(tribe);
    return 1;
  case 0x53:
    script_look_at_cell(tribe,param_2);
    return 1;
  case 0x54:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      level_flags_1 = level_flags_1 | 0x20000000;
      lock_input(0x80);
      return 1;
    }
    break;
  case 0x55:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      level_flags_1 = level_flags_1 & 0xdfffffff;
      unlock_input(0x80);
      return 1;
    }
    break;
  case 0x56:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      show_message_box(0,script_message_texts[uVar6]);
      return 1;
    }
    break;
  case 0x57:
    script_give_shot(tribe,param_2);
    return 1;
  case 0x58:
    param_2->code_position = puVar2 + 2;
    free_task_people(tribe,99);
    return 1;
  case 0x59:
    param_2->code_position = puVar2 + 2;
    tribe->computer_flags = tribe->computer_flags | 0x800;
    return 1;
  case 0x5e:
    script_test_reach(tribe,param_2);
    return 1;
  case 0x5f:
    param_2->code_position = puVar2 + 2;
    enable_blast_at_shooters(tribe);
    return 1;
  case 0x60:
    param_2->code_position = puVar2 + 2;
    disable_blast_at_shooters(tribe);
    return 1;
  case 0x61:
    param_2->code_position = puVar2 + 2;
    enable_lightning_at_shaman(tribe);
    return 1;
  case 0x62:
    param_2->code_position = puVar2 + 2;
    disable_lightning_at_shaman(tribe);
    return 1;
  case 99:
    param_2->code_position = puVar2 + 2;
    enable_lightning_at_towers(tribe);
    return 1;
  case 100:
    param_2->code_position = puVar2 + 2;
    disable_lightning_at_towers(tribe);
    return 1;
  case 0x65:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = has_ghost_fought();
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0x66:
    script_count_guarded_places(tribe,param_2);
    return 1;
  case 0x67:
    script_trigger_uses(tribe,param_2);
    return 1;
  case 0x68:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      send_shaman_to_marker(game_state.tribes,uVar6);
      return 1;
    }
    break;
  case 0x69:
    script_follow_shaman_at_angle(tribe,param_2);
    return 1;
  case 0x6a:
    script_spin_around_shaman(tribe,param_2);
    return 1;
  case 0x6b:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = is_shaman_free_for_attack(tribe);
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0x6c:
    param_2->code_position = puVar2 + 2;
    tribe->computer_flags = tribe->computer_flags | 0x10000;
    return 1;
  case 0x6d:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    send_people_to_marker(game_state.tribes,uVar6);
    return 1;
  case 0x6e:
    script_add_mana(tribe,param_2);
    return 1;
  case 0x6f:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    param_2->variables[param_2->field_base[uVar1].value] = (uint)(draw_mode == 2);
    return 1;
  case 0x70:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      game_state.game_flags = game_state.game_flags & 0xfffffffb;
    }
    else if (uVar1 == 0x3ff) {
      game_state.game_flags = game_state.game_flags | 4;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x71:
    param_2->code_position = puVar2 + 2;
    clear_blue_selection_marks();
    return 1;
  case 0x72:
    script_highlight(tribe,param_2);
    return 1;
  case 0x73:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    script_open_tab(uVar6);
    return 1;
  case 0x74:
    script_teach(tribe,param_2);
    return 1;
  case 0x75:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    param_2->variables[param_2->field_base[uVar1].value] =
         (game_state.tribes[0].flags & 0x400) >> 10;
    return 1;
  case 0x76:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    psVar3 = param_2->field_base;
    poVar4 = tribe_get_shaman(game_state.tribes);
    if (poVar4 != (T_object *)0x0) {
      param_2->variables[psVar3[uVar1].value] = (uint)((poVar4->field_0x7a & 0x80) != 0);
      return 1;
    }
    param_2->variables[psVar3[uVar1].value] = 0;
    return 1;
  case 0x77:
    param_2->code_position = puVar2 + 2;
    game_state.tribes[0].flags = game_state.tribes[0].flags & 0xfffff7ff;
    return 1;
  case 0x78:
    param_2->code_position = puVar2 + 2;
    game_state.tribes[0].flags = game_state.tribes[0].flags & 0xffffefff;
    return 1;
  case 0x79:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    param_2->variables[param_2->field_base[uVar1].value] =
         (game_state.tribes[0].flags & 0x800) >> 0xb;
    return 1;
  case 0x7a:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    param_2->variables[param_2->field_base[uVar1].value] =
         (game_state.tribes[0].flags & 0x1000) >> 0xc;
    return 1;
  case 0x7b:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    force_trigger(level_header.markers[uVar6]);
    return 1;
  case 0x7c:
    script_look_at_marker(tribe,param_2);
    return 1;
  case 0x7d:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      FUN_00417c00(uVar6);
      return 1;
    }
    break;
  case 0x7e:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      FUN_00417c00(0);
      return 1;
    }
    break;
  case 0x7f:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = count_open_plans(game_state.tribes);
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0x80:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = count_people_in_huts(game_state.tribes);
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0x81:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    param_2->variables[param_2->field_base[uVar1].value] =
         (game_state.tribes[0].flags & 0x2000) >> 0xd;
    return 1;
  case 0x82:
    param_2->code_position = puVar2 + 2;
    game_state.tribes[0].flags = game_state.tribes[0].flags & 0xffffdfff;
    return 1;
  case 0x83:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      game_state.game_flags = game_state.game_flags & 0xfffffff7;
    }
    else if (uVar1 == 0x3ff) {
      game_state.game_flags = game_state.game_flags | 8;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x84:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = count_builders(game_state.tribes);
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0x85:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      game_state.game_flags = game_state.game_flags | 0x10;
    }
    else if (uVar1 == 0x3ff) {
      game_state.game_flags = game_state.game_flags & 0xffffffef;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x86:
    script_set_spell_target_tribe(tribe,param_2);
    return 1;
  case 0x87:
    script_unteach(tribe,param_2);
    return 1;
  case 0x88:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      tribe->flags = tribe->flags & 0xfffeffff;
    }
    else if (uVar1 == 0x3ff) {
      tribe->flags = tribe->flags | 0x10000;
      mark_reincarnation_site(&tribe->start_x,0xffffffff,0);
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x89:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      enable_timber_gathering(tribe);
    }
    else if (uVar1 == 0x3ff) {
      disable_timber_gathering(tribe);
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x8a:
    script_set_timber_search(tribe,param_2);
    return 1;
  case 0x8b:
    script_count_converted_away(tribe,param_2);
    return 1;
  case 0x8c:
    script_count_preached(tribe,param_2);
    return 1;
  case 0x8d:
    param_2->code_position = puVar2 + 2;
    force_loss();
    return 1;
  case 0x8e:
    param_2->code_position = puVar2 + 2;
    force_win();
    return 1;
  case 0x8f:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    remove_trigger_in_cell(uVar6,uVar5);
    return 1;
  case 0x90:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      enable_spell_use_limit(tribe);
    }
    else if (uVar1 == 0x3ff) {
      disable_spell_use_limit(tribe);
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0x91:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    tribe->spell_uses[uVar6 * 4 + 1] = (byte)uVar5;
    return 1;
  case 0x92:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      show_script_message(script_message_texts[uVar6]);
      return 1;
    }
    break;
  case 0x93:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      show_script_message_2(script_message_texts[uVar6]);
      return 1;
    }
    break;
  case 0x94:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if ((level_flags_1 & 0x1000000) == 0) {
      show_script_message_3(script_message_texts[uVar6]);
      return 1;
    }
    break;
  case 0x95:
    script_message_at(tribe,param_2);
    return 1;
  case 0x96:
    script_message_place(tribe,param_2);
    return 1;
  case 0x97:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if (((level_flags_1 & 0x1000000) == 0) && (newest_message != -1)) {
      set_message_lifetime(newest_message,uVar6);
      return 1;
    }
    break;
  case 0x98:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_read_once(1);
      return 1;
    }
    break;
  case 0x99:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_camera_return(1);
      return 1;
    }
    break;
  case 0x9a:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_jump_deletes(1);
      return 1;
    }
    break;
  case 0x9b:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_right_click_reads(1);
      return 1;
    }
    break;
  case 0x9c:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_jump_undo(1);
      return 1;
    }
    break;
  case 0x9d:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_delete_reads(1);
      return 1;
    }
    break;
  case 0x9e:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_left_click_jumps(1);
      return 1;
    }
    break;
  case 0x9f:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      open_newest_message(1);
      return 1;
    }
    break;
  case 0xa0:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      FUN_0049a130();
    }
    else if (uVar1 == 0x3ff) {
      FUN_0049a160();
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0xa1:
    param_2->code_position = puVar2 + 2;
    if ((level_flags_1 & 0x1000000) == 0) {
      set_message_save_buttons(1);
      return 1;
    }
    break;
  case 0xa2:
    script_protect_wild(tribe,param_2);
    return 1;
  case 0xa3:
    script_blue_preached_at(tribe,param_2);
    return 1;
  case 0xa4:
    script_count_angels(tribe,param_2);
    return 1;
  case 0xa5:
    param_2->code_position = puVar2 + 2;
    game_state.tribes[0].flags = game_state.tribes[0].flags | 0x10000;
    mark_reincarnation_site(0x89dad9,0xffffffff,0);
    return 1;
  case 0xa6:
    script_shaman_near(tribe,param_2);
    return 1;
  case 0xa7:
    script_show_tooltip(tribe,param_2);
    return 1;
  case 0xa8:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    tribe->defense_radius = (byte)uVar6;
    return 1;
  case 0xa9:
    param_2->code_position = puVar2 + 2;
    tribe->flags2 = tribe->flags2 | 2;
    return 1;
  case 0xaa:
    param_2->code_position = puVar2 + 2;
    building_counterattack(CONCAT31((int3)((uint)iVar7 >> 8),tribe->index));
    return 1;
  case 0xab:
    script_remove_effects(tribe,param_2);
    return 1;
  case 0xac:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    start_countdown(turns_per_second * uVar6,1);
    return 1;
  case 0xad:
    param_2->code_position = puVar2 + 2;
    start_countdown(0,0);
    stop_countdown();
    hide_countdown();
    return 1;
  case 0xae:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = countdown_expired();
    param_2->variables[psVar3[uVar1].value] = iVar7;
    return 1;
  case 0xaf:
    param_2->code_position = puVar2 + 2;
    free_captive_shaman(0x89d1c8);
    return 1;
  case 0xb0:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      game_state.game_flags = game_state.game_flags & 0xffffffbf;
    }
    else if (uVar1 == 0x3ff) {
      game_state.game_flags = game_state.game_flags | 0x40;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0xb1:
    param_2->code_position = puVar2 + 2;
    reset_flyby();
    return 1;
  case 0xb2:
    param_2->code_position = puVar2 + 2;
    start_flyby();
    return 1;
  case 0xb3:
    param_2->code_position = puVar2 + 2;
    stop_flyby();
    return 1;
  case 0xb4:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      uVar9 = 1;
    }
    else {
      if (uVar1 != 0x3ff) goto LAB_0048e461;
      uVar9 = 0;
    }
    set_flyby_skippable(uVar9);
LAB_0048e461:
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0xb5:
    script_flyby_position(tribe,param_2);
    return 1;
  case 0xb6:
    script_flyby_angle(tribe,param_2);
    return 1;
  case 0xb7:
    script_flyby_zoom(tribe,param_2);
    return 1;
  case 0xb8:
    script_flyby_look_at(tribe,param_2);
    return 1;
  case 0xb9:
    script_flyby_tooltip(tribe,param_2);
    return 1;
  case 0xba:
    script_flyby_end(tribe,param_2);
    return 1;
  case 0xbb:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    puVar2 = param_2->code_position;
    param_2->code_position = puVar2 + 1;
    uVar5 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
    add_flyby_event(6,uVar6,uVar5,1,0);
    return 1;
  case 0xbc:
    script_remove_people(tribe,param_2);
    return 1;
  case 0xbd:
    param_2->code_position = puVar2 + 2;
    stagger_message_expiry();
    return 1;
  case 0xbe:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    if (newest_message != -1) {
      messages[newest_message].serial = (short)uVar6;
      return 1;
    }
    break;
  case 0xbf:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    if (newest_message != -1) {
      param_2->variables[param_2->field_base[uVar1].value] = (int)messages[newest_message].serial;
      return 1;
    }
    param_2->variables[param_2->field_base[uVar1].value] = 0;
    return 1;
  case 0xc0:
    param_2->code_position = puVar2 + 2;
    uVar6 = script_read_value(tribe,param_2,&param_2->field_base[puVar2[2]].kind);
    param_2->code_position = param_2->code_position + 1;
    remove_messages_with_tag(uVar6);
    return 1;
  case 0xc1:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      tribe->flags2 = tribe->flags2 | 0x40;
      start_last_stand(tribe);
    }
    else if (uVar1 == 0x3ff) {
      tribe->flags2 = tribe->flags2 & 0xffffffbf;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0xc2:
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    if (uVar1 == 0x3fe) {
      level_flags_1 = level_flags_1 & 0xfeffffff;
    }
    else if (uVar1 == 0x3ff) {
      level_flags_1 = level_flags_1 | 0x1000000;
    }
    param_2->code_position = param_2->code_position + 1;
    return 1;
  case 0xc3:
    psVar3 = param_2->field_base;
    param_2->code_position = puVar2 + 2;
    uVar1 = puVar2[2];
    param_2->code_position = puVar2 + 3;
    iVar7 = prison_exists();
    param_2->variables[psVar3[uVar1].value] = iVar7;
  }
  return 1;
}
