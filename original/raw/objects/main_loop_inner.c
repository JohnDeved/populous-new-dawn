#include "../original.h"

// 004ec6f0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* One turn */

void main_loop_inner(void)

{
  uint *puVar1;
  T_person *ppVar2;
  T_object *poVar3;
  T_object *poVar4;
  T_person *ppVar5;
  bool bVar6;
  byte *pbVar7;
  int iVar8;
  int iVar9;

  poVar4 = objects_active;
  if (((byte)session_flags & 2) == 0) {
    iVar8 = 0;
    game_state.turn = game_state.turn + 1;
    combat_mood = 0;
    if (game_state.tribes_in_level != 0) {
      pbVar7 = &game_state.tribes[0].loss_timer;
      do {
        if (*pbVar7 != 0) {
          *pbVar7 = *pbVar7 - 1;
        }
        pbVar7 = pbVar7 + 0xc65;
        iVar8 = iVar8 + 1;
      } while (iVar8 < (int)(uint)game_state.tribes_in_level);
    }
    PART(game_state,755262,4) = 0;
    all_person_path_searches = all_person_path_searches + person_path_searches;
    PART(game_state,755266,4) = 0;
    all_paths_too_long = all_paths_too_long + paths_too_long;
    person_path_searches = 0;
    all_path_attempts = all_path_attempts + path_attempts;
    path_attempts = 0;
    path_obstacles_met = 0;
    path_steps_taken = 0;
    paths_too_long = 0;
    attack_alert = 0;
    if (((PART(load_level_flags,1,1) & 2) == 0) && (((byte)game_state.game_flags & 0x20) == 0)) {
      process_outcome();
      check_level_objectives();
    }
    iVar9 = 0x89d1c8;
    empty_41b230();
    iVar8 = 4;
    cancel_invalid_orders();
    step_wood_searches();
    step_landing_reservations();
    do {
      ppVar2 = *(T_person **)(iVar9 + 0x88d);
      while (ppVar5 = ppVar2, ppVar5 != (T_person *)0x0) {
        ppVar2 = (T_person *)ppVar5->next_in_list;
        if (ppVar5->class != 0) {
          step_marching_formation(ppVar5);
        }
      }
      iVar9 = iVar9 + 0xc65;
      iVar8 = iVar8 + -1;
      poVar4 = melee_encounters;
    } while (iVar8 != 0);
    while (poVar4 != (T_object *)0x0) {
      poVar3 = poVar4->next_in_list;
      step_melee_encounter((T_melee_encounter *)poVar4);
      poVar4 = poVar3;
    }
    update_fight_sounds((T_object *)0x0);
    poVar4 = fights;
    while (poVar4 != (T_object *)0x0) {
      poVar3 = poVar4->next_in_list;
      if ((attack_alert == 0) &&
         ((poVar4->field_0x69 == player_tribe || (poVar4->field_0x6a == player_tribe)))) {
        attack_alert = 1;
        attack_alert_cell = anchor_to_cell(&poVar4->x);
        puVar1 = &game_state.tribes[player_tribe].flags;
        *puVar1 = *puVar1 | 0x8000;
      }
      step_fight((T_fight *)poVar4);
      update_fight_sounds(poVar4);
      poVar4 = poVar3;
    }
    update_fight_sounds((T_object *)0x1);
    level_flags_1 = level_flags_1 | 0x40;
    poVar4 = objects_active;
    while (poVar3 = poVar4, poVar3 != (T_object *)0x0) {
      poVar4 = poVar3->next;
      if (poVar3->state != 0) {
        poVar3->counter = poVar3->counter + 1;
        step_object(poVar3);
      }
    }
    level_flags_1 = level_flags_1 & 0xffffffbf;
    ppVar2 = (T_person *)late_step_objects;
    while (ppVar2 != (T_person *)0x0) {
      ppVar5 = (T_person *)ppVar2->next_in_list;
      switch(ppVar2->class) {
      case 2:
        step_building((T_building *)ppVar2);
        break;
      case 7:
        step_rising_island((T_object *)ppVar2);
        break;
      case 8:
        step_firewarrior_shot((T_object *)ppVar2);
        break;
      case 10:
        scan_order_area(ppVar2);
      }
      ppVar2 = ppVar5;
    }
    step_guard_orders();
    step_shaman_guards();
    poVar4 = secondary_objects_active;
    while (poVar4 != (T_object *)0x0) {
      poVar3 = poVar4->next;
      poVar4->counter = poVar4->counter + 1;
      step_object(poVar4);
      poVar4 = poVar3;
    }
    recount_tribes();
    update_terrain_lights();
    poVar4 = objects_dying;
    while (poVar3 = poVar4, poVar3 != (T_object *)0x0) {
      poVar4 = poVar3->next;
      pbVar7 = &poVar3->counter;
      *pbVar7 = *pbVar7 - 1;
      if (*pbVar7 == 0) {
        poVar3->flags2 = poVar3->flags2 & 0xfffffffe;
        free_object(poVar3);
        object_count = object_count + -1;
        if (poVar3->id < 0x280) {
          object_count_low = object_count_low + -1;
        }
      }
    }
    validate_info_panels();
    if (game_state.tower_coverage_dirty != 0) {
      mark_tower_coverage(game_state.tower_coverage_dirty);
      game_state.tower_coverage_dirty = 0;
    }
    delete_empty_triggers();
    bVar6 = false;
    if (game_state.portrait_person != 0) {
      poVar4 = object_by_id[game_state.portrait_person];
      if (((poVar4 != (T_object *)0x0) && (poVar4->class == 1)) && (0 < *(short *)&poVar4->field_0x6e)
         ) {
        bVar6 = true;
      }
      if (!bVar6) {
        game_state.portrait_person = 0;
      }
    }
    step_forced_attacks();
    process_terrain_updates();
    autosave();
    step_tower_alarm();
    age_failed_routes();
    step_burnt_ground();
    distribute_all_mana();
    step_land_shaping();
    note_follower_tasks();
    if (combat_mood_receiver != 0) {
      *(uint *)(combat_mood_receiver + 8) = (uint)combat_mood;
      return;
    }
  }
  else {
    for (; poVar3 = secondary_objects_active, poVar4 != (T_object *)0x0; poVar4 = poVar4->next) {
      poVar4->render_flags = poVar4->render_flags & 0xfffe;
    }
    for (; poVar3 != (T_object *)0x0; poVar3 = poVar3->next) {
      poVar3->render_flags = poVar3->render_flags & 0xfffe;
    }
  }
  return;
}
